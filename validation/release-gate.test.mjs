import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { parseRobots, policyForCrawler, summarizePolicies } from '../gate/lib/robots.mjs';
import { runLiveProbe } from '../gate/lib/live.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const gate = path.join(root, 'gate', 'release-gate.mjs');
const fixtures = path.join(root, 'gate', 'fixtures');

function runGate(cwd, args = []) {
  const env = { ...process.env };
  for (const key of ['QA_CONFIG', 'QA_SITE_DIR', 'SITE_ORIGIN']) delete env[key];
  const result = spawnSync(process.execPath, [gate, ...args], {
    cwd,
    env,
    encoding: 'utf8',
    timeout: 20000,
  });
  if (result.error) throw result.error;
  return { code: result.status, text: result.stdout + result.stderr, stdout: result.stdout };
}

function summary(cwd, expected, ...args) {
  const result = runGate(cwd, ['--summary-json', ...args]);
  assert.equal(result.code, expected, result.text);
  return JSON.parse(result.stdout);
}

function runGateAsync(cwd, args = []) {
  const env = { ...process.env };
  for (const key of ['QA_CONFIG', 'QA_SITE_DIR', 'SITE_ORIGIN']) delete env[key];
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [gate, ...args], { cwd, env });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      reject(new Error('gate timed out\n' + stdout + stderr));
    }, 20000);
    child.stdout.on('data', chunk => { stdout += chunk; });
    child.stderr.on('data', chunk => { stderr += chunk; });
    child.on('error', error => {
      clearTimeout(timer);
      reject(error);
    });
    child.on('close', code => {
      clearTimeout(timer);
      resolve({ code, stdout, text: stdout + stderr });
    });
  });
}

test('the passing multilingual fixture clears the offline release gate', () => {
  const report = summary(path.join(fixtures, 'passing'), 0);
  assert.equal(report.status, 'PASS');
  assert.equal(report.mode, 'offline');
  assert.equal(report.pages, 2);
  assert.ok(report.checks.every(check => check.status === 'PASS'));
});

test('the Fieldfold bilingual build also clears the offline release gate', () => {
  const report = summary(path.join(root, 'examples', 'fieldfold'), 0);
  assert.equal(report.status, 'PASS');
  assert.equal(report.pages, 2);
});

test('broken hreflang reciprocity fails the gate', () => {
  const report = summary(path.join(fixtures, 'broken-hreflang'), 1);
  assert.equal(report.status, 'FAIL');
  assert.equal(report.checks.find(check => check.name === 'hreflang').status, 'FAIL');
  assert.ok(report.issues.some(issue => issue.code === 'hreflang-not-reciprocal' || issue.code === 'hreflang-missing-language'));
});

test('a missing build directory fails closed instead of passing', t => {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'gate-missing-'));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
  fs.writeFileSync(path.join(cwd, 'qa.config.json'), JSON.stringify({
    siteDir: './dist',
    siteOrigin: 'https://example.com',
    locales: { en: 'en', zh: 'zh-CN' },
  }));
  const report = summary(cwd, 1);
  assert.equal(report.status, 'FAIL');
  assert.equal(report.exitCode, 1);
  assert.ok(report.issues.some(issue => issue.code === 'build-directory-missing'));
  assert.ok(report.checks.every(check => check.status === 'FAIL'));
});

test('required files missing from an existing build fail closed', t => {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'gate-incomplete-'));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
  fs.mkdirSync(path.join(cwd, 'site'));
  fs.writeFileSync(path.join(cwd, 'site', 'index.html'), '<html lang="en"><head><title>x</title></head><body></body></html>');
  fs.writeFileSync(path.join(cwd, 'qa.config.json'), JSON.stringify({
    siteDir: './site',
    siteOrigin: 'https://example.com',
    locales: { en: 'en' },
  }));
  const report = summary(cwd, 1);
  assert.equal(report.status, 'FAIL');
  assert.ok(report.issues.some(issue => issue.code === 'sitemap-missing'));
  assert.ok(report.issues.some(issue => issue.code === 'robots-missing'));
});

test('invalid JSON-LD fails the gate', () => {
  const report = summary(path.join(fixtures, 'invalid-jsonld'), 1);
  assert.equal(report.status, 'FAIL');
  assert.equal(report.checks.find(check => check.name === 'jsonld').status, 'FAIL');
  assert.ok(report.issues.some(issue => issue.code === 'jsonld-invalid-json' || issue.code === 'jsonld-missing-context'));
});

test('canonical conflicts across locales fail the gate', t => {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'gate-canon-'));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
  fs.cpSync(path.join(fixtures, 'passing'), cwd, { recursive: true });
  const zh = path.join(cwd, 'site', 'zh', 'index.html');
  fs.writeFileSync(zh, fs.readFileSync(zh, 'utf8').replace('https://example.com/zh/', 'https://example.com/'));
  const report = summary(cwd, 1);
  assert.equal(report.checks.find(check => check.name === 'canonical').status, 'FAIL');
  assert.ok(report.issues.some(issue => issue.code === 'canonical-not-self' || issue.code === 'canonical-conflict' || issue.code === 'canonical-points-to-other-locale'));
});

