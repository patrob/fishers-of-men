// Small things drawn many times: loaves, fish, flowers and full baskets.
import { CapsuleGeometry, CatmullRomCurve3, DoubleSide, LatheGeometry, MeshStandardMaterial, SphereGeometry, TorusGeometry, TubeGeometry, Vector2, Vector3, type BufferGeometry, type Material } from 'three';
import { useSpots, type Spot } from './Props';
import { Shape } from './shape';
import { surface } from './surfaces';

interface Thing { geometry: BufferGeometry; material: Material }
const made = new Map<string, Thing>();
const once = (name: string, make: () => Thing): Thing => {
  const ready = made.get(name) ?? make();
  made.set(name, ready);
  return ready;
};

/** A round barley loaf, browned on top. */
const loaf = () => once('loaf', () => {
  const s = new Shape();
  s.add(new SphereGeometry(0.15, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), '#c58a4c', 'plaster', { scale: [1, 0.52, 1] }).cyl(0.15, 0.13, 0.03, '#a96d36', 'plaster', { at: [0, -0.012, 0] }, 16);
  return { geometry: s.build().parts[0]!.geometry, material: surface('plaster') };
});

/** A tilapia, the "St Peter's fish" of Galilee. */
const fish = () => once('fish', () => {
  const s = new Shape();
  s.add(new SphereGeometry(0.1, 14, 8).scale(1.75, 0.95, 0.42), '#ffffff', 'linen', { at: [0, 0.045, 0] });
  s.add(new SphereGeometry(0.05, 8, 5).scale(0.75, 1.35, 0.14), '#c9cfd2', 'linen', { at: [-0.2, 0.05, 0] }).add(new SphereGeometry(0.05, 8, 5).scale(1.5, 0.6, 0.12), '#a9b3b8', 'linen', { at: [0, 0.13, 0] });
  return { geometry: s.build().parts[0]!.geometry, material: new MeshStandardMaterial({ vertexColors: true, color: '#aab8bd', metalness: 0.55, roughness: 0.28 }) };
});

const flower = () => once('flower', () => {
  const s = new Shape();
  for (let i = 0; i < 5; i++) s.add(new CapsuleGeometry(0.014, 0.05, 2, 5), '#ffffff', 'linen', { at: [Math.cos(i * 1.257) * 0.035, 0.25, Math.sin(i * 1.257) * 0.035], rot: [0, -i * 1.257, Math.PI / 2 - 0.5], scale: [1, 1, 1.6] });
  s.ball(0.016, '#4a3320', 'linen', { at: [0, 0.25, 0] }).cyl(0.004, 0.005, 0.25, '#7f9a52', 'linen', { at: [0, 0.125, 0] }, 4);
  return { geometry: s.build().parts[0]!.geometry, material: surface('linen') };
});

/** A round basket: hoops woven in and out of upright stakes. */
const basket = () => once('basket', () => {
  const s = new Shape();
  const radius = (y: number) => 0.24 + 0.12 * Math.sqrt(y / 0.3);
  for (let i = 0; i < 9; i++) {
    const y = 0.02 + i * 0.034;
    const hoop = Array.from({ length: 32 }, (_, k) => {
      const a = (k / 32) * Math.PI * 2;
      const r = radius(y) + Math.cos(k * (Math.PI / 2) + i * Math.PI) * 0.008;
      return new Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
    });
    s.add(new TubeGeometry(new CatmullRomCurve3(hoop, true), 48, 0.019, 4, true), i % 3 === 1 ? '#a8743f' : '#c99a5e', 'linen');
  }
  s.add(new TorusGeometry(0.365, 0.026, 6, 28).rotateX(Math.PI / 2), '#b5834c', 'linen', { at: [0, 0.325, 0] });
  s.add(new LatheGeometry([0, 0.1, 0.2, 0.3].map((y) => new Vector2(y === 0 ? 0.001 : radius(y) - 0.02, Math.max(0.015, y))), 20), '#6b4a2b', 'linen');
  return { geometry: s.build().parts[0]!.geometry, material: new MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: DoubleSide }) };
});

const THINGS = { loaf, fish, flower, basket };
export function Small({ name, at, shadow = true }: { name: keyof typeof THINGS; at: readonly Spot[]; shadow?: boolean }) {
  const { geometry, material } = THINGS[name]();
  const ref = useSpots(at, geometry);
  return <instancedMesh key={at.length} ref={ref} args={[geometry, material, at.length]} castShadow={shadow} receiveShadow />;
}

const EMPTY: readonly Spot[] = [[0, 0]];
const HEAP: readonly Spot[] = [[-0.1, 0.06, 0.8, 0.4, 0.3], [0.1, 0.05, 0.8, 2, 0.3], [0, -0.11, 0.8, 1, 0.31], [0.02, 0.02, 0.8, 3, 0.37]];
/** A basket, and bread in it if it is full. */
export function Basket({ full = true, position = [0, 0, 0] }: { full?: boolean; position?: readonly [number, number, number] }) {
  return <group position={[...position]}><Small name="basket" at={EMPTY} />{full && <Small name="loaf" at={HEAP} />}</group>;
}
