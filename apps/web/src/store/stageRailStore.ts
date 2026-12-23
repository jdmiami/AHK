import { create } from 'zustand';

import type { CheerGame } from '@/store/cheerGameStore';

export { STAGE_RAIL_FRACTION } from '@/lib/stage-layout';

/**
 * Big screen stage: side panel open / cheer game shown (the video shrinks to make room).
 * `raceOn` means a cheer game round is on, whichever `game` it is.
 */
export const useStageRailStore = create<{
    qrExpanded: boolean;
    toggleQr: () => void;
    open: boolean;
    raceOn: boolean;
    /** The game that the next cheer starts (or the current round's game). */
    game: CheerGame;
    setOpen: (open: boolean) => void;
    setRaceOn: (raceOn: boolean) => void;
    setGame: (game: CheerGame) => void;
}>()((set) => ({
    qrExpanded: false,
    toggleQr: () => set((s) => ({ qrExpanded: !s.qrExpanded })),
    open: false,
    raceOn: false,
    game: 'fight',
    setOpen: (open) => set({ open }),
    setRaceOn: (raceOn) => set({ raceOn }),
    setGame: (game) => set({ game }),
}));
