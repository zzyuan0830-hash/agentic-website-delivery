import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const source = fileURLToPath(new URL('../examples/fieldfold/', import.meta.url));

function sandbox(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'Fieldfold 样站 '));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  return cwd;
}

function run(cwd, file, expected, ...args) {
  const result = spawnSync(process.execPath, [file, ...args], {
    cwd, encoding: 'utf8', timeout: 60000,
    env: { ...process.env, QA_CONFIG: 'missing.json', QA_SITE_DIR: 'elsewhere', SITE_ORIGIN: 'https://other.example' },
  });
  if (result.error) throw result.error;
  assert.equal(result.status, expected, result.stdout + result.stderr);
  return result.stdout + result.stderr;
}

test('the demo uses its own inputs even from another project', t => {
  const cwd = sandbox(t);
  const report = run(cwd, join(source, 'demo.mjs'), 0);
  assert.match(report, /6 PASS/);
  assert.match(report, /hreflang-wrong-target/);
  assert.match(report, /SKIPPED\s+exit 2/);
  run(cwd, join(source, 'build.mjs'), 0, '--check');
});

test('an edited dictionary needs a rebuild and renders as text in HTML and JSON-LD', t => {
  const cwd = sandbox(t);
  const root = join(cwd, 'example');
  for (const name of ['build.mjs', 'qa.config.json', 'i18n', 'src', 'site']) {
    cpSync(join(source, name), join(root, name), { recursive: true });
  }
  const build = join(root, 'build.mjs');
  const dictionary = join(root, 'i18n', 'en.json');
  const page = join(root, 'site', 'index.html');
  const original = readFileSync(page, 'utf8');
  const en = JSON.parse(readFileSync(dictionary, 'utf8'));
  en.title = 'Ink & paper </script> "A6"';
  writeFileSync(dictionary, JSON.stringify(en));

  assert.match(run(cwd, build, 1, '--check'), /Stale site\/index.html/);
  assert.equal(readFileSync(page, 'utf8'), original);
  run(cwd, build, 0);
  run(cwd, build, 0, '--check');
  const html = readFileSync(page, 'utf8');
  assert.ok(html.includes('<title>Ink &amp; paper &lt;/script&gt; &quot;A6&quot;</title>'));
  const [, data] = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.equal(JSON.parse(data).name, en.title);
});
