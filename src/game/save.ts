// Remembers the furthest beat reached on this device. Nothing leaves the browser.
import { BEATS } from '../data/beats';
import { warn } from './log';

const KEY = 'fom.furthest';

export function loadFurthest(): number {
  try {
    const n = Number(localStorage.getItem(KEY) ?? 0);
    return Number.isInteger(n) ? Math.min(Math.max(n, 0), BEATS.length - 1) : 0;
  } catch (error) {
    warn('SAVE_READ', error);
    return 0;
  }
}

export function saveFurthest(beat: number): void {
  try {
    localStorage.setItem(KEY, String(Math.max(beat, loadFurthest())));
  } catch (error) {
    warn('SAVE_WRITE', error);
  }
}
