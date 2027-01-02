// Test hook, present only when the address has ?debug (e.g. http://localhost:5173/?debug).
// It can steer and it can skip, but it never presses the action button: tests must do that.
import type { RootState } from '@react-three/fiber';
import { autopilot, player, view } from './runtime';
import { beatIndex, type BeatId } from '../data/beats';
import { beatOf, isEnding, startBeat, stepOf } from './machine';
import { cardHeld, useGame } from './store';
import { actors, type Actor } from '../scene/people/actors';

export const debug = new URLSearchParams(location.search).has('debug');

/** Every step visited since the last goTo, recorded as it happens. */
let visited: string[] = [];
let scene: RootState['scene'] | undefined;
let camera: RootState['camera'] | undefined;

const frames = { calls: 0, triangles: 0, pixels: '', count: 0, since: performance.now(), slowest: 0, last: performance.now() };
export function countFrame({ gl, scene: current, camera: lens }: RootState): void {
  scene = current;
  camera = lens;
  const now = performance.now();
  frames.slowest = Math.max(frames.slowest, now - frames.last);
  frames.last = now;
  frames.count += 1;
  // Counts everything drawn since the last call: shadows, and every pass of the effects.
  gl.info.autoReset = false;
  frames.calls = gl.info.render.calls;
  frames.triangles = gl.info.render.triangles;
  gl.info.reset();
  frames.pixels = `${gl.domElement.width}x${gl.domElement.height}`;
}

export const fomHook = {
  state() {
    const { screen, story, near, discipleId } = useGame.getState();
    const step = stepOf(story);
    return { screen, discipleId, phase: story.phase, beat: story.beat, step: step?.id ?? null, kind: step?.kind ?? null, done: story.done.length, acting: story.acting !== null, ready: player.run === useGame.getState().run, ended: isEnding(story), near, x: player.x, y: player.y, z: player.z, yaw: view.yaw, held: cardHeld(), move: player.move, speed: player.speed, seen: player.seen, blended: player.blended, caught: useGame.getState().caught };
  },
  visited: () => visited,
  /** Is something with this name in the 3D scene? */
  sees: (name: string) => scene?.getObjectByName(name) !== undefined,
  /** How far the player is from something with this name, in metres. */
  distanceTo(name: string): number {
    const at = scene?.getObjectByName(name)?.position;
    return at ? Math.hypot(at.x - player.x, at.y - player.y, at.z - player.z) : Infinity;
  },
  /** Where the camera is. */
  eye(): readonly [x: number, y: number, z: number] { return camera ? [camera.position.x, camera.position.y, camera.position.z] : [0, 0, 0]; },
  /** Everyone on stage. */
  people: (): readonly Actor[] => [...actors],
  /** Steer toward the nearest goal through the same stick input a player uses. */
  autopilot(on: boolean) { autopilot.on = on; },
  /** Look in a direction: yaw 0 is north. */
  look(yaw: number, pitch = 0.2) { Object.assign(view, { yaw, pitch, touchedAt: performance.now() }); },
  /** Jump straight to a chapter. */
  goTo(beat: BeatId) { useGame.getState().playBeat(beatIndex(beat)); },
  /** Skip ahead to a step of the chapter that is open. The player stays where they are. */
  skipTo(id: string) {
    const { story } = useGame.getState();
    const step = beatOf(story).steps.findIndex((s) => s.id === id);
    if (step >= 0) useGame.setState({ story: { ...startBeat(story.beat), phase: 'play', step }, near: null });
  },
  /** Average fps and slowest frame since the last call. */
  fps() {
    const now = performance.now();
    const out = { fps: (frames.count * 1000) / (now - frames.since), slowestMs: frames.slowest, calls: frames.calls, triangles: frames.triangles, pixels: frames.pixels };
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
    const id = story.phase === 'note' ? undefined : stepOf(story)?.id;
    if (id && visited.at(-1) !== id) visited = [...visited, id];
  });
}
