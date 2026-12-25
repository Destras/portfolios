// Run: npm test. Plain JS so astro check needs no @types/node; Node strips the imported module's TS types.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
	buildVisiblePieces,
	filterVisible,
	findDraftsInProgress,
	findProblems,
	formatMonth,
	isoDate,
	joinKinds,
	pairByLocale,
	pickPieces,
	sortNewestFirst,
} from './writing.ts';

/** Frozen all the way down: a function that mutates its input throws (test files are strict-mode modules). */
function deepFreeze(value) {
	if (value && typeof value === 'object' && !(value instanceof Date)) Object.values(value).forEach(deepFreeze);
	return Object.freeze(value);
}

const entry = (id, data = {}) => ({
	id,
	data: { title: id, listSummary: 'l', publishedAt: new Date('2026-12-22'), draft: false, ...data },
});
const pair = (name, data = {}) => [entry(`es/${name}`, data), entry(`en/${name}`, data)];
const names = (pieces) => pieces.map((p) => p.name);
const pairing = (...entries) => pairByLocale(deepFreeze(entries));

// pairByLocale

test('pairByLocale joins both locales; slugs default to the file name', () => {
	const { pieces, incomplete, misplaced } = pairing(entry('es/caso'), entry('en/caso', { urlSlug: 'case' }));
	assert.deepEqual(names(pieces), ['caso']);
	assert.deepEqual(pieces[0].slugs, { es: 'caso', en: 'case' });
	assert.equal(pieces[0].entries.en.id, 'en/caso');
	assert.deepEqual([incomplete, misplaced], [[], []]);
});

test('pairByLocale sets apart one-locale pieces and files outside a locale folder', () => {
	const { pieces, incomplete, misplaced } = pairing(entry('es/half'), entry('fr/other'), entry('es/deep/name'));
	assert.deepEqual(pieces, []);
	assert.deepEqual(incomplete.map(({ name, missing }) => ({ name, missing })), [{ name: 'half', missing: ['en'] }]);
	assert.deepEqual(misplaced.map((e) => e.id), ['fr/other', 'es/deep/name']);
});

// findProblems

test('findProblems is empty for valid pieces', () => {
	assert.deepEqual(findProblems(deepFreeze(pairing(...pair('a'), ...pair('b')))), []);
});

test('findProblems reports a published piece without a locale, and misplaced files', () => {
	const problems = findProblems(pairing(entry('es/only-es'), entry('fr/other')));
	assert.equal(problems.length, 2);
	assert.ok(problems.some((p) => /"only-es".*missing en/.test(p)));
	assert.ok(problems.some((p) => /"fr\/other"/.test(p)));
});

test('findProblems reports locales that disagree on draft or publishedAt', () => {
	assert.match(findProblems(pairing(entry('es/a', { draft: true }), entry('en/a')))[0], /"a".*draft/);
	assert.match(findProblems(pairing(entry('es/a'), entry('en/a', { publishedAt: new Date('2026-01-01') })))[0], /"a".*publishedAt/);
});

test('findProblems reports two pieces with the same URL in one locale', () => {
	const problems = findProblems(pairing(entry('es/a'), entry('en/a', { urlSlug: 'x' }), entry('es/b'), entry('en/b', { urlSlug: 'x' })));
	assert.equal(problems.length, 1);
	assert.match(problems[0], /"a".*"b".*en.*"x"/);
});

// findDraftsInProgress

test('a draft in one locale only is in progress, not a problem', () => {
	const halfDraft = pairing(entry('es/half', { draft: true }), entry('es/published'));
	assert.equal(findDraftsInProgress(halfDraft).length, 1);
	assert.match(findDraftsInProgress(halfDraft)[0], /"half".*missing en/);
	assert.ok(!findProblems(halfDraft).some((p) => p.includes('half')));
});

// filterVisible

test('filterVisible leaves drafts out unless includeDrafts', () => {
	const pieces = deepFreeze(pairing(...pair('a'), ...pair('b', { draft: true })).pieces);
	assert.deepEqual(names(filterVisible(pieces, { includeDrafts: false })), ['a']);
	assert.deepEqual(names(filterVisible(pieces, { includeDrafts: true })), ['a', 'b']);
});

// sortNewestFirst

test('sortNewestFirst returns a new list and keeps the original order untouched', () => {
	const pieces = deepFreeze(
		pairing(...pair('old', { publishedAt: new Date('2025-01-01') }), ...pair('new', { publishedAt: new Date('2026-01-01') })).pieces,
	);
	assert.deepEqual(names(sortNewestFirst(pieces)), ['new', 'old']);
	assert.deepEqual(names(pieces), ['old', 'new']);
});

// buildVisiblePieces

test('buildVisiblePieces pairs, filters and sorts', () => {
	const entries = deepFreeze([
		...pair('old', { publishedAt: new Date('2025-01-01') }),
		...pair('draft', { draft: true }),
		...pair('new', { publishedAt: new Date('2026-01-01') }),
		entry('es/half', { draft: true }),
	]);
	const { pieces, warnings } = buildVisiblePieces(entries, { includeDrafts: false });
	assert.deepEqual(names(pieces), ['new', 'old']);
	assert.equal(warnings.length, 1);
});

test('buildVisiblePieces accepts no entries', () => {
	assert.deepEqual(buildVisiblePieces([], { includeDrafts: false }), { pieces: [], warnings: [] });
});

test('buildVisiblePieces throws one error with every problem, drafts included', () => {
	const entries = [entry('es/only-es'), entry('fr/other'), entry('es/bad', { draft: true }), entry('en/bad')];
	assert.throws(
		() => buildVisiblePieces(entries, { includeDrafts: false }),
		(e) => /^Writing check failed:/.test(e.message) && /only-es/.test(e.message) && /fr\/other/.test(e.message) && /"bad".*draft/.test(e.message),
	);
});

// joinKinds

test('joinKinds joins the kinds in order', () => {
	const [studies, notes] = [pairing(...pair('study')).pieces, pairing(...pair('note')).pieces];
	assert.deepEqual(names(joinKinds(studies, notes)), ['study', 'note']);
	assert.deepEqual(joinKinds([], []), []);
});

test('joinKinds throws when a note and a case study share a URL', () => {
	const studies = pairing(...pair('study', { urlSlug: 'same' })).pieces;
	const notes = pairing(entry('es/note', { urlSlug: 'same' }), entry('en/note')).pieces;
	assert.throws(() => joinKinds(studies, notes), /"study" and "note" share the es URL slug "same"/);
});

// Dates

test('dates are formatted in UTC', () => {
	const first = new Date('2026-12-01T00:00:00Z');
	assert.equal(formatMonth(first, 'es'), 'dic 2026');
	assert.equal(formatMonth(first, 'en'), 'Dec 2026');
	assert.equal(isoDate(first), '2026-12-01');
});

test('pickPieces keeps the order of the names', () => {
	const pieces = [{ name: 'a' }, { name: 'b' }, { name: 'c' }];
	assert.deepEqual(pickPieces(pieces, ['c', 'a']), [{ name: 'c' }, { name: 'a' }]);
	assert.deepEqual(pickPieces(pieces, []), []);
});

test('pickPieces names the piece that is missing or unpublished', () => {
	assert.throws(() => pickPieces([{ name: 'a' }], ['a', 'nope']), /"nope".*featuredWriting/);
});
