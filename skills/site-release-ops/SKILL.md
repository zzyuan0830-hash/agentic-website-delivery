---
name: site-release-ops
description: Prepare a reviewable website release, execute it only within explicit target-specific authorization, verify production content and configuration, and leave rollback and operational handoff evidence.
---

# Site Release and Operations

延续当前有效托管和构建方式；不要因为有另一个连接器就迁移平台、接入另一仓库或创建替代项目。

1. 读实际部署对象、域名、账户、分支/上传路径、当前生产版本和授权。Git 修改先查工作区；提交、push 和发布分别遵守用户约束。
2. 先备份受影响配置与当前发布证据；完成构建和必要本地 QA，生成确切候选清单。只把指定 public root 纳入上传，扫描私有文件、凭据和无关资料。脚本 [release_manifest.py](scripts/release_manifest.py) 可生成/核验无凭据文件清单，但不能替代人工内容审阅。
3. 给出目标、可审阅内容、文件范围、验证结果、已知限制与回退依据。检查用户是否已经对本次范围明确授权；没有时停在外部操作之前，继续独立本地工作。
4. 执行已授权发布并保留部署 ID、状态、时间和资源清单；不上传项目根目录。发布失败先确认是否已有部分成功，不盲目重复。
5. 通过正式 HTTPS 域名验证：实际页面内容、资源哈希、重定向、关键流程、控制台以及必要的重复性能测量。服务返回 200、部署 API success、DNS 解析和证书生效都只是各自的证据。
6. 发布后更新当前状态，把旧发布明确标成历史；不覆盖原始测量。交接中列 Goal、State、Decisions、Changes、Validation、Open Issues、Next Action、Risks。

Cloudflare 场景的诊断和 CSP/统计注意点见 [Cloudflare 发布边界](references/cloudflare.md)。其他平台沿用其实际项目机制，不直接套用该案例命令。

回退是新的线上操作，仍核对当前授权和目标；不要擅自改写 Git 历史、删分支、停统计或变更安全权限。
