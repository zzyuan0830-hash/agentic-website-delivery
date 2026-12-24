---
name: site-build-i18n
description: Implement or maintain a reproducible website build, shared components, multilingual routes and dictionaries, responsive assets, local fonts, and cache-safe release references.
---

# Site Build and i18n

基于已有架构实现，不默认迁移框架或托管平台。先找到生效源码、生成目录、构建顺序和发布根目录。

1. 改源文件而非只补生成文件。必要的临时产物补丁也必须同步生成路径，重建后再验证。
2. 共享导航、页脚、账户和产品组件保持单一来源；本次任务不借机重构无关代码。路由、canonical、语言切换和真实内容路径一起设计。
3. 用语言字典与稳定键管理功能文案；覆盖正文、菜单、状态、错误、按钮、动态询盘、ARIA 和每页元数据。语言回退不得掩盖缺译；校验缺键、占位符、路径和可见语言。
4. 对图片做响应式尺寸与格式回退，保留用户原件；为图片明确宽高。关键资源 preload 必须匹配真正会使用的资源和跨域属性，先验证再添加。
5. 本地字体保留许可、来源、字形和布局特征。需要子集化时依据实际可见及交互文本收集字符；动态输入不能被静态子集误截断。详见 [构建与字体协议](references/build-contract.md)。
6. 按项目的完整构建链生成并检查链接与资源。使用内容文件名或版本引用处理长缓存；版本生成应幂等，同一次构建不可混用不同 CSS/JS/import 版本。

验收不依赖“文件数看起来正确”：检查语言与路由矩阵、完整资源图、无意暴露的源码/备份、与原资产的约束。提交前展示精确 Git 范围并遵守用户确认要求。
