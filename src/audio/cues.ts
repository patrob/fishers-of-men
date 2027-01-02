// The great sounds of the story, and the moment each one belongs to. Pure, so the timing can be tested without speakers.
import { stepOf, type StoryState } from '../game/machine';

export type Cue = 'gust' | 'glory' | 'rumble';

export function cueFor(now: StoryState, old: StoryState): Cue | undefined {
  const id = stepOf(now)?.id;
  const arrived = now.step !== old.step || now.beat !== old.beat;
  if (arrived && id === 'spirit') return 'gust';
  // The others wait until the verse before them has been read, as the light and the cloud do.
  if (now.phase !== 'play' || !(arrived || old.phase !== 'play')) return undefined;
  if (id === 'light' || id === 'shine' || id === 'rise') return 'glory';
  return id === 'cloud' ? 'rumble' : undefined;
}
