// Run: npm test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanText, validateSignature } from './rules.ts';

const valid = { name: 'Ana', country: '', note: 'Hola', website: '' };
const check = (over) => validateSignature({ ...valid, ...over });
const family = '👨‍👩‍👧';

test('a minimal signature is valid', () => {
	assert.deepEqual(check({}), { ok: true, value: { name: 'Ana', country: null, note: 'Hola', website: null } });
});
test('limits count what people see', () => {
	assert.equal(check({ name: 'a'.repeat(40) }).ok, true);
	assert.deepEqual(check({ name: 'a'.repeat(41) }).errors, { name: 'too_long' });
	assert.equal(check({ note: 'a'.repeat(279) + family }).ok, true);
	assert.deepEqual(check({ note: 'a'.repeat(280) + family }).errors, { note: 'too_long' });
});
test('marks piled on one letter are too long', () => {
	assert.deepEqual(check({ note: 'a' + '\u0336'.repeat(2000) }).errors, { note: 'too_long' });
	assert.deepEqual(check({ name: 'a' + '\u0336'.repeat(200) }).errors, { name: 'too_long' });
});
test('blank or invisible text is required', () => {
	for (const note of ['', '   ', '\n\t', '\u200B', '\u200D']) assert.deepEqual(check({ note }).errors, { note: 'required' });
});
test('text is cleaned but HTML is kept as text', () => {
	assert.equal(cleanText('  a\r\n\n b\tc '), 'a b c');
	assert.equal(cleanText('\u202Eabc\u0007'), 'abc');
	assert.equal(cleanText(family), family);
	assert.equal(cleanText('<b>hi</b>'), '<b>hi</b>');
	assert.equal(cleanText('e\u0301'), '\u00e9');
});
test('country', () => {
	assert.equal(check({ country: 'ar' }).value.country, 'AR');
	assert.deepEqual(check({ country: 'ZZ' }).errors, { country: 'invalid' });
});
test('website', () => {
	assert.equal(check({ website: 'juan.com' }).value.website, 'https://juan.com/');
	assert.equal(check({ website: 'http://juan.com/a' }).value.website, 'http://juan.com/a');
	for (const website of ['javascript:alert(1)', 'mailto:a@b.com', 'ftp://x.com', 'localhost', 'https://user:pass@x.com', `https://x.com/${'a'.repeat(300)}`])
		assert.deepEqual(check({ website }).errors, { website: 'invalid' }, website);
});
test('website takes a scheme in any case and up to 300 characters', () => {
	assert.equal(check({ website: 'HTTP://Juan.com' }).value.website, 'http://juan.com/');
	const longest = `https://x.com/${'a'.repeat(286)}`;
	assert.equal(check({ website: longest }).value.website, longest);
	assert.deepEqual(check({ website: `${longest}a` }).errors, { website: 'invalid' });
});
test('reports every bad field, and never throws', () => {
	assert.deepEqual(validateSignature({ name: '', note: '', country: 'ZZ', website: 'x' }).errors,
		{ name: 'required', note: 'required', country: 'invalid', website: 'invalid' });
	for (const input of [null, undefined, 5, [], { name: 5, note: null }]) assert.equal(validateSignature(input).ok, false);
});
test('characters that show nothing are required', () => {
	for (const blank of ['\u3164', '\uFFA0', '\u115F', '\u1160', '\u2800'])
		assert.deepEqual(check({ name: blank, note: blank }).errors, { name: 'required', note: 'required' }, encodeURIComponent(blank));
});
test('website needs a name on both sides of a dot', () => {
	for (const website of ['.', '..', 'a.', 'localhost.', '\u3164.com'])
		assert.deepEqual(check({ website }).errors, { website: 'invalid' }, website);
});
test('removed characters leave nothing behind, and cleaning twice changes nothing', () => {
	for (const [dirty, clean] of [['a \u200E b', 'a b'], ['a \u0007 b', 'a b'], ['e\u0001\u0301', '\u00e9'], ['a\u061Cb', 'ab']]) {
		assert.equal(cleanText(dirty), clean, encodeURIComponent(dirty));
		assert.equal(cleanText(cleanText(dirty)), cleanText(dirty), encodeURIComponent(dirty));
	}
	assert.equal(cleanText('a\nb\tc\u000Bd\u000Ce\rf'), 'a b c d e f');
});
test('half of an emoji pair is removed, and whole emoji survive', () => {
	const family = '\u{1F468}\u200D\u{1F469}\u200D\u{1F467}';
	const cases = [['A\ud83d', 'A'], ['\ude00A', 'A'], ['a \ud83d b', 'a b'], ['e\ud83d\u0301', '\u00e9'], ['\ud83d\u202E\ude00', ''],
		['\ud83d\u{1F600}', '\u{1F600}'], ['\u{1F600}', '\u{1F600}'], [family, family]];
	for (const [dirty, clean] of cases) {
		assert.equal(cleanText(dirty), clean, JSON.stringify(dirty));
		assert.equal(cleanText(cleanText(dirty)), clean, JSON.stringify(dirty));
	}
	for (const half of ['\ud83d', '\ude00']) assert.deepEqual(check({ name: half, note: half }).errors, { name: 'required', note: 'required' });
});
