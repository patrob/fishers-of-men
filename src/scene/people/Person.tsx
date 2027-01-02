import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import type { Group } from 'three';
import type { Look } from '../../data/disciples';
import { actors, dress, makeActor, play, type Actor } from './actors';
import type { ClipName } from './motion';

/** Puts an actor on stage while the component is mounted. */
export function useActor(look: Look, at: Partial<Actor> = {}): Actor {
  const actor = useMemo(() => makeActor(look, at), []); // eslint-disable-line react-hooks/exhaustive-deps -- made once: `at` only sets the starting place, and new clothes must not send anyone back to it
  useEffect(() => dress(actor, look), [actor, look]);
  useEffect(() => {
    actors.add(actor);
    return () => void actors.delete(actor);
  }, [actor]);
  return actor;
}

interface Props {
  look: Look;
  /** Names the object in the scene, for tests. */
  name?: string;
  position?: readonly [number, number, number];
  rotationY?: number;
  clip?: ClipName;
  /** Things held or worn, in the person's own space. */
  children?: ReactNode;
}

/** Somebody who stays in one place. */
export function Person({ look, name = '', position = [0, 0, 0], rotationY = 0, clip = 'idle', children }: Props) {
  const [x, y, z] = position;
  const actor = useActor(look, { x, y, z, heading: rotationY, clip });
  useEffect(() => void Object.assign(actor, { x, y, z }), [actor, x, y, z]);
  useEffect(() => play(actor, clip, { fade: 0.4 }), [actor, clip]);
  useFrame((_, dt) => {
    const d = Math.atan2(Math.sin(rotationY - actor.heading), Math.cos(rotationY - actor.heading));
    actor.heading += d * (1 - Math.exp(-5 * dt));
  }, -3);
  return <group name={name} position={[x, y, z]} rotation-y={rotationY}>{children}</group>;
}

/** Keeps a group at an actor's feet, for things they carry. */
export function Follow({ actor, children }: { actor: Actor; children: ReactNode }) {
  const ref = useRef<Group>(null);
  useFrame(() => {
    ref.current?.position.set(actor.x, actor.y, actor.z);
    if (ref.current) ref.current.rotation.y = actor.heading;
  }, -1);
  return <group ref={ref}>{children}</group>;
}
