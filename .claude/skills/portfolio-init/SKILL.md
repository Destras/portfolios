---
name: portfolio-init
description: Use when a forker wants to make this portfolio theirs (a fresh fork or clone that still shows the previous owner), when finishing an interrupted personalization, or when re-running the first-time setup on a fork that is already theirs.
---

# portfolio-init

Turn a fork into the forker's portfolio: their identity in both languages, the previous owner's content and process gone, at least one featured work entry, their theme, brand assets, `/now`, `/uses`, and an offer to deploy. This skill owns identity, cleanup, and assets; everything else it **chains** to the sibling skill that owns it and never repeats that skill's work.

**Before anything after the guard, read `.claude/skills/_shared/data-map.md`**: it says where every fact and prose block lives, "Verification" is the final gate, and "Rules for every skill" apply here in full. This skill does not repeat them.

**Interview in the forker's language**: the language of their messages. One topic per message. Ask about their life and work, never about files, keys, ids, or formats. Edit TypeScript, JSON, and Markdown in place with the Edit tool (not `sed -i`), matching the existing formatting (tabs, single quotes, double quotes when the text has an apostrophe); never re-serialize a whole file. Every command runs in a fresh shell: write it out in full each time, no variables carried between calls. Temporary files go in your session scratchpad directory, or a `mktemp -d` directory.

## 0. Guard

Run these two read-only commands. Nothing else runs, and nothing is written, until the guard passes.

```sh
git remote get-url origin
grep -n "name: '" src/data/site.ts
```

The guard **fires** when `origin` contains `Destras/portfolios`, or `site.name` is `Juan Ignacio Werkalec`. A fork cloned from GitHub keeps that `origin` until the forker changes it, so firing is normal on a real fork.

When it fires, say plainly, in the forker's language, which case it is:

- **Name is still Juan Ignacio Werkalec**: "This looks like the original repo or an untouched fork: it still holds the previous owner's data. Continuing deletes the previous owner's content (work entries, CV, `design/`, `docs/`, `TODO.md`) and replaces it with yours. Continue?"
- **Only `origin` matches**: "`origin` still points at the original repo, but the data here is already yours. Nothing of yours gets deleted. Continue?"

Continue only on an explicit yes in this conversation. Anything else ("no", "pará", silence, a question): stop, report that nothing was changed, and end the skill. Optionally mention `git remote set-url origin <their fork's URL>` so the guard stops firing on their fork.

## 1. Pick the mode

Decide from the files, never by asking:

| Mode | Observable | Path |
|---|---|---|
| **Fresh** | `site.name` is `Juan Ignacio Werkalec` | Steps 2–8 in order. |
| **Resume** (an earlier init stopped halfway) | `site.name` is not Juan's, and the leftover grep (step 8) has hits, or `design/`, `docs/`, or `TODO.md` exist | Step 2 asks only fields still holding the previous owner's values; step 3 deletes only what remains; then 4–8. |
| **Re-run** | `site.name` is not Juan's and the leftover grep is empty | Step R below. Nothing is deleted. |

A grep hit that is the forker's own data (their city is Rosario, they worked at Harness) does not count: drop that term from the pattern before deciding.

## 2. Identity interview

Read the current values first (`src/data/site.ts`, and in both dictionaries the `home`, `site.footer`, `projects.meta`, `styleguide.meta`, `colophon` keys). In fresh mode every value is the previous owner's: ask every topic. In resume mode, skip the topics whose values are already the forker's.

Topics, one per message:

