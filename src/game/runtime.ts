// Values that change every frame. They live outside React so that moving never re-renders the tree.
import { useJoystickStore } from 'ecctrl/input';
import { TUNING } from '../data/tuning';

/** `run` is the visit this position belongs to. A new chapter's rules wait until its own scene has placed the player. */
export const player = { x: 0, y: 0, z: 0, heading: 0, speed: 0, run: -1 };

/** 0..1 through the current action or wait. */
export const clock = { action: 0 };

export const autopilot = { on: false, x: 0, y: 0 };

const held = new Set<string>();
const AXIS: Record<string, readonly [number, number]> = {
  KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
};

export function listenToKeys(onAction: () => void): () => void {
  const down = (e: KeyboardEvent) => {
    if (e.code in AXIS) {
      held.add(e.code);
      e.preventDefault();
    } else if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat && !(e.target instanceof HTMLButtonElement)) {
      e.preventDefault();
      onAction();
    }
  };
  const up = (e: KeyboardEvent) => held.delete(e.code);
  const clear = () => held.clear();
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', clear);
  return () => {
    window.removeEventListener('keydown', down);
    window.removeEventListener('keyup', up);
    window.removeEventListener('blur', clear);
    clear();
  };
}

const out = { x: 0, y: 0 };

/** Keyboard, touch joystick and autopilot as one stick: x is right, y is away from the camera. */
export function readStick(): { x: number; y: number } {
  const stick = useJoystickStore.getState().joysticks['default'];
  let x = stick?.x ?? 0;
  let y = stick?.y ?? 0;
  for (const code of held) {
    x += AXIS[code]![0];
    y += AXIS[code]![1];
  }
  if (autopilot.on) {
    x += autopilot.x;
    y += autopilot.y;
  }
  const length = Math.hypot(x, y);
  const scale = length < TUNING.deadZone ? 0 : length > 1 ? 1 / length : 1;
  out.x = x * scale;
  out.y = y * scale;
  return out;
}
