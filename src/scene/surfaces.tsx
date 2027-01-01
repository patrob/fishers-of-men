// Photographed surfaces from Poly Haven. Vertex colours tint them, so one plaster makes many houses.
import { useThree } from '@react-three/fiber';
import { useMemo } from 'react';
import { MeshStandardMaterial, NoColorSpace, RepeatWrapping, SRGBColorSpace, Texture, type ColorSpace } from 'three';
import { warn } from '../game/log';
import { preset } from '../game/settings';
import type { Built } from './shape';

export type SurfaceName = 'plaster' | 'stone' | 'ashlar' | 'rubble' | 'paving' | 'sand' | 'dirt' | 'grass' | 'wood' | 'tiles' | 'linen' | 'bark';

const ROUGH: Record<SurfaceName, number> = { plaster: 0.95, stone: 0.9, ashlar: 0.82, rubble: 0.95, paving: 0.72, sand: 1, dirt: 1, grass: 1, wood: 0.85, tiles: 0.85, linen: 0.95, bark: 1 };
const BUMP: Partial<Record<SurfaceName, number>> = { plaster: 1.3, paving: 1.6, ashlar: 1.6 };

/** Loads a picture, shrunk to the preset's size so that weaker devices hold less. */
export function loadPicture(file: string, { space = SRGBColorSpace as ColorSpace, size = preset().texture, flip = true } = {}): Texture {
  const texture = new Texture();
  texture.colorSpace = space;
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.anisotropy = preset().anisotropy;
  const image = new Image();
  image.onload = () => {
    if (image.width <= size) texture.image = image;
    else {
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = (size * image.height) / image.width;
      canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height);
      texture.image = canvas;
    }
    texture.flipY = flip;
    texture.needsUpdate = true;
  };
  image.onerror = () => warn('PICTURE', { code: 'E_PICTURE_LOAD', message: file });
  image.src = `${import.meta.env.BASE_URL}${file}`;
  return texture;
}

const made = new Map<SurfaceName, MeshStandardMaterial>();
/** The shared material for a surface. Made once and kept for the whole visit. */
export function surface(name: SurfaceName): MeshStandardMaterial {
  let material = made.get(name);
  if (!material) {
    material = new MeshStandardMaterial({
      vertexColors: true, roughness: ROUGH[name],
      map: loadPicture(`surfaces/${name}.webp`), normalMap: loadPicture(`surfaces/${name}-n.webp`, { space: NoColorSpace }),
    });
    material.normalScale.setScalar(BUMP[name] ?? 1);
    made.set(name, material);
  }
  return material;
}

/** Draws what a Shape built. */
export function Solids({ built, shadow = true }: { built: Built; shadow?: boolean }) {
  useThree();
  const parts = useMemo(() => built.parts.map((p) => ({ ...p, material: surface(p.surface) })), [built]);
  return parts.map((p) => <mesh key={p.surface} geometry={p.geometry} material={p.material} castShadow={shadow} receiveShadow />);
}
