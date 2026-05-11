# Metrics

Each metric in `quality-baseline.json`, what it means, how the gate uses it, and why the limit.

## Binary blockers (no baseline, fail-fast)

These are not part of the ratchet. They block the build immediately when they fail; you cannot "tolerate a baseline" of broken types or unformatted code.

- **TypeScript (`tsc --noEmit`)** — strict mode + `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noUnusedLocals`, `noUnusedParameters`, `noImplicitOverride`. Type error → exit 1.
- **Prettier (`prettier --check .`)** — file is or isn't formatted, no in-between.
- **`npm audit --audit-level=critical`** — critical CVE → exit 1. High-severity is logged as warning only.

## 1. Lint (`lint.errors`, `lint.warnings`)

ESLint runs `eslint . --format json --output-file reports/eslint.json`. The script sums `errorCount` and `warningCount` across all files.

- Direction: must not increase.
- Why two numbers: errors should always be 0, but warnings are useful as a soft signal that we don't want to grow either.

## 2. Coverage (`coverage.{lines, branches, functions, statements}`)

Vitest with V8 coverage produces `coverage/coverage-summary.json`. We track all four percentages.

- Direction: must not decrease.
- The most important is `branches`. `lines` is easy to inflate ("call the function once, never assert"); `branches` measures real decision paths.

## 3. Duplication (`duplication.percentage`, `duplication.duplicatedLines`)

`jscpd src` with `threshold: 5%`, `minTokens: 50`, `minLines: 5`. Tests are excluded from the analysis.

- Direction: must not increase.
- 5% threshold is jscpd's default. Lower thresholds produce false positives on boilerplate.

## 4. Complexity (`complexity.*`)

Three counters from ESLint warnings:

- `complexityViolations` — functions with cyclomatic > 10 (rule: `complexity`).
- `maxLinesPerFunctionViolations` — functions > 50 lines (rule: `max-lines-per-function`).
- `maxDepthViolations` — nested blocks > 4 deep (rule: `max-depth`).

Direction: must not increase.

Why count, not severity? Because "3 lint warnings" is meaningless; "3 functions over the cyclomatic limit" is actionable.

| Rule                     | Limit | Why                                                                                |
| ------------------------ | ----- | ---------------------------------------------------------------------------------- |
| `complexity`             | 10    | McCabe's classical threshold. Above it, branch coverage gets exponentially harder. |
| `max-lines-per-function` | 50    | Past 50 lines, reviewers stop reading.                                             |
| `max-depth`              | 4     | Suggests missing early returns / extraction.                                       |

## 5. File size (`fileSize.filesOverLimit`)

Walks `src/`, counts files (excluding `*.test.ts`) over 300 lines.

- Direction: must not increase.
- Limit: 300. Above this, a file becomes a "god module" and ESLint's `max-lines` rule also flags it — but the dedicated metric counts files, so a file 200 lines over the limit only counts once (the size of the overflow doesn't change the count).

## 6. Coupling (`coupling.highCouplingViolations`)

`madge --json --extensions ts src` produces the import graph. Per file:

- **Ca (afferent)** = how many files import this one ("who depends on me").
- **Ce (efferent)** = how many files this one imports ("who I depend on").
- **Total = Ca + Ce.** A file with `total > 10` is "high-coupling".
- **I = Ce / (Ca + Ce)** — instability, 0 (stable) to 1 (unstable). Tracked in `topFiles` for investigation but not gated.

Direction: must not increase.

Limit: 10 is empirical. Adjust if too restrictive for your codebase.

**Caveat:** madge sees only static imports. Dependency-injection wiring (e.g. NestJS providers) is invisible to it. For plain Express like this template, it works.

## 7. Mutation testing (Stryker, nightly only)

Stryker mutates operators in `src/lib/**` (`>` ↔ `>=`, `&&` ↔ `||`, etc.) and re-runs tests. If tests still pass with the mutation, the mutant "survived" → your test isn't actually testing that behavior.

- Threshold: `break: 50` — if mutation score < 50%, the nightly job fails.
- Not in PR gate because Stryker is slow (5–20 min on small projects, 1–4 h on medium).
- The most useful metric you'll get. 100% line coverage with mutation score of 60% means a lot of your assertions don't actually constrain behavior.

## 8. CVEs (npm audit)

`npm audit --audit-level=critical` blocks the build. `--audit-level=high` is reported as warning only.

No baseline — critical vulnerabilities aren't something you tolerate at "current level". They go up = problem, period.

## How the gate evaluates

For each rule, `scripts/quality-gate.mjs` reads the baseline value and the current value:

- `direction: 'down'` (negative metrics): pass if `current <= baseline`.
- `direction: 'up'` (coverage): pass if `current >= baseline`.

The gate writes `reports/quality-gate-report.md` with a comparison table per metric and a "how to fix" section listing every regression. CI uploads it as an artifact and posts it as a PR comment when the gate fails — this is what an AI agent reads to self-correct.
