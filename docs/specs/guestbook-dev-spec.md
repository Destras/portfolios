# Guestbook: dev spec

Date: 2026-12-27 · Status: **for owner review**

| Document | Answers |
|---|---|
| `guestBook.md` | What it does and why |
| `guestbook-architecture.md` | Which pieces there are and how they connect |
| ADR 0004, ADR 0005 | Why those pieces, and what the terms mean |
| **This one** | Exactly what to write, in which order, and how to test it |

**Test first.** Every module in section 2 marked "Logic" gets its tests before its code (`CLAUDE.md`). The tests to write are listed next to each module.

**The goal is section 13.** The work is finished when its criteria are true, not when the code is written.

### Terms used here

Terms from the ADRs and the architecture are not repeated.

- **Grapheme:** what a person sees as one character. `👨‍👩‍👧` is one grapheme but eight units of text for JavaScript. Counting graphemes is what makes "an emoji counts as 1" true.
- **Pure function:** its result depends only on what it receives. It does not read the network, the clock or the page, so it is easy to test.
- **Custom element:** an HTML tag with our own behavior, such as `<guestbook-form>`. The site already uses this for the theme selector.
- **Parameterized query:** SQL where the values travel separately from the text of the query, so a visitor's text can never run as SQL.
- **Live region:** a part of the page that screen readers announce when it changes.
- **`ctx.waitUntil()`:** tells Cloudflare to let the Worker finish a task after the visitor already has their answer.

## 1. On, off, and sample mode

One module, `config.ts`, decides this for the whole site.

| Situation | Mode | Result |
|---|---|---|
| `astro dev` | `sample` | Made-up signatures and Turnstile's public test key |
| `GUESTBOOK_SAMPLE=1` in the shell | `sample` | Same, in a build that goes to its own folder, `dist-sample/`. Only for the local preview and its test (section 9) |
| All four build values present | `on` | Real signatures |
| None present | `off` | No guestbook pages, no footer link |
| Some present | Error | The build fails and names the missing ones |

Build values: `GUESTBOOK_ACCOUNT_ID`, `GUESTBOOK_DATABASE_ID`, `GUESTBOOK_READ_TOKEN`, `PUBLIC_TURNSTILE_SITE_KEY`.

`GUESTBOOK_SAMPLE` counts only when it is set in the shell. `command.ts` reads it once, before Astro copies `.env` into `process.env`, and hands it to `mode.ts` as `__GUESTBOOK_SAMPLE__`, so it cannot be left on by accident in that file. If it is left on in the shell, a build that does not go to `dist-sample/` stops with an error before writing anything (`command.ts`).

"`astro dev`" means the Astro command, not `import.meta.env.DEV`: that follows `NODE_ENV`, so a build with `NODE_ENV=development` would publish the made-up signatures. An integration in `astro.config.mjs` (`command.ts`) hands the command to `mode.ts` as `__ASTRO_COMMAND__`, and a missing value does not count as dev. `mode.ts` gathers the values, calls `config.ts`, and exports the result and `hasGuestbook`.

## 2. Files

| File | Kind | Holds |
|---|---|---|
| `migrations/0001_signatures.sql` | Data | The table |
| `src/lib/guestbook/config.ts` | **Logic** | Section 1 |
| `src/lib/guestbook/command.ts` | **Logic** | Whether the Astro command is `dev`, where a sample build may go, and the integration that applies both |
| `src/lib/guestbook/mode.ts` | Glue | Section 1 for the site: calls `config.ts`. `hasGuestbook` |
| `src/lib/guestbook/rules.ts` | **Logic** | Cleaning and validating fields |
| `src/lib/guestbook/countries.ts` | **Logic** | Codes and translated names |
| `src/lib/guestbook/d1.ts` | **Logic** | Reading approved rows over HTTP |
| `src/lib/guestbook/loader.ts` | **Logic** | Astro loader: takes the mode and the reader of approved rows, and fills the collection from it or from `samples.ts` |
| `src/lib/guestbook/samples.ts` | Data | Made-up signatures |
| `src/lib/guestbook/list.ts` | **Logic** | Order and counts per country |
| `src/lib/guestbook/filter.ts` | **Logic** | URL parameter to filter, and back |
| `src/lib/guestbook/submission.ts` | **Logic** | Browser side: repeated notes, UUID, answer to message |
| `src/lib/guestbook/review.ts` | **Logic** | Approve, discard, take down, rebuild or not |
| `src/lib/guestbook/entries.ts` | Glue | Reads the collection for the pages |
| `src/worker/guestbook.ts` | **Logic** | Receives a signature |
| `src/worker/notify.ts` | **Logic** | Builds and sends the email |
| `src/components/pages/GuestbookPage.astro` | View | The list page: the button to sign, the filter and the list |
| `src/components/pages/GuestbookSignPage.astro` | View | The sign page |
| `src/pages/[locale]/[section]/sign.astro` | Glue | The sign page's route in both languages, none with the guestbook off |
| `src/components/guestbook/GuestbookForm.astro` | View | `<guestbook-form>`, with the thank-you view |
| `src/components/guestbook/CountryFilter.astro` | View | `<country-filter>` |
| `src/components/guestbook/SignatureList.astro` | View | The list |
| `src/components/guestbook/Field.astro` | View | Label and error around a control |
| `src/components/guestbook/Select.astro` | View | A native `<select>` with the site's chevron, for the form and the filter |
| `src/styles/control.css` | View | The box of a form control, shared by `Field.astro` and `Select.astro` |
| `src/components/Button.astro` | View | A real `<button>` with the look of `ButtonLink` |
| `scripts/guestbook.mjs` | Glue | Terminal questions, calls `review.ts` |

