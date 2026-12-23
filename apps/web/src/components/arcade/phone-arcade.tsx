'use client';
import * as Dialog from '@radix-ui/react-dialog';
import { useEffect, useRef } from 'react';
import type { ArcadeGame, ArcadeKey } from '@vkara/room';
import { useCurrentLocale } from '@/locales/client';
import { useArcade } from '@/store/arcade';
import { useWebSocketStore } from '@/store/websocketStore';
import { Icon, Clock } from './artwork';
import { cartridges, games } from './sprites';

function play(action: ArcadeKey | ArcadeGame | 'pass') {
    const turn = useArcade.getState().turn;
    if (turn && turn.score === null)
        useWebSocketStore.getState().sendMessage({ type: 'arcadePlay', ticket: turn.id, action });
}
function PadKey({
    code,
    label,
    repeat = true,
}: {
    code: ArcadeKey;
    label: string;
    repeat?: boolean;
}) {
    const es = useCurrentLocale() === 'es';
    const labels = {
        left: es ? 'Izquierda' : 'Left',
        right: es ? 'Derecha' : 'Right',
        up: label === '↻' ? (es ? 'Girar' : 'Rotate') : es ? 'Arriba' : 'Up',
        down: es ? 'Abajo' : 'Down',
        action: label,
    };
    const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    function stop() {
        clearTimeout(timer.current);
    }
    useEffect(() => {
        window.addEventListener('blur', stop);
        document.addEventListener('visibilitychange', stop);
        return () => {
            stop();
            window.removeEventListener('blur', stop);
            document.removeEventListener('visibilitychange', stop);
        };
    }, []);
    function send() {
        play(code);
        if (repeat) timer.current = setTimeout(send, code === 'action' ? 175 : 110);
    }
    return (
        <button
            type="button"
            data-key={code}
            aria-label={label.length === 1 ? labels[code] : label}
            onPointerDown={(e) => {
                if (e.button !== 0) return;
                stop();
                e.currentTarget.setPointerCapture(e.pointerId);
                play(code);
                if (repeat) timer.current = setTimeout(send, code === 'action' ? 175 : 235);
            }}
            onLostPointerCapture={stop}
            onPointerUp={stop}
            onPointerCancel={stop}
            onClick={(e) => {
                if (e.detail === 0) play(code);
            }}
            onContextMenu={(e) => e.preventDefault()}
        >
            {label}
        </button>
    );
}

function Controller({ game, es }: { game: ArcadeGame; es: boolean }) {
    useEffect(() => {
        function key(e: KeyboardEvent) {
            const map: Record<string, ArcadeKey> = {
                ArrowLeft: 'left',
                ArrowRight: 'right',
                ArrowUp: 'up',
                ArrowDown: 'down',
                ' ': 'action',
            };
            const k = map[e.key];
            if (k && !e.metaKey && !e.ctrlKey) {
                e.preventDefault();
                play(k);
            }
        }
        window.addEventListener('keydown', key);
        return () => window.removeEventListener('keydown', key);
    }, []);
    const stack = game === 'stack';
    return (
        <div className="arc-pad" data-game={game}>
            <PadKey
                code="up"
                label={stack ? '↻' : game === 'orbit' ? (es ? 'Motor' : 'Thrust') : '↑'}
                repeat={!stack}
            />
            <PadKey code="left" label="←" />
            <PadKey code="right" label="→" />
            <PadKey code="down" label={game === 'orbit' ? (es ? 'Freno' : 'Brake') : '↓'} />
            {game !== 'maze' && (
                <PadKey
                    code="action"
                    repeat={!stack}
                    label={stack ? (es ? 'Soltar' : 'Drop') : es ? 'Fuego' : 'Fire'}
                />
            )}
        </div>
    );
}

export function PhoneArcade() {
    const turn = useArcade((s) => s.turn);
    const es = useCurrentLocale() === 'es';
    if (!turn) return null;
    const { game, score } = turn;
    return (
        <Dialog.Root key={turn.id}>
            <Dialog.Trigger className="arc-win">
                <span>
                    ★{' '}
                    {game
                        ? cartridges[game].title
                        : es
                          ? '¡Ganaste! Elige un juego'
                          : 'You won! Pick a game'}
                </span>
                {score === null ? <Clock key={game} /> : <strong>{score} pts</strong>}
            </Dialog.Trigger>
            <Dialog.Portal>
                <Dialog.Overlay className="arc-shade" />
                <Dialog.Content className="arc-phone">
                    <div className="arc-top">
                        <b>House Arcade</b>
                        {score === null ? <Clock key={game} /> : null}
                    </div>
                    <Dialog.Title>
                        {score !== null
                            ? score + ' pts'
                            : game
                              ? cartridges[game].title
                              : es
                                ? 'Elige tu juego'
                                : 'Pick your game'}
                    </Dialog.Title>
                    <Dialog.Description>
                        {score !== null
                            ? es
                                ? '¡Bien jugado!'
                                : 'Nice run!'
                            : game
                              ? cartridges[game][es ? 'es' : 'en']
                              : es
                                ? 'Juega en la TV con tu teléfono durante 60 segundos.'
                                : 'Play on the TV for 60 seconds. Your phone is the controller.'}
                    </Dialog.Description>
                    {score === null &&
                        (game ? (
                            <Controller game={game} es={es} />
                        ) : (
                            <div className="arc-grid">
                                {games.map((g) => (
                                    <button
                                        type="button"
                                        key={g}
                                        data-play={g}
                                        onClick={() => play(g)}
                                    >
                                        <Icon game={g} />
                                        {cartridges[g].title}
                                        <small style={{ color: cartridges[g].color }}>
                                            {cartridges[g].genre[es ? 'es' : 'en']}
                                        </small>
                                    </button>
                                ))}
                            </div>
                        ))}
                    <div className="arc-foot">
                        {score === null && (
                            <button type="button" onClick={() => play('pass')}>
                                {game ? (es ? 'Terminar' : 'End game') : es ? 'Pasar' : 'Pass'}
                            </button>
                        )}
                        <Dialog.Close>{es ? 'Volver al karaoke' : 'Back to karaoke'}</Dialog.Close>
                    </div>
                </Dialog.Content>
            </Dialog.Portal>
        </Dialog.Root>
    );
}
