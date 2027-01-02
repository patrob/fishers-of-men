import { create } from 'zustand';
import { BEATS } from '../data/beats';
import { DISCIPLES, type Disciple } from '../data/disciples';
import { heroOf, roadOf } from '../data/roads';
import { beatOf, isEnding, reduce, startBeat, stepOf, type StoryEvent, type StoryState } from './machine';
import { requestJump } from './runtime';
import { afterChapter, loadSave, progressOf, writeSave, type Progress, type Saved } from './save';
import { TUNING } from '../data/tuning';

export type Screen = 'title' | 'select' | 'play';

export type PanelKind = 'map' | 'log' | 'mouse';

interface GameStore {
  screen: Screen;
  discipleId: string;
  story: StoryState;
  /** Counts chapter visits, so that replaying a chapter builds its scene afresh. */
  run: number;
  /** Progress of each playable disciple. */
  roads: Saved['roads'];
  /** Target the player is close enough to act on. */
  near: number | null;
  /** Counts times a guard caught the player; the Director puts them back at the start of the step. */
  caught: number;
  /** Vantage points reached in this visit: the map is filled in. */
  surveyed: boolean;
  /** A panel open over the game. */
  panel: PanelKind | null;
  setScreen: (screen: Screen) => void;
  choose: (discipleId: string) => void;
  playBeat: (beat: number) => void;
  send: (event: StoryEvent) => void;
  setNear: (near: number | null) => void;
  getCaught: () => void;
  togglePanel: (panel: PanelKind) => void;
}

/** The map and the log open while walking or rowing, not over a card or the travel map. */
export const canOpenPanel = ({ screen, story }: Pick<GameStore, 'screen' | 'story'>): boolean => screen === 'play' && story.phase === 'play' && stepOf(story)?.kind !== 'map';

/** Seconds until the open card listens to a press, so that mashing cannot hide it. */
let hold = 0;
let holding = 0;
/** Counts only while the picture moves: a frozen page is no time to read. */
function holdCard(): void {
  hold = TUNING.cardHoldSeconds;
  cancelAnimationFrame(holding);
  let last = performance.now();
  const tick = () => {
    const now = performance.now();
    hold -= Math.min((now - last) / 1000, TUNING.maxStall);
    last = now;
    if (hold > 0) holding = requestAnimationFrame(tick);
  };
  holding = requestAnimationFrame(tick);
}
export const cardHeld = (): boolean => hold > 0;
const saved = loadSave();
/** The chapter that Start begins for the chosen disciple, as a place in BEATS. */
export const resumeBeat = ({ discipleId, roads }: Pick<GameStore, 'discipleId' | 'roads'>): number => roadOf(DISCIPLES.find((d) => d.id === discipleId)!)[progressOf(roads, discipleId).resume]!;
export const useProgress = (): Progress => useGame((s) => progressOf(s.roads, s.discipleId));

export const useGame = create<GameStore>()((set, get) => ({
  screen: 'title',
  discipleId: saved.who,
  story: startBeat(0),
  run: 0,
  roads: saved.roads,
  near: null,
  caught: 0,
  surveyed: false,
  panel: null,
  setScreen: (screen) => set({ screen, panel: null }),
  choose: (discipleId) => {
    if (!DISCIPLES.find((d) => d.id === discipleId)?.playable) return;
    set({ discipleId });
    writeSave({ who: discipleId, roads: get().roads });
  },
  playBeat: (beat) => {
    if (!BEATS[beat]) return;
    holdCard();
    set({ screen: 'play', discipleId: heroOf(beat).id, story: startBeat(beat), run: get().run + 1, near: null, surveyed: false, panel: null });
  },
  send: (event) => {
    const before = get().story;
    if ((event.type === 'dismiss' || event.type === 'next') && cardHeld()) return;
    const story = reduce(before, event);
    if (story === before) return;
    if (story.phase !== 'play') holdCard();
    if (story.phase === 'beatDone') {
      const hero = heroOf(story.beat);
      const road = roadOf(hero);
      const roads = { ...get().roads, [hero.id]: afterChapter(progressOf(get().roads, hero.id), road.indexOf(story.beat), road.length) };
      writeSave({ who: hero.id, roads });
      set({ roads });
    }
    if (story.beat !== before.beat) set({ story, run: get().run + 1, near: null, surveyed: false, panel: null });
    else set({ story, ...(story.step !== before.step || story.phase !== before.phase ? { near: null, panel: null, surveyed: get().surveyed || (stepOf(before)?.sweep ?? false) } : {}) });
  },
  setNear: (near) => {
    if (get().near !== near) set({ near });
  },
  getCaught: () => {
    const { story, caught, screen, panel } = get();
    if (screen === 'play' && !panel && story.phase === 'play') set({ story: reduce(story, { type: 'caught' }), caught: caught + 1, near: null });
  },
  togglePanel: (panel) => {
    // The mouse setting opens anywhere.
    if (panel === 'mouse' || canOpenPanel(get())) set({ panel: get().panel === panel ? null : panel });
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
  const { screen, story, send, panel, togglePanel, setScreen, playBeat } = useGame.getState();
  if (panel) return togglePanel(panel);
  if (screen === 'title') return setScreen('select');
  if (screen === 'select') return playBeat(resumeBeat(useGame.getState()));
  if (isEnding(story)) return setScreen('select');
  if (story.phase === 'verse' || story.phase === 'note') send({ type: 'dismiss' });
  else if (story.phase === 'beatDone') send({ type: 'next' });
  else pressAction();
}

export const useStory = (): StoryState => useGame((s) => s.story);
export function useDisciple(): Disciple {
  const id = useGame((s) => s.discipleId);
  return DISCIPLES.find((d) => d.id === id) ?? DISCIPLES[0]!;
}
