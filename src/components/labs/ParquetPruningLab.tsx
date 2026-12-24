import { useState } from 'react';
import { Choice, LabFrame, Metric, Range } from './LabFrame';

function Experiment() {
  const [millions, setMillions] = useState(20);
  const [groupSize, setGroupSize] = useState(500);
  const [columns, setColumns] = useState(4);
  const [sorted, setSorted] = useState(true);
  const rows = millions * 1_000_000;
  const groupRows = groupSize * 1000;
  const groups = Math.ceil(rows / groupRows);
  const kept = sorted ? Math.ceil(rows * 0.05 / groupRows) : groups;
  const cells = Math.min(rows, kept * groupRows) * columns;

  return (
    <>
      <div className="ssn-segmented">
        <Choice active={sorted} onClick={() => setSorted(true)}>按过滤列排序</Choice>
        <Choice active={!sorted} onClick={() => setSorted(false)}>乱序且各组范围重叠</Choice>
      </div>
      <div className="ssn-lab-controls">
        <Range label="总行数" min={5} max={100} step={5} value={millions} display={`${millions * 100} 万行`} onChange={setMillions} />
        <Range label="每组行数" min={50} max={2000} step={50} value={groupSize} display={`${groupSize / 10} 万行`} onChange={setGroupSize} />
        <Range label="读取列数" min={1} max={40} value={columns} display={`${columns} / 40`} onChange={setColumns} />
      </div>
      <div className="ssn-kpi-grid" aria-live="polite">
        <Metric label="读取行组数" value={`${kept} / ${groups}`} />
        <Metric label="未压缩扫描量" value={`${(cells * 8 / 1024 ** 2).toFixed(1)} MiB`} />
        <Metric label="相对全表节省" value={`${((1 - cells / (rows * 40)) * 100).toFixed(1)}%`} />
        <Metric label="示例 Range 请求数" value={kept * columns + 1} />
      </div>
      <div className="ssn-callout">
        {sorted ? '有序布局便于跳过行组。减小行组可能少读一些行，也可能增加远程请求。'
          : '本例各组 min/max 都覆盖目标，无法跳过行组。过滤仍可下推，列裁剪也仍然有效。'}
      </div>
    </>
  );
}

export default function ParquetPruningLab() {
  return (
    <LabFrame name="duckdb-parquet" title="Parquet 列裁剪与行组跳过"
      model="单文件共 40 列，每个值 8 字节。查询读取列含过滤列，命中排序后的前 5% 行。假设每列块一次请求，另读一次文件尾，不计压缩、缓存、合并读取或页级裁剪。用实际 Profiling 和对象存储请求日志核对。">
      <Experiment />
    </LabFrame>
  );
}
