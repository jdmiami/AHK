'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ExternalLink, Loader2, Power, PowerOff, Timer, Users, Wallet } from 'lucide-react';

import { StartupPanel } from './startup-panel';
import { useWebSocketStore } from '@/store/websocketStore';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { env } from '@/env';
import {
    LOW_BALANCE_USD,
    allowedActions,
    formatUptime,
    formatUsd,
    type HostAction,
    type HostStatusResponse,
    RUNPOD_CONSOLE_PODS_URL,
} from '@/lib/host-switch';
import { useScopedI18n } from '@/locales/client';
import { cn } from '@/lib/utils';

const POLL_ACTIVE_MS = 8000;
const POLL_ON_MS = 30000;

export function isHostSwitchEnabled(): boolean {
    const raw = env.NEXT_PUBLIC_HOST_SWITCH?.trim().toLowerCase();
    return raw === '1' || raw === 'true' || raw === 'on' || raw === 'yes';
}

type PanelError = 'wait' | 'wrongPin' | 'failed' | null;

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
    return (
        <div className="flex min-w-0 items-center gap-2 rounded-lg bg-muted/50 px-2.5 py-2">
            <span className="shrink-0 text-muted-foreground" aria-hidden>
                {icon}
            </span>
            <div className="min-w-0">
                <p className="truncate text-[11px] leading-tight text-muted-foreground">{label}</p>
                <p className="truncate text-sm font-semibold tabular-nums text-foreground">
                    {value}
                </p>
            </div>
        </div>
    );
}

/**
 * "The house": status, usage and the on/off switch for the karaoke server.
 * Status is public; turning it on or off needs the house PIN (checked server-side).
 * The local controller and the RunPod watchdog both support automatic shutoff.
 */
