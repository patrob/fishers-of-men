// What each chapter sounds like: a few chords to wander over, and the place around the player.
import type { BeatId } from './beats';

export interface Score {
  /** One bar each, lowest note first. */
  chords: ReadonlyArray<readonly string[]>;
  /** Notes the flute may choose from. */
  tune: readonly string[];
  /** Seconds for one plucked note; eight make a bar. */
  pulse: number;
  /** What is heard from the place, 0 to 1. */
  place: { water?: number; wind?: number; birds?: number; crickets?: number; crowd?: number };
  /** What is underfoot: higher is harder and brighter. */
  ground: number;
}

const SAND = 420, GRASS = 620, STONE = 1500;
const D = ['D4', 'E4', 'F#4', 'A4', 'B4', 'D5', 'E5'];
const G = ['G4', 'A4', 'B4', 'D5', 'E5', 'G5'];
const A_MINOR = ['A4', 'C5', 'D5', 'E5', 'G5'];

export const SCORES: Record<BeatId, Score> = {
  night: { chords: [['D2', 'A2', 'D3', 'F3', 'A3'], ['A#1', 'F2', 'A#2', 'D3', 'F3'], ['G2', 'D3', 'G3', 'A#3'], ['A2', 'E3', 'A3', 'C4']], tune: ['D4', 'F4', 'G4', 'A4', 'C5'], pulse: 0.46, place: { water: 1, crickets: 0.5 }, ground: SAND },
  catch: { chords: [['D2', 'A2', 'D3', 'F#3', 'A3'], ['G2', 'D3', 'G3', 'B3'], ['B2', 'F#3', 'B3', 'D4'], ['A2', 'E3', 'A3', 'C#4']], tune: D, pulse: 0.3, place: { water: 1, birds: 0.7 }, ground: SAND },
  loaves: { chords: [['G2', 'D3', 'G3', 'B3', 'D4'], ['C3', 'G3', 'C4', 'E4'], ['E2', 'B2', 'E3', 'G3', 'B3'], ['D3', 'A3', 'D4', 'F#4']], tune: G, pulse: 0.27, place: { wind: 0.5, birds: 1, crowd: 0.5 }, ground: GRASS },
  pentecost: { chords: [['E2', 'B2', 'E3', 'G#3', 'B3'], ['A2', 'E3', 'A3', 'C#4'], ['C#3', 'G#3', 'C#4', 'E4'], ['B2', 'F#3', 'B3', 'D#4']], tune: ['E4', 'F#4', 'G#4', 'B4', 'C#5', 'E5'], pulse: 0.26, place: { wind: 0.3, birds: 0.5, crowd: 1 }, ground: STONE },
  church: { chords: [['A2', 'E3', 'A3', 'C#4'], ['D3', 'A3', 'D4', 'F#4'], ['F#2', 'C#3', 'F#3', 'A3', 'C#4'], ['E2', 'B2', 'E3', 'G#3', 'B3']], tune: ['A4', 'B4', 'C#5', 'E5', 'F#5'], pulse: 0.3, place: { water: 0.6, birds: 0.5, crowd: 0.6 }, ground: STONE },
  prison: { chords: [['C2', 'G2', 'C3', 'D#3', 'G3'], ['G#1', 'D#2', 'G#2', 'C3', 'D#3'], ['F2', 'C3', 'F3', 'G#3'], ['G2', 'D3', 'G3', 'A#3']], tune: ['C4', 'D#4', 'F4', 'G4', 'A#4'], pulse: 0.4, place: { wind: 0.3, crickets: 0.8 }, ground: STONE },

  nets: { chords: [['G2', 'D3', 'G3', 'B3'], ['D3', 'A3', 'D4', 'F#4'], ['C3', 'G3', 'C4', 'E4'], ['G2', 'D3', 'G3', 'B3', 'D4']], tune: G, pulse: 0.32, place: { water: 1, birds: 0.9 }, ground: SAND },
  mountain: { chords: [['D2', 'A2', 'D3', 'F#3', 'A3'], ['B2', 'F#3', 'B3', 'D4'], ['G2', 'D3', 'G3', 'B3'], ['E2', 'B2', 'E3', 'G3', 'B3']], tune: D, pulse: 0.36, place: { wind: 1, birds: 0.35 }, ground: GRASS },
  tomb: { chords: [['A2', 'E3', 'A3', 'C4'], ['F2', 'C3', 'F3', 'A3', 'C4'], ['C3', 'G3', 'C4', 'E4'], ['G2', 'D3', 'G3', 'B3']], tune: A_MINOR, pulse: 0.2, place: { wind: 0.25, birds: 1 }, ground: STONE },
  gate: { chords: [['C3', 'G3', 'C4', 'E4'], ['F2', 'C3', 'F3', 'A3', 'C4'], ['A2', 'E3', 'A3', 'C4'], ['G2', 'D3', 'G3', 'B3', 'D4']], tune: ['C5', 'D5', 'E5', 'G5', 'A4', 'G4'], pulse: 0.28, place: { birds: 0.4, crowd: 1 }, ground: STONE },
  ephesus: { chords: [['F2', 'C3', 'F3', 'A3', 'C4'], ['D3', 'A3', 'D4', 'F4'], ['A#1', 'F2', 'A#2', 'D3', 'F3'], ['C3', 'G3', 'C4', 'E4']], tune: ['F4', 'G4', 'A4', 'C5', 'D5'], pulse: 0.33, place: { water: 0.5, crowd: 0.5, crickets: 0.3 }, ground: STONE },
};

/** Steps with a drum under them, and how urgent it is. */
export const DRUMS: Readonly<Record<string, number>> = { race: 1, sneak: 0.45, haul: 0.7 };
