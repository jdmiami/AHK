'use client';
import { TvArcade } from '@/components/arcade/tv-arcade';
import { Vinyl } from '@/components/groove/vinyl';

import { QRCode } from 'react-qrcode-logo';
import { motion, useReducedMotion } from 'framer-motion';

import { generateShareableUrl } from '@/lib/room-share';
import { resolveRoomPasswordForShare } from '@vkara/room';
import type { AppLocale } from '@/lib/locale-path';
import { BrandLockup } from '@/components/brand/ahk-mark';
import { useScopedI18n } from '@/locales/client';
import { cn } from '@/lib/utils';
import { TvFocusable } from '@/components/pages/tv/tv-focusable';
import { tvDefaultFocusLeaf } from '@/lib/tv-focus-styles';
import { useFitScale } from '@/hooks/use-fit-scale';

const IDLE_QR_SIZE = 232;
const IDLE_QR_SIZE_LG = 328;
const IDLE_QR_SIZE_COMPACT = 185;
const CORNER_QR_SIZE = 72;
/** Step numbers are cut from different coloured paper. */
const STEP_PAPER = ['bg-paper-tomato', 'bg-paper-blue text-white', 'bg-paper-mustard'] as const;

type TvPlayerQrZoneProps = {
    roomId: string;
    roomPassword?: string | null;
    locale: AppLocale;
    showQR: boolean;
    isIdle: boolean;
    /** Side-by-side “this device” layout: smaller QR, no phone-only steps. */
    compact?: boolean;
    /** Room for sticky mode switch on narrow viewports. */
    reserveFooterSpace?: boolean;
    /** TV / reduced-motion path: static layout without framer layout morph. */
    disableLayoutMorph?: boolean;
    /** Dedicated `/tv` route: always show corner QR (not only lg+). */
    forceCornerVisible?: boolean;
    /** Spatial navigation focus key for idle QR anchor. */
    spatialFocusKey?: string;
    spatialFocusOnMount?: boolean;
    onOpenSettingsAction: () => void;
};

function PlayerQrMark({ shareUrl, size }: { shareUrl: string; size: number }) {
    return (
        <QRCode
            value={shareUrl}
            size={size}
            quietZone={Math.round(size * 0.09)}
            ecLevel="M"
            bgColor="#ffffff"
            fgColor="#0a0a0a"
        />
    );
}

