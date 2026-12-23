import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ServerMessage } from '@vkara/room';
import { Arcade } from '@/modules/room/arcade';

describe('winner arcade', () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });
    afterEach(() => {
        vi.useRealTimers();
    });
    function setup() {
        const send = vi.fn<(socket: string, m: ServerMessage) => void>();
        const game = new Arcade(send);
        game.cheer('one', 'phone', 'cheer', 'Singer');
        game.award('one', 'tv', 'cheer');
        const msg = send.mock.calls[0][1];
        if (msg.type !== 'arcadeTurn' || !msg.turn) throw new Error('no ticket');
        const ticket = msg.turn.id;
        const select = { type: 'arcadePlay', ticket, action: 'maze' } as const;
        const finish = { type: 'arcadeFinish', ticket, score: 120 } as const;
        expect(send.mock.calls.map(([id]) => id)).toEqual(['tv', 'phone']);
        send.mockClear();
        return { send, game, select, finish, ticket };
    }
    it('binds the controls to the winning connection and the score to the TV', () => {
        const { game, send, select, finish, ticket } = setup();
        game.command('one', 'other', select);
        game.command('two', 'phone', select);
        game.command('one', 'tv', finish);
        game.command('one', 'phone', { ...select, ticket: 'old' });
        expect(send).not.toHaveBeenCalled();
        game.command('one', 'phone', select);
        expect(send).toHaveBeenCalledTimes(2);
        send.mockClear();
        game.command('one', 'phone', { ...select, action: 'fleet' });
        game.command('one', 'phone', finish);
        game.command('one', 'other', { ...select, action: 'left' });
        game.command('one', 'other', { ...select, action: 'pass' });
        expect(send).not.toHaveBeenCalled();
        game.command('one', 'phone', { ...select, action: 'left' });
        expect(send).toHaveBeenCalledExactlyOnceWith('tv', {
            type: 'arcadeInput',
            ticket,
            key: 'left',
        });
        game.command('one', 'tv', finish);
        expect(send).toHaveBeenLastCalledWith('phone', {
            type: 'arcadeTurn',
            turn: expect.objectContaining({ score: 120 }),
        });
        vi.advanceTimersByTime(4000);
        expect(send).toHaveBeenLastCalledWith('phone', { type: 'arcadeTurn', turn: null });
    });
    it('rejects made-up, expired and cross-room cheers and cannot replay a win', () => {
        const { game, send } = setup();
        vi.advanceTimersByTime(25000);
        expect(send).toHaveBeenCalledTimes(2);
        send.mockClear();
        game.award('one', 'tv', 'cheer');
        game.award('one', 'tv', 'fake');
        game.cheer('one', 'phone', 'next', 'Singer');
        game.award('two', 'tv', 'next');
        vi.advanceTimersByTime(21000);
        game.award('one', 'tv', 'next');
        expect(send).not.toHaveBeenCalled();
    });
    it.each(['phone', 'tv', 'pass', 'timeout'])('releases the room after %s', (cause) => {
        const { game, send, select } = setup();
        game.command('one', 'phone', select);
        if (cause === 'pass') game.command('one', 'phone', { ...select, action: 'pass' });
        else if (cause === 'timeout') vi.advanceTimersByTime(62000);
        else game.leave(cause);
        expect(send).toHaveBeenLastCalledWith('phone', { type: 'arcadeTurn', turn: null });
        game.cheer('one', 'new', 'new', 'Singer');
        game.award('one', 'tv', 'new');
        expect(send).toHaveBeenLastCalledWith(
            'new',
            expect.objectContaining({
                type: 'arcadeTurn',
                turn: expect.objectContaining({ seconds: 25 }),
            }),
        );
    });
});
