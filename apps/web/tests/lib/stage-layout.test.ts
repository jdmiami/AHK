import { describe, expect, it } from 'vitest';

import { PORTRAIT_RAIL_FRACTION, STAGE_RAIL_FRACTION, stageLayout } from '@/lib/stage-layout';

const inside = (a: { x: number; y: number; w: number; h: number }, W: number, H: number) =>
    a.x >= 0 && a.y >= 0 && a.x + a.w <= W + 0.5 && a.y + a.h <= H + 0.5;

describe('stageLayout — landscape (TV, laptop)', () => {
    it('keeps the full screen when nothing is open', () => {
        const l = stageLayout(1920, 1080, false, false);
        expect(l.portrait).toBe(false);
        expect(l.video).toEqual({ x: 0, y: 0, w: 1920, h: 1080 });
        expect(l.scale).toBe(1);
    });

    it('shrinks the video beside the open panel, never under it', () => {
        const l = stageLayout(1920, 1080, true, false);
        expect(l.rail.x).toBeCloseTo(1920 * (1 - STAGE_RAIL_FRACTION));
        expect(l.video.x + l.video.w).toBeLessThanOrEqual(l.rail.x + 0.5);
        expect(l.video.w / l.video.h).toBeCloseTo(16 / 9);
    });

    it('keeps the video clear of an iPad home bar (safe-area bottom)', () => {
        const W = 1194;
        const H = 834;
        const l = stageLayout(W, H, false, false, { insets: { bottom: 20 } });
        expect(l.scale).toBeLessThan(1);
        expect(l.video.y + l.video.h).toBeLessThanOrEqual(H - 20 + 0.5);
        expect(inside(l.video, W, H)).toBe(true);
        expect(l.video.w / l.video.h).toBeCloseTo(W / H);
    });

    it('ignores zero insets on a TV', () => {
        const l = stageLayout(1920, 1080, false, false, {
            insets: { top: 0, right: 0, bottom: 0, left: 0 },
        });
        expect(l.video).toEqual({ x: 0, y: 0, w: 1920, h: 1080 });
        expect(l.scale).toBe(1);
    });

    it('puts the fight floor under the video, nothing on top of it', () => {
        const l = stageLayout(1920, 1080, false, true, { arena: 'floor' });
        expect(l.band).toBe(0);
        expect(l.floor.h).toBeGreaterThan(0);
        expect(l.floor.y + l.floor.h).toBeCloseTo(1080);
        expect(l.video.y + l.video.h).toBeLessThanOrEqual(l.floor.y + 0.5);
        expect(l.video.w / l.video.h).toBeCloseTo(16 / 9);
    });

    it('keeps the fight floor beside the open panel', () => {
        const l = stageLayout(1920, 1080, true, true, { arena: 'floor' });
        expect(l.floor.x + l.floor.w).toBeLessThanOrEqual(l.rail.x + 0.5);
    });

    it('leaves a track band around the video during a race', () => {
        const l = stageLayout(1920, 1080, false, true);
        expect(l.band).toBeGreaterThan(0);
        expect(l.video.x).toBeGreaterThanOrEqual(l.band);
        expect(l.video.y).toBeGreaterThanOrEqual(l.band);
    });
});

describe('stageLayout — portrait (phone held upright)', () => {
    const W = 390;
    const H = 844;
    const insets = { top: 47, bottom: 34 };

    it('puts a full-width 16:9 video at the top, below the notch', () => {
        const l = stageLayout(W, H, true, false, { hasVideo: true, insets });
        expect(l.portrait).toBe(true);
        expect(l.video.x).toBe(0);
        expect(l.video.y).toBe(47);
        expect(l.video.w).toBe(W);
        expect(l.video.w / l.video.h).toBeCloseTo(16 / 9);
    });

    it('gives the panel all the space under the video', () => {
        const l = stageLayout(W, H, true, false, { hasVideo: true, insets });
        expect(l.rail.y).toBeGreaterThanOrEqual(l.video.y + l.video.h);
        expect(l.rail.y + l.rail.h).toBe(H);
        expect(l.rail.w).toBe(W);
    });

    it('fits the race track around the video inside the screen', () => {
        const l = stageLayout(W, H, true, true, { hasVideo: true, insets });
        expect(l.band).toBeGreaterThan(0);
        expect(inside(l.track, W, H)).toBe(true);
        expect(l.track.y).toBeGreaterThanOrEqual(47);
        expect(l.rail.y).toBeGreaterThanOrEqual(l.video.y + l.video.h + l.band);
        expect(l.video.w / l.video.h).toBeCloseTo(16 / 9);
    });

    it('idle screen shrinks whole (same shape) above the chat strip when it opens', () => {
        const l = stageLayout(W, H, true, false, { hasVideo: false, insets });
        expect(l.rail.h).toBe(Math.round(H * PORTRAIT_RAIL_FRACTION));
        expect(l.video.y + l.video.h).toBeLessThanOrEqual(l.rail.y + 0.5);
        expect(l.video.w / l.video.h).toBeCloseTo(W / H);
        expect(l.video.x + l.video.w / 2).toBeCloseTo(W / 2);
    });
});

describe('stageLayout — fight floor in portrait', () => {
    it('sits between the video and the panel', () => {
        const l = stageLayout(390, 844, true, true, { arena: 'floor' });
        expect(l.floor.y).toBeGreaterThanOrEqual(l.video.y + l.video.h - 0.5);
        expect(l.rail.y).toBeGreaterThanOrEqual(l.floor.y + l.floor.h - 0.5);
    });
});

describe('QR beside the lyrics', () => {
    it.each([
        [1280, 720],
        [1920, 1080],
        [390, 844],
    ])('keeps invites clear at %i by %i', (width, height) => {
        for (const race of [true, false]) {
            const normal = stageLayout(width, height, true, race, { qr: 'normal' });
            const expanded = stageLayout(width, height, true, race, { qr: 'expanded' });
            for (const { video, rail, portrait } of [normal, expanded]) {
                expect(portrait ? video.y + video.h : video.x + video.w).toBeLessThanOrEqual(
                    (portrait ? rail.y : rail.x) + 0.01,
                );
            }
            if (!normal.portrait) expect(expanded.video.w).toBeLessThan(normal.video.w);
        }
    });
});
