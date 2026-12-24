---
title: 低基数列什么时候适合建索引
description: 从数据分布、查询比例和联合索引理解状态、布尔等低基数列的索引价值。
---

低基数列只有少量不同值，例如订单状态（`pending` / `paid` / `closed`）或软删除标记。很多团队把“区分度低就不要建索引”当成铁律，但这忽略了**数据分布倾斜**与**联合索引排序/覆盖**两个关键因素。

## 什么时候有价值

1. **极度倾斜的稀疏值查询**：假设任务表中 99.9% 的记录已经完成（`done`），只有 0.1% 处于待处理（`pending`）。如果业务高频拉取待执行任务，索引能直接跳过 99.9% 的历史行：

```sql
SELECT id, scheduled_at
FROM jobs
WHERE status = 'pending'
  AND scheduled_at <= NOW()
ORDER BY scheduled_at, id
LIMIT 100;
```

2. **作为联合索引前导列消除排序与回表**：

```sql
CREATE INDEX idx_jobs_status_schedule
ON jobs (status, scheduled_at, id);
```

该索引不仅快速定位稀少的 `pending` 行，还天然按 `(scheduled_at, id)` 有序且包含全部查询列，避免回表和 `Using filesort`。

## 什么时候反而有害

- **各值分布均匀且无排序/覆盖收益**：如男女比例 50%/50% 的单列索引，回表随机 I/O 成本往往高于顺序全表扫描，优化器大概率弃用，索引却持续拖慢写入并占用 Buffer Pool。
- **热值高频变更**：状态列在短生命周期内反复变更会导致二级索引频繁分裂与清理，放大写放大。

## 验证方式

- 按值统计真实行数与增长趋势（`SELECT status, COUNT(*) FROM jobs GROUP BY status`），不只看 `Cardinality`。
- 在接近生产分布的数据上运行 `EXPLAIN ANALYZE`，对比建索引前后的实际扫描行数与耗时。
- 当数据高度倾斜导致优化器误判计划时，检查统计信息并在 MySQL 8.0+ 评估直方图（Histogram）。
- 综合评估写入吞吐、存储体积和 Buffer Pool 命中率成本。
