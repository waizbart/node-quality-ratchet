#!/usr/bin/env node
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const ROOT = process.cwd();
const METRICS = resolve(ROOT, 'reports/metrics.json');
const BASELINE = resolve(ROOT, 'quality-baseline.json');

function main() {
  if (!existsSync(METRICS)) {
    throw new Error(`Missing ${METRICS}. Run "npm run quality:collect" first.`);
  }
  const metrics = JSON.parse(readFileSync(METRICS, 'utf8'));
  delete metrics._meta;
  const baseline = {
    _meta: {
      lastUpdated: new Date().toISOString(),
      rule: 'baseline frozen — only update via explicit refactor PR with senior review',
    },
    ...metrics,
  };
  writeFileSync(BASELINE, JSON.stringify(baseline, null, 2) + '\n');
  console.log(`baseline updated at ${BASELINE}`);
}

main();
