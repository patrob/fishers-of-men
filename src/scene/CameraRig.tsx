import { useFrame, useThree } from '@react-three/fiber';
import { useRapier } from '@react-three/rapier';
import { useEffect, useMemo, useRef } from 'react';
import { PerspectiveCamera, Vector3 } from 'three';
import { TUNING } from '../data/tuning';
import { stepOf } from '../game/machine';
import { clock, listenToLook, player, readStick, view } from '../game/runtime';
import { useGame } from '../game/store';
import { Feeler } from './climb';

const eye = new Vector3();
const gaze = new Vector3();
const from = new Vector3();
const to = new Vector3();
const smooth = (t: number) => t * t * (3 - 2 * t);

/** Where the dove is during a sweep, for whoever draws it. */
export const dove = { x: 0, y: 0, z: 0, heading: 0, flying: false };

/**
 * Third person. The player turns it; it stays out of walls, and it drifts round behind a turning runner.
 * While a verse is open it frames `focus` (the speaker) past the player's shoulder, or from `stand` in a room too small for that. A vantage point sends it round with the dove.
 */
export function CameraRig({ boat = false, focus, stand, yaw = 0 }: { boat?: boolean; focus?: readonly [number, number, number] | undefined; stand?: readonly [number, number, number]; yaw?: number }) {
  const { camera, size, gl } = useThree();
  const { world, rapier } = useRapier();
  const feeler = useMemo(() => new Feeler(world, rapier), [world, rapier]);
  const back = useRef<number>(TUNING.camera.walk);
  const blend = useRef(0);
  const at = useRef<Vector3 | null>(null);
  /** What the camera frames, kept while it eases back to the player. */
  const shot = useRef<{ focus: typeof focus; stand: typeof stand }>({ focus: undefined, stand: undefined });
  const resting = boat ? TUNING.camera.boat : TUNING.camera.walk;

  useEffect(() => listenToLook(gl.domElement), [gl]);
  useEffect(() => void Object.assign(view, { yaw, pitch: boat ? 0.3 : 0.2, touchedAt: -Infinity }), [yaw, boat]);
  useEffect(() => {
    if (!(camera instanceof PerspectiveCamera)) return;
    camera.fov = size.width < size.height ? 66 : 52;
    camera.updateProjectionMatrix();
  }, [camera, size]);

  useFrame(({ clock: time }, rawDt) => {
    const dt = Math.min(rawDt, TUNING.maxFrame);
    const { screen, story } = useGame.getState();
    const step = stepOf(story);
    const title = screen !== 'play';
    if (title) view.yaw = 0.5 + Math.sin(time.elapsedTime * 0.07) * 0.5;
    const stick = readStick();
    if (!boat && !title && performance.now() - view.touchedAt > 1600) view.yaw -= stick.x * Math.max(0, stick.y) * TUNING.camera.turnWithStick * dt;

    to.set(player.x, player.y + (boat ? 1.5 : 1.52), player.z);
    if (!at.current) at.current = to.clone();
    // Up and down is softened, so steps and landings do not jolt.
    at.current.set(to.x, at.current.y + (to.y - at.current.y) * (1 - Math.exp(-9 * dt)), to.z);
    const c = Math.cos(view.pitch);
    const [dx, dy, dz] = [Math.sin(view.yaw) * c, Math.sin(view.pitch), Math.cos(view.yaw) * c];
    const clear = boat ? resting : feeler.reach(at.current.x, at.current.y, at.current.z, dx, dy, dz, resting + 0.3) - 0.3;
    const room = Math.max(0.7, Math.min(resting, clear));
    back.current += (room - back.current) * (room < back.current ? 1 : 1 - Math.exp(-4 * dt));
    const side = boat ? 0 : 0.38 * Math.min(1, back.current / resting);
    gaze.copy(at.current).add(from.set(Math.cos(view.yaw) * side, 0, -Math.sin(view.yaw) * side));
    eye.copy(gaze).add(from.set(dx, dy, dz).multiplyScalar(back.current));
    if (!boat) eye.y = Math.max(eye.y, 0.25);

    const sweep = step?.sweep === true && story.acting !== null;
    dove.flying = sweep;
    const verse = story.phase === 'verse' || (story.phase === 'beatDone' && focus !== undefined) || (step?.kind === 'wait' && focus !== undefined);
    const wanted = !sweep && verse && focus !== undefined ? 1 : 0;
    // The dove brings the camera back by itself, so nothing framed earlier may pull at it. And out of a small room there is no way but a cut.
    if (sweep || (!wanted && shot.current.stand)) {
      shot.current = { focus: undefined, stand: undefined };
      blend.current = 0;
    }
    if (wanted) shot.current = { focus, stand };
    blend.current += (wanted - blend.current) * (1 - Math.exp(-2.6 * dt));
    if (sweep) {
      const a = view.yaw + smooth(clock.action) * Math.PI * 2;
      const r = 15 + Math.sin(clock.action * Math.PI) * 13;
      const up = player.y + 6 + Math.sin(clock.action * Math.PI) * 7;
      dove.heading = a + Math.PI / 2;
      Object.assign(dove, { x: player.x + Math.sin(a) * (r - 6), y: up - 1.6, z: player.z + Math.cos(a) * (r - 6) });
      from.set(player.x + Math.sin(a) * r, up, player.z + Math.cos(a) * r);
      to.set(player.x - Math.sin(a) * 6, player.y * 0.45, player.z - Math.cos(a) * 6);
      const k = Math.min(1, clock.action * 7, (1 - clock.action) * 7);
      eye.lerp(from, smooth(k));
      gaze.lerp(to, smooth(k));
    } else if (shot.current.focus && blend.current > 0.002) {
      const [fx, fy, fz] = shot.current.focus;
      const d = Math.hypot(player.x - fx, player.z - fz) || 1;
      const [ux, uz] = [(player.x - fx) / d, (player.z - fz) / d];
      const r = boat ? d + 3.4 : Math.min(Math.max(d + 1.9, 3.8), feeler.reach(fx, fy + 1.5, fz, ux, 0, uz, d + 4) - 0.3);
      from.set(fx + ux * r + uz * 1.5, Math.max(fy, player.y) + (boat ? 2.5 : 1.9), fz + uz * r - ux * 1.5);
      // A card covers the lower part of the screen, so look a little low to lift the people above it.
      to.set(fx + ux * d * 0.3, fy + (story.phase === 'verse' ? 0.72 : 1.3), fz + uz * d * 0.3);
      if (shot.current.stand) {
        from.set(...shot.current.stand);
        to.set(fx, fy + 0.6, fz);
      } else if (!boat) {
        // Stay on this side of any pillar or wall between the camera and the people.
        const [cx, cy, cz] = [from.x - to.x, from.y - to.y - 0.7, from.z - to.z];
        const l = Math.hypot(cx, cy, cz);
        const k = Math.min(1, (feeler.reach(to.x, to.y + 0.7, to.z, cx / l, cy / l, cz / l, l + 0.3) - 0.3) / l);
        from.set(to.x + cx * k, to.y + 0.7 + cy * k, to.z + cz * k);
      }
      eye.lerp(from, smooth(blend.current));
      gaze.lerp(to, smooth(blend.current));
    }
    camera.position.copy(eye);
    camera.lookAt(gaze);
  }, -2);
  return null;
}
