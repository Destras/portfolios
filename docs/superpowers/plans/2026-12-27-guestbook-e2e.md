# Guestbook end-to-end tests

**Goal:** run the guestbook's complete user flows automatically, on the owner's machine, with no way to change production.

**Scope:** only the guestbook, as built on 2026-12-27: the page, the Worker, `npm run guestbook` and the rebuild. The rest of the site and the other skills' scripts are out. Rules and edge cases stay in the unit tests (`npm test`); these tests do not repeat them.

## How production stays out of reach

Every test runs in its own temporary copy of the working tree, deleted at the end.

| Risk | What prevents it |
|---|---|
| Real keys | `.env` and `.dev.vars` are never copied; the copy gets made-up ones. Processes get a short list of variables, not the owner's environment |
| The real database | `HOME` is an empty folder, so wrangler has no login. `database_id` is all zeros. A stand-in for wrangler turns `--remote` into `--local` |
| A real deploy | The deploy hook is a local server |
| Real email | wrangler's local mode writes it to a file |
| Turnstile, D1's API, anything else | Answered by the local server. A request from the browser, the build, the review command or the Worker to any other host is blocked, and fails the test |

`safety.spec.mjs` checks these barriers. Not covered by the block: requests wrangler itself makes, such as its update check. They carry no login.

## What is real

The Astro build, wrangler's local server with `wrangler.jsonc` (routes, headers, CSP, D1, rate limit), the migration, Chromium and the terminal command.

## Flows

| File | Flow |
|---|---|
| `visitor.spec.mjs` | Filter by country and keep it across languages |
| | Sign with mistakes, fix them, send (desktop and phone) |
| | Sign while Turnstile is down, then retry; lose the answer, then retry: one signature |
| `owner.spec.mjs` | Approve, discard and skip, with one rebuild |
| | Take one down |
| | Ctrl+C changes nothing |
| | No Cloudflare login, a failure halfway, a failed deploy hook |
| `lifecycle.spec.mjs` | Sign → approve → rebuild → published → take down → rebuild → gone |

## Decisions

- `npm run test:e2e`, by hand before merging. Separate from `npm test`, which stays under a second.
- Chromium only. No automatic retries: they would hide an unstable test.
- A failure does not stop the other tests, and leaves a screenshot, a trace and the logs in `test-results/` (ignored by git).
- Ctrl+C is sent as a signal to the command's process group. A terminal in raw mode is not reproduced.

## Docs consulted

- https://docs.astro.build/en/guides/testing/#playwright
- https://docs.astro.build/en/guides/testing/#running-your-playwright-tests
- https://docs.astro.build/en/guides/environment-variables/#setting-environment-variables
