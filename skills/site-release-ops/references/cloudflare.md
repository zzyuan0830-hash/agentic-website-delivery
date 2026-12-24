# Cloudflare 发布边界

先辨别 Pages Direct Upload、Git 集成或 Workers；它们不是同一发布路径。用实际 API/控制台确认项目及生产部署；使用已存在的官方 CLI 或连接器，执行前读当前命令帮助，不依赖旧缓存路径。

域名验收分层：DNS 实际记录与公共解析 → TLS 有效 → 平台域名绑定 → HTTPS 正确内容 → canonical 重定向。522、pending 与有效证书可能并存，不能据其中一项宣布上线。注册商、nameserver、DNS 代理、绑定验证、回退各自核对授权；限次重试不变成无限授权。

安全与统计：
- 先定位脚本是源码、托管平台还是区域自动注入。无脚本的普通 HTTP 抓取不一定代表浏览器响应无注入。
- CSP 允许路径须针对真实需要；不为消除控制台错误而放开所有脚本或内联执行。
- 保留统计与停用统计是用户选择。脚本可加载、上报成功和后台入库分别验证；测试访问不代表真实客户数量。
- 邮箱混淆等托管改写可影响源码对比。仅对已观察到且已解释的转换做精确解码，不能用宽泛正则掩盖页面差异。

响应头验收按指令语义而非整串文本顺序比较，同时保留原始头。例如缓存期限、immutable、重新验证等指令须逐项解释；遇到实际冲突不能靠忽略字段判为通过。浏览器缓存、边缘缓存和内容版本分别核对。

若发布后出现响应/下载长尾，转入 [网络交付诊断](../../site-performance-qa/references/network-diagnosis.md)；缓存HIT、部署success与处理节点代码均不能单独证明端到端性能。发布内容/功能通过而性能目标失败时分别记录，不自动清缓存或回退。

操作前复核官方资料：
- https://developers.cloudflare.com/pages/get-started/direct-upload/
- https://developers.cloudflare.com/pages/configuration/custom-domains/
- https://developers.cloudflare.com/pages/configuration/debugging-pages/
- https://developers.cloudflare.com/web-analytics/faq/

发布文档不记录登录 Token、API key、Cookie、私钥或整份认证配置。回退记录保存部署标识与必要的脱敏配置，而不是凭据。
