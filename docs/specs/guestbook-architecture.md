# Guestbook: architecture

Date: 2026-12-27 · Status: **approved by the owner** (2026-12-27) · Product spec: `guestBook.md` · Decisions: ADR 0004 (storage and display), ADR 0005 (sending and review)

This document shows the pieces, how they connect, and what each one is responsible for. The step-by-step implementation is in `guestbook-dev-spec.md`.

## 1. The whole picture

```text
 VISITOR                          CLOUDFLARE                              OWNER

┌──────────────────┐  1. sends   ┌──────────────────┐  3. emails right away
│ Guestbook pages  ├────────────►│ Worker           ├───────────────────────┐
│ (static HTML)    │             │ checks and saves │                       │
└──────────────────┘             └────────┬─────────┘                       │
         ▲                                │ 2. saves as "pending"           │
         │                                ▼                                 ▼
         │                       ┌──────────────────┐              ┌──────────────────┐
         │                       │ D1 database      │              │ Email            │
         │                       │ one table        │              │ "Ana signed"     │
         │                       └───┬──────────▲───┘              └────────┬─────────┘
         │                           │          │                           ▼
         │                           │          │ 4. approves      ┌──────────────────┐
         │                           │          └──────────────────┤ Terminal         │
         │              6. reads     │             or deletes      │ npm run guestbook│
         │                 approved  ▼                             └────────┬─────────┘
         │                       ┌──────────────────┐                       │
         └───────────────────────┤ Site build       │◄──────────────────────┘
           7. new HTML goes live │ (Workers Builds) │  5. asks for a rebuild
                                 └──────────────────┘
```

Three ideas hold it together:

1. **Reading and writing are separate.** Readers get a finished HTML file. Only sending a signature runs code.
2. **The public can do exactly one thing:** create a pending signature. Nothing on the internet can approve one.
3. **D1 is the only source of truth.** The page is a copy, made again on every build.

## 2. The pieces

| Piece | What it does | Where it runs | New? |
|---|---|---|---|
| Guestbook pages | The list shows the filter and the approved signatures, with a button to the sign page, which has the form and the thank-you view | Visitor's browser | New |
| Worker | Receives a signature, checks it, saves it, and emails the owner | Cloudflare | Exists, gains two jobs |
| D1 | Stores pending and approved signatures | Cloudflare | New |
| Turnstile | Confirms that the sender is probably a person | Browser and Cloudflare | New |
| Email Service | Delivers the notice of each new signature | Cloudflare | New |
| `npm run guestbook` | Lists, approves, discards and takes down signatures | Owner's computer | New |
| Site build | Reads approved signatures and writes the HTML | Workers Builds | Exists, gains one data source |

### Terms used here

Worker, D1, deploy hook, Turnstile, CSP, trap field and rate limit are explained in ADR 0004 and ADR 0005. New ones:

- **Migration:** a numbered SQL file that creates or changes a table. Running them in order gives any copy of the database the same shape.
- **Environment variable:** a value given to a program from outside the code. Used for keys, so they are never in this public repo.
- **ISO country code:** the standard two-letter code of a country, such as `AR` or `ES`.
- **UUID:** a random identifier that is practically never repeated.

## 3. Sending a signature

```text
Browser                                Worker                         Turnstile     D1
   │ first touch of the form              │                               │          │
   ├─ loads Turnstile ────────────────────┼──────────────────────────────►│          │
   │ presses Send                         │                               │          │
   ├─ checks the fields                   │                               │          │
   ├─ asks for a one-use token ───────────┼──────────────────────────────►│          │
   ├─ POST /api/guestbook ───────────────►│                               │          │
   │                                      ├─ checks the request (below)   │          │
   │                                      ├─ is this token real? ────────►│          │
   │                                      ├─ saves as pending ────────────┼─────────►│
   │◄─ "saved" ───────────────────────────┤                               │          │
   │ shows the thank-you view             ├─ emails the owner             │          │
```

The Worker checks in this order, cheapest first:

