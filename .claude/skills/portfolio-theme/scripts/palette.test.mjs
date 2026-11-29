// Run: npm test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { contrast } from '../../../../src/data/styleguide.ts';
import { THEMES } from '../../../../src/scripts/appearance.ts';
import { parseColor, contrastRatio, checkPalette, derivePalette, toCss, toHex, normalizePalette, fixPalette, contrastEntry, seedReport } from './palette.mjs';

const root = fileURLToPath(new URL('../../../../', import.meta.url));
const TOKENS = ['bg', 'surface', 'border', 'text', 'text-muted', 'accent', 'accent-hover'];

// Reads block 1 of a theme CSS text into a Palette ({ token: { day, night } }).
function paletteFromText(css, label) {
	const p = {};
	for (const t of TOKENS) {
		const m = css.match(new RegExp(`--color-${t}:\\s*light-dark\\((oklch\\([^)]*\\)),\\s*(oklch\\([^)]*\\))\\)`));
		assert.ok(m, `token ${t} not found in ${label}`);
		p[t] = { day: m[1], night: m[2] };
	}
	return p;
}

const paletteFromCss = (id) => paletteFromText(fs.readFileSync(`${root}src/styles/themes/${id}.css`, 'utf8'), `${id}.css`);

// The shipped themes as fixtures, so these tests survive a fork that replaces them
// (portfolio-theme can delete brasa.css or salvia.css). Live files are covered by the
// THEMES and styleguide loops below.
const FIXTURES = {
	salvia: `/* Salvia theme (default). light-dark(<day>, <night>); modes.css picks the branch via color-scheme. */
:root,
:root[data-theme="salvia"] {
	--color-bg: light-dark(oklch(0.9589 0.0135 145.47), oklch(0.1801 0.0202 144.68));
	--color-surface: light-dark(oklch(0.985 0.008 145), oklch(0.22 0.020 145));
	--color-border: light-dark(oklch(0.89 0.015 145), oklch(0.32 0.020 145));
	--color-text-muted: light-dark(oklch(0.48 0.015 145), oklch(0.72 0.015 145));
	--color-text: light-dark(oklch(0.1623 0.0105 145.07), oklch(0.96 0.0068 145.52));
	--color-accent: light-dark(oklch(0.4176 0.0943 142.54), oklch(0.836 0.0844 143.26));
	--color-accent-hover: light-dark(oklch(0.33 0.085 143), oklch(0.90 0.070 144));
	--color-focus: var(--color-accent);
	--color-selection: color-mix(in oklch, var(--color-accent) 30%, transparent);
	--color-on-selection: var(--color-text);
}

/* Swatch for the header's theme selector: this theme's accent, defined whatever theme is active. */
:root {
	--swatch-salvia: light-dark(oklch(0.4176 0.0943 142.54), oklch(0.836 0.0844 143.26));
}
`,
	brasa: `/* Brasa theme. light-dark(<day>, <night>); modes.css picks the branch via color-scheme. */
:root[data-theme="brasa"] {
	--color-bg: light-dark(oklch(0.9905 0.0026 106.45), oklch(0.1208 0.0066 107.35));
	--color-surface: light-dark(oklch(0.965 0.004 60), oklch(0.17 0.006 60));
	--color-border: light-dark(oklch(0.90 0.005 40), oklch(0.28 0.007 40));
	--color-text-muted: light-dark(oklch(0.50 0.008 10), oklch(0.70 0.008 10));
	--color-text: light-dark(oklch(0.2339 0.0095 6.49), oklch(0.9026 0.0067 5.64));
	--color-accent: light-dark(oklch(0.55 0.178 38.5), oklch(0.6545 0.1945 38.5));
	--color-accent-hover: light-dark(oklch(0.46 0.149 38.5), oklch(0.72 0.18 40));
	/* Focus = accent (5.1:1 on light bg; the earlier fixed focus color was 3.4:1). */
	--color-focus: var(--color-accent);
	--color-selection: color-mix(in oklch, var(--color-accent) 30%, transparent);
	--color-on-selection: var(--color-text);
}

/* Swatch for the header's theme selector: this theme's accent, defined whatever theme is active. */
:root {
	--swatch-brasa: light-dark(oklch(0.55 0.178 38.5), oklch(0.6545 0.1945 38.5));
}
`,
};
const fixture = (id) => paletteFromText(FIXTURES[id], `${id} fixture`);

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
		const id = THEMES.find((t) => t.name === theme)?.id;
		assert.ok(id, `styleguide theme "${theme}" has no THEMES entry with that name`);
		const p = paletteFromCss(id);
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
	const results = checkPalette(fixture('salvia'));
	assert.ok(results.length >= 12);
	assert.deepEqual(new Set(results.map((r) => r.mode)), new Set(['day', 'night']));
	for (const r of results) assert.ok(r.pass, `${r.pair} ${r.mode}: ${r.ratio.toFixed(2)} < ${r.min}`);
});

test('checkPalette: every theme in THEMES passes every pair in both modes', () => {
	for (const { id } of THEMES) for (const r of checkPalette(paletteFromCss(id))) assert.ok(r.pass, `${id} ${r.pair} ${r.mode}`);
});

