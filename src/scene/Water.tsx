import { useFrame } from '@react-three/fiber';
import { MeshStandardMaterial, PlaneGeometry, type WebGLProgramParametersWithUniforms } from 'three';
import { useDisposable } from './shape';

/** Lake or harbour water: the graphics chip moves the swell, and ripples bend what the sky reflects. */
export function Water({ position = [0, 0, 0], size = [170, 130], color = '#123c47', sheen = 1.5, shore }: { position?: [number, number, number]; size?: [number, number]; color?: string; /** How strongly the sky shows in it. */ sheen?: number; shore?: number }) {
  const geometry = useDisposable(() => new PlaneGeometry(size[0], size[1], Math.round(size[0] / 1.6), Math.round(size[1] / 1.6)).rotateX(-Math.PI / 2), [size[0], size[1]]);
  const { material, time } = useDisposable(() => {
    const clock = { value: 0 };
    const m = new MeshStandardMaterial({ color, roughness: 0.16, metalness: 0, envMapIntensity: sheen, transparent: shore !== undefined });
    m.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
      shader.uniforms['time'] = clock;
      shader.uniforms['shore'] = { value: shore ?? -9999 };
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float time; varying vec3 vSea;').replace('#include <begin_vertex>', `
        vec3 transformed = position;
        vec3 at = (modelMatrix * vec4(position, 1.0)).xyz;
        transformed.y += sin(at.x * 0.55 + time * 1.1) * 0.06 + sin(at.z * 0.7 - time * 0.9) * 0.05;
        vSea = at;`);
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
        uniform float time; uniform float shore; varying vec3 vSea;
        vec2 ripple(vec2 p, vec2 d, float k, float speed, float a) { return d * k * a * cos(dot(p, d) * k + time * speed); }`)
        .replace('#include <normal_fragment_maps>', `
        float far = length(vViewPosition);
        vec2 p = vSea.xz;
        p += 0.35 * vec2(sin(p.y * 0.9 + time * 0.5), sin(p.x * 0.8 - time * 0.4));
        vec2 g = ripple(p, vec2(0.8, 0.6), 0.9, 1.2, 0.05) + ripple(p, vec2(-0.5, 0.86), 1.7, 1.7, 0.028) + ripple(p, vec2(0.97, -0.24), 2.9, 2.1, 0.014);
        float fine = smoothstep(46.0, 8.0, far);
        g += fine * (ripple(p, vec2(0.3, 0.95), 5.3, 3.1, 0.0075) + ripple(p, vec2(-0.9, 0.43), 7.7, 3.7, 0.005) + ripple(p, vec2(0.66, -0.75), 12.0, 4.6, 0.0026) + ripple(p, vec2(-0.2, -0.98), 17.0, 5.6, 0.0016));
        normal = normalize((viewMatrix * vec4(-g.x, 1.0, -g.y, 0.0)).xyz);`)
        .replace('#include <opaque_fragment>', `
        float edge = vSea.z - shore - sin(vSea.x * 0.21) * 1.1 + abs(vSea.x) * 0.03;
        diffuseColor.a = shore < -999.0 ? 1.0 : smoothstep(-0.6, 5.0, edge) * 0.65 + 0.35;
        float foam = smoothstep(0.75, 0.0, abs(edge + 0.25 + sin(vSea.x * 1.7 + time) * 0.22 + sin(time * 0.7) * 0.3));
        outgoingLight = mix(outgoingLight, vec3(0.8), shore < -999.0 ? 0.0 : foam * 0.45);
        #include <opaque_fragment>`);
    };
    return { material: m, time: clock, dispose: () => m.dispose() };
  }, [color, sheen, shore]);
  useFrame((s) => void (time.value = s.clock.elapsedTime));
  return <mesh geometry={geometry} material={material} position={position} receiveShadow />;
}

/** How high a boat rides at time t. Matches the swell in the shader. */
export const swell = (t: number, x: number, z: number): number => Math.sin(x * 0.55 + t * 1.1) * 0.06 + Math.sin(z * 0.7 - t * 0.9) * 0.05;
