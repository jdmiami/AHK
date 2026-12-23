'use client';

import { LineupCard } from '@/components/singer/lineup-card';
import { SingerCard } from '@/components/singer/singer-card';
import { useMySinger } from '@/hooks/use-singer';
import { useCallback } from 'react';
import { Trash2, MoveUp, Shuffle, ListMusic, Search, ListVideo } from 'lucide-react';

import { useScopedI18n } from '@/locales/client';
import type { YouTubeVideo } from '@vkara/youtube';
import { useYouTubeStore } from '@/store/youtubeStore';
import { usePlayerAction } from '@/hooks/use-player-action';

import { CuratedPlaylistsPanel } from '@/components/curated-playlists/curated-playlists-panel';
import { TooltipButton } from '@/components/tooltip-button';
import { isTikTokProviderActive } from '@/lib/video-provider';
import { useCuratedStore } from '@/store/curatedStore';
import { VideoList, type VideoListActionHelpers } from './VideoList';
import { VideoListActionBar } from './video-list-action-bar';
import { VideoListToolbar } from './video-list-toolbar';
import { VideoListEmptyState } from './video-list-empty-state';

export function VideoQueue() {
    const videos = useYouTubeStore((s) => s.room?.videoQueue);
    const setCurrentTab = useYouTubeStore((s) => s.setCurrentTab);
    const {
        handleRemoveVideoFromQueue,
        handleMoveVideoToTop,
        handleShuffleQueue,
        handleClearQueue,
    } = usePlayerAction();
    const t = useScopedI18n('videoQueue');
    const setImportPlaylistPanelOpen = useCuratedStore((state) => state.setImportPlaylistPanelOpen);
    const hideYoutubeOnlyActions = isTikTokProviderActive();
    const tSinger = useScopedI18n('singer');
    const { canEditSong, isController, rotationOn, singerFor } = useMySinger();

    const renderActions = useCallback(
        (video: YouTubeVideo, { closeMenu }: VideoListActionHelpers) =>
            !canEditSong(video.id) ? (
                <p className="px-1 text-xs text-muted-foreground">
                    {tSinger('notYourSongHint', {
                        name: singerFor(video.singerId)?.stageName ?? tSinger('theHost'),
                    })}
                </p>
            ) : (
                <VideoListActionBar
                    actions={[
                        {
                            id: 'priority',
                            label: t('moveToTop'),
                            buttonText: t('moveToTopShort'),
                            icon: <MoveUp />,
                            tone: 'priority',
                            onClick: () => {
                                closeMenu();
                                handleMoveVideoToTop(video);
                            },
                        },
                        {
                            id: 'remove',
                            label: t('remove'),
                            buttonText: t('remove'),
                            icon: <Trash2 />,
                            tone: 'destructive',
                            onClick: () => {
                                closeMenu();
                                handleRemoveVideoFromQueue(video);
                            },
                        },
                    ]}
                />
            ),
        [t, tSinger, canEditSong, singerFor, handleMoveVideoToTop, handleRemoveVideoFromQueue],
    );

    return (
        <div className="flex h-full min-h-0 flex-col">
            <SingerCard className="mx-page-gutter mb-2 mt-2" />
            <LineupCard className="mx-page-gutter mb-2" />
            <VideoListToolbar
                leading={
                    <>
                        {!hideYoutubeOnlyActions ? (
                            <TooltipButton
                                tooltipContent={t('importPlaylistDescription')}
                                buttonText={t('importPlaylist')}
                                icon={<ListMusic />}
                                onConfirm={() => setImportPlaylistPanelOpen(true)}
                            />
                        ) : null}
                        {(videos?.length || 0) > 2 && (isController || !rotationOn) ? (
                            <TooltipButton
                                tooltipContent={t('shuffle')}
                                buttonText={t('shuffle')}
                                icon={<Shuffle />}
                                onConfirm={handleShuffleQueue}
                            />
                        ) : null}
                    </>
                }
                trailing={
                    (videos?.length || 0) > 0 && (isController || !rotationOn) ? (
                        <TooltipButton
                            tooltipContent={t('clearQueue')}
                            buttonText={t('clearQueue')}
                            icon={<Trash2 />}
                            onConfirm={handleClearQueue}
                            confirmMode
                            confirmContent={t('clearQueueConfirm')}
                            variant="destructive"
                        />
                    ) : null
                }
            />
            <VideoList
                videos={videos || []}
                emptyState={
                    <div className="flex w-full flex-col items-center">
                        <VideoListEmptyState
                            icon={<ListVideo className="h-7 w-7 text-muted-foreground" />}
                            title={t('noVideos')}
                            description={t('noVideosHint')}
                            actions={[
                                {
                                    label: t('searchCta'),
                                    icon: <Search />,
                                    onClick: () => setCurrentTab('search'),
                                },
                            ]}
                            className="flex-none"
                        />
                        {!hideYoutubeOnlyActions ? (
                            <CuratedPlaylistsPanel variant="compact" showHeading />
                        ) : null}
                    </div>
                }
                renderActions={renderActions}
                showPositions
            />
        </div>
    );
}