1. Full name.
2. Job title.
3. City and country, and whether they also work remotely.
4. Hero: a one-line positioning statement (what they do, for whom or how).
5. Lead: a short paragraph under the hero.
6. Availability: what roles or work they are open to.
7. Facts: focus, tools, and spoken languages with level.
8. Contact: email, LinkedIn, GitHub, any other profile (each optional except email).
9. Domain the site will live on, or "none yet".
10. Source repo: propose the URL from `git remote get-url origin` when it is not `Destras/portfolios`; otherwise ask for their fork's URL.
11. CV: a path to their PDF, or "no CV".
12. Footer sign-off line (optional; today's says "From Rosario, with love.").

**Draft, then approve.** Show everything in one message, both languages side by side, and wait for approval or edits before writing:

- `site` fields: `name`, `jobTitle` (in English, as the JSON-LD field holds today), `address` (`country` as ISO-2, derived by you), `email`, `socialProfiles` (labels `LinkedIn`, `GitHub`, or the site's name), `knowsAbout` (the tools, one per item), `sourceRepo`, `url` (`https://<domain>`; with "none yet", `https://example.com` until `portfolio-deploy` sets the real address).
- `home.meta.title` (a tagline from the job title and positioning), `home.meta.description` (120–155 characters, naming the job title and the city; count them), `home.eyebrow` (`<city>, y remoto` / `<city>, and remote`, or the city alone), `home.title`, `home.lead`, `home.availability`, `home.facts` (Tools value = the `knowsAbout` list joined with commas).
- `site.footer.signoff`: their line, or, when skipped, a neutral one from the city (`Hecho en <city>.` / `Made in <city>.`). It cannot be empty: the footer prints `<updated> · <signoff>`.
- `projects.meta.description`: an opening with their name and job title only (`Proyectos y experiencia de <name>, <job title>.`); `portfolio-work` extends it once entries exist.
- `styleguide.meta.description`: `Los tokens y estilos base de este sitio.` / `The tokens and base styles of this site.`
- Colophon: the rows and lead that claim the previous owner's own choices, rewritten so nothing claims work the forker didn't do (drafts in [cleanup.md](cleanup.md), "Colophon").

**Write** after approval: `site.ts` (also replace the `cvHref` doc comment with `Path of the CV in public/, or null = no CV: links are not rendered.`) and the dictionary keys above, in both locales. `cvHref` itself changes in steps 3 and 6; leave `themeColor` to `portfolio-theme`.

## 3. Cleanup

Read [cleanup.md](cleanup.md). Show the forker the list it builds, the exact files and entries that will be deleted, in one message, and ask once: "This deletes all of this. Continue?" Delete nothing before a yes; on anything else, stop and say what is left to do.

After the yes, apply every row of cleanup.md, then run:

```sh
npm run check && npm test && npm run build
```

All three pass with zero work entries. `npm run test:dist` cannot pass until step 4 adds the first entry (its detail-page test needs at least one); say so to the forker and do not run it here.

## 4. Work

Chain `portfolio-work`, telling it it was invoked by `portfolio-init`. It loops on Add until at least one entry is featured on the home; this skill does not continue before that holds:

```sh
grep -c "kind: '" src/data/home.ts   # 1 or more
```

## 5. Theme

Chain `portfolio-theme` with the question "Keep the current themes (Salvia and Brasa), or create your own?" Keeping them ends that skill with nothing written.

## 6. Assets

1. **CV.** With a PDF: copy it to `public/<name-slug>-cv.pdf` (name lowercased, accents stripped, spaces to hyphens) and set `cvHref: '/<name-slug>-cv.pdf'`. Without one: `cvHref: null`, which hides every CV link.
2. **Icons and social card.** Read the first id in `THEMES` (`src/scripts/appearance.ts`), then from `src/styles/themes/<id>.css` the first (day) value inside `light-dark(...)` of `--color-bg`, `--color-text`, and `--color-accent`. Run, with the job title as written in `site.jobTitle`:

   ```sh
   node .claude/skills/portfolio-init/scripts/brand-assets.mjs --name "<site.name>" --title "<site.jobTitle>" --bg "<bg day>" --fg "<text day>" --accent "<accent day>" --out public
   ```

   It overwrites `favicon.svg`, `favicon.ico`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, and `og.png` in place, so the site never lacks them. When the forker brings their own files instead, copy those over the same names.

## 7. `/now`, `/uses`, deploy

1. Chain `portfolio-now`, then `portfolio-uses`, each told it was invoked by `portfolio-init`. Before each, ask whether they want to fill it now or skip it. A skipped page gets the minimal neutral state in [cleanup.md](cleanup.md), "Skipped pages", never the previous owner's text.
2. Offer `portfolio-deploy`. On yes, chain it. When it asks for the domain, the answer from step 2 stands: state it, don't ask again, and move on to the Worker name. Its own final confirmation governs any deploy. On no, tell the forker they can run `/portfolio-deploy` later, and, when `site.url` is still `https://example.com`, that the site must not be published before that step sets their real address.

## 8. Final check

Run the leftover grep and the success checks below. A leftover hit in the previous owner's data or prose gets fixed (rewrite it in both locales, with approval when it is prose); a term that is legitimately the forker's own (they live in Rosario, they worked at Harness) is dropped from the pattern, and you tell them which. Report done only when every check passes. Commit only if the forker asks.

## R. Re-run

The fork is already the forker's. Delete nothing, and ask nothing already answered.

1. Show the current values in the forker's language: the identity fields and home prose from step 2, the work entries with their featured position, the default theme, and the dates of `/now`.
2. Ask: "What do you want to change?" Draft only the changed fields in both locales, get approval, and write only those. Every other value stays byte for byte.
3. When the name, job title, or default theme changed, rerun step 6.2.
4. Ask once which of these they want to update: work, theme, `/now`, `/uses`. For each yes, run that skill as if the forker had invoked it directly (its "invoked by `portfolio-init`" first-fill branch does not apply). Skip the rest.
5. Offer `portfolio-deploy` as in step 7.2, then step 8.

## Success checks

From the repo root, in order:

```sh
grep -rnIiE 'Werkalec|juaniw|Destras|Harness|Split\.io|MangooDev|plataforma-clinica|Rosario' src public README.md astro.config.mjs wrangler.jsonc   # expect no output; drop |Rosario (or another term) only when it is the forker's own
test ! -e design && test ! -e docs && test ! -e TODO.md && test ! -e .claude/skills/implement-page && echo cleaned
grep -n "name: '" src/data/site.ts                          # the forker's full name
test "$(grep -c "kind: '" src/data/home.ts)" -ge 1 && echo featured
ls public/*.pdf 2>/dev/null                                 # only the forker's CV, or nothing when cvHref is null
npm run check && npm test && npm run build && npm run test:dist
```

Assets are the forker's: regenerate them into a scratch directory with the same arguments as step 6.2 and compare, e.g. `node .claude/skills/portfolio-init/scripts/brand-assets.mjs --name "<name>" --title "<title>" --bg "<bg>" --fg "<fg>" --accent "<accent>" --out <scratch>/assets && for f in favicon.svg favicon.ico apple-touch-icon.png icon-192.png icon-512.png og.png; do cmp <scratch>/assets/$f public/$f; done` prints nothing (generated output is deterministic).

Guard: on an unmodified clone of the original repo, answering no at step 0 leaves `git status --short` empty.

Re-run: on a finished fork, `git status --short | grep -E '^( D|D )'` prints nothing (no file deleted), and `git diff` shows only the fields the forker changed.
