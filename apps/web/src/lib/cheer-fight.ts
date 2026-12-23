/**
 * Cheer fight: every cheer from a phone makes that person's stick man attack the nearest
 * opponent on the floor under the big-screen video. Tapping the same emoji again and again
 * builds a combo (harder hits, kicks from FIGHT.kickCombo); switching emoji starts it over.
 * Last one standing wins. Someone cheering alone gets the House as a sparring partner, so a
 * solo round can be won too (same as the race).
 * Pure logic so it can be tested; the big screen animates it.
 */

export const FIGHT = {
    maxHp: 100,
    /** Damage per hit at combo 1. */
    damage: 4,
    /** Extra damage per combo step (×(1 + boost × combo)). */
    comboBoost: 0.25,
    maxCombo: 12,
    /** A tap of the same emoji within this window keeps the combo going. */
    comboWindowMs: 2500,
    /** From this combo on, attacks are kicks (and knock back further). */
    kickCombo: 5,
    attackMs: 260,
    hitMs: 320,
    /** Fighters with no taps for this long leave the floor (unless knocked out). */
    idleDropMs: 15_000,
    /** How long the winner is shown before the next round. */
    winHoldMs: 6_000,
    /** Distances are shares of the floor width. */
    reach: 0.1,
    walkSpeed: 0.2,
    knockback: 0.3,
    /** Velocity decays by e^(−friction × seconds). */
    friction: 6,
    minGap: 0.08,
    edge: 0.08,
    houseId: '__house__',
} as const;

export type FightPose = 'idle' | 'walk' | 'punch' | 'kick' | 'hit' | 'ko' | 'win';

export interface Fighter {
    id: string;
    cheerId?: string;
    name: string;
    color: string;
    emoji: string;
    hp: number;
    combo: number;
    lastTapAt: number;
    /** 0 = left edge of the floor, 1 = right edge. */
    x: number;
    vx: number;
    facing: 1 | -1;
    pose: FightPose;
    poseUntil: number;
    /** Total damage dealt (tie-break for the standings). */
    dealt: number;
    /** The House sparring partner: never attacks, leaves when a second person joins. */
    house: boolean;
}

export interface FightCheer {
    id?: string;
    from: { deviceId: string; name: string; color: string };
    emoji: string;
}

export interface FightHit {
    attacker: Fighter;
    target: Fighter | null;
    damage: number;
    kick: boolean;
}

export const HOUSE_FIGHTER = { emoji: '🏠', color: '#9CA3AF' } as const;

const clampX = (x: number) => Math.min(1 - FIGHT.edge, Math.max(FIGHT.edge, x));

const standing = (f: Fighter) => f.hp > 0;

/** Nearest opponent still standing, or null. */
export function nearestOpponent(fighters: Map<string, Fighter>, self: Fighter): Fighter | null {
    let best: Fighter | null = null;
    for (const other of fighters.values()) {
        if (other.id === self.id || !standing(other)) continue;
        if (!best || Math.abs(other.x - self.x) < Math.abs(best.x - self.x)) best = other;
    }
    return best;
}

function newFighter(
    id: string,
    who: { name: string; color: string; emoji: string },
    x: number,
    now: number,
    house = false,
): Fighter {
    return {
        id,
        name: who.name,
        color: who.color,
        emoji: who.emoji,
        hp: FIGHT.maxHp,
        combo: 0,
        lastTapAt: now,
        x,
        vx: 0,
        facing: x < 0.5 ? 1 : -1,
        pose: 'idle',
        poseUntil: 0,
        dealt: 0,
        house,
    };
}

/**
 * One person on the floor: the House steps in as a sparring partner. A second person: the House
 * leaves (unless it is already down, which means the round is over).
 */
export function ensureHouse(fighters: Map<string, Fighter>, now: number, houseName: string): void {
    const people = [...fighters.values()].filter((f) => !f.house);
    const house = fighters.get(FIGHT.houseId);
    if (people.length === 1 && !house) {
        const [solo] = people;
        const x = solo.x < 0.5 ? 1 - FIGHT.edge * 2 : FIGHT.edge * 2;
        fighters.set(
            FIGHT.houseId,
            newFighter(FIGHT.houseId, { ...HOUSE_FIGHTER, name: houseName }, x, now, true),
        );
    } else if ((people.length === 0 || people.length >= 2) && house && standing(house)) {
        fighters.delete(FIGHT.houseId);
    }
}

