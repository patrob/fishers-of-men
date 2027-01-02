import { describe, expect, it } from 'vitest';
import { BEATS, type BeatId } from '../../src/data/beats';
import { CAESAREA, EPHESUS, JERUSALEM, MOUNTAIN, PATROLS, TOMB_ROAD, TRAIL, heightAt, mountainHeight, type Town, type Vec2 } from '../../src/data/towns';

const TOWNS: Partial<Record<BeatId, Town>> = { pentecost: JERUSALEM, church: CAESAREA, prison: JERUSALEM, tomb: TOMB_ROAD, ephesus: EPHESUS };
const ALL = [['Jerusalem', JERUSALEM], ['Caesarea', CAESAREA], ['the way to the tomb', TOMB_ROAD], ['Ephesus', EPHESUS]] as const;
const BODY = 0.35;
/** Is there a house at this spot, or within a body's width of it? */
const blocked = (t: Town, x: number, z: number) => [[0, 0], [BODY, 0], [-BODY, 0], [0, BODY], [0, -BODY]].some(([dx, dz]) => heightAt(t, x + dx!, z + dz!) > 0);
function* along(path: readonly Vec2[], loop = false): Generator<Vec2> {
  const stops = loop ? [...path, path[0]!] : path;
  for (let i = 1; i < stops.length; i++) {
    const [[x0, z0], [x1, z1]] = [stops[i - 1]!, stops[i]!];
    const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.25);
    for (let k = 0; k <= n; k++) yield [x0 + ((x1 - x0) * k) / n, z0 + ((z1 - z0) * k) / n];
  }
}

describe('towns', () => {
  it.each(ALL)('%s: houses stand apart', (_n, town) => {
    for (const [i, a] of town.houses.entries()) for (const b of town.houses.slice(i + 1)) {
      const gap = Math.max(Math.abs(a.x - b.x) - (a.w + b.w) / 2, Math.abs(a.z - b.z) - (a.d + b.d) / 2);
      expect(gap, `${a.x},${a.z} and ${b.x},${b.z}`).toBeGreaterThan(0.9);
    }
  });

  it.each(ALL)('%s: nobody walks through a wall', (_n, town) => {
    for (const path of town.walks) for (const [x, z] of along(path, path.length > 2)) expect(blocked(town, x, z), `${x.toFixed(1)},${z.toFixed(1)}`).toBe(false);
  });

  it.each(Object.entries(PATROLS))('patrols keep to the streets: %s', (name, patrols) => {
    for (const { path } of patrols) for (const [x, z] of along(path, true)) expect(blocked(TOWNS[name as BeatId]!, x, z), `${x.toFixed(1)},${z.toFixed(1)}`).toBe(false);
  });

  it.each(BEATS.flatMap((b) => b.steps.filter((s) => TOWNS[b.id] && s.targets.length > 0).map((s) => [`${b.id}/${s.id}`, TOWNS[b.id]!, s] as const)))('every goal stands on something: %s', (_n, town, step) => {
    for (const [x, z, y = 0] of [...step.targets, ...(step.via ?? [])]) expect(heightAt(town, x, z)).toBeCloseTo(y, 1);
  });
});

describe('the mountain', () => {
  const beat = BEATS.find((b) => b.id === 'mountain')!;
  it('has every goal on the ground', () => {
    for (const { id, targets } of beat.steps) for (const [x, z, y = 0] of targets) expect(mountainHeight(x, z), id).toBeCloseTo(y, 5);
  });
  it('has a trail with no step too high to walk', () => {
    for (let z = beat.start[1]; z > MOUNTAIN.shelves.at(-1)![0] - 2; z -= 0.1) expect(Math.abs(mountainHeight(TRAIL.x, z) - mountainHeight(TRAIL.x, z - 0.1))).toBeLessThan(0.06);
  });
});
