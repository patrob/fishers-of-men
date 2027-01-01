import { create } from 'zustand';
import { BEATS } from '../data/beats';
import { DISCIPLES, type Disciple } from '../data/disciples';
import { beatOf, isEnding, reduce, startBeat, stepOf, type StoryEvent, type StoryState } from './machine';
import { requestJump } from './runtime';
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
  /** Counts times a guard caught the player; the Director puts them back at the start of the step. */
  caught: number;
  /** Vantage points reached in this visit: the map is filled in. */
  surveyed: boolean;
  /** A panel open over the game. */
  panel: 'map' | 'log' | null;
  setScreen: (screen: Screen) => void;
  choose: (discipleId: string) => void;
  playBeat: (beat: number) => void;
  send: (event: StoryEvent) => void;
  setNear: (near: number | null) => void;
  toggleMute: () => void;
  getCaught: () => void;
  togglePanel: (panel: 'map' | 'log') => void;
}

/** The map and the log open while walking or rowing, not over a card or the travel map. */
export const canOpenPanel = ({ screen, story }: Pick<GameStore, 'screen' | 'story'>): boolean => screen === 'play' && story.phase === 'play' && stepOf(story)?.kind !== 'map';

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
  caught: 0,
  surveyed: false,
  panel: null,
  setScreen: (screen) => set({ screen }),
  choose: (discipleId) => {
    if (DISCIPLES.find((d) => d.id === discipleId)?.playable) set({ discipleId });
  },
  playBeat: (beat) => {
    if (BEATS[beat]) set({ screen: 'play', story: startBeat(beat), run: get().run + 1, near: null, surveyed: false, panel: null });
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
    if (story.beat !== before.beat) set({ story, run: get().run + 1, near: null, surveyed: false, panel: null });
    else set({ story, ...(story.step !== before.step || story.phase !== before.phase ? { near: null, panel: null, surveyed: get().surveyed || (stepOf(before)?.sweep ?? false) } : {}) });
  },
  setNear: (near) => {
    if (get().near !== near) set({ near });
  },
  toggleMute: () => set({ muted: !get().muted }),
  getCaught: () => {
    const { story, caught, screen, panel } = get();
    if (screen === 'play' && !panel && story.phase === 'play') set({ story: reduce(story, { type: 'caught' }), caught: caught + 1, near: null });
  },
  togglePanel: (panel) => {
    if (canOpenPanel(get())) set({ panel: get().panel === panel ? null : panel });
  },
}));

/** The big button (or Space / Enter / E). With nothing to do here it jumps, or climbs if there is a wall. */
export function pressAction(): void {
  const { screen, story, near, send } = useGame.getState();
  const step = stepOf(story);
  if (screen !== 'play' || story.phase !== 'play' || !step) return;
  if (step.kind === 'act' && near !== null) send({ type: 'act', target: near });
  else if (step.kind === 'map') send({ type: 'act', target: 0 });
  else if (step.kind === 'tap') send({ type: 'settle', target: story.done.length });
  else if (beatOf(story).travel === 'walk') requestJump();
}

/** Space, Enter or a gamepad's main button: whatever the biggest button on the screen does. */
export function pressKey(): void {
  const { screen, story, send, panel, togglePanel, setScreen, playBeat, progress } = useGame.getState();
  if (screen === 'title') return setScreen('select');
  if (screen === 'select') return playBeat(progress.resume);
  if (isEnding(story)) return setScreen('select');
  if (panel) return togglePanel(panel);
  if (story.phase === 'verse') send({ type: 'dismiss' });
  else if (story.phase === 'beatDone') send({ type: 'next' });
  else pressAction();
}

export const useStory = (): StoryState => useGame((s) => s.story);
export function useDisciple(): Disciple {
  const id = useGame((s) => s.discipleId);
  return DISCIPLES.find((d) => d.id === id) ?? DISCIPLES[0]!;
}
