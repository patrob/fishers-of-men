// Beat 6: Peter is led out of prison by night (Acts 12:5-17).
import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import type { Group, PointLight } from 'three';
import type { BeatDef } from '../data/beats';
import { ANGEL_LOOK, GUARDS, TOWNSFOLK } from '../data/disciples';
import { PATROLS } from '../data/towns';
import { isPast, stepOf } from '../game/machine';
import { clock, player } from '../game/runtime';
import { useStory } from '../game/store';
import { CameraRig } from '../scene/CameraRig';
import { Guards } from '../scene/Guards';
import { Jerusalem } from '../scene/Jerusalem';
import { Markers } from '../scene/Marker';
import { Mood } from '../scene/Mood';
import { Block, Walker } from '../scene/Movers';
import { Effect, ParticleField } from '../scene/Particles';
import { play } from '../scene/people/actors';
import { Crowd } from '../scene/people/Crowd';
import { Person, useActor } from '../scene/people/Person';
import { Props } from '../scene/Props';
import { Shape, useDisposable } from '../scene/shape';
import { Solids } from '../scene/surfaces';

const CELL = { x: -41.2, z: -5.2, w: 5.4, d: 4.8, h: 3.4 };
const GATE_X = CELL.x + CELL.w / 2;
/** Mary's yard: four low walls close the lanes around her door. */
const YARD = { x: -25.2, z: 5.9 };
const YARD_WALLS = [[YARD.x - 3.9, YARD.z, 0.35, 2.6], [YARD.x + 3.9, YARD.z, 0.35, 2.6], [YARD.x, YARD.z - 3.9, 2.6, 0.35], [YARD.x, YARD.z + 3.9, 2.6, 0.35]] as const;

/** The angel stands by Peter, goes ahead to the gate, and is gone. */
function Angel() {
  const story = useStory();
  const step = stepOf(story)?.id;
  const actor = useActor(ANGEL_LOOK, { x: CELL.x - 0.4, z: CELL.z - 1.3, heading: 1 });
  const light = useRef<PointLight>(null);
  useFrame((_, dt) => {
    const leading = step === 'gate';
    const gone = step !== 'light' && step !== 'gate';
    const [gx, gz] = leading ? [GATE_X + 3.4, CELL.z - 1.1] : [CELL.x - 0.4, CELL.z - 1.3];
    const d = Math.hypot(gx - actor.x, gz - actor.z);
    const v = d > 0.1 && !gone ? 1.7 : 0;
    if (v) {
      actor.x += ((gx - actor.x) / d) * v * dt;
      actor.z += ((gz - actor.z) / d) * v * dt;
    }
    const face = v ? Math.atan2(gx - actor.x, gz - actor.z) : Math.atan2(player.x - actor.x, player.z - actor.z);
    actor.heading += Math.atan2(Math.sin(face - actor.heading), Math.cos(face - actor.heading)) * (1 - Math.exp(-5 * dt));
    play(actor, v ? 'stroll' : 'bless', { rate: v ? 1.3 : 1, fade: 0.4 });
    actor.visible = !gone;
    if (light.current) {
      const goal = gone ? 0 : step === 'light' ? 34 * Math.min(1, clock.action * 3) : 34;
      light.current.intensity += (goal - light.current.intensity) * (1 - Math.exp(-3 * dt));
      light.current.position.set(actor.x, 2, actor.z);
    }
  }, -3);
  return <pointLight ref={light} color="#fff0cf" distance={15} decay={1.6} intensity={0} />;
}

function Gate({ open }: { open: boolean }) {
  const leaf = useRef<Group>(null);
  const bars = useDisposable(() => {
    const s = new Shape();
    for (let i = 0; i <= 8; i++) s.cyl(0.028, 0.028, 2.4, '#4a4641', 'ashlar', { at: [0, 1.2, 0.1 + i * 0.16] }, 7);
    for (const y of [0.15, 1.2, 2.3]) s.box([0.05, 0.08, 1.45], '#45413c', 'ashlar', { at: [0, y, 0.74] });
    return s.build();
  }, []);
  useFrame((_, dt) => {
    if (leaf.current) leaf.current.rotation.y += ((open ? 1.75 : 0) - leaf.current.rotation.y) * (1 - Math.exp(-1.6 * dt));
  });
  return <group ref={leaf} position={[GATE_X, 0, CELL.z - 0.74]}><Solids built={bars} /></group>;
}

