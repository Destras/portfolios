# ADR 0004: Where guestbook signatures are stored and how they are shown

- **Status:** Accepted (2026-12-27)
- **Deciders:** the owner, in a planning session on 2026-12-27
- **Sources:** `docs/specs/guestBook.md` (§2, §3.3, §6, §7, §10), `wrangler.jsonc`, `src/worker.ts`
- **Related:** ADR 0005 (how a signature is sent and reviewed), `docs/specs/guestbook-architecture.md` (how the pieces connect)

## Context

The guestbook is the first content on this site that visitors write. The site today is fully static: Astro builds HTML, Cloudflare serves it, and a small Worker handles only `/` and `/relay/*`. Workers Builds already builds and deploys `main`. There is no database and no Astro adapter.

What the product spec requires of this decision:

- Only approved signatures are public.
- The list is readable without JavaScript.
- An approval or removal may take a few minutes to show.
- A fork of this public repo never inherits the signatures.
- A published signature can be taken down.

## Terms used here

**Where things run**

- **Cloudflare Worker:** a small program that runs on Cloudflare's servers when a request arrives. This site has one, `src/worker.ts`. It can also run on a schedule.
- **Workers Builds:** the Cloudflare service that builds and deploys this site on every push to `main`.
- **Deploy hook:** a secret URL. Calling it makes Workers Builds build and deploy again, without a push.
- **`wrangler`:** Cloudflare's command-line tool, already used here to deploy. `wrangler.jsonc` is its config file. **`cf`** is the newer tool that replaces it.

**Where data lives**

- **D1:** Cloudflare's SQL database. It is SQLite (tables, rows, `SELECT`) hosted by Cloudflare, so there is no database server to run. A Worker can query it directly, and other programs can query it over HTTP with a token.
- **KV:** Cloudflare's key-value store. You save a value under a name and read it back by that name. It has no tables, filters or sorting.

**How the page is made**

- **Static page / rebuild:** the HTML is written once, when the site is built, and every visitor gets that same file. Changing it means building again, which is the rebuild.
- **Rendered on request:** the HTML is produced each time someone visits, so it can always show the latest data.
- **Astro adapter:** the add-on that lets Astro render pages on request on a given host. A fully static site does not need one.
- **Build-time loader:** the function that tells Astro where to get a content collection's data during the build. The site already uses `file()` and `glob()`, which read local files. This one would read D1.
- **`HTMLRewriter`:** a Workers tool that edits an HTML page on its way to the visitor.

## Options

| | A. D1 + static rebuild (chosen) | B. D1 + page rendered on request | C. D1 + Worker fills in the static page | D. D1 + browser fetches the list | E. Files in this repo |
|---|---|---|---|---|---|
| How it works | The build reads approved signatures and writes them into the HTML. A review ends by triggering a build | An Astro adapter renders the guestbook on each visit | The Worker inserts the signatures into the built HTML with `HTMLRewriter` | A static page loads JSON with a script | One JSON file, edited by commit |
| Readable without JS | Yes | Yes | Yes | **No** | Yes |
| Forks start empty | Yes | Yes | Yes | Yes | **No** |
| Removal is complete | Yes, once D1's 7-day backups expire | Same as A | Same as A | Same as A | **No**, it stays in public git history |
| Time to publish | A few minutes | Immediate | Immediate | Immediate | A few minutes |
| If D1 is down | Visitors notice nothing; a new build fails | The page fails | The page fails or shows no list | The list fails | Not applicable |
| New pieces | D1, a build-time loader, a deploy hook | D1, the adapter, a config migration | D1, a second place that produces markup | D1, a public endpoint, client rendering | None |

D and E each break a requirement, so the real choice is between A, B and C.

- **B costs more than it looks.** The current Cloudflare adapter (v15) replaces `wrangler` with the `cf` CLI and `wrangler.jsonc` with `cloudflare.config.ts`. The existing Worker would also have to hand requests to Astro. That changes how the whole site is deployed, for one page.
- **C avoids the adapter**, but the signature markup, translated country names and filter counts would live in the Worker, outside Astro's components and scoped styles.

### Why D1 and not KV

The data is a small table that is queried by status and sorted by date, and a review changes one row. That is a SQL query in D1. In KV it would need hand-kept indexes.

## Decision

**A. D1 + static rebuild.**

- One D1 table holds pending and approved signatures. The browser never reads it.
- A custom build-time loader in `src/content.config.ts` loads **approved rows only**, through D1's HTTP API with a read-only token kept in the build variables. The page reads them like any other collection and sorts them itself, because Astro does not guarantee collection order.
- When the guestbook is configured and the read fails, **the build fails**. The previous deploy stays online, so an outage never publishes an empty guestbook.
- When it is not configured (a fork), the loader returns nothing, and the page and its footer link are not built. Configured with zero signatures still builds the page.
- After a review, a POST to a Workers Builds deploy hook rebuilds `main`. Repeated calls while a build is still queued do not create duplicates.

## Consequences

- Visitors keep getting static HTML, and no page view touches the database.
- **Accepted trade-off:** every deploy of the site, including unrelated ones, now needs D1 to answer.
- A rebuild publishes whatever is on `main` at that moment, not only the signatures.
- The deploy hook URL needs no other credential, so it is a secret.
- The free plan covers this: 5 million rows read and 100,000 written per day in D1, and 3,000 build minutes per month.
- If minutes of delay ever become a problem, the same table works with B.

## Checked

- An error thrown in the loader stops `astro build`, even with cached entries from an earlier build (tested on a throwaway copy of this site, Astro 7.4.13).
- `astro dev` shows sample signatures and never reads real data.

## Docs consulted

- https://docs.astro.build/en/guides/content-collections/#custom-build-time-loaders
- https://docs.astro.build/en/guides/content-collections/#querying-build-time-collections
- https://docs.astro.build/en/reference/content-loader-reference/#building-a-loader
- https://docs.astro.build/en/guides/on-demand-rendering/#server-adapters
- https://docs.astro.build/en/guides/integrations-guide/cloudflare/#upgrading-to-v15-and-astro-740
- https://developers.cloudflare.com/workers/ci-cd/builds/deploy-hooks/
- https://developers.cloudflare.com/workers/ci-cd/builds/limits-and-pricing/
- https://developers.cloudflare.com/d1/platform/pricing/
