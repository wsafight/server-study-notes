export interface StudyProgress {
  completedPages: string[];
  exploredTerms: string[];
  solvedQuizzes: string[];
  exploredLabs: string[];
}

const STORAGE_KEY = 'ssn-study-progress-v1';
export const PROGRESS_EVENT = 'ssn-progress-changed';

const EMPTY_PROGRESS: StudyProgress = {
  completedPages: [],
  exploredTerms: [],
  solvedQuizzes: [],
  exploredLabs: [],
};

export function loadProgress(): StudyProgress {
  if (typeof window === 'undefined') return EMPTY_PROGRESS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_PROGRESS;
    const parsed = JSON.parse(raw) as Partial<StudyProgress>;
    return {
      completedPages: Array.isArray(parsed.completedPages) ? parsed.completedPages : [],
      exploredTerms: Array.isArray(parsed.exploredTerms) ? parsed.exploredTerms : [],
      solvedQuizzes: Array.isArray(parsed.solvedQuizzes) ? parsed.solvedQuizzes : [],
      exploredLabs: Array.isArray(parsed.exploredLabs) ? parsed.exploredLabs : [],
    };
  } catch {
    return EMPTY_PROGRESS;
  }
}

function saveProgress(next: StudyProgress): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(PROGRESS_EVENT, { detail: next }));
  } catch {
    // Ignore storage errors in private/restricted mode
  }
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

export function markQuizSolved(id: string): void {
  const current = loadProgress();
  if (current.solvedQuizzes.includes(id)) return;
  saveProgress({ ...current, solvedQuizzes: addUnique(current.solvedQuizzes, id) });
}

export function markLabExplored(id: string): void {
  const current = loadProgress();
  if (current.exploredLabs.includes(id)) return;
  saveProgress({ ...current, exploredLabs: addUnique(current.exploredLabs, id) });
}

export function resetProgress(): void {
  saveProgress({ ...EMPTY_PROGRESS });
}
