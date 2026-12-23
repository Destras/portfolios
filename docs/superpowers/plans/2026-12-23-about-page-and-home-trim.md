# About Page and Shorter Home Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move everything the home shows today to a new About page, and cut the home down to the pitch, featured writing and featured work.

**Architecture:** `about` becomes a regular section of the route map, rendered by `[section].astro` through `sectionPages`. The h1, lead and availability block becomes one component, `ProfileIntro.astro`, used by both pages with separate copy. Featured pieces are picked by hand in `src/data/home.ts`, like featured work, and resolved by a pure function that Node can test.

**Tech Stack:** Astro 7 (static), TypeScript, `node --test`.

**Spec:** the "Decisions" and "Copy" sections below, settled with the owner in the grilling session of 2026-12-23. There is no separate spec file.

Astro docs relied on:
- https://docs.astro.build/en/reference/routing-reference/#getstaticpaths
- https://docs.astro.build/en/guides/routing/#dynamic-routes
- https://docs.astro.build/en/basics/astro-components/#component-props
- https://docs.astro.build/en/guides/styling/#styling-in-astro (scoped styles don't reach child components)
- https://docs.astro.build/en/guides/content-collections/#querying-build-time-collections

## Decisions

| # | Decision |
|---|---|
| A1 | URLs `/es/about/` and `/en/about/`. The label is "About" in both languages. |
| A2 | About is the **first** header nav item: About · Proyectos · Escritos. The 404 rows reuse the nav, so they get it after Home. |
| A3 | About holds everything the home has today, in the same order: eyebrow, h1, lead, availability, buttons, facts, featured work **with** the freelance row. The owner will edit it later, so its copy has its own dictionary keys. |
| A4 | The home keeps, in order: h1, lead, availability, "Escritos destacados", "Trabajo destacado". It loses the eyebrow, both buttons, the facts and the freelance row. |
| A5 | The lead is two paragraphs, in both languages and on both pages. |
| A6 | Featured writing is picked by hand (`featuredWriting` in `src/data/home.ts`), in display order. An empty list hides the section. A name that isn't a published piece fails the build. |
| A7 | About carries the `ProfilePage` JSON-LD and `og:type` `profile`. The home gets a `WebSite` JSON-LD with the owner as `author`, and `og:type` `website`. |
| A8 | The About buttons keep `data-location="hero"`, so the existing analytics breakdowns keep working. |
| A9 | Changelog version `1.6.0`. |

## Copy

| Key | ES | EN |
|---|---|---|
| `home.lead[0]`, `about.lead[0]` | Ayudo a equipos a transformar ideas ambiguas y complejas en experiencias de usuario limpias, rápidas y confiables. | I help teams turn ambiguous, complex ideas into clean, fast and reliable user experiences. |
| `home.lead[1]`, `about.lead[1]` | Mi foco está en la arquitectura del frontend, la performance y en cerrar esos huecos de producto que separan una UI más de una memorable. | I focus on frontend architecture, performance and closing the product gaps that separate just another UI from a memorable one. |
| `home.writing.heading` | Escritos destacados | Featured writing |
| `home.writing.allLink` | Todos los escritos | All writing |
| `site.nav.about`, `about.meta.title` | About | About |
| `about.meta.description` | Quién soy y en qué trabajo: Juan Ignacio Werkalec, ingeniero full-stack senior con foco en UI, en Rosario y remoto. Experiencia, herramientas y contacto. | Who I am and what I do: Juan Ignacio Werkalec, senior full-stack engineer, UI-first, in Rosario and remote. Experience, tools and how to reach me. |
| changelog `1.6.0` title | Un inicio más corto y una página About | A shorter home and an About page |
| changelog `1.6.0` description | El inicio quería contar todo a la vez. Ahora va directo a lo que escribo y a dónde trabajé. Quién soy, qué herramientas uso y cómo contactarme pasaron a About. | The home tried to say everything at once. Now it goes straight to what I write and where I've worked. Who I am, the tools I use and how to reach me moved to About. |
| changelog `1.6.0` link label (`to: "about"`) | Ver About | See About |

