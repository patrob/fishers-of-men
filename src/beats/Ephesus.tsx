// John 5: an older John and the church in a house in Ephesus. This is church tradition, not scripture, and the game says so.
import { useMemo } from 'react';
import type { BeatDef, Spot3, Vec2 } from '../data/beats';
import { ELDER_JOHN, NATIONS, TOWNSFOLK, type Look } from '../data/disciples';
import { EPHESUS, PATROLS } from '../data/towns';
import { isPast, stepOf } from '../game/machine';
import { useStory } from '../game/store';
import { BoatModel } from '../scene/BoatModel';
import { addColumn, addHall, addStall, terrain, type Room } from '../scene/buildings';
import { CameraRig } from '../scene/CameraRig';
import { Dove } from '../scene/Dove';
import { Guards } from '../scene/Guards';
import { HallWalls } from '../scene/Jerusalem';
import { Lamp } from '../scene/Lamp';
import { Markers } from '../scene/Marker';
import { Mood } from '../scene/Mood';
import { Arena, Block, Walker } from '../scene/Movers';
import { Effect, ParticleField } from '../scene/Particles';
import { Crowd, type Member } from '../scene/people/Crowd';
import { Mate } from '../scene/people/Mate';
import { Plants, Props } from '../scene/Props';
import { Shape, useDisposable } from '../scene/shape';
import { Small } from '../scene/Small';
import { Solids, surface } from '../scene/surfaces';
import { Strollers, TownModel } from '../scene/Town';
import { Water } from '../scene/Water';

const ROOM: Room = { x: 0, z: -15, w: 9.6, d: 6, h: 3.3 };
const TABLE: Vec2 = [0, -15.2];
const FRIENDS: readonly Look[] = [NATIONS[0]!, NATIONS[3]!, NATIONS[6]!, TOWNSFOLK[2]!];
const SEATS: readonly Vec2[] = [[-2.3, -14.4], [2.3, -14.4], [-2.4, -15.9], [2.4, -15.9]];
const HOSTS: readonly Member[] = ([[-1.2, -16.9, 0.5, 4], [0.1, -17.1, 0, 3], [1.3, -16.9, -0.5, 0], [-3.7, -15, 1.5, 5], [3.7, -15, -1.5, 6]] as const).map(([x, z, heading, look]) => ({ x, z, heading, look, pose: 'sit', y: 0.05 }));
const PILLARS = [-5.8, 5.8].flatMap((x) => [-5.5, -1.5, 2.5, 6.5, 10.5].map((z) => [x, z] as const));
const PASSERS: readonly Member[] = ([[-10.2, 13, 1.4, 1], [-10.3, 12.1, 1.9, 3], [10.3, 1.2, -1.4, 0], [10.2, 0.1, -1.8, 4], [-3.9, 18.4, 2.5, 2], [-4.6, 17.5, 1, 6], [2.6, -4, 0.4, 5]] as const).map(([x, z, heading, look]) => ({ x, z, heading, look, pose: 'stand' }));

/** One list for good: a fresh one on every render would send the walkers back to where they began. */
const WALKERS: readonly Look[] = [...NATIONS, ...TOWNSFOLK];

/** A letter, half unrolled. */
function Scroll() {
  const built = useDisposable(() => new Shape().cyl(0.03, 0.03, 0.34, '#b08c68', 'wood', { at: [0, 0.16, 0], rot: [0, 0, Math.PI / 2] }, 8).cyl(0.03, 0.03, 0.34, '#b08c68', 'wood', { at: [0, -0.16, 0], rot: [0, 0, Math.PI / 2] }, 8).box([0.27, 0.32, 0.008], '#f6e8c6', 'linen').build(), []);
  return <group position={[0, 1.25, 0.42]} rotation-x={-0.5}><Solids built={built} /></group>;
}

