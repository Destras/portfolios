# PostHog Tracking Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Send pageviews, conversion clicks, scroll depth, engaged time, Web Vitals and session replays from the live site to PostHog, through a first-party `/ingest` proxy on the existing Worker, with nothing sent for the owner, bots, dev, previews, or forks without a key.

**Architecture:** The Worker (`src/worker.ts`) gains a second route that forwards `/ingest/*` to PostHog. In the browser, one processed `<script>` (`Analytics.astro`, rendered by both page shells) wires DOM listeners to a single `track()` function; `posthog-js` is loaded with a dynamic `import()` only when tracking is enabled. Every decision that can be a pure function lives in `src/lib/analytics/rules.ts` and is tested with `node --test`; the DOM glue is verified by hand on the live site.

**Tech Stack:** Astro 7 (static output, native CSP), Cloudflare Workers static assets, `posthog-js`, `node --test` with `.mjs` tests.

**Spec:** `docs/guides/tracking.md` (Spanish, the owner's guide). Where this plan and the guide differ, this plan wins: see "Deviations from the guide".

**Astro docs relied on:**
- https://docs.astro.build/en/reference/configuration-reference/#securitycsp (CSP limits: no `<ClientRouter />`, not active in `dev`)
- https://docs.astro.build/en/reference/configuration-reference/#securitycspdirectives
- https://docs.astro.build/en/guides/client-side-scripts/#script-processing (processed scripts: bundled, TypeScript, once per page)
- https://docs.astro.build/en/guides/environment-variables/#intellisense-for-typescript (`src/env.d.ts`, `PUBLIC_` prefix, `import.meta.env.DEV`)
- https://docs.astro.build/en/guides/typescript/#built-in-html-attributes (`HTMLAttributes<'a'>` for pass-through attributes)

**PostHog docs relied on:**
- https://posthog.com/docs/advanced/proxy/cloudflare (`/static/*` **and** `/array/*` go to the assets host)
- https://posthog.com/docs/session-replay/troubleshooting and https://posthog.com/docs/libraries/js (replay needs `worker-src blob:`)

## Global Constraints

- All code comments, docs and commit messages in English (repo rule). The colophon copy is the only Spanish text added.
- Work on branch `feat/tracking` cut from `main`; one PR.
- No new test dependencies (no jsdom, no Playwright). Tests are `*.test.mjs` run by `npm test`; build checks go in `tests/dist.test.mjs` (`npx astro build && npm run test:dist`).
- Modules imported by Node tests or by `src/worker.ts` must not import `astro:*` and must not read `import.meta.env`; relative imports between them carry the `.ts` extension (existing pattern: `./i18n/acceptLanguage.ts`).
- Only `src/lib/analytics/index.ts` imports `posthog-js`. Everything else calls `track()`.
- Nothing is hardcoded to `juaniw.com`: production hosts come from `site.url` (`src/data/site.ts`). Dist tests take expectations from owner data, never literals.
- Tracking is off, and `posthog-js` is never downloaded, when any of these holds: hostname is not a production host, `PUBLIC_POSTHOG_KEY` is empty, `navigator.webdriver` is true, `localStorage.notrack === '1'`.
- Proxy prefix is `/ingest`, defined once (`INGEST_PATH`). PostHog region is `us`, defined once (`POSTHOG_REGION`).
- PostHog init options, verbatim from the guide: `persistence: 'sessionStorage'`, `person_profiles: 'identified_only'`, `autocapture: false`, `capture_pageview: false`, `capture_pageleave: true`, `capture_performance: { web_vitals: true }`, `session_recording: { maskAllInputs: true }`. Super property: `lang` = `document.documentElement.lang || 'unknown'`.
- Event names and properties are exactly those in "Event contract" below.
- Run `npm run check`, `npm test` and `npx astro build && npm run test:dist` before every commit; all three must pass.

## Deviations from the guide

Decided with the owner on 2026-11-30.

| Guide | This plan | Why |
|---|---|---|
| New `worker/index.ts` | Extend `src/worker.ts` | One Worker entrypoint already exists. |
| Proxy routes only `/static/` to the assets host | `/static/` and `/array/` | PostHog's Cloudflare proxy doc; `/array/` is the remote config. |
| `PROD_HOSTS = ['juaniw.com', …]` | Derived from `site.url` | The repo is a forkable template. |
| `PUBLIC_POSTHOG_HOST`, `PUBLIC_POSTHOG_UI_HOST` env vars | Constants `INGEST_PATH`, `POSTHOG_REGION`; only `PUBLIC_POSTHOG_KEY` is an env var | One place to change the prefix and the region. |
| CSP in `public/_headers` | `security.csp` in `astro.config.mjs`, plus `worker-src 'self' blob:` | The CSP is Astro's `<meta>`; replay needs blob workers. |
| `astro:before-swap` / `astro:page-load` hooks, per-page teardown | Removed; `setupPage()` runs once per load | Astro's CSP does not support `<ClientRouter />`. |
| `section_view`, `email_copy`, `contact_form_submit` | Not implemented (the last two stay in `CONVERSION_EVENTS`) | The site has no sections to observe, no copy button, no form. |
| `project_click { project, target }` with demo/repo targets | `project_click { project, kind, target: 'detail' }` | Rows link only to detail pages; experiences have them too. |
| `/cv` Worker + Analytics Engine, Bot Fight Mode, WAF, short links | Out of scope (later plan) | Depends on a Cloudflare guide that is not in the repo. |
| `/notrack` copied from the Cloudflare guide | Designed here (Task 5) | That guide is not in the repo. |
| Tracking silent outside production | In `astro dev`, `track()` logs `[analytics] name props` to the console and sends nothing | Lets `data-track` markup be checked before deploying. |
| Proxy prefix `/ingest` | `/relay` (changed after implementation, 2026-11-30; the tasks below still say `/ingest`) | EasyPrivacy, uBlock and AdGuard carry rules for `/ingest/*`. |
| `<Analytics />` in one layout | In both shells: `Layout.astro` and `src/pages/404.astro` | The 404 has its own shell. |

## Event contract

| Event | Source | Properties |
|---|---|---|
| `$pageview` | `setupPage()` | automatic + `lang` |
| `email_click` | home hero `mailto:` button; fallback for any untagged `mailto:` link | `location: 'hero'` \| `'untagged'` |
| `cv_click` | home hero button, footer link | `location: 'hero'` \| `'footer'`, `format: 'pdf'` |
| `linkedin_click` | footer profile whose host is `linkedin.com` | `location: 'footer'` |
| `github_click` | footer profile whose host is `github.com` | `location: 'footer'` |
| `project_click` | every linked row of `ExperienceList` rendered by `WorkList` | `project: <entry id>`, `kind: 'projects'` \| `'experiences'`, `target: 'detail'` |
| `scroll_depth` | scroll, once per threshold per page load, after first interaction | `percent: 25` \| `50` \| `75` \| `100` |
| `engaged_time` | each visible stretch, on `visibilitychange` → hidden, after first interaction | `seconds` (integer > 0) |
| `outbound_click` | any untagged link to another host | `domain` |

Click events and `engaged_time` are sent with `{ transport: 'sendBeacon' }` (the page may be unloading).

## Review Focus

1. **Lookalike proxy paths.** `/ingestion`, `/ingest-foo` must not be proxied; `/ingest` and `/ingest/…` must. Pinned in Task 1.
2. **Fork without a key, or key set to an empty string.** No events, no `posthog-js` download, no console errors. Pinned in Task 2 (`shouldTrack`).
3. **Storage blocked** (Safari private mode, cookies disabled: `localStorage.getItem` throws). Tracking continues and nothing throws. Pinned in Task 2 (`readFlag`).
4. **Pages shorter than the viewport, or `scrollHeight` of 0.** `scroll_depth` reports 100 once, never `NaN`/`Infinity`, never a threshold twice. Pinned in Task 2 (`scrollPercent`, `newThresholds`).
5. **`site.url` with `www.` or a `workers.dev` host.** Both the apex and the `www.` form count as production; no other host does. Pinned in Task 2 (`prodHosts`).

---

### Task 1: `/ingest` proxy in the Worker

**Files:**
- Create: `src/lib/analytics/config.ts`
- Modify: `src/worker.ts`, `src/worker.test.mjs`, `wrangler.jsonc`

**Interfaces:**
- Produces, from `src/lib/analytics/config.ts` (no `astro:*`, no `import.meta.env`):
  - `export const INGEST_PATH = '/ingest'`
  - `export const POSTHOG_REGION: 'us' | 'eu' = 'us'`
  - `export const POSTHOG_API_HOST` = `` `${POSTHOG_REGION}.i.posthog.com` ``, `POSTHOG_ASSET_HOST` = `` `${POSTHOG_REGION}-assets.i.posthog.com` ``, `POSTHOG_UI_HOST` = `` `https://${POSTHOG_REGION}.posthog.com` ``
  - `export const CONVERSION_EVENTS = ['cv_click', 'email_click', 'email_copy', 'linkedin_click', 'contact_form_submit'] as const`
  - `export const SECONDARY_CONVERSION_EVENTS = ['github_click'] as const`
  - `export const SCROLL_THRESHOLDS = [25, 50, 75, 100] as const`
- Produces, from `src/worker.ts`:
  - `isIngestPath(pathname: string): boolean`
  - `upstreamRequest(request: Request): { url: string; init: RequestInit }`
  - `proxyPostHog(request: Request): Promise<Response>` (`fetch(url, init)` of the above)
  - `default { fetch(request: Request, env: Env): Response | Promise<Response> }` with `interface Env { ASSETS: { fetch(request: Request): Promise<Response> } }` (declared locally: the repo has no Workers types).

- [ ] **Step 1: Write the failing tests** in `src/worker.test.mjs` (keep the existing ones; adapt any that call `worker.fetch` to the new router):

```js
import worker, { isIngestPath, upstreamRequest } from './worker.ts';

test('only /ingest and /ingest/* are proxy paths', () => {
	for (const p of ['/ingest', '/ingest/', '/ingest/e/', '/ingest/static/recorder.js']) assert.equal(isIngestPath(p), true, p);
	for (const p of ['/', '/ingestion', '/ingest-foo', '/en/ingest/']) assert.equal(isIngestPath(p), false, p);
});

test('events go to the API host with the query string kept', () => {
	const { url } = upstreamRequest(request('https://example.com/ingest/e/?ip=1&ver=1.2', { method: 'POST', body: '{}' }));
	assert.equal(url, 'https://us.i.posthog.com/e/?ip=1&ver=1.2');
});

test('/static/ and /array/ go to the assets host', () => {
	assert.equal(upstreamRequest(request('https://example.com/ingest/static/recorder.js')).url, 'https://us-assets.i.posthog.com/static/recorder.js');
	assert.equal(upstreamRequest(request('https://example.com/ingest/array/phc_x/config.js')).url, 'https://us-assets.i.posthog.com/array/phc_x/config.js');
});

test('bare /ingest maps to the API root', () => {
	assert.equal(upstreamRequest(request('https://example.com/ingest')).url, 'https://us.i.posthog.com/');
});

test('cookies are dropped and the visitor IP is forwarded', () => {
	const { init } = upstreamRequest(
		request('https://example.com/ingest/e/', { method: 'POST', body: '{}', headers: { Cookie: 'notrack=1', 'CF-Connecting-IP': '203.0.113.7', 'Content-Type': 'application/json' } }),
	);
	const headers = new Headers(init.headers);
	assert.equal(headers.get('cookie'), null);
	assert.equal(headers.get('x-forwarded-for'), '203.0.113.7');
	assert.equal(headers.get('content-type'), 'application/json');
	assert.equal(init.method, 'POST');
	assert.ok(init.body);
});

test('GET and HEAD carry no body', () => {
	assert.equal(upstreamRequest(request('https://example.com/ingest/static/x.js')).init.body, undefined);
	assert.equal(upstreamRequest(request('https://example.com/ingest/static/x.js', { method: 'HEAD' })).init.body, undefined);
});

test('the router still redirects / and hands unknown paths to the assets binding', async () => {
	const env = { ASSETS: { fetch: async () => new Response('asset') } };
	assert.equal((await worker.fetch(request('https://example.com/'), env)).status, 307);
	assert.equal(await (await worker.fetch(request('https://example.com/en/'), env)).text(), 'asset');
});
```

- [ ] **Step 2: Run** `node --test src/worker.test.mjs`. Expected: FAIL (`isIngestPath` is not exported).

- [ ] **Step 3: Create `src/lib/analytics/config.ts`** with the constants in Interfaces.

- [ ] **Step 4: Implement the proxy in `src/worker.ts`.** `upstreamRequest` strips `INGEST_PATH` from the pathname (empty → `/`), picks `POSTHOG_ASSET_HOST` when the rest starts with `/static/` or `/array/`, copies the request headers, deletes `cookie`, sets `host` to the upstream host, sets `X-Forwarded-For` from `CF-Connecting-IP` when present, and returns `init` with `method`, `headers`, `body` (`request.body` only when the method is not GET/HEAD) and `redirect: 'follow'`. The router order is: ingest path → `proxyPostHog`; pathname `/` → `redirectToPreferredLocale`; anything else → `env.ASSETS.fetch(request)`. Update the file's header comment: the Worker now answers `/` and `/ingest/*`.

- [ ] **Step 5: Update `wrangler.jsonc`**: `"assets"` gains `"binding": "ASSETS"` and `"run_worker_first": ["/", "/ingest/*"]`; extend the comment above `main` to mention the PostHog proxy. Keep `not_found_handling`.

- [ ] **Step 6: Run** `node --test src/worker.test.mjs` → PASS. Then `npm run preview:cf` and, in another shell, `curl -s -o /dev/null -w '%{http_code}\n' http://localhost:8787/ingest/static/array.js` → `200`, and `curl -sI http://localhost:8787/en/ | head -1` → `200`. Stop wrangler.

- [ ] **Step 7: Commit** `feat(worker): proxy /ingest to PostHog`.

---

### Task 2: Pure tracking rules

**Files:**
- Create: `src/lib/analytics/rules.ts`, `src/lib/analytics/rules.test.mjs`

**Interfaces:**
- Consumes: `SCROLL_THRESHOLDS` from `./config.ts`.
- Produces (all pure, no DOM globals, no `import.meta.env`):
  - `prodHosts(siteUrl: string): string[]` — the hostname of `siteUrl` without a leading `www.`, and the same with `www.`.
  - `readFlag(read: () => string | null): boolean` — `true` only when `read()` returns `'1'`; `false` when it throws.
  - `shouldTrack(ctx: { hostname: string; siteUrl: string; key: string | undefined; webdriver: boolean; notrack: boolean }): boolean`
  - `type EventProps = Record<string, string | number | boolean | null | undefined>`
  - `propsFromDataset(dataset: Record<string, string | undefined>): Record<string, string>` — every key except `track`, empty values dropped, camelCase keys to snake_case.
  - `fallbackClickEvent(link: { protocol: string; host: string; hostname: string }, pageHost: string): { name: string; props: EventProps } | null`
  - `socialClickEvent(href: string): 'linkedin_click' | 'github_click' | null` — by hostname, with or without `www.`; `null` for anything else or an unparsable href.
  - `scrollPercent(scrollY: number, innerHeight: number, scrollHeight: number): number` — `100` when `scrollHeight <= innerHeight`; otherwise `(scrollY + innerHeight) / scrollHeight * 100`, capped at 100.
  - `newThresholds(percent: number, sent: ReadonlySet<number>): number[]` — thresholds `t` with `percent >= t - 1` that are not in `sent`, ascending.

- [ ] **Step 1: Write the failing tests** in `src/lib/analytics/rules.test.mjs`:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prodHosts, readFlag, shouldTrack, propsFromDataset, fallbackClickEvent, socialClickEvent, scrollPercent, newThresholds } from './rules.ts';

