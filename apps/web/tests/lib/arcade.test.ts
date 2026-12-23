import { describe, expect, it, vi } from 'vitest';
import { startGame } from '@/components/arcade/games';
import { games } from '@/components/arcade/sprites';

describe('TV arcade', () => {
    it('locks blocks, clears a complete row and ends on a blocked spawn', () => {
        const random = vi.spyOn(Math, 'random').mockReturnValue(0.66);
        try {
            const g = startGame('stack');
            for (const dx of [-3, -1, 1, 3]) {
                for (let i = 0; i < Math.abs(dx); i++) g.press(dx < 0 ? 'left' : 'right');
                g.press('action');
            }
            expect(g.score).toBe(420);
            for (let i = 0; i < 8 && !g.over; i++) g.press('action');
            expect(g.over).toBe(true);
        } finally {
            random.mockRestore();
        }
    });
    it('collects beats on the first maze turn', () => {
        const g = startGame('maze');
        g.press('left');
        for (let i = 0; i < 30; i++) g.step(1 / 60);
        expect(g.score).toBe(30);
    });
    it.each(games)('simulates a round of %s with continuous controls', (name) => {
        const g = startGame(name);
        const keys = ['up', 'left', 'right', 'action', 'down'] as const;
        for (let i = 0; i < 3600 && !g.over; i++) {
            if (i % 7 === 0) g.press(keys[i % 5]);
            g.step(1 / 60);
        }
        expect(Number.isFinite(g.score)).toBe(true);
    });
});
