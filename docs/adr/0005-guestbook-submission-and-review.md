# ADR 0005: How a guestbook signature is sent and reviewed

- **Status:** Accepted (2026-12-27)
- **Deciders:** the owner, in a planning session on 2026-12-27
- **Sources:** `docs/specs/guestBook.md` (§3.1, §3.2, §4, §7, §10), `src/worker.ts`, `astro.config.mjs`
- **Related:** ADR 0004 (where signatures are stored and how they are shown), `docs/specs/guestbook-architecture.md` (how the pieces connect)

## Context

A signature travels in two steps: from the visitor's browser to storage, and from storage to the owner, who approves or discards it. This ADR decides both. It assumes the D1 table chosen in ADR 0004.

What the product spec requires of this decision:

- The form is anonymous: no login, no email.
- Errors appear next to the field, and nothing typed is lost.
- The owner must not get an alert per bot.
- Spam protection is invisible to visitors.
- An admin panel is out of scope if it can be avoided.

The owner does not use Telegram, so a chat bot is ruled out.

## Terms used here

D1, Worker, deploy hook, `wrangler` and Astro adapter are explained in ADR 0004.

**Sending the form**

- **Endpoint:** a URL meant for programs, not for reading. Here, the form's script sends the signature to `/api/guestbook`.
- **`run_worker_first`:** the list in `wrangler.jsonc` of paths that the Worker answers. Any other path is served as a static file.
- **Astro Actions:** Astro's built-in way to write server functions that a form can call, with validation included.
- **Webhook:** a call that another service makes to our site when something happens there.

**Stopping spam**

- **Turnstile:** Cloudflare's alternative to a captcha. It checks in the background that the visitor is probably a person. In invisible mode the visitor sees nothing.
- **Token (Turnstile):** the single-use proof that the check passed. The browser sends it with the form, and the Worker asks Cloudflare whether it is genuine.
- **CSP (Content Security Policy):** the page's list of allowed sources for scripts, frames and connections. The browser blocks anything not on it. `script-src` covers scripts and `frame-src` covers embedded frames.
- **Trap field (honeypot):** a form field hidden from people. If it arrives filled in, a bot sent it.
- **Rate limit:** a maximum number of requests in a period of time, here per IP address.
- **Binding:** the named connection, declared in config, that gives a Worker access to a Cloudflare feature such as D1 or the rate limiter.

**Reviewing**

- **Cloudflare Access:** a login screen that Cloudflare puts in front of a page, so only chosen people can open it.
- **Signed link:** a link with a code that cannot be guessed or altered. Whoever has the link can perform its action.
- **Cloudflare Email Service:** the service that lets a Worker send email. **Email Routing** is its separate feature for receiving and forwarding email.
- **MX records:** the domain settings that say which server receives its email.

## Part 1: from the visitor to storage

| | A. Endpoint in our Worker (chosen) | B. Astro Actions | C. Form service (Formspree and similar) | D. `mailto:` link |
|---|---|---|---|---|
| How it works | A script sends the form to `POST /api/guestbook`, which validates and stores it | The same, through Astro's typed form API | The form posts to another company | The visitor's mail app opens |
| Anonymous | Yes | Yes | Yes, but a third party keeps the data | **No**, it reveals their address |
| Errors next to each field | Yes | Yes | Limited by the service | No |
| Reaches D1 | Directly | Directly | Needs a webhook or copying by hand | By hand |
| Cost | One more route in `src/worker.ts` | The adapter that ADR 0004 avoids | An account, a CSP change | None |

**Decision: A.** The Worker already exists, and `/api/guestbook` only has to be added to `run_worker_first`.

- The browser validates to help the visitor. **The Worker validates again**, because anyone can call the endpoint directly. Both use the same rules module, so they cannot disagree.
- The thank-you message appears only after the row is saved. On any failure the form stays as it was, with an error.
- Text is stored as plain text and escaped when rendered.
- Without JavaScript the form cannot send, which the spec allows. The page says so.

### Spam protection

