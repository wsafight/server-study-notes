export interface GlossaryEntry {
  id: string;
  term: string;
  category: 'MySQL' | 'PostgreSQL' | 'Redis' | 'DuckDB' | 'Linux' | '网络' | '可靠性';
  short: string;
  productionImpact: string;
}

export const GLOSSARY: GlossaryEntry[] = [
  {
    id: 'mvcc',
    term: 'MVCC（多版本并发控制）',
    category: 'MySQL',
    short: '通过保留行的历史版本并结合事务快照判断可见性，让普通读操作不必阻塞写操作。',
    productionImpact: '长事务会阻止旧版本被回收，导致 InnoDB Undo 膨胀或 PostgreSQL 表膨胀（Bloat）。',
  },
  {
    id: 'read-view',
    term: 'ReadView（一致性视图）',
    category: 'MySQL',
    short: 'InnoDB 在快照读时生成的活跃事务快照，包含当前活跃事务列表与上下界事务 ID。',
    productionImpact: 'RR 下事务首次快照读创建并复用，RC 下每条语句重建，这是两者不可重复读差异的根源。',
  },
  {
    id: 'covering-index',
    term: '覆盖索引（Covering Index）',
    category: 'MySQL',
    short: '查询所需的所有列都已包含在二级索引中，无需再通过主键回表查聚簇索引。',
    productionImpact: '能把大量随机回表 I/O 降为零，但索引列过多会放大写放大和 Buffer Pool 占用。',
  },
  {
    id: 'next-key-lock',
    term: 'Next-Key Lock（临键锁）',
    category: 'MySQL',
    short: 'InnoDB 在 RR 隔离级别下用于防止当前读幻读的锁组合：记录锁 + 间隙锁（左开右闭区间）。',
    productionImpact: '未命中唯一索引或范围更新时容易锁住大段间隙，是线上并发写入死锁的常见诱因。',
  },
  {
    id: 'dead-tuple',
    term: 'Dead Tuple（死元组）',
    category: 'PostgreSQL',
    short: 'PostgreSQL 更新或删除行后遗留在堆表中的旧版本，直到没有活跃快照需要它时才能被 VACUUM 回收。',
    productionImpact: '高频更新表若 autovacuum 跟不上，会导致表体积膨胀、索引扫描变慢甚至触发事务 ID 回卷风险。',
  },
  {
    id: 'autovacuum',
    term: 'Autovacuum',
    category: 'PostgreSQL',
    short: 'PostgreSQL 后台自动清理进程，负责回收死元组空间、更新可见性映射与统计信息，以及冻结旧事务 ID。',
    productionImpact: '默认阈值对亿级大表往往触发过晚，需按表级参数（scale_factor / cost_limit）精细调优。',
  },
  {
    id: 'cache-stampede',
    term: '缓存击穿 / 惊群（Cache Stampede）',
    category: 'Redis',
    short: '高并发热点 Key 在失效瞬间，大量请求同时穿透缓存直击后端数据库。',
    productionImpact: '单纯加 TTL 无法避免，通常需结合互斥锁/单飞（Singleflight）、逻辑过期或提前异步续期。',
  },
  {
    id: 'big-key',
    term: 'Big Key（大 Key）',
    category: 'Redis',
    short: '单个 Key 的 value 体积过大或集合元素过多，导致序列化、网络传输和删除耗时显著放大。',
    productionImpact: '单线程命令执行期间会阻塞后续所有请求，引发 P99 延迟尖刺甚至主从复制超时。',
  },
  {
    id: 'row-group',
    term: 'Row Group（行组）',
    category: 'DuckDB',
    short: 'Parquet 文件中的水平分片单元，内部按列存储并附带 min/max 统计信息。',
    productionImpact: 'Row Group 过小会导致元数据膨胀与小 I/O 过多，过大则降低并发度并削弱谓词下推裁剪效果。',
  },
  {
    id: 'predicate-pushdown',
    term: '谓词下推（Predicate Pushdown）',
    category: 'DuckDB',
    short: '把 WHERE 过滤条件下推到扫描层，借助 Parquet Row Group 的 min/max 统计直接跳过无关数据块。',
    productionImpact: '在对象存储上能直接减少 HTTP Range 请求和下载字节数，对远程查询延迟影响巨大。',
  },
  {
    id: 'tail-latency',
    term: '尾延迟（Tail Latency / P99）',
    category: '可靠性',
    short: '请求耗时分布中最高 1%（P99）或 0.1%（P999）的延迟，反映最慢那批用户的真实体验。',
    productionImpact: '一次请求若并行扇出 N 个下游，整体变慢的概率会按 1-(1-p)^N 指数放大，均值正常但尾延迟已崩溃。',
  },
  {
    id: 'retry-storm',
    term: '重试风暴（Retry Storm）',
    category: '可靠性',
    short: '下游过载或变慢时，上游同步重试把流量成倍放大，导致下游彻底雪崩无法自愈。',
    productionImpact: '必须配合超时预算、指数退避 + 抖动（Jitter）、重试预算（Retry Budget）与熔断一起使用。',
  },
  {
    id: 'idempotency-key',
    term: '幂等键（Idempotency Key）',
    category: '可靠性',
    short: '由客户端生成并随写请求传递的唯一标识，服务端据此去重并返回一致结果。',
    productionImpact: '网络超时时客户端无法判断写操作是否已落库，没有幂等键的安全重试会导致重复扣款或重复下单。',
  },
  {
    id: 'hol-blocking',
    term: '队头阻塞（Head-of-Line Blocking）',
    category: '网络',
    short: '队列中前一个数据包或请求卡住，导致后面已经到达的数据也无法被及时处理。',
    productionImpact: 'HTTP/2 解决了应用层队头阻塞但仍受 TCP 丢包阻塞，丢包率高时 QUIC/HTTP3 优势更明显。',
  },
  {
    id: 'load-average',
    term: 'Load Average（平均负载）',
    category: 'Linux',
    short: 'Linux 中处于可运行状态（R）和不可中断睡眠状态（D，通常是磁盘 I/O）的平均任务数。',
    productionImpact: 'Load 高不等于 CPU 忙：若 mpstat/vmstat 显示 iowait 高或大量 D 状态进程，瓶颈往往在存储而非 CPU。',
  },
  {
    id: 'cgroup-throttling',
    term: 'CPU Throttling（CFS 限流）',
    category: 'Linux',
    short: '容器在单个 CFS 周期内耗尽 CPU quota 后被内核强制挂起等待下个周期的现象。',
    productionImpact: '即使宿主机整体 CPU 很闲，容器内多线程突发计算仍可能被限流导致明显的 P99 延迟抖动。',
  },
];

export const GLOSSARY_BY_ID: Record<string, GlossaryEntry> = Object.fromEntries(
  GLOSSARY.map((item) => [item.id, item]),
);
