// Run: node --test src/worker.test.mjs. Plain JS so astro check needs no @types/node; Node strips the imported module's TS types.
import { test } from 'node:test';
import assert from 'node:assert/strict';
// The worker is domain-agnostic: it only reads the request URL, so any origin works.
import worker, { redirectToPreferredLocale } from './worker.ts';

const request = (url, init) => new Request(url, init);

test('redirects Spanish browsers to /es/ with 307', () => {
	const res = redirectToPreferredLocale(request('https://example.com/', { headers: { 'Accept-Language': 'es-AR' } }));
	assert.equal(res.status, 307);
	assert.equal(res.headers.get('location'), 'https://example.com/es/');
});

test('redirects everyone else to /en/', () => {
	const res = redirectToPreferredLocale(request('https://example.com/'));
	assert.equal(res.status, 307);
	assert.equal(res.headers.get('location'), 'https://example.com/en/');
});

test('keeps the query string', () => {
	const res = redirectToPreferredLocale(request('https://example.com/?utm_source=linkedin'));
	assert.equal(res.headers.get('location'), 'https://example.com/en/?utm_source=linkedin');
});

test('is never cached by language', () => {
	const res = redirectToPreferredLocale(request('https://example.com/'));
	assert.equal(res.headers.get('vary'), 'Accept-Language');
	assert.equal(res.headers.get('cache-control'), 'no-store');
});

test('answers HEAD the same way', () => {
	const res = redirectToPreferredLocale(request('https://example.com/', { method: 'HEAD', headers: { 'Accept-Language': 'es' } }));
	assert.equal(res.status, 307);
	assert.equal(res.headers.get('location'), 'https://example.com/es/');
});

test('default export is a module worker', () => {
	assert.equal(typeof worker.fetch, 'function');
});
