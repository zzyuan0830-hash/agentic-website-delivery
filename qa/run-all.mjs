#!/usr/bin/env node
// node qa/run-all.mjs [--config=qa.config.json] [--summary-json] [--no-fail]
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const summaryJson = args.includes('--summary-json');
const reportOnly = args.includes('--no-fail');
// Let each child report its real verdict even when the caller wants exit 0.
const passthrough = args.filter(arg => arg !== '--no-fail' && arg !== '--summary-json');
const required = ['hreflang', 'sitemap', 'jsonld', 'seo-basics'];
const optional = ['i18n-consistency', 'minify'];
const checks = [...required, ...optional].map(name => {
  const script = path.join(here, name + '-check.mjs');
  // Stream human diagnostics without a buffer limit. The JSON summary only
  // includes stable check names and statuses, never paths or page content.
  const output = summaryJson ? 'ignore' : 'inherit';
  const result = spawnSync(process.execPath, [script, ...passthrough], {
    stdio: ['ignore', output, output],
  });
  if (result.error || result.signal) {
    if (!summaryJson) console.error(name, result.error?.message || result.signal);
    return { name, status: 'FAIL' };
  }
  const status = result.status === 0 ? 'PASS' : result.status === 2 ? 'SKIPPED' : 'FAIL';
  return { name, status };
});

let status = 'PASS';
if (checks.some(check => check.status === 'FAIL')) status = 'FAIL';
else if (checks.some(check => required.includes(check.name) && check.status === 'SKIPPED')) status = 'SKIPPED';
const exitCode = reportOnly ? 0 : { PASS: 0, FAIL: 1, SKIPPED: 2 }[status];

if (summaryJson) {
  console.log(JSON.stringify({ status, reportOnly, exitCode, checks }));
} else {
  console.log('\nSummary');
  for (const check of checks) console.log(`  ${check.status.padEnd(7)} ${check.name}-check.mjs`);
  console.log(`Overall: ${status}${reportOnly ? ' (report only)' : ''}`);
}
process.exitCode = exitCode;
