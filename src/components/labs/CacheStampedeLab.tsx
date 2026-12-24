import { useMemo, useState } from 'react';
import { markLabExplored } from '../../lib/progress';

type Strategy = 'naive' | 'singleflight' | 'logical-expire';

export default function CacheStampedeLab() {
  const [concurrency, setConcurrency] = useState(400);
  const [dbLatencyMs, setDbLatencyMs] = useState(120);
  const [strategy, setStrategy] = useState<Strategy>('naive');

  const result = useMemo(() => {
    const dbMaxConcurrency = 80;
    if (strategy === 'naive') {
      const dbInFlight = concurrency;
      const overloadRatio = Math.max(1, dbInFlight / dbMaxConcurrency);
      const p99Ms = Math.round(dbLatencyMs * overloadRatio * 1.4);
      const status: 'ok' | 'warn' | 'danger' =
        dbInFlight > dbMaxConcurrency ? 'danger' : 'warn';
      return {
        dbInFlight,
        p99Ms,
        staleRisk: '无（但可能直接打挂 DB）',
        status,
        advice:
          '热点 Key 过期的 120ms 窗口内，所有未命中请求都会同时回源数据库。并发越高，DB 连接池与 CPU 越快耗尽。',
      };
    }
    if (strategy === 'singleflight') {
      const dbInFlight = 1;
      const p99Ms = Math.round(dbLatencyMs * 1.15);
      return {
        dbInFlight,
        p99Ms,
        staleRisk: '低（等待首个回源完成）',
        status: 'ok' as const,
        advice:
          '同一实例内合并并发回源（Singleflight）或使用分布式互斥锁，只放行 1 个请求回源，其余请求复用结果，需注意锁超时与失败快速释放。',
      };
    }
    const dbInFlight = 1;
    const p99Ms = 4;
    return {
      dbInFlight,
      p99Ms,
      staleRisk: '短暂返回旧值（异步刷新期间）',
      status: 'ok' as const,
      advice:
        '热点 Key 永不物理过期，而是在 value 中记录逻辑过期时间：命中过期值先立即返回旧数据，后台异步单线程回源刷新，吞吐最平稳。',
    };
  }, [concurrency, dbLatencyMs, strategy]);

  const touch = () => markLabExplored('redis-stampede');

  return (
    <div className="ssn-card not-content">
      <div className="ssn-card-header">
        <div className="ssn-card-title-group">
          <span className="ssn-badge ssn-badge-emerald">交互沙盒</span>
          <span className="ssn-card-title">Redis 热点 Key 失效与缓存击穿对比</span>
        </div>
        <span className="ssn-subtitle">对比直接回源、Singleflight 与逻辑过期在失效瞬间的 DB 压力</span>
      </div>

      <div className="ssn-lab-body">
        <div className="ssn-segmented">
          <button
            type="button"
            className={`ssn-seg-btn ${strategy === 'naive' ? 'is-active' : ''}`}
            onClick={() => {
              touch();
              setStrategy('naive');
            }}
          >
            普通 Cache-Aside（直接回源）
          </button>
          <button
            type="button"
            className={`ssn-seg-btn ${strategy === 'singleflight' ? 'is-active' : ''}`}
            onClick={() => {
              touch();
              setStrategy('singleflight');
            }}
          >
            Singleflight / 互斥锁
          </button>
          <button
            type="button"
            className={`ssn-seg-btn ${strategy === 'logical-expire' ? 'is-active' : ''}`}
            onClick={() => {
              touch();
              setStrategy('logical-expire');
            }}
          >
            逻辑过期 + 异步续期
          </button>
        </div>

        <div className="ssn-lab-controls">
          <label className="ssn-control">
            <div className="ssn-control-top">
              <span>失效瞬间并发请求数</span>
              <span className="ssn-control-val">{concurrency}</span>
            </div>
            <input
              type="range"
              min={20}
              max={1000}
              step={20}
              value={concurrency}
              onChange={(e) => {
                touch();
                setConcurrency(Number(e.target.value));
              }}
            />
          </label>

          <label className="ssn-control">
            <div className="ssn-control-top">
              <span>单次回源 DB 耗时</span>
              <span className="ssn-control-val">{dbLatencyMs} ms</span>
            </div>
            <input
              type="range"
              min={20}
              max={500}
              step={20}
              value={dbLatencyMs}
              onChange={(e) => {
                touch();
                setDbLatencyMs(Number(e.target.value));
              }}
            />
          </label>
        </div>

        <div className="ssn-kpi-grid">
          <div className={`ssn-kpi is-${result.status}`}>
            <div className="ssn-kpi-label">瞬时打到 DB 的并发</div>
            <div className="ssn-kpi-value">{result.dbInFlight}</div>
          </div>
          <div className={`ssn-kpi is-${result.status}`}>
            <div className="ssn-kpi-label">接口 P99 延迟</div>
            <div className="ssn-kpi-value">{result.p99Ms} ms</div>
          </div>
          <div className="ssn-kpi">
            <div className="ssn-kpi-label">数据一致性权衡</div>
            <div className="ssn-kpi-value" style={{ fontSize: '0.84rem' }}>
              {result.staleRisk}
            </div>
          </div>
        </div>

        <div className={`ssn-callout is-${result.status}`}>{result.advice}</div>
      </div>
    </div>
  );
}
