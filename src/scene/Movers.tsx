import { useFrame } from '@react-three/fiber';
import { CuboidCollider, CylinderCollider, RigidBody } from '@react-three/rapier';
import { Ecctrl, type EcctrlHandle } from 'ecctrl';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { Group } from 'three';
import type { BeatDef } from '../data/beats';
import { TUNING } from '../data/tuning';
import { player, readStick } from '../game/runtime';
import { useDisciple, useGame } from '../game/store';
import { Person, type Gesture } from './Person';
import { Props } from './Props';
import { swell } from './Water';

const CAPSULE = { half: 0.45, radius: 0.34, float: 0.16 };
const FEET = CAPSULE.half + CAPSULE.radius + CAPSULE.float;
const still = { x: 0, y: 0 };

function stick(): { x: number; y: number } {
  const { screen, story } = useGame.getState();
  return screen === 'play' && story.phase === 'play' && story.acting === null ? readStick() : still;
}

/** Puts the player at the start when a scene mounts. Returns a check for "is this scene still the current one?" */
function useVisit({ start: [x, z] }: BeatDef): () => boolean {
  const [run] = useState(() => useGame.getState().run);
  useLayoutEffect(() => void Object.assign(player, { x, z, y: 0, speed: 0, heading: Math.PI, run }), [x, z, run]);
  return () => useGame.getState().run === run;
}

/** The player on foot: an Ecctrl capsule inside the scene's Rapier world. */
export function Walker({ beat, gesture = 'rest', children }: { beat: BeatDef; gesture?: Gesture; children?: ReactNode }) {
  const handle = useRef<EcctrlHandle>(null);
  const { look } = useDisciple();
  const current = useVisit(beat);
  useFrame(() => {
    const c = handle.current;
    if (!c?.body || !current()) return;
    c.setMovement({ joystick: stick() });
    const p = c.body.translation();
    const v = c.body.linvel();
    // A long stall (say, coming back from another app) makes one big physics step that can jump a wall.
    const [x0, z0, x1, z1] = beat.bounds;
    const x = Math.min(x1 - CAPSULE.radius, Math.max(x0 + CAPSULE.radius, p.x));
    const z = Math.min(z1 - CAPSULE.radius, Math.max(z0 + CAPSULE.radius, p.z));
    if (Math.hypot(x - p.x, z - p.z) > 0.15 || p.y < -1) c.body.setTranslation({ x, y: FEET + 0.05, z }, true);
    Object.assign(player, { x, y: p.y - FEET, z, speed: Math.hypot(v.x, v.z) });
  });
  return (
    <Ecctrl
      ref={handle} position={[beat.start[0], FEET + 0.1, beat.start[1]]} rotation={[0, Math.PI, 0]}
      capsuleHalfHeight={CAPSULE.half} capsuleRadius={CAPSULE.radius} floatHeight={CAPSULE.float}
      maxWalkVel={TUNING.walkSpeed} maxRunVel={TUNING.walkSpeed} groundDetection="rayCast"
    >
      <group position-y={-FEET}><Person look={look} speed={() => player.speed} gesture={gesture}>{children}</Person></group>
    </Ecctrl>
  );
}

/** Flat ground plus four invisible walls around the beat's play area. */
export function Arena({ bounds: [x0, z0, x1, z1], children }: { bounds: BeatDef['bounds']; children?: ReactNode }) {
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const hx = (x1 - x0) / 2;
  const hz = (z1 - z0) / 2;
  return (
    <RigidBody type="fixed" colliders={false}>
      <CuboidCollider args={[hx + 6, 0.5, hz + 6]} position={[cx, -0.5, cz]} />
      <CuboidCollider args={[0.5, 3, hz]} position={[x0 - 0.5, 3, cz]} />
      <CuboidCollider args={[0.5, 3, hz]} position={[x1 + 0.5, 3, cz]} />
      <CuboidCollider args={[hx, 3, 0.5]} position={[cx, 3, z0 - 0.5]} />
      <CuboidCollider args={[hx, 3, 0.5]} position={[cx, 3, z1 + 0.5]} />
      {children}
    </RigidBody>
  );
}

/** Solid walls for an open-fronted room drawn by `addOpenRoom`. */
export function RoomWalls({ x, z, w, d }: { x: number; z: number; w: number; d: number }) {
  return (
    <>
      <CuboidCollider args={[w / 2, 2, 0.3]} position={[x, 2, z - d / 2 - 0.1]} />
      <CuboidCollider args={[0.2, 2, d / 2]} position={[x - w / 2 - 0.1, 2, z]} />
      <CuboidCollider args={[0.2, 2, d / 2]} position={[x + w / 2 + 0.1, 2, z]} />
    </>
  );
}

/** Makes people solid, so nobody walks through them. */
export const Solid = ({ at }: { at: ReadonlyArray<readonly [number, number]> }) => at.map(([x, z]) => <CylinderCollider key={`${x},${z}`} args={[1, 0.38]} position={[x, 1, z]} />);

/** The player in a boat: simple steering with a little glide. `load` (0..1) makes it ride lower. */
export function Boat({ beat, gesture, load = 0, children }: { beat: BeatDef; gesture: Gesture; load?: number; children?: ReactNode }) {
  const ref = useRef<Group>(null);
  const v = useRef({ x: 0, z: 0 });
  const { look } = useDisciple();
  const current = useVisit(beat);
  useFrame(({ clock }, rawDt) => {
    if (!current()) return;
    const dt = Math.min(rawDt, TUNING.maxFrame);
    const s = stick();
    const k = 1 - Math.exp(-TUNING.boatAccel * dt);
    v.current.x += (s.x * TUNING.boatSpeed - v.current.x) * k;
    v.current.z += (-s.y * TUNING.boatSpeed - v.current.z) * k;
    const [x0, z0, x1, z1] = beat.bounds;
    player.x = Math.min(x1, Math.max(x0, player.x + v.current.x * dt));
    player.z = Math.min(z1, Math.max(z0, player.z + v.current.z * dt));
    player.speed = Math.hypot(v.current.x, v.current.z);
    if (player.speed > 0.4) {
      const goal = Math.atan2(v.current.x, v.current.z);
      const turn = Math.atan2(Math.sin(goal - player.heading), Math.cos(goal - player.heading));
      player.heading += turn * (1 - Math.exp(-TUNING.boatTurn * dt));
    }
    const t = clock.elapsedTime;
    ref.current?.position.set(player.x, swell(t, player.x, player.z) - 0.12 - load * 0.22, player.z);
    ref.current?.rotation.set(Math.sin(t * 0.9) * 0.03, player.heading, Math.sin(t * 1.2) * 0.04);
  });
  return (
    <group ref={ref}>
      <Props name="boat" at={[[0, 0, 1.75]]} />
      <Person look={look} position={[0, 0.5, 0.7]} gesture={gesture} />
      {children}
    </group>
  );
}
