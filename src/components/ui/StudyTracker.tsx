import { useEffect } from 'react';
import { recordVisit, toggleFavorite, togglePageCompleted, useProgress } from '../../lib/progress';

export interface StudyTrackerProps {
  slug: string;
  totalPages: number;
}

export default function StudyTracker({ slug, totalPages }: StudyTrackerProps) {
  const { progress, temporary } = useProgress();

  useEffect(() => {
    const visit = () => recordVisit(slug);
    visit();
    window.addEventListener('pageshow', visit);
    return () => window.removeEventListener('pageshow', visit);
  }, [slug]);

  const completed = progress.completedPages.includes(slug);
  const favorite = progress.favorites.includes(slug);
  const doneCount = progress.completedPages.length;
  const percent = Math.min(100, Math.round((doneCount / Math.max(1, totalPages)) * 100));

  return (
    <div className="ssn-tracker not-content" data-pagefind-ignore>
      <div className="ssn-tracker-left">
        <button
          type="button"
          aria-pressed={completed}
          onClick={() => togglePageCompleted(slug)}
          className={`ssn-tracker-btn ${completed ? 'is-done' : ''}`}
        >
          {completed ? '已学完' : '标记为已学完'}
        </button>
        <button type="button" className="ssn-ghost-btn" aria-pressed={favorite} onClick={() => toggleFavorite(slug)}>
          {favorite ? '取消收藏' : '收藏本页'}
        </button>
        <span role="status" className="ssn-tracker-stats">
          {temporary ? '浏览器存储不可用，记录仅本页有效' : `已学 ${doneCount}/${totalPages} 页（含导读）`}
        </span>
      </div>
      <div className="ssn-tracker-bar" aria-hidden="true">
        <div className="ssn-tracker-bar-fill" style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}
