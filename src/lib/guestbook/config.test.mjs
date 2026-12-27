import { test } from 'node:test';
import assert from 'node:assert/strict';
import { guestbookMode } from './config.ts';

const env = { GUESTBOOK_ACCOUNT_ID: 'acc', GUESTBOOK_DATABASE_ID: 'db', GUESTBOOK_READ_TOKEN: 's3cret', PUBLIC_TURNSTILE_SITE_KEY: 'key' };
const build = { dev: false, sample: false };

test('off with no values, on with all four', () => {
	assert.deepEqual(guestbookMode({}, build), { mode: 'off' });
	assert.deepEqual(guestbookMode(env, build), { mode: 'on', accountId: 'acc', databaseId: 'db', readToken: 's3cret', siteKey: 'key' });
});

test('some values: names the missing ones and shows no value', () => {
	assert.throws(() => guestbookMode({ ...env, GUESTBOOK_DATABASE_ID: '' }, build), (e) => {
		assert.match(e.message, /GUESTBOOK_DATABASE_ID/);
		assert.doesNotMatch(e.message, /s3cret|GUESTBOOK_ACCOUNT_ID/);
		return true;
	});
});

test('one value alone: names the other three', () => {
	assert.throws(() => guestbookMode({ PUBLIC_TURNSTILE_SITE_KEY: 'key' }, build), (e) => {
		assert.match(e.message, /GUESTBOOK_ACCOUNT_ID, GUESTBOOK_DATABASE_ID, GUESTBOOK_READ_TOKEN$/);
		return true;
	});
});

test('dev and the sample flag never use real values', () => {
	const sample = { mode: 'sample', siteKey: '1x00000000000000000000BB' };
	assert.deepEqual(guestbookMode(env, { dev: true, sample: false }), sample);
	assert.deepEqual(guestbookMode(env, { dev: false, sample: true }), sample);
});

test('dev and the sample flag ignore an incomplete setup', () => {
	const partial = { GUESTBOOK_READ_TOKEN: 's3cret' };
	assert.equal(guestbookMode(partial, { dev: true, sample: false }).mode, 'sample');
	assert.equal(guestbookMode(partial, { dev: false, sample: true }).mode, 'sample');
});
