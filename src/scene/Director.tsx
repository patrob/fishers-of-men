import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import { TUNING } from '../data/tuning';
import { liveTargets, stepOf } from '../game/machine';
import { autopilot, checkpoint, clock, player, readPad } from '../game/runtime';
import { pressKey, useGame } from '../game/store';

/** How far above or below a target still counts as being there. */
const LEVEL = 1.6;

/** Turns where the player is and how much time has passed into story events. Draws nothing. */
export function Director() {
  const leg = useRef({ step: '', at: 0 });
  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, TUNING.maxFrame);
    readPad(dt, pressKey);
    const { screen, story, run, caught, panel, send, setNear } = useGame.getState();
    const step = stepOf(story);
    autopilot.x = autopilot.z = 0;
    autopilot.up = false;
    if (screen !== 'play' || story.phase !== 'play' || !step || player.run !== run || panel) {
      setNear(null);
      clock.action = 0;
      return;
    }
    const key = `${run}:${story.step}:${caught}`;
    if (leg.current.step !== key) {
      // A new step, or the same one again after being caught.
      if (!leg.current.step.startsWith(`${run}:${story.step}:`)) Object.assign(checkpoint, { x: player.x, y: player.y, z: player.z, heading: player.heading });
      leg.current = { step: key, at: 0 };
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
    const [x, z, y] = step.targets[best]!;
    if (bestDistance <= (step.radius ?? 1.5) && (y === undefined || Math.abs(y - player.y) < LEVEL) && player.move === 'ground') {
      if (step.kind === 'goto') send({ type: 'settle', target: best });
      else setNear(best);
      return;
    }
    setNear(null);
    const stop = step.via?.[leg.current.at];
    if (stop && Math.hypot(stop[0] - player.x, stop[1] - player.z) < 1.2 && Math.abs((stop[2] ?? 0) - player.y) < LEVEL && player.move === 'ground') leg.current.at += 1;
    const [gx, gz, gy = 0] = step.via?.[leg.current.at] ?? [x, z, y];
    const d = Math.hypot(gx - player.x, gz - player.z) || 1;
    autopilot.x = (gx - player.x) / d;
    autopilot.z = (gz - player.z) / d;
    autopilot.up = gy > player.y + 0.5 || player.y > 1;
  });
  return null;
}
