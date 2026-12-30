'use client';

import { useEffect } from 'react';

import { VideoDelay } from '@/components/settings/video-delay';
import { CreatorCredit } from '@/components/creator-credit';
import { DeviceSettingsSection } from '@/components/settings/device-settings-section';
import { RoomSettingsSection } from '@/components/settings/room-settings-section';
import { useEffectiveLayoutMode } from '@/hooks/use-viewport-layout';
import { useRoomSettingsStore } from '@/store/roomSettingsStore';
import { useScopedI18n } from '@/locales/client';

import { RemoteScrollRoot } from './remote-chrome';

export function RoomSettings() {
    const { effectiveLayoutMode } = useEffectiveLayoutMode();
    const isRemoteLayout = effectiveLayoutMode === 'remote';
    const resetState = useRoomSettingsStore((state) => state.resetState);
    const t = useScopedI18n('settingsSections');

    useEffect(() => {
        return () => {
            resetState();
        };
    }, [resetState]);

    return (
        <div className="flex h-full min-h-0 flex-col">
            <RemoteScrollRoot className="house-settings-scroll h-full [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                <div className="house-settings-list space-y-8 px-safe-offset pt-safe-offset">
                    <header className="px-1">
                        <h1 className="font-display text-3xl leading-none">{t('pageTitle')}</h1>
                        <p className="mt-1 text-sm text-muted-foreground">{t('pageDescription')}</p>
                    </header>

                    {!isRemoteLayout && <VideoDelay />}
                    <RoomSettingsSection isRemoteLayout={isRemoteLayout} />
                    <DeviceSettingsSection />
                    <CreatorCredit />
                </div>
            </RemoteScrollRoot>
        </div>
    );
}
