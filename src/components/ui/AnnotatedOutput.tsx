import { Fragment, useMemo, useRef, useState } from 'react';
import { tokenizeLine, type OutputAnnotation } from '../../lib/outputTokens';

export type { OutputAnnotation };

export interface AnnotatedOutputProps {
  title: string;
  badge?: string;
  command?: string;
  output: string;
  annotations: OutputAnnotation[];
}

export default function AnnotatedOutput({
  title,
  badge = '诊断输出点读',
  command,
  output,
  annotations,
}: AnnotatedOutputProps) {
  const [activeId, setActiveId] = useState<string | null>(annotations[0]?.id ?? null);
  const [seenIds, setSeenIds] = useState<string[]>(annotations[0] ? [annotations[0].id] : []);
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  const activeAnn = annotations.find((item) => item.id === activeId) ?? null;
  const lines = useMemo(
    () => output.trimEnd().split('\n').map((line) => tokenizeLine(line, annotations)),
    [output, annotations],
  );

  const handleSelect = (ann: OutputAnnotation) => {
    setActiveId(ann.id);
    setSeenIds((prev) => (prev.includes(ann.id) ? prev : [...prev, ann.id]));
  };

  const handleCopy = async () => {
    const content = command ? `${command}\n${output.trimEnd()}` : output.trimEnd();
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => {
        setCopied(false);
        timerRef.current = null;
      }, 1500);
    } catch {
      // Ignore clipboard errors in restricted environments
    }
  };

  return (
    <div className="ssn-card ssn-annotated not-content">
      <div className="ssn-card-header">
        <div className="ssn-card-title-group">
          <span className="ssn-badge ssn-badge-amber">{badge}</span>
          <span className="ssn-card-title">{title}</span>
        </div>
        <button type="button" className="ssn-ghost-btn" onClick={handleCopy}>
          {copied ? '已复制 ✓' : '复制输出'}
        </button>
      </div>

      {command && (
        <div className="ssn-command-bar">
          <span className="ssn-prompt">$</span>
          <code>{command}</code>
        </div>
      )}

      <div className="ssn-chip-row">
        <span className="ssn-chip-hint">点击关键字段查看解读：</span>
        {annotations.map((ann) => {
          const isSelected = ann.id === activeId;
          const isSeen = seenIds.includes(ann.id);
          return (
            <button
              key={ann.id}
              type="button"
              onClick={() => handleSelect(ann)}
              className={`ssn-chip ${isSelected ? 'is-active' : isSeen ? 'is-seen' : ''}`}
            >
              <span>{ann.label}</span>
              {isSeen && !isSelected && <span className="ssn-chip-check">✓</span>}
            </button>
          );
        })}
      </div>

      <div className="ssn-terminal" role="region" aria-label={title}>
        {lines.map((segments, lineIdx) => (
          <div key={lineIdx} className="ssn-terminal-line">
            <span className="ssn-line-no">{lineIdx + 1}</span>
            <span className="ssn-line-content">
              {segments.map((seg, segIdx) => {
                if (!seg.annotation) {
                  return <Fragment key={segIdx}>{seg.text}</Fragment>;
                }
                const isSelected = seg.annotation.id === activeId;
                return (
                  <button
                    key={segIdx}
                    type="button"
                    onClick={() => handleSelect(seg.annotation!)}
                    className={`ssn-token ${isSelected ? 'is-active' : ''}`}
                    title={`查看 ${seg.annotation.label} 解释`}
                  >
                    {seg.text}
                  </button>
                );
              })}
            </span>
          </div>
        ))}
      </div>

      {activeAnn && (
        <div className="ssn-drawer">
          <div className="ssn-drawer-head">
            <code className="ssn-drawer-code">{activeAnn.label}</code>
            <span className="ssn-drawer-match">匹配片段：{activeAnn.match}</span>
          </div>
          <div className="ssn-drawer-grid">
            <div className="ssn-drawer-box">
              <div className="ssn-drawer-label">① 这个字段说明了什么</div>
              <p>{activeAnn.meaning}</p>
            </div>
            <div className="ssn-drawer-box is-action">
              <div className="ssn-drawer-label">② 生产排查下一步动作</div>
              <p>{activeAnn.action}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
