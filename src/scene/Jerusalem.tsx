// The shared setting for Pentecost and the prison night: streets, the Temple on its mount, walls and hills.
import type { ReactNode } from 'react';
import { RingGeometry } from 'three';
import type { BeatDef } from '../data/beats';
import { JERUSALEM } from '../data/towns';
import { addColumn, addHall, addStall, terrain, type Room } from './buildings';
import { Arena, Block } from './Movers';
import { Plants, Props } from './Props';
import { Shape, useDisposable } from './shape';
import { Solids, surface } from './surfaces';
import { Strollers, TownModel } from './Town';

export const ROOM: Room = { x: 0, z: -9, w: 12, d: 7, h: 3.5 };
export const POOL = [4.6, 3.6] as const;
const PILLARS = [-13.2, 13.2].flatMap((x) => [-3, 2, 7, 12].map((z) => [x, z] as const));

/** Solid sides of a hall drawn by addHall, and its front pillars. */
export function HallWalls({ x, z, w, d, h }: Room) {
  return (
    <>
      <Block at={[x, 0, z - d / 2 - 0.1]} size={[w + 0.7, h, 0.4]} />
      {[-1, 1].map((k) => <Block key={k} at={[x + k * (w / 2 + 0.15), 0, z]} size={[0.4, h, d]} />)}
      {[-0.5, -0.19, 0.19, 0.5].map((k) => <Block key={`p${k}`} at={[x + k * w, 0, z + d / 2]} size={[0.7, h, 0.7]} />)}
      <Block at={[x, h, z]} size={[w + 1.2, 0.45, d + 0.9]} />
    </>
  );
}

