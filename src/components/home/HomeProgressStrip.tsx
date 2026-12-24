import { useEffect, useState } from 'react';
import {
  loadProgress,
  PROGRESS_EVENT,
  resetProgress,
  type StudyProgress,
} from '../../lib/progress';

interface HomeProgressStripProps {
  totalDocs: number;
  totalLabs: number;
  totalTerms: number;
}

export default function HomeProgressStrip({
  totalDocs,
  totalLabs,
  totalTerms,
}: HomeProgressStripProps) {
  const [progress, setProgress] = useState<StudyProgress | null>(null);

  useEffect(() => {
    const sync = () => setProgress(loadProgress());
    sync();
    window.addEventListener(PROGRESS_EVENT, sync);
    return () => window.removeEventListener(PROGRESS_EVENT, sync);
  }, []);

  const docsDone = progress?.completedPages.length ?? 0;
  const labsDone = progress?.exploredLabs.length ?? 0;
  const termsDone = progress?.exploredTerms.length ?? 0;
  const quizzesDone = progress?.solvedQuizzes.length ?? 0;
  const hasAny = docsDone + labsDone + termsDone + quizzesDone > 0;

  return (
    <div className="ssn-home-stats not-content">
      <div className="ssn-stat-tile">
        <span className="ssn-stat-label">已学完笔记</span>
        <strong className="ssn-stat-value is-emerald">
          {docsDone} <span>/ {totalDocs}</span>
        </strong>
      </div>
      <div className="ssn-stat-tile">
        <span className="ssn-stat-label">已体验交互沙盒</span>
        <strong className="ssn-stat-value is-sky">
          {labsDone} <span>/ {totalLabs}</span>
        </strong>
      </div>
      <div className="ssn-stat-tile">
        <span className="ssn-stat-label">已解锁术语与自测</span>
        <strong className="ssn-stat-value is-amber">
          {termsDone + quizzesDone} <span>/ {totalTerms + 5}</span>
        </strong>
      </div>
      <div className="ssn-stat-tile ssn-stat-action">
        <div>
          <span className="ssn-stat-label">本地学习档案</span>
          <div className="ssn-stat-sub">
            {hasAny ? '进度自动保存在浏览器' : '阅读任意文章可标记已学完'}
          </div>
        </div>
        {hasAny && (
          <button
            type="button"
            className="ssn-ghost-btn"
            onClick={() => resetProgress()}
          >
            重置
          </button>
        )}
      </div>
    </div>
  );
}
