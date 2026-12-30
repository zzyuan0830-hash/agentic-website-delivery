// Offline multilingual SEO/GEO checks. Fail closed when inputs are missing.
import fs from 'node:fs';
import path from 'node:path';
import { htmlPages, locate, urlFor } from '../../qa/lib/qa-config.mjs';
import { distinctivePhrases, jsonLdNodes, parseHead, parseSitemap, visibleText } from './html.mjs';

const PLACEHOLDER = /\b(?:TODO|TBD|CHANGEME|lorem ipsum|example\.invalid)\b|\{\{[^}]+\}\}|\[FILL[^\]]*\]/i;

function issue(check, page, code, detail = '') {
  return { check, page, code, detail };
}

function flatten(obj, prefix = '', out = {}) {
  for (const [key, value] of Object.entries(obj || {})) {
    const next = prefix ? prefix + '.' + key : key;
    if (value && typeof value === 'object' && !Array.isArray(value)) flatten(value, next, out);
    else out[next] = value;
  }
  return out;
}

export function inspectInputs(cfg) {
  const issues = [];
  if (!fs.existsSync(cfg.siteDir) || !fs.statSync(cfg.siteDir).isDirectory()) {
    issues.push(issue('inputs', cfg.siteDir, 'build-directory-missing', 'Release gate requires a built site directory.'));
    return { issues, pages: [], sitemapPath: null, robotsPath: null };
  }
  const pages = [...htmlPages(cfg)];
  if (!pages.length) {
    issues.push(issue('inputs', cfg.siteDir, 'html-pages-missing', 'No eligible HTML pages were found.'));
  }
  const sitemapPath = path.join(cfg.siteDir, cfg.sitemap);
  if (!fs.existsSync(sitemapPath)) {
    issues.push(issue('inputs', cfg.sitemap, 'sitemap-missing', 'sitemap.xml is required for the multilingual release gate.'));
  }
  const robotsPath = path.join(cfg.siteDir, 'robots.txt');
  if (!fs.existsSync(robotsPath)) {
    issues.push(issue('inputs', 'robots.txt', 'robots-missing', 'robots.txt is required so crawler policy can be reviewed.'));
  }
  return { issues, pages, sitemapPath, robotsPath };
}

function loadPages(cfg, files) {
  const pages = new Map();
  for (const { file, rel } of files) {
    const html = fs.readFileSync(file, 'utf8');
    const { locale, route } = locate(rel, cfg);
    const url = urlFor(cfg, locale, route);
    pages.set(url, { rel, locale, route, url, html, text: visibleText(html), ...parseHead(html) });
  }
  return pages;
}

export function checkHreflang(cfg, pages) {
  const issues = [];
  const codeToLocale = new Map(Object.entries(cfg.locales).map(([id, code]) => [String(code).toLowerCase(), id]));
  const byRoute = new Map();
  for (const page of pages.values()) {
    if (!byRoute.has(page.route)) byRoute.set(page.route, new Set());
    byRoute.get(page.route).add(page.locale);
  }
  const englishOnly = new Set(cfg.englishOnlyRoutes);

  for (const page of pages.values()) {
    const expectedLang = String(cfg.locales[page.locale] || '');
    if (page.htmlLang.toLowerCase() !== expectedLang.toLowerCase()) {
      issues.push(issue('hreflang', page.rel, 'html-lang-mismatch', `${page.htmlLang || '(missing)'} != ${expectedLang}`));
    }
    const siblings = byRoute.get(page.route) || new Set();
    const multilingual = siblings.size > 1 && !englishOnly.has(page.route);
    if (!multilingual) continue;
    if (!page.alternates.length) {
      issues.push(issue('hreflang', page.rel, 'hreflang-missing'));
      continue;
    }
    const seen = new Set();
    const listed = new Set();
    let selfReferenced = false;
    for (const alternate of page.alternates) {
      const code = alternate.lang.toLowerCase();
      if (seen.has(code)) issues.push(issue('hreflang', page.rel, 'hreflang-duplicate', alternate.lang));
      seen.add(code);
      if (code === 'x-default') {
        if (cfg.xDefault) {
          const want = urlFor(cfg, cfg.xDefault, page.route);
          if (alternate.href !== want) {
            issues.push(issue('hreflang', page.rel, 'x-default-wrong-target', `${alternate.href} != ${want}`));
          }
        }
        if (!pages.has(alternate.href) && alternate.href !== urlFor(cfg, cfg.defaultLocale, page.route)) {
          issues.push(issue('hreflang', page.rel, 'x-default-target-missing', alternate.href));
        }
        continue;
      }
      const locale = codeToLocale.get(code);
      if (!locale) {
        issues.push(issue('hreflang', page.rel, 'hreflang-unknown-language', alternate.lang));
        continue;
      }
      listed.add(locale);
      const want = urlFor(cfg, locale, page.route);
      if (alternate.href !== want) {
        issues.push(issue('hreflang', page.rel, 'hreflang-wrong-target', `${alternate.lang} -> ${alternate.href}`));
      }
      if (alternate.href === page.url) selfReferenced = true;
      const target = pages.get(alternate.href);
      if (!target) {
        issues.push(issue('hreflang', page.rel, 'hreflang-target-missing', `${alternate.lang} -> ${alternate.href}`));
      } else if (!target.alternates.some(item => item.href === page.url)) {
        issues.push(issue('hreflang', page.rel, 'hreflang-not-reciprocal', `${alternate.lang} -> ${alternate.href}`));
      }
    }
    if (!selfReferenced) issues.push(issue('hreflang', page.rel, 'hreflang-self-missing', page.url));
    for (const locale of siblings) {
      if (!listed.has(locale)) issues.push(issue('hreflang', page.rel, 'hreflang-missing-language', locale));
    }
    if (cfg.xDefault && !seen.has('x-default')) {
      issues.push(issue('hreflang', page.rel, 'x-default-missing'));
    }
  }
  return issues;
}

