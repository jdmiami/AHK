import type { ArcadeGame, ArcadeKey } from '@vkara/room';
import { cartridges } from './sprites';

type Pen = CanvasRenderingContext2D;
type XY = { x: number; y: number };
type Body = XY & { vx: number; vy: number };
const ink = '#101232',
    paper = '#f6ffe1',
    pink = '#ff83b7',
    lime = '#cefb80',
    sun = '#ffda56',
    blue = '#819aff';
const palette = [pink, lime, sun, blue, '#67e6de'];
const wrap = (n: number, size = 240) => (n + size) % size;
const clamp = (n: number) => Math.max(10, Math.min(n, 230));
function box(c: Pen, color: string, x: number, y: number, w: number, h: number) {
    c.fillStyle = color;
    c.fillRect(Math.round(x), Math.round(y), w, h);
}
function sprite(c: Pen, game: ArcadeGame, x: number, y: number, color: string, scale = 1) {
    cartridges[game].pixels.forEach((row, j) => {
        for (let i = 0; i < row.length; i++)
            if (row[i] === '#')
                box(c, color, x + (i - 5) * scale, y + (j - 5) * scale, scale, scale);
    });
}
export interface Machine {
    score: number;
    over: boolean;
    press: (key: ArcadeKey) => void;
    step: (dt: number) => void;
    paint: (ctx: Pen) => void;
}

function stack(): Machine {
    const shapes = [
        [
            [0, 0],
            [1, 0],
            [0, 1],
        ],
        [
            [0, 0],
            [1, 0],
            [-1, 0],
        ],
        [
            [0, 0],
            [0, 1],
        ],
        [
            [0, 0],
            [1, 0],
            [0, 1],
            [1, 1],
        ],
        [
            [0, 0],
            [-1, 0],
            [1, 0],
            [1, -1],
        ],
    ];
    const tile = () => Math.floor(Math.random() * shapes.length);
    const row = () => Array<string>(8).fill('');
    const field = Array.from({ length: 12 }, row);
    let kind = tile(),
        next = tile(),
        piece = shapes[kind],
        x = 3,
        y = 1,
        elapsed = 0,
        fall = 0;
    function fits(dx: number, dy: number, shape = piece) {
        return shape.every(([a, b]) => field[y + b + dy]?.[x + a + dx] === '');
    }
    function lock() {
        for (const [a, b] of piece) field[y + b][x + a] = palette[kind];
        let cleared = 0;
        for (let i = 11; i >= 0; i--) {
            if (field[i].every(Boolean)) {
                field.splice(i, 1);
                field.unshift(row());
                cleared++;
                i++;
            }
        }
        game.score += 5 + cleared * cleared * 100;
        kind = next;
        next = tile();
        piece = shapes[kind];
        x = 3;
        y = 1;
        fall = 0;
        game.over = !fits(0, 0);
    }
    function block(c: Pen, i: number, j: number, color: string, ghost = false) {
        box(c, color, i, j, 17, 17);
        if (ghost) box(c, ink, i + 2, j + 2, 13, 13);
        else box(c, paper, i + 2, j + 2, 9, 2);
    }
    const game: Machine = {
        score: 0,
        over: false,
        press(key) {
            if (key === 'up') {
                const rotated = piece.map(([a, b]) => [-b, a]);
                for (const shift of [0, -1, 1])
                    if (fits(shift, 0, rotated)) {
                        piece = rotated;
                        x += shift;
                        break;
                    }
            } else if (key === 'action') {
                while (fits(0, 1)) y++;
                lock();
            } else if (key === 'down') {
                if (fits(0, 1)) y++;
                else lock();
            } else {
                const dx = key === 'left' ? -1 : 1;
                if (fits(dx, 0)) x += dx;
            }
        },
        step(dt) {
            elapsed += dt;
            fall += dt;
            if (fall >= 0.7 - elapsed * 0.006) {
                fall = 0;
                game.press('down');
            }
        },
        paint(c) {
            box(c, '#343764', 3, 4, 156, 232);
            box(c, ink, 5, 6, 152, 228);
            field.forEach((line, j) =>
                line.forEach((color, i) => {
                    if (color) block(c, 6 + i * 19, 7 + j * 19, color);
                    else box(c, '#343764', 14 + i * 19, 15 + j * 19, 2, 2);
                }),
            );
            let drop = 0;
            while (fits(0, drop + 1)) drop++;
            for (const [a, b] of piece) {
                block(c, 6 + (x + a) * 19, 7 + (y + b + drop) * 19, palette[kind], true);
                block(c, 6 + (x + a) * 19, 7 + (y + b) * 19, palette[kind]);
            }
            sprite(c, 'stack', 199, 44, pink, 3);
            box(c, '#343764', 166, 97, 70, 68);
            for (const [a, b] of shapes[next]) block(c, 192 + a * 19, 122 + b * 19, palette[next]);
            for (let i = 0; i < 5; i++)
                box(c, palette[i], 169 + i * 13, 225 - i * 8, 10, 8 + i * 8);
        },
    };
    return game;
}

