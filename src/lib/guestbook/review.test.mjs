import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
	actionSql,
	applyAll,
	describeRow,
	listSql,
	needsRebuild,
	parseChoice,
	parseConfirmation,
	parseOptions,
	parseRows,
	requestRebuild,
	runGuestbook,
	summarize,
	wranglerArgs,
	wranglerFailure,
} from './review.ts';

const ESC = String.fromCharCode(27);

const row = {
	id: 1,
	name: 'Sample One',
	country: 'AR',
	note: 'Made-up note',
	website: 'https://example.com/',
	created_at: '2026-12-27T10:00:00.000Z',
};

// The shape `wrangler d1 execute --json` 4.168 prints for SELECT, UPDATE ... RETURNING and DELETE ... RETURNING.
const answer = (results) => JSON.stringify([{ results, success: true, meta: { duration: 0 } }], null, 2);

// --- SQL ---

test('each action requires the expected status', () => {
	assert.equal(actionSql({ id: 7, action: 'approve' }), "UPDATE signatures SET status = 'approved' WHERE id = 7 AND status = 'pending' RETURNING id");
	assert.equal(actionSql({ id: 7, action: 'discard' }), "DELETE FROM signatures WHERE id = 7 AND status = 'pending' RETURNING id");
	assert.equal(actionSql({ id: 7, action: 'takedown' }), "DELETE FROM signatures WHERE id = 7 AND status = 'approved' RETURNING id");
});

test('only positive integers reach the SQL', () => {
	for (const id of ['1; DROP TABLE signatures', '7', -1, 0, 1.5, NaN]) assert.throws(() => actionSql({ id, action: 'approve' }));
});

test('an unknown action never becomes a change', () => {
	for (const action of ['skip', '', undefined]) assert.throws(() => actionSql({ id: 1, action }));
});

test('each list reads one status, and only the columns it needs', () => {
	assert.match(listSql('pending'), /^SELECT id, name, country, note, website, created_at FROM signatures WHERE status = 'pending' ORDER BY /);
	assert.match(listSql('published'), /^SELECT id, name, country, note, website, created_at FROM signatures WHERE status = 'approved' ORDER BY /);
});

// --- wrangler ---

test('the wrangler arguments, remote by default and local when asked', () => {
	assert.deepEqual(wranglerArgs('SELECT 1', false), ['d1', 'execute', 'guestbook', '--remote', '--json', '--command', 'SELECT 1']);
	assert.deepEqual(wranglerArgs('SELECT 1', true), ['d1', 'execute', 'guestbook', '--local', '--json', '--command', 'SELECT 1']);
});

test('reads the output of wrangler', () => {
	assert.deepEqual(parseRows(JSON.stringify([{ results: [row], success: true }])), [row]);
	for (const bad of ['', 'not json', '{"error":{"text":"not logged in"}}']) assert.throws(() => parseRows(bad), /wrangler/);
});

test('reads the real answers of a SELECT and of RETURNING', () => {
	assert.deepEqual(parseRows(answer([row])), [row]);
	assert.deepEqual(parseRows(answer([{ id: 1 }])), [{ id: 1 }]);
	assert.deepEqual(parseRows(answer([])), []);
	for (const bad of ['null', '[]', '[null]', '[{"success":true}]', '[{"results":[],"success":false}]']) {
		assert.throws(() => parseRows(bad), /wrangler/, bad);
	}
});

test('a wrangler failure says what went wrong and what to do', () => {
	const table = wranglerFailure('\n{\n  "error": {\n    "text": "no such table: signatures: SQLITE_ERROR"\n  }\n}\n', '').message;
	assert.match(table, /no such table: signatures/);
	assert.match(table, /migrations apply guestbook/);

	const login = wranglerFailure('{"error":{"text":"it\'s necessary to set a CLOUDFLARE_API_TOKEN environment variable"}}', '').message;
	assert.match(login, /npx wrangler login/);

	const notes = wranglerFailure('{"error":{"text":"A request failed.","notes":[{"text":"The real reason"}]}}', '').message;
	assert.match(notes, /The real reason/);

	assert.match(wranglerFailure('{"error":"plain text"}', '').message, /plain text/);
});

test('a wrangler failure without JSON uses the error output, short and without terminal codes', () => {
	const { message } = wranglerFailure('', `${ESC}[31mConfig not found${ESC}[0m\n    at file.js:1\n${'x'.repeat(5000)}`);
	assert.match(message, /wrangler failed: Config not found/);
	assert.ok(!message.includes(ESC) && !message.includes('[31m'));
	assert.ok(message.length < 500);
	assert.match(wranglerFailure('', '').message, /wrangler/);
});

