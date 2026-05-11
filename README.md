# node-quality-ratchet

Express + TypeScript strict template with a **quality ratchet**: every PR can add code, but cannot regress any metric. Baseline is frozen in [`quality-baseline.json`](./quality-baseline.json) and only moves via explicit refactor PRs with senior review.

The point: an AI agent can write 100% of the code safely, because the gate detects any regression automatically, generates a machine-readable report, and the agent self-corrects in a loop until CI is green. Humans only review the things that matter — architecture, security, domain decisions.

## Quickstart

```bash
nvm use            # Node 22 (or whatever .nvmrc says)
npm install
npm run dev        # http://localhost:3000
```

Endpoints (in-memory todo repo, just to demo the gate):

- `GET /health`
- `GET /todos`
- `POST /todos` `{ title }`
- `GET /todos/:id`
- `PATCH /todos/:id` `{ title?, done? }`
- `DELETE /todos/:id`

## Scripts

| Script                            | What it does                                                         |
| --------------------------------- | -------------------------------------------------------------------- |
| `npm run dev`                     | Start dev server with `tsx watch`                                    |
| `npm run build`                   | Compile TS → `dist/`                                                 |
| `npm start`                       | Run compiled build                                                   |
| `npm run typecheck`               | `tsc --noEmit` (strict)                                              |
| `npm run lint`                    | ESLint, JSON output → `reports/eslint.json`                          |
| `npm run format` / `format:check` | Prettier write / check                                               |
| `npm test`                        | Vitest                                                               |
| `npm run test:coverage`           | Vitest + V8 coverage → `coverage/coverage-summary.json`              |
| `npm run duplication`             | jscpd → `reports/jscpd-report.json`                                  |
| `npm run complexity`              | Aggregate ESLint complexity warnings → `reports/complexity.json`     |
| `npm run coupling`                | madge → `reports/madge.json` → `reports/coupling.json`               |
| `npm run quality:collect`         | Consolidate everything → `reports/metrics.json`                      |
| `npm run quality:check`           | **The ratchet.** Compare against baseline, exit 1 if any regression  |
| `npm run quality:baseline`        | Freeze current `metrics.json` as the new baseline                    |
| `npm run quality:all`             | Lint → tests → duplication → complexity → coupling → collect → check |
| `npm run mutation`                | Stryker mutation testing (slow; nightly in CI)                       |

## Philosophy of the ratchet

The gate has one rule: **a PR cannot make any tracked metric worse than the baseline.**

- Negative metrics (lint errors, duplication %, complexity violations, coupling, files over line limit, duplicated lines) → **must not increase.**
- Positive metrics (coverage %) → **must not decrease.**
- The baseline lives in [`quality-baseline.json`](./quality-baseline.json), versioned in git.
- Updating the baseline requires a separate `refactor(quality):` PR with senior review. Never touch it to "make CI pass."

This means the codebase only gets cleaner over time — never dirtier — without anyone having to police PRs for nits.

## PR workflow

**Feature PR** (normal):

1. Branch from `main`.
2. Implement + add tests.
3. Push. CI runs the gate.
4. If gate fails: read `quality-gate-report.md` from the workflow artifact (also posted as a PR comment), fix, push again.
5. Once green + reviewed, merge.

**Refactor PR** (improves baseline):

1. Branch `refactor/<thing>`.
2. Refactor code.
3. Locally: `npm run quality:all && npm run quality:baseline`.
4. Commit `quality-baseline.json` with the code changes.
5. PR title: `refactor(quality): improve baseline for X`.
6. Senior approval required.

**Forbidden:**

- Editing `quality-baseline.json` to make CI pass after a regression.
- Mixing feature work + baseline change in one PR.
- Disabling an ESLint rule without a discussion PR.

## Limits and why

| Limit                      | Value | Source                            |
| -------------------------- | ----- | --------------------------------- |
| Cyclomatic complexity / fn | 10    | McCabe classic                    |
| Lines / file               | 300   | Above ⇒ god module                |
| Lines / function           | 50    | Above ⇒ nobody reviews it         |
| Nesting depth              | 4     | Above ⇒ missing early returns     |
| Params / function          | 4     | Above ⇒ pass an object            |
| Coupling Ca+Ce / file      | 10    | Empirical                         |
| Duplication threshold      | 5%    | jscpd default                     |
| Mutation score break       | 50%   | Below ⇒ tests don't actually test |

See [`docs/METRICS.md`](./docs/METRICS.md) for the full per-metric breakdown.

## Limitations (read this)

This template prevents regression. It does **not**:

- Detect domain bugs ("paid the wrong supplier" passes every metric).
- Detect missing authorization (endpoint without auth check passes if no test asserts it).
- Catch architecture mistakes ("this should be a queue" doesn't show up).

The ratchet **maintains** quality; it does not **create** quality. To raise the bar, you still need deliberate refactor PRs over time.

`madge` only sees static imports — it misses dependency-injection wiring (e.g. NestJS). Fine for plain Express like this template.

Stryker is expensive on large codebases (1–4 h on 50k LOC). It runs nightly only.