"Glue" connects tested logic to Astro, the page or the terminal, and decides nothing.

## 3. The table

```sql
CREATE TABLE signatures (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  submission_id TEXT NOT NULL UNIQUE,
  name          TEXT NOT NULL,
  country       TEXT,
  note          TEXT NOT NULL,
  website       TEXT,
  status        TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved')),
  created_at    TEXT NOT NULL
);
```

`AUTOINCREMENT` means a deleted `id` is never given to a new row. `npm run guestbook` changes rows by `id`: without it, a signature that arrives during a review could take the `id` of one just deleted, and receive the decision made about the other.

`created_at` is written by the Worker with `new Date().toISOString()`, never taken from the visitor.

## 4. Field rules (`rules.ts`)

`validateSignature(input)` returns `{ ok: true, value }` or `{ ok: false, errors }`, with at most one code per field. The browser and the Worker call the same function.

**Cleaning, before validating:**

1. Anything that is not text counts as empty.
2. Remove control characters (except line breaks, tabs and other spacing), the invisible ones that set or reverse text direction, and halves of a broken emoji. Keep the joiner that builds emoji.
3. Line breaks and tabs become spaces, and repeated spaces become one.
4. Normalize to Unicode NFC, so the same letter is always stored the same way. It goes after the removal, so a removed character cannot keep a letter and its accent apart.
5. Trim both ends.

A **visible character** is a letter, number, punctuation mark or symbol. Characters that draw nothing do not count, even when Unicode calls them letters or symbols.

| Field | Rule | Error code |
|---|---|---|
| `name` | At least one visible character | `required` |
| | Up to 40 graphemes and 200 units | `too_long` |
| `note` | At least one visible character | `required` |
| | Up to 280 graphemes and 2,000 units | `too_long` |
| `country` | Empty becomes `null`. Otherwise a code from the list, in any case, stored in uppercase | `invalid` |
| `website` | Empty becomes `null`. Otherwise the steps below | `invalid` |

The limit in units stops someone from hiding thousands of marks inside one "character".

**Website:** without `http://` or `https://`, add `https://` in front, so `juan.com` works. Then it must parse as a URL, have a dot in its host with something on both sides (so `localhost.` is not enough), carry no user or password, and measure up to 300 characters.

### Tests

- Limits: 40 and 41, 280 and 281. A family emoji counts as 1.
- A note with only spaces, or only invisible characters, is `required`.
- Line breaks become one space. `<b>hi</b>` is kept as it is, as text.
- A character that reverses text direction is removed. A joined emoji survives.
- `ar` becomes `AR`. `ZZ` is `invalid`. Empty is `null`.
- `juan.com` becomes `https://juan.com/`. These are `invalid`: `javascript:alert(1)`, `mailto:a@b.com`, `ftp://x.com`, `localhost`, `https://user:pass@x.com`.
- Several bad fields report all their errors together.
- Numbers, `null` and missing fields do not throw.

## 5. Receiving a signature (`src/worker/guestbook.ts`)

### Request

`POST /api/guestbook`, `Content-Type: application/json`:

| Key | Holds |
|---|---|
| `submissionId` | UUID made by the browser |
| `name`, `country`, `note`, `website` | The fields, as typed |
| `contact_reason` | The trap field. Empty for people |
| `token` | From Turnstile |

### Steps and answers

| # | Step | If it fails | Answer body |
|---|---|---|---|
| 1 | The method is POST | 405 | `{"error":"bad_request"}` |
| 2 | `Origin` is this same site | 403 | `{"error":"bad_request"}` |
| 3 | It is JSON, up to 8 KB, with a valid UUID | 400 | `{"error":"bad_request"}` |
| 4 | The trap field is empty | **201**, nothing is saved | `{"ok":true}` |
| 5 | Up to 5 attempts per minute per IP | 429 | `{"error":"rate_limited"}` |
| 6 | `validateSignature()` passes | 422 | `{"error":"invalid","fields":{"note":"too_long"}}` |
| 7 | Turnstile says the token is real | 403 | `{"error":"challenge_failed"}` |
| 8 | Fewer than 200 are pending (checked by the insert of step 9) | 503 | `{"error":"unavailable"}` |
| 9 | Saved in D1 | 503 | `{"error":"unavailable"}` |
| 10 | Send the email with `ctx.waitUntil()` | Logged only | `{"ok":true}`, 201 |

