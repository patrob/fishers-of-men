// Picture quality, mouse speed and sound. Saved on this device.
import { create } from 'zustand';
import { warn } from './log';

export type Quality = 'low' | 'medium' | 'high';
export const QUALITIES: readonly Quality[] = ['low', 'medium', 'high'];

export interface Preset {
  /** Most device pixels per CSS pixel. It steps down if the frame rate drops. */
  dpr: readonly number[];
  shadowMap: number;
  /** Metres from the camera at which people switch to lighter figures. */
  lod: readonly [near: number, far: number];
  /** Share of background people and grass to draw. */
  crowd: number;
  /** Surface textures are shrunk to this many pixels. */
  texture: number;
  anisotropy: number;
  /** Ambient occlusion, bloom and sun shafts. */
  effects: boolean;
}

export const PRESETS: Record<Quality, Preset> = {
  low: { dpr: [0.75, 1], shadowMap: 1024, lod: [3, 9], crowd: 0.45, texture: 512, anisotropy: 1, effects: false },
  medium: { dpr: [1, 1.25, 1.5], shadowMap: 2048, lod: [5, 16], crowd: 0.75, texture: 1024, anisotropy: 4, effects: false },
  high: { dpr: [1, 1.25, 1.5], shadowMap: 4096, lod: [12, 34], crowd: 1, texture: 1024, anisotropy: 8, effects: true },
};

/** How fast the mouse turns the camera: 1 is normal. */
export const LOOK = { slowest: 0.25, fastest: 3, step: 0.25 } as const;

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch (error) {
    warn('SETTING_READ', error);
    return null;
  }
}
function write(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch (error) {
    warn('SETTING_WRITE', error);
  }
}

const isQuality = (q: string | null): q is Quality => QUALITIES.includes(q as Quality);
/** It starts on High. `?quality=low` in the address wins. */
function firstQuality(): Quality {
  const [asked, saved] = [new URLSearchParams(location.search).get('quality'), read('fom.quality')];
  return isQuality(asked) ? asked : isQuality(saved) ? saved : 'high';
}
export const cleanLook = (n: number): number => (Number.isFinite(n) && n > 0 ? Math.min(LOOK.fastest, Math.max(LOOK.slowest, n)) : 1);

interface Settings {
  quality: Quality;
  look: number;
  muted: boolean;
  cycleQuality: () => void;
  setLook: (look: number) => void;
  toggleMute: () => void;
}

export const useSettings = create<Settings>()((set, get) => ({
  quality: firstQuality(),
  look: cleanLook(Number(read('fom.look') ?? 1)),
  muted: read('fom.muted') === 'yes',
  cycleQuality: () => {
    const quality = QUALITIES[(QUALITIES.indexOf(get().quality) + 1) % QUALITIES.length]!;
    write('fom.quality', quality);
    set({ quality });
  },
  setLook: (wanted) => {
    const look = cleanLook(wanted);
    write('fom.look', String(look));
    set({ look });
  },
  toggleMute: () => {
    const muted = !get().muted;
    write('fom.muted', muted ? 'yes' : 'no');
    set({ muted });
  },
}));

export const preset = (): Preset => PRESETS[useSettings.getState().quality];
export const usePreset = (): Preset => PRESETS[useSettings((s) => s.quality)];
