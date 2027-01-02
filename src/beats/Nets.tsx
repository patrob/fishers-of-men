// John 1: mending nets on the beach with James and Zebedee, when Jesus calls them (Mark 1:19-20).
import { CuboidCollider, RigidBody } from '@react-three/rapier';
import { useMemo } from 'react';
import { CanvasTexture, DoubleSide, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import { BEACH, type BeatDef, type Spot3 } from '../data/beats';
import { DISCIPLES, JESUS_LOOK, TOWNSFOLK, ZEBEDEE } from '../data/disciples';
import { isPast, stepOf } from '../game/machine';
import { useStory } from '../game/store';
import { BoatModel } from '../scene/BoatModel';
import { terrain } from '../scene/buildings';
import { CameraRig } from '../scene/CameraRig';
import { Markers } from '../scene/Marker';
import { Mood } from '../scene/Mood';
import { Arena, Block, Ground, Solid, Walker } from '../scene/Movers';
import { Effect, ParticleField } from '../scene/Particles';
import { Mate, Trail } from '../scene/people/Mate';
import { Person } from '../scene/people/Person';
import { GROUP } from '../scene/physics';
import { Props } from '../scene/Props';
import { Shape, useDisposable } from '../scene/shape';
import { SHORE_Z, Shore, VILLAGE, shoreHeight } from '../scene/Shore';
import { Small } from '../scene/Small';
import { Solids } from '../scene/surfaces';
import { Water } from '../scene/Water';

const [PETER, ANDREW, JAMES] = [DISCIPLES[0]!.look, DISCIPLES[1]!.look, DISCIPLES[2]!.look];
const BOAT = [0.2, -19.15] as const;
const DECK = shoreHeight(...BOAT) + 0.28;
/** Jesus waits down the beach, comes to the boat, then leads the way back. */
const WALK: readonly Spot3[] = [[-14, -23.4], [-5.2, -23.6], [-17.5, -23.6]];

/** A drying net drawn on a canvas: diamond mesh, with a ragged hole if it is torn. */
function netPicture(torn: boolean): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const g = c.getContext('2d');
  if (!g) throw new Error('E_CANVAS_2D');
  g.strokeStyle = '#e6d3a6';
  g.lineWidth = 5;
  for (let i = -512; i < 1536; i += 40) for (const k of [-1, 1]) {
    g.beginPath();
    g.moveTo(i, k > 0 ? 0 : 512);
    g.lineTo(i + 512, k > 0 ? 512 : 0);
    g.stroke();
  }
  g.lineWidth = 16;
  g.strokeRect(6, 6, 1012, 500);
  if (torn) {
    g.globalCompositeOperation = 'destination-out';
    g.beginPath();
    for (let i = 0; i <= 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const r = i % 2 ? 84 : 138;
      g.lineTo(512 + Math.cos(a) * r * 1.35, 270 + Math.sin(a) * r);
    }
    g.fill();
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Nets hung between poles to dry. */
function Racks({ at, mended }: { at: readonly Spot3[]; mended: readonly number[] }) {
  const paint = useDisposable(() => {
    const make = (torn: boolean) => new MeshStandardMaterial({ map: netPicture(torn), alphaTest: 0.35, side: DoubleSide, roughness: 1 });
    const [torn, whole] = [make(true), make(false)];
    return { torn, whole, dispose: () => [torn, whole].forEach((m) => { m.map?.dispose(); m.dispose(); }) };
  }, []);
  const sheet = useDisposable(() => {
    const g = new PlaneGeometry(2.9, 1.35, 16, 4);
    const p = g.attributes['position']!;
    // It sags between the poles.
    for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) - (1 - (p.getX(i) / 1.45) ** 2) * 0.13);
    g.computeVertexNormals();
    return g;
  }, []);
  const poles = useDisposable(() => {
    const s = new Shape();
    for (const k of [-1.5, 1.5]) s.cyl(0.045, 0.06, 1.95, '#a98b6a', 'wood', { at: [k, 0.9, 0] }, 7);
    return s.cyl(0.03, 0.03, 3.3, '#b8926c', 'wood', { at: [0, 1.78, 0], rot: [0, 0, Math.PI / 2] }, 6).build();
  }, []);
  return at.map(([x, z], i) => (
    <group key={x} position={[x, shoreHeight(x, z + 0.95), z + 0.95]}>
      <Solids built={poles} />
      <mesh geometry={sheet} material={mended.includes(i) ? paint.whole : paint.torn} position={[0, 1.1, 0]} castShadow />
    </group>
  ));
}