export function tapFighter(
    fighters: Map<string, Fighter>,
    cheer: FightCheer,
    now: number,
    houseName = 'House',
): FightHit | null {
    let attacker = fighters.get(cheer.from.deviceId);
    if (attacker && !standing(attacker)) return null; // knocked out until the next round
    if (!attacker) {
        // Newcomers walk in from alternating sides.
        const people = [...fighters.values()].filter((f) => !f.house).length;
        const x = people % 2 === 0 ? FIGHT.edge : 1 - FIGHT.edge;
        attacker = newFighter(
            cheer.from.deviceId,
            { name: cheer.from.name, color: cheer.from.color, emoji: cheer.emoji },
            x,
            now,
        );
        fighters.set(attacker.id, attacker);
    }
    const sameStreak =
        attacker.combo > 0 &&
        attacker.emoji === cheer.emoji &&
        now - attacker.lastTapAt <= FIGHT.comboWindowMs;
    attacker.combo = sameStreak ? Math.min(FIGHT.maxCombo, attacker.combo + 1) : 1;
    attacker.emoji = cheer.emoji;
    attacker.cheerId = cheer.id;
    attacker.name = cheer.from.name;
    attacker.color = cheer.from.color;
    attacker.lastTapAt = now;
    ensureHouse(fighters, now, houseName);

    const kick = attacker.combo >= FIGHT.kickCombo;
    attacker.pose = kick ? 'kick' : 'punch';
    attacker.poseUntil = now + FIGHT.attackMs;
    const target = nearestOpponent(fighters, attacker);
    if (!target) return { attacker, target: null, damage: 0, kick };

    const dir: 1 | -1 = target.x >= attacker.x ? 1 : -1;
    attacker.facing = dir;
    // Out of reach: lunge in, just far enough to land the hit (velocity decays by `friction`,
    // so this covers the gap).
    const gap = Math.abs(target.x - attacker.x);
    if (gap > FIGHT.reach) attacker.vx = dir * (gap - FIGHT.reach * 0.8) * FIGHT.friction;
    const damage = Math.round(FIGHT.damage * (1 + FIGHT.comboBoost * attacker.combo));
    target.hp = Math.max(0, target.hp - damage);
    target.facing = dir === 1 ? -1 : 1;
    target.vx += dir * FIGHT.knockback * (kick ? 1.6 : 1);
    target.pose = target.hp > 0 ? 'hit' : 'ko';
    target.poseUntil = now + FIGHT.hitMs;
    attacker.dealt += damage;
    return { attacker, target, damage, kick };
}

/**
 * Advance the fight by `dt` seconds: fighters walk toward their nearest opponent and keep a
 * little apart. Returns the winner once only one is left standing.
 */
export function stepFight(
    fighters: Map<string, Fighter>,
    dt: number,
    now: number,
    houseName = 'House',
): Fighter | null {
    for (const f of fighters.values()) {
        if (!f.house && standing(f) && now - f.lastTapAt > FIGHT.idleDropMs) {
            fighters.delete(f.id);
        }
    }
    ensureHouse(fighters, now, houseName);

    const decay = Math.exp(-FIGHT.friction * dt);
    for (const f of fighters.values()) {
        f.x = clampX(f.x + f.vx * dt);
        f.vx *= decay;
        if (!standing(f)) {
            f.pose = 'ko';
            continue;
        }
        // A punch, kick or hit shows until it is over; walking goes on underneath it.
        const busy = now < f.poseUntil && f.pose !== 'walk' && f.pose !== 'idle';
        if (!busy) f.pose = 'idle';
        const target = nearestOpponent(fighters, f);
        if (!target) continue;
        const dir: 1 | -1 = target.x >= f.x ? 1 : -1;
        if (!busy) f.facing = dir;
        if (f.pose !== 'hit' && Math.abs(target.x - f.x) > FIGHT.reach * 0.9) {
            f.x = clampX(f.x + dir * FIGHT.walkSpeed * dt);
            if (!busy) f.pose = 'walk';
        }
    }

    // Keep standing fighters from overlapping.
    const up = [...fighters.values()].filter(standing).sort((a, b) => a.x - b.x);
    for (let i = 1; i < up.length; i += 1) {
        const gap = up[i].x - up[i - 1].x;
        if (gap < FIGHT.minGap) {
            const push = (FIGHT.minGap - gap) / 2;
            up[i - 1].x = clampX(up[i - 1].x - push);
            up[i].x = clampX(up[i].x + push);
        }
    }

    if (fighters.size < 2 || up.length !== 1 || up[0].house) return null;
    const [winner] = up;
    winner.pose = 'win';
    winner.poseUntil = Number.POSITIVE_INFINITY;
    return winner;
}

/** People on the floor (not the House), healthiest first. */
export function fightStandings(fighters: Map<string, Fighter>): Fighter[] {
    return [...fighters.values()]
        .filter((f) => !f.house)
        .sort((a, b) => b.hp - a.hp || b.dealt - a.dealt);
}
