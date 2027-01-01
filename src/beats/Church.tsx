// Beat 5: Caesarea by the sea (Acts 10), and a church that meets in a house (Acts 2:46).
import { useFrame } from '@react-three/fiber';
import { CuboidCollider } from '@react-three/rapier';
import { useLayoutEffect, useMemo, useRef } from 'react';
import type { Group, PointLight } from 'three';
import type { BeatDef, Vec2 } from '../data/beats';
import { NATIONS, TOWNSFOLK, type Look } from '../data/disciples';
import { TUNING } from '../data/tuning';
import { isPast, stepOf } from '../game/machine';
import { player } from '../game/runtime';
import { useStory } from '../game/store';
import { Crowd, type Member } from '../scene/Crowd';
import { FollowCamera } from '../scene/Director';
import { Markers } from '../scene/Marker';
import { Mood } from '../scene/Mood';
import { Arena, Walker } from '../scene/Movers';
import { Effect, ParticleField } from '../scene/Particles';
import { Person } from '../scene/Person';
import { Props } from '../scene/Props';
import { addColumn, addHouses, addOpenRoom } from '../scene/buildings';
import { Shape, paint } from '../scene/shape';
import { Water } from '../scene/Water';

const ROOM = { x: 0, z: -9.2, w: 10.4, d: 6.4 };
const TABLE: Vec2 = [0, -9.9];
const FRIENDS: readonly Look[] = [NATIONS[1]!, TOWNSFOLK[0]!, NATIONS[4]!, NATIONS[2]!, TOWNSFOLK[3]!];
const SEATS: readonly Vec2[] = [[-2.5, -9.1], [2.5, -9.1], [-2.7, -10.5], [2.7, -10.5], [1.3, -11.5]];
const HOSTS: readonly Member[] = [
  { x: -1.3, z: -11.5, heading: 0.5, look: 4, pose: 'sit' }, { x: 0, z: -11.7, heading: 0, look: 2, pose: 'sit' },
  { x: -3.9, z: -9.7, heading: 1.5, look: 5, pose: 'sit' }, { x: 3.9, z: -9.7, heading: -1.5, look: 1, pose: 'sit' },
];
const PASSERS: readonly Member[] = [
  { x: -10.6, z: 5.2, heading: 1.5, look: 1, pose: 'stand' }, { x: 10.7, z: 3.3, heading: -1.5, look: 3, pose: 'stand' }, { x: 10.6, z: 10.2, heading: -1.4, look: 0, pose: 'stand' },
  { x: -10.7, z: -1.8, heading: 1.2, look: 4, pose: 'stand' }, { x: 8.8, z: 13.2, heading: 3, look: 5, pose: 'stand' }, { x: -9.3, z: 12.8, heading: 2.4, look: 2, pose: 'stand' },
];

/** Someone who waits, then walks in Peter's footsteps, then finds a place at the table. */
function Friend({ look, home, seat, place, order }: { look: Look; home: Vec2; seat: Vec2; place: 'waiting' | 'following' | 'seated'; order: number }) {
  const ref = useRef<Group>(null);
  const at = useRef({ x: home[0], z: home[1], speed: 0, heading: Math.atan2(-home[0], 6) });
  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, TUNING.maxFrame);
    const me = at.current;
    const [gx, gz] = place === 'waiting' ? home : place === 'seated' ? seat : footsteps.at(order);
    const dx = gx - me.x;
    const dz = gz - me.z;
    const d = Math.hypot(dx, dz);
    const goal = d < 0.12 ? 0 : Math.min(TUNING.walkSpeed * 1.15, d * 3.2);
    me.speed += (goal - me.speed) * (1 - Math.exp(-8 * dt));
    if (d > 0.01) {
      const move = Math.min(d, me.speed * dt);
      me.x += (dx / d) * move;
      me.z += (dz / d) * move;
    }
    const face = me.speed > 0.4 ? Math.atan2(dx, dz) : place === 'seated' ? Math.atan2(TABLE[0] - me.x, TABLE[1] - me.z) : Math.atan2(player.x - me.x, player.z - me.z);
    me.heading += Math.atan2(Math.sin(face - me.heading), Math.cos(face - me.heading)) * (1 - Math.exp(-6 * dt));
    ref.current?.position.set(me.x, 0, me.z);
    if (ref.current) ref.current.rotation.y = me.heading;
  });
  return <group ref={ref}><Person look={look} speed={() => at.current.speed} gesture={place === 'waiting' ? 'rest' : place === 'seated' ? 'bless' : 'rest'} /></group>;
}

