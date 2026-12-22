# Writing Section Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a bilingual Writing section (`/es/escritos/`, `/en/writing/`) that holds case studies now and notes later, and move Now out of the header.

**Architecture:** One new Markdown collection, `caseStudies`, with all its metadata in frontmatter. A pure module pairs the ES and EN files, validates them and drops drafts; every page and link reads through it. The section, its nav link and its 404 row exist only when at least one piece is visible: in `astro dev` drafts are visible, in a build they are not.

**Tech Stack:** Astro 7 (content collections, `glob()` loader), TypeScript, `node --test`.

**Spec:** the "Decisions" table below, settled with the owner in the grilling session of 2026-12-22. There is no separate spec file.

Astro docs relied on:
- https://docs.astro.build/en/reference/content-loader-reference/#glob-loader
- https://docs.astro.build/en/guides/content-collections/#build-time-collection-loaders (a frontmatter `slug` overrides the entry id, so ours is `urlSlug`)
- https://docs.astro.build/en/guides/content-collections/#defining-the-collection-schema
- https://docs.astro.build/en/guides/content-collections/#filtering-collection-queries (drafts through `import.meta.env.PROD`)
- https://docs.astro.build/en/guides/content-collections/#generating-routes-from-content
- https://docs.astro.build/en/reference/modules/astro-content/#render
- https://docs.astro.build/en/reference/routing-reference/#getstaticpaths

## Decisions

| # | Decision |
|---|---|
| W1 | The section is "Escritos" / "Writing". Case studies and notes live together in it. This replaces the planned `/es/casos` and `/en/case-studies`, which were never built. |
| W2 | Flat URLs: `/es/escritos/{slug}/`, `/en/writing/{slug}/`. The type is not in the URL. Slugs can differ per locale. |
| W3 | All content and metadata live in `src/content/case-studies/{es,en}/{name}.md`. No JSON row. |
| W4 | `draft: true` shows a piece in `astro dev` only. With nothing published, the build has no Writing pages and no link to them. |
| W5 | The six sections are a writing convention, not validated by the build. |
| W6 | The index has the h1 "Escritos" / "Writing" and one section, "Casos de estudio" / "Case studies". No Notes heading and no "coming soon". |
| W7 | Header nav: Projects · Writing. Now leaves the header and the 404 rows, and stays in the footer. The 404 rows are Home plus the header nav. |
| W8 | No links between case studies and the home page or work details yet. |
| W9 | A case study's header is its title and publication date. No role, period or stack: the author explains those in Context. No reading time or table of contents. |
| W10 | List rows show month and year, title and summary. The whole row is a link. Newest first. |
| W11 | The meta description is `metaDescription`, or `summary` when it's absent. |

## Global Constraints

- Work on a new branch `feat/writing` from `main`. Don't deploy, push or merge.
- Out of scope: the notes collection, any notes UI, and new analytics events.
- Code comments, docs and commit messages in English. `design/diseno-juaniw.md` is an existing Spanish document: edit it in Spanish.
- CSS uses tokens only (`.claude/rules/design-tokens.md`). No object or array literals in props (`.claude/rules/no-inline-props.md`).
- End each commit message with `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`.
- Baseline on 2026-12-22: `npm run check` 0 errors, `npm test` 120 passing, `npm run test:dist` 24 passing.

## Review Focus

1. **Publishing only one language** (`draft` removed from ES but not EN): the build fails and names the piece; it never ships half. Pinned in Task 1.
2. **A date near a month boundary** (`2026-12-01` built in Rosario, UTC-3): it must read "dic 2026", not "nov 2026". Pinned in Task 1.
3. **A production build with only drafts:** no page, nav link, 404 row or sitemap URL leaks. Pinned in Task 4.
4. **Two pieces with the same URL in one language:** the build fails instead of one silently replacing the other. Pinned in Task 1.
5. **An empty `publishedAt:`** must fail the build, not become January 1970. The schema uses `z.date()`, not `z.coerce.date()`. Checked in Task 2, Step 4.

