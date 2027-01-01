// Patrols. They walk, pause and look about. Nobody fights: being recognised just starts the step again.
import { useFrame } from '@react-three/fiber';
import { useRapier } from '@react-three/rapier';
import { useEffect, useMemo, useRef } from 'react';
import { AdditiveBlending, BufferGeometry, Color, DoubleSide, Float32BufferAttribute, MeshBasicMaterial, type Group, type Mesh } from 'three';
import { GUARDS } from '../data/disciples';
import type { Patrol, Vec2 } from '../data/towns';
import { TUNING } from '../data/tuning';
import { player } from '../game/runtime';
import { useGame } from '../game/store';
import { hidden, spotted } from '../game/stealth';
import { Feeler } from './climb';
import { actors, makeActor, play, type Actor } from './people/actors';
import { Shape, useDisposable } from './shape';
import { Solids } from './surfaces';

const S = TUNING.stealth;
interface Guard { actor: Actor; path: readonly Vec2[]; speed: number; leg: number; wait: number; seen: number; /** Heading when the pause began. */ ahead: number }

/** Everyone who is not a guard or the player. */
function* townspeople(): Generator<readonly [number, number]> {
  for (const a of actors) if (a.visible && (a.body === 'man' || a.body === 'woman')) yield [a.x, a.z];
}

/** A flat fan on the ground that shows where a guard is looking. */
function fan(): BufferGeometry {
  const half = Math.acos(S.cone);
  const pos: number[] = [];
  const color: number[] = [];
  const n = 16;
  for (let i = 0; i < n; i++) {
    const [a, b] = [-half + (i / n) * half * 2, -half + ((i + 1) / n) * half * 2];
    pos.push(0, 0, 0, Math.sin(a) * S.range, 0, Math.cos(a) * S.range, Math.sin(b) * S.range, 0, Math.cos(b) * S.range);
    color.push(0.7, 0.7, 0.7, 0.02, 0.02, 0.02, 0.02, 0.02, 0.02);
  }
  return new BufferGeometry().setAttribute('position', new Float32BufferAttribute(pos, 3)).setAttribute('color', new Float32BufferAttribute(color, 3));
}
const calm = new Color('#ffd98a');
const alarm = new Color('#ff5a36');

export function Guards({ patrols, active }: { patrols: readonly Patrol[]; active: boolean }) {
  const { world, rapier } = useRapier();
  const feeler = useMemo(() => new Feeler(world, rapier), [world, rapier]);
  const caught = useGame((s) => s.caught);
  const guards = useMemo<Guard[]>(() => patrols.map(({ path, kind, speed = S.guardSpeed }) => ({
    actor: makeActor(GUARDS[kind], { x: path[0]![0], z: path[0]![1], clip: 'spear' }), path, speed, leg: 1, wait: 0, seen: 0, ahead: 0,
  })), [patrols]);
  const cone = useDisposable(fan);
  const paints = useDisposable(() => {
    const list = patrols.map(() => new MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.5, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, fog: false }));
    return { list, dispose: () => list.forEach((m) => m.dispose()) };
  }, [patrols]);
  const spear = useDisposable(() => new Shape().cyl(0.016, 0.02, 2.1, '#b08a62', 'wood', { at: [0, 1.05, 0] }, 6).cyl(0.002, 0.035, 0.24, '#c9c6bd', 'ashlar', { at: [0, 2.2, 0] }, 6).build(), []);
  const cones = useRef<Array<Mesh | null>>([]);
  const spears = useRef<Array<Group | null>>([]);

  useEffect(() => {
    for (const g of guards) actors.add(g.actor);
    return () => { for (const g of guards) actors.delete(g.actor); };
  }, [guards]);
  // Every try begins with the patrols in the same places.
  useEffect(() => {
    if (!active) return;
    for (const g of guards) {
      const [[x, z], [nx, nz]] = [g.path[0]!, g.path[1]!];
      Object.assign(g, { leg: 1, wait: 0, seen: 0 });
      Object.assign(g.actor, { x, z, heading: Math.atan2(nx - x, nz - z) });
    }
    player.seen = 0;
  }, [guards, active, caught]);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, TUNING.maxFrame);
    const { story, screen, panel } = useGame.getState();
    // The town holds its breath while the map or the log is open.
    const held = panel !== null || screen !== 'play';
    const on = active && story.phase === 'play' && !held;
    player.blended = player.move === 'ground' && hidden(player.x, player.y, player.z, townspeople());
    let most = 0;
    guards.forEach((g, i) => {
      const a = g.actor;
      const [gx, gz] = g.path[g.leg]!;
      const d = Math.hypot(gx - a.x, gz - a.z);
      let face = Math.atan2(gx - a.x, gz - a.z);
      let moving = false;
      if (g.seen > 0.3) face = Math.atan2(player.x - a.x, player.z - a.z);
      else if (held) face = a.heading;
      else if (g.wait > 0) {
        g.wait -= dt;
        face = g.ahead + Math.sin(((S.pauseSeconds - g.wait) / S.pauseSeconds) * Math.PI * 2) * S.lookAngle;
        if (g.wait <= 0) g.leg = (g.leg + 1) % g.path.length;
      } else if (d < 0.15) Object.assign(g, { wait: S.pauseSeconds, ahead: a.heading });
      else {
        moving = true;
        const step = Math.min(d, g.speed * dt);
        a.x += ((gx - a.x) / d) * step;
        a.z += ((gz - a.z) / d) * step;
      }
      a.heading += Math.atan2(Math.sin(face - a.heading), Math.cos(face - a.heading)) * (1 - Math.exp(-4 * dt));
      play(a, moving ? 'spearWalk' : 'spear', { rate: moving ? g.speed / 1.4 : 1 });
      const seconds = on ? spotted({ x: a.x, y: a.y, z: a.z, heading: a.heading }, player) : Infinity;
      const sees = seconds < Infinity && feeler.clear(a.x, a.y + 1.6, a.z, player.x, player.y + 1.2, player.z);
      g.seen = Math.min(1, Math.max(0, g.seen + (sees ? dt / seconds : -dt / S.forgetSeconds)));
      most = Math.max(most, g.seen);
      const mesh = cones.current[i];
      if (mesh) {
        mesh.visible = on;
        mesh.position.set(a.x, 0.09, a.z);
        mesh.rotation.y = a.heading;
        paints.list[i]!.color.copy(calm).lerp(alarm, g.seen);
      }
      const shaft = spears.current[i];
      // Beside the raised right hand.
      shaft?.position.set(a.x - Math.cos(a.heading) * 0.34 + Math.sin(a.heading) * 0.3, 0, a.z + Math.sin(a.heading) * 0.34 + Math.cos(a.heading) * 0.3);
    });
    player.seen = most;
    if (most >= 1) {
      for (const g of guards) g.seen = 0;
      useGame.getState().getCaught();
    }
  }, -3);

  return guards.map((_, i) => (
    <group key={i}>
      <mesh ref={(m) => void (cones.current[i] = m)} geometry={cone} material={paints.list[i]!} visible={false} renderOrder={2} />
      <group ref={(o) => void (spears.current[i] = o)}><Solids built={spear} /></group>
    </group>
  ));
}
