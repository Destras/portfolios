# Guestbook Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Visitors sign the guestbook, the owner approves from the terminal, and approved signatures appear on both language pages. Finished when section 13 of the spec is met.

**Architecture:** The site stays static. A Worker endpoint checks each signature, saves it as pending in D1 and emails the owner. The build reads the approved ones and writes the HTML, and a terminal command approves and asks for a rebuild.

**Tech Stack:** Astro 7.4, TypeScript, Cloudflare Workers, D1, Turnstile, Email Service, Node's test runner. No new npm dependencies.

**Spec:** `docs/specs/guestbook-dev-spec.md`. "§" means its sections. Read it together with this plan.

## Global Constraints

- One branch, `feat/guestbook`. Nothing reaches `main` before Task 9.
- **Tests first:** in each logic task, commit the failing tests before the code (criterion A6).
- Logic modules have no `astro:*` imports, DOM globals or `import.meta.env`. They import each other with the `.ts` extension, so Node can run them.
- Tests are `.test.mjs` files next to their module, using `node:test` and `node:assert/strict`.
- Limits, verbatim: name 40, note 280, website 300, body 8 KB, 5 attempts per 60 seconds per IP, 200 pending.
- Page copy is exactly §10 and the product spec's §5. Code, comments and commits are in English.
- Only existing design tokens (`.claude/rules/design-tokens.md`). No object or array literals in props (`.claude/rules/no-inline-props.md`).
- Never print, commit or log a token, a private address or a signature's content.
- If the spec turns out to be wrong, stop and ask. Do not loosen a criterion.

## Review Focus

- A real visitor's browser autofills the trap field: it must not, or their signature is silently lost (Task 3).
- The body is valid JSON but not an object (`null`, `[]`): answer 400, do not crash (Task 5).
- There is no `CF-Connecting-IP` header: still rate limited, under one shared key (Task 5).
- Enter is pressed twice while sending: one request (Task 6).
- The third of five changes fails in the terminal: the rebuild still runs for the two applied, and the error is shown (Task 7).

---

### Task 1: Countries and field rules

**Files:**
- Create: `src/lib/guestbook/countries.ts`, `src/lib/guestbook/rules.ts`
- Test: `src/lib/guestbook/countries.test.mjs`, `src/lib/guestbook/rules.test.mjs`

**Interfaces:**
- Consumes: `Locale` from `src/i18n/locales.ts`
- Produces, `countries.ts`:
  - `countryCodes: readonly string[]`
  - `isCountryCode(code: string): boolean`
  - `countryName(code: string, locale: Locale): string`
  - `countryOptions(locale: Locale): { code: string; name: string }[]`
- Produces, `rules.ts`:
  - `NAME_LIMIT = 40`, `NOTE_LIMIT = 280`
  - `type FieldName = 'name' | 'country' | 'note' | 'website'`
  - `type FieldCode = 'required' | 'too_long' | 'invalid'`
  - `type FieldErrors = Partial<Record<FieldName, FieldCode>>`
  - `interface SignatureValue { name: string; country: string | null; note: string; website: string | null }`
  - `cleanText(input: unknown): string`
  - `countGraphemes(text: string): number`
  - `validateSignature(input: unknown): { ok: true; value: SignatureValue } | { ok: false; errors: FieldErrors }`

- [ ] **Step 1: Create the branch and commit the documents**

```bash
git switch -c feat/guestbook
git add docs/specs docs/adr/0004-guestbook-storage-and-rendering.md docs/adr/0005-guestbook-submission-and-review.md CLAUDE.md
git commit -m "docs: guestbook specs, ADRs and the test-first rule"
```

Copy this plan to `docs/superpowers/plans/2026-12-27-guestbook.md` and commit it too.

- [ ] **Step 2: Write the failing country tests**

```js
test('has the 249 ISO codes, once each', () => {
	assert.equal(countryCodes.length, 249);
	assert.equal(new Set(countryCodes).size, 249);
});
test('every code has a name in both languages', () => {
	for (const locale of ['es', 'en']) for (const code of countryCodes) assert.notEqual(countryName(code, locale), code);
	assert.equal(countryName('ES', 'es'), 'España');
	assert.equal(countryName('ES', 'en'), 'Spain');
});
test('options are sorted by name, accents included', () => {
	const names = countryOptions('es').map((o) => o.name);
	assert.ok(names.indexOf('Eslovenia') < names.indexOf('España'));
	assert.ok(names.indexOf('España') < names.indexOf('Estados Unidos'));
});
```

- [ ] **Step 3: Write the failing rules tests**

