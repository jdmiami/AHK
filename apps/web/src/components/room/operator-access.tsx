'use client';

import { ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { getDeviceId } from '@/lib/device-id';
import { useScopedI18n } from '@/locales/client';
import { useWebSocket } from '@/providers/websocket-provider';
import { useOperator } from '@/store/operatorStore';
import { useYouTubeStore } from '@/store/youtubeStore';

export function OperatorAccess() {
    const t = useScopedI18n('roomSettings');
    const room = useYouTubeStore((s) => s.room);
    const { active, denied } = useOperator();
    const { ensureConnectedAndSend, isRoomSessionReady } = useWebSocket();
    const me = room?.participants[getDeviceId() ?? ''];
    if (!room?.operatorAccess || !me || me.isAgent || me.isTvConnection) return null;
    const request = (code?: string) =>
        ensureConnectedAndSend({ type: 'operatorAccess', roomId: room.id, code });
    return (
        <details className="rounded-lg border bg-card p-3" open={active || denied || undefined}>
            <summary className="cursor-pointer py-2 text-sm font-semibold">
                <ShieldCheck className="mx-1 inline h-5 w-5" />
                {t('operator')}
            </summary>
            {active ? (
                <div className="space-y-2">
                    <p className="text-sm">{t('operatorHelp')}</p>
                    <Button
                        type="button"
                        variant="outline"
                        disabled={!isRoomSessionReady}
                        onClick={() => request()}
                    >
                        {t('operatorLock')}
                    </Button>
                </div>
            ) : (
                <form
                    className="space-y-2"
                    onSubmit={(e) => {
                        e.preventDefault();
                        const input = e.currentTarget.elements.namedItem(
                            'operatorCode',
                        ) as HTMLInputElement;
                        if (isRoomSessionReady)
                            request(input.value.trim().replace(/[- ]/g, '').toUpperCase());
                        input.value = '';
                    }}
                >
                    <Input
                        name="operatorCode"
                        type="password"
                        autoComplete="off"
                        required
                        maxLength={80}
                        aria-label={t('operatorCode')}
                        placeholder={t('operatorCode')}
                    />
                    {denied && (
                        <p role="alert" className="text-sm text-destructive">
                            {t('operatorDenied')}
                        </p>
                    )}
                    <Button type="submit" disabled={!isRoomSessionReady}>
                        {t('operatorUnlock')}
                    </Button>
                </form>
            )}
        </details>
    );
}