export default function Nets({ beat }: { beat: BeatDef }) {
  const story = useStory();
  const step = stepOf(story)?.id;
  const mend = beat.steps.find((s) => s.id === 'mend')!;
  const mended = isPast(story, 'mend') ? [0, 1, 2] : step === 'mend' ? story.done : [];
  const stowed = isPast(story, 'stow');
  const leading = isPast(story, 'called') && story.phase !== 'verse';
  const beach = useDisposable(() => terrain({ w: 44, d: 11, at: [0, -23.5], step: 0.8, height: shoreHeight }, 5), []);
  const family = useMemo(() => [[1.6, BOAT[1]], [-1.2, BOAT[1]]] as const, []);
  const last = step === 'mend' ? story.done.at(-1) : undefined;
  const verse = story.phase === 'verse' ? story.verses[0] : undefined;
  return (
    <ParticleField>
      <Mood name="morning" />
      <CameraRig yaw={Math.PI} focus={verse === 'comeAfterMe' ? [-14, BEACH, -23.4] : verse === 'mending' ? [0.2, BEACH, -20] : step === 'called' || verse === 'calledThem' ? [-5.2, BEACH, -23.6] : undefined} />
      <Water position={[0, -0.05, 6]} size={[260, 150]} color="#14434c" shore={SHORE_Z} />
      <Shore walkable />
      <Ground geometry={beach} />
      <Arena bounds={beat.bounds}>
        {/* Nobody can reach the houses, but the camera can. */}
        {VILLAGE.map(({ x, z, w, d, h }) => <Block key={x} at={[x, 0, z]} size={[w, h + 1.5, d]} />)}
        {/* James gets up and follows, and leaves no wall of air behind. */}
        <Solid at={leading ? family : [...family, [3.5, -21.9, BEACH]]} />
      </Arena>
      <RigidBody type="fixed" colliders={false}>
        {mend.targets.map(([x, z]) => <CuboidCollider key={x} args={[1.6, 1, 0.1]} position={[x, BEACH + 1, z + 0.95]} collisionGroups={GROUP.people} />)}
      </RigidBody>
      <Trail />
      <Walker beat={beat} heading={0} gesture={story.acting !== null ? (step === 'mend' ? 'reach' : 'pickup') : step === 'stow' ? 'carry' : undefined} carrying={step === 'stow' ? <Bundle /> : undefined} />

      <Racks at={mend.targets} mended={mended} />
      <group position={[BOAT[0], DECK - 0.24, BOAT[1]]} rotation-y={Math.PI / 2}><BoatModel sail />{stowed && <group position={[0, 0.25, 0.2]}><Bundle low /></group>}</group>
      {/* Zebedee, and one of the "hired servants" of verse 20, stay in the boat. */}
      <Person look={ZEBEDEE} position={[family[0][0], DECK, family[0][1]]} rotationY={Math.PI} clip={step === 'stow' ? 'talk' : leading ? 'praise' : 'pull'} />
      <Person look={TOWNSFOLK[6]!} position={[family[1][0], DECK, family[1][1]]} rotationY={Math.PI - 0.4} clip="pull" />
      <Mate look={JAMES} at={[3.5, -21.9]} route={leading ? 'trail' : [[3.5, -21.9]]} rest={isPast(story, 'mend') ? 'idle' : 'reach'} face={isPast(story, 'mend') ? undefined : [5, -21.9]} height={shoreHeight} />

      <Mate name="jesus" solid look={JESUS_LOOK} at={WALK[0]!} route={WALK} upTo={leading ? 2 : isPast(story, 'stow') ? 1 : 0} pace={leading ? 2.3 : 1.7} height={shoreHeight} rest={verse === 'calledThem' || verse === 'comeAfterMe' ? 'bless' : step === 'mend' ? 'talk' : 'idle'} face={step === 'mend' && !verse ? [-15.6, -22.4] : undefined} />
      {/* Simon and Andrew were called first (verses 16-18) and already follow him. */}
      {([[PETER, -1.7, 1.1], [ANDREW, -2.1, -0.5]] as const).map(([look, dx, dz]) => {
        const places = WALK.map(([x, z], i): Spot3 => [x + (i === 2 ? -dx : dx), z + dz]);
        return <Mate key={dx} look={look} at={places[0]!} route={places} upTo={leading ? 2 : stowed ? 1 : 0} pace={leading ? 2.2 : 1.7} height={shoreHeight} face={step === 'mend' ? [-14, -23.4] : undefined} />;
      })}

      <Props name="stool" at={[[7.6, -23.4, 1, 0, BEACH]]} />
      <Props name="hamper" at={[[2, -25.3, 1, 0, BEACH], [-2.6, -25.4, 0.9, 1, BEACH]]} />
      <Small name="basket" at={[[8.6, -24.9, 1, 0, BEACH], [-7.4, -24.6, 1, 1, BEACH]]} />
      <Small name="fish" at={Array.from({ length: 9 }, (_, i) => [8.6 + Math.cos(i * 2.4) * 0.16, -24.9 + Math.sin(i * 2.4) * 0.16, 1, i, BEACH + 0.24 + i * 0.012] as const)} />
      {last !== undefined && <Effect key={last} kind="joy" position={[mend.targets[last]![0], BEACH + 0.6, mend.targets[last]![1] + 0.9]} />}
      <Markers />
    </ParticleField>
  );
}

/** A folded net, held in the arms or stowed in the boat. */
function Bundle({ low = false }: { low?: boolean }) {
  const built = useDisposable(() => {
    const s = new Shape();
    for (let i = 0; i < 5; i++) s.ball(0.2, ['#d9c8a2', '#cbb88e', '#e2d3b0'][i % 3]!, 'linen', { at: [(i - 2) * 0.16, (i % 2) * 0.06, 0], scale: [1.2, 0.55, 1] });
    return s.build();
  }, []);
  return <group position={low ? [0, 0.1, 0] : [0, 1.05, 0.4]} scale={low ? 1.6 : 1}><Solids built={built} /></group>;
}
