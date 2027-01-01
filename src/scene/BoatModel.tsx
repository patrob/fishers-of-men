import { BufferGeometry, CatmullRomCurve3, Float32BufferAttribute, Vector3 } from 'three';
import { Shape, useDisposable } from './shape';
import { Solids } from './surfaces';

/** Hull cross-sections from stern to bow: [z, half width, keel height, rim height]. Sized like the Galilee boat in the Ginosar museum, a little shorter. */
const RIBS = [[-3.3, 0.16, 0.5, 1.12], [-3, 0.62, 0.14, 0.94], [-2, 1.02, -0.06, 0.76], [-0.7, 1.16, -0.12, 0.68], [0.7, 1.14, -0.12, 0.68], [2, 0.92, -0.04, 0.78], [2.9, 0.5, 0.2, 1], [3.5, 0.06, 0.62, 1.38]] as const;

function hull(thick: number): BufferGeometry {
  const around = 10;
  const pos: number[] = [];
  const uv: number[] = [];
  const ring = ([z, w, keel, rim]: readonly [number, number, number, number], i: number): [number, number, number, number, number] => {
    const a = (i / around) * Math.PI;
    const s = -Math.cos(a);
    const bottom = Math.sin(a) ** 0.62;
    return [s * Math.max(0.01, w - thick), rim - (rim - keel - thick) * bottom, z, z, i * 0.24];
  };
  for (let r = 0; r + 1 < RIBS.length; r++) for (let i = 0; i < around; i++) {
    const [a, b, c, d] = [ring(RIBS[r]!, i), ring(RIBS[r]!, i + 1), ring(RIBS[r + 1]!, i), ring(RIBS[r + 1]!, i + 1)];
    for (const p of thick ? [a, c, b, b, c, d] : [a, b, c, b, d, c]) {
      pos.push(p[0], p[1], p[2]);
      uv.push(p[4], p[3]);
    }
  }
  const g = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(pos, 3)).setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

/** A wooden fishing boat with benches, oars, a mast and a furled sail. */
export function BoatModel({ sail = false }: { sail?: boolean }) {
  const built = useDisposable(() => {
    const s = new Shape();
    const wood = '#c9a27c';
    s.add(hull(0), wood, 'wood', { map: [1, 1] }).add(hull(0.07), '#a9835f', 'wood', { map: [1, 1] });
    for (const side of [-1, 1]) {
      const rim = new CatmullRomCurve3(RIBS.map(([z, w, , y]) => new Vector3(side * (w - 0.03), y + 0.02, z)));
      const points = rim.getPoints(22);
      points.slice(1).forEach((b, i) => {
        const a = points[i]!;
        const d = b.clone().sub(a);
        s.box([0.11, 0.09, d.length() + 0.04], '#8e6a4a', 'wood', { at: [(a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2], rot: [-Math.asin(d.y / d.length()), Math.atan2(d.x, d.z), 0] });
      });
      s.cyl(0.028, 0.028, 3.3, '#b8926c', 'wood', { at: [side * 1.5, 0.66, -0.3], rot: [0, 0, side * 1.22] }, 6).box([0.03, 0.55, 0.17], '#b8926c', 'wood', { at: [side * 2.95, 0.13, -0.3], rot: [0, 0, side * 1.22] });
    }
    s.box([1.6, 0.05, 4.6], '#94704f', 'wood', { at: [0, 0.19, 0] });
    for (const z of [-2.2, -0.3, 2.2]) s.box([z === -0.3 ? 2.1 : 1.6, 0.06, 0.3], '#b08a64', 'wood', { at: [0, 0.56, z] });
    if (sail) {
      s.cyl(0.05, 0.075, 4.4, '#9a7856', 'wood', { at: [0, 2.3, 0.1] }, 8).cyl(0.035, 0.035, 3.6, '#9a7856', 'wood', { at: [0, 4, 0.18], rot: [0, 0, Math.PI / 2 + 0.06] }, 6);
      for (let i = 0; i < 7; i++) s.cyl(0.13, 0.13, 0.5, '#e6d8ba', 'linen', { at: [-1.5 + i * 0.5, 3.88 + i * 0.03, 0.22], rot: [0, 0, Math.PI / 2 + 0.06], scale: [1, 1, 0.8 + (i % 2) * 0.25] }, 9);
    }
    return s.build();
  }, [sail]);
  return <Solids built={built} />;
}
