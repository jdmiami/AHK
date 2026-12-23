import { createHash } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { applyRotation, createSinger, type Participant } from '@vkara/room';
import { createTestRoom } from '@vkara/room/test-fixtures';
import type { YouTubeVideo } from '@vkara/youtube';
import { manageSinger } from '@/modules/room/manage-singer';
import { SingerAccess } from '@/modules/room/singer-access';

function person(deviceId: string, ...connectionIds: string[]): Participant {
    return {
        deviceId,
        displayName: deviceId,
        connectionIds,
        joinedAt: 10,
        lastSeen: 20,
        role: 'member',
        isTvConnection: false,
        isAgent: false,
    };
}
const video = (id: string, singerId: string) => ({ id, singerId }) as YouTubeVideo;
function setup() {
    const room = createTestRoom({
        creatorId: 'screen',
        hostDeviceId: 'tv',
        clients: ['screen', 'one', 'two', 'three'],
        participants: {
            tv: { ...person('tv', 'screen'), role: 'host', isTvConnection: true },
            a: person('a', 'one', 'two'),
            b: person('b', 'three'),
        },
        playingNow: video('live', 'c'),
        isPlaying: true,
        currentTime: 49,
        singers: { a: createSinger('a', 1), b: createSinger('b', 2) },
        videoQueue: [video('next', 'a'), video('second', 'b'), video('third', 'a')],
    });
    const command = {
        id: 'id',
        timestamp: 50,
        roomId: room.id,
        type: 'manageSinger' as const,
        targetDeviceId: 'a',
        targetJoinedAt: 10,
        nextVideoId: 'next',
        action: 'skip' as const,
    };
    function run(action: Parameters<typeof manageSinger>[3]['action']) {
        const removed = manageSinger(room, 'tv', 'screen', { ...command, action }, 50, 'tv');
        applyRotation(room, 50, 'live');
        expect(room).toMatchObject({
            playingNow: { id: 'live' },
            currentTime: 49,
            isPlaying: true,
        });
        return removed;
    }
    return { room, command, run };
}
describe('singer controls', () => {
    it('removes only the confirmed next song and keeps the singer', () => {
        const { room, run } = setup();
        run('removeNext');
        expect(room.videoQueue.map((v) => v.id)).toEqual(['third', 'second']);
        expect(room.participants.a).toBeDefined();
        expect(() => run('removeNext')).toThrow();
    });
    it('moves just the turn back and preserves songs', () => {
        const { room, run } = setup();
        run('skip');
        expect(room.videoQueue.map((v) => v.id)).toEqual(['second', 'next', 'third']);
        run('sitOut');
        expect(room.videoQueue.map((v) => v.id)).toEqual(['second']);
        expect(room.singers?.a.parked).toHaveLength(2);
        run('resume');
        expect(room.videoQueue.map((v) => v.id)).toEqual(['second', 'next', 'third']);
    });
    it.each(['logout', 'remove'] as const)(
        'evicts all tabs on %s even during their song',
        (action) => {
            const { room, run } = setup();
            room.playingNow = video('live', 'a');
            run('sitOut');
            expect(run(action)).toEqual(['one', 'two']);
            expect(room.participants.a).toBeUndefined();
            expect(room.singers?.a.parked).toEqual([]);
            expect(room.clients).toEqual(['screen', 'three']);
            expect(room.videoQueue.map((v) => v.id)).toEqual(['second']);
        },
    );
    it('rejects stale turns, stale participants, other rooms, self and fake TV hosts', () => {
        const { room, command } = setup();
        for (const patch of [
            { nextVideoId: 'old' },
            { targetJoinedAt: 11 },
            { roomId: '9999' },
            { targetDeviceId: 'tv' },
        ]) {
            expect(() =>
                manageSinger(room, 'tv', 'screen', { ...command, ...patch }, 50, 'tv'),
            ).toThrow();
        }
        expect(() => manageSinger(room, 'tv', 'screen', command, 50, null)).toThrow();
        expect(() => manageSinger(room, 'b', 'three', command, 50, 'tv')).toThrow();
        expect(() => manageSinger(room, 'b', 'one', command, 50, 'operator')).toThrow();
        expect(room.videoQueue[0].id).toBe('next');
    });
    it('binds the operator to one authenticated socket and protects TV reconnects', () => {
        const { room, command } = setup();
        const access = new SingerAccess();
        access.created(room, 'private');
        expect(access.authority(room, 'tv', 'screen')).toBe('tv');
        expect(access.authority(room, 'tv', 'other')).toBeNull();
        expect(access.authority(room, 'tv', 'other', 'private')).toBe('tv');
        room.participants.b.displayName = 'Johnny Fama';
        vi.stubEnv('AHK_OPERATOR_HASH', createHash('sha256').update('secret').digest('hex'));
        try {
            expect(access.unlock(room, 'b', 'three', 'wrong')).toBe(false);
            expect(access.authority(room, 'b', 'three')).toBeNull();
            expect(access.unlock(room, 'b', 'three', 'secret')).toBe(true);
            expect(access.authority(room, 'b', 'other')).toBeNull();
            expect(access.authority({ ...room, creatorId: 'new' }, 'b', 'three')).toBeNull();
            manageSinger(room, 'b', 'three', command, 50, access.authority(room, 'b', 'three'));
            expect(room.singers?.a.lastSangAt).toBe(50);
            access.lock('three');
            expect(access.authority(room, 'b', 'three')).toBeNull();
        } finally {
            vi.unstubAllEnvs();
        }
    });
});
