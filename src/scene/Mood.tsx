import { Stars } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { BackSide, Color, Fog, ShaderMaterial, type DirectionalLight, type HemisphereLight, type Mesh } from 'three';
import { player } from '../game/runtime';
import { useDisposable } from './shape';

export interface MoodPreset {
  top: string; horizon: string; fog: [near: number, far: number];
  sun: string; sunPower: number; sunFrom: [number, number, number];
  sky: string; ground: string; fill: number; stars?: boolean;
}

export const MOODS = {
  night: { top: '#0b1740', horizon: '#2c4a7c', fog: [26, 78], sun: '#a9c4ff', sunPower: 1.9, sunFrom: [-7, 14, 4], sky: '#86a0dc', ground: '#2a3a60', fill: 1.9, stars: true },
  dawn: { top: '#4a79b8', horizon: '#ffc59a', fog: [30, 95], sun: '#ffd0a0', sunPower: 2.4, sunFrom: [12, 9, -8], sky: '#ffd9c0', ground: '#5d6b80', fill: 1.6 },
  morning: { top: '#3f93cf', horizon: '#ffe6bd', fog: [34, 105], sun: '#ffe9c4', sunPower: 2.8, sunFrom: [10, 15, 7], sky: '#d9ecff', ground: '#9a8a66', fill: 1.7 },
  day: { top: '#3a8fd0', horizon: '#d8efff', fog: [36, 110], sun: '#fff2d6', sunPower: 2.9, sunFrom: [8, 17, 8], sky: '#dff0ff', ground: '#a8926a', fill: 1.75 },
  wind: { top: '#4d78b4', horizon: '#ffd98f', fog: [30, 95], sun: '#ffd68a', sunPower: 3.2, sunFrom: [2, 18, 5], sky: '#ffe7b8', ground: '#a07a50', fill: 1.8 },
  evening: { top: '#3b3c7a', horizon: '#ff9e66', fog: [28, 90], sun: '#ffb070', sunPower: 2.1, sunFrom: [-13, 9, 6], sky: '#c9a2c0', ground: '#6b5060', fill: 1.5 },
} as const satisfies Record<string, MoodPreset>;
export type MoodName = keyof typeof MOODS;

const skyMaterial = () => new ShaderMaterial({
  side: BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: new Color() }, horizon: { value: new Color() } },
  vertexShader: 'varying vec3 v; void main(){ v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `varying vec3 v; uniform vec3 top; uniform vec3 horizon;
    void main(){ float h = clamp(normalize(v).y * 2.2, 0.0, 1.0); gl_FragColor = vec4(mix(horizon, top, pow(h, 0.7)), 1.0);
      #include <colorspace_fragment>
    }`,
});

/** Sky, fog and light for a scene. Changing `name` fades from one mood to the next. */
export function Mood({ name, shadows = true }: { name: MoodName; shadows?: boolean }) {
  const preset: MoodPreset = MOODS[name];
  const { scene } = useThree();
  const sun = useRef<DirectionalLight>(null);
  const hemi = useRef<HemisphereLight>(null);
  const dome = useRef<Mesh>(null);
  const material = useDisposable(skyMaterial);
  const fog = useMemo(() => new Fog('#ffffff', 30, 90), []);
  const first = useRef(true);
  const goal = useMemo(() => ({
    top: new Color(preset.top), horizon: new Color(preset.horizon), sun: new Color(preset.sun), sky: new Color(preset.sky), ground: new Color(preset.ground),
  }), [preset]);

  useFrame(({ camera }, dt) => {
    const k = first.current ? 1 : 1 - Math.exp(-1.4 * dt);
    first.current = false;
    scene.fog = fog;
    (material.uniforms['top']!.value as Color).lerp(goal.top, k);
    (material.uniforms['horizon']!.value as Color).lerp(goal.horizon, k);
    fog.color.lerp(goal.horizon, k);
    fog.near += (preset.fog[0] - fog.near) * k;
    fog.far += (preset.fog[1] - fog.far) * k;
    dome.current?.position.copy(camera.position);
    if (sun.current && hemi.current) {
      sun.current.color.lerp(goal.sun, k);
      sun.current.intensity += (preset.sunPower - sun.current.intensity) * k;
      hemi.current.color.lerp(goal.sky, k);
      hemi.current.groundColor.lerp(goal.ground, k);
      hemi.current.intensity += (preset.fill - hemi.current.intensity) * k;
      // The shadow box follows the player in whole-metre hops, which keeps shadow edges from crawling.
      const x = Math.round(player.x);
      const z = Math.round(player.z) - 3;
      sun.current.position.set(x + preset.sunFrom[0], preset.sunFrom[1], z + preset.sunFrom[2]);
      sun.current.target.position.set(x, 0, z);
      sun.current.target.updateMatrixWorld();
    }
  });

  return (
    <>
      <mesh ref={dome} material={material} renderOrder={-1} frustumCulled={false}><sphereGeometry args={[150, 20, 12]} /></mesh>
      {preset.stars && <Stars radius={95} depth={20} count={900} factor={5} fade speed={0.4} />}
      <hemisphereLight ref={hemi} />
      <directionalLight ref={sun} castShadow={shadows} shadow-mapSize={[1024, 1024]} shadow-bias={-0.0006} shadow-normalBias={0.04}>
        <orthographicCamera attach="shadow-camera" args={[-19, 19, 19, -19, 1, 48]} />
      </directionalLight>
    </>
  );
}
