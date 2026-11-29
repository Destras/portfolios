---
name: portfolio-uses
description: Use when writing or updating this portfolio's /uses page (the tools, hardware, and apps the forker uses, with a lead line), when adding, editing, removing, or reordering a /uses row, or when portfolio-init reaches the /uses step.
---

# portfolio-uses

Keep `/es/uses/` and `/en/uses/` true: the tools the forker uses every day, one opinionated line each, in both languages. A first run fills the whole page; a later run asks only what changed.

**Before anything, read `.claude/skills/_shared/data-map.md`**: the `/uses` section says where the keys live, "Typed counts" says how to change how many rows there are, "Verification" is the final gate, and "Rules for every skill" apply here in full. This skill does not repeat them.

**Interview in the forker's language**: the language of their messages, or the one `portfolio-init` has been using. Ask about their tools and why they use them, never about files, keys, tuples, or HTML. One topic per message.

Edit TypeScript in place with the Edit tool (not `sed -i`), matching the existing formatting: tabs, single quotes, double quotes when the text contains an apostrophe. Never re-serialize a whole file. Every command below runs in a fresh shell: write it out in full each time.

## The page

| Part | Shape | Ask |
|---|---|---|
| Lead | one line, shown under the title | A line that frames the page: what the tools say about how they work. |
| Rows | category, item, note | The tools they use, one row each. |

- **Category** groups rows. Suggest Editor, Terminal, AI, Hardware, Apps; accept any. The same category repeats on consecutive rows (no merged cells), so keep rows of one category together.
- **Item** is the tool's name. Product names are the same in both languages; a category word may differ (`AI` / `IA`).
- **Note** is one opinionated line on why they use it, not a spec. A note that is a spec ("16 GB RAM, 512 GB SSD") gets one question back: "Why does that matter to you?" Notes are translated.
- **Lead** also serves as the meta description: `uses.meta.description` is the lead, word for word, in each locale. The title, table caption, and column headers stay as they are unless the forker asks.

A row order is the display order. Rows are zero or more: zero shows the lead alone, with no table.

## 1. Show the current state, pick the mode

Read the `uses` object in both dictionaries. Show the forker the current page in their language: the lead, then each row as `category · item · note`, numbered, in page order.

Then decide whose page it is. A fresh fork still holds the previous owner's tools, and any row kept in a re-run ships on the forker's site.

- **First fill** when any of these holds: invoked by `portfolio-init`; the rows name tools the forker has not mentioned as theirs. Otherwise ask: "Is this page yours, or still the previous owner's?" Previous owner's, or any doubt: first fill. Go to step 2; nothing from the current page carries over.
- **Re-run** only when the forker confirms the page is theirs. Ask "What changed?" (add, edit, remove, reorder, new lead) and go to step 3.

## 2. First fill

Interview the lead first, then the rows: take as many as the forker gives, asking after each "Another one?" until they say no. Then go to step 4.

## 3. Re-run

Take the forker's changes: rows added, edited, removed, or reordered by their number, a new lead. Every row and every part they don't mention stays exactly as it is, in both locales. Then go to step 4 with only the changed parts.

## 4. Draft, then approve

Prepare and show in one message, both languages side by side, then wait for approval or edits before writing:

- The lead, ES and EN. This text is also the meta description.
- Each new or changed row: category, item, and note in ES and EN.
- The final row order, numbered, when it changed.
- The new row count, when it differs from today's.

## 5. Write

After approval, in both dictionaries:

1. **Count.** When the number of rows changes, edit the `rows` tuple in `src/i18n/types.ts` first (one `UsesRow` per row), then the rows in both dictionaries.
2. **Copy.** The approved rows in the approved order, the same order in both locales. Set `uses.lead` and `uses.meta.description` to the same approved text, once per locale.

## 6. Verify

Run the data map's verification line and the success checks below. Fix what fails, or tell the forker exactly what still fails. Report done only when everything passes, with the two page addresses. Commit only if the forker asks.

## Success checks

In order (the verification line builds `dist/`, which the other checks read). Set `N` to the intended row count:

```sh
npm run check && npm test && npm run build && npm run test:dist
node -e 'const fs=require("fs");const N=Number(process.argv[1]);for(const l of ["es","en"]){const h=fs.readFileSync("dist/"+l+"/uses/index.html","utf8");const body=h.match(/<tbody[\s\S]*?<\/tbody>/)[0];const rows=(body.match(/<tr[\s>]/g)||[]).length;const m=h.match(/<meta name="description" content="([^"]*)"/)[1].replace(/&#(\d+);/g,(_,c)=>String.fromCharCode(c)).replace(/&#x([0-9a-f]+);/gi,(_,c)=>String.fromCharCode(parseInt(c,16))).replace(/&quot;/g,"\"").replace(/&apos;/g,"\x27").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&amp;/g,"&");console.log(l,"rows",rows,rows===N?"ok":"FAIL expected "+N);console.log(l,"meta",JSON.stringify(m))}' 6
```

Replace the trailing `6` with the intended count. The script prints each locale's row count (`ok` or `FAIL`) and its decoded meta description. Compare each printed description with the approved lead of that locale: they must be identical. `npm run check` fails when ES and EN row counts differ from the tuple.
