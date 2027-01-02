// John 2: up a high mountain with Jesus, Peter and James, and the Transfiguration (Mark 9:2-8).
import { useFrame } from '@react-three/fiber';
import { ConvexHullCollider, RigidBody } from '@react-three/rapier';
import { useMemo, useRef } from 'react';
import { AdditiveBlending, CanvasTexture, Color, PlaneGeometry, SpriteMaterial, type PointLight, type Sprite } from 'three';
import type { BeatDef, Spot3 } from '../data/beats';
import { DISCIPLES, ELIJAH, JESUS_LOOK, JESUS_SHINING, MOSES } from '../data/disciples';
import { MOUNTAIN, TRAIL, mountainHeight } from '../data/towns';
import { isPast, stepOf } from '../game/machine';
import { clock } from '../game/runtime';
import { useStory } from '../game/store';
import { terrain, wedge } from '../scene/buildings';
import { CameraRig } from '../scene/CameraRig';
import { Markers } from '../scene/Marker';
import { Mood } from '../scene/Mood';
import { Arena, Block, Solid, Walker } from '../scene/Movers';
import { Effect, ParticleField } from '../scene/Particles';
import { Mate } from '../scene/people/Mate';
import { Person } from '../scene/people/Person';
import { GROUP } from '../scene/physics';
import { Plants, Props, type Spot } from '../scene/Props';
import { Shape, seeded, useDisposable } from '../scene/shape';
import { Solids, surface } from '../scene/surfaces';

const SUMMIT = MOUNTAIN.shelves.at(-1)![1];
const JESUS = [0, -22.8] as const;
/** The mountain is drawn wider than it can be walked. */
const WIDE = 46;

/** The others take the trail while John climbs. Each has their own place at the top. */
const trail = (side: number, top: readonly [number, number]): readonly Spot3[] => [
  [TRAIL.x - 4 + side, 19.5 - side], [TRAIL.x + side * 0.5, 19.6], [TRAIL.x + side * 0.5, 10.5], [TRAIL.x + side * 0.5, 8 - side], [TRAIL.x + side * 0.5, -1.5], [TRAIL.x + side * 0.5, -13.5 - side], top,
];
/** How far along the trail they go once the climber has reached this many places. */
const WAIT_AT = [3, 5, 6] as const;

const noise = (a: number, b: number): number => Math.sin(a * 1.9 + b * 0.7) * 0.5 + Math.sin(a * 0.63 - b * 2.3 + 1) * 0.32 + Math.sin(a * 4.1 + b * 3.1) * 0.18;

/** A rough cliff, `h` high, in front of z = 0. */
function cliff(w: number, h: number): PlaneGeometry {
  const g = new PlaneGeometry(w, h, Math.round(w / 0.45), Math.max(4, Math.round(h / 0.4)));
  const p = g.attributes['position']!;
  for (let i = 0; i < p.count; i++) {
    const edge = Math.min(1, (h / 2 - p.getY(i)) * 1.4);
    p.setZ(i, (noise(p.getX(i), p.getY(i)) - 0.35) * 0.24 * edge);
  }
  g.computeVertexNormals();
  return g;
}

/** White light round Jesus: a soft glow behind him and a lamp's worth of light on everyone near. */
function Glory({ shining, coming }: { shining: boolean; coming: boolean }) {
  const glow = useRef<Sprite>(null);
  const light = useRef<PointLight>(null);
  const power = useRef(0);
  const paint = useDisposable(() => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    if (!g) throw new Error('E_CANVAS_2D');
    const r = g.createRadialGradient(128, 128, 0, 128, 128, 127);
    for (const [at, a] of [[0, 1], [0.18, 0.62], [0.45, 0.2], [1, 0]] as const) r.addColorStop(at, `rgba(255,250,236,${a})`);
    g.fillStyle = r;
    g.fillRect(0, 0, 256, 256);
    const map = new CanvasTexture(c);
    const m = new SpriteMaterial({ map, color: new Color(1.5, 1.45, 1.3), blending: AdditiveBlending, depthWrite: false, transparent: true, fog: false });
    return Object.assign(m, { dispose: () => { map.dispose(); SpriteMaterial.prototype.dispose.call(m); } });
  }, []);
  useFrame(({ clock: time }, dt) => {
    const goal = !shining ? 0 : coming ? Math.min(1, clock.action * 2.2) : 1;
    power.current += (goal - power.current) * (1 - Math.exp(-2 * dt));
    const k = power.current;
    paint.opacity = k * 0.85;
    glow.current?.scale.setScalar(0.01 + k * (7.4 + Math.sin(time.elapsedTime * 0.9) * 0.25));
    if (light.current) light.current.intensity = k * 60;
  });
  return (
    <>
      <sprite ref={glow} material={paint} position={[JESUS[0], SUMMIT + 1.15, JESUS[1] - 0.7]} renderOrder={1} />
      <pointLight ref={light} position={[JESUS[0], SUMMIT + 2.4, JESUS[1] + 0.9]} color="#fff6e4" distance={24} decay={1.5} intensity={0} />
    </>
  );
}

