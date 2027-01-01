import { useFrame } from '@react-three/fiber';
import { useMemo } from 'react';
import { useDisposable } from './shape';
import { Color, PlaneGeometry, ShaderMaterial, UniformsLib, UniformsUtils, Vector3 } from 'three';

const PALETTES = {
  night: { deep: '#0f2450', light: '#2f5c96', glint: '#cfe0ff' },
  day: { deep: '#1f7ba3', light: '#67c0cf', glint: '#fff6dc' },
};

/** Faceted low-poly water. Waves are computed on the GPU. */
export function Water({ tone, position = [0, 0, 0], size = [150, 110] }: { tone: keyof typeof PALETTES; position?: [number, number, number]; size?: [number, number] }) {
  const geometry = useDisposable(() => new PlaneGeometry(size[0], size[1], Math.round(size[0] / 1.9), Math.round(size[1] / 1.9)).rotateX(-Math.PI / 2), [size[0], size[1]]);
  const material = useDisposable(() => new ShaderMaterial({
    fog: true,
    uniforms: UniformsUtils.merge([UniformsLib.fog, {
      time: { value: 0 }, deep: { value: new Color(PALETTES.day.deep) }, light: { value: new Color(PALETTES.day.light) },
      glint: { value: new Color(PALETTES.day.glint) }, sun: { value: new Vector3(0.35, 0.55, -0.6).normalize() },
    }]),
    vertexShader: `uniform float time; varying vec3 vWorld; varying float vWave; varying vec3 vView;
      #include <fog_pars_vertex>
      void main(){
        vec4 w = modelMatrix * vec4(position, 1.0);
        float a = sin(w.x*.55 + time*1.1)*.09 + sin(w.z*.7 - time*.9 + w.x*.2)*.08 + sin((w.x+w.z)*1.3 + time*1.7)*.035;
        w.y += a; vWave = a; vWorld = w.xyz;
        vec4 mvPosition = viewMatrix * w; vView = -mvPosition.xyz;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform vec3 deep; uniform vec3 light; uniform vec3 glint; uniform vec3 sun; varying vec3 vWorld; varying float vWave; varying vec3 vView;
      #include <fog_pars_fragment>
      void main(){
        vec3 n = normalize(cross(dFdx(vWorld), dFdy(vWorld))); if (n.y < 0.0) n = -n;
        vec3 eye = normalize(cameraPosition - vWorld);
        float spec = pow(max(dot(reflect(-sun, n), eye), 0.0), 70.0);
        float tint = clamp(vWave*1.6 + .4 + n.x*2.4 + n.z*1.5, 0.0, 1.0);
        gl_FragColor = vec4(mix(deep, light, tint) + glint*spec*.4, 1.0);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  }), []);
  const goal = useMemo(() => ({ deep: new Color(PALETTES[tone].deep), light: new Color(PALETTES[tone].light), glint: new Color(PALETTES[tone].glint) }), [tone]);
  useFrame(({ clock }, dt) => {
    material.uniforms['time']!.value = clock.elapsedTime;
    const k = clock.elapsedTime < 0.5 ? 1 : 1 - Math.exp(-1.4 * dt);
    for (const key of ['deep', 'light', 'glint'] as const) (material.uniforms[key]!.value as Color).lerp(goal[key], k);
  });
  return <mesh geometry={geometry} material={material} position={position} />;
}

/** Roughly how high the boat rides at time t. */
export const swell = (t: number, x: number, z: number): number => Math.sin(x * 0.55 + t * 1.1) * 0.06 + Math.sin(z * 0.7 - t * 0.9) * 0.05;
