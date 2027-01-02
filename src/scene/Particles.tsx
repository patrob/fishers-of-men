import { useFrame } from '@react-three/fiber';
import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { AdditiveBlending, CanvasTexture, MeshBasicMaterial, NormalBlending } from 'three';
import {
  ApplyForce, BatchedRenderer, Bezier, ColorOverLife, ConeEmitter, ConstantValue, Gradient, GridEmitter, IntervalValue, ParticleSystem, PiecewiseBezier,
  RenderMode, SizeOverLife, SphereEmitter, Vector3, type ParticleSystemParameters,
} from 'three.quarks';

const BatchContext = createContext<BatchedRenderer | null>(null);

/** One three.quarks renderer per scene batches every effect inside it. */
export function ParticleField({ children }: { children: ReactNode }) {
  const batch = useMemo(() => new BatchedRenderer(), []);
  useFrame((_, dt) => batch.update(Math.min(dt, 0.1)));
  return <BatchContext.Provider value={batch}><primitive object={batch} />{children}</BatchContext.Provider>;
}

let dot: CanvasTexture | null = null;
function dotTexture(): CanvasTexture {
  if (dot) return dot;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  if (!g) throw new Error('E_CANVAS_2D');
  const r = g.createRadialGradient(32, 32, 2, 32, 32, 31);
  r.addColorStop(0, '#fff');
  r.addColorStop(0.45, 'rgba(255,255,255,.75)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  dot = new CanvasTexture(c);
  return dot;
}

const shrink = () => new SizeOverLife(new PiecewiseBezier([[new Bezier(1, 0.9, 0.5, 0), 0]]));
const rgb = (r: number, g: number, b: number) => new Vector3(r, g, b);
const fade = (from: Vector3, to: Vector3, peak: number) => new ColorOverLife(new Gradient([[from, 0], [to, 1]], [[0, 0], [peak, 0.2], [0, 1]]));

const glow = () => new MeshBasicMaterial({ map: dotTexture(), transparent: true, blending: AdditiveBlending, depthWrite: false });
const soft = () => new MeshBasicMaterial({ map: dotTexture(), transparent: true, blending: NormalBlending, depthWrite: false });

const EFFECTS = {
  splash: (): ParticleSystemParameters => ({
    duration: 1, looping: false, worldSpace: true, material: soft(), renderMode: RenderMode.BillBoard,
    startLife: new IntervalValue(0.5, 1), startSpeed: new IntervalValue(2.5, 5), startSize: new IntervalValue(0.12, 0.34),
    emissionOverTime: new ConstantValue(0), emissionBursts: [{ time: 0, count: new ConstantValue(46), cycle: 1, interval: 0.1, probability: 1 }],
    shape: new ConeEmitter({ radius: 0.7, angle: 0.55 }),
    behaviors: [new ApplyForce(new Vector3(0, -1, 0), new ConstantValue(8)), shrink(), fade(rgb(1, 1, 1), rgb(0.7, 0.9, 1), 0.95)],
  }),
  joy: (): ParticleSystemParameters => ({
    duration: 1, looping: false, worldSpace: true, material: glow(), renderMode: RenderMode.BillBoard,
    startLife: new IntervalValue(0.9, 1.8), startSpeed: new IntervalValue(0.8, 2.2), startSize: new IntervalValue(0.14, 0.32),
    emissionOverTime: new ConstantValue(0), emissionBursts: [{ time: 0, count: new ConstantValue(36), cycle: 1, interval: 0.1, probability: 1 }],
    shape: new ConeEmitter({ radius: 1.6, angle: 0.4 }),
    behaviors: [shrink(), fade(rgb(1, 0.85, 0.4), rgb(1, 0.6, 0.25), 0.9)],
  }),
  wind: (): ParticleSystemParameters => ({
    duration: 4, looping: true, worldSpace: true, material: glow(), renderMode: RenderMode.StretchedBillBoard,
    rendererEmitterSettings: { speedFactor: 0.14, lengthFactor: 1 },
    startLife: new IntervalValue(0.8, 1.5), startSpeed: new IntervalValue(11, 17), startSize: new IntervalValue(0.05, 0.13),
    emissionOverTime: new ConstantValue(95),
    shape: new GridEmitter({ width: 15, height: 9, column: 14, row: 10 }),
    behaviors: [fade(rgb(1, 0.95, 0.8), rgb(1, 0.85, 0.55), 0.55)],
  }),
  mist: (): ParticleSystemParameters => ({
    duration: 4, looping: true, worldSpace: true, material: soft(), renderMode: RenderMode.BillBoard,
    startLife: new IntervalValue(3, 5), startSpeed: new IntervalValue(0.1, 0.5), startSize: new IntervalValue(4, 8),
    emissionOverTime: new ConstantValue(16), shape: new SphereEmitter({ radius: 9 }),
    behaviors: [fade(rgb(1, 1, 0.98), rgb(0.95, 0.96, 1), 0.3)],
  }),
  embers: (): ParticleSystemParameters => ({
    duration: 3, looping: true, worldSpace: true, material: glow(), renderMode: RenderMode.BillBoard,
    startLife: new IntervalValue(1.2, 2.4), startSpeed: new IntervalValue(0.15, 0.5), startSize: new IntervalValue(0.05, 0.13),
    emissionOverTime: new ConstantValue(26), shape: new SphereEmitter({ radius: 3.4 }),
    behaviors: [new ApplyForce(new Vector3(0, 1, 0), new ConstantValue(0.5)), shrink(), fade(rgb(1, 0.8, 0.35), rgb(1, 0.4, 0.1), 0.9)],
  }),
};

/** Mount to play; remount (change `key`) to play again. The effect's +z points along `rotation`. */
export function Effect({ kind, position, rotation = [-Math.PI / 2, 0, 0] }: { kind: keyof typeof EFFECTS; position: [number, number, number]; rotation?: [number, number, number] }) {
  const batch = useContext(BatchContext);
  const system = useMemo(() => new ParticleSystem(EFFECTS[kind]()), [kind]);
  useEffect(() => {
    if (!batch) return;
    batch.addSystem(system);
    return () => {
      batch.deleteSystem(system);
      system.dispose();
      system.material.dispose();
    };
  }, [batch, system]);
  return <primitive object={system.emitter} position={position} rotation={rotation} />;
}