## File Structure

| File | Responsibility |
|---|---|
| `src/lib/writing.ts` (new) | Pure logic: pairing, validation, drafts, order, date format. No `astro:*` imports. |
| `src/lib/writing.test.mjs` (new) | Its unit tests. |
| `src/lib/writing-entries.ts` (new) | Reads the collection and applies `writing.ts`. The only way to read case studies. |
| `src/lib/nav-items.ts` (new) | The header nav items, shared by `SiteNav` and the 404. |
| `src/content/case-studies/{es,en}/caso-de-ejemplo.md` (new) | The sample case study. |
| `src/components/Prose.astro`, `src/components/BackLink.astro` (new) | Markdown body styles and back link, extracted from `WorkDetailPage`. |
| `src/components/WritingList.astro` (new) | List rows. |
| `src/components/pages/WritingPage.astro`, `CaseStudyPage.astro` (new) | Index and detail bodies. |

---

### Task 1: Pure writing logic

**Files:**
- Create: `src/lib/writing.ts`
- Test: `src/lib/writing.test.mjs`

**Interfaces:**
- Consumes: `locales`, `isLocale`, `Locale` from `../i18n/locales.ts` (keep the `.ts` extension so Node can run it).
- Produces:

```ts
export interface WritingData {
	title: string;
	summary: string;
	metaDescription?: string;
	publishedAt: Date;
	urlSlug?: string;
	draft: boolean;
}
export interface WritingPiece<E> {
	/** File name without extension, the same in every locale. */
	name: string;
	publishedAt: Date;
	/** urlSlug, or the file name when it's absent. */
	slugs: Record<Locale, string>;
	entries: Record<Locale, E>;
}
export function pairWriting<E extends { id: string; data: WritingData }>(
	entries: readonly E[],
	options: { includeDrafts: boolean },
): WritingPiece<E>[];
export function formatMonth(date: Date, locale: Locale): string;
export function isoDate(date: Date): string; // 'YYYY-MM-DD'
```

- [ ] **Step 1: Create the branch**

Run: `git switch -c feat/writing main`

- [ ] **Step 2: Write the failing tests**

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatMonth, isoDate, pairWriting } from './writing.ts';

const entry = (id, data = {}) => ({
	id,
	data: { title: id, summary: 's', publishedAt: new Date('2026-12-22'), draft: false, ...data },
});
const pair = (name, data = {}) => [entry(`es/${name}`, data), entry(`en/${name}`, data)];
const all = { includeDrafts: true };
const published = { includeDrafts: false };

test('pairs both locales; slugs default to the file name', () => {
	const [piece] = pairWriting([entry('es/caso'), entry('en/caso', { urlSlug: 'case' })], published);
	assert.equal(piece.name, 'caso');
	assert.deepEqual(piece.slugs, { es: 'caso', en: 'case' });
	assert.equal(piece.entries.en.id, 'en/caso');
});

test('sorts newest first', () => {
	const pieces = pairWriting(
		[...pair('old', { publishedAt: new Date('2025-01-01') }), ...pair('new', { publishedAt: new Date('2026-01-01') })],
		published,
	);
	assert.deepEqual(pieces.map((p) => p.name), ['new', 'old']);
});

test('drafts are left out unless includeDrafts', () => {
	const entries = [...pair('a'), ...pair('b', { draft: true })];
	assert.deepEqual(pairWriting(entries, published).map((p) => p.name), ['a']);
	assert.equal(pairWriting(entries, all).length, 2);
});

test('no entries is valid', () => {
	assert.deepEqual(pairWriting([], published), []);
});

test('reports every problem in one error', () => {
	const entries = [entry('es/only-es'), entry('fr/other'), entry('es/deep/name')];
	assert.throws(() => pairWriting(entries, all), (e) => /only-es.*missing en/.test(e.message) && /fr\/other/.test(e.message) && /es\/deep\/name/.test(e.message));
});