test('checkPalette: Brasa passes every pair in both modes', () => {
	for (const r of checkPalette(fixture('brasa'))) assert.ok(r.pass, `${r.pair} ${r.mode}`);
});

test('checkPalette: a low-contrast accent fails', () => {
	const p = fixture('salvia');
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
	const salvia = fixture('salvia');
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
	const css = toCss('salvia', fixture('salvia'), { isDefault: true });
	assert.match(css, /^:root,\n:root\[data-theme="salvia"\] \{$/m);
});

test('toCss round-trips Salvia token values', () => {
	const salvia = fixture('salvia');
	const css = toCss('salvia', salvia, { isDefault: true });
	const file = FIXTURES.salvia;
	for (const t of TOKENS) {
		const line = `--color-${t}: light-dark(${salvia[t].day}, ${salvia[t].night});`;
		assert.ok(css.includes(line), line);
	}
	const swatch = file.match(/--swatch-salvia: .*;/)[0];
	assert.ok(css.includes(swatch), swatch);
});

test('toCss: names the theme in the header comment', () => {
	const css = toCss('oceano', derivePalette('#1f6feb'), { isDefault: true, name: 'Océano' });
	assert.match(css, /^\/\* Océano theme \(default\)\./);
});

test("toHex: Salvia's day accent is the manifest theme color", () => {
	assert.equal(toHex('oklch(0.4176 0.0943 142.54)'), '#2a5927');
	assert.equal(toHex('#1F6FEB'), '#1f6feb');
});

test('normalizePalette: converts every value to oklch, contrast unchanged', () => {
	const hex = Object.fromEntries(Object.entries(fixture('brasa')).map(([t, v]) => [t, { day: toHex(v.day), night: toHex(v.night) }]));
	const p = normalizePalette(hex);
	for (const t of TOKENS) for (const mode of ['day', 'night']) assert.match(p[t][mode], /^oklch\([\d.]+ [\d.]+ [\d.]+\)$/);
	const before = checkPalette(hex);
	checkPalette(p).forEach((r, i) => assert.ok(Math.abs(r.ratio - before[i].ratio) < 0.05, r.pair));
});

test('fixPalette: moves only the failing token to the closest passing lightness', () => {
	const p = fixture('salvia');
	p.accent.day = 'oklch(0.8 0.1 145)';
	const { palette, changes, fixed } = fixPalette(p);
	assert.equal(fixed, true);
	assert.deepEqual(changes.map((c) => `${c.token} ${c.mode}`), ['accent day']);
	for (const r of checkPalette(palette)) assert.ok(r.pass, `${r.pair} ${r.mode}`);
	// closest: one step lighter fails again
	const l = parseColor(palette.accent.day).l;
	const worse = structuredClone(palette);
	worse.accent.day = `oklch(${(l + 0.01).toFixed(2)} 0.1 145)`;
	assert.ok(checkPalette(worse).some((r) => !r.pass));
});

test('fixPalette: a passing palette has no changes', () => {
	const { changes, fixed } = fixPalette(fixture('brasa'));
	assert.equal(fixed, true);
	assert.deepEqual(changes, []);
});

test('fixPalette: text that must contrast a dark bg and a white surface cannot be fixed', () => {
	const p = fixture('salvia');
	p.bg.day = 'oklch(0.15 0 0)';
	p.surface.day = 'oklch(1 0 0)';
	p.text.day = 'oklch(0.5 0 0)';
	assert.equal(fixPalette(p).fixed, false);
});

test('contrastEntry: reproduces every styleguide contrast entry from its theme file', () => {
	for (const want of contrast) {
		const { id } = THEMES.find((t) => t.name === want.theme);
		const entry = contrastEntry(want.theme, paletteFromCss(id));
		assert.equal(entry.theme, want.theme);
		// Same pairs and minimums in the same order; ratios within 0.1 (hand-rounded tables).
		assert.deepEqual(entry.rows.map((r) => r.slice(0, 2)), want.rows.map((r) => r.slice(0, 2)));
		entry.rows.forEach((row, i) => {
			for (const k of [2, 3]) {
				assert.match(row[k], /^\d+\.\d:1$/);
				assert.ok(Math.abs(parseFloat(row[k]) - parseFloat(want.rows[i][k])) <= 0.1 + 1e-9, `${want.theme} ${row[0]}: ${row[k]} vs ${want.rows[i][k]}`);
			}
		});
	}
});

// --- CLI: the commands the portfolio-theme skill runs ---------------------------------------
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';

const script = fileURLToPath(new URL('./palette.mjs', import.meta.url));
const cli = (...args) => spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' });
const tmpJson = (obj) => {
	const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'palette-')), 'p.json');
	fs.writeFileSync(f, JSON.stringify(obj));
	return f;
};

test('CLI palette: prints the derived palette as JSON that check accepts', () => {
	const r = cli('palette', '#1f6feb');
	assert.equal(r.status, 0, r.stderr);
	const f = tmpJson(JSON.parse(r.stdout));
	assert.equal(cli('check', f).status, 0);
});

