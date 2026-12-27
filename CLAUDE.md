@AGENTS.md

## Rule: consult the Astro docs MCP before planning

Before writing any implementation plan (and before writing code) that touches Astro (pages, layouts, components, styles, scripts, routing, config), query the Astro docs MCP (`mcp__astro-docs__search_astro_docs`) for how Astro handles that feature, and base the plan on what it says. Don't rely on memory: this project runs Astro 7 and APIs change between versions.

In the plan, cite the docs pages you relied on (their `source_url`).

## Rule: all documentation in English

Every document written in this repo is in English: plans, specs, `TODO.md`, READMEs, rules, code comments, and commit messages. This applies even when the conversation is in Spanish.

## Rule: business logic is tested, and the test comes first

All business logic has tests, and each test is written **before** the code it covers. This applies to new logic, changes in behavior, and bug fixes.

Business logic is any code that decides something: validation, filtering, sorting, counting, state changes, what gets saved, who gets notified, what happens on an error. Markup, styles, and copy are not.

1. Write a test for the behavior you want.
2. Run it and see it fail for the expected reason. A test that passes before the code exists proves nothing.
3. Write the least code that makes it pass.
4. Clean up with the tests passing.

For a bug, the first test reproduces it.

- Keep the logic in plain `.ts` modules with no `astro:*` imports, DOM globals, or `import.meta.env`, so Node can test it. Components, the Worker, and command-line scripts call those modules.
- The test sits next to its module: `rules.ts` and `rules.test.mjs`. `npm test` only finds tests under `src/` and `.claude/skills/`.
- If you wrote logic without a test during the current task, remove that new code and start from the test. This never applies to code that was already in the repo: add a test before changing it.
- Before saying the work is done, run `npm test` and report the result.
