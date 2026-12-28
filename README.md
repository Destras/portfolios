# Juan Ignacio Werkalec personal portfolios

## Demo

[juaniw.com](https://juaniw.com)

Feel free to fork this repo if you would like to use it for yourself. I have added a few skills that will allow you to personalize it to your own taste.

If it's useful to you, a ⭐ is appreciated. A link back to [juaniw.com](https://juaniw.com) is welcome too, but not required.

## Skills to personalize this repo

You need [Claude Code](https://claude.com/claude-code), Node >= 22.23.4, and a Cloudflare account (Workers) if you want to deploy. In a fresh fork, run `/portfolio-init` first. It is safe to re-run.

- `/portfolio-init`: first-time setup of a fork (identity, cleanup, and the steps below).
- `/portfolio-work`: add, edit, remove, feature, or reorder jobs and projects.
- `/portfolio-theme`: create a color theme, change the default, or remove one.
- `/portfolio-now`: write or update the /now page.
- `/portfolio-uses`: write or update the /uses page.
- `/portfolio-deploy`: publish to Cloudflare Workers on your domain.

A fork is a one-time copy: init rewrites content in place, so don't merge upstream changes after running it.

## Analytics (optional)

The site can send visits, conversion clicks, scroll depth, engaged time, Web Vitals and session replays to [PostHog](https://posthog.com). It is off until you turn it on:

- **Key.** Tracking runs only when `PUBLIC_POSTHOG_KEY` (your project API key, `phc_…`, which is public) is set at build time: in `.env` locally, and in Workers Builds → Build variables for production. Without it, `posthog-js` is never downloaded.
- **Region.** `POSTHOG_REGION` in `src/lib/analytics/config.ts` (`us` or `eu`) must match your PostHog project.
- **Production only.** Events leave only from the host in `site.url` (`src/data/site.ts`), through the Worker's `/relay` proxy. In `astro dev` each event is logged to the console instead.
- **Your own visits.** Open `/notrack/` on the live site in each of your browsers to keep them out of the data.
- **Events.** The event list is in `docs/superpowers/plans/2026-11-30-posthog-tracking.md` ("Event contract"); the PostHog setup and dashboards are in `docs/guides/tracking.md` (Spanish).

Not using PostHog? Leave the key unset and delete the "Analytics" row of `colophon.rows` in `src/i18n/en.ts` and `src/i18n/es.ts` (and one `ColophonRow` from the tuple in `src/i18n/types.ts`).

## Guestbook (optional)

A page where visitors leave a short note. It is saved as pending and appears on the site only after you approve it. It needs your own Cloudflare D1 database and Turnstile widget, plus a domain on Cloudflare DNS if you want an email for each signature; without the four build values it is off, with no page and no link. `/portfolio-deploy` walks through the setup.

Review signatures from the terminal. The `--` before an option is required: without it `npm run guestbook --local` opens the real database.

| Command | Action |
| :-- | :-- |
| `npm run guestbook` | Approve or discard the pending signatures |
| `npm run guestbook -- --published` | List the published ones, to take one down |
| `npm run guestbook -- --rebuild` | Ask for a rebuild again, if the last request failed |
| `npm run guestbook -- --local` | Review the local test database; never rebuilds |

## 🧞 Commands

All commands are run from the root of the project, from a terminal:

| Command                   | Action                                           |
| :------------------------ | :----------------------------------------------- |
| `npm install`             | Installs dependencies                            |
| `npm run dev`             | Starts local dev server at `localhost:4321`      |
| `npm run build`           | Build your production site to `./dist/`          |
| `npm run preview`         | Preview your build locally, before deploying     |
| `npm run check`           | Type-check the project (`astro check`)           |
| `npm test`                | Run the unit tests                               |
| `npm run test:dist`       | Test the built `dist/` (run after build)         |
| `npm run preview:cf`      | Build and preview on the Workers runtime         |
| `npm run guestbook`       | Review guestbook signatures (see Guestbook)      |
| `npm run build:guestbook-sample` | Build with made-up signatures into `dist-sample/` |
| `npm run test:guestbook-dist` | Build the sample site and test it            |
| `npm run preview:guestbook` | Build the sample site and run it with the Worker |
| `npm run test:e2e`        | Run the guestbook's user flows in a browser and the terminal, isolated from production. The first time: `npx playwright install chromium` |
| `npm run deploy`          | Build and publish to Cloudflare Workers          |
| `npm run astro ...`       | Run CLI commands like `astro add`, `astro check` |
| `npm run astro -- --help` | Get help using the Astro CLI                     |

## 👀 Want to learn more?

Feel free to check [our documentation](https://docs.astro.build) or jump into our [Discord server](https://astro.build/chat).

## License

The code is under the [MIT License](LICENSE): use it, change it, and publish it, as long as you keep the copyright notice.

My personal content is not covered by it: my name, bio, CV, case studies, work descriptions, and the documents in `design/` and `docs/`. All rights reserved. You can keep it in your fork while you set it up, but replace it before you publish your site; `/portfolio-init` does that for you.

Third-party files keep their own licenses: the fonts in `src/assets/fonts/` (SIL OFL 1.1) and React in `design/themeSelector/vendor/` (MIT).
