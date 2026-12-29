// Run from any directory. Negative cases use disposable copies.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const runner = join(root, '..', '..', 'qa', 'run-all.mjs');
const env = { ...process.env };
for (const key of ['QA_CONFIG', 'QA_SITE_DIR', 'SITE_ORIGIN']) delete env[key];

function run(cwd, file, args, expected) {
  const child = spawnSync(process.execPath, [file, ...args], {
    cwd, env, encoding: 'utf8', timeout: 30000,
  });
  if (child.error) throw child.error;
  assert.equal(child.status, expected, child.stdout + child.stderr);
  return child.stdout;
}

function summary(cwd, exitCode, ...flags) {
  const result = JSON.parse(run(cwd, runner, ['--summary-json', ...flags], exitCode));
  assert.equal(result.exitCode, exitCode);
  assert.equal(result.reportOnly, flags.includes('--no-fail'));
  return result;
}

run(root, join(root, 'build.mjs'), ['--check'], 0);
const clean = summary(root, 0);
assert.equal(clean.status, 'PASS');
assert.equal(clean.checks.length, 6);
assert.ok(clean.checks.every(check => check.status === 'PASS'));
console.log('1 / 3   完整样站 · Healthy site   6 PASS   exit 0');
console.log(clean.checks.map(check => '  ✓ ' + check.name).join('\n'));

const scratch = mkdtempSync(join(tmpdir(), 'Fieldfold QA '));
try {
  for (const item of ['site', 'i18n', 'qa.config.json']) {
    cpSync(join(root, item), join(scratch, item), { recursive: true, errorOnExist: true, force: false });
  }
  const target = join(scratch, 'site', 'zh', 'index.html');
  const original = readFileSync(target, 'utf8');
  const link = 'hreflang="en" href="https://fieldfold.example/"';
  assert.ok(original.includes(link), 'Expected a link to the English page');
  writeFileSync(target, original.replace(link, link.replace('example/', 'example/wrong/')));
  const broken = run(scratch, runner, [], 1);
  const diagnostic = broken.split('\n').find(line => line.includes('zh/index.html: hreflang-wrong-target'));
  assert.ok(diagnostic, broken);
  const advisory = summary(scratch, 0, '--no-fail');
  assert.equal(advisory.status, 'FAIL');
  assert.equal(advisory.checks.find(check => check.name === 'hreflang').status, 'FAIL');
  console.log('\n2 / 3   语言链接错位 · Wrong alternate   DETECTED   exit 1');
  console.log(diagnostic.trim());
  console.log('  --no-fail retains FAIL in the report while exiting 0.');

  const missing = summary(mkdtempSync(join(scratch, 'missing-build-')), 2);
  assert.equal(missing.status, 'SKIPPED');
  assert.equal(missing.checks.length, 6);
  assert.ok(missing.checks.every(check => check.status === 'SKIPPED'));
  console.log('\n3 / 3   缺少构建目录 · Missing build   SKIPPED   exit 2');
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
console.log('\n三项预期均已核对。Original site unchanged. No deployment.');
