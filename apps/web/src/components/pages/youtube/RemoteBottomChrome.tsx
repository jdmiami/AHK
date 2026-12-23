'use client';

import { GrooveNav } from '@/components/groove/room-stage';
import { useCurrentLocale } from '@/locales/client';
import { useYouTubeStore } from '@/store/youtubeStore';
import { MobileBottomNav } from './MobileBottomNav';
import { NowPlayingBar } from './NowPlayingBar';
import { NowPlayingBarSlot } from './NowPlayingBarSlot';
import { useRemoteChromeContext } from './remote-chrome';

interface RemoteBottomChromeProps {
    onOpenControls: () => void;
    phone?: boolean;
}

/** Bottom nav + floating now-playing bar. Layout vars synced by {@link RemoteChromeProvider}. */
export function RemoteBottomChrome({ onOpenControls, phone }: RemoteBottomChromeProps) {
    const locale = useCurrentLocale();
    const tab = useYouTubeStore((s) => s.currentTab);
    const go = useYouTubeStore((s) => s.setCurrentTab);
    const { hasPlaying, showNowPlayingBar, navRef, panelRef } = useRemoteChromeContext();

    return (
        <div className="relative mt-auto shrink-0">
            {phone ? (
                <GrooveNav active={tab} navRef={navRef} go={go} locale={locale} />
            ) : (
                <MobileBottomNav ref={navRef} />
            )}
            {hasPlaying ? (
                <NowPlayingBarSlot ref={panelRef} open={showNowPlayingBar}>
                    <NowPlayingBar className="text-foreground" onOpenControls={onOpenControls} />
                </NowPlayingBarSlot>
            ) : null}
        </div>
    );
}
