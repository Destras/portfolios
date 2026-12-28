import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hasChoice, matchesFilter, parseFilter, spokenCount, withFilter } from './filter.ts';

test('reads the URL value', () => {
	const available = ['es', 'none'];
	assert.equal(parseFilter('es', available), 'es');
	assert.equal(parseFilter('ES', available), 'es');
	assert.equal(parseFilter('none', available), 'none');
	for (const param of [null, '', 'zz', 'ar', 'all', '__proto__']) assert.equal(parseFilter(param, available), 'all');
	assert.equal(parseFilter('none', ['es']), 'all');
});

test('writes the URL value and keeps the rest', () => {
	assert.equal(withFilter('/en/guestbook/?utm_source=x#top', 'es'), '/en/guestbook/?utm_source=x&country=es#top');
	assert.equal(withFilter('/en/guestbook/?country=es', 'all'), '/en/guestbook/');
	assert.equal(withFilter('/en/guestbook/?country=zz&utm_source=x#top', 'all'), '/en/guestbook/?utm_source=x#top');
	assert.equal(withFilter('/en/guestbook/?country=ar&country=uy', 'es'), '/en/guestbook/?country=es');
});

test('leaves the other parameters as written', () => {
	assert.equal(withFilter('/en/guestbook/?q=a%20b&flag', 'all'), '/en/guestbook/?q=a%20b&flag');
	assert.equal(withFilter('/en/guestbook/?q=a%20b&flag', 'none'), '/en/guestbook/?q=a%20b&flag&country=none');
});

test('matches rows', () => {
	assert.equal(matchesFilter('es', 'all'), true);
	assert.equal(matchesFilter('none', 'none'), true);
	assert.equal(matchesFilter('ar', 'es'), false);
});

test('offers a choice only with two groups or more', () => {
	assert.equal(hasChoice([]), false);
	assert.equal(hasChoice(['es']), false);
	assert.equal(hasChoice(['es', 'none']), true);
});

test('counts the shown signatures in words', () => {
	assert.equal(spokenCount(1, '1 signature', '{n} signatures'), '1 signature');
	assert.equal(spokenCount(3, '1 signature', '{n} signatures'), '3 signatures');
	assert.equal(spokenCount(0, '1 signature', '{n} signatures'), '0 signatures');
});
