#!/usr/bin/env node
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { resolve, join } from 'node:path';

const ROOT = process.cwd();
const REPORTS = resolve(ROOT, 'reports');
const OUT = resolve(REPORTS, 'metrics.json');
const FILE_SIZE_LIMIT = 300;

function readJson(path, label) {
  if (!existsSync(path)) {
    throw new Error(`Missing ${label} at ${path}. Did you run the upstream script?`);
  }
  return JSON.parse(readFileSync(path, 'utf8'));
}

function collectLint() {
  const eslint = readJson(resolve(REPORTS, 'eslint.json'), 'reports/eslint.json');
  let errors = 0;
  let warnings = 0;
  for (const file of eslint) {
    errors += file.errorCount ?? 0;
    warnings += file.warningCount ?? 0;
  }
  return { errors, warnings };
}

function collectCoverage() {
  const summary = readJson(
    resolve(ROOT, 'coverage/coverage-summary.json'),
    'coverage/coverage-summary.json',
  );
  const total = summary.total;
  return {
    lines: total.lines.pct,
    branches: total.branches.pct,
    functions: total.functions.pct,
    statements: total.statements.pct,
  };
}

function collectDuplication() {
  const path = resolve(REPORTS, 'jscpd-report.json');
  if (!existsSync(path)) {
    return { percentage: 0, duplicatedLines: 0 };
  }
  const data = readJson(path, 'reports/jscpd-report.json');
  const stats = data.statistics?.total ?? {};
  return {
    percentage: stats.percentage ?? 0,
    duplicatedLines: stats.duplicatedLines ?? 0,
  };
}

function collectComplexity() {
  const data = readJson(resolve(REPORTS, 'complexity.json'), 'reports/complexity.json');
  return {
    complexityViolations: data.complexityViolations,
    maxLinesPerFunctionViolations: data.maxLinesPerFunctionViolations,
    maxDepthViolations: data.maxDepthViolations,
  };
}

function collectCoupling() {
  const data = readJson(resolve(REPORTS, 'coupling.json'), 'reports/coupling.json');
  return { highCouplingViolations: data.highCouplingViolations };
}

function* walk(dir) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const s = statSync(full);
    if (s.isDirectory()) {
      yield* walk(full);
    } else {
      yield full;
    }
  }
}

function collectFileSize() {
  const srcDir = resolve(ROOT, 'src');
  let count = 0;
  for (const file of walk(srcDir)) {
    if (!file.endsWith('.ts') || file.endsWith('.test.ts')) continue;
    const lines = readFileSync(file, 'utf8').split('\n').length;
    if (lines > FILE_SIZE_LIMIT) count += 1;
  }
  return { filesOverLimit: count, limit: FILE_SIZE_LIMIT };
}

function main() {
  mkdirSync(REPORTS, { recursive: true });
  const metrics = {
    _meta: {
      generatedAt: new Date().toISOString(),
    },
    lint: collectLint(),
    coverage: collectCoverage(),
    duplication: collectDuplication(),
    complexity: collectComplexity(),
    coupling: collectCoupling(),
    fileSize: collectFileSize(),
  };
  writeFileSync(OUT, JSON.stringify(metrics, null, 2));
  console.log(`metrics written to ${OUT}`);
}

main();
