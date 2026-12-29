#!/usr/bin/env node
// Generic hreflang / canonical audit for a built static site.
//
//   node qa/hreflang-check.mjs --site=dist --config=qa.config.json [--json=report.json] [--no-fail]
//
// Checks, for every HTML page: <html lang>, one self-referencing canonical, hreflang links that
// point to pages that exist, reciprocal hreflang links, duplicate or unknown language codes,
// optional x-default, and sitemap xhtml:link alternates when a sitemap is present.
// Assumes locale URLs use a path prefix (/zh/...) except the default locale, which has none.
// Node standard library only. No network access.
import fs from 'node:fs';
import path from 'node:path';
import { loadConfig, htmlPages, locate, urlFor, attr, decode, argValue } from './lib/qa-config.mjs';

const cfg = loadConfig();
const issues = [];
const add = (level, page, type, detail = '') => issues.push({ level, page, type, detail });

function parsePage(html) {
  const headEnd = html.search(/<\/head>/i);
  const head = headEnd >= 0 ? html.slice(0, headEnd) : html;
  const links = [...head.matchAll(/<link\b[^>]*>/gi)].map(m => m[0]);
  return {
    htmlLang: (html.match(/<html\b[^>]*\blang\s*=\s*["']([^"']+)["']/i) || [])[1] || '',
    robots: (head.match(/<meta\b[^>]*name=["']robots["'][^>]*content=["']([^"']*)["']/i) || [])[1] || '',
    canonical: links.filter(t => /\brel\s*=\s*["']canonical["']/i.test(t)).map(t => decode(attr(t, 'href'))),
    alternates: links.filter(t => /\brel\s*=\s*["']alternate["']/i.test(t) && /\bhreflang\s*=/i.test(t))
      .map(t => ({ lang: attr(t, 'hreflang'), href: decode(attr(t, 'href')) })),
  };
}

function parseSitemap(xml) {
  const entries = new Map();
  for (const m of xml.matchAll(/<url\b[^>]*>([\s\S]*?)<\/url>/gi)) {
    const body = m[1];
    const loc = (body.match(/<loc>\s*([^<\s]+)\s*<\/loc>/i) || [])[1];
    if (!loc) continue;
    entries.set(decode(loc), [...body.matchAll(/<xhtml:link\b[^>]*>/gi)].map(([t]) => ({ lang: attr(t, 'hreflang'), href: decode(attr(t, 'href')) })));
  }
  return entries;
}

const pages = new Map();
for (const { file, rel } of htmlPages(cfg)) {
  const { locale, route } = locate(rel, cfg);
  const url = urlFor(cfg, locale, route);
  pages.set(url, { rel, locale, route, ...parsePage(fs.readFileSync(file, 'utf8')) });
}

const codeToLocale = new Map(Object.entries(cfg.locales).map(([id, code]) => [String(code).toLowerCase(), id]));
const byRoute = new Map();
for (const p of pages.values()) {
  if (!byRoute.has(p.route)) byRoute.set(p.route, new Set());
  byRoute.get(p.route).add(p.locale);
}
const englishOnly = new Set(cfg.englishOnlyRoutes);

for (const [url, p] of pages) {
  const expectedLang = String(cfg.locales[p.locale]);
  if (p.htmlLang.toLowerCase() !== expectedLang.toLowerCase()) add('error', p.rel, 'html-lang-mismatch', `${p.htmlLang || '(missing)'} != ${expectedLang}`);
  const noindex = /noindex/i.test(p.robots);
  if (p.canonical.length === 0) { if (!noindex) add('error', p.rel, 'canonical-missing'); }
  else if (p.canonical.length > 1) add('error', p.rel, 'canonical-multiple', String(p.canonical.length));
  else if (p.canonical[0] !== url) add('error', p.rel, 'canonical-not-self', p.canonical[0]);

  const siblings = byRoute.get(p.route);
  const singleLanguage = siblings.size <= 1 || englishOnly.has(p.route);
  if (singleLanguage) {
    const others = p.alternates.filter(a => a.lang.toLowerCase() !== 'x-default');
    if (others.length) add('warning', p.rel, 'single-language-has-hreflang', others.map(a => a.lang).join(', '));
    continue;
  }
  if (!p.alternates.length) { add('error', p.rel, 'hreflang-missing'); continue; }
  const seen = new Set();
  const listed = new Set();
  for (const a of p.alternates) {
    const code = a.lang.toLowerCase();
    if (seen.has(code)) add('error', p.rel, 'hreflang-duplicate', a.lang);
    seen.add(code);
    if (code === 'x-default') {
      if (cfg.xDefault) {
        const want = urlFor(cfg, cfg.xDefault, p.route);
        if (a.href !== want) add('error', p.rel, 'x-default-wrong-target', `${a.href} != ${want}`);
      }
      continue;
    }
    const locale = codeToLocale.get(code);
    if (!locale) { add('error', p.rel, 'hreflang-unknown-language', a.lang); continue; }
    listed.add(locale);
    const want = urlFor(cfg, locale, p.route);
    if (a.href !== want) add('error', p.rel, 'hreflang-wrong-target', `${a.lang} -> ${a.href}`);
    const target = pages.get(a.href);
    if (!target) add('error', p.rel, 'hreflang-target-missing', `${a.lang} -> ${a.href}`);
    else if (!target.alternates.some(b => b.href === url)) add('error', p.rel, 'hreflang-not-reciprocal', `${a.lang} -> ${a.href}`);
  }
  for (const locale of siblings) {
    if (!englishOnly.has(p.route) && !listed.has(locale)) add('error', p.rel, 'hreflang-missing-language', locale);
  }
  if (cfg.xDefault && !seen.has('x-default')) add('warning', p.rel, 'x-default-missing');
}

const sitemapFile = path.join(cfg.siteDir, cfg.sitemap);
if (pages.size && fs.existsSync(sitemapFile)) {
  const sm = parseSitemap(fs.readFileSync(sitemapFile, 'utf8'));
  for (const [url, p] of pages) {
    if (/noindex/i.test(p.robots)) { if (sm.has(url)) add('warning', p.rel, 'noindex-in-sitemap'); continue; }
    if (!sm.has(url)) { add('warning', p.rel, 'page-not-in-sitemap', url); continue; }
    const alts = sm.get(url);
    if (p.alternates.length && !alts.length) add('warning', p.rel, 'sitemap-alternates-missing');
    else if (alts.length) {
      const a = new Set(p.alternates.map(x => x.lang.toLowerCase() + ' ' + x.href));
      const b = new Set(alts.map(x => x.lang.toLowerCase() + ' ' + x.href));
      if (a.size !== b.size || [...a].some(x => !b.has(x))) add('error', p.rel, 'sitemap-alternates-differ');
    }
  }
  for (const loc of sm.keys()) if (!pages.has(loc)) add('warning', cfg.sitemap, 'sitemap-url-without-page', loc);
}

const errors = issues.filter(i => i.level === 'error').length;
const warnings = issues.length - errors;
// Replace stale JSON even when this build has no eligible input.
const status = !pages.size ? 'SKIPPED' : errors ? 'FAIL' : 'PASS';
const report = { status, siteDir: cfg.siteDir, siteOrigin: cfg.siteOrigin, pages: pages.size, errors, warnings, issues };
if (!pages.size) report.reason = fs.existsSync(cfg.siteDir) ? 'no-eligible-html' : 'site-not-found';
const jsonOut = argValue('json');
if (jsonOut) fs.writeFileSync(path.resolve(jsonOut), JSON.stringify(report, null, 2) + '\n');
if (!pages.size) {
  const reason = report.reason === 'site-not-found' ? 'site directory not found' : 'no eligible HTML files to check';
  console.error(`${reason}: ${cfg.siteDir}`);
  process.exit(2);
}
console.log(`hreflang: ${pages.size} pages, ${errors} errors, ${warnings} warnings.`);
for (const i of issues) console.log(`  ${i.level.padEnd(7)} ${i.page}: ${i.type}${i.detail ? ' : ' + i.detail : ''}`);
if (errors && !process.argv.includes('--no-fail')) process.exitCode = 1;
