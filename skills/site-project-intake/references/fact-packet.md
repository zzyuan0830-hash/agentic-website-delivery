# 事实与资产协议

Brief 只保留：目标受众与动作、站点类型、已确认品牌约束、页面/语言、输入资产、验收、外部操作边界、当前问题。

事实表字段：`subject / claim / value / source / source_date / status / publishable / open_question`。

- `status` 可用 confirmed、source-supported、pending、contradicted；保留来源相互矛盾的范围。
- 产品需要的字段由页面用途决定。展示名称可以先有，未核实价格、年份、产地、MOQ 或交期不自动补齐。
- 公司注册地址、运营主体、工厂角色、发货地分别记录，不能互相替代。
- 联系方式只复用用户指定的公开渠道；不得把项目里的私有客户资料做成通用模板。

素材表字段：`path / role / source_kind / license_or_authorization / allowed_edits / sha256_if_needed / derivative_paths`。

概念图标注为概念；参考照片不能说明真实生产过程。对完整性要求高的品牌插画记录哈希；纯文字一次性小改不必生成复杂资产登记系统。

交接例：已确认目标是品牌与询盘展示站；购物延后；可公开产品名称有来源，价格与运费逐单确认；原品牌插画不可重绘；网站配色以最近批准预览为准。该例仅示范边界，不设定所有项目的默认方向。
