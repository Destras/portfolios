// Run: npm test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { contrast } from '../../../../src/data/styleguide.ts';
import { parseColor, contrastRatio, checkPalette, derivePalette, toCss } from './palette.mjs';

const root = fileURLToPath(new URL('../../../../', import.meta.url));
const TOKENS = ['bg', 'surface', 'border', 'text', 'text-muted', 'accent', 'accent-hover'];

// Reads block 1 of a theme CSS file into a Palette ({ token: { day, night } }).
function paletteFromCss(id) {
	const css = fs.readFileSync(`${root}src/styles/themes/${id}.css`, 'utf8');
	const p = {};
	for (const t of TOKENS) {
		const m = css.match(new RegExp(`--color-${t}:\\s*light-dark\\((oklch\\([^)]*\\)),\\s*(oklch\\([^)]*\\))\\)`));
		assert.ok(m, `token ${t} not found in ${id}.css`);
		p[t] = { day: m[1], night: m[2] };
	}
	return p;
}

// Styleguide pair label -> [foreground token, background token].
const PAIRS = {
	'text / bg': ['text', 'bg'],
	'text-muted / bg': ['text-muted', 'bg'],
	'text / surface': ['text', 'surface'],
	'accent / bg': ['accent', 'bg'],
	'accent-hover / bg': ['accent-hover', 'bg'],
	'focus / bg': ['accent', 'bg'], // focus = accent in every theme
};

test('contrastRatio: black on white is 21', () => {
	assert.ok(Math.abs(contrastRatio('#000', '#fff') - 21) <= 0.01);
	assert.ok(Math.abs(contrastRatio('#fff', '#000') - 21) <= 0.01);
});

for (const { theme, rows } of contrast) {
	test(`contrastRatio reproduces the styleguide table for ${theme}`, () => {
		const p = paletteFromCss(theme.toLowerCase());
		for (const [pair, , day, night] of rows) {
			const [fg, bg] = PAIRS[pair];
			for (const [mode, expected] of [['day', day], ['night', night]]) {
				const got = contrastRatio(p[fg][mode], p[bg][mode]);
				const want = parseFloat(expected);
				assert.ok(Math.abs(got - want) <= 0.1, `${theme} ${pair} ${mode}: got ${got.toFixed(2)}, styleguide ${want}`);
			}
		}
	});
}

test('parseColor: #ffffff is white', () => {
	const c = parseColor('#ffffff');
	assert.ok(Math.abs(c.l - 1) < 0.001);
	assert.ok(c.c < 0.001);
});

test('parseColor: accepts oklch, #rgb, rgb() with spaces and commas', () => {
	assert.deepEqual(parseColor('oklch(0.5 0.1 120)'), { l: 0.5, c: 0.1, h: 120 });
	const a = parseColor('#f00');
	const b = parseColor('rgb(255 0 0)');
	const d = parseColor('rgb(255, 0, 0)');
	for (const x of [b, d]) {
		assert.ok(Math.abs(x.l - a.l) < 1e-9 && Math.abs(x.c - a.c) < 1e-9 && Math.abs(x.h - a.h) < 1e-9);
	}
	assert.ok(Math.abs(a.l - 0.628) < 0.001); // OKLCH red is about L 0.628
});

test('parseColor: rejects other forms and names the accepted ones', () => {
	assert.throws(() => parseColor('hsl(0 0% 0%)'), /oklch.*#rgb.*rgb/s);
	assert.throws(() => parseColor('red'));
});

test('checkPalette: Salvia passes every pair in both modes', () => {
	const results = checkPalette(paletteFromCss('salvia'));
	assert.ok(results.length >= 12);
	assert.deepEqual(new Set(results.map((r) => r.mode)), new Set(['day', 'night']));
	for (const r of results) assert.ok(r.pass, `${r.pair} ${r.mode}: ${r.ratio.toFixed(2)} < ${r.min}`);
});

test('checkPalette: Brasa passes every pair in both modes', () => {
	for (const r of checkPalette(paletteFromCss('brasa'))) assert.ok(r.pass, `${r.pair} ${r.mode}`);
});

test('checkPalette: a low-contrast accent fails', () => {
	const p = paletteFromCss('salvia');
	p.accent.day = 'oklch(0.8 0.1 145)';
	const failing = checkPalette(p).filter((r) => !r.pass).map((r) => `${r.pair} ${r.mode}`);
	assert.ok(failing.includes('accent / bg day'));
	assert.ok(failing.includes('focus / bg day'));
});

test('derivePalette: yellow seed yields a passing palette', () => {
	const p = derivePalette('#ffff00');
	assert.deepEqual(Object.keys(p).sort(), [...TOKENS].sort());
	for (const r of checkPalette(p)) assert.ok(r.pass, `${r.pair} ${r.mode}: ${r.ratio.toFixed(2)}`);
});

test('derivePalette: a few hues all pass', () => {
	for (const seed of ['#1f6feb', '#ff0000', '#00ffff', '#808080', 'oklch(0.7 0.3 300)']) {
		for (const r of checkPalette(derivePalette(seed))) assert.ok(r.pass, `${seed} ${r.pair} ${r.mode}`);
	}
});

test("derivePalette: Salvia's accent keeps Salvia's lightness", () => {
	const salvia = paletteFromCss('salvia');
	const p = derivePalette(salvia.accent.day);
	for (const t of TOKENS) {
		for (const mode of ['day', 'night']) {
			const got = parseColor(p[t][mode]).l;
			const want = parseColor(salvia[t][mode]).l;
			assert.ok(Math.abs(got - want) <= 0.02, `${t} ${mode}: ${got} vs ${want}`);
		}
	}
});

test('derivePalette: accent chroma is clamped to 0.16', () => {
	const p = derivePalette('oklch(0.6 0.3 30)');
	assert.ok(parseColor(p.accent.day).c <= 0.16);
	assert.ok(parseColor(p.accent.night).c <= 0.16);
});

test('toCss: non-default theme mirrors the brasa.css structure', () => {
	const css = toCss('ocean', derivePalette('#1f6feb'), { isDefault: false });
	assert.match(css, /^:root\[data-theme="ocean"\] \{$/m);
	assert.match(css, /--swatch-ocean: light-dark\(/);
	assert.doesNotMatch(css, /^:root,$/m);
	for (const line of ['--color-focus: var(--color-accent);', '--color-selection: color-mix(in oklch, var(--color-accent) 30%, transparent);', '--color-on-selection: var(--color-text);']) {
		assert.ok(css.includes(line), line);
	}
	for (const t of TOKENS) assert.match(css, new RegExp(`--color-${t}: light-dark\\(oklch\\([^)]+\\), oklch\\([^)]+\\)\\);`));
	assert.match(css, /^:root \{$/m); // bare swatch block
});

test('toCss: default theme prefixes block 1 with :root,', () => {
	const css = toCss('salvia', paletteFromCss('salvia'), { isDefault: true });
	assert.match(css, /^:root,\n:root\[data-theme="salvia"\] \{$/m);
});

test('toCss round-trips Salvia token values', () => {
	const salvia = paletteFromCss('salvia');
	const css = toCss('salvia', salvia, { isDefault: true });
	const file = fs.readFileSync(`${root}src/styles/themes/salvia.css`, 'utf8');
	for (const t of TOKENS) {
		const line = `--color-${t}: light-dark(${salvia[t].day}, ${salvia[t].night});`;
		assert.ok(css.includes(line), line);
	}
	const swatch = file.match(/--swatch-salvia: .*;/)[0];
	assert.ok(css.includes(swatch), swatch);
});
