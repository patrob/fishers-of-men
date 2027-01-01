import { describe, expect, it } from 'vitest';
import { BEATS, beatIndex, stepCount } from '../../src/data/beats';
import { afterChapter } from '../../src/game/save';
import { isEnding, isPast, liveTargets, reduce, startBeat, stepOf, type StoryState } from '../../src/game/machine';

const finishStep = (s: StoryState): StoryState => {
  const index = s.step;
  let guard = 0;
  while (s.phase === 'play' && s.step === index && guard++ < 50) {
    const step = stepOf(s)!;
    const target = step.targets.length > 0 ? liveTargets(s)[0]! : s.done.length;
    if (step.kind === 'act' || step.kind === 'map') s = reduce(s, { type: 'act', target });
    s = reduce(s, { type: 'settle', target });
  }
  while (s.phase === 'verse') s = reduce(s, { type: 'dismiss' });
  return s;
};

describe('story machine', () => {
  it('runs from the first beat to the ending', () => {
    let s = startBeat(0);
    const seen: string[] = [];
    while (!isEnding(s)) {
      if (s.phase === 'beatDone') s = reduce(s, { type: 'next' });
      seen.push(`${BEATS[s.beat]!.id}/${stepOf(s)!.id}`);
      s = finishStep(s);
      expect(seen.length).toBeLessThan(40);
    }
    expect(seen).toEqual(BEATS.flatMap((b) => b.steps.map((x) => `${b.id}/${x.id}`)));
  });

  it('stays at the ending when asked for a next beat', () => {
    const s: StoryState = { ...startBeat(BEATS.length - 1), phase: 'beatDone' };
    expect(reduce(s, { type: 'next' })).toBe(s);
  });

  it('opens only the next fishing spot at night', () => {
    let s = startBeat(beatIndex('night'));
    expect(liveTargets(s)).toEqual([0]);
    expect(reduce(s, { type: 'act', target: 1 })).toBe(s);
    s = reduce(reduce(s, { type: 'act', target: 0 }), { type: 'settle', target: 0 });
    expect(liveTargets(s)).toEqual([1]);
  });

  it('does not settle an action that was never started', () => {
    const s = startBeat(beatIndex('night'));
    expect(reduce(s, { type: 'settle', target: 0 })).toBe(s);
  });

  it('serves groups in any order but never the same group twice', () => {
    let s = finishStep(startBeat(beatIndex('loaves')));
    expect(stepOf(s)!.id).toBe('serve');
    s = reduce(reduce(s, { type: 'act', target: 4 }), { type: 'settle', target: 4 });
    expect(s.done).toEqual([4]);
    expect(reduce(s, { type: 'act', target: 4 })).toBe(s);
  });

  it('ignores play events while a verse is open, then shows every verse', () => {
    let s = reduce(startBeat(beatIndex('catch')), { type: 'settle', target: 0 });
    expect(s).toMatchObject({ phase: 'verse', verses: ['deep', 'atYourWord'] });
    expect(reduce(s, { type: 'settle', target: 0 })).toBe(s);
    s = reduce(s, { type: 'dismiss' });
    expect(s).toMatchObject({ phase: 'verse', verses: ['atYourWord'] });
    expect(reduce(s, { type: 'dismiss' })).toMatchObject({ phase: 'play', verses: [] });
  });

  it('starts a step again when the player is caught, and only while playing', () => {
    let s = finishStep(startBeat(beatIndex('loaves')));
    s = reduce(reduce(s, { type: 'act', target: 4 }), { type: 'settle', target: 4 });
    const again = reduce(reduce(s, { type: 'act', target: 1 }), { type: 'caught' });
    expect(again).toMatchObject({ phase: 'play', step: s.step, done: [], acting: null });
    const card: StoryState = { ...s, phase: 'verse', verses: ['gather'] };
    expect(reduce(card, { type: 'caught' })).toBe(card);
  });

  it('reports a step as past only after it is finished', () => {
    const s = startBeat(beatIndex('catch'));
    expect(isPast(s, 'hear')).toBe(false);
    expect(isPast(finishStep(s), 'hear')).toBe(true);
  });
});

describe('progress', () => {
  it('unlocks the next chapter and resumes there', () => {
    expect(afterChapter({ furthest: 0, resume: 0 }, 0)).toEqual({ furthest: 1, resume: 1 });
  });
  it('keeps later chapters unlocked when an early one is replayed', () => {
    expect(afterChapter({ furthest: 4, resume: 4 }, 0)).toEqual({ furthest: 4, resume: 1 });
  });
  it('starts over after the ending', () => {
    const last = BEATS.length - 1;
    expect(afterChapter({ furthest: last, resume: last }, last)).toEqual({ furthest: last, resume: 0 });
  });
});

describe('beat data', () => {
  it('keeps the beats in story order', () => {
    expect(BEATS.map((b) => b.id)).toEqual(['night', 'catch', 'loaves', 'pentecost', 'church', 'prison']);
  });

  it('fills twelve baskets', () => {
    const gather = BEATS[beatIndex('loaves')]!.steps.find((s) => s.id === 'gather')!;
    expect(stepCount(gather) * (gather.worth ?? 1)).toBe(12);
  });

  it.each(BEATS.flatMap((b) => b.steps.map((s) => [b, s] as const)))('can be finished: $id', (beat, step) => {
    const [x0, z0, x1, z1] = beat.bounds;
    for (const [x, z] of [beat.start, ...step.targets]) {
      expect(x).toBeGreaterThan(x0);
      expect(x).toBeLessThan(x1);
      expect(z).toBeGreaterThan(z0);
      expect(z).toBeLessThan(z1);
    }
    expect(stepCount(step)).toBeGreaterThan(0);
    if (step.targets.length > 0) expect(stepCount(step)).toBe(step.targets.length);
    if (step.kind === 'wait' || step.kind === 'act' || step.kind === 'map') expect(step.seconds).toBeGreaterThan(0);
  });
});
