// Beat 3: the five loaves and two fish (John 6:5-14). Peter's basket never runs out.
import { useMemo } from 'react';
import type { BeatDef, Vec2 } from '../data/beats';
import { DISCIPLES, JESUS_LOOK, TOWNSFOLK } from '../data/disciples';
import { speakerOf } from '../data/scripture';
import { isPast, stepOf } from '../game/machine';
import { useStory } from '../game/store';
import { Crowd, type Member } from '../scene/Crowd';
import { FollowCamera } from '../scene/Director';
import { Markers } from '../scene/Marker';
import { Mood } from '../scene/Mood';
import { Arena, Solid, Walker } from '../scene/Movers';
import { Effect, ParticleField } from '../scene/Particles';
import { Person } from '../scene/Person';
import { Props, type Spot } from '../scene/Props';
import { basketGeometry, hillHeight, terrain } from '../scene/buildings';
import { paint, seeded, useDisposable } from '../scene/shape';

const height = hillHeight(18, 15);
const BREAD = '#d79b52';

/** People sit in a ring around the spot, leaving a gap on the side that faces Jesus. */
function ring([x, z]: Vec2, group: number, random: () => number): Member[] {
  const gap = Math.atan2(1 - z, -x);
  return Array.from({ length: 15 }, (_, i): Member => {
    const row = i < 6 ? 0 : 1;
    const t = row === 0 ? (i + 0.5) / 6 : (i - 5.5) / 9;
    const a = gap + Math.PI * 0.28 + t * Math.PI * 1.44;
    const r = (row === 0 ? 1.85 : 2.95) + random() * 0.2;
    const px = x + Math.cos(a) * r;
    const pz = z + Math.sin(a) * r;
    return { x: px, z: pz, heading: Math.atan2(x - px, z - pz), look: Math.floor(random() * TOWNSFOLK.length), pose: 'sit', group };
  });
}

function hillside(random: () => number): Member[] {
  const out: Member[] = [];
  while (out.length < 190) {
    const x = (random() - 0.5) * 66;
    const z = -12 - random() * 24;
    if (Math.hypot(x, z) < 17) continue;
    out.push({ x, z, y: height(x, z), heading: Math.atan2(-x, -4 - z) + (random() - 0.5) * 0.4, look: Math.floor(random() * TOWNSFOLK.length), pose: 'sit', group: 99 });
  }
  return out;
}

const scatter = (seed: number, n: number, scale: number): Spot[] => {
  const random = seeded(seed);
  return Array.from({ length: n }, (): Spot => {
    const x = (random() - 0.5) * 46;
    const z = -14 + random() * 32;
    return [x, z, scale * (0.8 + random() * 0.5), random() * 6, height(x, z)];
  });
};
const hill = (x: number, z: number, s: number, r = 0): Spot => [x, z, s, r, height(x, z) - 0.1];

