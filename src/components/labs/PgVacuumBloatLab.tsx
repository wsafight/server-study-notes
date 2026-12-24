import { useState } from 'react';
import { LabFrame, Metric, Range } from './LabFrame';

function Experiment() {
  const [millions, setMillions] = useState(20);
  const [hourly, setHourly] = useState(400);
  const [scale, setScale] = useState(20);
  const [hours, setHours] = useState(0);
  const live = millions * 1_000_000;
  const threshold = 50 + live * scale / 100;
  const retained = hours * hourly * 1000;
  const dead = Math.max(threshold, retained);

  return (
    <>
      <div className="ssn-lab-controls">
        <Range label="活元组规模" min={1} max={100} value={millions} display={`${millions * 100} 万行`} onChange={setMillions} />
        <Range label="每小时更新量" min={50} max={2000} step={50} value={hourly} display={`${hourly / 10} 万行`} onChange={setHourly} />
        <Range label="比例系数" min={1} max={25} value={scale} display={(scale / 100).toFixed(2)} onChange={setScale} />
        <Range label="旧快照保留时间" min={0} max={12} value={hours} display={`${hours} 小时`} onChange={setHours} />
      </div>
      <div className="ssn-kpi-grid" aria-live="polite">
        <Metric label="清理阈值（行）" value={threshold.toLocaleString('zh-CN')} />
        <Metric label="达到阈值约需" value={`${(threshold / (hourly * 1000)).toFixed(2)} 小时`} />
        <Metric label="示例积压量" value={`${(dead / 10000).toFixed(1)} 万行`} />
        <Metric label="示例死元组占比" value={`${(dead / (live + dead) * 100).toFixed(1)}%`} />
      </div>
      <div className={`ssn-callout ${retained > threshold ? 'is-warn' : ''}`}>
        {retained > threshold ? '旧快照保留的版本已超过清理阈值，调低阈值不能解决可见性限制。检查 backend_xmin 与事务年龄。'
          : '当前由触发阈值主导。降低比例系数会更早达到阈值，但要检查清理速度、I/O 和工作进程是否跟得上。'}
      </div>
    </>
  );
}

export default function PgVacuumBloatLab() {
  return (
    <LabFrame name="pg-vacuum" title="Autovacuum 阈值与版本积压"
      model="取阈值 50 + 活元组数 × 比例系数。每次更新产生一个旧版本，假设旧快照阻止这段时间所有新旧版本的回收，不计页内清理、阈值上限和调度延迟。示例积压取阈值和保留量的较大者，按行数估算，不能换算为磁盘膨胀率。对照 pg_stat_user_tables 的计数与清理时间。">
      <Experiment />
    </LabFrame>
  );
}
