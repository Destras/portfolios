// Run: npm test. Plain JS so astro check needs no @types/node; Node strips the imported module's TS types.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatMonth, isoDate, pairWriting } from './writing.ts';

const entry = (id, data = {}) => ({
	id,
	data: { title: id, summary: 's', publishedAt: new Date('2026-12-22'), draft: false, ...data },
});
const pair = (name, data = {}) => [entry(`es/${name}`, data), entry(`en/${name}`, data)];
const all = { includeDrafts: true };
const published = { includeDrafts: false };

test('pairs both locales; slugs default to the file name', () => {
	const [piece] = pairWriting([entry('es/caso'), entry('en/caso', { urlSlug: 'case' })], published);
	assert.equal(piece.name, 'caso');
	assert.deepEqual(piece.slugs, { es: 'caso', en: 'case' });
	assert.equal(piece.entries.en.id, 'en/caso');
});

test('sorts newest first', () => {
	const pieces = pairWriting(
		[...pair('old', { publishedAt: new Date('2025-01-01') }), ...pair('new', { publishedAt: new Date('2026-01-01') })],
		published,
	);
	assert.deepEqual(pieces.map((p) => p.name), ['new', 'old']);
});

test('drafts are left out unless includeDrafts', () => {
	const entries = [...pair('a'), ...pair('b', { draft: true })];
	assert.deepEqual(pairWriting(entries, published).map((p) => p.name), ['a']);
	assert.equal(pairWriting(entries, all).length, 2);
});

test('no entries is valid', () => {
	assert.deepEqual(pairWriting([], published), []);
});

test('reports every problem in one error', () => {
	const entries = [entry('es/only-es'), entry('fr/other'), entry('es/deep/name')];
	assert.throws(() => pairWriting(entries, all), (e) => /only-es.*missing en/.test(e.message) && /fr\/other/.test(e.message) && /es\/deep\/name/.test(e.message));
});

test('locales must agree on draft and publishedAt', () => {
	assert.throws(() => pairWriting([entry('es/a', { draft: true }), entry('en/a')], published), /"a".*draft/);
	assert.throws(() => pairWriting([entry('es/a'), entry('en/a', { publishedAt: new Date('2026-01-01') })], published), /"a".*publishedAt/);
});

test('two pieces cannot share a URL in one locale', () => {
	assert.throws(() => pairWriting([...pair('a', { urlSlug: 'x' }), ...pair('b', { urlSlug: 'x' })], all), /"x"/);
});

test('dates are formatted in UTC', () => {
	const first = new Date('2026-12-01T00:00:00Z');
	assert.equal(formatMonth(first, 'es'), 'dic 2026');
	assert.equal(formatMonth(first, 'en'), 'Dec 2026');
	assert.equal(isoDate(first), '2026-12-01');
});

test('a draft written in one locale only is skipped with a warning, not an error', () => {
	const warnings = [];
	const entries = [...pair('ok'), entry('es/half', { draft: true })];
	const pieces = pairWriting(entries, { ...all, warn: (m) => warnings.push(m) });
	assert.deepEqual(pieces.map((p) => p.name), ['ok']);
	assert.equal(warnings.length, 1);
	assert.match(warnings[0], /"half".*missing en/);
});
