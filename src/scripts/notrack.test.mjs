// Run: node --test src/scripts/notrack.test.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NOTRACK_KEY, notrackCookie } from './notrack.ts';

test('the flag name matches what the analytics gate reads', () => assert.equal(NOTRACK_KEY, 'notrack'));

test('the cookie lasts a year when on and is expired when off', () => {
	assert.equal(notrackCookie(true), 'notrack=1; Path=/; Max-Age=31536000; SameSite=Lax; Secure');
	assert.equal(notrackCookie(false), 'notrack=; Path=/; Max-Age=0; SameSite=Lax; Secure');
});
