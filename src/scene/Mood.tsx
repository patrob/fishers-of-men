// Time of day: a photographed sky, the light it gives, the sun, and haze in the air.
import { useFrame, useLoader, useThree } from '@react-three/fiber';
import { useDeferredValue, useEffect, useMemo, useRef } from 'react';
import { BackSide, Color, DataTexture, EquirectangularReflectionMapping, FogExp2, PMREMGenerator, ShaderMaterial, SRGBColorSpace, Texture, TextureLoader, type DirectionalLight, type Mesh, type WebGLRenderTarget } from 'three';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { player } from '../game/runtime';
import { useSun } from './sun';
import { usePreset } from '../game/settings';
import { blow } from './Props';
import { useDisposable } from './shape';

type Sky = 'night' | 'dawn' | 'morning' | 'day' | 'golden' | 'evening';
/** Compass angle of the sun inside each picture, in radians, as printed by scripts/optimize-assets.mjs. */
const SUN_IN: Record<Sky, number> = { night: 0.77, dawn: 0.63, morning: 0.62, day: 0.63, golden: 0.62, evening: 0.7 };

export interface MoodPreset {
  picture: Sky;
  /** Sun: compass angle (0 is +x, a quarter turn is +z), height in radians, colour and strength. */
  sun: readonly [angle: number, height: number, color: string, power: number];
  /** Light from the sky, and how bright the sky looks. */
  fill: number; glow: number;
  /** Colours the sky picture. */
  tint?: string;
  haze: string; density: number;
}

export const MOODS = {
  night: { picture: 'night', sun: [-2.2, 0.75, '#9db9ff', 1.25], fill: 0.42, glow: 0.62, tint: '#7f9cff', haze: '#0f1a34', density: 0.012 },
  dawn: { picture: 'dawn', sun: [-0.55, 0.3, '#ffc08a', 3.1], fill: 0.75, glow: 1.05, haze: '#e9b590', density: 0.011 },
  morning: { picture: 'morning', sun: [0.5, 0.62, '#ffe0b4', 3.6], fill: 0.8, glow: 1.1, haze: '#dccdb4', density: 0.0085 },
  day: { picture: 'day', sun: [0.75, 0.85, '#fff0d4', 3.9], fill: 0.8, glow: 1.1, haze: '#d3d8d6', density: 0.0075 },
  wind: { picture: 'golden', sun: [0.35, 0.72, '#ffd592', 4.3], fill: 0.8, glow: 1.15, haze: '#ecca94', density: 0.014 },
  golden: { picture: 'golden', sun: [2.75, 0.4, '#ffc27e', 4], fill: 0.75, glow: 1.1, haze: '#e6c195', density: 0.011 },
  evening: { picture: 'evening', sun: [2.9, 0.24, '#ff9f63', 3.1], fill: 0.85, glow: 1, haze: '#c98f74', density: 0.011 },
  /** The mountain when Jesus shone, and then the cloud that came over it. */
  glory: { picture: 'day', sun: [0.9, 0.95, '#fff6e2', 4.4], fill: 1.05, glow: 1.25, haze: '#fff3d8', density: 0.011 },
  cloud: { picture: 'day', sun: [0.9, 0.95, '#ffffff', 1.9], fill: 1.25, glow: 1.3, haze: '#f4f3ee', density: 0.075 },
} as const satisfies Record<string, MoodPreset>;
export type MoodName = keyof typeof MOODS;

