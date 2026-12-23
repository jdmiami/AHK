'use client';

import { PhoneArcade } from '@/components/arcade/phone-arcade';
import { characters } from '@/components/groove/avatars';
import { LiveRoom, RoomHeader } from '@/components/groove/live-room';
import { PartyPanel } from '@/components/party/party-panel';
import { useProfileSync } from '@/hooks/use-profile-sync';
import { useSingerIdentitySync } from '@/hooks/use-singer';
import dynamic from 'next/dynamic';
import { useEffect } from 'react';

import { TooltipProvider } from '@/components/ui/tooltip';
import { CuratedRemoteOverlays } from '@/components/curated-playlists/curated-remote-overlays';
import { RemotePanelOverlayProvider } from './remote-panel-overlay-root';
import { RemoteShellSkeleton } from './layout-skeletons';
import { RemoteBottomChrome } from './RemoteBottomChrome';
import { RemoteChromeProvider } from './remote-chrome';
import { RemoteTabKeepAlive } from './RemoteTabKeepAlive';
import { RemoteTabPanel } from './RemoteTabPanel';
import { REMOTE_CHROME_DATASET } from '@/lib/remote-chrome';
import { useEffectiveLayoutMode } from '@/hooks/use-viewport-layout';
import { useYouTubeStore } from '@/store/youtubeStore';

const VideoSearch = dynamic(() => import('./VideoSearch').then((mod) => mod.VideoSearch), {
    loading: () => <RemoteShellSkeleton className="min-h-0 flex-1" />,
});

const VideoQueue = dynamic(() => import('./VideoQueue').then((mod) => mod.VideoQueue), {
    loading: () => <RemoteShellSkeleton className="min-h-0 flex-1" />,
});

const VideoHistory = dynamic(() => import('./VideoHistory').then((mod) => mod.VideoHistory), {
    loading: () => <RemoteShellSkeleton className="min-h-0 flex-1" />,
});

const PlayerControlsTabs = dynamic(
    () => import('./PlayerControlsTabs').then((mod) => mod.PlayerControlsTabs),
    { loading: () => <RemoteShellSkeleton className="min-h-0 flex-1" /> },
);

const RoomSettings = dynamic(() => import('./RoomSettings').then((mod) => mod.RoomSettings), {
    loading: () => <RemoteShellSkeleton className="min-h-0 flex-1" />,
});

const RemoteJoinLobby = dynamic(
    () => import('./RemoteJoinLobby').then((mod) => mod.RemoteJoinLobby),
    { loading: () => <RemoteShellSkeleton className="min-h-0 flex-1" /> },
);

export function RemoteShell() {
    const currentTab = useYouTubeStore((state) => state.currentTab);
    const setCurrentTab = useYouTubeStore((state) => state.setCurrentTab);
    const hasPlaying = useYouTubeStore((state) => Boolean(state.room?.playingNow));
    const hasRoom = useYouTubeStore((state) => Boolean(state.room));
    const tvSuppressAutoCreate = useYouTubeStore((state) => state.tvSuppressAutoCreate);
    const { effectiveLayoutMode } = useEffectiveLayoutMode();
    useSingerIdentitySync();
    useProfileSync();
    const phone = hasRoom && effectiveLayoutMode === 'remote';
    const onStage = phone && currentTab === 'room';
    const showNowPlayingBar = hasPlaying && !onStage && currentTab !== 'controls';

    const showJoinLobby =
        !hasRoom &&
        (effectiveLayoutMode === 'remote' ||
            (effectiveLayoutMode === 'both' && tvSuppressAutoCreate));

    useEffect(() => {
        if (currentTab === 'related' || (currentTab === 'room' && !phone && hasRoom)) {
            setCurrentTab('search');
        }
    }, [currentTab, setCurrentTab, phone, hasRoom]);

    // Load the next screens and decode portraits in small idle batches after joining.
    useEffect(() => {
        if (
            !phone ||
            (navigator as Navigator & { connection?: { saveData: boolean } }).connection?.saveData
        )
            return;
        let cancelled = false;
        let idle: number | undefined;
        let timer: number | undefined;
        let index = 0;
        function schedule(task: () => void) {
            if (cancelled) return;
            if (typeof window.requestIdleCallback === 'function') {
                idle = window.requestIdleCallback(task);
            } else {
                timer = window.setTimeout(task, 180);
            }
        }
        async function warmPortraits() {
            if (cancelled || index >= characters.length) return;
            const pair = characters.slice(index, index + 2);
            index += pair.length;
            await Promise.allSettled(
                pair.map(async ([, , src]) => {
                    const image = new Image();
                    image.decoding = 'async';
                    image.fetchPriority = 'low';
                    image.src = src;
                    await image.decode();
                }),
            );
            schedule(warmPortraits);
        }
        schedule(() => {
            void Promise.allSettled([import('./VideoSearch'), import('./VideoQueue')]);
            schedule(() => {
                void import('./RoomSettings').catch(() => {});
                schedule(warmPortraits);
            });
        });
        return () => {
            cancelled = true;
            if (idle !== undefined) window.cancelIdleCallback(idle);
            if (timer !== undefined) window.clearTimeout(timer);
        };
    }, [phone]);

    if (showJoinLobby) {
        return (
            <TooltipProvider delayDuration={400}>
                <div className="flex h-full min-h-0 flex-col">
                    <RemoteJoinLobby allowCreateRoom={effectiveLayoutMode === 'both'} />
                </div>
            </TooltipProvider>
        );
    }

    return (
        <TooltipProvider delayDuration={400}>
            <RemoteChromeProvider
                mode={REMOTE_CHROME_DATASET.modes.full}
                hasPlaying={hasPlaying}
                showNowPlayingBar={showNowPlayingBar}
            >
                <div className={phone ? 'groove groove-live' : 'flex h-full min-h-0 flex-col'}>
                    {phone && <RoomHeader />}
                    {phone && <PhoneArcade />}
                    <RemotePanelOverlayProvider containOverlays>
                        <RemoteTabPanel>
                            {onStage && <LiveRoom />}
                            {!onStage && currentTab !== 'controls' ? (
                                // Keyed by tab so each switch replays a short fade-up.
                                <div
                                    key={currentTab}
                                    data-screen={currentTab}
                                    className="ahk-tab-enter flex min-h-0 flex-1 flex-col overflow-hidden bg-background text-foreground"
                                >
                                    {currentTab === 'search' && <VideoSearch />}
                                    {currentTab === 'queue' && <VideoQueue />}
                                    {currentTab === 'history' && <VideoHistory />}
                                    {currentTab === 'settings' && <RoomSettings />}
                                    {currentTab === 'party' && <PartyPanel />}
                                </div>
                            ) : null}
                            <RemoteTabKeepAlive
                                active={currentTab === 'controls'}
                                keepMounted={hasPlaying || currentTab === 'controls'}
                                className="ahk-tab-enter flex min-h-0 flex-1 flex-col overflow-hidden bg-background text-foreground"
                            >
                                <PlayerControlsTabs />
                            </RemoteTabKeepAlive>
                        </RemoteTabPanel>
                        <CuratedRemoteOverlays />
                    </RemotePanelOverlayProvider>
                    <RemoteBottomChrome
                        phone={phone}
                        onOpenControls={() => setCurrentTab('controls')}
                    />
                </div>
            </RemoteChromeProvider>
        </TooltipProvider>
    );
}
