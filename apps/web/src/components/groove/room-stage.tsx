'use client';

import Image from 'next/image';
import { Vinyl } from './vinyl';
import { Heart, ListMusic, Music, Plus, UsersRound } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode, type Ref } from 'react';

export type StagePerson = {
    id: string;
    name: string;
    mine?: boolean;
    photo?: string;
    color?: string;
};
export type StageTab = 'room' | 'search' | 'queue';

const words = {
    en: {
        room: 'Room',
        songs: 'Songs',
        turn: 'My turn',
        on: 'On stage',
        paused: 'Paused',
        idle: 'Open mic',
        waiting: 'The stage is yours',
        sing: 'is singing',
        youSing: 'You’re singing',
        pick: 'Pick the first song',
        cheer: 'Cheer',
        sent: 'Sent!',
        up: 'Coming up',
        empty: 'Be first in line',
        add: 'Add a song',
        you: 'You',
        controls: 'Playback controls',
        nav: 'Main navigation',
    },
    es: {
        room: 'Sala',
        songs: 'Canciones',
        turn: 'Mi turno',
        on: 'En escena',
        paused: 'En pausa',
        idle: 'Micro abierto',
        waiting: 'El escenario es tuyo',
        sing: 'canta',
        youSing: 'Estás cantando',
        pick: 'Elige la primera canción',
        cheer: 'Animar',
        sent: '¡Listo!',
        up: 'Enseguida',
        empty: 'Abre la fila',
        add: 'Añadir canción',
        you: 'Tú',
        controls: 'Controles de reproducción',
        nav: 'Menú principal',
    },
};
export type StageLocale = keyof typeof words;

export function GrooveHeader({
    id,
    locale,
    children,
}: {
    id: string;
    locale: StageLocale;
    children: ReactNode;
}) {
    return (
        <header className="groove-header">
            <span className="groove-brand">Artist House</span>
            <span className="groove-code">
                {words[locale].room} {id}
            </span>
            {children}
        </header>
    );
}

export function GrooveNav({
    active,
    go,
    locale,
    navRef,
}: {
    active: string;
    go: (tab: StageTab) => void;
    locale: StageLocale;
    navRef?: Ref<HTMLElement>;
}) {
    const t = words[locale];
    return (
        <nav className="groove-nav" data-tab={active} aria-label={t.nav} ref={navRef}>
            {(
                [
                    ['room', UsersRound, t.room],
                    ['search', Music, t.songs],
                    ['queue', ListMusic, t.turn],
                ] as const
            ).map(([key, Icon, label]) => (
                <button
                    key={key}
                    type="button"
                    aria-current={active === key ? 'page' : undefined}
                    onClick={() => go(key)}
                >
                    <Icon
                        aria-hidden
                        strokeWidth={2.35}
                        fill={key === 'room' && active === key ? 'currentColor' : 'none'}
                    />
                    {label}
                </button>
            ))}
        </nav>
    );
}

type Props = {
    locale: StageLocale;
    current: { person: StagePerson; title: string; artist: string; playing: boolean } | null;
    lineup: StagePerson[];
    onCheer: () => void;
    connected: boolean;
    go: (tab: StageTab | 'controls') => void;
};

// Shrink long stage names before wrapping. Never let remote metadata shift the controls.
export function RoomStage({ locale, current, lineup, onCheer, connected, go }: Props) {
    const t = words[locale];
    const [sent, setSent] = useState(false);
    const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    useEffect(() => () => clearTimeout(timer.current), []);
    const headline = !current
        ? t.waiting
        : current.person.mine
          ? t.youSing
          : current.person.name.length > 12
            ? current.person.name
            : current.person.name + ' ' + t.sing;
    const headlineSize =
        headline.length > 18
            ? 'long'
            : headline.length > 14 || headline.split(' ').some((word) => word.length > 7)
              ? 'medium'
              : 'short';
    function cheer() {
        if (!connected || sent) return;
        onCheer();
        setSent(true);
        timer.current = setTimeout(() => setSent(false), 880);
    }
    return (
        <div className="groove-stage">
            <div className="groove-hero">
                <button
                    className="groove-record"
                    type="button"
                    aria-label={current ? t.controls : t.pick}
                    onClick={() => go(current ? 'controls' : 'search')}
                >
                    <Vinyl />
                </button>
                <div className="groove-copy">
                    <span className="groove-kicker">
                        {current ? (current.playing ? t.on : t.paused) : t.idle}
                    </span>
                    <h1 aria-live="polite" data-size={headlineSize} title={headline}>
                        {headline}
                    </h1>
                    <button
                        className="groove-track"
                        onClick={() => go(current ? 'controls' : 'search')}
                        type="button"
                    >
                        <strong data-empty={!current} title={current?.title}>
                            {current?.title || t.pick}
                        </strong>
                        {current?.artist && <span title={current.artist}>{current.artist}</span>}
                    </button>
                    <button
                        type="button"
                        className="groove-cheer"
                        onClick={cheer}
                        disabled={!connected}
                        data-sent={sent}
                        aria-label={t.cheer}
                    >
                        <Heart
                            aria-hidden
                            fill={sent ? 'currentColor' : 'none'}
                            strokeWidth={2.6}
                        />
                        <span aria-live="polite">{sent ? t.sent : t.cheer}</span>
                    </button>
                </div>
            </div>
            <div className="groove-line">
                <h2>{t.up}</h2>
                {lineup.length > 0 ? (
                    <ol>
                        {lineup.slice(0, 3).map((p) => (
                            <li key={p.id}>
                                <button
                                    type="button"
                                    data-mine={!!p.mine}
                                    onClick={() => go('queue')}
                                    title={p.name}
                                >
                                    {p.photo ? (
                                        <Image
                                            width={240}
                                            height={240}
                                            unoptimized
                                            className="groove-face"
                                            alt=""
                                            src={p.photo}
                                            draggable={false}
                                        />
                                    ) : (
                                        <span
                                            aria-hidden
                                            className="groove-face"
                                            style={{
                                                backgroundColor: p.color
                                                    ? p.color + '66'
                                                    : undefined,
                                            }}
                                        >
                                            {Array.from(p.name)[0]?.toUpperCase()}
                                        </span>
                                    )}
                                    <span>{p.mine ? t.you : p.name}</span>
                                </button>
                            </li>
                        ))}
                    </ol>
                ) : (
                    <button type="button" className="groove-empty" onClick={() => go('search')}>
                        {t.empty}
                    </button>
                )}
            </div>
            <button type="button" className="groove-add" onClick={() => go('search')}>
                <Plus strokeWidth={2.7} aria-hidden />
                {t.add}
            </button>
        </div>
    );
}