// --- arguments and answers ---

test('reads the command line', () => {
	assert.deepEqual(parseOptions([]), { command: 'pending', local: false });
	assert.deepEqual(parseOptions(['--local']), { command: 'pending', local: true });
	assert.deepEqual(parseOptions(['--published']), { command: 'published', local: false });
	assert.deepEqual(parseOptions(['--local', '--published']), { command: 'published', local: true });
	assert.deepEqual(parseOptions(['--rebuild']), { command: 'rebuild', local: false });
	assert.deepEqual(parseOptions(['--rebuild', '--local']), { command: 'rebuild', local: true });
});

test('unknown or contradictory arguments are refused', () => {
	for (const args of [['--locl'], ['local'], ['--local=false'], ['--remote'], ['--local', 'x'], ['--published', '--rebuild'], ['']]) {
		assert.equal(parseOptions(args), null, args.join(' '));
	}
});

test('only the offered letters are answers', () => {
	assert.equal(parseChoice('a', 'pending'), 'approve');
	assert.equal(parseChoice('d', 'pending'), 'discard');
	assert.equal(parseChoice('s', 'pending'), 'skip');
	assert.equal(parseChoice('t', 'published'), 'takedown');
	assert.equal(parseChoice('s', 'published'), 'skip');
	for (const kind of ['pending', 'published']) assert.equal(parseChoice('q', kind), 'quit');
	for (const other of ['', 'y', 't', 'ad', 'approve', 'constructor']) assert.equal(parseChoice(other, 'pending'), null, other);
	for (const other of ['', 'a', 'd', 'y']) assert.equal(parseChoice(other, 'published'), null, other);
});

test('the confirmation is yes, no, or not an answer', () => {
	for (const yes of ['y', 'Y', 'yes', 'YES', 'Yes']) assert.equal(parseConfirmation(yes), true, yes);
	for (const no of ['', 'n', 'N', 'no', 'No']) assert.equal(parseConfirmation(no), false, no);
	for (const other of ['yy', 'ye', ' y', 'a', 'q', 'sí', 'yes please']) assert.equal(parseConfirmation(other), null, other);
});

// --- what to apply ---

test('rebuilds only when the site changes', () => {
	assert.equal(needsRebuild([{ id: 1, action: 'approve' }], false), true);
	assert.equal(needsRebuild([{ id: 1, action: 'takedown' }], false), true);
	assert.equal(needsRebuild([{ id: 1, action: 'discard' }], false), false);
	assert.equal(needsRebuild([], false), false);
	assert.equal(needsRebuild([{ id: 1, action: 'approve' }], true), false);
});

test('stops at the first failure and reports what was applied', async () => {
	const tried = [];
	const decisions = [1, 2, 3, 4, 5].map((id) => ({ id, action: 'approve' }));
	const { applied, error } = await applyAll(decisions, async (sql) => {
		tried.push(sql);
		if (sql.includes('id = 3')) throw new Error('net');
		return 1;
	});
	assert.deepEqual(applied.map((d) => d.id), [1, 2]);
	assert.equal(error.message, 'net');
	assert.equal(tried.length, 3);
});

test('a stop lets the change in progress finish and starts no other', async () => {
	const tried = [];
	let stop = false;
	const decisions = [1, 2, 3].map((id) => ({ id, action: 'approve' }));
	const { applied, error } = await applyAll(
		decisions,
		async (sql) => {
			tried.push(sql);
			stop = true;
			return 1;
		},
		() => stop,
	);
	assert.deepEqual(applied.map((d) => d.id), [1]);
	assert.equal(error, null);
	assert.equal(tried.length, 1);
	assert.deepEqual((await applyAll(decisions, () => assert.fail('no change expected'), () => true)).applied, []);
});

test('a row that no longer matches is not counted as applied', async () => {
	assert.deepEqual(await applyAll([{ id: 1, action: 'approve' }], async () => 0), { applied: [], error: null });
});

test('summary', () => {
	assert.equal(summarize([{ id: 1, action: 'approve' }, { id: 2, action: 'discard' }]), 'Approve 1, discard 1');
	assert.equal(summarize([{ id: 2, action: 'discard' }, { id: 1, action: 'approve' }, { id: 3, action: 'discard' }]), 'Approve 1, discard 2');
	assert.equal(summarize([{ id: 1, action: 'takedown' }]), 'Take down 1');
});

// --- printing ---

