import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export const DELAY_STEP_MS = 25;
export const MAX_DELAY_MS = 1000;

export function normalizeVideoDelay(value: unknown): number {
    if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
    const rounded = Math.round(value / DELAY_STEP_MS) * DELAY_STEP_MS;
    return Math.min(MAX_DELAY_MS, Math.max(0, rounded));
}

// Embedded players cannot offset their picture independently. Never
// translate this local preference into a seek or a room command.
export const useVideoDelay = create<{ ms: number; setMs: (ms: number) => void }>()(
    persist(
        (set) => ({
            ms: 0,
            setMs: (ms) => set({ ms: normalizeVideoDelay(ms) }),
        }),
        {
            name: 'ahk-video-delay',
            merge: (saved, current) => ({
                ...current,
                ms: normalizeVideoDelay((saved as { ms?: unknown } | null)?.ms),
            }),
        },
    ),
);