- If Turnstile or D1 cannot be reached, the answer is 503 `unavailable`.
- Every answer has `Cache-Control: no-store`.
- Saving uses one parameterized query: the insert only happens while fewer than 200 are pending, so simultaneous requests cannot pass the limit, and it has `ON CONFLICT(submission_id) DO NOTHING`. When nothing was inserted, the Worker looks up the `submissionId`. If it is there, this is a retry: the answer is 201, even with the list full, and **no email is sent**. If it is not, the list is full: 503.
- A missing `TURNSTILE_SECRET`, or a rate limiter that fails, also answers 503 `unavailable`.
- If the rate limit binding does not exist, step 5 is skipped. If the D1 binding does not exist (a fork), the path answers 404 `{"error":"unavailable"}`.
- Logs carry the step that failed, never the content.

`handleGuestbook(request, env, ctx, deps)` receives `fetch` and the clock in `deps`, so tests need no network. The repo has no Workers types: declare small interfaces for the bindings, as `src/worker.ts` does.

`src/worker.ts` sends `/api/guestbook` here and passes `ctx`. Nothing else in it changes.

### The email (`notify.ts`)

**One email per saved signature.** No summary, no limit, no retry. Plain text:

```text
Subject: Guestbook: Ana

Ana (Argentina) signed your guestbook:

Llegué por tu nota sobre la UI vieja.

Website: https://example.com
Sent: 2026-12-27 14:03 UTC

To review it, run: npm run guestbook
```

Without a country or website, those parts are left out.

### Tests

- One per row of the steps table, checking the status, the body, and **that nothing was saved or sent**.
- A valid signature is saved as `pending` with clean values, and sends one email.
- The same `submissionId` twice: one row, one email, two 201 answers.
- The email fails: still 201, and the row stays.
- Turnstile receives the secret, the token and the IP. The IP is not among the saved values.
- Quotes and SQL inside a note are saved as text.
- The email with and without country and website.
- In `worker.test.mjs`: `/api/guestbook` reaches the handler, and `/` and `/relay/*` behave as before.

## 6. Reading and showing

### `d1.ts`

`fetchApproved(config, deps)` posts this to D1's HTTP API:

```sql
SELECT id, name, country, note, website, created_at
FROM signatures WHERE status = 'approved'
```

- Up to 3 tries, 10 seconds each, waiting 1 and then 3 seconds. After that it throws, and **the build stops**.
- An answer with status 200 but `success: false` is also a failure.
- An authorization error (401 or 403) is not retried.
- The error message never includes the token.

The loader calls it **before** `store.clear()`, then stores each row through `parseData()` with a Zod schema. The collection is `guestbook` in `src/content.config.ts`, which gives the loader the mode of `mode.ts` and `fetchApproved`. In mode `off` it stores nothing.

`npm run check` also runs the loader, so with the values in `.env` it reads D1 too. It never writes.

### `countries.ts`

- `countryCodes`: the 249 codes of ISO 3166-1.
- `countryName(code, locale)`: from `Intl.DisplayNames`.
- `countryOptions(locale)`: sorted by name with `Intl.Collator`, so accents sort well.

### `list.ts`

- `sortNewest(entries)`: by `created_at`, then by `id`, both descending.
- `countByCountry(entries, locale)`: countries sorted by name, then "No country" if there is any.

### `filter.ts`

- `parseFilter(param, available)` returns a lowercase code, `none` or `all`.
- `withFilter(url, filter)` sets or removes `country` and keeps the other parameters and the hash.

### Tests

- `config.ts`: each row of section 1. The error names the missing values and never shows the ones present.
- `command.ts`: only `dev` counts as dev. A sample build into any folder but `dist-sample/` throws; other builds and commands do not.
- `loader.ts`: `off` and `sample` never read D1, approved rows replace the old entries, and a failed read throws and leaves the entries as they were.
- `d1.ts`: a good answer, zero rows, success on the third try, three failures, `success: false`, 401 without retries, and no token in the message.
- `countries.ts`: 249 unique codes, a name for each in both languages, and `España` sorted among the E.
- `list.ts`: order with equal dates, counts, "No country" last, and an empty list.
- `filter.ts`: `es`, `ES`, `none`, missing, unknown, and a real country with no signatures. `withFilter` keeps `utm_source`.

## 7. The pages

The list, `/{locale}/guestbook/`:

```text
┌──────────────────────────────────────────────┐
│ Guestbook                                    │
│ Pasaste por acá: dejá tu firma.              │
│ ( Firmar el guestbook )                      │
│                                              │
│ Firmas                                       │
│ Ver firmas de  [ Todos                   ▾ ] │
│ ──────────────────────────────────────────── │
│ Ana                    Argentina · dic 2026  │
│ Llegué por tu nota sobre la UI vieja.        │
│ ──────────────────────────────────────────── │
│ ¿Querés que saque tu firma? Escribime.       │
└──────────────────────────────────────────────┘
```

