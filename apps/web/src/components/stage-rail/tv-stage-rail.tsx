'use client';

import { useArcade } from '@/store/arcade';
import { useWebSocketStore } from '@/store/websocketStore';
import { useCallback, useEffect, useRef, useState } from 'react';
import { TvArcade, useTvGame } from '@/components/arcade/tv-arcade';
import { Flag, Swords } from 'lucide-react';
import { PlaybackQr } from '@/components/player/playback-qr';
import { CHAT_ON_TV, type ReactionEvent } from '@vkara/room';

import { SingerChip } from '@/components/singer/singer-chip';
import { useReactionEvents, useRoomChat } from '@/hooks/use-party';
import { useRoomLineup } from '@/hooks/use-room-lineup';
import { useSafeInsets, useViewportSize } from '@/hooks/use-viewport-size';
import { pointOnLoop, RACE, standings, stepRace, tapRacer, type Racer } from '@/lib/cheer-race';
import { stageLayout } from '@/lib/stage-layout';
import { cn } from '@/lib/utils';
import { useScopedI18n } from '@/locales/client';
import { finishCheerRound } from '@/store/cheerGameStore';
import { useCheerRaceStore, type RaceStanding } from '@/store/cheerRaceStore';
import { useCountdownStore } from '@/store/countdownTimersStore';
import { useStageRailStore } from '@/store/stageRailStore';
import { useYouTubeStore } from '@/store/youtubeStore';

const CHAT_OPEN_MS = 15_000;
const UP_NEXT = 3;
/** Minimum height the "Up next" card is laid out at before being scaled into the video box. */
const OVERLAY_DESIGN_PX = 400;
/** Below this height (landscape) the panel goes compact: a phone on its side. */
const SHORT_SCREEN_PX = 520;
const HOUSE = { emoji: '🏠', color: '#9CA3AF' };

const toStanding = (r: Racer): RaceStanding => ({
    id: r.id,
    name: r.name,
    color: r.color,
    emoji: r.emoji,
    progress: r.progress,
    combo: r.combo,
});

/**
 * Current stage layout (viewport, panel, cheer game, song loaded, notch). A game's own drawing
 * passes `forGame` to get its space laid out whether or not a round is on.
 */
export function useStageLayout(forGame?: 'race' | 'fight') {
    const panelOpen = useStageRailStore((s) => s.open);
    const expanded = useStageRailStore((s) => s.qrExpanded);
    const hasQr = useYouTubeStore((s) => Boolean(s.room?.playingNow && s.room.showQRInPlayer));
    const open = panelOpen || hasQr;
    const raceOn = useStageRailStore((s) => s.raceOn);
    const game = useStageRailStore((s) => s.game);
    const hasVideo = useYouTubeStore((s) => Boolean(s.room?.playingNow));
    const { width, height } = useViewportSize();
    const insets = useSafeInsets();
    const arena = (forGame ?? game) === 'fight' ? 'floor' : 'loop';
    const compute = (qr?: 'normal' | 'expanded') =>
        stageLayout(width, height, open, forGame ? true : raceOn, { hasVideo, qr, insets, arena });
    const layout = compute(hasQr ? (expanded ? 'expanded' : 'normal') : undefined);
    // The video and rail read one animated fraction. Separate transform and layout
    // transitions can get out of step when a tap reverses a resize in progress.
    const other =
        hasQr && !layout.portrait && !forGame
            ? compute(expanded ? 'normal' : 'expanded')
            : undefined;
    function position(get: (box: typeof layout) => number, unit = 'px') {
        if (!other) return get(layout) + unit;
        const from = get(expanded ? other : layout);
        const to = get(expanded ? layout : other);
        return `calc(${from}${unit} + ${to - from}${unit} * var(--ahk-qr-progress, 0))`;
    }
    return { layout, open, raceOn, game, hasVideo, width, height, hasQr, expanded, position };
}

