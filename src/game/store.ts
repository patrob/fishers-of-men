import { create } from 'zustand';
import { BEATS } from '../data/beats';
import { DISCIPLES, type Disciple } from '../data/disciples';
import { reduce, startBeat, stepOf, type StoryEvent, type StoryState } from './machine';
import { afterChapter, loadProgress, saveProgress, type Progress } from './save';
import { TUNING } from '../data/tuning';

export type Screen = 'title' | 'select' | 'play';

interface GameStore {
  screen: Screen;
  discipleId: string;
  story: StoryState;
  /** Counts chapter visits, so that replaying a chapter builds its scene afresh. */
  run: number;
  progress: Progress;
  /** Target the player is close enough to act on. */
  near: number | null;
  muted: boolean;
  setScreen: (screen: Screen) => void;
  choose: (discipleId: string) => void;
  playBeat: (beat: number) => void;
  send: (event: StoryEvent) => void;
  setNear: (near: number | null) => void;
  toggleMute: () => void;
}

/** When the open card appeared. */
let cardSince = 0;

export const useGame = create<GameStore>()((set, get) => ({
  screen: 'title',
  discipleId: DISCIPLES[0]!.id,
  story: startBeat(0),
  run: 0,
  progress: loadProgress(),
  near: null,
  muted: false,
  setScreen: (screen) => set({ screen }),
  choose: (discipleId) => {
    if (DISCIPLES.find((d) => d.id === discipleId)?.playable) set({ discipleId });
  },
  playBeat: (beat) => {
    if (BEATS[beat]) set({ screen: 'play', story: startBeat(beat), run: get().run + 1, near: null });
  },
  send: (event) => {
    const before = get().story;
    if ((event.type === 'dismiss' || event.type === 'next') && performance.now() - cardSince < TUNING.cardHoldSeconds * 1000) return;
    const story = reduce(before, event);
    if (story === before) return;
    if (story.phase !== 'play') cardSince = performance.now();
    if (story.phase === 'beatDone') {
      const progress = afterChapter(get().progress, story.beat);
      saveProgress(progress);
      set({ progress });
    }
    if (story.beat !== before.beat) set({ story, run: get().run + 1, near: null });
    else set({ story, ...(story.step !== before.step ? { near: null } : {}) });
  },
  setNear: (near) => {
    if (get().near !== near) set({ near });
  },
  toggleMute: () => set({ muted: !get().muted }),
}));

/** The big button (or Space / Enter). */
export function pressAction(): void {
  const { screen, story, near, send } = useGame.getState();
  const step = stepOf(story);
  if (screen !== 'play' || story.phase !== 'play' || !step) return;
  if (step.kind === 'act' && near !== null) send({ type: 'act', target: near });
  if (step.kind === 'map') send({ type: 'act', target: 0 });
  if (step.kind === 'tap') send({ type: 'settle', target: story.done.length });
}

/** Space or Enter: the big button, or the card that is open. */
export function pressKey(): void {
  const { screen, story, send } = useGame.getState();
  if (screen !== 'play') return;
  if (story.phase === 'verse') send({ type: 'dismiss' });
  else if (story.phase === 'beatDone') send({ type: 'next' });
  else pressAction();
}

export const useStory = (): StoryState => useGame((s) => s.story);
export function useDisciple(): Disciple {
  const id = useGame((s) => s.discipleId);
  return DISCIPLES.find((d) => d.id === id) ?? DISCIPLES[0]!;
}
