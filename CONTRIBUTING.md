# Contributing

## The one rule

`quality-baseline.json` only moves in one direction: better. And only via a dedicated PR.

## Setup

```bash
nvm use
npm install
```

Husky installs a pre-commit hook that runs `lint-staged` (eslint --fix + prettier on staged files).

## Before pushing

```bash
npm run quality:all
```

That runs lint → tests with coverage → duplication → complexity → coupling → metrics → gate. If it passes locally, CI will pass.

## Two kinds of PRs

### 1. Feature / bug-fix PR

- Branch from `main`.
- Add or change code; **add tests**.
- Do not edit `quality-baseline.json`.
- If the gate fails, refactor your change until it doesn't. Common fixes:
  - Coverage dropped → add tests for the new branches.
  - Cyclomatic / depth / function-length up → split the function, use early returns.
  - Coupling up → check what your new file imports; maybe extract a shared interface.
  - Duplication up → extract the repeated block.

### 2. Refactor PR (`refactor(quality):`)

- Branch `refactor/<short-name>`.
- Pure refactor only — **no behavior change, no new feature**. If you find a bug while refactoring, that's a separate PR.
- After refactoring, locally:
  ```bash
  npm run quality:all      # confirm new state
  npm run quality:baseline # freeze it
  git add quality-baseline.json
  ```
- PR title: `refactor(quality): improve <metric> in <area>`.
- Body: which metrics improved, by how much, why.
- **Senior reviewer required.** This PR changes the contract of the gate.

## Forbidden

- Editing `quality-baseline.json` in a feature PR.
- Disabling ESLint rules inline (`// eslint-disable-line ...`) to avoid a refactor — open a discussion PR instead.
- Skipping the pre-commit hook (`git commit --no-verify`) without a written reason in the commit body.
- Mixing a baseline update with a feature change in one PR.
- Adding `eslint-disable` for `complexity`, `max-lines`, `max-lines-per-function`, `max-depth`, or `max-params`. If a rule is wrong, change the rule's config in a refactor PR.

## When the gate is wrong

If you genuinely believe a metric should not block your PR (e.g. a vendored file, a generated file, a justified exception):

1. Don't bypass it locally.
2. Open an issue or discussion PR explaining the case.
3. Either adjust the rule scope (`.eslintrc`, `.jscpd.json` ignore) or reconfigure the limit — and update the baseline in the same PR.
4. Senior review required.
