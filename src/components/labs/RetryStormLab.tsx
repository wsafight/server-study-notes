import { useState } from 'react';
import { Choice, LabFrame, Metric, Range } from './LabFrame';

const scenarios = [
  { label: '无故障', failure: 0, jitter: false, budget: 100 },
  { label: '同步重试', failure: 35, jitter: false, budget: 100 },
  { label: '抖动与预算', failure: 35, jitter: true, budget: 20 },
];

function Experiment() {
  const [baseQps, setBaseQps] = useState(1000);
  const [capacity, setCapacity] = useState(1450);
  const [failure, setFailure] = useState(35);
  const [retries, setRetries] = useState(3);
  const [budget, setBudget] = useState(100);
  const [jitter, setJitter] = useState(false);

  let expectedRetries = 0;
  for (let attempt = 1; attempt <= retries; attempt++) expectedRetries += (failure / 100) ** attempt;
  const ratio = budget === 100 ? expectedRetries : Math.min(expectedRetries, budget / 100);
  const retryQps = Math.round(baseQps * ratio);
  const burst = jitter ? 1.15 : Math.min(3.5, 1 + retries * 0.65);
  const peak = baseQps + Math.round(retryQps * burst);
  const load = peak / capacity;
  const status = load > 1 ? 'danger' : load >= 0.85 ? 'warn' : 'ok';

  return (
    <>
      <div className="ssn-segmented">
        {scenarios.map((scenario) => (
          <Choice key={scenario.label} active={failure === scenario.failure && jitter === scenario.jitter && budget === scenario.budget && retries === 3}
            onClick={() => {
              setFailure(scenario.failure);
              setJitter(scenario.jitter);
              setBudget(scenario.budget);
              setRetries(3);
            }}>{scenario.label}</Choice>
        ))}
      </div>
      <div className="ssn-lab-controls">
        <Range label="入口流量" min={200} max={3000} step={100} value={baseQps} display={`${baseQps} QPS`} onChange={setBaseQps} />
        <Range label="下游容量" min={200} max={5000} step={50} value={capacity} display={`${capacity} QPS`} onChange={setCapacity} />
        <Range label="下游失败率" min={0} max={90} step={5} value={failure} display={`${failure}%`} onChange={setFailure} />
        <Range label="最多重试（不含首次）" min={0} max={5} value={retries} display={`${retries} 次`} onChange={setRetries} />
        <Range label="额外重试预算" min={0} max={100} step={10} value={budget} display={budget === 100 ? '不限制' : `${budget}%`} onChange={setBudget} />
        <label className="ssn-control ssn-check"><input type="checkbox" checked={jitter} onChange={(event) => setJitter(event.target.checked)} />指数退避 + Full Jitter</label>
      </div>
      <div className="ssn-kpi-grid" aria-live="polite">
        <Metric label="平均流量放大" value={`${(1 + ratio).toFixed(2)}×`} />
        <Metric label="额外重试流量" value={`+${retryQps} QPS`} />
        <Metric label="示例峰值 QPS" value={peak} status={status} />
        <Metric label="下游容量水位" value={`${(load * 100).toFixed(1)}%`} status={status} />
      </div>
      <div className="ssn-bar-list">
        {[['下游容量', capacity], ['示例峰值', peak]].map(([label, value]) => (
          <div className="ssn-bar-item" key={label}>
            <span>{label}</span>
            <div className="ssn-bar-track"><div className={`ssn-bar-fill is-${label === '示例峰值' ? status : 'ok'}`} style={{ width: `${Number(value) / Math.max(peak, capacity) * 100}%` }} /></div>
            <span>{value}</span>
          </div>
        ))}
      </div>
      <div className={`ssn-callout is-${status}`}>
        {baseQps > capacity ? '仅入口流量就超过下游容量。应先限流或扩容，调整重试无法消除这部分负载。'
          : peak > capacity ? '重试峰值超过容量。对比开启抖动、收紧预算后的水位，同时检查成功率。'
          : retryQps === 0 ? '没有额外重试流量，峰值等于入口流量。'
          : '示例峰值未超过容量。还需核对端到端截止时间、幂等保障和实际流量分布。'}
      </div>
    </>
  );
}

export default function RetryStormLab() {
  return (
    <LabFrame name="retry-storm" title="重试风暴与流量预算"
      model="假设入口平稳，每次独立失败的概率为 p，额外尝试的期望为 p + p² + … + pⁿ，再按入口比例限制预算。预算最右端表示不限制。仅对重试流量施加示意峰值系数：固定间隔取 min(3.5, 1 + 0.65n)，抖动取 1.15。用实际尝试数和短窗口峰值校验，不能据此做生产容量预测。">
      <Experiment />
    </LabFrame>
  );
}
