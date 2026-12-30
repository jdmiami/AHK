import { NextResponse } from 'next/server';

import { localHostStatus, StartupError } from '@/lib/local-host';
import { env } from '@/env';
import {
    BALANCE_QUERY,
    DEFAULT_IDLE_STOP_MINUTES,
    DEFAULT_MAX_SESSION_HOURS,
    RUNPOD_GRAPHQL_URL,
    isHostAction,
    isPinValid,
    mapHostState,
    parseHealth,
    parsePositiveNumber,
    runpodPodActionUrl,
    runpodPodUrl,
    sessionCostUsd,
    type HostStatusResponse,
    type PodStatus,
} from '@/lib/host-switch';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const HEALTH_TIMEOUT_MS = 3000;
const RUNPOD_TIMEOUT_MS = 8000;
const WRONG_PIN_DELAY_MS = 600;

// Limit parallel PIN guesses on each warm Vercel instance. The host key never goes to the browser.
const pinFailures = new Map<string, { count: number; until: number }>();
function checkPin(request: Request, pin: unknown, expected: string): number {
    const ip = request.headers.get('x-real-ip') || 'local';
    const now = Date.now();
    const recent = pinFailures.get(ip);
    const attempts = recent && recent.until > now ? recent : { count: 0, until: now + 60000 };
    if (attempts.count >= 6) return 429;
    if (isPinValid(pin, expected)) {
        pinFailures.delete(ip);
        return 200;
    }
    if (pinFailures.size >= 4096) pinFailures.delete(pinFailures.keys().next().value!);
    attempts.count++;
    pinFailures.set(ip, attempts);
    return 401;
}

function runpodConfig(): { apiKey: string; podId: string } | null {
    const apiKey = env.RUNPOD_API_KEY?.trim();
    const podId = env.RUNPOD_POD_ID?.trim();
    if (!apiKey || !podId) return null;
    return { apiKey, podId };
}

function apiBase(): string | null {
    const base = env.NEXT_PUBLIC_API_URL?.trim();
    if (!base || base.startsWith('/')) return null;
    return base.replace(/\/$/, '');
}

function localConfig() {
    const key = process.env.AHK_LOCAL_HOST_KEY;
    return key === undefined ? null : { origin: apiBase(), key, hasPin: Boolean(env.AHK_HOST_PIN) };
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs: number) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        return await fetch(url, { ...init, signal: controller.signal, cache: 'no-store' });
    } finally {
        clearTimeout(timer);
    }
}

type PodRead = { status: PodStatus | null; costPerHour: number | null; uptime: number | null };

async function readPod(apiKey: string, podId: string): Promise<PodRead> {
    const res = await fetchWithTimeout(
        runpodPodUrl(podId),
        { headers: { Authorization: `Bearer ${apiKey}` } },
        RUNPOD_TIMEOUT_MS,
    );
    if (!res.ok) return { status: null, costPerHour: null, uptime: null };
    const body = (await res.json()) as {
        status?: string;
        cost?: number;
        runtime?: { uptime?: number } | null;
    };
    return {
        status: (body.status as PodStatus | undefined) ?? null,
        costPerHour: typeof body.cost === 'number' ? body.cost : null,
        uptime: typeof body.runtime?.uptime === 'number' ? body.runtime.uptime : null,
    };
}

async function readBalance(
    apiKey: string,
): Promise<{ balance: number | null; spend: number | null }> {
    try {
        const res = await fetchWithTimeout(
            RUNPOD_GRAPHQL_URL,
            {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${apiKey}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ query: BALANCE_QUERY }),
            },
            RUNPOD_TIMEOUT_MS,
        );
        if (!res.ok) return { balance: null, spend: null };
        const body = (await res.json()) as {
            data?: { myself?: { clientBalance?: number; currentSpendPerHr?: number } };
        };
        const me = body.data?.myself;
        return {
            balance: typeof me?.clientBalance === 'number' ? me.clientBalance : null,
            spend: typeof me?.currentSpendPerHr === 'number' ? me.currentSpendPerHr : null,
        };
    } catch {
        return { balance: null, spend: null };
    }
}

async function probeApi(): Promise<{
    ok: boolean;
    connections: number | null;
    uptime: number | null;
}> {
    const base = apiBase();
    if (!base) return { ok: false, connections: null, uptime: null };
    try {
        const res = await fetchWithTimeout(`${base}/health`, { method: 'GET' }, HEALTH_TIMEOUT_MS);
        if (!res.ok) return { ok: false, connections: null, uptime: null };
        const parsed = parseHealth(await res.json().catch(() => null));
        return { ok: true, ...parsed };
    } catch {
        return { ok: false, connections: null, uptime: null };
    }
}

