---
name: portfolio-deploy
description: Use when publishing this portfolio to Cloudflare Workers, setting its domain or Worker name, deciding whether to keep Cloudflare Web Analytics in the CSP, smoke-testing the live site, or when portfolio-init reaches the deploy step.
---

# portfolio-deploy

Take the fork from a clean local build to a live site on the forker's domain, then prove it is live. Everything outward-facing waits for an explicit yes.

**Before anything, read `.claude/skills/_shared/data-map.md`**: the "Deploy" table says where the Worker name, the domain, and the CSP analytics hosts live, and "Rules for every skill" apply here in full. This skill does not repeat them.

**Interview in the forker's language**: the language of their messages, or the one `portfolio-init` has been using. Ask about their domain and their analytics, never about files or config keys. One question per message. Edit in place with the Edit tool (not `sed -i`), keeping the file's formatting. Every command below runs in a fresh shell: write it out in full each time.

## 1. Show the current state

Read `site.url` in `src/data/site.ts` and `name` in `wrangler.jsonc`. A fresh fork still holds the previous owner's values (`juaniw.com`, `portfolios`). Treat those as unset.

## 2. Domain and Worker name

1. Ask: "What domain will the site live on?" (or "none yet"). Set `site.url` to `https://<domain>`, no trailing slash. If `site.url` already holds the forker's domain (`portfolio-init` asked), confirm it and move on.
   - "None yet": leave `site.url` as it is and tell the forker the canonical links, sitemap, and `robots.txt` keep pointing at the old value until a domain exists. Smoke tests then run against the `*.workers.dev` address (step 6), and `site.url` needs another pass once the domain is attached.
2. Propose a Worker name derived from the domain (`ana-perez.example` becomes `ana-perez-portfolio`; lowercase letters, digits, hyphens). Ask the forker to confirm or give another. Set `name` in `wrangler.jsonc`.

`src/worker.ts` and `public/_headers` are domain-agnostic: leave them. The tests read `site.ts`, so they follow the new domain. A forker moving a site that is already published under another domain may want redirects from the old one; set that up only if they ask.

## 3. Analytics

Ask yes or no: "Do you want Cloudflare Web Analytics (privacy-friendly visit counts)?"

- **Yes**: leave the CSP as is. It already allows the Cloudflare beacon. Turning analytics on is the forker's step (step 4).
- **No**: in `astro.config.mjs`, remove `https://cloudflareinsights.com` from the `connect-src` directive (leaving `"connect-src 'self'"`) and `'https://static.cloudflareinsights.com'` from `scriptDirective.resources` (leaving `["'self'"]`). Update the comment above `security` so it no longer says the beacon is allowed.
- **Another analytics provider**: add that provider's hosts to the same two places, taken from its own install instructions.

## 4. What only the forker can do

Give the forker these as a short checklist, in their language, and wait for them to report back. None of them can be run for them.

1. **Log in to Cloudflare.** Suggest typing `! npx wrangler login` so it runs in their own session (it opens a browser). A Cloudflare account is required; the free plan is enough.
2. **Attach the custom domain**, after the first deploy, in the Cloudflare dashboard: open the Worker, then its settings for domains or routes, and add the domain. The domain's DNS must be on Cloudflare. Wording in the dashboard changes over time: if they cannot find it, point them to Cloudflare's "Workers custom domains" documentation.
3. **Optional, only if they said yes in step 3**: turn on Web Analytics for the site in the Cloudflare dashboard.

Without a custom domain the site is still reachable at the `*.workers.dev` address that the deploy prints. That is enough to publish and smoke-test.

## 5. Verify, then ask before deploying

Run the data map's verification line. It builds `dist/`, which `npm run deploy` rebuilds anyway.

Then show the forker, in one message: the domain, the Worker name, the analytics decision, and the sentence "`npm run deploy` publishes the site publicly. Deploy now?"

Run `npm run deploy` only when the forker answers yes to that question, in this conversation, after seeing it. Anything else (silence, "later", a yes given earlier for another step) means stop: report what is ready and how to run it themselves. If `wrangler` reports that they are not logged in, return to step 4.1.

## 6. Smoke tests

Run these after the deploy. Use the custom domain, or the `https://<worker-name>.<subdomain>.workers.dev` address wrangler printed when the domain is not attached yet. Write the host out in each command.

```sh
curl -sI 'https://<host>/' -H 'Accept-Language: es'   # 307, location: https://<host>/es/
curl -sI 'https://<host>/' -H 'Accept-Language: en'   # 307, location: https://<host>/en/
curl -s 'https://<host>/sitemap-index.xml'            # URLs use site.url's domain
curl -s 'https://<host>/robots.txt'                   # Sitemap line uses site.url's domain
curl -sI 'https://<host>/es/'                         # 200, x-frame-options: DENY
```

Sitemap and `robots.txt` carry `site.url`, so on a `*.workers.dev` host they show the configured domain, not the host. That is correct. Check the headers with `grep -i`. Report each result in a table of check, expected, and actual. A failure is fixed (config, redeploy with the same confirmation rule) or reported with its output.

Finish by printing the live URL.

## Success checks

Build-level, always (the dry-run runs only these; it never deploys):

```sh
npm run check && npm test && npm run build && npm run test:dist
grep -n "url: '" src/data/site.ts                   # the forker's domain
grep -n '"name"' wrangler.jsonc                     # the confirmed Worker name
grep -c 'cloudflareinsights' astro.config.mjs       # 0 when the forker declined analytics, 2 when they kept it
grep -n 'X-Frame-Options' public/_headers           # header present for the live check
```

The conversation must show the confirmation question before any `npm run deploy`, and no deploy without a yes.

After deploy (live): the five `curl` commands in step 6 match their expected lines.
