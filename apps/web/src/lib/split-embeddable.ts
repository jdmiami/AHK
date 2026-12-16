import type { YouTubeVideo } from '@vkara/youtube';

export type EmbedCheckRow = { videoId: string; canEmbed: boolean };
export type EmbedChecker = (videoIds: string[]) => Promise<EmbedCheckRow[]>;

export type EmbeddableSplit = {
    /** Can play on the big screen. */
    playable: YouTubeVideo[];
    /** The owner turned off playback on other sites: only youtube.com can play these. */
    youtubeOnly: YouTubeVideo[];
};

/** Past this, search shows everything rather than keep the singer waiting. */
export const EMBED_CHECK_TIMEOUT_MS = 5000;

/**
 * If at least this many results come back and none of them can play, the check
 * itself is most likely failing (rate limit), so nothing is hidden.
 */
const ALL_BLOCKED_DISTRUST_MIN = 5;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
    return new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('embed check timed out')), ms);
        promise.then(
            (value) => {
                clearTimeout(timer);
                resolve(value);
            },
            (error: unknown) => {
                clearTimeout(timer);
                reject(error);
            },
        );
    });
}

/**
 * Splits search results into songs the big screen can play and songs that only
 * play on youtube.com. Unknown or failed checks count as playable: the room
 * still refuses a blocked song when it is added.
 */
export async function splitByEmbeddable(
    videos: YouTubeVideo[],
    check: EmbedChecker,
    timeoutMs = EMBED_CHECK_TIMEOUT_MS,
): Promise<EmbeddableSplit> {
    if (videos.length === 0) {
        return { playable: [], youtubeOnly: [] };
    }

    let rows: EmbedCheckRow[];
    try {
        rows = await withTimeout(check(videos.map((video) => video.id)), timeoutMs);
    } catch {
        return { playable: videos, youtubeOnly: [] };
    }

    const blocked = new Set(rows.filter((row) => !row.canEmbed).map((row) => row.videoId));
    const playable = videos.filter((video) => !blocked.has(video.id));
    const youtubeOnly = videos.filter((video) => blocked.has(video.id));

    if (playable.length === 0 && youtubeOnly.length >= ALL_BLOCKED_DISTRUST_MIN) {
        return { playable: videos, youtubeOnly: [] };
    }

    return { playable, youtubeOnly };
}

export function youtubeWatchUrl(videoId: string): string {
    return `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`;
}
