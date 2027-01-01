import * as THREE from 'three';
import type { Look } from '../data/disciples';
import { Shape } from './shape';

export type Pose = 'stand' | 'sit' | 'raise';
const EYES = '#2a1c16';
const SANDAL = '#6b4a30';
const lathe = (points: Array<[number, number]>) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), 10);

function head(s: Shape, look: Look, y: number): void {
  const r = 0.185;
  s.ball(r, look.skin, { at: [0, y, 0], scale: [0.94, 1.08, 0.96] });
  s.ball(0.021, EYES, { at: [-0.066, y + 0.02, 0.168] }).ball(0.021, EYES, { at: [0.066, y + 0.02, 0.168] });
  const style = look.hairStyle ?? 'short';
  if (style === 'cloth') {
    const cloth = look.cloth ?? '#e8dcc0';
    s.add(new THREE.SphereGeometry(r * 1.16, 10, 5, 0, Math.PI * 2, 0, Math.PI * 0.42), cloth, { at: [0, y + 0.02, -0.01] });
    s.add(new THREE.CylinderGeometry(r * 1.14, r * 1.75, 0.42, 10, 1, true, Math.PI * 0.3, Math.PI * 1.4), cloth, { at: [0, y - 0.13, -0.01] });
  } else if (style !== 'bald') {
    s.add(new THREE.SphereGeometry(r * 1.13, 10, 4, 0, Math.PI * 2, 0, Math.PI * 0.36), look.hair, { at: [0, y + 0.03, -0.015] });
    s.add(new THREE.SphereGeometry(r * 1.13, 8, 6, Math.PI * 0.96, Math.PI * 1.08, 0, Math.PI * (style === 'long' ? 0.75 : 0.6)), look.hair, { at: [0, y + 0.03, -0.01] });
    if (style === 'long') s.cyl(0.15, 0.17, 0.3, look.hair, { at: [0, y - 0.19, -0.1], scale: [1, 1, 0.55] });
  }
  if (look.beard) s.ball(0.125, look.hair, { at: [0, y - 0.13, 0.075], scale: [1, 0.95, 0.85] });
}

function mantle(s: Shape, color: string, y: number): void {
  // A cloak over the left shoulder, wrapped across the body to the right hip.
  s.add(new THREE.TorusGeometry(0.25, 0.062, 5, 12), color, { at: [0, y - 0.3, 0], rot: [Math.PI / 2, 0.72, 0], scale: [1.16, 1.02, 1.7] });
  s.box([0.2, 0.74, 0.05], color, { at: [0.15, y - 0.55, -0.235], rot: [0.14, 0, 0] });
  s.box([0.17, 0.5, 0.05], color, { at: [0.15, y - 0.36, 0.215], rot: [-0.1, 0, 0] });
}

function arm(s: Shape, look: Look, side: number, at: [number, number, number], swing: number, lift: number): void {
  const pivot = new THREE.Group();
  pivot.position.set(...at);
  pivot.rotation.set(swing, 0, side * lift);
  pivot.updateMatrix();
  const sleeve = new THREE.CylinderGeometry(0.07, 0.115, 0.46, 7).translate(0, -0.22, 0).applyMatrix4(pivot.matrix);
  const hand = new THREE.IcosahedronGeometry(0.06, 0).translate(0, -0.49, 0).applyMatrix4(pivot.matrix);
  s.add(sleeve, look.mantle && side > 0 ? look.mantle : look.robe).add(hand, look.skin);
}

/** A whole person in one geometry, for instanced crowds. Feet at y=0, facing +z. */
export function personGeometry(look: Look, pose: Pose): THREE.BufferGeometry {
  const s = new Shape();
  if (pose === 'sit') {
    s.add(lathe([[0, 0], [0.42, 0.02], [0.43, 0.16], [0.27, 0.34], [0.24, 0.62], [0.2, 0.78], [0.08, 0.86], [0, 0.86]]), look.robe);
    s.ball(0.17, look.robe, { at: [-0.19, 0.16, 0.3], scale: [1, 0.8, 1.3] }).ball(0.17, look.robe, { at: [0.19, 0.16, 0.3], scale: [1, 0.8, 1.3] });
    if (look.mantle) mantle(s, look.mantle, 0.84);
    arm(s, look, -1, [-0.23, 0.76, 0.02], -0.85, 0.05);
    arm(s, look, 1, [0.23, 0.76, 0.02], -0.85, 0.05);
    head(s, look, 1.01);
  } else {
    body(s, look);
    feet(s);
    const [swing, lift] = pose === 'raise' ? [-2.3, -0.35] : [-0.08, 0.14];
    arm(s, look, -1, [-0.24, 1.3, 0], swing, lift);
    arm(s, look, 1, [0.24, 1.3, 0], swing, lift);
  }
  const geo = s.build();
  geo.scale(look.scale ?? 1, look.scale ?? 1, look.scale ?? 1);
  return geo;
}

function body(s: Shape, look: Look): void {
  s.add(lathe([[0, 0.07], [0.33, 0.07], [0.3, 0.4], [0.225, 0.9], [0.25, 1.18], [0.21, 1.34], [0.08, 1.42], [0, 1.42]]), look.robe);
  s.cyl(0.236, 0.236, 0.07, look.mantle ?? '#7a5a3c', { at: [0, 0.92, 0] }, 10);
  if (look.mantle) mantle(s, look.mantle, 1.38);
  head(s, look, 1.57);
}

const foot = (s: Shape, x: number) => s.box([0.12, 0.08, 0.26], SANDAL, { at: [x, 0.04, 0.06] });
const feet = (s: Shape) => { foot(s, -0.12); foot(s, 0.12); };

export interface PersonParts { body: THREE.BufferGeometry; armL: THREE.BufferGeometry; armR: THREE.BufferGeometry; foot: THREE.BufferGeometry }

/** A seated person for far-off crowds: about a tenth of the triangles. */
export function distantGeometry(look: Look): THREE.BufferGeometry {
  const s = new Shape();
  s.cyl(0.19, 0.44, 0.84, look.robe, { at: [0, 0.42, 0] }, 6);
  s.add(new THREE.IcosahedronGeometry(0.2, 0), look.skin, { at: [0, 1, 0.02] });
  s.add(new THREE.SphereGeometry(0.23, 6, 2, 0, Math.PI * 2, 0, Math.PI * 0.5), look.cloth ?? look.hair, { at: [0, 1.02, -0.03] });
  if (look.mantle) s.box([0.14, 0.6, 0.5], look.mantle, { at: [0.12, 0.55, 0], rot: [0, 0, 0.3] });
  const geo = s.build();
  return geo.scale(look.scale ?? 1, look.scale ?? 1, look.scale ?? 1);
}

/** The same person in moving parts, for characters who walk. */
export function personParts(look: Look): PersonParts {
  const torso = new Shape();
  body(torso, look);
  const limb = (side: number) => {
    const s = new Shape();
    arm(s, look, side, [0, 0, 0], 0, 0);
    return s.build();
  };
  const f = new Shape();
  foot(f, 0);
  return { body: torso.build(), armL: limb(-1), armR: limb(1), foot: f.build() };
}
