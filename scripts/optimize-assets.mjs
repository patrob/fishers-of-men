// Turns the downloaded CC0 sources into the small files in public/.
//   ASSETS_DIR=/path/to/assets PEOPLE_DIR=/path/to/people npm run assets
// ASSETS_DIR holds polyhaven/<id>/ folders. PEOPLE_DIR holds the output of scripts/blender/*.py.
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync, copyFileSync } from 'node:fs';
import path from 'node:path';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { dedup, dequantize, meshopt, prune, quantize, reorder, simplify, transformMesh, weld } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { PROPS, SKIES, SURFACES } from './assets.config.mjs';

const need = (name) => {
  const dir = process.env[name];
  if (!dir || !existsSync(dir)) {
    console.error(`[assets] E_NO_${name}: set ${name} to a folder that exists`);
    process.exit(1);
  }
  return dir;
};
const haven = path.join(need('ASSETS_DIR'), 'polyhaven');
const people = need('PEOPLE_DIR');
const out = (file) => {
  const target = path.resolve('public', file);
  mkdirSync(path.dirname(target), { recursive: true });
  return target;
};
const report = (file) => console.log(`${(statSync(out(file)).size / 1024).toFixed(0).padStart(6)} KiB  ${file}`);
await MeshoptEncoder.ready;
await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });

async function surface({ name, from, grey, lift = 1 }) {
  const dir = path.join(haven, from);
  const size = 1024;
  const { data, info } = await sharp(path.join(dir, 'diff.jpg')).resize(size, size).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const shade = await sharp(path.join(dir, 'arm.jpg')).resize(size, size).removeAlpha().raw().toBuffer();
  const n = info.width * info.height;
  let mean = 0;
  for (let i = 0; i < n; i++) mean += (data[i * 3] + data[i * 3 + 1] + data[i * 3 + 2]) / 3 / n;
  for (let i = 0; i < n; i++) {
    const hollow = 0.55 + 0.45 * (shade[i * 3] / 255);
    const level = (data[i * 3] + data[i * 3 + 1] + data[i * 3 + 2]) / 3;
    for (let c = 0; c < 3; c++) {
      const v = grey ? (level / mean) * grey * 255 : data[i * 3 + c] * lift;
      data[i * 3 + c] = Math.min(255, v * hollow);
    }
  }
  await sharp(data, { raw: { width: size, height: size, channels: 3 } }).webp({ quality: 78 }).toFile(out(`surfaces/${name}.webp`));
  await sharp(path.join(dir, 'nor.jpg')).resize(size, size).webp({ quality: 82 }).toFile(out(`surfaces/${name}-n.webp`));
}

/** Reads a Radiance .hdr (the run-length form Poly Haven uses) into linear floats. */
function readHdr(file) {
  const b = readFileSync(file);
  let at = b.indexOf('\n\n') + 2;
  const end = b.indexOf('\n', at);
  const [, h, , w] = b.toString('latin1', at, end).split(' ').map(Number);
  at = end + 1;
  const rgb = new Float32Array(w * h * 3);
  const row = new Uint8Array(w * 4);
  for (let y = 0; y < h; y++) {
    at += 4;
    for (let c = 0; c < 4; c++) {
      for (let x = 0; x < w;) {
        const count = b[at++];
        if (count > 128) { row.fill(b[at++], c * w + x, c * w + x + count - 128); x += count - 128; }
        else { for (let k = 0; k < count; k++) row[c * w + x++] = b[at++]; }
      }
    }
    for (let x = 0; x < w; x++) {
      const scale = 2 ** (row[3 * w + x] - 136);
      for (let c = 0; c < 3; c++) rgb[(y * w + x) * 3 + c] = row[c * w + x] * scale;
    }
  }
  return { w, h, rgb };
}

async function sky({ name, from }) {
  await sharp(path.join(haven, from, 'sky.jpg')).resize(4096, 2048).webp({ quality: 74 }).toFile(out(`skies/${name}.webp`));
  const { w, rgb } = readHdr(path.join(haven, from, 'env.hdr'));
  const k = w / 256;
  const body = Buffer.alloc(256 * 128 * 4);
  let peak = [0, 0, 0];
  for (let y = 0; y < 128; y++) for (let x = 0; x < 256; x++) {
    const sum = [0, 0, 0];
    for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) for (let c = 0; c < 3; c++) sum[c] += rgb[((y * k + j) * w + x * k + i) * 3 + c] / (k * k);
    const top = Math.max(...sum);
    if (top > peak[2] && y < 66) peak = [x, y, top];
    // The sun itself is a directional light in the game, so it is dimmed here.
    const dim = top > 12 ? 12 / top : 1;
    const e = Math.ceil(Math.log2(Math.max(top * dim, 1e-6)));
    for (let c = 0; c < 3; c++) body[(y * 256 + x) * 4 + c] = Math.min(255, Math.floor((sum[c] * dim * 256) / 2 ** e));
    body[(y * 256 + x) * 4 + 3] = e + 128;
  }
  writeFileSync(out(`skies/${name}.hdr`), Buffer.concat([Buffer.from('#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y 128 +X 256\n'), body]));
  const u = ((peak[0] + 0.5) / 256 - 0.5) * 2 * Math.PI;
  const v = (0.5 - (peak[1] + 0.5) / 128) * Math.PI;
  console.log(`        sun in ${name}: [${[Math.cos(v) * Math.cos(u), Math.sin(v), Math.cos(v) * Math.sin(u)].map((n) => n.toFixed(2)).join(', ')}]`);
}

