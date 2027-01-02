import { useFrame } from '@react-three/fiber';
import { CuboidCollider, CylinderCollider, RigidBody, TrimeshCollider, useRapier } from '@react-three/rapier';
import { Ecctrl, type EcctrlHandle } from 'ecctrl';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { BufferGeometry, Group } from 'three';
import { beatIndex, type BeatDef } from '../data/beats';
import type { Look } from '../data/disciples';
import { TUNING } from '../data/tuning';
import { autopilot, checkpoint, player, readStick, takeJump, view } from '../game/runtime';
import { heroOf } from '../data/roads';
import { useGame } from '../game/store';
import { BoatModel } from './BoatModel';
import { Feeler, type Wall } from './climb';
import { GIRTH, play, solid, type Actor } from './people/actors';
import type { ClipName } from './people/motion';
import { Follow, useActor } from './people/Person';
import { GROUP } from './physics';
import { swell } from './Water';

const CAPSULE = { half: 0.45, radius: 0.3, float: 0.2 };
const FEET = CAPSULE.half + CAPSULE.radius + CAPSULE.float;
const still = { x: 0, y: 0, sprint: false };
/** Whose chapter it is, which behind the menus need not be the disciple who is chosen there. */
const heroLook = (beat: BeatDef): Look => heroOf(beatIndex(beat.id)).look;

function stick(): { x: number; y: number; sprint: boolean } {
  const { screen, story, panel } = useGame.getState();
  return screen === 'play' && story.phase === 'play' && story.acting === null && !panel && performance.now() > frozen.until ? readStick() : still;
}
/** Nobody moves while the screen is dark after being caught. */
const frozen = { until: 0 };

/**
 * Puts the player at the start when a scene mounts. If this visit is already under way (the canvas is rebuilt when the
 * picture quality changes), they stay where they are. Returns a check for "is this scene still the current one?"
 */
function useVisit({ start: [x, z, y = 0] }: BeatDef, heading = Math.PI): () => boolean {
  const [run] = useState(() => useGame.getState().run);
  useLayoutEffect(() => {
    if (player.run !== run) Object.assign(player, { x, z, y, heading, run });
    Object.assign(player, { speed: 0, move: 'ground', blended: false, seen: 0, canClimb: false });
  }, [x, z, y, heading, run]);
  return () => useGame.getState().run === run;
}

const turnTo = (from: number, to: number, k: number): number => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * k;
const ease = (t: number): number => t * t * (3 - 2 * t);

function chooseClip(actor: Actor, gesture: ClipName | undefined, airborne: number, gestureRate: number): void {
  const v = player.speed;
  if (player.move === 'climb') play(actor, 'climb', { rate: player.speed > 0.1 ? 1.25 : 0, fade: 0.15 });
  else if (player.move === 'vault') play(actor, 'ledge', { fade: 0.1, rate: 1.2 });
  else if (airborne > 0.14) play(actor, 'fall', { fade: 0.16 });
  else if (gesture === 'carry' && v > 0.35) play(actor, 'carry', { rate: v / 1.5 });
  else if (v < 0.35) play(actor, gesture === 'carry' ? 'hold' : gesture ?? 'idle', { fade: 0.28, rate: gestureRate });
  else if (v < 2.1) play(actor, 'walk', { rate: v / 1.45 });
  else if (v < 5.2) play(actor, 'jog', { rate: v / 3.7 });
  else play(actor, 'sprint', { rate: v / 6.4 });
}

