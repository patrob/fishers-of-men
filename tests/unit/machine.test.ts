import { describe, expect, it } from 'vitest';
import { BEATS, beatIndex, stepCount } from '../../src/data/beats';
import { heroOf, nextOf, roadOf } from '../../src/data/roads';
import { DISCIPLES } from '../../src/data/disciples';
import { afterChapter, parseSave } from '../../src/game/save';
import { beatOf, isEnding, isPast, liveTargets, reduce, startBeat, stepOf, type StoryState } from '../../src/game/machine';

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
  it.each(DISCIPLES.filter((d) => d.playable).map((d) => [d.name, d] as const))('runs from the first beat to the ending for %s', (_name, who) => {
    const road = roadOf(who);
    let s = startBeat(road[0]!);
    const seen: string[] = [];
    while (!isEnding(s)) {
      if (s.phase === 'beatDone') s = reduce(s, { type: 'next' });
      if (s.phase === 'note') s = reduce(s, { type: 'dismiss' });
      seen.push(`${BEATS[s.beat]!.id}/${stepOf(s)!.id}`);
      s = finishStep(s);
      expect(seen.length).toBeLessThan(40);
    }
    expect(seen).toEqual(road.flatMap((i) => BEATS[i]!.steps.map((x) => `${BEATS[i]!.id}/${x.id}`)));
  });

  it('stays at the ending when asked for a next beat', () => {
    for (const id of ['prison', 'ephesus'] as const) {
      const s: StoryState = { ...startBeat(beatIndex(id)), phase: 'beatDone' };
      expect(isEnding(s)).toBe(true);
      expect(reduce(s, { type: 'next' })).toBe(s);
    }
  });

  it('opens a chapter that is not from the Bible with a note, and plays only after it is read', () => {
    const s = startBeat(beatIndex('ephesus'));
    expect(s.phase).toBe('note');
    expect(beatOf(s).note).toMatch(/not in the Bible/);
    expect(liveTargets(s)).toEqual([]);
    expect(reduce(s, { type: 'act', target: 0 })).toBe(s);
    expect(reduce(s, { type: 'dismiss' })).toMatchObject({ phase: 'play', step: 0 });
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
    expect(afterChapter({ furthest: 0, resume: 0 }, 0, 6)).toEqual({ furthest: 1, resume: 1 });
  });
  it('keeps later chapters unlocked when an early one is replayed', () => {
    expect(afterChapter({ furthest: 4, resume: 4 }, 0, 6)).toEqual({ furthest: 4, resume: 1 });
  });
  it('starts over after the ending', () => {
    expect(afterChapter({ furthest: 4, resume: 4 }, 4, 5)).toEqual({ furthest: 4, resume: 0 });
  });
  it('keeps a save from the first version, as Peter\'s', () => {
    expect(parseSave('{"furthest":3,"resume":2}')).toEqual({ who: 'peter', roads: { peter: { furthest: 3, resume: 2 }, john: { furthest: 0, resume: 0 } } });
  });
  it('keeps each disciple\'s place apart', () => {
    const saved = { who: 'john', roads: { peter: { furthest: 5, resume: 0 }, john: { furthest: 2, resume: 2 } } };
    expect(parseSave(JSON.stringify(saved))).toEqual(saved);
  });
  it('repairs a save that makes no sense', () => {
    for (const text of [null, 'null', '[]', '7', '{"who":"andrew","roads":{"peter":{"furthest":99,"resume":-4},"john":"x"}}']) {
      const { who, roads } = parseSave(text);
      expect(who).toBe('peter');
      expect(roads['peter']!.resume).toBe(0);
      expect(roads['peter']!.furthest).toBeLessThan(6);
      expect(roads['john']).toEqual({ furthest: 0, resume: 0 });
    }
  });
});

describe('beat data', () => {
  it('keeps the beats in story order', () => {
    const [peter, john] = ['peter', 'john'].map((id) => roadOf(DISCIPLES.find((d) => d.id === id)!).map((i) => BEATS[i]!.id));
    expect(peter).toEqual(['night', 'catch', 'loaves', 'pentecost', 'church', 'prison']);
    expect(john).toEqual(['nets', 'mountain', 'tomb', 'gate', 'ephesus']);
  });

  it('gives every chapter to exactly one playable disciple', () => {
    for (const [i, b] of BEATS.entries()) {
      expect(DISCIPLES.filter((d) => d.beats.includes(b.id)).map((d) => d.playable), b.id).toEqual([true]);
      expect([undefined, heroOf(i)]).toContain(nextOf(i) === undefined ? undefined : heroOf(nextOf(i)!));
    }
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