const skyMaterial = () => new ShaderMaterial({
  side: BackSide, depthWrite: false, fog: false,
  uniforms: {
    a: { value: null as Texture | null }, b: { value: null as Texture | null }, mixed: { value: 1 }, turnA: { value: 0 }, turnB: { value: 0 }, glow: { value: 1 }, tint: { value: new Color('#ffffff') },
    haze: { value: new Color() }, sun: { value: new Color() }, toSun: { value: [0, 1, 0] },
  },
  vertexShader: 'varying vec3 v; void main(){ v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: /* glsl */ `varying vec3 v; uniform sampler2D a; uniform sampler2D b; uniform float mixed, turnA, turnB, glow; uniform vec3 haze; uniform vec3 tint; uniform vec3 sun; uniform vec3 toSun;
    vec3 look(sampler2D t, vec3 d, float turn) {
      float u = fract((atan(d.z, d.x) - turn) / 6.2831853 + 0.5);
      return textureGrad(t, vec2(u, asin(clamp(max(d.y, 0.004), -1.0, 1.0)) / 3.14159265 + 0.5), vec2(0.0), vec2(0.0)).rgb;
    }
    void main(){
      vec3 d = normalize(v);
      vec3 c = mix(look(a, d, turnA), look(b, d, turnB), mixed) * glow * tint;
      float near = pow(max(dot(d, normalize(toSun)), 0.0), 7.0);
      vec3 air = haze + sun * near * 0.35;
      gl_FragColor = vec4(mix(c, air, exp(-max(d.y, 0.0) * 11.0) * 0.92), 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});

const BASE = import.meta.env.BASE_URL;
/** Sky pictures and light. Skies already seen stay in memory while the scene lasts. */
function useSky(picture: Sky) {
  const gl = useThree((s) => s.gl);
  const image = useLoader(TextureLoader, `${BASE}skies/${picture}.webp`);
  const hdr = useLoader(HDRLoader, `${BASE}skies/${picture}.hdr`) as DataTexture;
  const light = useMemo<WebGLRenderTarget>(() => {
    image.colorSpace = SRGBColorSpace;
    hdr.mapping = EquirectangularReflectionMapping;
    const maker = new PMREMGenerator(gl);
    const target = maker.fromEquirectangular(hdr);
    maker.dispose();
    return target;
  }, [gl, image, hdr]);
  useEffect(() => () => light.dispose(), [light]);
  return { image, light: light.texture };
}

/** Changing `name` fades from one time of day to the next. */
export function Mood({ name: wanted }: { name: MoodName }) {
  // Deferred, so that while a new sky downloads the old one stays. Otherwise the whole scene would blink out.
  const name = useDeferredValue(wanted);
  const goal: MoodPreset = MOODS[name];
  const { scene } = useThree();
  const { shadowMap, effects } = usePreset();
  const setDisc = useSun((s) => s.setDisc);
  const { image, light } = useSky(goal.picture);
  const sun = useRef<DirectionalLight>(null);
  const dome = useRef<Mesh>(null);
  const disc = useRef<Mesh>(null);
  const sky = useDisposable(skyMaterial);
  const fog = useMemo(() => new FogExp2('#ffffff', 0.01), []);
  const now = useRef({ first: true, angle: 0, height: 1, power: 0, glow: 1, fill: 1 });
  const colors = useMemo(() => ({ sun: new Color(goal.sun[2]), haze: new Color(goal.haze), tint: new Color(goal.tint ?? '#ffffff') }), [goal]);

  useEffect(() => {
    const u = sky.uniforms;
    const turn = goal.sun[0] - SUN_IN[goal.picture];
    if (u['b']!.value !== image) {
      u['a']!.value = u['b']!.value ?? image;
      u['turnA']!.value = u['turnB']!.value;
      u['b']!.value = image;
      u['mixed']!.value = 0;
    }
    u['turnB']!.value = turn;
    scene.environment = light;
    scene.environmentRotation.set(0, -turn, 0);
    scene.fog = fog;
    return () => void (scene.environment = null);
  }, [scene, sky, image, light, goal, fog]);

  useFrame(({ camera, clock }, dt) => {
    const s = now.current;
    const k = s.first ? 1 : 1 - Math.exp(-1.2 * dt);
    s.first = false;
    const u = sky.uniforms;
    u['mixed']!.value = Math.min(1, u['mixed']!.value as number + (k === 1 ? 1 : dt * 0.5));
    s.angle += Math.atan2(Math.sin(goal.sun[0] - s.angle), Math.cos(goal.sun[0] - s.angle)) * k;
    s.height += (goal.sun[1] - s.height) * k;
    s.power += (goal.sun[3] - s.power) * k;
    s.glow += (goal.glow - s.glow) * k;
    s.fill += (goal.fill - s.fill) * k;
    u['glow']!.value = s.glow;
    scene.environmentIntensity = s.fill;
    fog.color.lerp(colors.haze, k);
    fog.density += (goal.density - fog.density) * k;
    (u['haze']!.value as Color).copy(fog.color);
    (u['tint']!.value as Color).lerp(colors.tint, k);
    dome.current?.position.copy(camera.position);
    blow(clock.elapsedTime);
    const light = sun.current;
    if (!light) return;
    light.color.lerp(colors.sun, k);
    light.intensity = s.power;
    (u['sun']!.value as Color).copy(light.color);
    const [dx, dy, dz] = [Math.cos(s.angle) * Math.cos(s.height), Math.sin(s.height), Math.sin(s.angle) * Math.cos(s.height)];
    u['toSun']!.value = [dx, dy, dz];
    disc.current?.position.set(camera.position.x + dx * 200, camera.position.y + dy * 200, camera.position.z + dz * 200);
    // The shadow box follows the player in whole-metre hops, which keeps shadow edges from crawling.
    const [x, z] = [Math.round(player.x), Math.round(player.z)];
    light.position.set(x + dx * 60, dy * 60, z + dz * 60);
    light.target.position.set(x, 0, z);
    light.target.updateMatrixWorld();
  });

  return (
    <>
      <mesh ref={dome} material={sky} renderOrder={-1} frustumCulled={false} name="sky"><sphereGeometry args={[240, 40, 20]} /></mesh>
      {effects && name !== 'night' && (
        <mesh ref={(m) => { disc.current = m; setDisc(m); }} frustumCulled={false}><sphereGeometry args={[5, 20, 12]} /><meshBasicMaterial color={goal.sun[2]} fog={false} transparent depthWrite={false} /></mesh>
      )}
      <directionalLight key={shadowMap} ref={sun} castShadow shadow-mapSize={[shadowMap, shadowMap]} shadow-bias={-0.0004} shadow-normalBias={0.05}>
        <orthographicCamera attach="shadow-camera" args={[-26, 26, 26, -26, 1, 110]} />
      </directionalLight>
    </>
  );
}
