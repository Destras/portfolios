---
name: portfolio-deploy
description: Use when publishing this portfolio to Cloudflare Workers, setting its domain or Worker name, deciding whether to keep Cloudflare Web Analytics in the CSP, smoke-testing the live site, or when portfolio-init reaches the deploy step.
---

# portfolio-deploy

Take the fork from a clean local build to a live site on the forker's domain, then prove it is live. Everything outward-facing waits for an explicit yes.

**Before anything, read `.claude/skills/_shared/data-map.md`**: the "Deploy" table says where the Worker name, the domain, and the CSP analytics hosts live, and "Rules for every skill" apply here in full. This skill does not repeat them.

**Interview in the forker's language**: the language of their messages, or the one `portfolio-init` has been using. Ask about their domain and their analytics, never about files or config keys. One question per message. Edit in place with the Edit tool (not `sed -i`), keeping the file's formatting. Every command below runs in a fresh shell: write it out in full each time.

## 1. Show the current state

Read `site.url` in `src/data/site.ts` and `name` in `wrangler.jsonc`. Show both to the forker and ask: "Are these yours (the domain and Worker name you publish under), or left over from the previous owner?"

- **Theirs**: keep both. Redeploying must not rename a live Worker, because a new name creates a second Worker without the domain. Skip to step 3.
- **Not theirs, or invoked by `portfolio-init` on a fresh fork**: treat both as unset. Run the owner-trace check below; do step 2 only when it passes.

### Owner-trace check (the "not theirs" branch only)

A fork can reach this skill before `portfolio-init` has replaced the previous owner's content; deploying it would publish their name, work, CV, and social card under the forker's domain. Run probes 1 (leftover grep), 2 (upstream assets) and 4 (guestbook entries) from `.claude/skills/portfolio-init/SKILL.md`, section "Owner-trace probes", from the repo root, exactly as written there.

- **No output**: the check passes.
- **Any hit** that the forker has not dismissed in this conversation as their own data (one by one, as `portfolio-init` does; hits dismissed during a `portfolio-init` run that invoked this skill count): stop. Say, in their language, that the site still holds the previous owner's content and would publish it, that nothing was changed, and that `/portfolio-init` replaces it; then end the skill.

The "theirs" branch skips this check: an owner deploying their own site is never blocked by their own data.

## 2. Domain and Worker name

1. Ask: "What domain will the site live on?" (or "none yet"). Set `site.url` to `https://<domain>`, no trailing slash.
2. Propose a Worker name derived from the domain (`ana-perez.example` becomes `ana-perez-portfolio`; lowercase letters, digits, hyphens). Ask the forker to confirm or give another. Set `name` in `wrangler.jsonc`.
3. **No domain yet**: the site must not ship with a domain the forker does not own in `site.url`; the canonical links, sitemap, and `robots.txt` all read it. Ask the forker to read their account's `workers.dev` subdomain (shown in the Cloudflare dashboard, on the Workers overview; if the wording differs, any place that shows the account's `workers.dev` subdomain will do) and give it to you. Set `site.url` to `https://<worker-name>.<subdomain>.workers.dev`. If they cannot find it, stop and say that the subdomain is needed before any deploy. When a custom domain is attached later, this skill runs again to move `site.url` to it.

`src/worker.ts` and `public/_headers` are domain-agnostic: leave them. A forker moving a site that is already published under another domain may want redirects from the old one; set that up only if they ask.

## 3. Analytics

Ask yes or no: "Do you want Cloudflare Web Analytics (privacy-friendly visit counts)?"

- **Yes**: leave the CSP as is. It already allows the Cloudflare beacon. Turning analytics on is the forker's step (step 4).
- **No**: in `astro.config.mjs`, remove `https://cloudflareinsights.com` from the `connect-src` directive (leaving `"connect-src 'self'"`) and `'https://static.cloudflareinsights.com'` from `scriptDirective.resources` (leaving `["'self'"]`). Replace the end of the comment above `security`, "The Cloudflare Web Analytics beacon is allowed.", with "No third-party analytics is allowed."
- **Another analytics provider**: add that provider's hosts to the same two places, taken from its own install instructions.

Only `astro.config.mjs` changes: the verification line follows the config.

Then ask yes or no: "Do you want PostHog (visits, clicks on your CV and contact links, session replays)?" It is independent of the question above.

- **Yes**: ask which region their PostHog project is in (US or EU) and set `POSTHOG_REGION` in `src/lib/analytics/config.ts`. The project API key (`phc_…`, public) goes in `PUBLIC_POSTHOG_KEY`: in `.env` for local builds, and in the Cloudflare dashboard's build variables for the Worker (the forker's step, step 4). The CSP needs no change: events go through the Worker's `/relay` proxy.
- **No**: leave `PUBLIC_POSTHOG_KEY` unset (nothing is sent and `posthog-js` is never downloaded). Delete the "Analytics" row of `colophon.rows` in both dictionaries and one `ColophonRow` from the tuple in `src/i18n/types.ts`. If the "Deploy" row says the Worker relays analytics, remove that part in both.

