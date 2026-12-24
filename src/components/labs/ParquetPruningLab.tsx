import { useMemo, useState } from 'react';
import { markLabExplored } from '../../lib/progress';

export default function ParquetPruningLab() {
  const [totalRowsM, setTotalRowsM] = useState(20);
  const [rowGroupRowsK, setRowGroupRowsK] = useState(500);
  const totalCols = 40;
  const [selectedCols, setSelectedCols] = useState(4);
  const [sortedByFilter, setSortedByFilter] = useState(true);

  const metrics = useMemo(() => {
    const totalRows = totalRowsM * 1_000_000;
    const rgRows = rowGroupRowsK * 1000;
    const rowGroups = Math.max(1, Math.ceil(totalRows / rgRows));
    // Assume 1% selectivity on filter column (e.g. event_date = 1 day out of 100 days)
    const keptRowGroups = sortedByFilter
      ? Math.max(1, Math.ceil(rowGroups * 0.05))
      : rowGroups;
    const bytesPerCell = 8;
    const fullScanMB = Math.round((totalRows * totalCols * bytesPerCell) / (1024 * 1024));
    const prunedMB = Math.max(
      1,
      Math.round((keptRowGroups / rowGroups) * (selectedCols / totalCols) * fullScanMB),
    );
    const reductionPct = Math.max(0, Math.round((1 - prunedMB / Math.max(1, fullScanMB)) * 100));
    const httpRequests = keptRowGroups * selectedCols + 1; // +1 footer
    const status: 'ok' | 'warn' | 'danger' =
      !sortedByFilter || httpRequests > 400 ? 'warn' : 'ok';

    return {
      rowGroups,
      keptRowGroups,
      fullScanMB,
      prunedMB,
      reductionPct,
      httpRequests,
      status,
    };
  }, [totalRowsM, rowGroupRowsK, totalCols, selectedCols, sortedByFilter]);

  const touch = () => markLabExplored('duckdb-parquet');

  return (
    <div className="ssn-card not-content">
      <div className="ssn-card-header">
        <div className="ssn-card-title-group">
          <span className="ssn-badge ssn-badge-emerald">交互沙盒</span>
          <span className="ssn-card-title">Parquet 列裁剪与 Row Group 谓词下推模拟器</span>
        </div>
        <span className="ssn-subtitle">观察排序键、Row Group 粒度与投影列数对对象存储扫描量的影响</span>
      </div>

      <div className="ssn-lab-body">
        <div className="ssn-segmented">
          <button
            type="button"
            className={`ssn-seg-btn ${sortedByFilter ? 'is-active' : ''}`}
            onClick={() => {
              touch();
              setSortedByFilter(true);
            }}
          >
            按过滤列排序写入（min/max 区间紧凑）
          </button>
          <button
            type="button"
            className={`ssn-seg-btn ${!sortedByFilter ? 'is-active' : ''}`}
            onClick={() => {
              touch();
              setSortedByFilter(false);
            }}
          >
            随机乱序写入（每个 Row Group 都重叠）
          </button>
        </div>

        <div className="ssn-lab-controls">
          <label className="ssn-control">
            <div className="ssn-control-top">
              <span>总行数</span>
              <span className="ssn-control-val">{totalRowsM}00 万行</span>
            </div>
            <input
              type="range"
              min={5}
              max={100}
              step={5}
              value={totalRowsM}
              onChange={(e) => {
                touch();
                setTotalRowsM(Number(e.target.value));
              }}
            />
          </label>

          <label className="ssn-control">
            <div className="ssn-control-top">
              <span>单 Row Group 行数</span>
              <span className="ssn-control-val">{rowGroupRowsK}k 行</span>
            </div>
            <input
              type="range"
              min={50}
              max={2000}
              step={50}
              value={rowGroupRowsK}
              onChange={(e) => {
                touch();
                setRowGroupRowsK(Number(e.target.value));
              }}
            />
          </label>

          <label className="ssn-control">
            <div className="ssn-control-top">
              <span>查询投影列数 / 总列数</span>
              <span className="ssn-control-val">
                {selectedCols} / {totalCols} 列
              </span>
            </div>
            <input
              type="range"
              min={1}
              max={totalCols}
              step={1}
              value={selectedCols}
              onChange={(e) => {
                touch();
                setSelectedCols(Number(e.target.value));
              }}
            />
          </label>
        </div>

        <div className="ssn-kpi-grid">
          <div className="ssn-kpi">
            <div className="ssn-kpi-label">命中 Row Group</div>
            <div className="ssn-kpi-value">
              {metrics.keptRowGroups} / {metrics.rowGroups}
            </div>
          </div>
          <div className={`ssn-kpi is-${metrics.status}`}>
            <div className="ssn-kpi-label">实际读取数据量</div>
            <div className="ssn-kpi-value">{metrics.prunedMB} MB</div>
          </div>
          <div className="ssn-kpi is-ok">
            <div className="ssn-kpi-label">I/O 缩减比例</div>
            <div className="ssn-kpi-value">{metrics.reductionPct}%</div>
          </div>
          <div className={`ssn-kpi ${metrics.httpRequests > 400 ? 'is-warn' : ''}`}>
            <div className="ssn-kpi-label">估算 Range 请求数</div>
            <div className="ssn-kpi-value">{metrics.httpRequests}</div>
          </div>
        </div>

        <div className={`ssn-callout is-${metrics.status}`}>
          {!sortedByFilter ? (
            <span>
              <strong>谓词下推失效：</strong>由于写入时未按过滤列排序，几乎所有 Row Group 的{' '}
              <code>min/max</code> 范围都覆盖查询条件，无法跳过任何行组。建议在导出 Parquet 前执行{' '}
              <code>ORDER BY</code> 常用过滤列。
            </span>
          ) : metrics.httpRequests > 400 ? (
            <span>
              <strong>小 Row Group 过多：</strong>虽然字节数不大，但估算需要 {metrics.httpRequests} 次对象存储 Range 请求，网络往返会成为瓶颈。调大{' '}
              <code>ROW_GROUP_SIZE</code>（如 100k～1M 行）可显著降低请求数。
            </span>
          ) : (
            <span>
              <strong>高效裁剪：</strong>列裁剪 + min/max 统计过滤把扫描量从 {metrics.fullScanMB} MB 压到{' '}
              {metrics.prunedMB} MB（减少 {metrics.reductionPct}%），非常适合对象存储按需分析。
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
