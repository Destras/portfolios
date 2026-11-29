// Run: node --test src/scripts/themeFiles.test.mjs. Keeps THEMES and src/styles/themes/*.css in sync.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { THEMES } from './appearance.ts';

const dir = new URL('../styles/themes/', import.meta.url);
const files = readdirSync(dir).filter((f) => f.endsWith('.css'));

test('every theme has a CSS file', () => {
	for (const { id } of THEMES) assert.ok(files.includes(`${id}.css`), `${id}.css`);
});

test('every CSS file has a THEMES entry', () => {
	const ids = THEMES.map((t) => t.id);
	for (const f of files) assert.ok(ids.includes(f.replace(/\.css$/, '')), f);
});

test('each theme file defines its swatch variable', () => {
	for (const { id } of THEMES) {
		assert.ok(readFileSync(new URL(`${id}.css`, dir), 'utf8').includes(`--swatch-${id}`), id);
	}
});
