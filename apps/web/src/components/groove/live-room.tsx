'use client';

import { Clock3, PartyPopper, Settings, SlidersVertical } from 'lucide-react';
import { REACTION_EMOJIS } from '@vkara/room';
import { useRoomLineup } from '@/hooks/use-room-lineup';
import { useUnreadChatCount } from '@/hooks/use-party';
import { useCurrentLocale, useScopedI18n } from '@/locales/client';
import { getDeviceId } from '@/lib/device-id';
import { useWebSocket } from '@/providers/websocket-provider';
import { useYouTubeStore } from '@/store/youtubeStore';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { GrooveHeader, RoomStage } from './room-stage';

import { avatarFor } from './avatars';

export function RoomHeader() {
    const t = useScopedI18n('youtubePage');
    const locale = useCurrentLocale();
    const id = useYouTubeStore((s) => s.room?.id);
    const go = useYouTubeStore((s) => s.setCurrentTab);
    const unread = useUnreadChatCount();
    if (!id) return null;
    return (
        <GrooveHeader id={id} locale={locale}>
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <button type="button" aria-label={t('settings')} className="relative">
                        <Settings aria-hidden />
                        {unread > 0 && (
                            <span className="absolute right-0 top-0 rounded-full bg-red-700 px-1 text-xs font-bold text-white">
                                {unread}
                            </span>
                        )}
                    </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="house-room-menu z-[100] min-w-56">
                    {(
                        [
                            ['settings', Settings, t('settings')],
                            ['controls', SlidersVertical, t('controls')],
                            ['party', PartyPopper, t('party')],
                            ['history', Clock3, t('history')],
                        ] as const
                    ).map(([tab, Icon, label]) => (
                        <DropdownMenuItem
                            key={tab}
                            className="min-h-12 gap-3 text-base"
                            onSelect={() => go(tab)}
                        >
                            <Icon size={20} />
                            {label}
                            {tab === 'party' && unread > 0 ? ' (' + unread + ')' : ''}
                        </DropdownMenuItem>
                    ))}
                </DropdownMenuContent>
            </DropdownMenu>
        </GrooveHeader>
    );
}

export function LiveRoom() {
    const { now, upcoming } = useRoomLineup();
    const t = useScopedI18n('lineup');
    const locale = useCurrentLocale();
    const go = useYouTubeStore((s) => s.setCurrentTab);
    const playing = useYouTubeStore((s) => !!s.room?.isPlaying);
    const { ensureConnectedAndSend, isRoomSessionReady } = useWebSocket();
    const myId = getDeviceId();
    function person(entry: NonNullable<typeof now>) {
        const { singer, video } = entry;
        return {
            id: video.id,
            name: singer?.stageName || t('house'),
            mine: !!myId && myId === singer?.deviceId,
            photo: avatarFor(singer?.emoji),
            color: singer?.color,
        };
    }
    return (
        <div className="groove-viewport">
            <RoomStage
                locale={locale}
                go={go}
                current={
                    now
                        ? {
                              person: person(now),
                              title: now.video.title,
                              artist: now.video.channels[0]?.name || '',
                              playing,
                          }
                        : null
                }
                lineup={upcoming.slice(0, 3).map(person)}
                connected={isRoomSessionReady}
                onCheer={() =>
                    ensureConnectedAndSend({ type: 'sendReaction', emoji: REACTION_EMOJIS[0] })
                }
            />
        </div>
    );
}
