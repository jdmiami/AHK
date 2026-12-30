import { createHash, timingSafeEqual, randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync, linkSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';

// Keep this outside the app releases and Redis. Only the standby controller reads it.
export function startupPin(directory) {
    const file = join(directory, 'startup.argon2');
    const operator = join(directory, 'operator.sha256');
    let running = false;
    const attempts = [];
    function read(path) {
        try {
            return readFileSync(path, 'utf8').trim();
        } catch (error) {
            if (error.code === 'ENOENT') return null;
            throw error;
        }
    }
    function state() {
        try {
            const saved = read(file);
            if (saved !== null) return saved.startsWith('$argon2id$') ? 'ready' : 'unavailable';
            return /^[a-f0-9]{64}$/.test(read(operator) ?? '') ? 'setup' : 'unavailable';
        } catch {
            return 'unavailable';
        }
    }

    // Link a fully written private file exactly once. Two concurrent requests cannot replace it.
    function save(hash) {
        const temp = file + '.' + randomUUID();
        writeFileSync(temp, hash + '\n', { mode: 0o600, flag: 'wx' });
        try {
            linkSync(temp, file);
        } finally {
            unlinkSync(temp);
        }
    }

    async function authorize({ action, pin, operatorCode }) {
        const setup = action === 'setup';
        if (!setup && action !== 'startWithPin') return 400;
        if (typeof pin !== 'string' || !/^\d{6}$/.test(pin)) return 400;
        const mode = state();
        if (mode === 'unavailable') return 503;
        if ((mode === 'setup') !== setup) return 409;
        if (
            setup &&
            (typeof operatorCode !== 'string' || !operatorCode || operatorCode.length > 80)
        )
            return 400;
        const now = Date.now();
        while (attempts.length && now - attempts[0] >= 60000) attempts.shift();
        // Shared across all frontend instances, including parallel requests.
        if (running || attempts.length >= 6) return 429;
        running = true;
        try {
            attempts.push(now);
            if (setup) {
                const digest = createHash('sha256')
                    .update(operatorCode.trim().replace(/[- ]/g, '').toUpperCase())
                    .digest();
                if (!timingSafeEqual(digest, Buffer.from(read(operator), 'hex'))) return 401;
                save(
                    await Bun.password.hash(pin, {
                        algorithm: 'argon2id',
                        memoryCost: 65536,
                        timeCost: 3,
                    }),
                );
            } else if (!(await Bun.password.verify(pin, read(file)))) return 401;
            attempts.length = 0;
            return 200;
        } catch (error) {
            return error.code === 'EEXIST' ? 409 : 503;
        } finally {
            running = false;
        }
    }
    return { state, authorize };
}