export function checkCanonical(cfg, pages) {
  const issues = [];
  const claimed = new Map();
  for (const page of pages.values()) {
    if (/noindex/i.test(page.robots)) continue;
    if (page.canonical.length === 0) {
      issues.push(issue('canonical', page.rel, 'canonical-missing'));
      continue;
    }
    if (page.canonical.length > 1) {
      issues.push(issue('canonical', page.rel, 'canonical-multiple', String(page.canonical.length)));
    }
    const canonical = page.canonical[0];
    if (!/^https?:\/\//i.test(canonical)) {
      issues.push(issue('canonical', page.rel, 'canonical-not-absolute', canonical));
    }
    if (canonical !== page.url) {
      issues.push(issue('canonical', page.rel, 'canonical-not-self', canonical));
    }
    if (!canonical.startsWith(cfg.siteOrigin + '/') && canonical !== cfg.siteOrigin && canonical !== cfg.siteOrigin + '/') {
      issues.push(issue('canonical', page.rel, 'canonical-wrong-origin', canonical));
    }
    const other = [...pages.values()].find(candidate => candidate.url !== page.url && candidate.url === canonical);
    if (other) {
      issues.push(issue('canonical', page.rel, 'canonical-points-to-other-locale', `${canonical} belongs to ${other.rel}`));
    }
    if (claimed.has(canonical) && claimed.get(canonical) !== page.rel) {
      issues.push(issue('canonical', page.rel, 'canonical-conflict', `also used by ${claimed.get(canonical)}`));
    }
    claimed.set(canonical, page.rel);
  }
  return issues;
}

export function checkSitemap(cfg, pages, sitemapPath) {
  const issues = [];
  if (!sitemapPath || !fs.existsSync(sitemapPath)) {
    issues.push(issue('sitemap', cfg.sitemap, 'sitemap-missing'));
    return issues;
  }
  const xml = fs.readFileSync(sitemapPath, 'utf8');
  if (!/<urlset\b/i.test(xml)) issues.push(issue('sitemap', cfg.sitemap, 'sitemap-urlset-missing'));
  const entries = parseSitemap(xml);
  if (!entries.length) issues.push(issue('sitemap', cfg.sitemap, 'sitemap-empty'));
  const byLoc = new Map();
  for (const entry of entries) {
    if (!entry.loc) {
      issues.push(issue('sitemap', cfg.sitemap, 'sitemap-loc-missing'));
      continue;
    }
    if (byLoc.has(entry.loc)) issues.push(issue('sitemap', cfg.sitemap, 'sitemap-duplicate', entry.loc));
    byLoc.set(entry.loc, entry);
    if (!pages.has(entry.loc)) issues.push(issue('sitemap', cfg.sitemap, 'sitemap-url-without-page', entry.loc));
  }
  const byRoute = new Map();
  for (const page of pages.values()) {
    if (!byRoute.has(page.route)) byRoute.set(page.route, []);
    byRoute.get(page.route).push(page);
  }
  for (const page of pages.values()) {
    if (/noindex/i.test(page.robots)) continue;
    const entry = byLoc.get(page.url);
    if (!entry) {
      issues.push(issue('sitemap', page.rel, 'page-not-in-sitemap', page.url));
      continue;
    }
    const siblings = byRoute.get(page.route) || [];
    if (siblings.length < 2) continue;
    if (!entry.alternates.length) {
      issues.push(issue('sitemap', page.rel, 'sitemap-alternates-missing', page.url));
      continue;
    }
    const sitemapLangs = new Set(entry.alternates.map(item => item.lang.toLowerCase()));
    for (const sibling of siblings) {
      const code = String(cfg.locales[sibling.locale]).toLowerCase();
      if (!sitemapLangs.has(code)) {
        issues.push(issue('sitemap', page.rel, 'sitemap-missing-language', sibling.locale));
      }
      const linked = entry.alternates.find(item => item.lang.toLowerCase() === code);
      if (linked && linked.href !== sibling.url) {
        issues.push(issue('sitemap', page.rel, 'sitemap-alternate-wrong-target', `${code} -> ${linked.href}`));
      }
    }
    if (cfg.xDefault && !sitemapLangs.has('x-default')) {
      issues.push(issue('sitemap', page.rel, 'sitemap-x-default-missing'));
    }
    const pageSet = new Set(page.alternates.map(item => item.lang.toLowerCase() + ' ' + item.href));
    const mapSet = new Set(entry.alternates.map(item => item.lang.toLowerCase() + ' ' + item.href));
    if (pageSet.size && (pageSet.size !== mapSet.size || [...pageSet].some(item => !mapSet.has(item)))) {
      issues.push(issue('sitemap', page.rel, 'sitemap-alternates-differ'));
    }
  }
  return issues;
}

