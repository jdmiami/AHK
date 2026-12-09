'use client';

import { useState } from 'react';
import { ChevronRight, ExternalLink, Youtube } from 'lucide-react';
import { getVideoThumbnailUrl } from '@vkara/tiktok';
import type { YouTubeVideo } from '@vkara/youtube';

import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { youtubeWatchUrl } from '@/lib/split-embeddable';
import { useScopedI18n } from '@/locales/client';

import { VideoListThumbnail } from './video-list-thumbnail';

/**
 * Search matches the big screen can't play, folded into one row above the results.
 * Tapping it lists them as links that open on YouTube.
 */
export function YoutubeOnlyResults({
    videos,
    className,
}: {
    videos: readonly YouTubeVideo[];
    className?: string;
}) {
    const t = useScopedI18n('videoSearch');
    const [open, setOpen] = useState(false);

    if (videos.length === 0) return null;

    return (
        <>
            <button
                type="button"
                onClick={() => setOpen(true)}
                className={cn(
                    'paper-wobble flex w-full items-center gap-2.5 bg-paper-tomato/15 px-3 py-2.5 text-left text-sm font-bold',
                    'transition-colors hover:bg-paper-tomato/25 active:bg-paper-tomato/30',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    className,
                )}
                aria-haspopup="dialog"
                data-testid="youtube-only-results"
            >
                <Youtube className="h-4 w-4 shrink-0 text-red-500" aria-hidden />
                <span className="min-w-0 flex-1 truncate text-foreground">
                    {t('youtubeOnlyCount', { count: videos.length })}
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
            </button>

            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent
                    className={cn(
                        'bottom-0 top-auto max-h-[88dvh] max-w-lg translate-y-0 gap-0 overflow-y-auto overflow-x-hidden rounded-t-3xl border-x-0 border-b-0 p-0 pb-safe-offset sm:bottom-4 sm:rounded-3xl sm:border',
                        'data-[state=closed]:slide-out-to-top-[100%] data-[state=open]:slide-in-from-top-[100%]',
                    )}
                >
                    {/* min-w-0: a long channel name must truncate, not widen the sheet. */}
                    <div className="min-w-0 space-y-4 px-5 pb-5 pt-6">
                        <div className="space-y-1 pr-8">
                            <DialogTitle className="flex items-center gap-2 text-lg">
                                <Youtube className="h-5 w-5 text-red-500" aria-hidden />
                                {t('youtubeOnlyTitle')}
                            </DialogTitle>
                            <DialogDescription>{t('youtubeOnlyDescription')}</DialogDescription>
                        </div>
                        <ul className="space-y-1">
                            {videos.map((video) => (
                                <li key={video.id}>
                                    <a
                                        href={youtubeWatchUrl(video.id)}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        aria-label={t('youtubeOnlyOpenLabel', {
                                            title: video.title,
                                        })}
                                        className="flex w-full items-center gap-3 rounded-xl p-1.5 text-left hover:bg-accent/50 active:bg-accent/70"
                                    >
                                        <VideoListThumbnail
                                            src={getVideoThumbnailUrl({ video, size: 'list' })}
                                            videoId={video.id}
                                            className="w-24 shrink-0"
                                        />
                                        <span className="min-w-0 flex-1">
                                            <span className="line-clamp-2 text-sm font-medium leading-snug">
                                                {video.title}
                                            </span>
                                            <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                                                {video.channels?.[0]?.name ?? ''}
                                            </span>
                                        </span>
                                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-red-500/15 px-2.5 py-1 text-[11px] font-semibold text-red-600 dark:text-red-400">
                                            {t('youtubeOnlyOpen')}
                                            <ExternalLink className="h-3 w-3" aria-hidden />
                                        </span>
                                    </a>
                                </li>
                            ))}
                        </ul>
                    </div>
                </DialogContent>
            </Dialog>
        </>
    );
}
