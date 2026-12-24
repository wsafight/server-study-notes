import { useEffect, useState } from 'react';

export interface StudyProgress {
  completedPages: string[];
  exploredTerms: string[];
  solvedQuizzes: string[];
  exploredLabs: string[];
  attemptedQuizzes: string[];
  firstCorrect: string[];
  favorites: string[];
  recent: string[];
}

const STORAGE_KEY = 'ssn-study-progress-v1';
export const PROGRESS_EVENT = 'ssn-progress-changed';

const EMPTY_PROGRESS: StudyProgress = {
  completedPages: [],
  exploredTerms: [],
  solvedQuizzes: [],
  exploredLabs: [],
  attemptedQuizzes: [],
  firstCorrect: [],
  favorites: [],
  recent: [],
};

let temporary: StudyProgress | undefined;

export function loadProgress(): StudyProgress {
  if (typeof window === 'undefined') return EMPTY_PROGRESS;
  if (temporary) return temporary;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_PROGRESS;
    const parsed = JSON.parse(raw) as Partial<StudyProgress>;
    const progress = { ...EMPTY_PROGRESS };
    for (const key of Object.keys(progress) as (keyof StudyProgress)[]) {
      const values = parsed[key];
      if (Array.isArray(values)) progress[key] = [...new Set(values.filter(value => typeof value === 'string'))];
    }
    return progress;
  } catch {
    return EMPTY_PROGRESS;
  }
}

function saveProgress(next: StudyProgress): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    temporary = undefined;
  } catch {
    temporary = next;
  }
  window.dispatchEvent(new Event(PROGRESS_EVENT));
}

export function useProgress() {
  const [progress, setProgress] = useState(EMPTY_PROGRESS);
  useEffect(() => {
    const sync = () => setProgress(loadProgress());
    sync();
    window.addEventListener(PROGRESS_EVENT, sync);
    window.addEventListener('storage', sync);
    window.addEventListener('pageshow', sync);
    return () => {
      window.removeEventListener(PROGRESS_EVENT, sync);
      window.removeEventListener('storage', sync);
      window.removeEventListener('pageshow', sync);
    };
  }, []);
  return { progress, temporary: Boolean(temporary) };
}

export function recordVisit(slug: string) {
  const current = loadProgress();
  if (current.recent[0] === slug) return;
  saveProgress({ ...current, recent: [slug, ...current.recent.filter(item => item !== slug)].slice(0, 5) });
}

export function toggleFavorite(slug: string) {
  const current = loadProgress();
  const favorites = current.favorites.includes(slug)
    ? current.favorites.filter(item => item !== slug)
    : [slug, ...current.favorites];
  saveProgress({ ...current, favorites });
}

function addUnique(list: string[], item: string): string[] {
  return list.includes(item) ? list : [...list, item];
}

export function togglePageCompleted(slug: string): boolean {
  const current = loadProgress();
  const exists = current.completedPages.includes(slug);
  const nextPages = exists
    ? current.completedPages.filter((item) => item !== slug)
    : [...current.completedPages, slug];
  saveProgress({ ...current, completedPages: nextPages });
  return !exists;
}

export function markTermExplored(id: string): void {
  const current = loadProgress();
  if (current.exploredTerms.includes(id)) return;
  saveProgress({ ...current, exploredTerms: addUnique(current.exploredTerms, id) });
}

export function recordAnswer(id: string, correct: boolean): boolean {
  const current = loadProgress();
  const first = !current.attemptedQuizzes.includes(id) && !current.solvedQuizzes.includes(id);
  saveProgress({
    ...current,
    attemptedQuizzes: addUnique(current.attemptedQuizzes, id),
    firstCorrect: first && correct ? addUnique(current.firstCorrect, id) : current.firstCorrect,
    solvedQuizzes: correct ? addUnique(current.solvedQuizzes, id) : current.solvedQuizzes,
  });
  return first;
}

export function markLabExplored(id: string): void {
  const current = loadProgress();
  if (current.exploredLabs.includes(id)) return;
  saveProgress({ ...current, exploredLabs: addUnique(current.exploredLabs, id) });
}

export function resetProgress(): void {
  saveProgress({ ...EMPTY_PROGRESS });
}
