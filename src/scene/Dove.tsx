import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import { BufferGeometry, DoubleSide, Float32BufferAttribute, type Group, type Mesh } from 'three';
import { dove } from './CameraRig';
import { useDisposable } from './shape';

/** One wing: a swept, slightly cupped fan of triangles. */
function wing(side: number): BufferGeometry {
  const rows = [[0, 0.16, -0.14, 0], [0.22, 0.2, -0.12, 0.03], [0.44, 0.1, -0.12, 0.03], [0.66, -0.1, -0.16, 0]] as const;
  const pos: number[] = [];
  for (let i = 0; i + 1 < rows.length; i++) {
    const [[x0, f0, b0, y0], [x1, f1, b1, y1]] = [rows[i]!, rows[i + 1]!];
    pos.push(side * x0, y0, f0, side * x0, y0, b0, side * x1, y1, f1, side * x1, y1, f1, side * x0, y0, b0, side * x1, y1, b1);
  }
  const g = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** The dove that leads the camera round a vantage point. */
export function Dove() {
  const ref = useRef<Group>(null);
  const left = useRef<Mesh>(null);
  const right = useRef<Mesh>(null);
  const wings = useDisposable(() => { const [l, r] = [wing(1), wing(-1)]; return { l, r, dispose: () => { l.dispose(); r.dispose(); } }; }, []);
  useFrame(({ clock }) => {
    const g = ref.current;
    if (!g) return;
    g.visible = dove.flying;
    if (!dove.flying) return;
    const t = clock.elapsedTime;
    const flap = Math.sin(t * 13) * (0.45 + 0.35 * Math.max(0, Math.sin(t * 0.9))) + 0.12;
    g.position.set(dove.x, dove.y + Math.sin(t * 2) * 0.12, dove.z);
    g.rotation.set(0, dove.heading, 0.35, 'YXZ');
    if (left.current && right.current) {
      left.current.rotation.z = flap;
      right.current.rotation.z = -flap;
    }
  });
  const white = <meshStandardMaterial color="#ffffff" roughness={0.8} side={DoubleSide} emissive="#8f8f8f" emissiveIntensity={0.35} />;
  return (
    <group ref={ref} visible={false} scale={1.7} name="dove">
      <mesh scale={[0.5, 0.5, 1.25]} castShadow><sphereGeometry args={[0.17, 16, 12]} />{white}</mesh>
      <mesh position={[0, 0.06, 0.22]}><sphereGeometry args={[0.062, 12, 10]} />{white}</mesh>
      <mesh position={[0, 0.05, 0.3]} rotation-x={Math.PI / 2}><coneGeometry args={[0.016, 0.06, 6]} /><meshStandardMaterial color="#c98a5a" /></mesh>
      <mesh position={[0, 0, -0.3]} rotation-x={Math.PI / 2} scale={[1, 1, 0.16]}><coneGeometry args={[0.15, 0.32, 10]} />{white}</mesh>
      <mesh ref={left} geometry={wings.l}>{white}</mesh>
      <mesh ref={right} geometry={wings.r}>{white}</mesh>
    </group>
  );
}
