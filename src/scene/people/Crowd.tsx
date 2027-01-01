import { useEffect, useMemo } from 'react';
import type { Look } from '../../data/disciples';
import { usePreset } from '../../game/settings';
import { actors, makeActor, play } from './actors';
import type { ClipName } from './motion';

export type Pose = 'stand' | 'sit' | 'raise';
export interface Member { x: number; z: number; y?: number; heading: number; look: number; pose: Pose; group?: number }

const STANDING: readonly ClipName[] = ['idle', 'talk', 'folded', 'idle', 'nod', 'talk'];
const SITTING: readonly ClipName[] = ['ground', 'groundTalk', 'ground'];

interface Props {
  looks: readonly Look[];
  members: readonly Member[];
  /** Groups for which this returns true lift their hands. */
  glad?: (group: number) => boolean;
  /** Background people: fewer of them on lower settings. */
  distant?: boolean;
}

export function Crowd({ looks, members, glad, distant = false }: Props) {
  const { crowd } = usePreset();
  const people = useMemo(() => members
    .filter((_, i) => !distant || (i * 0.618) % 1 < crowd)
    .map((m, i) => ({
      member: m,
      quiet: m.pose === 'raise' ? 'praise' as const : m.pose === 'sit' ? SITTING[i % SITTING.length]! : STANDING[(i * 5 + m.look) % STANDING.length]!,
      actor: makeActor(looks[m.look % looks.length]!, { x: m.x, y: m.y ?? 0, z: m.z, heading: m.heading }),
    })), [looks, members, distant, crowd]);
  useEffect(() => {
    for (const { actor } of people) actors.add(actor);
    return () => { for (const { actor } of people) actors.delete(actor); };
  }, [people]);
  // Runs after every render: `glad` is a fresh function each time, and play() ignores repeats.
  useEffect(() => {
    people.forEach(({ member, quiet, actor }, i) => {
      const clip = glad?.(member.group ?? -1) ? (member.pose === 'sit' ? 'groundGlad' : 'praise') : quiet;
      play(actor, clip, { fade: 0.5, from: (i * 0.37) % 2, rate: 0.85 + ((i * 0.31) % 1) * 0.3 });
    });
  });
  return null;
}
