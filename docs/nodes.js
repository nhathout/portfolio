// The panel beside BROS2: four blocks that run a small drawn robot. The camera's picture, the
// detector's box, the planner's path and the motors' push each show up in the scene, so a block
// that is switched off, or a wire that is pulled, takes away exactly one thing.
// It is a drawing of the idea, not the app, and the page says so.
(() => {
    const board = document.querySelector('[data-board]');
    const kit = window.PixelKit;
    if (!board || !kit?.art) return;
    const { u32, clamp, bitmap, th, pick, loop } = kit.art;
    const { cos, sin, hypot, round, floor, ceil, min, max, abs, atan2, PI } = Math;
    // no motion wanted, or "Pause animations" is on: every change then shows as one finished picture
    const page = document.documentElement;
    const still = () => kit.reducedMotion || page.hasAttribute('data-still');
    const $ = sel => board.querySelector(sel);
    const sceneEl = $('[data-scene]');
    const graph = $('[data-graph]');
    const svg = graph.querySelector('svg');
    const sayBox = $('.board__say');
    const sayEl = $('[data-board-say]');
    const NS = 'http://www.w3.org/2000/svg';
    const downward = window.matchMedia('(max-width: 660px)');   // phones stack the blocks (bros2.css)
    const turn = (a, b) => atan2(sin(b - a), cos(b - a));
    const ease = t => t * t * (3 - 2 * t);

    // =================================================================
    //  The chain: which blocks are on, which wires are in
    // =================================================================
    const HINT = 'Switch a block off, pull a wire, or tap the floor to move the ball.';
    const nodes = Array.from(graph.querySelectorAll('.node')).map(el => {
        const small = el.querySelector('small');
        return { el, id: el.dataset.id, name: el.querySelector('b').textContent, small, job: small.textContent, on: true, x: 0, y: 0, w: 0, h: 0 };
    });
    const [camera, detector, planner, motors] = nodes;
    const TOPICS = [
        { topic: '/image', color: '#41a6f6', off: 'Camera is off: no picture, so the robot stops and looks around.', cut: '/image is unplugged: there is a picture, but Detector never gets it.' },
        { topic: '/detections', color: '#a7f070', off: 'Detector is off: the ball is in the picture, but nothing finds it.', cut: '/detections is unplugged: the ball is found, but Planner never hears where.' },
        { topic: '/path', color: '#73eff7', off: 'Planner is off: the robot knows where the ball is, but not how to get there.', cut: '/path is unplugged: the path is ready, but it never reaches Motors.' },
        { topic: '/cmd_vel', color: '#ffcd75', off: 'Motors are off: the path is ready, but nothing moves.', cut: '/cmd_vel is unplugged: Motors give orders, but the robot never hears them.' }
    ];
    const wires = TOPICS.map((t, i) => ({ ...t, i, from: nodes[i], to: nodes[i + 1] || null, plugged: true, live: true, hand: null, settle: 0, points: [], length: 0 }));
    // what reaches the scene: a picture, a box around the ball, a path to it, moving wheels
    const has = { picture: true, box: true, path: true, drive: true };

    function chain() {
        let live = true;
        nodes.forEach((node, i) => {
            const fed = live;
            live = live && node.on;
            has[['picture', 'box', 'path', 'drive'][i]] = live;
            node.el.classList.toggle('is-off', !node.on);
            node.el.classList.toggle('is-waiting', node.on && !fed);
            node.el.setAttribute('aria-pressed', String(node.on));
            node.small.textContent = !node.on ? 'off' : fed ? node.job : 'waiting';
            live = live && wires[i].plugged;
            wires[i].live = live;
        });
        has.drive = live;
        const bad = nodes.findIndex((node, i) => !node.on || !wires[i].plugged);
        sayBox.classList.toggle('is-bad', bad > -1);
        return bad;
    }

    function say(text) {
        if (sayEl.textContent !== text) sayEl.textContent = text;
    }

    function changed() {
        const bad = chain();
        if (bad > -1) say(nodes[bad].on ? TOPICS[bad].cut : TOPICS[bad].off);
        else say('All connected again: it sees the ball, plans a path and drives there.');
        paintWires();
        scene?.refresh();
    }

    // =================================================================
    //  The scene: a robot, a ball, a few things in the way
    // =================================================================
    let scene = null;

    // a 3x5 pixel type, only the letters the pictures need
    const GLYPH = {
        a: ['.X.', 'X.X', 'XXX', 'X.X', 'X.X'], b: ['XX.', 'X.X', 'XX.', 'X.X', 'XX.'], l: ['X..', 'X..', 'X..', 'X..', 'XXX'],
        n: ['XX.', 'X.X', 'X.X', 'X.X', 'X.X'], o: ['XXX', 'X.X', 'X.X', 'X.X', 'XXX'], p: ['XXX', 'X.X', 'XXX', 'X..', 'X..'],
        i: ['X', 'X', 'X', 'X', 'X'], c: ['XXX', 'X..', 'X..', 'X..', 'XXX'], t: ['XXX', '.X.', '.X.', '.X.', '.X.'],
        u: ['X.X', 'X.X', 'X.X', 'X.X', 'XXX'], r: ['XX.', 'X.X', 'XX.', 'X.X', 'X.X'], e: ['XXX', 'X..', 'XX.', 'X..', 'XXX'], ' ': ['..', '..', '..', '..', '..']
    };
    const wide = text => [...text].reduce((n, ch) => n + GLYPH[ch][0].length + 1, -1);
    function write(g, text, x, y, color) {
        g.fillStyle = color;
        [...text].forEach(ch => {
            GLYPH[ch].forEach((row, dy) => [...row].forEach((on, dx) => on === 'X' && g.fillRect(x + dx, y + dy, 1, 1)));
            x += GLYPH[ch][0].length + 1;
        });
    }

    function makeScene() {
        const P = window.Pixel3D;
        const floorCanvas = $('[data-floor]');
        const eyesCanvas = $('[data-eyes]');
        if (!P || !floorCanvas || !eyesCanvas) return null;
        const g = floorCanvas.getContext('2d');
        const e = eyesCanvas.getContext('2d');
        const { M, shapes: S, ramp } = P;

        const BOT = 12;         // the robot's radius on the floor, in floor units
        const BALL = 6;
        const EYE = 15;         // height of its camera
        const FAR = 60;         // how strongly the camera view zooms
        const SKYLINE = 0.36;   // how far down its picture the horizon sits
        const WALL = 15;
        const PITCH = 0.7;
        const TILE = 16;
        const SPEED = 38;
        const LIME = '#a7f070';
        const CYAN = '#73eff7';

        let W = 0, H = 0;       // floor picture, in art pixels
        let EW = 0, EH = 0;     // camera picture
        let u = 1;              // art pixels per floor unit
        let X = 0, Z = 0;       // floor size, in floor units
        let ox = 0, oy = 0;
        let view, ground, lit, frame, eyes;
        let alone, rim;         // the robot by itself, for the light edge around it
        let things = [];
        let grid;               // where the robot's centre may be, on a coarse grid for planning
        let cols = 0, rows = 0;
        let open;               // the same, unit by unit, for a quick look along a line
        let across = 0;
        const CELL = 5;

        const bot = { x: 0, z: 0, a: 0, head: 0, roll: 0, lunge: 0, hop: 0 };
        const ball = { x: 0, z: 0, y: 0, spin: 0, hop: null };
        let path = null;        // corners from the robot to the ball
        let reach = 0;          // 0..1, how much of the path has been drawn
        let spotted = 0;        // seconds the box has been on the ball
        let rest = 0;           // seconds spent beside the ball
        let tilt = 0;
        let noise = 0;          // seconds since the picture went away
        let trail = [];
        let clock = 0;
        let hold = false;       // the visitor has the ball
        let glow = null;        // the block being pointed at

        // ---------------- meshes ----------------
        const box = (w, h, d, x, y, z, colors, more) => ({ shape: S.box(w, h, d, x, y, z), ramp: colors, ...more });
        const WHITE = ramp('G', 'L', '#c9d5df', '#e3eaee', 'w');
        // the greys of the rover on the landing page; the light edge it gets in drawFloor keeps it off the dark floor
        const GREY = ramp('#2c434d', '#3e5a66', '#5f7c88', '#8fa9b2', '#b9ccd1');
        const HULL = ramp('#1e2c34', '#3e5a66', '#4f6b77', '#5f7c88', '#8fa9b2');
        const GLASS = ramp('#0c151b', '#131e26', '#1e2c34', '#1e2c34', '#2f444e');
        const DARK = ramp('#0c151b', '#131e26', '#1e2c34', '#2a3c45', '#3e5a66');
        const PLATE = ramp('#1e2c34', '#33495a', '#3e5a66', '#56737f', '#6d8a95');
        const ORANGE = ramp('M', 'r', 'o', '#f8a466', 'y');
        const WOOD = ramp('k', '#4a3350', '#6b4a63', '#8a6478', '#a98292');
        const SUNK = ramp('k', 'k', '#4a3350', '#5b3f59', '#7a566c');     // the boards inside a crate's frame
        const CONE = ramp('p', 'r', 'r', '#d9563f', 'o');
        const YELLOW = ramp('m', '#e59a4f', 'y', '#ffe0a0', '#fff6dc');
        const CYANS = ramp('c', 'c');
        const BLIND = ramp('D', 'D');
        const AMBER = ramp('y', 'y');
        const HOT = ramp('m', 'o', 'y', 'y', '#fff0c4');
        const tread = z => ({ shape: S.box(24, 6, 5.4, 0, 3.2, z), ramp: DARK, tex: x => ((floor((x + bot.roll + 400) / 2.6) & 1) ? DARK : bright('motors') ? HOT : PLATE) });
        const base = [
            tread(-8), tread(8),
            box(17, 5, 11, 0, 7.2, 0, HULL),
            box(4.5, 4, 5, -0.5, 11, 0, DARK)
        ];
        // a monitor for a head: a grey case, a dark screen that wraps round its front, and cyan eyes on it
        const headBox = box(9.5, 11, 15, -1.6, 17.6, 0, GREY);
        const visor = box(5.6, 8, 15.8, 2.2, 17.4, 0, GLASS);
        const eye = [
            ...[-3.4, 3.4].map(z => S.box(0.6, 3.8, 2.4, 5.1, 17.8, z)),
            S.box(2.4, 3.8, 16.4, 2.9, 17.8, 0)
        ].map(shape => ({ shape, ramp: CYANS, glow: true }));
        const mast = box(1.4, 5, 1.4, -2, 25, 0, DARK);
        const lamp = { shape: S.sphere(1.9, 8, 6), ramp: AMBER, glow: true };
        const ballMesh = { shape: S.sphere(BALL, 16, 10), ramp: YELLOW, tex: (x, y) => (abs(y) < 1.1 ? ORANGE : null) };
        const cone = [
            box(12, 1.6, 12, 0, 0.8, 0, CONE),
            { shape: S.turned([[4.6, 1.6], [0.9, 15], [0, 15]], 14), ramp: CONE, tex: (x, y) => (y > 5.6 && y < 9.6 ? WHITE : null) }
        ];
        const crate = {
            shape: S.box(18, 8, 14, 0, 4, 0), ramp: WOOD,
            tex: (x, y, z) => (y > 7.9 ? (abs(x) > 7.2 || abs(z) > 5.2 || abs(x) < 0.9 ? null : SUNK) : (abs(y - 4) > 2.4 || abs(x) > 7.2 ? null : SUNK))
        };

        // ---------------- the floor plan ----------------
        const gap = (t, x, z) => (t.kind === 'crate' ? hypot(max(0, abs(x - t.x) - 9), max(0, abs(z - t.z) - 7)) : hypot(x - t.x, z - t.z) - 6);
        const free = (x, z) => x >= BOT + 2 && z >= BOT + 1 && x <= X - BOT - 2 && z <= Z - BOT && things.every(t => gap(t, x, z) >= BOT + 1);
        const clear = (ax, az, bx, bz) => {
            const n = ceil(hypot(bx - ax, bz - az) / 2) || 1;
            for (let i = 0; i <= n; i += 1) if (!open[round(az + ((bz - az) * i) / n) * across + round(ax + ((bx - ax) * i) / n)]) return false;
            return true;
        };
        // the closest place the ball can lie and the robot can still get to
        function spot(x, z, clearance = 0) {
            x = clamp(x, BOT + 2, X - BOT - 2);
            z = clamp(z, BOT + 1, Z - BOT);
            for (let r = 0; r < 60; r += 1.5) {
                for (let a = 0; a < 16; a += 1) {
                    const px = x + cos((a * PI) / 8) * r;
                    const pz = z + sin((a * PI) / 8) * r;
                    if (free(px, pz) && hypot(px - bot.x, pz - bot.z) >= clearance) return { x: px, z: pz };
                    if (!r) break;
                }
            }
            return { x: bot.x, z: bot.z };
        }

        function findPath(from, to) {
            if (clear(from.x, from.z, to.x, to.z)) return [{ x: from.x, z: from.z }, { x: to.x, z: to.z }];
            const cell = (x, z) => clamp(round(z / CELL), 0, rows - 1) * cols + clamp(round(x / CELL), 0, cols - 1);
            const at = i => ({ x: (i % cols) * CELL, z: floor(i / cols) * CELL });
            const near = p => {          // the free grid point next to where something really is
                const here = cell(p.x, p.z);
                if (grid[here]) return here;
                let best = -1, far = 1e9;
                for (let i = 0; i < grid.length; i += 1) {
                    if (!grid[i]) continue;
                    const q = at(i);
                    const d = hypot(q.x - p.x, q.z - p.z);
                    if (d < far) { far = d; best = i; }
                }
                return best;
            };
            const start = near(from);
            const goal = near(to);
            const cost = new Float32Array(cols * rows).fill(1e9);
            const total = new Float32Array(cols * rows);        // cost so far plus the straight line left to go
            const back = new Int32Array(cols * rows).fill(-1);
            const todo = [start];
            const guess = i => hypot((i % cols) * CELL - end.x, floor(i / cols) * CELL - end.z);
            const end = at(goal);
            cost[start] = 0;
            while (todo.length) {
                let k = 0, low = 1e9;
                for (let n = 0; n < todo.length; n += 1) if (total[todo[n]] < low) { low = total[todo[n]]; k = n; }
                const i = todo[k];
                todo[k] = todo[todo.length - 1];
                todo.pop();
                if (i === goal) break;
                const cx = i % cols, cz = floor(i / cols);
                for (let dz = -1; dz <= 1; dz += 1) {
                    for (let dx = -1; dx <= 1; dx += 1) {
                        const nx = cx + dx, nz = cz + dz, j = nz * cols + nx;
                        if ((!dx && !dz) || nx < 0 || nz < 0 || nx >= cols || nz >= rows || !grid[j]) continue;
                        const c = cost[i] + hypot(dx, dz) * CELL;
                        if (c < cost[j] - 0.01) {
                            if (!todo.includes(j)) todo.push(j);
                            cost[j] = c;
                            total[j] = c + guess(j);
                            back[j] = i;
                        }
                    }
                }
            }
            const all = [{ x: to.x, z: to.z }];
            for (let i = goal; i > -1 && i !== start; i = back[i]) all.unshift(at(i));
            all.unshift({ x: from.x, z: from.z });
            // pull it tight: from each corner go straight to the furthest point in sight
            const out = [all[0]];
            for (let i = 0; i < all.length - 1;) {
                let j = all.length - 1;
                while (j > i + 1 && !clear(all[i].x, all[i].z, all[j].x, all[j].z)) j -= 1;
                out.push(all[j]);
                i = j;
            }
            return out;
        }
        const len = p => p.slice(1).reduce((n, q, i) => n + hypot(q.x - p[i].x, q.z - p[i].z), 0);

        // ---------------- moving the ball ----------------
        function throwBall(to, high = 16, hops = 1) {
            path = null;
            reach = 0;
            rest = 0;
            if (still()) {
                Object.assign(ball, to, { y: 0, hop: null });
                pose();
                draw();
                return;
            }
            const far = hypot(to.x - ball.x, to.z - ball.z);
            ball.hop = { fx: ball.x, fz: ball.z, tx: to.x, tz: to.z, t: 0, far, high, hops, time: hops > 1 ? 0.5 + far / 130 : 0.3 + far / 400 };
        }
        // a block went off right beside the ball: let it hop off, still in view, so that what is missing shows
        function hopOff() {
            if (hypot(ball.x - bot.x, ball.z - bot.z) > 58 || ball.hop) return;
            let best = null, far = 50;
            for (let n = 0; n < 80; n += 1) {
                const a = has.box ? bot.a + (Math.random() - 0.5) * 3 : bot.a + bot.head + (Math.random() - 0.5) * 0.9;
                const d = 50 + Math.random() * 130;
                const p = { x: bot.x + cos(a) * d, z: bot.z + sin(a) * d };
                if (d > far && free(p.x, p.z)) { far = d; best = p; }
            }
            if (best) throwBall(best, 18, 2);
        }
        // a new place some way off, better if something stands in between
        function elsewhere() {
            let best = null, score = -1;
            for (let n = 0; n < 60; n += 1) {
                const p = { x: BOT + 4 + Math.random() * (X - BOT * 2 - 8), z: BOT + 2 + Math.random() * (Z - BOT * 2 - 4) };
                if (!free(p.x, p.z)) continue;
                const d = hypot(p.x - bot.x, p.z - bot.z);
                if (d < 40 || hypot(p.x - ball.x, p.z - ball.z) < 34) continue;
                const s = min(d, X * 0.55) + (clear(bot.x, bot.z, p.x, p.z) ? 0 : 70) + Math.random() * 30;
                if (s > score) { score = s; best = p; }
            }
            return best || spot(X - bot.x, Z - bot.z);
        }
        function hopping(dt) {
            const h = ball.hop;
            if (!h) return;
            h.t = min(1, h.t + dt / h.time);
            const go = h.hops > 1 ? 1 - (1 - h.t) ** 1.7 : h.t;
            ball.x = h.fx + (h.tx - h.fx) * go;
            ball.z = h.fz + (h.tz - h.fz) * go;
            const k = h.t * h.hops;
            const n = min(h.hops - 1, floor(k));
            ball.y = h.high * 0.45 ** n * 4 * (k - n) * (1 - (k - n));
            // it goes over a crate or the robot, never through them
            if (things.some(t => t.kind === 'crate' && gap(t, ball.x, ball.z) < BALL)) ball.y = max(ball.y, 8);
            const off = hypot(ball.x - bot.x, ball.z - bot.z) / 20;
            if (off < 1) ball.y = max(ball.y, 32 * (1 - off * off));
            ball.spin -= (h.far / h.time) * dt / BALL;
            if (h.t >= 1) {
                ball.y = 0;
                ball.hop = null;
            }
        }

        // ---------------- the robot's day ----------------
        const seen = () => abs(turn(bot.a + bot.head, atan2(ball.z - bot.z, ball.x - bot.x))) < Math.atan(EW / 2 / FAR) - 0.08;

        function step(dt) {
            clock += dt;
            bot.home = null;
            if (!hold) hopping(dt);
            const toBall = atan2(ball.z - bot.z, ball.x - bot.x);
            const found = has.box && seen();
            spotted = found ? spotted + dt : has.box && path ? spotted : 0;
            noise = has.picture ? 0 : noise + dt;

            // the head follows the ball once it is found; without a picture it swings about, looking for one
            let look = 0;
            if (!has.picture) look = sin(clock * 1.7) * 0.75;
            else if (has.box) look = clamp(turn(bot.a, toBall), -1.25, 1.25);
            else look = bot.head;
            bot.head += clamp(look - bot.head, -3.4 * dt, 3.4 * dt);

            const can = has.path && spotted > 0.35 && !ball.hop && !hold;
            if (can && !path) {
                path = findPath(bot, ball);
                reach = 0;
            } else if (!has.path || !spotted) path = null;
            if (path) reach = min(1, reach + dt / 0.55);
            else reach = 0;

            const off = turn(bot.a, toBall);
            if (has.drive && !path && (!spotted || abs(off) > 0.5)) {
                bot.a += clamp(off, -2.6 * dt, 2.6 * dt);      // turns until the ball is well in view
                bot.roll += dt * 14;
            }
            if (has.drive && path && reach >= 1) drive(dt);
            bot.hop = max(0, bot.hop - dt * 2.6);
            bot.lunge = max(0, bot.lunge - dt * 4);
            const d = hypot(ball.x - bot.x, ball.z - bot.z);
            const want = seen() ? max(0, EH * SKYLINE - (EH - 5 - (EYE * FAR) / max(14, d))) : 0;
            tilt += (want - tilt) * min(1, dt * 6);
        }

        function drive(dt) {
            const left = len(path);
            if (left <= BOT + BALL + 2) {
                // there: a small hop, a moment beside the ball, then a nudge that sends it off again
                const off = turn(bot.a, atan2(ball.z - bot.z, ball.x - bot.x));
                bot.a += clamp(off, -5 * dt, 5 * dt);
                if (!rest) bot.hop = 1;
                rest += dt;
                if (rest > 1.6) {
                    bot.lunge = 1;
                    throwBall(elsewhere(), 22, 3);
                }
                return;
            }
            let go = SPEED * dt;
            for (let n = 0; go > 0 && n < 4 && path.length > 1; n += 1) {
                const [, to] = path;
                const dx = to.x - bot.x, dz = to.z - bot.z;
                const far = hypot(dx, dz);
                if (far < 0.4) {
                    path.splice(1, 1);
                    continue;
                }
                const off = turn(bot.a, atan2(dz, dx));
                if (abs(off) > 0.5) {
                    bot.a += clamp(off, -4.4 * dt, 4.4 * dt);
                    bot.roll += dt * 10;
                    break;
                }
                bot.a += off * min(1, dt * 9);
                const by = min(go, far, max(0.2, left - BOT - BALL - 1.5));
                bot.x += (dx / far) * by;
                bot.z += (dz / far) * by;
                bot.roll += by;
                go -= max(by, 0.2);
                path[0] = { x: bot.x, z: bot.z };
                const last = trail[trail.length - 1];
                if (!last || hypot(last.x - bot.x, last.z - bot.z) > 3) {
                    trail.push({ x: bot.x, z: bot.z, a: bot.a });
                    if (trail.length > 46) trail.shift();
                }
            }
        }

        // the still picture without motion: as far along as the blocks that are on would get it
        function pose() {
            if (!grid) return;
            if (ball.hop) Object.assign(ball, { x: ball.hop.tx, z: ball.hop.tz, y: 0, hop: null });
            if (!bot.home) bot.home = { x: bot.x, z: bot.z };
            Object.assign(bot, bot.home, { lunge: 0, hop: 0 });
            trail = [];
            path = null;
            spotted = has.box ? 1 : 0;
            noise = has.picture ? 0 : 1;
            reach = 1;
            const way = findPath(bot, ball);
            const face = p => atan2(p[1].z - p[0].z, p[1].x - p[0].x);
            bot.a = face(way);
            if (has.drive) {
                let go = min(len(way) * 0.3, max(0, len(way) - 24));
                while (go > 0 && way.length > 1) {
                    const far = hypot(way[1].x - way[0].x, way[1].z - way[0].z);
                    bot.a = face(way);
                    const by = min(3, go, far);
                    trail.push({ x: way[0].x, z: way[0].z, a: bot.a });
                    if (far <= by) way.shift();
                    else way[0] = { x: way[0].x + cos(bot.a) * by, z: way[0].z + sin(bot.a) * by };
                    go -= by;
                }
                Object.assign(bot, way[0]);
            }
            if (has.path) path = way;
            bot.head = has.picture ? clamp(turn(bot.a, atan2(ball.z - bot.z, ball.x - bot.x)), -1, 1) : 0.7;
            tilt = has.picture ? max(0, EH * SKYLINE - (EH - 5 - (EYE * FAR) / max(14, hypot(ball.x - bot.x, ball.z - bot.z)))) : 0;
        }

        // ---------------- drawing: the floor ----------------
        const A = u32('#33486e'), B = u32('#3a5179');
        const LA = u32('#4c6a97'), LB = u32('#5675a3');
        const LINE = u32('#2b3d60'), LLINE = u32('#40597f');
        const VOID = u32('#0e182c');

        function paintGround() {
            ground = bitmap(W, H);
            lit = bitmap(W, H);
            ground.buf.fill(VOID);
            lit.buf.fill(VOID);
            const wallTop = oy - round(WALL * cos(PITCH) * u);
            const [SEAM, WALLED, RIM, RAIL] = ['#1b2947', '#22335a', '#2a3d69', '#4b6b8f'].map(u32);
            const x0 = round(ox), x1 = round(ox + X * u);
            const down = sin(PITCH) * u;
            for (let y = 0; y < H; y += 1) {
                for (let x = x0; x < x1; x += 1) {
                    if (y < oy) {
                        if (y < wallTop) continue;
                        // a wall of wide panels, with a rail along the top
                        const c = y === wallTop ? RAIL : y === wallTop + 1 ? RIM : (x - x0) % 24 === 0 ? SEAM : WALLED;
                        ground.set(x, y, c);
                        lit.set(x, y, c);
                        continue;
                    }
                    const wz = (y + 0.5 - oy) / down;
                    if (wz > Z) {
                        if (y < oy + Z * down + 4) {
                            ground.set(x, y, WALLED);
                            lit.set(x, y, WALLED);
                        }
                        continue;
                    }
                    const wx = (x + 0.5 - ox) / u;
                    const odd = (floor(wx / TILE) + floor(wz / TILE)) & 1;
                    const seam = wx % TILE < 1 / u || wz % TILE < 1 / down;
                    ground.set(x, y, seam ? LINE : odd ? A : B);
                    lit.set(x, y, seam ? LLINE : odd ? LA : LB);
                }
            }
            for (let x = x0; x < x1; x += 1) {
                ground.set(x, oy, LINE);
                lit.set(x, oy, LINE);
            }
        }

        const flat = (x, z) => [ox + x * u, oy + z * sin(PITCH) * u];

        // the dots of the path, counted back from the ball so they stand still while the robot eats them
        function eachDot(gapLength, visit) {
            if (!path) return;
            const total = len(path);
            const shown = total * reach;
            for (let i = path.length - 1, s = 0, next = BALL + 5; i > 0; i -= 1) {
                const a = path[i], b = path[i - 1];
                const far = hypot(a.x - b.x, a.z - b.z);
                while (next <= s + far) {
                    const k = (next - s) / (far || 1);
                    const fromBot = total - next;
                    if (fromBot > BOT + 2 && fromBot <= shown) visit(a.x + (b.x - a.x) * k, a.z + (b.z - a.z) * k);
                    next += gapLength;
                }
                s += far;
            }
        }

        function corners(c, x0, y0, x1, y1, arm, color) {
            c.fillStyle = color;
            [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]].forEach(([x, y, dx, dy]) => {
                c.fillRect(dx > 0 ? x : x - arm + 1, y, arm, 1);
                c.fillRect(x, dy > 0 ? y : y - arm + 1, 1, arm);
            });
        }

        const bright = id => glow === id && (still() || id === 'camera' || floor(clock * 4) % 2 === 0);

        // every part of the robot, where it stands now
        function robot(ang) {
            const push = sin(bot.lunge * PI) * 5;
            const m = M.mul(M.move(bot.x + cos(bot.a) * push, abs(sin(bot.hop * PI * 2)) * 4, bot.z + sin(bot.a) * push), M.ry(-bot.a));
            const h = M.mul(m, M.ry(-bot.head));
            const list = base.map((part, i) => [part, m, { part: 40 + (i > 2 ? 2 : i) }]);
            list.push([headBox, h, { part: 44 }], [visor, h, { part: 44 }], [mast, h, { part: 45 }]);
            const blink = has.picture && !still() && clock % 3.9 < 0.12;
            const sideways = sin(ang) < 0.4;     // seen from the front it has two eyes, otherwise the one on its side
            if (!blink) eye.slice(sideways ? 2 : 0, sideways ? 3 : 2).forEach(mesh => list.push([has.picture ? mesh : { ...mesh, ramp: BLIND }, h, { part: 44, shadow: false }]));
            // the lamp is lit while orders reach the wheels
            list.push([has.drive ? lamp : { ...lamp, ramp: BLIND }, M.mul(h, M.move(-2, 28.6, 0)), { part: 45 }]);
            return list;
        }
        // a light line around the robot, one pixel outside its dark one. It goes under the scene, so
        // whatever stands in front of the robot hides it too.
        function edge(parts) {
            alone.begin();
            parts.forEach(([mesh, m, { part }]) => alone.draw(mesh, m, { part, shadow: false }));
            const own = alone.end();
            const c = rim.getContext('2d');
            c.globalCompositeOperation = 'source-over';
            c.clearRect(0, 0, W, H);
            [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => c.drawImage(own, dx, dy));
            c.globalCompositeOperation = 'source-in';
            c.fillStyle = '#a9cbe4';
            c.fillRect(0, 0, W, H);
            g.drawImage(rim, 0, 0);
        }

        function drawFloor() {
            const F = frame.buf;
            F.set(ground.buf);
            const ang = bot.a + bot.head;
            const down = sin(PITCH) * u;
            // where the camera looks: a wedge of light on the floor
            if (has.picture) {
                const fx = cos(ang), fz = sin(ang);
                const half = EW / 2 / FAR;
                const far = 150;
                const y1 = min(H, ceil(oy + Z * down));
                const x0 = round(ox), x1 = min(W, round(ox + X * u));
                const more = bright('camera') ? 0.4 : 0;
                for (let y = max(0, oy + 1); y < y1; y += 1) {
                    const dz = (y + 0.5 - oy) / down - bot.z;
                    for (let x = x0; x < x1; x += 1) {
                        const dx = (x + 0.5 - ox) / u - bot.x;
                        const d = dx * fx + dz * fz;
                        if (d < 6 || abs(dz * fx - dx * fz) > d * half) continue;
                        if (1 - d / far + more > th(x, y)) F[y * W + x] = lit.buf[y * W + x];
                    }
                }
            }
            // tracks
            trail.forEach((p, i) => {
                if (trail.length > 40 && i < trail.length - 40 && i % 2) return;
                [-7.5, 7.5].forEach(side => {
                    const [x, y] = flat(p.x - sin(p.a) * side, p.z + cos(p.a) * side);
                    frame.set(x, y, LINE);
                    frame.set(x + 1, y, LINE);
                });
            });
            const pathColor = u32(bright('planner') ? '#f4f4f4' : CYAN);
            const pathEdge = u32('#1c3558');
            eachDot(7, (x, z) => {
                const [sx, sy] = flat(x, z);
                for (let dy = -1; dy <= 1; dy += 1) for (let dx = -1; dx <= 2; dx += 1) frame.set(sx + dx, sy + dy, pathEdge);
                frame.set(sx, sy, pathColor);
                frame.set(sx + 1, sy, pathColor);
                frame.set(sx, sy - 1, pathColor);
                frame.set(sx + 1, sy - 1, pathColor);
            });
            frame.done();
            g.drawImage(frame.c, 0, 0);

            view.begin();
            things.forEach(t => {
                const m = M.move(t.x, 0, t.z);
                if (t.kind === 'crate') view.draw(crate, m);
                else cone.forEach(part => view.draw(part, m, { part: t.part }));
            });
            view.draw(ballMesh, M.mul(M.move(ball.x, BALL + ball.y, ball.z), M.ry(0.5), M.rz(ball.spin)));
            const parts = robot(ang);
            parts.forEach(([mesh, m, opt]) => view.draw(mesh, m, opt));
            view.end();
            edge(parts);
            g.drawImage(view.canvas, 0, 0);

            const at = view.project(ball.x, BALL + ball.y, ball.z);
            if (has.box && spotted > 0) {
                const r = round(BALL * u + 4 + max(0, 0.25 - spotted) * 40);
                corners(g, round(at.x) - r, round(at.y) - r, round(at.x) + r, round(at.y) + r, 4, bright('detector') ? '#f4f4f4' : LIME);
            }
            if (!has.picture) {
                // it cannot see: a question mark over its head
                const top = view.project(bot.x, 33, bot.z);
                const x = round(clamp(top.x, 6, W - 8)), y = max(1, round(top.y) - 11);
                g.fillStyle = '#1a1c2c';
                g.fillRect(x - 4, y, 9, 11);
                g.fillRect(x - 5, y + 1, 11, 9);
                g.fillStyle = '#f4f4f4';
                g.fillRect(x - 4, y + 1, 9, 9);
                g.fillStyle = '#b13e53';
                [[-1, 2, 3, 1], [-2, 3, 1, 1], [1, 3, 1, 2], [0, 5, 1, 1], [0, 7, 1, 1]].forEach(([a, b, w, k]) => g.fillRect(x + a, y + b, w, k));
            }
        }

        // ---------------- drawing: through its camera ----------------
        const SKY = u32('#0e182c');
        const WALLS = ['#1b2947', '#22335a', '#2a3d69'].map(u32);
        const FLOORS = [['#22324f', '#2c4064', '#3b5480', '#4c6a97'], ['#263858', '#32476f', '#43608d', '#5675a3']].map(r => r.map(u32));
        const LINES = u32('#2b3d60');
        const CONES = ['#8f3350', '#c94a48', '#ef7d57'].map(u32);
        const BAND = ['#94b0c2', '#d3dde6', '#f4f4f4'].map(u32);
        const BALLS = ['#b86f3c', '#e59a4f', '#ffcd75', '#ffe6b0', '#fff6dc'].map(u32);
        const STRIPE = ['#b13e53', '#ef7d57', '#f8a466'].map(u32);
        const CRATES = { front: u32('#6b4a63'), side: u32('#5b3f59'), top: u32('#8a6478'), edge: u32('#4a3350'), rim: u32('#a98292') };
        const INK = u32('#1a1c2c');
        const SHADE = u32('#25375a');

        function drawEyes() {
            const w = EW, h = EH;
            const px = eyes.buf;
            if (!has.picture) {
                // static, which settles into a dark screen
                const live = clamp(1 - noise / 0.7, 0.1, 1);
                const seed = still() ? 3 : floor(clock * (noise < 0.7 ? 14 : 5));
                for (let i = 0; i < px.length; i += 1) {
                    const n = kit.art.hash(i % w, floor(i / w), seed);
                    px[i] = n < live * 0.5 ? (n < live * 0.2 ? 0xffc2b094 : 0xff6d5745) : 0xff1b120c;
                }
                eyes.done();
                e.drawImage(eyes.c, 0, 0);
                const text = 'no picture';
                const x = round((w - wide(text)) / 2), y = round(h / 2) - 3;
                e.fillStyle = '#0c121b';
                e.fillRect(x - 4, y - 4, wide(text) + 8, 13);
                write(e, text, x, y, '#f4f4f4');
                return;
            }
            const ang = bot.a + bot.head;
            const fx = cos(ang), fz = sin(ang), rx = -fz, rz = fx;
            const cx = bot.x + fx * 5, cz = bot.z + fz * 5;
            const horizon = h * SKYLINE - tilt + (bot.hop ? sin(bot.hop * PI * 2) : 0);
            const row = (y, d) => horizon + ((EYE - y) * FAR) / d;
            const put = (x, y, c) => { if (x >= 0 && y >= 0 && x < w && y < h) px[y * w + x] = c; };

            for (let x = 0; x < w; x += 1) {
                const k = (x + 0.5 - w / 2) / FAR;
                const dx = fx + rx * k, dz = fz + rz * k;
                const tx = dx > 0 ? (X - cx) / dx : dx < 0 ? -cx / dx : 1e9;
                const tz = dz > 0 ? (Z - cz) / dz : dz < 0 ? -cz / dz : 1e9;
                const d = max(2, min(tx, tz));
                const along = tx < tz ? cz + dz * d : cx + dx * d;
                const top = round(row(WALL + 9, d)), foot = round(row(0, d));
                const shade = tx < tz ? WALLS[1] : WALLS[2];
                for (let y = 0; y < h; y += 1) {
                    const i = y * w + x;
                    if (y < top) { px[i] = SKY; continue; }
                    if (y < foot) {
                        px[i] = y === top ? 0xff8f6b4b : ((along % 24) + 24) % 24 < 0.35 + d / FAR ? WALLS[0] : shade;
                        continue;
                    }
                    const deep = (EYE * FAR) / (y + 0.5 - horizon);
                    const wx = cx + dx * deep, wz = cz + dz * deep;
                    const odd = (floor(wx / TILE) + floor(wz / TILE)) & 1;
                    const ax = ((wx % TILE) + TILE) % TILE, az = ((wz % TILE) + TILE) % TILE;
                    px[i] = deep < 90 && (ax < deep / FAR || az < deep / FAR) ? LINES : pick(FLOORS[odd], 3.2 - deep / 48, x, y);
                }
            }
            const look = (x, z) => ({ d: (x - cx) * fx + (z - cz) * fz, s: (x - cx) * rx + (z - cz) * rz });

            const cyan = u32(bright('planner') ? '#f4f4f4' : CYAN);
            eachDot(7, (x, z) => {
                const p = look(x, z);
                if (p.d < 8) return;
                const sx = w / 2 + (p.s * FAR) / p.d, sy = row(0, p.d);
                const bw = max(1, round((2.6 * FAR) / p.d)), bh = max(1, round((1.4 * FAR) / p.d));
                for (let b = 0; b < bh; b += 1) for (let a = 0; a < bw; a += 1) put(round(sx - bw / 2) + a, round(sy - bh / 2) + b, cyan);
            });

            const list = [...things, ball].map(t => ({ t, ...look(t.x, t.z) })).sort((a, b) => b.d - a.d);
            let mark = null;
            list.forEach(({ t, d, s }) => {
                if (t.kind === 'crate') return seeCrate(t);
                if (d < 7) return undefined;
                const mid = w / 2 + (s * FAR) / d;
                const k = FAR / d;
                if (t === ball) {
                    const r = BALL * k;
                    const gy = row(0, d);
                    for (let y = -ceil(r * 0.3); y <= r * 0.3; y += 1) for (let x = -ceil(r); x <= r; x += 1) if ((x / r) ** 2 + (y / (r * 0.3)) ** 2 < 1) put(round(mid + x), round(gy + y), SHADE);
                    const cy = row(BALL + ball.y, d);
                    for (let y = floor(cy - r - 1); y <= cy + r + 1; y += 1) {
                        for (let x = floor(mid - r - 1); x <= mid + r + 1; x += 1) {
                            const nx = (x + 0.5 - mid) / r, ny = (y + 0.5 - cy) / r;
                            const q = hypot(nx, ny);
                            if (q > 1 + 0.9 / r) continue;
                            const nz = Math.sqrt(max(0, 1 - q * q));
                            const light = clamp(0.3 - nx * 0.35 - ny * 0.62 + nz * 0.42, 0, 1);
                            const band = r > 3.5 && abs(ny * cos(ball.spin) + nx * sin(ball.spin)) < 0.17;
                            put(x, y, q > 1 && r > 2.5 ? INK : band ? pick(STRIPE, light * 2, x, y) : pick(BALLS, light * 4, x, y));
                        }
                    }
                    mark = { x: mid, y: cy, r };
                    return undefined;
                }
                for (let y = floor(row(14, d)); y <= ceil(row(0, d)); y += 1) {
                    const up = EYE - ((y + 0.5 - horizon) * d) / FAR;
                    if (up > 14 || up < -0.6) continue;
                    const half = (up < 1.8 ? 6.4 : 4.6 - (up / 14) * 3.7) * k;
                    for (let x = floor(mid - half - 1); x <= mid + half + 1; x += 1) {
                        const q = (x + 0.5 - mid) / half;
                        if (abs(q) > 1 + 0.9 / half) continue;
                        const c = up > 6 && up < 9.6 ? BAND : CONES;
                        put(x, y, abs(q) > 1 ? INK : c[q < -0.35 ? 2 : q < 0.45 ? 1 : 0]);
                    }
                }
                return undefined;
            });

            // column by column: a low box, its front and its top
            function seeCrate(t) {
                const x0 = t.x - 9, x1 = t.x + 9, z0 = t.z - 7, z1 = t.z + 7;
                for (let x = 0; x < w; x += 1) {
                    const k = (x + 0.5 - w / 2) / FAR;
                    const dx = fx + rx * k || 1e-6, dz = fz + rz * k || 1e-6;
                    const a = [(x0 - cx) / dx, (x1 - cx) / dx].sort((p, q) => p - q);
                    const b = [(z0 - cz) / dz, (z1 - cz) / dz].sort((p, q) => p - q);
                    const near = max(a[0], b[0]), far = min(a[1], b[1]);
                    if (near > far || near < 2) continue;
                    const side = a[0] > b[0];
                    const along = side ? (cz + dz * near - z0) / 14 : (cx + dx * near - x0) / 18;
                    const back = round(row(8, far)), front = round(row(8, near)), foot = round(row(0, near));
                    for (let y = max(0, back - 1); y < min(h, foot + 1); y += 1) {
                        let c;
                        if (y < back || y === foot) c = INK;
                        else if (y < front) c = CRATES.top;
                        else if (y === front) c = CRATES.rim;
                        else c = along < 0.09 || along > 0.91 || foot - y < (1.4 * FAR) / near || y - front < (1.2 * FAR) / near ? (side ? CRATES.side : CRATES.front) : CRATES.edge;
                        px[y * w + x] = c;
                    }
                }
                return undefined;
            }

            eyes.done();
            e.drawImage(eyes.c, 0, 0);
            if (has.box && spotted > 0 && mark && mark.x > -4 && mark.x < w + 4) {
                const r = max(5, round(mark.r + 3 + max(0, 0.25 - spotted) * 60));
                const x0 = max(1, round(mark.x) - r), x1 = min(w - 2, round(mark.x) + r);
                const y0 = max(1, round(mark.y) - r), y1 = min(h - 2, round(mark.y) + r);
                const color = bright('detector') ? '#f4f4f4' : LIME;
                corners(e, x0, y0, x1, y1, max(3, min(7, round(r * 0.6))), color);
                const ty = y0 > 24 ? y0 - 9 : min(h - 9, y1 + 2);
                const tx = clamp(x0, 1, w - 18);
                e.fillStyle = color;
                e.fillRect(tx, ty, wide('ball') + 4, 8);
                write(e, 'ball', tx + 2, ty + 2, '#1a1c2c');
            }
        }

        function draw() {
            if (!frame) return;         // no room yet: the panel is not laid out
            drawFloor();
            drawEyes();
        }

        // ---------------- size ----------------
        function fit(canvas, target) {
            const pane = canvas.parentElement;
            const dpr = window.devicePixelRatio || 1;
            const k = max(1, round(target * dpr));      // whole device pixels per art pixel
            const w = ceil((pane.clientWidth * dpr) / k), h = ceil((pane.clientHeight * dpr) / k);
            canvas.style.width = `${(w * k) / dpr}px`;
            canvas.style.height = `${(h * k) / dpr}px`;
            return [w, h];
        }
        function size() {
            const [w, h] = fit(floorCanvas, 2);
            const [ew, eh] = fit(eyesCanvas, 2);
            if (!w || !h || !ew || !eh || (w === W && h === H && ew === EW && eh === EH)) return;
            [W, H, EW, EH] = [w, h, ew, eh];
            floorCanvas.width = W;
            floorCanvas.height = H;
            eyesCanvas.width = EW;
            eyesCanvas.height = EH;
            u = W < 170 ? 0.86 : 1;
            const wall = round(WALL * cos(PITCH) * u);
            ox = 3;
            oy = max(wall + 2, round(H * 0.17));
            X = (W - 6) / u;
            Z = (H - oy - 6) / (sin(PITCH) * u);
            view = P.view({ w: W, h: H, unit: u, cx: ox, cy: oy, pitch: PITCH });
            alone = P.view({ w: W, h: H, unit: u, cx: ox, cy: oy, pitch: PITCH });
            rim = document.createElement('canvas');
            rim.width = W;
            rim.height = H;
            frame = bitmap(W, H);
            eyes = bitmap(EW, EH);
            paintGround();
            // as many things in the way as there is room for
            things = X < 175
                ? [{ kind: 'crate', x: X * 0.52, z: Z * 0.5 }]
                : [{ kind: 'crate', x: X * 0.44, z: Z * 0.56 }, { kind: 'cone', x: X * 0.72, z: Z * 0.36 }];
            if (X > 280) things.push({ kind: 'cone', x: X * 0.2, z: Z * 0.26 }, { kind: 'crate', x: X * 0.62, z: Z * 0.76 });
            things.forEach((t, i) => { t.part = 60 + i; });
            cols = floor(X / CELL) + 1;
            rows = floor(Z / CELL) + 1;
            grid = new Uint8Array(cols * rows);
            for (let i = 0; i < grid.length; i += 1) grid[i] = free((i % cols) * CELL, floor(i / cols) * CELL) ? 1 : 0;
            across = ceil(X) + 1;
            open = new Uint8Array(across * (ceil(Z) + 1));
            for (let i = 0; i < open.length; i += 1) open[i] = free(i % across, floor(i / across)) ? 1 : 0;
            Object.assign(bot, spot(X * 0.13, Z * 0.58), { a: 0, head: 0, home: null });
            Object.assign(ball, spot(X * 0.86, Z * 0.52), { y: 0, hop: null });
            path = null;
            trail = [];
            spotted = 0;
            rest = 0;
            if (still()) pose();
            draw();
        }

        // ---------------- the visitor's hand on the ball ----------------
        const where = event => {
            const b = floorCanvas.getBoundingClientRect();
            const p = view.unproject(((event.clientX - b.left) / b.width) * W, ((event.clientY - b.top) / b.height) * H, 0);
            return spot(p.x, p.z, BOT + BALL + 6);
        };
        let press = null;
        floorCanvas.addEventListener('pointerdown', event => {
            if (event.button || event.isPrimary === false) return;      // one finger at a time
            press = { x: event.clientX, y: event.clientY, moved: false };
        });
        floorCanvas.addEventListener('pointermove', event => {
            if (!press || press.up || event.isPrimary === false) return;
            if (event.pointerType === 'mouse' && !event.buttons) {      // the button was let go outside
                press = null;
                hold = false;
                return;
            }
            if (!press.moved && hypot(event.clientX - press.x, event.clientY - press.y) < 6) return;
            // on a phone an up or down swipe is a scroll (touch-action: pan-y) and never gets here
            if (!press.moved) floorCanvas.setPointerCapture?.(event.pointerId);
            press.moved = true;
            hold = true;
            path = null;
            rest = 0;
            Object.assign(ball, where(event), { y: 0, hop: null });
            if (still()) {
                pose();
                draw();
            }
        });
        floorCanvas.addEventListener('pointerup', event => {
            if (event.isPrimary === false) return;
            hold = false;
            if (press) press.up = true;
        });
        floorCanvas.addEventListener('pointercancel', event => {
            if (event.isPrimary === false) return;
            hold = false;
            press = null;
        });
        floorCanvas.addEventListener('click', event => {
            const dragged = press?.moved;
            press = null;
            if (!dragged) throwBall(where(event), 14);
        });

        size();
        return {
            step(dt) {
                step(dt);
                draw();
            },
            size,
            get ready() { return !!frame; },
            move: () => throwBall(elsewhere(), 20, 1),
            glow(id) {
                glow = id;
                if (still()) draw();
            },
            refresh() {
                if (still()) {
                    pose();
                    draw();
                } else if (!has.drive && has.picture) hopOff();
            }
        };
    }

    // =================================================================
    //  The wires: where they run, what travels on them
    // =================================================================
    // small pictures of what each topic carries, 12 x 12, drawn from [x, y, w, h, colour]
    const CARGO = [
        [[0, 1, 13, 10, '#f4f4f4'], [1, 2, 11, 8, '#29366f'], [5, 4, 4, 4, '#ffcd75']],
        [[0, 0, 12, 12, '#14213a'], [0, 0, 4, 2, '#a7f070'], [0, 0, 2, 4, '#a7f070'], [8, 0, 4, 2, '#a7f070'], [10, 0, 2, 4, '#a7f070'], [0, 10, 4, 2, '#a7f070'], [0, 8, 2, 4, '#a7f070'], [8, 10, 4, 2, '#a7f070'], [10, 8, 2, 4, '#a7f070'], [4, 4, 4, 4, '#ffcd75']],
        [[-1, 0, 14, 12, '#73eff7'], [0, 1, 12, 10, '#0b1424'], [1, 8, 2, 2, '#73eff7'], [4, 6, 2, 2, '#73eff7'], [7, 4, 2, 2, '#73eff7'], [9, 2, 2, 2, '#ffcd75']],
        [[-1, 0, 14, 12, '#ffcd75'], [0, 1, 12, 10, '#0b1424'], [5, 3, 2, 2, '#ffcd75'], [4, 5, 4, 2, '#ffcd75'], [3, 7, 6, 2, '#ffcd75']]
    ];
    const make = (tag, parent, attrs = {}) => {
        const el = document.createElementNS(NS, tag);
        Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
        parent.append(el);
        return el;
    };
    let gw = 0, gh = 0;         // size of the block area
    let socket = { x: 0, y: 0 };

    function buildWires() {
        wires.forEach(w => {
            w.back = make('path', svg, { class: 'wire wire--edge' });
            w.line = make('path', svg, { class: 'wire' });
            w.hit = make('path', svg, { class: 'wire--hit' });
            w.line.style.setProperty('--topic', w.color);
            w.cargo = [0, 0.5].map(t => {
                const el = make('g', svg);
                CARGO[w.i].forEach(([x, y, width, height, fill]) => make('rect', el, { x: x - 6, y: y - 6, width, height, fill }));
                return { el, t: (t + w.i * 0.17) % 1 };
            });
            const put = (cls, tag = 'i') => {
                const el = document.createElement(tag);
                el.className = cls;
                el.style.setProperty('--topic', w.color);
                if (tag === 'i') el.setAttribute('aria-hidden', 'true');
                graph.append(el);
                return el;
            };
            w.out = put('port');
            w.in = put(w.to ? 'port port--in' : 'port port--in port--robot');
            w.plug = put('plug');
            w.tag = put('topic', 'button');
            w.tag.type = 'button';
            w.tag.textContent = w.topic;
            w.from.el.after(w.tag);         // so Tab goes along the chain: block, wire, block
            w.hit.addEventListener('click', () => plug(w, false));
            w.tag.addEventListener('click', () => plug(w, !w.plugged));
            [w.hit, w.tag, w.plug].forEach(el => {
                el.addEventListener('pointerenter', () => w.tag.classList.add('is-near'));
                el.addEventListener('pointerleave', () => w.tag.classList.remove('is-near'));
            });
            holdable(w.plug, {
                loose: () => !w.plugged,
                start: () => {
                    w.plugged = false;
                    changed();
                },
                move: (x, y) => {
                    w.hand = { x, y };
                    aimAt(w);
                    layout();
                },
                end: () => dropPlug(w),
                tap: () => plug(w, !w.plugged)
            });
            // the block's own output port works as a handle too, while its wire hangs loose
            holdable(w.out, {
                loose: () => true,
                ready: () => !w.plugged,
                move: (x, y) => {
                    w.hand = { x, y };
                    aimAt(w);
                    layout();
                },
                end: () => dropPlug(w),
                tap: () => { if (!w.plugged) plug(w, true); }
            });
        });
    }

    function plug(w, on) {
        if (w.plugged === on) return;
        w.last = { ...w.end };
        w.plugged = on;
        w.settle = still() ? 0 : 1;
        changed();
        layout();
    }

    // which input is under the plug: a block, or the robot itself
    function under(p) {
        const inside = (x, y, wide2, high, pad) => p.x > x - pad && p.y > y - pad && p.x < x + wide2 + pad && p.y < y + high + pad;
        const node = nodes.find(n => inside(n.x, n.y, n.w, n.h, 16));
        if (node) return { node };
        if (hypot(p.x - socket.x, p.y - socket.y) < 40 || p.y < socket.y) return { robot: true };
        return null;
    }
    const fits = (w, hit) => hit && (w.to ? hit.node === w.to : !!hit.robot);
    function aimAt(w) {
        const hit = under(w.hand);
        nodes.forEach(n => n.el.classList.toggle('is-target', n === w.to && !!fits(w, hit)));
        w.in.classList.toggle('is-target', !!fits(w, hit));
        w.in.classList.add('is-wanted');
    }
    function dropPlug(w) {
        const hit = w.hand && under(w.hand);
        w.last = { ...(w.hand || w.end) };
        w.hand = null;
        w.settle = still() ? 0 : 1;
        nodes.forEach(n => n.el.classList.remove('is-target'));
        w.in.classList.remove('is-target', 'is-wanted');
        if (fits(w, hit)) {
            w.plugged = true;
            changed();
        } else if (hit?.node && hit.node !== w.from) {
            const wants = wires.find(o => o.to === hit.node);
            say(wants ? `Wrong input: ${hit.node.name} ${hit.node === motors ? 'take' : 'takes'} ${wants.topic}, not ${w.topic}.` : 'Camera has no input: the chain starts there.');
        } else if (hit?.robot) say(`Wrong input: the robot takes /cmd_vel, not ${w.topic}.`);
        layout();
    }

    // Dragging that never fights the page. A mouse drags at once. A finger drags after a sideways
    // start or a short hold; an up or down swipe stays a scroll.
    function holdable(el, on) {
        let grab = null;
        let timer = 0;
        const begin = () => {
            grab.live = true;
            el.classList.add('is-held');
            on.start?.();
        };
        const local = event => {
            const b = graph.getBoundingClientRect();
            return [event.clientX - b.left, event.clientY - b.top];
        };
        el.addEventListener('pointerdown', event => {
            if (event.button || event.isPrimary === false || (on.ready && !on.ready())) return;
            const b = graph.getBoundingClientRect();
            grab = { id: event.pointerId, x: event.clientX, y: event.clientY, live: false, touch: event.pointerType !== 'mouse', gx: b.left, gy: b.top };
            grab.from = on.from?.();
            el.setPointerCapture?.(event.pointerId);
            clearTimeout(timer);
            if (grab.touch && !on.loose?.()) timer = setTimeout(() => grab && !grab.live && begin(), 320);
        });
        el.addEventListener('pointermove', event => {
            if (!grab || event.pointerId !== grab.id) return;
            const dx = event.clientX - grab.x, dy = event.clientY - grab.y;
            if (!grab.live) {
                const any = !grab.touch || on.loose?.();
                if (any ? hypot(dx, dy) < 5 : abs(dx) < 9 || abs(dx) < abs(dy)) return;
                begin();
            }
            const [x, y] = local(event);
            on.move(x, y, dx, dy, grab.from);
        });
        const finish = cancelled => {
            clearTimeout(timer);
            if (!grab) return;
            const { live } = grab;
            grab = null;
            el.classList.remove('is-held');
            if (live) {
                el.dataset.dragged = '1';           // the click that follows a drag is not a press
                setTimeout(() => delete el.dataset.dragged, 60);
                on.end?.();
            } else if (!cancelled) on.tap?.();
        };
        el.addEventListener('pointerup', event => event.pointerId === grab?.id && finish(false));
        el.addEventListener('pointercancel', event => event.pointerId === grab?.id && finish(true));
        // once a drag has begun, keep the page from scrolling under it
        el.addEventListener('touchmove', event => { if (grab?.live && event.cancelable) event.preventDefault(); }, { passive: false });
        el.addEventListener('contextmenu', event => { if (grab?.touch) event.preventDefault(); });
    }

    // ---------------- routes ----------------
    const ports = node => (downward.matches
        ? { out: { x: node.x + node.w / 2, y: node.y + node.h + 2 }, in: { x: node.x + node.w / 2, y: node.y - 2 } }
        : { out: { x: node.x + node.w + 2, y: node.y + node.h / 2 }, in: { x: node.x - 2, y: node.y + node.h / 2 } });

    // from an output to an input with square corners; written for left to right, and turned for phones
    function route(w, p, q, hangs) {
        const swap = downward.matches;
        const a = swap ? { x: p.y, y: p.x } : p;
        const b = swap ? { x: q.y, y: q.x } : q;
        let list;
        if (hangs) list = [a, { x: b.x, y: a.y }, b];
        else if (!w.to && !swap) list = [a, { x: b.x, y: a.y }, b];                        // up to the robot
        else if (!w.to) list = [a, { x: a.x + 12, y: a.y }, { x: a.x + 12, y: b.y }, b];
        else if (b.x - a.x >= 14) {
            const mid = (a.x + b.x) / 2;
            list = [a, { x: mid, y: a.y }, { x: mid, y: b.y }, b];
        } else {
            const thick = swap ? w.from.w : w.from.h;
            const over = abs(a.y - b.y) > thick + 24 ? (a.y + b.y) / 2 : max(a.y, b.y) + thick / 2 + 14;
            list = [a, { x: a.x + 12, y: a.y }, { x: a.x + 12, y: over }, { x: b.x - 12, y: over }, { x: b.x - 12, y: b.y }, b];
        }
        return list.map(o => (swap ? { x: round(o.y), y: round(o.x) } : { x: round(o.x), y: round(o.y) }));
    }
    const loosePoint = out => (downward.matches ? { x: out.x + 26, y: out.y + 10 } : { x: out.x + 12, y: out.y + 28 });

    function pointAt(points, s) {
        for (let i = 1; i < points.length; i += 1) {
            const a = points[i - 1], b = points[i];
            const l = abs(a.x - b.x) + abs(a.y - b.y);
            if (s <= l && l) return { x: a.x + ((b.x - a.x) * s) / l, y: a.y + ((b.y - a.y) * s) / l };
            s -= l;
        }
        return points[points.length - 1];
    }

    // The topic's name goes beside its wire, wherever it covers no block and no other name.
    function placeTags() {
        const taken = nodes.map(n => ({ x: n.x - 2, y: n.y - 2, w: n.w + 4, h: n.h + 4 }));
        wires.forEach(w => {
            const [tw, h] = w.tagSize;
            const spots = [];
            const p = w.course;     // where the wire runs when it is in, so the name stays put when it is pulled
            const steps = p.slice(1).map((b, i) => ({ a: p[i], b, l: abs(b.x - p[i].x) + abs(b.y - p[i].y) })).sort((m, n) => n.l - m.l);
            steps.forEach(({ a, b, l }, i) => {
                if (l < 14 && i) return;
                (w.to ? [0.5, 0.3, 0.7, 0.15, 0.85, 0, 1] : [0.28, 0.34, 0.22, 0.5, 0.65]).forEach((k, n) => {
                    const x = a.x + (b.x - a.x) * k, y = a.y + (b.y - a.y) * k;
                    const cost = i * 6 + n * 2;
                    if (a.x === b.x) spots.push({ x: x + 9, y: y - h / 2, cost }, { x: x - 9 - tw, y: y - h / 2, cost: cost + 1 });
                    else spots.push({ x: x - tw / 2, y: y - h - 7, cost }, { x: x - tw / 2, y: y + 7, cost: cost + 1 });
                });
            });
            let best = null;
            spots.forEach(s => {
                s.x = clamp(s.x, 4, max(4, gw - tw - 6));
                s.y = clamp(s.y, 2, max(2, gh - h - 2));
                s.hidden = 0;
                taken.forEach(o => {
                    const ow = min(s.x + tw + 4, o.x + o.w) - max(s.x - 4, o.x);
                    const oh = min(s.y + h + 3, o.y + o.h) - max(s.y - 3, o.y);
                    if (ow > 0 && oh > 0) s.hidden += ow * oh;
                });
                // its own and other wires may not run through the name
                wires.forEach(o => o.course.slice(1).forEach((b, i) => {
                    const a = o.course[i];
                    if (max(a.x, b.x) > s.x - 3 && min(a.x, b.x) < s.x + tw + 3 && max(a.y, b.y) > s.y - 3 && min(a.y, b.y) < s.y + h + 3) s.cost += 40;
                }));
                const score = s.cost + s.hidden;
                if (!best || score < best.score) best = { ...s, score };
            });
            w.tagAt = { x: round(best.x), y: round(best.y), w: tw, h };
            w.tag.style.left = `${w.tagAt.x}px`;
            w.tag.style.top = `${w.tagAt.y}px`;
            w.tag.classList.toggle('is-tight', best.hidden > 60);
            taken.push(w.tagAt);
        });
    }

    const at = (el, p) => {
        el.style.left = `${round(p.x)}px`;
        el.style.top = `${round(p.y)}px`;
    };
    function layout() {
        wires.forEach(w => {
            const out = ports(w.from).out;
            const home = w.to ? ports(w.to).in : socket;
            const rest = w.plugged ? home : loosePoint(out);
            if (w.hand) w.end = { x: clamp(w.hand.x, 6, gw - 6), y: clamp(w.hand.y, socket.y - 30, gh - 6) };
            else if (w.settle > 0 && w.last) {
                const k = ease(w.settle);
                w.end = { x: rest.x + (w.last.x - rest.x) * k, y: rest.y + (w.last.y - rest.y) * k };
            } else w.end = rest;
            w.points = route(w, out, w.end, !w.plugged && !w.hand && !w.settle);
            w.course = route(w, out, home);
            w.length = w.points.slice(1).reduce((n, b, i) => n + abs(b.x - w.points[i].x) + abs(b.y - w.points[i].y), 0);
            const d = `M${w.points.map(o => `${o.x} ${o.y}`).join('L')}`;
            [w.back, w.line, w.hit].forEach(el => el.setAttribute('d', d));
            at(w.out, out);
            at(w.in, home);
            at(w.plug, w.end);
        });
        placeTags();
        travel(0);
    }

    function paintWires() {
        wires.forEach(w => {
            w.line.classList.toggle('is-live', w.live);
            [w.plug, w.out, w.tag].forEach(el => {
                el.classList.toggle('is-loose', !w.plugged);
                el.classList.toggle('is-live', w.live);
            });
            w.hit.style.display = w.plugged ? '' : 'none';
            w.tag.setAttribute('aria-pressed', String(w.plugged));
            w.tag.setAttribute('aria-label', `${w.topic}, the wire from ${w.from.name} to ${w.to ? w.to.name : 'the robot'}`);
        });
        travel(0);
    }

    function travel(dt) {
        wires.forEach(w => w.cargo.forEach(item => {
            item.t = (item.t + (dt * 74) / max(60, w.length)) % 1;
            const p = pointAt(w.points, item.t * w.length);
            item.el.setAttribute('transform', `translate(${round(p.x)} ${round(p.y)})`);
            item.el.style.display = w.live && w.length ? '' : 'none';
        }));
    }

    // ---------------- blocks ----------------
    function measure(fresh) {
        gw = graph.clientWidth;
        gh = graph.clientHeight;
        nodes.forEach(node => {
            const { el } = node;
            if (fresh) {
                el.style.left = '';
                el.style.top = '';
                node.x = el.offsetLeft;
                node.y = el.offsetTop;
            }
            node.w = el.offsetWidth;
            node.h = el.offsetHeight;
        });
        wires.forEach(w => { w.tagSize = [w.tag.offsetWidth || w.topic.length * 7.2 + 16, w.tag.offsetHeight || 24]; });
        socket = { x: gw - (downward.matches ? 11 : 16), y: sceneEl.offsetTop + sceneEl.offsetHeight + 2 - graph.offsetTop };
    }
    function place(node, x, y) {
        node.x = clamp(x, 8, gw - node.w - (downward.matches ? 22 : 27));
        node.y = clamp(y, 8, gh - node.h - 8);
        node.el.style.left = `${round(node.x)}px`;
        node.el.style.top = `${round(node.y)}px`;
        layout();
    }
    function buildBlocks() {
        nodes.forEach(node => {
            const { el } = node;
            holdable(el, {
                from: () => ({ x: node.x, y: node.y }),
                move: (x, y, dx, dy, from) => place(node, from.x + dx, from.y + dy)
            });
            el.addEventListener('click', () => {
                if (el.dataset.dragged) return;
                node.on = !node.on;
                changed();
            });
            el.addEventListener('keydown', event => {
                const by = { ArrowLeft: [-16, 0], ArrowRight: [16, 0], ArrowUp: [0, -16], ArrowDown: [0, 16] }[event.key];
                if (!by || event.ctrlKey || event.metaKey || event.altKey) return;
                event.preventDefault();
                place(node, node.x + by[0], node.y + by[1]);
            });
            // pointing at a block makes its part of the scene blink
            const show = on => {
                scene?.glow(on ? node.id : null);
                $('[data-pane="eyes"]').classList.toggle('is-lit', on && node === camera);
            };
            el.addEventListener('pointerenter', event => event.pointerType === 'mouse' && show(true));
            el.addEventListener('pointerleave', () => show(false));
            el.addEventListener('focus', () => el.matches(':focus-visible') && show(true));
            el.addEventListener('blur', () => show(false));
        });
    }

    // =================================================================
    //  Start, once it is near the screen
    // =================================================================
    let built = false;
    function build() {
        if (built) return;
        built = true;
        buildWires();
        buildBlocks();
        measure(true);
        chain();
        layout();
        paintWires();
        scene = makeScene();
        say(HINT);
        setTimeout(() => sayEl.setAttribute('aria-live', 'polite'), 500);     // only what the visitor causes is read out
        $('[data-ball]').addEventListener('click', () => scene?.move());
        let width = board.clientWidth;
        let sharp = window.devicePixelRatio;
        const again = () => {
            if (board.clientWidth === width && window.devicePixelRatio === sharp) return;
            width = board.clientWidth;
            sharp = window.devicePixelRatio;
            measure(true);
            layout();
            scene?.size();
        };
        if ('ResizeObserver' in window) new ResizeObserver(again).observe(board);
        addEventListener('resize', again);      // zooming may change the pixels and not the size
        // the page's font can arrive late and change the size of the names
        document.fonts?.ready?.then(() => {
            measure(false);
            layout();
        });
    }

    function frame(dt) {
        if (!built) return;
        let moved = false;
        wires.forEach(w => {
            if (w.settle > 0) {
                w.settle = max(0, w.settle - dt * 6);
                moved = true;
            }
        });
        if (moved) layout();
        travel(dt);
        scene?.step(dt);
    }

    // ready a little before it comes into view, running only while it is there
    if ('IntersectionObserver' in window) {
        const near = new IntersectionObserver(list => {
            if (!list.some(e => e.isIntersecting)) return;
            near.disconnect();
            // pixel3d.js comes later in the page and draws the scene
            if (window.Pixel3D || document.readyState === 'complete') build();
            else addEventListener('load', build, { once: true });
        }, { rootMargin: '400px' });
        near.observe(board);
    } else build();
    loop(board, frame, { fps: 30, margin: '0px' });
    new MutationObserver(() => {
        if (!built || !still()) return;
        wires.forEach(w => { w.settle = 0; });      // a wire that was still swinging hangs or fits now
        layout();
    }).observe(page, { attributes: true, attributeFilter: ['data-still'] });

    // for the guided tour: everything on, and a ball to chase
    window.brosDemo = {
        play() {
            build();
            if (!scene) return false;
            nodes.forEach(node => { node.on = true; });
            wires.forEach(w => { w.plugged = true; });
            chain();
            paintWires();
            layout();
            say(HINT);
            scene.move();
            return scene.ready;
        }
    };
})();