Every other `about.*` string is today's `home.*` string, unchanged.

## Global Constraints

- Branch `feat/about-page` from `main`. `src/i18n/es.ts` has an uncommitted edit by the owner (`home.lead`): carry it to the branch; Task 1 replaces it with the final copy. Don't push, merge or deploy.
- Docs, comments and commit messages in English. `design/diseno-juaniw.md` is an existing Spanish document, so edit it in Spanish.
- CSS uses existing tokens only (`.claude/rules/design-tokens.md`). No object or array literals in props (`.claude/rules/no-inline-props.md`).
- `tests/dist.test.mjs` takes its expectations from the owner's data, never from literals.
- Baseline: `npm run check` 0 errors, `npm test` 148 passing, `npm run test:dist` 33 passing.

## Review Focus

1. **A fork with no case studies:** the home shows no empty "Featured writing" heading and no link to a Writing page that isn't built. Pinned in Task 3.
2. **A featured piece turned back into a draft, or a typo in its name:** the build fails and names the piece, instead of silently dropping it. Pinned in Task 3.
3. **A visitor looking for the email:** it is no longer on the home, so About must be in the nav of every page. Pinned in Task 2.
4. **Switching language on About:** both locales share the slug, so `/es/about/` must point to `/en/about/` and back. Pinned in Task 2.
5. **A 320 px phone:** three nav items must not cause horizontal scroll. Checked in Task 4.

---

### Task 1: Two-paragraph lead and the shared intro

**Files:**
- Create: `src/components/ProfileIntro.astro`
- Modify: `src/i18n/types.ts`, `src/i18n/es.ts`, `src/i18n/en.ts` (`home.lead`), `src/pages/[locale]/index.astro`
- Test: `tests/dist.test.mjs` ("home uses one positioning label and shows availability")

**Interfaces:**
- Produces: `ProfileIntro.astro` with `Props { eyebrow?: string; title: string; lead: readonly string[]; availability: string }`. It renders `p.profile-intro__eyebrow` (only with `eyebrow`), the page's `h1`, one `p.profile-intro__lead` per paragraph, and `p.profile-intro__availability`.
- Produces: `home.lead: readonly [string, string]` in `Dictionary`.

- [ ] **Step 1: Write the failing test.** Inside the existing loop of "home uses one positioning label and shows availability":

```js
const leads = [...html.matchAll(/<p class="profile-intro__lead"[^>]*>([\s\S]*?)<\/p>/g)].map((m) => decode(m[1]).trim());
assert.deepEqual(leads, [...t.home.lead], `${l}: lead paragraphs`);
```

- [ ] **Step 2: Run it.** `npm run build && npm run test:dist`. Expected: that test fails, the other 32 pass.
- [ ] **Step 3: Implement.** Set the type and the lead copy from the table. Create `ProfileIntro.astro` by moving the markup and the `.about-eyebrow`, `.about-title`, `.about-lead` and `.about-availability` rules out of `index.astro`, renamed to `.profile-intro__*`. Two style changes: the h1's `margin-top` applies only after an eyebrow (`.profile-intro__eyebrow + .profile-intro__title`), and `.profile-intro__lead + .profile-intro__lead` has `margin-top: var(--space-4)`. The home still passes the eyebrow in this task.
- [ ] **Step 4: Run** `npm run check && npm run build && npm run test:dist`. Expected: 0 errors, 33 pass.
- [ ] **Step 5: Commit** `feat(home): two-paragraph lead, in ES and EN`.

### Task 2: The About page

**Files:**
- Create: `src/components/pages/AboutPage.astro`, `src/data/about.ts`
- Modify: `src/i18n/routeMap.ts`, `src/i18n/{types,es,en}.ts`, `src/lib/nav-items.ts`, `src/components/pages/sectionPages.ts`, `src/pages/[locale]/[section].astro`
- Test: `tests/dist.test.mjs`

