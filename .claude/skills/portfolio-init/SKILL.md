---
name: portfolio-init
description: Use when a forker wants to make this portfolio theirs (a fresh fork or clone that still shows the previous owner), when finishing an interrupted personalization, or when re-running the first-time setup on a fork that is already theirs.
---

# portfolio-init

Turn a fork into the forker's portfolio: their identity in both languages, the previous owner's content and process gone, at least one featured work entry, their theme, brand assets, `/now`, `/uses`, and an offer to deploy. This skill owns identity, cleanup, and assets; everything else it **chains** to the sibling skill that owns it and never repeats that skill's work.

**Before anything after the guard, read `.claude/skills/_shared/data-map.md`**: it says where every fact and prose block lives, "Verification" is the final gate, and "Rules for every skill" apply here in full. This skill does not repeat them.

**Interview in the forker's language**: the language of their messages. One topic per message. Ask about their life and work, never about files, keys, ids, or formats. Edit TypeScript, JSON, and Markdown in place with the Edit tool (not `sed -i`), matching the existing formatting (tabs, single quotes, double quotes when the text has an apostrophe); never re-serialize a whole file. Every command runs in a fresh shell: write it out in full each time, no variables carried between calls. Temporary files go in your session scratchpad directory, or a `mktemp -d` directory.

## 0–1. Guard and mode

Everything in this step only reads. Nothing else runs, and nothing is written, until the guard passes.

```sh
git remote get-url origin
grep -n "name: '" src/data/site.ts
```

Then run the four owner-trace probes below, from the repo root, and pick the mode from their output, never by asking.

### Owner-trace probes

Each prints the previous owner's content still in the repo; no output means none.

1. **Leftover grep**: names, domain, handles, work, and sentinel sentences that only the previous owner's `/now`, `/uses`, and colophon contain (the grep cannot see binaries; probe 2 covers those):

   ```sh
   grep -rnIiE 'Werkalec|juaniw|Destras|Harness|Split\.io|MangooDev|plataforma-clinica|Rosario|el criterio sigue siendo mío|judgment is still mine|templa el cuerpo y la cabeza|tempers body and mind|por qué elegí cada pieza|why I picked each piece' src public README.md astro.config.mjs wrangler.jsonc
   ```

   Review every hit. A hit that is the forker's own data (they live in Rosario, they worked at Harness) is dismissed one by one, and you tell them which; keep the term in the pattern, so the previous owner's hits for it still show.
2. **Upstream assets**: the previous owner's icons and social card, by git blob hash:

   ```sh
   git hash-object public/og.png public/favicon.svg public/favicon.ico public/apple-touch-icon.png public/icon-192.png public/icon-512.png | grep -xE '2c22211c0e4643bf473f96badf4c49289da71eea|440bff8ad62e3c746743a02e3619a73be3116e49|95775266f689552925645ce4e2f080f2c47ba227|42964fe9191149ac4cdf4e96fcede4ad21cc7458|146ce3a8d30fca2b7b8137fc3ee2908ae755a7cf|3238d76689e794611c5e85985cbc73ec45b35014'
   ```
3. **Owner process files**: the files of `design/`, `docs/`, `TODO.md`, and `.claude/skills/implement-page/` that came from the previous owner (present, byte for byte, in the last commit that still had their name in `site.ts`). A file the forker added or rewrote there is not listed:

   ```sh
   B=$(git grep -q "name: 'Juan Ignacio Werkalec'" HEAD -- src/data/site.ts 2>/dev/null && echo HEAD || { C=$(git log -1 --format=%H -S"name: 'Juan Ignacio Werkalec'" -- src/data/site.ts 2>/dev/null); test -n "$C" && echo "$C^"; }); if test -z "$B" || ! git rev-parse -q --verify "$B^{commit}" >/dev/null 2>&1; then echo 'PROBE3: no owner history'; else git ls-tree -r --name-only "$B" -- design docs TODO.md .claude/skills/implement-page | while IFS= read -r f; do test -e "$f" && git show "$B:$f" | cmp -s - "$f" && printf '%s\n' "$f"; done; fi
   ```

   When git cannot find the commit the previous owner's files came from (no git history, a squashed fork, a fork rewritten from scratch), it prints exactly `PROBE3: no owner history` and nothing else. That line is not "clean": the probe could not tell. Then list every file under `design/`, `docs/`, `TODO.md`, and `.claude/skills/implement-page/` that exists:

   ```sh
   find design docs .claude/skills/implement-page -type f 2>/dev/null; test -f TODO.md && echo TODO.md
   ```

   In **Fresh** mode, show that list in step 3 and have the forker confirm each file individually as theirs (kept) or the previous owner's (deleted with the rest). In **Re-run** (or Resume) mode, treat probe 3 as clean only after showing the list and asking once whether any of it is the previous owner's; delete only what they name, after one yes.

