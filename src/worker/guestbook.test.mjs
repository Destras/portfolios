import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GUESTBOOK_PATH, handleGuestbook } from './guestbook.ts';

// Node 22 warns that node:sqlite is experimental when it loads. Muted for this import only, so other warnings still show.
const { emitWarning } = process;
process.emitWarning = () => {};
const { DatabaseSync } = await import('node:sqlite');
process.emitWarning = emitWarning;

const migration = readFileSync(new URL('../../migrations/0001_signatures.sql', import.meta.url), 'utf8');
const ORIGIN = 'https://example.com';
const SITEVERIFY = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const NOW = new Date('2026-12-27T14:03:00.000Z');

const signature = {
	submissionId: '3f0c8a52-6a0e-4c0f-9d57-2b8f1f0f7a11',
	name: 'Ana',
	country: 'AR',
	note: 'Hola',
	website: 'example.com',
	contact_reason: '',
	token: 'tok3n',
};

/**
 * The part of D1 that the Worker uses, over a real SQLite database. `slow` lets other requests in before each query,
 * and queries matching `failing` reject with an error that quotes their values.
 */
function d1(db, { slow = false, failing } = {}) {
	return {
		prepare(sql) {
			let values = [];
			const start = async () => {
				if (slow) await new Promise((resolve) => setImmediate(resolve));
				if (failing?.test(sql)) throw new Error(`D1_ERROR: ${values}`);
			};
			return {
				bind(...args) {
					values = args;
					return this;
				},
				async first() {
					await start();
					return db.prepare(sql).get(...values) ?? null;
				},
				async run() {
					await start();
					return { success: true, meta: { changes: Number(db.prepare(sql).run(...values).changes) } };
				},
			};
		},
	};
}

test('the number of a deleted signature is never used again', () => {
	const db = new DatabaseSync(':memory:');
	db.exec(migration);
	const insert = (submissionId) =>
		db.prepare("INSERT INTO signatures (submission_id, name, note, created_at) VALUES (?, 'n', 'n', ?) RETURNING id").get(submissionId, NOW.toISOString()).id;
	insert('a');
	const last = insert('b');
	db.prepare('DELETE FROM signatures WHERE id = ?').run(last);
	assert.notEqual(insert('c'), last);
});

