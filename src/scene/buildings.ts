import * as THREE from 'three';
import type { House, Tower } from '../data/towns';
import { Shape, seeded, type V3 } from './shape';

const DARK = '#3a2c22';
const BEAM = '#b08c68';
const SHADE = '#8f7d68';

/** Places things on one side of a house: `u` runs along the wall, `out` away from it. */
function side(h: { x: number; z: number; w: number; d: number }, face: 'n' | 's' | 'e' | 'w') {
  const along = face === 'n' || face === 's' ? h.w : h.d;
  const depth = (face === 'n' || face === 's' ? h.d : h.w) / 2;
  const turn = { s: 0, e: Math.PI / 2, n: Math.PI, w: -Math.PI / 2 }[face];
  const [c, n] = [Math.cos(turn), Math.sin(turn)];
  return { along, turn, at: (u: number, y: number, out: number): V3 => [h.x + u * c + (depth + out) * n, y, h.z - u * n + (depth + out) * c] };
}

function arch(s: Shape, at: V3, turn: number, w: number, h: number): void {
  s.box([w, h - w / 2, 0.16], DARK, 'plaster', { at: [at[0], at[1] + (h - w / 2) / 2, at[2]], rot: [0, turn, 0] });
  s.add(new THREE.CylinderGeometry(w / 2, w / 2, 0.16, 14, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2), DARK, 'plaster', { at: [at[0], at[1] + h - w / 2, at[2]], rot: [0, turn, 0] });
}

