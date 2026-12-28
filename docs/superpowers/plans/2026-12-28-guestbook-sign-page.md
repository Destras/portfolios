# Guestbook Sign Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The guestbook page shows the signatures and an invitation button; signing happens at `/{locale}/guestbook/sign/`, which ends in a thank-you view with a way back.

**Architecture:** A static route file, `[section]/sign.astro`, renders a new `GuestbookSignPage`. The existing `<guestbook-form>` moves there with its logic intact; after a save it swaps the whole view (back link, title, form) for the thank-you view, on the same URL. The Worker, validation and database do not change.

**Tech stack:** Astro 7.4 (static), custom elements, `node:test`, Playwright. No new dependencies.

**Spec:** the owner's answers of 2026-12-28 (below). Task 3 updates `docs/specs/guestBook.md` and `docs/specs/guestbook-dev-spec.md` to match.

**Astro docs relied on:**
- https://docs.astro.build/en/guides/routing/#route-priority-order (`sign.astro` wins over `[slug].astro`)
- https://docs.astro.build/en/reference/routing-reference/#getstaticpaths
- https://docs.astro.build/en/reference/api-reference/#cspinsertscriptresource (per-page CSP)
- https://docs.astro.build/en/guides/integrations-guide/sitemap/ (sitemap)

## Decisions

- The slug is `sign` in both languages.
- The thank-you view shares the URL; a reload brings back an empty form.
- `/sign/` is `noindex` and out of the sitemap. The list stays indexed.
- No new analytics event: the page view and `guestbook_sign` are enough.
- The privacy line moves with the form. The removal line stays with the list.
- Turnstile is allowed on the two sign pages only, no longer on the list.

## Copy (ES / EN), exact

- `cta`: "Firmar el guestbook" / "Sign the guestbook"
- `sign.back`: "← Guestbook" / "← Guestbook"
- `sign.title`: "Firmá el guestbook" / "Sign the guestbook"
- `sign.lead`: "Una nota corta alcanza. La leo antes de publicarla." / "A short note is enough. I read it before it goes up."
- `sign.meta.title`: same as `sign.title`
- `sign.meta.description`: "Dejá una nota corta en el guestbook. La leo antes de publicarla." / "Leave a short note in the guestbook. I read it before it goes up." (no owner name, so forks have nothing to change)
- `thanks.title`: "¡Gracias por firmar!" / "Thanks for signing!"
- `thanks.message`: "Tu firma está en revisión: la leo antes de publicarla." / "Your note is under review: I read it before it goes up."
- `thanks.back`: "Volver al guestbook" / "Back to the guestbook"

## Global Constraints

- Tests come first for logic; run them and see them fail for the expected reason.
- Existing design tokens only. No object or array literals in props (`.claude/rules/`).
- Docs, comments and commits in English.
- With the guestbook off, as in a fork: no page, no link, nothing in the sitemap.
- Commits end with `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`.
- Leave the untracked `.env.example` out of every commit.

## Review Focus

- Reload after signing: an empty form, not a stale thank-you (Task 2, e2e).
- Signing on a phone: the thank-you title is inside the viewport (Task 2, e2e).
- Language switch on `/sign/`: goes to the other `/sign/`, not to the list (Task 1, dist test).
- No JavaScript: the button is a plain link, and `/sign/` explains why it cannot send (Tasks 1 and 2, dist tests).
- Guestbook off: `/sign/` is not built (Task 1, dist test).

---

### Task 1: The sign page and the invitation button

**Files**
- Create: `src/pages/[locale]/[section]/sign.astro`, `src/components/pages/GuestbookSignPage.astro`
- Modify: `src/i18n/routeMap.ts`, `src/i18n/routes.ts`, `src/i18n/{types,es,en}.ts`, `src/components/pages/GuestbookPage.astro`
- Test: `src/i18n/routeMap.test.mjs`, `tests/guestbook-dist.test.mjs`, `tests/dist.test.mjs`

**Interfaces: produces**
- `routeMap.ts`: `export const GUESTBOOK_SIGN_SLUG = 'sign'`; `unindexedPaths(): string[]` also returns both sign paths
- `routes.ts`: `guestbookSignPaths(): LocalePaths`
- Dictionary, in `guestbook`: `cta: string`, `sign: { meta: PageMeta; back: string; title: string; lead: string }`
- `GuestbookSignPage.astro`: props `{ locale: Locale }`

Steps
- [ ] Copy this plan to `docs/superpowers/plans/2026-12-28-guestbook-sign-page.md`, with the repo's other plans.
- [ ] In `routeMap.test.mjs`, expect the sorted `unindexedPaths()` to equal `['/en/guestbook/sign/', '/en/styleguide/', '/es/guestbook/sign/', '/es/styleguide/']`.
- [ ] Run `npm test`. Expected: that test fails, with the two sign paths missing.
- [ ] Implement the slug, `unindexedPaths()` and `guestbookSignPaths()`. The sitemap filter in `astro.config.mjs` already uses `unindexedPaths()`. Run `npm test`: it passes.
- [ ] In `guestbook-dist.test.mjs`, add `signFiles` (`{es,en}/guestbook/sign/index.html`) and point the checks of the form, trap field, button, `<noscript>`, privacy line and form script at them. The Turnstile test expects only `signFiles`. The `ph-no-capture` test reads the form from the sign page and the rows from the list.
- [ ] Add these tests there, for each locale:
  - `the list invites to sign`: `<main>` has no `<guestbook-form`, and exactly one link to `/{l}/guestbook/sign/`, with the text `cta`, placed before the first `li[data-country]`.
  - `the sign page is a noindex subpage`: robots is `noindex`; the canonical is its own URL; `data-lang-link` points to the other locale's sign page; the back link goes to `/{l}/guestbook/`; the `h1` is `sign.title`.