test('prodHosts: apex and www, whichever form site.url has', () => {
	assert.deepEqual(prodHosts('https://example.com'), ['example.com', 'www.example.com']);
	assert.deepEqual(prodHosts('https://www.example.com/'), ['example.com', 'www.example.com']);
	assert.deepEqual(prodHosts('https://me.workers.dev'), ['me.workers.dev', 'www.me.workers.dev']);
});

test('readFlag: only "1" is on, and a throwing storage is off', () => {
	assert.equal(readFlag(() => '1'), true);
	assert.equal(readFlag(() => null), false);
	assert.equal(readFlag(() => 'true'), false);
	assert.equal(readFlag(() => { throw new Error('blocked'); }), false);
});

test('shouldTrack: production host, a key, no webdriver, no notrack', () => {
	const ok = { hostname: 'example.com', siteUrl: 'https://example.com', key: 'phc_x', webdriver: false, notrack: false };
	assert.equal(shouldTrack(ok), true);
	assert.equal(shouldTrack({ ...ok, hostname: 'www.example.com' }), true);
	for (const hostname of ['localhost', 'preview.me.workers.dev', 'example.com.evil.test']) assert.equal(shouldTrack({ ...ok, hostname }), false, hostname);
	assert.equal(shouldTrack({ ...ok, key: undefined }), false);
	assert.equal(shouldTrack({ ...ok, key: '' }), false);
	assert.equal(shouldTrack({ ...ok, webdriver: true }), false);
	assert.equal(shouldTrack({ ...ok, notrack: true }), false);
});