export function Jerusalem({ beat, strollers, children }: { beat: BeatDef; strollers: number; children?: ReactNode }) {
  const ground = useDisposable(() => terrain({ w: 130, d: 92, at: [0, -6], step: 3, height: () => 0, color: (x, _y, z) => (Math.sin(x * 0.31) * Math.sin(z * 0.27) > 0.1 ? '#f2e3c6' : '#dccbaa') }, 4.2), []);
  const hills = useDisposable(() => terrain({ w: 420, d: 420, at: [0, -20], step: 8, height: (x, z) => -0.6 + Math.max(0, Math.hypot(x, z + 10) - 66) * 0.2 * (0.8 + 0.3 * Math.sin(x * 0.04) * Math.cos(z * 0.05)), color: () => '#c9c29a' }, 14), []);
  const city = useDisposable(() => {
    const s = new Shape();
    addHall(s, ROOM, '#f0dcb6', '#e9d6b0');
    s.box([ROOM.w - 2, 0.02, 4.4], '#8f4a3a', 'linen', { at: [0, 0.06, -9.4] });
    for (const [x, z] of PILLARS) addColumn(s, x, z, 4);
    for (const x of [-13.2, 13.2]) s.box([0.8, 0.34, 15.9], '#fff0d6', 'ashlar', { at: [x, 4.17, 4.5] });
    s.cyl(1.85, 1.95, 0.42, '#fff1da', 'ashlar', { at: [POOL[0], 0.21, POOL[1]] }, 36, true).cyl(1.55, 1.55, 0.42, '#dfd0b4', 'ashlar', { at: [POOL[0], 0.21, POOL[1]], scale: [-1, 1, 1] }, 36, true);
    s.add(ringTop(1.55, 1.85), '#fff6e4', 'ashlar', { at: [POOL[0], 0.42, POOL[1]] }).cyl(1.55, 1.55, 0.04, '#8fa5a0', 'ashlar', { at: [POOL[0], 0.04, POOL[1]] }, 30);
    for (const [x, z, turn, cloth, n] of [[-11.2, 13.4, 2.4, '#b4563c', 1], [11.4, 13.4, -2.4, '#5b7f8c', 2], [-11.3, -4.2, 1.57, '#d9a441', 3], [11.3, -4.4, -1.57, '#8c6a9a', 4], [-37.8, 4, 1.57, '#6f8a5b', 5], [-31.9, 8, -1.57, '#b4563c', 6], [32.1, 6, 1.57, '#c9b48a', 7], [37.9, -3, -1.57, '#b4563c', 8]] as const) addStall(s, x, z, turn, cloth, n);
    // The Temple on its mount, north-east.
    s.box([96, 11, 40], '#fff1d6', 'stone', { at: [26, 5.5, -76] }).box([97, 0.8, 41], '#fff6e2', 'ashlar', { at: [26, 11.2, -76] });
    s.box([22, 20, 18], '#fffaf0', 'ashlar', { at: [26, 21.5, -80] }).box([23, 1.3, 19], '#e7bd5a', 'ashlar', { at: [26, 31.6, -80] }).box([34, 12, 6], '#fffaf0', 'ashlar', { at: [26, 17.5, -70.5] }).box([35, 0.8, 7], '#e7bd5a', 'ashlar', { at: [26, 23.8, -70.5] });
    s.box([6, 9.5, 0.5], '#c9973a', 'ashlar', { at: [26, 16.4, -67.4] });
    for (const x of [-9, -5.4, 5.4, 9]) s.cyl(0.75, 0.85, 12, '#fff6e4', 'ashlar', { at: [26 + x, 17.5, -66.9] }, 16);
    for (let x = -18; x <= 70; x += 4) s.cyl(0.45, 0.5, 5, '#fff6e4', 'ashlar', { at: [x, 14, -57.5] }, 10);
    s.box([92, 0.9, 4], '#f6e2bd', 'ashlar', { at: [26, 16.9, -58] });
    // City walls.
    for (const [x, z, w, d] of [[0, 33.5, 118, 2.4], [-58, -8, 2.4, 84], [58, -8, 2.4, 84], [-42, -50, 34, 2.4]] as const) {
      s.box([w, 7.5, d], '#f5e5c6', 'stone', { at: [x, 3.75, z] });
      const n = Math.floor(Math.max(w, d) / 2.4);
      for (let i = 0; i < n; i++) s.box([w > d ? 1.3 : w, 0.9, w > d ? d : 1.3], '#f5e5c6', 'stone', { at: [w > d ? x - w / 2 + 1.2 + i * 2.4 : x, 7.9, w > d ? z : z - d / 2 + 1.2 + i * 2.4] });
    }
    return s.build();
  }, []);
  return (
    <>
      <mesh geometry={ground} material={surface('paving')} receiveShadow />
      <mesh geometry={hills} material={surface('grass')} />
      <Solids built={city} />
      <TownModel town={JERUSALEM} seed={12} />
      {strollers > 0 && <Strollers paths={JERUSALEM.walks} each={strollers} />}
      <Plants name="palm" at={[[-14.9, 15.2, 0.85], [14.9, 15.4, 0.9, 2], [-15.6, -9.4, 0.8, 1], [15.4, -9.2, 0.85, 3], [-37.8, -14, 0.8, 1], [32.2, 13.4, 0.8, 2]]} />
      <Plants name="cypress" at={[[-15.2, -15, 1], [15, -15.4, 1.1], [38, -24, 1], [-38.4, 15.6, 1.1], [66, 20, 1.4], [70, -10, 1.5], [-68, 10, 1.4]]} />
      <Plants name="olive" at={[[72, 6, 1.5, 0, 2], [68, 26, 1.4, 1, 1], [-70, -4, 1.4, 2, 1], [-74, 22, 1.5, 0, 3], [30, 52, 1.5, 1, 1], [-20, 56, 1.5, 2, 1], [6, 50, 1.3, 0, 0]]} />
      <Props name="jar" at={[[-5.2, -11.7, 1, 0, 0.05], [5.3, -11.6, 0.9, 1, 0.05], [-12.4, -11.2, 0.95]]} />
      <Props name="amphora" at={[[-4.6, -12, 1, 2, 0.05], [12.4, -11, 1.1], [13.1, -10.6, 0.9, 1]]} />
      <Props name="cask" at={[[-12.7, 9.8, 0.9], [12.8, 9.6, 0.9, 1]]} />
      <Props name="hamper" at={[[-9.9, 14.2, 1], [10.2, 14.4, 1, 1], [-9.5, -4.9, 0.9, 2], [9.6, -3.4, 0.9]]} />
      <Arena bounds={beat.bounds}>
        <HallWalls {...ROOM} />
        {PILLARS.map(([x, z]) => <Block key={`${x},${z}`} at={[x, 0, z]} size={[0.72, 4.3, 0.72]} />)}
        {children}
      </Arena>
    </>
  );
}

const ringTop = (a: number, b: number) => new RingGeometry(a, b, 36).rotateX(-Math.PI / 2);
