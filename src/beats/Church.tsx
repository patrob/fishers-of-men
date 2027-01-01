// Beat 5: Caesarea by the sea (Acts 10), and a church that meets in a house (Acts 2:46).
import { useFrame } from '@react-three/fiber';
import { useLayoutEffect, useRef } from 'react';
import type { PointLight } from 'three';
import type { BeatDef, Spot3, Vec2 } from '../data/beats';
import { NATIONS, TOWNSFOLK, type Look } from '../data/disciples';
import { CAESAREA } from '../data/towns';
import { TUNING } from '../data/tuning';
import { isPast, stepOf } from '../game/machine';
import { player } from '../game/runtime';
import { useStory } from '../game/store';
import { BoatModel } from '../scene/BoatModel';
import { addColumn, addHall, addStall, terrain, type Room } from '../scene/buildings';
import { CameraRig } from '../scene/CameraRig';
import { Dove } from '../scene/Dove';
import { HallWalls } from '../scene/Jerusalem';
import { Markers } from '../scene/Marker';
import { Mood } from '../scene/Mood';
import { Arena, Block, Walker } from '../scene/Movers';
import { Effect, ParticleField } from '../scene/Particles';
import { play } from '../scene/people/actors';
import { Crowd, type Member } from '../scene/people/Crowd';
import { useActor } from '../scene/people/Person';
import { Plants, Props } from '../scene/Props';
import { Shape, useDisposable } from '../scene/shape';
import { Small } from '../scene/Small';
import { Solids, surface } from '../scene/surfaces';
import { Strollers, TownModel } from '../scene/Town';
import { Water } from '../scene/Water';

const ROOM: Room = { x: 0, z: -9.2, w: 10.4, d: 6.4, h: 3.3 };
const TABLE: Vec2 = [0, -9.9];
const FRIENDS: readonly Look[] = [NATIONS[1]!, TOWNSFOLK[0]!, NATIONS[4]!, NATIONS[2]!, TOWNSFOLK[3]!];
const SEATS: readonly Vec2[] = [[-2.3, -8.9], [2.3, -8.9], [-2.5, -10.5], [2.5, -10.5], [1.3, -11.5]];
const HOSTS: readonly Member[] = [
  { x: -1.3, z: -11.5, heading: 0.5, look: 4, pose: 'sit', y: 0.05 }, { x: 0, z: -11.7, heading: 0, look: 2, pose: 'sit', y: 0.05 },
  { x: -3.9, z: -9.7, heading: 1.5, look: 5, pose: 'sit', y: 0.05 }, { x: 3.9, z: -9.7, heading: -1.5, look: 1, pose: 'sit', y: 0.05 },
];
const PASSERS: readonly Member[] = ([[-10.4, 5.2, 1.5, 1], [10.5, 3.3, -1.5, 3], [10.4, 10.2, -1.4, 0], [-10.5, -1.8, 1.6, 2], [9.5, 10.9, 2.4, 1], [-9.6, 4.4, 0.8, 4], [-3.2, 16.8, 2.6, 6], [-2.3, 17.6, -2.4, 2], [4.4, -18.6, 1, 1], [5.4, -18, -2, 5]] as const)
  .map(([x, z, heading, look]) => ({ x, z, heading, look, pose: 'stand' }));
const PILLARS = [-12.2, 12.3].flatMap((x) => [11.5, 7.5, 3.5, -0.5, -4.5].map((z) => [x, z] as const));

type Whereabouts = 'waiting' | 'following' | 'seated';

