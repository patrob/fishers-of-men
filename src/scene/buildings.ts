import * as THREE from 'three';
import { Shape, seeded } from './shape';

export interface House { x: number; z: number; w: number; d: number; h: number; y?: number; color?: string; turn?: number; dome?: boolean }

const MUD = ['#e0c69a', '#d6b685', '#e9d5b0', '#cda877'];
const DARK = '#4a3527';
const WOOD = '#7c5636';

/** Flat-roofed mud-brick houses with parapets, doors, small high windows and roof beams. */
export function addHouses(s: Shape, houses: readonly House[], seed = 1): Shape {
  const random = seeded(seed);
  for (const h of houses) {
    const color = h.color ?? MUD[Math.floor(random() * MUD.length)]!;
    const turn = h.turn ?? 0;
    const y = h.y ?? 0;
    const c = Math.cos(turn);
    const n = Math.sin(turn);
    const at = (x: number, up: number, z: number): [number, number, number] => [h.x + x * c + z * n, y + up, h.z - x * n + z * c];
    const rot: [number, number, number] = [0, turn, 0];
    const front = h.d / 2;
    s.box([h.w, h.h, h.d], color, { at: at(0, h.h / 2, 0), rot });
    for (const [x, z, w, d] of [[0, front - 0.08, h.w + 0.14, 0.2], [0, -front + 0.08, h.w + 0.14, 0.2], [h.w / 2 - 0.08, 0, 0.2, h.d], [-h.w / 2 + 0.08, 0, 0.2, h.d]] as const) {
      s.box([w, 0.34, d], color, { at: at(x, h.h + 0.14, z), rot });
    }
    const door = (random() - 0.5) * h.w * 0.4;
    s.box([0.86, 1.6, 0.1], DARK, { at: at(door, 0.8, front + 0.01), rot });
    s.box([1.1, 0.14, 0.16], WOOD, { at: at(door, 1.66, front + 0.03), rot });
    const windows = Math.max(1, Math.floor(h.w / 1.7));
    for (let i = 0; i < windows; i++) {
      const x = -h.w / 2 + ((i + 0.5) * h.w) / windows;
      if (h.h > 2.9 || Math.abs(x - door) > 0.9) s.box([0.36, 0.46, 0.08], DARK, { at: at(x, h.h - 0.75, front + 0.01), rot });
    }
    for (let x = -h.w / 2 + 0.4; x < h.w / 2 - 0.2; x += 0.8) s.cyl(0.055, 0.055, 0.3, WOOD, { at: at(x, h.h - 0.2, front + 0.1), rot: [Math.PI / 2, 0, -turn] }, 5);
    if (h.dome) s.add(new THREE.SphereGeometry(Math.min(h.w, h.d) * 0.36, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), '#f0e2c4', { at: at(0, h.h + 0.1, 0) });
  }
  return s;
}

export function addColumn(s: Shape, x: number, z: number, h: number, color = '#efe5d2', y = 0): Shape {
  s.box([0.86, 0.24, 0.86], color, { at: [x, y + 0.12, z] });
  s.cyl(0.27, 0.33, h - 0.5, color, { at: [x, y + h / 2, z] }, 10);
  return s.box([0.84, 0.26, 0.84], color, { at: [x, y + h - 0.13, z] });
}

/** A roofless room seen from above: three walls, open toward the camera. */
export function addOpenRoom(s: Shape, x: number, z: number, w: number, d: number, h: number, wall: string, floor: string): Shape {
  s.box([w, 0.08, d], floor, { at: [x, 0.0, z] });
  s.box([w + 0.5, h, 0.3], wall, { at: [x, h / 2, z - d / 2] });
  s.box([0.3, h, d], wall, { at: [x - w / 2 - 0.1, h / 2, z] });
  s.box([0.3, h, d], wall, { at: [x + w / 2 + 0.1, h / 2, z] });
  s.box([w + 0.7, 0.16, 0.5], '#f3e6c8', { at: [x, h + 0.08, z - d / 2] });
  for (const side of [-1, 1]) {
    s.box([0.5, 0.16, d + 0.2], '#f3e6c8', { at: [x + side * (w / 2 + 0.1), h + 0.08, z] });
    s.box([0.5, 1.0, 0.06], DARK, { at: [x + side * w * 0.28, h * 0.6, z - d / 2 + 0.16] });
  }
  return s;
}

type Height = (x: number, z: number) => number;

/** Faceted ground from a height function, coloured from `low` to `high`, with `edge` (sand, say) below `edgeBelow`. */
export function terrain(o: { w: number; d: number; at?: [number, number]; step?: number; height: Height; low: string; high: string; top: number; edge?: string; edgeBelow?: number; seed?: number }): THREE.BufferGeometry {
  const step = o.step ?? 3;
  const g = new THREE.PlaneGeometry(o.w, o.d, Math.round(o.w / step), Math.round(o.d / step)).rotateX(-Math.PI / 2).translate(o.at?.[0] ?? 0, 0, o.at?.[1] ?? 0);
  const p = g.attributes['position']!;
  for (let i = 0; i < p.count; i++) p.setY(i, o.height(p.getX(i), p.getZ(i)));
  const out = g.toNonIndexed();
  g.dispose();
  out.deleteAttribute('uv');
  out.computeVertexNormals();
  const q = out.attributes['position']!;
  const colors = new Float32Array(q.count * 3);
  const lo = new THREE.Color(o.low);
  const hi = new THREE.Color(o.high);
  const edge = new THREE.Color(o.edge ?? o.low);
  const mix = new THREE.Color();
  const random = seeded(o.seed ?? 3);
  for (let i = 0; i < q.count; i += 3) {
    const y = (q.getY(i) + q.getY(i + 1) + q.getY(i + 2)) / 3;
    if (y < (o.edgeBelow ?? -Infinity)) mix.copy(edge).offsetHSL(0, 0, (random() - 0.5) * 0.03);
    else mix.copy(lo).lerp(hi, Math.min(1, Math.max(0, y / o.top) + random() * 0.16));
    for (let k = 0; k < 3; k++) mix.toArray(colors, (i + k) * 3);
  }
  out.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return out;
}

/** Hill height: flat within `flat` metres of the middle, then rising behind and at the sides. */
export const hillHeight = (flat: number, height: number, reach = 45): Height => (x, z) => {
  const r = Math.max(0, Math.hypot(x, z * 1.1) - flat) / (reach - flat);
  const roll = 0.72 + 0.28 * Math.sin(x * 0.13 + 1.3) * Math.cos(z * 0.16 + 0.4);
  return Math.min(1.15, r) ** 1.25 * height * roll * (z > 0 ? Math.max(0, 1 - z / 26) : 1);
};

const WEAVE = '#b98a4e';
/** A woven basket about 0.6 m wide. */
export function basketGeometry(fill?: string): THREE.BufferGeometry {
  const s = new Shape();
  s.cyl(0.32, 0.23, 0.3, WEAVE, { at: [0, 0.15, 0] }, 10);
  s.add(new THREE.TorusGeometry(0.32, 0.04, 5, 12), '#8f6535', { at: [0, 0.3, 0], rot: [Math.PI / 2, 0, 0] });
  s.add(new THREE.TorusGeometry(0.28, 0.025, 4, 12), '#8f6535', { at: [0, 0.14, 0], rot: [Math.PI / 2, 0, 0] });
  if (fill) for (const [x, z] of [[-0.12, 0.08], [0.13, 0.05], [0, -0.13]] as const) s.ball(0.13, fill, { at: [x, 0.33, z], scale: [1, 0.7, 1] });
  return s.build();
}
