// Beats 1 and 2: the Sea of Galilee, by night and then by morning (Luke 5:1-11).
import { useFrame } from '@react-three/fiber';
import { useEffect, useRef, useState } from 'react';
import { DoubleSide, MeshStandardMaterial, SphereGeometry, type InstancedMesh, type Mesh, Object3D } from 'three';
import type { BeatDef } from '../data/beats';
import { DISCIPLES, JESUS_LOOK, TOWNSFOLK } from '../data/disciples';
import { speakerOf } from '../data/scripture';
import { isPast, stepOf } from '../game/machine';
import { clock, player } from '../game/runtime';
import { useStory } from '../game/store';
import { CameraRig } from '../scene/CameraRig';
import { Markers } from '../scene/Marker';
import { Mood, type MoodName } from '../scene/Mood';
import { Boat } from '../scene/Movers';
import { Effect, ParticleField } from '../scene/Particles';
import { Crowd, type Member } from '../scene/people/Crowd';
import { Person } from '../scene/people/Person';
import type { Spot } from '../scene/Props';
import { seeded, useDisposable } from '../scene/shape';
import { SHORE_Z, Shore, shoreHeight } from '../scene/Shore';
import { Small } from '../scene/Small';
import { Water } from '../scene/Water';

const ANDREW = DISCIPLES[1]!.look;
/** The thrown net: opens in the air, lands, sinks, and is drawn back. */
function Net({ holding }: { holding: boolean }) {
  const ref = useRef<Mesh>(null);
  const geometry = useDisposable(() => new SphereGeometry(1.5, 30, 12, 0, Math.PI * 2, 0, Math.PI / 2), []);
  const material = useDisposable(() => new MeshStandardMaterial({ color: '#d9c8a2', wireframe: true, transparent: true, opacity: 0.8, side: DoubleSide }), []);
  const story = useStory();
  const [splash, setSplash] = useState(0);
  const wet = useRef(false);
  useFrame(({ clock: c }) => {
    const mesh = ref.current;
    if (!mesh) return;
    const a = clock.action;
    const casting = story.acting !== null;
    mesh.visible = casting || holding;
    // Over the side the fishers face: the boat's left.
    const [sx, sz] = [Math.cos(player.heading), -Math.sin(player.heading)];
    if (casting) {
      const fly = Math.min(1, Math.max(0, (a - 0.16) / 0.24));
      const sink = Math.max(0, Math.min(1, (a - 0.44) / 0.24));
      const home = holding ? 0 : Math.max(0, (a - 0.74) / 0.26);
      const open = Math.max(0.1, fly) * (1 - home * 0.75);
      const out = 0.9 + 2.9 * fly * (1 - home * 0.75);
      mesh.position.set(player.x + sx * out, 1.5 + Math.sin(fly * Math.PI) * 1.5 - fly * 1.4 - sink * 0.7 + home * 1.2, player.z + sz * out);
      mesh.scale.set(open * 1.25, open * (1 - fly * 0.55), open * 1.25);
      mesh.rotation.y = fly * 2.4;
      if (fly >= 1 && !wet.current) {
        wet.current = true;
        setSplash((n) => n + 1);
      }
    } else {
      wet.current = false;
      const t = c.elapsedTime;
      mesh.position.set(player.x + sx * 2.5, -0.12 + Math.sin(t * 7) * 0.05, player.z + sz * 2.5);
      mesh.scale.set(1.05 + Math.sin(t * 9) * 0.05, 0.5, 1.05 + Math.cos(t * 8) * 0.05);
    }
  });
  return (
    <>
      <mesh ref={ref} geometry={geometry} material={material} visible={false} />
      {splash > 0 && <Effect key={splash} kind="splash" position={[player.x + Math.cos(player.heading) * 3.6, 0.1, player.z - Math.sin(player.heading) * 3.6]} />}
    </>
  );
}

const LEAPERS = 18;
const dummy = new Object3D();
const START: readonly Spot[] = Array.from({ length: LEAPERS }, (): Spot => [0, -400]);

