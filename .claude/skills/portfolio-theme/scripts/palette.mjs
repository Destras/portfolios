#!/usr/bin/env node
// Palette and contrast tools for the portfolio-theme skill. Dependency-free ESM (Node >= 22).
//
// A Palette is { bg, surface, border, text, 'text-muted', accent, 'accent-hover' },
// each { day: <css color>, night: <css color> }, mirroring the light-dark() pairs in
// src/styles/themes/<id>.css.
//
// CLI (exit 2 on bad input):
//   node palette.mjs check <palette.json>   print the contrast table; exit 1 if any pair fails
//   node palette.mjs derive "<seed>" <id>   derive a palette from a seed color, print the
//                                           table and the theme CSS; exit 1 if any pair fails
//   node palette.mjs palette "<seed>"       print the derived palette as JSON; stderr compares
//                                           the seed with the derived accent
//   node palette.mjs normalize <in.json>    print the palette as JSON with oklch() values
//   node palette.mjs fix <palette.json>     print the closest passing palette as JSON; the
//                                           changes and warnings go to stderr; exit 1 if it
//                                           cannot pass
//   node palette.mjs css <palette.json> <id> "<Name>" [--default]   print the theme CSS file
//   node palette.mjs contrast <palette.json> "<Name>"   print the styleguide `contrast` entry
//   node palette.mjs hex "<color>"          print the color as #rrggbb

import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

export const TOKENS = ['bg', 'surface', 'border', 'text', 'text-muted', 'accent', 'accent-hover'];

// WCAG AA pairs checked in both modes; labels match the styleguide `contrast` table.
// focus = accent in every theme (`--color-focus: var(--color-accent)`).
// border/bg is deliberately absent: theme borders are decorative hairlines (Salvia's is
// about 1.2:1), and no input relies on the border token alone to be seen.
export const PAIRS = [
	{ pair: 'text / bg', fg: 'text', bg: 'bg', min: 4.5 },
	{ pair: 'text-muted / bg', fg: 'text-muted', bg: 'bg', min: 4.5 },
	{ pair: 'text / surface', fg: 'text', bg: 'surface', min: 4.5 },
	{ pair: 'accent / bg', fg: 'accent', bg: 'bg', min: 4.5 },
	{ pair: 'accent-hover / bg', fg: 'accent-hover', bg: 'bg', min: 4.5 },
	{ pair: 'focus / bg', fg: 'accent', bg: 'bg', min: 3 },
];

// Pairs also drawn on `--color-surface` (cards, table rows). checkPalette, derivePalette,
// and fixPalette enforce them; the styleguide `contrast` table (contrastEntry) keeps PAIRS only.
export const SURFACE_PAIRS = [
	{ pair: 'accent / surface', fg: 'accent', bg: 'surface', min: 4.5 },
	{ pair: 'accent-hover / surface', fg: 'accent-hover', bg: 'surface', min: 4.5 },
	{ pair: 'text-muted / surface', fg: 'text-muted', bg: 'surface', min: 4.5 },
];
const CHECKED_PAIRS = [...PAIRS, ...SURFACE_PAIRS];

// Salvia (the default theme) supplies the lightness and chroma that derivePalette keeps.
const SALVIA = {
	bg: { day: 'oklch(0.9589 0.0135 145.47)', night: 'oklch(0.1801 0.0202 144.68)' },
	surface: { day: 'oklch(0.985 0.008 145)', night: 'oklch(0.22 0.020 145)' },
	border: { day: 'oklch(0.89 0.015 145)', night: 'oklch(0.32 0.020 145)' },
	'text-muted': { day: 'oklch(0.48 0.015 145)', night: 'oklch(0.72 0.015 145)' },
	text: { day: 'oklch(0.1623 0.0105 145.07)', night: 'oklch(0.96 0.0068 145.52)' },
	accent: { day: 'oklch(0.4176 0.0943 142.54)', night: 'oklch(0.836 0.0844 143.26)' },
	'accent-hover': { day: 'oklch(0.33 0.085 143)', night: 'oklch(0.90 0.070 144)' },
};

const MAX_ACCENT_CHROMA = 0.16;
const ACCEPTED = 'accepted forms: oklch(L C H), #rgb, #rrggbb, rgb(r g b), rgb(r, g, b)';

// --- Conversions (Björn Ottosson's OKLab reference matrices) ---------------------------

const srgbToLinear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);

function linearSrgbToOklab([r, g, b]) {
	const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
	const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
	const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
	return [
		0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
		1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
		0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
	];
}