/** The player on foot: an Ecctrl capsule that also climbs walls, pulls itself over ledges and leaps gaps. */
export function Walker({ beat, gesture, gestureRate = 1, heading = Math.PI, carrying, look: dressed }: { beat: BeatDef; /** Overrides how the disciple looks, for a chapter set years later. */ look?: Look; gesture?: ClipName | undefined; gestureRate?: number; heading?: number; carrying?: ReactNode }) {
  const handle = useRef<EcctrlHandle>(null);
  const actor = useActor(dressed ?? heroLook(beat), { x: beat.start[0], y: beat.start[2] ?? 0, z: beat.start[1], heading, clip: gesture ?? 'idle', time: 0 });
  const [from] = useState(() => (player.run === useGame.getState().run ? [player.x, player.y, player.z] as const : [beat.start[0], beat.start[2] ?? 0, beat.start[1]] as const));
  const current = useVisit(beat, heading);
  const { world, rapier } = useRapier();
  const feeler = useMemo(() => new Feeler(world, rapier), [world, rapier]);
  const s = useRef({ wall: null as Wall | null, from: [0, 0, 0] as [number, number, number], to: [0, 0, 0] as [number, number, number], t: 0, push: 0, air: 0, hop: 0, caught: useGame.getState().caught, homeAt: 0, y: from[1] + 0.1 });

  useFrame((_, rawDt) => {
    const c = handle.current;
    if (!c?.body || !current()) return;
    const body = c.body;
    const dt = Math.min(rawDt, TUNING.maxFrame);
    const me = s.current;
    const input = stick();
    const jump = takeJump();
    const p = body.translation();
    const v = body.linvel();
    let [x, y, z] = [p.x, p.y - FEET, p.z];
    const [x0, z0, x1, z1] = beat.bounds;
    // A long stall becomes one big physics step, which can fling the body upward. Put it back.
    if (player.move !== 'climb' && player.move !== 'vault' && y > me.y + TUNING.jumpSpeed * TUNING.maxFrame + 0.1) {
      y = me.y;
      body.setTranslation({ x, y: y + FEET, z }, true);
      body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    }
    // On a slow computer one step can also carry a runner through the face of a wall, which then keeps them in, or throw them farther than anyone runs. Undo that step.
    // The middle of the body never comes as near as `near` to a wall that holds.
    const [mx, my, mz] = [x - player.x, y - player.y, z - player.z];
    const moved = Math.hypot(mx, my, mz);
    const near = moved + CAPSULE.radius / 3;
    if ((player.move === 'ground' || player.move === 'air') && moved > 0.01 && (Math.hypot(mx, mz) > 1 || feeler.reach(player.x, player.y + 0.95, player.z, mx / moved, my / moved, mz / moved, near) < near)) {
      ({ x, y, z } = player);
      body.setTranslation({ x, y: y + FEET, z }, true);
      body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    }

    const { caught } = useGame.getState();
    if (caught !== me.caught) {
      me.caught = caught;
      me.homeAt = performance.now() + 700;
      frozen.until = performance.now() + TUNING.stealth.caughtSeconds * 1000;
    }
    if (me.homeAt && performance.now() > me.homeAt) {
      me.homeAt = 0;
      ({ x, y, z } = checkpoint);
      player.heading = checkpoint.heading;
      player.move = 'ground';
      body.setTranslation({ x, y: y + FEET + 0.05, z }, true);
      body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    }

    const pushing = Math.hypot(input.x, input.y);
    const [sin, cos] = [Math.sin(view.yaw), Math.cos(view.yaw)];
    const [dx, dz] = pushing > 0 ? [(input.x * cos - input.y * sin) / pushing, (-input.x * sin - input.y * cos) / pushing] : [Math.sin(player.heading), Math.cos(player.heading)];

    if (player.move === 'vault') {
      me.t = Math.min(1, me.t + dt / TUNING.climb.mantleSeconds);
      const [a, b] = [me.from, me.to];
      // Up first, then over.
      const up = ease(Math.min(1, me.t / 0.7));
      const over = ease(Math.max(0, (me.t - 0.35) / 0.65));
      [x, y, z] = [a[0] + (b[0] - a[0]) * over, a[1] + (b[1] - a[1]) * up, a[2] + (b[2] - a[2]) * over];
      hold(x, y, z);
      if (me.t >= 1) {
        player.move = 'ground';
        body.setLinvel({ x: dx * 1.5, y: 0, z: dz * 1.5 }, true);
      }
    } else if (player.move === 'climb' && me.wall) {
      const w = me.wall;
      const into = -(dx * w.nx + dz * w.nz);
      const climb = pushing > 0.2 ? (into > 0.25 ? 1 : into < -0.4 ? -1 : 0) : 0;
      y += climb * TUNING.climb.speed * dt;
      const along = pushing > 0.2 && climb === 0 ? dx * -w.nz + dz * w.nx : 0;
      const gap = CAPSULE.radius + 0.1;
      const [sx, sz] = [x + -w.nz * along * dt * 1.4, z + w.nx * along * dt * 1.4];
      const next = along !== 0 ? feeler.wall(sx, y, sz, -w.nx, -w.nz, body, 1.1) : w;
      if (next) {
        me.wall = next;
        const off = (sx - next.x) * next.nx + (sz - next.z) * next.nz;
        [x, z] = [sx + next.nx * (gap - off), sz + next.nz * (gap - off)];
      }
      player.heading = turnTo(player.heading, Math.atan2(-w.nx, -w.nz), 1 - Math.exp(-14 * dt));
      hold(x, y, z);
      player.speed = Math.abs(climb) + Math.abs(along);
      if (jump || (climb < 0 && feeler.reach(x, y + 0.3, z, 0, -1, 0, 0.5, body) < 0.36)) {
        player.move = 'ground';
        if (jump) body.setLinvel({ x: me.wall.nx * 3, y: 2.5, z: me.wall.nz * 3 }, true);
      } else if (y > me.wall.top - 1.1) mantle(me.wall, x, y, z);
    } else {
      const grounded = c.isOnGround;
      me.air = grounded ? 0 : me.air + dt;
      me.hop = Math.max(0, me.hop - dt);
      const wall = feeler.wall(x, y, z, dx, dz, body);
      const rise = wall ? wall.top - y : 0;
      player.canClimb = wall !== null && rise > 0.45;
      const headOn = wall !== null && -(dx * wall.nx + dz * wall.nz) > 0.6;
      me.push = headOn && pushing > 0.5 ? me.push + dt : 0;
      const keen = jump || (headOn && pushing > 0.5 && (rise < TUNING.climb.vault ? me.push > 0.12 : me.push > TUNING.climb.pushSeconds && (input.sprint || autopilot.up)));
      const grab = !grounded && me.air > 0.18 && headOn && rise > 0.3 && v.y < 2.5;
      if (wall && rise > 0.45 && (keen || grab)) {
        if (rise < TUNING.climb.vault) mantle(wall, x, y, z);
        else {
          player.move = 'climb';
          me.wall = wall;
        }
        me.push = 0;
      } else {
        const leap = grounded && player.speed > 2.6 && pushing > 0.6 && feeler.leap(x, y, z, dx, dz, body);
        if (jump || leap) me.hop = 0.18;
      }
      if (player.move === 'ground' || player.move === 'air') {
        c.setMovement({ joystick: input, run: input.sprint, jump: me.hop > 0 });
        player.move = grounded || me.air < 0.14 ? 'ground' : 'air';
        player.speed = Math.hypot(v.x, v.z);
        if (player.speed > 0.4) player.heading = turnTo(player.heading, Math.atan2(v.x, v.z), 1 - Math.exp(-11 * dt));
      }
      // At a low frame rate the floating capsule can sag into the floor. Stand it back up.
      const floor = y + 1.2 - feeler.reach(x, y + 1.2, z, 0, -1, 0, 1.4, body);
      if (floor > y + 0.1 && floor < y + 1.1) {
        y = floor;
        body.setTranslation({ x, y: y + FEET, z }, true);
        body.setLinvel({ x: v.x, y: Math.max(0, v.y), z: v.z }, true);
      }
      // A long stall (say, coming back from another app) makes one big physics step that can jump a wall.
      const cx = Math.min(x1 - CAPSULE.radius, Math.max(x0 + CAPSULE.radius, x));
      const cz = Math.min(z1 - CAPSULE.radius, Math.max(z0 + CAPSULE.radius, z));
      if (Math.hypot(cx - x, cz - z) > 0.15 || y < -1) {
        body.setTranslation({ x: cx, y: Math.max(y, 0) + FEET + 0.05, z: cz }, true);
        [x, y, z] = [cx, Math.max(y, 0), cz];
      }
    }
    // People who walk about have no body in the physics: one that moves can throw the player across the map. Keep the two apart here, before it is drawn.
    // People who stand still do have one, but a long step can press the player into it.
    for (const who of solid) {
      const apart = Math.hypot(x - who.x, z - who.z);
      const least = CAPSULE.radius + GIRTH;
      if (apart >= least || Math.abs(y - who.y) > 1.8) continue;
      const [ox, oz] = apart > 0.01 ? [(x - who.x) / apart, (z - who.z) / apart] : [-dx, -dz];
      [x, z] = [who.x + ox * least, who.z + oz * least];
      body.setTranslation({ x, y: y + FEET, z }, true);
    }
    Object.assign(player, { x, y, z });
    me.y = y;
    Object.assign(actor, { x, y: y + 0.02, z, heading: player.heading });
    chooseClip(actor, gesture, me.air, gestureRate);

    function hold(hx: number, hy: number, hz: number) {
      c!.setMovement({ joystick: still, jump: false });
      body.setTranslation({ x: hx, y: hy + FEET, z: hz }, true);
      body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    }
    function mantle(w: Wall, mx: number, my: number, mz: number) {
      player.move = 'vault';
      me.t = 0;
      me.from = [mx, my, mz];
      me.to = [w.x - w.nx * 0.5, w.top + 0.02, w.z - w.nz * 0.5];
      player.heading = Math.atan2(-w.nx, -w.nz);
    }
  }, -3);

  return (
    <>
      <Ecctrl
        ref={handle} position={[from[0], from[1] + FEET + 0.1, from[2]]} rotation={[0, Math.PI, 0]}
        collisionGroups={GROUP.player} capsuleHalfHeight={CAPSULE.half} capsuleRadius={CAPSULE.radius} floatHeight={CAPSULE.float}
        maxWalkVel={TUNING.walkSpeed} maxRunVel={TUNING.sprintSpeed} jumpVel={TUNING.jumpSpeed} groundDetection="rayCast" airDragFactor={0.6}
      />
      {carrying && <Follow actor={actor}>{carrying}</Follow>}
    </>
  );
}

