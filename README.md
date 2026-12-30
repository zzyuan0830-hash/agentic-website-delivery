# Agentic Website Delivery

An agent-driven workflow for designing, building and shipping multilingual websites, plus a fail-closed **Multilingual Site SEO & GEO Release Gate**. The workflow covers project facts, brand UI, bilingual builds, local inquiry drafts, search and AI readability, performance QA, and releases that happen only with explicit authorization. Every stage leaves reviewable evidence.

This repository is **1 coordinator skill + 7 modules + local tools**. It is not a hosted service, a model, or an automatic publisher.

## The problem

Multilingual sites often look finished while language alternates, canonicals, sitemaps and structured data disagree. AI crawler policy in `robots.txt` is also easy to confuse with what a CDN actually returns. A missing build can even look like a pass if checks skip. This project keeps those claims separate and refuses to green-light an incomplete release.

## 30-second Quickstart

Node.js 18+ is enough. No packages, accounts or network access are required for the offline path.

```sh
git clone https://github.com/zzyuan0830-hash/agentic-website-delivery.git
cd agentic-website-delivery
node examples/fieldfold/demo.mjs
node gate/release-gate.mjs --site=examples/fieldfold/site --config=examples/fieldfold/qa.config.json
```

Open the [English Fieldfold page](examples/fieldfold/site/index.html) or the [Chinese Fieldfold page](examples/fieldfold/site/zh/index.html) in a browser. Choose a cover and switch languages.

| Case | Expected result |
| --- | --- |
| Healthy bilingual Fieldfold site | QA demo and release gate both exit 0 |
| Broken language link | Demo reports `hreflang-wrong-target` and exit 1 |
| Missing build | QA demo reports skip/exit 2; the release gate **fails closed** with exit 1 |

## Multilingual SEO & GEO Release Gate

The gate runs on static build output. Offline mode checks:

- `hreflang` reciprocity, self-reference and a valid `x-default`
- canonical consistency across locales
- multilingual `sitemap.xml` coverage and cross-links
- translation consistency and untranslated-string sanity across locale pairs
- JSON-LD validity, required `@context` / `@type`, and leftover placeholders

```sh
# From a project that already has qa.config.json
node path/to/agentic-website-delivery/gate/release-gate.mjs --summary-json

# Opt-in live probes against a published origin
node path/to/agentic-website-delivery/gate/release-gate.mjs --live https://example.com --summary-json
```

Live mode records three independent evidence sets: published `robots.txt` rules for GPTBot, OAI-SearchBot, ClaudeBot, PerplexityBot, Google-Extended and related crawlers; actual HTTP status and CDN/origin headers; and simulated crawler User-Agent probes. Policy and HTTP behavior are reported separately. A simulated User-Agent is not proof that a vendor crawler visited the site.

Full usage: [docs/RELEASE-GATE.md](docs/RELEASE-GATE.md).

## GitHub Action

Drop the gate into another repository with this reusable workflow when the built site is already in the repository:

```yaml
jobs:
  seo-geo:
    uses: zzyuan0830-hash/agentic-website-delivery/.github/workflows/release-gate.yml@main
    with:
      site-dir: dist
      config: qa.config.json
```

If CI generates `dist` in a previous job, upload that directory and pass `artifact-name` so the reusable workflow can download it into `site-dir`. You can also pass `build-command` to build inside the reusable workflow. Details: [docs/RELEASE-GATE.md](docs/RELEASE-GATE.md).

```yaml
jobs:
  seo-geo:
    uses: zzyuan0830-hash/agentic-website-delivery/.github/workflows/release-gate.yml@main
    with:
      site-dir: dist
      config: qa.config.json
      artifact-name: site-dist
```

Or use the composite action after checkout and build:

```yaml
- uses: zzyuan0830-hash/agentic-website-delivery@main
  with:
    site-dir: dist
```

This repository's own CI runs the existing QA tests, Fieldfold demo tests, Python tool tests and the release-gate tests on every push and pull request.

## Fieldfold bilingual demo

