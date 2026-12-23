'use client';
import { useEffect, useState } from 'react';
import { useCurrentLocale } from '@/locales/client';
import { useArcade } from '@/store/arcade';
import { useWebSocketStore } from '@/store/websocketStore';
import { Icon, Clock } from './artwork';
import { cartridges, games } from './sprites';
import { startGame } from './games';

// The TV owns a single game clock even as the QR moves between the lobby and the player.
let canvas: HTMLCanvasElement | null = null;
let points: HTMLSpanElement | null = null;
export function useTvGame() {
    const turn = useArcade((s) => s.turn);
    useEffect(() => {
        if (!turn?.game || turn.score !== null) return;
        const machine = startGame(turn.game);
        const ticket = turn.id;
        const { deadline } = useArcade.getState();
        useArcade.setState({
            input: (key) => {
                if (!machine.over && Date.now() < deadline) machine.press(key);
            },
        });
        let frame = 0,
            last = performance.now();
        function tick(now: number) {
            const dt = Math.max(0, Math.min(0.06, (now - last) / 1000));
            last = now;
            if (!machine.over) machine.step(dt);
            const c = canvas?.getContext('2d');
            if (c) {
                c.fillStyle = '#101232';
                c.fillRect(0, 0, 240, 240);
                machine.paint(c);
            }
            const score = String(machine.score).padStart(4, '0');
            if (points && points.textContent !== score) points.textContent = score;
            if (machine.over || Date.now() >= deadline) {
                useWebSocketStore
                    .getState()
                    .sendMessage({ type: 'arcadeFinish', ticket, score: machine.score });
                return;
            }
            frame = requestAnimationFrame(tick);
        }
        frame = requestAnimationFrame(tick);
        return () => {
            cancelAnimationFrame(frame);
            useArcade.setState({ input: undefined });
        };
    }, [turn]);
}

function Marquee() {
    const [index, setIndex] = useState(0);
    useEffect(() => {
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const timer = setInterval(() => setIndex((i) => (i + 1) % games.length), 4000);
        return () => clearInterval(timer);
    }, []);
    return (
        <>
            <div className="arc-icons">
                {games.map((g, i) => (
                    <div key={g} data-lit={index === i}>
                        <Icon game={g} />
                    </div>
                ))}
            </div>
            <div className="arc-name" style={{ color: cartridges[games[index]].color }}>
                {cartridges[games[index]].title}
            </div>
        </>
    );
}

export function TvArcade({ idle = false }: { idle?: boolean }) {
    const es = useCurrentLocale() === 'es';
    const turn = useArcade((s) => s.turn);
    const game = turn?.game;
    const enabled = useArcade((s) => s.enabled);
    if (!enabled) return null;
    return (
        <section
            className="arc-tv"
            data-idle={idle}
            data-live={Boolean(turn)}
            data-game={Boolean(game)}
            aria-label="House Arcade"
        >
            <div className="arc-top">
                <b>{game ? cartridges[game].title : 'House Arcade'}</b>
                {turn ? (
                    turn.score === null ? (
                        <Clock key={game} />
                    ) : (
                        <strong>★</strong>
                    )
                ) : (
                    <span>✦ ✦</span>
                )}
            </div>
            {turn && (
                <div className="arc-who">
                    <b>★ {turn.name}</b>
                    {game && turn.score === null ? (
                        <span
                            ref={(node) => {
                                points = node;
                            }}
                        />
                    ) : null}
                </div>
            )}
            {turn?.score != null ? (
                <div className="arc-final">
                    <Icon game={game!} />
                    <b>{turn.score} pts</b>
                </div>
            ) : game ? (
                <div className="arc-board">
                    <canvas
                        width="240"
                        height="240"
                        ref={(node) => {
                            canvas = node;
                        }}
                        aria-label={cartridges[game].title}
                    />
                </div>
            ) : (
                <>
                    <Marquee />
                    <div className="arc-tip">
                        {turn
                            ? es
                                ? 'Elige en tu teléfono'
                                : 'Pick a game on your phone'
                            : es
                              ? 'Gana una carrera o pelea para jugar'
                              : 'Win a race or fight to play'}
                    </div>
                </>
            )}
        </section>
    );
}
