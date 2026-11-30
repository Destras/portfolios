// Run: node --test src/lib/analytics/rules.test.mjs. Plain JS so astro check needs no @types/node.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prodHosts, readFlag, shouldTrack, propsFromDataset, fallbackClickEvent, socialClickEvent, scrollPercent, newThresholds } from './rules.ts';

test('prodHosts: apex and www, whichever form site.url has', () => {
	assert.deepEqual(prodHosts('https://example.com'), ['example.com', 'www.example.com']);
	assert.deepEqual(prodHosts('https://www.example.com/'), ['example.com', 'www.example.com']);
	assert.deepEqual(prodHosts('https://me.workers.dev'), ['me.workers.dev', 'www.me.workers.dev']);
});

test('readFlag: only "1" is on, and a throwing storage is off', () => {
	assert.equal(readFlag(() => '1'), true);
	assert.equal(readFlag(() => null), false);
	assert.equal(readFlag(() => 'true'), false);
	assert.equal(readFlag(() => { throw new Error('blocked'); }), false);
});

test('shouldTrack: production host, a key, no webdriver, no notrack', () => {
	const ok = { hostname: 'example.com', siteUrl: 'https://example.com', key: 'phc_x', webdriver: false, notrack: false };
	assert.equal(shouldTrack(ok), true);
	assert.equal(shouldTrack({ ...ok, hostname: 'www.example.com' }), true);
	for (const hostname of ['localhost', 'preview.me.workers.dev', 'example.com.evil.test']) assert.equal(shouldTrack({ ...ok, hostname }), false, hostname);
	assert.equal(shouldTrack({ ...ok, key: undefined }), false);
	assert.equal(shouldTrack({ ...ok, key: '' }), false);
	assert.equal(shouldTrack({ ...ok, webdriver: true }), false);
	assert.equal(shouldTrack({ ...ok, notrack: true }), false);
});

test('propsFromDataset: drops track and empties, snake_cases keys', () => {
	assert.deepEqual(propsFromDataset({ track: 'cv_click', location: 'hero', format: 'pdf', projectSlug: 'x', empty: '', missing: undefined }), {
		location: 'hero',
		format: 'pdf',
		project_slug: 'x',
	});
});

test('fallbackClickEvent: mailto, outbound, and nothing for same-host links', () => {
	assert.deepEqual(fallbackClickEvent({ protocol: 'mailto:', host: '', hostname: '' }, 'example.com'), { name: 'email_click', props: { location: 'untagged' } });
	assert.deepEqual(fallbackClickEvent({ protocol: 'https:', host: 'github.com', hostname: 'github.com' }, 'example.com'), { name: 'outbound_click', props: { domain: 'github.com' } });
	assert.equal(fallbackClickEvent({ protocol: 'https:', host: 'example.com', hostname: 'example.com' }, 'example.com'), null);
	assert.equal(fallbackClickEvent({ protocol: 'tel:', host: '', hostname: '' }, 'example.com'), null);
});

test('socialClickEvent: by hostname', () => {
	assert.equal(socialClickEvent('https://www.linkedin.com/in/someone/'), 'linkedin_click');
	assert.equal(socialClickEvent('https://github.com/someone'), 'github_click');
	assert.equal(socialClickEvent('https://mastodon.social/@someone'), null);
	assert.equal(socialClickEvent('https://notgithub.com/x'), null);
	assert.equal(socialClickEvent('not a url'), null);
});

test('scrollPercent: short pages are 100, never NaN or above 100', () => {
	assert.equal(scrollPercent(0, 800, 0), 100);
	assert.equal(scrollPercent(0, 800, 600), 100);
	assert.equal(scrollPercent(0, 800, 3200), 25);
	assert.equal(scrollPercent(2400, 800, 3200), 100);
	assert.equal(scrollPercent(5000, 800, 3200), 100);
});

test('newThresholds: 1% tolerance, each threshold once, ascending', () => {
	assert.deepEqual(newThresholds(10, new Set()), []);
	assert.deepEqual(newThresholds(24, new Set()), [25]);
	assert.deepEqual(newThresholds(100, new Set([25])), [50, 75, 100]);
	assert.deepEqual(newThresholds(100, new Set([25, 50, 75, 100])), []);
});

test("propsFromDataset: Astro's scoped-style attributes are not event properties", () => {
	assert.deepEqual(propsFromDataset({ track: 'cv_click', location: 'hero', astroCid5qqjv3h6: 'true', astroCidXil7xq2g: '' }), { location: 'hero' });
});
