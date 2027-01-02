// Town plans. Pure data: the scene, the colliders, the map and the tests all read the same lists.
import { seeded } from './random';

export type Vec2 = readonly [number, number];
export type Wall = 'plaster' | 'stone' | 'rubble';

/** A flat-roofed house. `x`,`z` is the middle, `h` the roof. `door` is the side that faces the street. */
export interface House {
  x: number; z: number; w: number; d: number; h: number;
  wall: Wall; color: string;
  door?: 'n' | 's' | 'e' | 'w';
  /** A smaller room on the roof. */
  upper?: { x: number; z: number; w: number; d: number; h: number };
  dome?: boolean; awning?: string;
  /** Nothing is left lying on this roof. */
  bare?: boolean;
}
export interface Tower { x: number; z: number; w: number; h: number }
export interface Patrol { path: readonly Vec2[]; kind: 'temple' | 'roman'; speed?: number }
export interface Town {
  houses: readonly House[];
  tower: Tower;
  /** Everyday walkers go back and forth along these. */
  walks: ReadonlyArray<readonly Vec2[]>;
}

const PLASTER = ['#f0dfc0', '#e8d2ab', '#f4e8d2', '#dcc096', '#ead9bd', '#e2c8a4'];
const STONE = ['#fff4e0', '#f6e6c8', '#ffffff'];
const CLOTH = ['#b4563c', '#d9a441', '#5b7f8c', '#8c6a9a', '#c9b48a', '#6f8a5b'];

interface Block { xs: readonly number[]; zs: readonly number[]; facing?: House['door'] }

/** Fills blocks with houses of mixed size. Gaps between neighbours are narrow enough to leap. */
function fill(blocks: readonly Block[], seed: number, low = 3, high = 5.4): House[] {
  const random = seeded(seed);
  return blocks.flatMap(({ xs, zs, facing }) => xs.flatMap((x) => zs.map((z): House => {
    const w = 5.1 + random() * 0.8;
    const d = 5.1 + random() * 0.8;
    const h = low + random() * (high - low);
    const kind = random();
    const wall: Wall = kind < 0.58 ? 'plaster' : kind < 0.85 ? 'stone' : 'rubble';
    const tones = wall === 'plaster' ? PLASTER : STONE;
    const extra = random();
    const left = random() < 0.5 ? -1 : 1;
    const house: House = { x, z, w, d, h, wall, color: tones[Math.floor(random() * tones.length)]!, door: facing ?? (['n', 's', 'e', 'w'] as const)[Math.floor(random() * 4)]! };
    if (extra < 0.28) house.upper = { x: x + left * w * 0.2, z: z - d * 0.16, w: w * 0.56, d: d * 0.6, h: h + 2.3 };
    else if (extra < 0.4) house.dome = true;
    if (random() < 0.42) house.awning = CLOTH[Math.floor(random() * CLOTH.length)]!;
    return house;
  })));
}

/** Jerusalem: the plaza by the upper room, an eastern quarter, a western quarter with the prison, and streets between. */
export const JERUSALEM: Town = {
  houses: [
    ...fill([
      { xs: [21.5, 28.9], zs: [-20, -12.6, -5.2, 2.2, 9.6] },
      { xs: [41, 48.4], zs: [-20, -12.6, -5.2, 2.2, 9.6, 17], facing: 'w' },
      { xs: [-21.5, -28.9], zs: [-20, -12.6, -5.2, 2.2, 9.6] },
      { xs: [-48.4], zs: [-20, -12.6, 2.2, 9.6, 17], facing: 'e' },
    ], 11),
    ...fill([{ xs: [-11.1, -3.7, 3.7, 11.1], zs: [-18.6], facing: 'n' }], 5, 3.6, 5.6),
    ...fill([
      { xs: [-48, -40.6, -33.2, -25.8, -18.4, -11, -3.6, 3.8, 11.2, 18.6, 26, 33.4, 40.8, 48.2], zs: [-33], facing: 's' },
      { xs: [-44, -35, -14.8, -7.4, 0, 7.4, 14.8, 22.2, 29.6, 37], zs: [-40.6], facing: 's' },
      { xs: [-26, -18.6, -11.2, -3.8, 3.6, 11, 18.4, 25.8], zs: [20.4, 27.8], facing: 'n' },
    ], 23, 3.4, 6),
  ],
  tower: { x: 17.2, z: -27.4, w: 3.6, h: 11.5 },
  walks: [
    [[-16.8, -14], [-16.8, 15], [15.5, 15.8], [-16.8, 15]], [[35.6, 15], [34.6, -24]], [[-13, -25.4], [13, -26.2]], [[-34.6, 14], [-35.4, -22]], [[17, 14], [16.6, -14]],
    [[-12, 14.6], [13, 14.2]], [[13.6, -10], [13.8, 12]], [[-13.6, 11], [-13.4, -9]],
  ],
};

/** Believers gather on this roof at the end of the Pentecost chapter. */
export const ROOF_MEETING: House = JERUSALEM.houses.find((h) => h.x === 28.9 && h.z === -20)!;
ROOF_MEETING.bare = true;