/** The video (or idle screen), placed in the largest box left free by the panel and track. */
export function TvStageArea({ children }: { children: React.ReactNode }) {
    const { layout, open, raceOn, hasVideo, height, hasQr, position } = useStageLayout();
    const { video, scale, portrait } = layout;
    // Portrait with a song: the video always sits in its 16:9 box on top (panel underneath).
    // A screen with safe-area edges (iPad home bar) also gets the box, so nothing sits under them.
    const moved = open || raceOn || (portrait && hasVideo) || scale < 1;
    // That 16:9 box has a different shape from the screen, so it is sized directly; everything
    // else (landscape, the portrait idle screen) keeps its shape and uses the scale transform.
    const sized = portrait && hasVideo;
    useEffect(() => {
        const root = document.documentElement.style;
        root.setProperty('--ahk-stage-x', `${moved ? video.x : 0}px`);
        root.setProperty('--ahk-stage-y', `${moved ? video.y : 0}px`);
        root.setProperty('--ahk-stage-w', moved ? `${video.w}px` : '100%');
        root.setProperty('--ahk-stage-h', moved ? `${video.h}px` : '100%');
        // Screens drawn inside the video box (the "Up next" card) are laid out at least
        // OVERLAY_DESIGN_PX tall and scaled down to fit, so a phone shows them whole.
        const boxH = moved ? video.h : height;
        root.setProperty('--ahk-stage-fit', String(Math.min(1, boxH / OVERLAY_DESIGN_PX)));
    }, [moved, video.x, video.y, video.w, video.h, height]);
    return (
        <div
            className={cn('ahk-stage-area tv-fill', sized && 'ahk-stage-area--portrait')}
            data-qr={hasQr}
            style={
                sized
                    ? {
                          right: 'auto',
                          bottom: 'auto',
                          width: moved ? video.w : '100%',
                          height: moved ? video.h : '100%',
                          transform: moved ? `translate3d(${video.x}px, ${video.y}px, 0)` : 'none',
                      }
                    : {
                          transform: hasQr
                              ? `translate3d(${position((b) => b.video.x)}, ${position((b) => b.video.y)}, 0) scale(${position((b) => b.scale, '')})`
                              : moved
                                ? `translate3d(${video.x}px, ${video.y}px, 0) scale(${scale})`
                                : 'none',
                      }
            }
        >
            {children}
        </div>
    );
}

/**
 * Cheer race on the big screen: cheers from phones push each person's emoji around a road
 * that frames the video. Same emoji again and again = combo = faster. First lap wins.
 * The road only appears while a race is on; the video shrinks inside it, nothing on top.
 */
