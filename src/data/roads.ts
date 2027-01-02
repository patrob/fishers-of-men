// Whose chapter is whose. Each chapter belongs to one disciple, and they walk theirs in order.
import { BEATS, beatIndex } from './beats';
import { DISCIPLES, type Disciple } from './disciples';

/** A disciple's chapters in order, as places in BEATS. */
export const roadOf = (who: Disciple): readonly number[] => who.beats.map(beatIndex);
export const heroOf = (beat: number): Disciple => DISCIPLES.find((d) => d.beats.includes(BEATS[beat]!.id)) ?? DISCIPLES[0]!;
/** The chapter after this one on the same road, if there is one. */
export const nextOf = (beat: number): number | undefined => {
  const road = roadOf(heroOf(beat));
  return road[road.indexOf(beat) + 1];
};