test('propsFromDataset: drops track and empties, snake_cases keys', () => {
	assert.deepEqual(propsFromDataset({ track: 'cv_click', location: 'hero', format: 'pdf', projectSlug: 'x', empty: '', missing: undefined }), {
		location: 'hero',
		format: 'pdf',
		project_slug: 'x',
	});
});

test('fallbackClickEvent: mailto, outbound, and nothing for same-host links', () => {
	assert.deepEqual(fallbackClickEvent({ protocol: 'mailto:', host: '', hostname: '' }, 'example.com'), { name: 'email_click', props: { location: 'untagged' } });
	assert.deepEqual(fallbackClickEvent({ protocol: 'https:', host: 'github.com', hostname: 'github.com' }, 'example.com'), { name: 'outbound_click', props: { domain: 'github.com' } });
	assert.equal(fallbackClickEvent({ protocol: 'https:', host: 'example.com', hostname: 'example.com' }, 'example.com'), null);
	assert.equal(fallbackClickEvent({ protocol: 'tel:', host: '', hostname: '' }, 'example.com'), null);
});

test('socialClickEvent: by hostname', () => {
	assert.equal(socialClickEvent('https://www.linkedin.com/in/someone/'), 'linkedin_click');
	assert.equal(socialClickEvent('https://github.com/someone'), 'github_click');
	assert.equal(socialClickEvent('https://mastodon.social/@someone'), null);
	assert.equal(socialClickEvent('https://notgithub.com/x'), null);
	assert.equal(socialClickEvent('not a url'), null);
});