/** Flat-roofed houses of plaster and stone: kerbs, doors, arched windows, shutters, beams to climb by, awnings and rooftop clutter. */
export function addHouses(s: Shape, houses: readonly House[], seed = 1): Shape {
  const random = seeded(seed);
  for (const h of houses) {
    const wall = h.wall;
    const trim = wall === 'plaster' ? '#dcc7a2' : '#e2d3b6';
    s.box([h.w, h.h, h.d], h.color, wall, { at: [h.x, h.h / 2, h.z], foot: true });
    // A plinth and a kerb of cut stone.
    s.box([h.w + 0.14, 0.5, h.d + 0.14], '#d9cbb2', 'stone', { at: [h.x, 0.25, h.z], foot: true });
    kerb(s, h, h.h, trim);
    s.box([h.w - 0.4, 0.04, h.d - 0.4], '#a38a66', 'plaster', { at: [h.x, h.h + 0.005, h.z] });
    for (const face of ['n', 's', 'e', 'w'] as const) {
      const f = side(h, face);
      const main = face === h.door;
      const u = main ? (random() - 0.5) * f.along * 0.35 : 99;
      if (main) {
        arch(s, f.at(u, 0, -0.02), f.turn, 1.16, 2.25);
        s.box([0.94, 1.72, 0.08], '#a88360', 'wood', { at: f.at(u, 0.86, 0.06), rot: [0, f.turn, 0] });
        s.box([1.5, 0.16, 0.5], '#d9cbb2', 'stone', { at: f.at(u, 0.08, 0.25), rot: [0, f.turn, 0] });
        if (h.awning) {
          s.box([2.3, 0.035, 1.5], h.awning, 'linen', { at: f.at(u, 2.62, 0.72), rot: [0, f.turn, 0].map((v, i) => (i === 0 ? 0.24 * (face === 's' ? 1 : face === 'n' ? -1 : 0) : i === 2 ? 0.24 * (face === 'e' ? -1 : face === 'w' ? 1 : 0) : v)) as unknown as V3 });
          for (const k of [-1.08, 1.08]) s.cyl(0.03, 0.03, 2.5, BEAM, 'wood', { at: f.at(u + k, 1.24, 1.36) }, 6);
        }
      }
      const n = Math.max(1, Math.floor(f.along / 2.4));
      for (let i = 0; i < n; i++) {
        const k = -f.along / 2 + ((i + 0.5) * f.along) / n + (random() - 0.5) * 0.4;
        if (random() < 0.24) continue;
        const sill = h.h > 3.9 && random() < 0.5 && Math.abs(k - u) > 1.1 ? 1.25 : h.h - 1.25;
        if (sill < 2.4 && Math.abs(k - u) < 1.2) continue;
        arch(s, f.at(k, sill, -0.04), f.turn, 0.52, 0.78);
        s.box([0.78, 0.09, 0.2], trim, 'stone', { at: f.at(k, sill - 0.04, 0.05), rot: [0, f.turn, 0] });
        if (random() < 0.5) for (const e of [-0.42, 0.42]) s.box([0.3, 0.72, 0.05], '#7e8f86', 'wood', { at: f.at(k + e, sill + 0.36, 0.04), rot: [0, f.turn, 0] });
      }
      if (random() < 0.62) for (let k = -f.along / 2 + 0.5; k < f.along / 2 - 0.3; k += 0.78) s.cyl(0.07, 0.07, 0.42, BEAM, 'wood', { at: f.at(k, h.h - 0.34, 0.16), rot: [Math.PI / 2, 0, face === 's' || face === 'n' ? 0 : Math.PI / 2] }, 6);
    }
    if (h.upper) {
      const r = h.upper;
      s.box([r.w, r.h - h.h, r.d], h.color, 'plaster', { at: [r.x, (r.h + h.h) / 2, r.z] });
      kerb(s, r, r.h, trim);
      const f = side(r, 's');
      arch(s, f.at(0, h.h, -0.03), 0, 0.86, 1.7);
    }
    if (h.dome) s.add(new THREE.SphereGeometry(Math.min(h.w, h.d) * 0.33, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), '#fff1d8', 'plaster', { at: [h.x, h.h, h.z], scale: [1, 0.8, 1] });
    if (!h.upper && !h.dome && !h.bare && random() < 0.4) {
      // Washing on a line.
      const z = h.z + (random() - 0.5) * h.d * 0.4;
      for (const k of [-1, 1]) s.cyl(0.03, 0.04, 1.8, BEAM, 'wood', { at: [h.x + k * h.w * 0.34, h.h + 0.9, z] }, 6);
      s.box([h.w * 0.68, 0.015, 0.015], '#d8c8a8', 'linen', { at: [h.x, h.h + 1.74, z] });
      for (let i = 0; i < 3; i++) s.box([0.62, 0.95, 0.025], ['#e8dcc0', '#a9543f', '#6f8a9a', '#cfa04c'][Math.floor(random() * 4)]!, 'linen', { at: [h.x + (i - 1) * 0.95, h.h + 1.26, z], rot: [0.04 * (i - 1), 0, 0] });
    }
  }
  return s;
}

function kerb(s: Shape, h: { x: number; z: number; w: number; d: number }, y: number, color: string): void {
  for (const [x, z, w, d] of [[0, h.d / 2, h.w + 0.12, 0.3], [0, -h.d / 2, h.w + 0.12, 0.3], [h.w / 2, 0, 0.3, h.d - 0.2], [-h.w / 2, 0, 0.3, h.d - 0.2]] as const) {
    s.box([w, 0.3, d], color, 'plaster', { at: [h.x + x, y + 0.02, h.z + z] });
  }
}

