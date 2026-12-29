#!/usr/bin/env node
// Multilingual Site SEO & GEO Release Gate
//
//   node gate/release-gate.mjs [--site=dist] [--config=qa.config.json] [--summary-json]
//   node gate/release-gate.mjs --live https://example.com [--timeout=15000]
//
// Offline mode needs no network. Missing builds or required files fail closed.
import { loadConfig, argValue } from '../qa/lib/qa-config.mjs';
import { runOfflineGate } from './lib/offline.mjs';
import { runLiveProbe } from './lib/live.mjs';

const CHECKS = ['inputs', 'hreflang', 'canonical', 'sitemap', 'translation', 'jsonld'];

function flag(name) {
  return process.argv.includes('--' + name);
}

function liveTarget() {
  const inline = argValue('live');
  if (inline) return inline;
  const index = process.argv.indexOf('--live');
  if (index >= 0) return process.argv[index + 1];
  return '';
}

function summarize(offline, live) {
  const checks = CHECKS.map(name => ({
    name,
    status: offline.checks[name].length ? 'FAIL' : 'PASS',
    issues: offline.checks[name].length,
  }));
  if (offline.checks.inputs.length) {
    for (const check of checks) {
      if (check.name !== 'inputs') check.status = 'FAIL';
    }
  }
  let status = checks.some(check => check.status === 'FAIL') ? 'FAIL' : 'PASS';
  if (live && live.errors.length) status = 'FAIL';
  return {
    status,
    exitCode: status === 'PASS' ? 0 : 1,
    mode: live ? 'offline+live' : 'offline',
    pages: offline.pages,
    checks,
    issues: offline.issues,
    live: live || null,
  };
}

function printHuman(summary) {
  console.log(`SEO/GEO release gate: ${summary.status} (${summary.mode})`);
  console.log(`Pages scanned: ${summary.pages}`);
  for (const check of summary.checks) {
    console.log(`  ${check.status.padEnd(4)} ${check.name}${check.issues ? ` (${check.issues})` : ''}`);
  }
  for (const item of summary.issues) {
    console.log(`  - ${item.check} ${item.page}: ${item.code}${item.detail ? ' : ' + item.detail : ''}`);
  }
  if (summary.live) {
    console.log('\nLive report (policy vs HTTP are independent)');
    console.log(`  robots.txt HTTP ${summary.live.robotsPolicy.status ?? 'unavailable'}`);
    for (const crawler of summary.live.robotsPolicy.crawlers) {
      console.log(`  policy  ${crawler.crawler.padEnd(18)} ${crawler.allowed ? 'allow' : 'disallow'}  group=${crawler.matchedGroup || 'none'}`);
    }
    for (const page of summary.live.http.pages) {
      console.log(`  http    browser            ${page.status}  ${page.url}`);
    }
    for (const probe of summary.live.uaProbes) {
      const status = probe.error ? probe.error : `${probe.status}${probe.challenged ? ' challenge' : ''}`;
      console.log(`  probe   ${probe.crawler.padEnd(18)} ${status}`);
    }
    for (const item of summary.live.distinctions) {
      console.log(`  note    ${item.crawler}: ${item.note}`);
    }
    for (const error of summary.live.errors) console.log(`  live-error ${error}`);
  }
}

async function main() {
  if (flag('help') || process.argv.includes('-h')) {
    console.log(`Usage: node gate/release-gate.mjs [--site=DIR] [--config=FILE] [--summary-json] [--live BASE_URL]
Offline checks fail closed when the build directory, HTML pages, sitemap.xml or robots.txt are missing.
--live fetches robots.txt, origin headers and simulated AI crawler responses. It does not prove vendor identity.`);
    return;
  }

  let cfg;
  try {
    cfg = loadConfig();
  } catch (error) {
    const summary = {
      status: 'FAIL',
      exitCode: 1,
      mode: 'offline',
      pages: 0,
      checks: CHECKS.map(name => ({ name, status: 'FAIL', issues: 1 })),
      issues: [{ check: 'inputs', page: 'config', code: 'config-invalid', detail: error.message }],
      live: null,
    };
    if (flag('summary-json')) console.log(JSON.stringify(summary, null, 2));
    else {
      console.error(error.message);
      printHuman(summary);
    }
    process.exitCode = 1;
    return;
  }

  const offline = runOfflineGate(cfg);
  let live = null;
  const target = liveTarget();
  if (target) {
    if (!/^https?:\/\//i.test(target)) {
      live = {
        baseUrl: target,
        robotsPolicy: { crawlers: [] },
        http: { pages: [] },
        uaProbes: [],
        distinctions: [],
        notes: [],
        errors: ['--live requires an absolute http(s) base URL'],
      };
    } else {
      const timeoutFlag = process.argv.indexOf('--timeout');
      const timeoutMs = Number(argValue('timeout') || (timeoutFlag >= 0 ? process.argv[timeoutFlag + 1] : 15000) || 15000);
      live = await runLiveProbe({
        baseUrl: target,
        timeoutMs: Number.isFinite(timeoutMs) ? timeoutMs : 15000,
      });
    }
  }

  const summary = summarize(offline, live);
  if (flag('summary-json')) console.log(JSON.stringify(summary, null, 2));
  else printHuman(summary);
  process.exitCode = summary.exitCode;
}

await main();
