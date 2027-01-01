// Bakes the CC0 Kenney models we ship into one small file: public/models/props.glb
//   ASSETS_DIR=/path/to/unzipped/kits npm run assets
// Each kit paints its models from a tiny colour-swatch texture, so we copy the swatch colour onto the
// vertices and drop the texture. Every prop then shares one material and can be instanced.
import { existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, quantize, transformMesh, weld } from '@gltf-transform/functions';
import sharp from 'sharp';
import { PROPS } from './props.config.mjs';

const root = process.env.ASSETS_DIR;
if (!root || !existsSync(root)) {
  console.error('[assets] E_NO_ASSETS_DIR: set ASSETS_DIR to the folder with the unzipped Kenney kits');
  process.exit(1);
}

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const out = new Document();
const buffer = out.createBuffer();
const scene = out.createScene('props');
const material = out.createMaterial('props').setRoughnessFactor(1).setMetallicFactor(0);

const srgbToLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

async function readPixels(texture) {
  const { data, info } = await sharp(Buffer.from(texture.getImage())).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return (u, v) => {
    const wrap = (n) => n - Math.floor(n);
    const x = Math.min(info.width - 1, Math.floor(wrap(u) * info.width));
    const y = Math.min(info.height - 1, Math.floor(wrap(v) * info.height));
    const i = (y * info.width + x) * 4;
    return [data[i], data[i + 1], data[i + 2]].map((c) => srgbToLinear(c / 255));
  };
}

// Kenney's foliage is teal. Galilee is olive: keep each leaf's brightness, change its hue.
const olive = ([r, g, b]) => (g > r ? [g * 0.5, g * 0.72, g * 0.16] : [r, g, b]);

async function bake({ name, kit, file, foliage }) {
  const dir = path.join(root, kit, 'Models');
  const src = ['GLB format', 'GLTF format'].map((d) => path.join(dir, d, `${file}.glb`)).find(existsSync);
  if (!src) throw new Error(`E_MODEL_MISSING ${kit}/${file}`);
  const doc = await io.read(src);
  const positions = [];
  const normals = [];
  const colors = [];
  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh();
    if (!mesh) continue;
    transformMesh(mesh, node.getWorldMatrix());
    for (const prim of mesh.listPrimitives()) {
      const mat = prim.getMaterial();
      const texture = mat?.getBaseColorTexture();
      const sample = texture ? await readPixels(texture) : null;
      const factor = mat?.getBaseColorFactor() ?? [1, 1, 1, 1];
      const pos = prim.getAttribute('POSITION');
      const nor = prim.getAttribute('NORMAL');
      const uv = prim.getAttribute('TEXCOORD_0');
      const idx = prim.getIndices();
      const count = idx ? idx.getCount() : pos.getCount();
      for (let k = 0; k < count; k++) {
        const i = idx ? idx.getScalar(k) : k;
        positions.push(...pos.getElement(i, []));
        normals.push(...nor.getElement(i, []));
        const t = sample && uv ? sample(...uv.getElement(i, [])) : [1, 1, 1];
        const rgb = t.map((x, c) => Math.min(1, x * factor[c]));
        colors.push(...(foliage ? olive(rgb) : rgb));
      }
    }
  }
  const attr = (arr) => out.createAccessor().setType('VEC3').setArray(new Float32Array(arr)).setBuffer(buffer);
  const prim = out.createPrimitive().setMaterial(material)
    .setAttribute('POSITION', attr(positions)).setAttribute('NORMAL', attr(normals)).setAttribute('COLOR_0', attr(colors));
  scene.addChild(out.createNode(name).setMesh(out.createMesh(name).addPrimitive(prim)));
  const size = [0, 1, 2].map((a) => {
    let lo = Infinity, hi = -Infinity;
    for (let i = a; i < positions.length; i += 3) { lo = Math.min(lo, positions[i]); hi = Math.max(hi, positions[i]); }
    return `${lo.toFixed(2)}..${hi.toFixed(2)}`;
  });
  console.log(`${name.padEnd(12)} ${String(positions.length / 9).padStart(5)} tris  ${size.join('  ')}`);
}

for (const prop of PROPS) await bake(prop);
await out.transform(weld(), dedup(), prune(), quantize({ pattern: /^(NORMAL|COLOR)(_\d+)?$/ }));
const target = path.resolve('public/models/props.glb');
await io.write(target, out);
console.log(`[assets] wrote ${target} (${(statSync(target).size / 1024).toFixed(0)} KiB, ${PROPS.length} props)`);
