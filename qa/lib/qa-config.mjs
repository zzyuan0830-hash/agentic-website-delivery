// Shared config loader for the QA scripts. Reads qa.config.json (or QA_CONFIG),
// then applies SITE_ORIGIN and QA_SITE_DIR overrides. No network access.
import fs from 'node:fs';
import path from 'node:path';

export function argValue(name) {
  const prefix = '--' + name + '=';
  const hit = process.argv.find(a => a.startsWith(prefix));
  return hit ? hit.slice(prefix.length) : undefined;
}

export function loadConfig() {
  const file = path.resolve(argValue('config') || process.env.QA_CONFIG || 'qa.config.json');
  let raw = {};
  if (fs.existsSync(file)) {
    raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  } else if (argValue('config') || process.env.QA_CONFIG) {
    throw new Error(`QA config not found: ${file}`);
  }
  const locales = raw.locales && typeof raw.locales === 'object' ? raw.locales : { en: 'en' };
  const siteDir = path.resolve(process.env.QA_SITE_DIR || argValue('site') || raw.siteDir || './dist');
  const cfg = {
    configFile: fs.existsSync(file) ? file : null,
    siteDir,
    siteOrigin: String(process.env.SITE_ORIGIN || raw.siteOrigin || 'https://example.com').replace(/\/+$/, ''),
    defaultLocale: raw.defaultLocale || Object.keys(locales)[0],
    locales,
    localePathStyle: raw.localePathStyle || 'prefix',
    xDefault: raw.xDefault === undefined ? (raw.defaultLocale || Object.keys(locales)[0]) : raw.xDefault,
    englishOnlyRoutes: raw.englishOnlyRoutes || [],
    ignoreFiles: raw.ignoreFiles || ['404.html'],
    sitemap: raw.sitemap || 'sitemap.xml',
    i18nDir: path.resolve(raw.i18nDir || './i18n'),
    sourceLocale: raw.sourceLocale || raw.defaultLocale || 'en',
    assetsDir: raw.assetsDir ? path.resolve(raw.assetsDir) : path.join(siteDir, 'assets'),
    requiredMeta: raw.requiredMeta || ['description'],
    checkOpenGraph: raw.checkOpenGraph !== false,
  };
  if (!cfg.locales[cfg.defaultLocale]) throw new Error(`defaultLocale ${cfg.defaultLocale} is not listed in locales`);
  return cfg;
}

export function walk(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });
}

// All page-level checks use the same relative paths and exclusions.
export function* htmlPages(cfg) {
  const ignore = new Set(cfg.ignoreFiles);
  for (const file of walk(cfg.siteDir).sort()) {
    if (!file.endsWith('.html')) continue;
    const rel = path.relative(cfg.siteDir, file).split(path.sep).join('/');
    if (!ignore.has(rel) && !ignore.has(path.basename(file))) yield { file, rel };
  }
}

// Map a built HTML file (relative, posix) to { locale, route }.
export function locate(rel, cfg) {
  const clean = rel.replace(/\.html$/i, '').replace(/(^|\/)index$/, '$1');
  if (cfg.localePathStyle === 'prefix') {
    for (const id of Object.keys(cfg.locales)) {
      if (id === cfg.defaultLocale) continue;
      if (clean === id || clean.startsWith(id + '/')) {
        const rest = clean.slice(id.length);
        return { locale: id, route: rest === '' ? '/' : rest };
      }
    }
  }
  return { locale: cfg.defaultLocale, route: clean === '' ? '/' : '/' + clean.replace(/^\//, '') };
}

export function urlFor(cfg, locale, route) {
  const prefix = cfg.localePathStyle === 'prefix' && locale !== cfg.defaultLocale ? '/' + locale : '';
  const tail = route === '/' ? (prefix ? '/' : '/') : route;
  return cfg.siteOrigin + prefix + (route === '/' ? '/' : tail);
}

export function attr(tag, name) {
  const m = tag.match(new RegExp('\\b' + name + '\\s*=\\s*("([^"]*)"|\'([^\']*)\')', 'i'));
  return m ? (m[2] !== undefined ? m[2] : m[3]) : '';
}

export function decode(s) {
  return String(s).replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
}
