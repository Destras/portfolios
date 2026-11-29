# Fork Personalization Skills Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let a developer who forks this repo turn it into their own bilingual portfolio by running six `portfolio-*` Claude Code skills, after a one-time refactor that puts every owner fact in one module.

**Architecture:** Part A is a code refactor with TDD. Owner facts move into `src/data/site.ts`, meta titles are built from the name, the theme list is derived from `THEMES`, and tests read data instead of asserting Juan's literals. Part B adds two tested Node scripts (contrast/palette, brand assets), a shared data map, and six `SKILL.md` files. Each skill is verified with a scripted dry run in a throwaway worktree.

**Tech Stack:** Astro 7, TypeScript, `node --test` (type stripping), Cloudflare Workers (wrangler), Claude Code skills (`.claude/skills/*/SKILL.md`), `@resvg/resvg-js` (new devDependency, Task 7).

**Spec:** `docs/superpowers/specs/2026-11-28-fork-personalization-skills-design.md`

**Astro docs consulted (CLAUDE.md rule):**
- https://docs.astro.build/en/reference/configuration-reference/#top-level-options: `site` is the deployed URL used for the sitemap and canonicals. Task 1 reads it from `site.ts`.
- https://docs.astro.build/en/guides/imports/#importmetaglob and https://docs.astro.build/en/guides/imports/#glob-patterns: `import.meta.glob` takes only a literal pattern starting with `./`, `../` or `/`, and `{ eager: true }` loads every match. Task 3 uses it to import every theme CSS file.
- https://docs.astro.build/en/guides/imports/#import-statements: a CSS import injects the stylesheet into the page.
- https://docs.astro.build/en/guides/endpoints/#static-file-endpoints: `src/pages/<name>.<ext>.ts` exporting `GET` builds a static file. Task 1 replaces `public/manifest.webmanifest` this way, the same way `robots.txt.ts` already works.

## Global Constraints

