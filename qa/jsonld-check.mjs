#!/usr/bin/env node
// Generic JSON-LD check: every <script type="application/ld+json"> in the built HTML must be
// valid JSON, have @context and @type, and must not contain placeholder values.
//
//   node qa/jsonld-check.mjs [--site=dist] [--config=qa.config.json] [--no-fail]
//
// Node standard library only. No network access.
import fs from 'node:fs';
import { loadConfig, htmlPages } from './lib/qa-config.mjs';

const cfg = loadConfig();
const issues = [];
let blocks = 0, scanned = 0, pages = 0;
const PLACEHOLDER = /\b(TODO|TBD|lorem ipsum|example\.invalid|\{\{[^}]+\}\}|\[FILL[^\]]*\])\b/i;

function nodes(doc) {
  if (Array.isArray(doc)) return doc.flatMap(nodes);
  if (doc && typeof doc === 'object' && Array.isArray(doc['@graph'])) return doc['@graph'];
  return [doc];
}

for (const { file, rel } of htmlPages(cfg)) {
  scanned++;
  const html = fs.readFileSync(file, 'utf8');
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
    .filter(([, attrs]) => /\btype\s*=\s*["']application\/ld\+json["']/i.test(attrs));
  if (scripts.length) pages++;
  scripts.forEach(([, , body], idx) => {
    blocks++;
    const label = `${rel} JSON-LD #${idx + 1}`;
    let doc;
    try { doc = JSON.parse(body); } catch (e) { issues.push(`${label}: invalid JSON (${e.message})`); return; }
    const top = Array.isArray(doc) ? doc : [doc];
    if (!top.every(d => d && typeof d === 'object' && d['@context'])) issues.push(`${label}: missing @context`);
    for (const n of nodes(doc)) {
      if (!n || typeof n !== 'object' || !n['@type']) issues.push(`${label}: a node has no @type`);
    }
    if (PLACEHOLDER.test(body)) issues.push(`${label}: contains a placeholder value`);
  });
}
if (!scanned) {
  console.error(`no eligible HTML files to check in ${cfg.siteDir}`);
  process.exit(2);
}
console.log(`jsonld: ${blocks} blocks on ${pages} pages, ${issues.length} issues. Scanned ${scanned} HTML files.`);
for (const i of issues) console.log('  ' + i);
if (issues.length && !process.argv.includes('--no-fail')) process.exitCode = 1;
