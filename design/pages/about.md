# Page spec: About (2026-12-23)

Plan: `docs/superpowers/plans/2026-12-23-about-page-and-home-trim.md`.

> **Status: first version.** It holds what the home had until 2026-12-23. The owner will edit it from here.

## Owner decisions

| # | Decision |
|---|---|
| D-A1 | `/es/about/` and `/en/about/`, labelled "About" in both languages |
| D-A2 | First item of the header nav: About · Proyectos · Escritos. The 404 rows get it from the nav |
| D-A3 | Holds everything the home had, in the same order, freelance row included. Its copy has its own keys (`about.*`), so editing About never changes the home |
| D-A6 | Same day, later: featured work (freelance row included) and the availability line leave About. Work is on the home and Projects; availability is on the home. Two facts are added: Testing and AI workflow. Overrides D-A3 |
| D-A4 | `ProfilePage` JSON-LD and `og:type` `profile`, moved from the home |
| D-A5 | The buttons keep `data-location="hero"`, so analytics breakdowns by location still work |
| D-A7 | Own h1 and lead, no longer the home's text. New "How I work" section right below the lead. The buttons move to the end of the page |
| D-A8 | The facts get their own titled section, so the list no longer floats. A closing sentence (`about.closing`) sits right above the buttons and leads into them |
| D-A9 | New "Qué valoro" / "What I value" section right below "How I work": three titled paragraphs (team, consistency, iterations), one column each from `--bp-md`, stacked below it |

## Structure (top to bottom)

`main.page` → `ProfileIntro` (eyebrow, h1, two lead paragraphs) → "How I work" section (`SectionTitle` + one or more paragraphs) → "What I value" section (`SectionTitle` + three columns, h3 + paragraph) → facts section (`SectionTitle` "Ficha técnica" / "At a glance" + `dl` fact list) → closing sentence → buttons (Escribime primary, Ver CV ↗ secondary).

## Files

- Page: `src/components/pages/AboutPage.astro`, rendered by `src/pages/[locale]/[section].astro`
- Shared with the home: `src/components/ProfileIntro.astro`
- Copy: `about.*` in `src/i18n/{es,en}.ts`
