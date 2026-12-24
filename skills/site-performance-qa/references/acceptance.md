# 性能验收协议

本协议及汇总脚本用于完整的页面性能评分样本。只读网络诊断按 [网络交付诊断](network-diagnosis.md) 保存阶段时序和完整性，不为凑齐本协议而虚构评分、LCP或其他页面指标。

输入 JSON：`deployment`、`target`（默认 90）、`samples_per_locale`（预先指定）、`samples`。

每个 sample 必须包含 `locale`、`round`、`url`、`strategy`、`measured_at`、`deployment`、`performance`、`lcp_ms`、`fcp_ms`、`tbt_ms`、`cls`、`speed_index_ms`。可加 `raw_report`。未知不填 0；工具失败另保留 error，并把完整采样结论标记未完成。

示例命令：
```text
python scripts/summarize_audits.py measurements.json --output summary.json
```

脚本拒绝少样本、重复轮次、混合版本或混合设备策略；输出每种语言全部分数、最小/中位/最大、>=90 与严格>90 两种结论，及最大 LCP。它不证明报告来源真实，也不生成新测量，不用于抹去低分。

若“稳定”指本轮固定五次均达到 90，提前明确这个有限定义；若指长期用户体验，则需要足够真实用户数据和时间窗口。不能将实验室 TBT 冒称现场 INP。

优化完成后，至少重验受影响的功能与关键布局。单纯测量不应新写镜像实现的无效测试。

官方依据：
- https://developer.chrome.com/docs/lighthouse/performance/performance-scoring
- https://developer.chrome.com/docs/devtools/performance
- https://web.dev/articles/vitals

报告解释：Lighthouse 说明分数受网络、设备等条件影响，应看分布。无 Opportunities 不代表性能已满分，也不证明具体资源没有瓶颈；完整低分 trace 才能支持更细因果分析。
