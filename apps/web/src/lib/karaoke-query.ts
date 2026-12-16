const KARAOKE_WORD = /\bkaraoke\b/i;

/**
 * The query sent to YouTube. Karaoke mode adds the word for the singer, unless
 * they already typed it.
 */
export function karaokeSearchQuery(query: string, isKaraoke: boolean): string {
    const trimmed = query.trim();
    if (!isKaraoke || !trimmed || KARAOKE_WORD.test(trimmed)) {
        return trimmed;
    }
    return `karaoke ${trimmed}`;
}
