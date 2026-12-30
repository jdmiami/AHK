// The tunnel routes only /_ahk/host here. The API and WebSocket use the configured API port.
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { resolve } from 'node:path';

import { startupPin } from './startup-pin.mjs';

const { AHK_LOCAL_HOST_KEY: key, AHK_POWER_DIR: powerDir, ...childEnv } = process.env;
if (!key || !/^[a-f0-9]{64}$/.test(key)) throw new Error('Missing or invalid AHK_LOCAL_HOST_KEY');
if (!childEnv.CORS_ORIGINS) throw new Error('Set CORS_ORIGINS to the karaoke site');
const expected = Buffer.from('Bearer ' + key);
const apiDir = resolve(import.meta.dir, '../../apps/api');
const apiPort = Number(childEnv.PORT || 8000);
const redisPort = Number(childEnv.REDIS_PORT || 6379);
const idleMinutes = Number(childEnv.AHK_IDLE_STOP_MINUTES || 20);
const maxHours = Number(childEnv.AHK_MAX_SESSION_HOURS || 6);
if (![idleMinutes, maxHours].every((n) => Number.isFinite(n) && n > 0))
    throw new Error('Invalid timers');

const power = powerDir ? startupPin(powerDir) : null;
let session;
let lastState = 'off';

function child(cmd, env) {
    return Bun.spawn(cmd, { env, cwd: apiDir, stdout: 'inherit', stderr: 'inherit' });
}

async function terminate(proc) {
    if (proc.exitCode !== null || proc.signalCode !== null) return;
    proc.kill('SIGTERM');
    const timer = setTimeout(() => proc.kill('SIGKILL'), 6000);
    try {
        await proc.exited;
    } finally {
        clearTimeout(timer);
    }
}

function stop(current, finalState = 'off') {
    if (!current || session !== current) return;
    if (current.stopping) return current.stopping;
    current.stopping = (async () => {
        await Promise.all(current.children.map(terminate));
        lastState = finalState;
        session = undefined;
    })();
    return current.stopping;
}

function start() {
    if (session) return;
    const now = Date.now();
    const current = (session = { children: [], started: now, active: now });
    const password = randomBytes(32).toString('hex');
    try {
        current.children.push(
            child(
                [
                    'redis-server',
                    '--bind',
                    '127.0.0.1',
                    '--port',
                    String(redisPort),
                    '--requirepass',
                    password,
                    '--save',
                    '',
                    '--appendonly',
                    'no',
                ],
                childEnv,
            ),
        );
        current.children.push(
            child([process.execPath, 'src/index.ts'], {
                ...childEnv,
                NODE_ENV: 'production',
                AHK_LOOPBACK: '1',
                PORT: String(apiPort),
                REDIS_HOST: '127.0.0.1',
                REDIS_PORT: String(redisPort),
                REDIS_PASSWORD: password,
            }),
        );
        for (const proc of current.children) {
            proc.exited.then(() => stop(current, 'error'));
        }
    } catch (error) {
        console.error('Could not start karaoke', error.message);
        void stop(current, 'error');
    }
}

async function status() {
    const current = session;
    if (!current) return { state: lastState };
    if (current.stopping) return { state: 'stopping' };
    let health;
    try {
        const res = await fetch('http://127.0.0.1:' + apiPort + '/health', {
            redirect: 'error',
            signal: AbortSignal.timeout(3000),
        });
        if (res.ok) health = await res.json();
    } catch {
        /* API may still be starting */
    }
    if (session !== current || current.stopping) return { state: 'stopping' };
    const now = Date.now();
    const count = health?.runtime?.wsConnections;
    const ready =
        health?.status === 'ok' && health.checks?.redis === 'up' && Number.isInteger(count);
    if (ready) {
        current.healthy = now;
        if (count > 0) current.active = now;
    }
    const stalled = now - (current.healthy ?? current.started) > 60000;
    if (
        stalled ||
        now - current.started >= maxHours * 3600000 ||
        now - current.active >= idleMinutes * 60000
    ) {
        void stop(current, stalled ? 'error' : 'off');
        return { state: 'stopping' };
    }
    return ready
        ? { state: 'on', connections: count, uptime: health.uptime }
        : { state: 'starting' };
}

setInterval(() => {
    if (session) void status();
}, 15000);
const server = Bun.serve({
    hostname: '127.0.0.1',
    port: Number(process.env.AHK_CONTROL_PORT || 8010),
    maxRequestBodySize: 256,
    async fetch(request) {
        if (new URL(request.url).pathname !== '/_ahk/host')
            return new Response(null, { status: 404 });
        const auth = Buffer.from(request.headers.get('authorization') || '');
        if (auth.length !== expected.length || !timingSafeEqual(auth, expected))
            return new Response(null, { status: 401 });
        if (request.method === 'POST') {
            const body = await request.json().catch(() => null);
            const action = body?.action;
            if (power && (action === 'startWithPin' || action === 'setup')) {
                if (session?.stopping) return new Response(null, { status: 409 });
                const result = await power.authorize(body);
                if (result !== 200) return new Response(null, { status: result });
                start();
            } else if (action === 'start' && !power) start();
            else if (action === 'stop') void stop(session);
            else return new Response(null, { status: 400 });
        } else if (request.method !== 'GET') return new Response(null, { status: 405 });
        return Response.json(
            { ...(await status()), startupPin: power?.state(), idleMinutes, maxHours },
            {
                headers: { 'Cache-Control': 'private, no-store' },
            },
        );
    },
});
for (const signal of ['SIGTERM', 'SIGINT'])
    process.once(signal, async () => {
        await server.stop(true);
        await stop(session);
        process.exit(0);
    });
console.log('Karaoke controller ready');
