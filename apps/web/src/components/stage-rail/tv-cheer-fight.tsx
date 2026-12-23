'use client';

import { useArcade } from '@/store/arcade';
import { useWebSocketStore } from '@/store/websocketStore';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactionEvent } from '@vkara/room';

import { useStageLayout } from '@/components/stage-rail/tv-stage-rail';
import { useReactionEvents } from '@/hooks/use-party';
import {
    FIGHT,
    fightStandings,
    stepFight,
    tapFighter,
    type FightPose,
    type Fighter,
} from '@/lib/cheer-fight';
import { cn } from '@/lib/utils';
import { useScopedI18n } from '@/locales/client';
import { finishCheerRound, useCheerGameStore } from '@/store/cheerGameStore';
import { useCheerRaceStore, type RaceStanding } from '@/store/cheerRaceStore';
import { useStageRailStore } from '@/store/stageRailStore';

const BURSTS = ['POW!', 'BAM!', 'WHAM!', 'BOOM!', 'KAPOW!', 'THWACK!'] as const;

const toStanding = (f: Fighter): RaceStanding => ({
    id: f.id,
    name: f.name,
    color: f.color,
    emoji: f.emoji,
    progress: f.hp / FIGHT.maxHp,
    combo: f.combo,
});

type Seg = readonly [number, number, number, number];

/** Stick man poses, drawn facing right in a 60×100 box with the feet at y = 98. */
const POSES: Record<FightPose, { head: readonly [number, number]; lines: readonly Seg[] }> = {
    idle: {
        head: [30, 16],
        lines: [
            [30, 26, 30, 60],
            [30, 34, 40, 42],
            [40, 42, 40, 30],
            [30, 34, 22, 42],
            [22, 42, 30, 32],
            [30, 60, 20, 98],
            [30, 60, 40, 98],
        ],
    },
    walk: {
        head: [31, 16],
        lines: [
            [31, 26, 30, 60],
            [31, 34, 41, 42],
            [41, 42, 41, 30],
            [31, 34, 23, 42],
            [23, 42, 31, 32],
            [30, 60, 23, 98],
            [30, 60, 42, 94],
        ],
    },
    punch: {
        head: [34, 17],
        lines: [
            [33, 27, 29, 60],
            [33, 34, 58, 32],
            [33, 34, 25, 42],
            [25, 42, 32, 32],
            [29, 60, 18, 98],
            [29, 60, 42, 98],
        ],
    },
    kick: {
        head: [20, 20],
        lines: [
            [22, 30, 30, 58],
            [24, 38, 10, 30],
            [24, 38, 38, 32],
            [30, 58, 58, 46],
            [30, 58, 26, 98],
        ],
    },
    hit: {
        head: [20, 20],
        lines: [
            [23, 30, 30, 60],
            [24, 38, 10, 26],
            [24, 38, 14, 52],
            [30, 60, 20, 98],
            [30, 60, 42, 98],
        ],
    },
    ko: {
        head: [10, 88],
        lines: [
            [19, 90, 46, 92],
            [27, 90, 32, 78],
            [27, 91, 20, 98],
            [46, 92, 58, 84],
            [46, 92, 58, 98],
        ],
    },
    win: {
        head: [30, 16],
        lines: [
            [30, 26, 30, 60],
            [30, 34, 15, 26],
            [15, 26, 9, 8],
            [30, 34, 45, 26],
            [45, 26, 51, 8],
            [30, 60, 20, 98],
            [30, 60, 40, 98],
        ],
    },
};

const POSE_NAMES = Object.keys(POSES) as FightPose[];

