import { test } from 'node:test';
import assert from 'node:assert/strict';
import { guestbookLoader } from './loader.ts';
import { samples } from './samples.ts';

const on = { mode: 'on', accountId: 'acc', databaseId: 'db', readToken: 's3cret', siteKey: 'key' };
const row = { id: 7, name: 'Ana', country: 'AR', note: 'Hola', website: null, created_at: '2026-12-01T10:00:00.000Z' };
const notCalled = () => assert.fail('read the real signatures');

/** Runs the loader over a store that already holds an entry, as Astro keeps between builds. */
async function load(mode, readApproved) {
	const store = new Map([['1', { id: '1', data: { name: 'Old' } }]]);
	const context = {
		store: { clear: () => store.clear(), set: (entry) => store.set(entry.id, entry) },
		parseData: async ({ data }) => data,
	};
	const error = await guestbookLoader(mode, readApproved).load(context).then(() => null, (e) => e);
	return { entries: [...store.values()], error };
}

test('off: no entries, and nothing is read', async () => {
	assert.deepEqual(await load({ mode: 'off' }, notCalled), { entries: [], error: null });
});

test('sample: the made-up signatures, and nothing is read', async () => {
	const { entries, error } = await load({ mode: 'sample', siteKey: 'key' }, notCalled);
	assert.equal(error, null);
	assert.deepEqual(entries.map(({ data }) => data.name), samples.map(({ name }) => name));
});

test('on: the approved rows replace the old entries', async () => {
	const asked = [];
	const { entries, error } = await load(on, async (config) => {
		asked.push(config);
		return [row];
	});
	assert.equal(error, null);
	assert.deepEqual(asked, [on]);
	const data = { id: 7, name: 'Ana', country: 'AR', note: 'Hola', website: null, createdAt: '2026-12-01T10:00:00.000Z' };
	assert.deepEqual(entries, [{ id: '7', data }]);
});

test('a failed read comes out as an error, and the old entries stay', async () => {
	const failure = new Error('D1 did not answer');
	const { entries, error } = await load(on, async () => {
		throw failure;
	});
	assert.equal(error, failure);
	assert.deepEqual(entries, [{ id: '1', data: { name: 'Old' } }]);
});