/** A neighbour who waits, then walks in Peter's footsteps, then finds a seat. */
function Friend({ look, home: [hx, hz], seat, order, place, glad }: { look: Look; home: Spot3; seat: Vec2; order: number; place: Whereabouts; glad: boolean }) {
  const actor = useActor(look, { x: hx, z: hz, heading: Math.atan2(-hx, 6) });
  const speed = useRef(0);
  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, TUNING.maxFrame);
    const [gx, gz] = place === 'waiting' ? [hx, hz] : place === 'seated' ? seat : footsteps.at(order);
    const [dx, dz] = [gx - actor.x, gz - actor.z];
    const d = Math.hypot(dx, dz);
    const goal = d < 0.12 ? 0 : Math.min(TUNING.sprintSpeed * 0.95, d * 3);
    speed.current += (goal - speed.current) * (1 - Math.exp(-8 * dt));
    if (d > 0.01) {
      const move = Math.min(d, speed.current * dt);
      actor.x += (dx / d) * move;
      actor.z += (dz / d) * move;
    }
    const v = speed.current;
    const seated = place === 'seated' && v < 0.3;
    const face = v > 0.4 ? Math.atan2(dx, dz) : place === 'seated' ? Math.atan2(TABLE[0] - actor.x, TABLE[1] - actor.z) : Math.atan2(player.x - actor.x, player.z - actor.z);
    actor.heading += Math.atan2(Math.sin(face - actor.heading), Math.cos(face - actor.heading)) * (1 - Math.exp(-6 * dt));
    if (seated) play(actor, glad ? 'groundGlad' : 'ground', { fade: 0.5 });
    else if (v < 0.35) play(actor, 'idle');
    else if (v < 2.1) play(actor, 'walk', { rate: v / 1.45 });
    else play(actor, 'jog', { rate: v / 3.7 });
  }, -3);
  return null;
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
    if (light.current) light.current.intensity = (lit ? 30 : 0) * (1 + Math.sin(clock.elapsedTime * 7) * 0.05);
  });
  return <pointLight ref={light} position={[0, 2.4, -9.4]} color="#ffb35c" distance={13} decay={1.8} />;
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

  const ground = useDisposable(() => terrain({ w: 110, d: 110, at: [41, -2], step: 3, height: () => 0, color: (x, _y, z) => (Math.sin(x * 0.31) * Math.sin(z * 0.27) > 0.1 ? '#f6ead2' : '#e2d3b4') }, 4.2), []);
  const city = useDisposable(() => {
    const s = new Shape();
    s.box([1.6, 2.4, 110], '#e6d6b8', 'stone', { at: [-14, -1.15, -2] });
    addHall(s, ROOM, '#f2dfba', '#c9765a');
    s.box([2.9, 0.1, 1.5], '#b98e66', 'wood', { at: [TABLE[0], 0.4, TABLE[1]] });
    for (const [x, z] of [[-1.2, -0.5], [1.2, -0.5], [-1.2, 0.5], [1.2, 0.5]] as const) s.box([0.12, 0.38, 0.12], '#96755a', 'wood', { at: [TABLE[0] + x, 0.19, TABLE[1] + z] });
    s.box([7.4, 0.02, 4.4], '#8a3f34', 'linen', { at: [0, 0.06, -9.9] }).box([6.8, 0.02, 3.8], '#b3653f', 'linen', { at: [0, 0.068, -9.9] });
    for (const [x, z] of PILLARS) addColumn(s, x, z, 4.4);
    for (const x of [-12.2, 12.3]) s.box([0.9, 0.36, 17.2], '#fff0d6', 'ashlar', { at: [x, 4.58, 3.5] });
    for (const [x, z, turn, cloth, n] of [[10.2, 8.4, -1.57, '#b4563c', 1], [10.2, 1.2, -1.57, '#6f8a5b', 2], [-10.3, 2.6, 1.57, '#d9a441', 3], [14.2, -17, 2.2, '#5b7f8c', 4]] as const) addStall(s, x, z, turn, cloth, n);
    // Herod's temple over the harbour, and the long breakwater with its light.
    s.box([22, 5, 16], '#fff1d8', 'stone', { at: [22, 2.5, -48] }).box([16, 1.4, 12], '#fffaf0', 'ashlar', { at: [22, 14.2, -48] }).box([12, 8, 8], '#f3e6cc', 'ashlar', { at: [22, 9, -48.5] });
    for (const x of [-7, -4.2, -1.4, 1.4, 4.2, 7]) addColumn(s, 22 + x, -42.4, 8.6, '#fffaf0', 5);
    s.box([60, 2, 4], '#e0d0b2', 'stone', { at: [-44, 0, -38] }).cyl(1.9, 2.8, 12, '#fff3de', 'stone', { at: [-72, 6, -38] }, 20).cyl(1.2, 1.6, 3, '#f6dfae', 'ashlar', { at: [-72, 13.5, -38] }, 16);
    return s.build();
  }, []);

  const last = story.done.at(-1);
  const spot = step === 'invite' && last !== undefined ? invite.targets[last] : undefined;
  const supper = home || shared;
  return (
    <ParticleField>
      <Mood name={all ? 'evening' : 'morning'} />
      <CameraRig focus={supper ? [TABLE[0], 0, TABLE[1] - 0.6] : undefined} />
      <Water position={[-74, -0.9, -10]} size={[120, 200]} color="#124753" />
      <mesh geometry={ground} material={surface('paving')} receiveShadow />
      <Solids built={city} />
      <TownModel town={CAESAREA} seed={8} />
      <Strollers paths={CAESAREA.walks} each={4} looks={[...TOWNSFOLK, ...NATIONS]} seed={9} />
      <Arena bounds={beat.bounds}>
        <HallWalls {...ROOM} />
        <Block at={[TABLE[0], 0, TABLE[1]]} size={[2.9, 0.45, 1.5]} />
        {PILLARS.map(([x, z]) => <Block key={`${x},${z}`} at={[x, 0, z]} size={[0.72, 4.7, 0.72]} />)}
      </Arena>
      <Walker beat={beat} gesture={story.acting !== null ? (step === 'breakBread' ? 'bless' : step === 'lookout' ? 'praise' : 'talk') : shared ? 'praise' : undefined} />
      {invite.targets.map((t, i) => (
        <Friend key={i} look={FRIENDS[i]!} home={t} seat={SEATS[i]!} order={joined.indexOf(i)} place={home ? 'seated' : joined.includes(i) ? 'following' : 'waiting'} glad={shared} />
      ))}
      <Crowd looks={TOWNSFOLK} members={HOSTS} glad={() => shared} />
      <Crowd looks={NATIONS} members={PASSERS} />
      <Dove />
      <Lamp lit={all} />
      <Small name="loaf" at={shared ? [[-0.9, -9.8, 1, 0.3, 0.46], [-0.35, -10.1, 1, 1, 0.46], [0.3, -9.75, 1, 2, 0.46], [0.95, -10, 1, 1.4, 0.46]] : [[0, -9.9, 1.7, 0.4, 0.46]]} />
      <Props name="bowl" at={[[-1.1, -10.3, 1, 0, 0.45], [1.15, -9.55, 1, 0, 0.45]]} />
      <Props name="jug" at={[[0.5, -10.35, 0.9, 1, 0.45]]} />
      {spot && <Effect key={last} kind="joy" position={[spot[0], 0.6, spot[1]]} />}
      {shared && <Effect kind="joy" position={[0, 0.8, -9.8]} />}
      {shared && <Effect kind="embers" position={[0, 2.2, -9.4]} />}

      {([[-22, -9, 0.5], [-34, 6, 2.2], [-27, 15, 1.2], [-46, -16, 0.2]] as const).map(([x, z, r]) => <group key={x} position={[x, -0.95, z]} rotation-y={r} scale={1.5}><BoatModel sail /></group>)}
      <Props name="crate" at={[[-10.9, 0.2, 1, 0.3], [-10.6, -3.4, 1, 0.9], [-10.7, -3.4, 0.9, 0.2, 0.55], [-9.8, 10.6, 1, 0.5]]} />
      <Props name="cask" at={[[-11, 7.9, 0.9], [10.9, -3.6, 0.9], [-9.9, 9.6, 0.9, 1]]} />
      <Props name="amphora" at={[[-4.4, -11.8, 1.1, 0, 0.05], [4.4, -11.8, 1.1, 1, 0.05], [5.9, -5.4, 1.1], [-5.9, -5.4, 1.1, 1], [-10.9, 11, 1], [-11.3, 11.6, 0.9, 2]]} />
      <Props name="hamper" at={[[-9, 3.9, 1], [9, 7.2, 1, 1], [9.1, 2.6, 1, 2]]} />
      <Plants name="palm" at={[[-9.5, -7.4, 0.9], [9.4, -7.2, 0.85, 2], [13.4, 13.4, 0.9, 1], [-11, 21, 0.9, 1], [14, -23, 0.95, 2]]} />
      <Plants name="cypress" at={[[-4, -21.4, 1], [9, -21.6, 1.1], [30, -32, 1.3], [12, -36, 1.2]]} />
      <Markers />
    </ParticleField>
  );
}
