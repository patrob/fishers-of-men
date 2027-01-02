// John 4: Peter and John at the gate called Beautiful, where a man who was lame walks (Acts 3:1-10).
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useState } from 'react';
import { ExtrudeGeometry, Shape as Outline, Vector2 } from 'three';
import { COURT, type BeatDef, type Spot3, type Vec2 } from '../data/beats';
import { DISCIPLES, HEALED_MAN, TOWNSFOLK } from '../data/disciples';
import type { House } from '../data/towns';
import { isPast, stepOf } from '../game/machine';
import { clock } from '../game/runtime';
import { useStory } from '../game/store';
import { addColumn, addHouses, addStall, terrain } from '../scene/buildings';
import { CameraRig } from '../scene/CameraRig';
import { Markers } from '../scene/Marker';
import { Mood } from '../scene/Mood';
import { Arena, Block, Solid, Walker } from '../scene/Movers';
import { Effect, ParticleField } from '../scene/Particles';
import { Crowd, type Member } from '../scene/people/Crowd';
import { Mate } from '../scene/people/Mate';
import type { ClipName } from '../scene/people/motion';
import { Plants, Props } from '../scene/Props';
import { Shape, seeded, useDisposable } from '../scene/shape';
import { Solids, surface } from '../scene/surfaces';
import { Strollers } from '../scene/Town';

const MAN = [1.9, -7.2] as const;
/** Where he looks from his place: toward the steps and whoever comes up them. */
const ASIDE: Vec2 = [MAN[0] - 0.64, MAN[1] + 0.76];
/** The gate stands at z = -9. The court starts at z = -4, up seven steps. */
const GATE = { z: -9, w: 5.2, h: 6.6 };
const STAIRS = Array.from({ length: 7 }, (_, i) => ({ y: COURT - (i * COURT) / 7, z: -4 + i * 0.36 }));
const PILLARS = [-12.5, 12.5].flatMap((x) => [-12.5, -16.5, -20.5, -24.5].map((z) => [x, z] as const));
const HOUSES: readonly House[] = ([[-22.5, 20], [-22.5, 12.4], [-22.5, 4.8], [22.5, 20], [22.5, 12.4], [22.5, 4.8], [-14, 30.5], [-6.4, 30.5], [6.4, 30.5], [14, 30.5]] as const)
  .map(([x, z], i) => ({ x, z, w: 5.6, d: 5.4, h: 3.6 + ((i * 7) % 5) * 0.4, wall: (['plaster', 'stone', 'rubble'] as const)[i % 3]!, color: ['#f0dfc0', '#fff4e0', '#ead9bd'][i % 3]!, door: x < -20 ? 'e' as const : x > 20 ? 'w' as const : 'n' as const, ...(i % 2 ? { awning: '#5b7f8c' } : {}) }));
const WALKS: ReadonlyArray<readonly Vec2[]> = [[[-4, 22], [-3, 1.5]], [[4, 1.5], [5, 22]], [[-15, 4], [14, 5]], [[14, 17], [-13, 16.5]]];

/** Sits, is lifted by the hand, kneels up, and stands. */
function useRising(rising: boolean, risen: boolean): ClipName {
  const [stage, setStage] = useState(0);
  useEffect(() => { if (!rising) setStage(0); }, [rising]);
  useFrame(() => {
    if (rising) setStage(clock.action < 0.22 ? 0 : clock.action < 0.5 ? 1 : 2);
  });
  return risen || stage === 2 ? 'praise' : stage === 1 ? 'kneel' : 'ground';
}