test('scrollPercent: short pages are 100, never NaN or above 100', () => {
	assert.equal(scrollPercent(0, 800, 0), 100);
	assert.equal(scrollPercent(0, 800, 600), 100);
	assert.equal(scrollPercent(0, 800, 3200), 25);
	assert.equal(scrollPercent(2400, 800, 3200), 100);
	assert.equal(scrollPercent(5000, 800, 3200), 100);
});

test('newThresholds: 1% tolerance, each threshold once, ascending', () => {
	assert.deepEqual(newThresholds(10, new Set()), []);
	assert.deepEqual(newThresholds(24, new Set()), [25]);
	assert.deepEqual(newThresholds(100, new Set([25])), [50, 75, 100]);
	assert.deepEqual(newThresholds(100, new Set([25, 50, 75, 100])), []);
});
```

- [ ] **Step 2: Run** `node --test src/lib/analytics/rules.test.mjs` → FAIL (module not found).
- [ ] **Step 3: Implement `src/lib/analytics/rules.ts`** with the signatures above.
- [ ] **Step 4: Run** the same command → PASS. `npm test` → PASS (the glob `src/**/*.test.mjs` picks the new file up).
- [ ] **Step 5: Commit** `feat(analytics): pure tracking rules`.

---

### Task 3: Browser module, `<Analytics />` and CSP

**Files:**
- Create: `src/lib/analytics/index.ts`, `src/lib/analytics/autotrack.ts`, `src/components/Analytics.astro`, `src/env.d.ts`
- Modify: `package.json` (+ lockfile), `src/layouts/Layout.astro`, `src/pages/404.astro`, `astro.config.mjs`, `tests/dist.test.mjs`

**Interfaces:**
- Consumes: everything Task 1 and Task 2 produce; `site.url` from `src/data/site.ts`.
- Produces:
  - `src/lib/analytics/index.ts`: `isTrackingEnabled(): boolean`, `initAnalytics(): Promise<void>`, `track(name: string, props?: EventProps, opts?: { beacon?: boolean }): void`.
  - `src/lib/analytics/autotrack.ts`: `setupGlobalListeners(): void`, `setupPage(): void`.
  - `src/components/Analytics.astro`: no props.

- [ ] **Step 1: Write the failing dist test** in `tests/dist.test.mjs`:

```js
test('CSP allows the replay worker and no PostHog host', () => {
	for (const f of distHtmlFiles().filter((f) => f !== 'index.html')) {
		const csp = readDist(f).match(/<meta http-equiv="content-security-policy" content="([^"]+)"/)?.[1] ?? '';
		assert.match(csp, /worker-src 'self' blob:/, f);
		assert.ok(!csp.includes('posthog.com'), `${f}: events must go through the first-party proxy`);
	}
});
```

- [ ] **Step 2: Run** `npx astro build && npm run test:dist` → the new test FAILS.

- [ ] **Step 3: Install and type the env.** `npm install posthog-js`. Create `src/env.d.ts` declaring `ImportMetaEnv { readonly PUBLIC_POSTHOG_KEY?: string }` and `ImportMeta { readonly env: ImportMetaEnv }`.

- [ ] **Step 4: Add the CSP directive.** In `astro.config.mjs`, add `"worker-src 'self' blob:"` to `security.csp.directives` and one sentence to the comment above `security`: PostHog goes through the first-party `/ingest` proxy, so only session replay's blob worker needs an entry.

- [ ] **Step 5: Implement `src/lib/analytics/index.ts`.**
  - `isTrackingEnabled()` returns `false` when `window` is undefined, else `shouldTrack({ hostname: location.hostname, siteUrl: site.url, key: import.meta.env.PUBLIC_POSTHOG_KEY, webdriver: navigator.webdriver, notrack: readFlag(() => localStorage.getItem('notrack')) })`.
  - Module state: `'pending' | 'on' | 'off'`, the PostHog instance, and a queue of `{ name, props, beacon }`.
  - `initAnalytics()`: when tracking is disabled, set state `'off'`, clear the queue and return. Otherwise `await import('posthog-js')`, call `init(key, …)` with `api_host: INGEST_PATH`, `ui_host: POSTHOG_UI_HOST` and the options in Global Constraints, `register({ lang })`, set state `'on'`, flush the queue.
  - `track()`: when `import.meta.env.DEV`, `console.log('[analytics]', name, props)` and return. State `'on'` → `capture(name, props, beacon ? { transport: 'sendBeacon' } : undefined)`; `'pending'` → queue; `'off'` → drop. Confirm the `transport` option against the installed `posthog-js` types; if the option is named differently in that version, use its equivalent and note it in the commit body.

- [ ] **Step 6: Implement `src/lib/analytics/autotrack.ts`.**
  - `setupGlobalListeners()` (idempotent): `pointerdown`, `keydown`, `touchstart`, `wheel` on `window` (passive, capture) mark the first interaction and run the registered on-interaction callbacks once; a capture-phase `click` listener on `document` resolves `target.closest('[data-track]')` → `track(el.dataset.track, propsFromDataset(el.dataset), { beacon: true })`, else `target.closest('a[href]')` → `fallbackClickEvent(a, location.host)` → `track(…, { beacon: true })`.
  - `setupPage()` (idempotent): `track('$pageview')`; a `requestAnimationFrame`-throttled scroll listener that, once interacted, sends `scroll_depth { percent }` for each of `newThresholds(scrollPercent(scrollY, innerHeight, document.documentElement.scrollHeight), sent)` and is also run once on first interaction (short pages); a `visibilitychange` listener that, on `hidden`, sends `engaged_time { seconds }` (rounded, only if interacted and `> 0`, beacon) for the stretch since the tab last became visible, and restarts the clock on `visible`.

- [ ] **Step 7: Create `src/components/Analytics.astro`**: one processed `<script>` (no attributes) that, when `isTrackingEnabled() || import.meta.env.DEV`, calls `setupGlobalListeners()`, `setupPage()`, then `initAnalytics()`.

- [ ] **Step 8: Render `<Analytics />`** as the last child of `<body>` in `src/layouts/Layout.astro` and in `src/pages/404.astro`.

- [ ] **Step 9: Verify.**
  - `npm run check` → 0 errors. `npm test` → PASS. `npx astro build && npm run test:dist` → PASS, including the existing "inline scripts and styles are allowed by the page CSP".
  - `astro dev --background`, open `/en/`: the console shows `[analytics] $pageview {}`; after a click and a scroll it shows `scroll_depth`; switching tabs shows `engaged_time`; clicking the footer GitHub link shows `outbound_click` (it has no `data-track` yet). No request to `/ingest` in the Network tab. `astro dev stop`.
  - `npm run preview:cf`, open `http://localhost:8787/en/`: no console output, no request to `/ingest`, and no `posthog` chunk downloaded (hostname is not production).

