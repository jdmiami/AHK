import { labelAt } from '@/components/groove/vinyl';
import { existsSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { SINGER_EMOJIS } from '@vkara/room';
import { avatarFor, characters } from '@/components/groove/avatars';

describe('House Groove singer identities', () => {
    it('gives each saved identity a distinct local illustration', () => {
        expect(characters).toHaveLength(SINGER_EMOJIS.length);
        const paths = SINGER_EMOJIS.map(avatarFor);
        expect(new Set(paths).size).toBe(paths.length);
        for (const path of paths) {
            expect(path).toMatch(/^\/groove\/avatars\/\d+\.webp$/);
            expect(existsSync(new URL('../../public' + path, import.meta.url))).toBe(true);
        }
    });
    it('keeps unknown identities out of the asset path', () => {
        expect(avatarFor('🏠')).toBeUndefined();
        expect(avatarFor()).toBeUndefined();
    });
});

describe('shared LP artwork', () => {
    it('shows the same art throughout a slot and shuffles every character before repeating', () => {
        const start = 1700000000000;
        const block = characters.length * 8000;
        const base = Math.floor(start / block) * block;
        const slots = Array.from({ length: characters.length * 20 }, (_, i) => base + i * 8000);
        for (const time of slots) {
            expect(labelAt(time + 7999)).toBe(labelAt(time));
            expect(labelAt(time + 8000)).not.toBe(labelAt(time));
        }
        for (let i = 0; i < slots.length; i += characters.length) {
            expect(new Set(slots.slice(i, i + characters.length).map(labelAt)).size).toBe(
                characters.length,
            );
        }
    });
});