4. **Guestbook entries**: the Cloudflare database, rate limit, email binding and path of the guestbook:

   ```sh
   grep -nE '"(d1_databases|ratelimits|send_email)"|"/api/guestbook"' wrangler.jsonc
   ```

   The entries do not say whose account they are, so ask: "Is this guestbook setup yours, on your own Cloudflare account?" A yes dismisses the hits. Otherwise they are the previous owner's.

### Mode

| Mode | Observable | Path |
|---|---|---|
| **Fresh** | `site.name` is `Juan Ignacio Werkalec` | Steps 2–8 in order. |
| **Resume** (an earlier init stopped halfway) | `site.name` is not Juan's, and any probe prints an undismissed line | Step 2 asks only fields still holding the previous owner's values; step 3 deletes only what the probes listed; then 4–8. |
| **Re-run** | `site.name` is not Juan's, and every probe prints nothing (or only dismissed hits; `PROBE3: no owner history` counts only after the question above) | Step R below. Nothing is deleted. |

### Guard

The guard **fires** when `origin` contains `Destras/portfolios`, or `site.name` is `Juan Ignacio Werkalec`. A fork cloned from GitHub keeps that `origin` until the forker changes it, so firing is normal on a real fork. When it fires, say plainly, in the forker's language, the message for the mode:

- **Fresh**: "This looks like the original repo or an untouched fork: it still holds the previous owner's data. Continuing deletes the previous owner's content (work entries, CV, `design/`, `docs/`, `TODO.md`) and replaces it with yours. Continue?"
- **Resume**: "`origin` still points at the original repo, and an earlier setup stopped halfway: some of the previous owner's content is still here. Continuing deletes only that, after showing you the exact list; nothing of yours is deleted. Continue?"
- **Re-run**: "`origin` still points at the original repo, but the data here is already yours. Nothing gets deleted. Continue?"

Continue only on an explicit yes in this conversation. Anything else ("no", "pará", silence, a question): stop, report that nothing was changed, and end the skill. Optionally mention `git remote set-url origin <their fork's URL>` so the guard stops firing on their fork.

## 2. Identity interview

Read the current values first (`src/data/site.ts`, and in both dictionaries the `home`, `about`, `site.footer`, `projects.meta`, `styleguide.meta`, `guestbook.meta`, `colophon` keys). In fresh mode every value is the previous owner's: ask every topic. In resume mode, skip the topics whose values are already the forker's.

Topics, one per message:

