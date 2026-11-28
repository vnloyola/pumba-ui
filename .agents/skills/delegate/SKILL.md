---
name: delegate
description: Check whether a Linear card is ready for the unattended bot and hand it off with the `bot` label. Use when asked to delegate a card, hand it to the bot or Devin, or check if a card is ready for it.
---

The bot (Devin) starts work on any card of the Vito team that gets the `bot` label, and works
unattended: it cannot ask in the middle, and it follows the "Unattended runs" rules of
`AGENTS.md`. This skill makes sure a card is ready before it gets the label. The request gives
the card id (for example `VIT-72`).

## 1. Read

Read the card (title, description and comments), the description of its milestone, the cards it
is blocked by, and every doc or ADR it links. Look at the code it touches.

## 2. Check that it is ready

Every item must hold. Note each one that does not, with the exact reason.

- **No open decision.** No task says "decidir", "elegir", "evaluar si" or the like; no options
  are left open ("A o B"); no question in the comments is unanswered. Every decision the card
  relies on is written in the card, in `docs/api-conventions.md` or in `docs/adr/`.
- **Verifiable.** Each acceptance criterion is checked by a command (`pnpm test`, a script) or
  by a result anyone can observe, not by taste.
- **Located.** The card names the files or folders to change and an existing example to follow
  when there is one.
- **Unblocked.** Every card it is blocked by is done and its code is in `origin/dev`.
- **One PR.** The scope fits a single PR into `dev`.
- **Release type known.** It is clear whether the change touches what `tokens` or `ui` publish,
  so the PR either uses a releasing type or gets the `no-release` label.

## 3. If it is not ready

Do not add the label. Tell the person, in Spanish, what is missing as concrete questions (one
per open decision) and which items failed. Settling those is the person's job, often in a short
grilling session; once the card is updated, run this skill again.

## 4. If it is ready

1. Append a collapsible section to the end of the card description, written in English:

   ```markdown
   +++ Agent notes

   - Branch: `<type>/<short-kebab-description>` from `dev`
   - PR title: `<type(scope): description>` (passes `pnpm lint:title`)
   - Release: releasing type, or the `no-release` label
   - Files: the paths to change and the example to follow
   - Done: the commands from `AGENTS.md` plus any the card needs
   - Out of scope: what the bot must not touch

   +++
   ```

2. Add the `bot` label to the card without removing its other labels. With no Linear tool
   available, give the person the notes to paste and ask them to add the label.
3. Report the card link and the notes you added.

Never add the label to a card whose open decisions you settled yourself: decisions are the
person's.