export function TvPlayerQrZone({
    roomId,
    roomPassword,
    locale,
    showQR,
    isIdle,
    compact = false,
    reserveFooterSpace = false,
    disableLayoutMorph = false,
    forceCornerVisible = false,
    spatialFocusKey,
    spatialFocusOnMount = false,
    onOpenSettingsAction: onOpenSettings,
}: TvPlayerQrZoneProps) {
    const t = useScopedI18n('youtubePage');
    const reduceMotion = useReducedMotion();
    const staticLayout = disableLayoutMorph || reduceMotion;
    const fit = useFitScale<HTMLDivElement, HTMLDivElement>([isIdle, compact]);

    const shareUrl = generateShareableUrl({
        roomId,
        password: resolveRoomPasswordForShare(roomPassword ?? undefined),
        locale,
    });

    const layoutTransition = reduceMotion
        ? { duration: 0 }
        : { type: 'spring' as const, stiffness: 260, damping: 30, mass: 0.9 };

    const steps = compact ? [] : [t('tvEmptyStep1'), t('tvEmptyStep2'), t('tvEmptyStep3')];
    const idleTitle = compact ? t('tvEmptyTitleBoth') : t('tvEmptyTitle');
    const idleSubtitle = compact ? t('tvEmptySubtitleBoth') : t('tvEmptySubtitle');

    const Shell = staticLayout ? 'div' : motion.div;
    const ShellButton = staticLayout ? 'button' : motion.button;
    const ShellSpan = staticLayout ? 'span' : motion.span;
    const ShellList = staticLayout ? 'ol' : motion.ol;
    const shellMotionProps = staticLayout
        ? {}
        : { layout: true as const, transition: layoutTransition };

    const qrShell = (
        <Shell
            {...shellMotionProps}
            {...(staticLayout ? {} : { layoutId: 'tv-player-qr-shell' })}
            className={cn(
                'shrink-0',
                isIdle ? 'rounded-3xl bg-white p-3 shadow-xl sm:p-4' : 'rounded-lg',
            )}
        >
            {showQR ? (
                isIdle ? (
                    compact ? (
                        <PlayerQrMark shareUrl={shareUrl} size={IDLE_QR_SIZE_COMPACT} />
                    ) : staticLayout ? (
                        <PlayerQrMark shareUrl={shareUrl} size={IDLE_QR_SIZE_LG} />
                    ) : (
                        <>
                            <div className="lg:hidden">
                                <PlayerQrMark shareUrl={shareUrl} size={IDLE_QR_SIZE} />
                            </div>
                            <div className="hidden lg:block">
                                <PlayerQrMark shareUrl={shareUrl} size={IDLE_QR_SIZE_LG} />
                            </div>
                        </>
                    )
                ) : (
                    <div style={{ width: CORNER_QR_SIZE }}>
                        <PlayerQrMark shareUrl={shareUrl} size={CORNER_QR_SIZE} />
                    </div>
                )
            ) : (
                <div
                    className={cn(
                        'flex items-center justify-center rounded-xl bg-zinc-100 font-mono font-semibold tabular-nums text-zinc-900',
                        isIdle
                            ? compact
                                ? 'h-[var(--tv-qr-idle-box-size-compact)] w-[var(--tv-qr-idle-box-size-compact)] text-5xl'
                                : 'h-[var(--tv-qr-idle-box-size-lg)] w-[var(--tv-qr-idle-box-size-lg)] text-6xl sm:text-7xl'
                            : 'h-[var(--tv-qr-corner-size)] w-[var(--tv-qr-corner-size)] text-2xl',
                    )}
                >
                    {roomId}
                </div>
            )}
        </Shell>
    );

    const roomLabel = isIdle ? (
        <ShellSpan
            {...shellMotionProps}
            {...(staticLayout ? {} : { layoutId: 'tv-player-room-label' })}
            className={cn(
                'rounded-full mt-5 bg-paper-mustard px-5 py-1 text-center font-display tabular-nums text-paper-ink',
                compact ? 'text-3xl' : 'text-4xl sm:text-5xl',
            )}
        >
            {`${t('tvRoomCode')}: ${roomId}`}
        </ShellSpan>
    ) : (
        <Shell
            {...shellMotionProps}
            {...(staticLayout ? {} : { layoutId: 'tv-player-room-label' })}
            className={cn(
                'mt-1 grid grid-cols-4 font-mono text-2xl font-semibold leading-none tabular-nums text-white',
                !staticLayout && 'drop-shadow-sm',
            )}
            style={{ width: CORNER_QR_SIZE }}
        >
            {roomId.split('').map((digit, index) => (
                <span key={`${digit}-${index}`} className="text-center">
                    {digit}
                </span>
            ))}
        </Shell>
    );

    const idleQrAnchor = spatialFocusKey ? (
        <Shell
            {...shellMotionProps}
            {...(staticLayout ? {} : { layoutId: 'tv-player-qr-anchor' })}
            className="group flex flex-col items-center rounded-2xl outline-none"
        >
            {qrShell}
            {roomLabel}
        </Shell>
    ) : (
        <ShellButton
            type="button"
            {...shellMotionProps}
            {...(staticLayout ? {} : { layoutId: 'tv-player-qr-anchor' })}
            onClick={onOpenSettings}
            className="group flex flex-col items-center rounded-2xl outline-none"
            aria-label={t('tvEmptyQrAria')}
        >
            {qrShell}
            {roomLabel}
        </ShellButton>
    );

    if (isIdle) {
        const qrBlock = spatialFocusKey ? (
            <TvFocusable
                focusKey={spatialFocusKey}
                focusOnMount={spatialFocusOnMount}
                accessibilityLabel={t('tvEmptyQrAria')}
                onClickAction={onOpenSettings}
                onEnterPress={onOpenSettings}
                className={({ focused }) => tvDefaultFocusLeaf(focused, 'mt-0 rounded-2xl p-2')}
            >
                {idleQrAnchor}
            </TvFocusable>
        ) : (
            idleQrAnchor
        );

        const textBlock = compact ? (
            <p
                className={cn(
                    'mt-5 max-w-xs text-center text-xs leading-relaxed',
                    'text-muted-foreground',
                )}
            >
                {t('tvIdleBothInvite')}
            </p>
        ) : (
            <ShellList className="mt-5 w-full max-w-md space-y-3 text-left tv-wide-short:mt-2 tv-wide-short:space-y-3 sm:mt-10 sm:space-y-5">
                {steps.map((step, index) => (
                    <li key={step} className="flex items-start gap-3 sm:gap-4">
                        <span
                            className={cn(
                                'rounded-full flex h-9 w-9 shrink-0 items-center justify-center font-display text-xl text-paper-ink',
                                STEP_PAPER[index % STEP_PAPER.length],
                            )}
                        >
                            {index + 1}
                        </span>
                        <span
                            className={cn(
                                'pt-1 text-sm leading-relaxed sm:text-base',
                                'text-foreground/85',
                            )}
                        >
                            {step}
                        </span>
                    </li>
                ))}
            </ShellList>
        );

        // The 2-column layout only makes sense for the non-compact idle mode,
        // where there are steps to display alongside the QR. Compact/both mode
        // keeps a single-column stacked layout.
        const twoColEnabled = !compact;
        const fitted = fit.scale < 1;

        return (
            <div
                ref={fit.boxRef}
                // Too tall for the screen (phone on its side): shrink the whole thing to fit.
                style={fitted ? { alignItems: 'flex-start', overflowY: 'hidden' } : undefined}
                className={cn(
                    'absolute inset-0 z-[5] flex overflow-y-auto overscroll-y-contain bg-background bg-[image:var(--paper-fibre)] px-4 py-safe-offset sm:px-8',
                    // Phone on its side: keep a strip at the bottom for the one-time sound hint.
                    '[@media(max-height:500px)_and_(orientation:landscape)]:pb-12',
                    compact
                        ? 'items-start justify-center lg:items-center lg:px-10 lg:py-10'
                        : 'items-start justify-center pt-4 sm:items-center sm:justify-center sm:py-8',
                    reserveFooterSpace && 'pb-28',
                )}
            >
                {/* CSS-only backdrop: off for reduced motion and on old TV engines (globals.css). */}
                {!reduceMotion ? <div className="ahk-ambient" aria-hidden /> : null}

                <div
                    ref={fit.contentRef}
                    className="relative z-[1] flex w-full justify-center"
                    style={
                        fitted
                            ? {
                                  transform: `translateY(${fit.offset}px) scale(${fit.scale})`,
                                  transformOrigin: 'top center',
                              }
                            : undefined
                    }
                >
                    {/*
                   1-column (default): stacked vertically — title, subtitle, QR, instructions.
                   2-column (tv-wide-short, non-compact only): QR on the left,
                       right column stacks title + instructions on top of each other.
                       The title/subtitle are rendered once to avoid duplicate <h1>.
                */}
                    <Shell
                        {...shellMotionProps}
                        className={cn(
                            'relative z-[1] flex w-full flex-col items-center text-center',
                            twoColEnabled &&
                                'tv-wide-short:flex-row tv-wide-short:items-center tv-wide-short:justify-center tv-wide-short:text-left',
                            compact
                                ? 'max-w-sm py-2 sm:max-w-none lg:py-0'
                                : 'max-w-xl py-2 sm:max-w-4xl sm:py-0',
                        )}
                    >
                        {/* ── 1-col only: title + subtitle above QR ── */}
                        <div
                            className={cn(
                                'flex flex-col items-center gap-2 sm:gap-3',
                                twoColEnabled && 'tv-wide-short:hidden',
                                compact ? 'mb-4 sm:mb-5' : 'mb-5 sm:mb-8',
                            )}
                        >
                            <BrandLockup
                                size={compact ? 'default' : 'tv'}
                                className="mb-1"
                                animated={!reduceMotion}
                            />
                            <h1
                                className={cn(
                                    'text-balance font-display leading-none text-foreground',
                                    compact
                                        ? 'max-w-[20ch] text-3xl sm:text-4xl'
                                        : 'max-w-[22ch] text-4xl sm:max-w-none sm:text-6xl',
                                )}
                            >
                                {idleTitle}
                            </h1>
                            <p
                                className={cn(
                                    'max-w-sm text-pretty leading-relaxed sm:max-w-md',
                                    'text-base text-foreground/85',
                                    compact
                                        ? 'text-sm lg:text-[0.9375rem]'
                                        : 'text-sm sm:text-base lg:text-lg',
                                )}
                            >
                                {idleSubtitle}
                            </p>
                        </div>

                        {/* ── QR block (left in 2-col, center in 1-col) ── */}
                        <div className="flex shrink-0 flex-col items-center justify-center">
                            {qrBlock}
                            {spatialFocusKey && <TvArcade idle />}
                        </div>

                        {/* ── Right column (2-col only): title + instructions stacked ── */}
                        {twoColEnabled ? (
                            <div className="hidden flex-col items-start justify-center border-l-2 border-dashed border-foreground/25 pl-10 tv-wide-short:flex">
                                <div className="mb-4 flex w-full max-w-md items-center justify-between">
                                    <BrandLockup
                                        className="justify-start"
                                        animated={!reduceMotion}
                                    />
                                    <div className="house-band house-tv-band" aria-hidden>
                                        <Vinyl />
                                    </div>
                                </div>
                                <h1
                                    className={cn(
                                        'text-balance font-display leading-none text-foreground',
                                        'mb-5 max-w-md text-4xl sm:text-5xl lg:text-6xl',
                                    )}
                                >
                                    {idleTitle}
                                </h1>
                                <p
                                    className={cn(
                                        'mb-5 max-w-md text-pretty leading-relaxed',
                                        'text-base text-foreground/85',
                                        'text-sm sm:text-base lg:text-lg',
                                    )}
                                >
                                    {idleSubtitle}
                                </p>
                                {textBlock}
                            </div>
                        ) : null}

                        {/* ── Instructions block (1-col only) ── */}
                        {!twoColEnabled ? (
                            <div className="flex flex-col items-center">{textBlock}</div>
                        ) : null}
                    </Shell>
                </div>
            </div>
        );
    }

    return (
        <Shell
            {...shellMotionProps}
            {...(staticLayout ? {} : { layoutId: 'tv-player-qr-anchor' })}
            className={forceCornerVisible ? 'block' : 'hidden lg:block'}
        >
            <div
                className={cn(
                    'player-qr-zone flex flex-col items-center rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-[#e85d3f] focus-visible:ring-offset-2 focus-visible:ring-offset-black/40',
                )}
                onClick={onOpenSettings}
                onKeyDown={(e) => e.key === 'Enter' && onOpenSettings()}
                role="button"
                tabIndex={0}
                aria-label={`${t('tvRoomCode')} ${roomId}. ${t('settings')}`}
            >
                {qrShell}
                {roomLabel}
            </div>
        </Shell>
    );
}
