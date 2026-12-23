'use client';

import { useRoomLineup } from '@/hooks/use-room-lineup';
import { useScopedI18n } from '@/locales/client';

import { SingerChip } from './singer-chip';

const TV_UP_NEXT = 3;
const HOUSE = { emoji: '🏠', color: '#9CA3AF' };

/** Big screen: who is singing now and the next few in line, readable from the room. */
export function TvSingerBadge({ docked = false }: { docked?: boolean }) {
    const t = useScopedI18n('lineup');
    const { now, upcoming } = useRoomLineup();
    const anySinger = Boolean(now?.singer) || upcoming.some((entry) => entry.singer);
    if (!now || !anySinger) return null;
    const next = upcoming.slice(0, TV_UP_NEXT);

    return (
        <div
            className={
                docked
                    ? 'mt-5 flex w-full min-w-0 flex-col items-center gap-3 overflow-hidden'
                    : 'pointer-events-none absolute bottom-6 right-6 z-20 flex w-[min(36rem,46vw)] flex-col items-end gap-2'
            }
            aria-label={t('title')}
        >
            {now.singer ? (
                <SingerChip
                    singer={now.singer}
                    size={docked ? 'md' : 'lg'}
                    suffix={t('tvSinging')}
                    className="max-w-full -rotate-1 bg-card shadow-[4px_5px_0_rgb(0_0_0_/_0.35)]"
                />
            ) : null}
            {next.length > 0 ? (
                <div className="paper-tape w-full rotate-1 bg-card bg-[image:var(--paper-fibre)] px-5 py-4 text-foreground shadow-[4px_5px_0_rgb(0_0_0_/_0.35)]">
                    <p className="mb-2 font-display text-2xl leading-none text-paper-mustard">
                        {t('upNext')}
                    </p>
                    <ol className="space-y-2">
                        {next.map((entry) => (
                            <li
                                key={`${entry.video.id}-${entry.position}`}
                                className="flex min-w-0 items-center gap-2"
                            >
                                <span className="w-6 shrink-0 text-right font-display text-xl tabular-nums text-muted-foreground">
                                    {entry.position}
                                </span>
                                <SingerChip
                                    singer={entry.singer ?? { ...HOUSE, stageName: t('house') }}
                                    size="md"
                                    className={
                                        docked ? 'min-w-0 max-w-full' : 'shrink-0 px-3 text-base'
                                    }
                                />
                                <span
                                    className={
                                        docked
                                            ? 'sr-only'
                                            : 'min-w-0 truncate text-lg text-foreground/90'
                                    }
                                >
                                    {entry.video.title}
                                </span>
                            </li>
                        ))}
                    </ol>
                    {upcoming.length > next.length ? (
                        <p className="mt-2 text-sm text-muted-foreground">
                            {t('more', { count: upcoming.length - next.length })}
                        </p>
                    ) : null}
                </div>
            ) : null}
        </div>
    );
}