- Every document, code comment, and commit message is in English (`CLAUDE.md`). Skill interviews talk to the forker in the forker's language.
- Every content field stays bilingual: `es` and `en` (the `localized` schema in `src/content.config.ts`). Locale set unchanged: `['es', 'en']`.
- CSS uses tokens only (`.claude/rules/design-tokens.md`). Literal colors exist only in `src/styles/themes/*.css`.
- "Check, tests, and build pass" means `npm run check && npm test && npm run build && npm run test:dist`, all exit 0.
- Skill names: `portfolio-init`, `portfolio-work`, `portfolio-theme`, `portfolio-now`, `portfolio-uses`, `portfolio-deploy`, each in `.claude/skills/<name>/SKILL.md`.
- Shared data map: `.claude/skills/_shared/data-map.md`.
- WCAG AA pairs (both modes): text/bg ≥ 4.5, text-muted/bg ≥ 4.5, text/surface ≥ 4.5, accent/bg ≥ 4.5, accent-hover/bg ≥ 4.5, focus/bg ≥ 3 (the styleguide's `contrast` table), border/bg ≥ 3 where the border marks an input.
- Only `portfolio-init` deletes content. It has an upstream guard (`origin` is `Destras/portfolios`, or `site.name === 'Juan Ignacio Werkalec'`).
- Skills are authored with `superpowers:writing-skills` and `mattpocock-skills:writing-for-agents`. Load both before Task 9.
- Juan's live site must keep rendering identically through Part A. After each Part A task, the built HTML of `/en/` and `/es/` matches the pre-refactor build except where the task says otherwise.

## Review Focus

1. **A theme id with characters that break the bootstrap string** (quote, space): `themeBootstrap` is inline JS built from `THEMES`. Expect ids restricted to `^[a-z][a-z0-9-]*$`. Pinned in Task 3.
2. **A forker with no CV**: every CV link (footer, home button) disappears and no link to a missing PDF ships. Pinned in Task 1 (`cvHref: null`) and Task 2's dist test.
3. **A fork with zero projects or zero experiences**: the projects page and dist tests must not assume both kinds exist, or that the old clinical slug exists. Pinned in Task 4.
4. **A seed color that can't reach AA** (pure yellow accent on a light background): the palette script must lower the accent's lightness until it passes, never return a failing palette. Pinned in Task 6.
5. **`init` run twice, or on Juan's repo**: the guard stops it, and a second run on a fork shows current values instead of wiping new content. Pinned in Task 14's dry-run checks.

---

## Part A — Centralize the owner's data

### Task 0: Baseline snapshot

**Files:** none committed.

- [ ] **Step 1:** Run `npm run build && cp -R dist /private/tmp/portfolio-baseline-dist`. Expected: exit 0. Tasks 1–4 diff against this snapshot with `diff -r` on `en/index.html`, `es/index.html`, `en/experience/harness/index.html`, `404.html`.

### Task 1: `site.ts`, the single home of owner facts

**Files:**
- Create: `src/data/site.ts`
- Delete: `src/data/contact.ts` (folded in)
- Create: `src/pages/manifest.webmanifest.ts`; Delete: `public/manifest.webmanifest`
- Modify: `astro.config.mjs` (`site`), `src/lib/structured-data.ts`, `src/pages/[locale]/index.astro`, `src/components/SiteFooter.astro`, `src/components/pages/ColophonPage.astro`
- Test: `src/data/site.test.mjs`, `src/lib/structured-data.test.mjs`

**Interfaces:**
- Produces, in `src/data/site.ts` (no `astro:*` imports, so Node and `astro.config.mjs` can import it):
  ```ts
  export interface SocialProfile { label: string; href: string }
  export interface Site {
    url: string;            // 'https://juaniw.com', no trailing slash
    name: string;           // 'Juan Ignacio Werkalec'
    jobTitle: string;       // 'Senior Full-Stack Engineer' (JSON-LD)
    address: { locality: string; country: string }; // { locality: 'Rosario', country: 'AR' }
    email: string;
    cvHref: string | null;  // null = no CV: links are not rendered
    socialProfiles: readonly SocialProfile[];
    knowsAbout: readonly string[];
    sourceRepo: string;     // 'https://github.com/Destras/portfolios'
    themeColor: string;     // manifest theme color; copy Salvia's day accent as a hex
  }
  export const site: Site;
  ```
- `ProfileInput` in `structured-data.ts` gains `address: { locality: string; country: string }`. The hardcoded Rosario/AR is removed.

- [ ] **Step 1: Write failing tests.** `site.test.mjs`: `site.url` matches `/^https:\/\/[^/]+$/`; `site.name.length > 0`; every `socialProfiles[].href` starts with `https://`; `cvHref` is `null` or starts with `/` and ends `.pdf`, and when not null, `public${cvHref}` exists (`fs.existsSync`). In `structured-data.test.mjs`, pass `address: { locality: 'Córdoba', country: 'AR' }` and assert `mainEntity.address` is `{ '@type': 'PostalAddress', addressLocality: 'Córdoba', addressCountry: 'AR' }`.
- [ ] **Step 2:** `npm test`. Expected: FAIL (module not found; address still Rosario).
- [ ] **Step 3: Implement.** Create `site.ts` with today's values (copied from `contact.ts`, `index.astro`, `structured-data.ts`, `ColophonPage.astro`). Thread `address` through `profilePageJsonLd`. `astro.config.mjs`: `import { site } from './src/data/site.ts'` and `site: site.url`. Point every `data/contact` import to `data/site`. When `cvHref` is null, `SiteFooter` drops the CV row and the home drops the CV button. The manifest endpoint returns `{ name: site.name, icons: [...same two icons] }` as JSON.
- [ ] **Step 4:** `npm test`. Expected: PASS. Then run `npm run build` and diff against the baseline. Expected: identical HTML. `dist/manifest.webmanifest` has the same JSON content as the old file (key order may differ).
- [ ] **Step 5: Commit** `refactor: centralize owner facts in src/data/site.ts`.

### Task 2: Titles, brand, and eyebrow built from `site.name`

**Files:**
- Modify: `src/lib/page-meta.ts`, `src/lib/page-meta.test.mjs`, `src/layouts/Layout.astro` (`og:site_name`, `og:image:alt`), `src/components/SiteHeader.astro` (brand), `src/pages/[locale]/index.astro`, `src/pages/[locale]/[section].astro`, `src/pages/404.astro`, `src/i18n/es.ts`, `src/i18n/en.ts`

**Interfaces:**
- Produces, in `page-meta.ts`:
  - `pageTitle(part: string): string` returns `` `${part} · ${site.name}` ``
  - `homeTitle(tagline: string): string` returns `` `${site.name} · ${tagline}` ``
  - `detailTitle({ name, role })`: unchanged signature, suffix from `site.name`
- Dictionary contract change: every `meta.title` holds only its page part (`'Uses'`, `'Proyectos'`, `'404'`, …). `home.meta.title` holds the tagline (`'Senior Full-Stack Engineer, UI-first'`). `home.eyebrow` holds only the place part (`'Rosario, y remoto'` / `'Rosario, and remote'`). The home renders `` `${site.name} — ${t.home.eyebrow}` ``.

- [ ] **Step 1: Write failing tests** in `page-meta.test.mjs`. Import `site` and build expectations from it, never the literal name: `pageTitle('Uses') === 'Uses · ' + site.name`, `homeTitle('X') === site.name + ' · X'`, and the existing `detailTitle` cases rewritten the same way.
- [ ] **Step 2:** `npm test`. Expected: FAIL (`pageTitle` not exported).
- [ ] **Step 3: Implement** the helpers. Wrap every `meta.title` consumer: `[section].astro` → `pageTitle(meta.title)`, `index.astro` → `homeTitle(...)`, `404.astro` → `pageTitle(...)`. Strip the name from the dictionaries and replace the two Layout literals and the SiteHeader brand with `site.name`.
- [ ] **Step 4:** `npm test`, then `npm run build`, diff against the baseline. Expected: identical `<title>`, OG tags, header, and eyebrow. Then `grep -rn "Werkalec" src --include='*.astro' --include='*.ts' | grep -v src/data/site.ts`. Expected: only prose meta descriptions (projects, styleguide) and `src/content/`.
- [ ] **Step 5: Commit** `refactor: build titles and brand from site.name`.

### Task 3: Theme list derived from `THEMES`

**Files:**
- Modify: `src/scripts/themeBootstrap.ts`, `src/scripts/appearance.ts`, `src/scripts/appearance.test.mjs`, `src/layouts/Layout.astro`, `src/pages/404.astro`
- Test: `src/scripts/themeBootstrap.test.mjs`, `src/scripts/themeFiles.test.mjs` (new)

**Interfaces:**
- `themeBootstrap` (string) is built from `THEMES.map((t) => t.id)` via `JSON.stringify`. It imports `./appearance.ts` with the explicit extension, because `astro.config.mjs` loads it under Node too.
- `appearance.ts` exports `THEME_ID_PATTERN = /^[a-z][a-z0-9-]*$/`.
- Theme CSS is loaded with `import.meta.glob('../styles/themes/*.css', { eager: true })` in `Layout.astro` and `404.astro`, replacing the two explicit imports. Adding or deleting a file in `src/styles/themes/` is the whole CSS registration.

- [ ] **Step 1: Write failing tests.**
  - `themeBootstrap.test.mjs`: for every id in `THEMES`, `themeBootstrap.includes(JSON.stringify(id))`. Every id matches `THEME_ID_PATTERN`. Evaluating the script with a stub `document.documentElement.dataset` and a `localStorage` returning `THEMES[1].id` sets `dataset.theme` to it. A stored `'"><script>'` sets nothing.
  - `appearance.test.mjs`: replace the literal `'salvia'` expectations with `DEFAULT_THEME`, and replace `'THEMES lists salvia then brasa'` with "DEFAULT_THEME is in THEMES; ids are unique".
  - `themeFiles.test.mjs`: every `THEMES` id has `src/styles/themes/<id>.css`, every CSS file there has a `THEMES` entry, and each file defines `--swatch-<id>`.
- [ ] **Step 2:** `npm test`. Expected: FAIL (`THEME_ID_PATTERN` missing).
- [ ] **Step 3: Implement.** Keep the minified shape of the bootstrap. The CSP hash in `astro.config.mjs` already hashes whatever string `themeBootstrap` is, so it needs no change.
- [ ] **Step 4:** `npm test && npm run build`. Expected: PASS. The built `en/index.html` bootstrap script byte-matches the baseline (same ids, same order) and the theme CSS is still in the bundle (`grep -l 'data-theme=\"brasa\"' dist/_astro/*.css` finds a file).
- [ ] **Step 5: Commit** `refactor: derive theme registration from THEMES`.

### Task 4: Data-driven tests

**Files:**
- Modify: `src/worker.test.mjs`, `tests/dist.test.mjs`

**Interfaces:**
- Consumes `site` (Task 1), and `src/data/experiences.json` and `src/data/projects.json` read with `fs`.

- [ ] **Step 1: Rewrite tests** (they're the deliverable here):
  - `worker.test.mjs`: use `https://example.com`. The worker is domain-agnostic.
  - `dist.test.mjs`: build every URL from `site.url`. The JSON-LD `sameAs` equals `site.socialProfiles.map((p) => p.href)` and `jobTitle` equals `site.jobTitle`.
  - Detail-page tests iterate over the JSON rows that have bodies. The expected detail count is `2 × rows with a body in src/content`, not `>= 8`. The title check builds its expectation with `detailTitle`'s format from the first experience row, and the breadcrumb test uses the first row of whichever kind exists.
  - The translated-slug test iterates over every row with a `slug` whose `es !== en`, checking canonical and hreflang both ways. The old-slug assertions are replaced by "every non-comment line of `dist/_redirects`, if the file exists, matches `^\S+ \S+ 30[18]$`".
  - The "Freelance projects" heading test runs only when `projects.json` is non-empty.
- [ ] **Step 2:** `npm test && npm run build && npm run test:dist`. Expected: PASS on Juan's data.
- [ ] **Step 3: Prove the tests are data-driven.** In a scratch worktree (`git worktree add /private/tmp/pf-datatest`), set `projects.json` to `[]`, delete `src/content/projects/`, change `site.name` to `Test Person` and `site.url` to `https://example.com`. Run the full check. Expected: PASS. Then remove the worktree.
- [ ] **Step 4: Commit** `test: make tests read owner data instead of literals`.

---

## Part B — Shared knowledge, scripts, and skills

### Task 5: Data map

**Files:**
- Create: `.claude/skills/_shared/data-map.md`

- [ ] **Step 1: Write the map** as tables (fact → file → key). Write it with `mattpocock-skills:writing-for-agents`. It covers:
  - Every `Site` field.
  - Every dictionary prose key the skills edit: `home.{meta.title, meta.description, eyebrow, title, lead, availability, facts, work.<override>}`, `site.footer.{updated, signoff}`, all of `now.*`, `uses.*`, `projects.meta.description`, `styleguide.meta.description`.
  - Work files: the JSON rows, `src/content/{kind}/{es,en}/<id>.md`, `src/data/home.ts`, `home.work.<key>`.
  - Theme registration after Task 3: the CSS file, `THEMES`/`DEFAULT_THEME`, the `:root` selector of the default theme, and `contrast` in `src/data/styleguide.ts`.
  - `NOW_UPDATED_ISO`, assets in `public/`, `public/_redirects`, `wrangler.jsonc` `name`.
  - The verification command line from Global Constraints, and the three shared rules: bilingual, tokens, no implementation questions.
- [ ] **Step 2: Verify the map is complete.** Run `grep -rn "Werkalec\|juaniw\|Rosario\|Destras" src public astro.config.mjs wrangler.jsonc`. Every hit is in a file and key the map lists, or in `src/content/`. Expected: no unlisted hit.
- [ ] **Step 3: Commit** `docs: add data map for portfolio skills`.

### Task 6: Contrast and palette script

**Files:**
- Create: `.claude/skills/portfolio-theme/scripts/palette.mjs`
- Test: `.claude/skills/portfolio-theme/scripts/palette.test.mjs`. Add it to `npm test` by changing the script to `node --test "src/**/*.test.mjs" ".claude/skills/**/*.test.mjs"`.

**Interfaces (exported functions plus a CLI):**
- `parseColor(css: string): { l: number; c: number; h: number }`: accepts `oklch(L C H)`, `#rgb`, `#rrggbb`, `rgb(r g b)` and `rgb(r, g, b)`. Throws on anything else, with a message naming the accepted forms.
- `contrastRatio(a: string, b: string): number`: WCAG 2.x ratio via sRGB relative luminance (OKLCH → OKLab → linear sRGB, gamut-clamped).
- `checkPalette(p: Palette): { pair: string; mode: 'day' | 'night'; ratio: number; min: number; pass: boolean }[]`. `Palette` has 7 tokens, each `{ day: string; night: string }`. The pairs and minimums come from Global Constraints.
- `derivePalette(seed: string): Palette`: keeps Salvia's lightness and chroma for each token and swaps in the seed's hue. The accent takes the seed's chroma, clamped to ≤ 0.16. Afterwards it lowers the day accent and hover lightness (and raises the night ones) in 0.01 steps until every pair passes.
- `toCss(id: string, p: Palette, opts: { isDefault: boolean }): string`: the file body in the exact structure of `salvia.css`, including the `--swatch-<id>` block.
- CLI: `node palette.mjs check <palette.json>` and `node palette.mjs derive "<seed>" <id>` print a table and exit 1 if any pair fails.

- [ ] **Step 1: Write failing tests.**
  - `contrastRatio` reproduces the Salvia and Brasa ratios in `src/data/styleguide.ts` within ±0.1, for example Salvia text/bg day ≈ 17.2 and Brasa accent/bg night ≈ 5.9.
  - `parseColor('#ffffff')` is ≈ `{ l: 1, c: 0 }`.
  - `parseColor('hsl(0 0% 0%)')` throws.
  - `checkPalette` of Salvia's values all pass.
  - `derivePalette('#ffff00')` (Review Focus 4) returns a palette where every check passes.
  - `derivePalette` of Salvia's own accent gives lightness values within 0.02 of Salvia's.
  - `toCss('ocean', p, { isDefault: false })` contains `:root[data-theme="ocean"]` and `--swatch-ocean`, and no bare `:root,` line.
- [ ] **Step 2:** `npm test`. Expected: FAIL.
- [ ] **Step 3:** Implement. No dependencies. The conversion math is the standard OKLab matrices (Björn Ottosson's reference).
- [ ] **Step 4:** `npm test`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(skills): palette and contrast script for portfolio-theme`.

### Task 7: Brand assets script

**Files:**
- Create: `.claude/skills/portfolio-init/scripts/brand-assets.mjs`
- Test: `.claude/skills/portfolio-init/scripts/brand-assets.test.mjs`
- Modify: `package.json` (devDependency `@resvg/resvg-js`)

**Interfaces:**
- `initials(name: string): string`: the first letter of the first and last words, uppercased (`'Juan Ignacio Werkalec'` → `'JW'`, `'Prince'` → `'P'`).
- `faviconSvg({ initials, bg, fg }): string` and `ogSvg({ name, title, bg, fg, accent }): string` (1200×630).
- `writeAssets({ name, title, colors, outDir }): Promise<string[]>`: writes `favicon.svg`, `favicon.ico` (one 32×32 PNG inside an ICO container), `apple-touch-icon.png` (180), `icon-192.png`, `icon-512.png`, and `og.png` (1200×630). Returns the written paths. It renders with `@resvg/resvg-js` with `loadSystemFonts: true` and `font-family="sans-serif"`.

- [ ] **Step 1: Write failing tests.**
  - The `initials` cases above, and `''` throws.
  - `writeAssets` into a temp dir writes 6 files.
  - Each PNG starts with the PNG signature and has the right IHDR width and height.
  - The ICO starts with `00 00 01 00 01 00`.
  - `faviconSvg` output contains the initials and parses as XML (has `<svg` and `</svg>`).
- [ ] **Step 2:** `npm i -D @resvg/resvg-js && npm test`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npm test`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(skills): brand asset generator for portfolio-init`.

### Task 8: Dry-run harness for skills

**Files:**
- Create: `.claude/skills/_shared/test-persona.md`. A fictional forker: "Ana Pérez", frontend engineer in Córdoba AR, two jobs, one side project, seed color `#1f6feb`, a two-row `/uses`, a `/now`, no CV. It has every answer each skill will ask for, in Spanish.
- Create: `.claude/skills/_shared/dry-run.md`. How to dry-run a skill: create a worktree in `/private/tmp/pf-dry-<skill>`, then dispatch a fresh subagent with "Run the skill `<name>` in this worktree. You are the forker described in test-persona.md: answer its questions only from that file; if it asks something the file doesn't answer, record the question and answer 'skip'." Then run the skill's success checks, listed in its own `SKILL.md` under `## Success checks`, and remove the worktree.

- [ ] **Step 1:** Write both files.
- [ ] **Step 2: Commit** `docs(skills): test persona and dry-run procedure`.

Each skill task below follows the RED-GREEN cycle of `superpowers:writing-skills`:
- **Baseline.** Dry-run the request with no skill (subagent prompt: "make this portfolio mine using test-persona.md") and record what goes wrong.
- **Write.** Write the `SKILL.md` with a `description` that starts "Use when…", a body that points to `_shared/data-map.md` instead of repeating it, and a `## Success checks` section with runnable commands.
- **Green.** Dry-run with the skill. Every success check passes, and the subagent recorded no implementation question.
- **Commit.**

### Task 9: `portfolio-work`

**Files:** Create `.claude/skills/portfolio-work/SKILL.md`.

**Behavior** (spec §2): add, edit, remove, feature, and reorder; write the body in the existing `## Context` / `## Highlights` shape; push back on responsibility lists; regenerate `projects.meta.description` and get approval for it. Removing an entry asks before adding a redirect.

**Success checks:**
- The added id is in the JSON and in `src/content/<kind>/{es,en}/<id>.md`.
- The id appears in `featuredRefs` when it was featured.
- `dist/{es,en}/…/<slug>/index.html` exists.
- The full check passes.
- After a remove, a grep for the removed id in `src/` finds nothing.

- [ ] Steps: Baseline → Write → Green (dry-run "add Ana's first job, featured"; then "remove it") → Commit `feat(skills): portfolio-work`.

### Task 10: `portfolio-theme`

**Files:** Create `.claude/skills/portfolio-theme/SKILL.md` (uses Task 6's script).

**Behavior** (spec §3):
- Explains the 7 tokens × day/night system in ≤ 10 lines first.
- Accepts a full palette or a seed, and always runs `palette.mjs check`. It never writes a failing palette.
- Writes the CSS via `toCss`, adds a `THEMES` entry (its id must match `THEME_ID_PATTERN`; the name is a proper noun), and updates the styleguide `contrast` rows from the check output.
- Placement: add, make default (move the `:root,` selector and `DEFAULT_THEME`), or replace (delete the CSS, the `THEMES` entry, and the `contrast` row). At least one theme always remains.
- Ends by asking the forker to look at `/styleguide` in both modes (`astro dev --background`).

**Success checks:**
- `node palette.mjs check` exits 0 for the new theme.
- `themeFiles.test.mjs` passes, and the full check passes.
- When made default, `grep -l ':root,' src/styles/themes/*.css` lists only the new file.

- [ ] Steps: Baseline → Write → Green (dry-run "derive from #1f6feb, make it default, replace Brasa"; second dry-run with seed `#ffff00`) → Commit `feat(skills): portfolio-theme`.

### Task 11: `portfolio-now`

**Files:** Create `.claude/skills/portfolio-now/SKILL.md`. Modify `src/components/pages/NowPage.astro` so blocks with no items or an empty body don't render, and `films` becomes optional in `src/i18n/types.ts`.

- [ ] **Step 1 (code, TDD):** add a dist test showing that an empty `learning.items` renders no `#now-learning` section. Run it on a scratch worktree with that block emptied: FAIL. Implement the conditional rendering: PASS. Run the full check on the real data. Commit `feat(now): skip empty blocks`.
- [ ] **Step 2 (skill):** behavior per spec §4. The date is set in four places together: both `now.updated.date` values in locale format, `NOW_UPDATED_ISO`, and both `site.footer.updated`. Re-run mode shows the current page and asks what changed.

**Success checks:**
- `NOW_UPDATED_ISO` equals today.
- `dist/en/now/index.html` contains `<time datetime="<today>">`.
- The full check passes.

- [ ] Steps: Baseline → Write → Green (two dry-runs: first fill, then "I started learning Rust") → Commit `feat(skills): portfolio-now`.

### Task 12: `portfolio-uses`

**Files:** Create `.claude/skills/portfolio-uses/SKILL.md`.

**Behavior** (spec §5): edit the rows; the lead is also `uses.meta.description`; re-run mode supports add, edit, remove, and reorder.

**Success checks:**
- The row count in `dist/en/uses/index.html` `<tbody>` equals the persona's row count.
- The meta description equals the lead.
- The full check passes.

- [ ] Steps: Baseline → Write → Green → Commit `feat(skills): portfolio-uses`.

### Task 13: `portfolio-deploy`

**Files:** Create `.claude/skills/portfolio-deploy/SKILL.md`.

**Behavior** (spec §6):
- Confirm the domain and set `site.url`; set the `wrangler.jsonc` `name`.
- List the steps only the forker can do (`! npx wrangler login`, attaching the custom domain, optional Web Analytics). Without analytics, remove `https://cloudflareinsights.com` and `https://static.cloudflareinsights.com` from the CSP in `astro.config.mjs`.
- `npm run deploy` only after explicit confirmation.
- Smoke tests: `curl -sI https://<domain>/ -H 'Accept-Language: es'` returns `307` with `location: …/es/`; `/sitemap-index.xml` and `/robots.txt` contain the domain; `x-frame-options` is present.

**Success checks** (dry-run without a real deploy):
- `site.url` and the wrangler `name` are updated.
- The full check passes.
- The skill stopped and asked before `npm run deploy`.

- [ ] Steps: Baseline → Write → Green → Commit `feat(skills): portfolio-deploy`.

### Task 14: `portfolio-init`

**Files:** Create `.claude/skills/portfolio-init/SKILL.md`.

**Behavior** (spec §1, in order):
0. Guard.
1. Identity interview, writing `site.ts` and the home/footer prose in both locales.
2. Assets: copy the CV or set `cvHref: null`; run `brand-assets.mjs` with the chosen theme's colors (asked after the theme step, so the order is interview → cleanup → work → theme → assets → now → uses).
3. Cleanup, after one confirmation listing what will be deleted:
   - every row and body;
   - `public/<Juan's CV>.pdf`, `og.png`, and the icons;
   - `design/`, `docs/`, `TODO.md`, `.claude/skills/implement-page/`;
   - the owner lines in `public/_redirects`;
   - the README, reset to commands + skills list + "forks are one-time copies".
4. Chain `portfolio-work`, looping until at least one featured row exists, then `portfolio-theme`, `portfolio-now`, `portfolio-uses`, and offer `portfolio-deploy`. A skipped `/now` or `/uses` gets one minimal neutral line per locale (my call, settling the spec's open point: hiding pages would change nav and routing code, which is a non-goal).
5. Leftover grep for `Werkalec|juaniw|Destras|Harness|Split\.io|MangooDev|plataforma-clinica` (plus `Rosario` unless that's the forker's city) over `src public README.md astro.config.mjs wrangler.jsonc`, then the full check.

**Success checks:**
- The leftover grep is empty.
- `design/`, `docs/`, and `TODO.md` don't exist.
- `site.name` is the persona's name.
- At least one featured row exists.
- The full check passes.
- Guard: running the skill in an unmodified clone of this repo stops before any write.
- Second run on the finished fork: it shows the current values and deletes nothing the forker added.

- [ ] Steps: Baseline → Write → Green (three dry-runs: full persona; the guard on a fresh clone; a re-run on the result) → Commit `feat(skills): portfolio-init`.

### Task 15: README and final verification

**Files:** Modify `README.md`. Keep the owner's uncommitted edits there: read the current working copy first and merge.

- [ ] **Step 1:** Fill "Skills to personalize this repo": one line per skill, the recommended first command `/portfolio-init`, a note that forks are one-time copies, and the Cloudflare requirement.
- [ ] **Step 2:** Run the full check on Juan's repo. Expected: PASS, and the built home and detail HTML still match the Task 0 baseline (except intended changes: none on Juan's data).
- [ ] **Step 3: Commit** `docs: document the portfolio skills in the README`.