export default function Mountain({ beat }: { beat: BeatDef }) {
  const story = useStory();
  const step = stepOf(story)?.id;
  const verse = story.phase === 'verse' ? story.verses[0] : undefined;
  const up = isPast(story, 'climb');
  const upTo = up ? 6 : WAIT_AT[Math.min(2, story.done.length)]!;
  const playing = story.phase === 'play' ? step : undefined;
  const listening = playing === 'cloud' || verse === 'belovedSon';
  /** Moses and Elijah stay until the voice has been heard. Then, "suddenly looking around", the three see only Jesus (Mark 9:8). */
  const shining = listening || playing === 'shine' || verse === 'glistening' || verse === 'goodToBeHere';

  const slopes = useDisposable(() => {
    const s = new Shape();
    MOUNTAIN.shelves.forEach(([front, h], i) => {
      const below = MOUNTAIN.shelves[i - 1]?.[1] ?? 0;
      const rise = h - below;
      s.add(cliff(WIDE * 2, rise), '#f4e6ca', 'dirt', { at: [0, below + rise / 2, front] });
      s.add(wedge(TRAIL.w, rise, TRAIL.run), '#e0cfac', 'dirt', { at: [TRAIL.x, below, front + TRAIL.run / 2] });
    });
    return s.build();
  }, []);
  const tops = useDisposable(() => {
    const list = MOUNTAIN.shelves.map(([front, h], i) => {
      const back = MOUNTAIN.shelves[i + 1]?.[0] ?? MOUNTAIN.back - 14;
      // Each shelf runs on a little under the next cliff, so that no gap shows.
      const d = front - back + 1;
      return terrain({ w: WIDE * 2, d, at: [0, front - d / 2], step: 1, height: (x, z) => h + (z > front - 0.6 ? 0 : Math.max(0, Math.abs(x) - 17) * 0.05 * Math.abs(noise(x * 0.3, z * 0.3)) + Math.max(0, -33 - z) * -0.3), color: (x, _y, z) => (noise(x * 0.5, z * 0.5) > 0.12 ? '#cfc9a0' : '#e3d6b4') }, 5);
    });
    return { list, dispose: () => list.forEach((g) => g.dispose()) };
  }, []);
  const land = useDisposable(() => terrain({ w: 480, d: 480, at: [0, 0], step: 8, height: (x, z) => {
    const r = Math.hypot(x, z - 24);
    return z > 8 && r < 40 ? 0 : -Math.min(26, Math.max(0, r - 34) * 0.55) + Math.max(0, r - 130) * 0.26 * (0.7 + 0.3 * Math.sin(x * 0.04) * Math.cos(z * 0.035));
  }, color: () => '#bcb98c' }, 14), []);
  const floor = useDisposable(() => terrain({ w: 92, d: 30, at: [0, 25.9], step: 1.5, height: (x, z) => 0.02 + Math.max(0, Math.abs(x) - 17) * 0.06 * Math.abs(noise(x * 0.2, z * 0.2)), color: (x, _y, z) => (noise(x * 0.4, z * 0.4) > 0 ? '#cfd6a0' : '#dfd8b0') }, 6), []);
  const ramps = useMemo(() => MOUNTAIN.shelves.map(([front, h], i) => {
    const below = MOUNTAIN.shelves[i - 1]?.[1] ?? 0;
    const g = wedge(TRAIL.w, h - below, TRAIL.run);
    const points = Float32Array.from(g.attributes['position']!.array);
    g.dispose();
    return { points, at: [TRAIL.x, below, front + TRAIL.run / 2] as const };
  }), []);

  const green = useMemo(() => {
    const random = seeded(17);
    const on = (n: number, scale: number): Spot[] => Array.from({ length: n }, (): Spot => {
      const [x, z] = [(random() - 0.5) * 60, 30 - random() * 62];
      const edge = MOUNTAIN.shelves.some(([front]) => Math.abs(z - front) < 0.7);
      return [x, edge ? z + 1.6 : z, scale * (0.6 + random() * 0.7), random() * 6, mountainHeight(x, edge ? z + 1.6 : z)];
    });
    const clearOf = (list: Spot[], r: number) => list.filter(([x, z]) => Math.abs(x) > r || (z > -10 && Math.abs(x) > 6 && Math.abs(x - TRAIL.x) > 3));
    // Fallen rocks along the foot of each cliff, clear of the ways up.
    const fallen = MOUNTAIN.shelves.flatMap(([front], i) => Array.from({ length: 26 }, (_, k): Spot => {
      const x = -40 + k * 3.2 + random() * 1.6;
      const z = front + 0.5 + random() * 0.7;
      return [x, z, 0.35 + random() * 0.75, random() * 6, mountainHeight(x, z) - 0.15];
    }).filter(([x]) => Math.abs(x - TRAIL.x) > 3.4 && Math.abs(x - [-1.5, 0, 2][i]!) > 4));
    return { fallen, grass: on(700, 0.7), bush: clearOf(on(60, 0.9), 15), rock: clearOf(on(44, 0.5), 15.5) };
  }, []);
  const at = (x: number, z: number, s = 1, r = 0): Spot => [x, z, s, r, mountainHeight(x, z)];

  const [jesusWay, peterWay, jamesWay] = useMemo(() => [trail(0, [JESUS[0], JESUS[1]]), trail(0.9, [-2.9, -18.9]), trail(-0.9, [3.1, -18.7])], []);
  return (
    <ParticleField>
      <Mood name={listening ? 'cloud' : shining ? 'glory' : 'morning'} />
      <CameraRig focus={up ? [JESUS[0], SUMMIT, JESUS[1]] : undefined} />
      <mesh geometry={land} material={surface('grass')} />
      <mesh geometry={floor} material={surface('grass')} receiveShadow />
      {tops.list.map((g) => <mesh key={g.uuid} geometry={g} material={surface('dirt')} receiveShadow castShadow />)}
      <Solids built={slopes} />
      <Arena bounds={beat.bounds}>
        {MOUNTAIN.shelves.map(([front, h], i) => {
          const back = MOUNTAIN.shelves[i + 1]?.[0] ?? MOUNTAIN.back;
          return <Block key={front} at={[0, 0, (front + back) / 2]} size={[MOUNTAIN.half * 2, h, front - back]} />;
        })}
        {up && <Solid at={[[-2.9, -18.9, SUMMIT], [3.1, -18.7, SUMMIT]]} />}
      </Arena>
      <RigidBody type="fixed" colliders={false}>
        {ramps.map(({ points, at: p }) => <ConvexHullCollider key={p[2]} args={[points]} position={[...p]} collisionGroups={GROUP.solid} />)}
      </RigidBody>
      <Walker beat={beat} gesture={listening ? 'kneel' : undefined} />

      <Mate name="jesus" solid look={shining ? JESUS_SHINING : JESUS_LOOK} at={jesusWay![0]!} route={jesusWay!} upTo={upTo} pace={2.9} height={mountainHeight} rest={shining || verse === 'jesusOnly' ? 'bless' : 'idle'} face={up ? [0, -10] : undefined} />
      <Mate look={DISCIPLES[0]!.look} at={peterWay![0]!} route={peterWay!} upTo={upTo} pace={2.9} height={mountainHeight} rest={listening ? 'kneel' : verse === 'goodToBeHere' ? 'talk' : 'idle'} face={up ? [...JESUS] : undefined} />
      <Mate look={DISCIPLES[2]!.look} at={jamesWay![0]!} route={jamesWay!} upTo={upTo} pace={2.9} height={mountainHeight} rest={listening ? 'kneel' : 'idle'} face={up ? [...JESUS] : undefined} />
      {shining && <Person name="moses" look={MOSES} position={[-2, SUMMIT, -23.7]} rotationY={1.1} clip="talk" />}
      {shining && <Person look={ELIJAH} position={[2, SUMMIT, -23.7]} rotationY={-1.1} clip="talk" />}
      <Glory shining={shining} coming={playing === 'shine'} />
      {shining && !listening && <Effect kind="embers" position={[JESUS[0], SUMMIT + 1.6, JESUS[1]]} />}
      {listening && <Effect kind="mist" position={[0, SUMMIT + 3, -22]} />}

      <Plants name="grass" at={green.grass} shadow={false} />
      <Plants name="bush" at={green.bush} />
      <Props name="rock" at={[...green.rock, ...green.fallen, at(-9, 12.2, 0.8, 1), at(-12.5, 0.4, 1, 2), at(8.6, 0.3, 0.7, 3), at(-10, -11.8, 0.8, 4), at(6.8, -11.6, 0.6), at(-8.5, -28, 1.2, 1), at(9, -29, 1.3, 2), at(-13, -19, 0.8), at(5, 21.5, 0.5, 2), at(-11, 20.5, 0.9, 4)]} />
      <Plants name="olive" at={[at(-9, 17.5, 1.1), at(-13.5, 23, 1.3, 2), at(7, 24.5, 1.2, 1), at(-12, 5, 1), at(20, 22, 1.3, 2), at(-22, 18, 1.4, 1)]} />
      <Plants name="cypress" at={[at(-14, -7, 1), at(18.5, 4, 1.1), at(-19, 2, 1.2), at(19, -9, 1)]} />
      <Markers />
    </ParticleField>
  );
}
