import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import type { PointLight } from 'three';

/** An oil lamp's light, with a small flicker. */
export function Lamp({ at, power, distance = 13 }: { at: readonly [number, number, number]; power: number; distance?: number }) {
  const light = useRef<PointLight>(null);
  useFrame(({ clock }) => {
    if (light.current) light.current.intensity = power * (1 + Math.sin(clock.elapsedTime * 7) * 0.05);
  });
  return <pointLight ref={light} position={[...at]} color="#ffb35c" distance={distance} decay={1.8} />;
}
