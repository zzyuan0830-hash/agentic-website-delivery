---
name: website-delivery-agentic
description: Coordinate a website from verified brief and brand assets through implementation, multilingual QA, search readiness, performance measurement, authorized release, and handoff. Use for end-to-end site delivery or resuming a multi-stage website project.
---

# Website Delivery Agentic

以可复核产物推进建站，而不是以聊天中的“已完成”推进。这个 Skill 是由当前 AI 执行的总流程，不是常驻服务、独立模型或自动发布机器人。

## 开始与恢复

1. 确认当前项目目录、实际源码、构建产物、线上项目和最近一次有效发布证据。先读当前任务和局部项目规则；历史案例仅作线索。
2. 读取项目已有状态和交接，优先沿用。若没有，使用 [状态脚本](scripts/workflow_state.py) 建立最小状态记录，调用方式见 [状态协议](references/state-protocol.md)。不要为了使用本流程而迁移目录或重写已有系统。
3. 把目标拆成当前需要的阶段和验收项。小修只进入相关模块，不强制重跑全流程。性能测量完成与性能目标达标可以是不同状态。
4. 核对可用工具、权限、依赖、备份和 Git 工作区；通过现有连接器或项目脚本完成工作。没有工具时记录真实缺口，不声称能力已注册或线上已运行。

## 模块路由

以下同级 Skills 随本包安装；只加载当前需要的模块。如被单独复制而缺少模块，先定位现有等效能力，无法满足才说明缺失。

| 阶段 | Skill | 进入条件 | 交付证据 |
|---|---|---|---|
| 项目与事实 | [site-project-intake](../site-project-intake/SKILL.md) | 新建站、资料不完整、接手旧站 | Brief、事实包、素材来源、范围与未知项 |
| 品牌与界面 | [site-brand-ui](../site-brand-ui/SKILL.md) | 需要视觉或交互设计 | 设计约束、页面与状态、可审阅预览 |
| 构建与多语言 | [site-build-i18n](../site-build-i18n/SKILL.md) | 设计和路由已明确 | 可重复构建、字典、资源与语言检查 |
| 本机询盘 | [site-local-inquiry](../site-local-inquiry/SKILL.md) | 明确只需浏览器本地草稿 | 本机数据边界、询盘流程与失败处理 |
| 搜索与 AI 可读性 | [site-search-readiness](../site-search-readiness/SKILL.md) | 有稳定公开路由 | 元数据、索引策略、爬虫访问证据 |
| 性能与验收 | [site-performance-qa](../site-performance-qa/SKILL.md) | 有可审阅构建或线上版本 | 功能/布局/性能各自的证据与结论 |
| 发布与运维 | [site-release-ops](../site-release-ops/SKILL.md) | 候选包可复核 | 授权、发布清单、线上回读、回退与交接 |

## 执行循环

按“读取当前状态 → 最小实现 → 针对性验证 → 修正 → 记录证据 → 下一阶段”执行。发现失败时回到有证据指向的阶段；不要同时扩大到无关架构、托管或账号。独立阶段可在用户/环境允许时并行，先明确写入所有权；共享文件和线上环境串行处理。

若当前任务是响应或下载波动诊断，进入性能模块的只读网络诊断模式，先检查测量能力与耗时阶段。诊断完成、根因确认和性能达标分别记录；未经证据与相应授权，不自动转为代码修改、清缓存或重新发布。

满足本地验收后，先形成具体发布包、目标、文件清单、风险和回退依据。发布、DNS/WAF/统计、消息发送、费用和权限变更须核对本次明确授权；已有授权只覆盖原对象与范围。缺少授权时完成所有可独立的本地工作，并把外部步骤标记为等待授权。

一项测试通过不替代另一项：构建成功≠网站上线；HTTP 200≠内容正确；模拟 UA≠厂商真实抓取；IndexNow 接收≠收录；本机账号≠云端身份；单次高分≠稳定性能。

结束时分别报告已交付、验收未过、未验证和等待用户动作。交接保留 Goal、State、Decisions、Changes、Validation、Open Issues、Next Action、Risks。状态脚本只维护证据和进度，不发网络请求，不授予操作权限。

## 按需参考

- 需要用结构化记录恢复：读 [状态协议与脚本](references/state-protocol.md)。
- 需要阶段输出模板：读 [交付协议](references/delivery-contract.md)。
