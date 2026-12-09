import { create } from 'zustand';

import type { CheerGame } from '@/store/cheerGameStore';

export type RaceStanding = {
    id: string;
    name: string;
    color: string;
    emoji: string;
    /** Race: share of the lap. Fight: share of health left. */
    progress: number;
    combo: number;
};

/** What the side panel shows about the cheer game (the screen animates on its own). */
export const useCheerRaceStore = create<{
    /** Which game the standings and winner belong to. */
    game: CheerGame;
    standings: RaceStanding[];
    winner: RaceStanding | null;
    set: (patch: {
        game?: CheerGame;
        standings?: RaceStanding[];
        winner?: RaceStanding | null;
    }) => void;
}>()((set) => ({ game: 'race', standings: [], winner: null, set: (patch) => set(patch) }));
