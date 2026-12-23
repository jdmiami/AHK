'use client';
import { Vinyl } from '@/components/groove/vinyl';

import { useRouter } from 'next/navigation';
import { MonitorPlay, Smartphone } from 'lucide-react';

import { BrandLockup } from '@/components/brand/ahk-mark';
import { HostPowerPanel } from '@/components/host/host-power-panel';
import { LanguageSwitcher } from '@/components/language-switcher';
import { useLayoutModeChange } from '@/hooks/use-layout-mode-change';
import { buildTvPublicPath, type AppLocale } from '@/lib/locale-path';
import { useCurrentLocale, useScopedI18n } from '@/locales/client';
import { cn } from '@/lib/utils';

type ChoiceCardProps = {
    icon: React.ReactNode;
    title: string;
    description: string;
    accent: 'primary' | 'cyan';
    onSelect: () => void;
    /** Position in the entrance cascade. */
    order: number;
};

/** Inline custom property for the staggered `.ahk-enter` cascade. */
const stagger = (i: number) => ({ '--ahk-i': i }) as React.CSSProperties;

function ChoiceCard({ icon, title, description, accent, onSelect, order }: ChoiceCardProps) {
    return (
        <button
            type="button"
            onClick={onSelect}
            style={stagger(order)}
            className={cn(
                'ahk-enter ahk-press paper-sheet paper-wobble group flex w-full items-center gap-4 border-2 border-transparent p-5 text-left',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
                accent === 'primary'
                    ? '[rotate:-0.6deg] hover:border-primary/60'
                    : '[rotate:0.6deg] hover:border-neon-cyan/60',
            )}
        >
            <span
                className={cn(
                    'paper-torn inline-flex h-14 w-14 shrink-0 items-center justify-center text-white transition-transform duration-300 group-hover:scale-110 group-active:scale-95 dark:text-paper-ink',
                    accent === 'primary' ? 'bg-paper-tomato' : 'bg-paper-blue',
                )}
                aria-hidden
            >
                {icon}
            </span>
            <span className="min-w-0">
                <span className="block font-display text-2xl leading-none text-foreground">
                    {title}
                </span>
                <span className="mt-1 block text-sm leading-snug text-muted-foreground">
                    {description}
                </span>
            </span>
        </button>
    );
}

/**
 * First screen on a new device: "Is this the big screen or a phone?"
 * The host's laptop/TV goes to the TV display (creates the room and shows the QR);
 * phones go to the join lobby. The choice is remembered; the mode switch at the bottom
 * of the lobby changes it later.
 */
export function DeviceIntro() {
    const t = useScopedI18n('deviceIntro');
    const router = useRouter();
    const locale = useCurrentLocale() as AppLocale;
    const { changeLayoutMode } = useLayoutModeChange();

    const chooseHost = () => {
        changeLayoutMode('player');
        router.push(buildTvPublicPath(locale));
    };

    const chooseGuest = () => {
        changeLayoutMode('remote');
    };

    return (
        <div className="house-intro relative min-h-dvh-screen overflow-y-auto overflow-x-hidden bg-background">
            <div className="ahk-ambient" aria-hidden />
            <div className="relative z-[1] mx-auto flex w-full max-w-md flex-col px-4 pb-safe-offset pt-safe-offset sm:max-w-lg sm:px-6">
                <div className="mb-6 flex justify-end">
                    <LanguageSwitcher />
                </div>

                <BrandLockup className="mb-5" animated />
                <div className="house-band" aria-hidden>
                    <Vinyl />
                </div>

                <header className="ahk-enter mb-6 space-y-2 text-center" style={stagger(3)}>
                    <h1 className="font-display text-4xl leading-none text-foreground sm:text-5xl">
                        {t('title')}
                    </h1>
                    <p className="text-sm leading-relaxed text-muted-foreground">{t('subtitle')}</p>
                </header>

                {/* House status first: nothing works while the server is off. */}
                <div className="ahk-enter mb-4" style={stagger(4)}>
                    <HostPowerPanel />
                </div>

                <div className="space-y-3">
                    <ChoiceCard
                        icon={<MonitorPlay className="h-7 w-7" />}
                        title={t('hostTitle')}
                        description={t('hostDescription')}
                        accent="primary"
                        onSelect={chooseHost}
                        order={5}
                    />
                    <ChoiceCard
                        icon={<Smartphone className="h-7 w-7" />}
                        title={t('guestTitle')}
                        description={t('guestDescription')}
                        accent="cyan"
                        onSelect={chooseGuest}
                        order={6}
                    />
                </div>

                <p
                    className="ahk-enter mt-6 text-center text-xs text-muted-foreground"
                    style={stagger(7)}
                >
                    {t('footnote')}
                </p>
            </div>
        </div>
    );
}
