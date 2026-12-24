#!/usr/bin/env node
// Generic asset check: JS and CSS under assetsDir should be minified for production.
// Flags CSS block comments (except /*! license banners), JS line comments at line start,
// and files whose non-empty lines are mostly indented (a sign of unminified sources).
//
//   node qa/minify-check.mjs [--config=qa.config.json] [--no-fail]
//
// Node standard library only. No network access.
import fs from 'node:fs';
import path from 'node:path';
import { loadConfig, walk } from './lib/qa-config.mjs';

const cfg = loadConfig();
if (!fs.existsSync(cfg.assetsDir)) {
  console.error(`assets directory not found: ${cfg.assetsDir}`);
  process.exit(2);
}
const issues = [];
let files = 0, bytes = 0;
for (const file of walk(cfg.assetsDir).sort()) {
  const ext = path.extname(file).toLowerCase();
  if (ext !== '.js' && ext !== '.css' && ext !== '.mjs') continue;
  if (/\.min\.(js|css|mjs)$/.test(file) === false && /\/vendor\//.test(file)) continue;
  const rel = path.relative(cfg.assetsDir, file).split(path.sep).join('/');
  const text = fs.readFileSync(file, 'utf8');
  files++;
  bytes += Buffer.byteLength(text);
  if (ext === '.css' && /\/\*[^*!]/.test(text)) issues.push(`${rel}: CSS still has a comment`);
  if (ext !== '.css' && /^\s*\/\//m.test(text)) issues.push(`${rel}: JS still has a line comment`);
  const lines = text.split('\n').filter(l => l.trim());
  const indented = lines.filter(l => /^(\t| {2,})\S/.test(l)).length;
  if (lines.length > 5 && indented / lines.length > 0.5) issues.push(`${rel}: most lines are indented; looks unminified`);
}
if (!files) issues.push('no JS or CSS files found in assetsDir');
console.log(`minify: ${files} JS/CSS files, ${bytes} bytes, ${issues.length} issues.`);
for (const i of issues) console.log('  ' + i);
if (issues.length && !process.argv.includes('--no-fail')) process.exitCode = 1;
