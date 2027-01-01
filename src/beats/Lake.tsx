// Beats 1 and 2: the Sea of Galilee, by night and then by morning (Luke 5:1-11).
import { useFrame } from '@react-three/fiber';
import { useEffect, useRef, useState } from 'react';
import { MeshBasicMaterial, Object3D, SphereGeometry, type InstancedMesh, type Mesh } from 'three';
import type { BeatDef } from '../data/beats';
import { DISCIPLES, JESUS_LOOK, TOWNSFOLK } from '../data/disciples';
import { speakerOf } from '../data/scripture';
import { isPast, stepOf } from '../game/machine';
import { clock, player } from '../game/runtime';
import { useStory } from '../game/store';
import { Crowd, type Member } from '../scene/Crowd';
import { FollowCamera } from '../scene/Director';
import { Markers } from '../scene/Marker';
import { Mood, type MoodName } from '../scene/Mood';
import { Boat } from '../scene/Movers';
import { Effect, ParticleField } from '../scene/Particles';
import { Person } from '../scene/Person';
import { Props, useProp, type Spot } from '../scene/Props';
import { addHouses, terrain } from '../scene/buildings';
import { Shape, paint, seeded, useDisposable } from '../scene/shape';
import { Water } from '../scene/Water';

const ANDREW = DISCIPLES[1]!.look;
const SHORE_Z = -17.5;

function shoreHeight(x: number, z: number): number {
  const inland = SHORE_Z + Math.sin(x * 0.21) * 1.1 - Math.abs(x) * 0.03 - z;
  if (inland < 0) return Math.max(-1.6, inland * 0.35 - 0.05);
  const beach = Math.min(0.5, inland * 0.24);
  const hill = Math.max(0, inland - 7) / 30;
  return beach + Math.min(1, hill) ** 1.2 * (11 + 4 * Math.sin(x * 0.09 + 0.7) + 2 * Math.sin(x * 0.23));
}

function Shore({ houses }: { houses: boolean }) {
  const ground = useDisposable(() => terrain({ w: 150, d: 54, at: [0, -42], height: shoreHeight, low: '#8ea65a', high: '#b9a873', top: 11, edge: '#e3cd9c', edgeBelow: 0.47 }), []);
  const village = useDisposable(() => addHouses(new Shape(), ([[9, -27, 4, 3.4, 2.5], [13.6, -28.5, 3.6, 3.4, 3.3], [18, -26.5, 4.4, 3.6, 2.4], [11, -32.5, 4, 3.4, 3], [16.5, -33, 4.4, 3.6, 2.8], [22.5, -30, 3.8, 3.4, 3.1], [-17, -27, 4, 3.4, 2.5], [-21.5, -29.5, 3.8, 3.4, 3.1], [-15, -32.5, 4.2, 3.4, 2.7]] as const)
    .map(([x, z, w, d, h]) => ({ x, z, w, d, h: h + 0.6, y: shoreHeight(x, z) - 0.6 })), 4).build(), []);
  const at = (x: number, z: number, s: number, r = 0): Spot => [x, z, s, r, shoreHeight(x, z) - 0.05];
  return (
    <>
      <mesh geometry={ground} material={paint} receiveShadow />
      {houses && <mesh geometry={village} material={paint} castShadow receiveShadow />}
      <Props name="palm" at={[at(-8.5, -22, 1.15), at(6.4, -23, 1, 2), at(25, -24, 1.2, 1), at(-25, -23, 1.05, 4)]} />
      <Props name="palmBend" at={[at(-10.5, -23.5, 1.1, 2.4), at(20, -21.5, 1, 0.5)]} />
      <Props name="rockA" at={[at(-13.5, -19.5, 0.5, 1), at(28, -20, 0.9)]} />
      <Props name="rockC" at={[at(12, -19.8, 0.5, 2), at(-20, -19.6, 0.7, 1), at(-6.5, -19.3, 0.28, 3)]} />
      <Props name="olive" at={[at(-4, -31, 3), at(2, -33, 3.4, 2), at(-9, -34, 3, 1), at(26, -33, 3.2)]} />
      <Props name="bush" at={[at(-3, -26, 3), at(4, -27.5, 3.4, 1), at(-12, -28, 3, 2), at(6, -30, 3)]} shadow={false} />
      <Props name="boat" at={[at(6.6, -18.6, 1.5, 0.9)]} />
    </>
  );
}

