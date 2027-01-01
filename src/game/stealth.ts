// What a guard can see. Pure, so the rules can be tested without a scene.
import { TUNING } from '../data/tuning';

const S = TUNING.stealth;
export interface Eyes { x: number; y: number; z: number; heading: number }
export interface Quarry { x: number; y: number; z: number; blended: boolean; move: string }

/** Seconds of looking before this guard recognises the player, or Infinity when they cannot. Walls are checked elsewhere. */
export function spotted(guard: Eyes, who: Quarry): number {
  if (who.blended) return Infinity;
  const [dx, dz] = [who.x - guard.x, who.z - guard.z];
  const d = Math.hypot(dx, dz);
  const range = who.y - guard.y > 2 ? S.roofRange : S.range;
  if (d > range) return Infinity;
  const facing = d < 0.01 ? 1 : (dx * Math.sin(guard.heading) + dz * Math.cos(guard.heading)) / d;
  // Up close a guard notices someone beside them too, but never behind.
  if (facing < (d < 1.6 ? 0.1 : S.cone)) return Infinity;
  return S.nearSeconds + (S.farSeconds - S.nearSeconds) * (d / range);
}

/** Enough townspeople close by to disappear among them. */
export function hidden(x: number, y: number, z: number, people: Iterable<readonly [number, number]>): boolean {
  if (y > 1) return false;
  let n = 0;
  for (const [px, pz] of people) if (Math.hypot(px - x, pz - z) < S.blendRadius && ++n >= S.blendPeople) return true;
  return false;
}
