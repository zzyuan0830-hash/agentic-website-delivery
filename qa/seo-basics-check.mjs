#!/usr/bin/env node
// Generic on-page SEO basics for a built static site: non-empty <title> (unique across pages of
// the same language), required meta tags (default: description), exactly one <h1>, img alt
// attributes, html lang, robots.txt and sitemap presence, and optional Open Graph tags.
//
//   node qa/seo-basics-check.mjs [--site=dist] [--config=qa.config.json] [--no-fail]
//
// Node standard library only. No network access.
import fs from 'node:fs';
import path from 'node:path';
import { loadConfig, walk, locate, attr } from './lib/qa-config.mjs';

const cfg = loadConfig();
const issues = [];
const add = (level, page, msg) => issues.push({ level, page, msg });
if (!fs.existsSync(cfg.siteDir)) { console.error(`site directory not found: ${cfg.siteDir}`); process.exit(2); }
const ignore = new Set(cfg.ignoreFiles);
const titles = new Map();
let pages = 0;
for (const file of walk(cfg.siteDir).sort()) {
  if (!file.endsWith('.html')) continue;
  const rel = path.relative(cfg.siteDir, file).split(path.sep).join('/');
  if (ignore.has(rel) || ignore.has(path.basename(rel))) continue;
  pages++;
  const html = fs.readFileSync(file, 'utf8');
  const { locale } = locate(rel, cfg);
  const title = ((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '').trim();
  if (!title) add('error', rel, 'missing or empty <title>');
  else {
    const key = locale + '|' + title;
    if (titles.has(key)) add('warning', rel, `duplicate title also used by ${titles.get(key)}`);
    else titles.set(key, rel);
  }
  if (!/<html\b[^>]*\blang\s*=/i.test(html)) add('error', rel, 'missing <html lang>');
  for (const name of cfg.requiredMeta) {
    const re = new RegExp(`<meta\\b[^>]*name=["']${name}["'][^>]*>`, 'i');
    const tag = (html.match(re) || [])[0];
    if (!tag || !attr(tag, 'content').trim()) add('error', rel, `missing meta ${name}`);
  }
  const h1 = (html.match(/<h1\b/gi) || []).length;
  if (h1 === 0) add('warning', rel, 'no <h1>');
  if (h1 > 1) add('warning', rel, `${h1} <h1> elements`);
  for (const [tag] of html.matchAll(/<img\b[^>]*>/gi)) {
    if (!/\balt\s*=/i.test(tag)) add('error', rel, `img without alt: ${tag.slice(0, 80)}`);
  }
  if (cfg.checkOpenGraph) {
    for (const prop of ['og:title', 'og:description']) {
      if (!new RegExp(`<meta\\b[^>]*property=["']${prop}["']`, 'i').test(html)) add('warning', rel, `missing ${prop}`);
    }
  }
}
if (!pages) add('error', cfg.siteDir, 'no HTML pages found');
if (!fs.existsSync(path.join(cfg.siteDir, 'robots.txt'))) add('warning', 'robots.txt', 'robots.txt not found');
if (!fs.existsSync(path.join(cfg.siteDir, cfg.sitemap))) add('error', cfg.sitemap, 'sitemap not found');
const errors = issues.filter(i => i.level === 'error').length;
console.log(`seo basics: ${pages} pages, ${errors} errors, ${issues.length - errors} warnings.`);
for (const i of issues) console.log(`  ${i.level.padEnd(7)} ${i.page}: ${i.msg}`);
if (errors && !process.argv.includes('--no-fail')) process.exitCode = 1;
