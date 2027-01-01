// Beat 4: Pentecost in Jerusalem (Acts 2), a climb for the view, and a careful walk to a rooftop prayer meeting (Acts 4).
import { useFrame } from '@react-three/fiber';
import { CylinderCollider } from '@react-three/rapier';
import { useMemo, useRef } from 'react';
import { AdditiveBlending, Color, LatheGeometry, MeshBasicMaterial, MeshStandardMaterial, Object3D, Vector2, type InstancedMesh } from 'three';
import type { BeatDef } from '../data/beats';
import { DISCIPLES, NATIONS, TOWNSFOLK, type Look } from '../data/disciples';
import { PATROLS, ROOF_MEETING } from '../data/towns';
import { isPast, stepOf } from '../game/machine';
import { clock, player } from '../game/runtime';
import { useStory } from '../game/store';
import { CameraRig } from '../scene/CameraRig';
import { Dove } from '../scene/Dove';
import { Guards } from '../scene/Guards';
import { Jerusalem, POOL } from '../scene/Jerusalem';
import { Markers } from '../scene/Marker';
import { Mood } from '../scene/Mood';
import { Walker } from '../scene/Movers';
import { Effect, ParticleField } from '../scene/Particles';
import { Crowd, type Member } from '../scene/people/Crowd';
import { Person } from '../scene/people/Person';
import { GROUP } from '../scene/physics';
import { seeded, useDisposable } from '../scene/shape';

const MATTHIAS: Look = { robe: '#7f8450', mantle: '#cbbd98', skin: '#b97f58', hair: '#33251c', hairStyle: 'short', beard: true };
const INSIDE: readonly Look[] = [...DISCIPLES.slice(1).map((d) => d.look), MATTHIAS, { ...TOWNSFOLK[0]!, robe: '#48658f', cloth: '#dfe3ea' }, TOWNSFOLK[2]!, { ...TOWNSFOLK[0]!, cloth: '#b9938f' }];

const GATHERED = INSIDE.map((_, i) => {
  const a = Math.PI * (0.06 + (0.88 * i) / (INSIDE.length - 1));
  const r = i % 2 === 0 ? 3.1 : 4.1;
  return { x: Math.cos(a) * r * 1.28, z: -7.9 - Math.sin(a) * r * 0.9, heading: Math.atan2(-Math.cos(a) * 1.28, Math.sin(a)), look: i };
});

const dummy = new Object3D();

