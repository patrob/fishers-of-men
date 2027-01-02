// The story as a pure state machine. Scenes and UI only read this state and send events.
//
//   phase   event     -> phase
//   note    dismiss   -> play
//   play    act       -> play   (acting = target)
//   play    settle    -> play | verse | beatDone
//   play    caught    -> play   (this step starts again)
//   verse   dismiss   -> verse | play | beatDone
//   beatDone next     -> play | note (the disciple's next beat); ignored after their last beat, where the story ends
//
// Any other pair is ignored and returns the same object.
import { BEATS, stepCount, type BeatDef, type StepDef } from '../data/beats';
import { nextOf } from '../data/roads';
import type { VerseId } from '../data/scripture';

export type Phase = 'note' | 'play' | 'verse' | 'beatDone';

export interface StoryState {
  phase: Phase;
  beat: number;
  step: number;
  /** Targets (or tap numbers) finished in this step. */
  done: readonly number[];
  /** Target whose action is playing right now. */
  acting: number | null;
  verses: readonly VerseId[];
}

export type StoryEvent = { type: 'act'; target: number } | { type: 'settle'; target: number } | { type: 'caught' } | { type: 'dismiss' } | { type: 'next' };

export const startBeat = (beat: number): StoryState => ({ phase: BEATS[beat]?.note ? 'note' : 'play', beat, step: 0, done: [], acting: null, verses: [] });

export const isEnding = (s: StoryState): boolean => s.phase === 'beatDone' && nextOf(s.beat) === undefined;

export const beatOf = (s: StoryState): BeatDef => BEATS[s.beat]!;
export const stepOf = (s: StoryState): StepDef | undefined => beatOf(s).steps[s.step];

export function liveTargets(s: StoryState): number[] {
  const step = stepOf(s);
  if (!step || s.phase !== 'play') return [];
  const open = step.targets.map((_, i) => i).filter((i) => !s.done.includes(i));
  return step.ordered ? open.slice(0, 1) : open;
}

/** True once the named step of the current beat is finished. Scenes use it to dress themselves. */
export function isPast(s: StoryState, stepId: string): boolean {
  const index = beatOf(s).steps.findIndex((x) => x.id === stepId);
  return index >= 0 && s.step > index;
}

function accepts(s: StoryState, step: StepDef, target: number): boolean {
  if (step.targets.length > 0) return liveTargets(s).includes(target);
  return target === s.done.length;
}

function settle(s: StoryState, target: number): StoryState {
  const step = stepOf(s);
  if (!step || !accepts(s, step, target)) return s;
  if ((step.kind === 'act' || step.kind === 'map') && s.acting !== target) return s;
  const done = [...s.done, target];
  if (done.length < stepCount(step)) return { ...s, done, acting: null };
  const next = s.step + 1;
  const verses = step.verses ?? [];
  const phase: Phase = verses.length > 0 ? 'verse' : next < beatOf(s).steps.length ? 'play' : 'beatDone';
  return { ...s, phase, step: next, done: [], acting: null, verses };
}

export function reduce(s: StoryState, e: StoryEvent): StoryState {
  switch (e.type) {
    case 'act': {
      const step = stepOf(s);
      if (s.phase !== 'play' || (step?.kind !== 'act' && step?.kind !== 'map') || s.acting !== null || !accepts(s, step, e.target)) return s;
      return { ...s, acting: e.target };
    }
    case 'settle':
      return s.phase === 'play' ? settle(s, e.target) : s;
    case 'caught':
      return s.phase === 'play' ? { ...s, done: [], acting: null } : s;
    case 'dismiss': {
      if (s.phase === 'note') return { ...s, phase: 'play' };
      if (s.phase !== 'verse') return s;
      const verses = s.verses.slice(1);
      if (verses.length > 0) return { ...s, verses };
      return { ...s, verses, phase: stepOf(s) ? 'play' : 'beatDone' };
    }
    case 'next': {
      const next = s.phase === 'beatDone' ? nextOf(s.beat) : undefined;
      return next === undefined ? s : startBeat(next);
    }
  }
}
