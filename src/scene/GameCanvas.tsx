import { PerformanceMonitor } from '@react-three/drei';
import { Canvas, useFrame } from '@react-three/fiber';
import { Physics } from '@react-three/rapier';
import { Suspense, lazy, useEffect, useState } from 'react';
import type { BeatId } from '../data/beats';
import { TUNING } from '../data/tuning';
import { countFrame, debug, fomHook } from '../game/debug';
import { warn } from '../game/log';
import { beatOf } from '../game/machine';
import { useGame, useStory } from '../game/store';
import { Director } from './Director';

const load = {
  lake: () => import('../beats/Lake'),
  loaves: () => import('../beats/Loaves'),
  pentecost: () => import('../beats/Pentecost'),
  church: () => import('../beats/Church'),
};
const SCENES = { night: lazy(load.lake), catch: lazy(load.lake), loaves: lazy(load.loaves), pentecost: lazy(load.pentecost), church: lazy(load.church) } satisfies Record<BeatId, unknown>;

const showFps = new URLSearchParams(location.search).has('fps');

function FrameCounter() {
  useFrame(countFrame);
  return null;
}

export function FpsBadge() {
  const [text, setText] = useState('');
  useEffect(() => {
    if (!showFps) return;
    const id = setInterval(() => {
      const { fps, slowestMs } = fomHook.fps();
      setText(`${fps.toFixed(0)} fps · ${slowestMs.toFixed(0)} ms`);
    }, 1000);
    return () => clearInterval(id);
  }, []);
  return text ? <output className="fps">{text}</output> : null;
}

export function GameCanvas({ onLost }: { onLost: () => void }) {
  const beat = beatOf(useStory());
  const run = useGame((s) => s.run);
  const Scene = SCENES[beat.id];
  const [level, setLevel] = useState(TUNING.dprSteps.length - 1);
  const dpr = Math.min(window.devicePixelRatio, TUNING.dprSteps[level] ?? 1);

  // Fetch the later chapters quietly so that changing chapter does not stall.
  useEffect(() => {
    const id = setTimeout(() => {
      for (const fetchScene of Object.values(load)) fetchScene().catch((error: unknown) => warn('CHAPTER_PRELOAD', error));
    }, 2500);
    return () => clearTimeout(id);
  }, []);

  return (
    <Canvas
      dpr={dpr} shadows="percentage" gl={{ antialias: true, powerPreference: 'high-performance' }} camera={{ fov: 46, near: 0.5, far: 260, position: [0, 8, 18] }}
      onCreated={({ gl }) => gl.domElement.addEventListener('webglcontextlost', (e) => {
        // React also drops the context when it removes the canvas. Only a canvas still on the page has a problem.
        if (!gl.domElement.isConnected) return;
        e.preventDefault();
        warn('WEBGL_CONTEXT', { code: 'E_CONTEXT_LOST', message: 'the browser took the graphics context away' });
        onLost();
      })}
    >
      <PerformanceMonitor bounds={() => [42, 57]} flipflops={3} onDecline={() => setLevel((l) => Math.max(0, l - 1))} onIncline={() => setLevel((l) => Math.min(TUNING.dprSteps.length - 1, l + 1))} />
      <Director />
      {(debug || showFps) && <FrameCounter />}
      <Suspense fallback={null}>
        <Physics key={run} timeStep="vary" gravity={[0, -9.81, 0]}><Scene beat={beat} /></Physics>
      </Suspense>
    </Canvas>
  );
}
