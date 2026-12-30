import type { HostAction, HostStatusResponse } from './host-switch';

type LocalConfig = { origin: string | null; key: string; hasPin: boolean };

type StartupRequest =
    | { action: 'setup'; pin: string; operatorCode: string }
    | { action: 'startWithPin'; pin: string };

export class StartupError extends Error {
    constructor(readonly status: number) {
        super('Host rejected startup');
    }
}

/** Never fall through to RunPod if the computer or its tunnel goes offline. */
export async function localHostStatus(
    { origin, key, hasPin }: LocalConfig,
    action?: HostAction | StartupRequest,
): Promise<HostStatusResponse> {
    const status: HostStatusResponse = {
        local: true,
        state: 'missing',
        podStatus: null,
        apiReachable: false,
        readOnly: true,
        checkedAt: new Date().toISOString(),
        usage: {
            connectedDevices: null,
            uptimeSeconds: null,
            costPerHour: null,
            sessionCost: null,
            balance: null,
            accountSpendPerHour: null,
        },
        autoOff: { idleMinutes: 20, maxHours: 6 },
    };
    if (!origin || !/^[a-f0-9]{64}$/.test(key)) return status;
    try {
        const url = new URL(origin);
        if (
            url.origin !== origin ||
            (origin !== 'https://ahk-api.sourcecoco.com' && url.hostname !== '127.0.0.1')
        )
            return status;
        const response = await fetch(origin + '/_ahk/host', {
            method: action ? 'POST' : 'GET',
            headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
            body: action
                ? JSON.stringify(typeof action === 'string' ? { action } : action)
                : undefined,
            signal: AbortSignal.timeout(6000),
            cache: 'no-store',
            redirect: 'error',
        });
        if (!response.ok) {
            if (typeof action === 'object' && [400, 401, 409, 429].includes(response.status))
                throw new StartupError(response.status);
            return status;
        }
        const data = await response.json();
        if (!['off', 'starting', 'on', 'stopping', 'error'].includes(data?.state)) return status;
        status.state = data.state;
        status.apiReachable = data.state === 'on';
        if (['setup', 'ready', 'unavailable'].includes(data.startupPin))
            status.startupPin = data.startupPin;
        status.readOnly =
            status.startupPin && (data.state === 'off' || data.state === 'error')
                ? status.startupPin === 'unavailable'
                : !hasPin;
        if (status.apiReachable) {
            if (Number.isFinite(data.connections)) status.usage.connectedDevices = data.connections;
            if (Number.isFinite(data.uptime)) status.usage.uptimeSeconds = data.uptime;
        }
        if (Number.isFinite(data.idleMinutes) && Number.isFinite(data.maxHours)) {
            status.autoOff = { idleMinutes: data.idleMinutes, maxHours: data.maxHours };
        }
    } catch (error) {
        if (error instanceof StartupError) throw error;
        // Sleep, a stopped controller, and a disconnected tunnel all require local attention.
    }
    return status;
}
