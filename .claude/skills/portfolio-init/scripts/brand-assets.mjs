#!/usr/bin/env node
// Brand asset generator for the portfolio-init skill: favicon set and OG image from initials
// and theme colors, rendered with @resvg/resvg-js.
//
// CLI:
//   node brand-assets.mjs --name "<name>" --title "<title>" --bg <color> --fg <color> \
//     --accent <color> --out <dir>
// Colors accept anything palette.mjs parses (oklch(), #rgb, #rrggbb, rgb()); they are
// converted to hex before rendering because resvg does not understand oklch().

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';
import { parseColor } from '../../portfolio-theme/scripts/palette.mjs';

/** First letter of the first and last words, uppercased. */
export function initials(name) {
	const words = String(name).trim().split(/\s+/).filter(Boolean);
	if (!words.length) throw new Error('Name is empty; cannot derive initials');
	const first = [...words[0]][0];
	const last = [...words[words.length - 1]][0];
	return (words.length === 1 ? first : first + last).toUpperCase();
}

const esc = (s) =>
	String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Any color palette.mjs accepts -> #rrggbb (OKLCH converted, clipped to sRGB). */
export function toHex(css) {
	const { l, c, h } = parseColor(css);
	const rad = (h * Math.PI) / 180;
	const a = c * Math.cos(rad);
	const b = c * Math.sin(rad);
	const L = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
	const M = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
	const S = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
	const lin = [
		4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S,
		-1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S,
		-0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S,
	];
	return (
		'#' +
		lin
			.map((v) => {
				const x = Math.min(1, Math.max(0, v));
				const g = x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055;
				return Math.round(g * 255).toString(16).padStart(2, '0');
			})
			.join('')
	);
}

export function faviconSvg({ initials: text, bg, fg }) {
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
<rect width="64" height="64" rx="12" fill="${esc(bg)}"/>
<text x="32" y="32" text-anchor="middle" dominant-baseline="central" font-family="sans-serif" font-size="30" font-weight="700" fill="${esc(fg)}">${esc(text)}</text>
</svg>
`;
}

const OG_WIDTH = 1040; // usable width: x 80 -> 1120
const CHAR_EM = 0.58; // rough average glyph width in em for bold sans-serif

/** Splits text into at most two lines at the word boundary closest to the middle. */
function wrapTwo(text) {
	const words = text.trim().split(/\s+/);
	if (words.length < 2) return [text];
	let best = 1;
	let bestDiff = Infinity;
	for (let i = 1; i < words.length; i++) {
		const diff = Math.abs(words.slice(0, i).join(' ').length - words.slice(i).join(' ').length);
		if (diff < bestDiff) [best, bestDiff] = [i, diff];
	}
	return [words.slice(0, best).join(' '), words.slice(best).join(' ')];
}

/** Font size and lines so the text fits OG_WIDTH: shrink to `floor`, then wrap onto two lines. */
function fitText(text, base, floor) {
	const fit = (t) => Math.floor(OG_WIDTH / ([...t].length * CHAR_EM));
	const size = Math.min(base, fit(text));
	if (size >= floor) return { size, lines: [text] };
	const lines = wrapTwo(text);
	return { size: Math.max(Math.min(base, ...lines.map(fit)), 20), lines };
}

export function ogSvg({ name, title, bg, fg, accent }) {
	const n = fitText(String(name).trim(), 88, 52);
	const t = fitText(String(title).trim(), 40, 26);
	const nameLh = n.size * 1.1;
	const nameTop = n.lines.length - 1; // extra lines stack upward so the last baseline stays at y=360
	const nameText = n.lines
		.map((l, i) => `<text x="80" y="${Math.round(360 - (nameTop - i) * nameLh)}" font-family="sans-serif" font-size="${n.size}" font-weight="700" fill="${esc(fg)}">${esc(l)}</text>`)
		.join('\n');
	const titleText = t.lines
		.map((l, i) => `<text x="80" y="${Math.round(430 + i * t.size * 1.25)}" font-family="sans-serif" font-size="${t.size}" fill="${esc(accent)}">${esc(l)}</text>`)
		.join('\n');
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630" width="1200" height="630">
<rect width="1200" height="630" fill="${esc(bg)}"/>
<rect x="80" y="${Math.round(250 - nameTop * nameLh)}" width="96" height="8" fill="${esc(accent)}"/>
${nameText}
${titleText}
</svg>
`;
}

function renderPng(svg, width) {
	const resvg = new Resvg(svg, {
		font: { loadSystemFonts: true, defaultFontFamily: 'Helvetica' },
		fitTo: { mode: 'width', value: width },
	});
	return resvg.render().asPng();
}

/** One PNG wrapped in an ICO container (ICONDIR + one ICONDIRENTRY + PNG bytes). */
function pngToIco(png, size) {
	const head = Buffer.alloc(22);
	head.writeUInt16LE(0, 0); // reserved
	head.writeUInt16LE(1, 2); // type: icon
	head.writeUInt16LE(1, 4); // image count
	head[6] = size; // width
	head[7] = size; // height
	head.writeUInt16LE(1, 10); // color planes
	head.writeUInt16LE(32, 12); // bits per pixel
	head.writeUInt32LE(png.length, 14);
	head.writeUInt32LE(22, 18); // data offset
	return Buffer.concat([head, png]);
}

export async function writeAssets({ name, title, colors, outDir }) {
	const bg = toHex(colors.bg);
	const fg = toHex(colors.fg);
	const accent = toHex(colors.accent);
	const fav = faviconSvg({ initials: initials(name), bg, fg });
	fs.mkdirSync(outDir, { recursive: true });
	const out = [];
	const put = (file, data) => {
		const p = path.join(outDir, file);
		fs.writeFileSync(p, data);
		out.push(p);
	};
	put('favicon.svg', fav);
	put('favicon.ico', pngToIco(renderPng(fav, 32), 32));
	put('apple-touch-icon.png', renderPng(fav, 180));
	put('icon-192.png', renderPng(fav, 192));
	put('icon-512.png', renderPng(fav, 512));
	put('og.png', renderPng(ogSvg({ name, title, bg, fg, accent }), 1200));
	return out;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
	const args = {};
	for (let i = 2; i < process.argv.length; i += 2) args[process.argv[i].replace(/^--/, '')] = process.argv[i + 1];
	const missing = ['name', 'title', 'bg', 'fg', 'accent', 'out'].filter((k) => !args[k]);
	if (missing.length) {
		console.error(`Missing: ${missing.map((k) => '--' + k).join(', ')}`);
		process.exit(2);
	}
	try {
		const files = await writeAssets({
			name: args.name,
			title: args.title,
			colors: { bg: args.bg, fg: args.fg, accent: args.accent },
			outDir: args.out,
		});
		console.log(files.join('\n'));
	} catch (e) {
		console.error(e.message);
		process.exit(1);
	}
}
