import { useEffect, useState } from 'react';
import type { ArcadeGame } from '@vkara/room';
import { useArcade } from '@/store/arcade';
import { cartridges } from './sprites';
import './arcade.css';

export function Icon({ game }: { game: ArcadeGame }) {
    const { pixels, color } = cartridges[game];
    return (
        <svg
            viewBox="0 0 15 15"
            aria-hidden
            style={{ backgroundColor: color }}
            shapeRendering="crispEdges"
        >
            <path
                fill="#101232"
                d={pixels
                    .map((row, y) =>
                        row
                            .split('')
                            .map((cell, x) =>
                                cell === '#' ? 'M' + (x + 2) + ' ' + (y + 2) + 'h1v1h-1Z' : '',
                            )
                            .join(''),
                    )
                    .join('')}
            />
        </svg>
    );
}
export function Clock() {
    const deadline = useArcade((s) => s.deadline);
    const [now, setNow] = useState(Date.now);
    useEffect(() => {
        const id = setInterval(() => setNow(Date.now()), 250);
        return () => clearInterval(id);
    }, []);
    return <strong className="arc-time">{Math.max(0, Math.ceil((deadline - now) / 1000))}s</strong>;
}