test('locales must agree on draft and publishedAt', () => {
	assert.throws(() => pairWriting([entry('es/a', { draft: true }), entry('en/a')], published), /"a".*draft/);
	assert.throws(() => pairWriting([entry('es/a'), entry('en/a', { publishedAt: new Date('2026-01-01') })], published), /"a".*publishedAt/);
});

test('two pieces cannot share a URL in one locale', () => {
	assert.throws(() => pairWriting([...pair('a', { urlSlug: 'x' }), ...pair('b', { urlSlug: 'x' })], all), /"x"/);
});

test('dates are formatted in UTC', () => {
	const first = new Date('2026-12-01T00:00:00Z');
	assert.equal(formatMonth(first, 'es'), 'dic 2026');
	assert.equal(formatMonth(first, 'en'), 'Dec 2026');
	assert.equal(isoDate(first), '2026-12-01');
});
```

- [ ] **Step 3: Run them and see them fail**

Run: `node --test src/lib/writing.test.mjs`
Expected: FAIL, module `./writing.ts` not found.

- [ ] **Step 4: Implement `src/lib/writing.ts`**

Collect problems and throw once, starting with `Writing check failed:`, as `pairDetails` does in `src/lib/work-details.ts`. Validate drafts too, before filtering them out. Format with `Intl.DateTimeFormat(locale, { month: 'short', year: 'numeric', timeZone: 'UTC' })`.

- [ ] **Step 5: Run them in the owner's timezone and see them pass**

Run: `TZ=America/Argentina/Buenos_Aires node --test src/lib/writing.test.mjs`
Expected: 8 passing.

- [ ] **Step 6: Commit** as `feat(writing): pair, validate and order bilingual pieces`

### Task 2: Collection and sample case study

**Files:**
- Modify: `src/content.config.ts`
- Create: `src/lib/writing-entries.ts`, `src/content/case-studies/es/caso-de-ejemplo.md`, `src/content/case-studies/en/caso-de-ejemplo.md`

**Interfaces:**
- Consumes: `pairWriting`, `WritingPiece` (Task 1).
- Produces:

```ts
export type CaseStudy = WritingPiece<CollectionEntry<'caseStudies'>> & { kind: 'case-studies' };
export async function getCaseStudies(): Promise<CaseStudy[]>;
/** True when the section has something to show. Notes will count here too. */
export async function hasWriting(): Promise<boolean>;
```

- [ ] **Step 1: Add the `caseStudies` collection**

`glob({ base: './src/content/case-studies', pattern: '**/*.md' })` with a strict schema: `title` and `summary` non-empty strings; `metaDescription` non-empty, optional; `publishedAt: z.date()`; `urlSlug` optional, matching `/^[a-z0-9]+(?:-[a-z0-9]+)*$/`; `draft: z.boolean().default(false)`. Comment why the field is `urlSlug`: Astro's `slug` replaces the entry id and would break the pairing.

- [ ] **Step 2: Write the sample in both locales**

Same file name in both folders. Frontmatter:

```yaml
# es
title: Caso de estudio de ejemplo
summary: Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua ut enim ad minim.
publishedAt: 2026-12-22
draft: true
```

```yaml
# en
title: Sample case study
summary: Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua ut enim ad minim.
publishedAt: 2026-12-22
urlSlug: sample-case-study
draft: true
```

Body: one or two lorem ipsum paragraphs under each `##`. "Proceso y decisiones" also gets two `###` subsections, "Resultados" a bulleted list and "Aprendizajes" a numbered list, so each style can be seen. Headings, in order:
- ES: Contexto, Problema, Proceso y decisiones, Solución, Resultados, Aprendizajes
- EN: Context, Problem, Process and decisions, Solution, Results, Learnings

- [ ] **Step 3: Implement `src/lib/writing-entries.ts`** with `includeDrafts: !import.meta.env.PROD`

- [ ] **Step 4: Check the schema rejects an empty date**

Empty `publishedAt:` in the ES file and run `npm run build`. Expected: FAIL, naming `publishedAt`. Restore the value and run `npm run check && npm run build`. Expected: both succeed.