The sign page, `/{locale}/guestbook/sign/`:

```text
┌──────────────────────────────────────────────┐
│ ← Guestbook                                  │
│ Firmá el guestbook                           │
│ Una nota corta alcanza. La leo antes de      │
│ publicarla.                                  │
│                                              │
│ Nombre                                       │
│ [                                          ] │
│ Nota                                         │
│ [ ¿Qué te trajo por acá?                   ] │
│ [                                          ] │
│                                       0/280  │
│ País                                         │
│ [ Prefiero no decir                      ▾ ] │
│ Tu web (opcional)                            │
│ [                                          ] │
│ ( Firmar )                                   │
│ Privacidad: guardo lo que escribís y la      │
│ fecha. Contra los bots uso Cloudflare…       │
└──────────────────────────────────────────────┘
```

The same page after sending:

```text
┌──────────────────────────────────────────────┐
│ ¡Gracias por firmar!                         │
│ Tu firma está en revisión: la leo antes de   │
│ publicarla.                                  │
│                                              │
│ ( Volver al guestbook )                      │
└──────────────────────────────────────────────┘
```

- The list's button is a plain link, so it works without JavaScript.
- The sign page hangs from the guestbook with the slug `sign` in both languages. It is `noindex` and out of the sitemap, and the language switch goes to the other language's sign page. With the guestbook off it is not built.

### The form

| Moment | What happens |
|---|---|
| Page loads | The button is disabled until the script runs. Without JavaScript, a `<noscript>` line explains why |
| First focus inside the form | Turnstile's script loads |
| Typing the note | The counter updates. Text over the limit is allowed and flagged, never cut |
| Send, with errors | Each error appears under its field, and focus goes to the first one |
| Typing after an error | That field is checked again |
| Send, all good | The fields and the button are locked, and the button says "Enviando…" |
| Saved | The thank-you view replaces the back link, title and form, and gets the focus, so it is spoken. `track('guestbook_sign')` |
| Reload after saving | The URL has not changed: the form comes back, with no thank-you view |
| Failed | A general message in a `role="alert"`. Everything typed stays |

- While sending, nothing can be typed: it would not be part of what is sent.
- Each send asks Turnstile for a new token, because each one works once. If none arrives in 15 seconds, including the load of the script, it counts as a failure.
- A script that fails or never loads is dropped, and the next send loads it again with `&retry=n` in its address: a browser can join a request to one for the same address that is still waiting.
- The request and the reading of its answer have 25 seconds. After that it counts as a failure. The signature may have been saved: a retry with the same content keeps its UUID, so it is not saved twice.
- **`submission.ts`** keeps the UUID while the content is the same, and makes a new one when it changes. After a success it stores the last note in `localStorage`. The same name and note again shows the "Repeated" message (section 10) without sending. If storage is blocked, that check is skipped.
- The counter is visual. A live region speaks only from 20 characters left.
- Each control has a real `<label>`. Errors use `aria-invalid` and `aria-describedby`.
- The trap field is off-screen, with `aria-hidden="true"`, `tabindex="-1"` and `autocomplete="off"`.
- Texts reach the script through `data-*` attributes.

### The list

- Name in bold. With a website, it is a link with `target="_blank"`, `rel="nofollow ugc noopener"`, the hidden "opens in a new tab" notice, and `data-track="guestbook_link_click"`. That attribute already stops the site from sending the link's text or address.
- `<time datetime="2026-12">` with `formatMonth()`. The exact day is not published.
- `dir="auto"` on name and note, for languages written from right to left. `overflow-wrap: anywhere` for long words.
- The note is plain text: no links are created.
- With no signatures, the empty message replaces the list and the filter.

### The filter

- A native `<select>` with its label. Hidden without JavaScript, and when all signatures share one group.
- It hides rows with the `hidden` attribute and updates the URL with `history.replaceState()`.
- A live region announces how many are shown.
- It updates the ES/EN link with `withFilter()`. `LangSwitch.astro` gets a `data-lang-link` attribute to find it.

### The privacy line

Turnstile's invisible mode has a condition: the site's own privacy policy must reference Cloudflare's [Turnstile Privacy Addendum](https://www.cloudflare.com/turnstile-privacy-policy/). This site has no privacy page, so a short privacy line under the button says what is stored and links to it. Text in section 10.

### Styles

Only existing tokens. **No new color for errors:** the site has none, and the design rules ask for approval to add one. An error shows as text in `--color-text`, in semibold, with a `--color-text` border on its field. It never depends on color alone.

Fields use `--color-surface`, `--color-border`, `--radius-md`, `--tap-min` as minimum height, and `--text-md`, which avoids the automatic zoom on iPhone.

### Privacy and permissions of the pages

- The form and list containers carry the class `ph-no-capture`, which PostHog's recorder leaves out.
- `GuestbookSignPage.astro` allows Turnstile on the sign pages only. The list does not:

```ts
Astro.csp?.insertScriptResource('https://challenges.cloudflare.com');
Astro.csp?.insertDirective('frame-src https://challenges.cloudflare.com');
```

