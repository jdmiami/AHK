import { describe, expect, it, vi } from 'vitest';
import type { YouTubeVideo } from '@vkara/youtube';

import { karaokeSearchQuery } from '@/lib/karaoke-query';
import { splitByEmbeddable, youtubeWatchUrl } from '@/lib/split-embeddable';

const video = (id: string): YouTubeVideo => ({ id, title: `Song ${id}` }) as YouTubeVideo;

describe('karaokeSearchQuery', () => {
    it('adds karaoke so singers never type it', () => {
        expect(karaokeSearchQuery('  Adele Hello ', true)).toBe('karaoke Adele Hello');
    });

    it('does not add it twice', () => {
        expect(karaokeSearchQuery('Hello Karaoke version', true)).toBe('Hello Karaoke version');
    });

    it('leaves the query alone when karaoke is off or the query is empty', () => {
        expect(karaokeSearchQuery('Adele Hello', false)).toBe('Adele Hello');
        expect(karaokeSearchQuery('   ', true)).toBe('');
    });
});

describe('splitByEmbeddable', () => {
    it('moves blocked videos to the YouTube-only group, keeping order', async () => {
        const check = vi.fn(async (ids: string[]) =>
            ids.map((videoId) => ({ videoId, canEmbed: videoId !== 'b' && videoId !== 'd' })),
        );
        const result = await splitByEmbeddable(
            [video('a'), video('b'), video('c'), video('d')],
            check,
        );
        expect(result.playable.map((v) => v.id)).toEqual(['a', 'c']);
        expect(result.youtubeOnly.map((v) => v.id)).toEqual(['b', 'd']);
        expect(check).toHaveBeenCalledWith(['a', 'b', 'c', 'd']);
    });

    it('shows everything when the check fails', async () => {
        const result = await splitByEmbeddable([video('a')], async () => {
            throw new Error('down');
        });
        expect(result).toEqual({ playable: [video('a')], youtubeOnly: [] });
    });

    it('shows everything when the check is too slow', async () => {
        vi.useFakeTimers();
        const pending = splitByEmbeddable([video('a')], () => new Promise(() => {}), 100);
        await vi.advanceTimersByTimeAsync(150);
        await expect(pending).resolves.toEqual({ playable: [video('a')], youtubeOnly: [] });
        vi.useRealTimers();
    });

    it('treats videos missing from the answer as playable', async () => {
        const result = await splitByEmbeddable([video('a'), video('b')], async () => [
            { videoId: 'a', canEmbed: false },
        ]);
        expect(result.playable.map((v) => v.id)).toEqual(['b']);
        expect(result.youtubeOnly.map((v) => v.id)).toEqual(['a']);
    });

    it('distrusts a check that blocks every one of many results', async () => {
        const many = ['a', 'b', 'c', 'd', 'e'].map(video);
        const result = await splitByEmbeddable(many, async (ids) =>
            ids.map((videoId) => ({ videoId, canEmbed: false })),
        );
        expect(result.playable).toHaveLength(5);
        expect(result.youtubeOnly).toHaveLength(0);
    });

    it('skips the check for an empty page', async () => {
        const check = vi.fn();
        expect(await splitByEmbeddable([], check)).toEqual({ playable: [], youtubeOnly: [] });
        expect(check).not.toHaveBeenCalled();
    });
});

describe('youtubeWatchUrl', () => {
    it('links to the watch page', () => {
        expect(youtubeWatchUrl('dQw4w9WgXcQ')).toBe('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    });
});