- [ ] **Step 5: Commit** as `feat(writing): case studies collection with a draft sample`

### Task 3: Shared detail pieces

**Files:**
- Create: `src/components/Prose.astro`, `src/components/BackLink.astro`
- Modify: `src/components/pages/WorkDetailPage.astro`

**Interfaces:**
- Produces: `<Prose><Content /></Prose>` (no props) and `<BackLink href={string} label={string} />`.

- [ ] **Step 1: Extract both components**

Move `.work-detail__body` and its `:global` rules to `Prose.astro` as `.prose`, and `.work-detail__back` to `BackLink.astro` as `.back-link`. Keep every value and the rule order. In `Prose`, extend the `ul` rules to `ol`, with `list-style: decimal` for `ol`. `WorkDetailPage` uses both and loses its `<style>`.

- [ ] **Step 2: Verify the work details are unchanged**

Run: `npm run check && npm run build && npm run test:dist`
Expected: 0 errors, 24 passing. In the browser, `/es/proyectos/plataforma-clinica/` and `/en/experience/harness/` look the same as on `main`.

- [ ] **Step 3: Commit** as `refactor(detail): extract Prose and BackLink`

### Task 4: Routes, pages and navigation

**Files:**
- Modify: `src/i18n/routeMap.ts`, `src/i18n/routes.ts`, `src/i18n/types.ts`, `src/i18n/es.ts`, `src/i18n/en.ts`, `src/components/pages/sectionPages.ts`, `src/pages/[locale]/[section].astro`, `src/pages/[locale]/[section]/[slug].astro`, `src/components/SiteNav.astro`, `src/components/pages/NotFoundPage.astro`
- Create: `src/lib/nav-items.ts`, `src/components/WritingList.astro`, `src/components/pages/WritingPage.astro`, `src/components/pages/CaseStudyPage.astro`
- Test: `tests/dist.test.mjs`

**Interfaces:**
- Consumes: `getCaseStudies`, `hasWriting`, `CaseStudy` (Task 2); `formatMonth`, `isoDate` (Task 1); `Prose`, `BackLink` (Task 3).
- Produces:

```ts
// routeMap.ts, after `projects`
writing: { es: 'escritos', en: 'writing' }
// routes.ts
export function writingPaths(slugs: Record<Locale, string>): LocalePaths;
// nav-items.ts
export interface NavItem { key: 'projects' | 'writing'; label: string; href: string }
export async function getNavItems(locale: Locale): Promise<NavItem[]>; // writing only if hasWriting()
// WritingList.astro
interface Props { items: readonly WritingItem[]; locale: Locale }
export interface WritingItem { title: string; summary: string; publishedAt: Date; href: string }
// CaseStudyPage.astro
interface Props { locale: Locale; piece: CaseStudy }
```

- [ ] **Step 1: Write the failing dist tests**

The tests read the frontmatter from disk, so they hold both now (draft only) and once a piece is published.