- [ ] In `dist.test.mjs`, extend the guestbook test: the sign page exists only when `guestbookOn`, it is never in the sitemap, and only the sign pages allow Turnstile.
- [ ] Run `npm run test:guestbook-dist`. Expected: failures because the sign page does not exist.
- [ ] Add the copy above (`cta`, `sign`) to the types and both dictionaries.
- [ ] Create `sign.astro`. `getStaticPaths` returns one path per locale (`section: routes.guestbook[locale]`), or `[]` when `hasGuestbook` is false. It renders `Layout` with `routeKey="guestbook"`, `paths={guestbookSignPaths()}`, `noindex`, and `pageTitle(sign.meta.title)`.
- [ ] Create `GuestbookSignPage`: `<main id="contenido" class="page">` with `BackLink`, `PageTitle` and `GuestbookForm`. Move the site key and the two `Astro.csp` calls here from `GuestbookPage`.
- [ ] In `GuestbookPage`, remove the form and put a primary `ButtonLink` (`cta`) in the slot of `PageTitle`, below the lead, with `margin-top: var(--space-6)`.
- [ ] Run `npm run check`, `npm test`, `npm run test:guestbook-dist`, `npm run build && npm run test:dist`. All pass.
- [ ] Commit: `feat(guestbook): sign on its own page, with an invitation on the list`.

### Task 2: The thank-you view

**Files**
- Modify: `src/components/guestbook/GuestbookForm.astro`, `src/components/pages/GuestbookSignPage.astro`, `src/i18n/{types,es,en}.ts`
- Test: `tests/e2e/visitor.spec.mjs`, `tests/e2e/lifecycle.spec.mjs`, `tests/guestbook-dist.test.mjs`

**Interfaces**
- Consumes: `localizedPath('guestbook', locale)` and the sign page from Task 1
- Produces: `guestbook.thanks` changes from `string` to `{ title: string; message: string; back: string }`

Steps
- [ ] In `visitor.spec.mjs`, the main flow (desktop and phone) goes: home, footer link, list, click on `cta`, URL ends in `/es/guestbook/sign/`, then the existing mistakes and send. After the send, assert:
  - the heading `thanks.title` is visible and in the viewport, and `thanks.message` is visible;
  - the heading `sign.title`, the back link and the form are gone;
  - the thank-you view has the focus;
  - a reload shows an empty form.
- [ ] Then sign again with another note, click `thanks.back`, and assert the URL is `/es/guestbook/` and the list still shows `empty`. Update the row and email expectations to two signatures.
- [ ] Open `/sign/` directly in the two retry tests and for signing in `lifecycle.spec.mjs`. Replace the uses of `thanks` with `thanks.message`.
- [ ] In `guestbook-dist.test.mjs`, add `the thank-you view starts hidden`: it has the `hidden` attribute, both texts, and a link to `/{l}/guestbook/`.
- [ ] Run `npm run test:e2e` and `npm run test:guestbook-dist`. Expected: failures on the thank-you view.
- [ ] Change the dictionary, then the markup of `<guestbook-form>`:
  - `[data-sign]` wraps a default slot (the page passes `BackLink` and `PageTitle` through it) and the `<form>`;
  - `[data-thanks]` is `hidden`, `tabindex="-1"`, `role="group"`, with an `aria-label` made of the title and message. It holds a `PageTitle` (title, message as lead) and a primary `ButtonLink`.
- [ ] `#thank()` removes `[data-sign]`, shows `[data-thanks]` and focuses it. The rest of the script stays as it is. Delete the unused `.guestbook-form__thanks` style.
- [ ] Run every command of Task 1 plus `npm run test:e2e`. All pass.
- [ ] Commit: `feat(guestbook): thank-you view with a way back to the list`.

### Task 3: Docs and visual check

**Files**
- Modify: `docs/specs/guestBook.md` (§2, §3.1, §5), `docs/specs/guestbook-dev-spec.md` (§2, §7, §10, criteria B1 and E2), `docs/specs/guestbook-architecture.md` (page row and Turnstile row), `docs/adr/0005-guestbook-submission-and-review.md` (dated note), `docs/guides/i18nRoutes.md` (the fixed subroute)

Steps
- [ ] Update each document with the decisions and copy above. In the ADR, add a note dated 2026-12-28 and leave the original decision as written.
- [ ] Run `grep -rn "above the signatures\|two guestbook pages" docs/specs docs/adr`. Only the ADR's history may remain.
- [ ] Run `npm run preview:guestbook` and look at the list, the form and the thank-you view at 375 px and on desktop, in every theme, day and night. No horizontal scroll and no CSP errors in the console.
- [ ] Run the full set of checks once more and report the results.
- [ ] Commit: `docs(guestbook): signing has its own page`.

## Left to the owner

- VoiceOver on the thank-you view, as in the original spec (G6).
- Merging and deploying. This plan does neither.
