// Everyone on stage. Movers write to an Actor each frame; Cast.tsx draws them all in a few draw calls.
import { Color } from 'three';
import type { Look } from '../../data/disciples';
import type { ClipName } from './motion';

export type Body = 'peter' | 'jesus' | 'man' | 'woman' | 'guard';
export const BODIES: readonly Body[] = ['peter', 'jesus', 'man', 'woman', 'guard'];

export interface Actor {
  body: Body;
  x: number; y: number; z: number; heading: number; scale: number;
  visible: boolean;
  /** Playback speed of the current clip. */
  rate: number;
  clip: ClipName; time: number;
  before: ClipName; beforeTime: number; blend: number; fade: number;
  /** Extras this person wears, one bit each, and packed tints. Worked out from the look. */
  wears: number; robe: number; mantle: number; hair: number; cloth: number; skin: number;
}

export const actors = new Set<Actor>();
/** Those whom nobody may walk through, and how wide they are from the middle. */
export const solid = new Set<Readonly<Pick<Actor, 'x' | 'y' | 'z'>>>();
export const GIRTH = 0.38;

/** Option numbers written by scripts/blender/make_people.py. */
const DRAPE = 1, BEARD = 2, LONG_BEARD = 3, SHORT = 4, LONG = 5, VEIL = 6, CAPE = 7;
const c = new Color();
const pack = (hex: string, over?: readonly [number, number, number]): number => {
  c.set(hex);
  const [r, g, b] = [c.r, c.g, c.b].map((v, i) => Math.round(Math.min(1, v / (over?.[i] ?? 1)) * 255)) as [number, number, number];
  return r * 65536 + g * 256 + b;
};
/** The skin picture is light; tints are measured against it. */
const PALE = [0.72, 0.44, 0.3] as const;

/** What a look means for an actor: body, size, extras and tints. */
function clothes(look: Look): Pick<Actor, 'body' | 'scale' | 'wears' | 'robe' | 'mantle' | 'hair' | 'cloth' | 'skin'> {
  const body = look.body ?? 'man';
  const style = look.hairStyle ?? 'short';
  const options = [look.mantle ? DRAPE : 0, look.mantle || body === 'guard' ? CAPE : CAPE];
  if (look.beard) options.push(look.longBeard ? LONG_BEARD : BEARD);
  if (style === 'short') options.push(SHORT);
  if (style === 'long') options.push(LONG);
  if (style === 'cloth') options.push(VEIL, ...(body === 'man' ? [SHORT] : []));
  return {
    body, scale: look.scale ?? 1,
    wears: options.reduce((sum, o) => sum | (o ? 1 << o : 0), 0),
    robe: pack(look.robe), mantle: pack(look.mantle ?? look.robe), hair: pack(look.hair), cloth: pack(look.cloth ?? '#e8dcc0'), skin: pack(look.skin, PALE),
  };
}

export function makeActor(look: Look, at: Partial<Actor> = {}): Actor {
  return {
    ...clothes(look), x: 0, y: 0, z: 0, heading: 0, visible: true, rate: 1,
    clip: 'idle', time: Math.random() * 4, before: 'idle', beforeTime: 0, blend: 1, fade: 0.25, ...at,
  };
}
/** Changes what somebody wears, and nothing else. */
export const dress = (actor: Actor, look: Look): void => void Object.assign(actor, clothes(look));

/** Cross-fades to another clip. Asking for the clip that is already playing does nothing. */
export function play(actor: Actor, clip: ClipName, { fade = 0.22, from = 0, rate = 1 } = {}): void {
  actor.rate = rate;
  if (actor.clip === clip) return;
  Object.assign(actor, { before: actor.clip, beforeTime: actor.time, blend: 0, fade, clip, time: from });
}