test('a signature as shown to the owner', () => {
	assert.equal(
		describeRow(row, 0, 2),
		'1/2  Sample One · Argentina · 2026-12-27\n     Made-up note\n     https://example.com/',
	);
	assert.equal(describeRow({ ...row, country: null, website: null }, 1, 2), '2/2  Sample One · 2026-12-27\n     Made-up note');
});

test('no field can send codes to the terminal or add lines', () => {
	const nasty = `x${ESC}[31m\r\ny\u009b2J\u202e`;
	const text = describeRow({ id: 1, name: nasty, country: nasty, note: nasty, website: nasty, created_at: `${ESC}[31m2026` }, 0, 1);
	assert.doesNotMatch(text, /(?!\n)\p{Cc}|\u202e/u);
	assert.equal(text.split('\n').length, 3);
});

// --- the rebuild request ---

const HOOK = 'https://hooks.example.com/SECRET';

test('the rebuild is one POST to the hook', async () => {
	const calls = [];
	const reason = await requestRebuild(HOOK, async (url, init) => {
		calls.push([url, init.method]);
		return new Response('{}');
	});
	assert.equal(reason, null);
	assert.deepEqual(calls, [[HOOK, 'POST']]);
});

test('a failed rebuild gives a reason that never has the hook in it', async () => {
	const refuse = async () => { throw new TypeError(`Failed to parse URL from ${HOOK}`, { cause: new Error(HOOK) }); };
	assert.match(await requestRebuild(HOOK, refuse), /TypeError/);
	assert.match(await requestRebuild(HOOK, async () => new Response(HOOK, { status: 404 })), /404/);
	for (const reason of [
		await requestRebuild(HOOK, refuse),
		await requestRebuild(HOOK, async () => new Response(HOOK, { status: 404 })),
		await requestRebuild('not a url SECRET', fetch),
	]) {
		assert.ok(reason);
		assert.doesNotMatch(reason, /SECRET|hooks\.example/);
	}
});

test('a missing hook is explained without a request', async () => {
	for (const hook of [undefined, '']) {
		assert.match(await requestRebuild(hook, () => assert.fail('no request expected')), /GUESTBOOK_DEPLOY_HOOK/);
	}
});

// --- the whole dialog ---

/** Runs the command on made-up rows. When the answers run out, input has ended. */
async function run({ command = 'pending', local = false, rows = [], answers = [], query, rebuild = null, stopped = () => false }) {
	const changes = [];
	const printed = [];
	const questions = [];
	let rebuilds = 0;
	const code = await runGuestbook({ command, local }, {
		ask: async (question) => {
			questions.push(question);
			return answers.shift() ?? null;
		},
		print: (text) => printed.push(text),
		query: async (sql) => {
			if (sql.startsWith('SELECT')) {
				if (rows instanceof Error) throw rows;
				return answer(rows);
			}
			changes.push(sql);
			return query ? query(sql) : answer([{ id: 1 }]);
		},
		rebuild: async () => {
			rebuilds++;
			return rebuild;
		},
		stopped,
	});
	return { code, changes, questions, rebuilds, output: printed.join('\n') };
}

const rowsOf = (count) => Array.from({ length: count }, (_, index) => ({ ...row, id: index + 1 }));

test('approve one, discard one, skip one', async () => {
	const result = await run({ rows: rowsOf(3), answers: ['a', 'd', 's', 'y'] });
	assert.deepEqual(result.changes, [actionSql({ id: 1, action: 'approve' }), actionSql({ id: 2, action: 'discard' })]);
	assert.equal(result.questions.at(-1), 'Approve 1, discard 1. Apply? [y/N]: ');
	assert.match(result.output, /^3 pending$/m);
	assert.match(result.output, /Done\. The site is rebuilding, it takes a few minutes\./);
	assert.equal(result.rebuilds, 1);
	assert.equal(result.code, 0);
});

// `npm run guestbook --local`, without the `--` before it, reaches the script as no argument at all.
test('says which database it uses before anything else', async () => {
	assert.match((await run({ rows: rowsOf(1) })).output, /^Real database/);
	assert.match((await run({ rows: rowsOf(1), local: true })).output, /^Local test database/);
});

test('take one down', async () => {
	const result = await run({ command: 'published', rows: rowsOf(2), answers: ['s', 't', 'Y'] });
	assert.deepEqual(result.changes, [actionSql({ id: 2, action: 'takedown' })]);
	assert.equal(result.rebuilds, 1);
	assert.equal(result.code, 0);
});