```js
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
test('reports every bad field, and never throws', () => {
	assert.deepEqual(validateSignature({ name: '', note: '', country: 'ZZ', website: 'x' }).errors,
		{ name: 'required', note: 'required', country: 'invalid', website: 'invalid' });
	for (const input of [null, undefined, 5, [], { name: 5, note: null }]) assert.equal(validateSignature(input).ok, false);
});
```

- [ ] **Step 4: Run them and see them fail**

Run: `node --test src/lib/guestbook/*.test.mjs`
Expected: FAIL, `ERR_MODULE_NOT_FOUND` for both modules.

- [ ] **Step 5: Commit the tests**

```bash
git add src/lib/guestbook && git commit -m "test(guestbook): countries and field rules"
```

- [ ] **Step 6: Implement both modules**

Names come from `Intl.DisplayNames`, sorting from `Intl.Collator`, graphemes from `Intl.Segmenter`. Order in `cleanText`: NFC, whitespace to one space, remove `\p{Cc}` and `U+202A–202E`, `U+2066–2069`, `U+200E`, `U+200F`, trim. "Visible" means matching `/[\p{L}\p{N}\p{P}\p{S}]/u`. Unit limits: name 200, note 2,000. Website: add `https://` unless it already starts with `http://` or `https://`, then apply §4.

- [ ] **Step 7: Run them and see them pass**

Run: `npm test && npm run check`
Expected: all pass, 0 errors.

- [ ] **Step 8: Commit** with `feat(guestbook): countries and field rules`

---

### Task 2: Configuration and reading D1

**Files:**
- Create: `src/lib/guestbook/config.ts`, `d1.ts`, `mode.ts`, `samples.ts`, `loader.ts` (all in `src/lib/guestbook/`)
- Modify: `src/content.config.ts`, `src/env.d.ts`
- Test: `src/lib/guestbook/config.test.mjs`, `src/lib/guestbook/d1.test.mjs`

**Interfaces:**
- Consumes: `SignatureValue`
- Produces, `config.ts`:
  - `type GuestbookMode = { mode: 'off' } | { mode: 'sample'; siteKey: string } | { mode: 'on'; accountId: string; databaseId: string; readToken: string; siteKey: string }`
  - `guestbookMode(env: Record<string, string | undefined>, flags: { dev: boolean; sample: boolean }): GuestbookMode`
- Produces, `d1.ts`:
  - `interface SignatureRow { id: number; name: string; country: string | null; note: string; website: string | null; created_at: string }`
  - `fetchApproved(config: { accountId: string; databaseId: string; readToken: string }, deps: { fetch: typeof fetch; wait: (ms: number) => Promise<void> }): Promise<SignatureRow[]>`