const map = [
    '.............',
    '.###.###.###.',
    '.#.........#.',
    '...#.###.#...',
    '##.#..#..#.##',
    '...##...##...',
    '.#...###...#.',
    '...#.....#...',
    '##.##.#.##.##',
    '.....#.#.....',
    '.###.....###.',
    '.....###.....',
    '.............',
];
const moves = { left: -1, right: 1, up: -13, down: 13 };
function maze(): Machine {
    const paths = map.join('');
    const dots = new Set<number>(),
        stars = new Set<number>();
    const exits = (i: number) =>
        Object.values(moves).filter(
            (d) =>
                paths[i + d] === '.' && !(d === 1 && i % 13 === 12) && !(d === -1 && i % 13 === 0),
        );
    const token = (i: number) => ({ i, prev: i });
    const dj = token(162),
        bots = [token(0), token(12), token(32)];
    let direction = 0,
        queued = 0,
        life = 3,
        shield = 0,
        beat = 0,
        tick = 0;
    function refill() {
        paths.split('').forEach((p, i) => {
            if (p === '.' && i !== dj.i) dots.add(i);
        });
        [26, 38, 143, 155].forEach((i) => {
            if (dots.has(i)) stars.add(i);
        });
    }
    refill();
    const game: Machine = {
        score: 0,
        over: false,
        press(k) {
            if (k !== 'action') queued = moves[k];
        },
        step(dt) {
            shield = Math.max(0, shield - dt);
            beat += dt;
            if (beat < 0.155) return;
            beat -= 0.155;
            tick++;
            const options = exits(dj.i);
            if (options.includes(queued)) {
                direction = queued;
                queued = 0;
            }
            dj.prev = dj.i;
            if (options.includes(direction)) dj.i += direction;
            if (dots.delete(dj.i)) game.score += 10;
            if (stars.delete(dj.i)) shield = 4;
            if (!dots.size) {
                game.score += 500;
                refill();
            }
            for (const bot of bots) {
                const prev = bot.prev;
                bot.prev = bot.i;
                if (tick % 3 !== 0) {
                    const choices = exits(bot.i);
                    const forward = choices.filter((d) => bot.i + d !== prev);
                    const list = forward.length ? forward : choices;
                    bot.i += list[Math.floor(Math.random() * list.length)];
                }
                if (bot.i === dj.i || (bot.prev === dj.i && bot.i === dj.prev)) {
                    if (shield > 0) {
                        game.score += 75;
                        Object.assign(bot, token(dj.i < 85 ? 156 : 0));
                    } else {
                        life--;
                        game.over = life === 0;
                        Object.assign(dj, token(162));
                        shield = 2;
                        direction = queued = 0;
                        break;
                    }
                }
            }
        },
        paint(c) {
            const pos = (i: number) => [12 + (i % 13) * 18, 12 + Math.floor(i / 13) * 18];
            const point = ({ i, prev }: typeof dj) =>
                pos(prev).map((n, j) => n + ((pos(i)[j] - n) * beat) / 0.155);
            for (let i = 0; i < 169; i++) {
                const [x, y] = pos(i);
                if (paths[i] === '#') {
                    box(c, '#444ccc', x - 9, y - 9, 18, 18);
                    box(c, blue, x - 7, y - 7, 14, 2);
                }
                if (dots.has(i)) box(c, paper, x - 2, y - 2, 4, 4);
                if (stars.has(i)) {
                    box(c, sun, x - 6, y - 2, 13, 5);
                    box(c, sun, x - 2, y - 6, 5, 13);
                }
            }
            for (const b of bots) {
                const [x, y] = point(b);
                sprite(c, 'fleet', x, y, shield ? blue : pink);
            }
            const [x, y] = point(dj);
            box(c, shield ? sun : lime, x - 7, y - 7, 15, 15);
            box(c, ink, x - 5, y - 3, 3, 6);
            box(c, ink, x + 2, y - 3, 3, 6);
            for (let i = 0; i < life; i++) box(c, lime, 103 + i * 13, 116, 9, 8);
        },
    };
    return game;
}

