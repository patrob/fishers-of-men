// John 3: the race to the tomb on Easter morning (John 20:2-8). John gets there first; Peter goes in first.
import { useFrame } from '@react-three/fiber';
import { CuboidCollider } from '@react-three/rapier';
import { useMemo, useRef, useState } from 'react';
import type { PointLight } from 'three';
import type { BeatDef, Vec2 } from '../data/beats';
import { DISCIPLES, MARY_MAGDALENE } from '../data/disciples';
import { TOMB_ROAD, TOMB_WALL } from '../data/towns';
import { TUNING } from '../data/tuning';
import { isPast, stepOf } from '../game/machine';
import { player } from '../game/runtime';
import { useStory } from '../game/store';
import { addStall, terrain } from '../scene/buildings';
import { CameraRig } from '../scene/CameraRig';
import { Markers } from '../scene/Marker';
import { Mood } from '../scene/Mood';
import { Arena, Block, Solid, Walker } from '../scene/Movers';
import { Effect, ParticleField } from '../scene/Particles';
import { play } from '../scene/people/actors';
import { Person, useActor } from '../scene/people/Person';
import { GROUP } from '../scene/physics';
import { Plants, Props, type Spot } from '../scene/Props';
import { Shape, seeded, useDisposable } from '../scene/shape';
import { Small } from '../scene/Small';
import { Solids, surface } from '../scene/surfaces';
import { TownModel } from '../scene/Town';

/** The chamber cut in the rock. The door is in its south side. */
const ROOM = { x: 2, z: -52.2, w: 4.2, d: 3.8, h: 2.7 };
const DOOR = { w: 1.5, h: 2.05 };
const FACE_Z = ROOM.z + ROOM.d / 2 + 0.35;
const GATE = 4.8;
/** Peter keeps to the street. */
const STREET: readonly Vec2[] = [[1.6, 37], [1.8, -14], [0.4, -22], [-2.6, -34], [-0.6, -43.2], [1.7, -48.4], [1.5, -50.4], [1.5, -53.2]];
const REST = STREET.length - 1;
/** Where he waits for John to look in. */
const WAIT = 4;
/** The place on his way level with `z`, and the corner he heads for from there. */
function streetAt(z: number): { leg: number; x: number; z: number } {
  const level = Math.min(STREET[0]![1], Math.max(STREET[WAIT]![1], z));
  const leg = Math.max(1, STREET.findIndex(([, next]) => next <= level));
  const [[ax, az], [bx, bz]] = [STREET[leg - 1]!, STREET[leg]!];
  return { leg, x: ax + ((bx - ax) * (level - az)) / (bz - az), z: level };
}
/** Low garden walls to hop over: [x, z, width]. */
const HEDGES = [[-3.5, -28.5, 9], [3.5, -40.2, 8]] as const;
const CARTS: readonly Spot[] = [[-2.4, 19, 1], [-1.5, 19.2, 1, 0.5], [3.4, 3, 1, 0.2], [2.6, 2.8, 1, 1], [-3.2, -9, 1, 0.8]];

/** Peter runs his heart out: close behind, now and then level, and never first. */
function Runner() {
  const story = useStory();
  const step = stepOf(story)?.id;
  const inside = step === 'peter' || isPast(story, 'peter');
  const racing = isPast(story, 'news');
  // Changing the picture quality builds the scene again: if the race is on, he is still just behind the player.
  const [from] = useState(() => (inside ? { leg: REST, x: STREET[REST]![0], z: STREET[REST]![1] } : streetAt(racing ? player.z + 2 : Infinity)));
  const actor = useActor(DISCIPLES[0]!.look, { x: from.x, z: from.z, heading: Math.PI });
  const me = useRef({ leg: from.leg, speed: 0 });
  useFrame(({ clock }, rawDt) => {
    const dt = Math.min(rawDt, TUNING.maxFrame);
    const s = me.current;
    const last = inside ? REST : WAIT;
    const [gx, gz] = STREET[Math.min(s.leg, last)]!;
    const d = Math.hypot(gx - actor.x, gz - actor.z);
    if (d < 0.35 && s.leg < last) s.leg += 1;
    // Where he would like to be: near the player in the streets, and a few steps back at the end.
    const wish = player.z + (player.z > -26 ? 0.8 + 3 * Math.sin(clock.elapsedTime * 0.55) : 5.5);
    const ahead = actor.z - wish;
    const goal = !racing || (d < 0.35 && s.leg === last) ? 0 : inside ? 2.4 : Math.min(6.9, Math.max(0, ahead * 1.6));
    s.speed += (goal - s.speed) * (1 - Math.exp(-4 * dt));
    if (d > 0.05) {
      const move = Math.min(d, s.speed * dt);
      actor.x += ((gx - actor.x) / d) * move;
      actor.z += ((gz - actor.z) / d) * move;
    }
    const v = s.speed;
    const face = v > 0.4 ? Math.atan2(gx - actor.x, gz - actor.z) : inside ? Math.PI / 2 : racing ? Math.atan2(player.x - actor.x, player.z - actor.z) : Math.atan2(-actor.x, 35.4 - 1.5 - actor.z);
    actor.heading += Math.atan2(Math.sin(face - actor.heading), Math.cos(face - actor.heading)) * (1 - Math.exp(-7 * dt));
    if (v < 0.35) play(actor, 'idle', { fade: 0.35 });
    else if (v < 2.1) play(actor, 'walk', { rate: v / 1.45 });
    else if (v < 5) play(actor, 'jog', { rate: v / 3.7 });
    else play(actor, 'sprint', { rate: v / 6.4 });
  }, -3);
  return null;
}

