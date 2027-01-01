import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import { AdditiveBlending, DoubleSide, type Group, ShaderMaterial, Color, MeshBasicMaterial, type Mesh } from 'three';
import { liveTargets, stepOf } from '../game/machine';
import { player } from '../game/runtime';
import { useStory } from '../game/store';
import { useDisposable } from './shape';

const GOLD = '#ffdf9a';

/** Light on every live target, tall enough to find over rooftops, and an arrow at the player's feet that points to the nearest one. */
export function Markers({ y = 0.06 }: { y?: number }) {
  const story = useStory();
  const step = stepOf(story);
  const live = story.acting === null ? liveTargets(story) : [];
  const arrow = useRef<Group>(null);
  const beams = useRef<Array<Mesh | null>>([]);
  const ring = useDisposable(() => new MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0.85, depthWrite: false, fog: false }), []);
  const beam = useDisposable(() => new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, uniforms: { tint: { value: new Color(GOLD) }, strength: { value: 0.3 } },
    vertexShader: 'varying float h; varying vec3 n; varying vec3 e; void main(){ h = uv.y; n = normalize(normalMatrix * normal); vec4 p = modelViewMatrix * vec4(position,1.0); e = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
    fragmentShader: 'varying float h; varying vec3 n; varying vec3 e; uniform vec3 tint; uniform float strength; void main(){ float a = pow(clamp(1.0 - h, 0.0, 1.0), 2.2) * pow(abs(dot(n, e)), 1.4) * strength; gl_FragColor = vec4(tint * a, a); }',
  }), []);

  useFrame(({ clock }) => {
    const pulse = Math.sin(clock.elapsedTime * 3.2);
    ring.opacity = 0.6 + pulse * 0.2;
    beam.uniforms['strength']!.value = 0.34 + pulse * 0.07;
    const a = arrow.current;
    if (!a || !step) return;
    let nearest = Infinity;
    for (const i of live) {
      const [x, z] = step.targets[i]!;
      const d = Math.hypot(x - player.x, z - player.z);
      // Close up, the light shortens so that it does not hide the people in it.
      if (beams.current[i]) beams.current[i]!.scale.y = Math.min(1, Math.max(0.12, (d - 3) / 16));
      if (d < nearest) {
        nearest = d;
        a.rotation.y = Math.atan2(x - player.x, z - player.z);
      }
    }
    a.visible = nearest < Infinity && nearest > (step.radius ?? 1.5) + 0.6 && player.move === 'ground';
    a.position.set(player.x, player.y + y + 0.03, player.z);
  });

  const radius = Math.min(step?.radius ?? 1.5, 1.9) * 0.55;
  const reach = step && step.targets.length > 0 && step.radius && step.radius > 2 ? 3.9 : 0.85;
  return (
    <>
      {step && live.map((i) => {
        const [x, z, up = 0] = step.targets[i]!;
        return (
          <group key={`${step.id}-${i}`} position={[x, up + y, z]}>
            <mesh rotation-x={-Math.PI / 2} material={ring} renderOrder={2}><ringGeometry args={[radius * 0.9, radius, 48]} /></mesh>
            <mesh ref={(m) => void (beams.current[i] = m)} material={beam} renderOrder={3}><cylinderGeometry args={[radius * 0.8, radius * 0.8, 16, 28, 1, true]} onUpdate={(g) => { if (!g.userData['raised']) { g.translate(0, 8, 0); g.userData['raised'] = true; } }} /></mesh>
          </group>
        );
      })}
      <group ref={arrow} visible={false}>
        <mesh position={[0, 0, reach]} rotation={[-Math.PI / 2, 0, Math.PI]} material={ring} renderOrder={2}>
          <circleGeometry args={[reach > 2 ? 0.34 : 0.17, 3, Math.PI / 2]} />
        </mesh>
      </group>
    </>
  );
}