function space(orbit: boolean): Machine {
    const ship: Body = { x: 120, y: orbit ? 120 : 220, vx: 0, vy: 0 };
    const shots: Body[] = [],
        bombs: Body[] = [];
    const enemies: (Body & { r: number })[] = [];
    let angle = 0,
        lives = 3,
        level = 0,
        shield = 1.6,
        reload = 0,
        beat = 0,
        time = 0,
        sign = 1;
    function wave() {
        level++;
        if (orbit) {
            for (let i = 0; i < Math.min(7, 3 + level); i++) {
                const a = (i * 6.28) / (3 + level),
                    x = Math.sin(a),
                    y = Math.cos(a);
                enemies.push({
                    x: 120 + x * 108,
                    y: 120 + y * 108,
                    vx: -x * 20 + y * 13,
                    vy: -y * 20 - x * 13,
                    r: 14,
                });
            }
        } else {
            for (let j = 0; j < 3; j++)
                for (let i = 0; i < 6; i++)
                    enemies.push({ x: 33 + i * 32, y: 22 + j * 28, vx: 0, vy: 0, r: 10 });
        }
        shield = Math.max(shield, 1);
    }
    wave();
    function hit(a: XY, b: XY, r: number) {
        return (a.x - b.x) ** 2 + (a.y - b.y) ** 2 < r * r;
    }
    function hurt() {
        if (shield > 0) return;
        lives--;
        shield = 2;
        game.over = lives === 0;
        ship.vx = ship.vy = 0;
    }
    const game: Machine = {
        score: 0,
        over: false,
        press(k) {
            const dx = Math.sin(angle),
                dy = -Math.cos(angle);
            if (k === 'action') {
                if (reload <= 0) {
                    shots.push({ x: ship.x, y: ship.y, vx: dx * 215, vy: dy * 215 });
                    reload = 0.145;
                }
                return;
            }
            if (orbit) {
                if (k === 'up') {
                    ship.vx += dx * 15;
                    ship.vy += dy * 15;
                }
                if (k === 'down') {
                    ship.vx *= 0.4;
                    ship.vy *= 0.4;
                }
                if (k === 'left' || k === 'right')
                    angle += ((k === 'left' ? -1 : 1) * Math.PI) / 12;
            } else {
                if (k === 'left' || k === 'right')
                    ship.x = clamp(ship.x + (k === 'left' ? -12 : 12));
                if (k === 'up' || k === 'down')
                    ship.y = Math.max(140, clamp(ship.y + (k === 'up' ? -10 : 10)));
            }
        },
        step(dt) {
            time += dt;
            shield -= dt;
            reload -= dt;
            beat += dt;
            ship.x = wrap(ship.x + ship.vx * dt);
            ship.y = wrap(ship.y + ship.vy * dt);
            ship.vx *= Math.exp(-dt * 1.25);
            ship.vy *= Math.exp(-dt * 1.25);
            if (!orbit) {
                if (enemies.some((e) => (sign === 1 ? e.x >= 228 : e.x <= 12))) {
                    sign *= -1;
                    for (const e of enemies) e.y += 5;
                }
                if (beat >= Math.max(0.4, 1.15 - level * 0.11)) {
                    const e = enemies[Math.floor(Math.random() * enemies.length)];
                    bombs.push({ x: e.x, y: e.y, vx: 0, vy: 65 + level * 6 });
                    beat = 0;
                }
            }
            for (const list of [shots, bombs]) {
                for (let i = list.length - 1; i >= 0; i--) {
                    const b = list[i];
                    b.x += b.vx * dt;
                    b.y += b.vy * dt;
                    if (list === bombs && hit(ship, b, 10)) {
                        hurt();
                        list.splice(i, 1);
                    } else if (b.x < 0 || b.x > 240 || b.y < 0 || b.y > 240) list.splice(i, 1);
                }
            }
            for (let i = enemies.length - 1; i >= 0; i--) {
                const e = enemies[i];
                if (orbit) {
                    e.x = wrap(e.x + e.vx * dt);
                    e.y = wrap(e.y + e.vy * dt);
                } else e.x += sign * (24 + level * 5) * dt;
                if (hit(ship, e, e.r + 6)) hurt();
                if (!orbit && e.y >= 216) {
                    game.over = true;
                    return;
                }
                const n = shots.findIndex((s) => hit(e, s, e.r + 2));
                if (n < 0) continue;
                shots.splice(n, 1);
                enemies.splice(i, 1);
                game.score += orbit ? 40 : 25;
                if (orbit && e.r > 8)
                    for (const d of [-1, 1])
                        enemies.push({ ...e, r: 7, vx: d * e.vy * 1.8, vy: -d * e.vx * 1.8 });
            }
            if (!enemies.length) {
                game.score += 150;
                wave();
            }
        },
        paint(c) {
            for (let i = 0; i < 45; i++)
                box(c, '#505589', (i * 83) % 240, (i * 79 + time * 9) % 240, 2, 2);
            for (const e of enemies) {
                if (orbit) {
                    const { x, y, r } = e;
                    box(c, blue, x - r, y - r * 0.6, 2 * r, r * 1.2);
                    box(c, blue, x - r * 0.6, y - r, r * 1.2, 2 * r);
                    box(c, '#424493', x - r * 0.6, y - r * 0.6, r * 0.7, r * 0.7);
                    box(c, paper, x + 1, y - r * 0.8, r * 0.4, 2);
                } else sprite(c, 'fleet', e.x, e.y, e.y < 50 ? pink : sun, 2);
            }
            for (const b of shots) box(c, lime, b.x - 2, b.y - 2, 5, 5);
            for (const b of bombs) box(c, pink, b.x - 2, b.y - 3, 5, 8);
            c.save();
            c.translate(ship.x, ship.y);
            c.rotate(angle);
            if (shield > 0) {
                c.strokeStyle = blue;
                c.beginPath();
                c.arc(0, 0, 13, 0, Math.PI * 2);
                c.stroke();
            }
            box(c, paper, -2, -9, 4, 14);
            box(c, lime, -5, -2, 10, 8);
            box(c, lime, -8, 3, 16, 4);
            box(c, ink, -2, 0, 4, 4);
            box(c, sun, -2, 7, 4, 3);
            c.restore();
            for (let i = 0; i < lives; i++) box(c, lime, 5 + i * 10, 3, 7, 4);
        },
    };
    return game;
}

export function startGame(game: ArcadeGame): Machine {
    if (game === 'stack') return stack();
    if (game === 'maze') return maze();
    return space(game === 'orbit');
}
