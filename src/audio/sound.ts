// All sound is synthesised with Tone.js, so the game ships no audio files.
// Tone is loaded on the first tap: browsers do not allow sound before that.
import type * as ToneModule from 'tone';
import { DRUMS, SCORES, type Score } from '../data/music';
import { beatOf, stepOf } from '../game/machine';
import { warn } from '../game/log';
import { player } from '../game/runtime';
import { useSettings } from '../game/settings';
import { useGame } from '../game/store';
import { makeBand } from './band';

type Tone = typeof ToneModule;
type Game = ReturnType<typeof useGame.getState>;
let started = false;
let module: Promise<Tone> | undefined;

/** Fetch early, so the first tap can start sound at once. A failed download is tried again on the next tap. */
export function loadTone(): Promise<Tone> {
  module ??= import('tone').catch((error: unknown) => {
    module = undefined;
    throw error;
  });
  return module;
}

/** Call on every tap: it starts sound the first time, and wakes it after a phone call, Siri or a locked screen. */
export async function startSound(): Promise<void> {
  try {
    const Tone: Tone = await loadTone();
    if (Tone.getContext().state !== 'running') await Tone.start();
    if (started) return;
    started = true;
    wire(Tone);
  } catch (error) {
    warn('AUDIO_START', error);
  }
}

/** How often the band looks at the game, in milliseconds, and how far ahead it writes the music, in seconds. */
const TICK = 50;
const AHEAD = 0.3;
const random = (from: number, to: number): number => from + Math.random() * (to - from);
const pick = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)]!;

function wire(Tone: Tone): void {
  const band = makeBand(Tone);
  const hush = () => void (Tone.getDestination().mute = useSettings.getState().muted || document.hidden);
  hush();
  useSettings.subscribe(hush);
  document.addEventListener('visibilitychange', hush);

  let score: Score = SCORES[beatOf(useGame.getState().story).id];
  const settle = (next: Score) => {
    score = next;
    band.place(next.place);
  };
  settle(score);

  // ---- music: harp and pad over the chords, a flute now and then, and a drum when it matters
  let at = Tone.now() + 0.3;
  let note = 0;
  let tune = 0;
  const music = () => {
    const now = Tone.now();
    // After a pause, carry on from here instead of catching up.
    if (at < now) at = now + 0.05;
    while (at < now + AHEAD) {
      const { screen, story, panel } = useGame.getState();
      const step = screen === 'play' ? stepOf(story)?.id ?? '' : '';
      const drum = story.phase === 'play' && !panel ? DRUMS[step] ?? 0 : 0;
      const chord = score.chords[Math.floor(note / 16) % score.chords.length]!;
      const beat = note % 8;
      const pulse = score.pulse * (step === 'sneak' ? 0.85 : 1);
      if (note % 16 === 0) band.pad(chord.slice(0, 4), pulse * 15, at);
      // Up the chord and back down, with holes in it so that it breathes.
      const climb = [0, 1, 2, 3, 4, 3, 2, 1][beat]!;
      if (beat === 0 || Math.random() < (drum ? 0.92 : 0.66)) band.pluck(chord[climb % chord.length]!, at, beat === 0 ? 0.62 : random(0.28, 0.46));
      if (drum && (beat === 0 || beat === 3 || beat === 6)) band.drum(at, (beat === 0 ? 0.9 : 0.5) * drum);
      if (drum === 1 && beat % 2 === 1) band.shake(at, 0.35);
      if (note % 32 >= 16 && beat % 2 === 0 && Math.random() < 0.55) {
        tune = Math.min(score.tune.length - 1, Math.max(0, tune + pick([-2, -1, -1, 1, 1, 2])));
        band.flute(score.tune[tune]!, pulse * pick([1.6, 1.8, 3.4]), at);
      }
      at += pulse;
      note += 1;
    }
  };

  // ---- the place, and the player's own feet
  let was = { move: player.move as string, seen: 0, y: 0 };
  let walked = 0;
  let nextBird = 0;
  const world = () => {
    const now = Tone.now();
    const { screen, story, panel } = useGame.getState();
    if (score.place.birds && now > nextBird) {
      if (nextBird) band.bird(random(0.25, 0.6) * score.place.birds);
      nextBird = now + random(1.2, 5) / score.place.birds;
    }
    if (screen !== 'play' || story.phase !== 'play' || panel) return;
    const walking = beatOf(story).travel === 'walk';
    if (walking && player.move === 'ground' && player.speed > 0.6) {
      walked += (player.speed * TICK) / 1000;
      const stride = player.speed > 5 ? 1.35 : player.speed > 2 ? 1.05 : 0.7;
      if (walked > stride) {
        walked = 0;
        band.step(player.y > 1 ? score.ground * 0.8 : score.ground, 0.35 + player.speed * 0.07);
      }
    } else if (player.move === 'climb' && player.speed > 0.1) {
      walked += TICK / 1000;
      if (walked > 0.34) {
        walked = 0;
        band.step(900, 0.5);
      }
    }
    if (walking && player.move !== was.move) {
      if (player.move === 'air') band.leap();
      else if (player.move === 'vault') band.step(700, 0.9);
      else if (was.move === 'air') band.land(Math.min(1, 0.4 + Math.max(0, was.y - player.y)));
    }
    if (player.seen > 0.25 && was.seen <= 0.25) band.alert();
    was = { move: player.move, seen: player.seen, y: player.move === 'air' ? Math.max(was.y, player.y) : player.y };
  };

  setInterval(() => {
    if (document.hidden || Tone.getContext().state !== 'running') return;
    try {
      music();
      world();
    } catch (error) {
      warn('AUDIO_PLAY', error);
    }
  }, TICK);

  // ---- what happens in the story
  const react = (s: Game, before: Game) => {
    if (s.screen !== before.screen || s.panel !== before.panel || s.discipleId !== before.discipleId) band.click();
    if (s.caught !== before.caught) band.caught();
    const now = s.story;
    const old = before.story;
    if (now === old) return;
    if (now.beat !== old.beat) settle(SCORES[beatOf(now).id]);
    const step = stepOf(now);
    const id = step?.id;
    if (now.acting !== null && old.acting === null) {
      if (id === 'cast' || id === 'letDown') band.splash(0.4, 0.8);
      else if (id === 'baptize') band.splash(0.5, 1.6);
      else if (step?.sweep) band.wings();
      else if (id === 'knock') band.knock();
      else band.chime(['D5', 'A5']);
    }
    if (id === 'haul' && now.done.length > old.done.length) band.splash(0.2);
    else if (now.done.length > old.done.length) band.chime(id === 'cast' ? ['D4', 'A3'] : ['A4', 'D5', 'F#5'], id === 'cast' ? 0.28 : 0.1);
    if (now.step !== old.step || now.beat !== old.beat) {
      if (id === 'spirit') band.gust();
      if (id === 'light' || id === 'shine' || id === 'rise') band.glory();
      if (id === 'cloud') band.rumble();
    }
    if (now.phase === 'verse' && old.phase !== 'verse') band.chime(['G4', 'D5'], 0.16);
    if (now.phase === 'beatDone' && old.phase !== 'beatDone') band.chime(['D4', 'F#4', 'A4', 'D5', 'F#5'], 0.14);
  };
  useGame.subscribe((s, before) => {
    if (Tone.getContext().state !== 'running') return;
    try {
      react(s, before);
    } catch (error) {
      warn('AUDIO_PLAY', error);
    }
  });
}
