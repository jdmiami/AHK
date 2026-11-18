'use client';

import { useEffect, useLayoutEffect, useState } from 'react';

const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/**
 * Window size in px. The first render uses the same default on the server and in the browser
 * (so hydration matches — otherwise React keeps the server's inline styles), then it is
 * measured before the first paint.
 */
export function useViewportSize(): { width: number; height: number } {
    const [size, setSize] = useState({ width: 1920, height: 1080 });
    useIsomorphicLayoutEffect(() => {
        const update = () => setSize({ width: window.innerWidth, height: window.innerHeight });
        update();
        window.addEventListener('resize', update);
        return () => window.removeEventListener('resize', update);
    }, []);
    return size;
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
