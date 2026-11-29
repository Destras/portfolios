import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { initials, faviconSvg, ogSvg, writeAssets } from './brand-assets.mjs';

const SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const colors = { bg: '#101418', fg: '#f2f2f2', accent: 'oklch(0.7 0.15 150)' };

test('initials', () => {
	assert.equal(initials('Juan Ignacio Werkalec'), 'JW');
	assert.equal(initials('Prince'), 'P');
	assert.throws(() => initials(''));
	assert.throws(() => initials('   '));
});

test('faviconSvg contains initials and is svg', () => {
	const svg = faviconSvg({ initials: 'JW', bg: '#000', fg: '#fff' });
	assert.match(svg, /<svg/);
	assert.match(svg, />JW</);
	assert.match(svg, /<\/svg>/);
});

test('ogSvg is 1200x630 and escapes text', () => {
	const svg = ogSvg({ name: 'A & B', title: 'Dev <x>', bg: '#000', fg: '#fff', accent: '#0f0' });
	assert.match(svg, /width="1200"/);
	assert.match(svg, /A &amp; B/);
	assert.doesNotMatch(svg, /<x>/);
});

test('writeAssets writes 6 valid files', async () => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'brand-'));
	const files = await writeAssets({ name: 'Juan Werkalec', title: 'Engineer', colors, outDir: dir });
	assert.equal(files.length, 6);
	const sizes = { 'apple-touch-icon.png': [180, 180], 'icon-192.png': [192, 192], 'icon-512.png': [512, 512], 'og.png': [1200, 630] };
	for (const [f, [w, h]] of Object.entries(sizes)) {
		const b = fs.readFileSync(path.join(dir, f));
		assert.ok(b.subarray(0, 8).equals(SIG), f);
		assert.equal(b.readUInt32BE(16), w, f);
		assert.equal(b.readUInt32BE(20), h, f);
	}
	const ico = fs.readFileSync(path.join(dir, 'favicon.ico'));
	assert.ok(ico.subarray(0, 6).equals(Buffer.from([0, 0, 1, 0, 1, 0])));
	assert.ok(ico.subarray(22, 30).equals(SIG));
	assert.equal(ico.readUInt32LE(14), ico.length - 22);
	assert.match(fs.readFileSync(path.join(dir, 'favicon.svg'), 'utf8'), /<svg/);
});