Fieldfold is a fictional stationery brand. The checked-in pages, artwork and copy are original to this example. The demo uses only local files.

[Desktop preview](examples/fieldfold/preview/desktop.png) · [Mobile preview](examples/fieldfold/preview/mobile.png) · [Walkthrough](examples/fieldfold/README.md) · [Handoff](examples/fieldfold/CURRENT_HANDOFF.md)

![Fieldfold Chinese desktop preview with the Ember cover](examples/fieldfold/preview/desktop.png)

```sh
node examples/fieldfold/demo.mjs
```

The demo exits 0 only when the healthy site, the broken alternate and the missing build all match their expected QA results. Faults are introduced only in temporary copies.

## Repository layout

```text
skills/        Coordinator skill plus 7 delivery modules
docs/          New-site start guide and release-gate reference
examples/      Fieldfold bilingual demo that can be opened, broken and rebuilt
qa/            Optional static-site checks: hreflang, sitemap, JSON-LD, i18n, minify, SEO basics
gate/          Fail-closed multilingual SEO & GEO release gate
validation/    Offline regression tests for QA, Fieldfold, Python tools and the gate
```

## Skills

| Module | Invoke | Purpose |
| --- | --- | --- |
| Coordinator | `$website-delivery-agentic` | Route stages, check prerequisites, resume and hand off |
| Intake | `$site-project-intake` | Goals, commercial facts, asset sources, scope and acceptance |
| Brand UI | `$site-brand-ui` | Responsive pages, components, states and brand icons |
| Build & i18n | `$site-build-i18n` | Routes, dictionaries, fonts, caching and repeatable builds |
| Local inquiry | `$site-local-inquiry` | Local drafts, optional local accounts, contact-app handoff |
| Search readiness | `$site-search-readiness` | Canonicals, sitemaps, robots, structured data, crawler evidence |
| Performance QA | `$site-performance-qa` | Fixed samples, low-score diagnosis, functional and visual evidence |
| Release ops | `$site-release-ops` | Reviewable release pack, authorization, production readback, rollback |

Suggested order: intake → brand UI → multilingual build → optional local inquiry → search readiness → performance/functional QA → authorized release → production verification. Copy the eight directories under `skills/` into the skills folder your tool discovers, or point the assistant at `skills/website-delivery-agentic/SKILL.md`. New sites can start from [docs/NEW-WEBSITE-START.md](docs/NEW-WEBSITE-START.md). Optional page-level checks live in [qa/README.md](qa/README.md).

## Local tools

These tools use the Python or Node.js standard library only:

- `skills/website-delivery-agentic/scripts/workflow_state.py` records stage progress and stale evidence.
- `skills/site-performance-qa/scripts/summarize_audits.py` summarizes performance samples and rejects mixed versions or devices.
- `skills/site-release-ops/scripts/release_manifest.py` checks sensitive filenames and verifies release hashes.
- `gate/release-gate.mjs` is the multilingual SEO & GEO release gate.

```sh
node --test validation/qa-inputs.test.mjs validation/fieldfold.test.mjs validation/release-gate.test.mjs
node examples/fieldfold/demo.mjs
python3 -B -m unittest discover -s validation -p 'test_*.py'
```

A passing check does not prove a different claim. A successful build is not a live site. HTTP 200 is not correct content. A simulated User-Agent is not a vendor crawl. Search submission is not indexing. One high performance score is not stable performance.

New projects do not inherit another project's brand, palette, locale count, host, fonts or local accounts.

## 中文摘要

本仓库提供一套可复核的 AI 建站流程，以及内置的多语言 SEO 与 GEO 发布门禁。离线门禁检查 hreflang 互惠、canonical、sitemap、翻译一致性和 JSON-LD；缺少构建目录或必要文件时直接失败。`--live` 会分别记录 robots 策略、真实 HTTP 响应和模拟爬虫探测，不会把三者混为一谈。先运行 `node examples/fieldfold/demo.mjs` 查看双语样站与验收演示。

## License

MIT. See [LICENSE](LICENSE).
