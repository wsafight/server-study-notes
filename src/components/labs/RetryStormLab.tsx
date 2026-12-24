import { useMemo, useState } from 'react';
import { markLabExplored } from '../../lib/progress';

export default function RetryStormLab() {
  const [baseQps, setBaseQps] = useState(1000);
  const [failRate, setFailRate] = useState(35);
  const [maxRetries, setMaxRetries] = useState(3);
  const [retryBudgetPct, setRetryBudgetPct] = useState(100);
  const [jitterEnabled, setJitterEnabled] = useState(false);

  const metrics = useMemo(() => {
    const p = failRate / 100;
    let rawAmplification = 1;
    let term = 1;
    for (let i = 1; i <= maxRetries; i += 1) {
      term *= p;
      rawAmplification += term;
    }
    const rawRetryRatio = rawAmplification - 1;
    const cappedRetryRatio = Math.min(rawRetryRatio, retryBudgetPct / 100);
    const effectiveAmp = 1 + cappedRetryRatio;
    const totalQps = Math.round(baseQps * effectiveAmp);
    const retryQps = totalQps - baseQps;
    const burstMultiplier = jitterEnabled ? 1.15 : Math.min(3.5, 1 + maxRetries * 0.65);
    const peakQps = Math.round(totalQps * burstMultiplier);
    const capacity = Math.round(baseQps * 1.45);
    const loadPct = Math.round((peakQps / capacity) * 100);
    const status:
      | 'ok'
      | 'warn'
      | 'danger' = loadPct > 115 ? 'danger' : loadPct > 85 ? 'warn' : 'ok';

    return {
      effectiveAmp,
      totalQps,
      retryQps,
      peakQps,
      capacity,
      loadPct,
      status,
    };
  }, [baseQps, failRate, maxRetries, retryBudgetPct, jitterEnabled]);

  const touch = () => markLabExplored('retry-storm');

  return (
    <div className="ssn-card not-content">
      <div className="ssn-card-header">
        <div className="ssn-card-title-group">
          <span className="ssn-badge ssn-badge-emerald">交互沙盒</span>
          <span className="ssn-card-title">重试风暴与 Retry Budget 模拟器</span>
        </div>
        <span className="ssn-subtitle">拖动参数观察下游 QPS 放大与退避抖动效果</span>
      </div>

      <div className="ssn-lab-body">
        <div className="ssn-lab-controls">
          <label className="ssn-control">
            <div className="ssn-control-top">
              <span>正常入口流量 (QPS)</span>
              <span className="ssn-control-val">{baseQps}</span>
            </div>
            <input
              type="range"
              min={200}
              max={3000}
              step={100}
              value={baseQps}
              onChange={(e) => {
                touch();
                setBaseQps(Number(e.target.value));
              }}
            />
          </label>

          <label className="ssn-control">
            <div className="ssn-control-top">
              <span>下游失败率</span>
              <span className="ssn-control-val">{failRate}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={90}
              step={5}
              value={failRate}
              onChange={(e) => {
                touch();
                setFailRate(Number(e.target.value));
              }}
            />
          </label>

          <label className="ssn-control">
            <div className="ssn-control-top">
              <span>单次请求最大重试次数</span>
              <span className="ssn-control-val">{maxRetries} 次</span>
            </div>
            <input
              type="range"
              min={0}
              max={5}
              step={1}
              value={maxRetries}
              onChange={(e) => {
                touch();
                setMaxRetries(Number(e.target.value));
              }}
            />
          </label>

          <label className="ssn-control">
            <div className="ssn-control-top">
              <span>重试预算上限 (Retry Budget)</span>
              <span className="ssn-control-val">
                {retryBudgetPct >= 100 ? '不限制' : `${retryBudgetPct}%`}
              </span>
            </div>
            <input
              type="range"
              min={10}
              max={100}
              step={10}
              value={retryBudgetPct}
              onChange={(e) => {
                touch();
                setRetryBudgetPct(Number(e.target.value));
              }}
            />
          </label>
        </div>

        <div className="ssn-segmented">
          <button
            type="button"
            className={`ssn-seg-btn ${!jitterEnabled ? 'is-active' : ''}`}
            onClick={() => {
              touch();
              setJitterEnabled(false);
            }}
          >
            固定间隔重试（易同步齐射）
          </button>
          <button
            type="button"
            className={`ssn-seg-btn ${jitterEnabled ? 'is-active' : ''}`}
            onClick={() => {
              touch();
              setJitterEnabled(true);
            }}
          >
            指数退避 + Full Jitter
          </button>
        </div>

        <div className="ssn-kpi-grid">
          <div className="ssn-kpi">
            <div className="ssn-kpi-label">流量放大倍数</div>
            <div className="ssn-kpi-value">{metrics.effectiveAmp.toFixed(2)}x</div>
          </div>
          <div className="ssn-kpi">
            <div className="ssn-kpi-label">额外重试流量</div>
            <div className="ssn-kpi-value">+{metrics.retryQps} QPS</div>
          </div>
          <div className={`ssn-kpi is-${metrics.status}`}>
            <div className="ssn-kpi-label">瞬时峰值 QPS</div>
            <div className="ssn-kpi-value">{metrics.peakQps}</div>
          </div>
          <div className={`ssn-kpi is-${metrics.status}`}>
            <div className="ssn-kpi-label">下游容量水位</div>
            <div className="ssn-kpi-value">{metrics.loadPct}%</div>
          </div>
        </div>

        <div className="ssn-bar-list">
          <div className="ssn-bar-item">
            <span>下游设计容量</span>
            <div className="ssn-bar-track">
              <div
                className="ssn-bar-fill is-ok"
                style={{ width: `${Math.min(100, Math.round((metrics.capacity / Math.max(metrics.peakQps, metrics.capacity)) * 100))}%` }}
              />
            </div>
            <span>{metrics.capacity}</span>
          </div>
          <div className="ssn-bar-item">
            <span>实际瞬时峰值</span>
            <div className="ssn-bar-track">
              <div
                className={`ssn-bar-fill is-${metrics.status}`}
                style={{ width: `${Math.min(100, Math.round((metrics.peakQps / Math.max(metrics.peakQps, metrics.capacity)) * 100))}%` }}
              />
            </div>
            <span>{metrics.peakQps}</span>
          </div>
        </div>

        <div className={`ssn-callout is-${metrics.status}`}>
          {metrics.status === 'danger' && (
            <span>
              <strong>雪崩风险：</strong>瞬时峰值已超过下游设计容量（{metrics.loadPct}%）。即使下游本来只出现短暂抖动，同步重试也会把它持续压死；请开启{' '}
              <strong>Full Jitter</strong> 并将 <strong>Retry Budget</strong> 限制在 10%～20%。
            </span>
          )}
          {metrics.status === 'warn' && (
            <span>
              <strong>水位偏紧：</strong>当前处于过载边缘（{metrics.loadPct}%）。如果调用链路有多层服务各自重试，放大倍数会按层数相乘。
            </span>
          )}
          {metrics.status === 'ok' && (
            <span>
              <strong>可控区间：</strong>重试放大与瞬时齐射均处于下游容量安全边界内（{metrics.loadPct}%），兼顾偶发故障恢复与系统稳定性。
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