- [ ] **Step 10: Commit** `feat(analytics): PostHog module, autotrack and CSP worker-src`.

---

### Task 4: Mark the conversion links

**Files:**
- Modify: `src/components/ButtonLink.astro`, `src/pages/[locale]/index.astro`, `src/components/SiteFooter.astro`, `src/components/ExperienceList.astro`, `src/components/WorkList.astro`, `tests/dist.test.mjs`

**Interfaces:**
- Consumes: `socialClickEvent(href)` from `src/lib/analytics/rules.ts`.
- Produces:
  - `ButtonLink` `Props` extends `HTMLAttributes<'a'>` (from `astro/types`); attributes other than `href`, `variant`, `arrow` and `class` are spread on the `<a>`.
  - `ExperienceItem` gains `track?: { project: string; kind: string }`. A linked row with `track` renders `data-track="project_click" data-project={…} data-kind={…} data-target="detail"` on its `<a>`.

- [ ] **Step 1: Write the failing dist tests** in `tests/dist.test.mjs` (`anchors(html)` is a local helper returning the opening tag of every `<a …>` as a string):

```js
const anchors = (html) => [...html.matchAll(/<a\s[^>]*>/g)].map((m) => m[0]);
const tagged = (html, event) => anchors(html).filter((a) => a.includes(`data-track="${event}"`));

test('home hero tags the email and CV buttons', () => {
	for (const locale of locales) {
		const html = readDist(`${locale}/index.html`);
		const email = tagged(html, 'email_click');
		assert.equal(email.length, 1, locale);
		assert.ok(email[0].includes(`href="mailto:${site.email}"`) && email[0].includes('data-location="hero"'));
		if (site.cvHref) assert.ok(tagged(html, 'cv_click').some((a) => a.includes('data-location="hero"') && a.includes('data-format="pdf"')), `${locale}: hero CV`);
	}
});

test('every page tags the footer links', () => {
	for (const f of distHtmlFiles().filter((f) => f !== 'index.html')) {
		const html = readDist(f);
		if (site.cvHref) assert.ok(tagged(html, 'cv_click').some((a) => a.includes('data-location="footer"') && a.includes('data-format="pdf"')), `${f}: footer CV`);
		for (const p of site.socialProfiles) {
			const host = new URL(p.href).hostname.replace(/^www\./, '');
			const event = host === 'linkedin.com' ? 'linkedin_click' : host === 'github.com' ? 'github_click' : null;
			if (event) assert.ok(tagged(html, event).some((a) => a.includes(`href="${p.href}"`) && a.includes('data-location="footer"')), `${f}: ${event}`);
		}
	}
});

test('featured rows with a detail page are tagged project_click', { skip: featured.length === 0 && 'no featured entries' }, () => {
	const html = readDist('en/index.html');
	for (const { kind, row } of featured.filter(({ kind, row }) => hasBody(kind, row))) {
		assert.ok(
			tagged(html, 'project_click').some((a) => a.includes(`data-project="${row.id}"`) && a.includes(`data-kind="${kind}"`) && a.includes('data-target="detail"')),
			`${kind}/${row.id}`,
		);
	}
});
```

