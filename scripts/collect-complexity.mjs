#!/usr/bin/env node
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const ROOT = process.cwd();
const ESLINT_REPORT = resolve(ROOT, 'reports/eslint.json');
const OUT = resolve(ROOT, 'reports/complexity.json');

const TRACKED_RULES = ['complexity', 'max-lines-per-function', 'max-depth'];

function loadEslint() {
  if (!existsSync(ESLINT_REPORT)) {
    throw new Error(`reports/eslint.json not found. Run "npm run lint" first to generate it.`);
  }
  const raw = readFileSync(ESLINT_REPORT, 'utf8');
  return JSON.parse(raw);
}

function countViolations(report) {
  const counts = {
    complexityViolations: 0,
    maxLinesPerFunctionViolations: 0,
    maxDepthViolations: 0,
  };
  const samples = {
    complexity: [],
    'max-lines-per-function': [],
    'max-depth': [],
  };
  for (const file of report) {
    for (const msg of file.messages ?? []) {
      if (!TRACKED_RULES.includes(msg.ruleId)) continue;
      const sample = {
        file: file.filePath.replace(ROOT + '/', ''),
        line: msg.line,
        message: msg.message,
      };
      if (msg.ruleId === 'complexity') {
        counts.complexityViolations += 1;
        samples.complexity.push(sample);
      } else if (msg.ruleId === 'max-lines-per-function') {
        counts.maxLinesPerFunctionViolations += 1;
        samples['max-lines-per-function'].push(sample);
      } else if (msg.ruleId === 'max-depth') {
        counts.maxDepthViolations += 1;
        samples['max-depth'].push(sample);
      }
    }
  }
  return { counts, samples };
}

function main() {
  const report = loadEslint();
  const { counts, samples } = countViolations(report);
  mkdirSync(resolve(ROOT, 'reports'), { recursive: true });
  writeFileSync(OUT, JSON.stringify({ ...counts, samples }, null, 2));
  console.log(
    `complexity: ${String(counts.complexityViolations)} cyclomatic, ${String(counts.maxLinesPerFunctionViolations)} long fns, ${String(counts.maxDepthViolations)} deep nesting`,
  );
}

main();
