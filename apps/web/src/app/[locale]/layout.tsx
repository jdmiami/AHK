import '../globals.css';

import { ReactNode, Suspense } from 'react';
import { notFound } from 'next/navigation';
import Script from 'next/script';
import type { Metadata, Viewport } from 'next';
import { Geist_Mono, Gochi_Hand, Nunito } from 'next/font/google';
import { Analytics } from '@vercel/analytics/react';
import { GoogleAnalytics } from '@next/third-parties/google';
import { CloudflareWebAnalytics } from '@/components/analytics/cloudflare-web-analytics';
import Locale from 'intl-locale-textinfo-polyfill';

import { ThemeProvider } from '@/providers/theme-provider';
import { WebSocketProvider } from '@/providers/websocket-provider';
import { I18nProvider } from '@/providers/i18n-provider';
import { ActionFeedbackHost } from '@/components/action-feedback';
import { Toaster } from '@/components/ui/toaster';
import { ExperimentsProviderReconciliation } from '@/components/experiments-provider-reconciliation';
import { ServiceWorkerCleanup } from '@/components/service-worker-cleanup';
import { SentryContextSync } from '@/components/sentry/sentry-context-sync';
import { AppErrorBoundary } from '@/components/sentry/app-error-boundary';
import { JsonLd } from '@/components/seo/json-ld';
import { isAppLocale, type AppLocale } from '@/lib/locale-path';
import { env } from '@/env';
import { buildPageMetadata } from '@/lib/seo/metadata';
import { getI18n, getStaticParams, setStaticParamsLocale } from '@/locales/server';

/** Paper Cutout look: rounded, legible body text and a handwritten display face. */
const paperBody = Nunito({
    variable: '--font-paper-body',
    subsets: ['latin', 'latin-ext'],
});

const paperDisplay = Gochi_Hand({
    variable: '--font-paper-display',
    weight: '400',
    subsets: ['latin'],
});

const geistMono = Geist_Mono({
    variable: '--font-geist-mono',
    subsets: ['latin'],
});

export async function generateMetadata({
    params,
}: {
    params: Promise<{ locale: string }>;
}): Promise<Metadata> {
    const { locale } = await params;
    if (!isAppLocale(locale)) {
        notFound();
    }
    setStaticParamsLocale(locale);
    const t = await getI18n();

    return buildPageMetadata(locale, {
        title: t('seo.title'),
        description: t('seo.description'),
        keywords: t('seo.keywords'),
        siteName: t('seo.siteName'),
        ogImageAlt: t('seo.ogImageAlt'),
    });
}

export const viewport: Viewport = {
    width: 'device-width',
    initialScale: 1,
    viewportFit: 'cover',
    themeColor: [
        { media: '(prefers-color-scheme: light)', color: '#e9dcc3' },
        { media: '(prefers-color-scheme: dark)', color: '#1e2433' },
    ],
};

export function generateStaticParams() {
    return getStaticParams();
}

export default async function RootLayout({
    params,
    children,
}: {
    params: Promise<{ locale: string }>;
    children: ReactNode;
}) {
    const { locale } = await params;
    if (!isAppLocale(locale)) {
        notFound();
    }
    const appLocale: AppLocale = locale;
    setStaticParamsLocale(appLocale);
    const { direction: dir } = new Locale(appLocale).textInfo;
    const t = await getI18n();

    return (
        <html lang={appLocale} dir={dir} suppressHydrationWarning>
            <body
                className={`${paperBody.variable} ${paperDisplay.variable} ${geistMono.variable} antialiased cursor-auto`}
            >
                {/* Guarded API shims for old Smart TV engines (Tizen 6.0 ≈ Chrome 76);
                    no-op on modern browsers. Must run before any app chunk. */}
                <Script src="/tv-polyfills.js" strategy="beforeInteractive" />
                <JsonLd
                    locale={appLocale}
                    title={t('seo.title')}
                    description={t('seo.description')}
                    siteName={t('seo.siteName')}
                />
                <ThemeProvider
                    attribute="class"
                    defaultTheme="dark"
                    enableSystem
                    disableTransitionOnChange
                >
                    <I18nProvider locale={appLocale}>
                        <Suspense fallback={null}>
                            <WebSocketProvider>
                                <SentryContextSync />
                                <ServiceWorkerCleanup />
                                <ExperimentsProviderReconciliation />
                                <AppErrorBoundary>{children}</AppErrorBoundary>
                                <ActionFeedbackHost />
                                <Toaster />
                            </WebSocketProvider>
                        </Suspense>
                    </I18nProvider>
                </ThemeProvider>
                <Analytics />
                {env.NEXT_PUBLIC_GOOGLE_ANALYTICS_ID && (
                    <GoogleAnalytics gaId={env.NEXT_PUBLIC_GOOGLE_ANALYTICS_ID} />
                )}
                <CloudflareWebAnalytics />
            </body>
        </html>
    );
}
