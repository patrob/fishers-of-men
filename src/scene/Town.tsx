// A whole town from its plan: houses, tower, colliders, and people going about their day.
import { useFrame } from '@react-three/fiber';
import { RigidBody } from '@react-three/rapier';
import { useEffect, useMemo } from 'react';
import { TOWNSFOLK, type Look } from '../data/disciples';
import { heightAt, type Town, type Vec2 } from '../data/towns';
import { TUNING } from '../data/tuning';
import { usePreset } from '../game/settings';
import { addHouses, addTower } from './buildings';
import { Block } from './Movers';
import { actors, makeActor, play, type Actor } from './people/actors';
import { Props, type Spot } from './Props';
import { Shape, seeded, useDisposable } from './shape';
import { Solids } from './surfaces';

export function TownModel({ town, seed }: { town: Town; seed: number }) {
  const built = useDisposable(() => addTower(addHouses(new Shape(), town.houses, seed), town.tower).build(), [town, seed]);
  const clutter = useMemo(() => {
    const random = seeded(seed + 5);
    const out: Record<'jar' | 'amphora' | 'vase' | 'hamper' | 'crate' | 'cask', Spot[]> = { jar: [], amphora: [], vase: [], hamper: [], crate: [], cask: [] };
    const names = Object.keys(out) as Array<keyof typeof out>;
    for (const h of town.houses) {
      for (let i = 0; i < 2 && !h.bare; i++) {
        const [x, z] = [h.x + (random() < 0.5 ? -1 : 1) * h.w * 0.36, h.z + (random() - 0.5) * h.d * 0.7];
        if (heightAt(town, x, z) === h.h) out[names[Math.floor(random() * names.length)]!].push([x, z, 0.85 + random() * 0.4, random() * 6, h.h + 0.02]);
      }
      // Beside the door, tight to the wall.
      const [sx, sz] = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] }[h.door ?? 's'] as [number, number];
      const along = (random() < 0.5 ? -1 : 1) * 1.9;
      out[names[Math.floor(random() * names.length)]!].push([h.x + sx * (h.w / 2 + 0.42) + sz * along, h.z + sz * (h.d / 2 + 0.42) + sx * along, 1, random() * 6]);
    }
    return Object.entries(out) as Array<[keyof typeof out, Spot[]]>;
  }, [town, seed]);
  return (
    <>
      <Solids built={built} />
      {clutter.map(([name, at]) => <Props key={name} name={name} at={at} />)}
      <RigidBody type="fixed" colliders={false}>
        {town.houses.map((h) => (
          <group key={`${h.x},${h.z}`}>
            <Block at={[h.x, 0, h.z]} size={[h.w, h.h, h.d]} />
            {h.upper && <Block at={[h.upper.x, h.h, h.upper.z]} size={[h.upper.w, h.upper.h - h.h, h.upper.d]} />}
          </group>
        ))}
        <Block at={[town.tower.x, 0, town.tower.z]} size={[town.tower.w, town.tower.h, town.tower.w]} />
      </RigidBody>
    </>
  );
}

interface Stroller { actor: Actor; path: readonly Vec2[]; leg: number; speed: number; wait: number; side: number }

/** Townspeople walking to and fro. */
export function Strollers({ paths, looks = TOWNSFOLK, each = 5, seed = 3 }: { paths: Town['walks']; looks?: readonly Look[]; each?: number; seed?: number }) {
  const { crowd } = usePreset();
  const people = useMemo(() => {
    const random = seeded(seed);
    return paths.flatMap((path) => Array.from({ length: Math.max(1, Math.round(each * crowd)) }, (): Stroller => {
      const leg = Math.floor(random() * path.length);
      const [a, b] = [path[leg]!, path[(leg + 1) % path.length]!];
      const t = random();
      const side = (random() - 0.5) * 2.2;
      return { actor: makeActor(looks[Math.floor(random() * looks.length)]!, { x: a[0] + (b[0] - a[0]) * t + side, z: a[1] + (b[1] - a[1]) * t + side }), path, leg: (leg + 1) % path.length, speed: 1.05 + random() * 0.5, wait: 0, side };
    }));
  }, [paths, looks, each, seed, crowd]);
  useEffect(() => {
    for (const p of people) actors.add(p.actor);
    return () => { for (const p of people) actors.delete(p.actor); };
  }, [people]);
  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, TUNING.maxFrame);
    for (const p of people) {
      const a = p.actor;
      const [gx, gz] = [p.path[p.leg]![0] + p.side, p.path[p.leg]![1] + p.side];
      const d = Math.hypot(gx - a.x, gz - a.z);
      if (d < 0.2) {
        p.leg = (p.leg + 1) % p.path.length;
        continue;
      }
      a.x += ((gx - a.x) / d) * p.speed * dt;
      a.z += ((gz - a.z) / d) * p.speed * dt;
      const face = Math.atan2(gx - a.x, gz - a.z);
      a.heading += Math.atan2(Math.sin(face - a.heading), Math.cos(face - a.heading)) * (1 - Math.exp(-4 * dt));
      play(a, 'stroll', { rate: p.speed / 1.2 });
    }
  }, -3);
  return null;
}
