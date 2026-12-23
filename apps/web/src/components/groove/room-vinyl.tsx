'use client';
import type { ReactNode } from 'react';
import { useYouTubeStore } from '@/store/youtubeStore';
import { VinylProvider } from './vinyl';

export function RoomVinyl({ children }: { children: ReactNode }) {
    const playing = useYouTubeStore((s) => !s.room?.playingNow || s.room.isPlaying);
    return <VinylProvider playing={playing}>{children}</VinylProvider>;
}