/** Flat ground plus four invisible walls around the beat's play area. */
export function Arena({ bounds: [x0, z0, x1, z1], children }: { bounds: BeatDef['bounds']; children?: ReactNode }) {
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const hx = (x1 - x0) / 2;
  const hz = (z1 - z0) / 2;
  return (
    <>
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[hx + 6, 0.5, hz + 6]} position={[cx, -0.5, cz]} collisionGroups={GROUP.solid} />
        {children}
      </RigidBody>
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[0.5, 20, hz]} position={[x0 - 0.5, 18, cz]} collisionGroups={GROUP.edge} />
        <CuboidCollider args={[0.5, 20, hz]} position={[x1 + 0.5, 18, cz]} collisionGroups={GROUP.edge} />
        <CuboidCollider args={[hx, 20, 0.5]} position={[cx, 18, z0 - 0.5]} collisionGroups={GROUP.edge} />
        <CuboidCollider args={[hx, 20, 0.5]} position={[cx, 18, z1 + 0.5]} collisionGroups={GROUP.edge} />
      </RigidBody>
    </>
  );
}

/** One solid box: middle of its base, and its full size. */
export const Block = ({ at: [x, y, z], size: [w, h, d] }: { at: readonly [number, number, number]; size: readonly [number, number, number] }) => (
  <CuboidCollider args={[w / 2, h / 2, d / 2]} position={[x, y + h / 2, z]} collisionGroups={GROUP.solid} />
);

