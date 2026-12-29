import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

function fixture(t, overrides = {}) {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'site QA '));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
  const env = { ...process.env };
  for (const key of ['QA_CONFIG', 'QA_SITE_DIR', 'SITE_ORIGIN']) delete env[key];
  Object.assign(env, overrides);
  function run(script, ...args) {
    const file = fileURLToPath(new URL('../qa/' + script + '.mjs', import.meta.url));
    const result = spawnSync(process.execPath, [file, ...args], { cwd, env, encoding: 'utf8', timeout: 15000 });
    if (result.error) throw result.error;
    return { code: result.status, text: result.stdout + result.stderr };
  }
  function write(name, value) {
    const file = path.join(cwd, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, value);
  }
  const readJson = name => JSON.parse(fs.readFileSync(path.join(cwd, name), 'utf8'));
  return { run, write, readJson };
}

const sitemap = '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://example.com/</loc></url></urlset>';

test('a missing build cannot pass, even when an independent dictionary check can run', t => {
  const { run, write } = fixture(t);
  write('i18n/en.json', '{"name":"Notebook"}');
  write('i18n/zh.json', '{"name":"笔记本"}');
  assert.equal(run('jsonld-check').code, 2);
  const report = run('run-all');
  assert.equal(report.code, 2, report.text);
  assert.match(report.text, /SKIPPED\s+jsonld-check/);
  assert.match(report.text, /PASS\s+i18n-consistency-check/);
  const audit = run('run-all', '--summary-json', '--no-fail');
  assert.equal(audit.code, 0);
  const summary = JSON.parse(audit.text);
  assert.equal(summary.status, 'SKIPPED');
  assert.equal(summary.reportOnly, true);
  assert.equal(summary.exitCode, 0);
  assert.equal(summary.checks.length, 6);
  assert.equal(summary.checks.find(c => c.name === 'i18n-consistency').status, 'PASS');
  assert.equal(summary.checks.find(c => c.name === 'seo-basics').status, 'SKIPPED');
});

test('an existing output folder with no HTML cannot produce a passing page check', t => {
  const { run, write } = fixture(t);
  write('dist/robots.txt', 'User-agent: *');
  write('dist/sitemap.xml', sitemap);
  assert.equal(run('jsonld-check').code, 2);
  assert.equal(run('hreflang-check').code, 2);
  const report = run('run-all');
  assert.equal(report.code, 1, report.text);
  assert.match(report.text, /FAIL\s+seo-basics-check/);
  assert.match(report.text, /no HTML pages found/);
  assert.doesNotMatch(report.text, /sitemap not found/);
});

test('the detailed hreflang report replaces a previous pass on missing or empty input', t => {
  const { run, write, readJson } = fixture(t);
  const check = () => run('hreflang-check', '--json=local.json');
  for (const missing of [true, false]) {
    if (!missing) write('dist/robots.txt', 'User-agent: *');
    write('local.json', '{"status":"PASS","pages":1}');
    assert.equal(check().code, 2);
    const report = readJson('local.json');
    assert.equal(report.status, 'SKIPPED');
    assert.equal(report.pages, 0);
    assert.equal(report.reason, missing ? 'site-not-found' : 'no-eligible-html');
  }
  write('dist/index.html', '<html lang="en"><head></head></html>');
  assert.equal(check().code, 1);
  assert.equal(readJson('local.json').status, 'FAIL');
  write('dist/index.html', '<html lang="en"><head><link rel="canonical" href="https://example.com/"></head></html>');
  assert.equal(check().code, 0);
  assert.equal(readJson('local.json').status, 'PASS');
});

test('HTML without structured data is valid and optional inputs may be absent', t => {
  const { run, write } = fixture(t);
  write('dist/index.html', '<html lang="en"><head><title>Paper</title><meta name="description" content="A page"><link rel="canonical" href="https://example.com/"></head><body><h1>Paper</h1></body></html>');
  write('dist/sitemap.xml', sitemap);
  const report = run('run-all');
  assert.equal(report.code, 0, report.text);
  assert.match(report.text, /PASS\s+jsonld-check/);
  assert.match(report.text, /SKIPPED\s+i18n-consistency-check/);
  assert.match(report.text, /SKIPPED\s+minify-check/);
});