test('CLI normalize, fix: hex in, oklch out; fix reports the change and exits 0', () => {
	const p = fixture('salvia');
	p.accent.day = '#a8d5a2';
	const n = cli('normalize', tmpJson(p));
	assert.equal(n.status, 0, n.stderr);
	assert.match(JSON.parse(n.stdout).accent.day, /^oklch\(/);
	const f = tmpJson(JSON.parse(n.stdout));
	assert.equal(cli('check', f).status, 1);
	const x = cli('fix', f);
	assert.equal(x.status, 0, x.stderr);
	assert.match(x.stderr, /accent\s+day\s+oklch\(.*\)\s+->\s+oklch\(/);
	assert.equal(cli('check', tmpJson(JSON.parse(x.stdout))).status, 0);
});

test('CLI css: --default emits :root, and the given name', () => {
	const f = tmpJson(derivePalette('#1f6feb'));
	const r = cli('css', f, 'oceano', 'Océano', '--default');
	assert.equal(r.status, 0, r.stderr);
	assert.match(r.stdout, /^:root,\n:root\[data-theme="oceano"\] \{$/m);
	assert.match(r.stdout, /Océano theme \(default\)/);
	assert.doesNotMatch(cli('css', f, 'oceano', 'Océano').stdout, /^:root,$/m);
});

test('CLI contrast: prints a styleguide entry in the file format', () => {
	const r = cli('contrast', tmpJson(fixture('brasa')), 'Brasa');
	assert.equal(r.status, 0, r.stderr);
	assert.ok(r.stdout.startsWith("\t{ theme: 'Brasa', rows: [\n"), r.stdout);
	assert.ok(r.stdout.trimEnd().endsWith('] },'));
	assert.equal(r.stdout.split('\n')[1], "\t\t['text / bg', '4.5:1', '16.3:1', '15.1:1'],");
});

test('CLI hex', () => {
	const r = cli('hex', 'oklch(0.4176 0.0943 142.54)');
	assert.equal(r.stdout.trim(), '#2a5927');
});

test('contrastEntry equals checkPalette ratios rounded to one decimal, for derived palettes', () => {
	for (const seed of ['#1f6feb', '#ffff00', '#ff0000']) {
		const p = derivePalette(seed);
		const check = checkPalette(p);
		const { rows } = contrastEntry('X', p);
		rows.forEach(([pair, min, day, night]) => {
			const d = check.find((r) => r.pair === pair && r.mode === 'day');
			const n = check.find((r) => r.pair === pair && r.mode === 'night');
			assert.equal(min, `${d.min}:1`);
			assert.equal(day, `${d.ratio.toFixed(1)}:1`, `${seed} ${pair} day`);
			assert.equal(night, `${n.ratio.toFixed(1)}:1`, `${seed} ${pair} night`);
		});
	}
});

test('seedReport: flags yellow (becomes olive), not Salvia green', () => {
	const y = seedReport('#ffff00', derivePalette('#ffff00'));
	assert.equal(y.seed, '#ffff00');
	assert.match(y.day, /^#[0-9a-f]{6}$/);
	assert.match(y.night, /^#[0-9a-f]{6}$/);
	assert.equal(y.shifted, true);
	const b = seedReport('#2a5927', derivePalette('#2a5927'));
	assert.equal(b.shifted, false);
});

test('CLI palette: reports seed vs derived accent on stderr', () => {
	const r = cli('palette', '#ffff00');
	assert.match(r.stderr, /seed #ffff00 -> accent day #[0-9a-f]{6}, night #[0-9a-f]{6}/);
	assert.match(r.stderr, /noticeably different/);
	assert.doesNotMatch(cli('palette', '#2a5927').stderr, /noticeably different/);
});

test('fixPalette: warns when accent-hover equals accent', () => {
	const p = fixture('salvia');
	p['accent-hover'].day = p.accent.day;
	const { warnings } = fixPalette(p);
	assert.deepEqual(warnings, ['accent-hover equals accent in day: hover gives no feedback']);
	assert.deepEqual(fixPalette(fixture('salvia')).warnings, []);
});

test('checkPalette: checks accent, accent-hover, and text-muted on surface', () => {
	const p = fixture('salvia');
	// A surface far from bg: every pair on bg still passes, the surface pairs fail.
	p.surface.day = 'oklch(0.45 0.01 145)';
	const failing = checkPalette(p).filter((r) => !r.pass).map((r) => `${r.pair} ${r.mode}`);
	for (const pair of ['accent / surface', 'accent-hover / surface', 'text-muted / surface']) assert.ok(failing.includes(`${pair} day`), `${pair} day not reported: ${failing}`);
	assert.ok(!failing.some((f) => f.includes('/ bg')), failing.join(', '));
});

test('contrastEntry: surface pairs stay out of the styleguide table', () => {
	const { rows } = contrastEntry('Salvia', fixture('salvia'));
	assert.deepEqual(rows.map((r) => r[0]), ['text / bg', 'text-muted / bg', 'text / surface', 'accent / bg', 'accent-hover / bg', 'focus / bg']);
});
