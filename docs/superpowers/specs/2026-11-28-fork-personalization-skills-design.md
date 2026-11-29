# Fork personalization skills — design

Date: 2026-11-28 · Status: draft, pending owner approval

## Intent

The README already invites people to fork this repo. Today a fork is Juan's site: his name, his work, his themes, his domain. This document lists the Claude Code skills that let a forker turn it into **their** portfolio, what each skill does, and what "done" looks like after running it.

**Who forks:** another developer who needs a portfolio and doesn't want to build one. They can read code, but they expect the skills to do the heavy lifting and to ask only what nobody else can know: their data, their story, their taste.

This document is the deliverable of this session. Building the skills is a later step.

## Goals

- A forker goes from `git clone` to a deployed, bilingual (ES/EN) portfolio with only their content, by answering questions.
- Every skill can also be run on its own later (update `/now` each month, add a new job, swap a theme).
- The site never ends up in a publishable state that shows Juan's data, or that is empty or broken.

## Non-goals

- Changing the locale set (adding a language, or making the site single-language). The site stays ES + EN.
- Changing layout, page structure, typography, or fonts. The skills personalize content and color, not design.
- Changing the hosting platform. Deploy targets Cloudflare Workers, as today.
- Syncing a fork with upstream after `init`. A fork is a one-time copy: `init` rewrites content in place, so merging later changes from this repo would conflict on every content file. The README says so. Supporting sync would mean separating content from code, which is a different project.

## Anti-goals (failure even if it "works")

- A fork that publishes with any of Juan's data left (name, city, links, experiences, CV, `og.png`).
- A skill that asks the forker implementation questions ("which file?", "which token?") instead of content questions.
- A theme that passes the build but fails WCAG AA contrast.
- A skill that says "done" without `npm run check`, the tests, and `npm run build` passing.

## Principles shared by every skill

1. **Ask for content, never for implementation.** The skill knows where each piece of data lives (see the shared data map below).
2. **Bilingual by default.** The forker answers in one language. The skill writes both, shows the translation, and the forker approves or edits it. The content schema requires `es` and `en`, so a missing translation fails the build.
3. **Re-runnable.** If content already exists, the skill shows the current state and asks what changed. It does not start from zero.
4. **Verified before "done".** Each skill ends by running `npm run check`, `npm test`, `npm run build`, and `npm run test:dist` (it needs a fresh `dist/`), and reports the result. "Check, tests, and build pass" in this document means all four. If something fails, it fixes it or says so.
5. **Tokens only.** Any CSS a skill writes follows `.claude/rules/design-tokens.md`.
6. **Repo rules apply.** Code, comments, and docs written by a skill are in English (`CLAUDE.md`). The skills should rarely need Astro docs: the prerequisite and the data map make them edit data and CSS, not Astro APIs. When one does, it uses the Astro docs MCP if it's configured, and otherwise https://docs.astro.build (my call: a forker's Claude Code may not have the MCP, and the repo ships no `.mcp.json`). The CLAUDE.md rule "consult the Astro docs MCP before planning" still applies in full to building the skills and the prerequisite.

## Approaches considered

| # | Approach | Trade-off |
|---|---|---|
| 1 | Independent skills (`init`, `work`, `theme`, `now`, `uses`, `deploy`), each invoked alone | Simple, but `init` has to duplicate the logic of the others (first experience, theme choice) |
| 2 | One `personalize` skill with modes | One entry point, but a huge SKILL.md, and every mode loads the context of all of them |
| **3** | **Independent skills, and `init` orchestrates them** | Each one works alone and can be re-run; `init` doesn't duplicate anything and gives a guided first run. Shared knowledge lives in one reference file |

**Picked: 3** (owner, 2026-11-28).

## Prerequisite: centralize the owner's data (one-time refactor in this repo)

