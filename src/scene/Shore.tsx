// The beach at Capernaum: sand, a village, hills, boats and a jetty.
import { useMemo } from 'react';
import type { House } from '../data/towns';
import { BoatModel } from './BoatModel';
import { addHouses, terrain } from './buildings';
import { Plants, Props, type Spot } from './Props';
import { Shape, seeded, useDisposable } from './shape';
import { Solids, surface } from './surfaces';

export const SHORE_Z = -17.5;

export function shoreHeight(x: number, z: number): number {
  const inland = SHORE_Z + Math.sin(x * 0.21) * 1.1 - Math.abs(x) * 0.03 - z;
  if (inland < 0) return Math.max(-2.2, inland * 0.28 - 0.05);
  const beach = Math.min(0.6, inland * 0.2);
  const hill = Math.max(0, inland - 9) / 42;
  return beach + Math.min(1.4, hill) ** 1.25 * (17 + 6 * Math.sin(x * 0.07 + 0.7) + 2.4 * Math.sin(x * 0.19) + 1.1 * Math.sin(z * 0.3)) + Math.sin(x * 0.9) * Math.sin(z * 0.8) * 0.04;
}
const grassHeight = (x: number, z: number): number => {
  const inland = SHORE_Z + Math.sin(x * 0.21) * 1.1 - Math.abs(x) * 0.03 - z;
  const noise = Math.sin(x * 0.8 + z * 0.3) * 0.7 + Math.sin(x * 0.37 - z * 0.9) * 0.9;
  return shoreHeight(x, z) + Math.min(0.1, (inland - 5 - noise) * 0.045);
};
const far = (x: number, z: number): number => -3 + Math.max(0, Math.hypot(x * 0.55, z - 10) - 92) * 0.42 * (0.7 + 0.3 * Math.sin(x * 0.045) * Math.cos(z * 0.03 + 1) + 0.12 * Math.sin(x * 0.13));

export const VILLAGE: readonly House[] = ([[9, -28, 4.4, 4, 2.9], [14.2, -29.5, 4.4, 4, 3.6], [19.6, -28, 4.8, 4.2, 2.9], [11, -35, 4.6, 4, 4], [17, -35.5, 4.8, 4.2, 3.7], [24.6, -32, 4.6, 4.2, 3.9], [-17, -28, 4.6, 4, 2.9], [-22.5, -30, 4.4, 4, 3.6], [-16, -35, 4.8, 4, 4.2], [-28, -27, 4.4, 4, 3], [30, -27.5, 4.4, 4.4, 3.1]] as const)
  .map(([x, z, w, d, h], i) => ({ x, z, w, d, h, wall: (['plaster', 'rubble', 'stone'] as const)[i % 3]!, color: ['#ecd9b6', '#f0e4cc', '#fff4df'][i % 3]!, door: 's' as const, ...(i % 4 === 0 ? { awning: '#b4563c' } : {}) }));

