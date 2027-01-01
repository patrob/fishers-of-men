// Renders the faces used by the menus and verse cards, with the game's own bodies and colours:
//   PEOPLE_DIR=... [BLENDER=...] npm run portraits
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { DISCIPLES, JESUS_LOOK } from '../src/data/disciples.ts';

const people = process.env.PEOPLE_DIR;
if (!people) throw new Error('E_NO_PEOPLE_DIR: set PEOPLE_DIR to the folder that holds people.blend');
const blender = process.env.BLENDER ?? '/Applications/Blender.app/Contents/MacOS/Blender';
const root = path.resolve(import.meta.dirname, '..');
const faces = path.join(people, 'faces');
mkdirSync(faces, { recursive: true });
const all = [...DISCIPLES.map(({ id, look }) => ({ id, look })), { id: 'jesus', look: JESUS_LOOK }];
writeFileSync(path.join(faces, 'looks.json'), JSON.stringify(all));
execFileSync(blender, ['-b', path.join(people, 'people.blend'), '--python-exit-code', '1', '--python', path.join(root, 'scripts/blender/make_portraits.py'), '--', path.join(faces, 'looks.json'), faces], { stdio: ['ignore', 'ignore', 'inherit'] });
// One sheet, four across, in the order of DISCIPLES and then Jesus.
const size = 224;
const tiles = await Promise.all(all.map(async ({ id }, i) => ({ input: await sharp(path.join(faces, `${id}.png`)).resize(size).toBuffer(), left: (i % 4) * size, top: Math.floor(i / 4) * size })));
await sharp({ create: { width: size * 4, height: size * 3, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(tiles).webp({ quality: 84 }).toFile(path.join(root, 'public/people/faces.webp'));
console.log('[portraits] 12 faces');
