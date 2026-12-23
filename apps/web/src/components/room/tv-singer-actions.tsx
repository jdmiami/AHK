'use client';

import { useState, type RefObject } from 'react';
import { singerStanding, type Participant, type RawClientMessage } from '@vkara/room';
import { Coffee, LogOut, SkipForward, Undo2, UserMinus, ListMinus } from 'lucide-react';
import { TvFocusable } from '@/components/pages/tv/tv-focusable';
import { useScopedI18n } from '@/locales/client';
import { seedTvFocus, TV_FOCUS_KEYS } from '@/lib/tv-spatial-nav';
import { cn } from '@/lib/utils';
import { useWebSocket } from '@/providers/websocket-provider';
import { useYouTubeStore } from '@/store/youtubeStore';

type Action = Extract<RawClientMessage, { type: 'manageSinger' }>['action'];
export const singerFocusKey = (id: string, action: string) => `TV_SINGER_${id}_${action}`;

export function TvSingerActions({
    participant,
    spatial,
    scrollContainerRef,
}: {
    participant: Participant;
    spatial: boolean;
    scrollContainerRef?: RefObject<HTMLDivElement | null>;
}) {
    const room = useYouTubeStore((s) => s.room);
    const t = useScopedI18n('roomSettings');
    const ts = useScopedI18n('singer');
    const { ensureConnectedAndSend, isRoomSessionReady } = useWebSocket();
    const [confirming, setConfirming] = useState<'remove' | 'logout' | 'removeNext' | null>(null);
    const [confirmedId, setConfirmedId] = useState<string>();
    if (!room) return null;

    const { deviceId, displayName: name, joinedAt } = participant;
    const paused = room.singers?.[deviceId]?.paused;
    const online = participant.connectionIds.length > 0;
    const standing = singerStanding(room, deviceId);
    const next = room.videoQueue.find((v) => v.singerId === deviceId);
    const status = paused
        ? ts('statusPaused', { count: standing.queuedCount })
        : standing.position
          ? t('nextTurn', { position: standing.position })
          : t('noTurn');

    const send = (action: Action) => {
        if (!isRoomSessionReady) return;
        if (action === 'removeNext' && spatial) seedTvFocus(singerFocusKey(deviceId, 'pause'));
        if ((action === 'logout' || action === 'remove') && spatial)
            seedTvFocus(TV_FOCUS_KEYS.settingsParticipants);
        ensureConnectedAndSend({
            type: 'manageSinger',
            action,
            roomId: room.id,
            targetDeviceId: deviceId,
            targetJoinedAt: joinedAt,
            nextVideoId:
                action === 'skip' ? next?.id : action === 'removeNext' ? confirmedId : undefined,
        });
        setConfirming(null);
    };
    function toggleConfirmation(value: 'remove' | 'logout' | 'removeNext' | null) {
        setConfirmedId(next?.id);
        setConfirming(value);
        if (spatial)
            seedTvFocus(singerFocusKey(deviceId, value ? 'cancel' : (confirming ?? 'pause')));
    }
    function control(
        key: string,
        label: string,
        onClick: () => void,
        Icon: typeof Coffee | null,
        disabled = false,
        danger = false,
    ) {
        const inactive = disabled || !isRoomSessionReady;
        const button = (focused: boolean) => (
            <button
                type="button"
                aria-label={label + ' · ' + name}
                disabled={inactive}
                onClick={onClick}
                tabIndex={spatial ? -1 : undefined}
                className={cn(
                    'flex min-h-11 w-full items-center justify-center rounded-lg border px-2 py-2 text-sm font-semibold leading-tight disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-primary',
                    focused
                        ? 'border-white bg-[#d0472d] text-white ring-2 ring-white'
                        : spatial
                          ? 'border-white/20 bg-white/10 text-white hover:bg-white/20'
                          : 'bg-background hover:bg-muted',
                    danger && !focused && (spatial ? 'text-red-200' : 'text-destructive'),
                )}
            >
                {Icon && <Icon aria-hidden className="mr-1.5 h-4 w-4 shrink-0" />}
                {label}
            </button>
        );
        return spatial ? (
            <TvFocusable
                focusKey={singerFocusKey(deviceId, key)}
                disabled={inactive}
                scrollIntoViewOnFocus
                scrollContainerRef={scrollContainerRef}
                suppressFocusChrome
                accessibilityLabel={label + ' · ' + name}
                onEnterPress={() => {
                    if (!inactive) onClick();
                }}
            >
                {({ focused }) => button(focused)}
            </TvFocusable>
        ) : (
            button(false)
        );
    }
    return (
        <div
            className="w-full space-y-2"
            role="group"
            aria-label={t('participantActionsFor', { name })}
        >
            {confirming &&
            (confirming === 'removeNext'
                ? next && next.id === confirmedId
                : online || confirming === 'remove') ? (
                <>
                    <p className="text-sm leading-snug" role="alert">
                        {confirming === 'removeNext'
                            ? t('confirmRemoveNext', { title: next?.title ?? '' })
                            : t(
                                  confirming === 'logout'
                                      ? 'confirmSingerLogout'
                                      : 'confirmSingerRemove',
                                  { name },
                              )}
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                        {control('cancel', t('cancel'), () => toggleConfirmation(null), null)}
                        {control(
                            'confirm',
                            t(
                                confirming === 'logout'
                                    ? 'singerLogout'
                                    : confirming === 'removeNext'
                                      ? 'removeNext'
                                      : 'removeSinger',
                            ),
                            () => send(confirming),
                            confirming === 'logout'
                                ? LogOut
                                : confirming === 'removeNext'
                                  ? ListMinus
                                  : UserMinus,
                            false,
                            true,
                        )}
                    </div>
                </>
            ) : (
                <>
                    <p
                        className={cn(
                            'text-sm',
                            spatial ? 'text-zinc-200' : 'text-muted-foreground',
                        )}
                        aria-live="polite"
                    >
                        {standing.isSinging && ts('statusSinging') + ' · '}
                        {status}
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                        {control(
                            'pause',
                            paused ? t('resumeSinger') : ts('sitOut'),
                            () => send(paused ? 'resume' : 'sitOut'),
                            paused ? Undo2 : Coffee,
                        )}
                        {control(
                            'skip',
                            t('skipSinger'),
                            () => send('skip'),
                            SkipForward,
                            !!paused || !next,
                        )}
                    </div>
                    {next &&
                        !paused &&
                        control(
                            'removeNext',
                            t('removeNext'),
                            () => toggleConfirmation('removeNext'),
                            ListMinus,
                        )}
                    <div className="grid grid-cols-2 gap-2">
                        {control(
                            'remove',
                            t('removeSinger'),
                            () => toggleConfirmation('remove'),
                            UserMinus,
                            false,
                            true,
                        )}
                        {online &&
                            control(
                                'logout',
                                t('singerLogout'),
                                () => toggleConfirmation('logout'),
                                LogOut,
                                false,
                                true,
                            )}
                    </div>
                </>
            )}
        </div>
    );
}