### Tests

- `submission.ts`: same content keeps the UUID, changed content makes a new one, a repeated note is detected, blocked storage does not throw, and each answer code gives its message.

## 8. Reviewing (`npm run guestbook`)

```text
Real database
2 pending

1/2  Ana · Argentina · 2026-12-27
     Llegué por tu nota sobre la UI vieja.
     https://example.com
     [a]pprove  [d]iscard  [s]kip  [q]uit: a

2/2  …

Approve 1, discard 1. Apply? [y/N]: y
Done. The site is rebuilding, it takes a few minutes.
```

| Command | Does |
|---|---|
| `npm run guestbook` | Reviews pending signatures |
| `npm run guestbook -- --published` | Lists published ones, to take one down |
| `npm run guestbook -- --rebuild` | Only asks for a rebuild, if the last request failed |
| `npm run guestbook -- --local` | Uses the local test database, and never rebuilds |

- **The `--` before an option is required.** Without it npm keeps the option for itself, so `npm run guestbook --local` reviews the **real** database. The first line says which one is open: `Real database` or `Local test database`.
- **Nothing changes until the final "y".** Leaving halfway (Ctrl+C, Ctrl+D or end of input) has no effect.
- **`q` stops asking** and goes to the summary and the confirmation with the choices made so far. With none, nothing changes. Published ones offer `[t]ake down  [s]kip  [q]uit`.
- **The confirmation accepts `y` or `yes`**, in any case. Empty, `n` and `no` apply nothing. Anything else asks again, so a typo does not lose the review.
- **Ctrl+C while applying** lets the change being saved finish and starts no other. The command lists what was applied and what was not, asks for the rebuild if what was applied needs one, and ends with an error code. A change that fails also stops the rest.
- The rebuild is requested once, and only if something was approved or taken down. Discarding pending ones changes nothing on the site.
- It runs `wrangler d1 execute` with a list of arguments, not a shell line. Only the row number goes into the SQL, after checking that it is a positive integer.
- Each change also requires the expected status, so approving something already deleted does nothing.
- If the rebuild request fails, it says so, explains `--rebuild`, and ends with an error code.
- `GUESTBOOK_DEPLOY_HOOK` comes from `.env`. Text is cleaned of control characters before printing.

### Tests (`review.ts`)

- The SQL of each action, with its expected status. `1; DROP TABLE`, `-1` and `1.5` are rejected.
- Rebuild: yes with an approval or a takedown. No with only discards, only skips, or `--local`.
- The summary counts, and the reading of `wrangler`'s JSON answer, including an error.

## 9. Checks on the finished site

`tests/dist.test.mjs` already checks `dist/`. Add:

- Mode `off`: no guestbook pages, no footer link, nothing in the sitemap.
- Mode `on`: both list pages exist, are linked after Uses, are in the sitemap, and point to each other. Both sign pages exist and are not in the sitemap.
- `dist/` never contains the sample signatures.
- Only the two sign pages allow `challenges.cloudflare.com`.

`test:dist` has to know which mode the build used. Its command becomes `node --env-file-if-exists=.env --test tests/dist.test.mjs`, and it asks `config.ts`, so test and build decide the same way.

Three new scripts show and check the full pages without real data. They build in `dist-sample/` (ignored by git), and a sample build into any other folder fails, so a deploy can never pick it up:

| Script | Runs |
|---|---|
| `build:guestbook-sample` | `GUESTBOOK_SAMPLE=1 astro build --outDir dist-sample` |
| `test:guestbook-dist` | The build above, then `node --test tests/guestbook-dist.test.mjs` |
| `preview:guestbook` | The build above, then `wrangler dev --assets dist-sample` |

`preview:guestbook` runs the real Worker with a local D1. It needs the table (`npx wrangler d1 migrations apply guestbook --local`) and a `.dev.vars` file with Turnstile's test secret.

`test:guestbook-dist` checks: the order, the months in both languages, that `<b>` appears as text, the link attributes, `ph-no-capture`, and the counts in the filter. Also that the list has the button and no form, that the sign page is `noindex` with its own canonical, language link and back link, and that the thank-you view starts hidden.

**By hand, before publishing:**

| Check | How |
|---|---|
| Full send | `npm run preview:guestbook` |
| Keyboard only, and VoiceOver | Errors, thank-you message and filter are announced |
| Every theme, day and night | At 375 px and on desktop |
| Turnstile with the site's CSP | No errors in the browser console |
| Session replay | Record a visit in production. No name or note is visible |

## 10. Copy

Draft. The owner sets the final wording. The copy already in the product spec (§5) is not repeated.

