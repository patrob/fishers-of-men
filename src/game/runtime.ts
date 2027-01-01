// Values that change every frame. They live outside React so that moving never re-renders the tree.
import { useJoystickStore } from 'ecctrl/input';
import { TUNING } from '../data/tuning';
import { warn } from './log';

export type Move = 'ground' | 'air' | 'climb' | 'vault';

/** `run` is the visit this position belongs to. A new chapter's rules wait until its own scene has placed the player. */
export const player = {
  x: 0, y: 0, z: 0, heading: 0, speed: 0, run: -1, move: 'ground' as Move,
  /** A wall in front can be climbed. */
  canClimb: false,
  /** Standing among townspeople. */
  blended: false,
  /** 0..1: how close a guard is to recognising you. */
  seen: 0,
};

/** The camera's place around the player. Yaw 0 looks north (-z). */
export const view = { yaw: 0, pitch: 0.24, touchedAt: -Infinity };

/** 0..1 through the current action or wait. */
export const clock = { action: 0 };

/** Where the test autopilot wants to go, in world directions. `up` asks it to climb what is in the way. */
export const autopilot = { on: false, x: 0, z: 0, up: false };

const held = new Set<string>();
const AXIS: Record<string, readonly [number, number]> = {
  KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
};
const wants = { jump: false, sprint: false };
/** Ask for a jump (or a climb, next to a wall). The walker takes it on the next frame. */
export const requestJump = (): void => void (wants.jump = true);
export const takeJump = (): boolean => {
  const asked = wants.jump;
  wants.jump = false;
  return asked;
};
export const setSprint = (on: boolean): void => void (wants.sprint = on);

export interface KeyActions { action: () => void; map: () => void; log: () => void }

export function listenToKeys({ action, map, log }: KeyActions): () => void {
  const down = (e: KeyboardEvent) => {
    if (e.code in AXIS || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      held.add(e.code);
      if (e.code in AXIS) e.preventDefault();
    } else if ((e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyE') && !e.repeat && !(e.target instanceof HTMLButtonElement)) {
      e.preventDefault();
      action();
    } else if (e.code === 'KeyM' && !e.repeat) map();
    else if (e.code === 'KeyJ' && !e.repeat) log();
  };
  const up = (e: KeyboardEvent) => held.delete(e.code);
  const clear = () => held.clear();
  // While the mouse turns the camera there is no pointer to press buttons with, so a click is the big button.
  const click = (e: PointerEvent) => { if (e.button === 0 && e.pointerType === 'mouse' && document.pointerLockElement) action(); };
  window.addEventListener('pointerdown', click);
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', clear);
  return () => {
    window.removeEventListener('pointerdown', click);
    window.removeEventListener('keydown', down);
    window.removeEventListener('keyup', up);
    window.removeEventListener('blur', clear);
    clear();
  };
}

/** Turns the camera. Pixels for a mouse or finger. */
export function lookBy(dx: number, dy: number, scale: number): void {
  view.yaw -= dx * scale;
  view.pitch = Math.min(1.15, Math.max(-0.25, view.pitch + dy * scale * 0.8));
  view.touchedAt = performance.now();
}

/** Mouse: click the scene to look around with the mouse, Esc to stop. Finger: drag anywhere but the joystick. */
export function listenToLook(canvas: HTMLCanvasElement): () => void {
  let finger: number | null = null;
  let [x, y] = [0, 0];
  const down = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') {
      // Chrome and Safari refuse a second lock for a moment after Esc; the next click works.
      if (document.pointerLockElement !== canvas) void Promise.resolve(canvas.requestPointerLock()).catch((error: unknown) => warn('POINTER_LOCK', error));
      return;
    }
    if (finger !== null) return;
    finger = e.pointerId;
    [x, y] = [e.clientX, e.clientY];
  };
  const move = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') {
      if (document.pointerLockElement === canvas) lookBy(e.movementX, e.movementY, TUNING.camera.lookSpeed * 0.6);
    } else if (e.pointerId === finger) {
      lookBy(e.clientX - x, e.clientY - y, TUNING.camera.touchSpeed);
      [x, y] = [e.clientX, e.clientY];
    }
  };
  const up = (e: PointerEvent) => { if (e.pointerId === finger) finger = null; };
  canvas.addEventListener('pointerdown', down);
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);
  return () => {
    canvas.removeEventListener('pointerdown', down);
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    window.removeEventListener('pointercancel', up);
    if (document.pointerLockElement === canvas) document.exitPointerLock();
  };
}

const pad = { pressed: false };
/** A gamepad, if one is plugged in: left stick moves, right stick looks, the bottom button acts, the left one sprints. */
export function readPad(dt: number, act: () => void): void {
  const g = navigator.getGamepads?.().find((p) => p?.connected);
  padStick.x = padStick.y = 0;
  padStick.sprint = false;
  if (!g) return;
  const dead = (n = 0) => (Math.abs(n) < 0.16 ? 0 : n);
  padStick.x = dead(g.axes[0]);
  padStick.y = -dead(g.axes[1]);
  padStick.sprint = Boolean(g.buttons[2]?.pressed || g.buttons[7]?.pressed);
  const [lx, ly] = [dead(g.axes[2]), dead(g.axes[3])];
  if (lx || ly) lookBy(lx * dt, ly * dt, TUNING.camera.padSpeed);
  const pressed = Boolean(g.buttons[0]?.pressed);
  if (pressed && !pad.pressed) act();
  pad.pressed = pressed;
}
const padStick = { x: 0, y: 0, sprint: false };

const out = { x: 0, y: 0, sprint: false };

/** Every way of steering as one stick: x is right and y is away, as the camera sees it. */
export function readStick(): { x: number; y: number; sprint: boolean } {
  const stick = useJoystickStore.getState().joysticks['default'];
  let x = (stick?.x ?? 0) + padStick.x;
  let y = (stick?.y ?? 0) + padStick.y;
  for (const code of held) {
    x += AXIS[code]?.[0] ?? 0;
    y += AXIS[code]?.[1] ?? 0;
  }
  if (autopilot.on) {
    const [s, c] = [Math.sin(view.yaw), Math.cos(view.yaw)];
    x += autopilot.x * c - autopilot.z * s;
    y += -autopilot.x * s - autopilot.z * c;
  }
  const length = Math.hypot(x, y);
  const scale = length < TUNING.deadZone ? 0 : length > 1 ? 1 / length : 1;
  out.x = x * scale;
  out.y = y * scale;
  out.sprint = wants.sprint || padStick.sprint || held.has('ShiftLeft') || held.has('ShiftRight');
  return out;
}

/** Where a patrol step began. Being caught puts the player back here. */
export const checkpoint = { x: 0, y: 0, z: 0, heading: 0 };
