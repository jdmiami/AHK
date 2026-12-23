import { ensureSinger, ErrorCode, RoomError, skipSingerTurn, type Room } from '@vkara/room';
import type { ClientMessage } from '@vkara/validators/ws/client-message';

type ManageSinger = Extract<ClientMessage, { type: 'manageSinger' }>;

/** Called under the room lock. Only the committed mutation may evict sockets. */
export function manageSinger(
    room: Room,
    actorId: string,
    socketId: string,
    command: ManageSinger,
    now: number,
    authority: 'tv' | 'operator' | null,
): string[] {
    const actor = room.participants[actorId];
    if (
        !authority ||
        !actor ||
        actor.isAgent ||
        (authority === 'tv' && (!actor.isTvConnection || actor.role !== 'host')) ||
        (authority === 'operator' && actor.isTvConnection) ||
        !actor.connectionIds.includes(socketId)
    ) {
        throw new RoomError(ErrorCode.NOT_HOST);
    }
    const { targetDeviceId: id, action } = command;
    const target = room.participants[id];
    if (
        room.id !== command.roomId ||
        id === actorId ||
        !target ||
        target.deviceId !== id ||
        target.isTvConnection ||
        target.isAgent ||
        target.joinedAt !== command.targetJoinedAt
    ) {
        throw new RoomError(ErrorCode.INVALID_MESSAGE);
    }

    if (action === 'logout' || action === 'remove') {
        // A disconnected phone cannot receive a logout. It can still be sat out.
        if (action === 'logout' && !target.connectionIds.length)
            throw new RoomError(ErrorCode.INVALID_MESSAGE);
        const removed = target.connectionIds;
        room.clients = room.clients.filter((client) => !removed.includes(client));
        if (room.hostDeviceId === id) {
            const host =
                Object.values(room.participants).find(
                    (p) => p.isTvConnection && p.role === 'host',
                ) ?? actor;
            room.hostDeviceId = host.deviceId;
            host.role = 'host';
        }
        delete room.participants[id];
        room.videoQueue = room.videoQueue.filter((video) => video.singerId !== id);
        const singer = room.singers?.[id];
        if (singer) {
            if (room.playingNow?.singerId === id) {
                // Preserve the credit for this performance without retaining the profile link.
                singer.profileId = null;
                singer.parked = [];
                singer.paused = false;
            } else {
                delete room.singers![id];
            }
        }
        return removed;
    }

    const singer = ensureSinger(room, id, now, {
        stageName: target.displayName,
        joinedAt: target.joinedAt,
    });
    if (action === 'skip' || action === 'removeNext') {
        const next = room.videoQueue.find((video) => video.singerId === id);
        if (!next || next.id !== command.nextVideoId || singer.paused) {
            throw new RoomError(ErrorCode.INVALID_MESSAGE);
        }
        if (action === 'skip') skipSingerTurn(singer, now);
        else room.videoQueue.splice(room.videoQueue.indexOf(next), 1);
    } else {
        singer.paused = action === 'sitOut';
    }
    // mutateRoom applies the normal rotation rules without changing the playing song.
    return [];
}
