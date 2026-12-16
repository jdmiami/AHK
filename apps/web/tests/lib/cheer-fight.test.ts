import { describe, expect, it } from 'vitest';

import {
    FIGHT,
    fightStandings,
    stepFight,
    tapFighter,
    type Fighter,
} from '@/lib/cheer-fight';
import { nextCheerGame } from '@/store/cheerGameStore';

const cheer = (id: string, emoji = '🔥') => ({
    from: { deviceId: id, name: id.toUpperCase(), color: '#e85d3f' },
    emoji,
});

describe('cheer fight', () => {
    it('a lone cheerer gets the House as a sparring partner and can win', () => {
        const fighters = new Map<string, Fighter>();
        let t = 1_000;
        const first = tapFighter(fighters, cheer('a'), t);
        expect(first?.target?.house).toBe(true);
        expect(fighters.has(FIGHT.houseId)).toBe(true);
        let winner: Fighter | null = null;
        for (let i = 0; i < 100 && !winner; i += 1) {
            t += 200;
            tapFighter(fighters, cheer('a'), t);
            winner = stepFight(fighters, 0.2, t);
        }
        expect(winner?.id).toBe('a');
        expect(winner?.pose).toBe('win');
        expect(fighters.get(FIGHT.houseId)?.hp).toBe(0);
        expect(fightStandings(fighters).map((f) => f.id)).toEqual(['a']);
    });

    it('the House steps out when a second person joins', () => {
        const fighters = new Map<string, Fighter>();
        tapFighter(fighters, cheer('a'), 1_000);
        tapFighter(fighters, cheer('b'), 1_100);
        expect(fighters.has(FIGHT.houseId)).toBe(false);
        expect([...fighters.keys()].sort()).toEqual(['a', 'b']);
    });

    it('same emoji builds a combo: harder hits, then kicks', () => {
        const fighters = new Map<string, Fighter>();
        tapFighter(fighters, cheer('b'), 900);
        const first = tapFighter(fighters, cheer('a'), 1_000);
        let hit = first;
        for (let i = 1; i < FIGHT.kickCombo; i += 1) hit = tapFighter(fighters, cheer('a'), 1_000 + i * 300);
        expect(hit!.damage).toBeGreaterThan(first!.damage);
        expect(hit!.kick).toBe(true);
        expect(fighters.get('a')!.pose).toBe('kick');
        // Switching emoji starts the combo over.
        const reset = tapFighter(fighters, cheer('a', '🎉'), 3_000);
        expect(reset!.attacker.combo).toBe(1);
        expect(reset!.kick).toBe(false);
    });

    it('a knocked-out fighter cannot attack until the next round', () => {
        const fighters = new Map<string, Fighter>();
        tapFighter(fighters, cheer('a'), 1_000);
        tapFighter(fighters, cheer('b'), 1_000);
        fighters.get('b')!.hp = 1;
        tapFighter(fighters, cheer('a'), 1_100);
        expect(fighters.get('b')!.pose).toBe('ko');
        expect(tapFighter(fighters, cheer('b'), 1_200)).toBeNull();
        expect(stepFight(fighters, 0.016, 1_200)?.id).toBe('a');
    });

    it('fighters walk toward each other and stay on the floor', () => {
        const fighters = new Map<string, Fighter>();
        tapFighter(fighters, cheer('a'), 0);
        tapFighter(fighters, cheer('b'), 0);
        const gap0 = Math.abs(fighters.get('a')!.x - fighters.get('b')!.x);
        for (let t = 0; t < 5_000; t += 50) stepFight(fighters, 0.05, t);
        const a = fighters.get('a')!;
        const b = fighters.get('b')!;
        expect(Math.abs(a.x - b.x)).toBeLessThan(gap0);
        expect(Math.abs(a.x - b.x)).toBeGreaterThanOrEqual(FIGHT.minGap - 1e-9);
        for (const f of [a, b]) {
            expect(f.x).toBeGreaterThanOrEqual(FIGHT.edge);
            expect(f.x).toBeLessThanOrEqual(1 - FIGHT.edge);
        }
    });

    it('idle fighters leave the floor', () => {
        const fighters = new Map<string, Fighter>();
        tapFighter(fighters, cheer('a'), 0);
        tapFighter(fighters, cheer('b'), 0);
        tapFighter(fighters, cheer('b'), FIGHT.idleDropMs);
        stepFight(fighters, 0.016, FIGHT.idleDropMs + 1);
        expect(fighters.has('a')).toBe(false);
        expect(fighters.has('b')).toBe(true);
        expect(fighters.has(FIGHT.houseId)).toBe(true);
    });
});

describe('cheer game choice', () => {
    it('takes turns, or sticks to the chosen game', () => {
        expect(nextCheerGame('turns', 'race')).toBe('fight');
        expect(nextCheerGame('turns', 'fight')).toBe('race');
        expect(nextCheerGame('race', 'race')).toBe('race');
        expect(nextCheerGame('fight', 'race')).toBe('fight');
    });
});