test('only discarding does not rebuild, and neither does --local', async () => {
	assert.equal((await run({ rows: rowsOf(1), answers: ['d', 'y'] })).rebuilds, 0);
	const local = await run({ local: true, rows: rowsOf(1), answers: ['a', 'y'] });
	assert.equal(local.changes.length, 1);
	assert.equal(local.rebuilds, 0);
	assert.doesNotMatch(local.output, /is rebuilding/);
});

test('input that ends anywhere before the confirmation changes nothing', async () => {
	for (const answers of [[], ['a'], ['a', 'a']]) {
		const result = await run({ rows: rowsOf(2), answers });
		assert.deepEqual(result.changes, []);
		assert.equal(result.rebuilds, 0);
		assert.equal(result.code, 0);
		assert.match(result.output, /Nothing changed/);
	}
});

test('empty, n and no at the confirmation change nothing', async () => {
	for (const last of ['', 'n', 'NO']) {
		const result = await run({ rows: rowsOf(1), answers: ['a', last] });
		assert.deepEqual(result.changes, [], JSON.stringify(last));
		assert.equal(result.questions.length, 2);
		assert.equal(result.rebuilds, 0);
		assert.equal(result.code, 0);
	}
});

test('a typo at the confirmation asks again and keeps the choices', async () => {
	const result = await run({ rows: rowsOf(1), answers: ['a', 'yy', 'sí', 'yes'] });
	assert.deepEqual(result.changes, [actionSql({ id: 1, action: 'approve' })]);
	assert.deepEqual(result.questions.slice(1), Array(3).fill('Approve 1. Apply? [y/N]: '));

	const left = await run({ rows: rowsOf(1), answers: ['a', 'yy'] });
	assert.deepEqual(left.changes, []);
	assert.match(left.output, /Nothing changed/);
	assert.equal(left.code, 0);
});

test('quit stops asking and confirms the choices made so far', async () => {
	const published = await run({ command: 'published', rows: rowsOf(5), answers: ['s', 't', 'q', 'y'] });
	assert.deepEqual(published.changes, [actionSql({ id: 2, action: 'takedown' })]);
	assert.equal(published.questions.at(-1), 'Take down 1. Apply? [y/N]: ');
	assert.equal(published.questions.length, 4);

	const pending = await run({ rows: rowsOf(3), answers: ['a', 'q', 'n'] });
	assert.deepEqual(pending.changes, []);
	assert.equal(pending.questions.length, 3);
	for (const { questions } of [published, pending]) assert.match(questions[0], /\[q\]uit: $/);
});

test('quit with nothing chosen changes nothing and asks no confirmation', async () => {
	for (const answers of [['q'], ['s', 'q']]) {
		const result = await run({ rows: rowsOf(3), answers: [...answers] });
		assert.deepEqual(result.changes, []);
		assert.equal(result.questions.length, answers.length);
		assert.match(result.output, /Nothing changed/);
		assert.equal(result.code, 0);
	}
});

test('an answer that was not offered asks about the same signature again', async () => {
	const result = await run({ rows: rowsOf(2), answers: ['', 'y', 't', 'd', 's', 'y'] });
	assert.deepEqual(result.changes, [actionSql({ id: 1, action: 'discard' })]);
	assert.equal(result.questions.length, 6);
});

test('nothing to review, and nothing chosen, end without a confirmation', async () => {
	const empty = await run({ rows: [] });
	assert.match(empty.output, /Nothing pending/);
	assert.match((await run({ command: 'published' })).output, /Nothing published/);
	assert.deepEqual(empty.questions, []);
	const skipped = await run({ rows: rowsOf(1), answers: ['s'] });
	assert.equal(skipped.questions.length, 1);
	for (const result of [empty, skipped]) {
		assert.deepEqual(result.changes, []);
		assert.equal(result.code, 0);
	}
});

test('a failure halfway still rebuilds for what was applied, and ends with an error', async () => {
	const result = await run({
		rows: rowsOf(5),
		answers: ['a', 'a', 'a', 'a', 'a', 'y'],
		query: (sql) => { if (sql.includes('id = 3')) throw new Error('wrangler failed: net'); return answer([{ id: 1 }]); },
	});
	assert.equal(result.changes.length, 3);
	assert.equal(result.rebuilds, 1);
	assert.match(result.output, /wrangler failed: net/);
	assert.match(result.output, /2 of 5/);
	assert.doesNotMatch(result.output, /Done/);
	assert.doesNotMatch(result.output, /no longer listed/);
	assert.match(result.output, /The site is rebuilding with the changes that were applied\.$/);
	assert.equal(result.code, 1);
});