**Interfaces:**
- Consumes: `ProfileIntro.astro` (Task 1).
- Produces: route key `about: { es: 'about', en: 'about' }`, first in `routes`; `site.nav.about: string`; `NavItem['key']` gains `'about'`, first in `getNavItems()`.
- Produces: `aboutWorkRefs(t: Dictionary): WorkRef[]` in `src/data/about.ts`: today's three `featuredRefs` entries, with the freelance row spreading `t.about.work.clinical`.
- Produces: `Dictionary['about']`: `{ meta: PageMeta; eyebrow; title; lead: readonly [string, string]; actions: { email; cv }; availability; facts: readonly [Fact, Fact, Fact]; work: { heading; allLink; clinical: WorkOverride } }`.

- [ ] **Step 1: Write the failing tests.** Turn the file's `featured` parser into `workRefs(file)`, so `const featured = workRefs('src/data/home.ts')` and `const aboutWork = workRefs('src/data/about.ts')`. Declare `navOf`, `anchors` and `tagged` next to the other helpers at the top of the file. Then add:

```js
test('About is the first nav item on every page, and both locales point to each other', () => {
	for (const f of distHtmlFiles().filter((f) => /^(es|en)\//.test(f))) {
		const l = f.slice(0, 2);
		assert.equal(navOf(readDist(f)).match(/href="([^"]+)"/)[1], `/${l}/${routes.about[l]}/`, f);
	}
	for (const [l, other] of [['es', 'en'], ['en', 'es']]) {
		const html = readDist(`${l}/${routes.about[l]}/index.html`);
		assert.ok(html.includes(`hreflang="${other}" href="${site.url}/${other}/${routes.about[other]}/"`), l);
		assert.ok(readDist('sitemap-0.xml').includes(`${site.url}/${l}/${routes.about[l]}/<`), `${l} sitemap`);
	}
});

test('About shows the intro, the facts and its work rows', () => {
	for (const l of locales) {
		const t = dicts[l].about;
		const main = decode(readDist(`${l}/${routes.about[l]}/index.html`).match(/<main[\s\S]*<\/main>/)[0]);
		for (const text of [site.name, t.eyebrow, t.title, ...t.lead, t.availability, ...t.facts.flatMap((x) => [x.label, x.value])]) assert.ok(main.includes(text), `${l}: ${text}`);
		assert.equal(tagged(main, 'project_click').length, aboutWork.filter(({ kind, row }) => hasBody(kind, row)).length, l);
	}
});
```

  Point these existing tests at `${l}/${routes.about[l]}/index.html` and rename them from "home" to "About": the `ProfilePage` JSON-LD and `og:type` test (also assert `ld.url` is the About URL), and "home hero tags the email and CV buttons".

- [ ] **Step 2: Run** `npm run build && npm run test:dist`. Expected: the four About tests fail.
- [ ] **Step 3: Implement.** `AboutPage.astro` takes `{ locale }` and renders the home's current `<main>` with `t.about` copy, `ProfileIntro` with `eyebrow={`${site.name} — ${t.about.eyebrow}`}`, and the buttons, fact list and work section, with their styles. Every style value stays as it is. In `[section].astro`, build `profilePageJsonLd` only when `key === 'about'`, and pass `jsonLd` and `ogType` to `Layout`; other sections keep the defaults. The home keeps its own `ProfilePage` until Task 3.
- [ ] **Step 4: Run** `npm run check && npm test && npm run build && npm run test:dist`. Expected: 0 errors, 148 pass, 35 pass.
- [ ] **Step 5: Commit** `feat(about): About page in ES and EN, first in the nav`.

### Task 3: The shorter home, with featured writing

