import { test } from 'node:test';
import assert from 'node:assert/strict';
import { countByCountry, sortNewest } from './list.ts';

const s = (id, createdAt, country = null) => ({ id, createdAt, country, name: 'A', note: 'n', website: null });

test('newest first, and the highest id wins a tie', () => {
	const list = [s(1, '2026-12-01T00:00:00Z'), s(3, '2026-11-01T00:00:00Z'), s(2, '2026-12-01T00:00:00Z')];
	assert.deepEqual(sortNewest(list).map((e) => e.id), [2, 1, 3]);
	assert.equal(list[0].id, 1); // the original is not changed
	assert.deepEqual(sortNewest([]), []);
});

test('counts by translated name, with no country last', () => {
	const list = [s(1, 'x'), s(2, 'x', 'ES'), s(3, 'x', 'DE'), s(4, 'x', 'ES')];
	assert.deepEqual(countByCountry(list, 'es', 'Sin país'), [
		{ value: 'de', label: 'Alemania', count: 1 },
		{ value: 'es', label: 'España', count: 2 },
		{ value: 'none', label: 'Sin país', count: 1 },
	]);
	assert.deepEqual(countByCountry([], 'es', 'Sin país'), []);
});

test('the order of the countries follows the language', () => {
	const list = [s(1, 'x', 'ES'), s(2, 'x', 'DE'), s(3, 'x', 'AT')];
	assert.deepEqual(countByCountry(list, 'es', '-').map((c) => c.label), ['Alemania', 'Austria', 'España']);
	assert.deepEqual(countByCountry(list, 'en', '-').map((c) => c.label), ['Austria', 'Germany', 'Spain']);
});