export function HostPowerPanel({
    className,
    variant = 'inline',
}: {
    className?: string;
    variant?: 'inline' | 'page' | 'player';
}) {
    const t = useScopedI18n('hostSwitch');
    const [status, setStatus] = useState<HostStatusResponse | null>(null);
    const [pin, setPin] = useState('');
    const [busy, setBusy] = useState<HostAction | null>(null);
    const [error, setError] = useState<PanelError>(null);
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const stateRef = useRef<HostStatusResponse['state'] | null>(null);

    const sequence = useRef(0);
    const [unreachable, setUnreachable] = useState(false);
    const accept = useCallback((next: HostStatusResponse) => {
        sequence.current++;
        stateRef.current = next.state;
        setStatus(next);
        setUnreachable(false);
    }, []);
    const refresh = useCallback(async () => {
        const check = ++sequence.current;
        try {
            const res = await fetch('/api/host', { cache: 'no-store' });
            if (!res.ok) throw new Error('status');
            const next = (await res.json()) as HostStatusResponse;
            if (check === sequence.current) accept(next);
        } catch {
            if (check === sequence.current) setUnreachable(true);
        }
    }, [accept]);

    useEffect(() => {
        if (!isHostSwitchEnabled()) return;
        let cancelled = false;
        const loop = async () => {
            await refresh();
            if (cancelled) return;
            const delay =
                stateRef.current === 'starting'
                    ? 1500
                    : stateRef.current === 'on'
                      ? POLL_ON_MS
                      : POLL_ACTIVE_MS;
            timer.current = setTimeout(loop, delay);
        };
        void loop();
        return () => {
            cancelled = true;
            if (timer.current) clearTimeout(timer.current);
        };
    }, [refresh, status?.state]);
    useEffect(() => {
        if (status?.state !== 'on' || variant === 'page') return;
        const socket = useWebSocketStore.getState();
        if (socket.connectionStatus === 'CLOSED') socket.forceReconnect();
    }, [status?.state, variant]);

    const act = useCallback(
        async (action: HostAction) => {
            setBusy(action);
            setError(null);
            try {
                const res = await fetch('/api/host', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ action, pin }),
                });
                if (res.status === 429) {
                    setError('wait');
                    return;
                }
                if (res.status === 401) {
                    setError('wrongPin');
                    return;
                }
                if (!res.ok) {
                    setError('failed');
                    return;
                }
                const next = (await res.json()) as HostStatusResponse;
                accept(next);
                setPin('');
            } catch {
                setError('failed');
            } finally {
                setBusy(null);
            }
        },
        [pin, accept],
    );

    if (!isHostSwitchEnabled() || status?.state === 'unconfigured')
        return variant === 'page' ? <p>{t('unavailable')}</p> : null;
    if (unreachable)
        return (
            <Button type="button" variant="outline" block onClick={() => void refresh()}>
                {t('retry')}
            </Button>
        );
    if (!status) return variant === 'page' ? <p role="status">{t('checking')}</p> : null;
    if (variant === 'player' && status.state === 'on') return null;
    if (
        status.local &&
        (status.startupPin || status.state === 'missing') &&
        (variant === 'page' || status.state !== 'on')
    ) {
        const panel = (
            <StartupPanel
                status={status}
                page={variant === 'page'}
                className={className}
                refresh={refresh}
                onChange={accept}
            />
        );
        return variant === 'player' ? (
            <div className="absolute inset-0 z-[90] flex items-center justify-center overflow-auto bg-background p-5">
                <div className="my-auto w-full max-w-md">{panel}</div>
            </div>
        ) : (
            panel
        );
    }
    if (variant === 'player') return null;

    const { state, usage, autoOff, readOnly } = status;
    const actions = allowedActions(state, readOnly);
    const isOn = state === 'on';
    const isStarting = state === 'starting';
    const lowBalance = usage.balance != null && usage.balance < LOW_BALANCE_USD;

    const localHint = status.local
        ? state === 'missing'
            ? t('localOffline')
            : readOnly
              ? t('localNoPin')
              : state === 'error'
                ? t('localError')
                : isOn
                  ? t('localOn')
                  : null
        : null;
    const uptime = formatUptime(usage.uptimeSeconds);
    const session = formatUsd(usage.sessionCost);
    const rate = formatUsd(usage.costPerHour);
    const balance = formatUsd(usage.balance);

    return (
        <section
            className={cn(
                'rounded-2xl border border-border/70 bg-card/80 p-4 text-sm shadow-sm',
                isOn && 'border-primary/40 shadow-[var(--ahk-glow-primary)]',
                className,
            )}
            aria-live="polite"
            aria-label={t('panelLabel')}
        >
            <div className="flex items-center gap-3">
                <span
                    className={cn(
                        'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full',
                        isOn
                            ? 'bg-primary/15 text-primary'
                            : isStarting
                              ? 'bg-neon-cyan/15 text-neon-cyan'
                              : 'bg-muted text-muted-foreground',
                    )}
                    aria-hidden
                >
                    {isStarting ? (
                        <Loader2 className="h-5 w-5 animate-spin" />
                    ) : isOn ? (
                        <Power className="h-5 w-5" />
                    ) : (
                        <PowerOff className="h-5 w-5" />
                    )}
                </span>
                <div className="min-w-0 flex-1">
                    <p className="font-semibold text-foreground">
                        {state === 'stopping'
                            ? t('stopping')
                            : isOn
                              ? t('stateOn')
                              : isStarting
                                ? t('stateStarting')
                                : t('stateOff')}
                    </p>
                    <p className="text-xs text-muted-foreground">
                        {localHint ??
                            (state === 'stopping'
                                ? null
                                : isOn
                                  ? t('hintOn')
                                  : isStarting
                                    ? t('hintStarting')
                                    : state === 'missing'
                                      ? t('hintMissing')
                                      : readOnly
                                        ? t('hintOffManual')
                                        : t('hintOff'))}
                    </p>
                </div>
            </div>

            {isOn || isStarting || balance ? (
                <div className="mt-3 grid grid-cols-2 gap-2">
                    {isOn && usage.connectedDevices != null ? (
                        <Stat
                            icon={<Users className="h-4 w-4" />}
                            label={t('statConnected')}
                            value={String(usage.connectedDevices)}
                        />
                    ) : null}
                    {(isOn || isStarting) && uptime ? (
                        <Stat
                            icon={<Timer className="h-4 w-4" />}
                            label={t('statUptime')}
                            value={uptime}
                        />
                    ) : null}
                    {(isOn || isStarting) && session ? (
                        <Stat
                            icon={<Wallet className="h-4 w-4" />}
                            label={rate ? t('statSessionAt', { rate }) : t('statSession')}
                            value={session}
                        />
                    ) : null}
                    {balance ? (
                        <Stat
                            icon={<Wallet className="h-4 w-4" />}
                            label={t('statBalance')}
                            value={balance}
                        />
                    ) : null}
                </div>
            ) : null}

            {lowBalance ? (
                <p className="mt-2 text-xs font-medium text-destructive" role="alert">
                    {t('lowBalance')}
                </p>
            ) : null}

            {state !== 'missing' && (
                <p className="mt-3 text-xs text-muted-foreground">
                    {t('autoOff', { minutes: autoOff.idleMinutes, hours: autoOff.maxHours })}
                    {status.startupPin && isOn && (
                        <span className="mt-1 block">{t('stopHint')}</span>
                    )}
                </p>
            )}

            {/* No RunPod key on the server yet: the app cannot start the pod, so link to the
                RunPod console instead of asking for a PIN that would not work. */}
            {!status.local && readOnly && !isOn && !isStarting && state !== 'missing' ? (
                <Button asChild className="mt-3 h-10 w-full">
                    <a href={RUNPOD_CONSOLE_PODS_URL} target="_blank" rel="noopener noreferrer">
                        <Power className="h-4 w-4" />
                        {t('openRunpod')}
                        <ExternalLink className="h-3.5 w-3.5 opacity-70" aria-hidden />
                    </a>
                </Button>
            ) : null}

            {actions.length > 0 ? (
                <div className="mt-3 flex items-center gap-2">
                    <Input
                        value={pin}
                        onChange={(e) => {
                            setPin(e.target.value);
                            if (error) setError(null);
                        }}
                        type="password"
                        inputMode="numeric"
                        autoComplete="off"
                        placeholder={t('pinPlaceholder')}
                        aria-label={t('pinLabel')}
                        className="h-10 max-w-[9rem]"
                    />
                    {actions.includes('start') ? (
                        <Button
                            type="button"
                            className="h-10 flex-1"
                            disabled={!pin || busy !== null}
                            loading={busy === 'start'}
                            onClick={() => void act('start')}
                        >
                            <Power className="h-4 w-4" />
                            {t('turnOn')}
                        </Button>
                    ) : null}
                    {actions.includes('stop') ? (
                        <Button
                            type="button"
                            variant="outline"
                            className="h-10 flex-1"
                            disabled={!pin || busy !== null}
                            loading={busy === 'stop'}
                            onClick={() => void act('stop')}
                        >
                            <PowerOff className="h-4 w-4" />
                            {t('turnOff')}
                        </Button>
                    ) : null}
                </div>
            ) : null}

            {error ? (
                <p className="mt-2 text-xs text-destructive" role="alert">
                    {error === 'wait'
                        ? t('wait')
                        : error === 'wrongPin'
                          ? t('wrongPin')
                          : t('failed')}
                </p>
            ) : null}
        </section>
    );
}