| Place | ES | EN |
|---|---|---|
| Name | Nombre | Name |
| Note | Nota | Note |
| Country | País | Country |
| Website | Tu web (opcional) | Your website (optional) |
| Button | Firmar | Sign |
| Sending | Enviando… | Sending… |
| Counter, spoken | Te quedan {n} caracteres / Te queda 1 carácter | {n} characters left / 1 character left |
| Name missing | Decime tu nombre o un apodo. | Tell me your name or a nickname. |
| Name too long | El nombre puede tener hasta 40 caracteres. | Your name can have up to 40 characters. |
| Note missing | Escribí una nota. | Write a note. |
| Note too long | La nota puede tener hasta 280 caracteres. | Your note can have up to 280 characters. |
| Country invalid | Elegí un país de la lista. | Pick a country from the list. |
| Website invalid | Esa dirección no parece válida. Ejemplo: https://ejemplo.com | That address doesn't look valid. Example: https://example.com |
| Repeated | Ya mandaste esta misma nota. | You already sent this same note. |
| Too many attempts | Demasiados intentos seguidos. Probá de nuevo en un minuto. | Too many attempts in a row. Try again in a minute. |
| Any other failure | No se pudo enviar. Tu nota sigue acá: probá de nuevo en un rato. | It couldn't be sent. Your note is still here: try again in a while. |
| No JavaScript | Para firmar necesitás tener JavaScript activado. | You need JavaScript turned on to sign. |
| Privacy line | Privacidad: guardo lo que escribís y la fecha. Contra los bots uso Cloudflare Turnstile, que analiza tu navegador y tu IP ([anexo de privacidad de Turnstile]). | Privacy: I store what you write and the date. Against bots I use Cloudflare Turnstile, which looks at your browser and IP ([Turnstile Privacy Addendum]). |
| List heading | Firmas | Signatures |
| Filter label | Ver firmas de | Show signatures from |
| Filter, spoken | {n} firmas / 1 firma | {n} signatures / 1 signature |
| Meta title, sign page | Firmá el guestbook | Sign the guestbook |
| Meta description, sign page | Dejá una nota corta en el guestbook. La leo antes de publicarla. | Leave a short note in the guestbook. I read it before it goes up. |
| Meta description, list | Guestbook de Juan Ignacio Werkalec: dejá una nota corta y leé las de quienes ya pasaron por el sitio, filtradas por país. | Juan Ignacio Werkalec's guestbook: leave a short note and read the ones left by people who stopped by, filtered by country. |
| Colophon, Deploy row | Archivos estáticos servidos desde el edge; un Worker mínimo elige el idioma en /, pasa la analítica y recibe las firmas del guestbook. | Static files served from the edge; a tiny Worker picks the language on /, relays analytics and receives guestbook signatures. |

The email and the terminal command are in English, like the rest of the repo's tools.

## 11. Changes to existing files

| File | Change |
|---|---|
| `src/i18n/routeMap.ts` | `guestbook: { es: 'guestbook', en: 'guestbook' }`, the `sign` slug, and the sign pages in `unindexedPaths()` |
| `src/i18n/routes.ts` | `guestbookSignPaths()` |
| `src/components/pages/sectionPages.ts` | Add the page |
| `src/pages/[locale]/[section].astro` | Skip it when `hasGuestbook` is false, like Changelog |
| `src/components/SiteFooter.astro` | Link after Uses, when `hasGuestbook`. The second row spans both columns, so it fits on one line |
| `src/components/LangSwitch.astro` | `data-lang-link` |
| `src/i18n/types.ts`, `es.ts`, `en.ts` | Texts of section 10 |
| `src/content.config.ts` | The `guestbook` collection |
| `src/env.d.ts` | The four build values, `__ASTRO_COMMAND__` and `__GUESTBOOK_SAMPLE__` |
| `astro.config.mjs` | The integration of `command.ts` |
| `tsconfig.json` | Leave `dist-sample/` out of the type check |
| `src/worker.ts` | The new path, and `ctx` |
| `wrangler.jsonc` | Below |
| `package.json` | Scripts `guestbook`, `build:guestbook-sample`, `test:guestbook-dist`, `preview:guestbook` and `test:e2e`, the new `test:dist` command, and `@playwright/test` |
| `playwright.config.mjs`, `tests/e2e/` | New: the end-to-end tests |
| `.gitignore` | `dist-sample/`, `.dev.vars`, `test-results/` |
| `docs/guides/tracking.md` | The three new events |
| Skills `portfolio-init`, `portfolio-deploy` and the data map | Remove the owner's `wrangler.jsonc` entries in a fork, and explain how to turn the guestbook on |

```jsonc
"assets": { "run_worker_first": ["/", "/relay/*", "/api/guestbook"] },  // the other keys stay
"d1_databases": [{ "binding": "GUESTBOOK_DB", "database_name": "guestbook", "database_id": "<id>", "migrations_dir": "migrations" }],
"ratelimits": [{ "name": "GUESTBOOK_LIMIT", "namespace_id": "1001", "simple": { "limit": 5, "period": 60 } }],
"send_email": [{ "name": "GUESTBOOK_EMAIL" }]
```

Worker secrets: `TURNSTILE_SECRET`, `GUESTBOOK_EMAIL_TO`, `GUESTBOOK_EMAIL_FROM`. The destination address is a secret because this repo is public.

