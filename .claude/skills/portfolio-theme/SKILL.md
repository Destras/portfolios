---
name: portfolio-theme
description: Use when creating a color theme for this portfolio, changing which theme is the default, or removing Salvia, Brasa, or another theme, or when portfolio-init asks whether to keep the existing themes.
---

# portfolio-theme

Give the site a color theme the forker owns: seven colors with a day and a night value each, every text and accent pair passing WCAG AA, registered so the header's theme selector, the pre-paint script, and the styleguide all know it.

**Before anything, read `.claude/skills/_shared/data-map.md`**: "Theme registration" lists every file a theme touches and the default-theme rule, "Verification" is the final gate, and "Rules for every skill" apply here in full. This skill does not repeat them.

**Interview in the forker's language**: the language of their messages, or the one `portfolio-init` has been using. Translate the explanation, the contrast tables, and every question; the theme name stays exactly as they wrote it. Ask about colors, names, and which themes they want, never about files, ids, tokens, or selectors. One topic per message.

## The script and the palette file

All color math goes through the script; never compute a ratio, a conversion, or a lightness by hand. Below, `palette.mjs` stands for `node .claude/skills/portfolio-theme/scripts/palette.mjs` (usage: the file's header comment) and `<palette>` for this run's palette file. Every command runs in a fresh shell, so write both out in full in each command; shell variables do not carry over.

`<palette>` is `<dir>/theme-<id>.json`, where `<dir>` is your session scratchpad directory if your system prompt lists one, else the path printed by running `mktemp -d` once. Use that literal path for the whole run.

A palette file is JSON, one object per token, each value any of `oklch(L C H)`, `#rgb`, `#rrggbb`, `rgb(r g b)`:

```json
{ "bg": { "day": "#f4f8f3", "night": "#0f1a0f" }, "surface": {…}, "border": {…},
  "text": {…}, "text-muted": {…}, "accent": {…}, "accent-hover": {…} }
```

Edit TypeScript and CSS in place with the Edit tool (not `sed -i`, which differs on macOS), matching the existing formatting (tabs). Never re-serialize a whole file.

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
- **Remove an existing theme**: confirm by name, then step 5's "Remove" row, 6, 7. The last remaining theme cannot be removed. If the default is removed, the next default follows step 4's rule.

## 2. Name and input

**Name first.** Ask for the theme's name: a proper noun, never translated, shown as-is in both languages (like Salvia and Brasa). Derive the id: lowercase, accents stripped, spaces and underscores to hyphens, every other character outside `a-z0-9-` dropped, repeated hyphens collapsed, no leading or trailing hyphen, and `theme-` in front if it starts with a digit (`Océano` → `oceano`). It must match `THEME_ID_PATTERN`. If it equals an existing id, ask for a different name. Tell the forker the id in one line; don't ask for one.

Then ask which form they prefer:

- **Seed, a color**: a color name or `hsl()` gets converted to hex first, and you show the hex back. Run `palette.mjs palette "<color>" > <palette>`. Its stderr compares the seed with the derived accent (`seed #ffff00 -> accent day #505000, night #d1d141`). Show both accents, day and night. When it adds `(day accent noticeably different from the seed)`, say so plainly ("your bright yellow becomes olive in day mode, so links stay readable") and ask whether to keep it or try another seed.
- **Seed, a description**: pick one color that matches it, show it as hex with a one-line reason, wait for a yes, then continue as a color seed.
- **Full palette**: collect the 14 values (day and night for each of the 7 colors). Convert any value in another form (a color name, `hsl()`) to hex and show the hex back. Write them in the JSON shape above to `<dir>/theme-<id>-raw.json`, then run `palette.mjs normalize <dir>/theme-<id>-raw.json > <palette>`.

## 3. Validate

Run `palette.mjs check <palette>`. Show the forker the table: each pair, its day and night ratio, pass or fail.

- **Exit 0**: go on.
- **Exit 1**: run `palette.mjs fix <palette> > <palette>.fixed`. Its stderr lists each changed color as `before -> after`. Show those, with the new ratios (`palette.mjs check <palette>.fixed`), and ask for approval. On yes, `mv <palette>.fixed <palette>`. If `fix` itself exits 1, no text or accent value can pass against the current background or surface: ask the forker for a different background or surface and validate again.
- A `warning:` line from `fix` (hover equal to accent) goes to the forker too: suggest a hover a step darker in day and a step lighter in night.

Nothing is written to the repo while `check` exits non-zero on `<palette>`.

## 4. Placement

Ask, one at a time:

1. "Should <Name> be the default, the theme a first-time visitor sees?"
2. For each existing theme: "Keep <Old> in the theme selector, or remove it?"

At least one theme always remains. If the current default is removed and no theme was chosen as the new default: when only one theme is left, it becomes the default (tell the forker so); otherwise ask which remaining theme becomes the default.

## 5. Write

Follow "Theme registration" in the data map. Apply the changes in this order: add the new theme, then make the default, then remove old themes.

| Change | Do |
|---|---|
| Add `<id>` | `palette.mjs css <palette> <id> "<Name>" > src/styles/themes/<id>.css`, with `--default` at the end only if it will be the default. Add `{ id: '<id>', name: '<Name>' }` to `THEMES`: first if default, else last. Add the entry printed by `palette.mjs contrast <palette> "<Name>"` to `contrast` in `src/data/styleguide.ts`, in `THEMES` order. Its `theme` equals the `THEMES` name exactly. |
| Make `<id>` default | Move its entry first in `THEMES`. In the old default's CSS, delete the `:root,` line and ` (default)` in its header comment. In `<id>.css`, add both (for a new theme, `--default` already did). Set `themeColor` in `src/data/site.ts` to the output of `palette.mjs hex "<day accent>"`, where the day accent is the first value of `<id>.css`'s `--color-accent`. Update that field's doc comment to name the new theme and its oklch value. |
| Remove `<old>` | `rm src/styles/themes/<old>.css`, then delete its `THEMES` entry and its `contrast` entry. |

## 6. Show it

Check, then start the dev server and point the forker at the result:

```sh
npm test                    # theme sync guard and palette tests
npx astro dev --background  # then `npx astro dev status` for the URL
```

Send the styleguide address (`<url>/es/styleguide/` or `<url>/en/styleguide/`, matching their language). Ask them to switch to <Name> in the header's appearance menu, look at it in day and in night, and check the contrast table. Ask for approval. On changes, go back to step 2 (input) or 3 with the same name, id, and `<palette>`. Then rewrite with step 5: overwrite the CSS file and replace the `contrast` entry.

After approval: `npx astro dev stop`.

## 7. Verify

Run the data map's verification line and the success checks below. Fix what fails, or tell the forker exactly what still fails. Report done only when everything passes, and print the final contrast table for the forker. Commit only if the forker asks.

## Success checks

```sh
node .claude/skills/portfolio-theme/scripts/palette.mjs check <palette>   # new theme only; exit 0: every pair passes AA, day and night
node --test src/scripts/themeFiles.test.mjs        # CSS files == THEMES == contrast entries, swatches, :root, only on THEMES[0]
grep -l '^:root,' src/styles/themes/*.css          # exactly one line: the default theme's file
npm run check && npm test && npm run build && npm run test:dist
```

For a new theme, the `contrast` entry in `src/data/styleguide.ts` is identical to the output of `palette.mjs contrast <palette> "<Name>"`. When the default changed, `palette.mjs hex "<default's day accent>"` prints the `themeColor` now in `src/data/site.ts`.

After a remove, also: `test ! -e src/styles/themes/<old>.css && ! grep -rn "<old>" src/scripts src/styles src/data dist`.
