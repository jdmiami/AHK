'use client';

import type { ReactNode } from 'react';
import { ChevronLeft, Mic, Search, X } from 'lucide-react';

import { cn } from '@/lib/utils';
import { useScopedI18n } from '@/locales/client';

export function SearchHeaderRow({
    children,
    className,
}: {
    children: ReactNode;
    className?: string;
}) {
    return (
        <div
            className={cn(
                'grid min-w-0 grid-cols-1 items-center gap-1.5 px-page-gutter pb-3 pt-safe-offset sm:gap-2',
                className,
            )}
        >
            {children}
        </div>
    );
}

type SearchFieldChromeProps = {
    children: ReactNode;
    className?: string;
    /** Overlay input uses slightly stronger focus ring. */
    variant?: 'bar' | 'overlay';
};

export function SearchFieldChrome({
    children,
    className,
    variant = 'bar',
}: SearchFieldChromeProps) {
    return (
        <div
            className={cn(
                'flex min-h-11 min-w-0 flex-1 items-center gap-1 overflow-hidden rounded-full border border-border/50 pr-1',
                variant === 'overlay'
                    ? 'bg-muted/40 pl-4 shadow-none focus-within:border-ring/60 focus-within:bg-muted/25 focus-within:ring-1 focus-within:ring-ring/40'
                    : 'bg-muted/35',
                className,
            )}
        >
            {children}
        </div>
    );
}

export function SearchFieldTrailing({
    children,
    className,
}: {
    children: ReactNode;
    className?: string;
}) {
    return (
        <div
            className={cn(
                'flex shrink-0 items-center gap-0.5 border-l border-border/40 pl-1',
                className,
            )}
        >
            {children}
        </div>
    );
}

export function SearchHeaderBackButton({
    onClickAction,
    className,
}: {
    onClickAction: () => void;
    className?: string;
}) {
    const t = useScopedI18n('videoSearch');

    return (
        <button
            type="button"
            onClick={onClickAction}
            className={cn(
                'flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-foreground/90 transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                className,
            )}
            aria-label={t('back')}
        >
            <ChevronLeft className="h-7 w-7" strokeWidth={1.75} />
        </button>
    );
}

export function SearchFieldClearButton({
    onClickAction,
    className,
}: {
    onClickAction: () => void;
    className?: string;
}) {
    const t = useScopedI18n('videoSearch');

    return (
        <button
            type="button"
            onClick={onClickAction}
            className={cn(
                'flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                className,
            )}
            aria-label={t('clearSearch')}
        >
            <X className="h-4 w-4 text-muted-foreground" />
        </button>
    );
}

export function SearchVoiceMicButton({
    onClickAction,
    disabled = false,
    className,
}: {
    onClickAction: () => void;
    disabled?: boolean;
    className?: string;
}) {
    const t = useScopedI18n('videoSearch');

    return (
        <button
            type="button"
            onClick={onClickAction}
            disabled={disabled}
            className={cn(
                'flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-foreground/90 transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50',
                className,
            )}
            aria-label={t('voiceSearch')}
        >
            <Mic className="h-5 w-5" strokeWidth={1.75} />
        </button>
    );
}

type SearchFieldModeActionsProps = {
    isVoiceSupported?: boolean;
    onOpenVoiceAction?: () => void;
    voiceDisabled?: boolean;
};

/** Optional mic — shared trailing control inside the search field. */
export function SearchFieldModeActions({
    isVoiceSupported = false,
    onOpenVoiceAction,
    voiceDisabled = false,
}: SearchFieldModeActionsProps) {
    return isVoiceSupported && onOpenVoiceAction ? (
        <SearchFieldTrailing>
            <SearchVoiceMicButton onClickAction={onOpenVoiceAction} disabled={voiceDisabled} />
        </SearchFieldTrailing>
    ) : null;
}

type BrowseSearchHeaderProps = {
    onOpenSearchAction: () => void;
    onOpenVoiceAction?: () => void;
    isVoiceSupported?: boolean;
    className?: string;
};

export function BrowseSearchHeader({
    onOpenSearchAction,
    onOpenVoiceAction,
    isVoiceSupported = false,
    className,
}: BrowseSearchHeaderProps) {
    const t = useScopedI18n('videoSearch');

    return (
        <SearchHeaderRow className={className}>
            <SearchFieldChrome>
                <button
                    type="button"
                    onClick={onOpenSearchAction}
                    className="flex min-w-0 flex-1 items-center gap-3 px-4 text-left transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring active:bg-muted/60"
                    aria-label={t('searchPlaceholder')}
                >
                    <Search className="h-5 w-5 shrink-0 text-muted-foreground" strokeWidth={1.75} />
                    <span className="truncate text-[0.9375rem] text-muted-foreground">
                        {t('searchPlaceholder')}
                    </span>
                </button>
                <SearchFieldModeActions
                    isVoiceSupported={isVoiceSupported}
                    onOpenVoiceAction={onOpenVoiceAction}
                />
            </SearchFieldChrome>
        </SearchHeaderRow>
    );
}

type ResultsSearchHeaderProps = {
    query: string;
    isVoiceSupported?: boolean;
    onBackAction: () => void;
    onOpenSearchAction: () => void;
    onOpenVoiceAction?: () => void;
    onClearQueryAction: () => void;
    className?: string;
};

export function ResultsSearchHeader({
    query,
    isVoiceSupported = false,
    onBackAction,
    onOpenSearchAction,
    onOpenVoiceAction,
    onClearQueryAction,
    className,
}: ResultsSearchHeaderProps) {
    return (
        <SearchHeaderRow className={cn('grid-cols-[2.75rem_minmax(0,1fr)]', className)}>
            <SearchHeaderBackButton onClickAction={onBackAction} />

            <SearchFieldChrome>
                <button
                    type="button"
                    onClick={onOpenSearchAction}
                    className="min-w-0 flex-1 truncate px-4 py-2.5 text-left text-[0.9375rem] focus-visible:outline-none"
                >
                    {query}
                </button>
                <SearchFieldClearButton onClickAction={onClearQueryAction} />
                <SearchFieldModeActions
                    isVoiceSupported={isVoiceSupported}
                    onOpenVoiceAction={onOpenVoiceAction}
                />
            </SearchFieldChrome>
        </SearchHeaderRow>
    );
}
