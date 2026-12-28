---
name: site-performance-qa
description: Measure website performance and diagnose response or download variability against a specific build or deployment. Preserve all samples and separate network diagnosis, functional, visual, lab, and real-user acceptance evidence.
---

# Site Performance and QA

## 交接已有静态构建

若项目包含本仓库的 `qa/` 工具，先在目标项目的工作目录核对实际构建根、配置文件、语言和当前版本，再运行 `node qa/run-all.mjs --summary-json`。工具放在外部时用脚本的实际路径。各配置路径以执行命令的工作目录为准。检查失败时去掉 `--summary-json` 查看定位信息。

记录 `status`、`reportOnly`、`exitCode` 和每项 `checks`。缺少构建或必需项被跳过时，先补齐输入。只生成报告时即使进程退出码为 0，也可能有失败项。逐项说明可选检查被跳过的原因。将结果与当前版本、站点目录和受测语言一同保存在本机交接记录里。

## 功能与性能复核

先绑定受测 URL、语言、资源版本和部署，再谈分数。新发布后旧版评分只作历史比较。

1. 读取用户的目标和实际工具能力。区分只测量、诊断、优化或验收；不能因目标未达就无边界改造。现成项目 QA 和性能工具优先复用。
2. 约定有限的采样方案：同 URL、device profile、节流、缓存条件和版本；仅在工具与用户允许时刷新测量。多个语言分别统计，保留所有失败/低分，不循环到出现满意结果才停。
3. 保存原报告及时间、配置、LCP/FCP/TBT/CLS/Speed Index；若只有摘要，明确没有完整 trace、独立缓存证明或 CrUX。采样统计可用 [报告汇总脚本](scripts/summarize_audits.py)，输入协议见 [验收协议](references/acceptance.md)。
4. 诊断优先看低分样本的 LCP 元素、TTFB/加载/渲染分解、资源发现顺序、字体和图片下载、长任务与布局偏移。分数低不自动证明 JS 重、字体错或 CDN 慢；没有细节时把因果列为未知。
   当出现响应/下载波动、跨地点对照、连接超时或处理节点差异时，按需读取 [网络交付诊断](references/network-diagnosis.md)。先核实工具是否完整下载、计时口径和实际测试位置，再设计有限只读采样；不要先把网络长尾归因到页面代码。
5. 只修改证据支持的瓶颈，保留品牌、功能与安全；先基线再最小改动，再同条件回归。缩图、子集、懒加载、preload、缓存都要验证真实效果。已有 0ms 节省项不凭空当成优化重点。
6. 用户统计和 CSP 的冲突要分别定位脚本来源、策略和上报状态。停用统计、改变安全策略、WAF 或托管属于另外的外部操作，不自动包含在“提速”授权里。

功能、视觉、可访问性与性能各自给结论。浏览器请求的 viewport 设置须与实际 innerWidth 核对；不能给同一个 1280px 截图贴上手机标签。实验室有限样本通过不等于所有设备、未来或真实访客稳定通过。

达到预设样本量后停止无改动重测。未达标时报告低分、已确认原因、未知原因、缺少证据和下一步；测量任务可以完成，性能目标仍为未通过。

新证据若需要补充对照，先写明要区分的假设、额外样本上限与停止条件，作为独立组保留；不替换已有失败或把补测混成原定验收。工具尚未启动的准备失败与已发出请求的失败分开记录，恢复时只继续未执行的槽位；结果未知的探测创建请求先核对已有任务，不盲目重发。
