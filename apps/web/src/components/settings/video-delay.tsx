'use client';

import { Bluetooth } from 'lucide-react';
import { DELAY_STEP_MS, MAX_DELAY_MS, useVideoDelay } from '@/store/videoDelay';
import { useScopedI18n } from '@/locales/client';

export function VideoDelay({ spatial = false }: { spatial?: boolean }) {
    const t = useScopedI18n('videoDelay');
    const { ms, setMs } = useVideoDelay();
    return (
        <section className="rounded-2xl border border-white/20 bg-[#191932] p-4 text-white">
            <label className="flex flex-col">
                <span className="flex items-center gap-2 text-lg font-bold">
                    <Bluetooth size={21} aria-hidden />
                    {t('title')}
                    <span className="ml-auto rounded-lg bg-[#dafa68] px-2 py-1 text-base tabular-nums text-[#191932]">
                        {ms} ms
                    </span>
                </span>
                <input
                    type="range"
                    aria-label={t('title')}
                    aria-describedby="video-delay-hint"
                    aria-valuetext={ms + ' ms'}
                    min={0}
                    max={MAX_DELAY_MS}
                    step={DELAY_STEP_MS}
                    tabIndex={spatial ? -1 : 0}
                    className="h-12 w-full cursor-pointer touch-pan-y accent-[#dafa68]"
                    value={ms}
                    onChange={(event) => setMs(event.currentTarget.valueAsNumber)}
                />
            </label>
            <p id="video-delay-hint" className="text-sm leading-snug text-white/90">
                {t('hint')}
            </p>
        </section>
    );
}
