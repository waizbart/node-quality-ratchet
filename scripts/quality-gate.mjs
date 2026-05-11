#!/usr/bin/env node
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const ROOT = process.cwd();
const BASELINE = resolve(ROOT, 'quality-baseline.json');
const METRICS = resolve(ROOT, 'reports/metrics.json');
const REPORT_MD = resolve(ROOT, 'reports/quality-gate-report.md');

const RULES = [
  { group: 'lint', key: 'errors', direction: 'down', label: 'Lint errors' },
  { group: 'lint', key: 'warnings', direction: 'down', label: 'Lint warnings' },
  { group: 'coverage', key: 'lines', direction: 'up', label: 'Coverage % lines' },
  { group: 'coverage', key: 'branches', direction: 'up', label: 'Coverage % branches' },
  { group: 'coverage', key: 'functions', direction: 'up', label: 'Coverage % functions' },
  { group: 'coverage', key: 'statements', direction: 'up', label: 'Coverage % statements' },
  { group: 'duplication', key: 'percentage', direction: 'down', label: 'Duplication %' },
  { group: 'duplication', key: 'duplicatedLines', direction: 'down', label: 'Duplicated lines' },
  {
    group: 'complexity',
    key: 'complexityViolations',
    direction: 'down',
    label: 'Cyclomatic violations',
  },
  {
    group: 'complexity',
    key: 'maxLinesPerFunctionViolations',
    direction: 'down',
    label: 'Long function violations',
  },
  {
    group: 'complexity',
    key: 'maxDepthViolations',
    direction: 'down',
    label: 'Deep nesting violations',
  },
  {
    group: 'coupling',
    key: 'highCouplingViolations',
    direction: 'down',
    label: 'High-coupling files',
  },
  { group: 'fileSize', key: 'filesOverLimit', direction: 'down', label: 'Files over line limit' },
];

function loadJson(path, label) {
  if (!existsSync(path)) {
    throw new Error(`Missing ${label} at ${path}.`);
  }
  return JSON.parse(readFileSync(path, 'utf8'));
}

function compare(rule, baseline, current) {
  const baseVal = baseline?.[rule.group]?.[rule.key];
  const currVal = current?.[rule.group]?.[rule.key];
  if (baseVal === undefined || currVal === undefined) {
    return { ...rule, baseline: baseVal, current: currVal, pass: false, reason: 'missing value' };
  }
  let pass;
  if (rule.direction === 'down') {
    pass = currVal <= baseVal;
  } else {
    pass = currVal >= baseVal;
  }
  return { ...rule, baseline: baseVal, current: currVal, pass };
}

function diffStr(rule, result) {
  const delta = result.current - result.baseline;
  const sign = delta > 0 ? '+' : '';
  return `${sign}${typeof delta === 'number' ? delta.toFixed(2).replace(/\.?0+$/, '') : String(delta)}`;
}

function renderMarkdown(results, baselineMeta) {
  const lines = [];
  lines.push('# Quality Gate Report');
  lines.push('');
  lines.push(`Generated: ${new Date().toISOString()}`);
  if (baselineMeta?.lastUpdated) {
    lines.push(`Baseline last updated: ${baselineMeta.lastUpdated}`);
  }
  lines.push('');
  lines.push('| Metric | Baseline | Current | Δ | Direction | Verdict |');
  lines.push('|---|---:|---:|---:|:---:|:---:|');
  for (const r of results) {
    const verdict = r.pass ? '✅' : '❌';
    const dir = r.direction === 'up' ? '↑ better' : '↓ better';
    lines.push(
      `| ${r.label} | ${String(r.baseline)} | ${String(r.current)} | ${diffStr(r, r)} | ${dir} | ${verdict} |`,
    );
  }
  lines.push('');
  const failed = results.filter((r) => !r.pass);
  if (failed.length === 0) {
    lines.push('**All metrics within baseline.** ✅');
  } else {
    lines.push(`## ❌ ${String(failed.length)} regression(s) detected`);
    lines.push('');
    for (const f of failed) {
      lines.push(
        `- **${f.label}**: baseline ${String(f.baseline)} → current ${String(f.current)} (${diffStr(f, f)}). Direction expected: ${f.direction === 'up' ? 'must not decrease' : 'must not increase'}.`,
      );
    }
    lines.push('');
    lines.push('### How to fix');
    lines.push('1. Find the file(s) you changed that triggered the regression (`git diff`).');
    lines.push(
      '2. Refactor to restore the metric — add tests, split functions, reduce complexity.',
    );
    lines.push('3. Push again. Do **not** edit `quality-baseline.json` to make CI pass.');
    lines.push(
      '4. Baseline only moves via an explicit `refactor(quality):` PR with senior review.',
    );
  }
  return lines.join('\n') + '\n';
}

function main() {
  const baseline = loadJson(BASELINE, 'quality-baseline.json');
  const current = loadJson(METRICS, 'reports/metrics.json');
  const results = RULES.map((r) => compare(r, baseline, current));
  mkdirSync(resolve(ROOT, 'reports'), { recursive: true });
  writeFileSync(REPORT_MD, renderMarkdown(results, baseline._meta));
  const failed = results.filter((r) => !r.pass);
  for (const r of results) {
    const icon = r.pass ? '✓' : '✗';
    console.log(
      `${icon} ${r.label}: ${String(r.baseline)} → ${String(r.current)} (${diffStr(r, r)})`,
    );
  }
  if (failed.length > 0) {
    console.error(`\nQuality gate FAILED: ${String(failed.length)} regression(s).`);
    console.error(`See ${REPORT_MD}`);
    process.exit(1);
  }
  console.log('\nQuality gate PASSED.');
}

main();
