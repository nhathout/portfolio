// "Get in Pollux's way": a small simulation of a cleaning robot on a table.
// It looks for the nearest dirty spot it can reach and never crosses the edge.
// This is not the trained policy from the real robot, and the page says so.
(() => {
    const root = document.getElementById('tabletop');
    const kit = window.PixelKit;
    const canvas = root?.querySelector('canvas');
    if (!canvas || !kit) return;
    const ctx = canvas.getContext('2d');
    const { rng, loop } = kit.art;
    const still = kit.reducedMotion;
    const $ = sel => root.querySelector(sel);
    const readout = $('[data-covered]');
    const bar = $('[data-bar]');
    const sayEl = $('[data-say]');
    const hint = $('[data-hint]');
    const driveBtn = $('[data-drive]');
    const autoHint = hint.textContent;

    const R = 9;            // robot radius, in art pixels
    const CELL = 5;         // planning grid
    const EDGE = 9;         // floor around the table
    const KINDS = ['mug', 'plant', 'books', 'block'];
    const SIZE = { mug: 8, plant: 10, books: 11, block: 8 };

    let W = 0;
    let H = 0;
    let unit = 3;
    let cols = 0;
    let rows = 0;
    let dirty;
    let clean;
    let wiped;
    let free;               // cells the robot's centre may use
    let goal;               // cells it could ever clean
    let done;               // cells it has cleaned
    let goals = 0;
    let things = [];
    let nextKind = 0;
    let driving = false;
    let finished = 0;
    let stuck = false;
    let boxed = false;      // things around it leave it little room
    let aim = null;         // where the finger or mouse points while driving
    let sayTimer = 0;
    const keys = new Set();
    const bot = { x: 0, y: 0, a: 0, next: null };

    const inside = (x, y, r) => x - r >= EDGE && y - r >= EDGE && x + r <= W - EDGE && y + r <= H - EDGE - 5;
    const fits = (x, y) => inside(x, y, R) && things.every(t => Math.hypot(t.x - x, t.y - y) >= t.r + R);
    const cx = i => (i % cols) * CELL + CELL / 2;
    const cy = i => Math.floor(i / cols) * CELL + CELL / 2;
    const cellAt = (x, y) => Math.max(0, Math.min(rows - 1, Math.floor(y / CELL))) * cols + Math.max(0, Math.min(cols - 1, Math.floor(x / CELL)));

    function around(i, visit) {
        const reach = Math.ceil(R / CELL);
        const x = i % cols;
        const y = Math.floor(i / cols);
        for (let dy = -reach; dy <= reach; dy += 1) {
            for (let dx = -reach; dx <= reach; dx += 1) {
                const nx = x + dx;
                const ny = y + dy;
                if (nx < 0 || ny < 0 || nx >= cols || ny >= rows || Math.hypot(dx, dy) * CELL > R) continue;
                visit(ny * cols + nx);
            }
        }
    }

    function plan() {
        const n = cols * rows;
        free = new Uint8Array(n);
        goal = new Uint8Array(n);
        for (let i = 0; i < n; i += 1) free[i] = fits(cx(i), cy(i)) ? 1 : 0;
        // only the part it can drive to counts: a corner behind a mug is not its job
        const seen = new Uint8Array(n);
        let open = 0;
        let reach = 0;
        const queue = [cellAt(bot.x, bot.y)];
        seen[queue[0]] = 1;
        while (queue.length) {
            const i = queue.pop();
            reach += 1;
            around(i, j => { goal[j] = 1; });
            const x = i % cols;
            const y = Math.floor(i / cols);
            [[1, 0], [0, 1], [-1, 0], [0, -1]].forEach(([dx, dy]) => {
                const nx = x + dx;
                const ny = y + dy;
                const j = ny * cols + nx;
                if (nx < 0 || ny < 0 || nx >= cols || ny >= rows || seen[j] || !free[j]) return;
                seen[j] = 1;
                queue.push(j);
            });
        }
        for (let i = 0; i < n; i += 1) open += free[i];
        boxed = open > 0 && reach < open * 0.3;
        goals = goal.reduce((sum, v) => sum + v, 0);
        bot.next = null;
        finished = 0;
        stuck = false;
        count();
    }

    function count() {
        let n = 0;
        for (let i = 0; i < goal.length; i += 1) if (goal[i] && done[i]) n += 1;
        const share = goals ? n / goals : 0;
        const text = `${share >= 1 ? 100 : Math.min(99, Math.floor(share * 100))}%`;
        if (readout.textContent !== text) {
            readout.textContent = text;
            bar.style.width = text;
        }
        return share;
    }

    // breadth first from the robot to the nearest spot where it would clean something
    function route() {
        const start = cellAt(bot.x, bot.y);
        const from = new Int32Array(cols * rows).fill(-1);
        from[start] = start;
        const steps = [[1, 0], [0, 1], [-1, 0], [0, -1]]
            .sort((p, q) => (q[0] * Math.cos(bot.a) + q[1] * Math.sin(bot.a)) - (p[0] * Math.cos(bot.a) + p[1] * Math.sin(bot.a)));
        const queue = [start];
        for (let head = 0; head < queue.length; head += 1) {
            const i = queue[head];
            if (i !== start) {
                let gain = false;
                around(i, j => { if (goal[j] && !done[j]) gain = true; });
                if (gain) {
                    let step = i;
                    while (from[step] !== start) step = from[step];
                    return step;
                }
            }
            const x = i % cols;
            const y = Math.floor(i / cols);
            for (const [dx, dy] of steps) {
                const nx = x + dx;
                const ny = y + dy;
                if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
                const j = ny * cols + nx;
                if (from[j] !== -1 || !free[j]) continue;
                from[j] = i;
                queue.push(j);
            }
        }
        return -1;
    }

    const spans = Array.from({ length: R * 2 + 1 }, (_, k) => {
        const dy = k - R;
        return { dy, half: Math.floor(Math.sqrt(R * R - dy * dy)) };
    });

    function wipe() {
        around(cellAt(bot.x, bot.y), j => { done[j] = 1; });
        const out = wiped.getContext('2d');
        const x = Math.round(bot.x);
        const y = Math.round(bot.y);
        spans.forEach(({ dy, half }) => out.drawImage(clean, x - half, y + dy, half * 2 + 1, 1, x - half, y + dy, half * 2 + 1, 1));
    }

    function say(text, ms = 1600) {
        sayEl.textContent = text;
        sayEl.classList.add('is-on');
        clearTimeout(sayTimer);
        sayTimer = setTimeout(() => sayEl.classList.remove('is-on'), ms);
    }

    const turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

    function auto(dt) {
        if (finished) {
            finished -= dt;
            bot.a += dt * 7;
            if (finished <= 0) {
                finished = 0;
                reset(false);
            }
            return;
        }
        let left = 74 * dt;
        for (let guard = 0; left > 0 && guard < 6; guard += 1) {
            if (bot.next === null) {
                const step = route();
                if (step === -1) {
                    if (count() >= 0.999 && !boxed) {
                        finished = 2.4;
                        say('All clean, and still on the table.', 2400);
                    } else if (!stuck) {
                        stuck = true;
                        say('Boxed in. Tap something to clear a way.', 4000);
                    }
                    return;
                }
                stuck = false;
                bot.next = step;
            }
            const dx = cx(bot.next) - bot.x;
            const dy = cy(bot.next) - bot.y;
            const far = Math.hypot(dx, dy);
            const off = turn(bot.a, Math.atan2(dy, dx));
            if (far > 0.5 && Math.abs(off) > 0.35) {
                bot.a += Math.sign(off) * Math.min(Math.abs(off), 11 * dt);
                return;
            }
            if (far > 0.5) bot.a += off * 0.5;
            const go = Math.min(left, far);
            if (far > 0) {
                bot.x += (dx / far) * go;
                bot.y += (dy / far) * go;
            }
            left -= Math.max(go, 0.01);
            if (far - go < 0.5) {
                bot.x = cx(bot.next);
                bot.y = cy(bot.next);
                bot.next = null;
                wipe();
            }
        }
        wipe();
    }

    function manual(dt) {
        let vx = keys.has('ArrowRight') - keys.has('ArrowLeft');
        let vy = keys.has('ArrowDown') - keys.has('ArrowUp');
        if (!vx && !vy && aim) {
            const dx = aim.x - bot.x;
            const dy = aim.y - bot.y;
            if (Math.hypot(dx, dy) > 3) {
                vx = dx;
                vy = dy;
            }
        }
        const size = Math.hypot(vx, vy);
        if (!size) return;
        const want = Math.atan2(vy, vx);
        bot.a += turn(bot.a, want) * Math.min(1, dt * 14);
        const go = Math.min(size > 3 ? size : Infinity, 88 * dt);
        const nx = bot.x + (vx / size) * go;
        const ny = bot.y + (vy / size) * go;
        const overEdge = !inside(nx, ny, R);
        if (fits(nx, ny)) {
            bot.x = nx;
            bot.y = ny;
        } else if (fits(nx, bot.y)) bot.x = nx;
        else if (fits(bot.x, ny)) bot.y = ny;
        if (!fits(nx, ny)) say(overEdge ? 'Edge ahead. It stops itself.' : 'Something in the way.', 900);
        wipe();
        if (count() >= 0.999 && !finished) {
            finished = 1;
            say('All clean. Nicely driven.', 2400);
        }
    }

    // ---------------- drawing ----------------
    function table(isClean) {
        const c = document.createElement('canvas');
        c.width = W;
        c.height = H;
        const g = c.getContext('2d');
        const rnd = rng(7);
        const bottom = H - EDGE - 5;
        g.fillStyle = isClean ? '#e2b27c' : '#b98556';
        g.fillRect(EDGE, EDGE, W - EDGE * 2, bottom - EDGE);
        for (let y = EDGE; y < bottom; y += 14) {
            g.fillStyle = isClean ? '#cf9b64' : '#a37247';
            g.fillRect(EDGE, y, W - EDGE * 2, 1);
            for (let x = EDGE + (y % 3) * 17; x < W - EDGE - 12; x += 30 + Math.floor(rnd() * 46)) {
                g.fillRect(x, y + 4 + Math.floor(rnd() * 7), 6 + Math.floor(rnd() * 12), 1);
            }
        }
        for (let n = 0; n < (W * H) / (isClean ? 900 : 70); n += 1) {
            const x = EDGE + 2 + Math.floor(rnd() * (W - EDGE * 2 - 5));
            const y = EDGE + 2 + Math.floor(rnd() * (bottom - EDGE - 5));
            g.fillStyle = isClean ? '#fbe6c4' : ['#6f4a2c', '#8c603a', '#d8a777', '#7b8a52'][n % 4];
            g.fillRect(x, y, isClean ? 1 : 1 + (n % 3 === 0), 1 + (n % 5 === 0));
        }
        g.fillStyle = isClean ? '#f6cf9c' : '#cf9b64';
        g.fillRect(EDGE, EDGE, W - EDGE * 2, 1);
        return c;
    }

    const box = (color, x, y, w, h) => {
        ctx.fillStyle = color;
        ctx.fillRect(x, y, w, h);
    };
    const disc = (color, x, y, r) => {
        ctx.fillStyle = color;
        for (let dy = -r; dy <= r; dy += 1) {
            const half = Math.floor(Math.sqrt(r * r - dy * dy) + 0.3);
            ctx.fillRect(x - half, y + dy, half * 2 + 1, 1);
        }
    };

    const PIC = {
        mug(x, y) {
            disc('#1a1c2c', x, y, 7);
            box('#1a1c2c', x + 6, y - 3, 5, 7);
            box('#e2b27c', x + 7, y - 1, 2, 3);
            disc('#e0433f', x, y, 6);
            disc('#6e3b1f', x, y, 4);
            box('#b86f3c', x - 2, y - 2, 3, 1);
        },
        plant(x, y) {
            disc('#1a1c2c', x, y, 9);
            disc('#b86f3c', x, y, 8);
            disc('#6e3b1f', x, y, 6);
            [[0, -5], [5, -1], [3, 5], [-4, 4], [-5, -2], [0, 0]].forEach(([dx, dy], i) => {
                disc('#1a5c3a', x + dx, y + dy, 3);
                disc(i % 2 ? '#38b764' : '#5fcf7a', x + dx, y + dy, 2);
            });
        },
        books(x, y) {
            box('#1a1c2c', x - 10, y - 7, 21, 15);
            box('#3b5dc9', x - 9, y - 6, 19, 13);
            box('#29366f', x - 9, y - 6, 3, 13);
            box('#1a1c2c', x - 7, y - 5, 16, 11);
            box('#ffcd75', x - 6, y - 4, 14, 9);
            box('#ef7d57', x - 6, y - 4, 2, 9);
            box('#1a1c2c', x - 1, y - 1, 6, 1);
            box('#1a1c2c', x - 1, y + 1, 4, 1);
        },
        block(x, y) {
            box('#1a1c2c', x - 7, y - 7, 15, 15);
            box('#38b764', x - 6, y - 6, 13, 13);
            box('#a7f070', x - 6, y - 6, 13, 2);
            [[-3, -2], [3, -2], [-3, 4], [3, 4]].forEach(([dx, dy]) => {
                disc('#257179', x + dx, y + dy, 2);
                disc('#a7f070', x + dx, y + dy - 1, 1);
            });
        }
    };

    function ray(angle) {
        for (let d = R + 1; d < 34; d += 1) {
            const x = bot.x + Math.cos(angle) * d;
            const y = bot.y + Math.sin(angle) * d;
            if (!inside(x, y, 0)) return { d, edge: true };
            if (things.some(t => Math.hypot(t.x - x, t.y - y) < t.r)) return { d, edge: false };
        }
        return { d: 34 };
    }

    let clock = 0;
    function draw() {
        ctx.fillStyle = '#2b2440';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#352c4f';
        for (let y = 0; y < H; y += 12) for (let x = (y / 12) % 2 ? 0 : 12; x < W; x += 24) ctx.fillRect(x, y, 12, 12);
        box('#1a1c2c', EDGE - 1, EDGE - 1, W - EDGE * 2 + 2, H - EDGE * 2 + 2);
        box('#7a4c2b', EDGE, H - EDGE - 5, W - EDGE * 2, 5);
        ctx.drawImage(dirty, 0, 0);
        ctx.drawImage(wiped, 0, 0);

        // sensors: five short dotted rays, warm when they meet something
        [-0.9, -0.45, 0, 0.45, 0.9].forEach(off => {
            const a = bot.a + off;
            const hit = ray(a);
            ctx.fillStyle = hit.d < 34 ? (hit.edge ? '#b13e53' : '#b45309') : '#29366f';
            for (let d = R + 2; d <= hit.d; d += 3) {
                ctx.fillRect(Math.round(bot.x + Math.cos(a) * d), Math.round(bot.y + Math.sin(a) * d), 1, 1);
            }
            if (hit.d < 34) ctx.fillRect(Math.round(bot.x + Math.cos(a) * hit.d) - 1, Math.round(bot.y + Math.sin(a) * hit.d) - 1, 3, 3);
        });

        things.forEach(t => {
            ctx.fillStyle = 'rgba(40, 20, 10, .28)';
            ctx.fillRect(t.x - t.r + 3, t.y + t.r - 2, t.r * 2, 4);
            PIC[t.kind](t.x, t.y);
        });

        // the robot: UV glow, shell, a face that points where it is going
        const x = Math.round(bot.x);
        const y = Math.round(bot.y);
        ctx.fillStyle = `rgba(139, 92, 246, ${0.2 + Math.sin(clock * 5) * 0.06})`;
        spans.forEach(({ dy, half }) => ctx.fillRect(x - half - 3, y + dy, half * 2 + 7, 1));
        disc('#1a1c2c', x, y, 8);
        disc('#f4f4f4', x, y, 7);
        disc('#94b0c2', x, y + 1, 5);
        disc('#f4f4f4', x, y, 5);
        const fx = Math.cos(bot.a);
        const fy = Math.sin(bot.a);
        disc('#1a1c2c', Math.round(x + fx * 4), Math.round(y + fy * 4), 3);
        const blink = clock % 3.7 < 0.12;
        [-1, 1].forEach(side => {
            const ex = Math.round(x + fx * 4.4 - fy * 1.8 * side);
            const ey = Math.round(y + fy * 4.4 + fx * 1.8 * side);
            box(blink ? '#257179' : '#73eff7', ex, ey, 1, 1);
        });
        box('#38b764', Math.round(x - fx * 4), Math.round(y - fy * 4), 2, 2);
    }

    // ---------------- things on the table ----------------
    function put(x, y, kind = KINDS[nextKind % KINDS.length]) {
        const r = SIZE[kind];
        x = Math.round(x);
        y = Math.round(y);
        if (!inside(x, y, r - 2) || Math.hypot(bot.x - x, bot.y - y) < r + R + 1) return false;
        if (things.some(t => Math.hypot(t.x - x, t.y - y) < t.r + r)) return false;
        things.push({ x, y, r, kind });
        nextKind += 1;
        return true;
    }

    function reset(fresh) {
        done = new Uint8Array(cols * rows);
        wiped = document.createElement('canvas');
        wiped.width = W;
        wiped.height = H;
        if (fresh) {
            things = [];
            nextKind = 0;
            bot.x = EDGE + R + 6;
            bot.y = EDGE + R + 6;
            bot.a = 0;
            put(W * 0.34, H * 0.42);
            put(W * 0.68, H * 0.62);
            if (W > 240) put(W * 0.86, H * 0.3);
        }
        plan();
        wipe();
        count();
    }

    function size() {
        const box2 = canvas.getBoundingClientRect();
        if (!box2.width) return;
        const w = Math.round(box2.width / unit);
        const h = Math.round(box2.height / unit);
        if (w === W && h === H) return;
        W = w;
        H = h;
        canvas.width = W;
        canvas.height = H;
        cols = Math.ceil(W / CELL);
        rows = Math.ceil(H / CELL);
        dirty = table(false);
        clean = table(true);
        reset(true);
        draw();
    }

    function step(dt) {
        clock += dt;
        if (driving) {
            if (finished) finished = Math.max(0, finished - dt) || 0;
            manual(dt);
        } else auto(dt);
        count();
        draw();
    }

    // ---------------- controls ----------------
    const at = event => {
        const b = canvas.getBoundingClientRect();
        return { x: (event.clientX - b.left) / b.width * W, y: (event.clientY - b.top) / b.height * H };
    };

    canvas.addEventListener('click', event => {
        if (driving) return;
        const p = at(event);
        const hit = things.findIndex(t => Math.hypot(t.x - p.x, t.y - p.y) < t.r + 2);
        if (hit > -1) things.splice(hit, 1);
        else if (things.length > 9) {
            say('That is plenty for one table.');
            return;
        } else if (!put(p.x, p.y)) {
            say(inside(p.x, p.y, 2) ? 'A bit too tight there.' : 'On the table, please.');
            return;
        }
        plan();
        draw();
    });

    canvas.addEventListener('pointerdown', event => {
        if (!driving) return;
        aim = at(event);
        canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener('pointermove', event => { if (aim) aim = at(event); });
    ['pointerup', 'pointercancel'].forEach(type => canvas.addEventListener(type, () => { aim = null; }));

    const KEY = { w: 'ArrowUp', a: 'ArrowLeft', s: 'ArrowDown', d: 'ArrowRight' };
    canvas.addEventListener('keydown', event => {
        const key = KEY[event.key.toLowerCase()] || event.key;
        if (!driving || event.ctrlKey || event.metaKey || !key.startsWith('Arrow')) return;
        event.preventDefault();
        keys.add(key);
        if (still) step(0.12);   // without animation each press is one move
    });
    addEventListener('keyup', event => keys.delete(KEY[event.key.toLowerCase()] || event.key));
    canvas.addEventListener('blur', () => keys.clear());

    driveBtn.addEventListener('click', () => {
        driving = !driving;
        keys.clear();
        aim = null;
        root.classList.toggle('is-driving', driving);
        driveBtn.setAttribute('aria-pressed', String(driving));
        driveBtn.textContent = driving ? 'Hand it back' : 'Drive it yourself';
        hint.textContent = driving
            ? 'Hold and drag on the table, or use the arrow keys. Try to drive it off the edge.'
            : autoHint;
        canvas.tabIndex = driving ? 0 : -1;
        if (driving) canvas.focus({ preventScroll: true });
        plan();
    });
    $('[data-add]').addEventListener('click', () => {
        if (things.length > 9) {
            say('That is plenty for one table.');
            return;
        }
        for (let tries = 0; tries < 80; tries += 1) {
            if (put(EDGE + 12 + Math.random() * (W - EDGE * 2 - 24), EDGE + 12 + Math.random() * (H - EDGE * 2 - 28))) break;
        }
        plan();
        draw();
    });
    $('[data-reset]').addEventListener('click', () => {
        reset(true);
        draw();
    });

    size();
    if ('ResizeObserver' in window) new ResizeObserver(size).observe(canvas);
    else addEventListener('resize', size);
    loop(root, step, { fps: 40, margin: '0px' });
})();
