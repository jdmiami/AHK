'use client';

import { useState } from 'react';
import { ArrowRight, Loader2, Power, ShieldCheck, WifiOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { buildTvPublicPath, getLocalePublicPath } from '@/lib/locale-path';
import type { HostStatusResponse } from '@/lib/host-switch';
import { useCurrentLocale, useScopedI18n } from '@/locales/client';
import { cn } from '@/lib/utils';

type Props = {
    status: HostStatusResponse;
    page: boolean;
    onChange: (next: HostStatusResponse) => void;
    refresh: () => Promise<void>;
    className?: string;
};

export function StartupPanel({ status, page, onChange, refresh, className }: Props) {
    const t = useScopedI18n('hostSwitch');
    const locale = useCurrentLocale();
    const setup = status.startupPin === 'setup';
    const missing = status.state === 'missing';
    const ready = status.state === 'on';
    const pending = status.state === 'starting' || status.state === 'stopping';
    const disabled = missing || status.startupPin === 'unavailable';
    const [busy, setBusy] = useState(false);
    const [problem, setProblem] = useState<string | null>(null);
    const [saved, setSaved] = useState(false);
    const setupPage = page && setup;
    const ask = !pending && !disabled && !ready;
    const heading = missing
        ? t('unreachable')
        : ready
          ? t('stateOn')
          : pending
            ? status.state === 'starting'
                ? t('stateStarting')
                : t('stopping')
            : setupPage
              ? t('createPin')
              : t('stateOff');
    const hint = missing
        ? t('localOffline')
        : ready
          ? t('localOn')
          : pending
            ? t('pleaseWait')
            : disabled
              ? t('unavailable')
              : setupPage
                ? t('ownerHint')
                : setup
                  ? t('firstHint')
                  : t('startupHint');

    async function submit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (busy) return;
        const form = event.currentTarget;
        const data = new FormData(form);
        const pin = String(data.get('pin') ?? '');
        if (!/^\d{6}$/.test(pin)) return setProblem(t('sixDigits'));
        if (setupPage && pin !== data.get('confirm')) return setProblem(t('mismatch'));
        setBusy(true);
        setProblem(null);
        try {
            const res = await fetch('/api/host', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                cache: 'no-store',
                body: JSON.stringify(
                    setupPage
                        ? {
                              action: 'setup',
                              pin,
                              operatorCode: String(data.get('operatorCode'))
                                  .trim()
                                  .replace(/[- ]/g, ''),
                          }
                        : { action: 'startWithPin', pin },
                ),
            });
            if (res.status === 409) {
                form.reset();
                await refresh();
                return;
            }
            if (!res.ok) {
                setProblem(
                    res.status === 429
                        ? t('wait')
                        : res.status === 401
                          ? setupPage
                              ? t('wrongOperator')
                              : t('wrongPin')
                          : t('failed'),
                );
                return;
            }
            const next = (await res.json()) as HostStatusResponse;
            form.reset();
            if (setupPage) setSaved(true);
            onChange(next);
        } catch {
            setProblem(t('failed'));
        } finally {
            setBusy(false);
        }
    }

    return (
        <section
            className={cn(
                'rounded-3xl border-2 border-foreground bg-card p-5 text-card-foreground shadow-[3px_4px_0_currentColor]',
                className,
            )}
            aria-label={t('panelLabel')}
        >
            <div className="flex items-center gap-3" role="status">
                <div
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground"
                    aria-hidden
                >
                    {pending ? (
                        <Loader2 className="animate-spin" />
                    ) : missing ? (
                        <WifiOff />
                    ) : setupPage ? (
                        <ShieldCheck />
                    ) : (
                        <Power />
                    )}
                </div>
                <div>
                    <h2 className="font-display text-2xl leading-none">{heading}</h2>
                    <p className="mt-1 text-sm leading-snug">{hint}</p>
                </div>
            </div>
            {saved && (
                <p className="mt-4 text-sm font-bold text-primary" role="status">
                    {t('saved')}
                </p>
            )}
            {ask &&
                (setup && !page ? (
                    <Button asChild className="mt-4 h-12 w-full text-base" rounded="full">
                        <a href={locale === 'es' ? '/es/server' : '/server'}>
                            <Power />
                            {t('turnOn')}
                            <ArrowRight />
                        </a>
                    </Button>
                ) : (
                    <form
                        key={setup ? 'create' : 'enter'}
                        className="mt-5 space-y-4"
                        onSubmit={submit}
                        onInput={() => setProblem(null)}
                        autoComplete="off"
                    >
                        {setupPage && (
                            <label className="block text-sm font-bold">
                                {t('operatorCode')}
                                <Input
                                    type="password"
                                    name="operatorCode"
                                    required
                                    maxLength={80}
                                    autoComplete="off"
                                    spellCheck={false}
                                    className="mt-1.5 h-12 rounded-xl text-base"
                                />
                            </label>
                        )}
                        <label className="block text-sm font-bold">
                            {setupPage ? t('newPin') : t('startupPin')}
                            <Input
                                name="pin"
                                type="password"
                                placeholder={t('sixDigits')}
                                required
                                minLength={6}
                                maxLength={6}
                                pattern="[0-9]{6}"
                                inputMode="numeric"
                                autoComplete={setupPage ? 'new-password' : 'off'}
                                className="mt-1.5 h-12 rounded-xl text-lg tracking-[.45em] placeholder:text-base placeholder:tracking-normal"
                            />
                        </label>
                        {setupPage && (
                            <label className="block text-sm font-bold">
                                {t('confirmPin')}
                                <Input
                                    name="confirm"
                                    type="password"
                                    required
                                    minLength={6}
                                    maxLength={6}
                                    pattern="[0-9]{6}"
                                    inputMode="numeric"
                                    autoComplete="new-password"
                                    className="mt-1.5 h-12 rounded-xl text-lg tracking-[.45em]"
                                />
                            </label>
                        )}
                        {problem && (
                            <p className="text-sm font-semibold text-destructive" role="alert">
                                {problem}
                            </p>
                        )}
                        <Button
                            type="submit"
                            loading={busy}
                            className="h-12 w-full text-base"
                            rounded="full"
                        >
                            <Power />
                            {setupPage ? t('saveStart') : t('turnOn')}
                        </Button>
                    </form>
                ))}
            {disabled && (
                <Button className="mt-4 h-11 w-full" rounded="full" onClick={() => void refresh()}>
                    {t('retry')}
                </Button>
            )}
            {page && (
                <div className="mt-4 flex flex-col gap-2">
                    {ready && (
                        <Button asChild className="h-12" rounded="full">
                            <a href={buildTvPublicPath(locale)}>
                                {t('openTv')}
                                <ArrowRight />
                            </a>
                        </Button>
                    )}
                    <a
                        className="p-2 text-center text-sm font-bold underline underline-offset-4"
                        href={getLocalePublicPath(locale)}
                    >
                        {t('back')}
                    </a>
                </div>
            )}
        </section>
    );
}
