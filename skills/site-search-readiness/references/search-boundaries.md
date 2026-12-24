# 搜索与边缘边界

IndexNow：从当前 sitemap 生成去重的规范 URL 清单，核对 host 与公开所有权证明；先产出 dry-run，只有明确授权后提交。保留原响应，不将 200/202 或通知成功解释为已收录。失败先理解，不重复批量通知。

Search Console / Bing Webmaster Tools：以实际后台状态为准；若用户选择人工验证，提供精确操作与已有域名配置依据。不要把“流程已写好”记为“验证成功”。DNS 写入和账号操作分别核对权限。

爬虫与 WAF：
- 查官方文档与 IP 来源，区分训练抓取、搜索抓取和用户请求访问。
- 找到实际命中规则与证据，再提出限定官方来源、对应 UA、公开路径及 GET/HEAD 的最小规则；不对账户或整个站点开放跳过。
- 修改前备份并明确受影响对象；修改后回读配置和请求；真实厂商日志仍需独立核验。
- 保留无关 Bot、安全和训练设置；不把放宽访问当作性能优化的默认步骤。

参考入口（执行时复核当前版本）：
- https://developers.google.com/search/docs/crawling-indexing/robots/intro
- https://www.indexnow.org/documentation
- https://developers.cloudflare.com/waf/

不承诺收录时间、排名或 AI 推荐；如需持续观察，由用户明确授权建立监测任务，按有意义变化通知。
