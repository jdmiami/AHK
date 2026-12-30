import { notFound } from 'next/navigation';
import { BrandLockup } from '@/components/brand/ahk-mark';
import { Vinyl } from '@/components/groove/vinyl';
import { HostPowerPanel } from '@/components/host/host-power-panel';
import { LanguageSwitcher } from '@/components/language-switcher';
import { isAppLocale } from '@/lib/locale-path';
import { setStaticParamsLocale } from '@/locales/server';

export const metadata = { robots: { index: false, follow: false } };

export default async function ServerPage({ params }: { params: Promise<{ locale: string }> }) {
    const { locale } = await params;
    if (!isAppLocale(locale)) notFound();
    setStaticParamsLocale(locale);
    return (
        <main className="house-intro h-dvh-screen overflow-y-auto bg-background text-foreground">
            <div className="mx-auto w-full max-w-md px-5 pb-safe-offset pt-safe-offset">
                <div className="mb-4 flex justify-end">
                    <LanguageSwitcher />
                </div>
                <BrandLockup animated />
                <div className="house-band" aria-hidden>
                    <Vinyl />
                </div>
                <HostPowerPanel variant="page" className="mb-8" />
            </div>
        </main>
    );
}
