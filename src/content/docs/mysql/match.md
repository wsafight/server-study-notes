---
title: 使用 MATCH AGAINST 进行全文检索
description: 介绍 MySQL 全文索引的创建、检索模式、中文 ngram 分词、性能边界与生产注意事项。
---

`MATCH ... AGAINST` 基于 `FULLTEXT` 索引执行倒排全文检索，比在长文本上使用 `LIKE '%keyword%'` 更适合关键词搜索，但在分词精度、排序灵活性和写入成本上有明确边界。

## 创建全文索引

```sql
CREATE TABLE articles (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  title VARCHAR(200) NOT NULL,
  body TEXT NOT NULL,
  PRIMARY KEY (id),
  FULLTEXT KEY ft_title_body (title, body)
) ENGINE = InnoDB;
```

`MATCH(...)` 中的列清单必须与 `FULLTEXT` 索引定义的列完全一致，否则查询无法使用该全文索引。

## 两种常见检索模式

自然语言模式（默认）会按词频与逆文档频率计算相关度：

```sql
SELECT
  id,
  title,
  MATCH(title, body) AGAINST('database index') AS score
FROM articles
WHERE MATCH(title, body) AGAINST('database index')
ORDER BY score DESC
LIMIT 20;
```

布尔模式支持必须包含（`+`）、排除（`-`）和前缀匹配（`*`）等语法：

```sql
SELECT id, title
FROM articles
WHERE MATCH(title, body)
      AGAINST('+mysql +index -oracle' IN BOOLEAN MODE);
```

## 中文检索与 ngram 解析器

默认解析器按空格和标点切词，无法直接切分无空格中文。中文文本通常需要使用 InnoDB 内置的 `ngram` 解析器：

```sql
CREATE FULLTEXT INDEX ft_title_body
ON articles (title, body) WITH PARSER ngram;
```

使用 `ngram` 时需关注两个核心参数：

- `ngram_token_size`（默认 `2`）：决定切词窗口长度。搜索词短于 `ngram_token_size` 时无法命中索引；调小为 `1` 会显著放大倒排索引体积与误召回。
- 停用词表（`innodb_ft_enable_stopword` / `innodb_ft_server_stopword_table`）：包含停用词的短语可能被忽略，需结合业务验证。

## 生产边界与常见陷阱

1. **参数变更必须重建索引**：修改 `innodb_ft_min_token_size`、`ngram_token_size` 或停用词表后，已有索引不会自动生效，需执行 `OPTIMIZE TABLE` 或重建 `FULLTEXT` 索引。
2. **写入与缓存维护开销**：InnoDB 全文索引内部维护多张辅助倒排表与缓存（`innodb_ft_cache_size`），高频更新长文本表会带来明显的写入放大与锁竞争。
3. **与普通 `WHERE` 条件组合成本**：全文索引不支持与普通 B+ 树列组成联合索引。若同时按 `tenant_id`、`status` 和创建时间过滤排序，过滤后的数据量仍可能触发大量回表。
4. **何时改用专用搜索引擎**：当业务需要同义词、拼音纠错、自定义权重、聚合分面（Facet）、高亮片段或跨表亿级文档检索时，应评估 Elasticsearch / OpenSearch / Meilisearch，而不是继续在 MySQL 内强行扩展。
