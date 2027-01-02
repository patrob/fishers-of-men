import { describe, expect, it } from 'vitest';
import { cueFor } from '../../src/audio/cues';
import { BEATS, beatIndex, type BeatId } from '../../src/data/beats';
import { reduce, startBeat, type StoryState } from '../../src/game/machine';

const at = (beat: BeatId, step: string): StoryState => ({ ...startBeat(beatIndex(beat)), phase: 'play', step: BEATS[beatIndex(beat)]!.steps.findIndex((s) => s.id === step) });

describe('the great sounds', () => {
  it.each([['mountain', 'shine', 'cloud', 'rumble'], ['gate', 'stand', 'rise', 'glory']] as const)('%s: after %s, %s sounds only once its verses are read', (beat, before, _id, cue) => {
    let old = at(beat, before);
    if (before === 'stand') old = reduce(old, { type: 'act', target: 0 });
    let now = reduce(old, { type: 'settle', target: 0 });
    expect(now.phase).toBe('verse');
    expect(cueFor(now, old)).toBeUndefined();
    while (now.phase === 'verse') {
      old = now;
      now = reduce(old, { type: 'dismiss' });
      expect(cueFor(now, old)).toBe(now.phase === 'verse' ? undefined : cue);
    }
  });

  it('lights the cell as the chapter opens, and does not repeat itself', () => {
    const cell = at('prison', 'light');
    expect(cueFor(cell, { ...at('church', 'breakBread'), phase: 'beatDone' })).toBe('glory');
    expect(cueFor({ ...cell }, cell)).toBeUndefined();
  });
});