## 12. Order of work

**Everything goes in one branch, merged to `main` at step 8.** `main` deploys by itself, and a `wrangler.jsonc` without a real database ID would block every deploy of the site.

| # | Step | Done when |
|---|---|---|
| 1 | `rules.ts`, `countries.ts` | Their tests pass |
| 2 | `config.ts`, `d1.ts`, `list.ts`, `filter.ts`, loader and samples | Tests pass, and `astro build` with no values is the same site as today |
| 3 | Route, texts, page, list and filter, with sample data | `test:guestbook-dist` passes |
| 4 | The owner creates the database (setup, item 1). Migration, Worker endpoint and email | Tests pass, and a signature is saved in the local D1 |
| 5 | Form, `submission.ts`, Turnstile | A full send works with `npm run preview:guestbook` |
| 6 | `review.ts` and the terminal command | Approve, discard and take down work with `--local` |
| 7 | Colophon, tracking guide, fork skills | Gate 1 of section 13 is met |
| 8 | Rest of the owner setup, then merge | Gate 2 of section 13 is met |

### Owner setup (item 1 in step 4, the rest in step 8)

These need the owner's Cloudflare account:

1. Create the database: `npx wrangler d1 create guestbook`. When wrangler offers to add the binding (yes by default), answer **No**: it would add a second entry. Set the ID as the `database_id` of the `GUESTBOOK_DB` entry of `wrangler.jsonc`.
2. Create the table: `npx wrangler d1 migrations apply guestbook --remote`.
3. Create a Turnstile widget of type **Invisible**, listing the hostname where the site is really live: the `workers.dev` one until the custom domain is attached. A new hostname has to be added to the widget.
4. **Prerequisite: a domain on Cloudflare DNS, in the same account.** In Email Service, add it as the sending domain and verify the destination address. Without the domain, skip this item and the two email secrets: signatures are still saved and can be reviewed, and only the notice fails, in the Worker's logs. If the domain has no DMARC record, Cloudflare adds one with `p=reject`: when other services send email from the domain, review it first. **Do not enable Email Routing:** it would replace the domain's current email settings.
5. Load the Worker secrets (three, or only `TURNSTILE_SECRET` without email) with `npx wrangler secret put <NAME>`.
6. Create an API token with only the **D1 Read** permission.
7. Create a deploy hook for `main`, and put it in `.env` as `GUESTBOOK_DEPLOY_HOOK`.
8. Add the four build values to Workers Builds and to `.env`.
9. Merge the branch, which deploys. Then sign, check the email, approve, and see it published in both languages.

**To turn it off:** remove the four build values and deploy. The pages and link disappear, and the signatures stay in D1. To also stop receiving signatures, remove `TURNSTILE_SECRET`: no signature is saved.

## 13. Success criteria

This section is the goal of the implementation. It has two gates:

| Gate | Criteria | Who can check it | Means |
|---|---|---|---|
| **1. Ready to merge** | A to F | Whoever implements it, without the owner's Cloudflare account (except the database ID) | The branch can be merged |
| **2. Done** | G | The owner, in production | The implementation was successful |

**How to use it:**

- A criterion counts only with evidence from a run on the final code: the command's output, or what was seen in the browser. "It should work" is not evidence.
- If one fails, fix the cause. Do not delete or skip a test, or loosen a criterion, to make it pass. Changing a criterion needs the owner's approval.
- What could not be checked is reported as not checked, with the reason.

### A. Automatic checks

| # | Must be true | How to check |
|---|---|---|
| A1 | No type or Astro errors | `npm run check` |
| A2 | All unit tests pass, old and new. None was removed or skipped | `npm test` |
| A3 | The site builds with the guestbook off, and passes its checks | `npm run build && npm run test:dist`, with no build values |
| A4 | The full page passes its checks with sample data | `npm run test:guestbook-dist` |
| A5 | Every "Logic" module in section 2 has a test file that covers its whole list of tests | Compare each list with its file |
| A6 | Tests came first | In the branch's history, each module's tests are committed before its code |

### B. Signing

Checked with `npm run preview:guestbook`.

| # | Must be true |
|---|---|
| B1 | A valid signature is saved once, as `pending`, with clean values, and the thank-you view replaces the form page |
| B2 | The new signature does not appear in the list, not even for its author |
| B3 | Each invalid field shows its own error next to it, and nothing typed is lost |
| B4 | With the Worker stopped, or with Turnstile's "always fails" test key, there is an error, the text stays, and a retry is possible |
| B5 | A double click, or a retry of the same attempt, leaves one row and sends one email |
| B6 | The same name and note twice in a row are not sent again |
| B7 | A filled trap field, a false token, or the sixth attempt in a minute saves nothing and sends nothing |
| B8 | Exactly one email per saved signature, with its content |

### C. Reviewing

Checked with `npm run guestbook -- --local`. The rebuild request is covered by tests.

