// Projects: the cards and their pictures (some of them small scenes drawn in code), the detail
// view with an address for each project, and the filters that cover every project on the page.
(() => {
    const $ = (sel, from = document) => from.querySelector(sel);
    const $$ = (sel, from = document) => Array.from(from.querySelectorAll(sel));
    const { reducedMotion, holdPage } = window.site || {};
    const kit = window.PixelKit;
    const CATEGORIES = { robotics: 'Robotics', ai: 'AI / ML', embedded: 'Embedded', software: 'Software & web', games: 'Games' };
    const textOf = (sel, from) => $(sel, from)?.textContent.trim() || '';

    // ---------------- every project, in page order ----------------
    // BROS2 has its own panel instead of a card, so the little that differs is written here.
    const projects = $$('.card[data-project], #featured-bros2').map(el => {
        const card = el.matches('.card');
        return {
            el,
            card,
            id: card ? el.dataset.project : 'bros2',
            title: textOf(card ? '.card__open' : '#featuredTitle', el),
            cats: (card ? el.dataset.cats : 'robotics software').split(' '),
            short: card ? el.dataset.short || textOf('.card__short', el) : 'A visual builder for ROS 2',
            above: !el.closest('#moreGrid'),
            place: el.closest('#products') ? "In what I'm building now" : 'In robotics projects'
        };
    });
    const byId = new Map(projects.map(project => [project.id, project]));

    // the search box, the skill cubes, and the hobbies look projects up here
    window.projectEntries = projects.filter(project => project.card).map(({ id, title, cats, el }) => ({
        id,
        title,
        words: ['.card__meta', '.card__what', '.card__more ul', '.tags'].map(sel => textOf(sel, el)).join(' ') + cats.map(cat => ` ${CATEGORIES[cat]}`).join('')
    }));

    // ---------------- pictures drawn in code ----------------
    // Sizes a canvas so whole art pixels cover its box; `px` is their size on screen.
    function fit(canvas, px) {
        const { clientWidth: w, clientHeight: h } = canvas.parentElement;
        const dpr = window.devicePixelRatio || 1;
        const k = Math.max(1, Math.floor(px(h, w) * dpr + 0.01)) / dpr;
        if (!w || !h) return;
        canvas.width = Math.ceil(w / k);
        canvas.height = Math.ceil(h / k);
        canvas.style.width = `${canvas.width * k}px`;
        canvas.style.height = `${canvas.height * k}px`;
    }
    const onResize = (el, run) => {
        if ('ResizeObserver' in window) new ResizeObserver(run).observe(el);
    };
    const root = document.documentElement;
    const isDark = () => root.classList.contains('darkmode');
    const themed = new Set();   // pictures that change with the theme
    new MutationObserver(() => themed.forEach(run => run())).observe(root, { attributes: true, attributeFilter: ['class'] });

    // On touch nobody points at things, so each picture plays once when it comes into view.
    // One at a time: the next one waits its turn.
    const queue = [];
    let acting = false;
    function nextAct() {
        acting = false;
        while (queue.length && !acting) acting = queue.shift()();
    }

    // Runs one picture. `make(W, H, dark)` paints what stays put and returns draw(ctx, t), where t
    // goes from 0 to `secs`. The last moment is the finished picture, and that one shows at rest.
    // On a card it plays while someone points at it or tabs to it; in the opened card, until paused.
    function player(canvas, { secs, px, make, once = false }) {
        const ctx = canvas.getContext('2d');
        const media = canvas.parentElement;
        const card = canvas.closest('.card');
        let draw = null;
        let time = secs;
        let held = false;      // keep going round
        let paused = false;
        let tell = null;       // a turn in the queue: who to tell when it is over
        const build = () => {
            fit(canvas, px);
            draw = make(canvas.width, canvas.height, isDark(), () => draw?.(ctx, time));
            draw(ctx, time);
        };
        const look = () => {
            if (!canvas.isConnected) themed.delete(look);
            else if (draw) build();
        };
        const end = () => {
            time = secs;
            const told = tell;
            tell = null;
            told?.();
        };
        const loop = kit.art.loop(canvas, dt => {
            if (paused || (time >= secs && !held)) { setTimeout(loop.stop); return; }
            time += held || tell ? dt : dt * 4;      // left alone, it hurries to the finished picture
            if (time >= secs) {
                if (held && !once) time -= secs;
                else { held = false; end(); }
            }
            draw(ctx, time);
        }, { fps: 24, onVisible: () => { if (!draw) build(); } });
        if (!card && !draw) build();
        themed.add(look);
        onResize(media, look);
        if (reducedMotion) return null;
        const start = () => {
            if (!draw) build();
            if (time >= secs) time = 0;
            paused = false;
            loop.start();
        };
        const control = {
            get playing() { return held && !paused; },
            play() { held = true; start(); },
            pause() { paused = true; }
        };
        if (!card) return once ? null : control;
        card.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') control.play(); });
        card.addEventListener('pointerleave', () => { if (!$(':focus-visible', card)) held = false; });
        card.addEventListener('focusin', event => { if (event.target.matches(':focus-visible')) control.play(); });
        card.addEventListener('focusout', () => { held = false; });
        if (matchMedia('(hover: none)').matches && 'IntersectionObserver' in window) {
            let seen = false;
            new IntersectionObserver(entries => {
                const { intersectionRatio } = entries[entries.length - 1];
                if (!intersectionRatio && tell) {   // scrolled away: finish at once, so the next can go
                    end();
                    draw(ctx, time);
                }
                if (seen || intersectionRatio < 0.9) return;
                seen = true;
                queue.push(() => {
                    const box = canvas.getBoundingClientRect();
                    if (box.bottom < 0 || box.top > innerHeight) return false;   // already gone past
                    tell = nextAct;
                    start();
                    return true;
                });
                if (!acting) nextAct();
            }, { threshold: [0, 0.9] }).observe(canvas);
        }
        return control;
    }

    // -------- shared by the small scenes --------
    // letters three pixels wide and five high, row after row
    const GLYPHS = {
        A: '.#.#.#####.##.#', B: '##.#.###.#.###.', C: '.###..#..#...##', D: '##.#.##.##.###.', E: '####..##.#..###',
        H: '#.##.#####.##.#', I: '###.#..#..#.###', K: '#.##.###.#.##.#', L: '#..#..#..#..###', M: '#.########.##.#',
        N: '##.#.##.##.##.#', O: '####.##.##.####', P: '##.#.###.#..#..', R: '##.#.###.#.##.#', S: '.###...#...###.', T: '###.#..#..#..#.',
        U: '#.##.##.##.####', V: '#.##.##.##.#.#.', W: '#.##.########.#', X: '#.##.#.#.#.##.#', Y: '#.##.#.#..#..#.',
        0: '.#.#.##.##.#.#.', 1: '.#.##..#..#.###', 2: '##...#.#.#..###', 3: '##...#.#...###.', 4: '#.##.####..#..#', 5: '####..##...###.',
        6: '.###..####.####', 7: '###..#.#..#..#.', 8: '####.#####.####', 9: '####.####..###.', '?': '##...#.#.....#.', '>': '#...#...#.#.#..',
        '<': '..#.#.#...#...#', '%': '#.#..#.#.#..#.#', '#': '#.#####.#####.#', '*': '#.#.#.#.#......', '+': '....#.###.#....', '=': '...###...###...'
    };
    const inks = key => kit.PALETTE[key] || key;
    const clamp01 = v => Math.min(1, Math.max(0, v));
    const part = (t, from, to) => clamp01((t - from) / (to - from));   // how far along a step is
    const inOut = v => v * v * (3 - 2 * v);
    function pens(g) {
        const box = (key, x, y, w, h) => {
            g.fillStyle = inks(key);
            g.fillRect(x, y, w, h);
        };
        return {
            box,
            write(text, x, y, key) {
                g.fillStyle = inks(key);
                Array.from(text).forEach((letter, n) => {
                    const dots = GLYPHS[letter];
                    if (dots) for (let i = 0; i < 15; i += 1) if (dots[i] === '#') g.fillRect(x + n * 4 + (i % 3), y + Math.floor(i / 3), 1, 1);
                });
            },
            // a block with a dark outline, cut corners, and a shadow to its lower right
            slab(key, x, y, w, h, { edge = 'k', shade = 'rgba(12, 16, 36, 0.24)', light = null } = {}) {
                if (shade) { g.fillStyle = shade; g.fillRect(x + 1, y + h + 1, w + 1, 1); g.fillRect(x + w + 1, y + 1, 1, h + 1); }
                box(edge, x, y - 1, w, h + 2);
                box(edge, x - 1, y, w + 2, h);
                box(key, x, y, w, h);
                if (light) box(light, x, y, w, 1);
            },
            dots(rows, x, y, swap) { kit.paint(g, rows, x, y, swap); }
        };
    }
    // the wall behind a scene: two shades that meet in a dither, and a faint grid of points
    function wall(W, H, [top, bottom, point]) {
        const { art } = kit;
        const L = art.bitmap(W, H);
        const ramp = art.expand([top, bottom], 3).map(art.u32);
        const dot = art.u32(point);
        for (let y = 0; y < H; y += 1) {
            for (let x = 0; x < W; x += 1) L.set(x, y, (x + 3) % 8 === 0 && (y + 3) % 8 === 0 ? dot : art.pick(ramp, (y / H) * 3.4 - 0.2, x, y));
        }
        return L;
    }
    // at least 96 by 50 art pixels in a small tile, 128 by 74 in the opened card
    const roomy = (h, w) => (h > 180 ? Math.min(w / 128, h / 74) : Math.min(w / 96, h / 50));
    const LOCK = ['..kkkkk..', '.kLwwLLk.', '.kLkkkLk.', '.kLk.kLk.', 'kkkkkkkkk', 'kyyyyyyok', 'kyyykyyok', 'kyyykyyok', 'kyyyyyook', 'kkkkkkkkk'];
    const OPEN_LOCK = ['..kkkkk..', '.kLwwLLk.', '.kLkkkLk.', '.kLk.kkk.', '.kLk.....', 'kkkkkkkkk', 'kyyyyyyok', 'kyyykyyok', 'kyyykyyok', 'kyyyyyook', 'kkkkkkkkk'];

    const SCENES = {
        // ChatSheets: a question about the sheet, the SQL it becomes, the rows it finds, the chart
        spreadsheet: { secs: 7, make(W, H, dark) {
            const back = wall(W, H, dark ? ['#1d2f4c', '#142138', '#2b4262'] : ['#e3f1ea', '#c6e2d6', '#b2d3c5']).done();
            const all = Math.min(W - 8, 126);
            const x0 = Math.floor((W - all) / 2) + 1;
            const count = Math.min(9, Math.max(5, Math.floor((H - 17) / 7)));
            const sheetW = Math.round(all * 0.47);
            const sheetH = 9 + count * 7;
            const y0 = Math.floor((H - sheetH) / 2);
            const VALUES = [17, 88, 23, 65, 42, 31, 12, 28, 19];
            const NAMES = [12, 9, 14, 11, 13, 8, 12, 10, 14];
            const OVER = [[1, '#38b764'], [3, '#41a6f6'], [4, '#ef7d57']];
            const rx = x0 + sheetW + 6;
            const rw = all - sheetW - 8;
            const tall = H > 58;
            const chartY = y0 + (tall ? 32 : 24);
            const chartH = sheetH - (tall ? 32 : 24);
            const page = dark ? '#dfe7ef' : '#ffffff';
            return (g, t) => {
                const { box, write, slab } = pens(g);
                g.drawImage(back, 0, 0);
                // the sheet
                slab(page, x0, y0, sheetW, sheetH);
                box('g', x0, y0, sheetW, 8);
                box('#6ad48d', x0, y0, sheetW, 1);
                box('#257a45', x0, y0 + 8, sheetW, 1);
                box(dark ? '#c5d1dc' : '#dbe5ec', x0, y0 + 9, 7, sheetH - 9);
                const mid = x0 + 7 + Math.round((sheetW - 7) * 0.56);
                write('A', x0 + 14, y0 + 2, 'w');
                write('B', mid + 6, y0 + 2, 'w');
                const scan = part(t, 2.7, 3.9) * count;
                for (let i = 0; i < count; i += 1) {
                    const y = y0 + 9 + i * 7;
                    const hit = OVER.findIndex(([row]) => row === i);
                    if (hit > -1 && scan > i) box(OVER[hit][1], x0 + 7, y, sheetW - 7, 6);
                    else if (scan > i && scan < i + 1) box('#c9ecf7', x0 + 7, y, sheetW - 7, 6);
                    const on = hit > -1 && scan > i;
                    box(on ? 'w' : 'L', x0 + 9, y + 2, Math.min(NAMES[i], mid - x0 - 11), 2);
                    write(String(VALUES[i]), mid + 4, y + 1, on ? 'w' : 'G');
                    box('#c3d0da', x0, y + 6, sheetW, 1);
                }
                box('#c3d0da', x0 + 7, y0 + 9, 1, sheetH - 9);
                box('#c3d0da', mid, y0 + 9, 1, sheetH - 9);
                if (scan > 0 && scan < count) box('#41a6f6', x0 - 1, y0 + 9 + Math.floor(scan * 7), sheetW + 2, 1);
                // the question
                const pop = part(t, 0.35, 0.6);
                if (pop > 0) {
                    const text = 'OVER 40?'.slice(0, Math.ceil(part(t, 0.6, 1.5) * 8));
                    const w = 39;
                    const bx = rx + rw - w;
                    if (pop < 1) slab(page, bx + 8, y0 + 3, w - 16, 5);
                    else {
                        slab(page, bx, y0, w, 11, { shade: null });
                        box('k', bx + w - 8, y0 + 11, 6, 2);
                        box('k', bx + w - 5, y0 + 13, 3, 1);
                        box(page, bx + w - 7, y0 + 10, 4, 2);
                        box(page, bx + w - 5, y0 + 12, 2, 1);
                        write(text, bx + 4, y0 + 3, 'k');
                    }
                }
                // the same question as SQL
                if (t > 1.7) {
                    const typed = Math.ceil(part(t, 1.8, 2.7) * (tall ? 22 : 11));
                    const qy = y0 + (tall ? 14 : 13);
                    slab('k', rx, qy, rw, tall ? 14 : 8, { edge: '#0b1120', shade: null });
                    const lines = tall ? [['SELECT', '#ff9fb0', 'A', 'c'], ['WHERE', '#ff9fb0', 'B>40', 'y']] : [['WHERE', '#ff9fb0', 'B>40', 'y']];
                    let left = typed;
                    lines.forEach(([word, tone, rest, other], i) => {
                        const y = qy + (tall ? 1 : 2) + i * 7;
                        write(word.slice(0, Math.max(0, left)), rx + 3, y, tone);
                        write(rest.slice(0, Math.max(0, left - word.length - 1)), rx + 7 + word.length * 4, y, other);
                        const typing = left >= 0 && left < 10;
                        if (t < 3 && (typing || (i === lines.length - 1 && t % 0.4 < 0.2 && left >= 0))) box('w', rx + 3 + Math.min(left, word.length + 1 + rest.length) * 4, y, 1, 5);
                        left -= 11;
                    });
                }
                // the answer: three bars in the colours of their rows
                const cy = chartY;
                slab(page, rx, cy, rw, chartH);
                const floor = cy + chartH - 4;
                const high = chartH - 8;
                for (let y = floor - 5; y > cy + 1; y -= 5) box('#dbe5ec', rx + 4, y, rw - 7, 1);
                box('D', rx + 4, cy + 2, 1, chartH - 6);
                box('D', rx + 4, floor, rw - 7, 1);
                const step = Math.floor((rw - 9) / 3);
                OVER.forEach(([row, tone], i) => {
                    const up = inOut(part(t, 3.9 + i * 0.3, 4.6 + i * 0.3));
                    const h = Math.round((VALUES[row] / 88) * high * up);
                    if (h) { box(tone, rx + 7 + i * step, floor - h, step - 2, h); box('rgba(255,255,255,0.45)', rx + 7 + i * step, floor - h, step - 2, 1); }
                });
            };
        } },

        // PyP2PChat: two terminals, one cable, and every message locked while it travels
        peers: { secs: 7.6, make(W, H, dark) {
            const back = wall(W, H, dark ? ['#26264c', '#181a35', '#363867'] : ['#e6e8f8', '#cdd4ee', '#b9c2e2']).done();
            const w = Math.min(46, Math.max(31, Math.floor((W - 38) / 2)));
            const h = Math.min(58, H - 17);
            const y0 = Math.floor((H - h - 6) / 2);
            const rim = dark ? '#7079b4' : 'k';
            const lx = Math.floor(W / 2) - 15 - w;
            const rx = Math.floor(W / 2) + 15;
            const wire = y0 + Math.floor(h / 2) + (h > 50 ? 1 : 2);
            const roomFor = Math.floor((w - 5) / 4);
            const CIPHER = '#7%X4*K+8=2W';
            // from, to, words, when it is typed, sent, there
            const TALK = [['l', 'HELLO', 0.4, 1.2, 2.5], ['r', 'HEY', 2.9, 3.4, 4.7]];
            return (g, t) => {
                const { box, write, slab, dots } = pens(g);
                g.drawImage(back, 0, 0);
                // the cable, plugged into both windows
                box(rim, lx + w, wire - 2, rx - lx - w, 5);
                box(dark ? '#8f97c9' : 'G', lx + w + 1, wire - 1, rx - lx - w - 2, 3);
                box(dark ? '#c3c9ec' : 'L', lx + w + 1, wire - 1, rx - lx - w - 2, 1);
                const term = (x, side) => {
                    slab('#161d33', x, y0, w, h, { edge: rim });
                    // the half with the keys
                    slab('L', x - 3, y0 + h + 1, w + 6, 3, { edge: rim });
                    box('w', x - 3, y0 + h + 1, w + 6, 1);
                    box('G', x + Math.floor(w / 2) - 5, y0 + h + 1, 10, 1);
                    box('D', x, y0, w, 6);
                    box('G', x, y0, w, 1);
                    ['R', 'y', 'g'].forEach((key, i) => box(key, x + 2 + i * 4, y0 + 2, 2, 2));
                    box('#0f1526', x, y0 + 6, w, 1);
                    let line = 0;
                    const say = (text, mark, tone, ink) => {
                        write(mark, x + 3, y0 + 9 + line * 8, tone);
                        write(text.slice(0, roomFor - 1), x + 8, y0 + 9 + line * 8, ink);
                        line += 1;
                    };
                    TALK.forEach(([from, text, typed, sent, there]) => {
                        if (from === side && t > typed) say(text.slice(0, Math.ceil(part(t, typed, sent - 0.1) * text.length)), '>', 'g', 'w');
                        if (from !== side && t > there) say(text, '<', 'y', 'c');
                    });
                    if (side === 'l' && t > 5.2) say('OK'.slice(0, Math.ceil(part(t, 5.2, 5.7) * 2)), '>', 'g', 'w');
                    else if (Math.floor(t * 2.5) % 2 === 0 || t >= 7) { write('>', x + 3, y0 + 9 + line * 8, 'g'); box('c', x + 8, y0 + 9 + line * 8, 3, 5); }
                    if (h > 44) {
                        box('#232d4d', x, y0 + h - 9, w, 9);
                        box('l', x + 3, y0 + h - 6, 3, 3);
                        write('LINKED', x + 8, y0 + h - 7, 'L');
                    }
                    box(rim, side === 'l' ? x + w - 1 : x - 2, wire - 4, 3, 9);
                    box('y', side === 'l' ? x + w : x - 1, wire - 3, 1, 7);
                };
                term(lx, 'l');
                term(rx, 'r');
                // the message on its way: a padlock, with the scrambled text under it
                const inside = rx - lx - w - 9;
                const carry = (at, open) => {
                    const x = lx + w + Math.round(at * inside);
                    const y = wire - 13;
                    dots(open ? OPEN_LOCK : LOCK, x, y - (open ? 1 : 0));
                };
                const noise = tick => Array.from({ length: 5 }, (_, i) => CIPHER[(tick * 5 + i * 7) % CIPHER.length]).join('');
                TALK.forEach(([from, , , sent, there]) => {
                    if (t < sent || t > there + 0.25) return;
                    const go = inOut(part(t, sent + 0.3, there));
                    carry(from === 'l' ? go : 1 - go, t < sent + 0.2 || t > there);
                    if (t > sent + 0.2 && t < there) write(noise(Math.floor(t * 8)), Math.floor(W / 2) - 9, wire + 7, dark ? '#a9b0ea' : '#5d62a8');
                });
                if (t > 5.8) {
                    carry(inOut(part(t, 6, 6.8)) / 2, t < 5.95);
                    write(t > 6.8 ? '#7%X4' : noise(Math.floor(t * 8)), Math.floor(W / 2) - 9, wire + 7, dark ? '#a9b0ea' : '#5d62a8');
                }
            };
        } },

        // SmartPill: down the throat, through the stomach, into the gut, with a line of readings below
        capsule: { secs: 7, make(W, H, dark) {
            const { art } = kit;
            const L = wall(W, H, dark ? ['#3a2140', '#24172f', '#4d2f52'] : ['#fbe6dc', '#f5cfc0', '#ecbcab']);
            const logH = Math.max(15, Math.round(H * 0.28));
            const logY = H - logH - 4;
            const roomH = logY - 3;
            const mid = Math.round(roomH / 2);
            const from = Math.round(W * 0.2);
            const to = Math.round(W * 0.53);
            const bump = x => Math.max(0, Math.sin(clamp01((x - from) / (to - from)) * Math.PI)) ** 0.62;
            const big = Math.min(16, mid - 10);
            const plus = H > 86 ? 1.4 : 0;
            const middle = x => mid + (x < from ? -Math.round(big * 0.5 * Math.cos(clamp01(x / from) * Math.PI * 0.5)) : 0) + (x > to ? Math.sin((x - to) / 7.6) * Math.min(5, big) * clamp01((x - to) / 6) : 0) - bump(x) * 1.6;
            const half = x => plus + (x > to ? 5 + Math.abs(Math.sin((x - to) / 2.7)) * 1.9 : 5.6) + bump(x) * big * 0.95;
            const WALLS = dark ? ['#5a2038', '#a94a58', '#c9656a', '#e08b85', '#7a2c44', '#8c3650'] : ['#7b2c40', '#d9696b', '#ea8a80', '#f7b3a2', '#a83f50', '#bd505c'];
            const [edge, meat, lit, shine, deep, soft] = WALLS.map(art.u32);
            for (let x = 0; x < W; x += 1) {
                const c = middle(x);
                const r = half(x);
                for (let y = 0; y < logY - 1; y += 1) {
                    const d = y + 0.5 - c;
                    const a = Math.abs(d);
                    const out = r + 3;
                    if (a > out + 1) continue;
                    let tone;
                    if (a > out) tone = edge;
                    else if (a > r) tone = d < 0 ? (a > out - 1 ? shine : lit) : (a > out - 1 ? edge : meat);
                    else if (a > r - 1) tone = edge;
                    else tone = art.pick([soft, deep], (d / r) * -0.9 + 0.35, x, y);
                    L.set(x, y, tone);
                }
            }
            const back = L.done();
            const PILL = ['...kkkkkkkkkkkk...', '.kkwwwwwkccccQckk.', 'kwwwwwwwkcccccccwk', 'kwwwwwwLkqqqqqqcck', 'kLwwwwwLkqyqlqqcck', 'kLLwwwLLkqqqqqqsck', '.kkLLLLLkssssssskk', '...kkkkkkkkkkkk...'].map(row => row.slice(0, 18));
            // the line has its own shape in each part of the way
            const reading = x => {
                if (x < from) return 0.32 + Math.sin(x / 3) * 0.08;
                if (x < to) return 0.32 + bump(x) * 0.5 + Math.sin(x / 1.7) * 0.05;
                return 0.42 + Math.sin((x - to) / 3.1) * 0.2;
            };
            const lx = 5;
            const lw = W - 10;
            const yOf = x => logY + logH - 3 - Math.round(reading(x) * (logH - 6));
            return (g, t) => {
                const { box, slab, dots } = pens(g);
                g.drawImage(back, 0, 0);
                slab('#141a2c', lx, logY, lw, logH, { edge: '#0b1120' });
                for (let x = lx + 6; x < lx + lw; x += 8) for (let y = logY + 3; y < logY + logH; y += 4) box('#2c3657', x, y, 1, 1);
                const rest = W - 24;
                const x = Math.round(-20 + part(t, 0.2, 5.6) * (rest + 11));
                const at = x + 9;
                // everything measured so far, and one dot for each saved reading
                let last = null;
                for (let i = lx + 2; i < Math.min(at, lx + lw - 2); i += 1) {
                    const y = yOf(i);
                    const top = last === null ? y : Math.min(y, last);
                    box('l', i, top, 1, Math.max(1, Math.abs(y - (last ?? y))));
                    last = y;
                }
                for (let i = lx + 9; i < Math.min(at, lx + lw - 2); i += 14) { box('w', i - 1, yOf(i) - 1, 3, 3); box('g', i, yOf(i), 1, 1); }
                const c = Math.round(middle(at)) - 4;
                // from the capsule down to its reading
                if (at > lx + 2 && at < lx + lw - 2) {
                    for (let y = c + 11; y < yOf(at) - 1; y += 3) box(dark ? '#c3f7a0' : 'k', at, y, 1, 1);
                    box('w', at - 1, yOf(at) - 1, 3, 3);
                }
                dots(PILL, x, c);
                if (Math.floor(t * 3) % 2 === 0) box('R', x + 11, c + 4, 1, 1);
            };
        } },

        // Smart Home API: one call at a time, and that room answers
        house: { secs: 7, make(W, H, dark) {
            const { art } = kit;
            const L = wall(W, H, dark ? ['#101b3d', '#253a63', '#172550'] : ['#bfe3ee', '#e6f3ec', '#cfeaf0']);
            const ground = H - Math.max(3, Math.round(H * 0.07));
            const GRASS = (dark ? ['#1e5148', '#173f3b'] : ['#6fbf73', '#57a566']).map(art.u32);
            for (let y = ground; y < H; y += 1) for (let x = 0; x < W; x += 1) L.set(x, y, y === ground ? GRASS[0] : GRASS[1]);
            const all = Math.min(W - 8, 122);
            const x0 = Math.floor((W - all) / 2);
            const chipW = 41;
            const roomW = Math.floor((all - chipW - 12) / 2) - 1;
            const hw = roomW * 2 + 3;
            const roofH = H > 86 ? 18 : H > 58 ? 13 : 9;
            const roomH = Math.min(28, Math.floor((ground - roofH - 7) / 2));
            const hx = x0 + all - hw - 3;
            const top = ground - roomH * 2 - 3;
            if (dark) for (let i = 0; i < 16; i += 1) L.set(art.hash(i, 3) * W, art.hash(i, 9) * top, art.u32(i % 3 ? '#8ea6d6' : '#f4f4f4'));
            const back = L.done();
            const g0 = back.getContext('2d');
            const pen = pens(g0);
            if (H > 86) {   // room for a bit of weather
                if (dark) pen.dots(['..www..', '.ww....', 'www....', 'www....', 'www...w', '.wwwww.', '..www..'], x0 + 14, 9, { w: '#ffeec2' });
                else [[x0 + 4, 10], [x0 + 64, 6]].forEach(([x, y]) => pen.dots(['......wwww......', '...wwwwwwwwww...', '.wwwwwwwwwwwwww.', 'wwwwwwwwwwwwwwww', '.LLLLLLLLLLLLLL.'], x, y, { L: '#c6e0ea', w: '#fbfffe' }));
            }
            // roof and walls
            for (let y = 0; y < roofH; y += 1) {
                const reach = Math.round(((y + 1) / roofH) * (hw / 2 + 4));
                const c = hx + Math.floor(hw / 2);
                pen.box('k', c - reach - 1, top - roofH + y, reach * 2 + 3, 1);
                pen.box(y % 3 === 2 ? '#8f2f45' : 'r', c - reach, top - roofH + y, reach * 2 + 1, 1);
                pen.box('#d4617b', c - reach, top - roofH + y, 2, 1);
            }
            pen.box('k', hx - 6, top, hw + 11, 1);
            pen.box('k', hx - 2, top, hw + 4, ground - top + 1);
            pen.box('#e9dcc4', hx - 1, top + 1, hw + 2, ground - top - 1);
            const ROOMS = [
                { call: 'LAMP', at: [hx, top + 1], lit: ['#ffe9a8', '#f7cf79'] },
                { call: 'TV', at: [hx + roomW + 3, top + 1], lit: ['#bfe9fb', '#8fcdf0'] },
                { call: 'HEAT', at: [hx, top + roomH + 2], lit: ['#ffcfae', '#f3a582'] },
                { call: 'LOCK', at: [hx + roomW + 3, top + roomH + 2], lit: ['#cdf3bd', '#9ddb96'] }
            ];
            const chipH = 9;
            const gap = Math.min(5, Math.floor((H - 6 - chipH * 4) / 3));
            const cy = Math.floor((H - chipH * 4 - gap * 3) / 2);
            const things = (g, i, x, y, on) => {
                const { box } = pens(g);
                const floor = y + roomH - 1;
                const c = x + Math.floor(roomW / 2);
                if (i === 0) {   // a lamp by a bed
                    box('G', x + 1, floor - 4, 9, 4);
                    box(on ? 'w' : 'L', x + 1, floor - 5, 3, 2);
                    box('b', x + 4, floor - 4, 6, 3);
                    box('k', c + 5, floor - 7, 1, 7);
                    box('k', c + 3, floor - 1, 5, 1);
                    box(on ? '#fff6cf' : 'G', c + 3, floor - 11, 5, 3);
                    box(on ? 'y' : 'D', c + 2, floor - 9, 7, 2);
                } else if (i === 1) {   // a screen on a stand
                    box('k', c - 7, floor - 11, 14, 8);
                    box(on ? 's' : '#232b47', c - 6, floor - 10, 12, 6);
                    if (on) { box('c', c - 6, floor - 10, 12, 2); box('w', c - 4, floor - 7, 3, 2); box('y', c + 1, floor - 8, 3, 3); }
                    box('k', c - 1, floor - 3, 2, 2);
                    box('M', c - 8, floor - 1, 16, 1);
                } else if (i === 2) {   // a radiator
                    for (let n = 0; n < 5; n += 1) { box('k', c - 8 + n * 3, floor - 7, 3, 7); box(on ? 'o' : 'L', c - 7 + n * 3, floor - 6, 2, 5); }
                    box('k', c + 7, floor - 7, 1, 7);
                    if (on) for (let n = 0; n < 3; n += 1) { box('R', c - 5 + n * 4, floor - 10, 1, 1); box('R', c - 4 + n * 4, floor - 12, 1, 2); }
                } else {   // the front door
                    box('k', c - 9, floor - 13, 10, 13);
                    box('m', c - 8, floor - 12, 8, 12);
                    box('M', c - 6, floor - 10, 4, 3);
                    box('y', c - 3, floor - 6, 2, 2);
                    // the lock: its arch closes when the call comes in
                    box('k', c + 4, floor - 9, 7, 6);
                    box('k', c + 5, floor - 12, 1, 3);
                    box('k', c + 5, floor - 12, 5, 1);
                    box('k', c + 9, floor - 12, 1, on ? 3 : 1);
                    box(on ? 'g' : 'R', c + 5, floor - 8, 5, 4);
                    box('w', c + 7, floor - 7, 1, 2);
                }
            };
            return (g, t) => {
                const { box, write, slab } = pens(g);
                g.drawImage(back, 0, 0);
                ROOMS.forEach(({ call, at: [x, y], lit }, i) => {
                    const start = 0.4 + i * 1.3;
                    const on = t > start + 0.95;
                    const flash = on && t < start + 1.1;
                    // the room
                    const shades = on ? lit : dark ? ['#2a3352', '#232b47'] : ['#5c6a88', '#4d5a78'];
                    box(flash ? 'w' : shades[0], x, y, roomW, roomH);
                    box(shades[1], x, y + roomH - 4, roomW, 3);
                    box(on ? '#a9713f' : '#3a3550', x, y + roomH - 1, roomW, 1);
                    things(g, i, x, y, on);
                    // the call
                    if (t < start) return;
                    const by = cy + i * (chipH + gap);
                    slab('k', x0 + 1, by, chipW, chipH, { edge: dark ? '#46568c' : '#0b1120', shade: null });
                    const typed = Math.ceil(part(t, start, start + 0.55) * 8);
                    write('PUT'.slice(0, typed), x0 + 3, by + 2, '#ff9fb0');
                    write(call.slice(0, Math.max(0, typed - 4)), x0 + 17, by + 2, 'w');
                    box(on ? 'l' : 'D', x0 + chipW - 5, by + 3, 3, 3);
                    // and its way to the house
                    const go = part(t, start + 0.6, start + 0.95);
                    if (go > 0 && go < 1) {
                        const sx = x0 + chipW + 3;
                        const px = Math.round(sx + (x + 2 - sx) * go);
                        const py = Math.round(by + 4 + (y + roomH / 2 - by - 4) * go);
                        box('k', px - 2, py - 2, 5, 5);
                        box('y', px - 1, py - 1, 3, 3);
                    }
                });
                box('k', hx - 1, top + roomH + 1, hw + 2, 1);
                box('k', hx + roomW + 1, top + 1, 1, ground - top - 1);
            };
        } },

        // Huffman: BANANA drops through its tree. A is the most common letter, so it gets the shortest code.
        codes: { secs: 7.4, make(W, H, dark) {
            const back = wall(W, H, dark ? ['#2b2850', '#1b1a38', '#3b3768'] : ['#faf1dc', '#f0dfb8', '#e2cd9f']).done();
            const TONES = { A: ['R', '#ff8a80', '#a32a38'], N: ['s', '#8fd0ff', '#2a62b8'], B: ['g', '#7fe0a0', '#22804a'] };
            const CODE = { A: '0', N: '10', B: '11' };
            const BIG = { A: ['.###.', '#...#', '#####', '#...#', '#...#'], N: ['#...#', '##..#', '#.#.#', '#..##', '#...#'], B: ['####.', '#...#', '####.', '#...#', '####.'] };
            const WORD = 'BANANA';
            const c = Math.floor(W / 2);
            const wordY = Math.max(3, Math.round(H * 0.06));
            const bitsY = H - Math.max(3, Math.round(H * 0.06)) - 9;
            const y1 = wordY + 12 + Math.round((bitsY - wordY - 38) * 0.3);
            const drop = Math.floor((bitsY - 9 - y1) / 2);
            const wide = Math.min(24, Math.round(W * 0.16));
            const near = Math.round(wide * 0.72);
            const TREE = { root: [c - 5, y1], A: [c - 9 - wide, y1 + drop], fork: [c - 5 + wide, y1 + drop], N: [c - 5 + wide - near, y1 + drop * 2], B: [c - 5 + wide + near, y1 + drop * 2] };
            const PATH = { A: ['root', 'A'], N: ['root', 'fork', 'N'], B: ['root', 'fork', 'B'] };
            // where each bit lands in the row at the bottom
            const bits = [];
            let x = 0;
            Array.from(WORD).forEach((letter, n) => {
                Array.from(CODE[letter]).forEach((bit, i) => { bits.push({ letter, n, i, bit, x }); x += 6; });
                x += 2;
            });
            const left = c - Math.floor((x - 3) / 2);
            const each = 0.85;
            const wait = 0.5;
            return (g, t) => {
                const { box, write, slab, dots } = pens(g);
                g.drawImage(back, 0, 0);
                const line = (from, to, tone) => {
                    const [ax, ay] = TREE[from];
                    const [bx, by] = TREE[to];
                    const n = Math.max(Math.abs(bx - ax), by - ay);
                    [[1, 'k'], [0, tone]].forEach(([wideBy, key]) => {
                        for (let i = 0; i <= n; i += 1) box(key, Math.round(ax + ((bx - ax) * i) / n) - wideBy, Math.round(ay + ((by - ay) * i) / n), 2 + wideBy * 2, 1);
                    });
                };
                const now = Math.floor((t - wait) / each);
                const letter = now >= 0 && now < WORD.length ? WORD[now] : null;
                const along = letter ? ((t - wait) / each) - now : 0;
                const lit = pair => letter && along > 0.25 && PATH[letter].join().includes(pair);
                const plain = dark ? '#a9a3d8' : '#b48a52';
                [['root', 'A'], ['root', 'fork'], ['fork', 'N'], ['fork', 'B']].forEach(([a, b]) => line(a, b, lit(`${a},${b}`) ? 'y' : plain));
                if (drop > 11) [['root', 'A', '0'], ['root', 'fork', '1'], ['fork', 'N', '0'], ['fork', 'B', '1']].forEach(([a, b, bit]) => {
                    const mx = Math.round((TREE[a][0] + TREE[b][0]) / 2) + (bit === '0' ? -7 : 6);
                    write(bit, mx, Math.round((TREE[a][1] + TREE[b][1]) / 2) - 4, dark ? '#d5d1f5' : '#7a5a2c');
                });
                ['root', 'fork'].forEach(name => {
                    const [nx, ny] = TREE[name];
                    slab(dark ? '#d5d1f5' : 'w', nx - 2, ny - 2, 5, 5, { shade: null });
                });
                ['A', 'N', 'B'].forEach(name => {
                    const [nx, ny] = TREE[name];
                    slab(TONES[name][0], nx - 4, ny - 4, 9, 9, { light: TONES[name][1] });
                    dots(BIG[name], nx - 2, ny - 2, { '#': 'w' });
                });
                // the word, one block for each letter
                const w0 = c - 30;
                Array.from(WORD).forEach((name, n) => {
                    const bx = w0 + n * 10;
                    const gone = n < now || (n === now && along > 0.02);
                    if (gone && t < 6.4) { box(dark ? '#37335f' : '#e6d3a4', bx, wordY, 9, 9); return; }
                    slab(TONES[name][0], bx, wordY, 9, 9, { light: TONES[name][1] });
                    dots(BIG[name], bx + 2, wordY + 2, { '#': 'w' });
                });
                // the letter on its way down
                if (letter) {
                    const stops = [[w0 + now * 10 + 4, wordY + 4], ...PATH[letter].map(name => TREE[name])];
                    const go = Math.min(0.999, along / 0.8) * (stops.length - 1);
                    const i = Math.floor(go);
                    const [ax, ay] = stops[i];
                    const [bx, by] = stops[i + 1];
                    const px = Math.round(ax + (bx - ax) * (go - i));
                    const py = Math.round(ay + (by - ay) * (go - i) ** 1.4);
                    slab(TONES[letter][0], px - 4, py - 4, 9, 9, { shade: null, light: TONES[letter][1] });
                    dots(BIG[letter], px - 2, py - 2, { '#': 'w' });
                }
                if (W > 124) {   // eight bits a letter going in
                    write('48 BITS', w0 + 64, wordY + 2, dark ? '#d5d1f5' : '#7a5a2c');
                    if (t > 6) write('9 BITS', w0 + 68, bitsY + 2, dark ? '#d5d1f5' : '#7a5a2c');
                }
                // its code
                bits.forEach(bit => {
                    const at = wait + bit.n * each + each * (0.72 + bit.i * 0.16);
                    if (t < at) return;
                    const fall = Math.round((1 - part(t, at, at + 0.14)) * -4);
                    slab(TONES[bit.letter][0], left + bit.x, bitsY + fall, 5, 8, { edge: 'k', shade: null, light: TONES[bit.letter][1] });
                    write(bit.bit, left + bit.x + 1, bitsY + 2 + fall, 'w');
                });
            };
        } }
    };

    const toys = {
        // the thesis: a mortarboard between two laurel branches; pointed at, the cap is tossed once
        laurels: canvas => {
            const CAP = [
                '.........ggg.........',
                '......ggghhhggg......',
                '...ggghhhhhhhhhggg...',
                'ggghhhhhhwhhhhhhhhggg',
                '...ggghhhhwwhhhhgggw.',
                '......ggghhhwwwgg..w.',
                '...dmm...ggg...msd.w.',
                '...dmmmmm...mmmmsd.w.',
                '...dmmmmmmmmmmmssdwww',
                '...dmmmmmmmmmmmssdwgw',
                '....ddmmmmmmmmsdd.w.w',
                '......ddddddddd......'
            ];
            player(canvas, {
                secs: 0.95,
                once: true,
                px: (h, w) => Math.min(8, w / 48, h / 36),
                make(W, H, dark) {
                    const { art } = kit;
                    const GOLD = dark ? { g: '#c9a24e', h: '#e6c77c', w: '#fff0c2', d: '#5f4a24', m: '#96753a', s: '#7a5e2e' } : { g: '#d2a94f', h: '#efcf80', w: '#fff3cc', d: '#4b431f', m: '#a9853c', s: '#86692f' };
                    const L = art.bitmap(W, H);
                    const field = art.expand(dark ? ['#1d2b49', '#152039'] : ['#1f5a50', '#17463f'], 3).map(art.u32);
                    const line = art.u32(dark ? '#8a6d38' : '#b8934a');
                    for (let y = 0; y < H; y += 1) {
                        for (let x = 0; x < W; x += 1) {
                            const far = Math.hypot((x + 0.5 - W / 2) / (W * 0.6), (y + 0.5 - H / 2) / (H * 0.6));
                            const rim = (x === 2 || x === W - 3) && y > 3 && y < H - 4 ? 1 : (y === 2 || y === H - 3) && x > 3 && x < W - 4 ? 1 : 0;
                            const nook = (x === 3 || x === W - 4) && (y === 3 || y === H - 4);
                            L.set(x, y, rim || nook ? line : art.pick(field, far * 3, x, y));
                        }
                    }
                    const back = L.done();
                    const g0 = back.getContext('2d');
                    const cx = Math.floor(W / 2);
                    const cy = Math.floor(H / 2);
                    // each branch: a stem that bends up from the middle, with pointed leaves in pairs
                    const dab = (key, x, y) => { g0.fillStyle = GOLD[key]; g0.fillRect(x, y, 1, 1); };
                    const stem = turn => [Math.cos(turn) * 17, Math.sin(turn) * 12.5];
                    for (let y = -17; y < 18; y += 1) {
                        for (let x = 0; x < 25; x += 1) {
                            let tone = null;
                            for (let i = 0; i < 7; i += 1) {
                                const turn = Math.PI * (0.43 - i * 0.115);
                                const [sx, sy] = stem(turn);
                                [0.62, -0.7].forEach(lean => {
                                    const way = turn - Math.PI / 2 + lean;
                                    const px = x + 0.5 - sx;
                                    const py = y + 0.5 - sy;
                                    const along = px * Math.cos(way) + py * Math.sin(way);
                                    const across = py * Math.cos(way) - px * Math.sin(way);
                                    const wide = along > 0.4 && along < 5.6 ? Math.sin((along / 5.6) ** 0.8 * Math.PI) * 1.35 : 0;
                                    if (Math.abs(across) < wide) tone = across < -0.1 ? 'h' : 'g';
                                });
                            }
                            if (!tone) continue;
                            dab(tone, cx + x, cy + y);
                            dab(tone, cx - 1 - x, cy + y);
                        }
                    }
                    for (let i = 0; i <= 44; i += 1) {
                        const [sx, sy] = stem(Math.PI * (0.5 - (i / 44) * 0.82));
                        dab('m', cx + Math.floor(sx), cy + Math.floor(sy));
                        dab('m', cx - 1 - Math.floor(sx), cy + Math.floor(sy));
                    }
                    return (g, t) => {
                        g.drawImage(back, 0, 0);
                        const up = t >= 0.95 ? 0 : Math.round(Math.sin(part(t, 0.08, 0.8) * Math.PI) * Math.min(6, H * 0.16)) - (t < 0.08 || t > 0.8 ? 1 : 0);
                        kit.paint(g, CAP, cx - 10, cy - 7 - up, GOLD);
                    };
                }
            });
        },

        // this site: its own landing page, with the rover on patrol
        landscape(canvas) {
            const LAND = {};
            const ROVER = ['.....y.......', '.....o.......', '..ooooooo....', '.oGLLLLLwo...', '.oGkkkkcco...', '.oGkkkkkko...', '..ooooooo....', '...oDGGo.....', '.ooGGGGLwoo..', 'okkkkkkkkkko.', 'okDkDkDkDkko.', '.oooooooooo..'];
            const ROLLED = ROVER.map((row, y) => (y === 10 ? 'okkDkDkDkDko.' : row));
            const DAY = { o: '#163a34', D: '#3e5a66', G: '#5f7c88', L: '#8fa9b2', w: '#e9fffb', k: '#1e2c34', c: '#73eff7', y: '#ffb84a' };
            const NIGHT = { o: '#02040a', D: '#2a3450', G: '#3d4b6e', L: '#6478a5', w: '#7fe3ef', k: '#05070e', c: '#73eff7', y: '#ffd26b' };
            return player(canvas, {
                secs: 8,
                // never more of it than there is: 160 by 101
                px: (h, w) => {
                    const dpr = window.devicePixelRatio || 1;
                    return Math.max(Math.ceil(Math.max(h / 101, w / 160) * dpr) / dpr, h > 180 ? w / 128 : Math.min(h / 44, w / 70));
                },
                make(W, H, dark, again) {
                    const name = dark ? 'dark' : 'light';
                    if (!LAND[name]) {
                        LAND[name] = new Image();
                        LAND[name].src = `assets/opt/landscape-${name}.webp`;
                    }
                    const land = LAND[name];
                    if (!land.naturalWidth) land.addEventListener('load', again, { once: true });
                    const left = Math.round((160 - W) / 2);
                    const top = Math.max(0, 101 - H);
                    const home = Math.round(W * 0.6);
                    return (g, t) => {
                        g.fillStyle = dark ? '#0b1730' : '#cfe9ea';
                        g.fillRect(0, 0, W, H);
                        if (land.complete && land.naturalWidth) g.drawImage(land, -left, -top);
                        // off to the right, back in from the left, to where it stood
                        const way = part(t, 0.2, 7.6) * (W + 30);
                        const x = Math.round(home + way > W + 6 ? home + way - W - 30 : home + way);
                        const y = 98 - top - 12;
                        const rolls = t > 0.2 && t < 7.6 && Math.floor(t * 8) % 2;
                        if (dark) {
                            g.fillStyle = 'rgba(159, 246, 255, 0.28)';
                            for (let i = 1; i < 11; i += 1) g.fillRect(x + 9 + i, y + 4 - Math.floor(i / 3), 1, 1 + Math.floor(i / 2.5));
                        }
                        kit.paint(g, rolls ? ROLLED : ROVER, x, y, dark ? NIGHT : DAY);
                    };
                }
            });
        },

        // the game with no name yet: a cartridge whose label is all static
        cartridge(canvas) {
            const { art, PALETTE } = kit;
            const ctx = canvas.getContext('2d');
            const FONT = { C: ['###', '#..', '#..', '#..', '###'], O: ['###', '#.#', '#.#', '#.#', '###'], D: ['##.', '#.#', '#.#', '#.#', '##.'], E: ['###', '#..', '##.', '#..', '###'], N: ['##.', '#.#', '#.#', '#.#', '#.#'], A: ['.#.', '#.#', '###', '#.#', '#.#'], M: ['#...#', '##.##', '#.#.#', '#...#', '#...#'] };
            const MARK = ['..######..', '.########.', '###....###', '###....###', '.......###', '.....####.', '....####..', '....###...', '....###...', '..........', '....###...', '....###...'];
            const SNOW = ['k', 'k', 'n', 'D', 'D', 'G', 'L'].map(key => PALETTE[key]);
            const random = art.rng(7);
            let back = null;
            let left = 0;
            let top = 0;

            const box = (key, x, y, w, h) => {
                ctx.fillStyle = PALETTE[key] || key;
                ctx.fillRect(x, y, w, h);
            };
            const rows = (list, key, x, y) => kit.paint(ctx, list, x, y, { '#': key });

            function build() {
                fit(canvas, h => h / 90);
                const { width: W, height: H } = canvas;
                const L = art.bitmap(W, H);
                const sky = art.expand(['#0b1120', '#1a1c3c', '#33306b', '#5d275d'], 3).map(art.u32);
                const line = art.u32('#6b4a9c');
                const dim = art.u32('#3a2f6b');
                const ground = art.u32('#161735');
                const horizon = Math.round(H * 0.7);
                for (let y = 0; y < H; y += 1) {
                    for (let x = 0; x < W; x += 1) L.set(x, y, y < horizon ? art.pick(sky, (y / horizon) * (sky.length - 1), x, y) : ground);
                }
                // a floor grid in perspective, the one hint that the game is 3D
                const deep = H - horizon;
                for (let n = -6; n <= 6; n += 1) {
                    const across = n * 34;
                    for (let i = 0, far = Math.max(deep, Math.abs(across)); i <= far; i += 1) {
                        const depth = i / far;
                        if (depth > 0.16) L.set(Math.floor(W / 2 + across * depth), horizon + Math.round(deep * depth), depth > 0.45 ? line : dim);
                    }
                }
                [1, 0.62, 0.38, 0.23].forEach((depth, i) => {
                    for (let x = 0; x < W; x += 1) L.set(x, horizon + Math.round(deep * depth), i < 2 ? line : dim);
                });
                for (let x = 0; x < W; x += 1) L.set(x, horizon, line);
                for (let i = 0; i < W / 5; i += 1) L.set(random() * W, random() * horizon * 0.8, art.u32(i % 4 ? '#566c86' : '#cfe3ee'));
                back = L.done();
                left = Math.round(W / 2) - 29;
                top = Math.round(H / 2) - 35;
            }

            // `kick` shifts slices of the label sideways, `ghost` pulls its colours apart
            function draw(bob, kick, ghost) {
                const { width: W } = canvas;
                ctx.drawImage(back, 0, 0);
                const y = top + bob;
                ctx.fillStyle = 'rgba(5, 6, 18, 0.55)';
                ctx.fillRect(left + 5 + bob, top + 73, 48 - bob * 2, 3);
                // the shell
                box('k', left, y, 58, 66);
                box('k', left + 6, y + 66, 46, 5);
                box('L', left + 1, y + 1, 56, 64);
                box('w', left + 1, y + 1, 56, 1);
                box('w', left + 1, y + 1, 1, 64);
                box('G', left + 55, y + 2, 2, 63);
                box('G', left + 1, y + 63, 56, 2);
                box('D', left + 7, y + 66, 44, 4);
                for (let x = 0; x < 11; x += 1) box('y', left + 9 + x * 4, y + 66, 2, 3);
                for (let x = 0; x < 6; x += 1) { box('G', left + 12 + x * 6, y + 3, 4, 3); box('D', left + 12 + x * 6, y + 3, 4, 1); }
                [[3, 60], [53, 60]].forEach(([x, dy]) => box('D', left + x, y + dy, 2, 2));
                // the label
                const lx = left + 7;
                const ly = y + 9;
                box('k', lx - 1, ly - 1, 46, 50);
                box('R', lx, ly, 44, 9);
                box('#ff7a70', lx, ly, 44, 1);
                let at = lx + 5;
                'CODENAME'.split('').forEach(letter => {
                    rows(FONT[letter], 'w', at, ly + 2);
                    at += FONT[letter][0].length + 1;
                });
                for (let row = 0; row < 30; row += 1) {
                    for (let x = 0; x < 44; x += 2) {
                        ctx.fillStyle = SNOW[Math.floor(random() * SNOW.length)];
                        ctx.fillRect(lx + x, ly + 9 + row, 2, 1);
                    }
                }
                const mark = (key, dx, dy) => MARK.forEach((line, row) => {
                    const slip = kick && row >= kick.from && row < kick.from + 4 ? kick.by : 0;
                    rows([line], key, lx + 17 + dx + slip, ly + 18 + dy + row);
                });
                [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1]].forEach(([dx, dy]) => mark('k', dx, dy));
                if (ghost) { mark('R', -2, 0); mark('c', 2, 0); }
                mark('y', 0, 0);
                // the name, blacked out
                box('w', lx, ly + 39, 44, 9);
                box('k', lx + 4, ly + 42, 15, 4);
                box('k', lx + 21, ly + 42, 19, 4);
                if (ghost) { ctx.fillStyle = 'rgba(115, 239, 247, 0.16)'; ctx.fillRect(0, y + 14 + (kick ? kick.from * 2 : 0), W, 3); }
            }
            build();
            draw(0, null, false);
            onResize(canvas.parentElement, () => { build(); draw(0, null, false); });
            if (reducedMotion) return null;
            let time = 0;
            let busy = !canvas.closest('.card');
            let paused = false;
            let skip = 0;
            const loop = art.loop(canvas, dt => {
                if (paused) { setTimeout(loop.stop); return; }
                time += dt;
                skip = (skip + 1) % 3;
                if (!busy && skip) return;   // slow static until someone points at it
                // every three seconds the picture slips for a moment
                const beat = time % 3.2;
                const kick = busy && beat > 2.8 ? { from: Math.floor(random() * 9), by: random() > 0.5 ? 3 : -3 } : null;
                draw(Math.floor(time / 0.9) % 2, kick, busy && beat > 2.9 && beat < 3.1);
            }, { fps: 10 });
            const card = canvas.closest('.card');
            card?.addEventListener('pointerenter', event => { busy = event.pointerType === 'mouse'; });
            card?.addEventListener('pointerleave', () => { busy = false; });
            return {
                get playing() { return !paused; },
                play() { paused = false; loop.start(); },
                pause() { paused = true; }
            };
        }
    };
    Object.keys(SCENES).forEach(name => { toys[name] = canvas => player(canvas, { px: roomy, ...SCENES[name] }); });
    // starts the drawn pictures inside `el`; the last one's controls come back for the opened card
    const wake = el => (kit ? $$('canvas[data-toy]', el).map(canvas => toys[canvas.dataset.toy](canvas)).pop() : null);
    wake(document);

    // A copy of a card's picture. Canvases come out of cloneNode() blank: the drawn ones
    // are started again by wake() once the copy is on the page, the rest are copied across.
    function copyPicture(media) {
        const copy = media.cloneNode(true);
        $$('.clip__btn, .status, .card__blocks', copy).forEach(el => el.remove());
        copy.classList.remove('is-typing');
        const from = $$('canvas:not(.card__blocks)', media);
        $$('canvas', copy).forEach((canvas, i) => canvas.getContext('2d').drawImage(from[i], 0, 0));
        return copy;
    }
    function logo() {
        const mark = new Image();
        mark.src = 'assets/opt/bros2/mark.svg';
        mark.alt = '';
        return mark;
    }

    // ---------------- pictures sharpen from big pixels, once ----------------
    const BLOCKS = [9, 18, 36, 72];   // how many blocks across, step by step
    function sharpen(media) {
        const picture = $('img, video', media);
        const card = media.closest('.card');
        if (!picture) return;
        let source = picture;
        if (picture.matches('video')) {
            source = new Image();
            source.src = picture.dataset.poster || picture.getAttribute('poster');
        }
        const begin = () => {
            const w = media.clientWidth;
            const h = media.clientHeight;
            const iw = source.naturalWidth;
            const ih = source.naturalHeight;
            if (!w || !iw) return;
            const style = getComputedStyle(picture);
            const [px = 50, py = 50] = (style.objectPosition || '').split(' ').map(parseFloat).map(v => (Number.isFinite(v) ? v : 50));
            const scale = Math[style.objectFit === 'contain' ? 'min' : 'max'](w / iw, h / ih);
            const canvas = document.createElement('canvas');
            canvas.className = 'card__blocks';
            canvas.setAttribute('aria-hidden', 'true');
            const ctx = canvas.getContext('2d');
            const paint = across => {
                canvas.width = across;
                canvas.height = Math.max(1, Math.round((across * h) / w));
                const k = across / w;
                ctx.drawImage(source, (w - iw * scale) * (px / 100) * k, (h - ih * scale) * (py / 100) * k, iw * scale * k, ih * scale * k);
            };
            let step = 0;
            const next = () => {
                if (step === BLOCKS.length) { canvas.remove(); return; }
                paint(BLOCKS[step]);
                step += 1;
                setTimeout(next, 85);
            };
            paint(BLOCKS[0]);
            media.append(canvas);
            // a card that is still waiting to rise starts when home.js lets it go
            const start = () => setTimeout(next, (parseFloat(card.style.getPropertyValue('--rv-delay')) || 0) + 30);
            if (!card.classList.contains('rv-wait')) { next(); return; }
            const watcher = new MutationObserver(() => {
                if (card.classList.contains('rv-wait')) return;
                watcher.disconnect();
                start();
            });
            watcher.observe(card, { attributes: true, attributeFilter: ['class'] });
        };
        if (source.complete && source.naturalWidth) begin();
        else source.addEventListener('load', begin, { once: true });
    }

    if (!reducedMotion && 'IntersectionObserver' in window) {
        const watcher = new IntersectionObserver(entries => entries.forEach(entry => {
            if (!entry.isIntersecting) return;
            watcher.unobserve(entry.target);
            if (entry.target.matches('.term')) entry.target.classList.add('is-typing');
            else sharpen(entry.target);
        }), { threshold: 0.15 });
        $$('.card .card__media, .card .term').forEach(el => watcher.observe(el));
    }

    // a card leans a little toward the mouse
    if (!reducedMotion && matchMedia('(hover: hover) and (pointer: fine)').matches) {
        $$('.card[data-project]:not(.card--lead, .card--banner)').forEach(card => {
            card.addEventListener('pointermove', event => {
                const box = card.getBoundingClientRect();
                card.classList.add('is-tilting');
                card.style.setProperty('--ry', `${((event.clientX - box.left) / box.width - 0.5) * 7}deg`);
                card.style.setProperty('--rx', `${(0.5 - (event.clientY - box.top) / box.height) * 5}deg`);
            });
            card.addEventListener('pointerleave', () => {
                card.classList.remove('is-tilting');
                card.style.removeProperty('--rx');
                card.style.removeProperty('--ry');
            });
        });
    }

    // ---------------- project details ----------------
    const dialog = $('#projectDialog');
    let run = projects;      // what the arrow keys walk through: everything, or the current filter
    let at = 0;
    let opener = null;
    let main = null;

    function button(label, icon, act, cls = '') {
        const el = document.createElement('button');
        el.type = 'button';
        el.className = `btn px px--s ${cls}`;
        el.innerHTML = `<svg aria-hidden="true"><use href="#i-${icon}"/></svg><span></span>`;
        el.lastChild.textContent = label;
        el.addEventListener('click', act);
        return el;
    }
    const bar = document.createElement('div');
    bar.className = 'dlg__bar';
    const count = document.createElement('span');
    count.className = 'dlg__count';
    count.setAttribute('role', 'status');
    const track = document.createElement('i');
    track.className = 'dlg__track';
    track.setAttribute('aria-hidden', 'true');
    const copyButton = button('Copy link', 'link', copyLink, 'dlg__copy');
    copyButton.lastChild.setAttribute('role', 'status');
    bar.append(
        count,
        copyButton,
        button('Previous project', 'prev', () => flip(-1), 'dlg__icon'),
        button('Next project', 'next', () => flip(1), 'dlg__icon'),
        button('Close', 'close', () => dialog.close(), 'dlg__shut'),
        track
    );
    const tip = document.createElement('p');
    tip.className = 'dlg__tip';
    tip.textContent = 'Tip: use the arrow keys to flip through projects';

    let copied = 0;
    function setCopy(text) {
        copyButton.lastChild.textContent = text;
        copyButton.classList.toggle('is-said', text !== 'Copy link');
    }
    async function copyLink() {
        let done = true;
        try {
            await navigator.clipboard.writeText(location.origin + location.pathname + hashOf(run[at].id));
        } catch (error) {
            done = false;
        }
        setCopy(done ? 'Copied' : 'Not copied');
        clearTimeout(copied);
        copied = setTimeout(setCopy, 1800, 'Copy link');
    }

    // the big picture: the card's own, with sound off and a pause button for clips
    function bigPicture(project) {
        const media = project.card ? copyPicture($('.card__media', project.el)) : document.createElement('div');
        if (!project.card) {
            media.className = 'card__media--mark';
            media.append(logo());
        }
        media.classList.remove('card__media', 'clip', 'clip--top', 'is-paused');
        media.classList.add('dlg__media');
        $$('img', media).forEach(img => { img.loading = 'eager'; img.decoding = 'sync'; });
        const video = $('video', media);
        if (!video) return media;
        video.src = video.dataset.src;
        video.muted = true;
        const show = playButton(media, project.title, {
            get playing() { return !video.paused; },
            play: () => video.play().catch(() => {}),
            pause: () => video.pause()
        });
        ['play', 'pause'].forEach(type => video.addEventListener(type, show));
        if (!reducedMotion) video.play()?.catch(() => {});
        return media;
    }

    // the button in the corner that starts and stops a clip or a drawn picture
    function playButton(media, title, control) {
        const toggle = document.createElement('button');
        toggle.type = 'button';
        toggle.className = 'clip__btn';
        const show = () => {
            media.classList.toggle('is-paused', !control.playing);
            toggle.setAttribute('aria-label', `${control.playing ? 'Pause' : 'Play'} the ${$('video', media) ? `${title} clip` : `drawing for ${title}`}`);
        };
        toggle.addEventListener('click', () => {
            if (control.playing) control.pause();
            else control.play();
            show();
        });
        show();
        media.append(toggle);
        return show;
    }

    function details(project) {
        const { el, card } = project;
        const body = document.createElement('div');
        body.className = 'dlg__body';
        const kicker = document.createElement('p');
        kicker.className = 'dlg__kicker';
        const status = $('.status', el)?.cloneNode(true);
        if (status) kicker.append(status);
        kicker.append(project.cats.map(cat => CATEGORIES[cat]).join(' · '));
        const title = document.createElement('h3');
        title.id = 'dlgTitle';
        title.tabIndex = -1;
        title.textContent = project.title;
        body.append(kicker, title);
        const parts = card
            ? ['.card__meta', '.card__what', '.card__text', '.meters, .card__body > .meter', '.card__more', '.tags', '.card__note', '.card__foot']
            : ['.product__tag', '.product__copy > p:not([class])', '.product__award'];
        parts.forEach(sel => {
            const part = $(sel, el)?.cloneNode(true);
            if (!part) return;
            $$('[id]', part).forEach(inner => inner.removeAttribute('id'));
            part.classList.remove('rv', 'rv-wait', 'rv-in');
            body.append(part);
        });
        if (!card) {
            const foot = document.createElement('div');
            foot.className = 'card__foot';
            foot.innerHTML = '<a class="btn px px--s" href="#featured-bros2"><svg aria-hidden="true"><use href="#i-visit"/></svg><span>See it on the page</span></a>';
            body.append(foot);
        }
        return body;
    }

    function render(way = 0) {
        const project = run[at];
        const pics = document.createElement('div');
        pics.className = 'dlg__pics';
        const media = bigPicture(project);
        const body = details(project);
        pics.append(media, ...$$('.card__shot', body));
        const old = main;
        main = document.createElement('div');
        main.className = `dlg__main${way ? (way > 0 ? ' from-right' : ' from-left') : ''}`;
        main.append(pics, body);
        count.innerHTML = `${at + 1} / ${run.length}<span class="vh">, </span>`;
        count.lastChild.append(project.title);   // read out after a flip
        track.style.setProperty('--n', run.length);
        track.style.setProperty('--at', at);
        setCopy('Copy link');
        if (old?.isConnected) {
            $$('video', old).forEach(video => video.pause());
            old.replaceWith(main);
        } else {
            dialog.replaceChildren(bar, main, tip);
        }
        const control = wake(media);
        if (control) {
            control.play();
            playButton(media, project.title, control);
        }
        return media;
    }

    function flip(way) {
        at = (at + way + run.length) % run.length;
        setAddress('replace');
        // a button keeps the focus so it can be pressed again; anything else goes to the new title
        const keep = bar.contains(document.activeElement);
        render(way);
        if (!keep) $('#dlgTitle', dialog).focus({ preventScroll: true });
    }

    // the pressed picture grows into the dialog, where the browser can do that
    let growing = false;
    function grow(media, show) {
        const box = media?.getBoundingClientRect();
        if (reducedMotion || !document.startViewTransition || !box?.width || box.bottom < 0 || box.top > innerHeight) {
            show();
            return;
        }
        let big = null;
        growing = true;
        media.style.viewTransitionName = 'project-picture';
        const move = document.startViewTransition(() => {
            media.style.viewTransitionName = '';
            big = show();
            big.style.viewTransitionName = 'project-picture';
        });
        const done = () => {
            growing = false;
            media.style.viewTransitionName = '';
            if (big) big.style.viewTransitionName = '';
        };
        move.finished.then(done, done);
    }

    // ---------------- each project has its own address ----------------
    // Opening adds #p-<id> to the history, so Back closes the dialog; flipping only swaps it.
    const hashOf = id => `#p-${id}`;
    const idIn = hash => (hash.startsWith('#p-') && byId.has(hash.slice(3)) ? hash.slice(3) : null);
    let pushed = false;     // did we add the history entry that is showing now?
    let leaving = 0;        // timer while the step back is on its way
    let after = null;       // what to do once it has landed

    function setAddress(way) {
        try {
            if (way === 'push') history.pushState({ project: true }, '', hashOf(run[at].id));
            else history.replaceState(history.state, '', hashOf(run[at].id));
        } catch (error) {}   // some browsers limit how often this may happen
    }
    function settle() {
        clearTimeout(leaving);
        leaving = 0;
        const next = after;
        after = null;
        next?.();
    }

    function open(id, { from = null, list = projects, address = 'push' } = {}) {
        if (growing) return;
        if (leaving) {
            after = () => open(id, { from, list, address });
            return;
        }
        run = list.some(project => project.id === id) ? list : projects;
        at = run.findIndex(project => project.id === id);
        if (dialog.open) {
            setAddress('replace');
            render(1);
            return;
        }
        // a press on the card itself focuses nothing: come back to its button then
        const card = from?.closest('.card') || byId.get(id).el;
        opener = document.activeElement === document.body ? $('.card__open, a', card) : document.activeElement;
        if (address === 'push') setAddress('push');
        pushed = address === 'push' || Boolean(history.state?.project);
        grow(from, () => {
            const media = render();
            dialog.showModal();
            holdPage?.();
            $('#dlgTitle', dialog).focus({ preventScroll: true });
            return media;
        });
    }
    window.openProjectDialog = id => { if (byId.has(id)) open(id); };

    dialog.addEventListener('close', () => {
        holdPage?.();
        $$('video', dialog).forEach(video => video.pause());
        main = null;
        dialog.replaceChildren();
        opener?.focus?.({ preventScroll: true });
        if (pushed) {
            pushed = false;
            leaving = setTimeout(settle, 500);   // in case the browser never reports back
            history.back();
            return;
        }
        if (idIn(location.hash)) {
            try { history.replaceState(null, '', location.pathname + location.search); } catch (error) {}
        }
        settle();
    });

    // came by a link: bring the card into view first, then open it
    function arrive(id) {
        const { el } = byId.get(id);
        el.classList.remove('rv-wait');
        el.scrollIntoView({ block: 'center', behavior: 'instant' });
        open(id, { address: 'keep' });
    }
    function follow() {
        if (leaving) {
            // the browser puts the old scroll position back first
            clearTimeout(leaving);
            leaving = setTimeout(settle, 30);
            return;
        }
        const id = idIn(location.hash);
        if (id && !dialog.open) arrive(id);
        else if (id && run[at]?.id !== id) { run = projects; at = run.findIndex(project => project.id === id); render(1); }
        else if (!id && dialog.open) { pushed = false; dialog.close(); }
    }
    addEventListener('popstate', follow);
    addEventListener('hashchange', follow);
    if (idIn(location.hash)) setTimeout(() => arrive(idIn(location.hash)), 200);

    // ---------------- mouse, keys, and swipes in the dialog ----------------
    dialog.addEventListener('click', event => {
        if (event.target === dialog) dialog.close();
        // a link into this page: close first, then go there
        const link = event.target.closest('a[href^="#"]');
        if (!link) return;
        event.preventDefault();
        after = () => {
            if (link.dataset.timeline) document.dispatchEvent(new CustomEvent('timeline:show', { detail: link.dataset.timeline }));
            else $(link.hash)?.scrollIntoView();
        };
        dialog.close();
    });
    dialog.addEventListener('keydown', event => {
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        if (event.key === 'ArrowRight') flip(1);
        else if (event.key === 'ArrowLeft') flip(-1);
        else return;
        event.preventDefault();
    });
    let swipe = null;
    dialog.addEventListener('pointerdown', event => {
        if (event.pointerType === 'mouse' || !event.isPrimary || !main?.contains(event.target)) return;
        swipe = { x: event.clientX, y: event.clientY, dx: 0 };
    });
    dialog.addEventListener('pointermove', event => {
        if (!swipe || !event.isPrimary) return;
        const dx = event.clientX - swipe.x;
        if (!swipe.dx && (Math.abs(dx) < 12 || Math.abs(dx) < Math.abs(event.clientY - swipe.y) * 1.4)) return;
        swipe.dx = dx;
        main.style.translate = `${Math.round(dx * 0.5)}px`;
    });
    const letGo = event => {
        if (!swipe) return;
        const { dx } = swipe;
        swipe = null;
        main.style.translate = '';
        if (event.type === 'pointerup' && Math.abs(dx) > 56) flip(dx < 0 ? 1 : -1);
    };
    dialog.addEventListener('pointerup', letGo);
    dialog.addEventListener('pointercancel', letGo);

    // ---------------- filters ----------------
    const grid = $('#moreGrid');
    const chips = $$('#moreFilter .chip');
    const say = $('#moreSay');
    const above = projects.filter(project => project.above);
    const matches = kind => projects.filter(project => kind === 'all' || project.cats.includes(kind));
    let filter = 'all';
    // the numbers in the heading keep themselves right when a project is added
    $$('[data-total]').forEach(el => { el.textContent = projects.length; });
    $$('[data-rest]').forEach(el => { el.textContent = projects.length - above.length; });

    // a small tile for a project that lives further up, so a filter can show it too
    function tileFor(project) {
        const tile = document.createElement(project.card ? 'article' : 'a');
        tile.className = 'card tile tile--above px px--live';
        tile.dataset.above = project.id;
        const media = document.createElement('div');
        media.className = 'card__media';
        if (project.card) {
            const copy = copyPicture($('.card__media', project.el));
            media.className = copy.className;
            media.classList.remove('clip', 'is-paused');
            const video = $('video', copy);
            if (video) {
                const poster = new Image();
                poster.src = video.dataset.poster || video.getAttribute('poster');
                poster.alt = '';
                media.append(poster);
            } else {
                media.append(...copy.childNodes);
                $$('img', media).forEach(img => { img.alt = ''; });
                $$('[role="img"]', media).forEach(el => { el.removeAttribute('role'); el.removeAttribute('aria-label'); el.setAttribute('aria-hidden', 'true'); });
            }
            const status = $('.card__media .status', project.el);
            if (status) media.append(status.cloneNode(true));
        } else {
            media.classList.add('card__media--mark');
            media.append(logo());
        }
        const body = document.createElement('div');
        body.className = 'card__body';
        const name = document.createElement('h3');
        const label = document.createElement(project.card ? 'button' : 'span');
        label.className = 'card__open';
        if (project.card) label.type = 'button';
        label.textContent = project.title;
        name.append(label);
        const short = document.createElement('p');
        short.className = 'card__short';
        short.textContent = project.short;
        const place = document.createElement('p');
        place.className = 'card__place';
        place.textContent = project.place;
        body.append(name, short, place);
        const tags = $('.tags', project.el);
        if (tags) body.append(tags.cloneNode(true));
        tile.append(media, body);
        if (!project.card) tile.href = `#${project.el.id}`;
        project.tile = tile;
        return tile;
    }

    const NAMES = { robotics: 'robotics', ai: 'AI and machine learning', embedded: 'embedded', software: 'software and web', games: 'game' };
    function choose(kind) {
        if (!above[0]?.tile) {
            const tiles = above.map(tileFor);
            grid.prepend(...tiles);
            tiles.forEach(wake);
        }
        const all = Array.from(grid.children);
        const seen = el => !el.hidden;
        const before = new Map(all.filter(seen).map(el => [el, el.getBoundingClientRect()]));
        filter = kind;
        const list = matches(kind);
        const on = new Set(list.map(project => project.tile || project.el));
        all.forEach(el => {
            el.hidden = !on.has(el) || (kind === 'all' && el.matches('.tile--above'));
            if (!el.hidden) el.classList.remove('rv-wait');
        });
        grid.classList.toggle('is-filtered', kind !== 'all');
        chips.forEach(chip => chip.setAttribute('aria-pressed', String(chip.dataset.filter === kind)));
        const up = list.filter(project => project.above).length;
        const who = up === list.length ? 'All of them have a' : `${up} of them ${up === 1 ? 'has' : 'have'} a`;
        say.textContent = kind === 'all' ? '' : `${list.length} ${NAMES[kind]} projects. ${who} bigger card further up the page.`;
        if (reducedMotion) return;
        // tiles that stay slide to their new place in steps, new ones pop in
        all.filter(seen).forEach((el, i) => {
            const was = before.get(el);
            const now = el.getBoundingClientRect();
            if (!was) {
                el.animate([{ opacity: 0, scale: 0.85 }, { opacity: 1, scale: 1 }], { duration: 220, delay: Math.min(i, 10) * 18, easing: 'steps(5, end)', fill: 'backwards' });
            } else if (was.left !== now.left || was.top !== now.top) {
                el.animate([{ translate: `${was.left - now.left}px ${was.top - now.top}px` }, { translate: '0px 0px' }], { duration: 260, easing: 'steps(8, end)' });
            }
        });
    }
    chips.forEach(chip => {
        $('small', chip).textContent = matches(chip.dataset.filter).length;
        chip.addEventListener('click', () => { if (filter !== chip.dataset.filter) choose(chip.dataset.filter); });
    });

    // ---------------- a press anywhere on a card opens it ----------------
    $$('.card[data-project] .card__open').forEach(el => el.setAttribute('aria-haspopup', 'dialog'));
    document.addEventListener('click', event => {
        const card = event.target.closest('.card[data-project], .tile--above');
        if (!card || event.target.closest('a, button:not(.card__open)')) return;
        if (String(getSelection())) return;   // they were selecting text
        open(card.dataset.project || card.dataset.above, {
            from: $('.card__media', card),
            list: grid.contains(card) && filter !== 'all' ? matches(filter) : projects
        });
    });
})();
