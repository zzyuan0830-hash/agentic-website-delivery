# QA checks · 通用站点检查脚本

Optional, self-contained checks for a built static site. They do not depend on any specific website, framework or hosting platform, and the skills in `../skills/` work without them.

可选的独立检查脚本，用于构建后的静态站点。不依赖任何特定网站、框架或托管平台；不使用本目录也不影响 `../skills/` 的技能流程。

The checks use only the Node.js standard library (Node 18+). They make no network requests. The optional detailed JSON report writes to the file you specify.

| Script | What it checks |
|---|---|
| `hreflang-check.mjs` | `<html lang>`, self-referencing canonical, hreflang targets exist and are reciprocal, duplicate/unknown languages, optional `x-default`, sitemap alternates |
| `sitemap-check.mjs` | sitemap XML structure, absolute URLs on your origin, duplicates, `lastmod` format, `xhtml:link` alternates, every URL has a built page |
| `jsonld-check.mjs` | JSON-LD blocks parse as JSON, have `@context` and `@type`, contain no placeholders |
| `seo-basics-check.mjs` | title present and unique per language, meta description, one `<h1>`, `img` alt, `robots.txt`, sitemap, Open Graph tags |
| `i18n-consistency-check.mjs` | missing/extra keys, empty translations, placeholder and HTML tag mismatches, values identical to the source |
| `minify-check.mjs` | JS/CSS in the assets directory look minified |
| `run-all.mjs` | runs all of the above and prints a summary; missing inputs are reported as `SKIPPED` |
| `../gate/release-gate.mjs` | fail-closed multilingual SEO & GEO release gate; missing builds fail instead of skipping. See [docs/RELEASE-GATE.md](../docs/RELEASE-GATE.md) |

## Usage · 用法

### Try the sample first · 先看样例

```sh
node examples/fieldfold/demo.mjs
```

This tests the checker with a complete site, a broken language link and a missing build. Running the checker directly from the repository root inspects your own `./dist` by default.

上面这条命令自带样例。下面的命令用于自己的构建目录。请先核对工作目录与配置，保留你已有的配置文件。

### Check your build · 检查自己的构建

```sh
# Copy only if this project has no existing configuration.
cp -n qa/qa.config.example.json qa.config.json
# Set siteDir, siteOrigin, locales and the required inputs in qa.config.json.
node qa/run-all.mjs
node qa/run-all.mjs --summary-json
```

All relative paths resolve from the working directory, including paths in a config located elsewhere. To check another project, change to its directory and run the checker by its actual path there. Build selection follows `QA_SITE_DIR`, then `--site=`, then `siteDir`, then `./dist`. A custom `assetsDir` always wins. Leave it unset for assets inside the selected build.

配置内相对路径以命令运行目录为准。站点根目录优先使用 `QA_SITE_DIR`，其次是 `--site=`、配置的 `siteDir` 和默认的 `./dist`。未设置 `assetsDir` 时，资源检查跟随当前构建。共享资源目录可单独指定。

### Read the evidence · 读懂检查结果

| Status | Normal exit | Meaning · 含义 |
| --- | --- | --- |
| `PASS` | 0 | All required checks passed. Review optional skips and warnings separately. 必需项通过，另看可选跳过项和警告。 |
| `FAIL` | 1 | A check failed, including an existing build with no eligible pages. At least one failure takes priority over skips. 任一失败优先于跳过。 |
| `SKIPPED` | 2 | A required check lacked input and no check failed. 缺少必要输入，无法完成验收。 |

The required checks are hreflang, sitemap, JSON-LD and SEO basics. A valid HTML page may have no JSON-LD. Translation and asset checks are optional when inputs are absent. An existing assets folder without JavaScript or CSS fails. A source dictionary alone has nothing to compare and skips the dictionary check.

`--summary-json` emits a single object containing `status`, `reportOnly`, `exitCode` and six entries under `checks`. Each entry contains `name` and `status`. It omits file paths and page text. Repeat the run without this flag for diagnostics. For the separate hreflang details, use `node qa/hreflang-check.mjs --json=local-report.json`. That file contains local paths. Check its `status` even when `errors` is zero.

`--no-fail` on the runner sets the process exit code to 0 while preserving all check results. Only use it for reporting. For delivery, check the process result, the overall status, the individual checks and whether report-only mode was used.

交接时，把摘要与版本、工作目录和测试范围一起保存。单独的语言链接报告含本地路径，分享前请脱敏。只生成报告时，即使退出码为 0 也可能有失败。需要验收的每一项都应明确通过。

### Configuration keys · 配置项

See [qa.config.example.json](qa.config.example.json) for a complete example.

| Key | Meaning |
|---|---|
| `siteDir` | Built site directory (default `./dist`) |
| `siteOrigin` | Public origin, e.g. `https://example.com` |
| `defaultLocale` | Locale served without a path prefix |
| `locales` | Map of locale id (path prefix) to the expected `<html lang>` value |
| `xDefault` | Locale used for `x-default`; set to `null` to skip |
| `englishOnlyRoutes` | Routes that intentionally exist in one language only |
| `ignoreFiles` | Relative page paths or basenames skipped by hreflang, SEO basics and JSON-LD (default `404.html`) |
| `sitemap` | Sitemap file name inside `siteDir` |
| `i18nDir`, `sourceLocale` | Translation dictionaries and the source language |
| `assetsDir` | JS/CSS root, defaults to the selected build’s `assets` directory |
| `requiredMeta`, `checkOpenGraph` | SEO basics options |

The config file is selected by `--config=`, then `QA_CONFIG`, then `qa.config.json`. Set `SITE_ORIGIN` to override `siteOrigin`.

## Assumptions and limits

- Locale paths use prefixes such as `/zh/`. The default locale has no prefix.
- These static checks use lightweight parsing and heuristics. Use a browser to review layout, focus, content and interaction. The checks do not establish indexing or production performance.
- The scripts read local files and use no external packages. Keep reports outside the directory intended for upload.
- Run the offline regression tests from the repository root with `node --test validation/qa-inputs.test.mjs validation/fieldfold.test.mjs`.
