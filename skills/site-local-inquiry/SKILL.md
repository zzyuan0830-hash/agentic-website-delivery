---
name: site-local-inquiry
description: Build browser-local inquiry drafts and optional local account interfaces for a showcase website, with explicit data-storage boundaries, safe contact handoff, and tested failure states. Not a server authentication or checkout implementation.
---

# Site Local Inquiry

仅在用户目标适合本机草稿时使用；真实登录、跨设备同步、后台客户管理或收款需要独立架构与权限决策。

1. 先判断是否真的需要密码。简单草稿可不设账号；已有本机账号要保护存储格式与用户数据，不擅自清空或迁移。
2. 明示数据只保存在当前浏览器/域名，清理数据会丢失；邮箱标识不证明所有权；没有云端验证、找回和同步时不提供误导入口。不要把本机密码派生描述成服务器安全认证。
3. 生成询盘内容时只使用已确认产品资料与用户输入。提供可见预览和复制；打开 Email/WhatsApp 等联系入口不等于发送。未经明确授权不发送真实消息。
4. 将持久数据、当前标签页会话和 UI 状态分开；处理存储拒绝、写入失败、损坏数据和注入内容。若已有密码派生，遵守当前项目安全方案，不复制旧案例迭代次数作为通用安全标准。
5. 覆盖访客生成、保存、刷新、退出重登、账号隔离、错误输入、空状态、多语言、键盘及密码显隐/清空。合成测试数据用 example.test 等明确测试标识，不借测试操作真实客户记录。

完成时说明哪些是本机功能，哪些需要后端；不要把 localStorage 询盘当 CRM 入库，不报告虚假的消息送达、付款或订单。具体检查矩阵见 [本机状态与验证](references/local-state.md)。
