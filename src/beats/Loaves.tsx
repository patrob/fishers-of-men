// Beat 3: the five loaves and two fish (John 6:5-14). Peter's basket never runs out.
import { useMemo } from 'react';
import type { BeatDef, Spot3 } from '../data/beats';
import { DISCIPLES, JESUS_LOOK, TOWNSFOLK } from '../data/disciples';
import { speakerOf } from '../data/scripture';
import { isPast, stepOf } from '../game/machine';
import { useStory } from '../game/store';
import { hillHeight, terrain } from '../scene/buildings';
import { CameraRig } from '../scene/CameraRig';
import { Markers } from '../scene/Marker';
import { Mood } from '../scene/Mood';
import { Arena, Solid, Walker } from '../scene/Movers';
import { Effect, ParticleField } from '../scene/Particles';
import { Crowd, type Member } from '../scene/people/Crowd';
import { Person } from '../scene/people/Person';
import { Plants, Props, type Spot } from '../scene/Props';
import { seeded, useDisposable } from '../scene/shape';
import { Basket, Small } from '../scene/Small';
import { surface } from '../scene/surfaces';
import { Water } from '../scene/Water';

const height = hillHeight(19, 15, 52);

/** People sit in a ring around the spot, leaving a gap on the side that faces Jesus. */
function ring([x, z]: Spot3, group: number, random: () => number): Member[] {
  const gap = Math.atan2(1 - z, -x);
  return Array.from({ length: 15 }, (_, i): Member => {
    const row = i < 6 ? 0 : 1;
    const t = row === 0 ? (i + 0.5) / 6 : (i - 5.5) / 9;
    const a = gap + Math.PI * 0.28 + t * Math.PI * 1.44;
    const r = (row === 0 ? 1.9 : 3.05) + random() * 0.2;
    const px = x + Math.cos(a) * r;
    const pz = z + Math.sin(a) * r;
    return { x: px, z: pz, y: 0, heading: Math.atan2(x - px, z - pz), look: Math.floor(random() * TOWNSFOLK.length), pose: 'sit', group };
  });
}

function hillside(random: () => number): Member[] {
  const out: Member[] = [];
  while (out.length < 300) {
    const x = (random() - 0.5) * 84;
    const z = 20 - random() * 62;
    if (Math.hypot(x, z) < 19.5) continue;
    out.push({ x, z, y: height(x, z), heading: Math.atan2(-x, -4 - z) + (random() - 0.5) * 0.4, look: Math.floor(random() * TOWNSFOLK.length), pose: random() < 0.2 ? 'stand' : 'sit', group: 99 });
  }
  return out;
}

const scatter = (seed: number, n: number, scale: number, wide = 46): Spot[] => {
  const random = seeded(seed);
  return Array.from({ length: n }, (): Spot => {
    const x = (random() - 0.5) * wide;
    const z = (random() - 0.5) * wide;
    return [x, z, scale * (0.7 + random() * 0.6), random() * 6, height(x, z)];
  });
};
const hill = (x: number, z: number, s = 1, r = 0): Spot => [x, z, s, r, height(x, z) - 0.1];

