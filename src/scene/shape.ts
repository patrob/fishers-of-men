import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

type V3 = readonly [number, number, number];
interface Place { at?: V3; rot?: V3; scale?: V3 | number }

const m = new THREE.Matrix4();
const q = new THREE.Quaternion();
const e = new THREE.Euler();

/** Collects coloured primitives and merges them into one faceted geometry, so a whole street is one draw call. */
export class Shape {
  private parts: THREE.BufferGeometry[] = [];

  add(source: THREE.BufferGeometry, color: string, { at = [0, 0, 0], rot = [0, 0, 0], scale = 1 }: Place = {}): this {
    const geo = source.index ? source.toNonIndexed() : source.clone();
    source.dispose();
    for (const name of Object.keys(geo.attributes)) if (name !== 'position') geo.deleteAttribute(name);
    const s: V3 = typeof scale === 'number' ? [scale, scale, scale] : scale;
    geo.applyMatrix4(m.compose(new THREE.Vector3(...at), q.setFromEuler(e.set(...rot)), new THREE.Vector3(...s)));
    const c = new THREE.Color(color);
    const count = geo.attributes['position']!.count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) c.toArray(colors, i * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.parts.push(geo);
    return this;
  }

  box(size: V3, color: string, place?: Place) { return this.add(new THREE.BoxGeometry(...size), color, place); }
  cyl(top: number, bottom: number, height: number, color: string, place?: Place, sides = 9) {
    return this.add(new THREE.CylinderGeometry(top, bottom, height, sides), color, place);
  }
  ball(radius: number, color: string, place?: Place) { return this.add(new THREE.IcosahedronGeometry(radius, 1), color, place); }

  build(): THREE.BufferGeometry {
    const geo = mergeGeometries(this.parts);
    if (!geo) throw new Error('E_MERGE_FAILED');
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    this.parts = [];
    return geo;
  }
}

/** The one material almost everything shares. */
export const paint = new THREE.MeshLambertMaterial({ vertexColors: true });

/** `useMemo` for things that hold graphics memory: frees them when the scene goes away. */
export function useDisposable<T extends { dispose(): void }>(make: () => T, deps: readonly unknown[] = []): T {
  const thing = useMemo(make, deps); // eslint-disable-line react-hooks/exhaustive-deps -- callers pass the list
  useEffect(() => () => thing.dispose(), [thing]);
  return thing;
}

/** Small seeded random source, so every visit looks the same. */
export function seeded(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
