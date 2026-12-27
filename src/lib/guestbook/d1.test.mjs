import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inspect } from 'node:util';
import { fetchApproved } from './d1.ts';

const config = { accountId: 'acc', databaseId: 'db', readToken: 's3cret' };
const row = { id: 1, name: 'Ana', country: null, note: 'Hola', website: null, created_at: '2026-12-27T14:03:00.000Z' };
const good = (results) => Response.json({ success: true, errors: [], result: [{ success: true, results }] });

/** A fetch that gives the answers in order (an Error is thrown), and a wait that only records. */
function setup(...answers) {
	const calls = [];
	const waits = [];
	const deps = {
		fetch: async (url, init) => {
			calls.push({ url, init });
			const answer = answers.shift();
			if (answer instanceof Error) throw answer;
			return answer;
		},
		wait: async (ms) => {
			waits.push(ms);
		},
	};
	return { deps, calls, waits };
}

test('asks for approved rows with the token', async () => {
	const { deps, calls } = setup(good([row]));
	assert.deepEqual(await fetchApproved(config, deps), [row]);
	assert.equal(calls[0].url, 'https://api.cloudflare.com/client/v4/accounts/acc/d1/database/db/query');
	assert.equal(calls[0].init.method, 'POST');
	assert.equal(calls[0].init.headers.Authorization, 'Bearer s3cret');
	assert.match(JSON.parse(calls[0].init.body).sql, /WHERE status = 'approved'/);
});

test('zero rows is a good answer', async () => {
	assert.deepEqual(await fetchApproved(config, setup(good([])).deps), []);
});

test('each try has its own 10 second limit', async (t) => {
	const timeout = t.mock.method(AbortSignal, 'timeout');
	const { deps, calls } = setup(new Error('net'), good([]));
	await fetchApproved(config, deps);
	assert.deepEqual(timeout.mock.calls.map((c) => c.arguments[0]), [10_000, 10_000]);
	assert.ok(calls[0].init.signal instanceof AbortSignal);
	assert.notEqual(calls[0].init.signal, calls[1].init.signal);
});

test('succeeds on the third try, waiting 1 and 3 seconds', async () => {
	const { deps, waits } = setup(new Error('net'), new Response('', { status: 500 }), good([row]));
	assert.deepEqual(await fetchApproved(config, deps), [row]);
	assert.deepEqual(waits, [1000, 3000]);
});

test('gives up after three, also with success: false', async () => {
	const bad = () => Response.json({ success: false, errors: [{ message: 'nope' }] });
	const { deps, calls, waits } = setup(bad(), bad(), bad());
	await assert.rejects(fetchApproved(config, deps), (e) => /D1/.test(e.message) && !e.message.includes('s3cret'));
	assert.equal(calls.length, 3);
	assert.deepEqual(waits, [1000, 3000]);
});

test('an answer without rows is a failure, not an empty list', async () => {
	const answers = [
		() => Response.json({ success: true, result: [] }),
		() => Response.json({ success: true, result: [{ success: false, results: [] }] }),
		() => new Response('<html>'),
	];
	const { deps, calls } = setup(...answers.map((answer) => answer()));
	await assert.rejects(fetchApproved(config, deps), /D1/);
	assert.equal(calls.length, 3);
});

test('the token is nowhere in the error, even if the network error quotes it', async () => {
	const leak = () => new TypeError('"Bearer s3cret" is an invalid header value');
	await assert.rejects(fetchApproved(config, setup(leak(), leak(), leak()).deps), (e) => !inspect(e).includes('s3cret'));
});

test('does not retry a rejected token', async () => {
	for (const status of [401, 403]) {
		const { deps, calls } = setup(new Response('', { status }));
		await assert.rejects(fetchApproved(config, deps), (e) => /GUESTBOOK_READ_TOKEN/.test(e.message) && !inspect(e).includes('s3cret'));
		assert.equal(calls.length, 1);
	}
});

/** The message of the failed read, after checking that nothing from the configuration or the token is in the error. */
async function failure(...answers) {
	let message;
	await assert.rejects(fetchApproved(config, setup(...answers).deps), (e) => {
		assert.doesNotMatch(inspect(e), /s3cret|cloudflare\.com|secret text/);
		message = e.message;
		return true;
	});
	return message;
}

const three = (make) => [make(), make(), make()];
const refused = (errors, status = 200) => () => Response.json({ success: false, errors }, { status });

test('says the status and the D1 codes, never their message text', async () => {
	const message = await failure(...three(refused([{ code: 7500, message: 'secret text' }, { code: 7400 }])));
	assert.match(message, /HTTP 200/);
	assert.match(message, /7500, 7400/);
});

test('reads the codes of an error status too', async () => {
	const message = await failure(...three(refused([{ code: 10000, message: 'secret text' }], 400)));
	assert.match(message, /HTTP 400.*10000/);
	assert.match(await failure(refused([{ code: 9109, message: 'secret text' }], 403)()), /GUESTBOOK_READ_TOKEN.*HTTP 403.*9109/);
});

test('shows only codes that are numbers', async () => {
	await failure(...three(refused([{ code: 's3cret' }, { message: 'secret text' }, null])));
	await failure(...three(refused('secret text')));
});

test('names the network error', async () => {
	const timeout = () => new DOMException('secret text s3cret', 'TimeoutError');
	assert.match(await failure(...three(timeout)), /TimeoutError/);
});
