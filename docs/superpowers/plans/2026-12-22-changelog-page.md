# Changelog Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a bilingual page (`/es/changelog/`, `/en/changelog/`) that tells how this site evolved, one version at a time.

**Architecture:** All entries live in `src/data/changelog.json`, with both languages in each entry. A pure module validates and sorts them, and the page renders static HTML with the full date. A small processed script adds the relative time in the browser. With no entries, neither the page nor its footer link is built.

**Tech Stack:** Astro 7, TypeScript, Zod (`astro/zod`), `Intl`, `node --test`.

**Spec:** the "Decisions" table below, settled with the owner in the grilling session of 2026-12-22. There is no separate spec file.

Astro docs relied on:
- https://docs.astro.build/en/guides/content-collections/#the-file-loader
- https://docs.astro.build/en/guides/content-collections/#when-to-create-a-collection
- https://docs.astro.build/en/guides/client-side-scripts/#script-processing
- https://docs.astro.build/en/guides/client-side-scripts/#pass-frontmatter-variables-to-scripts
- https://docs.astro.build/en/reference/configuration-reference/#securitycsp (processed scripts are hashed by Astro)

## Decisions

| # | Decision |
|---|---|
| C1 | An entry earns its place if a visitor can see or use the change, or if it tells an interesting decision about how the site is built. No fixes, copy edits, dependency bumps or refactors. |
| C2 | Versions: major = the site enters a new stage (a redesign); minor = something new (page, section, theme); patch = a small improvement still worth telling. The first entry is `1.0.0`. |
| C3 | Versions are written by hand. They are not tied to git tags, GitHub Releases or `package.json`. |
| C4 | The HTML carries the full date. A script adds the relative time ("hace 3 días"), so it is never stale, and without JavaScript the date remains. |
| C5 | An entry is a title, one paragraph of 2–4 sentences and an optional link. No images, categories or page per version. |
| C6 | "Changelog" in both languages, linked from the footer only. |
| C7 | Newest first. Hairline rows with the version and date in the left column (the Writing list look); above the title on mobile. |
| C8 | One JSON file. The build fails on a missing translation, an invalid or repeated version, or dates that go against the version order. |
| C9 | `/portfolio-init` empties the changelog in a fork. |
| C10 | "Templates" means color themes. New ones are future versions. |

**Why not a content collection (C8):** Astro's `file()` loader only logs a warning on a repeated `id`, and logs instead of failing when its `parser` throws (`node_modules/astro/dist/content/loaders/file.js`). Parsing the imported JSON with our own schema makes every rule fail the build, and Node can test it.

## Global Constraints

- Branch `feat/changelog` from `main`. Don't push, merge or deploy.
- Docs, comments and commit messages in English; `design/diseno-juaniw.md` is an existing Spanish document, so edit it in Spanish.
- CSS uses existing tokens only (`.claude/rules/design-tokens.md`). No object or array literals in props (`.claude/rules/no-inline-props.md`).
- Baseline: `npm run check` 0 errors, `npm test` 133 passing.

## Review Focus

1. **A visitor west of Rosario on publication day:** their calendar may still be on the day before. It reads "hoy", never "mañana". Pinned in Task 1.
2. **Two versions on the same day** (`1.4.0`, `1.5.0`): the higher version comes first, and `1.10.0` sorts above `1.9.0`. Pinned in Task 1.
3. **An entry that links to a section that isn't built** (Writing with only drafts): no dead link ships. Pinned in Task 2.
4. **An empty changelog:** no page, footer link or sitemap URL. Pinned in Task 2, and checked with a real build.
5. **An impossible date** (`2026-02-30`): the build fails. Pinned in Task 1.

## Entry copy

The Spanish was approved by the owner. **The English is a translation the owner still has to review.**

| Version | Date | Title (ES / EN) | Link |
|---|---|---|---|
| 1.5.0 | 2026-12-22 (change it if it ships on another day) | Este changelog / This changelog | — |
| 1.4.0 | 2026-12-22 | Escritos, con el primer caso de estudio / Writing, with the first case study | `writing` |
| 1.3.0 | 2026-11-28 | Un portfolio que podés hacer tuyo / A portfolio you can make yours | the GitHub repo |
| 1.2.0 | 2026-11-26 | Elegí tu tema / Pick your theme | — |
| 1.1.0 | 2026-11-25 | Las primeras páginas, en dos idiomas / The first pages, in two languages | `projects` |
| 1.0.0 | 2026-11-24 | Initial commit / Initial commit | `styleguide` |

English descriptions:

