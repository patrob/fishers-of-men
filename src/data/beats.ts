// Slice 1, beat by beat. See design/game-brief.md. All positions are [x, z] in metres; -z is "up" on screen.
import type { VerseId } from './scripture';

export type Vec2 = readonly [number, number];
export type BeatId = 'night' | 'catch' | 'loaves' | 'pentecost' | 'church';
export type IconId =
  | 'net' | 'noFish' | 'fish' | 'boat' | 'walk' | 'bread' | 'basket' | 'wind' | 'flame' | 'speech' | 'water' | 'map' | 'heart' | 'house' | 'sun';

/**
 * goto: walk or row to a target.        act:  get close, then press the big button (takes `seconds`).
 * tap:  press the button `count` times. wait: watch for `seconds`.   map: choose a city, then travel for `seconds`.
 */
export type StepKind = 'goto' | 'act' | 'tap' | 'wait' | 'map';

export interface StepDef {
  id: string;
  kind: StepKind;
  icon: IconId;
  /** Icon drawn in each finished progress pip; defaults to `icon`. */
  pip?: IconId;
  targets: readonly Vec2[];
  /** Times the step must be done. Defaults to one per target. */
  count?: number;
  /** How many pips each completion fills. */
  worth?: number;
  /** Only the next target is live, in order. */
  ordered?: boolean;
  radius?: number;
  seconds?: number;
  /** Shown once the step is finished. */
  verses?: readonly VerseId[];
}

export interface BeatDef {
  id: BeatId;
  title: string;
  icon: IconId;
  travel: 'boat' | 'walk';
  start: Vec2;
  /** [minX, minZ, maxX, maxZ] */
  bounds: readonly [number, number, number, number];
  steps: readonly StepDef[];
}

export const BEATS: readonly BeatDef[] = [
  {
    id: 'night', title: 'The Long Night', icon: 'net', travel: 'boat', start: [0, 8], bounds: [-15, -17, 15, 13],
    steps: [
      { id: 'cast', kind: 'act', icon: 'net', pip: 'noFish', targets: [[-6, 3], [7, -2], [-2, -10]], ordered: true, radius: 2.4, seconds: 2.6 },
      { id: 'dawn', kind: 'wait', icon: 'sun', targets: [], count: 1, seconds: 4 },
    ],
  },
  {
    id: 'catch', title: 'The Great Catch', icon: 'fish', travel: 'boat', start: [-4, 4], bounds: [-15, -17, 15, 13],
    steps: [
      { id: 'hear', kind: 'goto', icon: 'boat', targets: [[-2.8, -15.5]], radius: 2.6, verses: ['deep', 'atYourWord'] },
      { id: 'deep', kind: 'goto', icon: 'boat', targets: [[7, 4]], radius: 2.6 },
      { id: 'letDown', kind: 'act', icon: 'net', targets: [[7, 4]], radius: 5, seconds: 2.6 },
      { id: 'haul', kind: 'tap', icon: 'fish', targets: [], count: 8, verses: ['greatCatch'] },
      { id: 'return', kind: 'goto', icon: 'walk', targets: [[-2.8, -15.5]], radius: 2.6, verses: ['atHisKnees', 'dontBeAfraid', 'followed'] },
    ],
  },
  {
    id: 'loaves', title: 'Loaves and Fish', icon: 'bread', travel: 'walk', start: [0, 7], bounds: [-17, -8, 17, 15],
    steps: [
      { id: 'take', kind: 'act', icon: 'basket', targets: [[0, -1.6]], radius: 1.8, seconds: 1.8, verses: ['fiveLoaves', 'thanks'] },
      { id: 'serve', kind: 'act', icon: 'bread', targets: [[-8, -2], [-11, 6], [-4, 10.5], [5, 10.5], [11, 6], [8, -2]], radius: 1.9, seconds: 1.3, verses: ['gather'] },
      { id: 'gather', kind: 'goto', icon: 'basket', targets: [[-6, 1.5], [-7.5, 8.5], [7.5, 8.5], [6, 1.5]], worth: 3, radius: 1.3, verses: ['twelveBaskets'] },
    ],
  },
  {
    id: 'pentecost', title: 'Pentecost', icon: 'flame', travel: 'walk', start: [0, 6], bounds: [-15, -13, 15, 14],
    steps: [
      { id: 'enter', kind: 'goto', icon: 'house', targets: [[0, -7.4]], radius: 1.3, verses: ['onePlace'] },
      { id: 'spirit', kind: 'wait', icon: 'wind', targets: [], count: 1, seconds: 6, verses: ['tongues'] },
      { id: 'speak', kind: 'act', icon: 'speech', targets: [[-9, 0], [-7, 9], [7, 9], [9, 0]], radius: 1.9, seconds: 1.8, verses: ['whoever'] },
      { id: 'baptize', kind: 'act', icon: 'water', targets: [[4.6, 3.6]], radius: 2.7, seconds: 2.6, verses: ['threeThousand'] },
    ],
  },
  {
    id: 'church', title: 'A Church at Home', icon: 'house', travel: 'walk', start: [0, 12], bounds: [-13, -12, 13, 15],
    steps: [
      { id: 'travel', kind: 'map', icon: 'map', targets: [], count: 1, seconds: 3 },
      { id: 'invite', kind: 'act', icon: 'heart', targets: [[-6, 8], [6.5, 6.5], [-7, 1], [7, -1], [-5, -4.5]], radius: 1.9, seconds: 1.2 },
      { id: 'home', kind: 'goto', icon: 'house', targets: [[0, -7.6]], radius: 1.2, verses: ['everyNation', 'spiritFell'] },
      { id: 'breakBread', kind: 'act', icon: 'bread', targets: [[0, -7.6]], radius: 3, seconds: 2.4, verses: ['atHome'] },
    ],
  },
];

export const stepCount = (step: StepDef): number => step.count ?? step.targets.length;
export const beatIndex = (id: BeatId): number => BEATS.findIndex((b) => b.id === id);