export default function Loaves({ beat }: { beat: BeatDef }) {
  const story = useStory();
  const step = stepOf(story)?.id;
  const verse = story.verses[0];
  const serve = beat.steps.find((s) => s.id === 'serve')!;
  const gather = beat.steps.find((s) => s.id === 'gather')!;
  const served = isPast(story, 'serve') ? serve.targets.map((_, i) => i) : step === 'serve' ? story.done : [];
  const gathered = isPast(story, 'gather') ? gather.targets.map((_, i) => i) : step === 'gather' ? story.done : [];

  const ground = useDisposable(() => terrain({ w: 210, d: 210, at: [0, 0], step: 2, height, color: (x, _y, z) => (Math.sin(x * 0.23) * Math.cos(z * 0.19) > 0.25 ? '#dfe3a8' : '#c5d492') }, 7), []);
  const earth = useDisposable(() => terrain({ w: 60, d: 60, at: [0, 2], step: 1.3, height: (x, z) => height(x, z) - 0.06 + Math.max(0, Math.sin(x * 0.42 + 1) * Math.cos(z * 0.37) - 0.45) * 0.14, color: () => '#e9dcae' }, 4.5), []);
  const { groups, far } = useMemo(() => {
    const random = seeded(21);
    return { groups: serve.targets.map((t, i) => ring(t, i, random)), far: hillside(random) };
  }, [serve]);
  const near = useMemo(() => groups.flat(), [groups]);
  const greens = useMemo(() => ({ tuft: scatter(5, 1500, 0.72, 58), flowers: scatter(6, 420, 0.9, 50) }), []);

  const bread: Spot[] = served.flatMap((g) => groups[g]!.map((m): Spot => [m.x + Math.sin(m.heading) * 0.52, m.z + Math.cos(m.heading) * 0.52, 0.7, m.heading, 0.03]));
  const fish = bread.filter((_, i) => i % 3 === 0).map(([x, z, , heading = 0]): Spot => [x + Math.cos(heading) * 0.24, z - Math.sin(heading) * 0.24, 0.9, heading + 1.2, 0.01]);
  const last = story.done.at(-1);
  const lastSpot = last === undefined ? undefined : stepOf(story)?.targets[last];

  return (
    <ParticleField>
      <Mood name={step === 'gather' || isPast(story, 'gather') ? 'golden' : 'day'} />
      <CameraRig focus={[0, 0, -3.8]} />
      <mesh geometry={ground} material={surface('grass')} receiveShadow />
      <mesh geometry={earth} material={surface('dirt')} receiveShadow />
      <Water position={[0, -4, 150]} size={[420, 130]} color="#1d5560" />
      <Arena bounds={beat.bounds}><Solid at={[[0, -3.8], [-2.5, -4.2], [2.6, -4.3], [1.25, -3.1]]} /></Arena>
      <Walker beat={beat} gesture={story.acting !== null ? (step === 'serve' ? 'pickup' : 'reach') : step === 'serve' ? 'carry' : undefined} carrying={step === 'serve' ? <Basket position={[0, 0.92, 0.42]} /> : undefined} />

      <Person name="jesus" look={JESUS_LOOK} position={[0, 0, -3.8]} clip={step === 'take' || verse === 'thanks' || speakerOf(verse) === 'jesus' ? 'bless' : 'idle'} />
      <Person look={DISCIPLES[1]!.look} position={[-2.5, 0, -4.2]} rotationY={0.5} clip={speakerOf(verse) === 'andrew' ? 'talk' : 'folded'} />
      <Person look={DISCIPLES[4]!.look} position={[2.6, 0, -4.3]} rotationY={-0.5} />
      <Person look={TOWNSFOLK[5]!} position={[1.25, 0, -3.1]} rotationY={-0.5} clip="hold" />
      {step === 'take' && <Basket position={[0, 0, -2.6]} />}
      {step === 'take' && <Small name="fish" at={[[-0.55, -2.5, 1.3, 0.4], [-0.7, -2.75, 1.3, 0.9]]} />}
      {gathered.flatMap((g) => [0, 1, 2].map((k) => <Basket key={`${g}-${k}`} position={[-4.1 + (g * 3 + k) * 0.745, 0, -5.4]} />))}
      {step === 'gather' && gather.targets.map(([x, z], g) => !gathered.includes(g) && [0, 1, 2].map((k) => <Basket key={`${g}-${k}`} full={k !== 0} position={[x + Math.cos(k * 2.1) * 0.5, 0, z + Math.sin(k * 2.1) * 0.5]} />))}

      <Crowd looks={TOWNSFOLK} members={near} glad={(g) => served.includes(g)} />
      <Crowd looks={TOWNSFOLK} members={far} distant />
      {bread.length > 0 && <Small name="loaf" at={bread} shadow={false} />}
      {fish.length > 0 && <Small name="fish" at={fish} shadow={false} />}
      {lastSpot && <Effect key={`${step}-${last}`} kind="joy" position={[lastSpot[0], 0.5, lastSpot[1]]} />}

      <Plants name="grass" at={greens.tuft} shadow={false} />
      <Small name="flower" at={greens.flowers} shadow={false} />
      <Plants name="olive" at={[hill(-21, -10, 1.3), hill(21, -9, 1.4, 2), hill(-26, -20, 1.5, 1), hill(27, -21, 1.4, 3), hill(5, -33, 1.5), hill(-12, -35, 1.4), hill(-24, 9, 1.3, 2), hill(25, 12, 1.4, 1), hill(38, -4, 1.5, 2), hill(-39, -2, 1.5)]} />
      <Plants name="cypress" at={[hill(-31, -28, 1.1), hill(-29, -30, 1.25), hill(32, -29, 1.2), hill(17, -38, 1.25), hill(34, -27, 1)]} />
      <Plants name="bush" at={scatter(14, 40, 1.1, 110).filter(([x, z]) => Math.hypot(x, z) > 20)} />
      <Props name="rock" at={[hill(23, -14, 1.5, 1), hill(-21, -14, 1.3, 2), hill(-16.5, -7.5, 0.7), hill(15.6, -7, 0.6, 1), hill(15.5, 13.6, 0.55, 2), hill(-16, 13, 0.65)]} />
      <Markers />
    </ParticleField>
  );
}