function StickMan({ color, emoji }: { color: string; emoji: string }) {
    return (
        <svg viewBox="0 0 60 100" className="ahk-fighter__svg" aria-hidden>
            <ellipse className="ahk-fighter__shadow" cx="30" cy="98" rx="18" ry="3" />
            {POSE_NAMES.map((pose) => {
                const { head, lines } = POSES[pose];
                return (
                    <g key={pose} className={`ahk-fighter__pose ahk-fighter__pose--${pose}`}>
                        {lines.map(([x1, y1, x2, y2], i) => (
                            <line
                                key={i}
                                x1={x1}
                                y1={y1}
                                x2={x2}
                                y2={y2}
                                stroke={color}
                                strokeWidth={5}
                                strokeLinecap="round"
                            />
                        ))}
                        <circle
                            cx={head[0]}
                            cy={head[1]}
                            r={10}
                            fill="#fff8e8"
                            stroke={color}
                            strokeWidth={4}
                        />
                        <text
                            x={head[0]}
                            y={head[1] + 4.5}
                            fontSize={12}
                            textAnchor="middle"
                            className={pose === 'ko' ? 'ahk-fighter__face--ko' : undefined}
                        >
                            {emoji}
                        </text>
                    </g>
                );
            })}
        </svg>
    );
}

interface FighterNodes {
    root: HTMLDivElement;
    hp: HTMLElement | null;
    burst: HTMLElement | null;
    pose?: FightPose;
    facing?: number;
    hpShown?: number;
}

/**
 * Cheer fight on the big screen: cheers from phones make each person's stick man attack the
 * nearest opponent on a floor under the video. Same emoji again and again = combo = harder hits
 * (kicks from combo 5). Last one standing wins. Takes turns with the race (TV settings).
 */