/** One small flame over each head. They come down from above during the "spirit" step, then stay. */
function Flames() {
  const ref = useRef<InstancedMesh>(null);
  const core = useRef<InstancedMesh>(null);
  const flame = (k: number) => new LatheGeometry([[0, 0], [0.05, 0.03], [0.085, 0.1], [0.075, 0.19], [0.04, 0.31], [0.012, 0.42], [0, 0.48]].map(([r, y]) => new Vector2(r! * k, y! * k)), 14);
  const geometry = useDisposable(() => flame(1), []);
  const inner = useDisposable(() => flame(0.55), []);
  const outerPaint = useDisposable(() => new MeshBasicMaterial({ color: new Color(2.6, 0.95, 0.2), transparent: true, opacity: 0.6, blending: AdditiveBlending, depthWrite: false, fog: false }), []);
  const innerPaint = useDisposable(() => new MeshBasicMaterial({ color: new Color(3.2, 2.4, 1.1), fog: false }), []);
  const arrived = isPast(useStory(), 'spirit');
  useFrame(({ clock: c }) => {
    if (!ref.current || !core.current) return;
    const fall = arrived ? 1 : Math.min(1, Math.max(0, (clock.action - 0.25) / 0.5));
    const ease = 1 - (1 - fall) ** 3;
    for (let i = 0; i <= GATHERED.length; i++) {
      const p = GATHERED[i];
      const top = p ? (arrived ? 1.86 : 1.05) * (INSIDE[i]!.scale ?? 1) : player.y + 1.86;
      const t = c.elapsedTime * 9 + i * 1.9;
      dummy.position.set(p ? p.x : player.x, top + (1 - ease) * 7, p ? p.z : player.z);
      dummy.rotation.set(Math.sin(t * 0.7) * 0.1, i, Math.cos(t * 0.6) * 0.1);
      const s = fall > 0 ? 1 : 0;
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

/** Believers praying on the roof. They leave the middle free. */
const PRAYING: readonly Member[] = Array.from({ length: 9 }, (_, i) => {
  const a = i * 0.7 + 0.35;
  const { x, z, w, d, h } = ROOF_MEETING;
  return { x: x + Math.cos(a) * w * 0.34, z: z + Math.sin(a) * d * 0.34, y: h + 0.03, heading: Math.atan2(-Math.cos(a), -Math.sin(a)), look: i, pose: i % 3 === 0 ? 'sit' as const : 'stand' as const, group: 7 };
});

export default function Pentecost({ beat }: { beat: BeatDef }) {
  const story = useStory();
  const step = stepOf(story)?.id;
  const speak = beat.steps.find((s) => s.id === 'speak')!;
  const heard = isPast(story, 'speak') ? speak.targets.map((_, i) => i) : step === 'speak' ? story.done : [];
  const arrived = isPast(story, 'spirit');
  const baptized = isPast(story, 'baptize');
  const met = isPast(story, 'sneak');

  const crowd = useMemo(() => {
    const random = seeded(33);
    return speak.targets.flatMap(([x, z], group): Member[] => Array.from({ length: 14 }, (_, i): Member => {
      const away = Math.atan2(z - 3, x);
      const a = away + (((i % 7) + 0.5) / 7 - 0.5) * Math.PI * 1.25;
      const r = (i < 7 ? 1.8 : 2.85) + random() * 0.3;
      const px = x + Math.cos(a) * r;
      const pz = z + Math.sin(a) * r;
      return { x: px, z: pz, heading: Math.atan2(x - px, z - pz), look: (group * 2 + Math.floor(random() * 5)) % NATIONS.length, pose: 'stand', group };
    }));
  }, [speak]);
  const inside = useMemo(() => GATHERED.map((p): Member => ({ ...p, pose: arrived ? 'raise' : 'sit', y: 0.05 })), [arrived]);
  const water = useDisposable(() => new MeshStandardMaterial({ color: '#1f6670', roughness: 0.06, transparent: true, opacity: 0.86 }), []);

  const last = story.done.at(-1);
  const spot = step === 'speak' && last !== undefined ? speak.targets[last] : undefined;
  const indoors = step === 'enter' || step === 'spirit' || (step === 'speak' && story.phase === 'verse');
  const focus = indoors ? [0, 0, -10.6] as const : met ? [ROOF_MEETING.x, ROOF_MEETING.h, ROOF_MEETING.z] as const : undefined;
  return (
    <ParticleField>
      <Mood name={step === 'spirit' || (arrived && step === 'speak' && story.done.length === 0) ? 'wind' : baptized ? 'golden' : 'day'} />
      <CameraRig focus={focus} />
      <Jerusalem beat={beat} strollers={5}>
        <CylinderCollider args={[0.25, 1.9]} position={[POOL[0], 0.25, POOL[1]]} collisionGroups={GROUP.people} />
      </Jerusalem>
      <Walker beat={beat} gesture={step === 'baptize' && story.acting !== null ? 'reach' : step === 'lookout' && story.acting !== null ? 'praise' : story.acting !== null ? 'talk' : step === 'spirit' || met ? 'praise' : undefined} />

      <Crowd looks={INSIDE} members={inside} glad={() => arrived} />
      <Crowd looks={NATIONS} members={crowd} glad={(g) => heard.includes(g)} />
      <Crowd looks={TOWNSFOLK} members={PRAYING} glad={() => met} />
      <Guards patrols={PATROLS.pentecost} active={step === 'sneak'} />
      {/* The flames mark the day's great moment. They are gone once the story moves on. */}
      {!isPast(story, 'speak') && <Flames />}
      <Dove />
      {step === 'spirit' && <Effect kind="wind" position={[-15, 3.4, -8]} rotation={[0, Math.PI / 2, 0]} />}
      {arrived && <Effect kind="embers" position={[0, 2.4, -9]} />}
      {spot && <Effect key={last} kind="joy" position={[spot[0], 0.6, spot[1]]} />}

      <mesh position={[POOL[0], 0.33, POOL[1]]} rotation-x={-Math.PI / 2} material={water} receiveShadow><circleGeometry args={[1.55, 36]} /></mesh>
      {(step === 'baptize' || baptized) && <Person look={NATIONS[1]!} position={[POOL[0], -0.3, POOL[1]]} clip={baptized ? 'praise' : 'idle'} />}
      {baptized && <><Effect kind="splash" position={[POOL[0], 0.4, POOL[1]]} /><Effect kind="joy" position={[POOL[0], 0.6, POOL[1]]} /></>}
      <Markers y={step === 'baptize' ? 0.45 : 0.07} />
    </ParticleField>
  );
}
