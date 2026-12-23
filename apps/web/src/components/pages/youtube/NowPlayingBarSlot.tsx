'use client';

import { forwardRef, type CSSProperties, type ReactNode } from 'react';

import { NOW_PLAYING_BAR_MS, REMOTE_CHROME_Z_INDEX } from '@/lib/remote-chrome';
import { cn } from '@/lib/utils';

interface NowPlayingBarSlotProps {
    open: boolean;
    children: ReactNode;
    className?: string;
}

/** Keep the strip mounted. CSS can reverse the slide without a React render per frame. */
export const NowPlayingBarSlot = forwardRef<HTMLDivElement, NowPlayingBarSlotProps>(
    function NowPlayingBarSlot({ open, children, className }, ref) {
        return (
            <div
                className={cn(
                    'pointer-events-none absolute bottom-full left-0 right-0 overflow-hidden [contain:layout_style_paint]',
                    className,
                )}
                style={{ zIndex: REMOTE_CHROME_Z_INDEX.nowPlayingBar }}
                inert={!open}
            >
                <div
                    ref={ref}
                    aria-hidden={!open}
                    style={
                        {
                            '--bar-slide': NOW_PLAYING_BAR_MS[open ? 'open' : 'close'] + 'ms',
                        } as CSSProperties
                    }
                    className={cn('remote-player-strip', open && 'pointer-events-auto')}
                >
                    {children}
                </div>
            </div>
        );
    },
);
