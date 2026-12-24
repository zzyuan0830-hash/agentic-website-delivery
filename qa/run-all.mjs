#!/usr/bin/env node
// Runs every QA check in this folder and prints a summary. Checks whose inputs are missing
// (for example no i18n directory) are reported as SKIPPED, not passed.
//
//   node qa/run-all.mjs [--config=qa.config.json]
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const checks = ['hreflang-check.mjs', 'sitemap-check.mjs', 'jsonld-check.mjs', 'seo-basics-check.mjs', 'i18n-consistency-check.mjs', 'minify-check.mjs'];
const passthrough = process.argv.slice(2);
const results = [];
for (const c of checks) {
  const r = spawnSync(process.execPath, [path.join(here, c), ...passthrough], { encoding: 'utf8' });
  process.stdout.write(r.stdout || '');
  process.stderr.write(r.stderr || '');
  results.push([c, r.status === 0 ? 'PASS' : r.status === 2 ? 'SKIPPED' : 'FAIL']);
}
console.log('\nSummary');
for (const [c, s] of results) console.log(`  ${s.padEnd(7)} ${c}`);
process.exitCode = results.some(([, s]) => s === 'FAIL') ? 1 : 0;