export default function Prison({ beat }: { beat: BeatDef }) {
  const story = useStory();
  const step = stepOf(story)?.id;
  const out = isPast(story, 'light');
  const welcomed = isPast(story, 'knock');
  const free = isPast(story, 'gate');

  const jail = useDisposable(() => {
    const s = new Shape();
    const { x, z, w, d, h } = CELL;
    s.box([w, 0.06, d], '#b3a58c', 'rubble', { at: [x, 0.02, z] });
    s.box([w + 0.8, h, 0.4], '#d8cbb0', 'stone', { at: [x, h / 2, z - d / 2 - 0.2] }).box([w + 0.8, h, 0.4], '#d8cbb0', 'stone', { at: [x, h / 2, z + d / 2 + 0.2] }).box([0.4, h, d], '#d8cbb0', 'stone', { at: [x - w / 2 - 0.2, h / 2, z] });
    for (const k of [-1, 1]) s.box([0.4, h, d / 2 - 0.75], '#d8cbb0', 'stone', { at: [GATE_X, h / 2, z + k * (d / 4 + 0.375)] });
    s.box([0.4, h - 2.45, 1.5], '#d8cbb0', 'stone', { at: [GATE_X, (h + 2.45) / 2, z] }).box([w + 1, 0.3, d + 1], '#cbbd9f', 'stone', { at: [x, h + 0.15, z] });
    // Straw to sleep on, and two chains on the wall.
    s.box([1.9, 0.09, 1], '#d9b66a', 'linen', { at: [x + 0.2, 0.08, z], rot: [0, 0.1, 0] });
    for (const k of [-0.5, 0.5]) for (let i = 0; i < 6; i++) s.cyl(0.035, 0.035, 0.1, '#4d4a46', 'ashlar', { at: [x - w / 2 + 0.06, 1.5 - i * 0.12, z + k], rot: [0, (i % 2) * 1.57, 0] }, 6);
    for (const [wx, wz, ww, wd] of YARD_WALLS) s.box([ww, 2.3, wd], '#ead8b6', 'rubble', { at: [wx, 1.15, wz], foot: true }).box([ww + 0.15, 0.1, wd + 0.1], '#f4e6ca', 'stone', { at: [wx, 2.34, wz] });
    // Mary's door, on the house to the west.
    s.box([0.12, 2, 1.1], '#a88360', 'wood', { at: [-25.98, 1, 7.6] }).box([0.18, 0.18, 1.5], '#f4e6ca', 'stone', { at: [-25.95, 2.1, 7.6] });
    return s.build();
  }, []);

  return (
    <ParticleField>
      <Mood name="night" />
      <CameraRig yaw={-Math.PI / 2} focus={step === 'light' || (out && !free && story.phase === 'verse') ? [CELL.x - 0.4, 0, CELL.z - 1.3] : welcomed ? [-25.6, 0, 8.4] : undefined} />
      <Jerusalem beat={beat} strollers={0}>
        <Block at={[CELL.x, 0, CELL.z - CELL.d / 2 - 0.2]} size={[CELL.w + 0.8, CELL.h, 0.4]} />
        <Block at={[CELL.x, 0, CELL.z + CELL.d / 2 + 0.2]} size={[CELL.w + 0.8, CELL.h, 0.4]} />
        <Block at={[CELL.x - CELL.w / 2 - 0.2, 0, CELL.z]} size={[0.4, CELL.h, CELL.d]} />
        {[-1, 1].map((k) => <Block key={k} at={[GATE_X, 0, CELL.z + k * (CELL.d / 4 + 0.375)]} size={[0.4, CELL.h, CELL.d / 2 - 0.75]} />)}
        <Block at={[CELL.x, CELL.h, CELL.z]} size={[CELL.w + 1, 0.3, CELL.d + 1]} />
        {!out && <Block at={[GATE_X, 0, CELL.z]} size={[0.3, CELL.h, 1.5]} />}
        {YARD_WALLS.map(([x, z, w, d]) => <Block key={`${x},${z}`} at={[x, 0, z]} size={[w, 2.35, d]} />)}
      </Jerusalem>
      <Solids built={jail} />
      <Gate open={out} />
      <Walker beat={beat} heading={Math.PI / 2} gesture={step === 'light' ? 'wake' : story.acting !== null ? 'reach' : welcomed ? 'talk' : undefined} gestureRate={step === 'light' ? 0.34 : 1} />
      <Angel />
      {/* The guards who "kept the prison" (verse 6). Acts does not say they slept; the game imagines it. */}
      <Person look={GUARDS.roman} position={[GATE_X + 1, 0, CELL.z - 2.2]} rotationY={1.6} clip="seat" />
      <Person look={GUARDS.roman} position={[GATE_X + 1, 0, CELL.z + 2.2]} rotationY={1.4} clip="seat" />
      <Props name="crate" at={[[GATE_X + 0.72, CELL.z - 2.2, 0.85], [GATE_X + 0.72, CELL.z + 2.2, 0.85]]} />
      <Guards patrols={PATROLS.prison} active={step === 'sneak'} />
      {welcomed && <Crowd looks={TOWNSFOLK} members={[{ x: -25.5, z: 8.3, heading: Math.PI, look: 7, pose: 'raise' }, { x: -24.6, z: 8.7, heading: Math.PI, look: 2, pose: 'stand' }, { x: -24, z: 7.9, heading: -2.6, look: 3, pose: 'raise' }]} />}
      {welcomed && <><Effect kind="joy" position={[-25.3, 0.8, 7.6]} /><pointLight position={[-25.2, 2, 7.8]} color="#ffb35c" intensity={16} distance={9} /></>}
      <pointLight position={[-25.6, 2.2, 6.9]} color="#ffae58" intensity={5} distance={7} />
      <pointLight position={[-33, 2.6, -8]} color="#ffae58" intensity={9} distance={11} />
      <Markers />
    </ParticleField>
  );
}
