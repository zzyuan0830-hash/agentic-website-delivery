#!/usr/bin/env node
// Generic translation-dictionary consistency check.
// Expects flat or nested JSON dictionaries in i18nDir, one per locale (e.g. i18n/en.json, i18n/zh.json).
// For every non-source locale it reports: missing keys, extra keys, empty translations,
// placeholder mismatches ({name}, {{name}}, %s, %d), untranslated values identical to the source,
// and HTML tag mismatches.
//
//   node qa/i18n-consistency-check.mjs [--config=qa.config.json] [--strict-identical] [--no-fail]
//
// Node standard library only. No network access.
import fs from 'node:fs';
import path from 'node:path';
import { loadConfig } from './lib/qa-config.mjs';

const cfg = loadConfig();
const strictIdentical = process.argv.includes('--strict-identical');

function flatten(obj, prefix = '', out = {}) {
  for (const [k, v] of Object.entries(obj || {})) {
    const key = prefix ? prefix + '.' + k : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) flatten(v, key, out);
    else out[key] = v;
  }
  return out;
}
const placeholders = s => [...String(s).matchAll(/\{\{?\s*[\w.-]+\s*\}?\}|%[sdif]/g)].map(m => m[0].replace(/\s/g, '')).sort();
const tags = s => [...String(s).matchAll(/<\/?[a-z][a-z0-9]*\b[^>]*>/gi)].map(m => m[0].toLowerCase().replace(/\s+/g, ' ')).sort();
const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

if (!fs.existsSync(cfg.i18nDir)) {
  console.error(`i18n directory not found: ${cfg.i18nDir}`);
  process.exit(2);
}
const srcFile = path.join(cfg.i18nDir, cfg.sourceLocale + '.json');
if (!fs.existsSync(srcFile)) {
  console.error(`source dictionary not found: ${srcFile}`);
  process.exit(2);
}
const source = flatten(JSON.parse(fs.readFileSync(srcFile, 'utf8')));
const issues = [];
const notes = [];
let checked = 0;
for (const file of fs.readdirSync(cfg.i18nDir).filter(f => f.endsWith('.json')).sort()) {
  const locale = file.replace(/\.json$/, '');
  if (locale === cfg.sourceLocale) continue;
  let dict;
  try { dict = flatten(JSON.parse(fs.readFileSync(path.join(cfg.i18nDir, file), 'utf8'))); }
  catch (e) { issues.push(`${locale}: invalid JSON (${e.message})`); continue; }
  checked++;
  for (const key of Object.keys(source)) {
    if (!(key in dict)) { issues.push(`${locale}: missing key ${key}`); continue; }
    const s = source[key], t = dict[key];
    if (typeof t !== 'string' || !t.trim()) { issues.push(`${locale}: empty translation for ${key}`); continue; }
    if (typeof s === 'string') {
      if (!same(placeholders(s), placeholders(t))) issues.push(`${locale}: placeholder mismatch in ${key}`);
      if (!same(tags(s), tags(t))) issues.push(`${locale}: HTML tag mismatch in ${key}`);
      if (s.trim() === t.trim() && s.trim().length > 3 && /[a-z]{3,}/i.test(s)) {
        (strictIdentical ? issues : notes).push(`${locale}: identical to source in ${key}`);
      }
    }
  }
  for (const key of Object.keys(dict)) if (!(key in source)) issues.push(`${locale}: extra key ${key}`);
}
if (!checked && !issues.length) {
  console.error(`no translation dictionaries to compare with ${cfg.sourceLocale}`);
  process.exit(2);
}
console.log(`i18n: ${Object.keys(source).length} source keys, ${checked} locales checked, ${issues.length} issues, ${notes.length} notes.`);
for (const i of issues) console.log('  issue ' + i);
for (const n of notes) console.log('  note  ' + n);
if (issues.length && !process.argv.includes('--no-fail')) process.exitCode = 1;
