# Fieldfold 折野 · A bilingual notebook

A fictional stationery brief for trying the [delivery workflow](../../skills/website-delivery-agentic/SKILL.md). The reader should be able to choose a cover, switch languages and see the same notebook. The reviewer should be able to prove that the checks catch a real mistake.

这次要交付的是一本可以选颜色、切换语言的随身本。页面、插画、文案和规格均为虚构。案例只用本地文件，没有账户、表单、跟踪代码或线上商店。

[桌面预览 · 1360 px](preview/desktop.png) · [手机宽度预览 · 390 px](preview/mobile.png) · [交接示例 · Handoff](CURRENT_HANDOFF.md)

## 1. Try it · 自己试一次

Download and extract the **whole repository**. Open [site/index.html](site/index.html) or [site/zh/index.html](site/zh/index.html) in your browser from the extracted folder. GitHub shows the source code. No server is required.

在浏览器里打开解压后的 `examples/fieldfold/site/zh/index.html`。选「潮蓝」，切到 EN，确认文字变成 Tide，图中的本子仍是蓝色，色样编号仍为 02 / 03。用 Tab 移到下一种颜色，再按空格或回车。关闭 JavaScript 后，仍应能阅读规格和切换语言。

## 2. Test the checker · 验收工具也要验收

Run this from the repository root with Node.js 18 or newer. It uses only built-in modules. It ignores inherited `QA_CONFIG`, `QA_SITE_DIR` and `SITE_ORIGIN` for this demonstration.

```sh
node examples/fieldfold/demo.mjs
```

| Input · 输入 | What to look for · 核对内容 | QA exit |
| --- | --- | --- |
| Checked-in site · 原样站 | Both translations match the build. All six checks pass. 双语构建与源文件一致，六项通过。 | 0 |
| Wrong link · 错链 | The Chinese page points to `/wrong/` for English. Look for `zh/index.html: hreflang-wrong-target`. | 1 |
| No build · 无构建 | All six checks skip. 没有可验收的构建，不能据此放行。 | 2 |

Only temporary copies receive faults. The **demo** exits 0 when all expectations hold. It also checks that `--no-fail` preserves the failed verdict while returning 0. The [QA guide](../../qa/README.md) explains required checks, optional skips and build selection.

三组结果都符合预期，演示程序才成功。若只想取正常样站的机器可读摘要，请先确认没有设置上述环境变量，然后从项目根目录执行下列命令。交接时同时看 `status`、`reportOnly` 和各项结果。

```sh
cd examples/fieldfold
node ../../qa/run-all.mjs --summary-json
```

## 3. Change one sentence · 换一句文案再交付

From the repository root, change `copy` in [en.json](i18n/en.json) and [zh.json](i18n/zh.json). Run the first command before rebuilding. It should identify stale output. The second regenerates six files under `site/`. Run the demo again and review both pages.

回到仓库根目录。试着把正文第一句话改成「一本口袋大小的旅行札记。」并在英文词典中做对应修改。先检查，观察旧页面被识别出来，再生成页面并复验。

```sh
node examples/fieldfold/build.mjs --check
node examples/fieldfold/build.mjs
node examples/fieldfold/demo.mjs
```

Edit [the template](build.mjs), [local artwork](src/notebook.svg), [styles](src/paper.css) or [interaction](src/cover.js) at the source. The template reads the colour fragment before painting the notebook and embeds the picker so a delayed script cannot briefly show the default cover. It compacts only the example stylesheet. Review a fresh rendering after editing them. Keep `{colour}` in each `colourAlt` translation. Refresh previews when the design changes.

## 4. Hand it off · 分给不同助手

These roles work with any assistants or a human reviewer. Give everyone the same revision and paths. Keep one writer per file. Compare predictions with the actual command output before recording a result.

| 分工 · Role | 可单独复制的任务 · Task |
| --- | --- |
| 规划 / Plan | 读本页，写明用户操作、可见结果和失败条件。只使用虚构资料，范围限本地演示。 |
| 实现 / Build | 只修改两份词典，重建并核对差异。返回改动文件和实际退出码，保留其他人的改动。 |
| 视觉 / Visual | 只读检查中英文各 390 和 1360 像素截图。指出遮挡、文字截断、颜色名与编号不符之处，注明截图与位置。 |
| 复测 / Retest | 先独立列出预期。用干净副本运行演示，并验证键盘操作和跨语言选色。把未运行项单列。 |
| 审查 / Review | 对照差异和实测结果。特别检查缺少构建、空目录、错误语言链接和只生成报告时有没有误判。列出阻断问题和复现办法。 |

Put findings in the [handoff](CURRENT_HANDOFF.md). For a real project, start with the [new-site brief](../../docs/NEW-WEBSITE-START.md). This example reserves `fieldfold.example` and disallows crawling. It does not demonstrate deployment, real-device performance, indexing or customer results.

复用流程时，从真实需求重新确认素材、事实、域名和发布权限。案例遵循仓库的 [MIT 许可](../../LICENSE)。
