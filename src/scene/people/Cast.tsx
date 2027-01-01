// Draws every Actor. One instanced mesh per body and level of detail; the graphics chip does the posing.
import { useGLTF } from '@react-three/drei';
import { useFrame, useLoader, useThree } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import {
  BufferGeometry, DoubleSide, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedMesh, MeshDepthMaterial, MeshStandardMaterial, NoColorSpace, RGBADepthPacking, SkinnedMesh, SRGBColorSpace,
  TextureLoader, type DataTexture, type Material, type Texture, type WebGLProgramParametersWithUniforms,
} from 'three';
import { preset } from '../../game/settings';
import { actors, BODIES, type Actor, type Body } from './actors';
import { bakeBones, loadMotion, restJoints, type Motion } from './motion';

const BASE = import.meta.env.BASE_URL;
const MODEL = `${BASE}people/people.glb`;
const PICTURES = [`${BASE}people/atlas.webp`, `${BASE}people/atlas-n.webp`];
useGLTF.preload(MODEL, false, true);

let motionPromise: Promise<unknown> | undefined;
let motion: Motion | undefined;
let failed: unknown;
/** Suspends until the motion file is here. */
function useMotion(): Motion {
  if (motion) return motion;
  // Thrown to the app's guard, which logs it and offers the "again" button.
  if (failed) throw failed;
  motionPromise ??= loadMotion(BASE).then((m) => (motion = m), (error: unknown) => { failed = error; });
  throw motionPromise; // This is how Suspense waits.
}

const HEAD = /* glsl */ `
  uniform sampler2D bones; uniform vec2 boneSize;
  attribute vec4 iAnim; attribute vec4 iTint; attribute float iSkin; attribute vec4 code;
  attribute vec4 joint; attribute vec4 weight;
  varying vec3 vTint; varying float vMetal;
  vec4 boneRow(float j, float k, float row) { return texture2D(bones, vec2((j * 3.0 + k + 0.5) / boneSize.x, (row + 0.5) / boneSize.y)); }
  vec3 unpackTint(float n) { return vec3(floor(n / 65536.0), floor(mod(n, 65536.0) / 256.0), mod(n, 256.0)) / 255.0; }
  void pose(inout vec3 p, inout vec3 n) {
    vec4 m0 = vec4(0.0), m1 = vec4(0.0), m2 = vec4(0.0);
    for (int i = 0; i < 4; i++) {
      float w = weight[i];
      if (w < 0.004) continue;
      float j = joint[i];
      float a = w * iAnim.z;
      m0 += boneRow(j, 0.0, iAnim.x) * a; m1 += boneRow(j, 1.0, iAnim.x) * a; m2 += boneRow(j, 2.0, iAnim.x) * a;
      if (iAnim.z < 0.999) {
        float b = w - a;
        m0 += boneRow(j, 0.0, iAnim.y) * b; m1 += boneRow(j, 1.0, iAnim.y) * b; m2 += boneRow(j, 2.0, iAnim.y) * b;
      }
    }
    vec4 q = vec4(p, 1.0);
    p = vec3(dot(m0, q), dot(m1, q), dot(m2, q));
    n = normalize(vec3(dot(m0.xyz, n), dot(m1.xyz, n), dot(m2.xyz, n)));
    float option = floor(code.g * 8.0 + 0.5);
    if (option > 0.5 && mod(floor(iAnim.w / exp2(option)), 2.0) < 0.5) p = vec3(0.0);
    float part = floor(code.r * 8.0 + 0.5);
    vTint = part < 0.5 ? vec3(1.0) : part < 1.5 ? unpackTint(iSkin) : part < 2.5 ? unpackTint(iTint.x) : part < 3.5 ? unpackTint(iTint.y) : part < 4.5 ? unpackTint(iTint.z) : part < 5.5 ? unpackTint(iTint.w) : vec3(0.62, 0.5, 0.34);
    vMetal = part > 5.5 ? 1.0 : part > 0.5 && part < 1.5 ? -1.0 : 0.0;
  }`;

