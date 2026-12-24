import { resetProgress, useProgress } from '../../lib/progress';

interface Props {
  pages: Record<string, string>;
  totals: { labs: number; terms: number; quizzes: number };
}

export default function HomeProgressStrip({ pages, totals }: Props) {
  const { progress, temporary } = useProgress();
  const known = (slug: string) => Object.hasOwn(pages, slug);
  const recent = progress.recent.filter(known);
  const favorites = progress.favorites.filter(known);
  const completed = progress.completedPages.filter(known).length;
  const link = (slug: string) => (
    <a key={slug} href={`${import.meta.env.BASE_URL.replace(/\/$/, '')}/${slug}/`}>{pages[slug]}</a>
  );
  if (!recent.length && !favorites.length && !completed && !progress.exploredLabs.length &&
      !progress.exploredTerms.length && !progress.attemptedQuizzes.length && !progress.solvedQuizzes.length) return null;

  return (
    <aside className="ssn-history" data-pagefind-ignore>
      {recent.length > 0 && <div>继续阅读　{link(recent[0])}</div>}
      <details>
        <summary>学习记录与收藏</summary>
        <div className="ssn-records">
          <span>阅读（含导读） {completed}/{Object.keys(pages).length}</span>
          <span>实验 {progress.exploredLabs.length}/{totals.labs}</span>
          <span>术语 {progress.exploredTerms.length}/{totals.terms}</span>
          <span>自测通过 {progress.solvedQuizzes.length}/{totals.quizzes} · 首答正确 {progress.firstCorrect.length}</span>
        </div>
        {favorites.length > 0 && <div className="ssn-records"><strong>收藏</strong>{favorites.map(link)}</div>}
        {recent.length > 0 && <div className="ssn-records"><strong>最近阅读</strong>{recent.map(link)}</div>}
        <div className="ssn-records">
          {temporary ? '无法持久保存记录' : '记录仅保存在当前浏览器'}
          <button className="ssn-ghost-btn" type="button" onClick={() => {
            if (window.confirm('清除本地阅读进度、最近阅读、收藏和自测记录？此操作无法撤销。')) resetProgress();
          }}>清除记录</button>
        </div>
      </details>
    </aside>
  );
}
