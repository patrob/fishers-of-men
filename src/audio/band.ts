// The instruments. sound.ts decides what they play and when.
import type * as ToneModule from 'tone';
import type { Score } from '../data/music';

type Tone = typeof ToneModule;
export type Band = ReturnType<typeof makeBand>;

export function makeBand(Tone: Tone) {
  // Three groups, so that one can be balanced without touching the others, and a limiter so that nothing is ever harsh.
  const out = new Tone.Limiter(-2).toDestination();
  const room = new Tone.Reverb({ decay: 3.4, wet: 1 }).connect(out);
  const group = (volume: number, echo: number) => {
    const dry = new Tone.Volume(volume).connect(out);
    dry.connect(new Tone.Gain(echo).connect(room));
    return dry;
  };
  const score = group(-5, 0.45);
  const around = group(-4, 0.12);
  const acts = group(-2, 0.22);

  const harp = new Tone.PolySynth(Tone.Synth, { oscillator: { type: 'triangle' }, envelope: { attack: 0.004, decay: 0.9, sustain: 0, release: 1 } }).connect(score);
  harp.volume.value = -10;
  const warm = new Tone.Filter(900, 'lowpass').connect(score);
  const pad = new Tone.PolySynth(Tone.Synth, { oscillator: { type: 'fatsawtooth', count: 2, spread: 14 }, envelope: { attack: 1.6, decay: 0.5, sustain: 0.7, release: 2.6 } }).connect(warm);
  pad.volume.value = -27;
  const breath = new Tone.Vibrato(4.6, 0.09).connect(score);
  const flute = new Tone.Synth({ oscillator: { type: 'sine' }, envelope: { attack: 0.09, decay: 0.2, sustain: 0.75, release: 0.5 } }).connect(breath);
  flute.volume.value = -15;
  const drum = new Tone.MembraneSynth({ pitchDecay: 0.03, octaves: 3, envelope: { attack: 0.002, decay: 0.32, sustain: 0, release: 0.2 } }).connect(score);
  drum.volume.value = -9;
  const shaker = new Tone.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.004, decay: 0.05, sustain: 0 } }).connect(new Tone.Filter(6200, 'highpass').connect(score));
  shaker.volume.value = -26;

  // ---- the place: four noises that never stop, turned up and down
  const bed = (type: 'brown' | 'pink' | 'white', filter: ToneModule.Filter, slow: number) => {
    const level = new Tone.Gain(0).connect(around);
    const swell = new Tone.Gain(0.7).connect(level);
    new Tone.LFO({ frequency: slow, min: 0.35, max: 1 }).connect(swell.gain).start();
    new Tone.Noise(type).connect(filter.connect(swell)).start();
    return level;
  };
  const water = bed('brown', new Tone.Filter(520, 'lowpass'), 0.16);
  const wind = bed('pink', new Tone.Filter(330, 'bandpass'), 0.09);
  const crowd = bed('pink', new Tone.Filter({ frequency: 480, type: 'bandpass', Q: 1.6 }), 0.31);
  // Crickets: one high tone, switched on and off quickly.
  const crickets = new Tone.Gain(0).connect(around);
  const chirr = new Tone.Gain(0).connect(crickets);
  new Tone.LFO({ frequency: 17, type: 'square', min: 0, max: 0.05 }).connect(chirr.gain).start();
  const pause = new Tone.Gain(0).connect(chirr);
  new Tone.LFO({ frequency: 0.8, type: 'square', min: 0, max: 1 }).connect(pause.gain).start();
  new Tone.Oscillator(4300, 'sine').connect(pause).start();

  const bird = new Tone.Synth({ oscillator: { type: 'sine' }, envelope: { attack: 0.01, decay: 0.08, sustain: 0.1, release: 0.05 } }).connect(around);
  bird.volume.value = -19;

  // ---- what people do
  const bell = new Tone.PolySynth(Tone.Synth, { oscillator: { type: 'sine' }, envelope: { attack: 0.01, decay: 0.7, sustain: 0.05, release: 1.2 } }).connect(acts);
  bell.volume.value = -12;
  const choir = new Tone.PolySynth(Tone.Synth, { oscillator: { type: 'fattriangle', count: 3, spread: 22 }, envelope: { attack: 2.2, decay: 1, sustain: 0.8, release: 3.5 } }).connect(acts);
  choir.volume.value = -20;
  const burst = (type: 'pink' | 'brown' | 'white', filter: ToneModule.Filter, envelope: { attack: number; decay: number; sustain?: number; release?: number }, volume: number) => {
    const s = new Tone.NoiseSynth({ noise: { type }, envelope: { sustain: 0, ...envelope } }).connect(filter.connect(acts));
    s.volume.value = volume;
    return s;
  };
  const sole = new Tone.Filter({ frequency: 800, type: 'bandpass', Q: 0.9 });
  const foot = burst('pink', sole, { attack: 0.002, decay: 0.07 }, -13);
  const splash = burst('pink', new Tone.Filter(1500, 'bandpass'), { attack: 0.01, decay: 0.45 }, -9);
  const gust = burst('pink', new Tone.Filter(500, 'bandpass'), { attack: 2, decay: 3.2, sustain: 0.1, release: 1 }, -4);
  const low = burst('brown', new Tone.Filter(190, 'lowpass'), { attack: 1.4, decay: 4, sustain: 0.1, release: 2 }, -3);
  const whoosh = burst('pink', new Tone.Filter(950, 'bandpass'), { attack: 0.06, decay: 0.2 }, -19);
  const thump = new Tone.MembraneSynth({ pitchDecay: 0.02, octaves: 2, envelope: { attack: 0.002, decay: 0.18, sustain: 0, release: 0.1 } }).connect(acts);
  thump.volume.value = -11;

  /** One instrument must not start two sounds at the same instant. */
  const last = new Map<object, number>();
  const soon = (who: object, delay = 0): number => {
    const t = Math.max(Tone.now() + delay, (last.get(who) ?? 0) + 0.03);
    last.set(who, t);
    return t;
  };
  const inOrder = (who: object, t: number): number => {
    const safe = Math.max(t, (last.get(who) ?? 0) + 0.01);
    last.set(who, safe);
    return safe;
  };
  const chime = (notes: readonly string[], gap = 0.1) => notes.forEach((n, i) => bell.triggerAttackRelease(n, 0.5, Tone.now() + i * gap, 0.6));

  return {
    place({ water: a = 0, wind: b = 0, crowd: c = 0, crickets: d = 0 }: Score['place']) {
      water.gain.rampTo(a * 0.5, 2);
      wind.gain.rampTo(b * 0.34, 2);
      crowd.gain.rampTo(c * 0.16, 2);
      crickets.gain.rampTo(d * 0.5, 2);
    },
    pluck: (note: string, t: number, force: number) => harp.triggerAttackRelease(note, 0.5, t, force),
    pad: (notes: string[], length: number, t: number) => pad.triggerAttackRelease(notes, length, t, 0.6),
    flute: (note: string, length: number, t: number) => flute.triggerAttackRelease(note, length, inOrder(flute, t), 0.55),
    drum: (t: number, force: number) => drum.triggerAttackRelease(force > 0.6 ? 'D2' : 'A2', 0.2, inOrder(drum, t), force),
    shake: (t: number, force: number) => shaker.triggerAttackRelease(0.05, inOrder(shaker, t), force),
    bird(force: number) {
      const top = 2100 + Math.random() * 1500;
      const n = 2 + Math.floor(Math.random() * 4);
      for (let i = 0; i < n; i++) {
        const t = soon(bird, i * 0.11);
        bird.triggerAttackRelease(top * (1 + (i % 2) * 0.14), 0.06, t, force);
        bird.frequency.rampTo(top * (0.82 + (i % 2) * 0.3), 0.06, t);
      }
    },
    step(tone: number, force: number) {
      const t = soon(foot);
      sole.frequency.setValueAtTime(tone * (0.85 + Math.random() * 0.3), t);
      foot.triggerAttackRelease(0.05, t, Math.min(1, force));
    },
    leap: () => void whoosh.triggerAttackRelease(0.2, soon(whoosh), 0.8),
    land: (force: number) => void thump.triggerAttackRelease('G1', 0.12, soon(thump), force),
    knock: () => [0, 0.24, 0.48, 1.3, 1.54].forEach((d) => thump.triggerAttackRelease('C3', 0.08, soon(thump, d), 0.9)),
    splash: (length: number, delay = 0) => void splash.triggerAttackRelease(length, soon(splash, delay)),
    gust: () => void gust.triggerAttackRelease(4, soon(gust)),
    rumble: () => {
      low.triggerAttackRelease(5, soon(low));
      choir.triggerAttackRelease(['G2', 'D3', 'G3', 'A3', 'D4'], 4.5, undefined, 0.6);
    },
    glory: () => choir.triggerAttackRelease(['D3', 'A3', 'D4', 'F#4', 'A4', 'E5'], 4.5, undefined, 0.7),
    wings: () => {
      for (let i = 0; i < 9; i++) whoosh.triggerAttackRelease(0.08, soon(whoosh, i * 0.13), 0.7 - i * 0.05);
      chime(['A4', 'D5', 'E5', 'F#5', 'A5'], 0.22);
    },
    alert: () => chime(['E5', 'F5'], 0.09),
    caught: () => chime(['E4', 'C4', 'A3'], 0.17),
    click: () => void thump.triggerAttackRelease('A3', 0.03, soon(thump), 0.35),
    chime,
  };
}
