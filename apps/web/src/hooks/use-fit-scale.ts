'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';

const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;
const MIN_SCALE = 0.4;

/**
 * Shrinks a block to fit the height of its box (e.g. the join screen on a phone turned on its
 * side). Returns refs for the box and the content, plus the scale and a top offset that centres
 * the scaled content. A transform does not change layout size, so measuring never loops.
 */
export function useFitScale<Box extends HTMLElement, Content extends HTMLElement>(
    /** Re-attach when these change (e.g. the measured block mounts later). */
    deps: readonly unknown[] = [],
) {
    const boxRef = useRef<Box>(null);
    const contentRef = useRef<Content>(null);
    const [fit, setFit] = useState({ scale: 1, offset: 0 });

    useIsomorphicLayoutEffect(() => {
        const box = boxRef.current;
        const content = contentRef.current;
        if (!box || !content) return;
        const measure = () => {
            const style = getComputedStyle(box);
            const avail =
                box.clientHeight -
                (parseFloat(style.paddingTop) || 0) -
                (parseFloat(style.paddingBottom) || 0);
            const natural = content.offsetHeight;
            const scale =
                natural > 0 && avail > 0 && natural > avail
                    ? Math.max(MIN_SCALE, avail / natural)
                    : 1;
            const offset = scale < 1 ? Math.max(0, (avail - natural * scale) / 2) : 0;
            setFit((prev) =>
                Math.abs(prev.scale - scale) < 0.005 && Math.abs(prev.offset - offset) < 1
                    ? prev
                    : { scale, offset },
            );
        };
        measure();
        if (typeof ResizeObserver === 'undefined') {
            window.addEventListener('resize', measure);
            return () => window.removeEventListener('resize', measure);
        }
        const observer = new ResizeObserver(measure);
        observer.observe(box);
        observer.observe(content);
        return () => observer.disconnect();
    }, deps);

    return { boxRef, contentRef, ...fit };
}
