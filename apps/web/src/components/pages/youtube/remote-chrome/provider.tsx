'use client';

import {
    createContext,
    useContext,
    useEffect,
    useMemo,
    useRef,
    type ReactNode,
    type RefObject,
} from 'react';

import { REMOTE_CHROME_DATASET } from '@/lib/remote-chrome';

import { useSyncRemoteChromeMeasurements } from './measurements';

type RemoteChromeMode =
    (typeof REMOTE_CHROME_DATASET.modes)[keyof typeof REMOTE_CHROME_DATASET.modes];

type RemoteChromeContextValue = {
    showNowPlayingBar: boolean;
    hasPlaying: boolean;
    navRef: RefObject<HTMLElement | null>;
    panelRef: RefObject<HTMLDivElement | null>;
};

const RemoteChromeContext = createContext<RemoteChromeContextValue | null>(null);

export function useRemoteChromeContext() {
    const context = useContext(RemoteChromeContext);
    if (!context) {
        throw new Error('Remote chrome hooks must be used within RemoteChromeProvider');
    }
    return context;
}

interface RemoteChromeProviderProps {
    mode: RemoteChromeMode;
    hasPlaying: boolean;
    showNowPlayingBar: boolean;
    children: ReactNode;
}

/** Owns remote chrome policy, measurement refs, CSS var sync, and animation lifecycle. */
export function RemoteChromeProvider({
    mode,
    hasPlaying,
    showNowPlayingBar,
    children,
}: RemoteChromeProviderProps) {
    const navRef = useRef<HTMLElement | null>(null);
    const panelRef = useRef<HTMLDivElement | null>(null);
    useEffect(() => {
        const root = document.documentElement;
        root.dataset[REMOTE_CHROME_DATASET.attribute] = mode;
        return () => {
            delete root.dataset[REMOTE_CHROME_DATASET.attribute];
        };
    }, [mode]);

    useSyncRemoteChromeMeasurements(
        { navRef, panelRef },
        {
            reserveContentInset: showNowPlayingBar,
            hasPlaying,
        },
    );

    const value = useMemo<RemoteChromeContextValue>(
        () => ({
            showNowPlayingBar,
            hasPlaying,
            navRef,
            panelRef,
        }),
        [showNowPlayingBar, hasPlaying],
    );

    return <RemoteChromeContext.Provider value={value}>{children}</RemoteChromeContext.Provider>;
}