| # | Check | If it fails | What the visitor sees |
|---|---|---|---|
| 1 | Comes from this site, and is a reasonable size | Rejected | General error |
| 2 | The trap field is empty | Pretends it worked, saves nothing | (only bots get here) |
| 3 | Not too many attempts from this IP | Rejected | "Try again in a minute" |
| 4 | Every field follows the rules | Rejected, with one code per field | Error next to each field |
| 5 | The Turnstile token is real | Rejected | General error, can retry |
| 6 | Fewer than 200 signatures are pending (part of the save) | Rejected, unless it is a retry of a saved one | General error |
| 7 | Saved in D1 | Error | General error, can retry |

- Check 6 is the safety net: whatever gets past the others, the owner never faces an endless list.
- **On any error the form keeps what was typed.** The thank-you view appears only after step 7.
- Each attempt carries a UUID made by the browser. If the answer is lost and the visitor retries, the same UUID is ignored the second time, so there is no duplicate.
- The email goes out after the visitor has their answer, so a slow or failed email never affects them. A repeated UUID does not send a second one.
- The browser also remembers the last name and note sent, and does not send the same two twice in a row.
- The Worker answers with codes (`too_long`), not sentences. The page holds the ES and EN texts.

## 4. Reviewing

```text
              ┌───────────┐   approve    ┌────────────┐
  new ───────►│  PENDING  ├─────────────►│  APPROVED  │──► on the site after the rebuild
              └─────┬─────┘              └─────┬──────┘
                    │ discard                  │ take down
                    ▼                          ▼
              ┌────────────────────────────────────────┐
              │                DELETED                 │
              └────────────────────────────────────────┘
```

- **Each signature that passes the checks in section 3 sends one plain-text email right away**, with its content. There is no other rule: no summary, no daily limit.
- The owner can review whenever they want. The page still promises no deadline.
- **`npm run guestbook`** shows them one by one: approve, discard or skip. With `--published` it lists the published ones, to take one down.
- Nothing changes until a final confirmation. If something was approved or taken down, it then calls the deploy hook **once**. Discarding pending signatures needs no rebuild.
- The command uses the owner's existing `wrangler` login. It has no password of its own.

**What "deleted" covers:** the row disappears from D1, and from the site after the rebuild. Copies can remain in the notice email, in D1's automatic backups (7 days on the free plan) and in older deployments kept by Cloudflare.

## 5. Showing and filtering

```text
D1 ──approved only──► loader ──► sorted, newest first ──► /es/guestbook/
                                                     └──► /en/guestbook/
```

- Both list pages come from the same list. Only the interface, country names and months are translated.
- **The full list is in the HTML**, so it reads without JavaScript. The form and filter need it.
- Filtering hides and shows items already on the page. It makes no requests.

| URL | Shows |
|---|---|
| No parameter | All |
| `?country=es` | Spain |
| `?country=none` | Signatures with no country |
| Unknown country, or one with no signatures | All |

The filter is a native dropdown, hidden without JavaScript. On the list page, a script also adds the current filter to the ES/EN link.

## 6. The data

One table, `signatures`:

| Column | Holds | Example |
|---|---|---|
| `id` | Row number | `12` |
| `submission_id` | The UUID of the attempt, never repeated | `3f2a…` |
| `name` | 1 to 40 characters | `Ana` |
| `country` | ISO code, or empty | `AR` |
| `note` | 1 to 280 characters, one line | `Llegué por tu nota` |
| `website` | http(s) address, or empty | `https://example.com` |
| `status` | `pending` or `approved` | `pending` |
| `created_at` | Date sent, in UTC | `2026-12-27T14:03:00Z` |

**Not stored:** IP address, browser, email or location.

The month shown is taken in UTC by the existing `formatMonth()`, so a signature sent late on the last day of a month in Argentina may show the next month.

## 7. When something breaks

