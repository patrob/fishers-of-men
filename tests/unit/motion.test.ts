import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { clipsOf } from '../../src/scene/people/motion';

it('keeps people on their knees once they have knelt', () => {
  const json = JSON.parse(readFileSync('public/people/motion.json', 'utf8')) as { bones: string[]; clips: Record<string, [number, number, number, number]> };
  const bin = readFileSync('public/people/motion.bin');
  const data = new Int16Array(bin.buffer, bin.byteOffset, bin.length / 2);
  const stride = json.bones.length * 4 + 4;
  const { start, rows, loop } = clipsOf(json.clips).kneel;
  // The hip's height, in millimetres from standing, in the frame that a finished clip holds.
  expect(loop).toBe(false);
  expect(data[(start + rows - 1) * stride + stride - 3]).toBeLessThan(-450);
});