/** Peter's trail, one point every 40 cm. */
const footsteps = {
  points: [] as Vec2[],
  record() {
    const last = this.points[0];
    if (!last || Math.hypot(last[0] - player.x, last[1] - player.z) > 0.4) this.points = [[player.x, player.z] as Vec2, ...this.points].slice(0, 40);
  },
  at(order: number): Vec2 {
    return this.points[Math.min(this.points.length - 1, 3 + order * 3)] ?? [player.x, player.z];
  },
};

function Lamp({ lit }: { lit: boolean }) {
  const light = useRef<PointLight>(null);
  useFrame(({ clock }) => {
    if (light.current) light.current.intensity = (lit ? 42 : 0) * (1 + Math.sin(clock.elapsedTime * 7) * 0.05);
  });
  return <pointLight ref={light} position={[0, 2.5, -9.4]} color="#ffb35c" distance={13} decay={1.8} />;
}

export default function Church({ beat }: { beat: BeatDef }) {
  const story = useStory();
  const step = stepOf(story)?.id;
  const invite = beat.steps.find((s) => s.id === 'invite')!;
  const all = isPast(story, 'invite');
  const joined = all ? invite.targets.map((_, i) => i) : step === 'invite' ? story.done : [];
  const home = isPast(story, 'home');
  const shared = isPast(story, 'breakBread');
  useLayoutEffect(() => void (footsteps.points = []), []);
  useFrame(() => footsteps.record());

  const city = useMemo(() => {
    const s = new Shape();
    s.box([64, 1, 74], '#dccdaf', { at: [18.5, -0.5, -12] });
    s.box([1.4, 1.5, 74], '#c9b894', { at: [-14, -0.55, -12] });
    for (let z = 13; z > -6; z -= 3.1) for (let x = -3.1; x <= 3.1; x += 3.1) s.box([2.96, 0.05, 2.96], (Math.round(x + z) & 1) ? '#e9dcc0' : '#d3c19d', { at: [x, 0.0, z] });
    addOpenRoom(s, ROOM.x, ROOM.z, ROOM.w, ROOM.d, 3, '#efdcb8', '#a8703f');
    s.box([2.9, 0.34, 1.5], '#8a5a34', { at: [TABLE[0], 0.28, TABLE[1]] });
    s.box([7.4, 0.03, 4.4], '#a3453a', { at: [0, 0.05, -9.9] }).box([6.8, 0.035, 3.8], '#c9743f', { at: [0, 0.055, -9.9] });
    addHouses(s, [
      { x: 16, z: 9, w: 4.6, d: 4, h: 3.2, turn: -1.5708 }, { x: 16, z: 3.5, w: 4.8, d: 4, h: 3.9, turn: -1.5708 }, { x: 16, z: -2.4, w: 5, d: 4, h: 3.3, turn: -1.5708 }, { x: 11, z: -12, w: 5.6, d: 4.4, h: 4 },
      { x: -9.4, z: -12.4, w: 5, d: 4.2, h: 3.5 }, { x: 4, z: -18, w: 6, d: 4, h: 4.8, dome: true }, { x: -4, z: -19, w: 6, d: 4, h: 4.2 }, { x: 17, z: -18, w: 6, d: 5, h: 5 },
    ], 6);
    for (const z of [11.5, 7.5, 3.5, -0.5, -4.5]) { addColumn(s, -12.2, z, 4.2); addColumn(s, 12.3, z, 4.2); }
    s.box([0.9, 0.34, 17.2], '#efe5d2', { at: [-12.2, 4.3, 3.5] }).box([0.9, 0.34, 17.2], '#efe5d2', { at: [12.3, 4.3, 3.5] });
    // Herod's temple over the harbour, and the long breakwater with its light.
    s.box([12, 1.6, 9], '#e6d9bd', { at: [17, 5.4, -32] }).box([9, 0.8, 7], '#f6efdd', { at: [17, 11.6, -32] });
    for (const x of [13.4, 15.8, 18.2, 20.6]) s.cyl(0.42, 0.46, 5, '#fffaf0', { at: [x, 8.7, -29.4] });
    s.box([36, 1.4, 2.6], '#cdbb96', { at: [-33, 0, -26] }).cyl(1.3, 1.9, 7, '#efe5d2', { at: [-50, 3.5, -26] }).cyl(0.9, 1.1, 2, '#e0a24a', { at: [-50, 8, -26] });
    return s.build();
  }, []);

  const last = story.done.at(-1);
  const spot = step === 'invite' && last !== undefined ? invite.targets[last] : undefined;
  return (
    <ParticleField>
      <Mood name={all ? 'evening' : 'morning'} />
      <FollowCamera height={8.4} back={10.5} />
      <Water tone="day" position={[-52, -0.7, -10]} size={[76, 120]} />
      <mesh geometry={city} material={paint} castShadow receiveShadow />
      <Arena bounds={beat.bounds}>
        <CuboidCollider args={[0.2, 2, ROOM.d / 2]} position={[ROOM.x - ROOM.w / 2 - 0.1, 2, ROOM.z]} />
        <CuboidCollider args={[0.2, 2, ROOM.d / 2]} position={[ROOM.x + ROOM.w / 2 + 0.1, 2, ROOM.z]} />
        <CuboidCollider args={[1.45, 1, 0.75]} position={[TABLE[0], 1, TABLE[1]]} />
      </Arena>
      <Walker beat={beat} gesture={story.acting !== null ? (step === 'breakBread' ? 'bless' : 'speak') : shared ? 'bless' : 'rest'} />
      {invite.targets.map((t, i) => (
        <Friend key={i} look={FRIENDS[i]!} home={t} seat={SEATS[i]!} order={joined.indexOf(i)} place={home ? 'seated' : joined.includes(i) ? 'following' : 'waiting'} />
      ))}
      <Crowd looks={TOWNSFOLK} members={HOSTS} glad={() => shared} />
      <Crowd looks={NATIONS} members={PASSERS} />
      <Lamp lit={all} />
      <Props name="loaf" at={shared ? [[-0.9, -9.8, 0.8, 0.3, 0.45], [-0.35, -10.1, 0.8, 1, 0.45], [0.3, -9.75, 0.8, 2, 0.45], [0.95, -10, 0.8, 1.4, 0.45]] : [[0, -9.9, 1.3, 0.4, 0.45]]} />
      <Props name="bowl" at={[[-1.1, -10.3, 0.8, 0, 0.45], [1.15, -9.55, 0.8, 0, 0.45]]} />
      {spot && <Effect key={last} kind="joy" position={[spot[0], 0.6, spot[1]]} />}
      {shared && <Effect kind="joy" position={[0, 0.8, -9.8]} />}
      {shared && <Effect kind="embers" position={[0, 2.2, -9.4]} />}

      <Props name="ship" at={[[-22, -9, 1, 0.5, -1.1], [-34, 6, 1, 2.2, -1.1]]} />
      <Props name="stallRed" at={[[10.3, 8.6, 1.8, -1.5708]]} />
      <Props name="stallGreen" at={[[10.3, 1.6, 1.8, -1.5708]]} />
      <Props name="stall" at={[[-10.3, 3.2, 1.8, 1.5708]]} />
      <Props name="cart" at={[[-10, 10.6, 1.7, 0.6]]} />
      <Props name="crate" at={[[-10.9, 0.4, 0.9, 0.3], [-10.6, -3.4, 1, 0.9], [-10.7, -3.4, 0.8, 0.2, 0.76]]} />
      <Props name="barrel" at={[[-11, 7.9, 0.75], [10.9, -3.6, 0.8]]} />
      <Props name="pot" at={[[-4.5, -11.8, 2, 0, 0.1], [4.5, -11.8, 2.2, 1, 0.1], [5.9, -5.4, 2.4], [-5.9, -5.4, 2.4, 1]]} />
      <Props name="palm" at={[[-9.5, -7.4, 1.1], [9.4, -7.2, 1.05, 2], [14.2, 13.5, 1, 1]]} />
      <Props name="cypress" at={[[-14, -17, 1.7], [10, -22, 1.9], [25, -12, 2]]} />
      <Markers />
    </ParticleField>
  );
}
