---
name: portfolio-work
description: Use when adding, editing, removing, featuring, or reordering a job (experience) or project (freelance or side work) on this portfolio, or when portfolio-init needs the first featured work entry.
---

# portfolio-work

Turn the forker's work history into entries on the site: a row in the projects page, a detail page in ES and EN, and, if they want it, a spot in the "Featured work" of the home and of About. Every detail page is a **case study**: decisions, trade-offs, and numbers, never a list of duties.

**Before anything, read `.claude/skills/_shared/data-map.md`**: the "Work" section says where every fact lives, "Verification" is the final gate, and "Rules for every skill" apply here in full. This skill does not repeat them.

Talk to the forker in the language they write in. Ask about their work, never about files, keys, ids, or JSON. One topic per message.

## 1. Show the current state

When not invoked by `portfolio-init`, check whose site this is before anything else: if `name` in `src/data/site.ts` is still `Juan Ignacio Werkalec`, or `portfolio-init`'s owner-trace probes 1 and 2 (`.claude/skills/portfolio-init/SKILL.md`, "Owner-trace probes") print an undismissed hit, the site may still hold the previous owner's content: say so, and suggest running `/portfolio-init` first, which replaces it. Continue here only if they answer that this content is their own, or that they still want to go on.

Read `src/data/experiences.json`, `src/data/projects.json`, `featuredRefs` in `src/data/home.ts`, and `aboutWorkRefs` in `src/data/about.ts`. Show the forker a short list: each entry's name, role, dates, and featured position (or "not featured"). Then ask what they want to do: add, edit, remove, or reorder the featured list. After each action, ask whether there is anything else, and run step 6 and step 7 once at the end.

When invoked by `portfolio-init`, go straight to **Add**, and repeat it until the forker says they're done and at least one entry is featured.

## 2. Add

Ask first: a job (experience) or a project (freelance or their own)?

**Facts interview**, one topic at a time:
- Organization (job) or project name.
- Their role.
- Start month and year; end month and year, or ongoing.
- Stack (technologies).
- A one-line summary for the lists.
- Projects only: status (e.g. "active", "in production since …") and stakeholders (who it is for). Both optional.

**Story interview** for the detail page:
- Context: the situation, team size, the constraint that mattered.
- Then 2–4 pieces of work. For each one: what they decided, instead of what; why; the trade-off; the outcome, with a number when one exists.

When an answer is a list of responsibilities ("I was in charge of…", "I maintained…"), ask for one concrete decision inside it: what they chose, what they gave up, and what changed afterwards. Keep asking until every highlight has a decision and an outcome; a highlight without both does not go on the page.

**Draft, then approve.** Prepare everything below and show it in both languages in one message, then wait for approval or edits before writing any file:
- The facts, with display months (ES lowercase `ene feb mar abr may jun jul ago sep oct nov dic`, EN `Jan`…`Dec`; ongoing is `actualidad` / `Present` with `endIso: null`).
- A detail meta description per locale, 120–155 characters, naming the organization or project, the role, and the subject. Count the characters; a draft outside the range gets rewritten before you show it.
- The page addresses, e.g. `/es/experiencia/acme/` and `/en/experience/acme/`. Propose the id from the name (lowercase ASCII, hyphens). When the name translates (a project name, usually), propose a translated EN or ES slug and show both addresses.
- The body in both languages (shape below).

**Body shape** for `src/content/<kind>/{es,en}/<id>.md`, no frontmatter. Use these exact headings, the ones the existing bodies use:

```markdown
## Contexto

Two or three short sentences: the situation, the team, the constraint.

## Proyectos destacados

### Paginación en el servidor
Pasamos la lista de pedidos a paginación en el servidor, en vez de cachear todo en el cliente.
- **Por qué:** los clientes grandes tenían 50.000 pedidos y la pantalla tardaba 6 s en abrir.
- **Trade-off:** se perdió el filtro instantáneo; lo reemplazamos con búsqueda en el servidor.
- **Resultado:** la pantalla abre en 1 s para todos los clientes.
```

EN uses `## Context`, `## Highlighted projects`, and the lead-ins `**Why:**`, `**Trade-off:**`, `**Outcome:**`. One `###` per piece of work; drop a lead-in the forker has no answer for rather than inventing one.

