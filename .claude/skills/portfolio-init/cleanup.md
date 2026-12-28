# Cleanup reference for portfolio-init

Read by step 3 of `SKILL.md` (and by step 2 for the colophon, step 7 for skipped pages). In fresh mode every row below applies. In resume mode, apply only the rows the owner-trace probes (SKILL.md step 0–1) still point at; for work entries, list them and ask the forker which ones are theirs, and delete only the others.

## What gets deleted or reset

Build the confirmation list from the repo, not from this file: name every work entry (from the JSON files), every file and folder that exists, and every `_redirects` line, so the forker sees exactly what goes.

| Target | Action |
|---|---|
| Work rows | `src/data/experiences.json` and `src/data/projects.json` each become `[]` (one line, trailing newline). |
| Work bodies | Delete every `.md` under `src/content/experiences/{es,en}/` and `src/content/projects/{es,en}/`. Keep the folders' parents; `git` drops the empty ones. |
| Case studies and notes | Delete every `.md` under `src/content/case-studies/{es,en}/` and `src/content/notes/{es,en}/`. With none left, the Writing section and its nav link are not built. In `src/data/home.ts`, set `featuredWriting` to `[]`: a name left there fails the build. |
| Changelog | `src/data/changelog.json` becomes `[]` (one line, trailing newline). With no entries, the Changelog page and its footer link are not built. |
| Featured list | In `src/data/home.ts`, `featuredRefs` returns `[]`. Keep its doc comment and the `t` parameter: `portfolio-work` uses it for overrides. |
| Home overrides | Every key under `home.work` other than `heading` and `allLink` (none today): delete it from both dictionaries, and delete its `<key>: WorkOverride;` line and any doc comment above it from `src/i18n/types.ts`. |
| Previous owner's CV | Delete the file `public/<path>` named by `cvHref` in `site.ts` (today `public/juan-ignacio-werkalec-fullstack-engineer-en.pdf`), and set `cvHref: null` so no link points at it. Step 6 sets the forker's CV. |
| Previous owner's carbon result | Set `carbon: null` in `site.ts` and delete the comment above it: the result belongs to the previous owner's site. |
| `public/_redirects` | Delete every non-comment line (they all point at the previous owner's slugs and CV). Keep the first comment line. |
| Process files | Delete exactly the files probe 3 lists, or, when it printed `PROBE3: no owner history`, the files the forker confirmed one by one as the previous owner's (the previous owner's `design/`, `docs/`, `TODO.md`, and `.claude/skills/implement-page/`, which needs `design/`), then remove any of those folders left empty. Never `rm -rf` the folders: a file the forker added there stays. |
| `README.md` | Replace the whole file with the template below. |
| `LICENSE` | Keep the file and its existing copyright line: the MIT License requires it. The forker may add their own `Copyright (c) <year> <name>` line below it. |
| Guestbook setup | In `wrangler.jsonc`, delete the `d1_databases`, `ratelimits` and `send_email` entries, comments included, and remove `"/api/guestbook"` from `assets.run_worker_first`. They belong to the previous owner's Cloudflare account. All four go together (`npm test` checks it). If `assets` is then the last entry of the file, delete the comma after its closing brace: `npm test` reads the file with `JSON.parse`. In the comment above `main`, replace ``, proxies `/relay/*` to PostHog and receives signatures at `/api/guestbook`.`` with `` and proxies `/relay/*` to PostHog.`` The code stays: without the build values the guestbook is off, and `portfolio-deploy` explains how to turn it on. In resume mode, apply this row when probe 4 has an undismissed hit. |
| Guestbook local files | If they exist, delete `.dev.vars` and `.wrangler/`, and delete the `GUESTBOOK_*` and `PUBLIC_TURNSTILE_SITE_KEY` lines of `.env`, only when the forker says they are not theirs. Git ignores all three, so a fresh clone has none. |
| Code examples | Apply the table below, so the leftover grep is clean. |

Not deleted here: `og.png`, `favicon.svg`, `favicon.ico`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`. Step 6 overwrites them in place, so the site is never without them. List them in the confirmation as "replaced with yours in a later step".

## Code examples that name the previous owner

Comments and test fixtures, not forker data. Replace each exactly; tests keep passing because each assertion changes together with its fixture.

| File | Find | Replace with |
|---|---|---|
| `src/worker.ts` | ` by Accept-Language (design/diseno-juaniw.md:66). It's` | ` by Accept-Language. It's` |
| `src/i18n/acceptLanguage.ts` | `The locale `/` redirects to (design/diseno-juaniw.md §2): ` | `The locale `/` redirects to: ` |
| `src/content.config.ts` | `"es/harness"` | `"es/acme"` |
| `src/lib/work-details.ts` | `("es/harness")` | `("es/acme")` |
| `src/i18n/routes.ts` | `plataforma-clinica → { es: 'plataforma-clinica', en: 'clinical-platform' }` | `mi-proyecto → { es: 'mi-proyecto', en: 'my-project' }` |
| `src/i18n/routes.ts` | `detailSlugs('harness')) → { es: '/es/experiencia/harness/', en: '/en/experience/harness/' }` | `detailSlugs('acme')) → { es: '/es/experiencia/acme/', en: '/en/experience/acme/' }` |
| `src/lib/page-meta.ts` | `("Harness — Senior Frontend Engineer")` | `("Acme — Senior Frontend Engineer")` |
| `src/lib/page-meta.test.mjs` | `'Harness'` and `'Harness — ` (two lines) | `'Acme'` and `'Acme — ` |
| `src/lib/structured-data.test.mjs` | `https://juaniw.com` (two places), `'Juan Ignacio Werkalec'`, `https://github.com/Destras` (two places) | `https://example.com`, `'Jane Doe'`, `https://github.com/jane-doe` |