- [ ] **Step 2: Run** `npx astro build && npm run test:dist` → the three tests FAIL.
- [ ] **Step 3: `ButtonLink.astro`**: spread the rest attributes on the `<a>` as described in Interfaces.
- [ ] **Step 4: `src/pages/[locale]/index.astro`**: email button gets `data-track="email_click" data-location="hero"`; CV button gets `data-track="cv_click" data-location="hero" data-format="pdf"`.
- [ ] **Step 5: `SiteFooter.astro`**: each `external` item carries an optional `track` (profiles: `socialClickEvent(p.href)`; CV: `'cv_click'`). When set, the `<a>` gets `data-track`, `data-location="footer"`, and `data-format="pdf"` for the CV only. Profiles with no event stay untagged (they fall through to `outbound_click`).
- [ ] **Step 6: `ExperienceList.astro` and `WorkList.astro`**: add `track` to `ExperienceItem` and render the attributes on the linked row; `WorkList` sets `track: { project: id, kind }` on every row.
- [ ] **Step 7: Run** `npm run check`, `npm test`, `npx astro build && npm run test:dist` → all PASS. In `astro dev`, click each tagged link on `/en/` and `/en/projects/` and confirm the console line matches the Event contract (name and properties).
- [ ] **Step 8: Commit** `feat(analytics): tag conversion and project links`.

