import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
	checkForm,
	isRepeated,
	keepLoaded,
	nextAttempt,
	oneAtATime,
	orFailed,
	readAnswer,
	recheck,
	rememberSent,
	spokenCounter,
	toMessages,
	tokenRequests,
	withLimit,
} from './submission.ts';

const value = { name: 'Ana', country: 'AR', note: 'Hola', website: null };
const typed = { name: 'Ana', country: 'AR', note: 'Hola', website: '' };

function fakeStorage() {
	const items = new Map();
	return { getItem: (key) => items.get(key) ?? null, setItem: (key, text) => void items.set(key, text) };
}

test('the same content keeps its id, changed content gets a new one', () => {
	let n = 0;
	const newId = () => `id-${++n}`;
	const first = nextAttempt(null, value, newId);
	assert.equal(nextAttempt(first, { ...value }, newId).id, 'id-1');
	assert.equal(nextAttempt(first, { ...value, note: 'Otra' }, newId).id, 'id-2');
	for (const change of [{ name: 'Eva' }, { country: null }, { website: 'https://a.com/' }])
		assert.notEqual(nextAttempt(first, { ...value, ...change }, newId).id, 'id-1');
});

test('recognizes the last note sent', () => {
	const storage = fakeStorage();
	assert.equal(isRepeated(storage, value), false);
	rememberSent(storage, value);
	assert.equal(isRepeated(storage, value), true);
	assert.equal(isRepeated(storage, { ...value, note: 'Otra' }), false);
	assert.equal(isRepeated(storage, { ...value, name: 'Eva' }), false);
	assert.equal(isRepeated(storage, { ...value, country: null }), true, 'only the name and the note count');
});

test('blocked storage does not throw', () => {
	const blocked = { getItem() { throw new Error(); }, setItem() { throw new Error(); } };
	assert.equal(isRepeated(blocked, value), false);
	assert.doesNotThrow(() => rememberSent(blocked, value));
});

test('reads every answer', () => {
	assert.deepEqual(readAnswer(201, { ok: true }), { kind: 'saved' });
	assert.deepEqual(readAnswer(422, { error: 'invalid', fields: { note: 'too_long' } }), { kind: 'fields', errors: { note: 'too_long' } });
	assert.deepEqual(readAnswer(429, { error: 'rate_limited' }), { kind: 'general', message: 'rateLimited' });
	for (const [status, body] of [[403, {}], [503, null], [200, '<html>'], [422, {}]])
		assert.deepEqual(readAnswer(status, body), { kind: 'general', message: 'failed' });
});

test('a 422 without an error the form can show is a general failure', () => {
	for (const fields of [{ note: 'other' }, { other: 'required' }, { name: 'invalid' }, null, 'note'])
		assert.deepEqual(readAnswer(422, { fields }), { kind: 'general', message: 'failed' });
	assert.deepEqual(readAnswer(422, { fields: { other: 'required', name: 'required' } }), { kind: 'fields', errors: { name: 'required' } });
});

test('each field and code has its message', () => {
	assert.deepEqual(toMessages({ name: 'required', note: 'required', country: 'invalid', website: 'invalid' }), {
		name: 'nameRequired',
		note: 'noteRequired',
		country: 'countryInvalid',
		website: 'websiteInvalid',
	});
	assert.deepEqual(toMessages({ name: 'too_long', note: 'too_long' }), { name: 'nameTooLong', note: 'noteTooLong' });
});

test('checks the form before sending', () => {
	const storage = fakeStorage();
	assert.deepEqual(checkForm(typed, storage), { ok: true, value });
	assert.deepEqual(checkForm({ ...typed, name: ' ' }, storage), { ok: false, messages: { name: 'nameRequired' } });
	rememberSent(storage, value);
	assert.deepEqual(checkForm({ ...typed, note: ' Hola ' }, storage), { ok: false, messages: { note: 'repeated' } });
});

test('typing checks again only a field that shows an error', () => {
	const storage = fakeStorage();
	const empty = { name: '', country: '', note: '', website: '' };
	assert.deepEqual(recheck({}, 'name', empty, storage), {});
	const shown = { name: 'nameRequired', note: 'noteRequired' };
	assert.deepEqual(recheck(shown, 'name', { ...empty, name: 'A' }, storage), { note: 'noteRequired' });
	assert.deepEqual(recheck(shown, 'name', { ...empty, name: 'a'.repeat(41) }, storage), { name: 'nameTooLong', note: 'noteRequired' });
	// An error only the server found goes away with the change.
	assert.deepEqual(recheck({ country: 'countryInvalid' }, 'country', typed, storage), {});
});

test('a note over the limit is flagged while typing', () => {
	const storage = fakeStorage();
	assert.deepEqual(recheck({}, 'note', { ...typed, note: 'a'.repeat(280) }, storage), {});
	assert.deepEqual(recheck({}, 'note', { ...typed, note: 'a'.repeat(281) }, storage), { note: 'noteTooLong' });
});

test('changing the name or the note removes the repeated message', () => {
	const storage = fakeStorage();
	rememberSent(storage, value);
	const shown = { note: 'repeated' };
	assert.deepEqual(recheck(shown, 'note', { ...typed, note: 'Otra' }, storage), {});
	assert.deepEqual(recheck(shown, 'name', { ...typed, name: 'Eva' }, storage), {});
	assert.deepEqual(recheck(shown, 'website', { ...typed, website: 'a.com' }, storage), shown);
});

