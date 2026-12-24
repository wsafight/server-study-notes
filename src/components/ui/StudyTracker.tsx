import { useEffect, useState } from 'react';
import {
  loadProgress,
  PROGRESS_EVENT,
  togglePageCompleted,
  type StudyProgress,
} from '../../lib/progress';

export interface StudyTrackerProps {
  slug: string;
  totalPages?: number;
}

export default function StudyTracker({ slug, totalPages = 133 }: StudyTrackerProps) {
  const [progress, setProgress] = useState<StudyProgress | null>(null);

  useEffect(() => {
    const sync = () => setProgress(loadProgress());
    sync();
    window.addEventListener(PROGRESS_EVENT, sync);
    return () => window.removeEventListener(PROGRESS_EVENT, sync);
  }, []);

  if (!slug || slug === '/' || slug === 'index') return null;

  const completed = progress?.completedPages.includes(slug) ?? false;
  const doneCount = progress?.completedPages.length ?? 0;
  const labCount = progress?.exploredLabs.length ?? 0;
  const quizCount = progress?.solvedQuizzes.length ?? 0;
  const percent = Math.min(100, Math.round((doneCount / Math.max(1, totalPages)) * 100));

  return (
    <div className="ssn-tracker not-content">
      <div className="ssn-tracker-left">
        <button
          type="button"
          onClick={() => togglePageCompleted(slug)}
          className={`ssn-tracker-btn ${completed ? 'is-done' : ''}`}
        >
          <span>{completed ? '✓ 已标记学完本篇' : '○ 标记本篇已学完'}</span>
        </button>
        <span className="ssn-tracker-stats">
          全站进度 {doneCount}/{totalPages}（{percent}%）
          {labCount > 0 ? ` · 沙盒 ${labCount}` : ''}
          {quizCount > 0 ? ` · 自测 ${quizCount}` : ''}
        </span>
      </div>
      <div className="ssn-tracker-bar" aria-hidden="true">
        <div className="ssn-tracker-bar-fill" style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}
