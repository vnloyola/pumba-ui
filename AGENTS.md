# Pumba

Pumba is a design system: accessible React components, design tokens and light/dark themes,
published as `@pumba-ui/*` packages. The guiding principle is to add only what a consumer needs:
no component, prop, token or option without a real use for it.

These instructions are shared by every agent that works here (Claude Code, Codex, Devin).
`CLAUDE.md` imports this file.

## Layout

| Path | What it is |
| --- | --- |
| `packages/tokens` | DTCG JSON compiled by Style Dictionary to CSS variables and TS names |
| `packages/ui` | The component library: Vite (JS), `tsc` (types), `postcss-import` (CSS) |
| `packages/evaluator` | Private. Runs the checks of component manifests over JSX (section 20) |
| `apps/storybook` | Isolated development and the generated token pages |
| `docs/api-conventions.md` | The public API contract. Source of truth for every component |
| `docs/adr/` | Architecture and scope decisions that are not public API; they link to the contract |
| `GLOSSARY.md` | The project's vocabulary (manifest, rule, check, region…). Use its terms |
| `.agents/skills/` | Skills shared by every agent (see "Skills") |

`ui` and `storybook` consume `tokens` from its `dist/`, so `tokens` builds first.

## Commands

Run from the repo root. Node 22 (`.nvmrc`), pnpm (version in `packageManager`).

```bash
pnpm install
pnpm storybook                          # builds tokens and ui, then serves on :6006
pnpm build                              # every package, in dependency order
pnpm lint                               # Biome (JS/TS) and Stylelint (CSS)
pnpm typecheck                          # needs `pnpm build` first
pnpm test
pnpm add:component <Name>               # generates a component folder from templates
pnpm lint:title                         # validates a commit message or PR title read from stdin
pnpm test:visual                        # screenshots of every story; needs build-storybook first
pnpm test:visual:docker                 # the same, inside CI's Playwright image (needs Docker)
pnpm check:package                      # publint and arethetypeswrong
pnpm build-storybook
pnpm --filter @pumba-ui/ui build        # one package
```

Done means `pnpm lint && pnpm typecheck && pnpm test` pass, plus `pnpm build` when you touched
`tokens`, `ui` or `storybook`. CI runs lint, typecheck, build, check:package, build-storybook, test
and the visual regression check on every PR. A PR that changes how a story looks on purpose gets
the `update-visual-baselines` label to refresh the reference images (section 17 of
`docs/api-conventions.md`).

## Components

Follow `docs/api-conventions.md`; do not restate it here. When a decision is missing there, ask
before deciding, then record it in that file. Build a new component with the `new-component`
skill. Quick reminders:

- Props are flat and extend the native element's props. `className` is appended, never replaced.
- Variants are string unions reflected as `data-variant` and `data-size`; the default value is
  always written to the attribute.
- Every component that renders its own element accepts `render`.
- A component folder holds `<name>.tsx`, `<name>.css`, `<name>.stories.tsx`, `<name>.test.tsx`,
  `<name>.manifest.json`, `<name>.examples.tsx` and `index.ts`, in kebab-case. The manifest
  follows section 20 of `docs/api-conventions.md`.
- Relative imports inside `packages/ui/src` carry the `.js` extension.

## CSS and tokens

- Layers are `pumba.reset, pumba.tokens, pumba.base, pumba.components`. Never declare a layer
  named `base`, `components` or `utilities`.
- Tokens use the `--pumba-` prefix. Primitives are `--pumba-primitive-*`; semantic tokens are
  `--pumba-*`.
- Components use semantic tokens only, never primitives.
- Component CSS depends on `.pumba-*` classes, `data-*` attributes and `--pumba-*` tokens, never
  on React.
- Add a component's CSS to `packages/ui/src/styles/styles.css` with `layer(pumba.components)`.
- Renaming or removing a token is a major change; adding one is minor (section 8 of the docs).
- Text and background token pairs must keep WCAG AA contrast; `pnpm test` checks it.

## Git

- Default branch is `main`. Work goes `feature branch -> dev` (squash and merge), then
  `dev -> main` (merge commit). Never rebase-merge.
- Branch names are a commit type, a slash and a short kebab-case description: `feat/`, `fix/`,
  `docs/`, `chore/`, `refactor/`, `test/` or `ci/`.