```js
// Case studies: frontmatter is the source, so these tests hold with drafts only and with published pieces.
const writingDir = (l) => join(root, 'src/content/case-studies', l);
const field = (src, key) => src.match(new RegExp(`^${key}:\\s*(.+)$`, 'm'))?.[1].trim();
const caseStudies = (existsSync(writingDir('es')) ? readdirSync(writingDir('es')) : [])
	.filter((f) => f.endsWith('.md'))
	.map((f) => {
		const src = Object.fromEntries(locales.map((l) => [l, readFileSync(join(writingDir(l), f), 'utf8').split(/^---$/m)[1]]));
		return {
			draft: field(src.es, 'draft') === 'true',
			slugs: Object.fromEntries(locales.map((l) => [l, field(src[l], 'urlSlug') ?? f.replace(/\.md$/, '')])),
		};
	});
const publishedStudies = caseStudies.filter((c) => !c.draft);
const writingBase = { es: '/es/escritos/', en: '/en/writing/' };
const navOf = (html) => html.match(/<nav class="site-nav[\s\S]*?<\/nav>/)[0];

test('drafts are never built', () => {
	for (const { slugs } of caseStudies.filter((c) => c.draft))
		for (const l of locales) assert.ok(!existsSync(join(dist, writingBase[l], slugs[l], 'index.html')), slugs[l]);
});

test('Writing exists and is linked only when something is published', () => {
	const live = publishedStudies.length > 0;
	const sitemap = readDist('sitemap-0.xml');
	for (const l of locales) {
		assert.equal(existsSync(join(dist, writingBase[l], 'index.html')), live, l);
		assert.equal(navOf(readDist(`${l}/index.html`)).includes(`href="${writingBase[l]}"`), live, `${l} nav`);
		assert.equal(sitemap.includes(`${site.url}${writingBase[l]}<`), live, `${l} sitemap`);
	}
	assert.equal(readDist('404.html').includes('href="/en/writing/"'), live, '404');
});

test('Now is in the footer, not in the header nav or the 404 rows', () => {
	for (const l of locales) {
		const html = readDist(`${l}/index.html`);
		assert.ok(!navOf(html).includes(`href="/${l}/now/"`), `${l} nav`);
		assert.ok(html.match(/<footer[\s\S]*<\/footer>/)[0].includes(`href="/${l}/now/"`), `${l} footer`);
	}
	assert.ok(!readDist('404.html').match(/<main[\s\S]*<\/main>/)[0].includes('href="/en/now/"'));
});

test('published case studies are listed, cross-linked and described', { skip: publishedStudies.length === 0 && 'nothing published' }, () => {
	for (const { slugs } of publishedStudies) {
		for (const [l, other] of [['es', 'en'], ['en', 'es']]) {
			const path = `${writingBase[l]}${slugs[l]}/`;
			const html = readDist(`${path.slice(1)}index.html`);
			assert.ok(readDist(`${writingBase[l].slice(1)}index.html`).includes(`href="${path}"`), `${path} not listed`);
			assert.match(html, new RegExp(`<link rel="canonical" href="${escapeRe(site.url + path)}"`));
			assert.ok(html.includes(`hreflang="${other}" href="${site.url}${writingBase[other]}${slugs[other]}/"`), `${path} hreflang`);
			assert.match(html, /<meta property="og:type" content="article"/);
			const crumbs = jsonLd(html).itemListElement;
			assert.equal(crumbs[1].item, `${site.url}${writingBase[l]}`);
			assert.equal(crumbs[2].item, `${site.url}${path}`);
			const d = decode(html.match(/<meta name="description" content="([^"]+)"/)[1]);
			assert.ok(d.length >= 120 && d.length <= 160, `${path}: description is ${d.length} chars; set metaDescription`);
		}
	}
});
```

- [ ] **Step 2: Run them and see them fail**

Run: `npm run build && npm run test:dist`
Expected: only "Now is in the footer…" fails. The published test is skipped.

- [ ] **Step 3: Add the route, `writingPaths` and the copy**

Remove `site.nav.now`; keep `site.footer.now`. Add `site.nav.writing` and a `writing` block to the type and both dictionaries:

| Key | ES | EN |
|---|---|---|
| `site.nav.writing` | Escritos | Writing |
| `writing.meta.title` | Escritos | Writing |
| `writing.meta.description` | Casos de estudio y notas de Juan Ignacio Werkalec sobre decisiones técnicas, trade-offs y lo que aprendí en el camino. | Case studies and notes by Juan Ignacio Werkalec on technical decisions, trade-offs and what I learned along the way. |
| `writing.title` | Escritos | Writing |
| `writing.caseStudiesHeading` | Casos de estudio | Case studies |
| `writing.back` | ← Escritos | ← Writing |

- [ ] **Step 4: Build the list and the two page bodies**

