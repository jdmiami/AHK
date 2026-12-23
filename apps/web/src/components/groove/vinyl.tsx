'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { characters } from './avatars';

const period = 8000;

// One shuffled set per block of wall-clock time. Phones and TVs can agree without
// broadcasting a stream of artwork updates through the room server.
function shuffle(block: number) {
    const order = characters.map((_, i) => i);
    let seed = Math.imul(block, 2654435761);
    for (let i = order.length - 1; i > 0; i--) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        const j = Math.floor((seed / 4294967296) * (i + 1));
        [order[i], order[j]] = [order[j]!, order[i]!];
    }
    return order;
}

export function labelAt(time: number) {
    const slot = Math.floor(time / period);
    const block = Math.floor(slot / characters.length);
    const order = shuffle(block);
    // Don't repeat a character across the boundary between two shuffles.
    if (order[0] === shuffle(block - 1)[order.length - 1])
        [order[0], order[1]] = [order[1]!, order[0]!];
    return characters[order[slot % characters.length]!]![2];
}

const RecordContext = createContext<{ art: string; spinning: boolean }>({
    art: characters[0][2],
    spinning: false,
});

export function VinylProvider({ children, playing }: { children: ReactNode; playing: boolean }) {
    const [art, setArt] = useState<string>(characters[0][2]);
    const [spinning, setSpinning] = useState(false);
    useEffect(() => {
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
        let timer: ReturnType<typeof setTimeout>;
        let pending: HTMLImageElement | undefined;
        let upcoming: HTMLImageElement | undefined;
        function update() {
            if (pending) pending.onload = null;
            clearTimeout(timer);
            const running = playing && !document.hidden && !reduced.matches;
            setSpinning(running);
            if (!running) return;
            const now = Date.now();
            // Hold the previous label through a slow or failed image request.
            const next = labelAt(now);
            const image = upcoming?.getAttribute('src') === next ? upcoming : new Image();
            pending = image;
            image.onload = () => setArt(next);
            if (image !== upcoming) image.src = next;
            if (image.complete && image.naturalWidth > 0) setArt(next);
            upcoming = new Image();
            upcoming.src = labelAt(now + period);
            timer = setTimeout(update, period - (now % period) + 10);
        }
        update();
        document.addEventListener('visibilitychange', update);
        reduced.addEventListener?.('change', update);
        return () => {
            if (pending) pending.onload = null;
            clearTimeout(timer);
            document.removeEventListener('visibilitychange', update);
            reduced.removeEventListener?.('change', update);
        };
    }, [playing]);
    return <RecordContext.Provider value={{ art, spinning }}>{children}</RecordContext.Provider>;
}

export function Vinyl() {
    const { art, spinning } = useContext(RecordContext);
    return (
        <i aria-hidden="true" className="house-lp" data-spinning={spinning}>
            <i key={art} className="lp-label" style={{ backgroundImage: 'url("' + art + '")' }} />
        </i>
    );
}
