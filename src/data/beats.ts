// The story, beat by beat. See design/game-brief.md. Positions are [x, z] or [x, z, height] in metres; -z is north.
import { CAESAREA, JERUSALEM, PATROLS, ROOF_MEETING, heightAt, type Patrol, type Vec2 } from './towns';
import type { VerseId } from './scripture';

export type { Vec2 } from './towns';
export type Spot3 = readonly [x: number, z: number, y?: number];
export type BeatId = 'night' | 'catch' | 'loaves' | 'pentecost' | 'church' | 'prison';
export type IconId =
  | 'net' | 'noFish' | 'fish' | 'boat' | 'walk' | 'bread' | 'basket' | 'wind' | 'flame' | 'speech' | 'water' | 'map' | 'heart' | 'house' | 'sun' | 'dove' | 'hide' | 'chain' | 'knock';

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
  start: Vec2;
  /** [minX, minZ, maxX, maxZ] */
  bounds: readonly [number, number, number, number];
  steps: readonly StepDef[];
}

const top = (t: { x: number; z: number; h: number }): Spot3 => [t.x, t.z, t.h];
const roof = (x: number, z: number): Spot3 => [x, z, heightAt(JERUSALEM, x, z)];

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
];

export const stepCount = (step: StepDef): number => step.count ?? step.targets.length;
export const beatIndex = (id: BeatId): number => BEATS.findIndex((b) => b.id === id);
