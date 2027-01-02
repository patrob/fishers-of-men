// Turns motion.bin into one bone texture per body: a row per frame, three texels per bone.
// The file stores world rotations, so bodies of any size share it. See scripts/blender/make_motion.py.
import { ClampToEdgeWrapping, DataTexture, DataUtils, HalfFloatType, LinearFilter, RGBAFormat, type Skeleton } from 'three';

export type ClipName =
  | 'idle' | 'talk' | 'walk' | 'stroll' | 'jog' | 'sprint' | 'sneak' | 'crouch' | 'fall' | 'land' | 'reach' | 'pickup' | 'kneel' | 'guard' | 'seat' | 'ledge' | 'throw' | 'carry'
  | 'folded' | 'nod' | 'eat' | 'wake' | 'climb' | 'bless' | 'praise' | 'pull' | 'ground' | 'groundTalk' | 'groundGlad' | 'hold' | 'spear' | 'spearWalk';

export interface Clip { start: number; rows: number; loop: boolean; seconds: number }
export interface Motion { bones: string[]; frames: number; clips: Record<ClipName, Clip>; data: Int16Array }

/** Frames of the kneeling clip before its people stand up. */
const KNEELING = 81;
type Listed = Readonly<Record<string, readonly [start: number, rows: number, loop: number, seconds: number]>>;

export function clipsOf(listed: Listed): Record<ClipName, Clip> {
  const clips = Object.fromEntries(Object.entries(listed).map(([k, [start, rows, loop, seconds]]) => [k, { start, rows, loop: loop === 1, seconds }])) as Record<ClipName, Clip>;
  // The library's clip kneels down, works a while and gets up again. Stop while they are still on their knees.
  const { rows, seconds } = clips.kneel;
  Object.assign(clips.kneel, { rows: KNEELING, seconds: (seconds * (KNEELING - 1)) / (rows - 1) });
  return clips;
}

export async function loadMotion(base: string): Promise<Motion> {
  const [meta, bin] = await Promise.all(['motion.json', 'motion.bin'].map(async (file) => {
    const r = await fetch(`${base}people/${file}`);
    if (!r.ok) throw new Error(`E_HTTP_${r.status} ${file}`);
    return r;
  }));
  const json = await meta!.json() as { bones: string[]; frames: number; clips: Record<string, [number, number, number, number]> };
  return { bones: json.bones, frames: json.frames, clips: clipsOf(json.clips), data: new Int16Array(await bin!.arrayBuffer()) };
}

const PARENT: Record<string, string> = {
  spine_01: 'pelvis', spine_02: 'spine_01', spine_03: 'spine_02', neck_01: 'spine_03', head: 'neck_01', clavicle_l: 'spine_03', clavicle_r: 'spine_03', thigh_l: 'pelvis', thigh_r: 'pelvis',
  upperarm_l: 'clavicle_l', lowerarm_l: 'upperarm_l', hand_l: 'lowerarm_l', upperarm_r: 'clavicle_r', lowerarm_r: 'upperarm_r', hand_r: 'lowerarm_r',
  calf_l: 'thigh_l', foot_l: 'calf_l', ball_l: 'foot_l', calf_r: 'thigh_r', foot_r: 'calf_r', ball_r: 'foot_r',
};

/** Joint positions at rest, in the order the mesh's bone indices use. */
export function restJoints(skeleton: Skeleton): { names: string[]; at: number[][] } {
  return {
    // Several bodies share bone names, so the loader numbers them. The file's own name is in userData.
    names: skeleton.bones.map((b) => String(b.userData['name'] ?? b.name)),
    at: skeleton.boneInverses.map((m) => { const e = m.clone().invert().elements; return [e[12]!, e[13]!, e[14]!]; }),
  };
}

export function bakeBones(motion: Motion, { names, at }: ReturnType<typeof restJoints>): DataTexture {
  const n = names.length;
  const width = n * 3;
  const out = new Uint16Array(width * motion.frames * 4);
  const source = names.map((name) => motion.bones.indexOf(name));
  const parent = names.map((name) => names.indexOf(PARENT[name] ?? ''));
  if (source.includes(-1)) throw new Error('E_BONE_UNKNOWN');
  // Parents first, so each joint can hang from the one before it.
  const order: number[] = [];
  const visit = (j: number) => {
    if (order.includes(j)) return;
    if (parent[j]! >= 0) visit(parent[j]!);
    order.push(j);
  };
  names.forEach((_, j) => visit(j));
  const stride = motion.bones.length * 4 + 4;
  const pos = new Float32Array(n * 3);
  const rot = new Float32Array(n * 9);
  const half = DataUtils.toHalfFloat;
  for (let f = 0; f < motion.frames; f++) {
    const row = f * stride;
    for (const j of order) {
      const q = row + source[j]! * 4;
      let [x, y, z, w] = [motion.data[q]!, motion.data[q + 1]!, motion.data[q + 2]!, motion.data[q + 3]!];
      const l = 1 / Math.hypot(x, y, z, w);
      x *= l; y *= l; z *= l; w *= l;
      const r = j * 9;
      rot[r] = 1 - 2 * (y * y + z * z); rot[r + 1] = 2 * (x * y - z * w); rot[r + 2] = 2 * (x * z + y * w);
      rot[r + 3] = 2 * (x * y + z * w); rot[r + 4] = 1 - 2 * (x * x + z * z); rot[r + 5] = 2 * (y * z - x * w);
      rot[r + 6] = 2 * (x * z - y * w); rot[r + 7] = 2 * (y * z + x * w); rot[r + 8] = 1 - 2 * (x * x + y * y);
      const p = parent[j]!;
      const rest = at[j]!;
      for (let c = 0; c < 3; c++) {
        if (p < 0) pos[j * 3 + c] = rest[c]! + motion.data[row + stride - 4 + c]! / 1000;
        else {
          const from = at[p]!;
          const k = p * 9 + c * 3;
          pos[j * 3 + c] = pos[p * 3 + c]! + rot[k]! * (rest[0]! - from[0]!) + rot[k + 1]! * (rest[1]! - from[1]!) + rot[k + 2]! * (rest[2]! - from[2]!);
        }
      }
      for (let c = 0; c < 3; c++) {
        const k = r + c * 3;
        const o = (f * width + j * 3 + c) * 4;
        out[o] = half(rot[k]!);
        out[o + 1] = half(rot[k + 1]!);
        out[o + 2] = half(rot[k + 2]!);
        out[o + 3] = half(pos[j * 3 + c]! - (rot[k]! * rest[0]! + rot[k + 1]! * rest[1]! + rot[k + 2]! * rest[2]!));
      }
    }
  }
  const texture = new DataTexture(out, width, motion.frames, RGBAFormat, HalfFloatType);
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.wrapS = texture.wrapT = ClampToEdgeWrapping;
  texture.needsUpdate = true;
  return texture;
}
