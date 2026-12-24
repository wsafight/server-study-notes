---
title: 使用 GROUP_CONCAT 聚合分组内容
description: 说明 GROUP_CONCAT 的排序、去重、长度限制以及适用边界。
---

`GROUP_CONCAT()` 可以把同一分组中的多行值拼接为一个字符串，适合生成后台展示用的标签列表、简短摘要等结果。

```sql
SELECT
  department_id,
  GROUP_CONCAT(
    DISTINCT user_name
    ORDER BY user_name ASC
    SEPARATOR ', '
  ) AS user_names
FROM users
GROUP BY department_id;
```

## 使用要点与常见坑

- **分隔符**：默认为英文逗号 `,`，可通过 `SEPARATOR` 自定义；如果字段内容本身可能包含逗号，直接拼接会导致下游拆分出错。
- **结果顺序**：不显式指定函数内部的 `ORDER BY` 时，拼接顺序没有保证，会随执行计划变化。
- **NULL 处理**：`NULL` 会被自动忽略；若分组内全部为 `NULL`，则返回 `NULL`。
- **去重开销**：`DISTINCT` 与 `ORDER BY` 会引入额外排序或内存临时表成本。
- **静默截断风险**：返回值字节长度受 `group_concat_max_len` 限制（默认值仅 **1024 字节**，按 UTF-8 中文算约 300 多字），超出后会被**直接截断**并仅产生一条 Warning，应用层若不检查很容易把残缺数据当作完整结果落库。

查看并按需在会话级调大上限（不建议盲目调到极大值以免撑爆单连接内存）：

```sql
SHOW SESSION VARIABLES LIKE 'group_concat_max_len';
SET SESSION group_concat_max_len = 65536;
```

## 适用边界与替代方案

- 如果需要保留结构化数组供下游反序列化，在 MySQL 8.0+ 中优先考虑 `JSON_ARRAYAGG()`，避免分隔符转义和字符编码歧义。
- 当单个分组可能包含成百上千条明细时，不要在数据库里拼超大字符串，应直接返回明细行并在应用层分页或流式组装。
