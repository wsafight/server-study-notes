---
title: 正确使用 COUNT 统计行数
description: 说明 COUNT 各种写法的语义、InnoDB 执行特点和大表计数方案。
---

不同 `COUNT` 写法首先是**语义区别**，不存在适用于所有查询的固定性能排序。

```sql
SELECT COUNT(*) FROM orders;
SELECT COUNT(order_id) FROM orders;
SELECT COUNT(paid_at) FROM orders;
```

- `COUNT(*)` 统计满足条件的行，包括含有 `NULL` 的行。
- `COUNT(column)` 只统计该列不为 `NULL` 的行；如果列允许 `NULL`，执行器必须读取并判空。
- `COUNT(1)` 统计常量表达式非 `NULL` 的行，在 InnoDB 中与 `COUNT(*)` 等价，但语义可读性不如 `COUNT(*)`。
- `COUNT(DISTINCT column)` 会去重并忽略 `NULL`，通常需要排序或临时哈希表，开销明显高于普通计数。

统计行数时优先使用能够直接表达意图的 `COUNT(*)`。MySQL 优化器会根据成本选择合适的访问路径，不能依赖 `COUNT(*) > COUNT(1) > COUNT(主键)` 之类的经验排序。

## InnoDB 的执行特点

InnoDB 需要遵守 MVCC 可见性规则，不同事务在同一时刻看到的行数可能不同，因此无法像 MyISAM 一样直接维护一个全局精确表行数。无条件 `COUNT(*)` 仍需要扫描可见记录，优化器通常会选择体积最小的非空二级索引（而非包含完整行数据的聚簇索引）以减少页读取量。

带过滤条件时，应让条件能够命中合适的索引，尽量在索引内完成计数：

```sql
CREATE INDEX idx_orders_status ON orders (status);

SELECT COUNT(*)
FROM orders
WHERE status = 'pending';
```

## 大表计数的常见工程方案

| 场景 | 推荐方案 | 适用边界与注意事项 |
| --- | --- | --- |
| 分页展示总数 | 改为游标分页（Keyset Pagination），或只显示“下一页/约 N+ 条” | 避免深分页加全量 `COUNT(*)` 双重拖慢数据库 |
| 后台监控/运营看板 | 读取 `information_schema.TABLES.TABLE_ROWS` 或定期离线汇总 | 统计信息为采样估算，误差可达 40%～50%，不可用于账务 |
| 高频精确计数（如待办数） | 独立计数表 + 事务内原子增减，或通过 CDC/消息异步维护并定时对账 | 需注意热点行锁竞争，必要时分槽（sharded counter）聚合 |
| 实时分析型多维计数 | 同步至列存/分析引擎（如 DuckDB / ClickHouse） | 避免把大范围扫描压在在线 OLTP 主库上 |

上线前用 `EXPLAIN` 确认是否出现 `Using index`（覆盖索引扫描）以及实际扫描行数；当全表计数已成慢查询常客时，通常说明产品交互或数据模型需要重构，而不是继续调优单条 SQL。