- `WritingList`: a `<ul>` whose rows copy the look of the linked `ExperienceList` row (grid, hover, arrow, `--row-date-col` from 48rem): `<time datetime={isoDate}>` with `formatMonth`, then the title, then the summary. No tracking attributes.
- `WritingPage`: `PageTitle`, then one `.page__section` with `SectionTitle` (id `case-studies-title`) and `WritingList`. Register it in `sectionPages` as `writing`.
- `CaseStudyPage`: `BackLink` to `localizedPath('writing', locale)`, `PageTitle` with the date in its slot (same type styles as `.exp-row__date`, `margin-top: var(--space-2)`), then `Prose` with the rendered body. Both pages use `<main id="contenido" class="page">`.

- [ ] **Step 5: Wire the routes**

- `[section].astro`: `getStaticPaths` becomes async and leaves out `writing` when `hasWriting()` is false.
- `[slug].astro`: it stays the only detail route, since two files can't share the pattern. `getStaticPaths` also returns one route per case study and locale, with props `{ locale, detail: piece }`. Branch on `detail.kind === 'case-studies'` to pick the title (`detailTitle({ name })`), description (W11), `routeKey`, paths, breadcrumb (Home → Writing → title) and page body. The work branch keeps its current output.

- [ ] **Step 6: Wire the navigation**

`SiteNav` and `NotFoundPage` both read `getNavItems`; the 404 puts its Home row first. Remove the "Casos de estudio joins later" comment in `SiteNav`.

- [ ] **Step 7: Verify the draft state**

Run: `npm run check && npm test && npm run build && npm run test:dist`
Expected: 0 errors; 128 unit tests passing; dist tests pass with 1 skipped.

- [ ] **Step 8: Verify the published state**

Set `draft: false` in both sample files and run `npm run build && npm run test:dist`. Expected: all pass, none skipped. Then restore `draft: true` in both and rebuild. `git diff src/content` must be empty.

- [ ] **Step 9: Check it in the browser**

Run `astro dev --background`. At 320px and at desktop width, check `/es/escritos/`, `/en/writing/`, both detail pages and a missing URL: the language switch goes from `/es/escritos/caso-de-ejemplo/` to `/en/writing/sample-case-study/` and back; Writing is marked in the nav on the index and the detail; the list, `###` and numbered-list styles look right in day and night mode. Stop it with `astro dev stop`.

- [ ] **Step 10: Commit** as `feat(writing): writing section, case study pages and nav`

### Task 5: Documentation

**Files:**
- Create: `docs/adr/0003-writing-content-in-frontmatter.md`
- Modify: `TODO.md`, `design/diseno-juaniw.md` (§2), `design/pages/404.md`, `.claude/skills/_shared/data-map.md`, `.claude/skills/portfolio-init/cleanup.md`, `.claude/skills/implement-page/reference/page-notes.md`

- [ ] **Step 1: Write ADR 0003**, in the format of ADR 0001: W1 to W5, why it departs from ADR 0001's JSON rows (the owner wants each piece self-contained in `src/content`, and there is no list data shared with other pages), why `urlSlug` and not `slug`, and how notes join: their own `src/content/notes/` collection through `pairWriting`, counted in `hasWriting()`, with slugs checked for clashes against case studies because URLs are flat.

- [ ] **Step 2: Update the existing docs**

- `TODO.md`: tick the "Casos de estudio" nav item, pointing to this plan. Add "Writing: replace the sample case study with the real one (title, file name, `urlSlug`, body) and remove `draft` in both locales". In the "closing links" item, change `/casos` to `/escritos`.
- `design/diseno-juaniw.md` §2: replace the two Casos rows with Escritos and Escrito, and update the main navigation line.
- `design/pages/404.md`: mark D-404-5 and D-404-11 as superseded by W7.
- `data-map.md`: add a Writing section covering files, frontmatter fields, drafts and how to publish. `cleanup.md`: also delete every `.md` under `src/content/case-studies/{es,en}/`. `page-notes.md`: update the `case-studies` and `case` rows.

- [ ] **Step 3: Final verification**

Run: `npm run check && npm test && npm run build && npm run test:dist`
Expected: same results as Task 4, Step 7.

- [ ] **Step 4: Commit** as `docs(writing): ADR 0003 and updated maps`
