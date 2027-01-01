import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { PerspectiveCamera, Vector3 } from 'three';
import { TUNING } from '../data/tuning';
import { liveTargets, stepOf } from '../game/machine';
import { autopilot, clock, player } from '../game/runtime';
import { useGame } from '../game/store';

/** Turns where the player is and how much time has passed into story events. Draws nothing. */
export function Director() {
  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, TUNING.maxFrame);
    const { screen, story, run, send, setNear } = useGame.getState();
    const step = stepOf(story);
    autopilot.x = autopilot.y = 0;
    if (screen !== 'play' || story.phase !== 'play' || !step || player.run !== run) {
      setNear(null);
      clock.action = 0;
      return;
    }
    if (story.acting !== null || step.kind === 'wait') {
      clock.action += dt / (step.seconds ?? 1);
      if (clock.action >= 1) {
        clock.action = 0;
        send({ type: 'settle', target: story.acting ?? story.done.length });
      }
      return;
    }
    clock.action = 0;
    let best = -1;
    let bestDistance = Infinity;
    for (const i of liveTargets(story)) {
      const [x, z] = step.targets[i]!;
      const d = Math.hypot(x - player.x, z - player.z);
      if (d < bestDistance) {
        best = i;
        bestDistance = d;
      }
    }
    if (best < 0) return setNear(null);
    const [x, z] = step.targets[best]!;
    if (bestDistance > (step.radius ?? 1.5)) {
      autopilot.x = (x - player.x) / bestDistance;
      autopilot.y = -(z - player.z) / bestDistance;
      setNear(null);
    } else if (step.kind === 'goto') {
      send({ type: 'settle', target: best });
    } else {
      setNear(best);
    }
  });
  return null;
}

const want = new Vector3();
const look = new Vector3();

/** A steady camera behind and above the player. It never rotates, so "up" on the stick is always "up" on screen. */
export function FollowCamera({ height = 8, back = 10.5, ahead = 4.6 }: { height?: number; back?: number; ahead?: number }) {
  const { camera, size } = useThree();
  const at = useRef(new Vector3());
  const ready = useRef(false);
  const gaze = useRef(ahead);
  useEffect(() => {
    if (!(camera instanceof PerspectiveCamera)) return;
    camera.fov = size.width < size.height ? 62 : 46;
    camera.updateProjectionMatrix();
  }, [camera, size]);
  useFrame((_, dt) => {
    want.set(player.x * 0.92, 0, player.z);
    if (ready.current) at.current.lerp(want, 1 - Math.exp(-4.5 * dt));
    else at.current.copy(want);
    ready.current = true;
    // While a verse is open, tip down so the people stay above the card.
    const goal = useGame.getState().story.phase === 'verse' ? ahead - 6.5 : ahead;
    gaze.current += (goal - gaze.current) * (1 - Math.exp(-3 * dt));
    camera.position.set(at.current.x, height, at.current.z + back);
    camera.lookAt(look.set(at.current.x, 1.5, at.current.z - gaze.current));
  });
  return null;
}
