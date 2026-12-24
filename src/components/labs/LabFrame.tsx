import { Fragment, useState, type ReactNode } from 'react';
import { markLabExplored } from '../../lib/progress';

interface LabProps {
  name: string;
  title: string;
  model: string;
  children: ReactNode;
}

export function LabFrame({ name, title, model, children }: LabProps) {
  const [run, setRun] = useState(0);
  const explore = () => markLabExplored(name);

  return (
    <section id="lab" className="ssn-card not-content" aria-label={title} tabIndex={-1}>
      <div className="ssn-card-header">
        <div className="ssn-card-title-group">
          <span className="ssn-badge ssn-badge-emerald">交互实验</span>
          <strong className="ssn-card-title">{title}</strong>
        </div>
        <button type="button" className="ssn-ghost-btn" onClick={() => setRun(run + 1)}>恢复默认值</button>
      </div>
      <div className="ssn-lab-body">
        <details className="ssn-model">
          <summary>教学模型 · 查看假设与验证方法</summary>
          {model}
        </details>
        <div className="ssn-experiment" onChange={explore} onClick={(event) => {
          if (event.target instanceof Element && event.target.closest('button')) explore();
        }}>
          <Fragment key={run}>{children}</Fragment>
        </div>
      </div>
    </section>
  );
}

interface RangeProps {
  label: string;
  min: number;
  max: number;
  step?: number;
  value: number;
  display: string;
  onChange: (value: number) => void;
}

export function Range({ label, min, max, step = 1, value, display, onChange }: RangeProps) {
  return (
    <label className="ssn-control">
      <span className="ssn-control-top">
        <span>{label}</span>
        <span className="ssn-control-val">{display}</span>
      </span>
      <input type="range" aria-label={label} aria-valuetext={display} min={min} max={max} step={step}
        value={value} onChange={(event) => onChange(event.target.valueAsNumber)} />
    </label>
  );
}

export function Choice({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-pressed={active} className={`ssn-seg-btn ${active ? 'is-active' : ''}`} onClick={onClick}>
      {children}
    </button>
  );
}

export function Metric({ label, value, status = '' }: { label: string; value: ReactNode; status?: string }) {
  return (
    <div className={`ssn-kpi ${status ? `is-${status}` : ''}`}>
      <div className="ssn-kpi-label">{label}</div>
      <div className="ssn-kpi-value">{value}</div>
    </div>
  );
}
