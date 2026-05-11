#!/usr/bin/env node
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const ROOT = process.cwd();
const MADGE = resolve(ROOT, 'reports/madge.json');
const OUT = resolve(ROOT, 'reports/coupling.json');
const HIGH_COUPLING_THRESHOLD = 10;

function loadMadge() {
  if (!existsSync(MADGE)) {
    throw new Error(
      `reports/madge.json not found. Run "madge --json --extensions ts src > reports/madge.json" first.`,
    );
  }
  return JSON.parse(readFileSync(MADGE, 'utf8'));
}

function computeCoupling(graph) {
  const ce = new Map();
  const ca = new Map();
  for (const file of Object.keys(graph)) {
    ce.set(file, (graph[file] ?? []).length);
    if (!ca.has(file)) ca.set(file, 0);
    for (const dep of graph[file] ?? []) {
      ca.set(dep, (ca.get(dep) ?? 0) + 1);
    }
  }
  const perFile = [];
  for (const file of new Set([...ce.keys(), ...ca.keys()])) {
    const efferent = ce.get(file) ?? 0;
    const afferent = ca.get(file) ?? 0;
    const total = efferent + afferent;
    const instability = total === 0 ? 0 : efferent / total;
    perFile.push({
      file,
      ca: afferent,
      ce: efferent,
      total,
      instability: Number(instability.toFixed(3)),
    });
  }
  perFile.sort((a, b) => b.total - a.total);
  const highCoupling = perFile.filter((f) => f.total > HIGH_COUPLING_THRESHOLD);
  return {
    highCouplingViolations: highCoupling.length,
    threshold: HIGH_COUPLING_THRESHOLD,
    topFiles: perFile.slice(0, 10),
    violations: highCoupling,
  };
}

function main() {
  const graph = loadMadge();
  const result = computeCoupling(graph);
  mkdirSync(resolve(ROOT, 'reports'), { recursive: true });
  writeFileSync(OUT, JSON.stringify(result, null, 2));
  console.log(
    `coupling: ${String(result.highCouplingViolations)} files exceed Ca+Ce > ${String(HIGH_COUPLING_THRESHOLD)}`,
  );
}

main();