| # | Must be true |
|---|---|
| C1 | Approving, discarding and taking down leave the right rows in the database |
| C2 | Leaving before the final confirmation changes nothing |
| C3 | One rebuild is requested after an approval or takedown, and none after only discarding |
| C4 | No public URL can approve, delete or read a pending signature |

### D. Reading and filtering

| # | Must be true |
|---|---|
| D1 | Both language pages show the same signatures, newest first, with name, country, month and note |
| D2 | The list is readable with JavaScript turned off |
| D3 | The filter shows only countries with signatures, with the right count, plus "All" and "No country" when it applies |
| D4 | `?country=es` works when opened directly, in both languages, and survives the language switch |
| D5 | An unknown country, or one with no signatures, shows all |
| D6 | The page works with 0, 3 and 300 signatures, and with a 40-character name and a 280-character note without spaces |

### E. Safety and privacy

| # | Must be true |
|---|---|
| E1 | HTML in a name or note appears as text. A link or email inside a note is not clickable |
| E2 | Only the two sign pages allow `challenges.cloudflare.com`, and its script loads only after touching the form |
| E3 | The three analytics events carry nothing a signer wrote: no name, note, country or website. The page's URL may include the chosen filter |
| E4 | No key, token, private address or real signature is in the repo or in `dist/` |
| E5 | If D1 does not answer, the build fails and says why, without showing the token |
| E6 | With no build values, as in a fork, there are no pages, no link, and nothing in the sitemap |

### F. Quality of the page

| # | Must be true |
|---|---|
| F1 | The whole form and the filter work with the keyboard alone, with visible focus |
| F2 | Errors, the thank-you message and the filter result are exposed to screen readers |
| F3 | It looks right in every theme, day and night, at 375 px and on desktop, with no horizontal scroll |
| F4 | Only existing design tokens are used, and no object or array literals in props (`.claude/rules/`) |
| F5 | No errors in the browser console, including the CSP's. Exception accepted by the owner (2026-12-27): the browser logs each failed send by itself, and Turnstile's script may log its own warnings |
| F6 | The other pages change only in what section 11 lists: footer link, colophon row and `data-lang-link`. Exception accepted by the owner (2026-12-27): the shared section stylesheet grows about 2 KB gzipped, the analytics script 70 bytes, and the CSP gains the hash of the filter's script |

### G. In production

| # | Must be true |
|---|---|
| G1 | A real signature completes the circuit: it is saved, the email arrives, it is approved in the terminal, and it appears in both languages |
| G2 | That signature is then taken down and disappears from both pages |
| G3 | `/`, `/relay/*` and the rest of the site work as before |
| G4 | The rate limit answers 429 on the sixth attempt, or its removal is recorded (section 14) |
| G5 | A session recording shows neither the form's content nor the list, or replay is off on these pages |
| G6 | The owner approved the texts of section 10 and checked the form with VoiceOver |

**The implementation is successful when A to G are all true.** Gate 1 alone means "ready to merge", not "done".

## 14. Still open

| Point | When it is settled | If the answer is no |
|---|---|---|
| The rate limit binding works on the free plan | First deploy with it | Remove it from `wrangler.jsonc`. Step 5 is skipped |
| Session replay hides form and list in production | Step 8 | Turn replay off on these pages |
| Final wording of section 10 | Owner review | (not applicable) |

## Checked for this spec

On throwaway copies of this site, with Astro 7.4.13:

- An error in the loader stops the build.
- Turnstile can be allowed on one page only.
- Inside the loader, `import.meta.env` has the values from `.env` and from the shell, and says "production" in `astro build` and `astro check`.
- `--outDir` builds in another folder and does not create `dist/`.
- `wrangler dev --assets <folder>` serves that folder, still sends `/api/guestbook` to the Worker, and provides the D1, rate limit and email bindings locally.

## Sources

- Astro: [custom loaders](https://docs.astro.build/en/guides/content-collections/#custom-build-time-loaders), [loader API](https://docs.astro.build/en/reference/content-loader-reference/#object-loader-api), [CSP per page](https://docs.astro.build/en/reference/api-reference/#cspinsertscriptresource), [passing data to scripts](https://docs.astro.build/en/guides/client-side-scripts/#pass-frontmatter-variables-to-scripts), [custom elements](https://docs.astro.build/en/guides/client-side-scripts/#common-script-patterns), [environment variables](https://docs.astro.build/en/guides/environment-variables/#getting-environment-variables)
- Cloudflare: [D1 query API](https://developers.cloudflare.com/api/resources/d1/subresources/database/methods/query/), [D1 commands](https://developers.cloudflare.com/d1/wrangler-commands/), [Turnstile widget modes](https://developers.cloudflare.com/turnstile/concepts/widget/), [Turnstile in the browser](https://developers.cloudflare.com/turnstile/get-started/client-side-rendering/), [Turnstile validation](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/), [test keys](https://developers.cloudflare.com/turnstile/troubleshooting/testing/), [rate limit](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/), [sending email](https://developers.cloudflare.com/email-service/api/send-emails/workers-api/), [configuration](https://developers.cloudflare.com/workers/wrangler/configuration/)