test('report-only mode retains failures in the summary without failing the caller', t => {
  const { run, write } = fixture(t);
  write('dist/index.html', '<html lang="en"><script type="application/ld+json">{</script></html>');
  assert.equal(run('jsonld-check').code, 1);
  const report = run('run-all', '--no-fail');
  assert.equal(report.code, 0, report.text);
  assert.match(report.text, /FAIL\s+jsonld-check/);
  assert.match(report.text, /FAIL\s+seo-basics-check/);
  const summary = JSON.parse(run('run-all', '--summary-json', '--no-fail').text);
  assert.equal(summary.status, 'FAIL');
  assert.equal(summary.checks.find(c => c.name === 'jsonld').status, 'FAIL');
  assert.equal(summary.exitCode, 0);
});

test('ignored pages cannot turn an empty build into a JSON-LD pass', t => {
  const { run, write } = fixture(t);
  write('dist/404.html', '<html lang="en"><h1>Missing</h1></html>');
  assert.equal(run('jsonld-check').code, 2);
  assert.equal(run('hreflang-check').code, 2);
  const report = run('run-all', '--summary-json');
  assert.equal(report.code, 1, report.text);
  assert.equal(JSON.parse(report.text).status, 'FAIL');
  write('qa.config.json', '{"ignoreFiles":[]}');
  assert.equal(run('jsonld-check').code, 0);
});

test('dictionary checks need a comparison locale and surface invalid inputs', t => {
  const { run, write } = fixture(t);
  write('i18n/en.json', '{"name":"Notebook"}');
  assert.equal(run('i18n-consistency-check').code, 2);
  write('i18n/zh.json', '{');
  assert.equal(run('i18n-consistency-check').code, 1);
  const report = run('run-all', '--summary-json');
  assert.equal(report.code, 1, 'a failed dictionary beats a missing build');
  assert.equal(JSON.parse(report.text).status, 'FAIL');
});

test('a sitemap cannot pass by itself when none of its pages exist', t => {
  const { run, write } = fixture(t);
  write('dist/sitemap.xml', sitemap);
  const report = run('sitemap-check');
  assert.equal(report.code, 1, report.text);
  assert.match(report.text, /no built HTML page/);
});

// Give each candidate root a distinguishable stylesheet. A wrong root must fail
// the assertion even if the directory exists and has the expected file count.
for (const { name, config, env, args, expected } of [
  {
    name: '--site moves the default asset check away from the configured site',
    config: { siteDir: 'old site' }, args: ['--site=cli site'], expected: 'cli',
  },
  {
    name: 'QA_SITE_DIR also replaces the implicit dist root for assets',
    env: { QA_SITE_DIR: 'env site' }, expected: 'env',
  },
  {
    name: 'QA_SITE_DIR wins over --site and siteDir',
    config: { siteDir: 'old site' }, env: { QA_SITE_DIR: 'env site' },
    args: ['--site=cli site'], expected: 'env',
  },
  {
    name: 'an explicit assetsDir stays relative to the working directory',
    config: { siteDir: 'old site', assetsDir: 'shared assets' },
    env: { QA_SITE_DIR: 'env site' }, args: ['--site=cli site'], expected: 'shared',
  },
]) {
  test(name, t => {
    const { run, write } = fixture(t, env);
    write('qa.config.json', JSON.stringify(config ?? {}));
    const directories = {
      dist: 'dist/assets', old: 'old site/assets', env: 'env site/assets',
      cli: 'cli site/assets', shared: 'shared assets',
    };
    for (const [id, dir] of Object.entries(directories)) {
      write(dir + '/' + id + '.css', (expected === id ? '/* unminified */' : '') + 'a{color:red}');
    }
    const report = run('minify-check', ...(args ?? []));
    assert.equal(report.code, 1, report.text);
    assert.ok(report.text.includes(expected + '.css: CSS still has a comment'), report.text);
  });
}
