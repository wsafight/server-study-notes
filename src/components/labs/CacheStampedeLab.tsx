import { useState } from 'react';
import { Choice, LabFrame, Metric, Range } from './LabFrame';

const strategies = ['直接回源', 'Singleflight 合并', '逻辑过期与异步刷新'];

function Experiment() {
  const [concurrency, setConcurrency] = useState(400);
  const [latency, setLatency] = useState(120);
  const [strategy, setStrategy] = useState(0);
  const pool = 80;
  const queries = strategy === 0 ? concurrency : 1;
  const batches = Math.ceil(queries / pool);
  const stale = strategy === 2;
  const status = batches > 1 ? 'warn' : 'ok';

  return (
    <>
      <div className="ssn-segmented">
        {strategies.map((label, index) => <Choice key={label} active={index === strategy} onClick={() => setStrategy(index)}>{label}</Choice>)}
      </div>
      <div className="ssn-lab-controls">
        <Range label="同一热点键的并发请求" min={20} max={1000} step={20} value={concurrency} display={`${concurrency} 个`} onChange={setConcurrency} />
        <Range label="单批查询耗时" min={20} max={500} step={20} value={latency} display={`${latency} ms`} onChange={setLatency} />
      </div>
      <div className="ssn-kpi-grid" aria-live="polite">
        <Metric label="回源查询数" value={queries} status={status} />
        <Metric label="初始排队数" value={Math.max(0, queries - pool)} />
        <Metric label="最后一批等 DB 的时间" value={`${stale ? 0 : latency * batches} ms`} />
        <Metric label="返回内容" value={stale ? '旧值' : '查询结果'} />
      </div>
      <div className={`ssn-callout is-${status}`}>
        {strategy === 0 ? `全部请求同时未命中，80 个连接分 ${batches} 批执行。可尝试合并回源。`
          : stale ? `请求不等待 DB，后台刷新约需 ${latency} ms。需明确最大可接受旧值时间和刷新失败策略。`
          : '同一实例共用一次查询，等待者也会受到慢查询和失败的影响。不同实例仍可能分别回源。'}
      </div>
    </>
  );
}

export default function CacheStampedeLab() {
  return (
    <LabFrame name="redis-stampede" title="热点键失效与缓存击穿"
      model="假设同一实例的请求同时到达，连接池有 80 个空闲连接，每批耗时相同。异步刷新只发起一次且旧值仍在。仅估算请求等待数据库的时间，不含缓存和网络耗时。用连接池排队数、回源计数和返回版本核对。">
      <Experiment />
    </LabFrame>
  );
}
