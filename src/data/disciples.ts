// The Twelve without Judas Iscariot. To make one playable: set `playable`, and list the beats they
// walk through in `beats`. Scenes read the chosen disciple's `look`, so no scene code changes.
import type { BeatId } from './beats';

export interface Look {
  robe: string;
  mantle?: string;
  skin: string;
  hair: string;
  hairStyle?: 'short' | 'long' | 'cloth' | 'bald';
  cloth?: string;
  beard?: boolean;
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
  { id: 'peter', name: 'Peter', playable: true, beats: ['night', 'catch', 'loaves', 'pentecost', 'church'],
    look: { robe: '#3f7391', mantle: '#dfa63f', skin: SKIN.a, hair: '#6b5a4c', hairStyle: 'short', beard: true } },
  { id: 'andrew', name: 'Andrew', playable: false, beats: [], look: { robe: '#5d7d4a', mantle: '#c9b48a', skin: SKIN.a, hair: '#5a3d28', hairStyle: 'long', beard: true } },
  { id: 'james', name: 'James', playable: false, beats: [], look: { robe: '#a5573c', mantle: '#e0cfa6', skin: SKIN.b, hair: '#2f2019', hairStyle: 'short', beard: true } },
  { id: 'john', name: 'John', playable: false, beats: [], look: { robe: '#4f8a72', mantle: '#c4574a', skin: SKIN.c, hair: '#6b4427', hairStyle: 'long' } },
  { id: 'philip', name: 'Philip', playable: false, beats: [], look: { robe: '#c98f4a', mantle: '#566b87', skin: SKIN.b, hair: '#3c2a1e', hairStyle: 'short' } },
  { id: 'bartholomew', name: 'Bartholomew', playable: false, beats: [], look: { robe: '#d8cdb4', mantle: '#7b4f6b', skin: SKIN.a, hair: '#241a15', hairStyle: 'short', beard: true } },
  { id: 'matthew', name: 'Matthew', playable: false, beats: [], look: { robe: '#7a5a8c', mantle: '#d9b76a', skin: SKIN.c, hair: '#4a3626', hairStyle: 'cloth', cloth: '#e9dfc8', beard: true } },
  { id: 'thomas', name: 'Thomas', playable: false, beats: [], look: { robe: '#6d8796', mantle: '#b5653c', skin: SKIN.b, hair: '#3a2b20', hairStyle: 'short' } },
  { id: 'james-alphaeus', name: 'James, son of Alphaeus', playable: false, beats: [], look: { robe: '#93a05a', mantle: '#e4dac0', skin: SKIN.a, hair: '#55402f', hairStyle: 'long', beard: true } },
  { id: 'thaddaeus', name: 'Thaddaeus', playable: false, beats: [], look: { robe: '#b9755a', mantle: '#486a5d', skin: SKIN.c, hair: '#2c211b', hairStyle: 'short', beard: true } },
  { id: 'simon-zealot', name: 'Simon the Zealot', playable: false, beats: [], look: { robe: '#556a9a', mantle: '#d7c596', skin: SKIN.b, hair: '#1f1713', hairStyle: 'cloth', cloth: '#b8483f', beard: true } },
];

export const JESUS_LOOK: Look = { robe: '#f4ecda', mantle: '#96403b', skin: SKIN.a, hair: '#4e3423', hairStyle: 'long', beard: true, scale: 1.06 };

/** Everyday people for crowds: mixed ages, men and women. */
export const TOWNSFOLK: readonly Look[] = [
  { robe: '#c78b57', skin: SKIN.b, hair: '#3a2a20', hairStyle: 'cloth', cloth: '#e8dcc0' },
  { robe: '#7f9a6b', skin: SKIN.a, hair: '#2d2019', hairStyle: 'short', beard: true },
  { robe: '#b8605a', skin: SKIN.c, hair: '#3a2a20', hairStyle: 'cloth', cloth: '#5e7f95' },
  { robe: '#dccaa0', mantle: '#7c5b47', skin: SKIN.b, hair: '#8d8378', hairStyle: 'short', beard: true },
  { robe: '#6f8fa8', skin: SKIN.a, hair: '#4b3324', hairStyle: 'long' },
  { robe: '#d9a04f', skin: SKIN.c, hair: '#54392a', hairStyle: 'short', scale: 0.68 },
];

/** Visitors "from every nation under the sky" (Acts 2:5). */
export const NATIONS: readonly Look[] = [
  { robe: '#2f6f6b', mantle: '#e2b04a', skin: '#8a5a3a', hair: '#1c1512', hairStyle: 'short', beard: true },
  { robe: '#efe7d6', mantle: '#8e3d57', skin: '#d6a47c', hair: '#6e4a2c', hairStyle: 'short' },
  { robe: '#c96a35', skin: '#6a4029', hair: '#17110e', hairStyle: 'cloth', cloth: '#f0d483' },
  { robe: '#54508a', mantle: '#cfa9a0', skin: '#b97f58', hair: '#2a1d17', hairStyle: 'cloth', cloth: '#d8d3e6' },
  { robe: '#e5c069', mantle: '#35618a', skin: '#5a3724', hair: '#15100d', hairStyle: 'short', beard: true },
  { robe: '#a34a4a', skin: '#c68f67', hair: '#3d2a1d', hairStyle: 'long', scale: 0.7 },
];
