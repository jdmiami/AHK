import { createHash, timingSafeEqual } from 'node:crypto';
import type { Room } from '@vkara/room';

// Never put credentials or operator grants in a room snapshot or broadcast.
// Public device IDs, stage names and isTvClient flags are not proof of identity.
export class SingerAccess {
    private screens = new Map<string, { creator: string; key: string }>();
    private operators = new Map<string, { creator: string; device: string; joinedAt: number }>();

    created(room: Room, key?: string) {
        this.screens.delete(room.id);
        if (key) this.screens.set(room.id, { creator: room.creatorId, key });
    }

    lock(socket: string) {
        this.operators.delete(socket);
    }

    unlock(room: Room, device: string, socket: string, code?: string) {
        this.lock(socket);
        const user = room.participants[device];
        const hash = process.env.AHK_OPERATOR_HASH;
        if (
            !code ||
            !hash ||
            !/^[a-f0-9]{64}$/.test(hash) ||
            !user ||
            user.isAgent ||
            user.isTvConnection ||
            !user.connectionIds.includes(socket)
        )
            return false;
        const digest = createHash('sha256').update(code).digest();
        if (!timingSafeEqual(digest, Buffer.from(hash, 'hex'))) return false;
        this.operators.set(socket, { creator: room.creatorId, device, joinedAt: user.joinedAt });
        return true;
    }

    authority(room: Room, device: string, socket: string, key?: string) {
        const grant = this.operators.get(socket);
        if (
            grant &&
            grant.creator === room.creatorId &&
            grant.device === device &&
            grant.joinedAt === room.participants[device]?.joinedAt
        )
            return 'operator';
        const screen = this.screens.get(room.id);
        if (
            room.creatorId === socket ||
            (screen && screen.creator === room.creatorId && screen.key === key)
        )
            return 'tv';
        return null;
    }
}
