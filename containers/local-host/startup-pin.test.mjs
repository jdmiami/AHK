import { afterEach, beforeEach, expect, test } from 'bun:test';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startupPin } from './startup-pin.mjs';
const setup = { action: 'setup', pin: '038541', operatorCode: 'test-Operator' };
const start = { action: 'startWithPin', pin: setup.pin };
let dir;
beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'house-power-'));
    writeFileSync(
        join(dir, 'operator.sha256'),
        createHash('sha256').update('TESTOPERATOR').digest('hex'),
    );
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));
test('one-time setup requires the operator and a six-digit PIN, preserves zeros and survives restart', async () => {
    const first = startupPin(dir);
    expect(first.state()).toBe('setup');
    expect(await first.authorize(start)).toBe(409);
    expect(await first.authorize({ ...setup, operatorCode: 'not-owner' })).toBe(401);
    expect(await first.authorize({ ...setup, pin: '808' })).toBe(400);
    expect(await first.authorize(setup)).toBe(200);
    const file = join(dir, 'startup.argon2');
    expect(statSync(file).mode & 0o777).toBe(0o600);
    expect(readFileSync(file, 'utf8').startsWith('$argon2id$')).toBe(true);
    const next = startupPin(dir);
    expect(next.state()).toBe('ready');
    expect(await next.authorize({ ...setup, pin: '222222' })).toBe(409);
    expect(await next.authorize({ ...start, pin: '222222' })).toBe(401);
    expect(await next.authorize(start)).toBe(200);
});
test('concurrent setup cannot overwrite the PIN', async () => {
    const results = await Promise.all([
        startupPin(dir).authorize(setup),
        startupPin(dir).authorize({ ...setup, pin: '118821' }),
    ]);
    expect(results.sort()).toEqual([200, 409]);
});
test('failed operator attempts are limited and missing credentials fail closed', async () => {
    const auth = startupPin(dir);
    for (let i = 0; i < 6; i++)
        expect(await auth.authorize({ ...setup, operatorCode: 'wrong' })).toBe(401);
    expect(await auth.authorize(setup)).toBe(429);
    rmSync(join(dir, 'operator.sha256'));
    expect(auth.state()).toBe('unavailable');
    expect(await auth.authorize(setup)).toBe(503);
});
