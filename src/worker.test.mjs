// Run: node --test src/worker.test.mjs. Plain JS so astro check needs no @types/node; Node strips the imported module's TS types.
import { test } from 'node:test';
import assert from 'node:assert/strict';
// The worker is domain-agnostic: it only reads the request URL, so any origin works.
import worker, { isIngestPath, redirectToPreferredLocale, upstreamRequest } from './worker.ts';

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

test('only /relay and /relay/* are proxy paths', () => {
	for (const p of ['/relay', '/relay/', '/relay/e/', '/relay/static/recorder.js']) assert.equal(isIngestPath(p), true, p);
	for (const p of ['/', '/relayed', '/relay-foo', '/en/relay/']) assert.equal(isIngestPath(p), false, p);
});

test('events go to the API host with the query string kept', () => {
	const { url } = upstreamRequest(request('https://example.com/relay/e/?ip=1&ver=1.2', { method: 'POST', body: '{}' }));
	assert.equal(url, 'https://us.i.posthog.com/e/?ip=1&ver=1.2');
});

test('/static/ and /array/ go to the assets host', () => {
	assert.equal(upstreamRequest(request('https://example.com/relay/static/recorder.js')).url, 'https://us-assets.i.posthog.com/static/recorder.js');
	assert.equal(upstreamRequest(request('https://example.com/relay/array/phc_x/config.js')).url, 'https://us-assets.i.posthog.com/array/phc_x/config.js');
});

test('bare /relay maps to the API root', () => {
	assert.equal(upstreamRequest(request('https://example.com/relay')).url, 'https://us.i.posthog.com/');
});

test('cookies are dropped and the visitor IP is forwarded', () => {
	const { init } = upstreamRequest(
		request('https://example.com/relay/e/', { method: 'POST', body: '{}', headers: { Cookie: 'notrack=1', 'CF-Connecting-IP': '203.0.113.7', 'Content-Type': 'application/json' } }),
	);
	const headers = new Headers(init.headers);
	assert.equal(headers.get('cookie'), null);
	assert.equal(headers.get('x-forwarded-for'), '203.0.113.7');
	assert.equal(headers.get('content-type'), 'application/json');
	assert.equal(init.method, 'POST');
	assert.ok(init.body);
});

test('GET and HEAD carry no body', () => {
	assert.equal(upstreamRequest(request('https://example.com/relay/static/x.js')).init.body, undefined);
	assert.equal(upstreamRequest(request('https://example.com/relay/static/x.js', { method: 'HEAD' })).init.body, undefined);
});

test('the router still redirects / and hands unknown paths to the assets binding', async () => {
	const env = { ASSETS: { fetch: async () => new Response('asset') } };
	assert.equal((await worker.fetch(request('https://example.com/'), env)).status, 307);
	assert.equal(await (await worker.fetch(request('https://example.com/en/'), env)).text(), 'asset');
});

test('the router sends /relay paths to PostHog, not to the assets binding', async (t) => {
	const calls = [];
	t.mock.method(globalThis, 'fetch', async (url) => {
		calls.push(url);
		return new Response('upstream');
	});
	const env = { ASSETS: { fetch: async () => new Response('asset') } };
	const res = await worker.fetch(request('https://example.com/relay/e/?v=1', { method: 'POST', body: '{}' }), env);
	assert.equal(await res.text(), 'upstream');
	assert.deepEqual(calls, ['https://us.i.posthog.com/e/?v=1']);
});

test('wrangler.jsonc sends the ingest path to the Worker', async () => {
	const { readFileSync } = await import('node:fs');
	const { INGEST_PATH } = await import('./lib/analytics/config.ts');
	const config = readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8');
	const runWorkerFirst = config.match(/"run_worker_first":\s*(\[[^\]]*\])/)?.[1] ?? '[]';
	assert.ok(JSON.parse(runWorkerFirst).includes(`${INGEST_PATH}/*`), runWorkerFirst);
});

test('the router sends /api/guestbook to the guestbook, and lookalikes to the assets binding', async () => {
	const env = { ASSETS: { fetch: async () => new Response('asset') } };
	const ctx = { waitUntil() {} };
	// Without the D1 binding the guestbook answers 404: enough to tell who answered.
	const res = await worker.fetch(request('https://example.com/api/guestbook?x=1', { method: 'POST', body: '{}' }), env, ctx);
	assert.equal(res.status, 404);
	assert.equal(res.headers.get('cache-control'), 'no-store');
	for (const path of ['/api/guestbook-x', '/api/guestbook/', '/api/guestbook/1', '/api', '/en/api/guestbook']) {
		assert.equal(await (await worker.fetch(request(`https://example.com${path}`), env, ctx)).text(), 'asset', path);
	}
});

test('a signature goes through the router with the real fetch and ctx', async (t) => {
	// Cloudflare's fetch throws "Illegal invocation" when it is called as a method of another object.
	t.mock.method(globalThis, 'fetch', async function () {
		assert.ok(this === undefined || this === globalThis, 'fetch called as a method');
		return Response.json({ success: true });
	});
	const waiting = [];
	const sent = [];
	const statement = { bind: () => statement, first: async () => ({ pending: 0 }), run: async () => ({ meta: { changes: 1 } }) };
	const env = {
		ASSETS: { fetch: async () => new Response('asset') },
		GUESTBOOK_DB: { prepare: () => statement },
		GUESTBOOK_EMAIL: { send: async (message) => void sent.push(message) },
		TURNSTILE_SECRET: 'x',
		GUESTBOOK_EMAIL_TO: 'to@example.com',
		GUESTBOOK_EMAIL_FROM: 'from@example.com',
	};
	const body = JSON.stringify({ submissionId: crypto.randomUUID(), name: 'Ana', note: 'Hola', token: 'x' });
	const headers = { Origin: 'https://example.com', 'Content-Type': 'application/json' };
	const res = await worker.fetch(request('https://example.com/api/guestbook', { method: 'POST', headers, body }), env, {
		waitUntil: (promise) => void waiting.push(promise),
	});
	assert.equal(res.status, 201);
	assert.equal(waiting.length, 1);
	await Promise.all(waiting);
	assert.equal(sent.length, 1);
});

test('wrangler.jsonc has the guestbook path with all its bindings, or nothing of the guestbook', async () => {
	const { readFileSync } = await import('node:fs');
	const { GUESTBOOK_PATH } = await import('./worker/guestbook.ts');
	const text = readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8');
	const config = JSON.parse(text.replace(/^\s*\/\/.*$/gm, ''));
	const paths = config.assets.run_worker_first;
	const parts = [paths.includes(GUESTBOOK_PATH), 'd1_databases' in config, 'ratelimits' in config, 'send_email' in config];
	// A fork: portfolio-init removes the four together, so none of the owner's account is left.
	if (!parts.includes(true)) return assert.deepEqual(paths, ['/', '/relay/*']);
	assert.deepEqual(paths, ['/', '/relay/*', GUESTBOOK_PATH]);
	assert.equal(config.d1_databases[0].binding, 'GUESTBOOK_DB');
	assert.equal(config.d1_databases[0].migrations_dir, 'migrations');
	assert.equal(config.ratelimits[0].name, 'GUESTBOOK_LIMIT');
	assert.deepEqual(config.ratelimits[0].simple, { limit: 5, period: 60 });
	assert.equal(config.send_email[0].name, 'GUESTBOOK_EMAIL');
});
