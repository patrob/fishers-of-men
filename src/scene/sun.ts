import type { Mesh } from 'three';
import { create } from 'zustand';

/** The bright disc in the sky, when there is one: the source of the shafts of light. */
export const useSun = create<{ disc: Mesh | null; setDisc: (disc: Mesh | null) => void }>()((set) => ({ disc: null, setDisc: (disc) => set({ disc }) }));
