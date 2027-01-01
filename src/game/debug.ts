// Test hook, present only when the address has ?debug (e.g. http://localhost:5173/?debug).
// It can steer and it can skip, but it never presses the action button: tests must do that.
import type { RootState } from '@react-three/fiber';
import { autopilot, player } from './runtime';
import { beatIndex, type BeatId } from '../data/beats';
import { isEnding, stepOf } from './machine';
import { useGame } from './store';

export const debug = new URLSearchParams(location.search).has('debug');

/** Every step visited since the last goTo, recorded as it happens. */
let visited: string[] = [];
let scene: RootState['scene'] | undefined;

const frames = { calls: 0, triangles: 0, count: 0, since: performance.now(), slowest: 0, last: performance.now() };
export function countFrame({ gl, scene: current }: RootState): void {
  scene = current;
  const now = performance.now();
  frames.slowest = Math.max(frames.slowest, now - frames.last);
  frames.last = now;
  frames.count += 1;
  // three.js resets these at each render, so this reads the previous frame, shadows included.
  frames.calls = gl.info.render.calls;
  frames.triangles = gl.info.render.triangles;
}

export const fomHook = {
  state() {
    const { screen, story, near, discipleId } = useGame.getState();
    const step = stepOf(story);
    return { screen, discipleId, phase: story.phase, beat: story.beat, step: step?.id ?? null, kind: step?.kind ?? null, done: story.done.length, acting: story.acting !== null, ready: player.run === useGame.getState().run, ended: isEnding(story), near, x: player.x, z: player.z };
  },
  visited: () => visited,
  /** Is something with this name in the 3D scene? */
  sees: (name: string) => scene?.getObjectByName(name) !== undefined,
  /** Steer toward the nearest goal through the same stick input a player uses. */
  autopilot(on: boolean) { autopilot.on = on; },
  /** Jump straight to a chapter. */
  goTo(beat: BeatId) { useGame.getState().playBeat(beatIndex(beat)); },
  /** Average fps and slowest frame since the last call. */
  fps() {
    const now = performance.now();
    const out = { fps: (frames.count * 1000) / (now - frames.since), slowestMs: frames.slowest, calls: frames.calls, triangles: frames.triangles };
    Object.assign(frames, { count: 0, since: now, slowest: 0 });
    return out;
  },
};

declare global {
  interface Window { __fom?: typeof fomHook }
}
if (debug) {
  window.__fom = fomHook;
  useGame.subscribe(({ story, run }, was) => {
    if (run !== was.run) visited = [];
    const id = stepOf(story)?.id;
    if (id && visited.at(-1) !== id) visited = [...visited, id];
  });
}
