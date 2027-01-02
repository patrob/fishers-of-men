// The story, beat by beat. See design/game-brief.md. Positions are [x, z] or [x, z, height] in metres; -z is north.
import { CAESAREA, EPHESUS, JERUSALEM, MOUNTAIN, PATROLS, ROOF_MEETING, TOMB_ROAD, heightAt, type Patrol, type Town } from './towns';
import type { VerseId } from './scripture';

export type { Vec2 } from './towns';
export type Spot3 = readonly [x: number, z: number, y?: number];
export type BeatId = 'night' | 'catch' | 'loaves' | 'pentecost' | 'church' | 'prison' | 'nets' | 'mountain' | 'tomb' | 'gate' | 'ephesus';
export type IconId =
  | 'net' | 'noFish' | 'fish' | 'boat' | 'walk' | 'bread' | 'basket' | 'wind' | 'flame' | 'speech' | 'water' | 'map' | 'heart' | 'house' | 'sun' | 'dove' | 'hide' | 'chain' | 'knock' | 'run' | 'mountain' | 'cloud' | 'tomb' | 'gate' | 'scroll';

/**
 * goto: walk or row to a target.        act:  get close, then press the big button (takes `seconds`).
 * tap:  press the button `count` times. wait: watch for `seconds`.   map: choose a city, then travel for `seconds`.
 */
export type StepKind = 'goto' | 'act' | 'tap' | 'wait' | 'map';

export interface StepDef {
  id: string;
  kind: StepKind;
  icon: IconId;
  /** One short line for the mission log. */
  task: string;
  /** Icon drawn in each finished progress pip; defaults to `icon`. */
  pip?: IconId;
  targets: readonly Spot3[];
  /** Times the step must be done. Defaults to one per target. */
  count?: number;
  /** How many pips each completion fills. */
  worth?: number;
  /** Only the next target is live, in order. */
  ordered?: boolean;
  radius?: number;
  seconds?: number;
  /** A vantage point: the camera follows a dove over the town, and the map fills in. */
  sweep?: boolean;
  /** Patrols are about. Being seen starts this step again. */
  patrols?: readonly Patrol[];
  /** A way that stays out of sight. The test autopilot takes it. */
  via?: readonly Spot3[];
  /** Shown once the step is finished. */
  verses?: readonly VerseId[];
}

export interface BeatDef {
  id: BeatId;
  title: string;
  icon: IconId;
  travel: 'boat' | 'walk';
  /** Shown on a card before the chapter begins, and in the mission log. Used where a chapter does not come from the Bible. */
  note?: string;
  start: Spot3;
  /** [minX, minZ, maxX, maxZ] */
  bounds: readonly [number, number, number, number];
  steps: readonly StepDef[];
}

const top = (t: { x: number; z: number; h: number }): Spot3 => [t.x, t.z, t.h];
const roof = (x: number, z: number, town: Town = JERUSALEM): Spot3 => [x, z, heightAt(town, x, z)];
/** The beach is this high above the lake, and the court of the Temple above the street. */
export const BEACH = 0.6;
export const COURT = 1.05;
const [LOW, MIDDLE, SUMMIT] = MOUNTAIN.shelves.map(([, h]) => h) as [number, number, number];

