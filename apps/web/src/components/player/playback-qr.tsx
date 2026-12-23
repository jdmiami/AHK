'use client';

import { QRCode } from 'react-qrcode-logo';
import { resolveRoomPasswordForShare } from '@vkara/room';
import { generateShareableUrl } from '@/lib/room-share';
import { useCurrentLocale, useScopedI18n } from '@/locales/client';

/** Keep the bitmap sharp even when the TV enlarges it. Padding is included in the size. */
export function PlaybackQr({
    roomId,
    password,
    expanded,
    onToggle,
    maxSize,
}: {
    roomId: string;
    password?: string | null;
    expanded: boolean;
    onToggle: () => void;
    maxSize?: number;
}) {
    const t = useScopedI18n('youtubePage');
    const locale = useCurrentLocale();
    const label = expanded ? t('reduceQr') : t('expandQr');
    return (
        <button
            type="button"
            aria-expanded={expanded}
            aria-label={label + ' · ' + roomId}
            onClick={onToggle}
            style={{ maxWidth: maxSize }}
            title={label}
            className="ahk-playback-qr pointer-events-auto mx-auto block w-full shrink-0 cursor-pointer rounded-lg focus-visible:outline focus-visible:outline-4 focus-visible:outline-primary"
        >
            <QRCode
                value={generateShareableUrl({
                    roomId,
                    password: resolveRoomPasswordForShare(password ?? undefined),
                    locale,
                })}
                size={600}
                quietZone={78}
                ecLevel="M"
                bgColor="#ffffff"
                fgColor="#101010"
            />
            <span className="mt-2 block font-display text-3xl leading-none tracking-widest tabular-nums">
                {roomId}
            </span>
        </button>
    );
}