**Files:**
- Modify: `src/pages/[locale]/index.astro`, `src/data/home.ts`, `src/lib/writing.ts`, `src/lib/writing-entries.ts`, `src/lib/structured-data.ts`, `src/components/pages/WritingPage.astro`, `src/i18n/{types,es,en}.ts`
- Test: `src/lib/writing.test.mjs`, `src/lib/structured-data.test.mjs`, `tests/dist.test.mjs`

**Interfaces:**
- Consumes: route key `about` (Task 2), `ProfileIntro.astro` (Task 1).
- Produces, in `src/lib/writing.ts`: `pickPieces<P extends { readonly name: string }>(pieces: readonly P[], names: readonly string[]): readonly P[]`. Returns the pieces in the order of `names`; throws on a name it can't find.
- Produces, in `src/lib/writing-entries.ts`: `toWritingItems(pieces: readonly CaseStudy[], locale: Locale): WritingItem[]`, the mapping `WritingPage.astro` has inline today. Both pages use it.
- Produces, in `src/data/home.ts`: `export const featuredWriting: readonly string[] = ['construir-en-la-ui-vieja'];` and `featuredRefs(t)` with only `harness` and `split-io`. The `t` parameter stays: the fork skills use it for overrides.
- Produces, in `src/lib/structured-data.ts`: `websiteJsonLd({ url, name, author, locale }: { url: string; name: string; author: { name: string; url: string }; locale: Locale }): object`.

- [ ] **Step 1: Write the failing unit tests.**

```js
// src/lib/writing.test.mjs
test('pickPieces keeps the order of the names', () => {
	const pieces = [{ name: 'a' }, { name: 'b' }, { name: 'c' }];
	assert.deepEqual(pickPieces(pieces, ['c', 'a']), [{ name: 'c' }, { name: 'a' }]);
	assert.deepEqual(pickPieces(pieces, []), []);
});

test('pickPieces names the piece that is missing or unpublished', () => {
	assert.throws(() => pickPieces([{ name: 'a' }], ['a', 'nope']), /"nope".*featuredWriting/);
});

// src/lib/structured-data.test.mjs
test('websiteJsonLd names the site and its author', () => {
	const d = websiteJsonLd({ url: 'https://x.com/en/', name: 'X', author: { name: 'X', url: 'https://x.com/en/about/' }, locale: 'en' });
	assert.equal(d['@type'], 'WebSite');
	assert.equal(d.url, 'https://x.com/en/');
	assert.equal(d.inLanguage, 'en');
	assert.deepEqual(d.author, { '@type': 'Person', name: 'X', url: 'https://x.com/en/about/' });
});
```

- [ ] **Step 2: Write the failing dist tests.** Add `name: f.replace(/\.md$/, '')` to the objects of `caseStudies`, and parse the list with:

```js
const featuredWriting = [...readFileSync(join(root, 'src/data/home.ts'), 'utf8').match(/featuredWriting[^=]*=\s*\[([^\]]*)\]/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
```

```js
test('home is the intro, featured writing and featured work, with no contact buttons', () => {
	for (const l of locales) {
		const html = readDist(`${l}/index.html`);
		const main = decode(html.match(/<main[\s\S]*<\/main>/)[0]);
		assert.ok(!main.includes('profile-intro__eyebrow') && !main.includes('fact-list') && !main.includes('button-link'), l);
		assert.equal(tagged(main, 'project_click').length, featured.filter(({ kind, row }) => hasBody(kind, row)).length, l);
		assert.equal(main.includes(dicts[l].home.writing.heading), featuredWriting.length > 0, `${l}: writing heading`);
		const hrefs = featuredWriting.map((name) => `${writingBase[l]}${publishedStudies.find((c) => c.name === name).slugs[l]}/`);
		assert.deepEqual([...main.matchAll(/class="writing-row__link" href="([^"]+)"/g)].map((m) => m[1]), hrefs, l);
		if (hrefs.length > 0) assert.ok(main.indexOf(dicts[l].home.writing.heading) < main.indexOf(dicts[l].home.work.heading), `${l}: writing goes first`);
		assert.equal(jsonLd(html)['@type'], 'WebSite');
		assert.match(html, /<meta property="og:type" content="website"/);
	}
});
```

  The attribute order and scope attribute in `writing-row__link` depend on Astro's output; if the regex misses because of `data-astro-cid-*`, allow it with `[^>]*`.