export function TvCheerFight() {
    const tLineup = useScopedI18n('lineup');
    const houseName = tLineup('house');
    const houseRef = useRef(houseName);
    houseRef.current = houseName;
    const { layout, raceOn: anyGameOn, game } = useStageLayout('fight');
    const active = game === 'fight';
    const fightOn = anyGameOn && active;
    const activeRef = useRef(active);
    activeRef.current = active;
    const fighters = useRef(new Map<string, Fighter>());
    const nodes = useRef(new Map<string, FighterNodes>());
    const [ids, setIds] = useState<string[]>([]);
    /** Set from the knockout until the next round starts: the floor stays, nothing moves. */
    const finished = useRef(false);
    const layoutRef = useRef(layout);
    layoutRef.current = layout;

    // The TV setting applies whenever no round is on (turns switch at each round's end).
    const choice = useCheerGameStore((s) => s.choice);
    useEffect(() => {
        if (!anyGameOn && choice !== 'turns') useStageRailStore.getState().setGame(choice);
    }, [choice, anyGameOn]);

    const sync = useCallback(() => {
        const next = [...fighters.current.keys()];
        setIds((prev) => (prev.join() === next.join() ? prev : next));
        if (!activeRef.current) return;
        useCheerRaceStore.getState().set({
            game: 'fight',
            standings: fightStandings(fighters.current).map(toStanding),
        });
        useStageRailStore.getState().setRaceOn(fighters.current.size > 0 || finished.current);
    }, []);

    const onCheer = useCallback(
        (reaction: ReactionEvent) => {
            if (useArcade.getState().turn) return;
            if (!activeRef.current || finished.current) return;
            tapFighter(fighters.current, reaction, Date.now(), houseRef.current);
            sync();
        },
        [sync],
    );
    useReactionEvents(onCheer);

    // Animation loop: walk, keep apart, check for the last one standing, draw.
    useEffect(() => {
        let frame = 0;
        let last = performance.now();
        let lastSync = 0;
        const tick = (nowPerf: number) => {
            const dt = Math.min(0.1, (nowPerf - last) / 1000);
            last = nowPerf;
            const before = fighters.current.size;
            const winner =
                finished.current || before === 0
                    ? null
                    : stepFight(fighters.current, dt, Date.now(), houseRef.current);
            if (winner) {
                finished.current = true;
                if (winner.cheerId && useArcade.getState().enabled)
                    useWebSocketStore
                        .getState()
                        .sendMessage({ type: 'arcadeAward', cheerId: winner.cheerId });
                useCheerRaceStore.getState().set({ game: 'fight', winner: toStanding(winner) });
                setTimeout(() => {
                    fighters.current.clear();
                    finished.current = false;
                    useCheerRaceStore.getState().set({ winner: null, standings: [] });
                    sync();
                    finishCheerRound('fight');
                }, FIGHT.winHoldMs);
            }
            const { floor } = layoutRef.current;
            const groundY = floor.y + floor.h * 0.92;
            for (const f of fighters.current.values()) {
                const n = nodes.current.get(f.id);
                if (!n) continue;
                const px = floor.x + f.x * floor.w;
                n.root.style.transform = `translate3d(${px}px, ${groundY}px, 0) translate(-50%, -100%)`;
                if (n.pose !== f.pose) {
                    if (f.pose === 'hit' && n.burst) {
                        n.burst.textContent = BURSTS[Math.floor(Math.random() * BURSTS.length)];
                    } else if (f.pose === 'ko' && n.burst) {
                        n.burst.textContent = 'K.O.!';
                    }
                    n.root.setAttribute('data-pose', f.pose);
                    n.pose = f.pose;
                }
                if (n.facing !== f.facing) {
                    n.root.setAttribute('data-facing', String(f.facing));
                    n.facing = f.facing;
                }
                const hpPct = Math.round((f.hp / FIGHT.maxHp) * 100);
                if (n.hp && n.hpShown !== hpPct) {
                    n.hp.style.width = `${hpPct}%`;
                    n.hp.style.backgroundColor =
                        hpPct > 50 ? '#7fb069' : hpPct > 25 ? '#f4c542' : '#e85d3f';
                    n.hpShown = hpPct;
                }
            }
            if (fighters.current.size !== before || nowPerf - lastSync > 250) {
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

    // Test hook (`?ahk-debug=1`): read the fight state.
    useEffect(() => {
        if (!new URLSearchParams(window.location.search).has('ahk-debug')) return;
        (window as unknown as { __ahkFight?: object }).__ahkFight = {
            fighters: () => [...fighters.current.values()].map((f) => ({ ...f })),
            layout: () => layoutRef.current,
            game: () => useStageRailStore.getState().game,
            winner: () => useCheerRaceStore.getState().winner,
        };
    }, []);

    const { floor } = layout;
    const figH = Math.round(floor.h * 0.64);
    const figW = Math.round(figH * 0.6);
    // Name tags no wider than the room each fighter keeps around itself.
    const labelW = Math.max(figW, Math.round(floor.w * FIGHT.minGap));
    return (
        <div
            className={cn(
                'ahk-race pointer-events-none absolute inset-0 z-[44]',
                fightOn ? 'ahk-race--on' : 'ahk-race--off',
            )}
            aria-hidden
        >
            <div
                className="ahk-fight-floor absolute"
                style={{ left: floor.x, top: floor.y, width: floor.w, height: floor.h }}
            >
                <span className="ahk-fight-floor__vs font-display">VS</span>
            </div>
            {ids.map((id) => {
                const f = fighters.current.get(id);
                if (!f) return null;
                return (
                    <div
                        key={id}
                        ref={(node) => {
                            if (node) {
                                nodes.current.set(id, {
                                    root: node,
                                    hp: node.querySelector<HTMLElement>('.ahk-fighter__hp-fill'),
                                    burst: node.querySelector<HTMLElement>('.ahk-fighter__burst'),
                                });
                            } else {
                                nodes.current.delete(id);
                            }
                        }}
                        className="ahk-fighter absolute left-0 top-0"
                        data-pose="idle"
                        data-facing={f.facing}
                        style={{ width: figW, height: figH }}
                    >
                        <div
                            className="ahk-fighter__label"
                            style={{ width: labelW, marginLeft: -labelW / 2 }}
                        >
                            <span className="ahk-fighter__name" style={{ color: f.color }}>
                                {f.name}
                            </span>
                            <span className="ahk-fighter__hp">
                                <span className="ahk-fighter__hp-fill" />
                            </span>
                        </div>
                        <div className="ahk-fighter__body">
                            <StickMan color={f.color} emoji={f.emoji} />
                        </div>
                        <span className="ahk-fighter__burst font-display" />
                    </div>
                );
            })}
        </div>
    );
}
