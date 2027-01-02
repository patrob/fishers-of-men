// Remembers progress on this device, for each disciple. Nothing leaves the browser.
import { DISCIPLES } from '../data/disciples';
import { warn } from './log';

const KEY = 'fom.progress';
/** Places on one disciple's road. `furthest` is the last unlocked chapter; `resume` is where the big Start button begins. */
export interface Progress { furthest: number; resume: number }
export interface Saved { who: string; roads: Readonly<Record<string, Progress>> }

const NEW: Progress = { furthest: 0, resume: 0 };
const playable = DISCIPLES.filter((d) => d.playable);
const record = (x: unknown): Record<string, unknown> => (typeof x === 'object' && x !== null ? x as Record<string, unknown> : {});

function valid(raw: unknown, chapters: number): Progress {
  const { furthest, resume } = record(raw);
  const clean = (n: unknown): number => (typeof n === 'number' && Number.isInteger(n) ? Math.min(Math.max(n, 0), chapters - 1) : 0);
  return { furthest: clean(furthest), resume: clean(resume) };
}

/** Reads a save of any age. The first version held only Peter's progress, without a name. */
export function parseSave(text: string | null): Saved {
  const raw = record(JSON.parse(text ?? '{}'));
  const roads = 'furthest' in raw ? { peter: raw } : record(raw['roads']);
  return {
    who: playable.find((d) => d.id === raw['who'])?.id ?? playable[0]!.id,
    roads: Object.fromEntries(playable.map((d) => [d.id, valid(roads[d.id], d.beats.length)])),
  };
}

export function loadSave(): Saved {
  try {
    return parseSave(localStorage.getItem(KEY));
  } catch (error) {
    warn('SAVE_READ', error);
    return parseSave(null);
  }
}

export function writeSave(saved: Saved): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(saved));
  } catch (error) {
    warn('SAVE_WRITE', error);
  }
}

export const progressOf = (roads: Saved['roads'], who: string): Progress => roads[who] ?? NEW;

/** Progress after finishing a chapter. `place` and `chapters` count along that disciple's road. The ending sends Start back to the beginning. */
export const afterChapter = (was: Progress, place: number, chapters: number): Progress => ({
  furthest: Math.max(was.furthest, Math.min(place + 1, chapters - 1)),
  resume: place + 1 < chapters ? place + 1 : 0,
});
