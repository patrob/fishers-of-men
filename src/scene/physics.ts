import { interactionGroups } from '@react-three/rapier';

/** Collision groups. Only `solid` things can be climbed, block sight, or stop the camera. */
export const GROUP = { solid: interactionGroups(0), people: interactionGroups(1), edge: interactionGroups(2), player: interactionGroups(3) } as const;
/** For rays that should meet solid things only. */
export const SOLID_ONLY = interactionGroups(0, 0);