- [ ] **Step 3: Run** `npm test; npm run build && npm run test:dist`. Expected: the three unit tests and the new dist test fail.
- [ ] **Step 4: Implement.** On the home, drop `eyebrow`, the buttons, the facts and their styles. Add a "Featured writing" section above featured work, with the same markup: `SectionTitle` linked to `localizedPath('writing', locale)`, then `WritingList`. Render it only when `featuredWriting` has items. The JSON-LD author URL is the locale's About URL. In the dictionaries, add `home.writing` and remove `home.eyebrow`, `home.actions`, `home.facts` and `home.work.clinical`; fix the comments that still describe them in `types.ts` and `home.ts`.
- [ ] **Step 5: Run** `npm run check && npm test && npm run build && npm run test:dist`. Expected: 0 errors, 151 pass, 36 pass.
- [ ] **Step 6: Check the two failure modes by hand, then restore the file.** With `featuredWriting = []`, the build passes and the home has no writing heading. With `featuredWriting = ['nope']`, the build fails and names `"nope"`.
- [ ] **Step 7: Commit** `feat(home): featured writing, and the profile details move to About`.

### Task 4: Changelog, fork skills, docs and visual check

**Files:**
- Modify: `src/data/changelog.json`, `.claude/skills/_shared/{data-map,test-persona,dry-run}.md`, `.claude/skills/portfolio-init/{SKILL,cleanup}.md`, `.claude/skills/portfolio-work/SKILL.md`, `design/pages/home.md`, `design/diseno-juaniw.md`, `TODO.md`
- Create: `design/pages/about.md`

**Interfaces:**
- Consumes: every key and file name from Tasks 1–3.

- [ ] **Step 1: Add the `1.6.0` changelog entry** at the top, with the copy above and `publishedAt` `2026-12-23`. If it ships on another day, change the date.
- [ ] **Step 2: Update the fork skills.**
  - `data-map.md`: move the `home.eyebrow`, `home.facts` and clinical override rows to `about.*`; add `about.*` prose, `home.writing.*`, `featuredWriting` and `aboutWorkRefs`; add `home.lead` and `about.lead` to "Typed counts" (2 each).
  - `portfolio-init/SKILL.md`: the draft step writes both `home.*` and `about.*`, including `about.meta.description`.
  - `cleanup.md`: `featuredWriting` becomes `[]` when the case studies are deleted; `aboutWorkRefs` returns `[]`; the clinical override is now `about.work.clinical`.
  - `portfolio-work/SKILL.md`: featuring asks about the home and about About; removing an entry also removes it from `aboutWorkRefs`.
  - Then run `grep -rnE "home\.(eyebrow|facts|actions|work\.clinical)" .claude src README.md`. Expected: no output.
- [ ] **Step 3: Update the design docs.** Create `design/pages/about.md` with decisions A1–A3 and A7–A8, the structure and the copy keys. In `design/pages/home.md`, add A4–A6 and A9 and mark the superseded decisions. In `diseno-juaniw.md`, add the About row to the route table and update the current nav line. In `TODO.md`, add the About row to the page table.
- [ ] **Step 4: Run everything:** `npm run check && npm test && npm run build && npm run test:dist`. Expected: 0 errors, 151 pass, 36 pass.
- [ ] **Step 5: Look at it.** In a headless browser, capture home and About in ES and EN at 320, 768 and 1280 px, plus one night-mode capture of each. Expected: no horizontal overflow, the space between the lead's paragraphs reads as a break, and About is marked as the current page in the nav.
- [ ] **Step 6: Commit** `docs: About page in the changelog, fork skills and design docs`.