export const BEATS: readonly BeatDef[] = [
  {
    id: 'night', title: 'The Long Night', icon: 'net', travel: 'boat', start: [0, 8], bounds: [-15, -17, 15, 13],
    steps: [
      { id: 'cast', kind: 'act', icon: 'net', pip: 'noFish', task: 'Cast the net in three places', targets: [[-6, 3], [7, -2], [-2, -10]], ordered: true, radius: 2.4, seconds: 2.6 },
      { id: 'dawn', kind: 'wait', icon: 'sun', task: 'Watch the sun come up', targets: [], count: 1, seconds: 4 },
    ],
  },
  {
    id: 'catch', title: 'The Great Catch', icon: 'fish', travel: 'boat', start: [-4, 4], bounds: [-15, -17, 15, 13],
    steps: [
      { id: 'hear', kind: 'goto', icon: 'boat', task: 'Row to Jesus on the shore', targets: [[-2.8, -15.5]], radius: 2.6, verses: ['deep', 'atYourWord'] },
      { id: 'deep', kind: 'goto', icon: 'boat', task: 'Row out to the deep water', targets: [[7, 4]], radius: 2.6 },
      { id: 'letDown', kind: 'act', icon: 'net', task: 'Let down the net', targets: [[7, 4]], radius: 5, seconds: 2.6 },
      { id: 'haul', kind: 'tap', icon: 'fish', task: 'Pull in the catch', targets: [], count: 8, verses: ['greatCatch'] },
      { id: 'return', kind: 'goto', icon: 'walk', task: 'Row back to Jesus', targets: [[-2.8, -15.5]], radius: 2.6, verses: ['atHisKnees', 'dontBeAfraid', 'followed'] },
    ],
  },
  {
    id: 'loaves', title: 'Loaves and Fish', icon: 'bread', travel: 'walk', start: [0, 7], bounds: [-17, -8, 17, 15],
    steps: [
      { id: 'take', kind: 'act', icon: 'basket', task: 'Take the basket from Jesus', targets: [[0, -1.6]], radius: 1.8, seconds: 1.8, verses: ['fiveLoaves', 'thanks'] },
      { id: 'serve', kind: 'act', icon: 'bread', task: 'Give bread to every group', targets: [[-8, -2], [-11, 6], [-4, 10.5], [5, 10.5], [11, 6], [8, -2]], radius: 1.9, seconds: 1.3, verses: ['gather'] },
      { id: 'gather', kind: 'goto', icon: 'basket', task: 'Gather twelve baskets', targets: [[-6, 1.5], [-7.5, 8.5], [7.5, 8.5], [6, 1.5]], worth: 3, radius: 1.3, verses: ['twelveBaskets'] },
    ],
  },
  {
    id: 'pentecost', title: 'Pentecost', icon: 'flame', travel: 'walk', start: [0, 6], bounds: [-52, -38, 52, 24],
    steps: [
      { id: 'enter', kind: 'goto', icon: 'house', task: 'Join your friends in the upper room', targets: [[0, -7.4]], radius: 1.3, verses: ['onePlace'] },
      { id: 'spirit', kind: 'wait', icon: 'wind', task: 'Wait together', targets: [], count: 1, seconds: 6, verses: ['tongues'] },
      { id: 'speak', kind: 'act', icon: 'speech', task: 'Tell the good news to the nations', targets: [[-9, 0], [-7, 9], [7, 9], [9, 0]], radius: 1.9, seconds: 1.8, verses: ['whoever'] },
      { id: 'baptize', kind: 'act', icon: 'water', task: 'Baptize the new believers', targets: [[4.6, 3.6]], radius: 2.7, seconds: 2.6, verses: ['threeThousand'] },
      { id: 'lookout', kind: 'act', icon: 'dove', task: 'Climb the watchtower and look over Jerusalem', targets: [top(JERUSALEM.tower)], radius: 1.9, seconds: 6, sweep: true },
      {
        id: 'sneak', kind: 'goto', icon: 'hide', task: 'Slip past the guards to the rooftop prayer meeting', targets: [top(ROOF_MEETING)], radius: 1.5, patrols: PATROLS.pentecost,
        via: [roof(21.5, -20), top(ROOF_MEETING)], verses: ['boldness'],
      },
    ],
  },
  {
    id: 'church', title: 'A Church at Home', icon: 'house', travel: 'walk', start: [0, 12], bounds: [-13, -24, 28, 22],
    steps: [
      { id: 'travel', kind: 'map', icon: 'map', task: 'Travel to Caesarea', targets: [], count: 1, seconds: 3 },
      { id: 'lookout', kind: 'act', icon: 'dove', task: 'Climb the harbour tower and look over the city', targets: [top(CAESAREA.tower)], radius: 1.9, seconds: 6, sweep: true },
      { id: 'invite', kind: 'act', icon: 'heart', task: 'Invite five neighbours', targets: [[-6, 8], [6.5, 6.5], [-7, 1], [7, -1], [-5, -4.5]], radius: 1.9, seconds: 1.2 },
      { id: 'home', kind: 'goto', icon: 'house', task: 'Lead them to the house', targets: [[0, -7.6]], radius: 1.2, verses: ['everyNation', 'spiritFell'] },
      { id: 'breakBread', kind: 'act', icon: 'bread', task: 'Break bread together', targets: [[0, -7.6]], radius: 3, seconds: 2.4, verses: ['atHome'] },
    ],
  },
  {
    id: 'prison', title: 'The Open Gate', icon: 'chain', travel: 'walk', start: [-41, -5.2], bounds: [-52, -38, 20, 24],
    steps: [
      { id: 'light', kind: 'wait', icon: 'sun', task: 'A light shines in the cell', targets: [], count: 1, seconds: 5, verses: ['angel'] },
      { id: 'gate', kind: 'goto', icon: 'walk', task: 'Follow the angel to the gate', targets: [[-37.4, -5.2]], radius: 1.1, verses: ['ironGate'] },
      {
        id: 'sneak', kind: 'goto', icon: 'hide', task: 'Cross the sleeping city without being seen', targets: [[-25.2, 5.9]], radius: 1.4, patrols: PATROLS.prison,
        via: [roof(-28.9, -5.2), roof(-28.9, 2.2), [-25.2, 5.9]],
      },
      { id: 'knock', kind: 'act', icon: 'knock', task: 'Knock at the house of Mary', targets: [[-25.2, 5.9]], radius: 2.2, seconds: 2.4, verses: ['rhoda', 'ledOut'] },
    ],
  },

  // ---------------------------------------------------------------- John
  {
    id: 'nets', title: 'Mending the Nets', icon: 'net', travel: 'walk', start: [1.5, -24.4, BEACH], bounds: [-20, -26, 20, -20.6],
    steps: [
      { id: 'mend', kind: 'act', icon: 'net', task: 'Mend three nets with your brother James', targets: [[-5, -22.9, BEACH], [5.4, -22.9, BEACH], [10.6, -22.9, BEACH]], radius: 1.8, seconds: 2, verses: ['comeAfterMe'] },
      { id: 'stow', kind: 'act', icon: 'boat', task: 'Carry the nets to your father, Zebedee, in the boat', targets: [[0.2, -21.5, BEACH]], radius: 1.9, seconds: 1.8, verses: ['mending'] },
      { id: 'called', kind: 'wait', icon: 'speech', task: 'Jesus is coming along the shore', targets: [], count: 1, seconds: 5, verses: ['calledThem'] },
      { id: 'follow', kind: 'goto', icon: 'walk', task: 'Follow Jesus', targets: [[-15.5, -23.6, BEACH]], radius: 2 },
    ],
  },
  {
    id: 'mountain', title: 'The Bright Mountain', icon: 'mountain', travel: 'walk', start: [0, 20], bounds: [-16, -33, 16, 24],
    steps: [
      { id: 'climb', kind: 'goto', icon: 'mountain', task: 'Climb the mountain with Jesus, Peter and James', targets: [[-3, 8, LOW], [4, -4, MIDDLE], [0, -17, SUMMIT]], ordered: true, radius: 1.8, verses: ['highMountain'] },
      { id: 'shine', kind: 'wait', icon: 'sun', task: 'Look at Jesus', targets: [], count: 1, seconds: 6, verses: ['glistening', 'goodToBeHere'] },
      { id: 'cloud', kind: 'wait', icon: 'cloud', task: 'A cloud covers the mountain. Listen', targets: [], count: 1, seconds: 6, verses: ['belovedSon'] },
      { id: 'only', kind: 'goto', icon: 'heart', task: 'Go to Jesus', targets: [[0, -20.2, SUMMIT]], radius: 1.2, verses: ['jesusOnly'] },
    ],
  },
  {
    id: 'tomb', title: 'The Race to the Tomb', icon: 'run', travel: 'walk', start: [0, 38.6], bounds: [-25, -56, 25, 41],
    steps: [
      { id: 'news', kind: 'act', icon: 'speech', task: 'Listen to Mary Magdalene', targets: [[0, 35.4]], radius: 1.9, seconds: 2, verses: ['takenAway'] },
      {
        id: 'race', kind: 'goto', icon: 'run', task: 'Race Peter over the roofs, through the city gate and across the garden', ordered: true, radius: 1.7,
        targets: [roof(-7.6, 22.6, TOMB_ROAD), roof(-7.6, 7.8, TOMB_ROAD), roof(-7.6, -14.4, TOMB_ROAD), [0, -22], [-4, -35], [2, -46.4]], verses: ['outran'],
      },
      { id: 'look', kind: 'act', icon: 'tomb', task: 'Stoop and look in', targets: [[3, -48.3]], radius: 1.2, seconds: 2, verses: ['lookingIn'] },
      { id: 'peter', kind: 'wait', icon: 'walk', task: 'Let Peter go in', targets: [], count: 1, seconds: 6, verses: ['peterEntered'] },
      { id: 'enter', kind: 'goto', icon: 'heart', task: 'Go in', targets: [[2, -52]], radius: 0.9, verses: ['sawAndBelieved'] },
    ],
  },
  {
    id: 'gate', title: 'The Beautiful Gate', icon: 'gate', travel: 'walk', start: [0, 23], bounds: [-19, -27, 19, 26],
    steps: [
      { id: 'meet', kind: 'goto', icon: 'walk', task: 'Find Peter in the crowd', targets: [[-7, 11]], radius: 1.7, verses: ['ninthHour'] },
      { id: 'steps', kind: 'goto', icon: 'gate', task: 'Go up to the Beautiful Gate with Peter', targets: [[0.8, -5.4, COURT]], radius: 1.5, verses: ['askedGifts', 'lookAtUs'] },
      { id: 'stand', kind: 'act', icon: 'heart', task: 'Stand with Peter beside the man who cannot walk', targets: [[1.2, -6, COURT]], radius: 1.9, seconds: 2, verses: ['getUp'] },
      { id: 'rise', kind: 'wait', icon: 'sun', task: 'Watch him stand up', targets: [], count: 1, seconds: 5, verses: ['leapingUp'] },
      { id: 'enter', kind: 'goto', icon: 'gate', task: 'Go in through the gate together', targets: [[0, -14.5, COURT]], radius: 1.6, verses: ['amazed'] },
      { id: 'tell', kind: 'act', icon: 'speech', task: 'Tell the people it was Jesus who made him well', targets: [[-8, -16.5, COURT], [0, -20.5, COURT], [8, -16.5, COURT]], radius: 1.9, seconds: 1.8, verses: ['manyBelieved'] },
    ],
  },
  {
    id: 'ephesus', title: 'A House in Ephesus', icon: 'scroll', travel: 'walk', start: [0, 17], bounds: [-25.5, -20.5, 25.5, 23.5],
    note: 'This chapter is not in the Bible. Christians have long told that John grew old in the city of Ephesus. The letter he reads is in the Bible.',
    steps: [
      { id: 'travel', kind: 'map', icon: 'boat', task: 'Sail to Ephesus', targets: [], count: 1, seconds: 3.5 },
      { id: 'lookout', kind: 'act', icon: 'dove', task: 'Climb the harbour tower and look over Ephesus', targets: [top(EPHESUS.tower)], radius: 1.9, seconds: 6, sweep: true },
      { id: 'invite', kind: 'act', icon: 'heart', task: 'Invite four friends to the house', targets: [[3, 12], [8, 5], [-3, 3], [-8.6, 9.6]], radius: 1.9, seconds: 1.2 },
      {
        id: 'sneak', kind: 'goto', icon: 'hide', task: 'Carry your letter to the house without the night watch seeing you', targets: [[0, -12.4]], radius: 1.3, patrols: PATROLS.ephesus,
        via: [roof(-14.2, 9.6, EPHESUS), roof(-14.2, 2.2, EPHESUS), roof(-14.2, -12.6, EPHESUS), [-8.2, -12.6], [-6.4, -9.6], [0, -10]],
      },
      { id: 'read', kind: 'act', icon: 'scroll', task: 'Read your letter to your friends', targets: [[0, -12.4]], radius: 2.5, seconds: 2.6, verses: ['loveOneAnother'] },
      { id: 'share', kind: 'act', icon: 'bread', task: 'Break bread together', targets: [[0, -12.4]], radius: 2.5, seconds: 2.4, verses: ['perfected'] },
    ],
  },
];

export const stepCount = (step: StepDef): number => step.count ?? step.targets.length;
export const beatIndex = (id: BeatId): number => BEATS.findIndex((b) => b.id === id);
