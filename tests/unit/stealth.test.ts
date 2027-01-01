import { describe, expect, it } from 'vitest';
import { TUNING } from '../../src/data/tuning';
import { hidden, spotted } from '../../src/game/stealth';

const S = TUNING.stealth;
// Faces +z.
const guard = { x: 0, y: 0, z: 0, heading: 0 };
const who = (x: number, z: number, more = {}) => ({ x, y: 0, z, blended: false, move: 'ground', ...more });

describe('what a guard sees', () => {
  it('sees ahead, sooner when near', () => {
    const near = spotted(guard, who(0, 2));
    const far = spotted(guard, who(0, S.range - 0.5));
    expect(near).toBeLessThan(far);
    expect(far).toBeLessThan(Infinity);
  });
  it('does not see behind, to the side or too far away', () => {
    for (const at of [who(0, -1), who(0, -5), who(6, 1), who(0, S.range + 0.1)]) expect(spotted(guard, at)).toBe(Infinity);
  });
  it('rarely looks up at the roofs', () => {
    expect(spotted(guard, who(0, 6, { y: 4 }))).toBe(Infinity);
    expect(spotted(guard, who(0, 6))).toBeLessThan(Infinity);
  });
  it('does not notice someone in a crowd', () => {
    expect(spotted(guard, who(0, 2, { blended: true }))).toBe(Infinity);
  });
});

describe('blending in', () => {
  const near = Array.from({ length: S.blendPeople }, (_, i) => [0.5 * i, 1] as const);
  it('needs enough people close by', () => {
    expect(hidden(0, 0, 0, near)).toBe(true);
    expect(hidden(0, 0, 0, near.slice(1))).toBe(false);
    expect(hidden(20, 0, 0, near)).toBe(false);
  });
  it('does not work from a roof', () => expect(hidden(0, 3, 0, near)).toBe(false));
});
