---
name: open-pr
description: Open a pull request against dev using the repo's PR template. Use when asked to open, create or prepare a PR, with a Linear card id or "none".
---

Open a pull request for the current branch. The request gives the Linear card id (for example
`VIT-3`) or `none`.

## Rules

- Everything in the PR (title and body) is written in English.
- Base branch is `dev`. Use `main` only if the current branch is `dev` (a release).
- Stop if the current branch is `main` or `dev`.
- In an interactive session, never run `git push`: if the branch is not on the remote, stop and
  give the person the exact `git push -u origin <branch>` command. In an unattended run (a card
  with the `bot` label), push the branch yourself (see `AGENTS.md`).
- If no card was given, ask "which card, or `none`?" in an interactive session; in an unattended
  run, use the card that started it. Do not invent one and do not leave it empty. `none` is a
  valid answer: write `Card: none`.

## Steps

1. Run `git status`, `git branch --show-current`, and check the branch exists on the remote
   (`git rev-parse --abbrev-ref @{upstream}`).
2. Read the commits and the diff against the base: `git log dev..HEAD --oneline` and
   `git diff dev...HEAD --stat`, then read the relevant changes.
3. Read `.github/pull_request_template.md` and fill in every section:
   - **Card:** `Card: <card id>` or `Card: none`.
   - **Summary / Changes:** what the diff actually contains, not what was planned.
   - **How it was tested:** only what was really run in this session. If nothing was run,
     say so.
   - **Not tested:** anything not verified. Write "Nothing" only if that is true.
   - **Checklist:** tick only what was verified.
4. Title format: Conventional Commits, `type(scope): description`. Types are `feat`, `fix`,
   `docs`, `chore`, `refactor`, `test`, `ci`, `build`, `perf`, `style` and `revert`; the scope is
   optional. An accessibility change is `fix(a11y)` or `feat(a11y)`, and a change that breaks the
   public API adds `!` after the type. Lowercase description, imperative, no card id in the
   title. Check it with `echo "<title>" | pnpm lint:title`. If the diff changes what `tokens` or
   `ui` publish, the type must release (`feat`, `fix`, `perf`, `revert` or `!`); otherwise the PR
   needs the `no-release` label (`scripts/check-release-type.mjs`), which you ask about in an
   interactive session and add yourself in an unattended run.
5. In an interactive session, show the title and body to the person and wait for a clear yes.
6. Run `gh pr create --base dev --title "<title>" --body "<body>"` and print the PR URL.
