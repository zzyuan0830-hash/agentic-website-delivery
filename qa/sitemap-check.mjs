#!/usr/bin/env node
// Generic sitemap check: valid XML structure (urlset, one loc per url, YYYY-MM-DD lastmod,
// well-formed xhtml:link alternates), absolute URLs on the configured origin, no duplicates,
// no DTD/entity declarations, and every listed URL maps to a built HTML file.
//
//   node qa/sitemap-check.mjs [--site=dist] [--config=qa.config.json] [--no-fail]
//
// Node standard library only. No network access.
import fs from 'node:fs';
import path from 'node:path';
import { loadConfig, walk, locate, urlFor, attr, decode } from './lib/qa-config.mjs';

const cfg = loadConfig();
const file = path.join(cfg.siteDir, cfg.sitemap);
const issues = [];
if (!fs.existsSync(file)) {
  console.error(`sitemap not found: ${file}`);
  process.exit(2);
}
const xml = fs.readFileSync(file, 'utf8');
if (/<!\s*(DOCTYPE|ENTITY)\b/i.test(xml)) issues.push('DTD and entity declarations are not allowed');
const open = (xml.match(/<url>/gi) || []).length + (xml.match(/<url\s[^>]*>/gi) || []).length;
const close = (xml.match(/<\/url>/gi) || []).length;
if (open !== close) issues.push(`unbalanced <url> tags: ${open} open, ${close} close`);
if (!/<urlset\b[^>]*xmlns=["']http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9["']/i.test(xml)) issues.push('root urlset with the sitemap namespace is missing');

const pageUrls = new Set();
for (const f of walk(cfg.siteDir)) {
  if (!f.endsWith('.html')) continue;
  const rel = path.relative(cfg.siteDir, f).split(path.sep).join('/');
  const { locale, route } = locate(rel, cfg);
  pageUrls.add(urlFor(cfg, locale, route));
  if (rel === '404.html') pageUrls.add(cfg.siteOrigin + '/404.html');
}

const seen = new Set();
let count = 0;
for (const m of xml.matchAll(/<url\b[^>]*>([\s\S]*?)<\/url>/gi)) {
  count++;
  const body = m[1];
  const locs = [...body.matchAll(/<loc>\s*([^<]*?)\s*<\/loc>/gi)].map(x => decode(x[1]));
  const label = `url entry ${count}`;
  if (locs.length !== 1 || !locs[0]) { issues.push(`${label}: exactly one nonempty loc is required`); continue; }
  const loc = locs[0];
  if (!/^https?:\/\//i.test(loc)) issues.push(`${label}: loc must be absolute: ${loc}`);
  else if (!loc.startsWith(cfg.siteOrigin + '/') && loc !== cfg.siteOrigin) issues.push(`${label}: loc is not on ${cfg.siteOrigin}: ${loc}`);
  if (seen.has(loc)) issues.push(`${label}: duplicate loc ${loc}`);
  seen.add(loc);
  const lastmods = [...body.matchAll(/<lastmod>\s*([^<]*?)\s*<\/lastmod>/gi)].map(x => x[1]);
  if (lastmods.length > 1) issues.push(`${label}: more than one lastmod`);
  if (lastmods.length === 1 && !/^\d{4}-\d{2}-\d{2}$/.test(lastmods[0])) issues.push(`${label}: lastmod must be YYYY-MM-DD`);
  for (const [tag] of body.matchAll(/<xhtml:link\b[^>]*>/gi)) {
    if (attr(tag, 'rel') !== 'alternate' || !attr(tag, 'hreflang') || !attr(tag, 'href')) issues.push(`${label}: xhtml:link needs rel="alternate", hreflang and href`);
  }
  if (pageUrls.size && !pageUrls.has(loc)) issues.push(`${label}: no built HTML page for ${loc}`);
}
if (!count) issues.push('sitemap has no url entries');

console.log(`sitemap: ${count} entries, ${issues.length} issues.`);
for (const i of issues) console.log('  ' + i);
if (issues.length && !process.argv.includes('--no-fail')) process.exitCode = 1;
