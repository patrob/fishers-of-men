import { create } from 'zustand';
import { BEATS } from '../data/beats';
import { DISCIPLES, type Disciple } from '../data/disciples';
import { reduce, startBeat, stepOf, type StoryEvent, type StoryState } from './machine';
import { loadFurthest, saveFurthest } from './save';

export type Screen = 'title' | 'select' | 'play';

interface GameStore {
  screen: Screen;
  discipleId: string;
  story: StoryState;
  /** Counts chapter visits, so that replaying a chapter builds its scene afresh. */
  run: number;
  furthest: number;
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

export const useGame = create<GameStore>()((set, get) => ({
  screen: 'title',
  discipleId: DISCIPLES[0]!.id,
  story: startBeat(0),
  run: 0,
  furthest: loadFurthest(),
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
    const story = reduce(before, event);
    if (story === before) return;
    if (story.beat !== before.beat) {
      saveFurthest(story.beat);
      set({ story, run: get().run + 1, furthest: Math.max(get().furthest, story.beat), near: null });
    } else {
      set({ story, ...(story.step !== before.step ? { near: null } : {}) });
    }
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