/** `walkable` moves the palms back from the beach. */
export function Shore({ walkable = false }: { walkable?: boolean }) {
  const sand = useDisposable(() => terrain({ w: 190, d: 76, at: [0, -52], step: 1.6, height: shoreHeight, color: (_x, y) => (y < 0.06 ? '#9d8d74' : '#f3e2c0') }, 5), []);
  const grass = useDisposable(() => terrain({ w: 190, d: 70, at: [0, -56], step: 1.8, height: grassHeight, color: (x, y, z) => ['#d8d8a8', '#c9d09a', '#e6dcb0'][Math.abs(Math.round(Math.sin(x * 0.2) * 2 + z * 0.1 + y)) % 3]! }, 7), []);
  const hills = useDisposable(() => terrain({ w: 420, d: 320, at: [0, 10], step: 7, height: far, color: () => '#b9b58e' }, 16), []);
  const built = useDisposable(() => {
    // Houses are built on flat ground, then each group is raised to the slope.
    const s = new Shape();
    addHouses(s, VILLAGE, 4);
    const out = s.build();
    for (const { geometry } of out.parts) {
      const p = geometry.attributes['position']!;
      for (let i = 0; i < p.count; i++) {
        const h = VILLAGE.reduce((a, b) => (Math.hypot(p.getX(i) - a.x, p.getZ(i) - a.z) < Math.hypot(p.getX(i) - b.x, p.getZ(i) - b.z) ? a : b));
        p.setY(i, p.getY(i) + shoreHeight(h.x, h.z + 2) - 0.1);
      }
    }
    return out;
  }, []);
  const jetty = useDisposable(() => {
    const s = new Shape();
    for (let i = 0; i < 12; i++) s.box([1.5, 0.07, 0.5], '#c9a985', 'wood', { at: [6.2, 0.42, -19 + i * 0.54] });
    for (let i = 0; i < 4; i++) for (const k of [-0.65, 0.65]) s.cyl(0.08, 0.09, 2.2, '#a98b6a', 'wood', { at: [6.2 + k, -0.35, -18.6 + i * 1.7] }, 7);
    return s.build();
  }, []);
  const back = walkable ? 3.4 : 0;
  const at = (x: number, z: number, s = 1, r = 0): Spot => [x, z, s, r, shoreHeight(x, z) - 0.05];
  const tufts = useMemo(() => {
    const random = seeded(4);
    return Array.from({ length: 620 }, (): Spot => at((random() - 0.5) * 110, -24.5 - random() ** 1.6 * 26, 0.6 + random() * 0.8, random() * 6));
  }, []);
  return (
    <>
      <mesh geometry={sand} material={surface('sand')} receiveShadow />
      <mesh geometry={grass} material={surface('grass')} receiveShadow />
      <mesh geometry={hills} material={surface('grass')} />
      <Solids built={built} />
      <Solids built={jetty} />
      <Plants name="grass" at={tufts} shadow={false} />
      <Plants name="palm" at={[at(-8.5, -23 - back, 1), at(7.2, -24 - back, 0.9, 2), at(25, -24.5, 1.05, 1), at(-25, -23.5, 0.95, 4), at(-10.2, -24.5 - back, 0.8, 2.4), at(21, -24, 0.85, 0.5)]} />
      <Plants name="olive" at={[at(-4, -32, 1.1), at(2, -34, 1.2, 2), at(-9, -36, 1.05, 1), at(33, -35, 1.2), at(-33, -34, 1.2, 2), at(5, -43, 1.3, 1), at(-14, -46, 1.2), at(22, -45, 1.3, 2), at(-26, -42, 1.2, 3), at(40, -44, 1.3, 1)]} />
      <Plants name="bush" at={[at(-3, -26, 1), at(4, -27.5, 1.2, 1), at(-12, -28, 1, 2), at(6, -31, 1.1), at(-20, -25, 1.2, 1), at(28, -24.5, 1)]} />
      <Props name="rock" at={[at(-13.5, -19.4, 0.9, 1), at(28, -20, 1.5), at(12, -19.6, 0.6, 2), at(-20, -19.4, 1.1, 1), at(-6.5, -19.1, 0.4, 3), at(13, -20.2, 0.9, 4), at(-14.8, -20.1, 0.55, 2)]} />
      <Props name="hamper" at={[at(5, -20.4), at(4.3, -20.9, 0.9, 1)]} />
      <Props name="jar" at={[at(8.1, -21.4, 0.8), at(8.8, -21.2, 0.7, 2)]} />
      <group position={[10, shoreHeight(10, -18.6) + 0.02, -18.9]} rotation={[0.03, 0.9, 0.09]}><BoatModel sail /></group>
      <group position={[-34, -0.15, -4]} rotation-y={2.1}><BoatModel sail /></group>
      <group position={[38, -0.15, -7]} rotation-y={0.4}><BoatModel sail /></group>
    </>
  );
}
