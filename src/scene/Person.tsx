import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import type { Group, Mesh } from 'three';
import type { Look } from '../data/disciples';
import { personParts } from './people';
import { paint } from './shape';

export type Gesture = 'rest' | 'carry' | 'bless' | 'pull' | 'speak';

interface Props {
  look: Look;
  name?: string;
  position?: [number, number, number];
  rotationY?: number;
  /** Read every frame: walking speed in m/s. */
  speed?: () => number;
  gesture?: Gesture;
  children?: ReactNode;
}

const ARMS: Record<Gesture, readonly [swing: number, lift: number]> = {
  rest: [-0.06, 0.14], carry: [-1.25, -0.12], bless: [-0.95, 0.42], pull: [-1.15, -0.1], speak: [-0.7, 0.3],
};

export function Person({ look, name = '', position = [0, 0, 0], rotationY = 0, speed, gesture = 'rest', children }: Props) {
  const parts = useMemo(() => personParts(look), [look]);
  useEffect(() => () => Object.values(parts).forEach((g) => g.dispose()), [parts]);
  const root = useRef<Group>(null);
  const armL = useRef<Mesh>(null);
  const armR = useRef<Mesh>(null);
  const footL = useRef<Mesh>(null);
  const footR = useRef<Mesh>(null);
  const stride = useRef(0);

  useFrame(({ clock }, dt) => {
    const v = speed?.() ?? 0;
    stride.current += dt * v * 2.6;
    const t = clock.elapsedTime;
    const pace = Math.min(1, v / 2.5);
    const swing = Math.sin(stride.current) * 0.6 * pace;
    const [rest, lift] = ARMS[gesture];
    const k = 1 - Math.exp(-9 * dt);
    const move = gesture === 'speak' ? Math.sin(t * 2.4) * 0.22 : gesture === 'pull' ? Math.sin(t * 9) * 0.35 : Math.sin(t * 1.3) * 0.025;
    const free = gesture === 'rest' ? swing : 0;
    if (armL.current && armR.current && footL.current && footR.current && root.current) {
      const l = armL.current.rotation;
      const r = armR.current.rotation;
      l.x += (rest + move - free - l.x) * k;
      r.x += (rest + (gesture === 'speak' ? -move : move) + free - r.x) * k;
      l.z += (-lift - l.z) * k;
      r.z += (lift - r.z) * k;
      footL.current.position.z = swing * 0.34;
      footR.current.position.z = -swing * 0.34;
      root.current.position.y = Math.abs(Math.sin(stride.current)) * 0.045 * pace;
    }
  });

  return (
    <group name={name} position={position} rotation-y={rotationY} scale={look.scale ?? 1}>
      <group ref={root}>
        <mesh geometry={parts.body} material={paint} castShadow />
        <mesh ref={armL} geometry={parts.armL} material={paint} position={[-0.24, 1.3, 0]} castShadow />
        <mesh ref={armR} geometry={parts.armR} material={paint} position={[0.24, 1.3, 0]} castShadow />
        <mesh ref={footL} geometry={parts.foot} material={paint} position={[-0.12, 0, 0]} />
        <mesh ref={footR} geometry={parts.foot} material={paint} position={[0.12, 0, 0]} />
        {children}
      </group>
    </group>
  );
}
