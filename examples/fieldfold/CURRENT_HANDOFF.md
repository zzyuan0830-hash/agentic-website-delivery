# Fieldfold · Offline handoff / 离线交接

## Goal

Choose a notebook cover and keep the choice when switching between English and Chinese. Prove that a broken alternate link cannot pass the audit.

## State

Local example ready for review. No deployment, commercial offer or customer data. 当前仅交付离线样站与可复核的测试。

## Decisions

Use two dictionaries and one template. Keep the source and generated pages together so readers can open the site before installing Node.js. Use the reserved `fieldfold.example` origin for link checks.

## Changes

- [Browser entry](site/zh/index.html) and [English version](site/index.html) share [artwork](src/notebook.svg), a colour picker and localized image descriptions.
- [Build](build.mjs) compares sources with six generated files in check mode.
- [Demo](demo.mjs) introduces faults in temporary directories and checks the actual exit codes.

## Validation

Run from the repository root using the [walkthrough](README.md).

| Evidence | Observed on the supplied example |
| --- | --- |
| `node examples/fieldfold/build.mjs --check` | All six generated files matched. |
| `node examples/fieldfold/demo.mjs` | Six clean checks passed. A wrong English link failed with 1. Missing output skipped with 2. The demo exited 0. |
| Desktop and mobile widths in Chromium | [中文桌面，余烬红](preview/desktop.png) · [English mobile width, Tide](preview/mobile.png). Keyboard selection and switching languages retained the chosen colour. |

## Open Issues

Physical devices, other browsers and hosted performance remain unverified. Static checks cannot assess translation quality.

## Next Action

Change one sentence in both dictionaries. Confirm the stale output is detected before rebuilding. Repeat the checks and record the new revision and any remaining gaps.

## Risks

An exit code of 0 in report-only mode can accompany a failure. Inspect the verdict and individual checks. Keep real credentials, analytics and customer files out of shared fixtures. 发布需单独确认。