test('the counter speaks from 20 characters left', () => {
	const texts = { charactersLeft: '{n} left', characterLeft: 'one left', tooLong: 'too long' };
	assert.equal(spokenCounter(259, texts), '');
	assert.equal(spokenCounter(260, texts), '20 left');
	assert.equal(spokenCounter(279, texts), 'one left');
	assert.equal(spokenCounter(280, texts), '0 left');
	assert.equal(spokenCounter(281, texts), 'too long');
});

test('a second send while one is running is ignored, and works again after a failure', async () => {
	let runs = 0, fail;
	const send = oneAtATime(() => { runs++; return new Promise((_, reject) => { fail = reject; }); });
	const first = send();
	await send();
	assert.equal(runs, 1);
	fail(new Error('net'));
	await first.catch(() => {});
	send().catch(() => {});
	assert.equal(runs, 2);
});

/** Lets pending promise callbacks run. */
const settle = () => new Promise((resolve) => setImmediate(resolve));

test('a token goes to the request that asked for it, once', async () => {
	const tokens = tokenRequests(15_000);
	let asked = 0;
	const request = () => tokens.request(async () => {}, () => asked++);
	const first = request();
	await settle();
	tokens.succeed('t1');
	assert.equal(await first, 't1');
	tokens.succeed('late');
	tokens.fail();
	const second = request();
	await settle();
	assert.equal(asked, 2);
	tokens.succeed('t2');
	assert.equal(await second, 't2');
});

test('no token in time is a failure, and what arrives later does nothing', async (t) => {
	t.mock.timers.enable({ apis: ['setTimeout'] });
	const tokens = tokenRequests(15_000);
	let ready, asked = 0;
	const request = tokens.request(() => new Promise((resolve) => { ready = resolve; }), () => asked++);
	let ended = false;
	request.catch(() => (ended = true));
	t.mock.timers.tick(14_999);
	await settle();
	assert.equal(ended, false);
	t.mock.timers.tick(1);
	await assert.rejects(request);
	// The script finished loading after the attempt ended.
	ready();
	await settle();
	assert.equal(asked, 0);
	assert.doesNotThrow(() => tokens.succeed('late'));
});

test('a challenge error, a failed load and a failed start end the request', async () => {
	const tokens = tokenRequests(15_000);
	const challenge = tokens.request(async () => {}, () => {});
	tokens.fail();
	await assert.rejects(challenge);
	await assert.rejects(tokens.request(async () => { throw new Error('blocked'); }, () => {}));
	await assert.rejects(tokens.request(async () => {}, () => { throw new Error('widget'); }));
});

/** A load that the test ends by hand. */
function manualLoads() {
	const loads = [];
	const load = () => new Promise((resolve, reject) => loads.push({ resolve, reject }));
	return { loads, load };
}

test('after a load that never ends, the next request loads again', async (t) => {
	t.mock.timers.enable({ apis: ['setTimeout'] });
	const { loads, load } = manualLoads();
	const script = keepLoaded(load);
	const tokens = tokenRequests(15_000);
	const asked = [];
	const request = () => tokens.request(script.get, (ready) => asked.push(ready), script.dropPending);

	const first = request();
	t.mock.timers.tick(15_000);
	await assert.rejects(first);
	const second = request();
	assert.equal(loads.length, 2);
	loads[1].resolve('new');
	await settle();
	tokens.succeed('t');
	assert.equal(await second, 't');
	assert.deepEqual(asked, ['new']);
});

test('an old load that ends late does not touch the newer one', async () => {
	for (const end of ['resolve', 'reject']) {
		const { loads, load } = manualLoads();
		const script = keepLoaded(load);
		script.get().catch(() => {});
		script.dropPending();
		const newer = script.get();
		loads[0][end](end === 'resolve' ? 'old' : new Error('old'));
		await settle();
		assert.equal(script.get(), newer, end);
		loads[1].resolve('new');
		assert.equal(await script.get(), 'new', end);
		assert.equal(loads.length, 2, end);
	}
});

test('a finished load is kept after a failed challenge, a failed load is not', async () => {
	const { loads, load } = manualLoads();
	const script = keepLoaded(load);
	const failed = script.get();
	assert.equal(script.get(), failed, 'a load in progress is shared');
	loads[0].reject(new Error('blocked'));
	await assert.rejects(failed);
	script.get();
	loads[1].resolve('ready');
	await settle();
	script.dropPending();
	assert.equal(await script.get(), 'ready');
	assert.equal(loads.length, 2);
});

test('a request that hangs is aborted at the limit, and the rest is left alone', async (t) => {
	t.mock.timers.enable({ apis: ['setTimeout'] });
	let signal;
	let ended = false;
	const hung = withLimit(25_000, (s) => { signal = s; return new Promise(() => {}); });
	hung.catch(() => (ended = true));
	t.mock.timers.tick(24_999);
	await settle();
	assert.equal(ended, false);
	assert.equal(signal.aborted, false);
	t.mock.timers.tick(1);
	await assert.rejects(hung);
	assert.equal(signal.aborted, true);

	assert.equal(await withLimit(25_000, async (s) => { signal = s; return 'answer'; }), 'answer');
	t.mock.timers.tick(25_000);
	assert.equal(signal.aborted, false, 'the timer is cleared');
	await assert.rejects(withLimit(25_000, async () => { throw new Error('net'); }), /net/);
});

test('an unexpected exception is a general failure', async () => {
	const failed = { kind: 'general', message: 'failed' };
	assert.deepEqual(await orFailed(() => { throw new Error('before the request'); }), failed);
	assert.deepEqual(await orFailed(async () => { throw new Error('later'); }), failed);
	assert.deepEqual(await orFailed(async () => ({ kind: 'saved' })), { kind: 'saved' });
});