export default function Ephesus({ beat }: { beat: BeatDef }) {
  const story = useStory();
  const step = stepOf(story)?.id;
  const invite = beat.steps.find((s) => s.id === 'invite')!;
  const all = isPast(story, 'invite');
  const joined = all ? invite.targets.map((_, i) => i) : step === 'invite' ? story.done : [];
  const home = isPast(story, 'sneak');
  const shared = isPast(story, 'share');
  const ways = useMemo(() => invite.targets.map((t, i): readonly Spot3[] => [t, [1.1 - (i % 2) * 2.2, -9.4], [0.8 - (i % 2) * 1.6, -12.4], SEATS[i]!]), [invite]);

  const ground = useDisposable(() => terrain({ w: 76, d: 100, at: [4, 0], step: 3, height: () => 0, color: (x, _y, z) => (Math.abs(x) < 5.4 ? '#fff4e2' : Math.sin(x * 0.31) * Math.sin(z * 0.27) > 0.1 ? '#f1e2c8' : '#dccbb0') }, 4.2), []);
  const hills = useDisposable(() => terrain({ w: 320, d: 320, at: [80, 0], step: 8, height: (x, z) => -0.8 + Math.max(0, Math.hypot((x - 4) * (x > 4 ? 1 : 0.4), z) - 42) * 0.34 * (0.8 + 0.3 * Math.sin(x * 0.05) * Math.cos(z * 0.06)), color: () => '#b7bb8c' }, 14), []);
  const city = useDisposable(() => {
    const s = new Shape();
    const white = '#fff8ec';
    addHall(s, ROOM, '#f0dcc0', '#5b7f8c');
    s.box([2.7, 0.1, 1.4], '#b98e66', 'wood', { at: [TABLE[0], 0.4, TABLE[1]] });
    for (const [x, z] of [[-1.1, -0.5], [1.1, -0.5], [-1.1, 0.5], [1.1, 0.5]] as const) s.box([0.12, 0.38, 0.12], '#96755a', 'wood', { at: [TABLE[0] + x, 0.19, TABLE[1] + z] });
    s.box([7, 0.02, 4], '#35566a', 'linen', { at: [0, 0.06, -15.2] }).box([6.4, 0.02, 3.4], '#7f9aa3', 'linen', { at: [0, 0.068, -15.2] });
    // The marble avenue.
    for (const [x, z] of PILLARS) addColumn(s, x, z, 4.6, white);
    for (const x of [-5.8, 5.8]) s.box([0.9, 0.38, 17.2], white, 'ashlar', { at: [x, 4.79, 2.5] });
    for (const [x, z, turn, cloth, n] of [[-10.3, 6.2, 1.57, '#b4563c', 1], [10.3, -3.2, -1.57, '#d9a441', 2], [10.3, 11.8, -1.57, '#8c6a9a', 3]] as const) addStall(s, x, z, turn, cloth, n);
    // The theatre, cut into the hill to the east.
    for (let row = 0; row < 15; row++) for (let i = 0; i < 17; i++) {
      const a = -Math.PI / 2 + (i / 16) * Math.PI;
      const r = 9 + row * 1.5;
      s.box([1.6, 1.1 + row * 0.95, (Math.PI * r) / 16 + 0.3], row % 5 === 4 ? '#e6d8bc' : white, 'ashlar', { at: [34 + Math.cos(a) * r, (1.1 + row * 0.95) / 2, 2 + Math.sin(a) * r], rot: [0, -a, 0] });
    }
    s.box([2, 5, 17], '#f6e8ce', 'stone', { at: [31.5, 2.5, 2] });
    for (let i = 0; i < 6; i++) addColumn(s, 30, -5.5 + i * 3, 5, white);
    // The quay, and a great columned temple far off beyond the harbour.
    s.box([1.6, 2.4, 100], '#e6d6b8', 'stone', { at: [-33.6, -1.15, 0] });
    s.box([26, 2, 15], white, 'ashlar', { at: [-18, 1, -52] }).box([22, 2, 12], white, 'ashlar', { at: [-18, 13.4, -52] }).box([18, 9, 8], '#f3e6cc', 'ashlar', { at: [-18, 7, -53] });
    for (let i = 0; i < 9; i++) addColumn(s, -28 + i * 2.5, -46.4, 10.4, white, 2);
    return s.build();
  }, []);

  const last = step === 'invite' ? story.done.at(-1) : undefined;
  const spot = last === undefined ? undefined : invite.targets[last];
  const reading = step === 'read' || (step === 'share' && story.phase === 'verse');
  return (
    <ParticleField>
      <Mood name={all ? 'night' : 'golden'} />
      <CameraRig focus={home ? [TABLE[0], 0, TABLE[1]] : undefined} />
      <Water position={[-94, -0.9, 0]} size={[120, 240]} color="#124753" />
      <mesh geometry={ground} material={surface('paving')} receiveShadow />
      <mesh geometry={hills} material={surface('grass')} receiveShadow />
      <Solids built={city} />
      <TownModel town={EPHESUS} seed={21} />
      {!all && <Strollers paths={EPHESUS.walks} each={4} looks={WALKERS} seed={14} />}
      <Arena bounds={beat.bounds}>
        <HallWalls {...ROOM} />
        <Block at={[TABLE[0], 0, TABLE[1]]} size={[2.7, 0.45, 1.4]} />
        {PILLARS.map(([x, z]) => <Block key={`${x},${z}`} at={[x, 0, z]} size={[0.72, 4.9, 0.72]} />)}
      </Arena>
      <Walker beat={beat} look={ELDER_JOHN} gesture={story.acting !== null ? (step === 'share' ? 'bless' : step === 'lookout' ? 'praise' : 'talk') : shared ? 'praise' : reading ? 'hold' : undefined} carrying={reading ? <Scroll /> : undefined} />
      {invite.targets.map((t, i) => (
        <Mate key={i} look={FRIENDS[i]!} at={t} route={ways[i]!} upTo={joined.includes(i) ? 3 : 0} pace={3.2} face={joined.includes(i) ? TABLE : undefined} rest={joined.includes(i) ? (shared ? 'groundGlad' : 'ground') : 'idle'} />
      ))}
      <Crowd looks={TOWNSFOLK} members={HOSTS} glad={() => shared} />
      {!all && <Crowd looks={NATIONS} members={PASSERS} />}
      <Guards patrols={PATROLS.ephesus} active={step === 'sneak'} />
      <Dove />
      <Lamp at={[0, 2.4, -14.8]} power={all ? 34 : 0} />
      <Lamp at={[-5.8, 2.6, 6.5]} power={all ? 9 : 0} distance={9} />
      <Lamp at={[5.8, 2.6, -1.5]} power={all ? 9 : 0} distance={9} />
      <Small name="loaf" at={shared ? [[-0.8, -15.1, 1, 0.3, 0.46], [-0.3, -15.4, 1, 1, 0.46], [0.3, -15, 1, 2, 0.46], [0.85, -15.3, 1, 1.4, 0.46]] : [[0, -15.2, 1.7, 0.4, 0.46]]} />
      <Props name="bowl" at={[[-1, -15.6, 1, 0, 0.45], [1.05, -14.85, 1, 0, 0.45]]} />
      <Props name="jug" at={[[0.5, -15.65, 0.9, 1, 0.45]]} />
      {spot && <Effect key={last} kind="joy" position={[spot[0], 0.6, spot[1]]} />}
      {shared && <><Effect kind="joy" position={[0, 0.8, -15]} /><Effect kind="embers" position={[0, 2.2, -14.6]} /></>}

      {([[-41, -8, 0.5], [-52, 8, 2.2], [-45, 20, 1.2], [-62, -18, 0.2]] as const).map(([x, z, r]) => <group key={x} position={[x, -0.95, z]} rotation-y={r} scale={1.5}><BoatModel sail /></group>)}
      <Props name="amphora" at={[[-4.3, -17.4, 1.1, 0, 0.05], [4.3, -17.4, 1.1, 1, 0.05], [5.6, -11.4, 1.1], [-5.6, -11.4, 1.1, 1]]} />
      <Props name="crate" at={[[-10.6, 3, 1, 0.3], [10.8, 15.6, 1, 0.6]]} />
      <Props name="cask" at={[[10.7, 4.4, 0.9], [-10.8, -8.8, 0.9, 1]]} />
      <Plants name="palm" at={[[-3.2, 21.6, 0.9], [-8.6, -10.8, 0.85, 2], [8.7, -10.8, 0.85, 1]]} />
      <Plants name="cypress" at={[[-7.6, -20.4, 1.1], [7.6, -20.4, 1.1], [29, 24, 1.3], [29, -22, 1.3], [-28, -30, 1.2]]} />
      <Markers />
    </ParticleField>
  );
}