async function buildStatus(): Promise<HostStatusResponse> {
    const config = runpodConfig();
    const autoOff = {
        idleMinutes: parsePositiveNumber(env.AHK_IDLE_STOP_MINUTES, DEFAULT_IDLE_STOP_MINUTES),
        maxHours: parsePositiveNumber(env.AHK_MAX_SESSION_HOURS, DEFAULT_MAX_SESSION_HOURS),
    };
    const checkedAt = new Date().toISOString();

    if (!config && !apiBase()) {
        return {
            state: 'unconfigured',
            podStatus: null,
            apiReachable: false,
            readOnly: true,
            usage: {
                connectedDevices: null,
                uptimeSeconds: null,
                costPerHour: null,
                sessionCost: null,
                balance: null,
                accountSpendPerHour: null,
            },
            autoOff,
            checkedAt,
        };
    }

    const [pod, health, money] = await Promise.all([
        config
            ? readPod(config.apiKey, config.podId).catch(
                  (): PodRead => ({ status: null, costPerHour: null, uptime: null }),
              )
            : Promise.resolve<PodRead>({ status: null, costPerHour: null, uptime: null }),
        probeApi(),
        config ? readBalance(config.apiKey) : Promise.resolve({ balance: null, spend: null }),
    ]);

    const uptimeSeconds = pod.uptime ?? health.uptime;
    return {
        state: mapHostState(pod.status, health.ok),
        podStatus: pod.status,
        apiReachable: health.ok,
        readOnly: !config,
        usage: {
            connectedDevices: health.ok ? health.connections : null,
            uptimeSeconds: health.ok || pod.status === 'RUNNING' ? uptimeSeconds : null,
            costPerHour: pod.costPerHour,
            sessionCost: sessionCostUsd(health.ok ? uptimeSeconds : null, pod.costPerHour),
            balance: money.balance,
            accountSpendPerHour: money.spend,
        },
        autoOff,
        checkedAt,
    };
}

/** Public, read-only: is the house on, and what is it costing? */
export async function GET() {
    const local = localConfig();
    const status = local ? await localHostStatus(local) : await buildStatus();
    return NextResponse.json(status, { headers: { 'Cache-Control': 'no-store' } });
}

/** PIN-gated: start or stop the karaoke server. */
export async function POST(request: Request) {
    const config = runpodConfig();
    const local = localConfig();
    if (!config && !local) {
        return NextResponse.json({ error: 'unconfigured' }, { status: 503 });
    }

    if (
        !request.headers.get('content-type')?.toLowerCase().startsWith('application/json') ||
        Number(request.headers.get('content-length')) > 1024
    ) {
        return NextResponse.json({ error: 'invalidBody' }, { status: 400 });
    }
    let body: { action?: unknown; pin?: unknown; operatorCode?: unknown } = {};
    try {
        body = (await request.json()) as typeof body;
    } catch {
        return NextResponse.json({ error: 'invalidBody' }, { status: 400 });
    }

    // Use distinct verbs so an older controller can never accept an unchecked PIN.
    if (local && (body?.action === 'setup' || body?.action === 'startWithPin')) {
        const { action, pin, operatorCode } = body;
        if (
            typeof pin !== 'string' ||
            !/^\d{6}$/.test(pin) ||
            (action === 'setup' &&
                (typeof operatorCode !== 'string' || !/^[a-zA-Z0-9 -]{1,80}$/.test(operatorCode)))
        ) {
            return NextResponse.json({ error: 'invalidBody' }, { status: 400 });
        }
        try {
            const status = await localHostStatus(
                local,
                action === 'setup' && typeof operatorCode === 'string'
                    ? { action: 'setup', pin, operatorCode }
                    : { action: 'startWithPin', pin },
            );
            if (status.state === 'missing')
                return NextResponse.json({ error: 'offline' }, { status: 503 });
            return NextResponse.json(status, { headers: { 'Cache-Control': 'no-store' } });
        } catch (error) {
            const status = error instanceof StartupError ? error.status : 503;
            if (status === 401)
                await new Promise((resolve) => setTimeout(resolve, WRONG_PIN_DELAY_MS));
            return NextResponse.json(
                {
                    error:
                        status === 429
                            ? 'wait'
                            : status === 409
                              ? 'changed'
                              : status === 401
                                ? 'wrongPin'
                                : 'failed',
                },
                { status },
            );
        }
    }
    if (!env.AHK_HOST_PIN) return NextResponse.json({ error: 'unconfigured' }, { status: 503 });
    if (!isHostAction(body?.action)) {
        return NextResponse.json({ error: 'invalidAction' }, { status: 400 });
    }

    const pinStatus = checkPin(request, body.pin, env.AHK_HOST_PIN);
    if (pinStatus === 429) return NextResponse.json({ error: 'wait' }, { status: 429 });
    if (pinStatus === 401) {
        await new Promise((resolve) => setTimeout(resolve, WRONG_PIN_DELAY_MS));
        return NextResponse.json({ error: 'wrongPin' }, { status: 401 });
    }

    if (local) {
        const status = await localHostStatus(local, body.action);
        if (status.state === 'missing') {
            return NextResponse.json({ error: 'offline' }, { status: 503 });
        }
        return NextResponse.json(status, { headers: { 'Cache-Control': 'no-store' } });
    }
    if (!config) return NextResponse.json({ error: 'unconfigured' }, { status: 503 });
    const res = await fetchWithTimeout(
        runpodPodActionUrl(config.podId),
        {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${config.apiKey}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ action: body.action }),
        },
        RUNPOD_TIMEOUT_MS,
    ).catch(() => null);

    // 409 = action not valid for the current state (e.g. start on a RUNNING pod); report status instead.
    if (!res || (!res.ok && res.status !== 409)) {
        return NextResponse.json(
            { error: 'runpodFailed', status: res?.status ?? 0 },
            { status: 502 },
        );
    }

    const status = await buildStatus();
    return NextResponse.json(status, { headers: { 'Cache-Control': 'no-store' } });
}
