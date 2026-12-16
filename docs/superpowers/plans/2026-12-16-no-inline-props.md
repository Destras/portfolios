# No Inline Props Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove every object or array literal built inside a prop or attribute, moving each one to a named `const`, with zero change to the rendered HTML.

**Architecture:** Pure refactor of 5 call sites in 5 `.astro` files. Each literal moves to a `const` in the frontmatter, or to the top of the `.map()` callback when it depends on the loop item. No new modules, no helpers, no tests. The proof is that `dist/` is byte-identical before and after.

**Tech Stack:** Astro 7 (`.astro` components), TypeScript.

**Spec:** `.claude/rules/no-inline-props.md` (the rule this plan enforces). Astro docs relied on:
- https://docs.astro.build/en/reference/astro-syntax/#jsx-like-expressions (frontmatter variables passed as dynamic attributes)
- https://docs.astro.build/en/basics/astro-components/#the-component-template (`class:list` as Astro's idiom, exempt from the rule)

## Global Constraints

- Work on the current branch `feat/tracking`. Do not create a branch or worktree.
- The rendered output must not change: `dist/` after each task equals the baseline.
- Code comments and commit messages in English.
- No new files under `src/`. No tests: testability is a later step, out of scope.
- `class:list`, spreads of a variable, and template literals (`style={`…`}`) are allowed and stay untouched.

## Inventory (violations found on 2026-12-16)

Found by scanning every `attr={…}` and `{...…}` expression in `src/**/*.astro` (multi-line aware) for an object or array literal, excluding `class:list`.

| # | File:line | Current code | Task |
|---|---|---|---|
| 1 | `src/components/ExperienceList.astro:53` | `{...(item.track ? { 'data-track': 'project_click', … } : {})}` | 1 |
| 2 | `src/components/pages/ColophonPage.astro:24` | `headers={[c.table.layer, c.table.tech, c.table.why]}` | 2 |
| 3 | `src/components/pages/UsesPage.astro:19` | `headers={[u.table.cat, u.table.item, u.table.note]}` | 2 |
| 4 | `src/pages/[locale]/index.astro:61` | `link={{ href: localizedPath('projects', locale), label: t.home.work.allLink }}` | 3 |
| 5 | `src/pages/[locale]/[section]/[slug].astro:43` | `title={detailTitle({ name: title, role: 'org' in data ? … : undefined })}` | 3 |

## Review Focus

1. **Tracking attributes on linked experience rows:** a row with `track` must still render all four `data-*` attributes (`data-track="project_click"`, `data-project`, `data-kind`, `data-target="detail"`), and a row without `track` must render none. The `dist/` diff in Task 1 pins this.
2. **Uses page with no rows:** `/uses` with an empty `u.rows` must still render only the lead and no table. The `headers` const moves out of the `&&` but the condition stays. The `dist/` diff in Task 2 pins this.
3. **Detail page `<title>` for projects vs jobs:** jobs keep `role`, projects get `undefined`. The `dist/` diff in Task 3 covers both kinds of detail pages.
4. **Type narrowing lost when moving code:** `'org' in data` narrows `data` for `data.role`. Moved into a `const`, it must still type-check. `npm run check` in Task 3 pins this.
5. **Name collisions in the frontmatter:** `[slug].astro` already has `title`. The new const must not shadow it (use `pageTitle`).

---

### Task 0: Baseline build

- [ ] **Step 1: Build and save the baseline**

Run: `npm run build && rm -rf .dist-baseline && cp -R dist .dist-baseline`
Expected: build succeeds; `.dist-baseline` exists.

(No commit.)

### Task 1: ExperienceList tracking attributes

**Files:**
- Modify: `src/components/ExperienceList.astro:33-53`

- [ ] **Step 1: Move the conditional to a `const trackInfo`**

At the top of the `items.map((item) => { … })` callback (next to `date` and `content`), declare `const trackInfo` with exactly the current ternary: the four `data-*` keys when `item.track` is set, `{}` otherwise. Replace line 53 with `{...trackInfo}`.

- [ ] **Step 2: Verify**

Run: `npm run check && npm run build && diff -r .dist-baseline dist`
Expected: `check` reports 0 errors; `diff` prints nothing.

- [ ] **Step 3: Commit**

```bash
git add src/components/ExperienceList.astro
git commit -m "refactor(experience): name the tracking attributes before spreading them"
```

### Task 2: DataTable headers

**Files:**
- Modify: `src/components/pages/ColophonPage.astro:16-24`
- Modify: `src/components/pages/UsesPage.astro:12-19`

- [ ] **Step 1: Add `const headers` to each frontmatter**

`ColophonPage.astro`: `const headers = [c.table.layer, c.table.tech, c.table.why];` and pass `headers={headers}`.
`UsesPage.astro`: `const headers = [u.table.cat, u.table.item, u.table.note];` and pass `headers={headers}`. Keep the `u.rows.length > 0 &&` condition as is.

- [ ] **Step 2: Verify**

Run: `npm run check && npm run build && diff -r .dist-baseline dist`
Expected: 0 errors; no diff.

- [ ] **Step 3: Commit**

```bash
git add src/components/pages/ColophonPage.astro src/components/pages/UsesPage.astro
git commit -m "refactor(pages): name the DataTable headers in the frontmatter"
```

### Task 3: Page-level props (home link, detail title)

**Files:**
- Modify: `src/pages/[locale]/index.astro:16-61`
- Modify: `src/pages/[locale]/[section]/[slug].astro:28-43`

- [ ] **Step 1: Home: `const allWorkLink`**

In the frontmatter: `const allWorkLink = { href: localizedPath('projects', locale), label: t.home.work.allLink };`. Pass `link={allWorkLink}` to `SectionTitle`.

- [ ] **Step 2: Detail: `const pageTitle`**

In the frontmatter, after `title`: `const pageTitle = detailTitle({ name: title, role: 'org' in data ? data.role[locale] : undefined });`. Pass `title={pageTitle}` to `Layout`. Leave `description` as is (no literal).

- [ ] **Step 3: Verify**

Run: `npm run check && npm run build && diff -r .dist-baseline dist`
Expected: 0 errors; no diff.

- [ ] **Step 4: Commit**

```bash
git add 'src/pages/[locale]/index.astro' 'src/pages/[locale]/[section]/[slug].astro'
git commit -m "refactor(pages): name the home link and detail title before passing them"
```

### Task 4: Rule and final sweep

**Files:**
- Commit: `.claude/rules/no-inline-props.md` (already written)
- Commit: `docs/superpowers/plans/2026-12-16-no-inline-props.md` (this plan)

- [ ] **Step 1: Sweep for leftovers**

Run: `grep -rnE '=\{\{|=\{\[|\{\.\.\.\(' src --include='*.astro'`
Expected: no output. Then open each `.astro` file with a multi-line prop and confirm no `{` or `[` literal opens inside a prop's expression (outside `class:list`).

- [ ] **Step 2: Full verification**

Run: `npm test && npm run build && diff -r .dist-baseline dist`
Expected: all tests pass; no diff. Then `rm -rf .dist-baseline` (it is not gitignored).

- [ ] **Step 3: Commit**

```bash
git add .claude/rules/no-inline-props.md docs/superpowers/plans/2026-12-16-no-inline-props.md
git commit -m "docs(rules): forbid object and array literals inside props"
```
