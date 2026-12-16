import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { createMigratingPersistStorage } from '@/lib/persisted-storage';
import { useStageRailStore } from '@/store/stageRailStore';

export type CheerGame = 'race' | 'fight';
/** What the big screen plays when phones cheer: one game, or take turns round by round. */
export type CheerGameChoice = CheerGame | 'turns';

export const CHEER_GAME_CHOICES: readonly CheerGameChoice[] = ['turns', 'race', 'fight'];

export function isCheerGameChoice(value: unknown): value is CheerGameChoice {
    return typeof value === 'string' && (CHEER_GAME_CHOICES as readonly string[]).includes(value);
}

/** The game after a finished round of `last`. */
export function nextCheerGame(choice: CheerGameChoice, last: CheerGame): CheerGame {
    if (choice !== 'turns') return choice;
    return last === 'race' ? 'fight' : 'race';
}

/** Big screen setting, kept on that screen (each TV picks its own). */
export const useCheerGameStore = create<{
    choice: CheerGameChoice;
    setChoice: (choice: CheerGameChoice) => void;
}>()(
    persist(
        (set) => ({
            choice: 'turns',
            setChoice: (choice) => set({ choice: isCheerGameChoice(choice) ? choice : 'turns' }),
        }),
        {
            name: 'ahk-cheer-game',
            version: 1,
            storage: createJSONStorage(() => createMigratingPersistStorage()),
            partialize: (state) => ({ choice: state.choice }),
        },
    ),
);

/** A round ended with a winner: pick the game for the next one. */
export function finishCheerRound(last: CheerGame): void {
    useStageRailStore.getState().setGame(nextCheerGame(useCheerGameStore.getState().choice, last));
}