1. Full name.
2. Job title.
3. City and country, and whether they also work remotely.
4. Hero: a one-line positioning statement (what they do, for whom or how).
5. Lead: a short paragraph under the hero.
6. Availability: what roles or work they are open to.
7. Facts: focus, tools, and spoken languages with level; testing tools and AI workflow, each optional.
8. Contact: email, LinkedIn, GitHub, any other profile (each optional except email).
9. Domain the site will live on, or "none yet".
10. Source repo: propose the URL from `git remote get-url origin` when it is not `Destras/portfolios`; otherwise ask for their fork's URL.
11. CV: a path to their PDF, or "no CV".
12. Footer sign-off line (optional; today's says "From Rosario, with love.").

**Draft, then approve.** Show everything in one message, both languages side by side, and wait for approval or edits before writing:

- `site` fields: `name`, `jobTitle` (in English, as the JSON-LD field holds today), `address` (`country` as ISO-2, derived by you), `email`, `socialProfiles` (labels `LinkedIn`, `GitHub`, or the site's name), `knowsAbout` (the tools, one per item), `sourceRepo`, `url` (`https://<domain>`; with "none yet", `https://example.com` until `portfolio-deploy` sets the real address).
- `home.meta.title` (a tagline from the job title and positioning), `home.meta.description` (120–155 characters, naming the job title and the city; count them), `home.title`, `home.lead` (two short paragraphs), `home.availability`.
- `about.meta.description` (120–155 characters: who they are, job title, city; not a copy of the home's), `about.eyebrow` (`<city>, y remoto` / `<city>, and remote`, or the city alone), `about.facts` (Tools value = the `knowsAbout` list joined with commas; drop the Testing or AI workflow row when they skipped it, and change the tuple length in `types.ts` to match), and `about.title`, `about.lead` (the home's text, unless they want something longer there).
- `site.footer.signoff`: their line, or, when skipped, a neutral one from the city (`Hecho en <city>.` / `Made in <city>.`). It cannot be empty: the footer prints `<updated> · <signoff>`.
- `projects.meta.description`: an opening with their name and job title only (`Proyectos y experiencia de <name>, <job title>.`); `portfolio-work` extends it once entries exist.
- `styleguide.meta.description`: `Los tokens y estilos base de este sitio.` / `The tokens and base styles of this site.`
- `guestbook.meta.description`: `Libro de visitas de <name>: dejá una nota corta y leé las de quienes ya pasaron por el sitio, filtradas por país.` / `<name>'s guestbook: leave a short note and read the ones left by people who stopped by, filtered by country.` (in the forker's register).
- Colophon: the rows and lead that claim the previous owner's own choices, rewritten so nothing claims work the forker didn't do (drafts in [cleanup.md](cleanup.md), "Colophon").

**Write** after approval: `site.ts` (also replace the `cvHref` doc comment with `Path of the CV in public/, or null = no CV: links are not rendered.`) and the dictionary keys above, in both locales. `cvHref` itself changes in steps 3 and 6; leave `themeColor` to `portfolio-theme`.

## 3. Cleanup

Read [cleanup.md](cleanup.md). Show the forker the list it builds, the exact files and entries that will be deleted, in one message, and ask once: "This deletes all of this. Continue?" Delete nothing before a yes; on anything else, stop and say what is left to do.

After the yes, apply every row of cleanup.md, then run:

```sh
npm run check && npm test && npm run build
```

All three pass with zero work entries. The build prints warnings like `No items found in src/data/experiences.json` and `The collection "projects" does not exist or is empty`: expected while there are no entries, they go away in step 4. Run `npm run test:dist` from step 4 on.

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

   Pass the values exactly as written in the CSS, `oklch(...)` included: the script converts them to hex itself. It overwrites `favicon.svg`, `favicon.ico`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, and `og.png` in place, so the site never lacks them. When the forker brings their own files instead, copy those over the same names.

## 7. `/now`, `/uses`, deploy

1. Chain `portfolio-now`, then `portfolio-uses`, each told it was invoked by `portfolio-init`. Before each, ask whether they want to fill it now or skip it. A skipped page gets the minimal neutral state in [cleanup.md](cleanup.md), "Skipped pages", never the previous owner's text.
2. Offer `portfolio-deploy`. On yes, chain it. When it asks for the domain, the answer from step 2 stands: state it, don't ask again, and move on to the Worker name. Its own final confirmation governs any deploy. On no, tell the forker they can run `/portfolio-deploy` later, and, when `site.url` is still `https://example.com`, that the site must not be published before that step sets their real address.

## 8. Final check

Run the four owner-trace probes (step 0–1) and the success checks below. A hit in the previous owner's data or prose gets fixed (rewrite it in both locales, with approval when it is prose); a listed upstream asset gets regenerated (step 6.2); listed process files get deleted after showing them and one yes, as in step 3; guestbook entries that are not the forker's get removed (cleanup.md, "Guestbook setup"). A hit that is the forker's own data is dismissed one by one, never by dropping the term, and you tell them which. Report done only when every check passes. Commit only if the forker asks.

## R. Re-run

The fork is already the forker's. Delete nothing, and ask nothing already answered.

1. Show the current values in the forker's language: the identity fields and the home and About prose from step 2, the work entries with their featured position, the default theme, and the dates of `/now`.
2. Ask: "What do you want to change?" Draft only the changed fields in both locales, get approval, and write only those. Every other value stays byte for byte.
3. When the name, job title, or default theme changed, rerun step 6.2.
4. Ask once which of these they want to update: work, theme, `/now`, `/uses`. For each yes, run that skill as if the forker had invoked it directly (its "invoked by `portfolio-init`" first-fill branch does not apply). Skip the rest.
5. Offer `portfolio-deploy` as in step 7.2, then step 8.

## Success checks

From the repo root, in order:

```sh
grep -rnIiE 'Werkalec|juaniw|Destras|Harness|Split\.io|MangooDev|plataforma-clinica|Rosario|el criterio sigue siendo mío|judgment is still mine|templa el cuerpo y la cabeza|tempers body and mind|por qué elegí cada pieza|why I picked each piece' src public README.md astro.config.mjs wrangler.jsonc   # expect no output, or only hits dismissed as the forker's own
git hash-object public/og.png public/favicon.svg public/favicon.ico public/apple-touch-icon.png public/icon-192.png public/icon-512.png | grep -xE '2c22211c0e4643bf473f96badf4c49289da71eea|440bff8ad62e3c746743a02e3619a73be3116e49|95775266f689552925645ce4e2f080f2c47ba227|42964fe9191149ac4cdf4e96fcede4ad21cc7458|146ce3a8d30fca2b7b8137fc3ee2908ae755a7cf|3238d76689e794611c5e85985cbc73ec45b35014'   # expect no output
B=$(git grep -q "name: 'Juan Ignacio Werkalec'" HEAD -- src/data/site.ts 2>/dev/null && echo HEAD || { C=$(git log -1 --format=%H -S"name: 'Juan Ignacio Werkalec'" -- src/data/site.ts 2>/dev/null); test -n "$C" && echo "$C^"; }); if test -z "$B" || ! git rev-parse -q --verify "$B^{commit}" >/dev/null 2>&1; then echo 'PROBE3: no owner history'; else git ls-tree -r --name-only "$B" -- design docs TODO.md .claude/skills/implement-page | while IFS= read -r f; do test -e "$f" && git show "$B:$f" | cmp -s - "$f" && printf '%s\n' "$f"; done; fi   # expect no output: no previous-owner process file left (the forker's own files there stay); `PROBE3: no owner history` means unknown, resolve it as in probe 3
grep -n "name: '" src/data/site.ts                          # the forker's full name
test "$(grep -c "kind: '" src/data/home.ts)" -ge 1 && echo featured
grep -nE '"(d1_databases|ratelimits|send_email)"|"/api/guestbook"' wrangler.jsonc   # expect no output, or only the forker's own guestbook setup
ls public/*.pdf 2>/dev/null                                 # only the forker's CV, or nothing when cvHref is null
npm run check && npm test && npm run build && npm run test:dist
```

Assets match the forker's inputs: regenerate them into a scratch directory with the same arguments as step 6.2 and compare, e.g. `node .claude/skills/portfolio-init/scripts/brand-assets.mjs --name "<name>" --title "<title>" --bg "<bg>" --fg "<fg>" --accent "<accent>" --out <scratch>/assets && for f in favicon.svg favicon.ico apple-touch-icon.png icon-192.png icon-512.png og.png; do cmp <scratch>/assets/$f public/$f; done` prints nothing (generated output is deterministic).

Guard: on an unmodified clone of the original repo, answering no at step 0–1 leaves `git status --short` empty.

Re-run: on a finished fork, `git status --short | grep -E '^( D|D )'` prints nothing (no file deleted), and `git diff` shows only the fields the forker changed.

Maintenance: the blob hashes and sentinel sentences are the previous owner's as of this commit. When the original repo changes its icons, `og.png`, `/now`, `/uses`, or colophon lead, update probes 1 and 2 here.
