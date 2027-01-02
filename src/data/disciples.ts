// The Twelve without Judas Iscariot. To make one playable: set `playable`, and list the beats they
// walk through in `beats`. Scenes read the chosen disciple's `look`, so no scene code changes.
import type { BeatId } from './beats';

export interface Look {
  /** Which 3D body to use. Most people are `man`. */
  body?: 'peter' | 'jesus' | 'man' | 'woman' | 'guard';
  robe: string;
  mantle?: string;
  skin: string;
  hair: string;
  hairStyle?: 'short' | 'long' | 'cloth' | 'bald';
  cloth?: string;
  beard?: boolean;
  longBeard?: boolean;
  scale?: number;
}

export interface Disciple {
  id: string;
  name: string;
  playable: boolean;
  beats: readonly BeatId[];
  look: Look;
}

const SKIN = { a: '#b97f58', b: '#a56c46', c: '#c68f67' };

export const DISCIPLES: readonly Disciple[] = [
  { id: 'peter', name: 'Peter', playable: true, beats: ['night', 'catch', 'loaves', 'pentecost', 'church', 'prison'],
    look: { body: 'peter', robe: '#4d7387', mantle: '#b9853a', skin: SKIN.a, hair: '#54463b', hairStyle: 'short', beard: true } },
  { id: 'andrew', name: 'Andrew', playable: false, beats: [], look: { robe: '#5d7d4a', mantle: '#c9b48a', skin: SKIN.a, hair: '#5a3d28', hairStyle: 'long', beard: true } },
  { id: 'james', name: 'James', playable: false, beats: [], look: { robe: '#a5573c', mantle: '#e0cfa6', skin: SKIN.b, hair: '#2f2019', hairStyle: 'short', beard: true } },
  { id: 'john', name: 'John', playable: true, beats: ['nets', 'mountain', 'tomb', 'gate', 'ephesus'],
    look: { robe: '#4f8a72', mantle: '#c4574a', skin: SKIN.c, hair: '#6b4427', hairStyle: 'long' } },
  { id: 'philip', name: 'Philip', playable: false, beats: [], look: { robe: '#c98f4a', mantle: '#566b87', skin: SKIN.b, hair: '#3c2a1e', hairStyle: 'short' } },
  { id: 'bartholomew', name: 'Bartholomew', playable: false, beats: [], look: { robe: '#d8cdb4', mantle: '#7b4f6b', skin: SKIN.a, hair: '#241a15', hairStyle: 'short', beard: true } },
  { id: 'matthew', name: 'Matthew', playable: false, beats: [], look: { robe: '#7a5a8c', mantle: '#d9b76a', skin: SKIN.c, hair: '#4a3626', hairStyle: 'cloth', cloth: '#e9dfc8', beard: true } },
  { id: 'thomas', name: 'Thomas', playable: false, beats: [], look: { robe: '#6d8796', mantle: '#b5653c', skin: SKIN.b, hair: '#3a2b20', hairStyle: 'short' } },
  { id: 'james-alphaeus', name: 'James, son of Alphaeus', playable: false, beats: [], look: { robe: '#93a05a', mantle: '#e4dac0', skin: SKIN.a, hair: '#55402f', hairStyle: 'long', beard: true } },
  { id: 'thaddaeus', name: 'Thaddaeus', playable: false, beats: [], look: { robe: '#b9755a', mantle: '#486a5d', skin: SKIN.c, hair: '#2c211b', hairStyle: 'short', beard: true } },
  { id: 'simon-zealot', name: 'Simon the Zealot', playable: false, beats: [], look: { robe: '#556a9a', mantle: '#d7c596', skin: SKIN.b, hair: '#1f1713', hairStyle: 'cloth', cloth: '#b8483f', beard: true } },
];

/** John in Ephesus, years later. Same colours, grey hair. */
export const ELDER_JOHN: Look = { ...DISCIPLES[3]!.look, hair: '#b9b2a6', beard: true };

export const JESUS_LOOK: Look = { body: 'jesus', robe: '#efe6d3', mantle: '#8a3b34', skin: SKIN.a, hair: '#4a3222', hairStyle: 'long', beard: true };

