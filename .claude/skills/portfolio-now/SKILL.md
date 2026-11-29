---
name: portfolio-now
description: Use when writing or updating this portfolio's /now page (what the forker is working on, building, learning, doing outside work, watching, open to), when the /now date is stale, or when portfolio-init reaches the /now step.
---

# portfolio-now

Keep `/es/now/` and `/en/now/` true: what the forker is focused on this month, in both languages, dated today. A first run fills every block; a later run asks only what changed.

**Before anything, read `.claude/skills/_shared/data-map.md`**: the `/now` section says where every block and the date live, "Typed counts" says how to change how many items a block has, "Verification" is the final gate, and "Rules for every skill" apply here in full. This skill does not repeat them.

**Interview in the forker's language**: the language of their messages, or the one `portfolio-init` has been using. Ask about their life and work, never about files, keys, tuples, or date formats. One block per message.

Edit TypeScript in place with the Edit tool (not `sed -i`), matching the existing formatting: tabs, single quotes, double quotes when the text contains an apostrophe (`"I'm learning…"`). Never re-serialize a whole file. Every command below runs in a fresh shell: write it out in full each time.

## The page

Blocks in page order. A list block can have any number of items, including none; a block left empty is not rendered.

| Block | Shape | Ask |
|---|---|---|
| Work | paragraph | Their current work situation, in one or two sentences. |
| Building | items: optional bold name + text | What they are building, each with a name. |
| Learning | items: optional bold name + text | What they are learning, and how. |
| Outside work | items: text only, usually | What fills their time off work. |
| Latest films | links | Recent films. Optional: "none" drops the block. |
| Open to | paragraph | What conversations or roles they are open to. |

Plus the **place** shown next to the date (where they live or work now). The headings and the closing line (link to nownownow.com/about) stay as they are unless the forker asks. ES headings with grammatical gender ("Abierto a") get one offer on a first fill: adapt to the forker's gender ("Abierta a") if they want; the EN heading stays.

Item text: after a name, the text continues the sentence (`**Go**: lo aprendo construyendo…`, lowercase start); without a name, it is a full sentence.

Films: each label links to the film's Wikipedia article in the page's language (ES article on the ES page, EN on the EN page), with the title as that Wikipedia names it. Check each URL with `curl -sIL -o /dev/null -w '%{http_code}' '<url>'`:

- `200`: use it.
- `404` (Wikipedia has no article in that language): use the other language's article in both locales, once it answers `200`.
- `000` or any other code (no network, blocked): ask the forker for the link, or keep your best-guess URL and tell them it is unverified.

## 1. Show the current state, pick the mode

Read the `now` object in both dictionaries and `NOW_UPDATED_ISO`. Show the forker the current page in their language: the date and place, then each block's heading with its body or items (films by title), in page order.

Then decide whose page it is. A fresh fork still holds the previous owner's page, and any item kept in a re-run ships on the forker's site.

- **First fill** when any of these holds: invoked by `portfolio-init`; `now.updated.place` differs from `site.address.locality` in `src/data/site.ts`; the page names work, projects, or people the forker has not mentioned as theirs. Otherwise ask: "Is this page yours, or still the previous owner's?" Previous owner's, or any doubt: first fill. Go to step 2 and interview every block; nothing from the current page carries over.
- **Re-run** only when the forker confirms the page is theirs. Ask "What changed?" and go to step 3.

## 2. First fill

Interview the blocks in page order, then the place. Take as many items as the forker gives; "nothing" or "skip" for a block means it ends up empty. Then go to step 4.

## 3. Re-run

Take the forker's changes: a block rewritten, an item added, changed, or removed, the place. Every block and item they don't mention stays exactly as it is, in both locales. Then go to step 4 with only the changed parts.

## 4. Draft, then approve

Prepare and show in one message, both languages side by side, then wait for approval or edits before writing:

- Each new or changed block, ES and EN.
- The place, ES and EN.
- The meta description (`now.meta.description`), one sentence of at most 155 characters naming the two or three main current things, in the shape of the current one ("What I'm up to now: …"). On a re-run, redraft it only when it names something that changed or is gone; otherwise keep it and say so.
- The new date, from today (step 5's command).

## 5. Write

After approval, in both dictionaries:

1. **Counts.** When a list block's item count changes, edit its tuple in `src/i18n/types.ts` first (one `NowItem` or `ExternalLink` per item; none is `readonly []`), then the items in both dictionaries. An empty block is `items: []`.
2. **Copy.** The approved blocks, place, and meta description. A skipped paragraph block (Work, Open to) gets `body: ''`.
3. **Date, always, on every run**, four places together. Get the values for today:

   ```sh
   node -e 'const d=new Date();const o={day:"numeric",month:"long",year:"numeric"};console.log(JSON.stringify({iso:d.toLocaleDateString("sv-SE"),esDate:d.toLocaleDateString("es-AR",o),enDate:d.toLocaleDateString("en-US",o),esFooter:"Actualizado en "+d.toLocaleDateString("es-AR",{month:"long"})+" "+d.getFullYear(),enFooter:"Updated "+d.toLocaleDateString("en-US",{month:"long",year:"numeric"})},null,1))'
   ```

   - `NOW_UPDATED_ISO` in `src/components/pages/NowPage.astro` = `iso`.
   - `now.updated.date`: ES `esDate`, EN `enDate`.
   - `site.footer.updated`: ES `esFooter`, EN `enFooter`.

## 6. Verify

Run the data map's verification line and the success checks below. Fix what fails, or tell the forker exactly what still fails. Report done only when everything passes, with the two page addresses. Commit only if the forker asks.

## Success checks

In order (the verification line builds `dist/`, which the `<time>` check reads):

```sh
npm run check && npm test && npm run build && npm run test:dist
grep -q "NOW_UPDATED_ISO = '$(date +%F)'" src/components/pages/NowPage.astro     # machine date is today
grep -q "<time datetime=\"$(date +%F)\"" dist/en/now/index.html && grep -q "<time datetime=\"$(date +%F)\"" dist/es/now/index.html   # no closing >: Astro appends a scoped attribute
grep -n "date: '" src/i18n/es.ts src/i18n/en.ts      # shows today's esDate and enDate
grep -n "updated: '" src/i18n/es.ts src/i18n/en.ts   # shows today's esFooter and enFooter
```

`npm run check` fails when ES and EN item counts differ from the tuples; `test:dist` fails when a rendered /now block is empty. When the forker dropped a block, also check it is gone, e.g. `! grep -q 'aria-labelledby="now-films"' dist/en/now/index.html` (ids: `now-work`, `now-building`, `now-learning`, `now-offline`, `now-films`, `now-open`).