const TILE = 512;
async function props() {
  const doc = new Document();
  const buffer = doc.createBuffer();
  const scene = doc.createScene('props');
  const color = [];
  const normal = [];
  for (const [index, { name, from, size, tris, only, clay }] of PROPS.entries()) {
    const src = await io.read(path.join(haven, from, `${from}.gltf`));
    await src.transform(dequantize());
    const parts = [];
    let materialUsed;
    for (const node of src.getRoot().listNodes()) {
      const mesh = node.getMesh();
      if (!mesh || (only && !only.test(mesh.getName()))) continue;
      transformMesh(mesh, node.getWorldMatrix());
      for (const p of mesh.listPrimitives()) {
        materialUsed ??= p.getMaterial();
        if (p.getMaterial() === materialUsed) parts.push(p);
      }
    }
    for (const p of parts) for (const s of p.listSemantics()) if (!['POSITION', 'NORMAL', 'TEXCOORD_0'].includes(s)) p.setAttribute(s, null);
    const solo = new Document();
    const soloBuffer = solo.createBuffer();
    const copy = (a) => solo.createAccessor().setType(a.getType()).setArray(a.getArray().slice()).setBuffer(soloBuffer);
    const prims = parts.map((p) => {
      const q = solo.createPrimitive();
      for (const s of p.listSemantics()) q.setAttribute(s, copy(p.getAttribute(s)));
      if (p.getIndices()) q.setIndices(copy(p.getIndices()));
      return q;
    });
    const one = mergeAll(solo, soloBuffer, prims);
    solo.createScene().addChild(solo.createNode().setMesh(solo.createMesh().addPrimitive(one)));
    const count = one.getIndices().getCount() / 3;
    await solo.transform(weld(), simplify({ simplifier: MeshoptSimplifier, ratio: Math.min(1, tris / count), error: 0.05 }));

    const pos = one.getAttribute('POSITION');
    const lo = pos.getMin([]);
    const hi = pos.getMax([]);
    const k = size / (hi[1] - lo[1]);
    const P = new Float32Array(pos.getCount() * 3);
    for (let i = 0; i < pos.getCount(); i++) {
      const v = pos.getElement(i, []);
      P.set([(v[0] - (lo[0] + hi[0]) / 2) * k, (v[1] - lo[1]) * k, (v[2] - (lo[2] + hi[2]) / 2) * k], i * 3);
    }
    const uv = one.getAttribute('TEXCOORD_0');
    const U = new Float32Array(uv.getCount() * 2);
    const [tx, ty] = [index % 4, Math.floor(index / 4)];
    const inside = (n) => Math.min(0.995, Math.max(0.005, n > 1.001 || n < -0.001 ? n - Math.floor(n) : n));
    for (let i = 0; i < uv.getCount(); i++) {
      const [a, b] = uv.getElement(i, []);
      U.set([(tx + inside(a)) / 4, (ty + inside(b)) / 4], i * 2);
    }
    const acc = (type, arr) => doc.createAccessor().setType(type).setArray(arr).setBuffer(buffer);
    const prim = doc.createPrimitive().setAttribute('POSITION', acc('VEC3', P)).setAttribute('NORMAL', acc('VEC3', one.getAttribute('NORMAL').getArray().slice())).setAttribute('TEXCOORD_0', acc('VEC2', U)).setIndices(acc('SCALAR', one.getIndices().getArray().slice()));
    scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(prim)));
    console.log(`        ${name.padEnd(9)} ${String(count).padStart(6)} -> ${one.getIndices().getCount() / 3} tris`);

    const pick = async (texture, list, plain = false) => {
      let picture = sharp(Buffer.from(texture.getImage())).resize(TILE, TILE).removeAlpha();
      if (plain) picture = sharp(await picture.greyscale().linear(0.35, 150).png().toBuffer()).toColourspace('srgb');
      list.push({ input: await picture.png().toBuffer(), left: tx * TILE, top: ty * TILE });
    };
    await pick(materialUsed.getBaseColorTexture(), color, clay);
    await pick(materialUsed.getNormalTexture(), normal);
  }
  const sheet = (background) => sharp({ create: { width: TILE * 4, height: TILE * 4, channels: 3, background } });
  await sheet('#888').composite(color).webp({ quality: 80 }).toFile(out('models/props.webp'));
  await sheet('#8080ff').composite(normal).webp({ quality: 82 }).toFile(out('models/props-n.webp'));
  await doc.transform(dedup(), prune(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  await io.write(out('models/props.glb'), doc);
}

function mergeAll(doc, buffer, prims) {
  const merged = { POSITION: [], NORMAL: [], TEXCOORD_0: [] };
  const index = [];
  let base = 0;
  for (const p of prims) {
    for (const s of Object.keys(merged)) for (const n of p.getAttribute(s).getArray()) merged[s].push(n);
    const n = p.getAttribute('POSITION').getCount();
    const idx = p.getIndices()?.getArray() ?? Uint32Array.from({ length: n }, (_, i) => i);
    for (const i of idx) index.push(i + base);
    base += n;
  }
  const acc = (type, arr) => doc.createAccessor().setType(type).setArray(arr).setBuffer(buffer);
  return doc.createPrimitive().setAttribute('POSITION', acc('VEC3', new Float32Array(merged.POSITION))).setAttribute('NORMAL', acc('VEC3', new Float32Array(merged.NORMAL)))
    .setAttribute('TEXCOORD_0', acc('VEC2', new Float32Array(merged.TEXCOORD_0))).setIndices(acc('SCALAR', new Uint32Array(index)));
}

async function cast() {
  const doc = await io.read(path.join(people, 'people-src.glb'));
  for (const m of doc.getRoot().listMaterials()) m.dispose();
  for (const mesh of doc.getRoot().listMeshes()) for (const p of mesh.listPrimitives()) {
    for (const s of p.listSemantics()) if (!['POSITION', 'NORMAL', 'TEXCOORD_0', 'COLOR_0', 'JOINTS_0', 'WEIGHTS_0'].includes(s)) p.setAttribute(s, null);
  }
  // Positions stay in metres: the game poses these bodies itself and needs the joints and the skin in the same units.
  await doc.transform(dedup(), prune(), reorder({ encoder: MeshoptEncoder, target: 'size' }), quantize({ pattern: /^(?!POSITION)/, quantizeColor: 8 }));
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  await io.write(out('people/people.glb'), doc);
  await sharp(path.join(people, 'atlas-color.png')).webp({ quality: 80, alphaQuality: 80 }).toFile(out('people/atlas.webp'));
  await sharp(path.join(people, 'atlas-normal.png')).removeAlpha().webp({ quality: 82 }).toFile(out('people/atlas-n.webp'));
  for (const f of ['motion.json', 'motion.bin']) copyFileSync(path.join(people, f), out(`people/${f}`));
}

/** Leaves and grass are drawn here, so they need no licence at all. Four tiles: olive twig, palm frond, grass, broad bush. */
async function foliage() {
  let seed = 7;
  const r = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const leaf = (x, y, a, l, w, fill) => `<path transform="translate(${x} ${y}) rotate(${a})" d="M0 0Q${l / 2} ${-w} ${l} 0Q${l / 2} ${w} 0 0Z" fill="${fill}"/>`;
  const tone = (h, s, l, v) => `hsl(${h + (r() - 0.5) * 14} ${s}% ${l + (r() - 0.5) * v}%)`;
  let g = '';
  for (let b = 0; b < 9; b++) {
    let [x, y, a] = [256, 500, -90 + (b - 4) * 17];
    for (let i = 0; i < 13; i++) {
      const nx = x + Math.cos((a * Math.PI) / 180) * 32;
      const ny = y + Math.sin((a * Math.PI) / 180) * 32;
      g += `<path d="M${x} ${y}L${nx} ${ny}" stroke="#5d5340" stroke-width="${6 - i * 0.35}"/>`;
      for (const s of [-1, 1]) if (i > 1) g += leaf(nx, ny, a + s * (38 + r() * 30), 54 + r() * 26, 8.5, tone(76, 20, 41, 22));
      [x, y] = [nx, ny];
      a += (r() - 0.5) * 20;
    }
  }
  for (let i = 0; i < 46; i++) {
    const t = i / 45;
    const x = 512 + 40 + t * 400;
    for (const s of [-1, 1]) g += leaf(x, 256, s * (62 - t * 46 + (r() - 0.5) * 9), Math.min(1008 - x, Math.sin(t * 2.5 + 0.5) * 190 + 20) * (0.86 + r() * 0.16), 7.5, tone(74, 30, 35, 16));
  }
  g += '<path d="M512 250L1016 255V257L512 264Z" fill="#8f8a4e"/>';
  for (let i = 0; i < 95; i++) g += leaf(60 + r() * 392, 1024, -90 + (r() - 0.5) * 62, 190 + r() * 290, 7, tone(62, 30, 46, 18));
  for (let i = 0; i < 420; i++) {
    const a = r() * 6.28;
    const d = Math.sqrt(r()) * 205;
    g += leaf(768 + Math.cos(a) * d, 768 + Math.sin(a) * d, r() * 360, 46 + r() * 22, 13, tone(88, 28, 32, 24));
  }
  await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024">${g}</svg>`)).webp({ quality: 82 }).toFile(out('surfaces/foliage.webp'));
}

await Promise.all([...SURFACES.map(surface), ...SKIES.map(sky), foliage(), cast()]);
await props();
let total = 0;
for (const dir of ['surfaces', 'skies', 'people', 'models']) for (const f of readdirSync(path.resolve('public', dir))) { report(`${dir}/${f}`); total += statSync(out(`${dir}/${f}`)).size; }
console.log(`[assets] ${(total / 1048576).toFixed(1)} MiB in all`);