const fails = () => { throw new Error('wrangler failed: net'); };
const REBUILD_ADVICE = 'If it is no longer listed, run `npm run guestbook -- --rebuild`.';

test('a failed change that may have been saved says how to rebuild later', async () => {
	const approve = await run({ rows: rowsOf(1), answers: ['a', 'y'], query: fails });
	const takedown = await run({ command: 'published', rows: rowsOf(1), answers: ['t', 'y'], query: fails });
	for (const result of [approve, takedown]) {
		assert.ok(result.output.includes(REBUILD_ADVICE));
		assert.equal(result.rebuilds, 0);
		assert.equal(result.code, 1);
	}
});

test('no rebuild advice when the failed change does not touch the site', async () => {
	const discard = await run({ rows: rowsOf(1), answers: ['d', 'y'], query: fails });
	const local = await run({ local: true, rows: rowsOf(1), answers: ['a', 'y'], query: fails });
	for (const result of [discard, local]) {
		assert.match(result.output, /wrangler failed: net/);
		assert.doesNotMatch(result.output, /--rebuild/);
		assert.equal(result.code, 1);
	}
});

test('a failed change and a failed rebuild are both reported', async () => {
	const result = await run({
		rows: rowsOf(2),
		answers: ['a', 'a', 'y'],
		query: (sql) => (sql.includes('id = 2') ? fails() : answer([{ id: 1 }])),
		rebuild: 'HTTP 500',
	});
	assert.match(result.output, /wrangler failed: net/);
	assert.match(result.output, /HTTP 500/);
	assert.equal(result.code, 1);
});

test('Ctrl+C while applying rebuilds for what was applied and says what was not', async () => {
	let stop = false;
	const result = await run({
		rows: rowsOf(3),
		answers: ['a', 'd', 'a', 'y'],
		query: () => { stop = true; return answer([{ id: 1 }]); },
		stopped: () => stop,
	});
	assert.equal(result.changes.length, 1);
	assert.equal(result.rebuilds, 1);
	assert.match(result.output, /Stopped: 1 of 3 changes applied\.\nApplied: Approve 1\.\nNot applied: Approve 1, discard 1\./);
	assert.doesNotMatch(result.output, /Done/);
	assert.match(result.output, /The site is rebuilding with the changes that were applied\.$/);
	assert.equal(result.code, 1);
});

test('Ctrl+C before the first change applies nothing', async () => {
	const result = await run({ rows: rowsOf(1), answers: ['a', 'y'], stopped: () => true });
	assert.deepEqual(result.changes, []);
	assert.equal(result.rebuilds, 0);
	assert.match(result.output, /Applied: nothing\.\nNot applied: Approve 1\./);
	assert.equal(result.code, 1);
});

test('says it is applying right after the y, and only then', async () => {
	assert.match((await run({ rows: rowsOf(1), answers: ['a', 'y'] })).output, /Applying…\nDone/);
	assert.doesNotMatch((await run({ rows: rowsOf(1), answers: ['a', 'n'] })).output, /Applying/);
});

test('a signature that changed in the meantime is reported and does not rebuild', async () => {
	const result = await run({ rows: rowsOf(1), answers: ['a', 'y'], query: () => answer([]) });
	assert.equal(result.rebuilds, 0);
	assert.match(result.output, /0 of 1/);
	assert.doesNotMatch(result.output, /Done/);
	assert.equal(result.code, 0);
});

test('a failed rebuild keeps the changes, explains --rebuild and ends with an error', async () => {
	const result = await run({ rows: rowsOf(1), answers: ['a', 'y'], rebuild: 'HTTP 500' });
	assert.match(result.output, /HTTP 500/);
	assert.match(result.output, /npm run guestbook -- --rebuild/);
	assert.doesNotMatch(result.output, /is rebuilding/);
	assert.equal(result.code, 1);
});

test('a list that cannot be read asks nothing and ends with an error', async () => {
	const result = await run({ rows: new Error('wrangler failed: not logged in') });
	assert.match(result.output, /wrangler failed: not logged in/);
	assert.deepEqual(result.questions, []);
	assert.equal(result.code, 1);
});

test('--rebuild only asks for a rebuild', async () => {
	const options = { command: 'rebuild', rows: new Error('the database must not be read') };
	const done = await run(options);
	assert.equal(done.rebuilds, 1);
	assert.equal(done.code, 0);
	assert.equal((await run({ ...options, rebuild: 'HTTP 500' })).code, 1);

	const local = await run({ ...options, local: true });
	assert.equal(local.rebuilds, 0);
	assert.match(local.output, /--local/);
	assert.equal(local.code, 0);
});
