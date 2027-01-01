// Picture quality. Saved on this device; tablets start on Medium, computers on High.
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

const KEY = 'fom.quality';
export const hasTouch = (): boolean => navigator.maxTouchPoints > 0 || window.matchMedia('(any-pointer: coarse)').matches;

function initial(): Quality {
  const asked = new URLSearchParams(location.search).get('quality') as Quality | null;
  if (asked && QUALITIES.includes(asked)) return asked;
  try {
    const saved = localStorage.getItem(KEY) as Quality | null;
    if (saved && QUALITIES.includes(saved)) return saved;
  } catch (error) {
    warn('QUALITY_READ', error);
  }
  return hasTouch() ? 'medium' : 'high';
}

export const useSettings = create<{ quality: Quality; cycleQuality: () => void }>()((set, get) => ({
  quality: initial(),
  cycleQuality: () => {
    const quality = QUALITIES[(QUALITIES.indexOf(get().quality) + 1) % QUALITIES.length]!;
    try {
      localStorage.setItem(KEY, quality);
    } catch (error) {
      warn('QUALITY_WRITE', error);
    }
    set({ quality });
  },
}));

export const preset = (): Preset => PRESETS[useSettings.getState().quality];
export const usePreset = (): Preset => PRESETS[useSettings((s) => s.quality)];