## 4. What only the forker can do

Give the forker these as a short checklist, in their language, and wait for them to report back. None of them can be run for them.

1. **Log in to Cloudflare.** Suggest typing `! npx wrangler login` so it runs in their own session (it opens a browser). A Cloudflare account is required; the free plan is enough.
2. **Attach the custom domain**, after the first deploy, in the Cloudflare dashboard: open the Worker, then its settings for domains or routes, and add the domain. The domain's DNS must be on Cloudflare. Wording in the dashboard changes over time: if they cannot find it, point them to Cloudflare's "Workers custom domains" documentation.
3. **Optional, only if they said yes in step 3**: turn on Web Analytics for the site in the Cloudflare dashboard.
4. **Optional, only if they said yes to PostHog in step 3**: create the PostHog project, add `PUBLIC_POSTHOG_KEY` to the Worker's build variables, and after the deploy open `/notrack/` on the live site in each of their browsers to keep their own visits out.

Without a custom domain the site is still reachable at the `*.workers.dev` address that the deploy prints. That is enough to publish and smoke-test.

The guestbook is separate and off unless its four build values are set. Set it up only if they ask for it, or if `wrangler.jsonc` already has `d1_databases` (the "Guestbook" section below); in the second case its `database_id` must be real before any deploy.

## 5. Verify, then ask before deploying

Run the data map's verification line. It builds `dist/`, which `npm run deploy` rebuilds anyway.

In the "not theirs" branch, rerun the owner-trace check (step 1) first; on an undismissed hit, stop as it says.

Then show the forker, in one message: the `site.url`, the Worker name, the analytics decision, whether `site.url` is a `workers.dev` address (no custom domain yet), and the sentence "`npm run deploy` publishes the site publicly. Deploy now?"

