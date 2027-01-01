import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import { AdditiveBlending, DoubleSide, type Group, MeshBasicMaterial } from 'three';
import { liveTargets, stepOf } from '../game/machine';
import { player } from '../game/runtime';
import { useStory } from '../game/store';
import { useDisposable } from './shape';

const GOLD = '#ffd36b';

/** Glowing rings on every live target, and a small arrow circling the player that points to the nearest one. */
export function Markers({ y = 0.06 }: { y?: number }) {
  const story = useStory();
  const step = stepOf(story);
  const live = story.acting === null ? liveTargets(story) : [];
  const arrow = useRef<Group>(null);
  const beam = useDisposable(() => new MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0.2, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, fog: false }), []);
  const ring = useDisposable(() => new MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0.85, depthWrite: false, fog: false }), []);

  useFrame(({ clock }) => {
    ring.opacity = 0.65 + Math.sin(clock.elapsedTime * 3.2) * 0.25;
    beam.opacity = 0.17 + Math.sin(clock.elapsedTime * 3.2) * 0.06;
    const a = arrow.current;
    if (!a || !step) return;
    let nearest = Infinity;
    for (const i of live) {
      const [x, z] = step.targets[i]!;
      const d = Math.hypot(x - player.x, z - player.z);
      if (d < nearest) {
        nearest = d;
        a.rotation.y = Math.atan2(x - player.x, z - player.z);
      }
    }
    a.visible = nearest < Infinity && nearest > (step.radius ?? 1.5) + 0.6;
    a.position.set(player.x, y + 0.08, player.z);
  });

  const radius = Math.min(step?.radius ?? 1.5, 1.9) * 0.62;
  const reach = step && step.targets.length > 0 && step.radius && step.radius > 2 ? 2.5 : 1.15;
  return (
    <>
      {step && live.map((i) => {
        const [x, z] = step.targets[i]!;
        return (
          <group key={`${step.id}-${i}`} position={[x, y, z]}>
            <mesh rotation-x={-Math.PI / 2} material={ring} renderOrder={2}><ringGeometry args={[radius * 0.84, radius, 32]} /></mesh>
            <mesh position-y={0.45} material={beam} renderOrder={3}><cylinderGeometry args={[radius * 0.92, radius * 0.92, 0.9, 24, 1, true]} /></mesh>
          </group>
        );
      })}
      <group ref={arrow} visible={false}>
        <mesh position={[0, 0, reach]} rotation={[-Math.PI / 2, 0, Math.PI]} material={ring} renderOrder={2}>
          <circleGeometry args={[0.3, 3, Math.PI / 2]} />
        </mesh>
      </group>
    </>
  );
}
