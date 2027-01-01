import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { Matrix4, Object3D, type InstancedMesh } from 'three';
import type { Look } from '../data/disciples';
import { distantGeometry, personGeometry, type Pose } from './people';
import { paint } from './shape';

export interface Member { x: number; z: number; y?: number; heading: number; look: number; pose: Pose; group?: number }

interface Props {
  looks: readonly Look[];
  members: readonly Member[];
  /** Groups for which this returns true bounce happily. */
  glad?: (group: number) => boolean;
  /** Far away: simpler figures that cast no shadow. */
  distant?: boolean;
}

const dummy = new Object3D();
const hidden = new Matrix4().makeScale(0, 0, 0);

/** Hundreds of people in a handful of draw calls: one instanced mesh per look and pose. */
export function Crowd({ looks, members, glad, distant = false }: Props) {
  const batches = useMemo(() => {
    const map = new Map<string, { look: Look; pose: Pose; list: Member[] }>();
    for (const member of members) {
      const key = `${member.look}:${member.pose}`;
      const batch = map.get(key) ?? { look: looks[member.look % looks.length]!, pose: member.pose, list: [] };
      batch.list.push(member);
      map.set(key, batch);
    }
    return [...map.entries()].map(([key, b]) => ({ key, ...b, geometry: distant ? distantGeometry(b.look) : personGeometry(b.look, b.pose) }));
  }, [looks, members, distant]);
  useEffect(() => () => batches.forEach((b) => b.geometry.dispose()), [batches]);

  return batches.map((b) => <Batch key={b.key} geometry={b.geometry} list={b.list} glad={glad} shadows={!distant} />);
}

function Batch({ geometry, list, glad, shadows }: { geometry: ReturnType<typeof personGeometry>; list: Member[]; glad: Props['glad']; shadows: boolean }) {
  const ref = useRef<InstancedMesh>(null);
  useFrame(({ clock }) => {
    const mesh = ref.current;
    if (!mesh) return;
    const t = clock.elapsedTime;
    list.forEach((p, i) => {
      const happy = glad?.(p.group ?? -1) ?? false;
      const phase = p.x * 1.7 + p.z * 2.3;
      const hop = happy ? Math.max(0, Math.sin(t * 5 + phase)) * 0.09 : 0;
      dummy.position.set(p.x, (p.y ?? 0) + hop, p.z);
      dummy.rotation.set(0, p.heading + Math.sin(t * 0.6 + phase) * 0.08, Math.sin(t * (happy ? 3 : 0.9) + phase) * (happy ? 0.05 : 0.015));
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    for (let i = list.length; i < mesh.count; i++) mesh.setMatrixAt(i, hidden);
    mesh.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[geometry, paint, list.length]} castShadow={shadows} frustumCulled={false} />;
}
