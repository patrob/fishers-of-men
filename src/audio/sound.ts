// All sound is synthesised with Tone.js, so the game ships no audio files.
// Tone is loaded on the first tap: browsers do not allow sound before that.
import type * as ToneModule from 'tone';
import { stepOf } from '../game/machine';
import { warn } from '../game/log';
import { useGame } from '../game/store';

type Tone = typeof ToneModule;
let started = false;

// Chapter moods: a mode to improvise in, and how bright the water/wind noise is.
const MODES = [
  { notes: ['D3', 'A3', 'C4', 'D4', 'F4', 'G4'], every: 1.5, air: 320 },
  { notes: ['D3', 'A3', 'D4', 'E4', 'F#4', 'A4', 'B4'], every: 0.95, air: 420 },
  { notes: ['G3', 'B3', 'D4', 'E4', 'G4', 'A4', 'B4'], every: 0.75, air: 700 },
  { notes: ['E3', 'B3', 'E4', 'F#4', 'G#4', 'B4', 'C#5'], every: 0.8, air: 620 },
  { notes: ['A2', 'E3', 'A3', 'C#4', 'E4', 'F#4', 'A4'], every: 0.9, air: 380 },
];

export async function startSound(): Promise<void> {
  if (started) return;
  started = true;
  try {
    const Tone: Tone = await import('tone');
    await Tone.start();
    wire(Tone);
  } catch (error) {
    started = false;
    warn('AUDIO_START', error);
  }
}

function wire(Tone: Tone): void {
  Tone.getDestination().volume.value = -7;
  const room = new Tone.Reverb({ decay: 3.2, wet: 0.35 }).toDestination();
  const harp = new Tone.PolySynth(Tone.Synth, { oscillator: { type: 'triangle' }, envelope: { attack: 0.006, decay: 0.9, sustain: 0, release: 1.1 } }).connect(room);
  harp.volume.value = -13;
  const bell = new Tone.PolySynth(Tone.Synth, { oscillator: { type: 'sine' }, envelope: { attack: 0.01, decay: 0.7, sustain: 0.05, release: 1.2 } }).connect(room);
  bell.volume.value = -11;
  const airFilter = new Tone.Filter(320, 'lowpass').connect(room);
  const air = new Tone.Noise('brown').connect(airFilter).start();
  air.volume.value = -27;
  new Tone.LFO({ frequency: 0.13, min: -32, max: -24 }).connect(air.volume).start();
  const splashFilter = new Tone.Filter(1500, 'bandpass').connect(room);
  const splash = new Tone.NoiseSynth({ noise: { type: 'pink' }, envelope: { attack: 0.01, decay: 0.45, sustain: 0 } }).connect(splashFilter);
  splash.volume.value = -11;
  const gustFilter = new Tone.Filter(500, 'bandpass').connect(room);
  const gust = new Tone.NoiseSynth({ noise: { type: 'pink' }, envelope: { attack: 2, decay: 3.2, sustain: 0.1, release: 1 } }).connect(gustFilter);
  gust.volume.value = -5;

  let mode = MODES[useGame.getState().story.beat]!;
  let next = Tone.now() + 0.4;
  let walk = 2;
  // A slow random walk over the mode: a harp that never quite repeats.
  setInterval(() => {
    if (Tone.now() < next || document.hidden) return;
    walk = Math.min(mode.notes.length - 1, Math.max(0, walk + Math.round((Math.random() - 0.5) * 4)));
    harp.triggerAttackRelease(mode.notes[walk]!, 0.6, undefined, 0.35 + Math.random() * 0.35);
    if (Math.random() < 0.3) harp.triggerAttackRelease(mode.notes[0]!, 1.2, undefined, 0.3);
    next = Tone.now() + mode.every * (Math.random() < 0.25 ? 2 : 1);
  }, 60);

  const chime = (notes: string[], gap = 0.1) => notes.forEach((n, i) => bell.triggerAttackRelease(n, 0.5, Tone.now() + i * gap, 0.6));
  const mute = (muted: boolean) => void (Tone.getDestination().mute = muted || document.hidden);
  mute(useGame.getState().muted);
  document.addEventListener('visibilitychange', () => mute(useGame.getState().muted));

  useGame.subscribe((s, was) => {
    if (s.muted !== was.muted) mute(s.muted);
    const now = s.story;
    const old = was.story;
    if (now === old) return;
    if (now.beat !== old.beat) {
      mode = MODES[now.beat]!;
      airFilter.frequency.rampTo(mode.air, 2);
    }
    const id = stepOf(now)?.id;
    if (now.acting !== null && old.acting === null) {
      if (id === 'cast' || id === 'letDown') splash.triggerAttackRelease(0.4, Tone.now() + 0.8);
      else if (id === 'baptize') splash.triggerAttackRelease(0.5, Tone.now() + 1.6);
      else chime(['D5', 'A5']);
    }
    if (id === 'haul' && now.done.length > old.done.length) splash.triggerAttackRelease(0.2);
    else if (now.done.length > old.done.length) chime(id === 'cast' ? ['D4', 'A3'] : ['A4', 'D5', 'F#5'], id === 'cast' ? 0.28 : 0.1);
    if (id === 'spirit' && stepOf(old)?.id !== 'spirit') gust.triggerAttackRelease(4);
    if (now.phase === 'beatDone' && old.phase !== 'beatDone') chime(['D4', 'F#4', 'A4', 'D5', 'F#5'], 0.14);
  });
}
