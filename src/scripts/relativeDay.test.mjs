// Run: npm test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { relativeDay } from './relativeDay.ts';

/** Local noon, `days` after 2026-01-01. */
const after = (days, hour = 12) => new Date(2026, 0, 1 + days, hour);
const es = (days, hour) => relativeDay('2026-01-01', after(days, hour), 'es');

test('days, weeks, months and years', () => {
	const expected = {
		0: 'hoy',
		1: 'ayer',
		3: 'hace 3 días',
		7: 'hace 1 semana',
		24: 'hace 3 semanas',
		30: 'hace 1 mes',
		364: 'hace 11 meses',
		365: 'hace 1 año',
		800: 'hace 2 años',
	};
	for (const [days, text] of Object.entries(expected)) assert.equal(es(Number(days)), text, `${days} days`);
});

test('English', () => {
	assert.equal(relativeDay('2026-01-01', after(0), 'en'), 'today');
	assert.equal(relativeDay('2026-01-01', after(14), 'en'), '2 weeks ago');
});

test('a day that has not started for the visitor reads as today', () => {
	assert.equal(es(-1), 'hoy');
});

test('counts calendar days, not 24-hour periods', () => {
	assert.equal(es(0, 23), 'hoy');
	assert.equal(es(1, 0), 'ayer');
});