When the leftover grep in step 8 hits a comment or fixture this table misses, neutralize it the same way: a generic example (`Acme`, `example.com`, `Jane Doe`), and a pointer into the deleted `design/` or `docs/` dropped. Other comments that cite `design/...` files name no person; leave them.

## README template

Fill `<name>` and keep the rest as is (English, per the repo rule):

````markdown
# <name> — portfolio

Personal site, bilingual (ES/EN), built with Astro and deployed to Cloudflare Workers.

## Commands

All commands run from the root of the project:

| Command | Action |
| :-- | :-- |
| `npm install` | Install dependencies |
| `npm run dev` | Start the local dev server at `localhost:4321` |
| `npm run check` | Type-check and run Astro diagnostics |
| `npm test` | Run the unit tests |
| `npm run build` | Build the site to `./dist/` |
| `npm run test:dist` | Check the built output |
| `npm run preview` | Preview the build locally |
| `npm run deploy` | Build and publish to Cloudflare Workers |

## Skills

Claude Code skills that edit this site's content by asking questions:

- `/portfolio-init`: first-time setup of a fork (identity, cleanup, and the steps below). Safe to re-run.
- `/portfolio-work`: add, edit, remove, feature, or reorder jobs and projects.
- `/portfolio-theme`: create a color theme, change the default, or remove one.
- `/portfolio-now`: update the /now page.
- `/portfolio-uses`: update the /uses page.
- `/portfolio-deploy`: publish to Cloudflare Workers on your domain.

## About forks

This repo started as a fork of an open-source portfolio. A fork is a one-time copy: personalizing it rewrites content in place, so merging later changes from the original repo would conflict on every content file. Pull nothing from upstream; take ideas by hand if you want them.

## License

The code is under the [MIT License](LICENSE). The personal content (texts, CV, work descriptions) belongs to <name> and is not covered by it.
````

## Colophon

Rows that the previous owner wrote in first person about their own process. Draft these for approval in step 2 (adapt to the forker's register; keep every other row, the technology facts, as they are). Row counts are tuple-typed: rewrite rows, never add or remove one.

| Key | ES | EN |
|---|---|---|
| `colophon.meta.description` and `colophon.lead` | `Cómo está hecho este sitio, capa por capa, y por qué se eligió cada pieza.` | `How this site is built, layer by layer, and why each piece was picked.` |
| Row `Estilos` / `Styles`, `why` | `Sin frameworks: cada color y cada medida sale de un token, con temas de color y modo noche.` | `No framework: every color and every size comes from a token, with color themes and a dark mode.` |
| Row `Diseño` / `Design`: `tech`, `why` | `Plantilla de código abierto` · `Parto de un portfolio de código abierto; el contenido y los colores son míos.` | `Open-source template` · `It started as an open-source portfolio; the content and colors are mine.` |
| Row `Deploy`, `why` | `Archivos estáticos servidos desde el edge; un Worker mínimo elige el idioma en /.` | `Static files served from the edge; a tiny Worker picks the language on /.` |
| Row `Implementación` / `Build`, `why` | `Personalicé el sitio con las skills del repo: preguntan por el contenido y escriben el código.` | `I personalized the site with the repo's skills: they ask about the content and write the code.` |

## Skipped pages

When the forker skips `/now` or `/uses` in step 7, write this minimal neutral state in both dictionaries (and the tuples in `src/i18n/types.ts`), so no previous-owner text ships and no block renders empty.

`/now` (also the date, four places, with the command in `portfolio-now` step 5.3):

- `now.work.body`: `Estoy preparando esta página.` / `I'm putting this page together.` (double quotes in EN for the apostrophe).
- `now.meta.description`: the same sentence.
- `now.building`, `now.learning`, `now.offline`, `now.films`: `items: []`, each tuple `readonly []`.
- `now.openTo.body`: `''`.
- `now.updated.place`: the forker's city.

`/uses`:

- `uses.lead` and `uses.meta.description`: `Estoy armando la lista de herramientas que uso.` / `I'm putting together the list of tools I use.`
- `uses.rows`: `[]`, tuple `readonly []`. The page then shows the lead alone; no table renders.
