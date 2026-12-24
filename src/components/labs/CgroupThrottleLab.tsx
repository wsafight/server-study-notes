import { useMemo, useState } from 'react';
import { markLabExplored } from '../../lib/progress';

export default function CgroupThrottleLab() {
  const [cpuLimitCores, setCpuLimitCores] = useState(1.0);
  const [activeThreads, setActiveThreads] = useState(4);
  const [burstCpuMs, setBurstCpuMs] = useState(60);
  const [periodMs, setPeriodMs] = useState(100);

  const metrics = useMemo(() => {
    const quotaPerPeriodMs = cpuLimitCores * periodMs;
    const wallTimeBeforeThrottle = quotaPerPeriodMs / Math.max(1, activeThreads);
    const periodsNeeded = Math.max(1, Math.ceil(burstCpuMs / Math.max(1, quotaPerPeriodMs)));
    const throttled = burstCpuMs > quotaPerPeriodMs || activeThreads > cpuLimitCores;
    const waitPerCycle = Math.max(0, periodMs - wallTimeBeforeThrottle);
    const estimatedWallMs = Math.round(
      burstCpuMs / Math.max(1, activeThreads) + (periodsNeeded - 1) * waitPerCycle,
    );
    const throttlePct = throttled
      ? Math.min(95, Math.round(((periodsNeeded - 1) / periodsNeeded) * 100 + (activeThreads > cpuLimitCores ? 18 : 0)))
      : 0;
    const status: 'ok' | 'warn' | 'danger' =
      throttlePct >= 40 ? 'danger' : throttlePct > 0 ? 'warn' : 'ok';

    return {
      quotaPerPeriodMs,
      wallTimeBeforeThrottle,
      periodsNeeded,
      estimatedWallMs,
      throttlePct,
      status,
    };
  }, [cpuLimitCores, activeThreads, burstCpuMs, periodMs]);

  const touch = () => markLabExplored('linux-cgroups');

  return (
    <div className="ssn-card not-content">
      <div className="ssn-card-header">
        <div className="ssn-card-title-group">
          <span className="ssn-badge ssn-badge-emerald">交互沙盒</span>
          <span className="ssn-card-title">容器 CFS CPU Quota 限流与尾延迟模拟器</span>
        </div>
        <span className="ssn-subtitle">解释为什么宿主机 CPU 很闲，容器内接口却周期性卡顿</span>
      </div>

      <div className="ssn-lab-body">
        <div className="ssn-lab-controls">
          <label className="ssn-control">
            <div className="ssn-control-top">
              <span>容器 CPU Limit</span>
              <span className="ssn-control-val">{cpuLimitCores.toFixed(1)} 核</span>
            </div>
            <input
              type="range"
              min={0.5}
              max={4}
              step={0.5}
              value={cpuLimitCores}
              onChange={(e) => {
                touch();
                setCpuLimitCores(Number(e.target.value));
              }}
            />
          </label>

          <label className="ssn-control">
            <div className="ssn-control-top">
              <span>同时并发计算的线程数</span>
              <span className="ssn-control-val">{activeThreads} 线程</span>
            </div>
            <input
              type="range"
              min={1}
              max={16}
              step={1}
              value={activeThreads}
              onChange={(e) => {
                touch();
                setActiveThreads(Number(e.target.value));
              }}
            />
          </label>

          <label className="ssn-control">
            <div className="ssn-control-top">
              <span>单次突发总 CPU 计算量</span>
              <span className="ssn-control-val">{burstCpuMs} ms</span>
            </div>
            <input
              type="range"
              min={20}
              max={300}
              step={20}
              value={burstCpuMs}
              onChange={(e) => {
                touch();
                setBurstCpuMs(Number(e.target.value));
              }}
            />
          </label>

          <label className="ssn-control">
            <div className="ssn-control-top">
              <span>CFS 周期 (cpu.cfs_period_us)</span>
              <span className="ssn-control-val">{periodMs} ms</span>
            </div>
            <input
              type="range"
              min={20}
              max={100}
              step={20}
              value={periodMs}
              onChange={(e) => {
                touch();
                setPeriodMs(Number(e.target.value));
              }}
            />
          </label>
        </div>

        <div className="ssn-kpi-grid">
          <div className="ssn-kpi">
            <div className="ssn-kpi-label">单周期总配额</div>
            <div className="ssn-kpi-value">{metrics.quotaPerPeriodMs.toFixed(0)} ms</div>
          </div>
          <div className="ssn-kpi">
            <div className="ssn-kpi-label">满载耗尽配额耗时</div>
            <div className="ssn-kpi-value">{metrics.wallTimeBeforeThrottle.toFixed(1)} ms</div>
          </div>
          <div className={`ssn-kpi is-${metrics.status}`}>
            <div className="ssn-kpi-label">估算墙钟延迟</div>
            <div className="ssn-kpi-value">{metrics.estimatedWallMs} ms</div>
          </div>
          <div className={`ssn-kpi is-${metrics.status}`}>
            <div className="ssn-kpi-label">估算受限流比例</div>
            <div className="ssn-kpi-value">{metrics.throttlePct}%</div>
          </div>
        </div>

        <div className={`ssn-callout is-${metrics.status}`}>
          {metrics.status === 'danger' ? (
            <span>
              <strong>严重 CFS 限流：</strong>{activeThreads} 个线程并行跑满宿主机多核，仅用{' '}
              <strong>{metrics.wallTimeBeforeThrottle.toFixed(1)} ms</strong> 就把整周期{' '}
              {metrics.quotaPerPeriodMs.toFixed(0)} ms 的配额吃光，随后所有线程被迫冻结等待下一个{' '}
              {periodMs} ms 周期。检查 <code>/sys/fs/cgroup/cpu.stat</code> 中的{' '}
              <code>nr_throttled</code> 与 <code>throttled_usec</code>，并收紧应用线程池/GC 并发数以匹配容器配额。
            </span>
          ) : metrics.status === 'warn' ? (
            <span>
              <strong>轻度限流风险：</strong>线程数高于 CPU Limit 时，突发计算会提前耗尽周期配额并引入尾延迟毛刺。
            </span>
          ) : (
            <span>
              <strong>调度平稳：</strong>当前并发线程数与突发计算量均在单周期配额内完成，不会触发 CFS 冻结等待。
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