/** Uneven ground to walk on, from the same geometry that is drawn. */
export function Ground({ geometry }: { geometry: BufferGeometry }) {
  const args = useMemo<[Float32Array, Uint32Array]>(() => [Float32Array.from(geometry.attributes['position']!.array), Uint32Array.from(geometry.index!.array)], [geometry]);
  return <RigidBody type="fixed" colliders={false}><TrimeshCollider args={args} collisionGroups={GROUP.solid} /></RigidBody>;
}

type Place = readonly [x: number, z: number, y?: number];
/** Somebody who stands still. The physics slides the player round them, and the Walker keeps the two apart when one long step would not. */
function Standing({ at: [x, z, y = 0] }: { at: Place }) {
  useEffect(() => {
    const who = { x, y, z };
    solid.add(who);
    return () => void solid.delete(who);
  }, [x, y, z]);
  return <CylinderCollider args={[1, GIRTH]} position={[x, y + 1, z]} collisionGroups={GROUP.people} />;
}
/** Makes people solid, so nobody walks through them. They cannot be climbed. */
export const Solid = ({ at }: { at: readonly Place[] }) => at.map((place) => <Standing key={`${place[0]},${place[1]}`} at={place} />);

/** The player in a boat: simple steering with a little glide. `load` (0..1) makes it ride lower. */
export function Boat({ beat, gesture, mate, load = 0, children }: { beat: BeatDef; gesture?: ClipName | undefined; mate: Look; load?: number; children?: ReactNode }) {
  const ref = useRef<Group>(null);
  const v = useRef({ x: 0, z: 0 });
  const actor = useActor(heroLook(beat));
  const friend = useActor(mate);
  const current = useVisit(beat);
  useEffect(() => {
    play(actor, gesture ?? 'idle', { fade: 0.3 });
    play(friend, gesture === 'throw' ? 'pull' : gesture ?? 'idle', { fade: 0.4, from: 0.5 });
  }, [actor, friend, gesture]);
  useFrame(({ clock }, rawDt) => {
    if (!current()) return;
    const dt = Math.min(rawDt, TUNING.maxFrame);
    const s = stick();
    const [sin, cos] = [Math.sin(view.yaw), Math.cos(view.yaw)];
    const k = 1 - Math.exp(-TUNING.boatAccel * dt);
    v.current.x += ((s.x * cos - s.y * sin) * TUNING.boatSpeed - v.current.x) * k;
    v.current.z += ((-s.x * sin - s.y * cos) * TUNING.boatSpeed - v.current.z) * k;
    const [x0, z0, x1, z1] = beat.bounds;
    player.x = Math.min(x1, Math.max(x0, player.x + v.current.x * dt));
    player.z = Math.min(z1, Math.max(z0, player.z + v.current.z * dt));
    player.speed = Math.hypot(v.current.x, v.current.z);
    if (player.speed > 0.4) player.heading = turnTo(player.heading, Math.atan2(v.current.x, v.current.z), 1 - Math.exp(-TUNING.boatTurn * dt));
    takeJump();
    const t = clock.elapsedTime;
    const y = swell(t, player.x, player.z) - 0.1 - load * 0.16;
    ref.current?.position.set(player.x, y, player.z);
    ref.current?.rotation.set(Math.sin(t * 0.9) * 0.025, player.heading, Math.sin(t * 1.2) * 0.03);
    const [hs, hc] = [Math.sin(player.heading), Math.cos(player.heading)];
    Object.assign(actor, { x: player.x + hs * 0.9, y: y + 0.24, z: player.z + hc * 0.9, heading: player.heading + (gesture ? Math.PI / 2 : 0) });
    Object.assign(friend, { x: player.x - hs * 1.5, y: y + 0.24, z: player.z - hc * 1.5, heading: player.heading + (gesture ? Math.PI / 2 : 0.3) });
  }, -3);
  return <group ref={ref}><BoatModel />{children}</group>;
}