export default function Gate({ beat }: { beat: BeatDef }) {
  const story = useStory();
  const step = stepOf(story)?.id;
  const verse = story.phase === 'verse' ? story.verses[0] : undefined;
  const met = isPast(story, 'meet');
  const risen = isPast(story, 'rise');
  const entered = isPast(story, 'enter');
  const tell = beat.steps.find((s) => s.id === 'tell')!;
  const told = isPast(story, 'tell') ? [0, 1, 2] : step === 'tell' ? story.done : [];
  /** They set off once the verse has been read. */
  const going = entered || (step === 'enter' && story.phase === 'play');
  const clip = useRising(step === 'rise', risen);

  const ground = useDisposable(() => terrain({ w: 120, d: 90, at: [0, 20], step: 3, height: () => 0, color: (x, _y, z) => (Math.sin(x * 0.31) * Math.sin(z * 0.27) > 0.1 ? '#f2e3c6' : '#dccbaa') }, 4.2), []);
  const court = useDisposable(() => terrain({ w: 90, d: 36, at: [0, -22], step: 3, height: () => COURT, color: (x, _y, z) => ((Math.round(x / 3) + Math.round(z / 3)) % 2 ? '#fff6e6' : '#efe0c4') }, 3.4), []);
  const temple = useDisposable(() => {
    const s = new Shape();
    const white = '#fff8ea';
    for (const { y, z } of STAIRS) s.box([24, y, 0.37], '#f6e9d0', 'ashlar', { at: [0, y / 2, z + 0.18] });
    for (const k of [-1, 1]) {
      s.box([33, COURT, 0.5], '#eddcba', 'stone', { at: [k * 28.5, COURT / 2, -4.2] }).box([0.9, 1.7, 3], white, 'ashlar', { at: [k * 12.4, 0.85, -2.8] });
      // The wall each side of the gate, its pilasters, and the open doors of shining bronze.
      s.box([36, 8.4, 1.6], '#fbeed4', 'stone', { at: [k * (GATE.w / 2 + 18), COURT + 4.2, GATE.z] }).box([36, 0.5, 2], white, 'ashlar', { at: [k * (GATE.w / 2 + 18), COURT + 8.6, GATE.z] });
      addColumn(s, k * (GATE.w / 2 + 0.75), GATE.z + 1.5, 7.2, white, COURT);
      addColumn(s, k * (GATE.w / 2 + 4.6), GATE.z + 1.5, 7.2, white, COURT);
      s.box([0.16, GATE.h, 2.4], '#d9a441', 'ashlar', { at: [k * (GATE.w / 2 - 0.1), COURT + GATE.h / 2, GATE.z - 2] });
      for (let i = 0; i < 4; i++) s.box([0.22, 1.2, 1.8], '#f2c765', 'ashlar', { at: [k * (GATE.w / 2 - 0.12), COURT + 0.95 + i * 1.55, GATE.z - 2] });
      s.box([1, 0.5, 15.5], white, 'ashlar', { at: [k * 12.5, COURT + 5.25, -18.5] }).box([7, 0.4, 16], '#b98e66', 'wood', { at: [k * 15.8, COURT + 5.7, -18.5] }).box([0.6, 6, 18], '#fbeed4', 'stone', { at: [k * 19.3, COURT + 3, -18.5] });
    }
    s.box([GATE.w + 4, 2.6, 1.6], '#fbeed4', 'stone', { at: [0, COURT + GATE.h + 1.3, GATE.z] }).box([14, 0.7, 2.6], '#e7bd5a', 'ashlar', { at: [0, COURT + 7.5, GATE.z + 1.3] });
    s.add(gable(14, 2.2, 2.4), white, 'ashlar', { at: [0, COURT + 7.85, GATE.z + 1.3] });
    for (const [x, z] of PILLARS) addColumn(s, x, z, 5, white, COURT);
    // The sanctuary, over a low wall at the back of the court.
    s.box([40, 2, 0.6], white, 'ashlar', { at: [0, COURT + 1, -28] });
    s.box([24, 20, 14], '#fffaf0', 'ashlar', { at: [0, 11, -46] }).box([25, 1.3, 15], '#e7bd5a', 'ashlar', { at: [0, 21.6, -46] }).box([34, 14, 5], '#fffaf0', 'ashlar', { at: [0, 8, -37] }).box([35, 0.9, 6], '#e7bd5a', 'ashlar', { at: [0, 15.4, -37] }).box([5.4, 9, 0.5], '#c9973a', 'ashlar', { at: [0, 5.6, -34.4] });
    for (const x of [-9, -5, 5, 9]) addColumn(s, x, -33.6, 12.5, white, COURT);
    addHouses(s, HOUSES, 9);
    addStall(s, -12, 9, 1.9, '#b4563c', 3);
    addStall(s, 12, 10.5, -1.8, '#5b7f8c', 4);
    addStall(s, 11.5, 20.5, -2.2, '#d9a441', 5);
    return s.build();
  }, []);

  const { plaza, groups } = useMemo(() => {
    const random = seeded(51);
    const looks = TOWNSFOLK.length;
    return {
      plaza: ([[-10, 4], [-4.5, 9], [6.5, 12], [9, 2.6], [-12.5, 18], [3, 18.5]] as const).flatMap(([x, z]): Member[] => Array.from({ length: 4 }, (_, i): Member => {
        const a = i * 1.7 + random();
        return { x: x + Math.cos(a) * 1, z: z + Math.sin(a) * 1, heading: Math.atan2(-Math.cos(a), -Math.sin(a)), look: Math.floor(random() * looks), pose: 'stand' };
      })),
      // People gather in the porch: each group stands round its place, open toward the gate.
      groups: tell.targets.flatMap(([x, z], group): Member[] => Array.from({ length: 11 }, (_, i): Member => {
        const a = -Math.PI / 2 + ((i % 6) / 5 - 0.5) * Math.PI * 1.15;
        const r = i < 6 ? 1.9 : 3;
        const [px, pz] = [x + Math.cos(a) * r, z + Math.sin(a) * r];
        return { x: px, z: pz, y: COURT, heading: Math.atan2(x - px, z - pz), look: Math.floor(random() * looks), pose: 'stand', group };
      })),
    };
  }, [tell]);

  const last = step === 'tell' ? story.done.at(-1) : undefined;
  const spot = last === undefined ? undefined : tell.targets[last];
  const peterWay: readonly Spot3[] = [[-7, 8.6], [-2.2, 2], [-1.2, -4.6, COURT], [0.5, -7.1, COURT], [-0.7, -11, COURT], [-2.8, -14.6, COURT]];
  const healedWay: readonly Spot3[] = [[...MAN, COURT], [0.9, -9, COURT], [2.6, -14.8, COURT]];
  const height = (_x: number, z: number) => (z < -4 ? COURT : STAIRS.find((s) => z < s.z + 0.36)?.y ?? 0);
  return (
    <ParticleField>
      <Mood name={entered ? 'golden' : 'day'} />
      <CameraRig focus={verse === 'ninthHour' ? [-7, 0, 8.6] : met && !risen ? [MAN[0] - 0.6, COURT - 0.3, MAN[1]] : verse === 'leapingUp' ? [MAN[0], COURT, MAN[1]] : undefined} />
      <mesh geometry={ground} material={surface('paving')} receiveShadow />
      <mesh geometry={court} material={surface('ashlar')} receiveShadow />
      <Solids built={temple} />
      <Arena bounds={beat.bounds}>
        <Block at={[0, 0, -22]} size={[60, COURT, 36]} />
        {STAIRS.map(({ y, z }) => <Block key={z} at={[0, 0, z + 0.18]} size={[24, y, 0.37]} />)}
        {[-1, 1].map((k) => (
          <group key={k}>
            <Block at={[k * (GATE.w / 2 + 18), 0, GATE.z]} size={[36, 16, 1.6]} />
            <Block at={[k * (GATE.w / 2 - 0.05), 0, GATE.z - 2]} size={[0.3, 16, 2.4]} />
            <Block at={[k * (GATE.w / 2 + 0.75), 0, GATE.z + 1.5]} size={[0.72, 16, 0.72]} />
            <Block at={[k * (GATE.w / 2 + 4.6), 0, GATE.z + 1.5]} size={[0.72, 16, 0.72]} />
            <Block at={[k * 12.4, 0, -2.8]} size={[0.9, 1.7, 3]} />
          </group>
        ))}
        <Block at={[0, COURT + GATE.h, GATE.z]} size={[GATE.w, 9, 1.6]} />
        {PILLARS.map(([x, z]) => <Block key={`${x},${z}`} at={[x, 0, z]} size={[0.72, 16, 0.72]} />)}
        {/* Nobody can reach the houses or get behind the porch, but the camera can. */}
        {HOUSES.map(({ x, z, w, d, h }) => <Block key={`${x},${z}`} at={[x, 0, z]} size={[w, h, d]} />)}
        {[-1, 1].map((k) => <Block key={`porch${k}`} at={[k * 19.3, 0, -18.5]} size={[0.6, 16, 18]} />)}
        {!risen && <Solid at={[[...MAN, COURT]]} />}
      </Arena>
      <Walker beat={beat} gesture={story.acting !== null ? (step === 'tell' ? 'talk' : 'bless') : step === 'rise' ? 'bless' : isPast(story, 'tell') ? 'praise' : undefined} />

      <Mate look={DISCIPLES[0]!.look} at={peterWay[0]!} route={peterWay} upTo={going ? 5 : met && verse !== 'ninthHour' ? 3 : 0} pace={4} height={height} face={met && !risen ? [...MAN] : undefined} rest={step === 'stand' || step === 'rise' || verse === 'getUp' || verse === 'lookAtUs' ? 'reach' : 'idle'} />
      {/* One and the same person from sitting to leaping: somebody mounted with a way to go is put at the end of it. */}
      <Mate name="healed" look={HEALED_MAN} at={[...MAN, COURT]} route={healedWay} upTo={going ? 2 : 0} pace={3.4} height={height} face={going ? undefined : ASIDE} rest={going ? 'praise' : clip} leaping={going} />
      <Crowd looks={TOWNSFOLK} members={plaza} />
      <Crowd looks={TOWNSFOLK} members={groups} glad={(g) => told.includes(g)} />
      <Strollers paths={WALKS} each={4} seed={6} />
      {step === 'rise' && <Effect kind="embers" position={[MAN[0], COURT + 1.2, MAN[1]]} />}
      {risen && !entered && <Effect kind="joy" position={[MAN[0], COURT + 0.4, MAN[1]]} />}
      {spot && <Effect key={last} kind="joy" position={[spot[0], COURT + 0.6, spot[1]]} />}

      <Props name="bowl" at={[[MAN[0] - 0.75, MAN[1] + 0.35, 1, 0, COURT]]} />
      <Props name="amphora" at={[[-16, 2, 1.1], [16.4, 2.4, 1.1, 1]]} />
      <Props name="hamper" at={[[-10.4, 8, 1], [10.6, 12.2, 1, 1]]} />
      <Plants name="palm" at={[[-15.5, -1.4, 0.95], [15.5, -1.2, 0.95, 2], [-17, 14.5, 0.9, 1], [17, 15, 0.9, 3]]} />
      <Plants name="cypress" at={[[-24, -2, 1.3], [24, -2, 1.3], [-27, 28, 1.3], [27, 28, 1.2]]} />
      <Markers />
    </ParticleField>
  );
}

/** The low triangle over the gate. */
const gable = (w: number, h: number, d: number) => new ExtrudeGeometry(new Outline([new Vector2(-w / 2, 0), new Vector2(w / 2, 0), new Vector2(0, h)]), { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2);
