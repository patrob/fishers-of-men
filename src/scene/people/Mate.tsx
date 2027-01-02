// People who walk with the player: along a route, or in the player's own footsteps.
import { useFrame } from '@react-three/fiber';
import { useLayoutEffect, useRef } from 'react';
import { CylinderCollider, RigidBody, type RapierRigidBody } from '@react-three/rapier';
import type { Group } from 'three';
import type { Spot3, Vec2 } from '../../data/beats';
import type { Look } from '../../data/disciples';
import { TUNING } from '../../data/tuning';
import { player } from '../../game/runtime';
import { GROUP } from '../physics';
import { play } from './actors';
import type { ClipName } from './motion';
import { useActor } from './Person';

/** The player's trail, one point every 40 cm. */
const footsteps = {
  points: [] as Vec2[],
  record() {
    const last = this.points[0];
    if (!last || Math.hypot(last[0] - player.x, last[1] - player.z) > 0.4) this.points = [[player.x, player.z] as Vec2, ...this.points].slice(0, 40);
  },
  at(order: number): Vec2 {
    return this.points[Math.min(this.points.length - 1, 3 + order * 3)] ?? [player.x, player.z];
  },
};
/** Put one in a scene where somebody follows the player. */
export function Trail() {
  useLayoutEffect(() => void (footsteps.points = []), []);
  useFrame(() => footsteps.record());
  return null;
}

interface Props {
  look: Look;
  /** Names them in the scene, for tests. */
  name?: string;
  at: Spot3;
  /** Places to pass through in turn, or the player's trail. */
  route: readonly Spot3[] | 'trail';
  /** Walk no further along the route than this place. */
  upTo?: number;
  /** Place in the line of followers. */
  order?: number;
  pace?: number;
  /** What they look at when they stop. The player, if not given. */
  face?: Vec2 | undefined;
  rest?: ClipName;
  /** Leaps for joy. */
  leaping?: boolean;
  height?: (x: number, z: number) => number;
  /** Nobody walks through them, even on the move. */
  solid?: boolean;
}

export function Mate({ look, name = '', at, route, upTo = Infinity, order = 0, pace = TUNING.sprintSpeed * 0.95, face, rest = 'idle', leaping = false, height, solid = false }: Props) {
  const last = route === 'trail' ? 0 : Math.min(upTo, route.length - 1);
  // Changing the picture quality builds the scene again: whoever had set off is put where they were going.
  const from = useRef(route !== 'trail' && last > 0 ? route[last]! : at).current;
  const actor = useActor(look, { x: from[0], z: from[1], y: from[2] ?? height?.(from[0], from[1]) ?? 0, heading: Math.atan2(player.x - from[0], player.z - from[1]), clip: rest });
  const me = useRef({ speed: 0, leg: last });
  const tag = useRef<Group>(null);
  const body = useRef<RapierRigidBody>(null);
  const begin = useRef<[number, number, number]>([actor.x, actor.y, actor.z]).current;
  useFrame(({ clock }, rawDt) => {
    const dt = Math.min(rawDt, TUNING.maxFrame);
    const s = me.current;
    s.leg = Math.min(s.leg, last);
    const goal = route === 'trail' ? footsteps.at(order) : route[s.leg]!;
    const [dx, dz] = [goal[0] - actor.x, goal[1] - actor.z];
    const d = Math.hypot(dx, dz);
    const passing = route !== 'trail' && s.leg < last;
    if (passing && d < 0.3) s.leg += 1;
    const wanted = d < 0.12 ? 0 : passing ? pace : Math.min(pace, d * 3);
    s.speed += (wanted - s.speed) * (1 - Math.exp(-8 * dt));
    if (d > 0.01) {
      const move = Math.min(d, s.speed * dt);
      actor.x += (dx / d) * move;
      actor.z += (dz / d) * move;
    }
    const v = s.speed;
    const floor = height?.(actor.x, actor.z) ?? goal[2] ?? 0;
    actor.y = floor + (leaping ? Math.abs(Math.sin(clock.elapsedTime * 4.6)) * 0.32 : 0);
    tag.current?.position.set(actor.x, actor.y, actor.z);
    body.current?.setNextKinematicTranslation({ x: actor.x, y: actor.y, z: actor.z });
    const turn = v > 0.4 ? Math.atan2(dx, dz) : face ? Math.atan2(face[0] - actor.x, face[1] - actor.z) : Math.atan2(player.x - actor.x, player.z - actor.z);
    actor.heading += Math.atan2(Math.sin(turn - actor.heading), Math.cos(turn - actor.heading)) * (1 - Math.exp(-6 * dt));
    if (v < 0.35) play(actor, rest, { fade: 0.5 });
    else if (v < 2.1) play(actor, 'walk', { rate: v / 1.45 });
    else if (v < 5.2) play(actor, 'jog', { rate: v / 3.7 });
    else play(actor, 'sprint', { rate: v / 6.4 });
  }, -3);
  return (
    <>
      <group ref={tag} name={name} />
      {solid && <RigidBody ref={body} type="kinematicPosition" colliders={false} position={begin}><CylinderCollider args={[1, 0.38]} position={[0, 1, 0]} collisionGroups={GROUP.people} /></RigidBody>}
    </>
  );
}
