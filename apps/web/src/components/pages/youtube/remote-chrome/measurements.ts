'use client';

import { useLayoutEffect, useRef, type RefObject } from 'react';

import {
    applyRemoteChromeVars,
    resetRemoteChromeVars,
    NOW_PLAYING_BAR_MS,
} from '@/lib/remote-chrome';

export type ChromeMeasureRefs = {
    navRef: RefObject<HTMLElement | null>;
    panelRef: RefObject<HTMLElement | null>;
};

type SyncRemoteChromeMeasurementsOptions = {
    /** Set `--vkara-remote-inset-bottom`; false immediately on controls tab. */
    reserveContentInset: boolean;
    /** Re-attach observers when the now-playing panel mounts. */
    hasPlaying: boolean;
};

function readElementHeight(element: HTMLElement | null): number {
    if (!element) {
        return 0;
    }

    const layoutHeight = element.offsetHeight;
    return layoutHeight > 0 ? layoutHeight : Math.round(element.getBoundingClientRect().height);
}

/** Observes nav + now-playing panel and writes layout CSS variables to `documentElement`. */
export function useSyncRemoteChromeMeasurements(
    { navRef, panelRef }: ChromeMeasureRefs,
    { reserveContentInset, hasPlaying }: SyncRemoteChromeMeasurementsOptions,
) {
    const sizes = useRef({ nav: 0, bar: 0 });
    const insets = useRef({ content: false, toast: false });

    // Measure on mount or resize only. Tab switches can reuse the cached sizes
    // even while the strip is translated off screen.
    useLayoutEffect(() => {
        const nav = navRef.current;
        const panel = panelRef.current;
        const measure = () => {
            sizes.current = { nav: readElementHeight(nav), bar: readElementHeight(panel) };
            syncInsets(sizes.current, insets.current);
        };
        measure();
        const observer = new ResizeObserver(measure);
        if (nav) observer.observe(nav);
        if (panel) observer.observe(panel);
        return () => observer.disconnect();
    }, [navRef, panelRef, hasPlaying]);

    useLayoutEffect(() => {
        const visible = hasPlaying && reserveContentInset;
        const closing =
            hasPlaying &&
            !visible &&
            insets.current.toast &&
            !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        insets.current = { content: visible, toast: visible || closing };
        syncInsets(sizes.current, insets.current);
        if (!closing) return;
        // Keep notifications clear until the slide finishes. Reopening cancels this timer.
        const timer = window.setTimeout(() => {
            insets.current.toast = false;
            syncInsets(sizes.current, insets.current);
        }, NOW_PLAYING_BAR_MS.close);
        return () => window.clearTimeout(timer);
    }, [reserveContentInset, hasPlaying]);

    useLayoutEffect(() => () => resetRemoteChromeVars(document.documentElement), []);
}

function syncInsets(
    sizes: { nav: number; bar: number },
    insets: { content: boolean; toast: boolean },
) {
    applyRemoteChromeVars(document.documentElement, {
        mobileNavHeightPx: sizes.nav,
        nowPlayingHeightPx: insets.toast ? sizes.bar : 0,
        contentInsetHeightPx: insets.content ? sizes.bar : 0,
    });
}
