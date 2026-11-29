// Run: npm test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { site } from './site.ts';

test('site.url is an origin without trailing slash', () => {
	assert.match(site.url, /^https:\/\/[^/]+$/);
});

test('site.name is not empty', () => {
	assert.ok(site.name.length > 0);
});

test('every social profile is an https link', () => {
	for (const p of site.socialProfiles) assert.ok(p.href.startsWith('https://'), p.href);
});

test('cvHref is null or an existing PDF under public/', () => {
	if (site.cvHref === null) return;
	assert.ok(site.cvHref.startsWith('/') && site.cvHref.endsWith('.pdf'));
	assert.ok(fs.existsSync(`public${site.cvHref}`));
});