export function TvCheerRace() {
    const { layout, raceOn: anyGameOn, game, width, height } = useStageLayout('race');
    const active = game === 'race';
    const raceOn = anyGameOn && active;
    const activeRef = useRef(active);
    activeRef.current = active;
    const racers = useRef(new Map<string, Racer>());
    const nodes = useRef(new Map<string, HTMLDivElement>());
    const [ids, setIds] = useState<string[]>([]);
    /** Set from the finish until the next race starts: the track stays, nothing moves. */
    const finished = useRef(false);
    const layoutRef = useRef(layout);
    layoutRef.current = layout;

    const sync = useCallback(() => {
        const next = [...racers.current.keys()];
        setIds((prev) => (prev.join() === next.join() ? prev : next));
        if (!activeRef.current) return; // the fight owns the panel and the stage
        useCheerRaceStore.getState().set({
            game: 'race',
            standings: standings(racers.current).map(toStanding),
        });
        useStageRailStore.getState().setRaceOn(racers.current.size > 0 || finished.current);
    }, []);

    const onCheer = useCallback(
        (reaction: ReactionEvent) => {
            if (useArcade.getState().turn) return;
            if (!activeRef.current) return; // this round is a fight
            if (finished.current) return; // victory moment: the next race starts after it
            tapRacer(racers.current, reaction, Date.now());
            sync();
        },
        [sync],
    );
    useReactionEvents(onCheer);

    // Animation loop: move racers along the track, check for a winner.
    useEffect(() => {
        let frame = 0;
        let last = performance.now();
        let lastSync = 0;
        const tick = (nowPerf: number) => {
            const dt = Math.min(0.1, (nowPerf - last) / 1000);
            last = nowPerf;
            const now = Date.now();
            const before = racers.current.size;
            const winner = finished.current ? null : stepRace(racers.current, dt, now);
            if (winner) {
                finished.current = true;
                if (winner.cheerId && useArcade.getState().enabled)
                    useWebSocketStore
                        .getState()
                        .sendMessage({ type: 'arcadeAward', cheerId: winner.cheerId });
                useCheerRaceStore.getState().set({ winner: toStanding(winner) });
                setTimeout(() => {
                    racers.current.clear();
                    finished.current = false;
                    useCheerRaceStore.getState().set({ winner: null, standings: [] });
                    sync();
                    finishCheerRound('race');
                }, RACE.winHoldMs);
            }
            const { track } = layoutRef.current;
            for (const racer of racers.current.values()) {
                const node = nodes.current.get(racer.id);
                if (!node) continue;
                const p = pointOnLoop(track, racer.progress);
                node.style.transform = `translate3d(${p.x}px, ${p.y}px, 0) translate(-50%, -50%)`;
            }
            if (racers.current.size !== before || nowPerf - lastSync > 250) {
                lastSync = nowPerf;
                sync();
            }
            frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(frame);
    }, [sync]);

    useEffect(
        () => () => {
            if (!activeRef.current) return;
            useStageRailStore.getState().setRaceOn(false);
            useCheerRaceStore.getState().set({ standings: [], winner: null });
        },
        [],
    );

    // Test hook (`?ahk-debug=1`): read the race state.
    useEffect(() => {
        if (!new URLSearchParams(window.location.search).has('ahk-debug')) return;
        (window as unknown as { __ahkRace?: object }).__ahkRace = {
            racers: () => standings(racers.current).map(toStanding),
            layout: () => layoutRef.current,
            raceOn: () => useStageRailStore.getState().raceOn,
            winner: () => useCheerRaceStore.getState().winner,
        };
    }, []);

    const { track, band } = layout;
    const emojiSize = Math.round(band * 0.62);
    return (
        <div
            className={cn(
                'ahk-race pointer-events-none absolute inset-0 z-[44]',
                raceOn ? 'ahk-race--on' : 'ahk-race--off',
            )}
            aria-hidden
        >
            <svg className="absolute inset-0 h-full w-full" width={width} height={height}>
                <defs>
                    <pattern
                        id="ahk-checker"
                        width={band / 4}
                        height={band / 4}
                        patternUnits="userSpaceOnUse"
                    >
                        <rect width={band / 8} height={band / 8} fill="#fff" />
                        <rect
                            x={band / 8}
                            y={band / 8}
                            width={band / 8}
                            height={band / 8}
                            fill="#fff"
                        />
                    </pattern>
                </defs>
                {/* Asphalt */}
                <rect
                    x={track.x}
                    y={track.y}
                    width={track.w}
                    height={track.h}
                    rx={band * 0.12}
                    fill="none"
                    stroke="#c9b48f"
                    strokeWidth={band * 0.92}
                />
                {/* Centre line */}
                <rect
                    x={track.x}
                    y={track.y}
                    width={track.w}
                    height={track.h}
                    rx={band * 0.12}
                    fill="none"
                    stroke="#2d2a26"
                    strokeOpacity={0.45}
                    strokeWidth={Math.max(2, band * 0.05)}
                    strokeDasharray={`${band * 0.5} ${band * 0.45}`}
                />
                {/* Start / finish line across the top-left of the track */}
                <rect
                    x={track.x + band * 0.7}
                    y={track.y - band * 0.46}
                    width={band / 4}
                    height={band * 0.92}
                    fill="#111"
                />
                <rect
                    x={track.x + band * 0.7}
                    y={track.y - band * 0.46}
                    width={band / 4}
                    height={band * 0.92}
                    fill="url(#ahk-checker)"
                />
            </svg>
            {ids.map((id) => {
                const racer = racers.current.get(id);
                if (!racer) return null;
                return (
                    <div
                        key={id}
                        ref={(node) => {
                            if (node) nodes.current.set(id, node);
                            else nodes.current.delete(id);
                        }}
                        className="absolute left-0 top-0 flex flex-col items-center"
                        style={{ willChange: 'transform' }}
                    >
                        <span
                            className="flex items-center justify-center rounded-full"
                            style={{
                                width: emojiSize + 8,
                                height: emojiSize + 8,
                                fontSize: emojiSize,
                                lineHeight: 1,
                                boxShadow: `0 0 0 3px ${racer.color}, 3px 4px 0 3px rgba(0, 0, 0, 0.35)`,
                                background: '#fff8e8',
                            }}
                        >
                            {racer.emoji}
                        </span>
                    </div>
                );
            })}
        </div>
    );
}

/**
 * Big screen side panel. Closed, the video has the whole screen. It opens (and the video
 * shrinks beside it) between songs, for a while after a chat message, and to show a race winner.
 */
export function TvStageRail() {
    useTvGame();
    const active = useArcade((s) => Boolean(s.turn));
    const t = useScopedI18n('lineup');
    const tParty = useScopedI18n('party');
    const ended = useCountdownStore((s) => s.shouldShowTimer);
    const playingId = useYouTubeStore((s) => s.room?.playingNow?.id ?? null);
    const roomId = useYouTubeStore((s) => s.room?.id ?? null);
    const roomPassword = useYouTubeStore((s) => s.room?.password);
    const chat = useRoomChat();
    const { now, upcoming } = useRoomLineup();
    const { layout, height, open, hasQr, expanded, position } = useStageLayout();
    const toggleQr = useStageRailStore((s) => s.toggleQr);
    useEffect(() => {
        if (!hasQr) useStageRailStore.setState({ qrExpanded: false });
    }, [hasQr]);
    const race = useCheerRaceStore((s) => s.standings);
    const winner = useCheerRaceStore((s) => s.winner);
    const fight = useCheerRaceStore((s) => s.game) === 'fight';

    const [chatUntil, setChatUntil] = useState(0);
    const [, setTick] = useState(0);

    // A new chat line (not the history loaded on join) opens the panel for a while.
    const lastChatId = chat.at(-1)?.id ?? null;
    const seenChat = useRef<string | null | undefined>(undefined);
    useEffect(() => {
        if (seenChat.current === undefined) {
            seenChat.current = lastChatId;
            return;
        }
        if (lastChatId && lastChatId !== seenChat.current) setChatUntil(Date.now() + CHAT_OPEN_MS);
        seenChat.current = lastChatId;
    }, [lastChatId]);

    useEffect(() => {
        const until = chatUntil - Date.now();
        if (until <= 0) return;
        const timer = setTimeout(() => setTick((n) => n + 1), until + 50);
        return () => clearTimeout(timer);
    }, [chatUntil]);

    const arcade = active && Boolean(playingId);
    const intermission = ended && Boolean(playingId);
    // Portrait (phone held upright): the panel has the space under the video, so it stays open.
    const wantOpen =
        (layout.portrait && Boolean(playingId)) ||
        arcade ||
        intermission ||
        Boolean(winner) ||
        Date.now() < chatUntil;

    useEffect(() => {
        useStageRailStore.getState().setOpen(wantOpen);
    }, [wantOpen]);
    useEffect(() => () => useStageRailStore.getState().setOpen(false), []);

    // Test hook (`?ahk-debug=1`): mark the song as ended (YouTube can't play in test browsers).
    useEffect(() => {
        if (!new URLSearchParams(window.location.search).has('ahk-debug')) return;
        (window as unknown as { __ahkStage?: object }).__ahkStage = {
            endSong: () => useCountdownStore.getState().setShouldShowTimer(true),
        };
    }, []);

    // Short screen on its side (a phone as the big screen): tighter panel, fewer lines.
    const short = !layout.portrait && height < SHORT_SCREEN_PX;
    const lines = chat.slice(short ? -2 : -CHAT_ON_TV);
    // Portrait with no song: a small chat strip under the join screen (which has the QR already).
    const compact = layout.portrait && !playingId;
    const next = upcoming.slice(0, short ? 2 : UP_NEXT);

    return (
        <aside
            className={cn(
                'ahk-stage-rail pointer-events-none absolute left-0 top-0 z-[45] flex flex-col overflow-hidden border-dashed border-foreground/30 bg-card bg-[image:var(--paper-fibre)] text-foreground',
                layout.portrait
                    ? 'ahk-stage-rail--bottom gap-3 border-t-2 px-4 pt-4'
                    : short
                      ? 'gap-2 border-l-2 px-3 py-3'
                      : 'gap-4 border-l-2 px-5 py-6',
                open ? 'ahk-stage-rail--open' : 'ahk-stage-rail--closed',
            )}
            style={{
                left: position((b) => b.rail.x),
                top: layout.rail.y,
                width: position((b) => b.rail.w),
                height: layout.rail.h,
                paddingBottom: layout.portrait
                    ? 'max(1rem, env(safe-area-inset-bottom, 0px))'
                    : undefined,
            }}
            data-qr={hasQr}
            aria-hidden={!open}
            aria-label={t('title')}
        >
            {roomId && hasQr && (
                <PlaybackQr
                    roomId={roomId}
                    password={roomPassword}
                    expanded={expanded}
                    onToggle={toggleQr}
                    maxSize={Math.max(
                        64,
                        Math.min(
                            layout.rail.h - (short ? 85 : 130),
                            layout.rail.w * (expanded ? 0.94 : layout.portrait ? 0.44 : 0.84),
                            layout.rail.h * (expanded ? (arcade ? 0.49 : 0.68) : 0.38),
                        ),
                    )}
                />
            )}

            {(hasQr || arcade) && <TvArcade />}
            {arcade && !expanded && layout.rail.h >= 610 && (now?.singer || next[0]) && (
                <div className="shrink-0 text-base leading-tight">
                    {now?.singer && (
                        <p className="truncate">
                            <b className="text-primary">{t('singingNow')}</b> ·{' '}
                            {now.singer.stageName}
                        </p>
                    )}
                    {next[0] && (
                        <p className="truncate">
                            <b className="text-paper-mustard">{t('upNext')}</b> ·{' '}
                            {next[0].singer?.stageName ?? next[0].video.title}
                        </p>
                    )}
                </div>
            )}
            {!arcade && (
                <>
                    {winner ? (
                        <section
                            role="status"
                            aria-label={fight ? tParty('fightTitle') : tParty('raceTitle')}
                            className="ahk-enter paper-torn bg-paper-mustard px-4 py-3 text-paper-ink"
                        >
                            <p className="flex items-center gap-2 font-display text-xl leading-none">
                                {fight ? (
                                    <Swords className="h-4 w-4" aria-hidden />
                                ) : (
                                    <Flag className="h-4 w-4" aria-hidden />
                                )}
                                {fight ? tParty('fightTitle') : tParty('raceTitle')}
                            </p>
                            <p className="mt-1 text-[min(3.4vh,1.9rem)] font-bold leading-tight">
                                <span className="mr-2">{winner.emoji}</span>
                                <span
                                    className="underline decoration-[0.15em] underline-offset-4"
                                    style={{ textDecorationColor: winner.color }}
                                >
                                    {winner.name}
                                </span>{' '}
                                {fight ? tParty('fightWins') : tParty('raceWins')}
                            </p>
                            {race.length > 1 ? (
                                <ol className="mt-2 space-y-0.5 text-sm text-paper-ink/85">
                                    {race.slice(0, 3).map((r, i) => (
                                        <li key={r.id} className="flex justify-between gap-2">
                                            <span className="truncate">
                                                {['🥇', '🥈', '🥉'][i]} {r.emoji} {r.name}
                                            </span>
                                            <span className="tabular-nums text-paper-ink/70">
                                                {fight
                                                    ? r.progress > 0
                                                        ? `♥ ${Math.round(r.progress * 100)}`
                                                        : 'K.O.'
                                                    : `${Math.round(r.progress * 100)}%`}
                                            </span>
                                        </li>
                                    ))}
                                </ol>
                            ) : null}
                        </section>
                    ) : null}

                    {now?.singer ? (
                        <section className="space-y-1.5">
                            <p className="font-display text-2xl leading-none text-primary">
                                {t('singingNow')}
                            </p>
                            <SingerChip
                                singer={now.singer}
                                size={short ? 'md' : 'lg'}
                                className="max-w-full"
                            />
                            <p
                                className={cn(
                                    'text-sm text-foreground/80',
                                    short ? 'line-clamp-1' : 'line-clamp-2',
                                )}
                            >
                                {now.video.title}
                            </p>
                        </section>
                    ) : null}

                    <section
                        className={cn(
                            'min-h-0 flex-1 overflow-hidden',
                            short ? 'space-y-1' : 'space-y-2',
                            compact && 'hidden',
                        )}
                    >
                        <p className="font-display text-2xl leading-none text-paper-mustard">
                            {t('upNext')}
                        </p>
                        {next.length === 0 ? (
                            <p className="text-base text-muted-foreground">{t('nobodyNext')}</p>
                        ) : (
                            <ol className="space-y-2">
                                {next.map((entry) => (
                                    <li
                                        key={`${entry.video.id}-${entry.position}`}
                                        className="min-w-0 space-y-1"
                                    >
                                        <div className="flex min-w-0 items-center gap-2">
                                            <span className="w-5 shrink-0 text-right font-display text-xl tabular-nums text-muted-foreground">
                                                {entry.position}
                                            </span>
                                            <SingerChip
                                                singer={
                                                    entry.singer ?? {
                                                        ...HOUSE,
                                                        stageName: t('house'),
                                                    }
                                                }
                                                size="md"
                                                className={cn(
                                                    'max-w-full',
                                                    short ? 'px-2.5 text-sm' : 'px-3 text-base',
                                                )}
                                            />
                                        </div>
                                        <p className="truncate pl-7 text-sm text-foreground/80">
                                            {entry.video.title}
                                        </p>
                                    </li>
                                ))}
                            </ol>
                        )}
                        {upcoming.length > next.length ? (
                            <p className="pl-7 text-xs text-muted-foreground">
                                {t('more', { count: upcoming.length - next.length })}
                            </p>
                        ) : null}
                    </section>

                    {compact ? <div className="min-h-0 flex-1" /> : null}

                    {lines.length > 0 ? (
                        <ol className="shrink-0 space-y-1.5" aria-label="Party chat">
                            {lines.map((line) => (
                                <li
                                    key={line.id}
                                    className={cn(
                                        'ahk-enter paper-wobble bg-background/70 leading-snug shadow-[2px_3px_0_rgb(0_0_0_/_0.3)]',
                                        short ? 'px-2.5 py-1.5 text-sm' : 'px-3 py-2 text-base',
                                    )}
                                >
                                    <span className="mr-1" aria-hidden>
                                        {line.emoji}
                                    </span>
                                    <span className="font-semibold" style={{ color: line.color }}>
                                        {line.name}
                                    </span>
                                    <span className="text-muted-foreground">: </span>
                                    <span className="break-words">{line.text}</span>
                                </li>
                            ))}
                        </ol>
                    ) : null}
                </>
            )}
        </aside>
    );
}