function oklabToLinearSrgb([L, a, b]) {
	const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
	const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
	const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
	return [
		4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
		-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
		-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
	];
}

function oklchToLinearSrgb({ l, c, h }) {
	const rad = (h * Math.PI) / 180;
	return oklabToLinearSrgb([l, c * Math.cos(rad), c * Math.sin(rad)]);
}

const inGamut = (rgb) => rgb.every((v) => v >= -1e-4 && v <= 1 + 1e-4);

// --- Public API ---------------------------------------------------------------------------

/** Parses a CSS color into OKLCH. Throws on any form other than the accepted ones. */
export function parseColor(css) {
	const s = String(css).trim().toLowerCase();
	let m = s.match(/^oklch\(\s*([\d.]+)(%?)\s+([\d.]+)\s+([\d.]+)(?:deg)?\s*\)$/);
	if (m) {
		const l = Number(m[1]) / (m[2] ? 100 : 1);
		return { l, c: Number(m[3]), h: Number(m[4]) };
	}
	let rgb;
	if ((m = s.match(/^#([0-9a-f]{3})$/))) {
		rgb = [...m[1]].map((d) => parseInt(d + d, 16));
	} else if ((m = s.match(/^#([0-9a-f]{6})$/))) {
		rgb = [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16));
	} else if ((m = s.match(/^rgb\(\s*(\d+)\s*(?:,\s*|\s+)(\d+)\s*(?:,\s*|\s+)(\d+)\s*\)$/))) {
		rgb = [m[1], m[2], m[3]].map(Number);
		if (rgb.some((v) => v > 255)) throw new Error(`Channel out of range in "${css}"; ${ACCEPTED}`);
	} else {
		throw new Error(`Unsupported color "${css}"; ${ACCEPTED}`);
	}
	const [L, a, b] = linearSrgbToOklab(rgb.map((v) => srgbToLinear(v / 255)));
	const c = Math.hypot(a, b);
	let h = c < 1e-6 ? 0 : (Math.atan2(b, a) * 180) / Math.PI;
	if (h < 0) h += 360;
	return { l: L, c, h };
}

/** WCAG 2.x relative luminance; out-of-gamut colors are clipped per channel to sRGB. */
function luminance(css) {
	const [r, g, b] = oklchToLinearSrgb(parseColor(css)).map((v) => Math.min(1, Math.max(0, v)));
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG 2.x contrast ratio between two CSS colors (order does not matter). */
export function contrastRatio(a, b) {
	const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
	return (hi + 0.05) / (lo + 0.05);
}

/** Checks every AA pair (PAIRS and SURFACE_PAIRS) in both modes. */
export function checkPalette(p) {
	for (const t of TOKENS) {
		if (!p?.[t]?.day || !p?.[t]?.night) throw new Error(`Palette is missing ${t}.day or ${t}.night`);
	}
	const out = [];
	for (const mode of ['day', 'night']) {
		for (const { pair, fg, bg, min } of CHECKED_PAIRS) {
			const ratio = contrastRatio(p[fg][mode], p[bg][mode]);
			out.push({ pair, mode, ratio, min, pass: ratio >= min });
		}
	}
	return out;
}

const fmt = (n) => String(Number(n.toFixed(4)));
const toOklch = ({ l, c, h }) => `oklch(${fmt(l)} ${fmt(c)} ${fmt(h)})`;

// Reduces chroma (keeping L and H) until the color fits sRGB, so the emitted value is
// what browsers render and the contrast math needs no clipping.
function fitGamut({ l, c, h }) {
	if (inGamut(oklchToLinearSrgb({ l, c, h }))) return { l, c, h };
	let lo = 0;
	let hi = c;
	while (hi - lo > 1e-4) {
		const mid = (lo + hi) / 2;
		if (inGamut(oklchToLinearSrgb({ l, c: mid, h }))) lo = mid;
		else hi = mid;
	}
	return { l, c: lo, h };
}

/**
 * Derives a palette from a seed color: Salvia's lightness and chroma per token, the seed's
 * hue. The accent takes the seed's chroma (clamped to 0.16); the hover keeps Salvia's
 * hover/accent chroma ratio. Then the day accent and hover get darker (night: lighter) in
 * 0.01 steps until their pairs pass.
 */
export function derivePalette(seed) {
	const s = parseColor(seed);
	const hue = Math.round(s.h * 100) / 100;
	const accentC = Math.min(s.c, MAX_ACCENT_CHROMA);
	const p = {};
	for (const t of TOKENS) {
		p[t] = {};
		for (const mode of ['day', 'night']) {
			const base = parseColor(SALVIA[t][mode]);
			let c = base.c;
			if (t === 'accent') c = accentC;
			if (t === 'accent-hover') c = accentC * (base.c / parseColor(SALVIA.accent[mode]).c);
			p[t][mode] = { l: base.l, c, h: hue };
		}
	}
	const css = () => Object.fromEntries(TOKENS.map((t) => [t, { day: toOklch(fitGamut(p[t].day)), night: toOklch(fitGamut(p[t].night)) }]));
	for (const [mode, step] of [['day', -0.01], ['night', 0.01]]) {
		for (const t of ['accent', 'accent-hover']) {
			const pairs = CHECKED_PAIRS.filter((x) => x.fg === t);
			const fails = () => {
				const cur = css();
				return pairs.some(({ fg, bg, min }) => contrastRatio(cur[fg][mode], cur[bg][mode]) < min);
			};
			while (fails() && p[t][mode].l + step >= 0 && p[t][mode].l + step <= 1) {
				p[t][mode].l = Math.round((p[t][mode].l + step) * 100) / 100;
			}
		}
	}
	return css();
}

/** '#rrggbb' of a CSS color, clipped to sRGB (for the manifest `theme_color`). */
export function toHex(css) {
	const rgb = oklchToLinearSrgb(parseColor(css)).map((v) => Math.min(1, Math.max(0, v)));
	const enc = (v) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
	return `#${rgb.map((v) => Math.round(enc(v) * 255).toString(16).padStart(2, '0')).join('')}`;
}

/** The same palette with every value written as an in-gamut oklch() string. */
export function normalizePalette(p) {
	return Object.fromEntries(TOKENS.map((t) => [t, { day: toOklch(fitGamut(parseColor(p[t].day))), night: toOklch(fitGamut(parseColor(p[t].night))) }]));
}

/**
 * Proposes the closest passing palette: for each foreground token whose pairs fail, the
 * nearest lightness (0.01 steps, either direction; hue kept) at which all its pairs pass.
 * Backgrounds are never moved. Returns { palette, changes: [{ token, mode, from, to }], fixed }.
 */
export function fixPalette(p) {
	const palette = structuredClone(p);
	const changes = [];
	for (const mode of ['day', 'night']) {
		for (const token of ['text', 'text-muted', 'accent', 'accent-hover']) {
			const pairs = CHECKED_PAIRS.filter((x) => x.fg === token);
			const passes = (css) => pairs.every(({ bg, min }) => contrastRatio(css, palette[bg][mode]) >= min);
			if (passes(palette[token][mode])) continue;
			const base = parseColor(palette[token][mode]);
			let found;
			for (let k = 1; k <= 100 && !found; k++) {
				for (const l of [base.l - k * 0.01, base.l + k * 0.01]) {
					if (l < 0 || l > 1) continue;
					const css = toOklch(fitGamut({ ...base, l: Math.round(l * 100) / 100 }));
					if (passes(css)) {
						found = css;
						break;
					}
				}
			}
			if (found) {
				changes.push({ token, mode, from: palette[token][mode], to: found });
				palette[token][mode] = found;
			}
		}
	}
	const warnings = ['day', 'night']
		.filter((mode) => toHex(palette['accent-hover'][mode]) === toHex(palette.accent[mode]))
		.map((mode) => `accent-hover equals accent in ${mode}: hover gives no feedback`);
	return { palette, changes, fixed: checkPalette(palette).every((r) => r.pass), warnings };
}

/**
 * Seed vs the derived accent, for the forker to judge: hex of each, and `shifted` when the
 * day accent (the one a first visit sees) is far from the seed in OKLab (> 0.15), e.g.
 * bright yellow, which has to darken to olive to pass on a light background.
 */
export function seedReport(seed, p) {
	const lab = (css) => {
		const { l, c, h } = parseColor(css);
		const rad = (h * Math.PI) / 180;
		return [l, c * Math.cos(rad), c * Math.sin(rad)];
	};
	const s = lab(seed);
	const dist = (css) => Math.hypot(...lab(css).map((v, i) => v - s[i]));
	return { seed: toHex(seed), day: toHex(p.accent.day), night: toHex(p.accent.night), shifted: dist(p.accent.day) > 0.15 };
}

/** The `contrast` entry of src/data/styleguide.ts for this theme: rows in PAIRS order. */
export function contrastEntry(name, p) {
	const r = (fg, bg, mode) => `${contrastRatio(p[fg][mode], p[bg][mode]).toFixed(1)}:1`;
	return { theme: name, rows: PAIRS.map(({ pair, fg, bg, min }) => [pair, `${min}:1`, r(fg, bg, 'day'), r(fg, bg, 'night')]) };
}

/** Theme file body in the structure of src/styles/themes/salvia.css (default) or brasa.css. */
export function toCss(id, p, { isDefault, name = id.charAt(0).toUpperCase() + id.slice(1) }) {
	const order = ['bg', 'surface', 'border', 'text-muted', 'text', 'accent', 'accent-hover'];
	const selector = `${isDefault ? ':root,\n' : ''}:root[data-theme="${id}"]`;
	return [
		`/* ${name} theme${isDefault ? ' (default)' : ''}. light-dark(<day>, <night>); modes.css picks the branch via color-scheme. */`,
		`${selector} {`,
		...order.map((t) => `\t--color-${t}: light-dark(${p[t].day}, ${p[t].night});`),
		'\t--color-focus: var(--color-accent);',
		'\t--color-selection: color-mix(in oklch, var(--color-accent) 30%, transparent);',
		'\t--color-on-selection: var(--color-text);',
		'}',
		'',
		"/* Swatch for the header's theme selector: this theme's accent, defined whatever theme is active. */",
		':root {',
		`\t--swatch-${id}: light-dark(${p.accent.day}, ${p.accent.night});`,
		'}',
		'',
	].join('\n');
}

// --- CLI ---------------------------------------------------------------------------------

function printTable(results) {
	console.log('pair                 mode   ratio   min   result');
	for (const r of results) {
		console.log(`${r.pair.padEnd(20)} ${r.mode.padEnd(6)} ${r.ratio.toFixed(2).padStart(5)}  ${String(r.min).padStart(4)}   ${r.pass ? 'pass' : 'FAIL'}`);
	}
}

const readPalette = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const printJson = (p) => console.log(JSON.stringify(p, null, '\t'));
const quote = (s) => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;

function main([cmd, ...args]) {
	let results;
	if (cmd === 'palette' && args.length === 1) {
		const p = derivePalette(args[0]);
		const r = seedReport(args[0], p);
		console.error(`seed ${r.seed} -> accent day ${r.day}, night ${r.night}${r.shifted ? ' (day accent noticeably different from the seed)' : ''}`);
		printJson(p);
		return 0;
	} else if (cmd === 'normalize' && args.length === 1) {
		printJson(normalizePalette(readPalette(args[0])));
		return 0;
	} else if (cmd === 'fix' && args.length === 1) {
		const { palette, changes, fixed, warnings } = fixPalette(readPalette(args[0]));
		for (const c of changes) console.error(`${c.token.padEnd(13)} ${c.mode.padEnd(6)} ${c.from} -> ${c.to}`);
		for (const w of warnings) console.error(`warning: ${w}`);
		if (!fixed) console.error('No passing value found by moving text or accent lightness: change bg or surface.');
		printJson(palette);
		return fixed ? 0 : 1;
	} else if (cmd === 'css' && (args.length === 3 || (args.length === 4 && args[3] === '--default'))) {
		process.stdout.write(toCss(args[1], readPalette(args[0]), { isDefault: args[3] === '--default', name: args[2] }));
		return 0;
	} else if (cmd === 'contrast' && args.length === 2) {
		const { theme, rows } = contrastEntry(args[1], readPalette(args[0]));
		console.log([`\t{ theme: ${quote(theme)}, rows: [`, ...rows.map((r) => `\t\t[${r.map(quote).join(', ')}],`), '\t] },'].join('\n'));
		return 0;
	} else if (cmd === 'hex' && args.length === 1) {
		console.log(toHex(args[0]));
		return 0;
	} else if (cmd === 'check' && args.length === 1) {
		results = checkPalette(JSON.parse(fs.readFileSync(args[0], 'utf8')));
		printTable(results);
	} else if (cmd === 'derive' && args.length === 2) {
		const p = derivePalette(args[0]);
		results = checkPalette(p);
		printTable(results);
		console.log(`\n${toCss(args[1], p, { isDefault: false })}`);
	} else {
		console.error('Usage: node palette.mjs check|derive|palette|normalize|fix|css|contrast|hex ... (see the header comment)');
		return 2;
	}
	return results.every((r) => r.pass) ? 0 : 1;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === fs.realpathSync(process.argv[1])) {
	try {
		process.exitCode = main(process.argv.slice(2));
	} catch (err) {
		console.error(err.message);
		process.exitCode = 2;
	}
}