/** The thrown net: opens in the air, lands, sinks, and is drawn back. */
function Net({ holding }: { holding: boolean }) {
  const ref = useRef<Mesh>(null);
  const geometry = useDisposable(() => new SphereGeometry(1.5, 14, 5, 0, Math.PI * 2, 0, Math.PI / 2), []);
  const material = useDisposable(() => new MeshBasicMaterial({ color: '#efe3c4', wireframe: true, transparent: true, opacity: 0.85 }), []);
  const story = useStory();
  const [splash, setSplash] = useState(0);
  const wet = useRef(false);
  useFrame(({ clock: c }) => {
    const mesh = ref.current;
    if (!mesh) return;
    const a = clock.action;
    const casting = story.acting !== null;
    mesh.visible = casting || holding;
    if (casting) {
      const fly = Math.min(1, a / 0.3);
      const sink = Math.max(0, Math.min(1, (a - 0.34) / 0.3));
      const home = holding ? 0 : Math.max(0, (a - 0.72) / 0.28);
      const open = Math.max(0.15, fly) * (1 - home * 0.75);
      mesh.position.set(player.x + 2.9 * fly * (1 - home * 0.75), 1.6 + Math.sin(fly * Math.PI) * 1.7 - fly * 1.5 - sink * 0.75 + home * 1.3, player.z + 1 * fly);
      mesh.scale.set(open * 1.25, open * (1 - fly * 0.55), open * 1.25);
      mesh.rotation.y = fly * 2.4;
      if (fly >= 1 && !wet.current) {
        wet.current = true;
        setSplash((n) => n + 1);
      }
    } else {
      wet.current = false;
      const t = c.elapsedTime;
      mesh.position.set(player.x + 2.7, -0.15 + Math.sin(t * 7) * 0.06, player.z + 0.8);
      mesh.scale.set(1.1 + Math.sin(t * 9) * 0.05, 0.55, 1.1 + Math.cos(t * 8) * 0.05);
    }
  });
  return (
    <>
      <mesh ref={ref} geometry={geometry} material={material} visible={false} />
      {splash > 0 && <Effect key={splash} kind="splash" position={[player.x + 2.9, 0.1, player.z + 1]} />}
    </>
  );
}

const LEAPERS = 16;
const dummy = new Object3D();

/** Silver fish leaping around the full net. */
function LeapingFish() {
  const geometry = useProp('fishLarge');
  const ref = useRef<InstancedMesh>(null);
  useFrame(({ clock: c }) => {
    const mesh = ref.current;
    if (!mesh) return;
    for (let i = 0; i < LEAPERS; i++) {
      const t = (c.elapsedTime * 0.95 + i * 0.37) % 1;
      const a = i * 2.4 + Math.floor(c.elapsedTime * 0.95 + i * 0.37) * 1.3;
      const r = 0.5 + (i % 4) * 0.33;
      dummy.position.set(player.x + 2.7 + Math.cos(a) * (r + t * 0.5), Math.sin(t * Math.PI) * (1 + (i % 3) * 0.4) - 0.25, player.z + 0.8 + Math.sin(a) * (r + t * 0.5));
      dummy.rotation.set(0, -a, Math.PI / 2 * (0.9 - t * 1.8));
      dummy.scale.setScalar(3);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[geometry, paint, LEAPERS]} frustumCulled={false} castShadow />;
}

const HEAP: readonly Spot[] = (() => {
  const random = seeded(12);
  return Array.from({ length: 72 }, (_, i): Spot => {
    const layer = Math.floor(i / 24);
    return [(random() - 0.5) * (1.3 - layer * 0.25), (random() - 0.5) * (3 - layer * 0.6), 2.3, random() * 6.3, 0.42 + layer * 0.16 + random() * 0.08];
  });
})();

const LISTENERS: readonly Member[] = (() => {
  const random = seeded(8);
  return Array.from({ length: 34 }, (_, i): Member => {
    const side = i % 2 === 0 ? -1 : 1;
    const x = side * (2.1 + random() * 5.2);
    const z = -19.6 - random() * 3.6;
    return { x, z, y: shoreHeight(x, z), heading: -side * 0.5 + (random() - 0.5) * 0.5, look: Math.floor(random() * TOWNSFOLK.length), pose: i % 3 === 0 ? 'sit' : 'stand' };
  });
})();

export default function Lake({ beat }: { beat: BeatDef }) {
  const story = useStory();
  const step = stepOf(story)?.id;
  const night = beat.id === 'night';
  const rising = night && (step === 'dawn' || step === undefined);
  const mood: MoodName = night ? (rising ? 'dawn' : 'night') : 'morning';
  const hauling = step === 'haul';
  const fish = night ? 0 : hauling ? story.done.length * 9 : isPast(story, 'haul') ? HEAP.length : 0;
  const casting = story.acting !== null;
  const y = shoreHeight(0, -19.4);
  useEffect(() => void (clock.action = 0), [beat]);
  return (
    <ParticleField>
      <Mood name={mood} />
      <FollowCamera height={7} back={11} ahead={6.5} />
      <Water tone={night && !rising ? 'night' : 'day'} position={[0, -0.05, -6]} />
      <Shore houses />
      <Boat beat={beat} gesture={casting || hauling ? 'pull' : 'rest'} load={fish / HEAP.length}>
        <Person look={ANDREW} position={[0, 0.5, -0.9]} rotationY={0.5} gesture={casting || hauling ? 'pull' : 'rest'} />
        {fish > 0 && <Props name="fishLarge" at={HEAP.slice(0, fish)} />}
      </Boat>
      <Net holding={hauling || step === 'letDown'} />
      {hauling && <LeapingFish />}
      {hauling && story.done.length > 0 && <Effect key={story.done.length} kind="splash" position={[player.x + 2.7, 0.1, player.z + 0.8]} />}
      {!night && (
        <>
          <Person name="jesus" look={JESUS_LOOK} position={[0, y, -19.4]} gesture={speakerOf(story.verses[0]) === 'jesus' ? 'bless' : 'rest'} />
          <Crowd looks={TOWNSFOLK} members={LISTENERS} />
        </>
      )}
      <Markers y={0.22} />
    </ParticleField>
  );
}
