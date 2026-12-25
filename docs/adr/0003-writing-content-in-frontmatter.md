# ADR 0003: Writing section, with all metadata in frontmatter

- **Status:** Accepted (2026-12-22)
- **Deciders:** the owner, in a grilling session on 2026-12-22
- **Sources:** `docs/superpowers/plans/2026-12-22-writing-section.md` (W1…W11), ADR 0001

## Context

The site gets a section for long-form pieces: case studies now, notes later. The design docs had planned a section only for case studies (`/es/casos`, `/en/case-studies`), which was never built.

ADR 0001 keeps the facts of projects and experiences in JSON rows and their bodies in Markdown. It left case studies out of scope and suggested they could follow the same pattern.

## Decision

1. **One section for every kind of piece:** Escritos / Writing, at `/es/escritos/` and `/en/writing/`.
2. **Flat URLs:** `/es/escritos/{slug}/`, `/en/writing/{slug}/`. The kind of piece is not in the URL.
3. **No JSON row.** Each piece is one Markdown file per locale at `src/content/case-studies/{es,en}/{name}.md`, with all its metadata in frontmatter. The file name is the join key between locales.
4. **Drafts.** `draft: true` shows a piece in `astro dev` and leaves it out of a build. While nothing is published, a build has no Writing pages and no link to them (`hasWriting()`).
5. **The body structure is a convention, not validated:** Contexto, Problema, Proceso y decisiones, Solución, Resultados, Aprendizajes / Context, Problem, Process and decisions, Solution, Results, Learnings.

### Why not the JSON rows of ADR 0001

The owner wants each piece to be self-contained in `src/content`. Work rows feed the projects page and the home, some of them without a body; a case study always has a body and is listed only in its own section. ADR 0001 still applies to projects and experiences.

### Why `urlSlug` and not `slug`

Astro's `glob()` loader uses a frontmatter `slug` as the entry id. That would replace `en/{name}`, which the locale pairing depends on. The strict schema rejects `slug`.

## Consequences

- Metadata shared by both locales (`publishedAt`, `draft`) is written twice. `buildVisiblePieces()` in `src/lib/writing.ts` fails the build when the two disagree, when a locale is missing, or when two pieces share a URL. The exception is a draft that exists in one locale only: it is skipped with a warning, so a piece being written never breaks the site.
- That guarantee lives in code, not in the schema. Read pieces only through `src/lib/writing-entries.ts`.
- `src/pages/[locale]/[section]/[slug].astro` serves work details, case studies and notes, because two route files can't share the pattern.

### Adding notes

Added on 2026-12-25. Notes have their own collection at `src/content/notes/{es,en}/`, read through `getNotes()`, counted in `hasWriting()`, and listed below the case studies in `WritingPage.astro`. They have no TL;DR, so no `summary` field. Because URLs are flat, `joinKinds()` fails the build when a note and a case study share a slug.

## Astro docs consulted

- https://docs.astro.build/en/reference/content-loader-reference/#glob-loader
- https://docs.astro.build/en/guides/content-collections/#build-time-collection-loaders
- https://docs.astro.build/en/guides/content-collections/#filtering-collection-queries
- https://docs.astro.build/en/guides/content-collections/#generating-routes-from-content
