# QA checks · 通用站点检查脚本

Optional, self-contained checks for a built static site. They do not depend on any specific website, framework or hosting platform, and the skills in `../skills/` work without them.

可选的独立检查脚本，用于构建后的静态站点。不依赖任何特定网站、框架或托管平台；不使用本目录也不影响 `../skills/` 的技能流程。

All scripts use only the Node.js standard library (Node 18+). None of them access the network, upload anything or change your site.

| Script | What it checks |
|---|---|
| `hreflang-check.mjs` | `<html lang>`, self-referencing canonical, hreflang targets exist and are reciprocal, duplicate/unknown languages, optional `x-default`, sitemap alternates |
| `sitemap-check.mjs` | sitemap XML structure, absolute URLs on your origin, duplicates, `lastmod` format, `xhtml:link` alternates, every URL has a built page |
| `jsonld-check.mjs` | JSON-LD blocks parse as JSON, have `@context` and `@type`, contain no placeholders |
| `seo-basics-check.mjs` | title present and unique per language, meta description, one `<h1>`, `img` alt, `robots.txt`, sitemap, Open Graph tags |
| `i18n-consistency-check.mjs` | missing/extra keys, empty translations, placeholder and HTML tag mismatches, values identical to the source |
| `minify-check.mjs` | JS/CSS in the assets directory look minified |
| `run-all.mjs` | runs all of the above and prints a summary; missing inputs are reported as `SKIPPED` |

## Configure

```bash
cp qa/qa.config.example.json qa.config.json
# edit siteDir, siteOrigin, locales ...
node qa/run-all.mjs
```

Configuration keys (`qa.config.example.json`):

| Key | Meaning |
|---|---|
| `siteDir` | Built site directory (default `./dist`) |
| `siteOrigin` | Public origin, e.g. `https://example.com` |
| `defaultLocale` | Locale served without a path prefix |
| `locales` | Map of locale id (path prefix) to the expected `<html lang>` value |
| `xDefault` | Locale used for `x-default`; set to `null` to skip |
| `englishOnlyRoutes` | Routes that intentionally exist in one language only |
| `ignoreFiles` | HTML files to skip (default `404.html`) |
| `sitemap` | Sitemap file name inside `siteDir` |
| `i18nDir`, `sourceLocale` | Translation dictionaries and the source language |
| `assetsDir` | Directory with built JS/CSS |
| `requiredMeta`, `checkOpenGraph` | SEO basics options |

Environment overrides: `QA_CONFIG` (config file path), `SITE_ORIGIN` (origin), `QA_SITE_DIR` (site directory). Command-line overrides: `--config=`, `--site=`.

## Assumptions and limits

- Locale URLs are assumed to use a path prefix (`/zh/...`), with no prefix for the default locale.
- Exit code `0` means passed, `1` means issues found, `2` means the check could not run (input missing). Use `--no-fail` to always exit `0`.
- A passing check is evidence about the built files only. It does not prove search engine indexing, real crawler access or production behavior.
