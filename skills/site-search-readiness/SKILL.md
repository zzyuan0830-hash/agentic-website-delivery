---
name: site-search-readiness
description: Prepare public website routes and content for search and user-requested AI reading, including canonical and multilingual metadata, sitemap, robots, structured data, and evidence-based crawler diagnostics.
---

# Site Search Readiness

把可访问、可抓取、提交、收录、排名和被 AI 引用当作不同状态分别验证。

1. 确认规范域名、HTTP/HTTPS、apex/www 和旧路径重定向，检查路径与查询参数是否保留。统一 canonical、OG URL、hreflang、sitemap 和 robots Sitemap。
2. 每个公开页有合适的标题、描述、语义结构和可见正文；结构化数据仅使用页面真实支持的事实，不制造价格、库存、评分或交易能力。
3. 区分公开内容、账户、内部工具和草稿。noindex 和 sitemap 排除是索引策略，不能代替访问控制。
4. AI 阅读需要时可提供简洁 llms.txt、可访问导航和机器可读描述；这些文件和 Agentic 测试分数不保证平台采用或引用。
5. 爬虫访问问题分别检查 robots、托管边缘规则、WAF、实际响应和来源日志。User-Agent 模拟只验证该请求条件，不能证明是真实厂商抓取。授权变更前必须准备窄范围方案。

站长平台验证、IndexNow 和边缘规则的程序见 [搜索与边缘边界](references/search-boundaries.md)。使用当前官方资料校对平台行为；不因旧案例曾调整过设置而重复授权。

发布前可用仓库内的 `gate/release-gate.mjs` 做离线失败即停的多语言 SEO/GEO 检查。需要线上证据时再加 `--live <base-url>`，并分别记录 robots 策略、HTTP 响应和模拟 UA 探测。

输出一张状态表：本地配置、线上可读、提交响应、平台验证、真实抓取、收录/引用；未知保留未知，不能用 HTTP 200 或配置回读替代最终状态。
