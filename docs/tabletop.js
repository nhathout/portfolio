// "Get in Pollux's way": a small simulation of a cleaning robot on a table.
// It keeps its own map, finds its way with A*, cleans in lanes and never crosses the edge.
// This is not the trained policy from the real robot, and the page says so.
(() => {
    const root = document.getElementById('tabletop');
    const kit = window.PixelKit;
    const canvas = root?.querySelector('canvas');
    if (!canvas || !kit) return;
    const ctx = canvas.getContext('2d');
    const { rng, loop, bitmap, u32, pick, th, hash, noise, expand, paintGlow, clamp } = kit.art;
    // no motion wanted, or "Pause animations" is on: every control then shows its result at once
    const page = document.documentElement;
    const still = () => kit.reducedMotion || page.hasAttribute('data-still');
    const $ = sel => root.querySelector(sel);
    const stageEl = canvas.parentElement;
    const readout = $('[data-covered]');
    const bar = $('[data-bar]');
    const sayEl = $('[data-say]');
    const stateEl = $('[data-state]');
    const blockBtn = $('[data-block]');
    const driveBtn = $('[data-drive]');
    const senseBtn = $('[data-sense]');
    const resetBtn = $('[data-reset]');
    const nextArt = $('[data-next]');
    const hints = [...root.querySelectorAll('[data-hint]')];

    const TAU = Math.PI * 2;
    const R = 9;            // robot radius, in art pixels
    const GAP = 1.5;        // room it plans to leave around things
    const EDGE = 9;         // floor around the table
    const LIP = 5;          // the table's front side
    const PITCH = 5;        // planning grid, about this many pixels a step
    const CELL = 3;         // map and dust squares
    const LANE = 3;         // planning rows between two cleaning lanes
    const FAN = 1.25;       // it senses this far to each side of straight ahead, in radians
    const RAYS = 64;
    const TURN = 5.6;       // turning speed limit, radians a second
    const PACE = { clean: 62, go: 86, drive: 88 };
    const SIZE = { mug: 8, plant: 10, books: 11, block: 8, duck: 8, cat: 13 };
    const ORDER = ['block', 'mug', 'duck', 'books', 'cat', 'plant'];

    const dist = (dx, dy) => Math.sqrt(dx * dx + dy * dy);      // Math.hypot is far slower
    const turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
    const gapTo = (p, q) => dist(p.x - q.x, p.y - q.y);

    // ---------------- the world ----------------
    let W = 0;
    let H = 0;
    let unit = 3;
    let things = [];
    let nextKind = 0;
    let limit = 10;         // how many things fit
    let sight = 58;         // how far it senses
    const bot = { x: 0, y: 0, a: 0, v: 0 };

    // ---------------- what the robot knows ----------------
    let cols = 0;           // planning grid: the spots its centre may use
    let rows = 0;
    let gridX = PITCH;
    let gridY = PITCH;
    let free;               // of those, the ones that look free on its map
    let under;              // for each spot, the map squares it would clean there
    let mCols = 0;          // map squares cover the whole table
    let mRows = 0;
    let seen;               // 0 not seen yet, 1 seen, 2 something is there
    let lit;                // how brightly a square glows: just seen, or in view now
    let rim;                // squares where it has sensed the table's edge
    let near;               // squares its body can't pass over because of something it found
    let done;               // squares it has cleaned
    let wet;                // and how fresh that is
    let goal;               // squares it could ever clean
    let goals = 0;

    // ---------------- what it is doing ----------------
    let mode = 'sleep';     // sleep, look, clean, think, go, stuck, bow, rest, wait
    let modeT = 0;
    let driving = false;
    let path = null;
    let trip = null;        // where it was sent
    let wave = null;        // the last search, so it can be shown
    let clock = 0;
    let face = '';          // the little bubble over it
    let faceT = 0;
    let built = false;
    let touched = false;    // the visitor has done something
    let demo = null;        // a small hand that shows how it works, until then
    let lens = 0;           // 0 the table, 1 its own map
    let sensing = false;
    let motes = [];
    let sparks = [];
    let settle = 0;         // dust coming back before a new round
    let aim = null;         // where the finger or mouse points while driving
    let held = null;        // a thing in the visitor's hand
    let cursor = null;      // the keyboard's pointer
    let sayTimer = 0;
    const keys = new Set();

    const inside = (x, y, r) => x - r > EDGE - 1e-6 && y - r > EDGE - 1e-6 && x + r < W - EDGE + 1e-6 && y + r < H - EDGE - LIP + 1e-6;
    function fits(x, y, list, gap = 0) {
        if (!inside(x, y, R)) return false;
        for (const t of list) if (dist(t.x - x, t.y - y) < t.r + R + gap) return false;
        return true;
    }
    const known = () => things.filter(t => t.known);
    const spotX = i => EDGE + R + (i % cols) * gridX;
    const spotY = i => EDGE + R + Math.floor(i / cols) * gridY;
    const spot = i => ({ x: spotX(i), y: spotY(i) });

    function clear(p, q, list, gap = 0) {
        const n = Math.max(1, Math.ceil(gapTo(p, q) / 1.5));
        for (let k = 0; k <= n; k += 1) if (!fits(p.x + (q.x - p.x) * k / n, p.y + (q.y - p.y) * k / n, list, gap)) return false;
        return true;
    }

    // the planning spot to start from: the closest one it can roll straight to
    function startSpot(list, ok) {
        const c0 = Math.round((bot.x - EDGE - R) / gridX);
        const r0 = Math.round((bot.y - EDGE - R) / gridY);
        let best = -1;
        let least = Infinity;
        for (let r = Math.max(0, r0 - 3); r <= Math.min(rows - 1, r0 + 3); r += 1) {
            for (let c = Math.max(0, c0 - 3); c <= Math.min(cols - 1, c0 + 3); c += 1) {
                const i = r * cols + c;
                const far = gapTo(bot, spot(i));
                if (far < least && ok[i] && clear(bot, spot(i), list)) {
                    least = far;
                    best = i;
                }
            }
        }
        return best;
    }

    function openSpots(list) {
        const ok = new Uint8Array(cols * rows);
        for (let i = 0; i < ok.length; i += 1) ok[i] = fits(spotX(i), spotY(i), list, GAP) ? 1 : 0;
        return ok;
    }

    // A* over the planning grid. `pull` is how strongly it leans towards the goal: at 0, or
    // with no goal, it is Dijkstra and reaches every spot. `order` is kept to show the search.
    const STEPS = [[1, 0, 1], [0, 1, 1], [-1, 0, 1], [0, -1, 1], [1, 1, 1.415], [-1, 1, 1.415], [-1, -1, 1.415], [1, -1, 1.415]];
    function search(start, end, ok, pull = 0) {
        const n = cols * rows;
        const cost = new Float32Array(n).fill(Infinity);
        const from = new Int32Array(n).fill(-1);
        const shut = new Uint8Array(n);
        const order = [];
        // a binary heap in two flat arrays, cheapest guess on top
        const rank = new Float32Array(n * 8);
        const ids = new Int32Array(n * 8);
        let waiting = 0;
        const push = (f, i) => {
            let k = waiting;
            waiting += 1;
            while (k) {
                const up = (k - 1) >> 1;
                if (rank[up] <= f) break;
                rank[k] = rank[up];
                ids[k] = ids[up];
                k = up;
            }
            rank[k] = f;
            ids[k] = i;
        };
        const pop = () => {
            const top = ids[0];
            waiting -= 1;
            const f = rank[waiting];
            const i = ids[waiting];
            let k = 0;
            for (;;) {
                let kid = k * 2 + 1;
                if (kid >= waiting) break;
                if (kid + 1 < waiting && rank[kid + 1] < rank[kid]) kid += 1;
                if (rank[kid] >= f) break;
                rank[k] = rank[kid];
                ids[k] = ids[kid];
                k = kid;
            }
            rank[k] = f;
            ids[k] = i;
            return top;
        };
        const guess = i => (end < 0 ? 0 : pull * dist(end % cols - i % cols, Math.floor(end / cols) - Math.floor(i / cols)));
        cost[start] = 0;
        push(guess(start), start);
        while (waiting) {
            const i = pop();
            if (shut[i]) continue;
            shut[i] = 1;
            order.push(i);
            if (i === end) break;
            const x = i % cols;
            const y = Math.floor(i / cols);
            for (const [dx, dy, len] of STEPS) {
                const nx = x + dx;
                const ny = y + dy;
                if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
                const j = ny * cols + nx;
                // no squeezing past a corner
                if (!ok[j] || shut[j] || (dx && dy && (!ok[y * cols + nx] || !ok[ny * cols + x]))) continue;
                const c = cost[i] + len;
                if (c < cost[j] - 1e-4) {
                    cost[j] = c;
                    from[j] = i;
                    push(c + guess(j), j);
                }
            }
        }
        const trace = to => {
            const cells = [];
            for (let i = to; i !== -1; i = from[i]) cells.push(i);
            return cells.reverse();
        };
        return { cost, shut, order, trace };
    }

    // ---------------- from grid steps to a path it can drive ----------------
    // pull the string tight: skip every corner it can see past
    function tighten(points, list) {
        const out = [points[0]];
        for (let i = 0; i < points.length - 1;) {
            let j = i + 1;
            while (j < points.length - 1 && clear(points[i], points[j + 1], list, GAP - 0.4)) j += 1;
            out.push(points[j]);
            i = j;
        }
        return out;
    }

    // Round the corners where there is room, lay a sample every pixel, and work out how fast
    // each one can be taken. Where a corner stays sharp it stops and turns on the spot.
    function track(points, list, top) {
        const xs = [];
        const ys = [];
        const add = (x, y) => {
            const k = xs.length - 1;
            if (k < 0) {
                xs.push(x);
                ys.push(y);
                return;
            }
            const n = Math.round(dist(x - xs[k], y - ys[k]));
            const x0 = xs[k];
            const y0 = ys[k];
            for (let s = 1; s <= n; s += 1) {
                xs.push(x0 + (x - x0) * s / n);
                ys.push(y0 + (y - y0) * s / n);
            }
        };
        const pts = points.filter((p, i) => !i || gapTo(p, points[i - 1]) > 0.6);
        add(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length - 1; i += 1) {
            const p = pts[i];
            const a0 = Math.atan2(p.y - pts[i - 1].y, p.x - pts[i - 1].x);
            const a1 = Math.atan2(pts[i + 1].y - p.y, pts[i + 1].x - p.x);
            const bend = turn(a0, a1);
            const room = Math.min(gapTo(p, pts[i - 1]), gapTo(p, pts[i + 1])) * 0.5;
            let round = null;
            for (const rad of p.tight ? [5, 3] : [16, 11, 7.5, 5]) {
                const back = rad * Math.tan(Math.abs(bend) / 2);
                if (Math.abs(bend) < 0.04 || Math.abs(bend) > 2.6 || back > room) continue;
                const side = Math.sign(bend);
                const cx = p.x - Math.cos(a0) * back - Math.sin(a0) * rad * side;
                const cy = p.y - Math.sin(a0) * back + Math.cos(a0) * rad * side;
                const n = Math.max(2, Math.ceil(Math.abs(bend) * rad));
                const arc = Array.from({ length: n + 1 }, (_, k) => {
                    const a = a0 + bend * k / n;
                    return { x: cx + Math.sin(a) * rad * side, y: cy - Math.cos(a) * rad * side };
                });
                if (arc.every(q => fits(q.x, q.y, list, 0.1))) {
                    round = arc;
                    break;
                }
            }
            (round || [p]).forEach(q => add(q.x, q.y));
        }
        const end = pts[pts.length - 1];
        if (pts.length > 1) add(end.x, end.y);
        const n = xs.length;
        const as = new Float32Array(n);
        const cap = new Float32Array(n);
        for (let i = 0; i < n - 1; i += 1) as[i] = Math.atan2(ys[i + 1] - ys[i], xs[i + 1] - xs[i]);
        as[n - 1] = n > 1 ? as[n - 2] : bot.a;
        cap[n - 1] = 14;
        for (let i = n - 2; i >= 0; i -= 1) {
            const bend = Math.abs(turn(as[i], as[i + 1]));
            const most = bend > 0.42 ? 9 : Math.min(top, (TURN * 0.8) / Math.max(bend, 0.001));
            cap[i] = Math.min(most, Math.sqrt(cap[i + 1] ** 2 + 340));
        }
        return { xs, ys, as, cap, n, k: 0, f: 0 };
    }

    const blocked = list => {
        for (let i = Math.max(0, path.k - 1); i < path.n; i += 2) if (!fits(path.xs[i], path.ys[i], list, 0.05)) return true;
        return false;
    };

    // roll along the path: the heading is always the way it moves, as with two driven wheels
    function follow(dt) {
        const p = path;
        let left = dt;
        const off = turn(bot.a, p.as[p.k]);
        if (Math.abs(off) > 0.42 || (bot.v < 10 && Math.abs(off) > 0.1)) {
            const step = Math.min(Math.abs(off), TURN * dt);
            bot.a += Math.sign(off) * step;
            bot.v = Math.min(bot.v, 9);
            if (Math.abs(off) - step > 0.1) return false;
            left = dt - step / TURN;
        }
        bot.v = Math.min(bot.v + 190 * left, p.cap[p.k]);
        let go = Math.max(bot.v, 8) * left;
        while (go > 0 && p.k < p.n - 1) {
            const step = Math.min(go, 1 - p.f);
            p.f += step;
            go -= step;
            if (p.f > 0.9999) {
                p.f = 0;
                p.k += 1;
                if (Math.abs(turn(p.as[p.k - 1], p.as[p.k])) > 0.42) break;
            }
        }
        const k2 = Math.min(p.n - 1, p.k + 1);
        const x = p.xs[p.k] + (p.xs[k2] - p.xs[p.k]) * p.f;
        const y = p.ys[p.k] + (p.ys[k2] - p.ys[p.k]) * p.f;
        if (!fits(x, y, things, -0.3)) {
            // the bumper: something it had not sensed. Note it and plan again.
            bot.v = 0;
            things.forEach(t => { if (dist(t.x - x, t.y - y) < t.r + R) meet(t); });
            fresh = false;
            path = null;
            if (trip) plan(true);
            return false;
        }
        bot.x = x;
        bot.y = y;
        const slack = turn(bot.a, p.as[p.k]);
        bot.a += clamp(slack, -TURN * dt * 1.6, TURN * dt * 1.6);
        return p.k >= p.n - 1;
    }

    // ---------------- sensing ----------------
    const square = (x, y) => {
        const c = Math.floor((x - EDGE) / CELL);
        const r = Math.floor((y - EDGE) / CELL);
        return c < 0 || r < 0 || c >= mCols || r >= mRows ? -1 : r * mCols + c;
    };
    const squareX = c => EDGE + (c % mCols) * CELL + 1.5;
    const squareY = c => EDGE + Math.floor(c / mCols) * CELL + 1.5;
    const covered = (c, extra) => things.some(t => dist(t.x - squareX(c), t.y - squareY(c)) < t.r + extra);

    // one ray: how far until a thing, the edge, or nothing within range
    function ray(a, range = sight) {
        const dx = Math.cos(a);
        const dy = Math.sin(a);
        let d = range;
        let what = '';
        const out = Math.min(
            dx > 0 ? (W - EDGE - bot.x) / dx : dx < 0 ? (EDGE - bot.x) / dx : Infinity,
            dy > 0 ? (H - EDGE - LIP - bot.y) / dy : dy < 0 ? (EDGE - bot.y) / dy : Infinity
        );
        if (out < d) {
            d = out;
            what = 'edge';
        }
        things.forEach(t => {
            const ox = t.x - bot.x;
            const oy = t.y - bot.y;
            const along = ox * dx + oy * dy;
            const wide = t.r * t.r - (ox * ox + oy * oy - along * along);
            if (along < 0 || wide < 0) return;
            const hit = along - Math.sqrt(wide);
            if (hit < d) {
                d = Math.max(0, hit);
                what = t;
            }
        });
        return { d, what, dx, dy };
    }

    let fresh = false;      // it has just found something it did not know about
    function meet(t) {
        if (t.known) return;
        t.known = true;
        fresh = true;
        learn();
    }

    // works out again where its body fits, from what it has found
    function learn() {
        free = openSpots(known());
        shade();
    }

    // squares too close to something it found for its body to pass over
    function shade() {
        const list = known();
        near.fill(0);
        for (let c = 0; c < near.length; c += 1) {
            const x = squareX(c);
            const y = squareY(c);
            if (list.some(t => dist(t.x - x, t.y - y) < t.r + R)) near[c] = 1;
        }
    }

    function sense() {
        for (let k = 0; k < RAYS; k += 1) {
            const { d, what, dx, dy } = ray(bot.a - FAN + (FAN * 2 * k) / (RAYS - 1));
            for (let s = 0; s < d; s += 2) {
                const c = square(bot.x + dx * s, bot.y + dy * s);
                if (c < 0) break;
                if (!seen[c]) lit[c] = 1.6;
                else if (lit[c] < 1) lit[c] = 1;
                if (!seen[c] || (seen[c] === 2 && !covered(c, 2.2))) seen[c] = 1;
            }
            if (what === 'edge') {
                const c = square(bot.x + dx * (d - 0.5), bot.y + dy * (d - 0.5));
                if (c >= 0 && !rim[c]) {
                    rim[c] = 1;
                    newRim = true;
                }
            } else if (what) {
                const c = square(bot.x + dx * (d + 1), bot.y + dy * (d + 1));
                if (c >= 0) {
                    if (seen[c] !== 2) lit[c] = 1.6;
                    seen[c] = 2;
                }
                meet(what);
            }
        }
    }

    // ---------------- cleaning ----------------
    const wants = (i, map) => {
        let n = 0;
        for (const c of under[i]) n += map[c] ? 0 : 1;
        return n;
    };

    // what is left to clean, as the visitor's readout counts it: only squares it can get to
    function survey() {
        const ok = openSpots(things);
        const start = startSpot(things, ok);
        goal = new Uint8Array(mCols * mRows);
        let open = 0;
        let reach = 0;
        for (let i = 0; i < ok.length; i += 1) open += ok[i];
        if (start >= 0) {
            search(start, -1, ok).order.forEach(i => {
                reach += 1;
                under[i].forEach(c => { goal[c] = 1; });
            });
        }
        boxed = reach < open * 0.3;
        goals = goal.reduce((sum, v) => sum + v, 0);
        count();
    }
    let boxed = false;      // things around it leave it little room
    let gained = 0;         // squares cleaned since it last planned
    let dull = 0;

    function count() {
        let n = 0;
        for (let c = 0; c < goal.length; c += 1) if (goal[c] && done[c]) n += 1;
        const share = goals ? n / goals : 0;
        const text = `${share >= 1 ? 100 : Math.min(99, Math.floor(share * 100))}%`;
        if (readout.textContent !== text) {
            readout.textContent = text;
            bar.style.width = text;
        }
        return share;
    }

    // What to clean next, from what its map says and what it costs to get there: along the edge
    // first, then lanes like mowing a lawn, and once around everything it meets. Each stretch
    // starts at its nearest end. Last come the spots that all of that missed.
    function nextStretch(cost, map, list) {
        let best = null;
        const offer = (c, a, b, points) => { if (!best || c < best.c) best = { c, a, b, points }; };
        const runs = (first, jump, n, bonus, least) => {
            let a = -1;
            let b = -1;
            const close = () => {
                if (a >= 0 && b - a >= 2) {
                    const p = first + a * jump;
                    const q = first + b * jump;
                    if (cost[p] <= cost[q]) offer(cost[p] - bonus, p, q, [spot(q)]);
                    else offer(cost[q] - bonus, q, p, [spot(p)]);
                }
                a = b = -1;
            };
            for (let k = 0; k < n; k += 1) {
                const i = first + k * jump;
                if (!free[i] || cost[i] === Infinity) close();
                else if (wants(i, map) > least) {
                    if (a < 0) a = k;
                    b = k;
                } else if (b >= 0 && k - b > 3) close();
            }
            close();
        };
        runs(0, 1, cols, 200, 3);
        runs((rows - 1) * cols, 1, cols, 200, 3);
        runs(0, cols, rows, 200, 3);
        runs(cols - 1, cols, rows, 200, 3);
        if (!best) for (let r = LANE; r < rows - 1; r += LANE) runs(r * cols, 1, cols, 0, 5);
        list.forEach(t => {
            const ring = [];
            const wide = t.r + R + GAP + 0.3;
            const n = Math.round(wide * TAU / 5);
            for (let k = 0; k < n; k += 1) {
                const x = t.x + Math.cos(k / n * TAU) * wide;
                const y = t.y + Math.sin(k / n * TAU) * wide;
                ring.push(fits(x, y, list, 0.6) ? { x, y, i: nearSpot(x, y) } : null);
            }
            let start = -1;
            ring.forEach((q, k) => {
                if (q && q.i >= 0 && cost[q.i] < Infinity && (start < 0 || cost[q.i] < cost[ring[start].i])) start = k;
            });
            if (start < 0) return;
            // the way round that is open the longest
            const walk = side => {
                const out = [];
                for (let k = 0; k <= n; k += 1) {
                    const q = ring[(start + side * k + n * 2) % n];
                    if (!q) break;
                    out.push(q);
                }
                return out;
            };
            const [one, two] = [walk(1), walk(-1)];
            const way = two.length > one.length ? two : one;
            const last = way[way.length - 1];
            // worth it only if enough of what it would pass over is still dusty
            let dusty = 0;
            way.forEach(q => disc(q.x, q.y, R - 2, c => { dusty += map[c] ? 0 : 1; }));
            if (way.length > 2 && dusty > way.length * 6) offer(cost[way[0].i] - 7, way[0].i, last.i, way);
        });
        if (best) return best;
        for (let i = 0; i < cost.length; i += 1) if (cost[i] < Infinity && wants(i, map)) offer(cost[i] - wants(i, map) * 0.08, i, i, []);
        return best;
    }

    // the planning spot next to a point
    function nearSpot(x, y) {
        const c = clamp(Math.round((x - EDGE - R) / gridX), 0, cols - 1);
        const r = clamp(Math.round((y - EDGE - R) / gridY), 0, rows - 1);
        let best = -1;
        let least = Infinity;
        for (let j = Math.max(0, r - 1); j <= Math.min(rows - 1, r + 1); j += 1) {
            for (let i = Math.max(0, c - 1); i <= Math.min(cols - 1, c + 1); i += 1) {
                const k = j * cols + i;
                const far = dist(spotX(k) - x, spotY(k) - y);
                if (free[k] && far < least) {
                    least = far;
                    best = k;
                }
            }
        }
        return best;
    }

    // plans a few stretches ahead so it can round the corners between them
    function sweep() {
        const list = known();
        let at = startSpot(list, free);
        if (at < 0) return null;
        const map = done.slice();
        const points = [{ x: bot.x, y: bot.y }];
        // marks what a straight roll between two points would clean
        const mark = (p, q) => {
            const n = Math.max(1, Math.ceil(gapTo(p, q) / 3));
            for (let k = 0; k <= n; k += 1) disc(p.x + (q.x - p.x) * k / n, p.y + (q.y - p.y) * k / n, R - 0.4, c => { map[c] = 1; });
        };
        for (let n = 0; n < 5; n += 1) {
            const tree = search(at, -1, free);
            const next = nextStretch(tree.cost, map, list);
            if (!next || (n > 2 && next.c > -100)) break;
            const from0 = points.length - 1;
            const here = points[from0];
            // already on that lane and rolling: carry straight on
            const on = n === 0 && next.points.length === 1 && gapTo(here, spot(next.a)) < PITCH * 1.6 && clear(here, next.points[0], list, 0.5);
            if (!on) points.push(...tighten([here, ...tree.trace(next.a).map(spot)], list).slice(1));
            points.push(...next.points);
            for (let k = from0; k < points.length - 1; k += 1) mark(points[k], points[k + 1]);
            if (next.c < -100) points[points.length - 1].tight = true;      // keep close to the table's corners
            at = next.b;
        }
        return points.length > 1 ? track(points, list, PACE.clean) : null;
    }

    // calls visit(square) for the map squares whose middle is within r of a point
    function disc(x, y, r, visit) {
        const reach = Math.ceil(r / CELL) + 1;
        const c0 = Math.floor((x - EDGE) / CELL);
        const r0 = Math.floor((y - EDGE) / CELL);
        for (let j = Math.max(0, r0 - reach); j <= Math.min(mRows - 1, r0 + reach); j += 1) {
            for (let i = Math.max(0, c0 - reach); i <= Math.min(mCols - 1, c0 + reach); i += 1) {
                const c = j * mCols + i;
                if (dist(squareX(c) - x, squareY(c) - y) <= r) visit(c);
            }
        }
    }

    // cleans what is under it: the picture of the clean table shows through, dust flies in
    const spans = Array.from({ length: R * 2 + 1 }, (_, k) => {
        const dy = k - R;
        return { dy, half: Math.floor(Math.sqrt((R + 0.4) ** 2 - dy * dy)) };
    });
    function wipe() {
        disc(bot.x, bot.y, R + 0.6, i => {
            if (done[i]) return;
            done[i] = 1;
            gained += 1;
            wet[i] = 1;
            if (motes.length < 26 && hash(i, 3) < 0.3 && !still()) {
                motes.push({ x: squareX(i), y: squareY(i), t: 0, c: hash(i, 9) < 0.5 ? '#6f4a2c' : '#f8e3b8' });
            }
        });
        const out = pics.wiped.getContext('2d');
        const x = Math.round(bot.x);
        const y = Math.round(bot.y);
        spans.forEach(({ dy, half }) => out.drawImage(pics.clean, x - half, y + dy, half * 2 + 1, 1, x - half, y + dy, half * 2 + 1, 1));
    }

    // ---------------- behaviour ----------------
    const LABEL = {
        sleep: 'Resting', look: 'Looking around', clean: 'Cleaning', think: 'Planning a way',
        go: 'On its way', stuck: 'Boxed in', bow: 'All clean', rest: 'All clean', wait: 'Waiting'
    };
    function become(next) {
        mode = next;
        modeT = 0;
        const label = driving ? 'You are driving' : LABEL[next];
        if (stateEl.textContent !== label) stateEl.textContent = label;
        stateEl.dataset.state = driving ? 'drive' : next;
        ['px--hot', 'is-offer'].forEach(c => resetBtn.classList.toggle(c, !driving && next === 'rest'));
    }

    // `ours` marks news the visitor did not ask for, which a screen reader should not read out;
    // half a minute after their last touch it is on its own again
    let askedAt = 0;
    function say(text, ms = 1900, ours = false) {
        sayEl.setAttribute('aria-live', ours || clock - askedAt > 30 ? 'off' : 'polite');
        sayEl.textContent = text;
        sayEl.classList.toggle('is-low', bot.y < H * 0.45);
        sayEl.classList.add('is-on');
        clearTimeout(sayTimer);
        sayTimer = setTimeout(() => sayEl.classList.remove('is-on'), ms);
    }

    function emote(what, seconds = 0.9) {
        face = what;
        faceT = seconds;
    }

    // sends it to a spot. `again` when something new turned up on the way there.
    function plan(again = false) {
        const list = known();
        const start = startSpot(list, free);
        path = null;
        bot.v = 0;
        if (start < 0) {
            trip = null;
            become('stuck');
            say('Boxed in. Tap something to clear a way.', 4000, !touched);
            return;
        }
        let end = start;
        let least = Infinity;
        for (let i = 0; i < free.length; i += 1) {
            const far = free[i] ? gapTo(trip, spot(i)) : Infinity;
            if (far < least) {
                least = far;
                end = i;
            }
        }
        const tree = search(start, end, free, 0.72);
        if (!tree.shut[end]) {
            least = Infinity;
            tree.order.forEach(i => {
                const far = gapTo(trip, spot(i));
                if (far < least) {
                    least = far;
                    end = i;
                }
            });
        }
        const cells = tree.trace(end);
        const points = [{ x: bot.x, y: bot.y }, ...cells.map(spot)];
        if (fits(trip.x, trip.y, list, GAP) && clear(points[points.length - 1], trip, list, 0.5)) points.push({ x: trip.x, y: trip.y });
        const last = points[points.length - 1];
        trip.short = gapTo(last, trip) > R + 4;
        trip.again = again;
        trip.path = track(tighten(points, list), list, PACE.go);
        const steps = trip.path;
        let dark = 0;
        for (let i = 0; i < steps.n; i += 3) dark += seen[square(steps.xs[i], steps.ys[i])] ? 0 : 3;
        trip.dark = dark > 24;
        let most = 1;
        tree.order.forEach(i => { most = Math.max(most, tree.cost[i]); });
        wave = {
            order: tree.order, cells, cost: tree.cost, most, t: 0, fade: 1,
            time: clamp(tree.order.length / 1100, 0.45, 0.85)
        };
        become('think');
    }

    function send(x, y) {
        trip = { x: clamp(x, 3, W - 3), y: clamp(y, 3, H - 3), off: !inside(x, y, 0) };
        demo = demo?.mine ? demo : null;
        plan();
        if (still()) finishNow();
    }

    function think(dt) {
        wave.t += dt;
        if (wave.t < wave.time) return;
        if (!path) {
            path = trip.path;
            if (trip.off) say('That is off the table. It stops at the edge.', 2600, !touched);
            else if (trip.short) say('No way through to there. Going as close as it can.', 2800, !touched);
            else if (trip.again) say('Something in the way. New path found.', 2200, !touched);
            else if (trip.dark) say('Path found, partly a guess: it has not looked there yet.', 2800, !touched);
            else say(`Checked ${wave.order.length} squares. Path found.`, 2000, !touched);
        }
        if (wave.t > wave.time + 0.4) become('go');
    }

    function arrive() {
        const { short } = trip;
        trip = null;
        path = null;
        bot.v = 0;
        emote(short ? '?' : 'ok', 1);
        if (short) say('This is as close as it gets.', 1700, !touched);
        become('clean');
        modeT = -0.7;       // a moment to be seen there
    }

    function clean(dt) {
        if (modeT < 0) return;
        if (!path && dull < 4) {
            path = sweep();
            gained = 0;
        }
        if (path) {
            if (follow(dt)) {
                path = null;
                dull = gained ? 0 : dull + 1;       // a few rounds that clean nothing: done
            }
            return;
        }
        bot.v = 0;
        if (boxed || count() < 0.9) {
            become('stuck');
            say('Boxed in. Tap something to clear a way.', 4000, !touched);
        } else finish('All clean, and still on the table.');
    }

    function finish(text) {
        become('bow');
        path = null;
        face = '';
        say(text, 2800, !touched);
        const rnd = rng(Math.round(clock * 10) + 5);
        sparks = Array.from({ length: Math.round((W * H) / 900) }, () => {
            const x = EDGE + 5 + rnd() * (W - EDGE * 2 - 10);
            const y = EDGE + 5 + rnd() * (H - EDGE * 2 - LIP - 10);
            return { x: Math.round(x), y: Math.round(y), at: (x + y * 0.7) / (W + H * 0.7) * 1.5 + rnd() * 0.25 };
        });
    }

    // a full turn, then a small nod, while a shine runs over the table
    function bow(dt) {
        const spin = clamp(modeT / 1.1, 0, 1);
        if (modeT - dt < 1.1) {
            const was = clamp((modeT - dt) / 1.1, 0, 1);
            const ease = t => t * t * (3 - 2 * t);
            bot.a += (ease(spin) - ease(was)) * TAU;
        }
        if (modeT > 2.4) become('rest');
    }

    function act(dt) {
        modeT += dt;
        if (mode === 'look') {
            // one look all the way round before it starts
            const was = clamp((modeT - dt - 0.35) / 1.15, 0, 1);
            const now = clamp((modeT - 0.35) / 1.15, 0, 1);
            bot.a += (now - was) * TAU;
            if (modeT > 1.6) become('clean');
        } else if (mode === 'think') think(dt);
        else if (mode === 'go') {
            if (follow(dt)) arrive();
        } else if (mode === 'clean') clean(dt);
        else if (mode === 'stuck') {
            if (startSpot(known(), free) >= 0 && !boxed && dull < 4) become('clean');
        } else if (mode === 'bow') bow(dt);
        else if (mode === 'rest') {
            if (modeT > 16 && !held) startOver(false);
        }
        if (mode === 'sleep' || mode === 'rest' || driving) return;
        sense();
        if (fresh) {
            fresh = false;
            if (path && mode === 'go' && blocked(known())) {
                emote('!');
                plan(true);
            } else if (trip && mode === 'think' && blockedTrip()) plan(true);
            else if (path && mode === 'clean' && blocked(known())) {
                emote('!', 0.6);
                bot.v *= 0.4;
                path = null;
            }
        }
    }
    const blockedTrip = () => {
        const list = known();
        const p = trip.path;
        for (let i = 0; i < p.n; i += 2) if (!fits(p.xs[i], p.ys[i], list, 0.05)) return true;
        return false;
    };

    // Somebody wants it over the edge. It brakes, looks at the drop, and shakes its head.
    const NO = 1.15;        // how long that takes
    const REFUSALS = ['Edge ahead. It stops itself.', 'That\'s a cliff. No.', 'Still no.', 'It can do this all day.'];
    let no = null;          // { t, a, nx, ny } while it refuses: since when, which way it was pushed, which side
    let noes = 0;
    let calm = 0;           // pushed on and on, it takes a breath before it says no again

    // the side of the table that this heading would take it over, if it is that close
    function cliff(a) {
        const dx = Math.cos(a);
        const dy = Math.sin(a);
        let most = 0.5;
        let side = null;
        [[-1, 0, bot.x - EDGE], [1, 0, W - EDGE - bot.x], [0, -1, bot.y - EDGE], [0, 1, H - EDGE - LIP - bot.y]].forEach(([nx, ny, room]) => {
            const push = nx * dx + ny * dy;
            if (room - R < 3.2 && push > most) {
                most = push;
                side = { nx, ny };
            }
        });
        return side;
    }

    // true while it is busy refusing. `side` is where it is being pushed over, `other` a better order
    function refuse(side, want, other, dt) {
        if (no && other) no = null;
        if (!no) {
            calm = Math.max(0, calm - dt * (side && bot.v > 4 ? 0 : side ? 1 : 4));
            if (!side || calm) return false;
            say(REFUSALS[noes < 3 ? noes : 2 + noes % 2], 1500);
            noes += 1;
            no = { t: 0, a: want, ...side };
            emote('!', NO);
        }
        no.t += dt;
        bot.v = 0;
        const shake = clamp((no.t - 0.3) / 0.75, 0, 1);
        const face2 = no.a + Math.sin(shake * TAU * 2) * 0.55 * (shake < 1 ? 1 : 0);
        bot.a += clamp(turn(bot.a, face2), -13 * dt, 13 * dt);
        if (no.t > NO) {
            no = null;
            calm = 1.3;
        }
        return true;
    }

    // You at the wheel. It still turns before it rolls, and it looks a little ahead: a heading
    // that would take it over the edge or into something is bent to the nearest one that won't.
    function manual(dt) {
        let vx = keys.has('ArrowRight') - keys.has('ArrowLeft');
        let vy = keys.has('ArrowDown') - keys.has('ArrowUp');
        let slow = 1;
        if (!vx && !vy && aim) {
            const far = gapTo(aim, bot);
            if (far > 3) {
                vx = aim.x - bot.x;
                vy = aim.y - bot.y;
                slow = Math.min(1, far / 14);
            }
        }
        sense();
        fresh = false;
        if (mode === 'bow') {
            modeT += dt;
            bow(dt);
            return;
        }
        if (!vx && !vy) {
            bot.v = 0;
            refuse(null, 0, false, dt);
            return;
        }
        const want = Math.atan2(vy, vx);
        // a finger that rests on the table only wants it close to the edge, not over it
        const over = keys.size || !inside(aim.x, aim.y, 0) ? cliff(want) : null;
        if (refuse(over, want, !over, dt)) return;
        const ok = (a, d) => fits(bot.x + Math.cos(a) * d, bot.y + Math.sin(a) * d, things);
        let way = want;
        let stop = false;
        if (!ok(want, 3)) {
            stop = true;
            for (let off = 0.15; off < 1.4 && stop; off += 0.15) {
                for (const side of [1, -1]) {
                    if (stop && ok(want + off * side, 3)) {
                        way = want + off * side;
                        stop = false;
                    }
                }
            }
            if (!sayEl.classList.contains('is-on') && inside(bot.x + Math.cos(want) * 3, bot.y + Math.sin(want) * 3, R)) say('Something in the way.', 1100);
        }
        const off = turn(bot.a, way);
        bot.a += clamp(off, -8.5 * dt, 8.5 * dt);
        const top = stop ? 0 : PACE.drive * slow * Math.max(0, Math.cos(off)) ** 2;
        bot.v = Math.min(bot.v + 320 * dt, top);
        const nx = bot.x + Math.cos(bot.a) * bot.v * dt;
        const ny = bot.y + Math.sin(bot.a) * bot.v * dt;
        if (fits(nx, ny, things)) {
            bot.x = nx;
            bot.y = ny;
        } else bot.v = 0;
        wipe();
        if (mode === 'clean' && count() >= 1) finish('All clean. Nicely driven.');
    }

    // ---------------- pictures ----------------
    const pics = {};
    const inks = new Map();
    const ink = hex => {
        let v = inks.get(hex);
        if (v === undefined) inks.set(hex, v = u32(hex));
        return v;
    };

    // draws color(x, y) for every pixel, then an outline around whatever came out
    function shape(w, h, color, outline = '#1a1c2c') {
        const L = bitmap(w, h);
        for (let y = 1; y < h - 1; y += 1) {
            for (let x = 1; x < w - 1; x += 1) {
                const c = color(x, y);
                if (c) L.set(x, y, ink(c));
            }
        }
        if (outline) {
            const o = u32(outline);
            const add = [];
            for (let y = 0; y < h; y += 1) {
                for (let x = 0; x < w; x += 1) {
                    if (!L.has(x, y) && (L.has(x - 1, y) || L.has(x + 1, y) || L.has(x, y - 1) || L.has(x, y + 1))) add.push([x, y]);
                }
            }
            add.forEach(([x, y]) => L.set(x, y, o));
        }
        return L.done();
    }

    const RED = expand(['#8f2338', '#b13e53', '#e0433f', '#ef7d57', '#ffd9b8'], 2);
    const CLAY = expand(['#6e3b1f', '#93522b', '#b86f3c', '#d98f54'], 2);
    const LEAF = expand(['#14463a', '#1f7050', '#38b764', '#7fdc6e', '#d2f59a'], 2);
    const BRICK = expand(['#1c5a5f', '#257179', '#2f9a6c', '#38b764', '#a7f070'], 2);
    const FUR = expand(['#4b5a78', '#6d84a0', '#94b0c2', '#c7d8e2', '#f4f4f4'], 2);
    const from = (x, y, cx, cy) => dist(x - cx, y - cy);
    const lightOf = (x, y, cx, cy, r) => 0.5 - ((x - cx) + (y - cy) * 1.2) / (r * 3.2);

    const PROPS = {
        mug: () => shape(23, 19, (x, y) => {
            const d = from(x, y, 8.5, 9);
            const light = lightOf(x, y, 8.5, 9, 7);
            if (d <= 4.6) return d > 3.9 && y < 9 ? '#3b1d10' : from(x, y, 7, 7.6) < 1.3 ? '#c98a4b' : '#6e3b1f';
            if (d <= 7.4) return pick(RED, (d > 6.4 ? light - 0.12 : light + 0.22) * 8, x, y);
            const h = from(x, y, 16, 9);
            if (h <= 4.4 && h > 2.1 && x > 14) return pick(RED, (light + 0.25) * 8, x, y);
            return null;
        }),
        plant: () => shape(25, 25, (x, y) => {
            const d = from(x, y, 12, 12);
            const a = Math.atan2(y - 12, x - 12);
            const light = lightOf(x, y, 12, 12, 10);
            // three rings of leaves, the inner ones on top
            for (const [rad, n, off, lift] of [[4.6, 5, 0.3, 0.3], [8, 7, 0.1, 0.1], [11.4, 8, 0.5, -0.12]]) {
                const petal = Math.abs(Math.cos((a + off) * n / 2));
                const edge = rad * (0.62 + 0.38 * Math.sqrt(petal));
                if (d <= edge) return pick(LEAF, (light + lift + (petal > 0.97 ? 0.14 : 0) - (edge - d < 1 ? 0.22 : 0)) * 7, x, y);
            }
            return d <= 9.6 ? pick(CLAY, light * 6, x, y) : null;
        }),
        books: () => shape(27, 21, (x, y) => {
            // the lower one, blue, sticks out below and to the right
            const top = x >= 2 && x <= 21 && y >= 1 && y <= 14;
            if (top) {
                if (x <= 3) return '#d1573c';
                if (y >= 13) return (x + y) % 2 ? '#fff1d0' : '#e9b27a';
                if (x >= 7 && x <= 17 && y >= 4 && y <= 9) {
                    if (y === 6 && x >= 9 && x <= 15) return '#6e3b1f';
                    if (y === 8 && x >= 9 && x <= 12) return '#6e3b1f';
                    return '#ffe9b0';
                }
                return pick(['#ef7d57', '#f9a05c', '#ffcd75'], 1.9 - (x + y) / 15, x, y);
            }
            if (x >= 5 && x <= 25 && y >= 5 && y <= 19) {
                if (y >= 18) return (x + y) % 2 ? '#f4f4f4' : '#94b0c2';
                return y === 15 || x === 22 ? '#29366f' : pick(['#29366f', '#3b5dc9', '#41a6f6'], 1.6 - (x - y) / 28, x, y);
            }
            return null;
        }),
        block: () => shape(19, 19, (x, y) => {
            if (x < 2 || y < 2 || x > 16 || y > 16) return null;
            for (const [cx, cy] of [[6, 6], [12, 6], [6, 12], [12, 12]]) {
                const d = from(x, y, cx, cy);
                if (d <= 2.3) return pick(BRICK, (0.75 - ((x - cx) + (y - cy)) / 9) * 8, x, y);
                if (from(x, y, cx + 1, cy + 1) <= 2.4) return '#1c5a5f';
            }
            if (y >= 15) return '#257179';
            return x === 2 || y === 2 ? '#7be08a' : '#38b764';
        }),
        duck: () => {
            const rows = [
                '.....yyyy........',
                '....yYYyyy.......',
                '...yYyyyyyy......',
                '...yyykyyyy......',
                '.oooyyyyyyy...yy.',
                'oOooyyyyyyy..yyy.',
                '.ooyyyyyyyyyyyyz.',
                '..yYYyyyyyyyyyyz.',
                '..yYyyyyzzzyyyzz.',
                '..yyyyyzyyyyyzz..',
                '..yyyyyyzzzzzyz..',
                '...yyyyyyyyyzz...',
                '....zyyyyyzzz....',
                '......zzzz.......'
            ];
            const tone = { y: '#ffcd75', Y: '#fff1b8', z: '#e79a3f', o: '#ef7d57', O: '#ffb08a', k: '#1a1c2c' };
            return shape(19, 16, (x, y) => tone[rows[y - 1]?.[x - 1]] || null);
        }
    };

    // Curled up asleep. `flick` moves the tip of the tail, `peek` opens an eye.
    // Painted back to front, body, tail and head, each with a dark edge where it lies on the last.
    function catShape(flick, peek) {
        const tail = [[29, 14, 2.6], [28.4, 17, 2.7], [26.6, 19.8, 2.7], [23.8, 21.8, 2.6], [20.6, 22.6, 2.4]]
            .concat([[[17.6, 22.6, 2.2]], [[18, 21.2, 2.2]], [[19.4, 19.4, 2.2]]][flick]);
        const hx = 9.5;
        const hy = 16.5;
        const ear = (x, y, ex) => y >= 7 && y < 14 && Math.abs(x - ex) <= (y - 6.4) * 0.6;
        const layers = [
            [(x, y) => dist((x - hx) / 1.18, y - hy) <= 6.1 || ear(x, y, 4.6) || ear(x, y, 14.4), (x, y) => {
                if (y < 13 && (ear(x, y, 4.6) || ear(x, y, 14.4)) && dist((x - hx) / 1.18, y - hy) > 5.6) {
                    return y > 8 && Math.abs(x - (x < hx ? 5 : 14)) < 1.2 ? '#f0a08c' : '#94b0c2';
                }
                const side = Math.abs(x - hx);
                if (peek && x > hx && side > 2 && side < 5) {
                    if (y === 15) return '#29304a';
                    if (y === 16 || y === 17) return side === 3.5 ? '#1a1c2c' : '#a7f070';
                } else if ((y === 17 && (side === 2.5 || side === 3.5)) || (y === 16 && (side === 1.5 || side === 4.5))) return '#29304a';
                if (y === 19 && side < 1) return '#ef7d57';
                if (y > 17 && dist(x - hx, (y - 20.4) * 1.3) < 4) return '#f4f4f4';
                if (y < 15 && y > 11 && (side < 1 || Math.abs(side - 2.5) < 0.6)) return '#566c86';
                return pick(FUR, (0.7 - ((x - hx) + (y - hy)) / 26) * 8, x, y);
            }],
            [(x, y) => tail.some(([tx, ty, r]) => dist(x - tx, y - ty) <= r), (x, y) => {
                const k = tail.reduce((m, q, i) => (dist(x - q[0], y - q[1]) < dist(x - tail[m][0], y - tail[m][1]) ? i : m), 0);
                return k === 5 ? '#f4f4f4' : k % 2 ? '#566c86' : pick(FUR, 4.6 - (y - tail[k][1]) * 0.8, x, y);
            }],
            [(x, y) => dist((x - 18.5) / 12.4, (y - 12.5) / 10.2) <= 1, (x, y) => {
                const b = dist((x - 18.5) / 12.4, (y - 12.5) / 10.2);
                const a = Math.atan2((y - 12.5) / 10.2, (x - 18.5) / 12.4);
                if (b > 0.45 && a > -2.5 && a < 0.5 && Math.cos(a * 9) > 0.66) return '#566c86';
                return pick(FUR, (0.64 - ((x - 18.5) + (y - 12.5) * 1.3) / 50 - (b > 0.86 ? 0.12 : 0)) * 8, x, y);
            }]
        ];
        return shape(33, 27, (x, y) => {
            for (let k = 0; k < layers.length; k += 1) {
                const [has, color] = layers[k];
                if (has(x, y)) return color(x, y);
                const edge = has(x - 1, y) || has(x + 1, y) || has(x, y - 1) || has(x, y + 1);
                if (edge && layers.slice(k + 1).some(([below]) => below(x, y))) return '#29304a';
            }
            return null;
        });
    }
    const CAT = { dx: -17, dy: -14 };

    // The robot: a black shell, square behind and round in front, like the real one.
    const FACES = 48;
    function robotShape(a, mood) {
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const c = 12;
        // the eyes stay square whichever way it faces
        const at2 = (u, v) => [Math.round(c + u * ca - v * sa - 0.5), Math.round(c + u * sa + v * ca - 0.5)];
        const two = ([ex, ey], x, y) => x >= ex && x <= ex + 1 && y >= ey && y <= ey + 1;
        const eyes = [at2(5, -2.8), at2(5, 2.8)];
        const lamp = at2(-4.6, 0);
        return shape(25, 25, (x, y) => {
            const dx = x - c;
            const dy = y - c;
            const u = dx * ca + dy * sa;        // forward
            const v = -dx * sa + dy * ca;       // to its right
            const side = Math.abs(v);
            if (side > 6.6 && side <= 8.4 && u > -5 && u < 1.2) return '#566c86';       // wheels
            const front = u > 0.5 ? dist((u - 0.5) / 8, v / 7.4) : 0;
            if (side > 7.3 || u < -7.2 || front > 1 || (u < -5.8 && side > 6)) return null;
            const eye = eyes.find(e => two(e, x, y));
            if (eye) return mood === 'open' ? '#73eff7' : y === eye[1] + 1 ? '#41a6f6' : '#0f1020';
            if (u > 2.4) return '#0f1020';                  // the visor
            const rimLit = dx + dy * 1.2 < -7;
            if (u > -2.8 && u < -1.6) return '#7f93ad';     // the strap over the lid
            if (two(lamp, x, y)) return '#e0433f';
            return rimLit ? '#566c86' : pick(['#262b44', '#333c57', '#434e6d'], 1 - (dx + dy) / 11, x, y);
        });
    }

    const WOOD = expand(['#a5662f', '#c48445', '#dca25d', '#edbd7a', '#f8d99f', '#fff0c9'], 3).map(u32);
    const DULL = expand(['#6a4830', '#80583a', '#946945', '#a67a52', '#b88c62'], 3).map(u32);

    // the same boards twice: under dust, and wiped so the window shines on them
    function boards(isClean) {
        const L = bitmap(W, H);
        const x1 = W - EDGE;
        const y1 = H - EDGE - LIP;
        const board = 18;
        const rnd = rng(11);
        const paneX = W * 0.56;
        for (let y = EDGE; y < y1; y += 1) {
            const row = Math.floor((y - EDGE) / board);
            const inRow = (y - EDGE) % board;
            for (let x = EDGE; x < x1; x += 1) {
                const shift = hash(row, 5) * 160;
                const joint = (x + shift) % 150 < 1;
                const plank = hash(row, Math.floor((x + shift) / 150), 2);
                const grain = noise(x * 0.045 + row * 9, y * 0.8, 3) * 0.7 + noise(x * 0.16, y * 1.7, 8) * 0.3;
                const n = isClean ? WOOD.length - 1 : DULL.length - 1;
                let v = 0.3 + plank * 0.16 + (grain - 0.5) * 0.42;
                if (inRow === 0 || joint) v -= 0.3;
                else if (inRow === 1) v += 0.1;
                if (isClean) {
                    // the window's reflection: two leaning panes
                    const lean = x + (y - EDGE) * 0.55 - paneX;
                    const wide = Math.max(34, W * 0.12);
                    if (lean > 0 && lean < wide * 2 + 4 && Math.abs(lean - wide - 2) > 2 && y > EDGE + 7 && y < y1 - 7 && Math.abs(y - (EDGE + y1) / 2) > 1.6) v += 0.24;
                    v += 0.1;
                } else v += (noise(x * 0.05, y * 0.07, 21) - 0.5) * 0.3;
                L.set(x, y, pick(isClean ? WOOD : DULL, v * n, x, y));
            }
        }
        if (!isClean) {
            const spotAt = () => [EDGE + 8 + Math.floor(rnd() * (W - EDGE * 2 - 16)), EDGE + 8 + Math.floor(rnd() * (y1 - EDGE - 16))];
            // coffee rings, crumbs, and dust
            for (let n = 0; n < (W > 260 ? 3 : 2); n += 1) {
                const [cx, cy] = spotAt();
                const r = 5 + rnd() * 2.5;
                const open = rnd() * TAU;
                for (let y = -9; y <= 9; y += 1) {
                    for (let x = -9; x <= 9; x += 1) {
                        const d = dist(x, y);
                        if (Math.abs(d - r) < 0.8 && Math.abs(turn(Math.atan2(y, x), open)) > 0.6 && inside(cx + x, cy + y, 1)) L.set(cx + x, cy + y, u32(th(x + 9, y + 9) < 0.6 ? '#63402a' : '#74502f'));
                    }
                }
            }
            const crumbs = ['#e2bd86', '#5a3821', '#d8a777', '#76804f'].map(u32);
            for (let n = 0; n < (W * H) / 85; n += 1) {
                const [cx, cy] = spotAt();
                const x = cx + Math.floor(rnd() * 15 - 7);
                const y = cy + Math.floor(rnd() * 15 - 7);
                const c = crumbs[n % 4];
                L.set(x, y, c);
                if (n % 3 === 0) L.set(x + 1, y, c);
                if (n % 7 === 0) L.set(x, y + 1, u32('#5a3821'));
            }
        }
        for (let x = EDGE; x < x1; x += 1) L.set(x, EDGE, u32(isClean ? '#fbe3b0' : '#c79c70'));
        return L.done();
    }

    // everything that never changes: the floor, the table's shadow and its front side
    function room() {
        const L = bitmap(W, H);
        const tile = ['#231d38', '#2b2440', '#352c4f', '#40365e'].map(u32);
        for (let y = 0; y < H; y += 1) {
            for (let x = 0; x < W; x += 1) {
                const odd = (Math.floor(x / 14) + Math.floor(y / 14)) % 2;
                let v = odd ? 2.1 : 1.1;
                if (x % 14 === 0 || y % 14 === 0) v -= 0.7;
                if (x > EDGE + 2 && y > H - EDGE - 3) v -= 1.3 * (1 - (y - H + EDGE) / 9);
                if (y > EDGE + 2 && x > W - EDGE - 1) v -= 1.2 * (1 - (x - W + EDGE) / 7);
                L.set(x, y, pick(tile, v, x, y));
            }
        }
        const line = u32('#1a1c2c');
        for (let y = EDGE - 1; y <= H - EDGE; y += 1) for (let x = EDGE - 1; x <= W - EDGE; x += 1) L.set(x, y, line);
        const side = expand(['#4e2c1a', '#6e3b1f', '#8a5230'], 2).map(u32);
        for (let y = H - EDGE - LIP; y < H - EDGE; y += 1) {
            for (let x = EDGE; x < W - EDGE; x += 1) L.set(x, y, pick(side, 2.6 - (y - H + EDGE + LIP) * 0.5 + noise(x * 0.08, y, 4), x, y));
        }
        return L.done();
    }

    const box = (color, x, y, w, h) => {
        ctx.fillStyle = color;
        ctx.fillRect(x, y, w, h);
    };

    // ---------------- its map ----------------
    // Three depths of light, as in a strategy game: never seen, seen before, in view right now.
    const FOG = ['#11132a', '#161936'].map(u32);
    const DOT = u32('#262b52');
    const SEEN = expand(['#1d2344', '#34406a', '#566c86', '#8aa5bb', '#c3d6e0', '#f4f4f4'], 2).map(u32);
    const TIDY = expand(['#10302f', '#1d5650', '#2f8371', '#5fb898', '#a9e6c9', '#effff4'], 2).map(u32);
    const FOUND = ['#ef7d57', '#ffcd75', '#b13e53'].map(u32);
    const CLIFF = ['#e0433f', '#5d275d'].map(u32);
    const DUST = u32('#b98a55');
    const KEEP = u32('#a2627a');

    function mapColor(x, y) {
        const inX = x - EDGE;
        const inY = y - EDGE;
        const c = Math.floor(inX / CELL);
        const r = Math.floor(inY / CELL);
        const out = Math.max(EDGE - x, x - (W - EDGE) + 1, EDGE - y, y - (H - EDGE - LIP) + 1);
        if (out > 0) {
            // past the edge: hatched where it has felt the drop
            if (out > 5 || !rim[clamp(r, 0, mRows - 1) * mCols + clamp(c, 0, mCols - 1)]) return FOG[0];
            return out === 1 ? CLIFF[0] : (x + y) % 4 === 0 ? CLIFF[1] : FOG[0];
        }
        const i = r * mCols + c;
        const px = inX - c * CELL;
        const py = inY - r * CELL;
        if (!seen[i]) return px === 1 && py === 1 && (c + r) % 2 === 0 ? DOT : FOG[(c + r) & 1];
        if (seen[i] === 2) return px === 2 || py === 2 ? FOUND[2] : lit[i] > 0.5 ? FOUND[1] : FOUND[0];
        if (near[i] && (x + y) % 3 === 0) return KEEP;
        const v = 4 + lit[i] * 4 - (px === 2 || py === 2 ? 1 : 0);
        if (done[i]) return pick(TIDY, v, x, y);
        return px === 1 && py === 1 && hash(c, r, 4) < 0.42 ? DUST : pick(SEEN, v, x, y);
    }

    // Repaints only the squares that changed. While the view opens, everything within `radius`.
    let painted = null;
    let newRim = false;
    function paintMap(radius) {
        const { buf } = pics.map;
        const paint = (x0, y0, x1, y1) => {
            for (let y = Math.max(0, y0); y < Math.min(H, y1); y += 1) for (let x = Math.max(0, x0); x < Math.min(W, x1); x += 1) buf[y * W + x] = mapColor(x, y);
        };
        if (radius < W + H) {
            painted = null;
            for (let y = 0; y < H; y += 1) {
                for (let x = 0; x < W; x += 1) buf[y * W + x] = dist(x - bot.x, y - bot.y) + th(x, y) * 9 > radius ? 0 : mapColor(x, y);
            }
            return;
        }
        const all = !painted;
        if (all) {
            painted = new Int16Array(seen.length);
            paint(0, 0, W, H);
        }
        for (let i = 0; i < seen.length; i += 1) {
            const now = seen[i] | done[i] << 2 | near[i] << 3 | Math.round(lit[i] * 24) << 4;
            if (now === painted[i]) continue;
            painted[i] = now;
            if (all) continue;
            const x = EDGE + (i % mCols) * CELL;
            const y = EDGE + Math.floor(i / mCols) * CELL;
            paint(x, y, Math.min(W - EDGE, x + CELL), Math.min(H - EDGE - LIP, y + CELL));
        }
        if (newRim && !all) {
            paint(EDGE - 6, EDGE - 6, W - EDGE + 6, EDGE);
            paint(EDGE - 6, H - EDGE - LIP, W - EDGE + 6, H - EDGE - LIP + 6);
            paint(EDGE - 6, EDGE, EDGE, H - EDGE - LIP);
            paint(W - EDGE, EDGE, W - EDGE + 6, H - EDGE - LIP);
        }
        newRim = false;
    }

    // ---------------- showing the search ----------------
    const TINT = expand(['#8b5cf6', '#5f6fe8', '#41a6f6', '#73eff7'], 4).map(u32);
    const FRONT = u32('#eafcff');
    const CHAIN = u32('#ffe08a');
    function paintWave(buf) {
        const w = wave;
        const count = Math.min(w.order.length, Math.floor(w.order.length * Math.min(1, w.t / w.time)));
        const lead = Math.max(6, w.order.length * 0.07);
        const square5 = (i, density, color) => {
            const x0 = Math.round(spotX(i) - gridX / 2);
            const x2 = Math.round(spotX(i) + gridX / 2) - 1;
            const y0 = Math.round(spotY(i) - gridY / 2);
            const y2 = Math.round(spotY(i) + gridY / 2) - 1;
            for (let y = y0; y < y2; y += 1) for (let x = x0; x < x2; x += 1) if (th(x, y) < density) buf[y * W + x] = color;
        };
        for (let k = 0; k < count; k += 1) {
            const i = w.order[k];
            const age = count - k;
            const hot = w.t < w.time && age < lead;
            square5(i, (hot ? 1 : 0.62) * w.fade, hot && age < lead * 0.4 ? FRONT : TINT[Math.round(w.cost[i] / w.most * (TINT.length - 1))]);
        }
        // the squares it chose light up from the goal back to the robot, then the smooth path stays
        if (w.t >= w.time) {
            const shown = Math.ceil(w.cells.length * Math.min(1, (w.t - w.time) / 0.16));
            for (let k = 0; k < shown; k += 1) square5(w.cells[w.cells.length - 1 - k], clamp(1.5 - (w.t - w.time) * 2.6, 0, 1), CHAIN);
        }
    }

    function paintWet(buf) {
        for (let c = 0; c < wet.length; c += 1) {
            const v = wet[c];
            if (v <= 0) continue;
            const x0 = EDGE + (c % mCols) * CELL;
            const y0 = EDGE + Math.floor(c / mCols) * CELL;
            for (let y = y0; y < y0 + CELL; y += 1) {
                for (let x = x0; x < x0 + CELL; x += 1) {
                    if (x >= W - EDGE || y >= H - EDGE - LIP) continue;
                    if (v > 0.55 ? th(x, y) < (v - 0.4) * 0.7 : (x + y * 2) % 9 < 2 && th(x, y) < v) buf[y * W + x] = v > 0.55 ? WET[0] : WET[1];
                }
            }
        }
    }
    const WET = ['#c3a6f2', '#fff6dc'].map(u32);

    // ---------------- drawing ----------------
    const GLYPH = {
        '!': ['.r.', '.r.', '.r.', '...', '.r.'],
        '?': ['bb.', '..b', '.b.', '...', '.b.'],
        dots: ['...', '...', 'n.n', '...', '...'],
        ok: ['...', '..g', 'g.g', '.g.', '...'],
        z: ['nnn', '..n', '.n.', 'n..', 'nnn']
    };
    const INK = { r: '#b13e53', b: '#29366f', n: '#566c86', g: '#1f7050' };
    function bubble(what, x, y) {
        const up = y > 26;
        const by = up ? y - 22 : y + 13;
        const bx = clamp(x - 4, 1, W - 11);
        box('#1a1c2c', bx, by + 1, 9, 7);
        box('#1a1c2c', bx + 1, by, 7, 9);
        box('#f4f4f4', bx + 1, by + 1, 7, 7);
        box('#1a1c2c', bx + 3, up ? by + 9 : by - 1, 3, 1);
        box('#f4f4f4', bx + 4, up ? by + 8 : by, 1, 1);
        GLYPH[what].forEach((row, j) => [...row].forEach((k, i) => { if (k !== '.') box(INK[k], bx + 3 + i, by + 2 + j, 1, 1); }));
    }

    function drawThing(t) {
        const drop = t.drop > 0 ? Math.round(t.drop * t.drop * 60) : 0;
        const lift = t === held?.t ? 5 : drop;
        const x = Math.round(t.x);
        const y = Math.round(t.y);
        ctx.fillStyle = lift ? 'rgba(40, 20, 10, .2)' : 'rgba(40, 20, 10, .32)';
        for (let dy = -2; dy <= 3; dy += 1) {
            const half = Math.round((t.r + 1) * Math.sqrt(1 - ((dy - 0.5) / 4) ** 2));
            ctx.fillRect(x - half + 2 + Math.round(lift / 3), y + t.r - 3 + dy, half * 2, 1);
        }
        if (t.kind === 'cat') {
            const beat = (clock + t.seed * 9) % 6.5;
            const tail = beat < 0.14 || (beat > 0.42 && beat < 0.56) ? 1 : beat < 0.42 ? 2 : 0;
            const peek = dist(bot.x - t.x, bot.y - t.y) < t.r + R + 13;
            ctx.drawImage(pics.cat[tail][peek ? 1 : 0], x + CAT.dx, y + CAT.dy - lift);
        } else {
            const pic = pics[t.kind];
            ctx.drawImage(pic, x - (t.kind === 'mug' ? 9 : pic.width >> 1), y - (pic.height >> 1) - lift);
            if (t.kind === 'mug' && !lift && !still()) {
                const s = Math.floor(clock * 3 + t.seed * 5) % 6;
                ctx.fillStyle = 'rgba(255, 246, 220, .7)';
                ctx.fillRect(x - 2 + (s > 2), y - 4 - s, 1, 2);
                ctx.fillRect(x + 1 - (s > 1 && s < 5), y - 7 - ((s + 3) % 6), 1, 2);
            }
        }
    }

    function drawRays() {
        if ((!driving && (mode === 'rest' || mode === 'sleep')) || mode === 'bow') return;
        const map = lens > 0.5;
        const n = map ? 11 : 5;
        const range = map ? sight : 32;
        const wide = map ? FAN : 0.9;
        const ping = still() ? 0 : (clock * 46) % 18;
        for (let k = 0; k < n; k += 1) {
            const r = ray(bot.a - wide + (wide * 2 * k) / (n - 1), range);
            const x = Math.round(bot.x + r.dx * r.d);
            const y = Math.round(bot.y + r.dy * r.d);
            if (map) {
                // a line with a pulse running outwards, and a mark where it meets something
                for (let d = R + 1; d < r.d - 1; d += 1) {
                    ctx.fillStyle = (d - ping + 90) % 18 < 4 ? '#ffffff' : r.what ? '#a9627e' : '#6b8fc4';
                    ctx.fillRect(Math.round(bot.x + r.dx * d), Math.round(bot.y + r.dy * d), 1, 1);
                }
                if (r.what) {
                    box('#1a1c2c', x - 1, y - 1, 4, 4);
                    box(r.what === 'edge' ? '#ff6b7f' : '#ffcd75', x, y, 2, 2);
                }
            } else {
                ctx.fillStyle = r.what === 'edge' ? '#c02f45' : r.what ? '#b1521f' : '#4c3f7a';
                for (let d = R + 2; d < r.d - 1; d += 3) ctx.fillRect(Math.round(bot.x + r.dx * d), Math.round(bot.y + r.dy * d), 1, 1);
                if (r.what) ctx.fillRect(x - 1, y - 1, 2, 2);
            }
        }
    }

    function drawPath() {
        const p = path;
        if (!p) return;
        const big = !!trip;
        const map = lens > 0.5;
        const gap = big ? 6 : 5;
        // while the path is being laid it grows from the goal back to the robot
        const from0 = mode === 'think' && wave ? Math.floor(p.n * (1 - clamp((wave.t - wave.time - 0.06) / 0.2, 0, 1))) : 0;
        const start = Math.max(p.k + 9, from0);
        for (let i = p.n - 1; i >= start; i -= gap) {
            const x = Math.round(p.xs[i]);
            const y = Math.round(p.ys[i]);
            if (big && !seen[square(p.xs[i], p.ys[i])]) {
                // a guess: it has not looked there yet
                box(map ? '#b39a55' : '#f0dcb8', x, y, 2, 2);
            } else if (big) {
                box('#1a1c2c', x - 1, y - 1, 4, 4);
                box(map ? '#ffe08a' : '#ffffff', x, y, 2, 2);
            } else {
                if (map) box('#1a1c2c', x - 1, y - 1, 3, 3);
                box(map ? '#ffe08a' : '#fff0c9', x, y, 1, 1);
            }
        }
    }

    function drawFlag() {
        if (!trip) return;
        const x = Math.round(trip.x);
        const y = Math.round(trip.y);
        const beat = still() ? 0 : Math.floor(clock * 5) % 2;
        ctx.fillStyle = '#1a1c2c';
        const b = 6 + beat;
        [[-b, -b, 1, 1], [b, -b, -1, 1], [-b, b, 1, -1], [b, b, -1, -1]].forEach(([dx, dy, sx, sy]) => {
            for (let k = 0; k < 3; k += 1) {
                box(lens > 0.5 ? '#ffe08a' : '#ffffff', x + dx + k * sx, y + dy, 1, 1);
                box(lens > 0.5 ? '#ffe08a' : '#ffffff', x + dx, y + dy + k * sy, 1, 1);
            }
        });
        box('#1a1c2c', x - 1, y - 12, 3, 14);
        box('#f4f4f4', x, y - 11, 1, 12);
        box('#1a1c2c', x + 1, y - 12, 9, 7);
        box('#e0433f', x + 1, y - 11, 7 + beat, 2);
        box('#b13e53', x + 1, y - 9, 8 - beat, 2);
    }

    const HAND = [
        '....kk.......', '...kwwk......', '...kwwk......', '...kwwkkk....', '...kwwkwwkk..',
        '.kkkwwkwwkwk.', 'kwwkwwwwwwwwk', 'kwwwwwwwwwwwk', '.kwwwwwwwwwwk', '..kwwwwwwwwk.', '..kkwwwwwwk..', '...kkkkkkkk..'
    ];

    // hazard stripes along the edge it was sent over
    function drawCliff() {
        if (!no || (no.t < 0.3 && !still() && Math.floor(no.t * 14) % 2)) return;
        const { nx, ny } = no;
        const long = 12;
        const line = nx ? (nx < 0 ? EDGE - 3 : W - EDGE + 2) : ny < 0 ? EDGE - 3 : H - EDGE - LIP + 2;
        const mid = clamp(Math.round(nx ? bot.y : bot.x), EDGE + long, (nx ? H - LIP : W) - EDGE - long);
        for (let k = -long; k <= long; k += 1) {
            for (let d = -2; d <= 2; d += 1) {
                const rim = Math.abs(k) === long || Math.abs(d) === 2;
                if (Math.abs(k) === long && Math.abs(d) === 2) continue;
                const color = rim || (((k + d) % 6) + 6) % 6 > 2 ? '#1a1c2c' : '#ffcd75';
                if (nx) box(color, line + d, mid + k, 1, 1);
                else box(color, mid + k, line + d, 1, 1);
            }
        }
    }

    function drawBot() {
        // it leans over the edge, jerks back, and stands
        const lean = !no || still() ? 0 : no.t < 0.1 ? 1 : no.t < 0.24 ? -2 : no.t < 0.32 ? -1 : 0;
        const x = Math.round(bot.x) + (no?.nx || 0) * lean;
        const y = Math.round(bot.y) + (no?.ny || 0) * lean;
        const hop = mode === 'bow' && modeT > 1.35 && modeT < 1.75 ? 2 : 0;
        const asleep = !driving && (mode === 'rest' || mode === 'sleep');
        if (!asleep) {
            const glow = pics.glow[Math.sin(clock * 4) > 0 ? 1 : 0];
            ctx.drawImage(glow, x - (glow.width >> 1), y - (glow.height >> 1));
        }
        ctx.fillStyle = 'rgba(30, 14, 30, .35)';
        for (let dy = -6; dy <= 8; dy += 1) ctx.fillRect(x - Math.round(Math.sqrt(81 - dy * dy)) + 2, y + dy + 2, Math.round(Math.sqrt(81 - dy * dy)) * 2 - 1, 1);
        const step = Math.round(((bot.a % TAU) + TAU) / TAU * FACES) % FACES;
        const blink = asleep || (no && no.t > 0.34 && no.t < 0.98) || (!still() && (clock % 3.9 < 0.13 || (clock % 11 > 10.7 && clock % 11 < 10.8))) || (mode === 'bow' && modeT > 1.2);
        const pose = pics.robot[blink ? 1 : 0];
        if (!pose[step]) pose[step] = robotShape(step / FACES * TAU, blink ? 'shut' : 'open');
        ctx.drawImage(pose[step], x - 12, y - 12 - hop);
        // the wheels' tread rolls with it
        const fx = Math.cos(bot.a);
        const fy = Math.sin(bot.a);
        [-1, 1].forEach(side => {
            const roll = ((bot.x * fx + bot.y * fy) % 3 + 3) % 3;
            for (let d = -5 + roll; d < 1; d += 3) box('#1a1c2c', Math.round(x + fx * d - fy * 7.9 * side), Math.round(y - hop + fy * d + fx * 7.9 * side), 1, 1);
        });
        // stuck, it looks up at you
        if (mode === 'stuck') {
            const up = clock % 2.6 > 0.14;
            const ex = x + Math.round(fx * 2);
            const ey = y + Math.round(fy * 2);
            box('#0f1020', ex - 5, ey - 3, 11, 6);
            [-4, 2].forEach(d => box(up ? '#73eff7' : '#29366f', ex + d, up ? ey - 2 : ey, 3, up ? 3 : 1));
        }
        const show = still() && mode !== 'stuck' && !no ? '' : mode === 'stuck' ? '?' : mode === 'think' ? (trip?.again && wave.t < 0.45 ? '!' : 'dots') : asleep ? (clock % 4 < 2.4 ? 'z' : '') : face;
        if (show) bubble(show, x, y);
    }

    function drawHand() {
        if (!demo) return;
        const { x, y, press, load } = demo;
        if (load) drawThing({ ...load, x: x - 1, y: y - 7, drop: 0, seed: 0 });
        kit.paint(ctx, HAND, Math.round(x) - 4, Math.round(y) + (press ? 1 : 0));
        if (press) {
            [[-7, -3], [7, -3], [0, -8]].forEach(([dx, dy]) => box('#ffffff', Math.round(x) + dx, Math.round(y) + dy, 1, 2));
        }
    }

    function draw() {
        ctx.drawImage(pics.room, 0, 0);
        const radius = lens >= 1 ? Infinity : lens * lens * (3 - 2 * lens) * (dist(W, H) + 12);
        const showing = wave && wave.fade > 0;
        if (lens < 1) {
            ctx.drawImage(pics.dirty, 0, 0);
            ctx.drawImage(pics.wiped, 0, 0);
            if (settle > 0) {
                // dust drifting back in before a new round
                ctx.globalAlpha = Math.floor(settle * 6) / 6;
                ctx.drawImage(pics.clean, 0, 0);
                ctx.globalAlpha = 1;
            }
            pics.fx.buf.fill(0);
            paintWet(pics.fx.buf);
            if (showing) paintWave(pics.fx.buf);
            ctx.drawImage(pics.fx.done(), 0, 0);
            motes.forEach(m => {
                const k = m.t / 0.45;
                box(m.c, Math.round(m.x + (bot.x - m.x) * k * k), Math.round(m.y + (bot.y - m.y) * k * k - Math.sin(k * Math.PI) * 5), 1, 1);
            });
        }
        if (lens < 1) {
            drawRays();
            drawPath();
            things.slice().sort((a, b) => a.y - b.y).forEach(drawThing);
        }
        if (lens > 0) {
            paintMap(radius);
            ctx.drawImage(pics.map.done(), 0, 0);
            if (lens >= 1) {
                if (showing) {
                    pics.fx.buf.fill(0);
                    paintWave(pics.fx.buf);
                    ctx.drawImage(pics.fx.done(), 0, 0);
                }
                drawRays();
                drawPath();
                // the visitor may still move things about, so hint where they really are
                if (held) drawThing(held.t);
            }
        }
        drawFlag();
        drawCliff();
        drawBot();
        if (held && lens < 1) drawThing(held.t);
        if (mode === 'bow' && lens < 1) {
            sparks.forEach(s => {
                const k = (modeT - s.at) / 0.5;
                if (k < 0 || k > 1) return;
                const n = k < 0.3 || k > 0.75 ? 1 : 2;
                box('#ffffff', s.x, s.y - n, 1, n * 2 + 1);
                box('#ffffff', s.x - n, s.y, n * 2 + 1, 1);
            });
        }
        if (cursor?.on) {
            const { x, y } = cursor;
            [[-5, 0, 3, 1], [3, 0, 3, 1], [0, -5, 1, 3], [0, 3, 1, 3]].forEach(([dx, dy, w, h]) => {
                box('#1a1c2c', x + dx - 1, y + dy - 1, w + 2, h + 2);
            });
            [[-5, 0, 3, 1], [3, 0, 3, 1], [0, -5, 1, 3], [0, 3, 1, 3]].forEach(([dx, dy, w, h]) => box('#ffffff', x + dx, y + dy, w, h));
        }
        drawHand();
    }

    // ---------------- things on the table ----------------
    const roomFor = (x, y, r) => inside(x, y, r - 2) && dist(bot.x - x, bot.y - y) >= r + R + 1
        && things.every(t => dist(t.x - x, t.y - y) >= t.r + r);

    const pickKind = () => {
        let kind = ORDER[nextKind % ORDER.length];
        if (kind === 'cat' && things.filter(t => t.kind === 'cat').length > 1) kind = 'block';
        return kind;
    };

    function showNext() {
        if (!nextArt) return;
        const kind = pickKind();
        const pic = kind === 'cat' ? pics.cat[0][0] : pics[kind];
        nextArt.width = 33;
        nextArt.height = 27;
        nextArt.getContext('2d').drawImage(pic, (33 - pic.width) >> 1, (27 - pic.height) >> 1);
    }

    function put(x, y, kind, drop = 0) {
        const r = SIZE[kind];
        x = Math.round(x);
        y = Math.round(y);
        if (!roomFor(x, y, r)) return null;
        const t = { x, y, r, kind, drop, known: false, seed: hash(x, y, things.length) };
        things.push(t);
        return t;
    }

    // whatever stood there leaves a patch nobody has looked at yet
    function forget(t) {
        for (let c = 0; c < seen.length; c += 1) {
            if (dist(squareX(c) - t.x, squareY(c) - t.y) < t.r + 2.5) {
                seen[c] = 0;
                lit[c] = 0;
            }
        }
    }

    function changed() {
        dull = 0;
        learn();
        survey();
        if (mode === 'rest' || mode === 'stuck') become(count() < 1 || trip ? 'clean' : mode);
        if (still() && mode !== 'wait' && trip) stillPlan(trip);
        else if (still()) draw();
    }

    function take(t) {
        things.splice(things.indexOf(t), 1);
        forget(t);
        for (let k = 0; k < 7; k += 1) motes.push({ x: t.x + Math.cos(k) * t.r, y: t.y + Math.sin(k) * t.r, t: 0.05 * k, c: '#fff6dc' });
        if (mode === 'clean' && !driving) path = null;
        changed();
    }

    // puts something down right where it is about to go
    function block() {
        if (still() && (mode === 'wait' || !trip)) stillPlan(farSpot());
        let kind = pickKind();
        if (things.length >= limit) {
            // the table is full: whatever has been there longest gets moved into the way
            const t = things.shift();
            forget(t);
            kind = t.kind;
        } else nextKind += 1;
        const r = SIZE[kind];
        const p = path;
        const spots = [];
        if (p && !driving) {
            for (let d = r + R + 14; d < 90; d += 4) {
                const i = p.k + d;
                if (i < p.n) spots.push([p.xs[i], p.ys[i]]);
            }
        }
        for (let d = r + R + 12; d < 80; d += 6) spots.push([bot.x + Math.cos(bot.a) * d, bot.y + Math.sin(bot.a) * d]);
        const rnd = rng(Math.round(clock * 60) + things.length);
        for (let k = 0; k < 90; k += 1) spots.push([EDGE + 12 + rnd() * (W - EDGE * 2 - 24), EDGE + 12 + rnd() * (H - EDGE * 2 - 28)]);
        // not on top of the place it was sent to
        const ok = spots.find(([x, y]) => roomFor(x, y, r) && (!trip || dist(trip.x - x, trip.y - y) > r + R + 4));
        const t = ok && put(ok[0], ok[1], kind, still() ? 0 : 0.5);
        if (!t) say('No room for more. Tap something to take it away.', 2200);
        if (t && still()) {
            t.known = true;
            sense();
        }
        changed();
        showNext();
        return t;
    }

    // ---------------- rounds ----------------
    function layTable() {
        things = [];
        nextKind = 0;
        bot.x = EDGE + R + 7;
        bot.y = EDGE + R + 7;
        bot.a = 0.35;
        const set = W > 300
            ? [['mug', 0.29, 0.36], ['plant', 0.47, 0.7], ['cat', 0.7, 0.36], ['books', 0.88, 0.72]]
            : W > 200
                ? [['mug', 0.33, 0.34], ['cat', 0.66, 0.36], ['books', 0.5, 0.74]]
                : [['mug', 0.42, 0.3], ['cat', 0.62, 0.62]];
        set.forEach(([kind, x, y]) => put(EDGE + x * (W - EDGE * 2), EDGE + y * (H - EDGE * 2 - LIP), kind));
    }

    // fresh: also put the first things back. Otherwise the table just gets dirty again.
    function startOver(isFresh) {
        if (isFresh) layTable();
        else if (!still()) settle = 1;
        const n = mCols * mRows;
        seen = new Uint8Array(n);
        lit = new Float32Array(n);
        rim = new Uint8Array(n);
        painted = null;
        near = new Uint8Array(n);
        done = new Uint8Array(n);
        wet = new Float32Array(n);
        things.forEach(t => { t.known = false; });
        pics.wiped.getContext('2d').clearRect(0, 0, W, H);
        trip = path = wave = demo = no = null;
        motes = [];
        face = '';
        fresh = false;
        dull = 0;
        bot.v = 0;
        learn();
        survey();
        sense();
        fresh = false;
        wipe();
        count();
        become(driving ? 'clean' : 'look');
    }

    // Without motion: a picture of the job half done, with the way across planned.
    function stillLife() {
        become('clean');
        for (let n = 0; n < 30 * 14 && mode !== 'rest'; n += 1) tick(1 / 30);
        stillPlan(farSpot());
    }
    const farSpot = () => ({ x: bot.x < W / 2 ? W - EDGE - R - 12 : EDGE + R + 12, y: H * 0.42 });
    function stillPlan(to) {
        trip = { ...to };
        plan();
        if (!wave || !trip) return;
        path = trip.path;
        wave.t = wave.time + 9;
        draw();
    }
    // the visitor sent it: be there at once, and leave the way it took on show
    function finishNow() {
        const flag = { ...trip };
        let shown = null;
        for (let n = 0; n < 60 * 40 && trip; n += 1) {
            if (mode === 'think') {
                wave.t = 99;
                shown = { path: trip.path, wave };
            }
            tick(1 / 60);
        }
        if (!shown) return;
        trip = flag;
        path = { ...shown.path, k: 0 };
        wave = { ...shown.wave, t: shown.wave.time + 9, fade: 1 };
        become('wait');
        draw();
    }

    function measure() {
        const b = stageEl.getBoundingClientRect();
        const bw = b.width || canvas.getBoundingClientRect().width;
        const bh = b.height || canvas.getBoundingClientRect().height;
        if (!bw || !bh) return false;
        // whole screen pixels for every art pixel, a little finer on a phone
        const dpr = window.devicePixelRatio || 1;
        const fine = Math.max(1, Math.round((bw < 560 ? 2 : 3) * dpr)) / dpr;
        const w = Math.ceil(bw / fine);
        const h = Math.ceil(bh / fine);
        if (w === W && h === H && fine === unit) return false;
        unit = fine;
        W = w;
        H = h;
        canvas.width = W;
        canvas.height = H;
        canvas.style.width = `${W * unit}px`;
        canvas.style.height = `${H * unit}px`;
        sight = W > 300 ? 72 : 58;
        limit = clamp(Math.round((W * H) / 4600), 4, 10);
        cols = Math.max(2, Math.round((W - EDGE * 2 - R * 2) / PITCH) + 1);
        // a whole number of lanes fits between the two long edges
        const deep = H - EDGE * 2 - LIP - R * 2;
        rows = Math.max(1, Math.ceil(deep / (LANE * 5.75))) * LANE + 1;
        gridX = (W - EDGE * 2 - R * 2) / (cols - 1);
        gridY = deep / (rows - 1);
        mCols = Math.ceil((W - EDGE * 2) / CELL);
        mRows = Math.ceil((H - EDGE * 2 - LIP) / CELL);
        under = Array.from({ length: cols * rows }, (_, i) => {
            const list = [];
            const { x, y } = spot(i);
            disc(x, y, R - 2.1, c => list.push(c));
            return list;
        });
        pics.wiped = document.createElement('canvas');
        pics.wiped.width = W;
        pics.wiped.height = H;
        pics.fx = bitmap(W, H);
        pics.map = bitmap(W, H);
        return true;
    }

    // Everything to draw before the first frame, in small bites so the page keeps scrolling.
    const scenes = [
        () => { pics.room = room(); },
        () => { pics.dirty = boards(false); },
        () => { pics.clean = boards(true); }
    ];
    let bites = null;
    let awake = false;      // a good part of it is on screen
    function build(now = false) {
        if (!bites) {
            pics.robot = [[], []];
            pics.glow = [15, 17].map(r => paintGlow(r, '#a855f7', 0.95));
            pics.cat = [[], [], []];
            const ready = measure();
            bites = [
                ...Object.keys(PROPS).map(kind => () => { pics[kind] = PROPS[kind](); }),
                ...[0, 1, 2].flatMap(flick => [false, true].map(peek => () => { pics.cat[flick].push(catShape(flick, peek)); })),
                ...(ready ? scenes : []),
                () => {
                    built = true;
                    if (measure()) scenes.forEach(draws => draws());    // the size changed meanwhile
                    if (W) lay();
                    if (awake) wake();
                }
            ];
            if (!now) {
                const bite = () => {
                    if (!bites.length) return;
                    bites.shift()();
                    setTimeout(bite, 8);
                };
                bite();
            }
        }
        while (now && bites.length) bites.shift()();
    }
    function lay() {
        startOver(true);
        become('sleep');
        showNext();
        draw();
    }
    function wake() {
        awake = true;
        if (!built || !W || mode !== 'sleep') return;
        if (still()) stillLife();
        else become(driving ? 'clean' : 'look');
    }

    // ---------------- the small hand ----------------
    // Nobody has touched it yet: a hand taps a far spot, then puts something in its way.
    function startDemo(mine = false) {
        const x = bot.x < W / 2 ? W - EDGE - R - 16 : EDGE + R + 16;
        const y = bot.y < H / 2 ? H - EDGE - LIP - R - 12 : EDGE + R + 14;
        demo = { mine, x: x < W / 2 ? -14 : W + 14, y: H + 10, to: { x, y }, step: 'come', t: 0, press: false };
    }
    function runDemo(dt) {
        const d = demo;
        d.t += dt;
        const glide = (to, speed) => {
            const far = gapTo(d, to);
            const go = Math.min(far, clamp(far * 5, 24, speed) * dt);
            if (far > 0.5) {
                d.x += (to.x - d.x) / far * go;
                d.y += (to.y - d.y) / far * go;
            }
            return far < 1.5;
        };
        const next = step => {
            d.step = step;
            d.t = 0;
        };
        if (d.step === 'come' && glide(d.to, 210)) next('tap');
        else if (d.step === 'tap') {
            d.press = d.t > 0.25 && d.t < 0.6;
            if (d.t > 0.4 && !d.sent) {
                d.sent = true;
                trip = { x: d.to.x, y: d.to.y, off: false };
                plan();
            }
            if (d.t > 0.8) next('off');
        } else if (d.step === 'off') {
            glide({ x: d.to.x < W / 2 ? -20 : W + 20, y: H + 16 }, 130);
            // once it is well under way, bring something
            if (mode === 'go' && path && path.k > 26 && path.n - path.k > 80) {
                const kind = pickKind();
                d.load = { kind, r: SIZE[kind] };
                next('bring');
            } else if (!trip && d.t > 2) demo = null;
        } else if (d.step === 'bring') {
            if (!trip || d.t > 6) {
                next('leave');
                return;
            }
            const k = path && Math.min(path.n - 34, path.k + 66);
            if (mode === 'go' && path && k > path.k + 30) d.spot = { x: path.xs[k], y: path.ys[k] };
            if (mode === 'go' && d.spot && glide(d.spot, 260)) {
                if (put(d.spot.x, d.spot.y, d.load.kind, 0.2)) {
                    nextKind += 1;
                    showNext();
                    d.load = null;
                    changed();
                }
                next('leave');
            }
        } else if (d.step === 'leave') {
            if (glide({ x: d.x, y: H + 24 }, 150)) demo = null;
        }
    }

    // ---------------- the clock ----------------
    let idle = 0;
    function tick(dt) {
        clock += dt;
        faceT -= dt;
        if (faceT <= 0) face = '';
        for (let c = 0; c < lit.length; c += 1) {
            if (lit[c] > 0) lit[c] = Math.max(0, lit[c] - dt * (lit[c] > 1 ? 2.4 : 1.3));
            if (wet[c] > 0) wet[c] = Math.max(0, wet[c] - dt * 0.55);
        }
        if (settle > 0) settle = Math.max(0, settle - dt * 0.9);
        motes.forEach(m => { m.t += dt; });
        if (motes.length) motes = motes.filter(m => m.t < 0.45);
        things.forEach(t => { if (t.drop > 0) t.drop = Math.max(0, t.drop - dt * 1.6); });
        if (wave && (mode !== 'think' || driving)) {
            wave.fade = Math.max(0, wave.fade - dt * 1.5);
            wave.t += dt;
            if (!wave.fade) wave = null;
        }
        if (driving) manual(dt);
        else act(dt);
        if (mode !== 'sleep' && mode !== 'rest') wipe();
        if (mode === 'bow' && modeT < 1.7) {
            // the shine takes the last dust from the corners
            const x = Math.round((modeT / 1.6) * (W + H * 0.7));
            const out = pics.wiped.getContext('2d');
            for (let y = EDGE; y < H - EDGE - LIP; y += 1) {
                const w = Math.round(x - y * 0.7);
                if (w > EDGE) out.drawImage(pics.clean, EDGE, y, Math.min(w, W - EDGE) - EDGE, 1, EDGE, y, Math.min(w, W - EDGE) - EDGE, 1);
            }
        }
        count();
        if (touched || still()) return;
        idle += dt;
        if (demo) runDemo(dt);
        else if (idle > 7 && mode === 'clean' && path) {
            idle = -60;
            startDemo();
        }
    }

    function step(dt) {
        if (!built || !W) return;
        if (mode === 'wait') {
            // it was shown at its goal with the way it took; now it goes on
            trip = path = null;
            become('clean');
        }
        const to = sensing ? 1 : 0;
        if (lens !== to) lens = clamp(lens + Math.sign(to - lens) * dt * 1.9, 0, 1);
        tick(dt);
        draw();
    }

    // ---------------- controls ----------------
    const at = event => {
        const b = canvas.getBoundingClientRect();
        return { x: (event.clientX - b.left) / b.width * W, y: (event.clientY - b.top) / b.height * H };
    };
    const thingAt = p => things.find(t => dist(t.x - p.x, t.y - p.y) < t.r + (unit < 3 ? 4 : 2));

    function busy() {
        touched = true;
        askedAt = clock;
        demo = null;
        if (mode === 'sleep') become('clean');
    }

    function tap(p) {
        busy();
        const t = thingAt(p);
        if (t) {
            take(t);
            if (still()) draw();
        } else send(p.x, p.y);
    }

    // without animation it is where the finger points at once, or at the edge, refusing
    function rideTo(fresh) {
        if (no && !fresh && !inside(aim.x, aim.y, 0)) return;       // one no for one push
        no = null;
        calm = 0;
        for (let n = 0; n < 90 && !no && gapTo(aim, bot) > 3; n += 1) tick(1 / 60);
        draw();
    }

    let grab = null;
    let dragged = false;
    const HOLD = 300;       // a finger that has rested this long on a thing means to move it, not the page
    canvas.addEventListener('mousedown', event => { if (!driving) event.preventDefault(); });   // a click should not take the arrow keys from the page
    canvas.addEventListener('click', event => {
        if (driving || dragged) {
            dragged = false;
            return;
        }
        tap(at(event));
    });
    canvas.addEventListener('pointerdown', event => {
        if (event.isPrimary === false || event.button) return;      // one finger, or the left button
        dragged = false;
        if (cursor) cursor.on = false;
        if (driving) {
            busy();
            aim = at(event);
            canvas.setPointerCapture(event.pointerId);
            if (still()) rideTo(true);
            return;
        }
        const p = at(event);
        const t = thingAt(p);
        if (t) grab = { t, p, since: event.timeStamp };
    });
    canvas.addEventListener('pointermove', event => {
        if (event.isPrimary === false) return;
        const p = at(event);
        if (aim) {
            aim = p;
            if (still()) rideTo();
        }
        if (driving) return;
        const mouse = event.pointerType === 'mouse';
        if (mouse && !event.buttons) grab = null;   // the button was let go outside the canvas
        if (grab && !held && gapTo(p, grab.p) * unit > (mouse ? 6 : 12)) {
            // a quick stroke up or down is a scroll
            if (!mouse && event.timeStamp - grab.since < HOLD && Math.abs(p.y - grab.p.y) > Math.abs(p.x - grab.p.x)) {
                grab = null;
                return;
            }
            busy();
            held = { t: grab.t, x: grab.t.x, y: grab.t.y };
            things.splice(things.indexOf(grab.t), 1);
            forget(grab.t);
            grab.t.known = false;
            if (mode === 'clean') path = null;
            changed();
            canvas.setPointerCapture(event.pointerId);
        }
        if (held) {
            held.t.x = clamp(p.x, 6, W - 6);
            held.t.y = clamp(p.y, 6, H - 6);
            if (still()) draw();
        } else if (mouse) canvas.style.cursor = thingAt(p) ? 'grab' : '';
        if (held) canvas.style.cursor = 'grabbing';
    });
    // once a thing has been picked up the page stays put
    canvas.addEventListener('touchmove', event => {
        if (event.cancelable && (held || (grab && event.timeStamp - grab.since >= HOLD))) event.preventDefault();
    }, { passive: false });
    function letGo(event) {
        if (event.isPrimary === false) return;
        aim = null;
        grab = null;
        if (!held) return;
        dragged = event.type === 'pointerup';
        const { t } = held;
        const want = event.type === 'pointerup' ? { x: t.x, y: t.y } : held;
        // the nearest place with room for it, or back where it was
        let spotFor = null;
        for (let d = 0; d < 60 && !spotFor; d += 3) {
            for (let a = 0; a < TAU && !spotFor; a += 0.4) {
                const x = Math.round(want.x + Math.cos(a) * d);
                const y = Math.round(want.y + Math.sin(a) * d);
                if (roomFor(x, y, t.r)) spotFor = { x, y };
            }
        }
        t.x = spotFor ? spotFor.x : held.x;
        t.y = spotFor ? spotFor.y : held.y;
        t.known = still();
        if (spotFor || roomFor(held.x, held.y, t.r)) things.push(t);
        held = null;
        canvas.style.cursor = '';
        changed();
    }
    ['pointerup', 'pointercancel'].forEach(type => canvas.addEventListener(type, letGo));

    const KEY = { w: 'ArrowUp', a: 'ArrowLeft', s: 'ArrowDown', d: 'ArrowRight' };
    canvas.addEventListener('keydown', event => {
        if (event.ctrlKey || event.metaKey || event.altKey || !built) return;
        const key = (driving && KEY[event.key.toLowerCase()]) || event.key;
        const arrow = key.startsWith('Arrow');
        if (driving) {
            if (!arrow) return;
            event.preventDefault();
            busy();
            keys.add(key);
            if (still()) {        // without animation each press is one move, or one refusal
                no = null;
                calm = 0;
                for (let n = 0; n < 6; n += 1) tick(1 / 40);
                draw();
            }
            return;
        }
        // with the keyboard, a pointer of its own: arrows move it, Enter taps
        if (arrow) {
            event.preventDefault();
            busy();
            cursor = cursor || { x: Math.round(W / 2), y: Math.round(H / 2) };
            cursor.on = true;
            const go = event.shiftKey ? 20 : 6;
            cursor.x = clamp(cursor.x + ((key === 'ArrowRight') - (key === 'ArrowLeft')) * go, EDGE, W - EDGE);
            cursor.y = clamp(cursor.y + ((key === 'ArrowDown') - (key === 'ArrowUp')) * go, EDGE, H - EDGE - LIP);
            if (still()) draw();
        } else if ((key === 'Enter' || key === ' ') && cursor?.on) {
            event.preventDefault();
            tap(cursor);
        }
    });
    canvas.addEventListener('focus', () => {
        if (driving || !built || !canvas.matches(':focus-visible')) return;
        cursor = cursor || { x: Math.round(W / 2), y: Math.round(H / 2) };
        cursor.on = true;
        if (still()) draw();
    });
    addEventListener('keyup', event => keys.delete(KEY[event.key.toLowerCase()] || event.key));
    canvas.addEventListener('blur', () => {
        keys.clear();
        if (cursor) cursor.on = false;
        if (still() && built) draw();
    });

    function showHint() {
        const which = driving ? 'drive' : sensing ? 'sense' : 'send';
        hints.forEach(el => el.classList.toggle('is-on', el.dataset.hint === which));
    }

    function setDriving(on) {
        if (driving === on) return;
        driving = on;
        keys.clear();
        aim = null;
        trip = path = no = null;
        noes = calm = 0;
        face = '';
        root.classList.toggle('is-driving', on);
        driveBtn.setAttribute('aria-pressed', String(on));
        showHint();
        if (on) canvas.focus({ preventScroll: true });
        else learn();
        become(mode === 'rest' || mode === 'bow' ? mode : 'clean');
        if (still()) {
            wave = null;
            if (!on) stillPlan(farSpot());
            draw();
        }
    }

    driveBtn.addEventListener('click', () => {
        build(true);
        busy();
        setDriving(!driving);
    });
    if ('IntersectionObserver' in window) {
        // nobody drives a table that is out of sight, and the page has to scroll again
        new IntersectionObserver(entries => {
            if (driving && !entries[entries.length - 1].isIntersecting) setDriving(false);
        }).observe(stageEl);
    }
    senseBtn.addEventListener('click', () => {
        build(true);
        busy();
        sensing = !sensing;
        senseBtn.setAttribute('aria-pressed', String(sensing));
        root.classList.toggle('is-sensing', sensing);
        showHint();
        if (still()) {
            lens = sensing ? 1 : 0;
            draw();
        }
    });
    blockBtn.addEventListener('click', () => {
        build(true);
        busy();
        block();
    });
    resetBtn.addEventListener('click', () => {
        build(true);
        busy();
        startOver(true);
        showNext();
        if (still()) stillLife();
    });

    // for the page's guided tour: something worth watching, right now
    window.tableRobot = {
        play() {
            build(true);
            if (!W) return false;
            setDriving(false);
            if (mode === 'rest' || mode === 'bow') startOver(false);
            if (still()) {
                touched = true;
                send(bot.x < W / 2 ? W - EDGE - R - 12 : EDGE + R + 12, H * 0.45);
                return true;
            }
            trip = path = wave = null;
            if (mode !== 'clean') become('clean');
            awake = true;
            touched = false;
            idle = -60;
            startDemo(true);
            return true;
        }
    };

    canvas.tabIndex = 0;
    canvas.setAttribute('role', 'application');
    root.classList.add('is-live');
    showHint();

    // drawn when the table is close, awake once a good part of it is on screen
    if ('IntersectionObserver' in window) {
        const watch = new IntersectionObserver(entries => {
            const e = entries[entries.length - 1];
            if (!e.isIntersecting) return;
            build();
            if (!still() && e.intersectionRatio < 0.35) return;
            watch.disconnect();
            wake();
        }, { rootMargin: still() ? '300px' : '160px', threshold: [0, 0.4] });
        watch.observe(stageEl);
    } else {
        build();
        wake();
    }
    const resized = () => {
        if (!built || !measure()) return;
        scenes.forEach(draws => draws());
        lay();
        if (awake) wake();
    };
    if ('ResizeObserver' in window) new ResizeObserver(resized).observe(stageEl);
    addEventListener('resize', resized);        // zooming may change the pixels and not the size
    loop(root, step, { fps: 60, margin: '0px' });
    // told to hold still: leave a finished picture, not one that was halfway through something
    new MutationObserver(() => {
        if (!built || !W || !still()) return;
        lens = sensing ? 1 : 0;
        settle = 0;
        motes = [];
        demo = no = null;
        things.forEach(t => { t.drop = 0; });
        draw();
    }).observe(page, { attributes: true, attributeFilter: ['data-still'] });
})();
