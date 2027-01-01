// Remembers progress on this device. Nothing leaves the browser.
import { BEATS } from '../data/beats';
import { warn } from './log';

const KEY = 'fom.progress';
/** `furthest` is the last unlocked chapter; `resume` is where the big Start button begins. */
export interface Progress { furthest: number; resume: number }

const valid = (n: unknown): number => (typeof n === 'number' && Number.isInteger(n) ? Math.min(Math.max(n, 0), BEATS.length - 1) : 0);

export function loadProgress(): Progress {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Progress> | null;
    return { furthest: valid(raw?.furthest), resume: valid(raw?.resume) };
  } catch (error) {
    warn('SAVE_READ', error);
    return { furthest: 0, resume: 0 };
  }
}

export function saveProgress(progress: Progress): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(progress));
  } catch (error) {
    warn('SAVE_WRITE', error);
  }
}

/** Progress after finishing a chapter. The ending sends Start back to the beginning. */
export const afterChapter = (was: Progress, beat: number): Progress => ({
  furthest: Math.max(was.furthest, valid(beat + 1)),
  resume: beat + 1 < BEATS.length ? beat + 1 : 0,
});