export function checkTranslations(cfg, pages) {
  const issues = [];
  const byRoute = new Map();
  for (const page of pages.values()) {
    if (!byRoute.has(page.route)) byRoute.set(page.route, []);
    byRoute.get(page.route).push(page);
  }
  for (const group of byRoute.values()) {
    if (group.length < 2) continue;
    const source = group.find(page => page.locale === cfg.sourceLocale) || group.find(page => page.locale === cfg.defaultLocale) || group[0];
    for (const page of group) {
      if (page.locale === source.locale) continue;
      if (page.title && source.title && page.title === source.title) {
        issues.push(issue('translation', page.rel, 'untranslated-title', page.title));
      }
      if (page.description && source.description && page.description === source.description) {
        issues.push(issue('translation', page.rel, 'untranslated-description'));
      }
      const sourcePhrases = distinctivePhrases(source.text);
      if (sourcePhrases.length) {
        const copied = sourcePhrases.filter(phrase => page.text.includes(phrase));
        if (copied.length / sourcePhrases.length >= 0.4) {
          issues.push(issue('translation', page.rel, 'untranslated-body', `${copied.length}/${sourcePhrases.length} source phrases reused`));
        }
      }
    }
  }

  if (fs.existsSync(cfg.i18nDir)) {
    const srcFile = path.join(cfg.i18nDir, cfg.sourceLocale + '.json');
    if (fs.existsSync(srcFile)) {
      let source;
      try {
        source = flatten(JSON.parse(fs.readFileSync(srcFile, 'utf8')));
      } catch (error) {
        issues.push(issue('translation', path.basename(srcFile), 'dictionary-invalid-json', error.message));
        return issues;
      }
      for (const file of fs.readdirSync(cfg.i18nDir).filter(name => name.endsWith('.json')).sort()) {
        const locale = file.replace(/\.json$/, '');
        if (locale === cfg.sourceLocale) continue;
        let dict;
        try {
          dict = flatten(JSON.parse(fs.readFileSync(path.join(cfg.i18nDir, file), 'utf8')));
        } catch (error) {
          issues.push(issue('translation', file, 'dictionary-invalid-json', error.message));
          continue;
        }
        for (const key of Object.keys(source)) {
          if (!(key in dict)) issues.push(issue('translation', file, 'dictionary-missing-key', key));
          else if (typeof dict[key] !== 'string' || !String(dict[key]).trim()) {
            issues.push(issue('translation', file, 'dictionary-empty', key));
          } else if (
            typeof source[key] === 'string' &&
            source[key].trim() === String(dict[key]).trim() &&
            source[key].trim().length > 12 &&
            /[a-z]{4,}/i.test(source[key])
          ) {
            issues.push(issue('translation', file, 'dictionary-identical-to-source', key));
          }
        }
      }
    }
  }
  return issues;
}

export function checkJsonLd(pages) {
  const issues = [];
  for (const page of pages.values()) {
    page.jsonLd.forEach((body, index) => {
      const label = `${page.rel} JSON-LD #${index + 1}`;
      let doc;
      try {
        doc = JSON.parse(body);
      } catch (error) {
        issues.push(issue('jsonld', page.rel, 'jsonld-invalid-json', `${label}: ${error.message}`));
        return;
      }
      const top = Array.isArray(doc) ? doc : [doc];
      if (!top.every(item => item && typeof item === 'object' && item['@context'])) {
        issues.push(issue('jsonld', page.rel, 'jsonld-missing-context', label));
      }
      for (const node of jsonLdNodes(doc)) {
        if (!node || typeof node !== 'object' || !node['@type']) {
          issues.push(issue('jsonld', page.rel, 'jsonld-missing-type', label));
        }
      }
      if (PLACEHOLDER.test(body)) issues.push(issue('jsonld', page.rel, 'jsonld-placeholder', label));
    });
  }
  return issues;
}

export function runOfflineGate(cfg) {
  const input = inspectInputs(cfg);
  const checks = {
    inputs: input.issues,
    hreflang: [],
    canonical: [],
    sitemap: [],
    translation: [],
    jsonld: [],
  };
  if (input.issues.length) {
    return {
      pages: 0,
      checks,
      issues: input.issues,
    };
  }
  const pages = loadPages(cfg, input.pages);
  checks.hreflang = checkHreflang(cfg, pages);
  checks.canonical = checkCanonical(cfg, pages);
  checks.sitemap = checkSitemap(cfg, pages, input.sitemapPath);
  checks.translation = checkTranslations(cfg, pages);
  checks.jsonld = checkJsonLd(pages);
  const issues = Object.values(checks).flat();
  return { pages: pages.size, checks, issues };
}
