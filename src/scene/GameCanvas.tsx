import { PerformanceMonitor } from '@react-three/drei';
import { Canvas, useFrame } from '@react-three/fiber';
import { Physics } from '@react-three/rapier';
import { Suspense, lazy, useEffect, useState } from 'react';
import { ACESFilmicToneMapping } from 'three';
import { TUNING } from '../data/tuning';
import type { BeatId } from '../data/beats';
import { countFrame, debug, fomHook } from '../game/debug';
import { warn } from '../game/log';
import { beatOf } from '../game/machine';
import { usePreset, useSettings } from '../game/settings';
import { useGame, useStory } from '../game/store';
import { Director } from './Director';
import { Cast } from './people/Cast';

const load = {
  lake: () => import('../beats/Lake'),
  loaves: () => import('../beats/Loaves'),
  pentecost: () => import('../beats/Pentecost'),
  church: () => import('../beats/Church'),
  prison: () => import('../beats/Prison'),
  nets: () => import('../beats/Nets'),
  mountain: () => import('../beats/Mountain'),
  tomb: () => import('../beats/Tomb'),
  gate: () => import('../beats/Gate'),
  ephesus: () => import('../beats/Ephesus'),
};
const SCENES = {
  night: lazy(load.lake), catch: lazy(load.lake), loaves: lazy(load.loaves), pentecost: lazy(load.pentecost), church: lazy(load.church), prison: lazy(load.prison),
  nets: lazy(load.nets), mountain: lazy(load.mountain), tomb: lazy(load.tomb), gate: lazy(load.gate), ephesus: lazy(load.ephesus),
} satisfies Record<BeatId, unknown>;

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

/** Extra polish for computers: soft contact shadows, glow, and a gentle frame. */
const Effects = lazy(() => import('./Effects'));

export function GameCanvas({ onLost }: { onLost: () => void }) {
  const beat = beatOf(useStory());
  const run = useGame((s) => s.run);
  const quality = useSettings((s) => s.quality);
  const settings = usePreset();
  const Scene = SCENES[beat.id];
  const top = settings.dpr.length - 1;
  // Start low and sharpen once the frame rate has proved itself.
  const [level, setLevel] = useState(0);
  const dpr = Math.min(window.devicePixelRatio, settings.dpr[Math.min(level, top)]!);
  useEffect(() => setLevel(0), [quality]);

  // Fetch the later chapters quietly so that changing chapter does not stall.
  useEffect(() => {
    const id = setTimeout(() => {
      for (const fetchScene of Object.values(load)) fetchScene().catch((error: unknown) => warn('CHAPTER_PRELOAD', error));
    }, 2500);
    return () => clearTimeout(id);
  }, []);

  return (
    <Canvas
      dpr={dpr} shadows="percentage" camera={{ fov: 52, near: 0.1, far: 600, position: [0, 4, 16] }}
      gl={{ antialias: !settings.effects, powerPreference: 'high-performance', toneMapping: ACESFilmicToneMapping, toneMappingExposure: 1.05 }} key={settings.effects ? 'effects' : 'plain'}
      onCreated={({ gl, clock }) => {
        // Every frame, physics included, advances by at most this much. After a stall the world picks up where it was.
        const tick = clock.getDelta.bind(clock);
        clock.getDelta = () => Math.min(tick(), TUNING.maxFrame);
        gl.domElement.addEventListener('webglcontextlost', (e) => {
          // React also drops the context when it removes the canvas. Only a canvas still on the page has a problem.
        if (!gl.domElement.isConnected) return;
        e.preventDefault();
        warn('WEBGL_CONTEXT', { code: 'E_CONTEXT_LOST', message: 'the browser took the graphics context away' });
        onLost();
        });
      }}
    >
      <PerformanceMonitor bounds={() => [52, 57]} flipflops={2} onFallback={() => setLevel(0)} onDecline={() => setLevel((l) => Math.max(0, l - 1))} onIncline={() => setLevel((l) => Math.min(top, l + 1))} />
      <Director />
      {(debug || showFps) && <FrameCounter />}
      <Suspense fallback={null}>
        <Physics key={run} timeStep="vary" gravity={[0, -9.81, 0]}><Scene beat={beat} /></Physics>
        <Cast />
        {settings.effects && <Effects />}
      </Suspense>
    </Canvas>
  );
}
