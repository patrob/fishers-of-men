import { useGLTF } from '@react-three/drei';
import { useLayoutEffect, useMemo, useRef } from 'react';
import { Mesh, Object3D, type BufferGeometry, type InstancedMesh } from 'three';
import { paint } from './shape';

const URL = `${import.meta.env.BASE_URL}models/props.glb`;
useGLTF.preload(URL, false, false);

export type PropName =
  | 'boat' | 'ship' | 'palm' | 'palmBend' | 'rockA' | 'rockB' | 'rockC' | 'barrel' | 'crate' | 'grassTuft' | 'paddle' | 'pot' | 'potSmall' | 'bush' | 'bushLow'
  | 'olive' | 'flowerRed' | 'flowerYellow' | 'flowerPurple' | 'stone' | 'stall' | 'stallRed' | 'stallGreen' | 'cart' | 'cypress' | 'loaf' | 'bowl' | 'fishLarge';

/** x, z, scale, heading, y */
export type Spot = readonly [x: number, z: number, scale?: number, heading?: number, y?: number];

export function useProp(name: PropName): BufferGeometry {
  const { nodes } = useGLTF(URL, false, false);
  const node = nodes[name];
  if (!(node instanceof Mesh)) throw new Error(`E_PROP_MISSING ${name}`);
  return node.geometry as BufferGeometry;
}

const dummy = new Object3D();

/** Copies of one Kenney prop, drawn together. */
export function Props({ name, at, shadow = true }: { name: PropName; at: readonly Spot[]; shadow?: boolean }) {
  const geometry = useProp(name);
  const ref = useRef<InstancedMesh>(null);
  const key = useMemo(() => JSON.stringify(at), [at]);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    (JSON.parse(key) as Spot[]).forEach(([x, z, scale = 1, heading = 0, y = 0], i) => {
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, heading, 0);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [key, geometry]);
  return <instancedMesh key={at.length} ref={ref} args={[geometry, paint, at.length]} castShadow={shadow} receiveShadow />;
}
