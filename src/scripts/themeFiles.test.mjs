// Run: node --test src/scripts/themeFiles.test.mjs. Keeps THEMES and src/styles/themes/*.css in sync.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { THEMES } from './appearance.ts';
import { contrast } from '../data/styleguide.ts';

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

// DEFAULT_THEME is THEMES[0]; its CSS must also own the bare `:root,` selector, or a first visit
// (no data-theme yet) paints with no theme. Two files with `:root,` would fight over the same rule.
test('only the default theme (THEMES[0]) has the bare :root, selector', () => {
	for (const { id } of THEMES) {
		const hasRoot = /^:root,\s*$/m.test(readFileSync(new URL(`${id}.css`, dir), 'utf8'));
		assert.equal(hasRoot, id === THEMES[0].id, `${id}.css ${hasRoot ? 'has' : 'lacks'} :root,`);
	}
});

test('the styleguide contrast table has one entry per theme, named as in THEMES', () => {
	assert.deepEqual(contrast.map((c) => c.theme).sort(), THEMES.map((t) => t.name).sort());
});
