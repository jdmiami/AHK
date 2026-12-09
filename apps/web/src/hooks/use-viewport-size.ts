'use client';

import { useEffect, useLayoutEffect, useState } from 'react';

const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/**
 * The part of the window that is actually on screen, in px. iPad Safari (full screen, toolbars
 * sliding away) can lay the page out taller than what is visible, so the smallest of the
 * browser's three answers wins.
 */
export function readVisibleSize(): { width: number; height: number } {
    const doc = document.documentElement;
    const vv = window.visualViewport;
    const heights = [window.innerHeight, doc.clientHeight];
    const widths = [window.innerWidth, doc.clientWidth];
    if (vv) {
        heights.push(vv.height * vv.scale);
        widths.push(vv.width * vv.scale);
    }
    const pick = (values: number[]) => Math.round(Math.min(...values.filter((v) => v > 0)));
    return { width: pick(widths), height: pick(heights) };
}

/**
 * Visible window size in px. The first render uses the same default on the server and in the
 * browser (so hydration matches — otherwise React keeps the server's inline styles), then it is
 * measured before the first paint. iOS reports the new size late after a rotation or a toolbar
 * change, so it measures again shortly after each change.
 */
export function useViewportSize(): { width: number; height: number } {
    const [size, setSize] = useState({ width: 1920, height: 1080 });
    useIsomorphicLayoutEffect(() => {
        const update = () => {
            const next = readVisibleSize();
            setSize((prev) =>
                prev.width === next.width && prev.height === next.height ? prev : next,
            );
        };
        let late: ReturnType<typeof setTimeout> | undefined;
        const onChange = () => {
            update();
            clearTimeout(late);
            late = setTimeout(update, 350);
        };
        update();
        const vv = window.visualViewport;
        window.addEventListener('resize', onChange);
        window.addEventListener('orientationchange', onChange);
        vv?.addEventListener('resize', onChange);
        return () => {
            clearTimeout(late);
            window.removeEventListener('resize', onChange);
            window.removeEventListener('orientationchange', onChange);
            vv?.removeEventListener('resize', onChange);
        };
    }, []);
    return size;
}

/**
 * Publishes the visible height as `--ahk-app-h`, which full-screen pages use instead of
 * `100dvh` (see `.h-dvh-screen`), so their bottom edge is the screen's bottom edge.
 */
export function useVisibleHeightVar(): void {
    const { height } = useViewportSize();
    useIsomorphicLayoutEffect(() => {
        const root = document.documentElement.style;
        root.setProperty('--ahk-app-h', `${height}px`);
        return () => {
            root.removeProperty('--ahk-app-h');
        };
    }, [height]);
}

const NO_INSETS = { top: 0, right: 0, bottom: 0, left: 0 };

/** The device's safe-area insets (iPhone notch / home bar), in px. Zero elsewhere. */
export function useSafeInsets(): { top: number; right: number; bottom: number; left: number } {
    const [insets, setInsets] = useState(NO_INSETS);
    useIsomorphicLayoutEffect(() => {
        const probe = document.createElement('div');
        probe.setAttribute('aria-hidden', 'true');
        probe.style.cssText =
            'position:fixed;visibility:hidden;pointer-events:none;top:0;left:0;' +
            'padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';
        document.body.appendChild(probe);
        const read = () => {
            const s = getComputedStyle(probe);
            const next = {
                top: parseFloat(s.paddingTop) || 0,
                right: parseFloat(s.paddingRight) || 0,
                bottom: parseFloat(s.paddingBottom) || 0,
                left: parseFloat(s.paddingLeft) || 0,
            };
            setInsets((prev) =>
                prev.top === next.top &&
                prev.right === next.right &&
                prev.bottom === next.bottom &&
                prev.left === next.left
                    ? prev
                    : next,
            );
        };
        read();
        window.addEventListener('resize', read);
        window.addEventListener('orientationchange', read);
        return () => {
            window.removeEventListener('resize', read);
            window.removeEventListener('orientationchange', read);
            probe.remove();
        };
    }, []);
    return insets;
}