- **1.5.0:** A portfolio is a product too, and I like showing how it evolves. Only the changes worth reading go here; small fixes stay in Git.
- **1.4.0:** The site showed what I did, but not how I thought about it. Writing is the place for that: decisions, options I ruled out and what I'd do differently. The first one is about why I built a feature in a UI that was going away.
- **1.3.0:** The code is open, but adapting it by hand was tedious. I added Claude Code skills that ask about your work, your tools and your colors, and write the changes for you.
- **1.2.0:** The themes were already there, but nobody could pick one. Now a selector in the header changes the color and switches between day and night. Until you choose, the site follows your system's mode.
- **1.1.0:** In two days the site went from empty to having a home, projects, Uses, Now and a colophon, in Spanish and in English. If a translation is missing, the check fails before anything is published.
- **1.0.0:** Day one had no pages, only foundations: two color themes, Salvia and Brasa, each with a day and a night mode. I defined the colors as tokens before designing anything, so the palette can change without touching the components.

---

### Task 1: Entries, validation and relative time

**Files:**
- Create: `src/data/changelog.json`, `src/lib/changelog.ts`, `src/scripts/relativeDay.ts`
- Test: `src/lib/changelog.test.mjs`, `src/scripts/relativeDay.test.mjs`

**Interfaces (produces):**

```ts
// src/lib/changelog.ts (no astro:* imports)
export type ChangelogEntry; // { version, publishedAt: 'YYYY-MM-DD', title: {es,en}, description: {es,en}, link?: { to: SectionKey | https URL, label: {es,en} } }
export function parseChangelog(raw: unknown): ChangelogEntry[]; // validated, newest version first; throws on any problem
export function isSectionKey(to: string): to is SectionKey;
export function formatDay(iso: string, locale: Locale): string; // '22 dic 2026' / 'Dec 22, 2026'
// src/scripts/relativeDay.ts (runs in the browser: no Zod)
export function relativeDay(iso: string, today: Date, locale: string): string;
```

- [ ] **Step 1:** Write the failing tests. `parseChangelog`: sorts `1.9.0`, `1.10.0`, same-day entries by version; accepts `[]`; rejects a missing or empty translation, `1.0`, `v1.0.0`, `01.0.0`, a repeated version, `2026-02-30`, a newer version with an older date, an unknown link target, an `http:` link and an unknown key; the real `changelog.json` parses. `relativeDay`: 0 → "hoy", 1 → "ayer", 3 → "hace 3 días", 7 → "hace 1 semana", 24 → "hace 3 semanas", 30 → "hace 1 mes", 364 → "hace 11 meses", 365 → "hace 1 año"; a future day → "hoy"; the local evening still counts as the same day.
- [ ] **Step 2:** `npm test` → the new files FAIL (modules missing).
- [ ] **Step 3:** Implement both modules and write the six entries. Days are whole calendar days between `iso` and the visitor's local date.
- [ ] **Step 4:** `npm test` → all pass. Commit.

### Task 2: Page, route and footer link

**Files:**
- Create: `src/lib/changelog-entries.ts` (`changelog: ChangelogEntry[]`, `hasChangelog: boolean`), `src/components/pages/ChangelogPage.astro`
- Modify: `src/i18n/{routeMap,types,es,en}.ts`, `src/components/pages/sectionPages.ts`, `src/pages/[locale]/[section].astro`, `src/components/SiteFooter.astro`
- Test: `tests/dist.test.mjs`

Dictionary: `site.footer.changelog` = "Changelog"; `changelog.{meta,title,lead}`. Lead: "Cómo fue cambiando este sitio, versión por versión." / "How this site has changed, version by version."

- [ ] **Step 1:** Write the failing dist tests: page, footer link and sitemap URL exist exactly when there are entries; every version renders in order with its title, `<time datetime>` and a hidden, empty relative-time element; every internal link in the page body points to a built file.
- [ ] **Step 2:** `npm run build && npm run test:dist` → the new tests FAIL.
- [ ] **Step 3:** Implement. Footer order: Now · Uses · Colophon · Changelog · Styleguide. A link to Writing is dropped while Writing isn't built. External links open in a new tab and say so.
- [ ] **Step 4:** `npm run check && npm test && npm run build && npm run test:dist` → all pass. Repeat build and dist tests with `[]` in the JSON, then restore it.
- [ ] **Step 5:** Look at both locales at desktop and mobile widths, in day and night. Commit.

### Task 3: Fork skill and docs

**Files:** Modify `.claude/skills/portfolio-init/cleanup.md`, `.claude/skills/_shared/data-map.md`, `design/diseno-juaniw.md` §2, `TODO.md`

- [ ] **Step 1:** `cleanup.md`: `src/data/changelog.json` becomes `[]`. `data-map.md`: a "Changelog" section with the file, the fields, and rules C1 and C2. Design doc: a sitemap row and the footer note. `TODO.md`: owner review of the English copy.
- [ ] **Step 2:** Run the full verification line again. Commit.
