// Run: npm test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { formatDay, isSectionKey, parseChangelog } from './changelog.ts';

const both = (text) => ({ es: text, en: text });
const entry = (version, data = {}) => ({ version, publishedAt: '2026-12-22', title: both('t'), description: both('d'), ...data });
const versions = (raw) => parseChangelog(raw).map((e) => e.version);

test('sorts by version, newest first, numerically and within the same day', () => {
	assert.deepEqual(versions([entry('1.9.0'), entry('1.10.0'), entry('1.9.1'), entry('2.0.0')]), ['2.0.0', '1.10.0', '1.9.1', '1.9.0']);
});

test('an empty changelog is valid', () => {
	assert.deepEqual(parseChangelog([]), []);
});

test('rejects a missing or empty translation', () => {
	assert.throws(() => parseChangelog([entry('1.0.0', { title: { es: 'solo' } })]));
	assert.throws(() => parseChangelog([entry('1.0.0', { description: { es: 'd', en: '' } })]));
});

test('rejects versions that are not major.minor.patch', () => {
	for (const version of ['1.0', 'v1.0.0', '01.0.0', '1.0.0-beta', '']) assert.throws(() => parseChangelog([entry(version)]), version);
});

test('rejects a repeated version, and names it', () => {
	assert.throws(() => parseChangelog([entry('1.0.0'), entry('1.0.0')]), /1\.0\.0 is repeated/);
});

test('rejects an impossible date', () => {
	assert.throws(() => parseChangelog([entry('1.0.0', { publishedAt: '2026-02-30' })]));
});

test('rejects a version dated before an older version', () => {
	const raw = [entry('1.0.0', { publishedAt: '2026-12-22' }), entry('1.1.0', { publishedAt: '2026-12-01' })];
	assert.throws(() => parseChangelog(raw), /1\.1\.0 is dated before 1\.0\.0/);
});

test('a link goes to a section or to an https URL', () => {
	for (const to of ['writing', 'https://example.com/x']) assert.equal(parseChangelog([entry('1.0.0', { link: { to, label: both('l') } })])[0].link.to, to);
	for (const to of ['nope', 'http://example.com', '/es/escritos/', 'toString'])
		assert.throws(() => parseChangelog([entry('1.0.0', { link: { to, label: both('l') } })]), to);
	assert.ok(isSectionKey('writing') && !isSectionKey('https://example.com'));
});

test('rejects unknown keys, so a typo never goes unnoticed', () => {
	assert.throws(() => parseChangelog([entry('1.0.0', { links: [] })]));
});

test('formatDay does not shift the day', () => {
	assert.equal(formatDay('2026-12-01', 'es'), '1 dic 2026');
	assert.equal(formatDay('2026-12-22', 'en'), 'Dec 22, 2026');
});

test('src/data/changelog.json is valid', () => {
	parseChangelog(JSON.parse(readFileSync(new URL('../data/changelog.json', import.meta.url), 'utf8')));
});
