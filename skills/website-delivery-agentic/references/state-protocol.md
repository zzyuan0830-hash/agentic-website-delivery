# 状态协议与恢复

此脚本是流程记录器，不是独立 LLM 运行服务。实际工作由调用 Skill 的 AI 完成。它不联网、安装软件、执行构建、发送消息或发布网站。

依赖：Python 3 标准库。用户应先确认当前可用 Python，不能复制案例机器的绝对缓存路径。

在真正项目目录初始化；已存在 state 时不覆盖：
```text
python scripts/workflow_state.py init --project-root PROJECT --name "Brand site" --scope "Public showcase; no checkout"
python scripts/workflow_state.py status --project-root PROJECT
```

小任务只选相关阶段：
```text
python scripts/workflow_state.py init --project-root PROJECT --name "Brand icon" --scope "Local icon replacement" --stages brand-ui,build-i18n,performance-qa,release-ops
```

记录实际完成证据；evidence 必须是项目内相对文件，不能指向凭据：
```text
python scripts/workflow_state.py record --project-root PROJECT --stage brand-ui --status done --summary "Approved local icon preview and scope" --evidence docs/icon-review.json
python scripts/workflow_state.py verify --project-root PROJECT
```

状态：todo、doing、ready、blocked、done、skipped。done 要求证据和前置已完成；skipped 必须有原因，并由 Agent 判断与任务吻合。ready 表示可审阅，不表示已发布。release-ops 的 done 另须实际用户授权记录和生产证据；参数不是权限来源，不能自造授权。

修改现有状态前生成时间戳备份；同内容重写幂等。上游阶段内容变化会使已完成下游变成 blocked；证据文件哈希变化时 verify 报错而不自动替用户验收。恢复后阅读实际产物、日志和状态，再决定下一步，不仅相信 hash。

默认状态位于项目 `.website-workflow/state.json`，必须排除在上传目录外。已有 canonical task tracker 仍优先；只有跨工具恢复确有用途时使用这个项目状态文件，避免双重记录争夺来源。