Today the owner's identity is hardcoded in ~10 places. A skill that edits all of them is fragile (it breaks whenever the code changes) and gives the forker diffs across files they don't understand. As step 1 of the build, in this repo and before any skill is written (it has not been done yet as of 2026-11-28), move every owner fact into one module, `src/data/site.ts` (name is the builder's call), and make everything read from it.

The owner picked this option on 2026-11-28, over teaching `init` every location.

What moves into it (found on 2026-11-28; the builder re-greps for `Werkalec`, `juaniw`, `Rosario`, `Destras` to confirm):

| Fact | Where it is hardcoded today |
|---|---|
| Full name | `SiteHeader.astro` (brand), `Layout.astro` (`og:site_name`, `og:image:alt`), `lib/page-meta.ts` (detail title suffix), `pages/[locale]/index.astro` (JSON-LD `name`), `public/manifest.webmanifest`, every `meta.title` in `i18n/es.ts` and `i18n/en.ts` |
| Job title (JSON-LD) | `pages/[locale]/index.astro` (`jobTitle`) |
| City / country | `lib/structured-data.ts` (`addressLocality`, `addressCountry`), `home.eyebrow`, `now.updated.place`, `site.footer.signoff` |
| Site URL / domain | `astro.config.mjs` (`site`), tests (`worker.test.mjs`, `dist.test.mjs`) |
| Email, CV path, social profiles, `knowsAbout` | already centralized in `src/data/contact.ts` (fold it into the new module or keep it; builder's call) |
| Source repo URL | `ColophonPage.astro` (`sourceUrl`) |
| Styleguide description | `i18n/*.ts` (`styleguide.meta.description` mentions `juaniw.com`) |

Also part of the prerequisite:

- **Meta titles built from the name.** `"Uses · Juan Ignacio Werkalec"` becomes `"Uses · ${name}"`, so the dictionaries hold only the page part.
- **Tests read from the module.** `tests/dist.test.mjs`, `structured-data.test.mjs`, `page-meta.test.mjs`, and `worker.test.mjs` assert Juan's literal name, domain, and profiles. They must read the expected values from the data module (or use fixture data), so the tests still pass after a forker runs `init`.
- **Theme list in one place.** The theme ids are repeated in `scripts/appearance.ts` (`THEMES`), `scripts/themeBootstrap.ts` (inline array), `Layout.astro` and `pages/404.astro` (CSS imports), and `data/styleguide.ts`. Where possible, derive them from `THEMES` (for example, generate the bootstrap array from `THEMES`; the CSP hash is already computed from `themeBootstrap` in `astro.config.mjs`). Whatever can't be derived is listed in the data map.

What stays in the dictionaries (`i18n/es.ts`, `i18n/en.ts`) is **prose**: hero title, lead, availability, facts (Focus, Tools, Languages), `/now` and `/uses` copy. The skills edit those directly, guided by the data map.

## Shared reference: the data map

One file that every skill reads: `.claude/skills/_shared/data-map.md` (location is my call; any non-skill folder works, since skills only load from folders with a `SKILL.md`). It is written after the prerequisite and lists:

- Each owner fact and the one file and key where it lives.
- Each prose block and its dictionary key, in both locales.
- Where work lives: `src/data/experiences.json`, `src/data/projects.json`, `src/content/{experiences,projects}/{es,en}/<id>.md`, `src/data/home.ts` (featured list), and the per-item home override in `home.work.<key>` of the dictionaries.
- Every place a theme is registered.
- Verification commands and what each one proves.
- The bilingual rule, the tokens rule, and the "no implementation questions" rule.

If the code changes, only this file has to be updated, not six skills.

## Naming

Skills are prefixed `portfolio-` (my call): `/init` is already a Claude Code built-in, and the prefix groups them in the skill list. All live in `.claude/skills/portfolio-*/SKILL.md`, next to the existing `implement-page`.

## The skills

### 1. `portfolio-init` — make the fork yours

**What it does**

0. **Upstream guard.** If it detects it is running in Juan's original repo (`origin` points to `Destras/portfolios`, or the data module still holds Juan's name), it stops and only continues after an explicit confirmation. Juan uses `work`, `theme`, `now`, and `uses` to maintain his own site, so they have no guard; `init` is the only destructive one.
1. **Identity interview**, one question at a time:
   - Full name; job title (for the hero and JSON-LD); city and country; "and remote?" (yes/no).
   - Hero: one-line positioning (today's: "Senior full-stack engineer, UI-first. I take ambiguous features from idea to production."), lead paragraph, availability line ("Open to senior frontend / full-stack roles — remote.").
   - Facts: focus, tools (also becomes JSON-LD `knowsAbout`), spoken languages with level.
   - Contact: email, LinkedIn, GitHub, other profiles (optional); domain the site will live on; source repo URL (their fork).
   - Footer signoff (optional; today's is "From Rosario, with love.").
   - Meta description for the home page (the skill drafts one from the answers; the forker approves it).
2. **Brand assets**:
   - CV: asks for the PDF path, copies it to `public/` with a slug name, updates the CV path. If there is none, the CV links are hidden or removed (builder decides which; the site must not link to a missing file).
   - Favicon set (`favicon.svg`, `.ico`, `apple-touch-icon.png`, `icon-192/512.png`): generated from initials + the theme's accent color, unless the forker provides their own.
   - `og.png`: a generated placeholder (name + title on the theme background), unless provided.
   - `manifest.webmanifest`: name.
3. **Cleanup of Juan's content and process** (after confirming with the forker, since it deletes files):
   - Deletes every experience and project (JSON rows and Markdown bodies), Juan's CV, `og.png`, and the favicons once replacements exist.
   - Deletes `design/`, `docs/` (Juan's process: specs, plans, ADRs, handoffs), `TODO.md` (Juan's backlog, which points into those folders), and the `implement-page` skill, which depends on `design/` (my call: it can't run without those files).
   - Removes owner-specific redirects in `public/_redirects` (old slugs, old CV path).
   - Resets `README.md` to a neutral one for the forker, keeping the commands and the skill list.
4. **Chains the other skills**, in order:
   - `portfolio-work`: required. It loops until there is **at least one** work entry and one featured item. The home "Featured work" is never empty.
   - `portfolio-theme`: "Keep Salvia/Brasa, or create your own?"
   - `portfolio-now`, then `portfolio-uses`: each one can be skipped. If skipped, the page is cleared to a minimal valid state, never left with Juan's text (builder decides between minimal copy and hiding the page from nav/footer).
   - `portfolio-deploy`: offered at the end.
5. **Final check**: re-greps the repo for Juan's identifiers (`Werkalec`, `juaniw`, `Destras`, `Rosario` unless the forker lives there, `Harness`, `Split.io`, `MangooDev`) and reports any leftovers. Runs check + tests + build.

**Success case**

The forker runs `/portfolio-init`, answers the questions, and when it finishes:
- `npm run dev` shows **their** name in the header, **their** hero, facts, and contact, in ES and EN.
- The home shows at least one featured work entry of theirs, with a working detail page.
- The leftover grep finds no trace of Juan. `design/` and `docs/` are gone, the CV link points to their PDF (or is gone), and the favicon and OG image are theirs.
- `/now` and `/uses` show their content or a clean minimal state.
- Check, tests, and build pass.

### 2. `portfolio-work` — add, edit, remove, and feature work

**What it does**

- **Add** an experience (a job) or a project (freelance or side work). The forker picks which.
  - Interview: organization or project name; role; start and end month (or ongoing); stack; a one-line summary (for the lists); for projects: status and stakeholders (optional).
  - **Detail page body**: interviews for the long-form story and writes `src/content/<kind>/{es,en}/<id>.md`. The body follows the existing shape: `## Context`, then `## Highlights` with one `###` per piece of work, each one with what was decided, why, and the outcome, using bold lead-ins. The skill pushes for decisions, trade-offs, and numbers (the site's positioning). It does not accept a list of responsibilities.
  - Writes the JSON row (`id`, localized `role`, `start`, `end`, ISO months, `summary`, `metaDescription` of ~120–155 chars, `stack`, a localized `slug` when the EN and ES slugs differ).
  - Asks "Feature it on the home?" If yes, where in the order. If the home needs different wording than the list (like today's clinical project: "Freelance" + a longer summary), it writes the override in `home.work.<key>` of both dictionaries.
- **Edit** an entry: shows the current facts and body, applies changes, and keeps both locales in sync.
- **Remove** an entry: deletes the row and both bodies, removes it from the featured list, and adds a 301 in `public/_redirects` only if the site is already deployed (asks).
- **Reorder the featured list.**
- After any change, regenerates the projects page meta description (today it names the companies) and asks the forker to approve it.

**Success case**

After `/portfolio-work` adds an entry:
- It shows up in `/es/proyectos/` and `/en/projects/` under the right heading (Experience or Freelance projects), with correct dates.
- Its detail page exists in both locales, with the fact sheet and the body, plus correct canonical, hreflang, breadcrumb JSON-LD, and meta description.
- If featured, it appears on the home in the chosen position.
- The `pairDetails` check passes (no locale is missing), and check, tests, and build pass.

### 3. `portfolio-theme` — create, adopt, or replace a color theme

**What it does**

1. **Explains the system** in a few lines, before asking anything:
   - A theme is 7 semantic color tokens (`--color-bg`, `--color-surface`, `--color-border`, `--color-text`, `--color-text-muted`, `--color-accent`, `--color-accent-hover`). `--color-focus` and the selection colors derive from them.
   - Each token has a day and a night value, written as `light-dark(<day>, <night>)` in `oklch`. The mode (day, night, or system) is independent of the theme.
   - The accent is only for interactive elements. That's why it needs contrast against the background.
   - It shows the two existing themes as examples (it can open `/styleguide`).
2. **Asks for input, in either form:**
   - **Full palette:** the 14 values (any CSS color format; the skill converts them to `oklch`).
   - **Seed:** one brand color, or a description ("earthy and warm"). The skill derives the 14 values the way Salvia and Brasa are built: background and text tinted with the accent hue, the same lightness ranges, the hover a step darker in day mode and lighter in night mode.
   - A theme name (a proper noun, not translated, like the existing ones) and an id.
3. **Validates WCAG AA** in both modes: text/bg ≥ 4.5:1, muted/bg ≥ 4.5:1, accent/bg ≥ 4.5:1 (links are text), accent-hover/bg ≥ 4.5:1, border/bg ≥ 3:1 where the border marks an input. If a value fails, it proposes the closest passing value and shows the before and after. **It doesn't finish with a failing pair.**
4. **Implements it** in every place listed in the data map: the CSS file in `src/styles/themes/<id>.css` with the same structure as `salvia.css` (selector, tokens, swatch), registration in `THEMES`, the bootstrap script, the CSS imports, and the styleguide data.
5. **Placement options**: add it to the selector, make it the default (`DEFAULT_THEME` and the `:root` selector), or **replace** Salvia and/or Brasa (removes their CSS, registration, and styleguide rows). At least one theme always remains.
6. Shows the result in `/styleguide` (dev server) in both modes and asks for approval.

**Success case**

- The new theme appears in the header's theme selector with its swatch, applies without a flash on reload (the bootstrap knows it), and persists across pages.
- Day and night both look right, and every contrast pair passes AA. The skill prints the ratios.
- If it was made the default, a first visit with no stored preference gets it. If it replaced the others, they are gone from the selector, the CSS, the styleguide, and the tests.
- Check, tests (`appearance.test.mjs` included), and build pass.

### 4. `portfolio-now` — write or update the /now page

**What it does**

- Interviews block by block, following the page's current structure: **Work** (a paragraph: current situation), **Building** (items: name + text), **Learning** (items), **Outside work** (items), **Latest films** (links; optional, the forker can drop the block), **Open to** (a paragraph). It also asks for the place.
- Writes ES and EN in the dictionaries. It sets the date in **both** dictionaries (`now.updated.date`, formatted per locale) and `NOW_UPDATED_ISO` in `NowPage.astro`, all to today, together. It also updates the footer's "Updated <month year>" line.
- Writes the page meta description from the content.
- **Re-run mode:** shows the current page and asks "what changed?" It only rewrites what changed and always bumps the date.
- If a block ends up empty, it is not rendered (the builder checks whether the component supports this today; if not, that's part of building this skill).

**Success case**

- `/es/now/` and `/en/now/` show the forker's current focus, with today's date, the same date in `<time datetime>`, and the place.
- A month later, `/portfolio-now` says what's there, asks what changed, and finishes in a couple of minutes.
- Check, tests, and build pass.

### 5. `portfolio-uses` — write or update the /uses page

**What it does**

- Interviews for the table rows: category · item · note (the note is one opinionated line on why, not a spec). It suggests categories (Editor, Terminal, AI, Hardware, Apps) but takes any.
- Asks for the lead line, which is also the meta description (decision D-U3 of the current page).
- Category and item names are mostly the same in ES and EN (product names). Notes are translated.
- **Re-run mode:** shows the current rows and lets the forker add, edit, remove, or reorder.

**Success case**

- `/es/uses/` and `/en/uses/` show the forker's tools and lead, and the meta description matches the lead.
- On mobile each row stacks as its own block, as today.
- Check, tests, and build pass.

### 6. `portfolio-deploy` — publish the fork on the forker's domain

**What it does**

- Checks that `site` (from the data module) matches the domain the forker wants. If `init` didn't ask, it asks now.
- Sets the Worker name in `wrangler.jsonc` (today `portfolios`; asks).
- Walks the forker through what only they can do: `wrangler login`, attaching the custom domain in Cloudflare, and (optional) Cloudflare Web Analytics. The CSP already allows its beacon. If the forker doesn't want analytics, the skill removes it from the CSP.
- Runs `npm run build` and `wrangler deploy` (with confirmation, since it publishes).
- Smoke-tests the live site: `/` redirects to `/es/` or `/en/` by `Accept-Language` (307), `/sitemap-index.xml` and `/robots.txt` use the new domain, and security headers from `public/_headers` are present.

**Success case**

- `https://<their-domain>/` redirects to their language, every page loads, canonicals and the sitemap point to their domain, and the headers are in place.
- The skill prints the live URL and the smoke-test results.

## Order of work for the builder

1. The prerequisite refactor (centralize data, data-driven tests, derive the theme list).
2. The shared data map.
3. `portfolio-work` and `portfolio-theme` (the two `init` depends on most).
4. `portfolio-now`, `portfolio-uses`.
5. `portfolio-init` (orchestrates the above).
6. `portfolio-deploy`.
7. README: replace the empty "Skills to personalize this repo" section with the list and the recommended first command (`/portfolio-init`).

## Decisions made with the owner (2026-11-28)

- The forker is another developer who wants a portfolio without building it.
- `init` deletes Juan's content and process, and chains `work` until there is at least one entry (option 2 of 3).
- The owner's data is centralized first, as a prerequisite (option 1 of 2).
- The theme skill accepts a full palette or a seed, validates AA, and can set the default or replace the existing themes.
- `/now` and `/uses` are re-runnable and update in place.
- Editing, removing, and featuring work go into the same `work` skill. Deploy is its own skill. Brand assets go inside `init`.
- Skills are separate and `init` orchestrates them (approach 3).
- Juan uses the skills on his own repo too; `init` has a guard against running there. Forks are one-time copies, with no upstream sync.

## Calls made by Claude (for the owner to check)

- Prefix `portfolio-` on every skill (`/init` is a built-in).
- Data map at `.claude/skills/_shared/data-map.md`.
- `init` also deletes `TODO.md` and the `implement-page` skill.
- The skills fall back to docs.astro.build when the Astro docs MCP is not configured.
- The AA contrast thresholds listed under `portfolio-theme`.
- `/now` blocks that end up empty are not rendered; the "Latest films" block is optional.

## Left to the builder

- The data module's name and shape, and whether `contact.ts` is folded in.
- How CV absence is handled (hide or remove the links).
- How a skipped `/now` or `/uses` is shown (minimal copy or hidden from nav and footer).
- The asset generation method (favicon, OG image).
- The exact interview wording, written in the forker's language as they answer.
