import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { SurfaceName } from './surfaces';

export type V3 = readonly [number, number, number];
export interface Place { at?: V3; rot?: V3; scale?: V3 | number }

/** Metres covered by one repeat of each surface picture. */
const TILE: Record<SurfaceName, number> = { plaster: 2.6, stone: 2.4, ashlar: 3, rubble: 2.2, paving: 4.2, sand: 5, dirt: 4.5, grass: 7, wood: 1.5, tiles: 2.2, linen: 0.8, bark: 0.9 };

const m = new THREE.Matrix4();
const q = new THREE.Quaternion();
const e = new THREE.Euler();
const p = new THREE.Vector3();
const n = new THREE.Vector3();

interface Options extends Place {
  /** `box`: project the picture flat from outside. `wrap`: keep the shape's own mapping, scaled to [around, up] metres. */
  map?: 'box' | readonly [number, number];
  /** Darkens the foot of a wall a little, where dirt and shade gather. */
  foot?: boolean;
}

/** Collects primitives and merges them into one geometry per surface, so a whole street is a few draw calls. */
export class Shape {
  private parts = new Map<SurfaceName, THREE.BufferGeometry[]>();

  add(source: THREE.BufferGeometry, color: string, surface: SurfaceName, { at = [0, 0, 0], rot = [0, 0, 0], scale = 1, map = 'box', foot = false }: Options = {}): this {
    const geo = source.index ? source.toNonIndexed() : source.clone();
    source.dispose();
    for (const name of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(name)) geo.deleteAttribute(name);
    if (!geo.attributes['uv']) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(geo.attributes['position']!.count * 2), 2));
    const s: V3 = typeof scale === 'number' ? [scale, scale, scale] : scale;
    const tile = TILE[surface];
    // Wood grain runs along the longest side, so planks are mapped before they are turned.
    if (surface === 'wood' && map === 'box') this.project(geo, tile, true, s);
    geo.applyMatrix4(m.compose(new THREE.Vector3(...at), q.setFromEuler(e.set(...rot)), new THREE.Vector3(...s)));
    if (surface !== 'wood' && map === 'box') this.project(geo, tile, false);
    const uv = geo.attributes['uv']!;
    if (map !== 'box') for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * map[0]) / tile, (uv.getY(i) * map[1]) / tile);
    const c = new THREE.Color(color);
    const pos = geo.attributes['position']!;
    const colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const k = foot && pos.getY(i) < at[1] ? 0.68 : 1;
      colors.set([c.r * k, c.g * k, c.b * k], i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.parts.set(surface, [...(this.parts.get(surface) ?? []), geo]);
    return this;
  }

  private project(geo: THREE.BufferGeometry, tile: number, grain: boolean, s: V3 = [1, 1, 1]): void {
    const pos = geo.attributes['position']!;
    const nor = geo.attributes['normal']!;
    const uv = geo.attributes['uv']!;
    geo.computeBoundingBox();
    const size = geo.boundingBox!.getSize(new THREE.Vector3()).multiply(p.set(...s));
    const long = size.x >= size.y && size.x >= size.z ? 0 : size.y >= size.z ? 1 : 2;
    for (let i = 0; i < pos.count; i += 3) {
      // One direction per triangle keeps the picture unbroken across it.
      n.set(nor.getX(i) + nor.getX(i + 1) + nor.getX(i + 2), nor.getY(i) + nor.getY(i + 1) + nor.getY(i + 2), nor.getZ(i) + nor.getZ(i + 1) + nor.getZ(i + 2)).normalize();
      for (let k = i; k < i + 3; k++) {
        p.fromBufferAttribute(pos, k);
        if (grain) p.multiply(n.clone().set(...s));
        let u: number;
        let v: number;
        if (grain) {
          const axis = Math.abs(n.x) > 0.6 ? 0 : Math.abs(n.y) > 0.6 ? 1 : 2;
          const along = long === axis ? (axis + 1) % 3 : long;
          v = p.getComponent(along);
          u = p.getComponent(3 - axis - along) + along * 0.37;
        } else if (Math.abs(n.y) > 0.7) {
          u = p.x;
          v = -p.z;
        } else {
          const l = Math.hypot(n.x, n.z) || 1;
          u = (p.x * n.z - p.z * n.x) / l;
          v = p.y;
        }
        uv.setXY(k, u / tile, v / tile);
      }
    }
  }

  box(size: V3, color: string, surface: SurfaceName, place?: Options) { return this.add(new THREE.BoxGeometry(...size), color, surface, place); }
  cyl(top: number, bottom: number, height: number, color: string, surface: SurfaceName, place?: Options, sides = 14, open = false) {
    return this.add(new THREE.CylinderGeometry(top, bottom, height, sides, 1, open), color, surface, { map: [Math.PI * (top + bottom), height], ...place });
  }
  ball(radius: number, color: string, surface: SurfaceName, place?: Options) { return this.add(new THREE.IcosahedronGeometry(radius, 2), color, surface, place); }

  build(): Built {
    const parts = [...this.parts.entries()].map(([surface, list]) => {
      const geometry = mergeGeometries(list);
      if (!geometry) throw new Error('E_MERGE_FAILED');
      list.forEach((g) => g.dispose());
      geometry.computeBoundingSphere();
      return { surface, geometry };
    });
    this.parts.clear();
    return { parts, dispose: () => parts.forEach((x) => x.geometry.dispose()) };
  }
}

export interface Built { parts: Array<{ surface: SurfaceName; geometry: THREE.BufferGeometry }>; dispose(): void }

/** `useMemo` for things that hold graphics memory: frees them when the scene goes away. */
export function useDisposable<T extends { dispose(): void }>(make: () => T, deps: readonly unknown[] = []): T {
  const thing = useMemo(make, deps); // eslint-disable-line react-hooks/exhaustive-deps -- callers pass the list
  useEffect(() => () => thing.dispose(), [thing]);
  return thing;
}

export { seeded } from '../data/random';