| What fails | Readers | People signing | Publishing |
|---|---|---|---|
| D1 | Nothing changes | Error, text is kept | Every deploy fails, the current site stays up |
| Turnstile | Nothing changes | Error, text is kept | Nothing changes |
| Worker | Nothing changes, except the redirect at `/` | Error, text is kept | Nothing changes |
| Notice email | Nothing changes | Nothing changes | That notice is lost, not retried. The signature waits and the command lists it |
| Rebuild | They see the previous version | Nothing changes | The owner runs it again |

## 8. Privacy and security

| Risk | Protection |
|---|---|
| Someone puts code in a note | Stored as plain text, escaped by Astro and by the terminal command |
| Someone approves their own signature | No public route can approve |
| The build token leaks | It can only read D1, though that includes pending signatures |
| The deploy hook URL leaks | It can only trigger builds. Replace it in the dashboard |
| Signatures reach PostHog | The form and list are excluded from session replay. Links carry their own event with no name or address |
| Turnstile widens what the site may load | Allowed on the two sign pages only |

Analytics events, none with visitor content: `guestbook_sign` (saved), `guestbook_link_click` (a signer's website), `guestbook_removal_click` (the removal link).

## 9. Keys and settings

| Value | Secret? | Lives in | Used by |
|---|---|---|---|
| Cloudflare account ID, D1 database ID | No | Build variables, `.env` | Build |
| D1 read-only token | **Yes** | Build variables, `.env` | Build |
| Turnstile site key | No | Build variables, `.env` | Page |
| Turnstile secret | **Yes** | Worker secrets | Worker |
| Address that gets the notices | Private | Worker secrets | Worker |
| Deploy hook URL | **Yes** | `.env` | Terminal command |

**These build values are also the on/off switch:**

| Build values present | Result |
|---|---|
| All | The pages and the footer link exist, even with 0 signatures |
| None | No pages and no link. This is what a fork gets |
| Some | The build fails and names what is missing |

The D1 and email entries in `wrangler.jsonc` belong to the owner's account, so `portfolio-init` must remove them from a fork.

In `astro dev`, the guestbook uses sample signatures and Turnstile's public test keys. It never touches real data.

## 10. Where the code goes

| Folder | Holds |
|---|---|
| `src/lib/guestbook/` | The rules and decisions, each with its tests. The field rules are **shared by the browser and the Worker**, so they cannot disagree |
| `src/worker/` | Receiving a signature and sending the email |
| `src/components/guestbook/` | Form, filter and list |
| `scripts/guestbook.mjs` | The terminal command |
| `migrations/` | The table |

The full list of files is in `guestbook-dev-spec.md`, sections 2 and 11.

## 11. What was checked and what was not

**Tested on a throwaway copy of this site (Astro 7.4.13):**

- An error in the loader makes `astro build` fail, even when an earlier build left cached data.
- One page can allow Turnstile in its CSP without changing the others.

**Still to confirm, with a fallback:**

| Open point | If the answer is no |
|---|---|
| Is the Worker's rate limit included in the free plan? The docs do not say | Drop check 3. Turnstile, the trap field and the 200 limit remain |
| Does PostHog's exclusion class cover the form and list in a real recording? | Turn session replay off on the guestbook pages |

## Sources

- Astro: [custom loaders](https://docs.astro.build/en/guides/content-collections/#custom-build-time-loaders), [CSP per page](https://docs.astro.build/en/reference/api-reference/#cspinsertscriptresource), [environment variables](https://docs.astro.build/en/guides/environment-variables/#setting-environment-variables)
- Cloudflare: [D1 query API](https://developers.cloudflare.com/api/resources/d1/subresources/database/methods/query/), [D1 limits](https://developers.cloudflare.com/d1/platform/limits/), [migrations](https://developers.cloudflare.com/d1/reference/migrations/), [rate limit](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/), [Turnstile validation](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/), [Turnstile test keys](https://developers.cloudflare.com/turnstile/troubleshooting/testing/), [sending email](https://developers.cloudflare.com/email-service/api/send-emails/workers-api/), [build variables](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/), [deploy hooks](https://developers.cloudflare.com/workers/ci-cd/builds/deploy-hooks/)