1. **Turnstile in invisible mode.** Its script loads when a visitor first interacts with the form, so readers never download it. The Worker checks the token with Cloudflare before saving. The CSP must allow `https://challenges.cloudflare.com` in `script-src` and `frame-src`.
2. **A hidden trap field** that people never see and simple bots fill in.
3. **A rate limit per IP** in the Worker. The IP is not stored with the signature.

## Part 2: from storage to the owner

| | A. Email + terminal command (chosen) | B. Email + private web page | C. Email + links that approve | D. Issues in a private GitHub repo |
|---|---|---|---|---|
| How to review | `npm run guestbook` lists the pending signatures and asks approve or discard for each | A page with buttons, behind a Cloudflare Access login | One signed link per action | Labels on issues |
| Works from a phone | Read only | Yes | Yes | Yes |
| New public surface | **None** | A page and its write endpoints | Write endpoints protected only by the link | None on the site |
| Admin panel | No | Yes, a small one | No, but a confirmation page | No |
| Takedown | Same command | Same page | Needs the old email | Same labels |
| Main cost | Needs a computer | Access setup, more UI to build | Mail scanners open links, so each needs a confirmation step | A second copy of the data to keep in sync, and a token to maintain |

**Decision: A.** The owner already deploys from a terminal, and reviews do not need to be immediate.

- **Notice:** the Worker sends one plain-text email for each signature that passes the spam checks, as soon as it is saved. The owner chose this over a weekly summary and over a daily limit, to keep the logic simple.
- **Review:** the command uses the owner's existing `wrangler` login to read and update D1. It also lists published signatures, to take one down. When it has approved or taken down something, it triggers the deploy hook once.
- **Discarded or taken-down signatures are deleted**, not kept. Copies can remain in the notice email, in D1's 7-day backups and in older deployments.

If reviewing from a phone turns out to matter, B can be added later over the same table.

## Consequences

- **Accepted trade-off:** the spam checks are what keeps bot alerts away (spec §7). A bot that passes them sends an email each time.
- Nothing on the public site can approve a signature. The only public write is "create a pending one".
- The email needs setup by the owner: onboard a sending domain in Cloudflare Email Service and verify the destination address. Sending adds records under a `cf-bounce` subdomain. Do **not** enable Email Routing, which would require replacing the domain's current MX records.
- On the free plan, email goes only to verified addresses, which is all this needs.
- Turnstile's invisible mode requires referencing its Privacy Addendum in the site's privacy policy. The site has none, so the guestbook page carries a short privacy line.
- The page depends on a third party, Turnstile, for signing. If it is down or blocked, signing fails with an error and reading still works.
- A notice that fails to send is not retried. The signature is safe in D1, and the command lists it.
- Secrets to manage: the Turnstile secret in the Worker, and the deploy hook URL on the owner's machine.

## Checked, and still open

- **Checked:** Astro can allow Turnstile in the CSP of the guestbook page alone, with `Astro.csp` (tested on a throwaway copy of this site, Astro 7.4.13).
- **Open:** whether the rate limit binding is available on the free plan. Its page does not say. If it is not, the other protections remain, plus a cap on pending signatures. It allows windows of 10 or 60 seconds only and counts per Cloudflare location, so it slows abuse but is not a strict quota.

## Note (2026-12-28): signing has its own page

The text above is left as decided. Since this date:

- The form is at `/{locale}/guestbook/sign/`. The guestbook page keeps the signatures, with a button to it.
- After a save, a thank-you view takes the place of the form page, at the same URL.
- The CSP allows Turnstile on the two sign pages only. The privacy line moved with the form. The removal line stays with the list.

The endpoint, the spam checks, the notice and the review are unchanged.

## Docs consulted

- https://docs.astro.build/en/guides/actions/#call-actions-from-an-html-form-action
- https://docs.astro.build/en/recipes/build-forms-api/#recipe
- https://docs.astro.build/en/guides/on-demand-rendering/#server-adapters
- https://developers.cloudflare.com/turnstile/reference/content-security-policy/
- https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/
- https://developers.cloudflare.com/workers/platform/limits/
- https://developers.cloudflare.com/email-service/platform/pricing/
- https://developers.cloudflare.com/email-service/configuration/domains/
- https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/self-hosted-public-app/