/** A square watchtower with vines of beams to climb and a shaded lookout on top. */
export function addTower(s: Shape, { x, z, w, h }: Tower): Shape {
  s.box([w, h, w], '#fff4df', 'stone', { at: [x, h / 2, z], foot: true });
  s.box([w + 0.5, 1, w + 0.5], '#e8dcc4', 'stone', { at: [x, 0.5, z], foot: true });
  for (const y of [h * 0.36, h * 0.7]) s.box([w + 0.24, 0.24, w + 0.24], '#f4e6ca', 'ashlar', { at: [x, y, z] });
  for (const face of ['n', 's', 'e', 'w'] as const) {
    const f = side({ x, z, w, d: w }, face);
    for (let y = 1.5, i = 0; y < h - 0.8; y += 0.72, i++) for (const k of [-0.55, 0.45]) s.cyl(0.07, 0.07, 0.4, BEAM, 'wood', { at: f.at(k + (i % 2) * 0.22, y, 0.14), rot: [Math.PI / 2, 0, face === 's' || face === 'n' ? 0 : Math.PI / 2] }, 6);
    arch(s, f.at(0, h * 0.72 + 0.4, -0.03), f.turn, 0.6, 1.2);
  }
  for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) s.cyl(0.07, 0.09, 2.5, BEAM, 'wood', { at: [x + i * (w / 2 - 0.22), h + 1.25, z + j * (w / 2 - 0.22)] }, 8);
  s.box([w + 0.7, 0.05, w + 0.7], '#a8503a', 'linen', { at: [x, h + 2.55, z] }).box([w, 0.1, 0.1], BEAM, 'wood', { at: [x, h + 2.47, z - w / 2 + 0.22] }).box([w, 0.1, 0.1], BEAM, 'wood', { at: [x, h + 2.47, z + w / 2 - 0.22] });
  return s;
}

/** A round column on a base, with a simple capital. */
export function addColumn(s: Shape, x: number, z: number, h: number, color = '#fff3de', y = 0): Shape {
  s.box([0.96, 0.22, 0.96], color, 'ashlar', { at: [x, y + 0.11, z] }).cyl(0.36, 0.42, 0.16, color, 'ashlar', { at: [x, y + 0.3, z] }, 20);
  s.cyl(0.29, 0.34, h - 0.9, color, 'ashlar', { at: [x, y + 0.36 + (h - 0.9) / 2, z] }, 20);
  return s.cyl(0.46, 0.3, 0.3, color, 'ashlar', { at: [x, y + h - 0.39, z] }, 20).box([0.98, 0.24, 0.98], color, 'ashlar', { at: [x, y + h - 0.12, z] });
}

/** A solid slope: `rise` high at its back (-z) end, nothing at its front. */
export function wedge(w: number, rise: number, run: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, rise, run).translate(0, rise / 2, 0);
  const p = g.attributes['position']!;
  for (let i = 0; i < p.count; i++) if (p.getZ(i) > 0) p.setY(i, 0);
  const flat = g.toNonIndexed();
  flat.computeVertexNormals();
  return flat;
}

export interface Room { x: number; z: number; w: number; d: number; h: number }
/** A big room, open to the south between pillars, under beams and strips of cloth that let the sun in. */
export function addHall(s: Shape, { x, z, w, d, h }: Room, wall: string, cloth: string): Shape {
  s.box([w + 0.8, 0.1, d + 0.5], '#efe0c2', 'paving', { at: [x, 0.0, z] });
  s.box([w + 0.7, h, 0.35], wall, 'plaster', { at: [x, h / 2, z - d / 2 - 0.1], foot: true });
  for (const k of [-1, 1]) {
    s.box([0.35, h, d], wall, 'plaster', { at: [x + k * (w / 2 + 0.15), h / 2, z], foot: true });
    for (const e of [-0.2, 0.25]) arch(s, [x + k * (w / 2 - 0.02), h * 0.45, z + e * d], (k * Math.PI) / 2, 0.66, 1.1);
    arch(s, [x + k * w * 0.26, h * 0.42, z - d / 2 + 0.06], 0, 0.72, 1.25);
  }
  for (const k of [-0.5, -0.19, 0.19, 0.5]) addColumn(s, x + k * w, z + d / 2, h);
  s.box([w + 1.2, 0.34, 0.5], '#f6e8ce', 'ashlar', { at: [x, h + 0.17, z + d / 2] });
  for (let i = 0; i <= 7; i++) s.box([0.15, 0.2, d + 0.9], BEAM, 'wood', { at: [x - w / 2 + (i * w) / 7, h + 0.3, z] });
  for (let i = 0; i < 7; i += 2) s.box([w / 7 - 0.1, 0.03, d * 0.82], cloth, 'linen', { at: [x - w / 2 + ((i + 0.5) * w) / 7, h + 0.43, z - 0.2], rot: [0.02, 0, 0.03] });
  return s;
}