/** On the mountain, when his clothes became "exceedingly white, like snow" (Mark 9:3). */
export const JESUS_SHINING: Look = { ...JESUS_LOOK, robe: '#ffffff', mantle: '#ffffff' };
export const MOSES: Look = { robe: '#d9cdb4', mantle: '#b7a98c', skin: SKIN.b, hair: '#d8d4cb', hairStyle: 'long', beard: true, longBeard: true };
export const ELIJAH: Look = { robe: '#b59a78', mantle: '#7d684f', skin: SKIN.a, hair: '#a8a198', hairStyle: 'long', beard: true, longBeard: true };
export const ZEBEDEE: Look = { robe: '#8d8560', mantle: '#c9b48a', skin: SKIN.b, hair: '#b5ada0', hairStyle: 'cloth', cloth: '#e2d6ba', beard: true, longBeard: true };
export const MARY_MAGDALENE: Look = { body: 'woman', robe: '#9a5a6c', mantle: '#d8c19a', skin: SKIN.a, hair: '#3a2a20', hairStyle: 'cloth', cloth: '#e7d6c0' };
/** The man at the Beautiful Gate. */
export const HEALED_MAN: Look = { robe: '#b8a684', skin: SKIN.b, hair: '#3a2b20', hairStyle: 'short', beard: true };

/** Everyday people for crowds: mixed ages, men and women. */
export const TOWNSFOLK: readonly Look[] = [
  { body: 'woman', robe: '#b07a4c', skin: SKIN.b, hair: '#3a2a20', hairStyle: 'cloth', cloth: '#dccfb2' },
  { robe: '#7d8a62', skin: SKIN.a, hair: '#2d2019', hairStyle: 'short', beard: true },
  { body: 'woman', robe: '#9c5148', skin: SKIN.c, hair: '#3a2a20', hairStyle: 'cloth', cloth: '#5b7485' },
  { robe: '#cdb98d', mantle: '#6f523f', skin: SKIN.b, hair: '#9a9088', hairStyle: 'short', beard: true, longBeard: true },
  { body: 'woman', robe: '#647f93', skin: SKIN.a, hair: '#4b3324', hairStyle: 'cloth', cloth: '#e6dcc6' },
  { robe: '#c08c45', skin: SKIN.c, hair: '#54392a', hairStyle: 'short', scale: 0.68 },
  { robe: '#8f7a5e', skin: SKIN.b, hair: '#2a1d17', hairStyle: 'cloth', cloth: '#d9c9a6', beard: true },
  { body: 'woman', robe: '#7c5f74', skin: SKIN.b, hair: '#241813', hairStyle: 'cloth', cloth: '#b59a6e', scale: 0.72 },
];

/** Visitors "from every nation under the sky" (Acts 2:5). */
export const NATIONS: readonly Look[] = [
  { robe: '#2f615c', mantle: '#c2963f', skin: '#8a5a3a', hair: '#1c1512', hairStyle: 'short', beard: true },
  { robe: '#e6dcc8', mantle: '#7d384d', skin: '#d6a47c', hair: '#6e4a2c', hairStyle: 'short' },
  { body: 'woman', robe: '#b25f30', skin: '#6a4029', hair: '#17110e', hairStyle: 'cloth', cloth: '#dfc172' },
  { body: 'woman', robe: '#4c497a', mantle: '#b8948a', skin: '#b97f58', hair: '#2a1d17', hairStyle: 'cloth', cloth: '#cdc7dc' },
  { robe: '#cfac59', mantle: '#31577a', skin: '#5a3724', hair: '#15100d', hairStyle: 'short', beard: true },
  { body: 'woman', robe: '#8f4242', skin: '#c68f67', hair: '#3d2a1d', hairStyle: 'long', scale: 0.7 },
  { robe: '#a8b0a0', mantle: '#5d4a3a', skin: '#a56c46', hair: '#3a2b20', hairStyle: 'cloth', cloth: '#f0e6cf', beard: true },
];

/** A guard's `robe` tints dark mail, so it is given much lighter than it looks. */
export const GUARDS: Record<'temple' | 'roman', Look> = {
  roman: { body: 'guard', robe: '#ffa08c', skin: SKIN.c, hair: '#2f2019' },
  temple: { body: 'guard', robe: '#a9c8ec', skin: SKIN.b, hair: '#2f2019' },
};
/** The angel of Acts 12: a figure in plain, bright clothes. */
export const ANGEL_LOOK: Look = { body: 'jesus', robe: '#ffffff', mantle: '#fff6dc', skin: SKIN.c, hair: '#8d6a45', hairStyle: 'long' };
