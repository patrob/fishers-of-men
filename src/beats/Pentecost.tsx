// Beat 4: Pentecost in Jerusalem (Acts 2).
import { useFrame } from '@react-three/fiber';
import { CuboidCollider, CylinderCollider } from '@react-three/rapier';
import { useMemo, useRef } from 'react';
import { ConeGeometry, LatheGeometry, MeshBasicMaterial, Object3D, Vector2, type InstancedMesh } from 'three';
import type { BeatDef } from '../data/beats';
import { DISCIPLES, NATIONS, TOWNSFOLK, type Look } from '../data/disciples';
import { isPast, stepOf } from '../game/machine';
import { clock, player } from '../game/runtime';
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
import { Shape, paint, seeded } from '../scene/shape';

const ROOM = { x: 0, z: -9, w: 12, d: 7 };
const MATTHIAS: Look = { robe: '#8a8f52', mantle: '#d9cba4', skin: '#b97f58', hair: '#33251c', hairStyle: 'short', beard: true };
const INSIDE: readonly Look[] = [...DISCIPLES.slice(1).map((d) => d.look), MATTHIAS, { ...TOWNSFOLK[0]!, robe: '#4d6f9c' }, TOWNSFOLK[2]!, { ...TOWNSFOLK[0]!, cloth: '#c9a2a0' }];

const GATHERED = INSIDE.map((_, i) => {
  const a = Math.PI * (0.06 + (0.88 * i) / (INSIDE.length - 1));
  const r = i % 2 === 0 ? 3.1 : 4.1;
  return { x: Math.cos(a) * r * 1.28, z: -7.9 - Math.sin(a) * r, heading: Math.atan2(-Math.cos(a) * 1.28, Math.sin(a)), look: i };
});

const dummy = new Object3D();

/** One small flame over each head. They come down from the sky during the "spirit" step, then stay. */
function Flames() {
  const ref = useRef<InstancedMesh>(null);
  const core = useRef<InstancedMesh>(null);
  const geometry = useMemo(() => new LatheGeometry([[0, 0], [0.11, 0.09], [0.13, 0.2], [0.07, 0.38], [0, 0.58]].map(([r, y]) => new Vector2(r, y)), 8), []);
  const inner = useMemo(() => new ConeGeometry(0.06, 0.26, 6).translate(0, 0.19, 0), []);
  const outerPaint = useMemo(() => new MeshBasicMaterial({ color: '#ff9a2e', transparent: true, opacity: 0.88, fog: false }), []);
  const innerPaint = useMemo(() => new MeshBasicMaterial({ color: '#fff2b0', fog: false }), []);
  const story = useStory();
  const arrived = isPast(story, 'spirit');
  useFrame(({ clock: c }) => {
    if (!ref.current || !core.current) return;
    const fall = arrived ? 1 : Math.min(1, Math.max(0, (clock.action - 0.25) / 0.5));
    const ease = 1 - (1 - fall) ** 3;
    for (let i = 0; i <= GATHERED.length; i++) {
      const p = GATHERED[i];
      const top = p ? (arrived ? 2.0 : 1.45) * (INSIDE[i]!.scale ?? 1) : 1.95;
      const t = c.elapsedTime * 9 + i * 1.9;
      dummy.position.set(p ? p.x : player.x, top + (1 - ease) * 9, p ? p.z : player.z);
      dummy.rotation.set(Math.sin(t * 0.7) * 0.1, i, Math.cos(t * 0.6) * 0.1);
      const s = fall > 0 ? 1.15 : 0;
      dummy.scale.set(s, s * (1 + Math.sin(t) * 0.16), s);
      dummy.updateMatrix();
      ref.current.setMatrixAt(i, dummy.matrix);
      core.current.setMatrixAt(i, dummy.matrix);
    }
    ref.current.instanceMatrix.needsUpdate = core.current.instanceMatrix.needsUpdate = true;
  });
  const n = GATHERED.length + 1;
  return (
    <>
      <instancedMesh ref={core} args={[inner, innerPaint, n]} frustumCulled={false} renderOrder={4} />
      <instancedMesh ref={ref} args={[geometry, outerPaint, n]} frustumCulled={false} renderOrder={5} />
    </>
  );
}