Never deploy while `site.url` is a domain the forker does not own (the previous owner's, for instance). Run `npm run deploy` only when the forker answers yes to that question, in this conversation, after seeing it. Anything else (silence, "later", a yes given earlier for another step) means stop: report what is ready and how to run it themselves. If `wrangler` reports that they are not logged in, return to step 4.1.

## 6. Smoke tests

Run these after the deploy. Use the custom domain, or the `workers.dev` address wrangler printed when the domain is not attached yet. Write the host out in each command.

```sh
curl -sI 'https://<host>/' -H 'Accept-Language: es' | grep -iE '^(HTTP|location)'   # 307, location: https://<host>/es/
curl -sI 'https://<host>/' -H 'Accept-Language: en' | grep -iE '^(HTTP|location)'   # 307, location: https://<host>/en/
curl -s 'https://<host>/sitemap-index.xml' | grep -o '<loc>[^<]*'   # URLs use site.url's domain
curl -s 'https://<host>/robots.txt' | grep -i '^sitemap'   # Sitemap line uses site.url's domain
curl -sI 'https://<host>/es/' | grep -iE '^(HTTP|x-frame-options)'   # 200, x-frame-options: DENY
```

Sitemap and `robots.txt` carry `site.url`, which is the host being tested. Report each result in a table of check, expected, and actual. A failure is fixed (config, redeploy with the same confirmation rule) or reported with its output.

Finish by printing the live URL.

## Guestbook (optional)

Visitors sign, the owner approves from the terminal. Design: `docs/specs/guestbook-dev-spec.md`, when the repo still has it. The steps below need the owner's Cloudflare account: give them one at a time, never run a `--remote`, `d1 create` or `secret` command yourself, and never ask them to paste a secret into the conversation. **Never run `npm run guestbook` without `-- --local`**: with no option it reads and changes the **real** database.

**Before merging to the production branch**: `wrangler.jsonc` must hold the real `database_id`. The all-zero placeholder (`00000000-0000-0000-0000-000000000000`) makes **every deploy fail**, of the whole site, guestbook on or off.

**Entries in `wrangler.jsonc`.** A fork that ran `portfolio-init` has none. Put them back, and set `"run_worker_first": ["/", "/relay/*", "/api/guestbook"]` under `assets`:

```jsonc
"d1_databases": [{ "binding": "GUESTBOOK_DB", "database_name": "guestbook", "database_id": "<id from step 1>", "migrations_dir": "migrations" }],
"ratelimits": [{ "name": "GUESTBOOK_LIMIT", "namespace_id": "1001", "simple": { "limit": 5, "period": 60 } }],
"send_email": [{ "name": "GUESTBOOK_EMAIL" }]
```

**Prerequisite: the repo is connected to Workers Builds** (the Worker's build settings in the Cloudflare dashboard), so a push deploys and a deploy hook can ask for a rebuild. Without it, skip step 7 and the build variables of step 8: keep the four build values in `.env`, and run `npm run deploy` for step 9 and again after each review that approves or takes down a signature. `npm run guestbook` then reports that `GUESTBOOK_DEPLOY_HOOK` is missing and ends with an error code. That is expected: the decisions are saved.

**Setup, in this order:**

1. Create the database. Wrangler then asks "Would you like Wrangler to add it on your behalf?", with yes as the default: **answer No**. A yes proposes another binding name and adds a second entry, so `GUESTBOOK_DB` keeps the all-zero ID. Paste the new ID into the `database_id` of the existing `GUESTBOOK_DB` entry, replacing the zeros. Keep the names `guestbook` and `GUESTBOOK_DB`.

   ```sh
   npx wrangler d1 create guestbook
   ```

2. Create the table:

   ```sh
   npx wrangler d1 migrations apply guestbook --remote
   ```

3. In the Cloudflare dashboard, create a Turnstile widget of type **Invisible**. In its hostnames, list the one where the site is really live: the custom domain if it is attached, or else the `<worker-name>.<subdomain>.workers.dev` address. When the site moves to another hostname, add that one to the widget. It gives a site key (public) and a secret key.
4. **Prerequisite: a domain on Cloudflare DNS, in the same account** ([Cloudflare's requirement](https://developers.cloudflare.com/email-service/get-started/send-emails/)). In Email Service, add it as the sending domain and verify the address that will receive the notices. If the domain has no DMARC record, Cloudflare adds one with `p=reject`: when other services send email from the domain, [review it first](https://developers.cloudflare.com/email-service/configuration/domains/), or their mail may be rejected.

   Without such a domain, skip this step and the two `GUESTBOOK_EMAIL_*` secrets. Signatures are still saved and can be reviewed with `npm run guestbook`; only the notice fails, in the Worker's logs (`Guestbook: email failed`). Come back to this step when the domain is on Cloudflare.

   **Do not enable Email Routing:** it would replace the domain's current email settings.
5. Load the three Worker secrets (only the first one without email). Each command asks for the value: the Turnstile secret key, the verified address, and a sender address on the sending domain.

   ```sh
   npx wrangler secret put TURNSTILE_SECRET
   npx wrangler secret put GUESTBOOK_EMAIL_TO
   npx wrangler secret put GUESTBOOK_EMAIL_FROM
   ```

6. In the dashboard, create an API token with only the **D1 Read** permission.
7. In the Worker's build settings, create a deploy hook for the production branch (`main`). Put its URL in `.env` as `GUESTBOOK_DEPLOY_HOOK`. It is a secret.
8. Add the four build values to the Worker's build variables (Workers Builds) and to `.env`. In the build variables, store `GUESTBOOK_READ_TOKEN` as an encrypted (secret) variable. All four or none: with only some, the build fails and names the missing ones. `npx wrangler whoami` shows the account ID.

   ```sh
   GUESTBOOK_ACCOUNT_ID=
   GUESTBOOK_DATABASE_ID=
   GUESTBOOK_READ_TOKEN=
   PUBLIC_TURNSTILE_SITE_KEY=
   ```

9. Merge the branch, or deploy as in step 5. Then sign on the live site, check that the email arrives (if step 4 is done), approve with `npm run guestbook`, and see it published in both languages. Take it down with `npm run guestbook -- --published`.

**Privacy line.** The page's copy says what is stored and links Cloudflare's Turnstile Privacy Addendum. Keep that link.

**Trying it locally first** (no Cloudflare account needed). `.dev.vars` is ignored by git; the secret below is Turnstile's public "always passes" test key.

```sh
npx wrangler d1 migrations apply guestbook --local
echo 'TURNSTILE_SECRET=1x0000000000000000000000000000000AA' >> .dev.vars
npm run preview:guestbook
```

The preview keeps running. Sign in the browser, then review in a second terminal:

```sh
npm run guestbook -- --local
```

Locally any `database_id` works, such as the all-zero placeholder. It must be the real one before a deploy.

The `--` is required: `npm run guestbook --local` opens the **real** database. The first line the command prints says which one it is.

**Expected warning.** With the guestbook on and no approved signature yet, the build logs that the `guestbook` collection is empty. It is harmless.

**To turn it off:** remove the four build values (build variables and `.env`) and deploy. The page and link disappear, and the signatures stay in D1. To also stop receiving signatures:

```sh
npx wrangler secret delete TURNSTILE_SECRET
```

No signature is saved.

## Success checks

Build-level, always (the dry-run runs only these; it never deploys):

```sh
npm run check && npm test && npm run build && npm run test:dist
grep -n "url: '" src/data/site.ts                   # the forker's domain
grep -n '"name"' wrangler.jsonc                     # the confirmed Worker name
grep -c 'cloudflareinsights' astro.config.mjs       # 0 when the forker declined analytics, 2 when they kept it
grep -n 'X-Frame-Options' public/_headers           # header present for the live check
```

On a fork, `site.url` is not the previous owner's domain, and `portfolio-init`'s probes 1, 2 and 4 print nothing (or only hits dismissed as the forker's own); with an undismissed hit the skill stops before step 2 and never asks to deploy. The conversation must show the confirmation question before any `npm run deploy`, and no deploy without a yes.

After deploy (live): the five `curl` commands in step 6 match their expected lines.
