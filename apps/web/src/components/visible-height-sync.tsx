'use client';

import { useVisibleHeightVar } from '@/hooks/use-viewport-size';

/**
 * Keeps `--ahk-app-h` (the on-screen height) current. Big screen only: on a phone the keyboard
 * shrinks the visible area too, and the remote must not resize when it opens.
 */
export function VisibleHeightSync() {
    useVisibleHeightVar();
    return null;
}