/** A site with an empty table. `env` replaces bindings, and `turnstile` answers the siteverify call. */
function site({ env = {}, turnstile = () => Response.json({ success: true }), slow, failing } = {}) {
	const db = new DatabaseSync(':memory:');
	db.exec(migration);
	const emails = [];
	const calls = [];
	const keys = [];
	const bindings = {
		GUESTBOOK_DB: d1(db, { slow, failing }),
		GUESTBOOK_LIMIT: {
			limit: async ({ key }) => {
				keys.push(key);
				return { success: true };
			},
		},
		GUESTBOOK_EMAIL: { send: async (message) => void emails.push(message) },
		TURNSTILE_SECRET: 's3cret',
		GUESTBOOK_EMAIL_TO: 'to@example.com',
		GUESTBOOK_EMAIL_FROM: 'from@example.com',
		...env,
	};
	const deps = {
		fetch: async (url, init) => {
			calls.push({ url: String(url), init });
			return turnstile(url, init);
		},
		now: () => NOW,
	};

	/** Posts a valid signature with changes. `init` changes the request itself; a header set to undefined is left out. */
	async function send(over = {}, { headers = {}, ...init } = {}) {
		const allHeaders = { Origin: ORIGIN, 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.7', ...headers };
		const request = new Request(`${ORIGIN}${GUESTBOOK_PATH}`, {
			method: 'POST',
			headers: Object.entries(allHeaders).filter(([, value]) => value !== undefined),
			body: JSON.stringify({ ...signature, ...over }),
			...init,
		});
		const pending = [];
		const logs = [];
		const { error } = console;
		console.error = (...args) => void logs.push(args);
		try {
			const res = await handleGuestbook(request, bindings, { waitUntil: (promise) => void pending.push(promise) }, deps);
			await Promise.all(pending);
			const rows = db.prepare('SELECT * FROM signatures ORDER BY id').all().map((row) => ({ ...row }));
			return { res, body: await res.json(), rows, emails, logs, calls, keys };
		} finally {
			console.error = error;
		}
	}
	return { db, send };
}

const send = (over, init, options) => site(options).send(over, init);

function assertRefused({ res, body, rows, emails }, status, expected, label) {
	assert.equal(res.status, status, label);
	assert.deepEqual(body, expected, label);
	assert.equal(rows.length, 0, label);
	assert.equal(emails.length, 0, label);
}
const badRequest = { error: 'bad_request' };
const unavailable = { error: 'unavailable' };

test('saves clean values as pending and sends one email', async () => {
	const { res, body, rows, emails, logs } = await send({ name: '  Ana \n María ', country: 'ar', note: ' Hola\u202E  mundo ' });
	assert.equal(res.status, 201);
	assert.deepEqual(body, { ok: true });
	assert.deepEqual(rows, [
		{
			id: 1,
			submission_id: signature.submissionId,
			name: 'Ana María',
			country: 'AR',
			note: 'Hola mundo',
			website: 'https://example.com/',
			status: 'pending',
			created_at: '2026-12-27T14:03:00.000Z',
		},
	]);
	assert.equal(emails.length, 1);
	assert.equal(emails[0].subject, 'Guestbook: Ana María');
	assert.match(emails[0].text, /^Ana María \(Argentina\) signed your guestbook:\n\nHola mundo\n/);
	assert.match(emails[0].text, /Sent: 2026-12-27 14:03 UTC/);
	assert.deepEqual(logs, []);
});

test('the visitor cannot choose the status, the date or the row number', async () => {
	const { rows } = await send({ status: 'approved', created_at: '1999-01-01', id: 99 });
	assert.equal(rows[0].status, 'pending');
	assert.equal(rows[0].created_at, NOW.toISOString());
	assert.equal(rows[0].id, 1);
});

test('optional fields can be left out', async () => {
	const { res, rows } = await send({ country: undefined, website: '', contact_reason: undefined });
	assert.equal(res.status, 201);
	assert.equal(rows[0].country, null);
	assert.equal(rows[0].website, null);
});

test('the same submissionId twice: one row, one email, two 201', async () => {
	const { send } = site();
	assert.equal((await send()).res.status, 201);
	const { res, body, rows, emails } = await send({ submissionId: signature.submissionId.toUpperCase() });
	assert.equal(res.status, 201);
	assert.deepEqual(body, { ok: true });
	assert.equal(rows.length, 1);
	assert.equal(emails.length, 1);
});

test('a full trap field answers 201 and saves nothing', async () => {
	for (const contact_reason of ['sales', ' ', 1, ['x']]) {
		const result = await send({ contact_reason });
		assertRefused(result, 201, { ok: true }, JSON.stringify(contact_reason));
		assert.equal(result.calls.length, 0);
	}
});

test('405 for any method but POST', async () => {
	for (const method of ['GET', 'PUT', 'DELETE', 'OPTIONS']) {
		assertRefused(await send({}, { method, body: undefined }), 405, badRequest, method);
	}
});

test('403 for another Origin or none', async () => {
	for (const Origin of [undefined, 'null', 'https://evil.test', 'http://example.com', 'https://example.com:8443', 'https://example.com.evil.test']) {
		assertRefused(await send({}, { headers: { Origin } }), 403, badRequest, Origin);
	}
});

test('400 for a body that is not a JSON object', async () => {
	for (const body of ['{', '', 'null', '[]', '1', '"text"', new Uint8Array([0x22, 0xff, 0x22])]) {
		assertRefused(await send({}, { body }), 400, badRequest, String(body));
	}
	assertRefused(await send({}, { body: undefined }), 400, badRequest, 'no body');
});

test('400 for another content type, and a charset is accepted', async () => {
	for (const type of [undefined, 'text/plain', 'application/json-seq', 'text/plain; application/json']) {
		// Bytes, because a text body gets a Content-Type of its own.
		const body = new TextEncoder().encode(JSON.stringify(signature));
		assertRefused(await send({}, { body, headers: { 'Content-Type': type } }), 400, badRequest, type);
	}
	assert.equal((await send({}, { headers: { 'Content-Type': 'Application/JSON; charset=utf-8' } })).res.status, 201);
});

test('400 for a missing or bad UUID', async () => {
	for (const submissionId of [undefined, null, 1, '', 'abc', `${signature.submissionId}0`, `${signature.submissionId}\n`, [signature.submissionId]]) {
		assertRefused(await send({ submissionId }), 400, badRequest, String(submissionId));
	}
});

test('the 8 KB limit counts bytes: 8192 pass, one more does not', async () => {
	const padded = (bytes, char = 'x') => {
		const base = JSON.stringify({ ...signature, extra: '' });
		return base.replace('"extra":""', `"extra":"${char.repeat((bytes - base.length) / new TextEncoder().encode(char).length)}"`);
	};
	assert.equal((await send({}, { body: padded(8192) })).res.status, 201);
	assertRefused(await send({}, { body: padded(8193) }), 400, badRequest);
	// Fewer than 8192 characters, but more bytes.
	const accents = padded(12_000, 'ñ');
	assert.ok(accents.length < 8192);
	assertRefused(await send({}, { body: accents }), 400, badRequest);
});

test('the 8 KB limit holds without Content-Length or with a false one, and reading stops', async () => {
	for (const length of [undefined, '10']) {
		let chunks = 0;
		let cancelled = false;
		const body = new ReadableStream({
			pull(controller) {
				if (++chunks > 100) return controller.close();
				controller.enqueue(new Uint8Array(4096).fill(0x20));
			},
			cancel() {
				cancelled = true;
			},
		});
		assertRefused(await send({}, { body, duplex: 'half', headers: { 'Content-Length': length } }), 400, badRequest, length);
		assert.ok(cancelled);
		assert.ok(chunks < 10, `${chunks} chunks read`);
	}
});

test('400 when the body breaks off', async () => {
	const body = new ReadableStream({ pull: (controller) => controller.error(new Error('gone')) });
	assertRefused(await send({}, { body, duplex: 'half' }), 400, badRequest);
});

test('429 when the limit says no, with the IP as key', async () => {
	const keys = [];
	const GUESTBOOK_LIMIT = {
		limit: async ({ key }) => {
			keys.push(key);
			return { success: false };
		},
	};
	const result = await send({}, {}, { env: { GUESTBOOK_LIMIT } });
	assertRefused(result, 429, { error: 'rate_limited' });
	assert.deepEqual(keys, ['203.0.113.7']);
	assert.equal(result.calls.length, 0);
});

test('without CF-Connecting-IP the key is "unknown"', async () => {
	const { keys, calls } = await send({}, { headers: { 'CF-Connecting-IP': undefined } });
	assert.deepEqual(keys, ['unknown']);
	assert.equal('remoteip' in JSON.parse(calls[0].init.body), false);
});

test('without the limit binding the step is skipped', async () => {
	const { res, rows } = await send({}, {}, { env: { GUESTBOOK_LIMIT: undefined } });
	assert.equal(res.status, 201);
	assert.equal(rows.length, 1);
});

test('422 with a code per field', async () => {
	const long = await send({ note: 'a'.repeat(281) });
	assertRefused(long, 422, { error: 'invalid', fields: { note: 'too_long' } });
	assert.equal(long.calls.length, 0);
	assertRefused(await send({ name: '', country: 'XX', note: 5, website: 'nope' }), 422, {
		error: 'invalid',
		fields: { name: 'required', note: 'required', country: 'invalid', website: 'invalid' },
	});
});

test('403 when Turnstile says no', async () => {
	const turnstile = () => Response.json({ success: false, 'error-codes': ['invalid-input-response'] });
	assertRefused(await send({}, {}, { turnstile }), 403, { error: 'challenge_failed' });
});

test('a missing or non-text token is a failed challenge, without calling Turnstile', async () => {
	for (const token of [undefined, null, '', 1, true, {}, ['tok3n']]) {
		const result = await send({ token });
		assertRefused(result, 403, { error: 'challenge_failed' }, JSON.stringify(token));
		assert.equal(result.calls.length, 0);
	}
});

test('Turnstile receives secret, token and IP, and the IP is not saved', async () => {
	const { calls, rows, emails } = await send();
	assert.equal(calls.length, 1);
	assert.equal(calls[0].url, SITEVERIFY);
	assert.equal(calls[0].init.method, 'POST');
	assert.equal(new Headers(calls[0].init.headers).get('content-type'), 'application/json');
	assert.deepEqual(JSON.parse(calls[0].init.body), { secret: 's3cret', response: 'tok3n', remoteip: '203.0.113.7' });
	assert.doesNotMatch(JSON.stringify([rows, emails]), /203\.0\.113\.7/);
});

test('503 when Turnstile cannot be reached or gives a useless answer', async () => {
	const answers = {
		network: () => Promise.reject(new TypeError('fetch failed')),
		'HTTP 500': () => Response.json({ success: true }, { status: 500 }),
		'not JSON': () => new Response('<html>'),
		null: () => Response.json(null),
		'no success': () => Response.json({}),
		'success as text': () => Response.json({ success: 'true' }),
	};
	for (const [label, turnstile] of Object.entries(answers)) {
		const result = await send({}, {}, { turnstile });
		assertRefused(result, 503, unavailable, label);
		assert.equal(result.logs.length, 1, label);
	}
});

test('503 when Turnstile takes more than 10 seconds', async (t) => {
	const limits = [];
	t.mock.method(AbortSignal, 'timeout', (ms) => {
		limits.push(ms);
		return AbortSignal.abort(new DOMException('late', 'TimeoutError'));
	});
	const turnstile = (_url, { signal }) => (signal?.aborted ? Promise.reject(signal.reason) : Response.json({ success: true }));
	assertRefused(await send({}, {}, { turnstile }), 503, unavailable);
	assert.deepEqual(limits, [10_000]);
});

test('503 without the Turnstile secret, whatever the token', async () => {
	for (const token of ['tok3n', undefined]) {
		const result = await send({ token }, {}, { env: { TURNSTILE_SECRET: undefined } });
		assertRefused(result, 503, unavailable);
		assert.equal(result.calls.length, 0);
	}
});

/** Fills the table with made-up rows. */
function fill(db, count, status) {
	const insert = db.prepare("INSERT INTO signatures (submission_id, name, note, status, created_at) VALUES (?, 'x', 'x', ?, 'x')");
	for (let i = 0; i < count; i++) insert.run(`${status}${i}`, status);
}

test('503 when D1 fails in the insert', async () => {
	const result = await send({}, {}, { failing: /INSERT/ });
	assertRefused(result, 503, unavailable);
	assert.equal(result.logs.length, 1);
});

test('503 when the rate limiter fails', async () => {
	const GUESTBOOK_LIMIT = { limit: () => Promise.reject(new Error('down')) };
	const result = await send({}, {}, { env: { GUESTBOOK_LIMIT } });
	assertRefused(result, 503, unavailable);
	assert.equal(result.logs.length, 1);
});

test('503 with 200 pending, and approved rows do not count', async () => {
	const { db, send } = site();
	fill(db, 199, 'pending');
	fill(db, 250, 'approved');

	const last = await send();
	assert.equal(last.res.status, 201);
	assert.equal(last.rows.length, 450);

	const over = await send({ submissionId: crypto.randomUUID() });
	assert.equal(over.res.status, 503);
	assert.deepEqual(over.body, unavailable);
	assert.equal(over.rows.length, 450);
	assert.equal(over.emails.length, 1);
});

test('with 200 pending, repeating a saved signature answers 201 with no new row or email', async () => {
	const { db, send } = site();
	await send();
	fill(db, 199, 'pending');
	const { res, body, rows, emails, logs } = await send({ submissionId: signature.submissionId.toUpperCase() });
	assert.equal(res.status, 201);
	assert.deepEqual(body, { ok: true });
	assert.equal(rows.length, 200);
	assert.equal(emails.length, 1);
	assert.deepEqual(logs, []);
});

test('50 simultaneous signatures cannot pass the limit of 200', async () => {
	const { db, send } = site({ slow: true });
	fill(db, 199, 'pending');
	const { error } = console;
	const results = await Promise.all(Array.from({ length: 50 }, () => send({ submissionId: crypto.randomUUID() })));
	// Overlapping sends restore each other's console.error.
	console.error = error;
	const statuses = results.map(({ res }) => res.status);
	assert.equal(db.prepare("SELECT COUNT(*) AS n FROM signatures WHERE status = 'pending'").get().n, 200);
	assert.equal(statuses.filter((status) => status === 201).length, 1);
	assert.equal(statuses.filter((status) => status === 503).length, 49);
	assert.equal(results[0].emails.length, 1);
});

test('503 when D1 fails while looking for a saved signature, and the log has no content', async () => {
	const { db, send } = site({ failing: /^SELECT.*submission_id/ });
	fill(db, 200, 'pending');
	const { res, body, rows, emails, logs } = await send({ name: 'Zoe', note: 'private words' });
	assert.equal(res.status, 503);
	assert.deepEqual(body, unavailable);
	assert.equal(rows.length, 200);
	assert.equal(emails.length, 0);
	assert.deepEqual(logs, [['Guestbook: database failed']]);
});

test('404 without the D1 binding', async () => {
	assertRefused(await send({}, {}, { env: { GUESTBOOK_DB: undefined } }), 404, unavailable);
});

test('a failed email still answers 201 and keeps the row', async () => {
	const GUESTBOOK_EMAIL = { send: () => Promise.reject(new Error('no')) };
	for (const env of [{ GUESTBOOK_EMAIL }, { GUESTBOOK_EMAIL: undefined }, { GUESTBOOK_EMAIL_TO: undefined }, { GUESTBOOK_EMAIL_FROM: '' }]) {
		const { res, body, rows, emails, logs } = await send({}, {}, { env });
		assert.equal(res.status, 201);
		assert.deepEqual(body, { ok: true });
		assert.equal(rows.length, 1);
		assert.equal(emails.length, 0);
		assert.equal(logs.length, 1);
	}
});

test('half of an emoji never reaches the database or the email', async () => {
	const { rows, emails } = await send({ name: 'A\ud83d', note: '\ude00Hola' });
	assert.equal(rows[0].name, 'A');
	assert.equal(rows[0].note, 'Hola');
	assert.equal(emails[0].subject, 'Guestbook: A');
});

test('quotes and SQL in a note are stored as text', async () => {
	const note = `'); DROP TABLE signatures;--`;
	const { res, rows } = await send({ note });
	assert.equal(res.status, 201);
	assert.equal(rows[0].note, note);
});

test('a name cannot add headers to the email', async () => {
	for (const newline of ['\r\n', '\n', '\r', '\u0085', '\u2028', '\u2029', '\0\n']) {
		const { emails } = await send({ name: `Ana${newline}Bcc: x@evil.test` });
		assert.match(emails[0].subject, /^Guestbook: Ana ?Bcc: x@evil\.test$/, JSON.stringify(newline));
		assert.deepEqual(Object.keys(emails[0]).sort(), ['from', 'subject', 'text', 'to']);
		assert.equal(emails[0].to, 'to@example.com');
	}
});

test('logs never contain the name, note or token', async () => {
	// The worst case: every error quotes everything it was given.
	const secret = /Zoe|private words|tok3n|s3cret|@example\.com|203\.0\.113\.7/;
	const leak = Object.assign(new Error('Zoe private words tok3n s3cret to@example.com 203.0.113.7'), { code: 'Zoe tok3n' });
	const fail = () => Promise.reject(leak);
	const cases = {
		limit: { env: { GUESTBOOK_LIMIT: { limit: fail } } },
		turnstile: { turnstile: fail },
		secret: { env: { TURNSTILE_SECRET: undefined } },
		database: { env: { GUESTBOOK_DB: { prepare: () => { throw leak; } } } },
		email: { env: { GUESTBOOK_EMAIL: { send: fail } } },
	};
	for (const [label, options] of Object.entries(cases)) {
		const { logs } = await send({ name: 'Zoe', note: 'private words' }, {}, options);
		assert.equal(logs.length, 1, label);
		assert.ok(logs[0].every((part) => typeof part === 'string'), label);
		assert.doesNotMatch(logs[0].join(' '), secret, label);
	}
});

test('a failed email logs the Email Service code', async () => {
	const error = Object.assign(new Error('to@example.com'), { code: 'E_SENDER_DOMAIN_NOT_AVAILABLE' });
	const { logs } = await send({}, {}, { env: { GUESTBOOK_EMAIL: { send: () => Promise.reject(error) } } });
	assert.match(logs[0].join(' '), /E_SENDER_DOMAIN_NOT_AVAILABLE/);
});

test('every answer has Cache-Control: no-store', async () => {
	const answers = [
		await send(),
		await send({ contact_reason: 'x' }),
		await send({}, { method: 'GET', body: undefined }),
		await send({}, { headers: { Origin: undefined } }),
		await send({}, { body: '{' }),
		await send({}, {}, { env: { GUESTBOOK_LIMIT: { limit: async () => ({ success: false }) } } }),
		await send({ note: '' }),
		await send({ token: '' }),
		await send({}, {}, { env: { TURNSTILE_SECRET: undefined } }),
		await send({}, {}, { env: { GUESTBOOK_DB: undefined } }),
	];
	assert.deepEqual(answers.map(({ res }) => res.status), [201, 201, 405, 403, 400, 429, 422, 403, 503, 404]);
	for (const { res } of answers) assert.equal(res.headers.get('cache-control'), 'no-store', String(res.status));
});
