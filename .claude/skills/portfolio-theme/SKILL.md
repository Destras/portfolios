---
name: portfolio-theme
description: Use when creating a color theme for this portfolio, changing which theme is the default, or removing Salvia, Brasa, or another theme, or when portfolio-init asks whether to keep the existing themes.
---

# portfolio-theme

Give the site a color theme the forker owns: seven colors with a day and a night value each, every text and accent pair passing WCAG AA, registered so the header's theme selector, the pre-paint script, and the styleguide all know it.

**Before anything, read `.claude/skills/_shared/data-map.md`**: "Theme registration" lists every file a theme touches and the default-theme rule, "Verification" is the final gate, and "Rules for every skill" apply here in full. This skill does not repeat them.

Talk to the forker in the language they write in. Ask about colors, names, and which themes they want, never about files, ids, tokens, or selectors. One topic per message.

All color math goes through the script; never compute a ratio, a conversion, or a lightness by hand:

```sh
S=.claude/skills/portfolio-theme/scripts/palette.mjs   # usage: header comment of the file
P="${TMPDIR:-/tmp}/theme-palette.json"               # the palette being built
```

A palette file is JSON, one object per token, each value any of `oklch(L C H)`, `#rgb`, `#rrggbb`, `rgb(r g b)`:

```json
{ "bg": { "day": "#f4f8f3", "night": "#0f1a0f" }, "surface": {…}, "border": {…},
  "text": {…}, "text-muted": {…}, "accent": {…}, "accent-hover": {…} }
```

## 1. Explain, then show the current state

Read `THEMES` in `src/scripts/appearance.ts` (the first one is the default). Then send this explanation, translated, at most 10 lines, with the real theme names filled in:

> A theme is 7 colors, each with a job: background, surface (cards), border, text, muted text, accent, and accent on hover.
> Each color has a day value and a night value. Day, night, or system is the visitor's choice, separate from the theme.
> The accent is only for what you can click (links, buttons), so it has to stand out against the background.
> Text and accent must pass WCAG AA contrast (4.5:1) in day and in night. I check every pair and propose a fix for any that fails.
> Today the site has: Salvia (default) and Brasa. You can see them side by side at /styleguide.
> You can give me all 14 colors, or one color (or a description like "earthy and warm") and I derive the rest the way the current themes are built.

Offer to open `/styleguide` (step 6 says how); do it only if they want.

Then ask what they want: a new theme, a different default among the existing ones, or removing one. When `portfolio-init` asks "keep the current themes or create your own?" and the forker keeps them, stop here: nothing to write.

- **New theme**: steps 2 to 7.
- **Existing theme as default**: step 5's "Make default" row for it, then 6, 7.
- **Remove an existing theme**: confirm by name, then step 5's remove rows, 6, 7. The last remaining theme cannot be removed; if the default is removed, ask which remaining theme becomes the default.

## 2. Input

Ask which form they prefer.

- **Seed, a color**: `node $S palette "<color>" > $P`.
- **Seed, a description**: pick one color that matches it, show it as hex with a one-line reason, and wait for a yes before running the same command.
- **Full palette**: collect the 14 values (day and night for each of the 7 colors). A value in another form (a color name, `hsl()`) gets converted to hex, and you show the hex back. Write them in the JSON shape above to `${TMPDIR:-/tmp}/theme-raw.json`, then `node $S normalize "${TMPDIR:-/tmp}/theme-raw.json" > $P`.

**Name.** Ask for the theme's name: a proper noun, never translated, shown as-is in both languages (like Salvia and Brasa). Derive the id from it (lowercase, accents stripped, spaces to hyphens: `Océano` → `oceano`); it matches `THEME_ID_PATTERN` and no existing id. Tell the forker the id in one line; don't ask for one.

## 3. Validate

Run `node $S check $P`. Show the forker the table in their language: each pair, day and night ratio, pass or fail.

- **Exit 0**: go on.
- **Exit 1**: run `node $S fix $P > "$P.fixed"`. Its stderr lists each changed color as `before -> after`. Show those, with the old and new ratio (`node $S check "$P.fixed"`), and ask for approval. On yes, `mv "$P.fixed" $P`. If `fix` itself exits 1, no text or accent value can pass against the current background or surface: ask the forker for a different background or surface and validate again.

Nothing is written to the repo while `check` exits non-zero on `$P`.

## 4. Placement

Ask, one at a time:

1. "Should <Name> be the default, the theme a first-time visitor sees?"
2. For each existing theme: "Keep <Old> in the theme selector, or remove it?"

At least one theme always remains. If the current default is removed and the new theme was not made default, it becomes the default anyway; tell the forker so.

## 5. Write

Edit TypeScript and CSS in place, matching existing formatting (tabs); never re-serialize a whole file. Follow "Theme registration" in the data map; per change:

| Change | Do |
|---|---|
| Add `<id>` | `node $S css $P <id> "<Name>" [--default] > src/styles/themes/<id>.css` (pass `--default` only for the default). Add `{ id: '<id>', name: '<Name>' }` to `THEMES`: first if default, else last. Add the entry printed by `node $S contrast $P "<Name>"` to `contrast` in `src/data/styleguide.ts`, in `THEMES` order. Its `theme` equals the `THEMES` name exactly. |
| Make `<id>` default | Move its entry first in `THEMES`. In the old default's CSS, delete the `:root,` line and ` (default)` in its header comment; in `<id>.css`, add both (the add row's `--default` already did, for a new theme). Set `themeColor` in `src/data/site.ts` to `node $S hex "<id's day accent>"` (the first value of its `--color-accent`), and update that field's doc comment to name the new theme and its oklch value. |
| Remove `<old>` | `rm src/styles/themes/<old>.css`; delete its `THEMES` entry and its `contrast` entry. If it was the default, apply "Make default" to the theme that replaces it first. |

## 6. Show it

Check, then start the dev server and point the forker at the result:

```sh
npm test                    # theme sync guard and palette tests
npx astro dev --background  # then `npx astro dev status` for the URL
```

Send the styleguide address in the forker's language (`<url>/es/styleguide/` or `<url>/en/styleguide/`). Ask them to switch to <Name> in the header's appearance menu and look at it in day and in night, and in the contrast table. Ask for approval. On changes, go back to step 2 or 3 with the same name and id, then rewrite with step 5 (overwrite the CSS file, replace the `contrast` entry).

After approval: `npx astro dev stop`.

## 7. Verify

Run the data map's verification line and the success checks below. Fix what fails, or tell the forker exactly what still fails. Report done only when everything passes, and print the final contrast table for the forker. Commit only if the forker asks.

## Success checks

```sh
node .claude/skills/portfolio-theme/scripts/palette.mjs check "$P"   # new theme only; exit 0: every pair passes AA, day and night
node --test src/scripts/themeFiles.test.mjs                           # CSS files == THEMES == contrast entries, swatches, :root, only on THEMES[0]
grep -l '^:root,' src/styles/themes/*.css                             # exactly one line: the default theme's file
npm run check && npm test && npm run build && npm run test:dist
```

When the default changed, `node $S hex "<default's day accent>"` prints the `themeColor` now in `src/data/site.ts`.

After a remove, also: `test ! -e src/styles/themes/<old>.css && ! grep -rn "<old>" src/scripts src/styles src/data dist`.
