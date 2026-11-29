// Run: node --test src/scripts/themeBootstrap.test.mjs. Plain JS; Node strips the imported modules' TS types.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { THEMES, THEME_ID_PATTERN } from './appearance.ts';
import { themeBootstrap } from './themeBootstrap.ts';

function run(stored) {
	const dataset = {};
	const document = { documentElement: { dataset } };
	const localStorage = { getItem: (key) => stored[key] ?? null };
	new Function('document', 'localStorage', themeBootstrap)(document, localStorage);
	return dataset;
}

test('bootstrap lists every theme id', () => {
	for (const { id } of THEMES) assert.ok(themeBootstrap.includes(JSON.stringify(id)), id);
});

test('every theme id matches THEME_ID_PATTERN', () => {
	for (const { id } of THEMES) assert.match(id, THEME_ID_PATTERN);
});

test('a stored theme is applied', () => {
	assert.equal(run({ theme: THEMES[1].id }).theme, THEMES[1].id);
});

test('an unknown stored theme sets nothing', () => {
	assert.equal(run({ theme: '"><script>' }).theme, undefined);
});

test('a stored mode is applied, an unknown one is not', () => {
	assert.equal(run({ mode: 'dark' }).mode, 'dark');
	assert.equal(run({ mode: 'x' }).mode, undefined);
});