- Produces, `mode.ts` (glue, new to the spec's list): `guestbook: GuestbookMode`, `hasGuestbook: boolean`
- Produces: collection `guestbook`, whose `data` is `{ id: number; name: string; country: string | null; note: string; website: string | null; createdAt: string }`

- [ ] **Step 1: Write the failing configuration tests**

```js
const env = { GUESTBOOK_ACCOUNT_ID: 'acc', GUESTBOOK_DATABASE_ID: 'db', GUESTBOOK_READ_TOKEN: 's3cret', PUBLIC_TURNSTILE_SITE_KEY: 'key' };
const build = { dev: false, sample: false };

test('off with no values, on with all four', () => {
	assert.deepEqual(guestbookMode({}, build), { mode: 'off' });
	assert.deepEqual(guestbookMode(env, build), { mode: 'on', accountId: 'acc', databaseId: 'db', readToken: 's3cret', siteKey: 'key' });
});
test('some values: names the missing ones and shows no value', () => {
	assert.throws(() => guestbookMode({ ...env, GUESTBOOK_DATABASE_ID: '' }, build), (e) => {
		assert.match(e.message, /GUESTBOOK_DATABASE_ID/);
		assert.doesNotMatch(e.message, /s3cret|GUESTBOOK_ACCOUNT_ID/);
		return true;
	});
});
test('dev and the sample flag never use real values', () => {
	const sample = { mode: 'sample', siteKey: '1x00000000000000000000BB' };
	assert.deepEqual(guestbookMode(env, { dev: true, sample: false }), sample);
	assert.deepEqual(guestbookMode(env, { dev: false, sample: true }), sample);
});
```

- [ ] **Step 2: Write the failing D1 tests**

`setup(...answers)` returns a `fetch` that gives those answers in order (an `Error` is thrown) and records calls, and a `wait` that records milliseconds.

```js
const row = { id: 1, name: 'Ana', country: null, note: 'Hola', website: null, created_at: '2026-12-27T14:03:00.000Z' };
const good = (results) => Response.json({ success: true, errors: [], result: [{ success: true, results }] });

test('asks for approved rows with the token', async () => {
	const { deps, calls } = setup(good([row]));
	assert.deepEqual(await fetchApproved(config, deps), [row]);
	assert.equal(calls[0].url, 'https://api.cloudflare.com/client/v4/accounts/acc/d1/database/db/query');
	assert.equal(calls[0].init.headers.Authorization, 'Bearer s3cret');
	assert.match(JSON.parse(calls[0].init.body).sql, /WHERE status = 'approved'/);
});
test('zero rows is a good answer', async () => {
	assert.deepEqual(await fetchApproved(config, setup(good([])).deps), []);
});
test('succeeds on the third try, waiting 1 and 3 seconds', async () => {
	const { deps, waits } = setup(new Error('net'), new Response('', { status: 500 }), good([row]));
	assert.deepEqual(await fetchApproved(config, deps), [row]);
	assert.deepEqual(waits, [1000, 3000]);
});
test('gives up after three, also with success: false', async () => {
	const bad = () => Response.json({ success: false, errors: [{ message: 'nope' }] });
	const { deps, calls } = setup(bad(), bad(), bad());
	await assert.rejects(fetchApproved(config, deps), (e) => /D1/.test(e.message) && !e.message.includes('s3cret'));
	assert.equal(calls.length, 3);
});
test('does not retry a rejected token', async () => {
	for (const status of [401, 403]) {
		const { deps, calls } = setup(new Response('', { status }));
		await assert.rejects(fetchApproved(config, deps), /GUESTBOOK_READ_TOKEN/);
		assert.equal(calls.length, 1);
	}
});
```

- [ ] **Step 3: Run them and see them fail**, with `node --test src/lib/guestbook/*.test.mjs`. Expected: the two new modules are not found.

- [ ] **Step 4: Commit the tests** with `test(guestbook): configuration and D1 reads`

- [ ] **Step 5: Implement `config.ts` and `d1.ts`.** An empty string counts as missing. Each try uses `AbortSignal.timeout(10_000)`.

- [ ] **Step 6: Write the glue**

- `mode.ts` passes each `import.meta.env` value to `guestbookMode()` by name, with `dev: import.meta.env.DEV` and `sample: process.env.GUESTBOOK_SAMPLE === '1'`.
- `env.d.ts` types the four values. If `npm run check` does not know `process`, declare there only `process.env`.
- `loader.ts` gets the rows (samples, D1 or none) **before** `store.clear()`, then stores each through `parseData()` with a Zod schema.
- `samples.ts` has at least 6 rows: one with no country, one with a website, one with `<b>hi</b>` in the note, two with the same date, one with a 40-character name, and one with a 280-character note without spaces. Every name starts with `Sample`, so a test can find them.

- [ ] **Step 7: Check**

Run: `npm test && npm run check && npm run build && npm run test:dist`
Expected: all pass. With no build values the site is the same as on `main`.

- [ ] **Step 8: Check that a failed read stops the build**

Run: `GUESTBOOK_ACCOUNT_ID=x GUESTBOOK_DATABASE_ID=x GUESTBOOK_READ_TOKEN=x PUBLIC_TURNSTILE_SITE_KEY=x npx astro build; echo $?`
Expected: a D1 error that does not show the token, and `1`.

- [ ] **Step 9: Commit** with `feat(guestbook): configuration, D1 reads and collection`

---

### Task 3: The page and the list

**Files:**
- Create: `src/lib/guestbook/list.ts`, `src/lib/guestbook/entries.ts`, `src/components/Button.astro`, `src/components/guestbook/{Field,GuestbookForm,SignatureList}.astro`, `src/components/pages/GuestbookPage.astro`
- Modify: `src/i18n/{routeMap,types,es,en}.ts`, `src/components/pages/sectionPages.ts`, `src/pages/[locale]/[section].astro`, `src/components/SiteFooter.astro`, `package.json`, `.gitignore`
- Test: `src/lib/guestbook/list.test.mjs`, `tests/guestbook-dist.test.mjs`, `tests/dist.test.mjs`

**Interfaces:**
- Consumes: `guestbook`, `hasGuestbook`, `countryName`, `countryOptions`, `SignatureValue`, `formatMonth` from `src/lib/writing.ts`
- Produces, `list.ts`:
  - `type Signature = SignatureValue & { id: number; createdAt: string }`
  - `sortNewest(entries: readonly Signature[]): Signature[]`
  - `countByCountry(entries: readonly Signature[], locale: Locale, noCountryLabel: string): { value: string; label: string; count: number }[]`, where `value` is a lowercase code or `none`
- Produces, `entries.ts`: `getSignatures(): Promise<Signature[]>`, newest first
- Produces, `types.ts`:

```ts
guestbook: {
	meta: PageMeta;
	title: string;
	lead: string;
	fields: { name: string; note: string; notePlaceholder: string; country: string; noCountryOption: string; website: string };
	send: string;
	sending: string;
	charactersLeft: string; // has {n}
	errors: {
		nameRequired: string; nameTooLong: string; noteRequired: string; noteTooLong: string;
		countryInvalid: string; websiteInvalid: string; repeated: string; rateLimited: string; failed: string;
	};
	thanks: string;
	noScript: string;
	privacy: InlineLink;
	listHeading: string;
	empty: string;
	filter: { label: string; all: string; none: string; one: string; many: string }; // many has {n}
	removal: { text: string; link: string };
};
```

- Produces, markup that later tasks use: `<guestbook-form data-site-key data-messages>`, control ids `gb-name`, `gb-note`, `gb-country`, `gb-website`, error ids `<control id>-error`, and `<li data-country>` with a lowercase code or `none`

- [ ] **Step 1: Write the failing list tests**

```js
const s = (id, createdAt, country = null) => ({ id, createdAt, country, name: 'A', note: 'n', website: null });

test('newest first, and the highest id wins a tie', () => {
	const list = [s(1, '2026-12-01T00:00:00Z'), s(3, '2026-11-01T00:00:00Z'), s(2, '2026-12-01T00:00:00Z')];
	assert.deepEqual(sortNewest(list).map((e) => e.id), [2, 1, 3]);
	assert.equal(list[0].id, 1); // the original is not changed
});
test('counts by translated name, with no country last', () => {
	const list = [s(1, 'x'), s(2, 'x', 'ES'), s(3, 'x', 'DE'), s(4, 'x', 'ES')];
	assert.deepEqual(countByCountry(list, 'es', 'Sin país'), [
		{ value: 'de', label: 'Alemania', count: 1 },
		{ value: 'es', label: 'España', count: 2 },
		{ value: 'none', label: 'Sin país', count: 1 },
	]);
	assert.deepEqual(countByCountry([], 'es', 'Sin país'), []);
});
```

- [ ] **Step 2: Add the scripts, and ignore `dist-sample/` and `.dev.vars`**

```json
"test:dist": "node --env-file-if-exists=.env --test tests/dist.test.mjs",
"build:guestbook-sample": "GUESTBOOK_SAMPLE=1 astro build --outDir dist-sample",
"test:guestbook-dist": "npm run build:guestbook-sample && node --test tests/guestbook-dist.test.mjs",
"preview:guestbook": "npm run build:guestbook-sample && wrangler dev --assets dist-sample"
```

- [ ] **Step 3: Write the failing page tests**

In `tests/guestbook-dist.test.mjs`, reading both pages of `dist-sample/`:

```js
test('both pages list the same signatures, newest first')      // same count and order of <li data-country>
test('months are translated and the exact day is absent')       // datetime="YYYY-MM" only, formatMonth() text
test('HTML in a note is text')                                  // has &lt;b&gt;hi&lt;/b&gt;, not <b>hi</b>
test('a signer link is safe and private')                       // rel="nofollow ugc noopener" target="_blank" data-track="guestbook_link_click"
test('form and list are left out of session replay')            // ph-no-capture on both containers
test('only the guestbook pages allow Turnstile')                // challenges.cloudflare.com in script-src and frame-src of 2 files
test('every control has a label')                               // a <label for> for each of the 4 control ids
test('autofill cannot fill the trap field')                     // name="contact_reason" autocomplete="off" tabindex="-1", inside aria-hidden="true"
test('the button is disabled until the script runs')
test('the removal link is not a contact conversion')            // mailto: with data-track="guestbook_removal_click"
test('the privacy line links the Turnstile addendum')           // https://www.cloudflare.com/turnstile-privacy-policy/
```

In `tests/dist.test.mjs`, with `const on = guestbookMode(process.env, { dev: false, sample: false }).mode === 'on'`:

```js
test('the guestbook is built, linked after Uses and in the sitemap only when it is on')
test('no sample signature is ever in dist/')                    // no HTML file contains "Sample "
```

- [ ] **Step 4: Run them and see them fail**

Run: `node --test src/lib/guestbook/list.test.mjs; npm run test:guestbook-dist`
Expected: module not found, and the guestbook pages do not exist.

- [ ] **Step 5: Commit the tests** with `test(guestbook): page and list`

- [ ] **Step 6: Implement `list.ts` and `entries.ts`**

- [ ] **Step 7: Add the route, copy, section and footer link.** Route: `guestbook: { es: 'libro-de-visitas', en: 'guestbook' }`. The page is skipped in `getStaticPaths` and the footer link after Uses is left out when `hasGuestbook` is false, as Changelog does.

- [ ] **Step 8: Build the components**, following §7 for structure, attributes, styles and privacy. `Button.astro` is a real `<button>` with the look of `ButtonLink`'s primary variant. The two `Astro.csp` calls go in `GuestbookPage.astro`. With no signatures, the empty message replaces the list.

- [ ] **Step 9: Run everything**

Run: `npm test && npm run check && npm run test:guestbook-dist && npm run build && npm run test:dist`
Expected: all pass.

- [ ] **Step 10: Look at it** in `astro dev --background`: every theme, day and night, at 375 px and on desktop, and with JavaScript off. No horizontal scroll with the long samples.

- [ ] **Step 11: Commit** with `feat(guestbook): page and signature list`

---

### Task 4: The country filter

**Files:**
- Create: `src/lib/guestbook/filter.ts`, `src/components/guestbook/CountryFilter.astro`
- Modify: `src/components/LangSwitch.astro`, `src/components/pages/GuestbookPage.astro`
- Test: `src/lib/guestbook/filter.test.mjs`, `tests/guestbook-dist.test.mjs`

**Interfaces:**
- Consumes: `countByCountry`, `<li data-country>`
- Produces: `parseFilter(param: string | null, available: readonly string[]): string`, `withFilter(href: string, filter: string): string`, `matchesFilter(country: string, filter: string): boolean`

- [ ] **Step 1: Write the failing tests**

```js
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
});
test('matches rows', () => {
	assert.equal(matchesFilter('es', 'all'), true);
	assert.equal(matchesFilter('none', 'none'), true);
	assert.equal(matchesFilter('ar', 'es'), false);
});
```

In `tests/guestbook-dist.test.mjs`: `test('the filter lists only countries with signatures, with their count')`, comparing the options with the rows on the page, and `test('the language link can be found by the filter')` for `data-lang-link`.

- [ ] **Step 2: Run them and see them fail. Commit them** with `test(guestbook): country filter`

- [ ] **Step 3: Implement `filter.ts`**

- [ ] **Step 4: Build `<country-filter>`** as §7 says: a native `<select>`, hidden without JavaScript or with a single group. On load and on change it sets `hidden` on the rows, calls `history.replaceState()`, updates `[data-lang-link]` with `withFilter()`, and writes the count in a live region. Rows need a `[hidden]` rule, because their `display` would win over the attribute.

- [ ] **Step 5: Check** that all tests pass, and criteria D3 to D5 in the browser, in both languages.

- [ ] **Step 6: Commit** with `feat(guestbook): country filter`

---

### Task 5: Receiving a signature

**Files:**
- Create: `migrations/0001_signatures.sql`, `src/worker/guestbook.ts`, `src/worker/notify.ts`
- Modify: `src/worker.ts`, `wrangler.jsonc`
- Test: `src/worker/guestbook.test.mjs`, `src/worker/notify.test.mjs`, `src/worker.test.mjs`

**Interfaces:**
- Consumes: `validateSignature`, `SignatureValue`, `countryName`
- Produces, `notify.ts`: `buildEmail(value: SignatureValue, sentAt: Date): { subject: string; text: string }`, `sendNotice(env: GuestbookEnv, value: SignatureValue, sentAt: Date): Promise<void>`
- Produces, `guestbook.ts`: `GUESTBOOK_PATH = '/api/guestbook'`, `interface GuestbookEnv` (the three bindings and three secrets of §11, all optional), `handleGuestbook(request: Request, env: GuestbookEnv, ctx: { waitUntil(p: Promise<unknown>): void }, deps?: { fetch: typeof fetch; now: () => Date }): Promise<Response>`

- [ ] **Step 1 (owner): Create the database** with `npx wrangler d1 create guestbook`, and share its ID. It is not a secret.

- [ ] **Step 2: Add the migration (§3) and the `wrangler.jsonc` entries (§11)**

- [ ] **Step 3: Write the failing email tests**

```js
const at = new Date('2026-12-27T14:03:00Z');
test('full email', () => {
	const { subject, text } = buildEmail({ name: 'Ana', country: 'AR', note: 'Hola', website: 'https://example.com/' }, at);
	assert.equal(subject, 'Guestbook: Ana');
	assert.equal(text, 'Ana (Argentina) signed your guestbook:\n\nHola\n\nWebsite: https://example.com/\nSent: 2026-12-27 14:03 UTC\n\nTo review it, run: npm run guestbook\n');
});
test('leaves out what is missing', () => {
	const { text } = buildEmail({ name: 'Ana', country: null, note: 'Hola', website: null }, at);
	assert.match(text, /^Ana signed your guestbook:/);
	assert.doesNotMatch(text, /Website|\(/);
});
```

- [ ] **Step 4: Write the failing endpoint tests**

Use a real SQLite database (`node:sqlite`, in memory, created with the migration file) behind a small D1-shaped wrapper, so the SQL is really tested. `send(over)` posts a valid signature with changes and returns `{ res, rows, emails }` after waiting for `waitUntil`.

```js
test('saves clean values as pending and sends one email')       // 201 {"ok":true}, created_at from now(), 1 row, 1 email
test('the same submissionId twice: one row, one email, two 201')
test('a full trap field answers 201 and saves nothing')
test('405 for GET, 403 for another Origin or none')
test('400 for bad JSON, null, [], another content type, over 8 KB, or a bad UUID')
test('429 when the limit says no, with the IP as key')
test('without CF-Connecting-IP the key is "unknown"')
test('without the limit binding the step is skipped')
test('422 with a code per field')                               // {"error":"invalid","fields":{"note":"too_long"}}
test('403 when Turnstile says no')                              // {"error":"challenge_failed"}
test('Turnstile receives secret, token and IP, and the IP is not saved')
test('503 when Turnstile or D1 cannot be reached, or the secret is missing')
test('503 with 200 pending, and approved rows do not count')
test('404 without the D1 binding')
test('a failed email still answers 201 and keeps the row')
test('quotes and SQL in a note are stored as text')             // note: `'); DROP TABLE signatures;--`
test('logs never contain the name, note or token')              // capture console.error on each failure
test('every answer has Cache-Control: no-store')
```

Every failing case also asserts zero rows and zero emails. In `src/worker.test.mjs`: `/api/guestbook` reaches the handler, `/api/guestbook-x` does not, and the existing tests stay as they are.

- [ ] **Step 5: Run them and see them fail. Commit them** with `test(guestbook): endpoint and notice email`

- [ ] **Step 6: Implement both modules**, with the ten steps in the order of §5. The email is sent only when `meta.changes === 1`.

- [ ] **Step 7: Route the path in `src/worker.ts`**, which now passes `ctx`, and update its header comment

- [ ] **Step 8: Check**

Run: `npm test && npm run check`, then `npx wrangler d1 migrations apply guestbook --local` and `npm run preview:guestbook`, with this `.dev.vars`:

```text
TURNSTILE_SECRET=1x0000000000000000000000000000000AA
GUESTBOOK_EMAIL_TO=to@example.com
GUESTBOOK_EMAIL_FROM=from@example.com
```

Send one signature with `curl`, with an `Origin` header and the token `XXXX.DUMMY.TOKEN.XXXX`.
Expected: `{"ok":true}`, and one pending row in the local D1.

- [ ] **Step 9: Commit** with `feat(guestbook): receive signatures and email the owner`

---

### Task 6: The working form

**Files:**
- Create: `src/lib/guestbook/submission.ts`
- Modify: `src/components/guestbook/GuestbookForm.astro`
- Test: `src/lib/guestbook/submission.test.mjs`

**Interfaces:**
- Consumes: `validateSignature`, `countGraphemes`, `NOTE_LIMIT`, `FieldErrors`, `POST /api/guestbook`, `track()`
- Produces:
  - `interface Attempt { id: string; key: string }`
  - `nextAttempt(previous: Attempt | null, value: SignatureValue, newId: () => string): Attempt`
  - `isRepeated(storage: Pick<Storage, 'getItem'>, value: SignatureValue): boolean`
  - `rememberSent(storage: Pick<Storage, 'setItem'>, value: SignatureValue): void`
  - `type Answer = { kind: 'saved' } | { kind: 'fields'; errors: FieldErrors } | { kind: 'general'; message: 'rateLimited' | 'failed' }`
  - `readAnswer(status: number, body: unknown): Answer`
  - `oneAtATime(run: () => Promise<void>): () => Promise<void>`

- [ ] **Step 1: Write the failing tests**

```js
test('the same content keeps its id, changed content gets a new one', () => {
	let n = 0;
	const newId = () => `id-${++n}`;
	const first = nextAttempt(null, value, newId);
	assert.equal(nextAttempt(first, { ...value }, newId).id, 'id-1');
	assert.equal(nextAttempt(first, { ...value, note: 'Otra' }, newId).id, 'id-2');
});
test('recognizes the last note sent', () => {
	const storage = fakeStorage();
	assert.equal(isRepeated(storage, value), false);
	rememberSent(storage, value);
	assert.equal(isRepeated(storage, value), true);
	assert.equal(isRepeated(storage, { ...value, note: 'Otra' }), false);
});
test('blocked storage does not throw', () => {
	const blocked = { getItem() { throw new Error(); }, setItem() { throw new Error(); } };
	assert.equal(isRepeated(blocked, value), false);
	assert.doesNotThrow(() => rememberSent(blocked, value));
});
test('reads every answer', () => {
	assert.deepEqual(readAnswer(201, { ok: true }), { kind: 'saved' });
	assert.deepEqual(readAnswer(422, { error: 'invalid', fields: { note: 'too_long' } }), { kind: 'fields', errors: { note: 'too_long' } });
	assert.deepEqual(readAnswer(429, { error: 'rate_limited' }), { kind: 'general', message: 'rateLimited' });
	for (const [status, body] of [[403, {}], [503, null], [200, '<html>'], [422, {}]])
		assert.deepEqual(readAnswer(status, body), { kind: 'general', message: 'failed' });
});
test('a second send while one is running is ignored, and works again after a failure', async () => {
	let runs = 0, fail;
	const send = oneAtATime(() => { runs++; return new Promise((_, reject) => { fail = reject; }); });
	const first = send();
	await send();
	assert.equal(runs, 1);
	fail(new Error('net'));
	await first.catch(() => {});
	send().catch(() => {});
	assert.equal(runs, 2);
});
```

- [ ] **Step 2: Run them and see them fail. Commit them** with `test(guestbook): browser submission logic`

- [ ] **Step 3: Implement `submission.ts`**

- [ ] **Step 4: Give `<guestbook-form>` its behavior**, following the table of moments in §7. On the first `focusin` it loads `https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit` and renders with `execution: 'execute'`. Each send resets the widget and asks for a new token, and 15 seconds without one shows `failed`. It decides nothing that is not in `rules.ts` or `submission.ts`.

- [ ] **Step 5: Check in the browser** with `npm run preview:guestbook`: criteria B1 to B8, F1, F2 and F5. Also use a saved autofill profile and confirm that the trap field stays empty. For B4, stop the Worker, and use the secret `2x0000000000000000000000000000000AA`.

- [ ] **Step 6: Run** `npm test && npm run check && npm run test:guestbook-dist`. Expected: all pass.

- [ ] **Step 7: Commit** with `feat(guestbook): working form`

---

### Task 7: Reviewing from the terminal

**Files:**
- Create: `src/lib/guestbook/review.ts`, `scripts/guestbook.mjs`
- Modify: `package.json` with `"guestbook": "node --env-file-if-exists=.env scripts/guestbook.mjs"`
- Test: `src/lib/guestbook/review.test.mjs`

**Interfaces:**
- Consumes: `SignatureRow`, `cleanText`
- Produces:
  - `type Action = 'approve' | 'discard' | 'takedown'`, `interface Decision { id: number; action: Action }`
  - `listSql(kind: 'pending' | 'published'): string`
  - `actionSql(decision: Decision): string`
  - `parseRows(output: string): SignatureRow[]`
  - `applyAll(decisions: readonly Decision[], run: (sql: string) => Promise<number>): Promise<{ applied: Decision[]; error: Error | null }>`, where `run` returns how many rows changed
  - `needsRebuild(applied: readonly Decision[], local: boolean): boolean`
  - `summarize(decisions: readonly Decision[]): string`

- [ ] **Step 1: Write the failing tests**

```js
test('each action requires the expected status', () => {
	assert.equal(actionSql({ id: 7, action: 'approve' }), "UPDATE signatures SET status = 'approved' WHERE id = 7 AND status = 'pending' RETURNING id");
	assert.equal(actionSql({ id: 7, action: 'discard' }), "DELETE FROM signatures WHERE id = 7 AND status = 'pending' RETURNING id");
	assert.equal(actionSql({ id: 7, action: 'takedown' }), "DELETE FROM signatures WHERE id = 7 AND status = 'approved' RETURNING id");
});
test('only positive integers reach the SQL', () => {
	for (const id of ['1; DROP TABLE signatures', '7', -1, 0, 1.5, NaN]) assert.throws(() => actionSql({ id, action: 'approve' }));
});
test('rebuilds only when the site changes', () => {
	assert.equal(needsRebuild([{ id: 1, action: 'approve' }], false), true);
	assert.equal(needsRebuild([{ id: 1, action: 'takedown' }], false), true);
	assert.equal(needsRebuild([{ id: 1, action: 'discard' }], false), false);
	assert.equal(needsRebuild([], false), false);
	assert.equal(needsRebuild([{ id: 1, action: 'approve' }], true), false);
});
test('stops at the first failure and reports what was applied', async () => {
	const decisions = [1, 2, 3, 4, 5].map((id) => ({ id, action: 'approve' }));
	const { applied, error } = await applyAll(decisions, async (sql) => { if (sql.includes('id = 3')) throw new Error('net'); return 1; });
	assert.deepEqual(applied.map((d) => d.id), [1, 2]);
	assert.equal(error.message, 'net');
});
test('a row that no longer matches is not counted as applied', async () => {
	assert.deepEqual((await applyAll([{ id: 1, action: 'approve' }], async () => 0)).applied, []);
});
test('reads the output of wrangler', () => {
	assert.deepEqual(parseRows(JSON.stringify([{ results: [row], success: true }])), [row]);
	for (const bad of ['', 'not json', '{"error":{"text":"not logged in"}}']) assert.throws(() => parseRows(bad), /wrangler/);
});
test('summary', () => {
	assert.equal(summarize([{ id: 1, action: 'approve' }, { id: 2, action: 'discard' }]), 'Approve 1, discard 1');
});
```

- [ ] **Step 2: Run them and see them fail. Commit them** with `test(guestbook): review logic`

- [ ] **Step 3: Implement `review.ts`**

- [ ] **Step 4: Write `scripts/guestbook.mjs`** with the four commands and the dialog of §8. It calls `wrangler d1 execute guestbook --remote --json --command <sql>` through `execFile`, or `--local`. Text goes through `cleanText()` before printing. The deploy hook is a POST, never printed. If it fails, the command explains `--rebuild` and exits with 1.

- [ ] **Step 5: Check** C1 and C2 with `npm run guestbook -- --local`: approve one, discard one, take one down, and leave one review halfway. Look at the rows after each.

- [ ] **Step 6: Run** `npm test && npm run check`, then **commit** with `feat(guestbook): review signatures from the terminal`

---

### Task 8: Documentation and gate 1

**Files:**
- Modify: `src/i18n/es.ts`, `src/i18n/en.ts` (colophon, Deploy row), `docs/guides/tracking.md`, `README.md`, `TODO.md`, `docs/specs/guestbook-dev-spec.md` (add `mode.ts` to §2), `.claude/skills/_shared/data-map.md`, `.claude/skills/portfolio-init/cleanup.md`, `.claude/skills/portfolio-deploy/SKILL.md`

- [ ] **Step 1: Update the colophon row** with the text of §10

- [ ] **Step 2: Document** the three events in the tracking guide, `npm run guestbook` in the README, and the owner setup of §12 in `portfolio-deploy`

- [ ] **Step 3: Teach `portfolio-init` to clean a fork:** remove `d1_databases`, `ratelimits`, `send_email` and `/api/guestbook` from `wrangler.jsonc`

- [ ] **Step 4: Run the four automatic checks at the same time where they do not share a folder**

Run: `npm run check`, `npm test`, `npm run build && npm run test:dist`, `npm run test:guestbook-dist`
Expected: all pass (A1 to A4).

- [ ] **Step 5: Go through criteria A to F one by one**, writing the evidence for each. For D6, change `samples.ts` temporarily to 0, 3 and 300 rows, and restore it.

- [ ] **Step 6: Commit** with `docs(guestbook): colophon, tracking and fork setup`

- [ ] **Step 7: Report to the owner:** met, not met, and not checked with its reason. Open a pull request to `main` only if the owner says so.

---

### Task 9: Production and gate 2

- [ ] **Step 1 (owner):** items 2 to 8 of the setup in §12, **before** merging. Without the build values the page does not appear, and with only some of them the build fails.
- [ ] **Step 2 (owner):** approve the texts of §10 and merge, which deploys.
- [ ] **Step 3:** check G1 to G5 with the owner. The owner checks G6 with VoiceOver.
- [ ] **Step 4:** if the rate limit or the replay check fails, apply its alternative from §14 and record it there.
- [ ] **Step 5:** mark the spec as implemented. The work is done only now.

---

## Order

- 1 → 2 → 3 → 4. Task 5 needs only 1. Task 6 needs 3 and 5. Task 7 needs 2 and 5. Then 8 and 9.
- Only Tasks 5 and 9 need the owner's Cloudflare account.

## Execution options

- **Subagent-driven (recommended):** a fresh agent per task and a review after each. The endpoint and the terminal command handle strangers' text and the real database, so a mistake there should be caught before the next task builds on it.
- **Native:** everything in this session, with one review at the end. Cheaper and faster.

## Docs consulted

- https://docs.astro.build/en/guides/content-collections/#custom-build-time-loaders
- https://docs.astro.build/en/reference/content-loader-reference/#object-loader-api
- https://docs.astro.build/en/reference/api-reference/#cspinsertscriptresource
- https://docs.astro.build/en/guides/client-side-scripts/#common-script-patterns
- https://docs.astro.build/en/guides/environment-variables/#getting-environment-variables
- https://developers.cloudflare.com/turnstile/get-started/client-side-rendering/
- https://developers.cloudflare.com/turnstile/troubleshooting/testing/
- https://developers.cloudflare.com/d1/wrangler-commands/
