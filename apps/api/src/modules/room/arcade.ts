import type { ArcadeTurn, RawClientMessage, ServerMessage } from '@vkara/room';

type Command = Extract<RawClientMessage, { type: 'arcadePlay' | 'arcadeFinish' }>;
type Ticket = {
    tv: string;
    player: string;
    turn: ArcadeTurn;
    timer?: ReturnType<typeof setTimeout>;
    deadline: number;
    lastKey: number;
};

// Only retain the last few real cheers from each socket. Names and device IDs are public.
// No game data enters Redis, the playback queue, or the room's broadcast stream.
export class Arcade {
    private cheers = new Map<string, { room: string; name: string; ids: string[]; at: number }>();
    private tickets = new Map<string, Ticket>();

    constructor(private send: (socket: string, message: ServerMessage) => void) {}

    cheer(room: string, socket: string, id: string, name: string) {
        const prior = this.cheers.get(socket);
        const ids =
            prior?.room === room && Date.now() - prior.at < 20000 ? prior.ids.slice(-7) : [];
        this.cheers.set(socket, { room, name, ids: [...ids, id], at: Date.now() });
    }

    // Called only after room-service verifies the TV's authority.
    award(room: string, tv: string, cheerId: string) {
        if (this.tickets.has(room)) return;
        for (const [player, cheer] of this.cheers) {
            if (
                cheer.room !== room ||
                tv === player ||
                Date.now() - cheer.at > 20000 ||
                !cheer.ids.includes(cheerId)
            )
                continue;
            this.cheers.delete(player);
            const ticket: Ticket = {
                tv,
                player,
                deadline: 0,
                lastKey: 0,
                turn: {
                    id: crypto.randomUUID(),
                    name: cheer.name,
                    game: null,
                    score: null,
                    seconds: 25,
                },
            };
            this.tickets.set(room, ticket);
            this.update(room, ticket);
            return;
        }
    }

    command(room: string, socket: string, command: Command) {
        const t = this.tickets.get(room);
        if (!t || command.ticket !== t.turn.id || t.turn.score !== null || Date.now() >= t.deadline)
            return;
        if (command.type === 'arcadeFinish') {
            if (socket !== t.tv || !t.turn.game) return;
            t.turn = { ...t.turn, score: command.score, seconds: 4 };
            this.update(room, t);
            return;
        }
        if (socket !== t.player) return;
        const action = command.action;
        if (action === 'pass') return this.end(room);
        if (action === 'stack' || action === 'maze' || action === 'orbit' || action === 'fleet') {
            if (t.turn.game) return;
            t.turn = { ...t.turn, game: action, seconds: 60 };
            this.update(room, t);
        } else if (t.turn.game && Date.now() - t.lastKey >= 32) {
            t.lastKey = Date.now();
            this.send(t.tv, { type: 'arcadeInput', ticket: t.turn.id, key: action });
        }
    }

    leave(socket: string) {
        this.cheers.delete(socket);
        for (const [room, t] of this.tickets) {
            if (socket === t.tv || socket === t.player) this.end(room);
        }
    }

    private update(room: string, t: Ticket) {
        clearTimeout(t.timer);
        // Allow the screen to return its final score after the last frame.
        const ms = t.turn.seconds * 1000 + (t.turn.game && t.turn.score === null ? 2000 : 0);
        t.deadline = Date.now() + ms;
        t.timer = setTimeout(() => this.end(room), ms);
        for (const id of [t.tv, t.player]) this.send(id, { type: 'arcadeTurn', turn: t.turn });
    }

    private end(room: string) {
        const t = this.tickets.get(room);
        if (!t) return;
        clearTimeout(t.timer);
        this.tickets.delete(room);
        for (const id of [t.tv, t.player]) this.send(id, { type: 'arcadeTurn', turn: null });
    }
}
