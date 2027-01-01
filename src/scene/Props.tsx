// Poly Haven props, all painted from one shared picture, and plants made from drawn leaves.
import { useGLTF } from '@react-three/drei';
import { useLayoutEffect, useMemo, useRef } from 'react';
import {
  BufferGeometry, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute, InstancedMesh, Mesh, MeshStandardMaterial, NoColorSpace, Object3D, PlaneGeometry, type Material, type WebGLProgramParametersWithUniforms,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { usePreset } from '../game/settings';
import { seeded } from './shape';
import { loadPicture, surface } from './surfaces';

const URL = `${import.meta.env.BASE_URL}models/props.glb`;
useGLTF.preload(URL, false, true);

export type PropName = 'vase' | 'jar' | 'amphora' | 'jug' | 'hamper' | 'cask' | 'crate' | 'box' | 'bowl' | 'stool' | 'bucket' | 'firepit' | 'door' | 'rock';
export type PlantName = 'olive' | 'palm' | 'cypress' | 'bush' | 'grass';

/** x, z, scale, heading, y */
export type Spot = readonly [x: number, z: number, scale?: number, heading?: number, y?: number];

const TINT: Partial<Record<PropName, string>> = { vase: '#c98a5c', jar: '#c27c4e', amphora: '#d09a6c', jug: '#b87448', hamper: '#fff0cc' };
const materials = new Map<string, Material>();
function propMaterial(name: PropName): Material {
  const tint = TINT[name] ?? '#ffffff';
  let m = materials.get(tint);
  if (!m) {
    const size = 2048;
    const first = materials.values().next().value as MeshStandardMaterial | undefined;
    m = new MeshStandardMaterial({
      color: tint, roughness: 0.85,
      map: first?.map ?? loadPicture('models/props.webp', { size, flip: false }), normalMap: first?.normalMap ?? loadPicture('models/props-n.webp', { size, flip: false, space: NoColorSpace }),
    });
    materials.set(tint, m);
  }
  return m;
}

/** Each prop is unpacked once and shared for the whole visit. */
const unpacked = new Map<PropName, BufferGeometry>();
export function useProp(name: PropName): { geometry: BufferGeometry; material: Material } {
  const { nodes } = useGLTF(URL, false, true);
  return useMemo(() => {
    const ready = unpacked.get(name);
    if (ready) return { geometry: ready, material: propMaterial(name) };
    const node = nodes[name];
    if (!(node instanceof Mesh)) throw new Error(`E_PROP_MISSING ${name}`);
    // Small files store positions as scaled integers; the node's matrix turns them back into metres.
    node.updateMatrix();
    const geometry = (node.geometry as BufferGeometry).clone();
    for (const key of ['position', 'normal']) {
      const a = geometry.getAttribute(key)!;
      const plain = new Float32BufferAttribute(a.count * 3, 3);
      for (let i = 0; i < a.count; i++) plain.setXYZ(i, a.getX(i), a.getY(i), a.getZ(i));
      geometry.setAttribute(key, plain);
    }
    geometry.applyMatrix4(node.matrix);
    unpacked.set(name, geometry);
    return { geometry, material: propMaterial(name) };
  }, [nodes, name]);
}

const dummy = new Object3D();
/** An instanced mesh's transforms, from a list of spots. */
export function useSpots(at: readonly Spot[], geometry: BufferGeometry) {
  const ref = useRef<InstancedMesh>(null);
  const key = useMemo(() => JSON.stringify(at), [at]);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    (JSON.parse(key) as Spot[]).forEach(([x, z, scale = 1, heading = 0, y = 0], i) => {
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, heading, 0);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [key, geometry]);
  return ref;
}

/** Copies of one prop, drawn together. */
export function Props({ name, at, shadow = true }: { name: PropName; at: readonly Spot[]; shadow?: boolean }) {
  const { geometry, material } = useProp(name);
  const ref = useSpots(at, geometry);
  return <instancedMesh key={at.length} ref={ref} args={[geometry, material, at.length]} castShadow={shadow} receiveShadow />;
}

// ---------------------------------------------------------------- plants

/** Corners of each drawing in surfaces/foliage.webp: [u0, v0, u1, v1]. */
const LEAVES = { twig: [0, 0.5, 0.5, 1], frond: [0.5, 0.5, 1, 1], grass: [0, 0, 0.5, 0.5], bush: [0.5, 0, 1, 0.5] } as const;
const wind = { value: 0 };
export const blow = (seconds: number): void => void (wind.value = seconds);

let leafy: MeshStandardMaterial | undefined;
function leaves(): MeshStandardMaterial {
  if (leafy) return leafy;
  leafy = new MeshStandardMaterial({ map: loadPicture('surfaces/foliage.webp'), alphaTest: 0.38, side: DoubleSide, roughness: 0.9, vertexColors: true });
  leafy.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
    shader.uniforms['wind'] = wind;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float wind;').replace('#include <begin_vertex>', `#include <begin_vertex>
      vec3 root = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
      float sway = (1.0 - color.b / max(color.r, 0.01)) * 10.0;
      transformed.x += sin(wind * 1.3 + root.x * 0.7 + position.y * 0.9) * sway * 0.05;
      transformed.z += cos(wind * 1.1 + root.z * 0.6 + position.x * 0.8) * sway * 0.04;`);
    // Both sides of a leaf take the crown's light, so the lighting is not flipped for the back.
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
  };
  return leafy;
}

/** A leaf card whose lighting points outward from the crown, so the whole crown shades like one soft mass. */
function card(kind: keyof typeof LEAVES, w: number, h: number, place: (o: Object3D) => void, centre: readonly [number, number, number], shade = 1, bend = 0): BufferGeometry {
  const g = new PlaneGeometry(w, h, bend ? 6 : 1, 1);
  if (kind === 'frond') g.translate(w / 2, 0, 0);
  else g.translate(0, h / 2, 0);
  const pos = g.attributes['position']!;
  if (bend) for (let i = 0; i < pos.count; i++) {
    pos.setY(i, pos.getY(i) * 0.9);
    pos.setZ(i, -bend * (pos.getX(i) / w) ** 2 * w - Math.abs(pos.getY(i)) * 0.35);
  }
  const [u0, v0, u1, v1] = LEAVES[kind];
  const uv = g.attributes['uv']!;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0));
  const o = new Object3D();
  place(o);
  o.updateMatrix();
  g.applyMatrix4(o.matrix);
  const nor = g.attributes['normal']!;
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const [x, y, z] = [pos.getX(i) - centre[0], pos.getY(i) - centre[1], pos.getZ(i) - centre[2]];
    const l = Math.hypot(x, y, z) || 1;
    nor.setXYZ(i, x / l, y / l + 0.25, z / l);
    // Blue a hair below red marks how far the wind moves this corner.
    const loose = kind === 'grass' ? (pos.getY(i) > 0.1 ? 0.06 : 0) : 0.05;
    colors.set([shade, shade, shade * (1 - loose)], i * 3);
  }
  g.setAttribute('color', new Float32BufferAttribute(colors, 3));
  return g;
}

interface Plant { trunk?: BufferGeometry; leaf: BufferGeometry }
const grown = new Map<PlantName, Plant>();

function limb(from: [number, number, number], to: [number, number, number], r0: number, r1: number): BufferGeometry {
  const o = new Object3D();
  const length = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  const g = new CylinderGeometry(r1, r0, length, 7, 1, true).translate(0, length / 2, 0).rotateX(Math.PI / 2);
  o.position.set(...from);
  o.lookAt(...to);
  o.updateMatrix();
  return g.applyMatrix4(o.matrix);
}

function wood(parts: BufferGeometry[], hex: string): BufferGeometry {
  const g = mergeGeometries(parts.map((x) => x.toNonIndexed()))!;
  const c = new Color(hex);
  g.setAttribute('color', new Float32BufferAttribute(Float32Array.from({ length: g.attributes['position']!.count * 3 }, (_, i) => [c.r, c.g, c.b][i % 3]!), 3));
  return g;
}

function grow(name: PlantName): Plant {
  const random = seeded(name.length * 17 + 3);
  const cards: BufferGeometry[] = [];
  if (name === 'olive') {
    const limbs = [limb([0, -0.2, 0], [0.12, 1.1, 0.05], 0.3, 0.2)];
    for (let b = 0; b < 6; b++) {
      const a = b * 1.05 + random() * 0.5;
      const tip: [number, number, number] = [Math.cos(a) * (0.9 + random() * 0.5), 2 + random() * 0.8, Math.sin(a) * (0.9 + random() * 0.5)];
      limbs.push(limb([0.12, 1, 0.05], tip, 0.14, 0.05));
      for (let i = 0; i < 9; i++) cards.push(card('twig', 1.5, 1.35, (o) => { o.position.set(tip[0] * (0.7 + random() * 0.6), tip[1] - 0.35 + random() * 0.8, tip[2] * (0.7 + random() * 0.6)); o.rotation.set((random() - 0.5) * 1.5, random() * 6.3, (random() - 0.5) * 1.5); }, [0, 2, 0], 0.75 + random() * 0.25));
    }
    return { trunk: wood(limbs, '#a39a88'), leaf: mergeGeometries(cards)! };
  }
  if (name === 'palm') {
    const trunk: BufferGeometry[] = [];
    for (let i = 0; i < 7; i++) trunk.push(limb([Math.sin(i * 0.22) * 0.5, i * 0.95 - 0.2, 0], [Math.sin((i + 1) * 0.22) * 0.5, (i + 1) * 0.95 - 0.2, 0], 0.24 - i * 0.012, 0.21 - i * 0.012));
    const top: [number, number, number] = [Math.sin(7 * 0.22) * 0.5, 6.45, 0];
    for (let i = 0; i < 30; i++) {
      const up = 1.15 - i * 0.055;
      cards.push(card('frond', 3.2, 1.35, (o) => { o.position.set(...top); o.rotation.set(-Math.PI / 2, i * 2.4, up, 'YZX'); }, [top[0], top[1] - 1.5, 0], 1.05 - i * 0.014, 0.5));
    }
    return { trunk: wood(trunk, '#b59d7c'), leaf: mergeGeometries(cards)! };
  }
  if (name === 'cypress') {
    for (let i = 0; i < 46; i++) {
      const t = i / 46;
      const r = 0.62 * Math.sin(Math.min(1, (1 - t) * 1.25 + 0.05) * 1.5);
      cards.push(card('bush', 1.15, 1.25, (o) => { o.position.set(Math.cos(i * 2.4) * r * 0.6, 0.2 + t * 5.6, Math.sin(i * 2.4) * r * 0.6); o.rotation.set(0, i * 2.4, 0); o.scale.setScalar(0.45 + r); }, [0, 0.2 + t * 5.4, 0], 0.5 + random() * 0.14));
    }
    return { trunk: wood([limb([0, -0.2, 0], [0, 1, 0], 0.13, 0.1)], '#8d7a66'), leaf: mergeGeometries(cards)! };
  }
  if (name === 'bush') {
    for (let i = 0; i < 9; i++) cards.push(card(i % 3 ? 'bush' : 'twig', 1.2, 1, (o) => { o.position.set((random() - 0.5) * 0.7, -0.1 + random() * 0.15, (random() - 0.5) * 0.7); o.rotation.set((random() - 0.5) * 0.8, i * 0.7, 0); }, [0, 0, 0], 0.72 + random() * 0.28));
    return { leaf: mergeGeometries(cards)! };
  }
  for (let i = 0; i < 4; i++) cards.push(card('grass', 0.95, 0.42, (o) => { o.position.set((random() - 0.5) * 0.6, -0.03, (random() - 0.5) * 0.6); o.rotation.set(0, (i * Math.PI) / 4 + random(), 0); }, [0, -2, 0], 0.66 + random() * 0.14));
  return { leaf: mergeGeometries(cards)! };
}

/** Trees, bushes and grass. Shared for the whole visit, so they are never thrown away. */
export function Plants({ name, at, shadow = true }: { name: PlantName; at: readonly Spot[]; shadow?: boolean }) {
  const { crowd } = usePreset();
  const plant = useMemo(() => {
    const ready = grown.get(name) ?? grow(name);
    grown.set(name, ready);
    return ready;
  }, [name]);
  const some = useMemo(() => (name === 'grass' ? at.filter((_, i) => (i * 0.618) % 1 < crowd) : at), [at, name, crowd]);
  const leaf = useSpots(some, plant.leaf);
  const trunk = useSpots(some, plant.leaf);
  return (
    <>
      <instancedMesh key={`l${some.length}`} ref={leaf} args={[plant.leaf, leaves(), some.length]} castShadow={shadow} receiveShadow />
      {plant.trunk && <instancedMesh key={`t${some.length}`} ref={trunk} args={[plant.trunk, surface('bark'), some.length]} castShadow={shadow} receiveShadow />}
    </>
  );
}