test('untranslated locale pairs fail the translation sanity check', t => {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'gate-i18n-'));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
  fs.cpSync(path.join(fixtures, 'passing'), cwd, { recursive: true });
  const en = fs.readFileSync(path.join(cwd, 'site', 'index.html'), 'utf8');
  fs.writeFileSync(
    path.join(cwd, 'site', 'zh', 'index.html'),
    en.replace('lang="en"', 'lang="zh-CN"').replaceAll('https://example.com/"', 'https://example.com/zh/"').replace('canonical" href="https://example.com/"', 'canonical" href="https://example.com/zh/"'),
  );
  const report = summary(cwd, 1);
  assert.equal(report.checks.find(check => check.name === 'translation').status, 'FAIL');
});

test('robots.txt parser records crawler policy independently of HTTP', () => {
  const parsed = parseRobots(`
User-agent: *
Allow: /

User-agent: GPTBot
Disallow: /

User-agent: ClaudeBot
Disallow: /
`);
  const gpt = policyForCrawler(parsed, 'GPTBot', '/');
  const search = policyForCrawler(parsed, 'OAI-SearchBot', '/');
  assert.equal(gpt.allowed, false);
  assert.equal(gpt.matchedGroup, 'GPTBot');
  assert.equal(search.allowed, true);
  const names = summarizePolicies(parsed).map(item => item.crawler);
  for (const required of ['GPTBot', 'OAI-SearchBot', 'ClaudeBot', 'PerplexityBot', 'Google-Extended']) {
    assert.ok(names.includes(required), required);
  }
});

test('live mode reports robots policy, HTTP headers and UA probes as separate records', async t => {
  const server = http.createServer((req, res) => {
    if (req.url === '/robots.txt') {
      res.writeHead(200, { 'content-type': 'text/plain', server: 'fixture-origin' });
      res.end('User-agent: *\nAllow: /\n\nUser-agent: GPTBot\nDisallow: /\n');
      return;
    }
    res.writeHead(200, {
      'content-type': 'text/html; charset=utf-8',
      server: 'fixture-origin',
      'x-robots-tag': 'index,follow',
      'cache-control': 'no-store',
    });
    res.end('<html><title>Live fixture</title></html>');
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const { port } = server.address();
  const report = await runLiveProbe({
    baseUrl: `http://127.0.0.1:${port}`,
    timeoutMs: 5000,
  });
  assert.equal(report.robotsPolicy.status, 200);
  const gptPolicy = report.robotsPolicy.crawlers.find(item => item.crawler === 'GPTBot');
  const claudePolicy = report.robotsPolicy.crawlers.find(item => item.crawler === 'ClaudeBot');
  assert.equal(gptPolicy.allowed, false);
  assert.equal(claudePolicy.allowed, true);
  assert.equal(report.http.pages[0].status, 200);
  assert.equal(report.http.pages[0].headers.server, 'fixture-origin');
  const gptProbe = report.uaProbes.find(item => item.crawler === 'GPTBot');
  const claudeProbe = report.uaProbes.find(item => item.crawler === 'ClaudeBot');
  assert.equal(gptProbe.status, 200);
  assert.equal(claudeProbe.status, 200);
  assert.ok(report.notes.some(note => /Simulated User-Agent/.test(note)));
  assert.ok(report.distinctions.some(item => item.crawler === 'GPTBot' && item.policy === 'disallow' && /HTTP 200|status 200/.test(item.http)));
});

test('live CLI keeps policy and probe results in the JSON summary', async t => {
  const server = http.createServer((req, res) => {
    if (req.url === '/robots.txt') {
      res.writeHead(200, { 'content-type': 'text/plain' });
      res.end('User-agent: *\nAllow: /\n');
      return;
    }
    res.writeHead(200, { 'content-type': 'text/html', 'cache-control': 'max-age=60' });
    res.end('<html><title>ok</title></html>');
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const { port } = server.address();
  const result = await runGateAsync(path.join(fixtures, 'passing'), [
    '--summary-json',
    '--live',
    `http://127.0.0.1:${port}`,
  ]);
  assert.equal(result.code, 0, result.text);
  const report = JSON.parse(result.stdout);
  assert.equal(report.mode, 'offline+live');
  assert.equal(report.live.robotsPolicy.status, 200);
  assert.ok(Array.isArray(report.live.robotsPolicy.crawlers));
  assert.ok(Array.isArray(report.live.http.pages));
  assert.ok(Array.isArray(report.live.uaProbes));
  assert.equal(report.live.http.pages[0].headers['cache-control'], 'max-age=60');
});