- PR titles and commit messages follow Conventional Commits: `type(scope): description`. The
  scope is optional and usually a component or package (`feat(button): add a loading state`). The
  description is lowercase and imperative, with no card id. Types are `feat`, `fix`, `docs`,
  `chore`, `refactor`, `test`, `ci`, `build`, `perf`, `style` and `revert`.
- An accessibility change is `fix(a11y)` or `feat(a11y)`. A change that breaks the public API
  (section 8 of `docs/api-conventions.md`) adds `!` after the type, as in
  `feat(tokens)!: rename a token`, or a `BREAKING CHANGE:` footer.
- The squash merge uses the PR title as the commit message on `dev`, so CI validates the title
  (`commitlint.config.mjs`). `pnpm lint:title` checks one by hand.
- A PR into `dev` that changes what `tokens` or `ui` publish (their `src` outside tests,
  stories, manifests and examples, `packages/ui/USAGE.md` or `packages/ui/skills`) needs a type
  that releases (`feat`, `fix`, `perf`, `revert` or `!`); CI fails otherwise
  (`scripts/check-release-type.mjs`). A change that should not reach npm gets the `no-release`
  label.
- Releases are automatic. Merging `dev -> main` runs `.github/workflows/release.yml`, where
  semantic-release (`release.config.mjs`) reads the commits since the last tag, publishes
  `@pumba-ui/tokens` and `@pumba-ui/ui` with one shared version, and creates the tag and the
  GitHub release. Only `feat`, `fix`, `perf` and `revert` publish; `chore`, `docs`, `ci` and
  the like do not. While the version is 0.x, `feat` and breaking changes bump minor and `fix`
  bumps patch. Nothing is committed back to `main`; the version exists only in the published
  packages and the git tag.
- Open PRs with the `open-pr` skill. The body follows `.github/pull_request_template.md` and
  states only what was actually run.

## Skills

Shared skills live in `.agents/skills/<name>/SKILL.md`, which Codex and Devin read directly.
`.claude/skills/<name>/SKILL.md` only points Claude Code at the shared copy, so edit the shared
one.

| Skill | Use it to |
| --- | --- |
| `new-component` | Build a new `@pumba-ui/ui` component following the conventions |
| `open-pr` | Open a pull request against `dev` with the PR template |
| `delegate` | Check that a Linear card is ready for the bot and hand it off with the `bot` label |

## Working rules

- Language: the repo (code, docs, commits, PRs) is in English; chat and Linear are in Spanish.
- No comments in code except `NOTE:` and `TODO:`. Technical rationale goes in a README or in
  `docs/`, not in the source.
- Do not create docs or READMEs unless asked or the card asks for them.
- Before finishing, scan the diff for comment lines and for work outside the card's scope.
- Say plainly what was and was not verified; do not describe untested things as done.

### Interactive sessions

When a person drives the session (Claude Code, Codex):

- Do not commit unless asked. Leave changes in the working tree.
- Do not push unless asked. The default is that the person pushes, and the agent opens the PR.

### Unattended runs

When a Linear card with the `bot` label started the run (Devin):

- Work only on that card: one card, one branch from `dev`, one PR into `dev`.
- If the card needs a decision that neither the card nor `docs/` settles, do not decide: comment
  on the card in Spanish with the concrete question and stop.
- Commit, push the branch and open the PR with the `open-pr` skill. Never merge, and never add
  the `update-visual-baselines` label; say in the PR when a story changes on purpose.
- Link the PR on the card and move the card to In Review.

## Do not

`pnpm lint` fails on a `@radix-ui/react-icons` import outside `icons.ts`, a primitive token in
`packages/ui/src` CSS and a relative import without `.js`; `pnpm check:package` fails on a Base
UI type in the emitted `.d.ts`. The rest are checked in review.

- Expose Base UI types in a public signature.
- Import `@radix-ui/react-icons` anywhere except `packages/ui/src/icons.ts`.
- Add a component, token or prop that no consumer needs yet.
- Reference a primitive token from a component.
- Copy `docs/api-conventions.md` into other files; link to it.
- Hardcode a dependency version that belongs in the pnpm catalog (`pnpm-workspace.yaml`).
- Edit generated output in `dist/` or `storybook-static/`.