/** A market stall with a cloth roof and goods on the table. Faces +z before turning. */
export function addStall(s: Shape, x: number, z: number, turn: number, cloth: string, seed = 1): Shape {
  const random = seeded(seed * 31);
  const [c, n] = [Math.cos(turn), Math.sin(turn)];
  const at = (u: number, y: number, v: number): V3 => [x + u * c + v * n, y, z - u * n + v * c];
  const rot: V3 = [0, turn, 0];
  s.box([2.5, 0.08, 1.05], '#b08c68', 'wood', { at: at(0, 0.86, 0), rot }).box([2.4, 0.78, 0.05], '#96755a', 'wood', { at: at(0, 0.44, 0.48), rot });
  for (const [u, v, y] of [[-1.2, 0.55, 2.1], [1.2, 0.55, 2.1], [-1.2, -0.55, 2.5], [1.2, -0.55, 2.5]] as const) s.cyl(0.035, 0.04, y, BEAM, 'wood', { at: at(u, y / 2, v) }, 6);
  const quilt = new THREE.PlaneGeometry(2.9, 1.7, 8, 4).rotateX(-Math.PI / 2);
  const p = quilt.attributes['position']!;
  for (let i = 0; i < p.count; i++) p.setY(i, 2.34 - p.getZ(i) * 0.28 - Math.cos(p.getX(i) * 1.3) * -0.05 - 0.05);
  quilt.computeVertexNormals();
  s.add(quilt.clone(), cloth, 'linen', { at: [x, 0, z], rot }).add(quilt.scale(1, 1, 1).translate(0, -0.02, 0).applyMatrix4(new THREE.Matrix4().makeScale(1, 1, 1)), SHADE, 'linen', { at: [x, 0, z], rot });
  const goods = ['#c8642e', '#8d9a3c', '#d9a23d', '#7c3344', '#d8b27a'];
  for (let tray = 0; tray < 4; tray++) {
    const color = goods[Math.floor(random() * goods.length)]!;
    s.box([0.52, 0.07, 0.72], '#c9a476', 'wood', { at: at(-0.9 + tray * 0.6, 0.93, 0), rot });
    for (let i = 0; i < 9; i++) s.ball(0.085, color, 'plaster', { at: at(-0.9 + tray * 0.6 + ((i % 3) - 1) * 0.15, 0.99 + (i === 4 ? 0.09 : 0), (Math.floor(i / 3) - 1) * 0.2), scale: [1, 0.85, 1] });
  }
  return s;
}

type Height = (x: number, z: number) => number;
interface Ground { w: number; d: number; at?: readonly [number, number]; step?: number; height: Height; color?: (x: number, y: number, z: number) => string }

/** Rolling ground from a height function, smooth-shaded, with the picture laid flat across it. */
export function terrain({ w, d, at = [0, 0], step = 2, height, color = () => '#ffffff' }: Ground, tile: number): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(w, d, Math.round(w / step), Math.round(d / step)).rotateX(-Math.PI / 2).translate(at[0], 0, at[1]);
  const p = g.attributes['position']!;
  const uv = g.attributes['uv']!;
  const colors = new Float32Array(p.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const [x, z] = [p.getX(i), p.getZ(i)];
    const y = height(x, z);
    p.setY(i, y);
    uv.setXY(i, x / tile, -z / tile);
    c.set(color(x, y, z)).toArray(colors, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}

/** Hill height: flat within `flat` metres of the middle, then rising behind and at the sides. */
export const hillHeight = (flat: number, height: number, reach = 45): Height => (x, z) => {
  const r = Math.max(0, Math.hypot(x, z * 1.1) - flat) / (reach - flat);
  const roll = 0.72 + 0.28 * Math.sin(x * 0.13 + 1.3) * Math.cos(z * 0.16 + 0.4);
  const swell = Math.min(1, r * 3) * (Math.sin(x * 0.31) * Math.cos(z * 0.27) * 0.3);
  return Math.min(1.25, r) ** 1.25 * height * roll * (z > 0 ? Math.max(0.1, 1 - z / 34) : 1) + swell;
};
