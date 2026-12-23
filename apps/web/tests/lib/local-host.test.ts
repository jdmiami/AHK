import { afterEach, describe, expect, it, vi } from 'vitest';
import { localHostStatus } from '@/lib/local-host';

const config = { origin: 'https://ahk-api.sourcecoco.com', key: 'a'.repeat(64), hasPin: true };
afterEach(() => {
    vi.unstubAllGlobals();
});
describe('local host', () => {
    it('sends only the requested action and returns only public status', async () => {
        const send = vi
            .fn()
            .mockResolvedValue(
                Response.json({ state: 'on', connections: 2, uptime: 100, secret: config.key }),
            );
        vi.stubGlobal('fetch', send);
        const result = await localHostStatus(config, 'start');
        expect(send).toHaveBeenCalledWith(
            config.origin + '/_ahk/host',
            expect.objectContaining({
                method: 'POST',
                body: '{"action":"start"}',
                redirect: 'error',
                headers: expect.objectContaining({ Authorization: 'Bearer ' + config.key }),
            }),
        );
        expect(result).toMatchObject({
            state: 'on',
            apiReachable: true,
            readOnly: false,
            usage: { connectedDevices: 2, uptimeSeconds: 100 },
        });
        expect(JSON.stringify(result)).not.toContain(config.key);
    });
    it('disables actions when no PIN is set', async () => {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ state: 'off' })));
        expect(await localHostStatus({ ...config, hasPin: false })).toMatchObject({
            readOnly: true,
            state: 'off',
        });
    });
    it('does not send the key to another server or accept invalid keys', async () => {
        const send = vi.fn();
        vi.stubGlobal('fetch', send);
        for (const origin of [null, 'https://old.example.org', 'http://ahk-api.sourcecoco.com']) {
            expect((await localHostStatus({ ...config, origin })).state).toBe('missing');
        }
        await localHostStatus({ ...config, key: '' });
        expect(send).not.toHaveBeenCalled();
    });
    it('distinguishes a missing computer from the server being off', async () => {
        vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
        expect(await localHostStatus(config)).toMatchObject({
            local: true,
            readOnly: true,
            state: 'missing',
        });
    });
});