export default function Loaves({ beat }: { beat: BeatDef }) {
  const story = useStory();
  const step = stepOf(story)?.id;
  const verse = story.verses[0];
  const serve = beat.steps.find((s) => s.id === 'serve')!;
  const gather = beat.steps.find((s) => s.id === 'gather')!;
  const served = isPast(story, 'serve') ? serve.targets.map((_, i) => i) : step === 'serve' ? story.done : [];
  const gathered = isPast(story, 'gather') ? gather.targets.map((_, i) => i) : step === 'gather' ? story.done : [];

  const ground = useDisposable(() => terrain({ w: 130, d: 96, at: [0, -14], height, low: '#8fb058', high: '#c0b56e', top: 15 }), []);
  const { groups, far } = useMemo(() => {
    const random = seeded(21);
    return { groups: serve.targets.map((t, i) => ring(t, i, random)), far: hillside(random) };
  }, [serve]);
  const near = useMemo(() => groups.flat(), [groups]);
  const greens = useMemo(() => ({ tuft: scatter(5, 120, 0.8), red: scatter(6, 34, 1.6), yellow: scatter(7, 40, 1.9), purple: scatter(9, 26, 1.6) }), []);
  const basket = useDisposable(() => basketGeometry(), []);
  const full = useDisposable(() => basketGeometry(BREAD), []);

  const bread: Spot[] = served.flatMap((g) => groups[g]!.map((m): Spot => [m.x + Math.sin(m.heading) * 0.42, m.z + Math.cos(m.heading) * 0.42, 0.5, m.heading, 0.36]));
  const fish = bread.filter((_, i) => i % 3 === 0).map(([x, z, , heading = 0]): Spot => [x + Math.cos(heading) * 0.2, z - Math.sin(heading) * 0.2, 1.1, heading + 1.2, 0.4]);
  const carrying = step === 'serve';
  const last = story.done.at(-1);
  const lastSpot = last === undefined ? undefined : stepOf(story)?.targets[last];

  return (
    <ParticleField>
      <Mood name="day" />
      <FollowCamera height={8.4} back={10.5} />
      <mesh geometry={ground} material={paint} receiveShadow />
      <Arena bounds={beat.bounds}><Solid at={[[0, -3.8], [-2.5, -4.2], [2.6, -4.3], [1.25, -3.1]]} /></Arena>
      <Walker beat={beat} gesture={carrying ? 'carry' : 'rest'}>
        {carrying && <mesh geometry={full} material={paint} position={[0, 0.92, 0.44]} castShadow />}
      </Walker>

      <Person name="jesus" look={JESUS_LOOK} position={[0, 0, -3.8]} gesture={step === 'take' || verse === 'thanks' || speakerOf(verse) === 'jesus' ? 'bless' : 'rest'} />
      <Person look={DISCIPLES[1]!.look} position={[-2.5, 0, -4.2]} rotationY={0.5} />
      <Person look={DISCIPLES[4]!.look} position={[2.6, 0, -4.3]} rotationY={-0.5} />
      <Person look={TOWNSFOLK[5]!} position={[1.25, 0, -3.1]} rotationY={-0.5} gesture="carry" />
      {step === 'take' && <mesh geometry={full} material={paint} position={[0, 0, -2.6]} castShadow />}
      {step === 'take' && <Props name="fishLarge" at={[[-0.55, -2.5, 2, 0.4, 0.05], [-0.7, -2.75, 2, 0.9, 0.05]]} />}
      {gathered.flatMap((g) => [0, 1, 2].map((k) => (
        <mesh key={`${g}-${k}`} geometry={full} material={paint} position={[-4.1 + (g * 3 + k) * 0.745, 0, -5.4]} castShadow />
      )))}
      {step === 'gather' && gather.targets.map(([x, z], g) => !gathered.includes(g) && [0, 1, 2].map((k) => (
        <mesh key={`${g}-${k}`} geometry={k === 0 ? basket : full} material={paint} position={[x + Math.cos(k * 2.1) * 0.5, 0, z + Math.sin(k * 2.1) * 0.5]} castShadow />
      )))}

      <Crowd looks={TOWNSFOLK} members={near} glad={(g) => served.includes(g)} />
      <Crowd looks={TOWNSFOLK} members={far} distant />
      {bread.length > 0 && <Props name="loaf" at={bread} shadow={false} />}
      {fish.length > 0 && <Props name="fishLarge" at={fish} shadow={false} />}
      {lastSpot && <Effect key={`${step}-${last}`} kind="joy" position={[lastSpot[0], 0.5, lastSpot[1]]} />}

      <Props name="grassTuft" at={greens.tuft} shadow={false} />
      <Props name="flowerRed" at={greens.red} shadow={false} />
      <Props name="flowerYellow" at={greens.yellow} shadow={false} />
      <Props name="flowerPurple" at={greens.purple} shadow={false} />
      <Props name="olive" at={[hill(-19, -9, 3.6), hill(20, -8, 4, 2), hill(-25, -19, 4.2, 1), hill(26, -20, 4, 3), hill(5, -32, 4.4), hill(-12, -33, 4)]} />
      <Props name="cypress" at={[hill(-31, -28, 1.6), hill(-29, -30, 1.9), hill(32, -29, 1.8), hill(17, -38, 1.9)]} />
      <Props name="rockB" at={[hill(23, -14, 0.5, 1), hill(-21, -14, 0.45, 2)]} />
      <Props name="stone" at={[hill(-14, -7, 3), hill(15, -6.5, 2.6, 1), hill(13.5, 13, 2.2, 2), hill(-14, 12, 2.6)]} />
      <Markers />
    </ParticleField>
  );
}