/** First light reaching into the tomb. */
function Glow({ near }: { near: boolean }) {
  const light = useRef<PointLight>(null);
  useFrame((_, dt) => {
    if (light.current) light.current.intensity += ((near ? 11 : 3) - light.current.intensity) * (1 - Math.exp(-2 * dt));
  });
  return <pointLight ref={light} position={[ROOM.x + 0.4, 2.1, ROOM.z + 0.5]} color="#ffe6b8" distance={8} decay={1.7} intensity={3} />;
}

export default function Tomb({ beat }: { beat: BeatDef }) {
  const story = useStory();
  const step = stepOf(story)?.id;
  const verse = story.phase === 'verse' ? story.verses[0] : undefined;
  const arrived = isPast(story, 'race');
  const believed = isPast(story, 'enter');

  const paving = useDisposable(() => terrain({ w: 96, d: 76, at: [0, 15], step: 3, height: () => 0, color: (x, _y, z) => (Math.sin(x * 0.31) * Math.sin(z * 0.27) > 0.1 ? '#f2e3c6' : '#dccbaa') }, 4.2), []);
  const garden = useDisposable(() => terrain({ w: 120, d: 46, at: [0, -45.9], step: 1.5, height: (x, z) => 0.01 + Math.max(0, Math.abs(x) - 25) * 0.16 * (0.8 + 0.2 * Math.sin(z * 0.4)), color: (x, _y, z) => (Math.abs(x + 3 * Math.sin((z + 22) * 0.16)) < 1.5 + Math.sin(z) * 0.2 ? '#f0dcae' : Math.sin(x * 0.5) * Math.cos(z * 0.4) > 0.2 ? '#cfd89a' : '#b9c987') }, 6), []);
  const hill = useDisposable(() => terrain({ w: 150, d: 60, at: [0, FACE_Z - 30.2], step: 1.6, height: (x, z) => {
    const back = FACE_Z - z;
    const width = Math.max(0, 1 - Math.max(0, Math.abs(x - 2) - 9) / 46);
    return (4.3 + Math.min(9, back * 0.42) + Math.sin(x * 0.5) * 0.35 + Math.sin(x * 0.21 + z * 0.3) * 0.7) * width ** 1.5 - 0.4;
  }, color: (x, y, z) => (Math.sin(x * 0.7 + y) * Math.cos(z * 0.5) > 0 ? '#d8cfae' : '#c9cfa0') }, 7), []);
  const built = useDisposable(() => {
    const s = new Shape();
    // The city wall and the arch of its gate.
    for (const [x, z, w, d] of TOMB_WALL) {
      s.box([w, 5.6, d], '#f5e5c6', 'stone', { at: [x, 2.8, z], foot: true });
      for (let i = 0; i < Math.floor(w / 1.9); i++) s.box([1, 0.8, d], '#f5e5c6', 'stone', { at: [x - w / 2 + 1 + i * 1.9, 6, z] });
    }
    s.box([GATE + 1.2, 1.5, 1.8], '#f8ead0', 'ashlar', { at: [0, 4.85, -22] });
    for (const k of [-1, 1]) s.box([0.1, 3.9, 2], '#a07a55', 'wood', { at: [k * (GATE / 2 - 0.12), 1.95, -23.9] });
    // The rock face, its door, and the chamber behind it.
    const rock = '#d9ccb0';
    const side = (w: number, x: number) => s.box([w, 5, 0.7], rock, 'dirt', { at: [x, 2.5, FACE_Z], foot: true });
    side(9, ROOM.x - DOOR.w / 2 - 4.5);
    side(9, ROOM.x + DOOR.w / 2 + 4.5);
    s.box([DOOR.w, 5 - DOOR.h, 0.7], rock, 'dirt', { at: [ROOM.x, (5 + DOOR.h) / 2, FACE_Z] });
    s.box([DOOR.w + 0.5, 0.28, 0.9], '#eadcbd', 'ashlar', { at: [ROOM.x, DOOR.h + 0.14, FACE_Z] });
    for (const k of [-1, 1]) s.box([0.25, DOOR.h, 0.9], '#eadcbd', 'ashlar', { at: [ROOM.x + k * (DOOR.w / 2 + 0.12), DOOR.h / 2, FACE_Z] });
    const wall = '#cdbf9f';
    s.box([ROOM.w, 0.06, ROOM.d], '#bcae90', 'stone', { at: [ROOM.x, 0.02, ROOM.z] }).box([ROOM.w + 0.6, 0.3, ROOM.d + 0.6], wall, 'dirt', { at: [ROOM.x, ROOM.h + 0.15, ROOM.z] });
    s.box([ROOM.w + 0.6, ROOM.h, 0.3], wall, 'dirt', { at: [ROOM.x, ROOM.h / 2, ROOM.z - ROOM.d / 2 - 0.15] });
    for (const k of [-1, 1]) s.box([0.3, ROOM.h, ROOM.d], wall, 'dirt', { at: [ROOM.x + k * (ROOM.w / 2 + 0.15), ROOM.h / 2, ROOM.z] });
    // The bench, the linen cloths lying on it, and the head cloth rolled up by itself.
    s.box([0.95, 0.6, 3], '#d8caaa', 'stone', { at: [ROOM.x + 1.6, 0.3, ROOM.z - 0.2] });
    for (let i = 0; i < 15; i++) s.ball(0.24, i % 2 ? '#fffdf6' : '#f3eddd', 'linen', { at: [ROOM.x + 1.58 + Math.sin(i * 2.4) * 0.14, 0.62, ROOM.z - 1 + i * 0.13], rot: [0, i * 0.9, 0], scale: [1.35, 0.2 + (i % 3) * 0.06, 0.75] });
    s.cyl(0.085, 0.085, 0.32, '#ffffff', 'linen', { at: [ROOM.x + 1.6, 0.69, ROOM.z - 1.45], rot: [0, 0, Math.PI / 2] }, 14);
    // The great stone, rolled aside, and the groove it ran in.
    s.cyl(1.15, 1.15, 0.36, '#f1e5c9', 'plaster', { at: [ROOM.x - 2.35, 1.15, FACE_Z + 0.62], rot: [Math.PI / 2, 0, 0], map: 'box' }, 30).box([5.4, 0.08, 0.5], '#b7a98a', 'stone', { at: [ROOM.x - 1.2, 0.03, FACE_Z + 0.62] });
    for (const [x, z, w] of HEDGES) s.box([w, 0.75, 0.5], '#e3d4b2', 'rubble', { at: [x, 0.37, z], foot: true }).box([w + 0.1, 0.1, 0.6], '#efe2c4', 'stone', { at: [x, 0.78, z] });
    addStall(s, 3.4, 13.4, -1.57, '#b4563c', 2);
    addStall(s, -3.5, -2.4, 1.57, '#6f8a5b', 5);
    return s.build();
  }, []);
  const green = useMemo(() => {
    const random = seeded(71);
    const spot = (n: number, scale: number) => Array.from({ length: n }, (): Spot => [(random() - 0.5) * 50, -25.5 - random() * 22, scale * (0.6 + random() * 0.7), random() * 6]).filter(([x, z]) => Math.abs(x + 3 * Math.sin((z + 22) * 0.16)) > 1.7);
    return { grass: spot(520, 0.75), flowers: spot(300, 1), bush: spot(26, 0.9).filter(([x]) => Math.abs(x) > 8) };
  }, []);
  const crates = useMemo(() => CARTS.map(([x, z]) => [x, z] as const), []);

  const focus = !isPast(story, 'news') ? [0, 0, 34] as const
    : verse === 'lookingIn' || step === 'peter' || verse === 'peterEntered' || believed ? [ROOM.x + 1, 0, ROOM.z - 0.5] as const
      : undefined;
  /** A corner of the chamber, high up by the door. */
  const corner = arrived ? [ROOM.x - 1.7, 2.1, ROOM.z + 1.55] as const : undefined;
  return (
    <ParticleField>
      <Mood name={believed ? 'morning' : 'dawn'} />
      <CameraRig focus={story.phase === 'play' && step !== 'peter' ? undefined : focus} {...(corner && { stand: corner })} />
      <mesh geometry={paving} material={surface('paving')} receiveShadow />
      <mesh geometry={garden} material={surface('grass')} receiveShadow />
      <mesh geometry={hill} material={surface('grass')} receiveShadow castShadow />
      <Solids built={built} />
      <TownModel town={TOMB_ROAD} seed={15} />
      <Arena bounds={beat.bounds}>
        {TOMB_WALL.map(([x, z, w, d]) => <Block key={x} at={[x, 0, z]} size={[w, 5.6, d]} />)}
        <Block at={[0, 4.1, -22]} size={[GATE + 1.2, 1.5, 1.8]} />
        {[-1, 1].map((k) => <Block key={k} at={[ROOM.x + k * (DOOR.w / 2 + 14), 0, FACE_Z]} size={[28, 14, 0.7]} />)}
        <Block at={[ROOM.x, DOOR.h, FACE_Z]} size={[DOOR.w, 12, 0.7]} />
        {[-1, 1].map((k) => <Block key={`s${k}`} at={[ROOM.x + k * (ROOM.w / 2 + 0.15), 0, ROOM.z]} size={[0.3, 14, ROOM.d]} />)}
        <Block at={[ROOM.x, 0, ROOM.z - ROOM.d / 2 - 0.15]} size={[ROOM.w, 14, 0.3]} />
        <Block at={[ROOM.x, ROOM.h, ROOM.z]} size={[ROOM.w, 10, ROOM.d]} />
        <Block at={[ROOM.x + 1.6, 0, ROOM.z - 0.2]} size={[0.95, 0.62, 3]} />
        <Block at={[ROOM.x - 2.35, 0, FACE_Z + 0.62]} size={[2.2, 2.2, 0.4]} />
        {HEDGES.map(([x, z, w]) => <Block key={z} at={[x, 0, z]} size={[w, 0.82, 0.55]} />)}
        {crates.map(([x, z]) => <Block key={`${x}`} at={[x, 0, z]} size={[0.8, 0.6, 0.8]} />)}
        <Solid at={[[0, 34]]} />
        {/* "Yet he didn't enter in" (John 20:5): the door lets the player through once Peter has gone in. */}
        {!isPast(story, 'peter') && <CuboidCollider args={[DOOR.w / 2, DOOR.h / 2, 0.35]} position={[ROOM.x, DOOR.h / 2, FACE_Z]} collisionGroups={GROUP.edge} />}
      </Arena>
      <Walker beat={beat} gesture={story.acting !== null ? (step === 'look' ? 'crouch' : undefined) : believed ? 'kneel' : undefined} />
      <Runner />
      <Person look={MARY_MAGDALENE} position={[0, 0, 34]} rotationY={0} clip={step === 'news' ? 'talk' : 'idle'} />
      <Glow near={arrived} />
      {believed && <Effect kind="embers" position={[ROOM.x, 1.4, ROOM.z]} />}

      <Props name="crate" at={CARTS} />
      <Props name="amphora" at={[[4, 27, 1], [3.9, -5.4, 1.1, 2], [-4.1, 10.4, 1, 1]]} />
      <Props name="hamper" at={[[4.1, 20.5, 1], [-4, 25.4, 1, 1]]} />
      <Plants name="grass" at={green.grass} shadow={false} />
      <Small name="flower" at={green.flowers} shadow={false} />
      <Plants name="bush" at={green.bush} />
      <Plants name="olive" at={[[-9.5, -31, 1.2], [8, -30, 1.3, 2], [-11, -41, 1.3, 1], [10.5, -38, 1.2, 3], [-17, -36, 1.4, 2], [18, -33, 1.4], [-20, -46, 1.5, 1], [19, -44, 1.4, 2]]} />
      <Plants name="cypress" at={[[-6.5, -47, 1.1], [9.5, -47, 1.2], [-14, -27, 1], [14, -27, 1.05], [13, -50, 1.2], [-12, -50, 1.1]]} />
      <Props name="rock" at={[[-7.6, -48.6, 0.9, 1], [7.6, -48.5, 1, 2], [5.3, -48.8, 0.45, 3], [-4.6, -48.9, 0.4]]} />
      <Markers />
    </ParticleField>
  );
}