const inject = (bones: DataTexture, lit: boolean) => (shader: WebGLProgramParametersWithUniforms) => {
  shader.uniforms['bones'] = { value: bones };
  shader.uniforms['boneSize'] = { value: [bones.image.width, bones.image.height] };
  shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${HEAD}`);
  if (lit) {
    shader.vertexShader = shader.vertexShader
      .replace('#include <beginnormal_vertex>', 'vec3 posed = position; vec3 objectNormal = normal; pose(posed, objectNormal);')
      .replace('#include <begin_vertex>', 'vec3 transformed = posed;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTint; varying float vMetal;')
      .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= vTint;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vMetal > 0.5 ? 0.38 : vMetal < -0.5 ? 0.62 : roughness;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMetal > 0.5 ? 0.85 : 0.0;');
  } else {
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position; vec3 unused = normal; pose(transformed, unused);');
  }
};

const CAPACITY: Record<Body, number> = { peter: 2, jesus: 2, man: 260, woman: 260, guard: 24 };
interface Batch { mesh: InstancedMesh; anim: Float32Array; tint: Float32Array; skin: Float32Array; attributes: InstancedBufferAttribute[] }

function makeBatch(source: SkinnedMesh, body: Body, material: Material, depth: Material): Batch {
  const n = CAPACITY[body];
  const g = new BufferGeometry();
  const from = source.geometry;
  g.setIndex(from.index);
  const rename = { position: 'position', normal: 'normal', uv: 'uv', color: 'code', skinIndex: 'joint', skinWeight: 'weight' };
  for (const [a, b] of Object.entries(rename)) g.setAttribute(b, from.getAttribute(a)!);
  const anim = new InstancedBufferAttribute(new Float32Array(n * 4), 4);
  const tint = new InstancedBufferAttribute(new Float32Array(n * 4), 4);
  const skin = new InstancedBufferAttribute(new Float32Array(n), 1);
  for (const a of [anim, tint, skin]) a.setUsage(DynamicDrawUsage);
  g.setAttribute('iAnim', anim).setAttribute('iTint', tint).setAttribute('iSkin', skin);
  const mesh = new InstancedMesh(g, material, n);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.customDepthMaterial = depth;
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.count = 0;
  return { mesh, anim: anim.array as Float32Array, tint: tint.array as Float32Array, skin: skin.array as Float32Array, attributes: [anim, tint, skin] };
}

/** Sample row for a clip at a time, clamped so neighbouring clips never bleed in. */
function rowOf(m: Motion, clip: Actor['clip'], time: number): number {
  const c = m.clips[clip];
  const t = time / c.seconds;
  return c.start + (c.loop ? t - Math.floor(t) : Math.min(1, Math.max(0, t))) * (c.rows - 1);
}

export function Cast() {
  const { scene: source } = useGLTF(MODEL, false, true);
  const [map, normalMap] = useLoader(TextureLoader, PICTURES) as [Texture, Texture];
  const moves = useMotion();
  const { gl } = useThree();

  const { group, batches, free } = useMemo(() => {
    for (const t of [map, normalMap]) {
      t.flipY = false;
      t.colorSpace = t === map ? SRGBColorSpace : NoColorSpace;
      t.anisotropy = Math.min(4, gl.capabilities.getMaxAnisotropy());
      t.needsUpdate = true;
    }
    const root = new Group();
    root.name = 'cast';
    const all = new Map<Body, Batch[]>();
    const trash: Array<{ dispose(): void }> = [];
    for (const body of BODIES) {
      const lods = [0, 1, 2].map((i) => source.getObjectByName(`${body}_${i}`));
      if (!lods.every((o): o is SkinnedMesh => o instanceof SkinnedMesh)) throw new Error(`E_BODY_MISSING ${body}`);
      const bones = bakeBones(moves, restJoints(lods[0]!.skeleton));
      const material = new MeshStandardMaterial({ map, normalMap, alphaTest: 0.42, side: DoubleSide, roughness: 0.88 });
      material.onBeforeCompile = inject(bones, true);
      const depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking, side: DoubleSide });
      depth.onBeforeCompile = inject(bones, false);
      const list = lods.map((o) => makeBatch(o, body, material, depth));
      list.forEach((b) => root.add(b.mesh));
      all.set(body, list);
      trash.push(bones, material, depth, ...list.map((b) => b.mesh), ...list.map((b) => b.mesh.geometry));
    }
    return { group: root, batches: all, free: () => trash.forEach((t) => t.dispose()) };
  }, [source, map, normalMap, moves, gl]);
  useEffect(() => free, [free]);

  // After everyone has moved (-3) and the camera has followed (-2).
  useFrame(({ camera }, rawDt) => {
    const dt = Math.min(rawDt, 0.1);
    const [near, far] = preset().lod;
    for (const list of batches.values()) for (const b of list) b.mesh.count = 0;
    for (const a of actors) {
      a.time += dt * a.rate;
      a.beforeTime += dt * a.rate;
      a.blend = Math.min(1, a.blend + dt / a.fade);
      if (!a.visible) continue;
      const d = Math.hypot(a.x - camera.position.x, a.y + 1 - camera.position.y, a.z - camera.position.z);
      const { mesh, anim, tint, skin } = batches.get(a.body)![d < near ? 0 : d < far ? 1 : 2]!;
      const i = mesh.count;
      if (i >= CAPACITY[a.body]) continue;
      mesh.count = i + 1;
      const s = a.scale;
      const c = Math.cos(a.heading) * s;
      const n = Math.sin(a.heading) * s;
      mesh.instanceMatrix.array.set([c, 0, -n, 0, 0, s, 0, 0, n, 0, c, 0, a.x, a.y, a.z, 1], i * 16);
      anim[i * 4] = rowOf(moves, a.clip, a.time);
      anim[i * 4 + 1] = rowOf(moves, a.before, a.beforeTime);
      anim[i * 4 + 2] = a.blend * a.blend * (3 - 2 * a.blend);
      anim[i * 4 + 3] = a.wears;
      tint[i * 4] = a.robe;
      tint[i * 4 + 1] = a.mantle;
      tint[i * 4 + 2] = a.hair;
      tint[i * 4 + 3] = a.cloth;
      skin[i] = a.skin;
    }
    const farShadows = preset().effects;
    for (const list of batches.values()) for (const [lod, { mesh, attributes }] of list.entries()) {
      // Far figures cast no shadow on Low and Medium: a crowd of hundreds would be drawn twice.
      mesh.castShadow = lod < 2 || farShadows;
      mesh.visible = mesh.count > 0;
      if (!mesh.visible) continue;
      for (const at of [mesh.instanceMatrix, ...attributes]) {
        at.clearUpdateRanges();
        at.addUpdateRange(0, mesh.count * at.itemSize);
        at.needsUpdate = true;
      }
    }
  }, -1);

  return <primitive object={group} />;
}