export default function Pentecost({ beat }: { beat: BeatDef }) {
  const story = useStory();
  const step = stepOf(story)?.id;
  const speak = beat.steps.find((s) => s.id === 'speak')!;
  const [pool] = beat.steps.find((s) => s.id === 'baptize')!.targets;
  const heard = isPast(story, 'speak') ? speak.targets.map((_, i) => i) : step === 'speak' ? story.done : [];
  const arrived = isPast(story, 'spirit');
  const baptized = isPast(story, 'baptize');

  const city = useMemo(() => {
    const s = new Shape();
    s.box([90, 1, 70], '#d9c199', { at: [0, -0.5, -8] });
    addOpenRoom(s, ROOM.x, ROOM.z, ROOM.w, ROOM.d, 3.1, '#e6d0a4', '#b98d62');
    addHouses(s, [
      { x: -18.5, z: -4, w: 5, d: 4, h: 3.4, turn: 0.9 }, { x: -18.5, z: 4, w: 5, d: 4, h: 3, turn: 1.4 }, { x: 18.5, z: -4, w: 5, d: 4, h: 3.2, turn: -0.9 }, { x: 18.5, z: 4, w: 5, d: 4, h: 3.5, turn: -1.4 },
      { x: -11.5, z: -14, w: 5, d: 4, h: 4 }, { x: 11.5, z: -14, w: 5, d: 4, h: 3.7, dome: true }, { x: -5, z: -17.5, w: 5.5, d: 4, h: 4.6 }, { x: 2, z: -18, w: 5, d: 4, h: 5.2, dome: true }, { x: 8, z: -19, w: 5, d: 4, h: 4.8 },
      { x: -18, z: -18, w: 6, d: 4.5, h: 5.2 }, { x: -12, z: -22, w: 6, d: 4, h: 6.4, dome: true }, { x: 18, z: -18, w: 6, d: 4.5, h: 5 }, { x: 25, z: -13, w: 6, d: 5, h: 4.6 }, { x: -25, z: -13, w: 6, d: 5, h: 4.4 },
    ], 11);
    // The Temple, far up on its mount.
    s.box([30, 7, 14], '#d8c7a2', { at: [15, 3.5, -44] }).box([11, 11, 9], '#fbf3de', { at: [15, 12.5, -45] }).box([11.5, 0.9, 9.5], '#e9b94a', { at: [15, 18.3, -45] }).box([3, 6, 0.4], '#c9973a', { at: [15, 10.4, -40.4] });
    for (const x of [-4, -2.2, 2.2, 4]) s.cyl(0.5, 0.55, 9, '#fffaf0', { at: [15 + x, 11.8, -40] });
    s.box([80, 5, 2], '#cdb488', { at: [-8, 2.5, -34] });
    for (let x = -46; x < 30; x += 2.2) s.box([1.1, 0.9, 2], '#cdb488', { at: [x, 5.4, -34] });
    // The pool.
    if (pool) s.cyl(1.75, 1.85, 0.34, '#efe2c6', { at: [pool[0], 0.17, pool[1]] }, 16);
    for (const x of [-13.2, 13.2]) for (const z of [-2, 3, 8]) addColumn(s, x, z, 3.6);
    return s.build();
  }, [pool]);

  const crowd = useMemo(() => {
    const random = seeded(33);
    return speak.targets.flatMap(([x, z], group): Member[] => Array.from({ length: 12 }, (_, i): Member => {
      const away = Math.atan2(z - 3, x);
      const a = away + (((i % 6) + 0.5) / 6 - 0.5) * Math.PI * 1.25;
      const r = (i < 6 ? 1.7 : 2.7) + random() * 0.3;
      const px = x + Math.cos(a) * r;
      const pz = z + Math.sin(a) * r;
      return { x: px, z: pz, heading: Math.atan2(x - px, z - pz), look: (group * 2 + Math.floor(random() * 4)) % NATIONS.length, pose: 'stand', group };
    }));
  }, [speak]);
  const inside = useMemo(() => GATHERED.map((p): Member => ({ ...p, pose: arrived ? 'raise' : 'sit' })), [arrived]);

  const last = story.done.at(-1);
  const spot = step === 'speak' && last !== undefined ? speak.targets[last] : undefined;
  return (
    <ParticleField>
      <Mood name={step === 'spirit' || (arrived && step === 'speak' && story.done.length === 0) ? 'wind' : 'day'} />
      <FollowCamera height={8.4} back={10.5} />
      <mesh geometry={city} material={paint} castShadow receiveShadow />
      <Arena bounds={beat.bounds}>
        <CuboidCollider args={[0.2, 2, ROOM.d / 2]} position={[ROOM.x - ROOM.w / 2 - 0.1, 2, ROOM.z]} />
        <CuboidCollider args={[0.2, 2, ROOM.d / 2]} position={[ROOM.x + ROOM.w / 2 + 0.1, 2, ROOM.z]} />
        {pool && <CylinderCollider args={[1, 1.8]} position={[pool[0], 1, pool[1]]} />}
      </Arena>
      <Walker beat={beat} gesture={story.acting !== null ? 'speak' : step === 'spirit' ? 'bless' : 'rest'} />

      <Crowd looks={INSIDE} members={inside} glad={() => arrived} />
      <Crowd looks={NATIONS} members={crowd} glad={(g) => heard.includes(g)} />
      <Flames />
      {step === 'spirit' && <Effect kind="wind" position={[-15, 3.4, -8]} rotation={[0, Math.PI / 2, 0]} />}
      {arrived && <Effect kind="embers" position={[0, 2.4, -9]} />}
      {spot && <Effect key={last} kind="joy" position={[spot[0], 0.6, spot[1]]} />}

      {pool && (
        <>
          <mesh position={[pool[0], 0.36, pool[1]]} rotation-x={-Math.PI / 2}><circleGeometry args={[1.5, 20]} /><meshLambertMaterial color="#4fb4c8" emissive="#1b5f70" /></mesh>
          {(step === 'baptize' || baptized) && <Person look={NATIONS[1]!} position={[pool[0], -0.25, pool[1]]} rotationY={0} gesture={baptized ? 'bless' : 'rest'} />}
          {baptized && <><Effect kind="splash" position={[pool[0], 0.4, pool[1]]} /><Effect kind="joy" position={[pool[0], 0.6, pool[1]]} /></>}
        </>
      )}
      <Props name="palm" at={[[-14.6, 11, 1], [14.6, 11.5, 1.05, 2], [-22, 0, 1.2, 1], [22, 0, 1.15, 3]]} />
      <Props name="pot" at={[[-5.1, -11.6, 2.2, 0, 0.1], [5.2, -11.5, 2, 1, 0.1], [-12.6, -10.8, 2.2]]} />
      <Props name="stallRed" at={[[-12.2, 12.6, 1.7, 1.2]]} />
      <Props name="stallGreen" at={[[12.2, 12.8, 1.7, -1.2]]} />
      <Props name="barrel" at={[[12.8, -10.8, 0.7]]} />
      <Markers y={step === 'baptize' ? 0.4 : 0.07} />
    </ParticleField>
  );
}
