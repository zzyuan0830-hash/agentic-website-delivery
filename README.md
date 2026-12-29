# Agentic Website Delivery · AI 驱动的网站设计与交付流程

**English:** An agent-driven workflow for designing, building and delivering websites: from project facts and brand UI to multilingual builds, local inquiry drafts, search and AI readability, performance QA, and releases that happen only with explicit authorization. Every stage leaves reviewable evidence.

**中文：** 一套由 AI 按 Skill 执行的网站设计与交付流程：从项目事实、品牌界面，到多语言构建、本机询盘、搜索与 AI 可读性、性能验收，以及经明确授权才执行的发布。每个阶段都留下可复核的证据。

这套流程由 **1 个总流程 Skill + 7 个独立模块 + 3 个本地工具**组成，并附带一组可选的、与具体站点无关的 QA 检查脚本。它不是常驻服务、独立模型或自动发布机器人。

## Try the offline demo · 先跑一个完整案例

After cloning or unzipping, open the [English site](examples/fieldfold/site/index.html) or [中文样站](examples/fieldfold/site/zh/index.html) locally. Choose a cover and switch languages. You can test the workflow from the repository root with Node.js 18+. No accounts, packages or network access are needed.

解压后用浏览器打开 `examples/fieldfold/site/zh/index.html`。选择一个封面，再切换语言。要验证验收工具本身，在项目根目录运行下面的命令。

```sh
node examples/fieldfold/demo.mjs
```

| Case · 场景 | Expected result · 预期结果 |
| --- | --- |
| Healthy bilingual site · 正常双语站 | Six checks pass · 六项通过，退出码 0 |
| Broken language link · 语言链接错位 | Identifies the page and URL · 定位页面与错误地址，退出码 1 |
| Missing build · 缺少构建目录 | Skips the audit · 没有可验收的页面，退出码 2 |

The demo exits 0 when all three expectations match. It introduces faults only in temporary copies. For your own site, use the [QA guide](qa/README.md). A fresh checkout has no default `./dist` build.

三种情况全部符合预期，演示程序才返回成功。示例只在临时副本中制造故障。检查自己的网站时，先配置实际构建目录，再按 [QA 使用说明](qa/README.md) 执行。

[案例源码与操作步骤 · Fieldfold](examples/fieldfold/README.md) · [手机宽度预览 · Mobile viewport](examples/fieldfold/preview/mobile.png) · [交接记录 · Handoff](examples/fieldfold/CURRENT_HANDOFF.md)

![Fieldfold 折野，中文桌面预览，切换到余烬红封面](examples/fieldfold/preview/desktop.png)

## 目录

```text
skills/        1 个总流程 + 7 个模块（SKILL.md、references/、scripts/、agents/）
docs/          新网站快速搭建入口（含可复制指令与新站 Brief 模板）
examples/      可在本机打开、复现错误和重新生成的中英双语案例
qa/            可选：通用站点检查脚本（hreflang、sitemap、JSON-LD、翻译一致性、资源压缩、SEO 基础）
validation/    Python 工具与 Node.js 站点检查的离线回归测试
```

## 模块

| 模块 | 调用名称 | 用途 |
|---|---|---|
| 总流程 | `$website-delivery-agentic` | 路由阶段、验证前置条件、恢复进度与交接 |
| 项目与事实 | `$site-project-intake` | 目标、商业事实、素材来源、范围与验收 |
| 品牌与界面 | `$site-brand-ui` | 响应式页面、组件、状态和品牌图标 |
| 构建与多语言 | `$site-build-i18n` | 路由、字典、字体、缓存与可重复构建 |
| 本机询盘 | `$site-local-inquiry` | 本机草稿、可选本机账户、联系应用交接 |
| 搜索与 AI 阅读 | `$site-search-readiness` | canonical、sitemap、robots、结构化数据、真实抓取边界 |
| 性能与验收 | `$site-performance-qa` | 固定样本、低分诊断、功能与视觉证据 |
| 发布与运维 | `$site-release-ops` | 可审阅发布包、授权、正式站验证、回退与交接 |

建议顺序：项目事实 → 品牌界面 → 构建多语 → 可选本机询盘 → 搜索准备 → 性能/功能 QA → 授权发布 → 正式站验证。发现问题回到有证据指向的阶段。小任务只进入相关模块。

## 使用

1. 把 `skills/` 下八个目录复制到所用工具支持的 Skills 目录（例如 `~/.agents/skills/` 或项目内的 skills 目录），再核对工具是否真的发现了它们。
2. 如果工具不会自动发现 Skills，直接让助手按路径读取 `skills/website-delivery-agentic/SKILL.md`。
3. 新建网站时，从 [docs/NEW-WEBSITE-START.md](docs/NEW-WEBSITE-START.md) 开始，填写新站输入。
4. 需要站点检查时，按 [qa/README.md](qa/README.md) 配置并运行；不使用 `qa/` 也不影响技能包本身。

调用示例：

```text
使用 $website-delivery-agentic，基于当前项目的真实源码与资料继续网站建设。
先核对当前状态和已有决策，按本次目标选择需要的阶段。
完成本地实现和验证；发布等外部动作按已有明确授权执行。
```

## 本地工具

三个工具只用 Python 标准库，不联网：

- `skills/website-delivery-agentic/scripts/workflow_state.py`：记录阶段进度与文件证据，发现过期证据。见 [状态协议](skills/website-delivery-agentic/references/state-protocol.md)。
- `skills/site-performance-qa/scripts/summarize_audits.py`：汇总性能样本，拒绝漏样本、混版本、混设备，保留低分。见 [验收协议](skills/site-performance-qa/references/acceptance.md)。
- `skills/site-release-ops/scripts/release_manifest.py`：检查敏感文件名与目录，生成并核对发布文件哈希。

运行测试：

```bash
node --test validation/qa-inputs.test.mjs validation/fieldfold.test.mjs
node examples/fieldfold/demo.mjs
python3 -B -m unittest discover -s validation -p 'test_*.py'
```

这些工具不替代人的授权、内容审查或真实测量。

## 证据边界

一项检查通过不代表另一项通过：构建成功不等于网站上线；HTTP 200 不等于内容正确；模拟 UA 不等于厂商真实抓取；IndexNow 接收不等于收录；单次高分不等于稳定性能。

新项目不默认沿用任何既有项目的品牌、配色、语言数量、托管平台、字体或本机账户。用户资产、事实、工具能力和当前授权决定具体实现。

## License

MIT，见 [LICENSE](LICENSE)。