**Write** after approval: append the JSON row (array position doesn't matter: the projects page sorts by `startIso`), and both `.md` bodies. Edit JSON and TypeScript files in place, matching their existing formatting (tabs, inline `stack` arrays); never re-serialize a whole file. Projects also carry localized `name`, and `status` / `stakeholders` when given. Add `slug` only when a locale's slug differs from the id, and then give both locales.

**Feature it?** Ask: "Should it appear on the home, under Featured work?" If yes, show the current featured list numbered (projects and experiences together, 1 = first on the home) and ask which position it takes. Then ask whether the home should show it with different wording than the list (a different organization label or a longer summary). If yes, draft that wording in both languages, get approval, and write the override: a camelCase key under `home.work` in both dictionaries, the same key typed as `WorkOverride` in `home.work` of `src/i18n/types.ts` (or `npm run check` fails), and the `...t.home.work.<key>` spread on the entry in `featuredRefs`.

Then ask: "Should it also appear on About?" (default: yes when it is on the home). About has its own list, `aboutWorkRefs` in `src/data/about.ts`, with the same shape; its overrides live under `about.work`.

## 3. Edit

Show the entry's current facts and body in the forker's language and ask what changed. Apply each change to both locales together: a changed ES summary gets a new EN translation, shown for approval; a changed date updates both display months and the ISO month. Leave everything they didn't mention untouched, bodies included. The id and file names never change. Change a slug only when the forker asks for a different address. If the site is already published, append to `public/_redirects`, for each locale whose slug changed, old address → new address, `301`, with and without trailing slash.

## 4. Remove

Confirm first: "This deletes <name> and its detail page in both languages. Continue?" Then delete with per-key edits, per the data map (never `git checkout`/`git restore`, which would also undo unrelated changes): the JSON row, both bodies, its `featuredRefs` and `aboutWorkRefs` entries, its `home.work.<key>` and `about.work.<key>` overrides in both dictionaries plus those keys in `src/i18n/types.ts`.

Ask: "Is your site already published?" Only on yes, append to `public/_redirects`, for each locale, the removed detail address (with and without trailing slash) → that locale's projects page, `301`, and retarget any existing line whose target was the removed address. On no, add nothing.

If removing it empties the featured list, ask which entry to feature instead: the home's Featured work is never empty.

## 5. Reorder featured

Show the featured list numbered; ask for the new order (they may also add or drop entries). Rewrite `featuredRefs` in that order, keeping each entry's override spread. Ask whether About's list (`aboutWorkRefs`) should follow.

## 6. Projects page description

Regenerate `projects.meta.description` in both dictionaries only when the set of entries on the page changed (an add, a remove, a renamed entry). Keep the current text's opening (owner name and job title, worded as today), then name the featured entries in home order, then the others while the text stays within 120–155 characters. If the new set equals an earlier one, the result may equal the earlier text. Show both locales and wait for approval.

## 7. Verify

Once, after the forker has nothing else to change, run the data map's verification line and the success checks below. Fix what fails, or tell the forker exactly what still fails. Report done only when everything passes. Commit only if the forker asks.

## Success checks

Replace `<kind>` (`experiences` or `projects`), `<id>`, and the slugs. `<base-es>`/`<base-en>` are bare segments (`detailBases` in `src/i18n/routeMap.ts`): experiences `experiencia`/`experience`, projects `proyectos`/`projects`. Slugs default to `<id>`.

After an add or edit:

```sh
node -e 'const r=require("./src/data/<kind>.json").find(r=>r.id==="<id>");if(!r)process.exit(1);for(const l of ["es","en"]){const n=[...r.metaDescription[l]].length;console.log(l,n);if(n<120||n>155)process.exit(1)}'
test -f src/content/<kind>/es/<id>.md && test -f src/content/<kind>/en/<id>.md
grep -n "id: '<id>'" src/data/home.ts   # only when featured; check the line order matches the chosen position
npm run check && npm test && npm run build && npm run test:dist
test -f dist/es/<base-es>/<slug-es>/index.html && test -f dist/en/<base-en>/<slug-en>/index.html
```

After a remove:

```sh
grep -rn "<id>" src/   # expect no output (owner ids like harness also appear as examples in code comments; ignore those)
test ! -e src/content/<kind>/es/<id>.md && test ! -e src/content/<kind>/en/<id>.md
npm run check && npm test && npm run build && npm run test:dist
test ! -e dist/es/<base-es>/<slug-es>/index.html && test ! -e dist/en/<base-en>/<slug-en>/index.html
```
