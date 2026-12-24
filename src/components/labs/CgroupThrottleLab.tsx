import { useState } from 'react';
import { LabFrame, Metric, Range } from './LabFrame';

function Experiment() {
  const [cores, setCores] = useState(1);
  const [threads, setThreads] = useState(4);
  const [work, setWork] = useState(160);
  const [period, setPeriod] = useState(100);
  const quota = cores * period;
  const compute = work / threads;
  const pauses = threads > cores ? Math.ceil(work / quota) - 1 : 0;
  const wait = pauses * (period - quota / threads);
  const status = wait > 0 ? 'warn' : 'ok';

  return (
    <>
      <div className="ssn-lab-controls">
        <Range label="容器 CPU 上限" min={0.5} max={4} step={0.5} value={cores} display={`${cores} 核`} onChange={setCores} />
        <Range label="并行计算线程数" min={1} max={16} value={threads} display={`${threads} 线程`} onChange={setThreads} />
        <Range label="总 CPU 工作量" min={20} max={300} step={20} value={work} display={`${work} ms`} onChange={setWork} />
        <Range label="配额周期" min={20} max={100} step={20} value={period} display={`${period} ms`} onChange={setPeriod} />
      </div>
      <div className="ssn-kpi-grid" aria-live="polite">
        <Metric label="单周期总配额" value={`${quota} ms`} />
        <Metric label="纯计算耗时" value={`${compute.toFixed(1)} ms`} />
        <Metric label="额外等待" value={`${wait.toFixed(1)} ms`} status={status} />
        <Metric label="墙钟耗时" value={`${(compute + wait).toFixed(1)} ms`} status={status} />
      </div>
      <div className={`ssn-callout is-${status}`}>
        {pauses > 0
          ? `${threads} 个线程在 ${(quota / threads).toFixed(1)} ms 内耗尽本周期配额，剩余工作需要等待 ${pauses} 次补充。试着减少并行线程数，对比等待时间和总耗时。`
          : '工作量没有提前耗尽可用配额，或恰好在耗尽时完成。跨过多个调度周期本身并不表示限流。'}
      </div>
    </>
  );
}

export default function CgroupThrottleLab() {
  return (
    <LabFrame name="linux-cgroups" title="CPU 配额与限流等待"
      model="假设周期开始时配额充足，工作均分，宿主机有足够的空闲核心，不考虑抢占、突发额度和调度开销。每次提前用完配额且还有工作时，等待到下一周期。对比同一时间窗的 cpu.stat 增量和接口延迟，不要把模拟等待当作真实节流比例。">
      <Experiment />
    </LabFrame>
  );
}
