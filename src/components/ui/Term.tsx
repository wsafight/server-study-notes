import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { GLOSSARY_BY_ID } from '../../data/glossary';
import { markTermExplored } from '../../lib/progress';

export interface TermProps {
  id: string;
  children?: ReactNode;
}

interface PopoverPos {
  desktop: boolean;
  top: number;
  left: number;
  openAbove: boolean;
}

const TERM_OPEN_EVENT = 'ssn-term-open';

export default function Term({ id, children }: TermProps) {
  const entry = GLOSSARY_BY_ID[id];
  const instanceId = useId();
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<PopoverPos>({ desktop: false, top: 0, left: 16, openAbove: false });
  const wrapperRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const updatePosition = () => {
      if (!wrapperRef.current) return;
      const rect = wrapperRef.current.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const desktop = vw >= 640;
      const popoverWidth = 320;
      const pad = 16;
      const openAbove = vh - rect.bottom < 220 && rect.top > 220;
      const left = Math.min(
        Math.max(rect.left + rect.width / 2 - popoverWidth / 2, pad),
        Math.max(pad, vw - popoverWidth - pad),
      );
      const top = openAbove ? rect.top - 8 : rect.bottom + 8;
      setPos({ desktop, top, left, openAbove });
    };
    updatePosition();

    const onDocClick = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onOtherTermOpen = (e: Event) => {
      if ((e as CustomEvent<string>).detail !== instanceId) setOpen(false);
    };

    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener(TERM_OPEN_EVENT, onOtherTermOpen);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, { passive: true, capture: true });
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener(TERM_OPEN_EVENT, onOtherTermOpen);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, { capture: true });
    };
  }, [open, instanceId]);

  if (!entry) {
    return <span>{children ?? id}</span>;
  }

  const label = children ?? entry.term;

  const handleToggle = () => {
    const next = !open;
    setOpen(next);
    if (next) {
      document.dispatchEvent(new CustomEvent(TERM_OPEN_EVENT, { detail: instanceId }));
      markTermExplored(entry.id);
    }
  };

  return (
    <span ref={wrapperRef} className="ssn-term-wrap">
      <button
        type="button"
        onClick={handleToggle}
        aria-expanded={open}
        className="ssn-term-trigger"
        title="点击查看术语说明与生产影响"
      >
        {label}
      </button>

      {open && (
        <span
          role="dialog"
          aria-label={entry.term}
          style={
            pos.desktop
              ? {
                  top: `${pos.top}px`,
                  left: `${pos.left}px`,
                  transform: pos.openAbove ? 'translateY(-100%)' : undefined,
                }
              : undefined
          }
          className="ssn-term-popover not-content"
        >
          <span className="ssn-term-head">
            <span className="ssn-term-title">{entry.term}</span>
            <span className="ssn-term-cat">{entry.category}</span>
          </span>
          <span className="ssn-term-body">{entry.short}</span>
          <span className="ssn-term-impact">
            <strong>生产影响：</strong>
            {entry.productionImpact}
          </span>
        </span>
      )}
    </span>
  );
}
