import { describe, expect, it } from 'vitest';
import { normalizeVideoDelay } from '@/store/videoDelay';

describe('TV video delay preference', () => {
    it.each([
        [0, 0],
        [24, 25],
        [225, 225],
        [990, 1000],
        [1100, 1000],
        [-50, 0],
        [NaN, 0],
        ['250', 0],
        [undefined, 0],
    ])('normalizes %s to %s ms', (input, expected) => {
        expect(normalizeVideoDelay(input)).toBe(expected);
    });
});