/** Silver fish leaping around the full net. */
function LeapingFish() {
  const group = useRef<{ children: unknown[] }>(null);
  useFrame(({ clock: c }) => {
    const mesh = group.current?.children[0] as InstancedMesh | undefined;
    if (!mesh) return;
    const [sx, sz] = [Math.cos(player.heading) * 2.5, -Math.sin(player.heading) * 2.5];
    for (let i = 0; i < LEAPERS; i++) {
      const t = (c.elapsedTime * 0.95 + i * 0.37) % 1;
      const a = i * 2.4 + Math.floor(c.elapsedTime * 0.95 + i * 0.37) * 1.3;
      const r = 0.4 + (i % 4) * 0.28;
      dummy.position.set(player.x + sx + Math.cos(a) * (r + t * 0.5), Math.sin(t * Math.PI) * (0.7 + (i % 3) * 0.3) - 0.25, player.z + sz + Math.sin(a) * (r + t * 0.5));
      dummy.rotation.set(0, -a, (Math.PI / 2) * (0.9 - t * 1.8));
      dummy.scale.setScalar(1.25);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.frustumCulled = false;
    mesh.instanceMatrix.needsUpdate = true;
  });
  return <group ref={group as never}><Small name="fish" at={START} /></group>;
}

const HEAP: readonly Spot[] = (() => {
  const random = seeded(12);
  return Array.from({ length: 160 }, (_, i): Spot => {
    const layer = Math.floor(i / 54);
    return [(random() - 0.5) * (1.5 - layer * 0.3), -0.35 + (random() - 0.5) * (2.1 - layer * 0.5), 1.1, random() * 6.3, 0.24 + layer * 0.09 + random() * 0.07];
  });
})();

const LISTENERS: readonly Member[] = (() => {
  const random = seeded(8);
  return Array.from({ length: 46 }, (_, i): Member => {
    const side = i % 2 === 0 ? -1 : 1;
    const x = side * (1.9 + random() * 6.4);
    const z = -20.2 - random() * 4.2;
    return { x, z, y: shoreHeight(x, z), heading: Math.atan2(-x, -19.2 - z), look: Math.floor(random() * TOWNSFOLK.length), pose: i % 3 === 0 ? 'sit' : 'stand' };
  });
})();

export default function Lake({ beat }: { beat: BeatDef }) {
  const story = useStory();
  const step = stepOf(story)?.id;
  const night = beat.id === 'night';
  const rising = night && (step === 'dawn' || step === undefined);
  const mood: MoodName = night ? (rising ? 'dawn' : 'night') : 'morning';
  const hauling = step === 'haul';
  const fish = night ? 0 : hauling ? story.done.length * 20 : isPast(story, 'haul') ? HEAP.length : 0;
  const casting = story.acting !== null;
  const y = shoreHeight(0, -19.2);
  useEffect(() => void (clock.action = 0), [beat]);
  const speaker = speakerOf(story.verses[0]);
  return (
    <ParticleField>
      <Mood name={mood} />
      <CameraRig boat focus={night ? undefined : [0, y, -19.2]} />
      <Water position={[0, -0.05, 6]} size={[260, 150]} color={night && !rising ? '#0c2436' : '#14434c'} sheen={night && !rising ? 0.55 : 1.5} shore={SHORE_Z} />
      <Shore />
      <Boat beat={beat} mate={ANDREW} gesture={casting ? 'throw' : hauling ? 'pull' : undefined} load={fish / HEAP.length}>
        {fish > 0 && <Small name="fish" at={HEAP.slice(0, fish)} />}
      </Boat>
      <Net holding={hauling || step === 'letDown'} />
      {hauling && <LeapingFish />}
      {hauling && story.done.length > 0 && <Effect key={story.done.length} kind="splash" position={[player.x + Math.cos(player.heading) * 2.5, 0.1, player.z - Math.sin(player.heading) * 2.5]} />}
      {!night && (
        <>
          <Person name="jesus" look={JESUS_LOOK} position={[0, y, -19.2]} clip={speaker === 'jesus' ? 'bless' : step === 'hear' ? 'talk' : 'idle'} />
          <Crowd looks={TOWNSFOLK} members={LISTENERS} />
        </>
      )}
      <Markers y={0.16} />
    </ParticleField>
  );
}
