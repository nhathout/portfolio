// The road from the hills to Boston: my robot from the landing page travels down
// the page with you. Between the big sections it crosses a strip of landscape as
// you scroll (a yard where a bigger robot is being built, a town, the sea, a
// harbour, the bridge into Boston, from morning to whatever time it is there),
// and a tiny copy of it rides along the progress line in the header. The road
// ends on the riverbank at the bottom of the page: contact.js, which borrows the
// paint box and the light from here.
(() => {
    const kit = window.PixelKit;
    if (!kit?.art) return;
    const { u32, u32Map, mixU32, bitmap, BAYER, th, pick, hash, noise, clamp, stamp, loop } = kit.art;
    const { reducedMotion } = kit;
    const html = document.documentElement;
    const isDark = () => html.classList.contains('darkmode');
    const themeNow = () => (isDark() ? 'dark' : 'light');

    // =================================================================
    //  The robot, the same sprite and size as on the landing page. After dark it
    //  is paler than there: no aurora stands behind it here, and black on
    //  midnight blue is only a hole.
    // =================================================================
    const ROVER = [
        '.....y.......',
        '.....o.......',
        '..ooooooo....',
        '.oGLLLLLwo...',
        '.oGkkkkcco...',
        '.oGkkkkkko...',
        '..ooooooo....',
        '...oDGGo.....',
        '.ooGGGGLwoo..',
        'okkkkkkkkkko.',
        'okDkDkDkDkko.',
        '.oooooooooo..'
    ];
    const ROVER_B = ROVER.map((row, y) => (y === 10 ? 'okkDkDkDkDko.' : row));
    const ROVER_PAL = {
        light: { o: '#163a34', D: '#3e5a66', G: '#5f7c88', L: '#8fa9b2', w: '#e9fffb', k: '#1e2c34', c: '#73eff7', y: '#ffb84a' },
        dark: { o: '#33446a', D: '#5a6c97', G: '#7488b3', L: '#a3b6da', w: '#eafcff', k: '#111b30', c: '#73eff7', y: '#ffd26b' }
    };
    const RW = 13;
    const RH = 12;

    function picture(rows, colors, flip = false) {
        const L = bitmap(rows[0].length, rows.length);
        stamp(L, rows, 0, 0, u32Map(colors), flip);
        return L.done();
    }

    const rovers = {};
    const rover = theme => (rovers[theme] ||= {
        right: [ROVER, ROVER_B].map(rows => picture(rows, ROVER_PAL[theme])),
        left: [ROVER, ROVER_B].map(rows => picture(rows, ROVER_PAL[theme], true))
    });

    // =================================================================
    //  What it carries. When the arm on the hobby bench has finished with a thing,
    //  arm.js calls world.carry(id): from there on the robot has it on its back,
    //  through the harbour and over the bridge, and sets it down at the end of the
    //  page (contact.js, which has the same seven things a size larger).
    // =================================================================
    const THINGS = {
        tennis: [{ o: '#3f5a1e', d: '#86ad2f', l: '#c3e045', h: '#ecf79a', w: '#ffffff' },
            ['..ooo..', '.ohhwo.', 'ohhwllo', 'olwlllo', 'owllldo', '.olddo.', '..ooo..']],
        climbing: [{ o: '#3b1840', d: '#8a3f8f', p: '#b14fb4', h: '#f3b4e4', l: '#d678cc', k: '#1a1c2c' },
            ['.ooooo..', 'ohllppo.', 'olpddppo', 'olpkkpdo', '.oppppdo', '.oddddo.', '..oooo..']],
        gaming: [{ o: '#1a1c2c', G: '#6b7da6', L: '#9fb0cf', w: '#f4f4f4', r: '#e0433f', y: '#ffcd75', g: '#38b764', s: '#41a6f6' },
            ['.oo...oo.', 'oLLoooLLo', 'oGwGGGyGo', 'owwwGsGro', 'oGwGGGgGo', 'oGGoooGGo', '.oo...oo.']],
        game: [{ o: '#141b3c', b: '#3b6fd6', l: '#8fd6fb', n: '#2f4bab', w: '#fff3cc', q: '#5d275d' },
            ['ooooooo', 'olllllo', 'obwwwbo', 'obwqwbo', 'obwwwbo', 'obbbbbo', '.onnno.', '.ooooo.']],
        making: [{ o: '#5a3a10', d: '#c0812a', y: '#f2b83c', h: '#ffe88a' },
            ['...ooo...', '.oooyooo.', '.ohhyyyo.', 'oohoooyoo', 'ohyo.oyyo', 'ooyoooyoo', '.oyyyddo.', '.oooyooo.', '...ooo...']],
        agents: [{ o: '#1a1c2c', r: '#df423f', d: '#a02a3e', h: '#ffa27c', w: '#f4f4f4', c: '#73eff7', G: '#8fa3b8' },
            ['...ooo...', '..owwwo..', '..occko..', 'orrooorro', 'ohrrrrrdo', 'oooorrooo', 'oGo.o.oGo', '.o.....o.']],
        soccer: [{ o: '#4a5578', k: '#1a1c2c', w: '#f4f4f4', L: '#b9c9d6' },
            ['..oooo..', '.okwwko.', 'owwwwwwo', 'owwkkwwo', 'okwkkwko', 'okwwwwko', '.owkkLo.', '..oooo..']]
    };
    const looks = {};
    const thing = id => (looks[id] ||= [false, true].map(flip => picture(THINGS[id][1], THINGS[id][0], flip)));

    let load = null;            // on its back now: { id, since }
    function carry(id) {
        if (id && !Object.keys(THINGS).includes(id)) return false;
        load = id ? { id, since: performance.now() } : null;
        if (reducedMotion) strips.forEach(strip => strip.redraw());
        return true;
    }

    // =================================================================
    //  The light over Boston. The bridge and the skyline at the end of the page
    //  follow the real sun there, until a visitor picks another time of day.
    // =================================================================
    const TIMES = ['dawn', 'day', 'dusk', 'night'];
    function sunTime(now = Date.now()) {
        // how high the sun stands, by the usual short formula: good to half a degree
        const { PI, sin, cos, asin, atan2 } = Math;
        const rad = PI / 180;
        const d = now / 864e5 - 10957.5;                    // days since noon on 1 January 2000
        const g = (357.529 + 0.98560028 * d) * rad;
        const along = (280.459 + 0.98564736 * d + 1.915 * sin(g) + 0.02 * sin(2 * g)) * rad;
        const tilt = 23.439 * rad;
        const lat = 42.36 * rad;
        const east = atan2(cos(tilt) * sin(along), cos(along));
        const north = asin(sin(tilt) * sin(along));
        const turn = (280.46062 + 360.98564737 * d - 71.06) * rad - east;       // 0 at noon
        const up = asin(sin(lat) * sin(north) + cos(lat) * cos(north) * cos(turn)) / rad;
        if (up > 4) return 'day';
        if (up < -8) return 'night';
        return sin(turn) < 0 ? 'dawn' : 'dusk';
    }
    let time = sunTime();
    let picked = false;
    function setTime(next, byVisitor = false) {
        if (!TIMES.includes(next)) return;
        picked ||= byVisitor;
        if (next === time) return;
        time = next;
        strips.forEach(strip => strip.relight());
        document.dispatchEvent(new CustomEvent('world:time'));      // for the skyline
    }
    setInterval(() => { if (!picked) setTime(sunTime()); }, 60000);

    // =================================================================
    //  Paint box: a sheet is one layer of a strip, a little wider than
    //  the screen so it can slide. Everything ends in clear pixels, never
    //  in the page's colour, so a strip melts into whatever is behind it.
    // =================================================================
    const M = 14;

    function sheet(W, H, margin = M) {
        const L = bitmap(W + margin * 2, H);
        const dot = (x, y, col) => L.set(Math.floor(x) + margin, y, col);
        const box = (x, y, w, h, col) => {
            for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) dot(x + i, y + j, col);
        };
        const line = (x0, y0, x1, y1, col) => {
            const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
            for (let i = 0; i <= n; i++) dot(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), col);
        };
        const art = (rows, x, y, pal, flip) => stamp(L, rows, Math.floor(x) + margin, y, pal, flip);
        return { L, w: W, h: H, dot, box, line, art };
    }

    const clear = (col, a) => ((col & 0xffffff) | (Math.round(clamp(a, 0, 1) * 255) << 24)) >>> 0;
    // a in a few steps, dithered between them
    const step = (a, x, y, n = 6) => {
        const q = clamp(a, 0, 1) * n;
        const f = Math.floor(q);
        return (f + (q - f > th(x, y) ? 1 : 0)) / n;
    };
    const haze = (pal, hex, f) => {
        const to = u32(hex);
        return Object.fromEntries(Object.entries(pal).map(([k, v]) => [k, mixU32(u32(v), to, f)]));
    };

    // colour of the sky behind a strip: strongest at the horizon, gone at the top
    function paintSky(s, G, stops, stars = 0) {
        const ramp = stops.map(u32);
        for (let y = 0; y <= G + 2; y++) {
            const t = y / G;
            for (let x = -M; x < s.w + M; x++) {
                const a = step(clamp((t - 0.08) * 1.25, 0, 1) ** 1.3, x, y, 8);
                if (a) s.dot(x, y, clear(pick(ramp, t * (ramp.length - 1), x + 2, y + 1), a));
            }
        }
        for (let i = 0; i < stars * s.w; i++) {
            const y = 1 + Math.floor(hash(i, 1, 90) ** 1.3 * G * 0.75);
            s.dot(hash(i, 2, 90) * (s.w + M * 2) - M, y, clear(u32('#bcd0f0'), (0.2 + hash(i, 3, 90) * 0.6) * Math.min(1, y / 6)));
        }
    }

    // a line of hills, like the ones on the landing page: light from the right, mist at the foot
    function paintHills(s, G, o) {
        const tones = o.tones.map(u32);
        const mist = u32(o.mist);
        const top = x => Math.round(o.y - o.amp * (noise((x + 400) / o.freq, 0, o.seed) * 0.7 + noise((x + 400) / (o.freq * 0.35), 0, o.seed + 9) * 0.3));
        for (let x = -M; x < s.w + M; x++) {
            const t = top(x);
            const slope = (top(x + 1) - top(x - 1)) / 2;
            for (let y = t; y <= G + 3; y++) {
                let col = pick(tones, 1 - slope * 0.9 + (y === t ? 0.6 : 0), x, y);
                const fog = step((y - t - 1) / (G - t + 2) * (o.fog ?? 0.8), x, y);
                if (fog) col = mixU32(col, mist, fog);
                s.dot(x, y, col);
            }
        }
        if (!o.pines) return;
        for (let x = -M + 2; x < s.w + M - 2; x++) {
            // fewer of them around a clearing
            const open = o.open ? clamp((Math.abs(x - o.open[0]) - o.open[1]) / 14, 0, 1) : 1;
            if (hash(x, o.seed, 61) > o.pines * open) continue;
            paintPine(s, x, top(x) + 1, 4 + Math.floor(hash(x, o.seed, 62) * o.tall), tones[0], tones[2]);
        }
    }

    function paintPine(s, x, foot, h, dark, lit) {
        for (let k = 0; k < h; k++) {
            const half = Math.floor(k * 0.32 + ((k & 1) ? 0 : 0.6));
            for (let dx = -half; dx <= half; dx++) s.dot(x + dx, foot - h + k, dx === half && half > 0 ? lit : dark);
        }
    }

    function paintTree(s, x, foot, r, tones) {
        s.box(x, foot - r, 1, r, tones[0]);
        const cy = foot - r - r * 0.8;
        for (let j = -r; j <= r; j++) {
            for (let i = -r; i <= r; i++) {
                const d = Math.hypot(i, j * 1.05) + (hash(x + i, j, 8) - 0.5) * 0.9;
                if (d <= r) s.dot(x + i, Math.round(cy + j), pick(tones, 1 + ((i - j) / r) * 0.9, x + i, j + 40));
            }
        }
    }

    // the ground the robot drives on; it crumbles into the page at the bottom
    function paintGround(s, crest, tones, { solid = 2, grass = 0 } = {}) {
        const ramp = tones.map(u32);
        for (let x = -M; x < s.w + M; x++) {
            const t = crest(x);
            for (let y = t; y < s.h; y++) {
                const a = step(1 - clamp((y - t - solid) / (s.h - t - solid), 0, 1) ** 0.85, x, y, 7);
                if (a) s.dot(x, y, clear(pick(ramp, (y === t ? 2 : 0.9 - (y - t) * 0.12) + (noise(x * 0.12, y * 0.5, 5) - 0.5) * 0.8, x, y), a));
            }
            if (!grass) continue;
            if (hash(x, 3, grass) > 0.55) s.dot(x, t - 1, ramp[hash(x, 4, grass) > 0.5 ? 2 : 1]);
            if (hash(x, 5, grass) > 0.9) s.dot(x, t - 2, ramp[2]);
        }
    }

    // open water: solid under the horizon, then rows of waves that thin out into the page
    function paintWater(s, top, tones, seed) {
        const ramp = tones.map(u32);
        for (let y = top; y < s.h; y++) {
            const k = (y - top) / (s.h - top - 1);
            for (let x = -M; x < s.w + M; x++) {
                const wave = noise(x / (5 + k * 9), y * 1.7, seed);
                const a = step(1.15 - k * 1.25 + (wave - 0.5) * 0.5, x, y, 5);
                if (a) s.dot(x, y, clear(pick(ramp, 2.6 - k * 2.2 + (wave - 0.5) * 2.4 + (y === top ? 0.8 : 0), x, y), a));
            }
        }
    }

    // =================================================================
    //  The five places. build() paints the layers once; live() draws the
    //  one small thing that moves, over them and behind the robot.
    //  G is the row the robot stands on; on a phone there is less sky, so
    //  the big things come in a smaller size. The number of rows changes a
    //  little with the screen's zoom, so the tall things measure the sky first.
    // =================================================================
    const STEEL = { o: '#163a34', D: '#3e5a66', G: '#5f7c88', L: '#8fa9b2', w: '#e9fffb', k: '#1e2c34', c: '#73eff7', y: '#ffb84a', Y: '#d98a2b', r: '#d8573f', m: '#b07a45', M: '#7d5230', e: '#dcae72', W: '#f7f7ef', g: '#38966a' };
    const LAMP = u32('#ffd27a');

    // ---- the yard: a big robot gets its head ----
    const BIG_HEAD = [
        '..oooooooooooo..',
        '.oGLLLLLLLLLLwo.',
        'ooGkkkkkkkkkkLoo',
        'oGGkkEEkkEEkkLwo',
        'oGGkkEEkkEEkkLwo',
        'ooGkkkkkkkkkkLoo',
        '.oDGGGGGGGGGGLo.',
        '..oooooooooooo..'
    ];
    const BIG_BODY = [
        '.......oDDDDDDo.......',
        '....oooooooooooooo....',
        '..ooGLLLLLLLLLLLLwoo..',
        '.oGLoGLLLLLLLLLLwoLwo.',
        'oGGLoGLkkkkkkkkLwoGLwo',
        'oGGLoGLkykckkykLwoGLLo',
        '.oo.oGLkkkkkkkkLwo.oo.',
        '.oGoGGLLLLLLLLLLwooGo.',
        '.oGooDGGGGGGGGGGGooGo.',
        '.ooooooooooooooooooo..',
        '.oDkkDDkkDDkkDDkkDDko.',
        'okkGGkkGGkkGGkkGGkkGGo',
        'okkGGkkGGkkGGkkGGkkGGo',
        '.oooooooooooooooooooo.'
    ];
    const SMALL_HEAD = [
        '.oooooooooo.',
        'oGLLLLLLLLwo',
        'oGkEkkkkEkLo',
        'oGkEkkkkEkLo',
        'oDGGGGGGGGLo',
        '.oooooooooo.'
    ];
    const SMALL_BODY = [
        '.....oDDDDo.....',
        '..oooooooooooo..',
        'ooGLLLLLLLLLLwoo',
        'oGoGLkkkkkkLwoLo',
        'oGoGLkykckkLwoLo',
        '.o.oGGGGGGGGo.o.',
        '.oooooooooooooo.',
        'okGGkkGGkkGGkkGo',
        '.oooooooooooooo.'
    ];

    const yard = {
        before: 'products',
        build({ W, G, night, tall, layer, flat }) {
            const cx = Math.round(W * (tall ? 0.6 : 0.56));
            const far = layer(0.15);
            paintSky(far, G, night ? ['#10233f', '#17354f', '#1f4a60'] : ['#d5edec', '#cbeaec', '#dcf1ee'], night ? 0.07 : 0);
            paintHills(far, G, {
                y: G - (tall ? 11 : 6), amp: tall ? 11 : 7, freq: 64, seed: 5,
                ...(night ? { tones: ['#132849', '#173052', '#1b385c'], mist: '#1d4058' } : { tones: ['#a9cdd2', '#b8d8db', '#c7e1e2'], mist: '#e6f3ef' })
            });
            const mid = layer(0.45);
            paintHills(mid, G, {
                y: G - 3, amp: 6, freq: 46, seed: 12, pines: 0.2, tall: tall ? 9 : 6, open: [cx, tall ? 40 : 22], fog: 0.6,
                ...(night ? { tones: ['#0c1a34', '#10203c', '#142744'], mist: '#1a3a52' } : { tones: ['#6aa699', '#7cb3a5', '#8fc0b1'], mist: '#d5ebe4' })
            });

            const s = layer(0.85);
            const p = night ? haze(STEEL, '#132544', 0.54) : haze(STEEL, '#a9cfc5', 0.16);
            const body = tall ? BIG_BODY : SMALL_BODY;
            const head = tall ? BIG_HEAD : SMALL_HEAD;
            const bw = body[0].length;
            const bx = cx - (bw >> 1);
            const by = G + 1 - body.length;
            const jib = tall ? 3 : 1;
            // scaffolding beside it
            const sx = bx - (tall ? 13 : 8);
            const sw = tall ? 11 : 6;
            const high = tall ? by - 5 : by - 3;
            for (const x of [sx, sx + sw]) s.box(x, high, 1, G + 1 - high, p.m);
            for (let y = high + 1, k = 0; y < G; y += tall ? 7 : 5, k++) {
                s.box(sx - 1, y, sw + 3, 1, p.e);
                if (y + 6 <= G) s.line(k & 1 ? sx : sx + sw, y + 1, k & 1 ? sx + sw : sx, y + (tall ? 6 : 4), p.M);
            }
            // the crane: mast on the right, arm over the robot
            const mx = bx + bw + (tall ? 11 : 6);
            const mw = tall ? 4 : 3;
            for (let y = jib; y <= G; y++) {
                s.dot(mx, y, p.y);
                s.dot(mx + mw - 1, y, p.Y);
                const z = (y - jib) % ((mw - 1) * 2);
                s.dot(mx + (z < mw ? z : (mw - 1) * 2 - z), y, p.Y);
            }
            const tip = cx - (tall ? 20 : 11);
            const tail = mx + mw + (tall ? 13 : 7);
            s.box(tip, jib, tail - tip, 1, p.y);
            if (tall) {
                s.box(tip + 2, jib + 2, tail - tip - 2, 1, p.Y);
                for (let x = tip + 2; x < tail; x++) if ((x - tip) % 3 === 0) s.dot(x, jib + 1, p.Y);
                s.line(mx + 1, 0, tip + 8, jib, p.Y);
                s.line(mx + 2, 0, tail - 2, jib, p.Y);
                s.box(mx, 0, mw, jib + 1, p.y);
            }
            s.box(tail - 4, jib + 1, 4, tall ? 5 : 3, p.D);
            s.box(mx - 2, G - 1, mw + 4, 2, p.D);
            s.art(body, bx, by, p);
            if (night) {
                // a work light on the scaffolding shows the colours it falls on
                const lx = sx + sw + 1;
                const ly = high - 1;
                const day = haze(STEEL, '#ffd27a', 0.1);
                for (let x = 1; x < bw + 8; x++) {
                    const a = 1 - x / (bw + 8);
                    for (let y = 0; y <= G - ly; y++) {
                        if (y > x * 1.4 + 1 || y < x * 0.1) continue;
                        const key = body[ly + y - by]?.[lx + x - bx] ?? '.';
                        if (key !== '.') {
                            const lit = step(a * 0.85, x, y, 4);
                            if (lit) s.dot(lx + x, ly + y, mixU32(p[key], day[key], lit));
                        } else if (a > 0.5 && step(a * 0.5, x, y, 1)) s.dot(lx + x, ly + y, clear(LAMP, 0.16));
                    }
                }
                s.box(lx - 2, ly - 1, 3, 2, u32('#ffe9a8'));
                s.dot(tip, jib - 1, u32('#ff6a6a'));
            }
            // crates and beams waiting their turn
            const crate = (x, y, n) => {
                s.box(x, y - n + 1, n, n, p.M);
                s.box(x + 1, y - n + 2, n - 2, n - 2, p.m);
                s.line(x + 1, y - 1, x + n - 2, y - n + 2, p.e);
                s.box(x, y - n + 1, n, 1, p.e);
            };
            if (tall) {
                crate(sx - 17, G, 7);
                crate(sx - 25, G, 7);
                crate(sx - 21, G - 7, 6);
                crate(mx + 21, G, 7);
                for (let i = 0; i < 3; i++) s.box(mx + 32 + i, G - i * 2, 18 - i * 3, 1, i & 1 ? p.G : p.L);
            } else {
                crate(sx - 9, G, 6);
                crate(mx + 11, G, 6);
            }
            const crest = flat(3, 0.8);
            paintGround(layer(1), crest, night ? ['#040a18', '#060d1d', '#0c1a2c'] : ['#2c6a5e', '#357466', '#4d8b7a'], { grass: 71 });

            const face = on => {
                const c = picture(head, { ...STEEL, E: on ? '#73eff7' : '#35505a' });
                const g = c.getContext('2d');
                g.globalCompositeOperation = 'source-atop';
                g.globalAlpha = night ? 0.6 : 0.12;
                g.fillStyle = night ? '#132544' : '#a9cfc5';
                g.fillRect(0, 0, c.width, c.height);
                g.globalCompositeOperation = 'source-over';
                g.globalAlpha = 1;
                // the eyes keep their light after dark
                if (on) kit.paint(g, head.map(row => row.replace(/[^E]/g, '.')), 0, 0, { E: '#73eff7' });
                return c;
            };
            const asleep = face(false);
            const awake = face(true);
            const low = by - head.length;
            const room = low - jib - (tall ? 4 : 2);
            return {
                crest,
                live(c, t, at) {
                    // the head comes down onto the body, wakes up, and goes up again for another try
                    const lift = reducedMotion ? 0 : Math.round(clamp(0.5 + 0.75 * Math.cos(t * 0.55), 0, 1) * room);
                    const x = cx + at(0.85);
                    const y = low - lift;
                    const sway = reducedMotion || !lift ? 0 : Math.round(Math.sin(t * 1.1) * 0.8);
                    c.fillStyle = night ? '#51607f' : '#3e5a66';
                    c.fillRect(x, jib + 1, 1, y - jib - 2);
                    c.fillStyle = night ? '#8a7440' : '#d98a2b';
                    c.fillRect(x - 1 + sway, y - 2, 3, 1);
                    c.fillRect(x - 3 + sway, y - 1, 7, 1);
                    c.drawImage(lift ? asleep : awake, x - (head[0].length >> 1) + sway, y);
                }
            };
        }
    };

    // ---- the town: a campus clock tower, a factory, a bus stop ----
    const BUS_STOP = [
        'ooooooooooooo....',
        'owwwwwwwwwwwo....',
        'ooooooooooooo.yyy',
        '.o..........o.yky',
        '.o..........o.yyy',
        '.o..........o..o.',
        '.o..........o..o.',
        '.o.mmmmmmmm.o..o.',
        '.o..o....o..o..o.',
        '.o..o....o..o..o.'
    ];

    const town = {
        before: 'experience',
        build({ W, G, night, tall, layer, flat }) {
            const far = layer(0.15);
            paintSky(far, G, night ? ['#0f2140', '#163350', '#20485e'] : ['#d8eef2', '#c4e7ee', '#e2f3ee'], night ? 0.05 : 0);
            paintHills(far, G, {
                y: G - (tall ? 9 : 5), amp: tall ? 9 : 6, freq: 80, seed: 21,
                ...(night ? { tones: ['#132849', '#173052', '#1b385c'], mist: '#1d4058' } : { tones: ['#a8d0d6', '#b7dadd', '#c6e4e4'], mist: '#e6f4ef' })
            });
            // the town further off: roofs in one tone
            const mid = layer(0.45);
            const roofs = (night ? ['#10203c', '#142744', '#1a3152'] : ['#9cc4c4', '#abd0ce', '#bcdcd8']).map(u32);
            for (let x = -M, i = 0; x < W + M; i++) {
                const w = 7 + Math.floor(hash(i, 1, 31) * 8);
                const h = 4 + Math.floor(hash(i, 2, 31) * (tall ? 9 : 5));
                mid.box(x, G - h, w, h + 2, roofs[i % 3]);
                if (hash(i, 3, 31) > 0.4) for (let k = 0; k * 2 < w; k++) mid.box(x + k, G - h - 1 - k, w - k * 2, 1, roofs[(i + 1) % 3]);
                else mid.box(x + 2, G - h - 2, 2, 2, roofs[i % 3]);
                for (let wy = G - h + 2; wy < G - 1; wy += 3) {
                    for (let wx = x + 2; wx < x + w - 1; wx += 3) {
                        if (night ? hash(wx, wy, 33) > 0.62 : hash(wx, wy, 33) > 0.3) mid.dot(wx, wy, night ? mixU32(LAMP, roofs[0], 0.25) : roofs[(i + 2) % 3]);
                    }
                }
                x += w + (hash(i, 4, 31) > 0.6 ? 2 : 0);
            }

            const s = layer(0.85);
            const p = night
                ? u32Map({ a: '#1b2c4c', b: '#152440', d: '#0e1a31', l: '#2b4068', g: '#ffd27a', w: '#dfe6f2', o: '#091226', r: '#22355a', s: '#2f456e', k: '#0b1428' })
                : haze({ a: '#d9a186', b: '#c98b72', d: '#7d5a56', l: '#ecc3a8', g: '#8fc6cf', w: '#fbfaf0', o: '#3c5f66', r: '#4d7f86', s: '#7fb0b4', k: '#35555d' }, '#c4ddd6', 0.14);
            const pane = (x, y, chance) => (night ? (hash(x, y, 9) < chance ? LAMP : p.d) : p.g);

            // campus: a long brick hall with a clock tower
            const tx = Math.round(W * (tall ? 0.27 : 0.2));
            const tower = Math.min(tall ? 25 : 16, G - 7);
            const wing = tall ? 30 : 13;
            const hall = tall ? 10 : 7;
            s.box(tx - wing, G - hall, wing * 2, hall + 2, p.a);
            s.box(tx - wing - 1, G - hall - 1, wing * 2 + 2, 1, p.l);
            for (let k = 0; k < 3; k++) s.box(tx - wing + k, G - hall - 2 - k, wing * 2 - k * 2, 1, p.r);
            for (let x = tx - wing + 2; x < tx + wing - 2; x += 4) {
                if (Math.abs(x - tx) < 7) continue;
                s.box(x, G - hall + 2, 2, 3, pane(x, 1, 0.55));
                if (tall) s.box(x, G - hall + 6, 2, 3, pane(x, 2, 0.4));
            }
            s.box(tx - 4, G - tower, 8, tower + 1, p.a);
            s.box(tx + 2, G - tower, 2, tower + 1, p.b);
            s.box(tx - 5, G - tower - 1, 10, 1, p.l);
            for (let k = 0; k < 5; k++) s.box(tx - 4 + k, G - tower - 2 - k, 8 - k * 2, 1, p.r);
            s.box(tx - 3, G - tower + 2, 6, 6, p.d);
            s.box(tx - 2, G - tower + 2, 4, 6, night ? LAMP : p.w);
            s.box(tx - 3, G - tower + 3, 6, 4, night ? LAMP : p.w);
            s.line(tx, G - tower + 5, tx, G - tower + 3, p.o);
            s.line(tx, G - tower + 5, tx + 1, G - tower + 5, p.o);
            if (tall) s.box(tx - 1, G - tower + 11, 2, 4, pane(tx, 3, 1));
            s.box(tx - 1, G - 4, 3, 5, p.d);

            // the factory: saw-tooth roof, chimneys, a robot arm at the open door
            const fw = tall ? 62 : 42;
            const fx = Math.round(W * (tall ? 0.72 : 0.68) - fw / 2);
            const fh = tall ? 12 : 9;
            const tooth = tall ? 12 : 10;
            const chimneys = tall ? [[fx + fw - 12, Math.min(28, G - 4)], [fx + fw - 5, Math.min(24, G - 7)]] : [[fx + fw - 7, Math.min(19, G - 3)]];
            chimneys.forEach(([x, h]) => {
                s.box(x, G - h, 4, h, p.a);
                s.box(x + 3, G - h, 1, h, p.b);
                s.box(x - 1, G - h, 6, 1, p.d);
                s.box(x, G - h + 3, 4, 2, p.w);
            });
            s.box(fx, G - fh, fw, fh + 2, p.s);
            s.box(fx + fw - 3, G - fh, 3, fh + 2, p.r);
            for (let x = fx; x + tooth <= fx + fw - (tall ? 14 : 8); x += tooth) {
                for (let i = 0; i < tooth; i++) {
                    const h = Math.round((i / (tooth - 1)) * 6);
                    s.box(x + i, G - fh - h, 1, h + 1, i === tooth - 1 ? p.k : i > tooth - 4 ? p.g : p.r);
                }
            }
            s.box(fx - 1, G - fh, fw + 2, 1, p.l);
            const door = tall ? 14 : 11;
            const dx = fx + (tall ? 23 : 14);
            s.box(dx, G - fh + 2, door, fh, night ? mixU32(LAMP, p.b, 0.35) : p.k);
            const ink = night ? p.o : p.w;
            s.box(dx + 3, G - 1, 4, 2, ink);
            s.line(dx + 4, G - 2, dx + 5, G - 5, ink);
            s.line(dx + 5, G - 5, dx + 9, G - 6, ink);
            s.line(dx + 9, G - 5, dx + 9, G - 4, ink);
            s.box(dx + 8, G, 3, 2, night ? p.o : u32('#ffb84a'));
            for (let x = fx + 3; x < dx - 3; x += 5) s.box(x, G - fh + 4, 3, 3, pane(x, 4, 0.7));
            for (let x = dx + door + 3; x < fx + fw - 5; x += 5) s.box(x, G - fh + 4, 3, 3, pane(x, 4, 0.7));

            // trees between them
            const leaves = (night ? ['#081427', '#0d1d36', '#152a46'] : ['#3f8571', '#549a83', '#79b79c']).map(u32);
            (tall ? [0.04, 0.09, 0.4, 0.44, 0.52, 0.56, 0.88, 0.93, 0.97] : [0.36, 0.44, 0.95]).forEach((u, i) => {
                paintTree(s, Math.round(W * u), G + 1, (tall ? 4 : 3) + (i % 2), leaves);
            });

            const crest = flat(4, 0.4);
            const near = layer(1);
            paintGround(near, crest, night ? ['#060d1c', '#0a1424', '#1c2c48'] : ['#5b7d82', '#6b8d90', '#d6e6df'], { solid: 4 });
            for (let x = -M; x < W + M; x++) if ((x + M) % 12 < 6) near.dot(x, crest(x) + 3, u32(night ? '#33466a' : '#e6f1ea'));
            // the bus stop stands on the pavement
            const stop = Math.round(W * 0.48);
            if (tall) near.art(BUS_STOP, stop, crest(stop) - BUS_STOP.length + 1, haze({ ...STEEL, w: night ? '#4a6290' : '#d3ece6' }, night ? '#132544' : '#a9cfc5', night ? 0.45 : 0.05));
            return {
                crest,
                live(c, t, at) {
                    const slid = at(0.85);
                    c.fillStyle = night ? '#31466b' : '#b9ced2';
                    chimneys.forEach(([x, h], n) => {
                        for (let i = 0; i < 5; i++) {
                            const k = ((reducedMotion ? 1.3 : t * 0.16) + i / 5 + n * 0.37) % 1;
                            const r = 1 + Math.round(k * 2);
                            const px = Math.round(x + 2 + slid + k * k * 14);
                            const py = Math.round(G - h - 2 - k * (tall ? 9 : 5) + Math.sin(i * 9 + k * 4) * k);
                            c.globalAlpha = k > 0.8 ? 0.3 : k > 0.5 ? 0.6 : 0.9;
                            c.fillRect(px - r, py - r + 1, r * 2 + 1, r * 2 - 1);
                            c.fillRect(px - r + 1, py - r, r * 2 - 1, r * 2 + 1);
                        }
                    });
                    c.globalAlpha = 1;
                }
            };
        }
    };

    // ---- the sea: a ferry, an island, a lighthouse ----
    const FERRY = [
        'y.................................y',
        'o.................................o',
        'o.................................o',
        'o.................................o',
        'oWoWoWo.....................oWoWoWo',
        'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
        '.rrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrr.',
        '..RRRRRRRRRRRRRRRRRRRRRRRRRRRRRRR..',
        '...RRRRRRRRRRRRRRRRRRRRRRRRRRRRR...'
    ];

    const sea = {
        before: 'about',
        build({ W, H, G, night, tall, layer }) {
            const top = G - 1;      // the horizon
            const far = layer(0.1);
            paintSky(far, top, night ? ['#0f2140', '#17354f', '#24566a'] : ['#d8eff0', '#d5efec', '#f7f0d8'], night ? 0.08 : 0);
            const mist = u32(night ? '#24566a' : '#eef3e4');
            const island = (s, cx, half, h, tones, seed) => {
                const ramp = tones.map(u32);
                for (let x = cx - half; x <= cx + half; x++) {
                    const u = (x - cx) / half;
                    const y0 = top - Math.round(h * Math.sqrt(Math.max(0, 1 - u * u)) * (0.6 + noise(x / 7, 0, seed) * 0.6));
                    for (let y = y0; y <= top; y++) {
                        s.dot(x, y, mixU32(pick(ramp, 1.2 + u * 0.9 + (y === y0 ? 0.5 : 0), x, y), mist, step(((y - y0) / h) * 0.6, x, y)));
                    }
                }
            };
            const faint = night ? ['#132849', '#173052', '#1b385c'] : ['#a9cdd2', '#b8d8db', '#c7e1e2'];
            island(far, Math.round(W * 0.17), tall ? 46 : 24, tall ? 11 : 7, faint, 3);
            if (tall) island(far, Math.round(W * 0.43), 30, 6, night ? faint : ['#b4d5d8', '#c1dee0', '#cee6e6'], 8);

            // the near island with its lighthouse
            const s = layer(0.4);
            const ix = Math.round(W * (tall ? 0.73 : 0.72));
            const lx = ix + (tall ? 8 : 5);
            island(s, ix, tall ? 48 : 25, tall ? 9 : 6, night ? ['#0a1730', '#0e1e39', '#142744'] : ['#4f9283', '#62a392', '#86bda6'], 14);
            const p = haze({ ...STEEL, r: '#cf5a48', W: '#fbfaf2' }, night ? '#16294a' : '#d5ebe4', night ? 0.6 : 0.12);
            const pines = (night ? ['#081427', '#12233f'] : ['#2f7364', '#5c9f88']).map(u32);
            const foot = top - (tall ? 6 : 4);
            [-30, -25, -21, -14, -10, 22, 27].forEach((d, i) => {
                paintPine(s, ix + Math.round(d * (tall ? 1 : 0.55)), foot + (Math.abs(d) > 24 ? 3 : 1), (tall ? 6 : 4) + ((i * 5) % 4), pines[0], pines[1]);
            });
            const lh = Math.min(tall ? 19 : 13, foot - 5);
            const ly = foot - lh + 2;
            for (let k = 0; k < lh; k++) {
                const half = k > lh * 0.55 ? 2 : 1;
                const band = Math.floor(k / (tall ? 4 : 3)) % 2 ? p.r : p.W;
                const edge = u32(night ? '#0a1730' : '#4c7480');
                s.box(lx - half, ly + k, half + 3, 1, band);
                s.dot(lx - half, ly + k, mixU32(band, edge, 0.22));
                s.dot(lx + 2, ly + k, mixU32(band, edge, 0.42));
            }
            s.box(lx - 2, ly - 1, 6, 1, p.o);
            s.box(lx - 1, ly - 4, 4, 3, night ? u32('#ffe9a8') : p.y);
            s.dot(lx - 1, ly - 3, p.o);
            s.dot(lx + 2, ly - 3, p.o);
            s.box(lx - 2, ly - 5, 6, 1, p.r);
            s.box(lx, ly - 6, 2, 1, p.r);
            // the keeper's house
            s.box(lx + 5, foot - 3, 8, 6, p.W);
            for (let k = 0; k < 3; k++) s.box(lx + 4 + k, foot - 4 - k, 10 - k * 2, 1, p.r);
            s.box(lx + 7, foot - 1, 2, 2, night ? LAMP : p.G);

            paintWater(layer(1), top + 1, night ? ['#0d2038', '#123049', '#1b4459', '#2a6172'] : ['#3f9aa0', '#5cb0b0', '#86c8c2', '#b5ded5'], 44);
            return {
                crest: () => top + 2,
                boat: picture(FERRY, night
                    ? { o: '#51607f', y: '#ffd26b', W: '#8fa3c4', r: '#7a3b46', R: '#3a2136' }
                    : { o: '#5f7c88', y: '#ffb84a', W: '#fbfaf2', r: '#cf5a48', R: '#a8453a' }),
                live(c, t, at) {
                    // the waves catch the light
                    c.fillStyle = night ? '#7fd4dc' : '#ffffff';
                    for (let i = 0; i < W / 9; i++) {
                        const y = top + 1 + ((i * 7) % (H - top - 5));
                        const k = (reducedMotion ? 0.4 : t * 0.35) + hash(i, 2, 6);
                        const on = Math.sin(k * 6.28);
                        if (on < 0.1) continue;
                        c.globalAlpha = on * (night ? 0.45 : 0.8) * (1 - (y - top) / (H - top));
                        c.fillRect(Math.round(hash(i, Math.floor(k), 7) * W), y, 2 + (i % 3), 1);
                    }
                    if (night) {
                        // the lamp goes round
                        const turn = Math.sin(reducedMotion ? 0.9 : t * 0.7);
                        const x = lx + 1 + at(0.4);
                        const len = Math.round(Math.abs(turn) * (tall ? 74 : 36));
                        c.fillStyle = '#ffe9a8';
                        for (let i = 4; i < len; i++) {
                            const w = Math.floor(i / 9);
                            c.globalAlpha = 0.34 * (1 - i / len);
                            c.fillRect(x + (turn > 0 ? i : -i), ly - 3 - ((w + 1) >> 1) - Math.floor(i / 26), 1, w + 2);
                        }
                    }
                    c.globalAlpha = 1;
                }
            };
        }
    };

    // ---- the harbour: boxes in stacks, a crane that never stops ----
    const CUBES = {
        light: [['#d8573f', '#ec8068', '#a93f31'], ['#efb14c', '#fbd188', '#c4852e'], ['#3f9a7b', '#6fbd9e', '#2b7560'], ['#4a86b8', '#7fb0d6', '#346691'], ['#e6e2d2', '#fbfaf0', '#b9b7a8']],
        dark: [['#5a2c3c', '#7d4150', '#3a1c2b'], ['#6b5236', '#957447', '#463728'], ['#1f4d4d', '#2f6c66', '#143437'], ['#27466f', '#3a6496', '#182f50'], ['#4b5876', '#6a7a9c', '#323d58']]
    };

    const harbour = {
        before: 'skills',
        cargo: true,
        build({ W, G, night, tall, layer, flat }) {
            const top = G - (tall ? 5 : 3);
            const far = layer(0.1);
            paintSky(far, top, night ? ['#0f2140', '#18314c', '#294660'] : ['#f7f0dc', '#fbe8c2', '#fbd9a4'], night ? 0.05 : 0);
            // the sun low over the water
            const sx = Math.round(W * (tall ? 0.36 : 0.9));
            const sun = (night ? ['#cfc6a6', '#e8e2c8'] : ['#ffd98a', '#fff3cf']).map(u32);
            const sr = night ? 6 : tall ? 9 : 6;
            const sy = night ? (tall ? 9 : 7) : top - (tall ? 3 : 2);
            for (let y = -sr; y <= sr; y++) {
                for (let x = -sr; x <= sr; x++) {
                    const d = Math.hypot(x + 0.5, y + 0.5);
                    if (night && Math.hypot(x + 0.5 + sr * 0.55, y + 0.5 - sr * 0.2) < sr * 0.92) continue;
                    if (d < sr && sy + y <= top) far.dot(sx + x, sy + y, pick(sun, 1.4 - (d / sr) * 1.2, x, y));
                }
            }
            const bay = (night ? ['#16304a', '#24465c', '#4a6a7c'] : ['#8fb9b0', '#b4cdb8', '#f3dfae']).map(u32);
            for (let y = top + 1; y <= G + 2; y++) {
                for (let x = -M; x < W + M; x++) {
                    const shine = Math.max(0, 1 - Math.abs(x - sx) / (sr * 1.5));
                    far.dot(x, y, pick(bay, 0.5 + (noise(x / 6, y * 1.3, 17) - 0.5) * 1.2 + shine * 1.6, x, y));
                }
            }
            // the far cranes, like a row of giraffes, and a ship at the quay
            const back = layer(0.35);
            const pale = u32(night ? '#22385a' : '#c3b79c');
            const paler = u32(night ? '#2c4568' : '#d3c6a8');
            const giraffe = (x, h, f) => {
                back.box(x, top - h + 5, 1, h - 4, pale);
                back.box(x + 7, top - h + 5, 1, h - 4, pale);
                back.line(x, top - 2, x + 7, top - h + 8, paler);
                back.box(x - 1, top - h + 5, 10, 1, pale);
                back.line(x + 4, top - h - 1, x + 4, top - h + 5, pale);
                back.box(x + (f > 0 ? 4 : -13), top - h + 5, 17, 1, pale);
                back.line(x + 4, top - h - 1, x + 4 + 15 * f, top - h + 5, paler);
            };
            const ship = (x, w) => {
                const c = (night ? ['#1a2c4a', '#243a5c', '#31496e'] : ['#8d8f86', '#a9a797', '#c5bda4']).map(u32);
                const cabin = x + w - 10;
                for (let k = 0; k < 4; k++) back.box(x + k, top - 3 + k, w - k * 2 + (k < 2 ? 2 : 0), 1, c[0]);
                for (let i = 0, bx = x + 4; bx < cabin - 4; bx += 6, i++) {
                    const n = 1 + Math.floor(hash(i, 3, 22) * (tall ? 3.4 : 2.4));
                    for (let k = 0; k < n; k++) back.box(bx, top - 6 - k * 3, 5, 3, c[1 + ((i + k) & 1)]);
                }
                back.box(cabin, top - (tall ? 13 : 9), 6, tall ? 10 : 6, c[2]);
                back.box(cabin - 1, top - (tall ? 13 : 9), 8, 1, c[1]);
                back.box(cabin + 2, top - (tall ? 17 : 12), 2, 4, c[0]);
                if (night) for (let k = 0; k < 3; k++) back.dot(cabin + 1 + k * 2, top - (tall ? 11 : 7), LAMP);
            };
            if (tall) {
                giraffe(Math.round(W * 0.08), 20, 1);
                giraffe(Math.round(W * 0.14), 20, 1);
                ship(Math.round(W * 0.19), 58);
                giraffe(Math.round(W * 0.9), 20, -1);
                giraffe(Math.round(W * 0.96), 20, -1);
            } else {
                giraffe(Math.round(W * 0.05), 14, 1);
                ship(Math.round(W * 0.24), 34);
            }

            // the stacks: cubes, like the ones in the next section
            const s = layer(0.85);
            const n = tall ? 7 : 6;
            const cubes = CUBES[night ? 'dark' : 'light'].map(c => c.map(v => mixU32(u32(v), u32(night ? '#16294a' : '#fbe3b8'), 0.12)));
            const cube = (on, x, y, [side, lit, dark]) => {
                on.box(x, y, n, n, side);
                on.box(x, y, n, 1, lit);
                on.box(x + n - 1, y + 1, 1, n - 1, dark);
                on.box(x, y + n - 1, n, 1, dark);
                for (let k = 2; k < n - 2; k += 2) on.box(x + k, y + 2, 1, n - 4, dark);
            };
            const heights = (tall ? [2, 3, 1, 2, 3, 2, 1, 3, 2] : [1, 2, 1, 2]).map(h => (G < 32 ? Math.min(h, 2) : h));
            const bx = Math.round(W * (tall ? 0.56 : 0.45));
            const foot = G + 1;
            heights.forEach((h, i) => {
                for (let k = 0; k < h; k++) cube(s, bx + i * (n + 1), foot - (k + 1) * n, cubes[(i * 3 + k * 2) % 5]);
            });
            if (tall) {
                [[0.4, 1, 1], [0.42, 2, 3], [0.83, 2, 0], [0.852, 1, 2]].forEach(([u, h, tone]) => {
                    for (let k = 0; k < h; k++) cube(s, Math.round(W * u), foot - (k + 1) * n, cubes[(tone + k) % 5]);
                });
            }
            // the gantry over them
            const leg = u32(night ? '#3b4a6c' : '#3f7f86');
            const leg2 = u32(night ? '#2a3654' : '#2f666d');
            const gl = bx - 5;
            const gr = bx + heights.length * (n + 1) + 2;
            const gy = tall ? 2 : 1;
            for (const x of [gl, gr]) {
                s.box(x, gy + 2, 2, G - gy - 1, leg);
                s.box(x + 1, gy + 2, 1, G - gy - 1, leg2);
                s.box(x - 1, G - 1, 4, 2, leg2);
            }
            s.box(gl - 4, gy, gr - gl + 10, 1, leg);
            s.box(gl - 4, gy + 1, gr - gl + 10, 1, leg2);
            if (tall) {
                s.line(gl + 2, gy + 6, gl + 6, gy + 2, leg2);
                s.line(gr - 1, gy + 6, gr - 5, gy + 2, leg2);
            }
            // the quay
            const crest = flat(5, 0);
            const near = layer(1);
            paintGround(near, crest, night ? ['#0a1424', '#0f1b2e', '#22324c'] : ['#a69682', '#b9aa92', '#e9d9b0'], { solid: 3 });
            for (let x = -M; x < W + M; x += 16) near.box(x, G + 1, 1, 3, u32(night ? '#0a1424' : '#94846f'));
            for (let x = 6; x < W; x += tall ? 57 : 44) {
                near.box(x, G - 2, 3, 1, u32(night ? '#2c3a56' : '#4d6a68'));
                near.box(x + 1, G - 1, 1, 1, u32(night ? '#1b2740' : '#3f5a58'));
            }
            const load = sheet(n, n, 0);
            cube(load, 0, 0, cubes[0]);
            const box = load.L.done();
            // it can set a box down on any stack that is not full yet
            const full = Math.max(...heights);
            const spots = heights.map((h, i) => [bx + i * (n + 1), foot - (h + 1) * n, h]).filter(([, , h]) => h < full);
            const carry = gy + 3;
            return {
                crest,
                live(c, t, at) {
                    // the trolley takes a box from stack to stack, looking for the right place
                    const slid = at(0.85);
                    const beat = 7;
                    const T = reducedMotion ? beat * 0.6 : t;
                    const i = Math.floor(T / beat);
                    const k = (T % beat) / beat;
                    const [x0, y0] = spots[(i * 2) % spots.length];
                    const [x1, y1] = spots[((i + 1) * 2) % spots.length];
                    const go = clamp((k - 0.25) / 0.45, 0, 1);
                    const x = Math.round(x0 + (x1 - x0) * go * go * (3 - 2 * go)) + slid;
                    const lift = k < 0.25 ? k / 0.25 : k > 0.75 ? 1 - (k - 0.75) / 0.25 : 1;
                    const y = Math.round((k < 0.5 ? y0 : y1) * (1 - lift) + carry * lift);
                    c.fillStyle = night ? '#51607f' : '#4d6a68';
                    c.fillRect(x + 1, gy + 2, 1, y - gy - 2);
                    c.fillRect(x + n - 2, gy + 2, 1, y - gy - 2);
                    c.drawImage(box, x, y);
                    c.fillStyle = night ? '#a5803f' : '#e8a13c';
                    c.fillRect(x - 1, gy + 1, n + 2, 2);
                }
            };
        }
    };

    // ---- the bridge: the road into Boston, in the light that is over the city right now ----
    // sky from high up to the horizon; the city's three tones, its lit windows and how many of them;
    // the custom house in the light and in the shade; the bank and its mist; the river
    const BRIDGE = {
        light: {
            dawn: { sky: ['#e9e8ee', '#f8dfd6', '#fde2b2'], city: ['#cdb7c0', '#bda6b5', '#ad97ab'], win: '#fff3cf', many: 0.24, tower: ['#e6cdc4', '#c3aab2'], bank: ['#8aa3a1', '#9fb4ac', '#b7c6ba'], mist: '#f5dfcd', river: ['#90a3b4', '#b8b2bb', '#e4c6b9', '#fbdfb4'] },
            day: { sky: ['#dcebee', '#cfe7ec', '#e4f3ec'], city: ['#adc6cf', '#9db9c5', '#8dacbb'], win: '#e8f6f6', many: 0.5, tower: ['#dfe6df', '#afc3c8'], bank: ['#6f9f95', '#82b0a3', '#9ac3b4'], mist: '#dcece4', river: ['#64a0b0', '#84b8c0', '#aad1d3', '#d4e9e2'] },
            dusk: { sky: ['#ece6ee', '#ecd3d8', '#f8cfae'], city: ['#c5a5b8', '#b496b0', '#a589a8'], win: '#ffe9b8', many: 0.28, tower: ['#dcbcc2', '#b795ad'], bank: ['#7f8fa0', '#92a0ad', '#a9b1b9'], mist: '#e8c9c8', river: ['#8b86ab', '#b195b1', '#d9afb4', '#f6cdb2'] },
            night: { sky: ['#e2e3ee', '#c6cbe2', '#aeb4d8'], city: ['#8088b4', '#7079a8', '#616b9b'], win: '#ffe59a', many: 0.36, tower: ['#959cc6', '#6d76a6'], bank: ['#59698f', '#6b7a9d', '#8491b0'], mist: '#bcc3de', river: ['#5d689e', '#7a83b3', '#a1a7cc', '#cdd0e3'] }
        },
        dark: {
            dawn: { sky: ['#141f3f', '#33365c', '#7a5f6c'], city: ['#262f52', '#2e375d', '#373f68'], win: '#ffd9a0', many: 0.26, tower: ['#4a4a72', '#333a62'], bank: ['#111d38', '#172540', '#20304e'], mist: '#4a4663', river: ['#17233f', '#2c3557', '#54506f', '#8d6f7c'] },
            day: { sky: ['#10243f', '#1b4059', '#3c7280'], city: ['#1f4058', '#264a63', '#2f566f'], win: '#8fd0d6', many: 0.3, tower: ['#4d7f8e', '#2f5a70'], bank: ['#0f2740', '#15324b', '#1d3f57'], mist: '#2f6070', river: ['#123149', '#1f4a60', '#347082', '#6aa3aa'] },
            dusk: { sky: ['#151d42', '#352c56', '#7d4560'], city: ['#241f45', '#2d2750', '#372f5c'], win: '#ffcf86', many: 0.33, tower: ['#4c3c6b', '#33294f'], bank: ['#131a37', '#1a2140', '#252a4c'], mist: '#4a3357', river: ['#1a1d42', '#36294f', '#5f3a5c', '#a05f6b'] },
            night: { sky: ['#10203f', '#1d2f55', '#3a3f6a'], city: ['#1c2a4c', '#22335a', '#2a3d68'], win: '#ffd27a', many: 0.36, tower: ['#33477a', '#26375f'], bank: ['#0f1c38', '#13233f', '#1a2d4d'], mist: '#2a3a62', river: ['#101d3a', '#1a2b50', '#2f3f6e', '#5a5f8e'] }
        }
    };
    const LETTERS = {
        B: ['##.', '#.#', '##.', '#.#', '##.'], O: ['###', '#.#', '#.#', '#.#', '###'], S: ['###', '#..', '###', '..#', '###'],
        T: ['###', '.#.', '.#.', '.#.', '.#.'], N: ['#..#', '##.#', '#.##', '#..#', '#..#'], '>': ['..#..', '...#.', '#####', '...#.', '..#..']
    };

    const bridge = {
        before: 'contact',
        cargo: true,
        lit: true,
        build({ W, H, G, night, tall, time: now, layer }) {
            const top = G + 2;
            const look = BRIDGE[night ? 'dark' : 'light'][now];
            const far = layer(0.1);
            paintSky(far, top, look.sky, night && now === 'night' ? 0.05 : 0);
            // the city, taller towards the right
            const tones = look.city.map(u32);
            const win = u32(look.win);
            const from = W * (tall ? 0.5 : 0.52);
            for (let x = Math.round(from), i = 0; x < W + M; i++) {
                const u = clamp((x - from) / (W - from), 0, 1);
                const w = 4 + Math.floor(hash(i, 1, 51) * 6);
                const h = Math.round((tall ? 5 : 4) + (tall ? 19 : 12) * u ** 0.8 * (0.45 + hash(i, 2, 51) * 0.6));
                const col = tones[i % 3];
                far.box(x, top - h, w, h + 1, col);
                if (hash(i, 3, 51) > 0.6) far.box(x + (w >> 1), top - h - 3, 1, 3, col);
                if (hash(i, 5, 51) > 0.7) far.box(x + 1, top - h - 1, w - 2, 1, col);
                for (let y = top - h + 2; y < top - 2; y += 2) {
                    for (let k = x + 1; k < x + w - 1; k += 2) if (hash(k, y, 52) > 1 - look.many) far.dot(k, y, win);
                }
                x += w + (hash(i, 4, 51) > 0.7 ? 1 : 0);
            }
            // the custom house, with its clock and pointed roof
            const hx = Math.round(W * (tall ? 0.8 : 0.83));
            const hh = Math.min(tall ? 25 : 17, G - 5);
            const [lit, shade] = look.tower.map(u32);
            far.box(hx, top - hh, 6, hh + 1, lit);
            far.box(hx + 4, top - hh, 2, hh + 1, shade);
            for (let k = 0; k < 6; k++) far.box(hx + (k >> 1), top - hh - 1 - k, 6 - (k >> 1) * 2, 1, k & 1 ? shade : lit);
            far.box(hx + 1, top - hh + 2, 3, 3, win);

            // trees on the bank, then the river with the last light in it
            const bank = layer(0.4);
            paintHills(bank, top, {
                y: top - 2, amp: 5, freq: 40, seed: 33, pines: 0.16, tall: tall ? 7 : 4, open: [W, W * 0.62], fog: 0.5,
                tones: look.bank, mist: look.mist
            });
            paintWater(layer(0.4), top, look.river, 64);

            // two needles, with cables fanned out to the deck
            const s = layer(1);
            const q = u32Map(night
                ? { stone: '#5a6b96', lit: '#8b9cc6', dark: '#33426a', cable: '#5a6a96', deck: '#1a2643', edge: '#51618c', under: '#0d162c' }
                : { stone: '#dccfd0', lit: '#fbf3e8', dark: '#9a8ba6', cable: '#a595b0', deck: '#4b4f72', edge: '#f3dcc8', under: '#33385a' });
            const towers = W >= 300 ? [Math.round(W * 0.34), Math.round(W * 0.6)] : [Math.round(W * 0.52)];
            const high = Math.min(tall ? 31 : 19, G - 3);
            towers.forEach(tx => {
                for (let i = 0; i < (tall ? 9 : 6); i++) {
                    const y0 = G - high + 4 + i * 1.2;
                    const d = (tall ? 50 : 32) - i * 5;
                    s.line(tx, y0, tx - d, G, q.cable);
                    s.line(tx + 1, y0, tx + 1 + d, G, q.cable);
                }
            });
            towers.forEach(tx => {
                const split = G - Math.round(high * 0.5);
                s.box(tx, G - high - 2, 1, 2, q.lit);
                for (let y = G - high; y < H - 2; y++) {
                    if (y < split) {
                        s.dot(tx - 1, y, q.lit);
                        s.box(tx, y, 2, 1, q.stone);
                        s.dot(tx + 2, y, q.dark);
                        continue;
                    }
                    const d = Math.round((y - split) * 0.42);
                    const a = y > G + 2 ? step(1 - (y - G - 2) / (H - G - 4), tx, y, 4) : 1;
                    if (!a) continue;
                    s.dot(tx - 2 - d, y, clear(q.lit, a));
                    s.dot(tx - 1 - d, y, clear(q.stone, a));
                    s.dot(tx + 2 + d, y, clear(q.stone, a));
                    s.dot(tx + 3 + d, y, clear(q.dark, a));
                }
            });
            // the deck, from one edge of the screen to the other
            s.box(-M, G, W + M * 2, 1, q.edge);
            s.box(-M, G + 1, W + M * 2, 2, q.deck);
            s.box(-M, G + 3, W + M * 2, 1, q.under);
            for (let x = -M; x < W + M; x += 7) s.dot(x, G + 1, q.under);
            // the sign over the road
            const bx = Math.round(W * (tall ? 0.1 : 0.05));
            const by = G - (tall ? 24 : 19);
            const bw = tall ? 37 : 29;
            const white = u32('#f4f7ee');
            s.box(bx + 3, by + 9, 2, G - by - 9, q.dark);
            s.box(bx + bw - 5, by + 9, 2, G - by - 9, q.dark);
            s.box(bx + 1, by, bw - 2, 9, white);
            s.box(bx, by + 1, bw, 7, white);
            s.box(bx + 1, by + 1, bw - 2, 7, u32(night ? '#146b52' : '#1f7d62'));
            let lx = bx + 2;
            for (const ch of tall ? 'BOSTON>' : 'BOSTON') {
                if (ch === '>') lx += 1;
                LETTERS[ch].forEach((row, y) => [...row].forEach((v, x) => v === '#' && s.dot(lx + x, by + 2 + y, white)));
                lx += LETTERS[ch][0].length + 1;
            }
            return {
                crest: () => G,
                live(c, t, at) {
                    // the lamps on top blink in turn
                    towers.forEach((tx, i) => {
                        const x = tx + at(1);
                        const on = reducedMotion || Math.sin(t * 2.4 + i * 3.14) > 0;
                        c.fillStyle = on ? '#ff5a4a' : night ? '#5b2b3a' : '#b0707a';
                        c.fillRect(x, G - high - 3, 1, 1);
                        if (!on || !night) return;
                        c.globalAlpha = 0.25;
                        c.fillRect(x - 1, G - high - 4, 3, 3);
                        c.globalAlpha = 1;
                    });
                }
            };
        }
    };

    // =================================================================
    //  A strip: an empty box in the page from the start (its height is in
    //  world.css), painted when it comes near the screen
    // =================================================================
    function makeStrip(name, place) {
        const next = document.getElementById(place.before);
        if (!next) return null;
        // one that is already in the page is used as it is
        let el = document.querySelector(`.world-strip[data-place="${name}"]`);
        if (!el) {
            el = document.createElement('div');
            el.className = 'world-strip';
            el.dataset.place = name;
            next.before(el);
        }
        el.setAttribute('aria-hidden', 'true');
        const canvas = document.createElement('canvas');
        el.append(canvas);
        const ctx = canvas.getContext('2d');
        const bot = { x: 0, to: 0, face: 1, way: 0 };
        let W = 0;
        let H = 0;
        let scene = null;
        let near = false;
        let t = 0;
        let pan = 0;        // where on the screen the strip is: -1 coming in below, 1 leaving at the top
        let fade = null;

        function build(theme) {
            const layers = [];
            const tall = H >= 40;
            const G = H - (tall ? 11 : 8);
            const made = place.build({
                W, H, G, tall, night: theme === 'dark', time,
                layer(depth) {
                    const s = sheet(W, H);
                    layers.push({ s, depth });
                    return s;
                },
                // nearly level ground
                flat: (seed, bump) => x => G + Math.round((noise((x + 200) / 34, 0, seed) - 0.5) * 2 * bump)
            });
            return { ...made, theme, W, layers: layers.map(({ s, depth }) => ({ c: s.L.done(), depth })) };
        }

        // what is close slides further
        const slide = depth => Math.round(-pan * 11 * depth);

        function render(c, S) {
            S.layers.forEach(({ c: art, depth }) => c.drawImage(art, -M + slide(depth), Math.round(pan * 2 * (1 - depth))));
            S.live(c, t, slide);
            if (touring() || (reducedMotion && home)) return;
            const x = Math.round(bot.x);
            let y = S.crest(x + 6 - slide(1)) - RH;
            if (S.boat) {
                // over the sea it takes the ferry
                const swell = reducedMotion ? 0 : Math.round(Math.sin(t * 1.7) * 0.6);
                y = S.crest(x) - S.boat.height + 5 + swell;
                c.drawImage(S.boat, x - 11, y);
                y += 5 - RH;
            }
            if (S.theme === 'dark') {
                // headlight
                c.globalAlpha = 0.28;
                c.fillStyle = '#9ff6ff';
                for (let i = 1; i < 9; i++) c.fillRect(x + (bot.face > 0 ? 9 + i : 3 - i), y + 4 - Math.floor(i / 3), 1, 1 + Math.floor(i / 2.5));
                c.globalAlpha = 1;
            }
            const frame = Math.floor(Math.abs(bot.way) / 2) & 1;
            if (load && place.cargo) {
                // the thing sits on a tray behind its head; it drops in from above, and hops a little on the way
                const flip = bot.face < 0;
                const pic = thing(load.id)[Number(flip)];
                const k = reducedMotion ? 1 : clamp((performance.now() - load.since) / 340, 0, 1);
                const hop = Math.floor(Math.abs(bot.way) / 5) % 4 === 1 ? 1 : 0;
                const left = flip ? x + RW - 1 : x + 1 - pic.width;
                c.fillStyle = ROVER_PAL[S.theme].o;
                c.fillRect(left, y + 9, pic.width, 1);
                c.drawImage(pic, left, y + 9 - pic.height - hop - Math.round((1 - k) ** 2 * 10));
            }
            c.drawImage(rover(S.theme)[bot.face > 0 ? 'right' : 'left'][frame], x, y);
            if (Math.sin(t * 3) > 0.5) {
                c.fillStyle = S.theme === 'dark' ? '#ff6a6a' : '#ff8a3a';
                c.fillRect(x + (bot.face > 0 ? 5 : 7), y, 1, 1);
            }
        }

        function draw() {
            if (!scene) return;
            ctx.clearRect(0, 0, W, H);
            const k = fade && fade.from.W === W ? (performance.now() - fade.start) / 600 : 1;
            if (k >= 1) {
                fade = null;
                render(ctx, scene);
                return;
            }
            dissolve(ctx, k, c => render(c, fade.from), c => render(c, scene));
        }

        // the robot's place follows the strip's way up the screen
        function look() {
            const box = el.getBoundingClientRect();
            const p = clamp((innerHeight - box.top) / (innerHeight + box.height), 0, 1);
            pan = (p - 0.5) * 2;
            const start = scene.boat ? -26 : -RW - 1;
            const end = W + (scene.boat ? 13 : 1);
            bot.to = home ? end : start + clamp((p - 0.1) / 0.8, 0, 1) * (end - start);
        }

        function size() {
            const dpr = window.devicePixelRatio || 1;
            const k = Math.max(2, Math.round(3 * dpr));
            const unit = k / dpr;
            const w = Math.ceil(el.clientWidth / unit);
            const h = Math.ceil(el.clientHeight / unit);
            if (!w || !h || (w === W && h === H)) return;
            W = w;
            H = h;
            canvas.width = W;
            canvas.height = H;
            canvas.style.width = `${W * unit}px`;
            canvas.style.height = `${H * unit}px`;
            scene = build(themeNow());
            if (reducedMotion) bot.x = Math.round(W * 0.42);
            else {
                look();
                bot.x = bot.to;
            }
            draw();
        }

        const runner = loop(el, dt => {
            t += dt;
            const gap = bot.to - bot.x;
            const go = Math.abs(gap) < 0.4 ? 0 : gap * Math.min(1, dt * 8);
            bot.x += go;
            bot.way += go;
            if (go) bot.face = Math.sign(go);
            draw();
        }, { fps: 30, margin: '0px' });

        return {
            el,
            near(on) {
                near = on;
                if (on) size();
            },
            resize() {
                if (near) size();
            },
            scroll() {
                if (reducedMotion || !scene || !near) return;
                look();
                // off screen: be waiting at the right end when it comes back
                if (!runner.visible) bot.x = bot.to;
            },
            redraw: draw,
            // one place looks different at another time of day
            relight() {
                if (place.lit) this.retheme();
            },
            retheme() {
                if (!scene) return;
                if (!near) {
                    // painted again when you get there
                    scene = null;
                    W = 0;
                    return;
                }
                fade = reducedMotion || !runner.visible ? null : { from: scene, start: performance.now() };
                scene = build(themeNow());
                draw();
            }
        };
    }

    // The same dissolve as on the landing page when the theme flips: k of the way from one picture to
    // the next. One spare canvas does it for the strips and the skyline.
    let spare = null;
    const masks = {};
    const mask = (g, a, b) => (masks[`${a}-${b}`] ||= (() => {
        const L = bitmap(4, 4);
        BAYER.forEach((v, i) => { if (v >= a && v < b) L.set(i & 3, i >> 2, 0xff000000); });
        return g.createPattern(L.done(), 'repeat');
    })());
    function dissolve(to, k, before, after) {
        spare ||= document.createElement('canvas');
        const { width, height } = to.canvas;
        const now = Math.round(k * 16);
        [[before, now, 16], [after, 0, now]].forEach(([paint, a, b]) => {
            spare.width = width;
            spare.height = height;
            const g = spare.getContext('2d');
            paint(g);
            g.globalCompositeOperation = 'destination-in';
            g.fillStyle = mask(g, a, b);
            g.fillRect(0, 0, width, height);
            to.drawImage(spare, 0, 0);
        });
    }

    // There is one robot. While it shows someone around (guide.js), or stands on the riverbank at the
    // end of the page (contact.js), it is not on the road or in the header as well.
    const touring = () => html.classList.contains('is-guided');
    let home = false;
    function setHome(on) {
        if (on === home) return;
        home = on;
        html.toggleAttribute('data-rover-home', on);     // not a class: the drawings watch that for the theme
        strips.forEach(strip => (reducedMotion ? strip.redraw() : strip.scroll()));
    }

    const strips = Object.entries({ yard, town, sea, harbour, bridge }).map(([name, place]) => makeStrip(name, place)).filter(Boolean);

    if ('IntersectionObserver' in window) {
        const watcher = new IntersectionObserver(entries => {
            entries.forEach(entry => strips.find(strip => strip.el === entry.target).near(entry.isIntersecting));
        }, { rootMargin: '500px 0px' });
        strips.forEach(strip => watcher.observe(strip.el));
    } else strips.forEach(strip => strip.near(true));

    // =================================================================
    //  The header: a small copy of the robot at the tip of the progress
    //  line, and a post for each section in the menu. home.js sets how far
    //  along the line is; the robot reads it from there.
    // =================================================================
    const MINI = [
        '....y.......',
        '..ooooooo...',
        '.oGLLLLwco..',
        '.oGkkkkcco..',
        '..ooooooo...',
        '.ooGGGLwwoo.',
        'okkkkkkkkkko',
        'okDkDkDkDkko',
        '.oooooooooo.'
    ];
    const MINI_B = MINI.map((row, y) => (y === 7 ? 'okkDkDkDkDko' : row));
    // face on, for the turn
    const MINI_TURN = [
        '.....yy.....',
        '..oooooooo..',
        '.oGkkkkkkLo.',
        '.oGkckkckLo.',
        '..oooooooo..',
        '..oGLLLLGo..',
        '.okkoGGokko.',
        '.oDkooookDo.',
        '.oooo..oooo.'
    ];

    function makeProgress() {
        const line = document.getElementById('progress');
        if (!line) return null;
        const road = document.createElement('div');
        road.className = 's-road';
        road.setAttribute('aria-hidden', 'true');
        const canvas = document.createElement('canvas');
        canvas.width = MINI[0].length;
        canvas.height = MINI.length;
        road.append(canvas);
        line.after(road);
        const ctx = canvas.getContext('2d');
        const looks = {};
        let W = 0;
        let last = null;    // where it was drawn
        let face = 1;
        let turn = 0;
        let way = 0;
        let shown = '';
        let posts = [];
        let passed = -1;

        const frames = theme => (looks[theme] ||= {
            right: [MINI, MINI_B].map(rows => picture(rows, ROVER_PAL[theme])),
            left: [MINI, MINI_B].map(rows => picture(rows, ROVER_PAL[theme], true)),
            turn: [picture(MINI_TURN, ROVER_PAL[theme])]
        });
        function paintBot() {
            const side = turn ? 'turn' : face > 0 ? 'right' : 'left';
            const frame = turn || reducedMotion ? 0 : (way >> 2) & 1;
            const key = `${themeNow()} ${side} ${frame}`;
            if (key === shown) return;
            shown = key;
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(frames(themeNow())[side][frame], 0, 0);
        }

        function follow() {
            if (!W) return;
            const p = Number(line.style.getPropertyValue('--p')) || 0;
            const x = Math.round(clamp(p * W - 20, 2, W - 26));
            if (x !== last) {
                const by = last === null ? 0 : x - last;
                last = x;
                way += Math.abs(by);
                canvas.style.translate = `${x}px 0`;
                if (by && Math.sign(by) !== face) {
                    face = Math.sign(by);
                    if (!reducedMotion) {
                        clearTimeout(turn);
                        turn = setTimeout(() => {
                            turn = 0;
                            paintBot();
                        }, 110);
                    }
                }
                paintBot();
            }
            // it leaves the landing page together with you
            road.classList.toggle('is-on', scrollY > innerHeight * 0.55);
            let n = 0;
            while (n < posts.length && posts[n].at <= p + 0.001) n += 1;
            if (n === passed) return;
            passed = n;
            posts.forEach((post, i) => post.el.classList.toggle('is-past', i < n));
        }

        // the page's height settles late (pictures, the pinned tour), so the posts are placed again whenever it changes
        function measure() {
            // on a phone there is only the line (world.css)
            W = window.matchMedia('(max-width: 640px)').matches ? 0 : html.clientWidth;
            if (!W) return;
            const dpr = window.devicePixelRatio || 1;
            canvas.style.width = `${(canvas.width * Math.round(2 * dpr)) / dpr}px`;
            const max = html.scrollHeight - innerHeight;
            const gap = parseFloat(getComputedStyle(html).scrollPaddingTop) || 0;
            const places = Array.from(document.querySelectorAll('#siteNav a[href^="#"]'))
                .map(link => document.getElementById(link.hash.slice(1)))
                .filter(Boolean)
                .map(el => (el.getBoundingClientRect().top + scrollY - gap) / Math.max(1, max))
                .filter(at => at > 0 && at < 1)
                .sort((a, b) => a - b);
            posts.forEach(post => post.el.remove());
            posts = places.map(at => {
                const el = document.createElement('i');
                el.style.left = `${(at * 100).toFixed(3)}%`;
                road.prepend(el);
                return { el, at };
            });
            passed = -1;
            last = null;
            follow();
        }

        return { follow, measure, paint: paintBot };
    }
    const progress = makeProgress();

    // =================================================================
    //  One listener for the page's scrolling, one for its size
    // =================================================================
    let queued = false;
    addEventListener('scroll', () => {
        if (queued) return;
        queued = true;
        requestAnimationFrame(() => {
            queued = false;
            strips.forEach(strip => strip.scroll());    // reads the page, so before anything is written
            progress?.follow();
        });
    }, { passive: true });

    let settle = 0;
    const resized = () => {
        clearTimeout(settle);
        settle = setTimeout(() => {
            strips.forEach(strip => strip.resize());
            progress?.measure();
        }, 180);
    };
    addEventListener('resize', resized);
    addEventListener('load', resized);
    if ('ResizeObserver' in window) new ResizeObserver(resized).observe(document.getElementById('main') || document.body);
    else resized();

    let dark = isDark();
    let shown = touring();
    new MutationObserver(() => {
        if (reducedMotion && touring() !== shown) strips.forEach(strip => strip.redraw());
        shown = touring();
        if (isDark() === dark) return;
        dark = isDark();
        strips.forEach(strip => strip.retheme());
        progress?.paint();
    }).observe(html, { attributes: true, attributeFilter: ['class'] });

    window.world = {
        rover: (theme = themeNow()) => rover(theme),
        carry,
        get load() { return load?.id || null; },
        TIMES,
        get time() { return time; },
        get picked() { return picked; },     // a visitor chose it
        setTime,
        setHome,
        box: { sheet, clear, step, tree: paintTree, dissolve }
    };
})();