/** Caesarea: a colonnaded street by the harbour. */
export const CAESAREA: Town = {
  houses: [
    ...fill([{ xs: [17.4, 24.8], zs: [-20, -12.6, -5.2, 2.2, 9.6, 17], facing: 'w' }], 31, 3.2, 5.2),
    ...fill([{ xs: [-9.4, 9.6], zs: [-13], facing: 's' }, { xs: [-10, -2.6, 4.8, 12.2, 19.6, 27], zs: [-27], facing: 's' }, { xs: [-6, 1.4, 8.8, 16.2, 23.6], zs: [25], facing: 'n' }], 37, 3.4, 5.4),
  ],
  tower: { x: -10.6, z: 16.6, w: 3.8, h: 10.5 },
  walks: [[[-9.4, 12], [-9.6, -8]], [[10, -8], [9.8, 14]], [[-8, 20.9], [20, 21.1]], [[-6, -18.4], [12, -19.6]], [[1.6, 18], [-1.4, -3]]],
};

/** The way to the tomb: a narrow street with roofs to run along on the west side, the city wall, and a garden beyond the gate. */
export const TOMB_ROAD: Town = {
  houses: [
    // The racing roofs: nearly level, with nothing built on top.
    ...fill([{ xs: [-7.6], zs: [30, 22.6, 15.2, 7.8, 0.4, -7, -14.4], facing: 'e' }], 41, 3.1, 4).map(({ upper: _room, dome: _dome, ...h }) => ({ ...h, bare: true })),
    ...fill([{ xs: [7.6], zs: [30, 22.6, 15.2, 7.8, 0.4, -7, -14.4], facing: 'w' }], 43, 3.2, 4.6),
    ...fill([{ xs: [-15, -22.4, 15, 22.4], zs: [30, 22.6, 15.2, 7.8, 0.4, -7, -14.4] }], 47, 3.4, 5.6),
    ...fill([{ xs: [-18.5, -11.1, -3.7, 3.7, 11.1, 18.5], zs: [45] }], 53, 3.6, 5.4),
  ],
  tower: { x: 5.2, z: -22, w: 4, h: 8.5 },
  walks: [],
};
/** The city wall, with an open gate in it. [x, z, width, depth] */
export const TOMB_WALL = [[-15.1, -22, 25.4, 1.8], [17.1, -22, 19.8, 1.8]] as const;

/** Ephesus: a colonnaded avenue between the theatre and the harbour. */
export const EPHESUS: Town = {
  houses: [
    ...fill([{ xs: [-14.2, -21.6], zs: [-12.6, -5.2, 2.2, 9.6, 17], facing: 'e' }, { xs: [14.2, 21.6], zs: [-12.6, -5.2, 2.2, 9.6, 17], facing: 'w' }], 61, 3.2, 4.8),
    ...fill([{ xs: [-25.9, -18.5, -11.1, -3.7, 3.7, 11.1, 18.5, 25.9], zs: [-26], facing: 's' }, { xs: [-22.2, -14.8, 14.8, 22.2], zs: [27], facing: 'n' }], 67, 3.6, 5.6),
  ],
  tower: { x: 6.2, z: 19.2, w: 3.6, h: 10 },
  walks: [[[-9.4, 16], [-9.2, -9]], [[9.2, -9], [9.4, 15]], [[-2, 19], [1.6, -7]], [[-9, 21.6], [3, 22]]],
};

/** Where patrols walk. A guard pauses at each end and looks about. */
export const PATROLS: Record<'pentecost' | 'prison' | 'ephesus', readonly Patrol[]> = {
  pentecost: [
    { path: [[17, 13.5], [17, -16]], kind: 'temple' },
    { path: [[34.2, 14], [34.2, -25]], kind: 'roman' },
    { path: [[36.4, -25], [36.4, 14]], kind: 'roman' },
    { path: [[22, -26.4], [46, -26.4]], kind: 'temple' },
    { path: [[-13, -26.4], [11, -26.4]], kind: 'temple' },
  ],
  prison: [
    { path: [[-35, 13], [-35, -24]], kind: 'roman' },
    { path: [[-31, -26.4], [-4, -26.4]], kind: 'roman' },
    { path: [[-17, 14], [-17, -16]], kind: 'temple' },
    { path: [[-9, 14.6], [13, 14.6]], kind: 'temple' },
  ],
  ephesus: [
    { path: [[-9.2, 3], [-9.2, -3], [-9.2, 15]], kind: 'roman' },
    { path: [[9.2, 3], [9.2, -3], [9.2, 15]], kind: 'roman' },
    { path: [[1, -1], [1, 14]], kind: 'roman' },
  ],
};

/** The top of whatever stands at a point: roof, rooftop room, tower or street. */
export function heightAt(town: Town, x: number, z: number): number {
  const inside = (b: { x: number; z: number; w: number; d: number }) => Math.abs(x - b.x) < b.w / 2 && Math.abs(z - b.z) < b.d / 2;
  const { tower: t } = town;
  if (inside({ ...t, d: t.w })) return t.h;
  for (const h of town.houses) {
    if (h.upper && inside(h.upper)) return h.upper.h;
    if (inside(h)) return h.h;
  }
  return 0;
}

/** The high mountain, as flat shelves with cliffs between them: each is [z of its front edge, height]. Shelves reach back to `back`. */
export const MOUNTAIN = { half: 17, back: -38, shelves: [[11, 2.8], [-1, 5.8], [-13, 9]] } as const;
/** A trail up the east side, one slope to each shelf. */
export const TRAIL = { x: 13, w: 3.2, run: 8.5 } as const;
export function mountainHeight(x: number, z: number): number {
  let y = 0;
  for (const [front, h] of MOUNTAIN.shelves) {
    if (z <= front) y = h;
    else if (Math.abs(x - TRAIL.x) < TRAIL.w / 2 && z < front + TRAIL.run) return y + (h - y) * (1 - (z - front) / TRAIL.run);
    else break;
  }
  return y;
}
