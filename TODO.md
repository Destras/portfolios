# TODO

- [x] Mode toggle in the header (the moon icon in design/wireframes.html). Replaced by the theme + mode selector (2026-11-26, docs/adr/0002-theme-and-mode-selector.md): two states, system until the first pick.
- [x] Theme and mode controls (2026-11-26, `src/components/AppearanceMenu.astro`): theme selector (salvia/brasa) and day/night toggle. They write to localStorage (keys theme and mode) and to data-theme/data-mode on <html>.
- [x] Remaining color tokens (--color-surface, --color-border, --color-text, --color-text-muted, --color-accent, --color-accent-hover, --color-focus, --color-selection, --color-on-selection) for salvia and brasa.
- [x] Create src/styles/foundations.css (typography, weights, spacing, radii, layout). Motion tokens added 2026-11-26 (`--duration-theme`, `--ease-standard`).
- [x] Transition when changing theme or mode (2026-11-26: View Transitions cross-fade, `--duration-theme`, `--ease-standard`).
- [ ] If <ClientRouter /> is added, re-apply theme and mode on astro:after-swap (see https://docs.astro.build/en/guides/view-transitions/#script-behavior-with-view-transitions).
- [x] SkipLink, SiteHeader, SiteNav, LangSwitch and SiteFooter (src/components/), rendered by the Layout.
- [ ] Components: write each component's styles in its own scoped `<style>` (or a sibling .css), copied from design/diseno-juaniw.md §8.
- [ ] Components page: a page that lists every component (SkipLink, SiteHeader, SiteNav, LangSwitch, SiteFooter, Hero, PageTitle/SectionTitle, ExperienceList, MiniCase, CtaLink, FactSheet, DataTable, NowList) with its states, once they exist.
- [x] Make /styleguide bilingual (ES/EN) once i18n routing exists.
- [x] Link /{locale}/styleguide from the footer or the colophon.
- [x] `/` language detection: redirect 307 by `Accept-Language` (es* → /es, else /en) per design doc §2. Done 2026-11-25 with a Worker on `/` (`src/worker.ts`, `run_worker_first`), not with the adapter.
- [x] LangSwitch component (goes to the same page in the other locale through the route map in src/i18n/routes.ts).
- [x] Translated routes: src/i18n/routes.ts + src/pages/[locale]/[section].astro (see docs/guides/i18nRoutes.md).
- [x] Replace the placeholder page (now) with a real one and drop its noindex (2026-11-25, design/pages/now.md).
- [ ] Now: owner review of the EN draft copy (copy-mvp §4.7). When updating the page, change `now.updated.date` in both dictionaries and `NOW_UPDATED_ISO` in `NowPage.astro`.
- [ ] Home: write the "De dónde vengo" / "Where I come from" section (heading + 3 paragraphs) and add it back below Featured work (removed 2026-11-25 until its copy exists; SectionTitle `strong` variant is kept for it). Review the EN translation (design/pages/home.md).
- [x] Add "Casos de estudio" / "Case studies" to the header nav and the route map once its pages exist. Done 2026-12-22 as the Writing section (docs/superpowers/plans/2026-12-22-writing-section.md).
- [x] Writing: replace the sample case study with the real one (title, file name, `urlSlug`, body) and remove `draft` in both locales. Done 2026-12-22 (`construir-en-la-ui-vieja`).
- [ ] Writing: owner review of the EN translation of `construir-en-la-ui-vieja`, then remove its `aiTranslated: true`.
- [ ] Changelog: owner review of the EN copy in `src/data/changelog.json`, and set the date of `1.5.0` to the day it goes live.
- [ ] Sync home "Trabajo destacado" with the `experiences`/`projects` content collections (`src/content.config.ts`). Home still reads `home.work.items` + `src/data/home.ts`, so the Harness and Split.io text is duplicated until then.
- [x] 404 page (EN only, design/pages/404.md).
- [x] Sitemap and robots (2026-11-27: `src/pages/robots.txt.ts`, sitemap `filter` from `src/i18n/routeMap.ts`).
- [x] OG image (`og:image`, the link-preview card on LinkedIn/Slack/WhatsApp). Decided 2026-11-25: one language-neutral `public/og.png` (1200×630, JW mark + name, no role or tagline) for every page, instead of `og-es.png`/`og-en.png` per copy-mvp §4.9. `Layout.astro` emits the `og:*` and `twitter:card` tags.
- [ ] Tracking (2026-11-30, docs/superpowers/plans/2026-11-30-posthog-tracking.md): owner review of the colophon "Analytics" / "Analítica" row (draft copy).
- [ ] Tracking, owner steps (plan Task 7): create the PostHog project, set `PUBLIC_POSTHOG_KEY` (`.env` + Workers Builds), deploy, opt out on `/notrack/`, verify in incognito, build the insights and dashboard.
- [ ] Tracking follow-up plan: `/cv` Worker with Analytics Engine, bot rules (Bot Fight Mode, WAF), short link `/li`.
- [x] Short link `/gh` for the GitHub profile (2026-12-29, `public/_redirects`): 302 to `/?utm_source=github&utm_medium=profile`.
- [ ] Custom domain: add the `juaniw.com` zone to Cloudflare, then add `"routes": [{ "pattern": "juaniw.com", "custom_domain": true }]` to `wrangler.jsonc`, and redirect `www.juaniw.com` → `juaniw.com` with a Redirect Rule. Checked on 2026-12-27: the zone is on Cloudflare, `juaniw.com` serves the site and `www` redirects to it. Only the `routes` entry is not in `wrangler.jsonc`.

- [x] Guestbook: create the D1 database and set its real `database_id` in `wrangler.jsonc` (2026-12-27).
- [ ] Guestbook, owner setup (docs/specs/guestbook-dev-spec.md §12, steps in `portfolio-deploy`). The email notice needs `juaniw.com` onboarded in Email Service; until then signatures are saved and can be reviewed, and only the notice fails, in the logs. The domain has no DMARC record today, so Email Service will add one with `p=reject`: remember it if another service ever sends email from the domain. The Turnstile widget must list `juaniw.com`. Then the production criteria G1 to G6 (§13), including whether the rate limit works on the free plan and session replay hides the form and the list (§14).
- [ ] Guestbook, manual check before merging: a saved autofill profile does not fill the trap field.
- [ ] Guestbook, owner decisions: the rate limit counting a full IPv6 address instead of its /64.
- [ ] Guestbook, minor follow-ups: tests for HTML in a name, the empty state, the unit limits at 200 and 2,000 and the Turnstile retry address; sending A, then B, then A again gives A a new id, so it is saved twice if its first answer was lost; in `npm run guestbook`, Ctrl+C prints nothing until the current change ends, `wrangler` has no time limit, and a failure after Ctrl+C does not list what was applied.
- [ ] Guestbook, left from the review of 2026-12-28, not urgent: move to tested modules the logic still in `GuestbookForm.astro` (the Turnstile retry address, where the focus returns after a failure) and in `scripts/guestbook.mjs` (the queue of answers, Ctrl+C); a test for when the country filter announces; one source for the limits 40 and 280 (also typed in both dictionaries), the signature columns (`d1.ts`, `review.ts`) and the `/api/guestbook` path (`GuestbookForm.astro`).

## Detail copy TBDs (draft 2026-11-25, design/pages/work-detail.md)

The owner answers these in `docs/handoffs/2026-11-27-owner-input-and-ops.md` §A (questions there); the TBDs stay published until then.

- [ ] TBD build guard: once the TBDs below are gone, add an `astro:build:done` integration that fails the build if `dist/**/*.html` contains `TBD` (handoff §A.5).

- [ ] src/data/projects.json: `plataforma-clinica` → `stakeholders` (es, en)
- [ ] src/data/experiences.json: `mangoodev` → `stack`
- [ ] src/content/experiences/{es,en}/split-io.md: "Segmentación avanzada para enterprise" / "Advanced segmentation for enterprise" line
- [ ] Detail pages: closing links to case studies once a case study is published in `/escritos` (copy-mvp §4.10).
- [ ] Detail pages: owner review of the draft body copy and fact values (copy-mvp §4.10 marks them as draft).

## MVP pages (see .claude/skills/implement-page)

| Page | Spec | Built ES | Built EN | Verified | Doc updated |
|---|---|---|---|---|---|
| Now | ✅ | ✅ | ✅ | ☐ (owner manual checks) | ✅ |
| Uses | ✅ | ✅ | ✅ | ✅ | ✅ |
| Home ("Sobre mí", moved from Process 2026-11-25) | ✅ | ✅ | ✅ | ☐ | ✅ |
| About (split from Home 2026-12-23) | ✅ | ✅ | ✅ | ☐ (owner manual checks) | ✅ |
| 404 (EN only) | ✅ | n/a | ✅ | ✅ | ☐ |
| Projects | ✅ | ✅ | ✅ | ☐ | ✅ |
| Project detail | ✅ | ✅ | ✅ | ✅ | ☐ (diseno §8.8/§8.11/§9 proposals pending) |
| Experience detail | ✅ | ✅ | ✅ | ✅ | ☐ (diseno §8.8/§8.11/§9 proposals pending) |
| Colophon (phase 2) | ✅ | ✅ | ✅ | ☐ | ☐ |

When all six are ticked, continue with diseno-juaniw Annex A.5 step 6 (metadata, OG, icons, sitemap, robots), then the A.6 final check.
