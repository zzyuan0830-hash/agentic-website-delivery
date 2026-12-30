# Multilingual Site SEO & GEO Release Gate

The release gate inspects a built static site before publication. Offline mode needs no network. Live mode is opt-in and never treats a simulated User-Agent as proof of a vendor crawler.

## Offline gate

```sh
node gate/release-gate.mjs --site=dist --config=qa.config.json --summary-json
```

Required inputs: a build directory, at least one HTML page, `sitemap.xml`, and `robots.txt`. If any of those are missing, the gate fails. It does not skip.

Checks:

| Check | What fails the gate |
| --- | --- |
| `hreflang` | Missing self-reference, missing `x-default`, unknown language, or an alternate that does not link back |
| `canonical` | Missing, duplicated, non-self, cross-locale, or conflicting canonical URLs |
| `sitemap` | A locale URL absent from the sitemap, or sitemap `xhtml:link` alternates that do not match the page cluster |
| `translation` | Locale pairs that reuse the source title, description or body, plus dictionary gaps when `i18n/` is present |
| `jsonld` | Invalid JSON, missing `@context` or `@type`, or leftover placeholders |

`--summary-json` prints one object with `status`, `exitCode`, `checks`, `issues` and optional `live`. Exit `0` means pass. Exit `1` means fail.

## Live mode

```sh
node gate/release-gate.mjs --site=dist --config=qa.config.json --live https://example.com --summary-json
```

Live mode records three independent evidence sets:

1. `robots.txt` directives for GPTBot, OAI-SearchBot, ChatGPT-User, ClaudeBot, Claude-SearchBot, PerplexityBot, Google-Extended, Googlebot, Bingbot, Applebot and CCBot.
2. Browser-equivalent HTTP status and selected origin or CDN headers.
3. Simulated crawler User-Agent probe results.

A crawler can be disallowed in `robots.txt` and still receive HTTP 200, or allowed in `robots.txt` and still be challenged by a CDN. The report keeps those facts apart.

## GitHub Action

Reusable workflow, five lines in a caller repository when `dist` is already committed:

```yaml
jobs:
  seo-geo:
    uses: zzyuan0830-hash/agentic-website-delivery/.github/workflows/release-gate.yml@main
    with:
      site-dir: dist
      config: qa.config.json
```

The reusable workflow starts on a fresh runner, so a `dist` directory produced in an earlier caller job is not present unless it is transferred. Upload that build as an artifact, then pass `artifact-name`. The workflow downloads the artifact into `site-dir` before running the gate:

```yaml
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: npm run build
      - uses: actions/upload-artifact@v4
        with:
          name: site-dist
          path: dist
  seo-geo:
    needs: build
    uses: zzyuan0830-hash/agentic-website-delivery/.github/workflows/release-gate.yml@main
    with:
      site-dir: dist
      config: qa.config.json
      artifact-name: site-dist
```

Alternatively, pass `build-command` so the reusable workflow builds the site itself after checkout:

```yaml
jobs:
  seo-geo:
    uses: zzyuan0830-hash/agentic-website-delivery/.github/workflows/release-gate.yml@main
    with:
      site-dir: dist
      config: qa.config.json
      build-command: npm ci && npm run build
```

Composite action (runs in the caller job, so build first in that same job):

```yaml
- uses: zzyuan0830-hash/agentic-website-delivery@main
  with:
    site-dir: dist
```
