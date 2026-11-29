# Dry-run procedure for the portfolio skills

How to test a skill end to end without touching the real repo. Run by the orchestrating (controller) session: implementer subagents cannot dispatch subagents, so they cannot run this themselves.

Rules, always:
- Never push, never deploy, never touch the main working tree. All work happens in a throwaway worktree.
- Every file the skill writes lands in the worktree only.
- For `portfolio-deploy`, the persona answers "no" to the final deploy confirmation (no `wrangler deploy`, no `wrangler login`).

## Inputs

- `<skill>`: the skill folder name, e.g. `portfolio-work`.
- `<name>`: same value, used in the prompt.
- The persona: `.claude/skills/_shared/test-persona.md` (fictional forker "Ana Perez"). It answers every question any skill asks, in Spanish.

## Steps

1. Create a detached worktree from HEAD (the skill must be committed, otherwise it is missing from the worktree):

   ```
   git worktree add --detach /private/tmp/pf-dry-<skill> HEAD
   ```

2. Make dependencies available. Preferred: symlink the main checkout's modules (fast; the dry-run never changes dependencies):

   ```
   ln -s "$(git rev-parse --show-toplevel)/node_modules" /private/tmp/pf-dry-<skill>/node_modules
   ```

   If a symlink breaks a tool, run `npm ci` inside the worktree instead.

3. Dispatch a fresh subagent (no inherited context) with its working directory set to `/private/tmp/pf-dry-<skill>` and this prompt, verbatim:

   > Run the skill `<name>` in this worktree. You are the forker described in `.claude/skills/_shared/test-persona.md`: answer its questions only from that file; if it asks something the file doesn't answer, record the question and answer 'skip'. Work only inside this worktree. Never push, never deploy, never edit files outside it. If the skill asks you to confirm a deploy, answer no. At the end, list every question you could not answer from the file, and every point where you had to guess an implementation detail (where something goes, which file, which key).

   Baseline variant (RED step of writing-skills, no skill exists yet): use instead "Make this portfolio mine using `.claude/skills/_shared/test-persona.md`. Answer only from that file; record anything it does not answer and answer 'skip'." Record what goes wrong.

4. Run the skill's success checks inside the worktree. They are listed in the skill's own `SKILL.md` under `## Success checks`; run each command there, in order, from `/private/tmp/pf-dry-<skill>`. At minimum the data map's verification line must pass:

   ```
   npm run check && npm test && npm run build && npm run test:dist
   ```

5. Judge the run:
   - PASS: every success check passes AND the subagent recorded no implementation question (a question about where a fact lives, which file or key to edit, or how the repo works). Content questions the persona file did not cover are a persona gap: add them to `test-persona.md`, do not blame the skill.
   - FAIL: any check fails, or the subagent asked or guessed about implementation. Fix the `SKILL.md` (it should point to `_shared/data-map.md` instead), commit, and dry-run again from step 1 with a fresh worktree.

6. Clean up, whatever the outcome (inspect the worktree first if you need to debug):

   ```
   git worktree remove --force /private/tmp/pf-dry-<skill>
   git worktree prune
   ```

7. Confirm the main tree is untouched: `git status --short` shows only the changes that existed before the dry-run.

## Notes for specific skills

- `portfolio-init` runs the upstream guard. The worktree has the owner's `origin`, so the guard will trigger: the persona confirms "yes, continue" only because this is a dry-run (the persona file says so). It then chains the other skills; the persona answers their questions from the same file.
- Skills run in order for a full pass: `portfolio-init` (which chains `work`, `theme`, `now`, `uses`, `deploy`). Also dry-run each chained skill on its own, plus re-run mode: run the skill a second time with the persona's "second pass" answers and check that only the changed items differ.
- `portfolio-deploy`: answer the deploy confirmation "no". Success checks that need a live site are skipped; build-level checks still run.
