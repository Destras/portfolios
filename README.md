# Juan Ignacio Werkalec personal portfolios
Feel free to fork this repo if you would like to use it for yourself. I have added a few skills that will allow you to personalize it to your own taste

## Skills to personalize this repo

You need [Claude Code](https://claude.com/claude-code), Node >= 22.23.4, and a Cloudflare account (Workers) if you want to deploy. In a fresh fork, run `/portfolio-init` first. It is safe to re-run.

- `/portfolio-init`: first-time setup of a fork (identity, cleanup, and the steps below).
- `/portfolio-work`: add, edit, remove, feature, or reorder jobs and projects.
- `/portfolio-theme`: create a color theme, change the default, or remove one.
- `/portfolio-now`: write or update the /now page.
- `/portfolio-uses`: write or update the /uses page.
- `/portfolio-deploy`: publish to Cloudflare Workers on your domain.

A fork is a one-time copy: init rewrites content in place, so don't merge upstream changes after running it.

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
| `npm run deploy`          | Build and publish to Cloudflare Workers          |
| `npm run astro ...`       | Run CLI commands like `astro add`, `astro check` |
| `npm run astro -- --help` | Get help using the Astro CLI                     |

## 👀 Want to learn more?

Feel free to check [our documentation](https://docs.astro.build) or jump into our [Discord server](https://astro.build/chat).