---

### Task 5: `/notrack` opt-out page

**Files:**
- Create: `src/scripts/notrack.ts`, `src/scripts/notrack.test.mjs`, `src/pages/notrack.astro`
- Modify: `astro.config.mjs` (sitemap filter), `tests/dist.test.mjs`

**Interfaces:**
- Produces, from `src/scripts/notrack.ts` (pure): `NOTRACK_KEY = 'notrack'`, `notrackCookie(on: boolean): string`.
- The page is the owner's tool: English only, not linked from anywhere, `noindex`, not in the sitemap, and it does **not** render `<Analytics />`.

- [ ] **Step 1: Write the failing tests.**

`src/scripts/notrack.test.mjs`:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NOTRACK_KEY, notrackCookie } from './notrack.ts';

test('the flag name matches what the analytics gate reads', () => assert.equal(NOTRACK_KEY, 'notrack'));

test('the cookie lasts a year when on and is expired when off', () => {
	assert.equal(notrackCookie(true), 'notrack=1; Path=/; Max-Age=31536000; SameSite=Lax; Secure');
	assert.equal(notrackCookie(false), 'notrack=; Path=/; Max-Age=0; SameSite=Lax; Secure');
});
```

`tests/dist.test.mjs`:

```js
test('/notrack/ is noindex and out of the sitemap', () => {
	const html = readDist('notrack/index.html');
	assert.match(html, /<meta name="robots" content="noindex"/);
	assert.match(html, /data-notrack-toggle/);
	assert.ok(!readDist('sitemap-0.xml').includes('/notrack/'));
});
```

- [ ] **Step 2: Run** `npm test` and `npx astro build && npm run test:dist` → both new tests FAIL.
- [ ] **Step 3: Implement `src/scripts/notrack.ts`.**
- [ ] **Step 4: Create `src/pages/notrack.astro`** with its own shell, copied from `src/pages/404.astro` (same `<head>`, `SkipLink`, `SiteHeader` with `routeKey="home"`, `SiteFooter`, all with `locale="en"`), title `pageTitle('Tracking opt-out')`, `noindex`. Body, inside `<main id="contenido" class="page">`:
  - `<h1>` "Tracking opt-out"
  - `<p>` "This switch is stored in this browser only. With tracking off, this site sends nothing to PostHog from here."
  - `<p data-notrack-status>` filled by the script: "Tracking is off in this browser." or "Tracking is on in this browser." (rendered text before the script runs: "Tracking is on in this browser.")
  - `<button type="button" data-notrack-toggle>`: "Turn tracking off" or "Turn tracking on".
  - A processed `<script>` that reads `localStorage[NOTRACK_KEY]` through a try/catch, renders the status and button label, and on click flips the flag (`setItem(NOTRACK_KEY, '1')` / `removeItem`), writes `document.cookie = notrackCookie(on)`, and re-renders. If storage throws, the status reads "This browser blocks storage, so the switch can't be saved." and the button is disabled.
  - The copy is hardcoded in the page, not in the dictionaries (owner-only, EN-only). Style the button with existing tokens only (`.claude/rules/design-tokens.md`), in a scoped `<style>`.
- [ ] **Step 5: Sitemap.** In `astro.config.mjs`, the `sitemap` filter also drops `path === '/notrack/'`.
- [ ] **Step 6: Run** `npm run check`, `npm test`, `npx astro build && npm run test:dist` → PASS (the CSP and footer-tag tests already cover or skip this page). In `astro dev`, open `/notrack/`, toggle twice, and confirm in DevTools that `localStorage.notrack` and the `notrack` cookie appear and disappear together, and that the console shows no `[analytics]` line on this page (it renders the footer's tagged links but not `<Analytics />`).
- [ ] **Step 7: Commit** `feat(analytics): /notrack opt-out page`.

---

### Task 6: Colophon, fork docs, and the guide

**Files:**
- Modify: `src/i18n/types.ts`, `src/i18n/en.ts`, `src/i18n/es.ts`, `README.md`, `.claude/skills/portfolio-deploy/SKILL.md`, `.claude/skills/_shared/data-map.md`, `TODO.md`
- Add to git: `docs/guides/tracking.md` (as is)

- [ ] **Step 1: Colophon row.** Append one row to `colophon.rows` in both dictionaries and grow the tuple type in `src/i18n/types.ts` by one. Draft copy, pending owner review (add a `TODO.md` line saying so):
  - EN: `{ layer: 'Analytics', tech: 'PostHog', why: 'Counts visits and replays sessions so I can see what works. No cookies and no profiles; it loads after the page and goes through this domain.' }`
  - ES: `{ layer: 'Analítica', tech: 'PostHog', why: 'Cuenta visitas y graba sesiones para ver qué funciona. Sin cookies ni perfiles; carga después de la página y pasa por este dominio.' }`
- [ ] **Step 2: README.** Add a section "Analytics (optional)" after the skills section: tracking is off unless `PUBLIC_POSTHOG_KEY` is set at build time (`.env` locally, Workers Builds → Build variables in production); the region is `POSTHOG_REGION` in `src/lib/analytics/config.ts`; events only leave from the host in `site.url`; `/notrack/` turns it off in your own browser; the event list lives in this plan; forks that don't use PostHog should delete the colophon "Analytics" row from both dictionaries.
- [ ] **Step 3: Deploy skill.** In `.claude/skills/portfolio-deploy/SKILL.md` §3 "Analytics", add PostHog as a second yes/no question with the same facts as the README (yes → set the key and the region; no → leave the key unset and remove the colophon row). In `.claude/skills/_shared/data-map.md`, add rows to the "Deploy" table for `PUBLIC_POSTHOG_KEY`, `POSTHOG_REGION` (`src/lib/analytics/config.ts`) and the colophon "Analytics" row.
- [ ] **Step 4: Run** `npm run check`, `npm test`, `npx astro build && npm run test:dist` → PASS.
- [ ] **Step 5: Commit** `docs(analytics): colophon row, fork docs and tracking guide` (includes `docs/guides/tracking.md` and this plan).

---

### Task 7: Owner setup, deploy and verification (manual)

No code. The owner does steps 1, 2 and 5; the rest can be assisted.

- [ ] **Step 1: PostHog project** (guide, Paso 1): create project, region **US**; set Timezone, Authorized URL = `site.url`, Session replay on with inputs masked, Autocapture off, Web vitals on, internal filter `Host is not localhost`.
- [ ] **Step 2: Key.** Put the project API key (`phc_…`, public) in `.env` as `PUBLIC_POSTHOG_KEY` and in Cloudflare → Workers Builds → Build variables.
- [ ] **Step 3: Merge and deploy.** Open the PR from `feat/tracking`, merge, deploy.
- [ ] **Step 4: Opt out first.** Open `<site.url>/notrack/` in every browser the owner uses and turn tracking off.
- [ ] **Step 5: Verify in an incognito window** at `<site.url>/?utm_source=test&utm_medium=manual` (guide, Paso 5):
  - Network: requests to `<site.url>/ingest/…` return 200; none go to `posthog.com`.
  - Console: no CSP violations. If the recorder reports a blocked `worker-src` or `data:` source, add exactly that source to the `worker-src` directive, update the Task 3 dist test, and redeploy.
  - PostHog → Activity: `$pageview` with `utm_source = test` and the owner's country; `scroll_depth` after scrolling; `cv_click` with `location`; `engaged_time` after switching tabs; `project_click` with `project`, `kind`, `target`.
  - A replay of that visit appears under Session replay.
  - Normal browser (opted out), `localhost`, and a `*.workers.dev` preview: nothing new in Activity, no `/ingest` requests.
- [ ] **Step 6: Consumption** (guide, Paso 6 and 7), adapted to the Event contract:
  - Action "Conversión de contacto" = `cv_click` OR `email_click` OR `email_copy` OR `linkedin_click` OR `contact_form_submit`.
  - Insights #1, #2, #3, #5, #7, #9, #10 as in the guide. #4 (funnel) as in the guide. Replace #6 "Demo vs código" with "Projects vs experiences": `project_click` broken down by `kind`. Skip #8 (no `section_view`).
  - SQL A, B and C as in the guide.
  - Dashboard "Portfolio: revisión mensual" with those insights, pinned; the four saved replay filters.
- [ ] **Step 7:** Tick the tracking items in the guide's checklist that now hold, and add a `TODO.md` entry for the follow-up plan: `/cv` Worker with Analytics Engine, bot rules, short links.
