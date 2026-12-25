// Contact section pixel art: icons for the contact links, and the end of the road. That is
// Boston across the Charles in the light that is over the city right now, with me on the near
// bank. The small robot that came down the page with you rolls up to me there, sets down what
// it carries, and what I say then is also a link to the note above. A paper plane takes off
// whenever a visitor reaches out, and a copied address hops over to me.
(() => {
    const kit = window.PixelKit;
    const section = document.getElementById('contact');
    if (!kit?.art || !section) return;
    const { paint, canvasFor, redraw, animate, reducedMotion } = kit;

    // ------------------------------------------------------------------
    //  Link icons (16x16)
    // ------------------------------------------------------------------
    const ICONS = {
        linkedin: [
            '.IIIIIIIIIIIIII.',
            'IIIIIIIIIIIIIIII',
            'IIwwIIIIIIIIIIII',
            'IIwwIIIIIIIIIIII',
            'IIIIIIIIIIIIIIII',
            'IIwwIIwwIwwwIIII',
            'IIwwIIwwwwwwwIII',
            'IIwwIIwwwIIwwwII',
            'IIwwIIwwIIIIwwII',
            'IIwwIIwwIIIIwwII',
            'IIwwIIwwIIIIwwII',
            'IIwwIIwwIIIIwwII',
            'IIwwIIwwIIIIwwII',
            'IIIIIIIIIIIIIIII',
            'IIIIIIIIIIIIIIII',
            '.IIIIIIIIIIIIII.'
        ],
        github: [
            '.....kkkkkk.....',
            '...kkkkkkkkkk...',
            '..kkwkkkkkkwkk..',
            '.kkkwwkkkkwwkkk.',
            '.kkkwwwwwwwwkkk.',
            'kkkwwwwwwwwwwkkk',
            'kkkwwkwwwwkwwkkk',
            'kkkwwwwwwwwwwkkk',
            'kkkwwwwwwwwwwkkk',
            'kkkkwwwwwwwwkkkk',
            '.kkkkkwwwwkkkkk.',
            '.kwwkkwwwwkkkkk.',
            '..kkwwwwwwkkkk..',
            '...kkkwwwwkkk...',
            '.....kwwwwk.....',
            '......kkkk......'
        ],
        email: [
            '................',
            '................',
            '................',
            '.kkkkkkkkkkkkkk.',
            '.kLwwwwwwwwwwLk.',
            '.kwLwwwwwwwwLwk.',
            '.kwwLwwwwwwLwwk.',
            '.kwwwLwwwwLwwwk.',
            '.kwwwwLwwLwwwwk.',
            '.kwwwwwLLwwwwwk.',
            '.kwwwwwwwwwwwwk.',
            '.kwwwwwwwwwwwwk.',
            '.kwwwwwwwwwwwwk.',
            '.kkkkkkkkkkkkkk.',
            '................',
            '................'
        ],
        email_open: [
            '.......kk.......',
            '.....kkwwkk.....',
            '...kkwwwwwwkk...',
            '.kkwwkkkkkkwwkk.',
            '.kLwkwwwwwwkwLk.',
            '.kwLkwRRwRRkLwk.',
            '.kwwkwRRRRRkwwk.',
            '.kwwkwwRRRwkwwk.',
            '.kwwLwwwRwwLwwk.',
            '.kwwwLwwwwLwwwk.',
            '.kwwwwLwwLwwwwk.',
            '.kwwwwwLLwwwwwk.',
            '.kwwwwwwwwwwwwk.',
            '.kkkkkkkkkkkkkk.',
            '................',
            '................'
        ],
        // rounded glyph on Instagram's radial gradient (yellow bottom-left to blue top-right)
        instagram: [
            '.UUUUUUUUUUUUUU.',
            'VVVVVVVVVVUUUUUU',
            'VVVwwwwwwwwwwUUU',
            'VVwVVVVVVVVVVwUU',
            'XXwXXXXXXVVwVwVU',
            'XXwXXXwwwwXVVwVV',
            'XXwXXwXXXXwXXwVV',
            'YYwYYwYYXXwXXwVV',
            'YYwYYwYYYYwXXwXV',
            'YYwYYwYYYYwYXwXX',
            'ZZwZZZwwwwYYYwXX',
            'ZZwZZZZZZYYYYwXX',
            'ZZwZZZZZZZZYYwXX',
            'QQQwwwwwwwwwwYYX',
            'QQQQQQQQZZZZYYYX',
            '.QQQQQQQQZZZZYY.'
        ],
        phone: [
            '................',
            '..kkk......kkk..',
            '.kRRRk....kRRRk.',
            '.kRRRRkkkkRRRRk.',
            '.kkRRRRRRRRRRkk.',
            '..kkkkRRRRkkkk..',
            '.....kRRRRk.....',
            '....kRRkkRRk....',
            '...kRRkwwkRRk...',
            '...kRkwkkwkRk...',
            '...kRkwkkwkRk...',
            '...kRRkwwkRRk...',
            '..kRRRRkkRRRRk..',
            '..kRRRRRRRRRRk..',
            '..kkkkkkkkkkkk..',
            '................'
        ]
    };
    const ICON_COLORS = {
        I: '#0a66c2',
        U: '#5851db',
        V: '#833ab4',
        X: '#c13584',
        Y: '#e1306c',
        Z: '#f77737',
        Q: '#ffdc80',
        // the same Instagram colors mixed toward white, for the hover shine
        u: '#b4b1ef',
        v: '#c7a6dd',
        x: '#e3a4c8',
        y: '#f2a2bd',
        z: '#fbc2a5',
        q: '#ffefc6'
    };

    function shift(rows, dx) {
        return rows.map(row => (dx > 0 ? '.'.repeat(dx) + row.slice(0, -dx) : row.slice(-dx) + '.'.repeat(-dx)));
    }

    const ICON_FRAMES = {
        email: n => (n % 6 < 4 ? ICONS.email_open : ICONS.email),
        phone: n => {
            const beat = n % 6;
            return beat === 0 ? shift(ICONS.phone, -1) : beat === 1 ? shift(ICONS.phone, 1) : beat === 2 ? shift(ICONS.phone, -1) : ICONS.phone;
        },
        // a diagonal shine sweeps across the tile, then it rests for a beat
        instagram: n => {
            const k = n % 12;
            if (k < 1 || k > 7) return ICONS.instagram;
            const s0 = (k - 1) * 5 - 1;
            return ICONS.instagram.map((row, y) => row.replace(/[UVXYZQ]/g, (ch, x) => {
                const s = x + y;
                return s === s0 || s === s0 + 1 || s === s0 + 3 ? ch.toLowerCase() : ch;
            }));
        },
        github: n => (n % 8 === 3 ? ICONS.github.map((row, y) => (y === 6 ? row.replace('wwkwwwwkww', 'wwwwwwwwww') : row)) : ICONS.github),
        linkedin: n => (n % 4 < 2 ? ICONS.linkedin : ICONS.linkedin.map(row => row.replace(/I/g, 'b')))
    };

    function iconCanvas(name) {
        const canvas = document.createElement('canvas');
        canvas.width = 16;
        canvas.height = 16;
        canvas.className = 'contact-pixel-icon';
        canvas.setAttribute('aria-hidden', 'true');
        const ctx = canvas.getContext('2d');
        const draw = rows => paint(ctx, rows, 0, 0, ICON_COLORS);
        draw(ICONS[name]);
        const frames = ICON_FRAMES[name];
        const anim = frames ? animate(canvas, n => frames(n)) : null;
        if (anim) {
            // animate() paints with the base palette only; wrap it so brand colors survive.
            // The ticker is shared, so count frames from the hover to start each loop at frame 1.
            let origin = null;
            anim.step = n => {
                if (origin === null) origin = n - 1;
                redraw(canvas, c => paint(c, frames(n - origin), 0, 0, ICON_COLORS));
            };
            const baseStop = anim.stop;
            anim.stop = () => {
                origin = null;
                baseStop();
                redraw(canvas, c => paint(c, ICONS[name], 0, 0, ICON_COLORS));
            };
        }
        return { canvas, anim };
    }

    const PLANE = ['ooo.........', 'owwooo......', '.owwwwooo...', '.oLwwwwwwooo', '..oLLLwwwwwo', '..owwooooo..', '..owo.......', '..oo........'];

    // Email has a row to itself, and in it the paper plane that takes off whenever somebody writes.
    function addPlane(link) {
        const canvas = document.createElement('canvas');
        canvas.width = 84;
        canvas.height = 20;
        canvas.className = 'contact-plane';
        canvas.setAttribute('aria-hidden', 'true');
        const ctx = canvas.getContext('2d');
        const at = k => [Math.round(k * 70), Math.round(11 - Math.sin(k * 5.2) * 6 - k * 5)];
        const draw = k => {
            ctx.clearRect(0, 0, 84, 20);
            ctx.fillStyle = '#8ea1bb';
            for (let i = 0; i * 0.075 < k - 0.06; i += 1) {
                const [x, y] = at(i * 0.075);
                ctx.fillRect(x, y + 5, 2, 1);
            }
            paint(ctx, PLANE, ...at(k), { o: '#566c86', L: '#b9c9d6', w: '#ffffff' });
        };
        let start = 0;
        const fly = now => {
            const k = Math.min(1, (now - start) / 800);
            draw(1 - (1 - k) ** 2);
            if (k < 1) requestAnimationFrame(fly);
            else start = 0;
        };
        const go = () => {
            if (reducedMotion || start) return;
            start = performance.now();
            requestAnimationFrame(fly);
        };
        draw(1);
        link.append(canvas);
        link.addEventListener('pointerenter', go);
        link.addEventListener('focus', go);
    }

    function initIcons() {
        section.querySelectorAll('.contact-link').forEach(link => {
            const name = ['linkedin', 'github', 'email', 'instagram', 'phone'].find(key => link.classList.contains(`contact-link--${key}`));
            const img = link.querySelector('img');
            if (!name || !img) return;
            const { canvas, anim } = iconCanvas(name);
            img.replaceWith(canvas);
            if (name === 'email') addPlane(link);
            if (!anim) return;
            link.addEventListener('pointerenter', () => anim.start());
            link.addEventListener('pointerleave', () => anim.stop());
            link.addEventListener('focus', () => anim.start());
            link.addEventListener('blur', () => anim.stop());
        });
    }

    // ------------------------------------------------------------------
    //  Boston, as you see it from Cambridge: east on the left
    // ------------------------------------------------------------------
    const { u32, mixU32, mixHex, expand, bitmap, pick, hash, noise, clamp } = kit.art;

    // One light for each time of day. sky: from high up to the horizon; deep: the same under a dark
    // page, where a pale morning would look like fog. orb: sun or moon, where it stands, its size and
    // how far it shines. far, block, brick: the city from the back to the front. many: how many
    // windows are lit. rim: the edges of people and robots, on the right and on the left.
    const LOOKS = {
        dawn: {
            sky: ['#9dbfd2', '#b9c9d8', '#d6d2da', '#f0d8cf', '#fde3bd', '#fff1cf'],
            deep: ['#2a4a74', '#53699a', '#8f86ae', '#cf9fae', '#f3b99c', '#ffdfa6'],
            orb: { x: 0.2, up: 26, r: 7, disc: ['#ffb866', '#ffdc8a', '#fffbe6'], glow: '#fff4cf', reach: 0.3, much: 0.8 },
            cloud: ['#b8b3c8', '#dcc2c8', '#f7d6c4', '#fff0d2'], flat: true,
            far: ['#c3bdca', '#cfc7ce'], block: ['#9aa3b5', '#a9b0be', '#bbbfc8'], brick: ['#a3827f', '#ba958a', '#d3ad99'], roof: '#7d8294',
            pane: '#f6e3cc', lit: '#ffe7ab', many: 0.2, tree: ['#5f8380', '#76978c', '#9ab09c'], wall: '#e2d6ca', stone: '#c9bcb6',
            river: ['#8aa3b4', '#aeb3bf', '#dac6c0', '#f7dfbd'], glint: '#fffaf0',
            bank: ['#3b6a63', '#47776c', '#5c8b7a'], path: ['#d3cfc4', '#e6e0d2', '#b4b3ab'], rim: ['#ffe0a8', 0.12, '#ffe0a8', 0.5]
        },
        day: {
            sky: ['#a6d7e3', '#b9e2e8', '#cbeaec', '#dcf1ee', '#eaf5ec', '#f7f5e4'],
            deep: ['#1d4d73', '#2f6f94', '#5a9fba', '#92cad6', '#c8e8e8', '#f0f6e6'],
            orb: { x: 0.78, up: 46, r: 0, glow: '#fffbe8', reach: 0.26, much: 0.62 },
            cloud: ['#c3dbe3', '#d9e9ed', '#ecf5f5', '#fdfefc'],
            far: ['#b3d0d6', '#c1dadd'], block: ['#8bb0be', '#9dbfc9', '#b2ced4'], brick: ['#b5856f', '#cb9c82', '#dfb99c'], roof: '#6b8b93',
            pane: '#e4f2f2', lit: '#e4f2f2', many: 0, tree: ['#3f8571', '#549a83', '#79b79c'], wall: '#dfe7db', stone: '#cdd3c8',
            river: ['#5b9fae', '#78b6c0', '#9fced2', '#cbe6e2'], glint: '#ffffff',
            bank: ['#2c6a5e', '#357466', '#418072'], path: ['#cbd9cc', '#dfe9da', '#adc2b5']
        },
        dusk: {
            sky: ['#6d78b0', '#9885b8', '#c998b6', '#eeae9f', '#fcc790', '#ffe0a6'],
            orb: { x: 0.597, up: 37, r: 9, disc: ['#ff9d52', '#ffd76e', '#fff8d2'], glow: '#fff0b8', reach: 0.34, much: 0.8 },
            cloud: ['#7f73a8', '#b9839f', '#ee9f8e', '#ffd9a2'], flat: true,
            far: ['#b98da8', '#c89bab'], block: ['#77608f', '#876c98', '#9b7ca2'], brick: ['#694662', '#80546a', '#9b6871'], roof: '#4f3f6a',
            pane: '#e9b49a', lit: '#ffdf96', many: 0.4, tree: ['#3b4760', '#4d576a', '#746f77'], wall: '#caa5a6', stone: '#b48f9c',
            river: ['#665a90', '#93769c', '#cb959f', '#f5c19b'], glint: '#ffe7b8',
            bank: ['#2c3b50', '#374a5a', '#4a5d66'], path: ['#85788e', '#9d8e9c', '#6a607f'], lamps: 0.6, rim: ['#ffcf8e', 0.55, '#a9a0d0', 0.2]
        },
        night: {
            sky: ['#070d1e', '#0a1529', '#0f1f3b', '#17304f', '#234362', '#3f5f78'],
            orb: { x: 0.597, up: 45, r: 7, moon: ['#cfc6a6', '#e8e2c8', '#fdfaf0'], glow: '#6f92d8', reach: 0.12, much: 0.4 },
            far: ['#1c3050', '#21385a'], block: ['#152541', '#1a2d4d', '#22385c'], brick: ['#1e2140', '#27294a', '#343456'], roof: '#0f1a33',
            pane: '#243a5e', lit: '#ffd27a', many: 0.46, tree: ['#0a1830', '#10223c', '#1b364e'], wall: '#41557a', stone: '#4a5c82',
            river: ['#0a152c', '#0f1f3b', '#182d4d', '#294663'], glint: '#8fd6e0',
            bank: ['#0a1626', '#0f1f30', '#1a3342'], path: ['#1d2942', '#283753', '#141d34'], lamps: 1, rim: ['#ffc98a', 0.7, '#7f9ad6', 0.5]
        }
    };
    const WHITE = u32('#ffffff');
    const BEAM = u32('#ffcf87');
    const TURN = Math.PI / 4;       // the river repeats after eight pictures
    // the same light, a shade deeper: by day the city must not glare out of a dark page
    const deeper = look => ({ ...JSON.parse(JSON.stringify(look).replace(/#\w{6}/g, hex => mixHex(hex, '#12304e', 0.14))), sky: look.deep, orb: look.orb });

    // People and robots after dark: the lamp on their right puts a warm edge on them, the sky a cool one
    // on the other side. Without it black curls drown in a black river.
    function rim(L, [warm, much, cool, less]) {
        const { w, h, buf } = L;
        const old = buf.slice();
        const open = (x, y) => x < 0 || y < 0 || x >= w || y >= h || !old[y * w + x];
        const [a, b] = [u32(warm), u32(cool)];
        for (let i = 0; i < old.length; i++) {
            if (!old[i]) continue;
            const x = i % w;
            const y = (i - x) / w;
            if (open(x + 1, y)) buf[i] = mixU32(old[i], a, much);
            else if (open(x - 1, y)) buf[i] = mixU32(old[i], b, less);
            else if (open(x, y - 1)) buf[i] = mixU32(old[i], less > much ? b : a, Math.max(much, less) * 0.55);
        }
    }

    function paintBoston({ W, H, time, dark, lampAt }) {
        const { sheet, clear, step, tree } = window.world.box;
        const night = time === 'night';
        const glowing = night || time === 'dusk';
        const C = dark && !glowing ? deeper(LOOKS[time]) : LOOKS[time];
        const wide = W >= 220;
        const base = H - 54;        // the waterline over there
        const bank = H - 30;        // where our side begins
        const MELT = wide ? 20 : 16;
        const X = u => Math.round(u * W);
        const c = Object.fromEntries(['roof', 'pane', 'lit', 'wall', 'stone', 'glint'].map(k => [k, u32(C[k])]));
        const [far, block, brick, leaf, deep, green] = [C.far, C.block, C.brick, C.tree, C.river, C.bank].map(list => list.map(u32));

        // ---- the sky: its top melts into the page ----
        const ramp = expand(C.sky, 4).map(u32);
        const skyAt = (x, y) => pick(ramp, (y / base) * (ramp.length - 1), x, y);
        const sky = sheet(W, base + 4, 0);
        const { orb } = C;
        const small = !wide && orb.r;       // on a phone it stands over the middle, clear of what I say
        let ox = X(small ? 0.48 : orb.x);
        const oy = base - (small ? 31 : orb.up);
        const gap = Math.round(W * (wide ? 0.33 : 0.78));       // the lamps, so far apart that none hides a landmark
        const lamps = [];
        for (let x = lampAt % gap - gap; x < W + 20; x += gap) lamps.push(x);
        if (!orb.moon) lamps.forEach(x => { if (Math.abs(x - ox) < orb.r + 5) ox = x - orb.r - 6; });
        const glow = u32(orb.glow);
        // from light paper into the night, or from a dark page into the day, it passes through a colour in between
        const veil = dark !== night ? u32(night ? '#7d8ac6' : glowing ? '#24506e' : '#17395a') : 0;
        for (let y = 0; y < base + 4; y++) {
            for (let x = 0; x < W; x++) {
                const a = step((y + 1) / MELT, x, y, 8);
                if (!a) continue;
                let col = skyAt(x, y);
                if (veil) col = mixU32(col, veil, step(1 - y / (MELT * 1.7), x, y, 8) * 0.9);
                const d = Math.hypot(x - ox, (y - oy) * 1.25) / (orb.reach * Math.max(W, 200));
                if (d < 1) col = mixU32(col, glow, step((1 - d) ** 2 * orb.much * (veil ? Math.min(1, y / MELT / 2) : 1), x, y, 12));
                sky.dot(x, y, clear(col, a));
            }
        }
        const face = (orb.disc || orb.moon || []).map(u32);
        for (let y = -orb.r; y <= orb.r; y++) {
            for (let x = -orb.r; x <= orb.r; x++) {
                const d = Math.hypot(x + 0.5, y + 0.5) / orb.r;
                if (!(d < 1) || (orb.moon && Math.hypot(x + 0.5 + orb.r * 0.55, y + 0.5 - orb.r * 0.2) < orb.r * 0.92)) continue;
                sky.dot(ox + x, oy + y, orb.moon ? pick(face, (1.15 - d) * 2.4, x + 40, y + 40) : face[d > 0.87 ? 0 : d > 0.66 ? 1 : 2]);
            }
        }
        const puffs = (C.cloud || []).map(u32);
        if (puffs.length && !C.flat) {
            // round heaps on a flat foot, lit from the upper right, as on the landing page
            (wide ? [[0.06, 24, 34], [0.3, 14, 46], [0.49, 26, 26], [0.87, 20, 44]] : [[0, 27, 28], [0.62, 20, 36]]).forEach(([u, top, w], n) => {
                const h = Math.round(w * 0.42);
                const balls = Array.from({ length: 5 }, (_, i) => {
                    const k = (i + 0.5) / 5;
                    const r = h * (0.2 + 0.32 * Math.sin(k * Math.PI) ** 1.5 * (0.75 + hash(i, n, 5) * 0.4));
                    return [w * (0.1 + 0.8 * k), h - r * 1.02, r];
                });
                for (let y = 0; y < h - 1; y++) {
                    for (let x = 0; x < w; x++) {
                        let near = 1;
                        let v = -1;
                        balls.forEach(([bx, by, r]) => {
                            const d = Math.hypot(x + 0.5 - bx, y + 0.5 - by) / r;
                            if (d >= near) return;
                            near = d;
                            v = 1.7 + (x + 0.5 - bx) / r * 0.8 - (y + 0.5 - by) / r * 1.3;
                        });
                        if (near < 1) sky.dot(X(u) + x, top + y, puffs[clamp(Math.round(v + (noise(x * 0.4, y * 0.4, 21) - 0.5) * 0.6 - (y > h - 4 ? 1 : 0)), 0, 3)]);
                    }
                }
            });
        } else if (puffs.length) {
            // long flat banks, three thin lenses each, brighter below where the sun is
            (wide
                ? [[0.02, 22, 74, 3], [0.16, 32, 96, 4], [0.4, 17, 70, 3], [0.5, 40, 110, 4], [0.7, 26, 92, 4], [0.86, 38, 80, 3], [0.33, 47, 60, 2]]
                : [[-0.1, 24, 50, 3], [0.35, 32, 66, 4], [0.66, 20, 44, 3], [0.1, 41, 44, 2]]
            ).forEach(([u, top, w, h], n) => [1, 0.7, 0.5].forEach((part, i) => {
                const long = Math.round(w * part);
                const from = Math.round(u * W + (w - long) * hash(n, i, 43));
                const mid = top + (i - 1) * 3;
                for (let x = 0; x < long; x++) {
                    const k = Math.sin(x / (long - 1) * Math.PI);
                    const half = Math.round((h - i * 0.6) * 0.5 * k ** 0.5 * (0.5 + noise(x / 11, n + i * 7, 41) * 0.8));
                    for (let j = -half; j <= half; j++) {
                        const a = step(k * 2.4, x, mid + j, 4) * 0.85;
                        if (a) sky.dot(from + x, mid + j, mixU32(skyAt(from + x, mid + j), pick(puffs, 1.3 + (mid / base) * 1.1 + (j / h) * 1.6, x, mid + j), a));
                    }
                }
            }));
        }
        const stars = night ? Array.from({ length: Math.round(W / 5) }, (_, i) => ({
            x: Math.floor(hash(i, 2, 90) * W), y: 6 + Math.floor(hash(i, 1, 90) ** 1.2 * (base - 30)), b: hash(i, 3, 90)
        })).filter(star => Math.hypot(star.x - ox, star.y - oy) > orb.r + 2) : [];        // none inside the crescent

        // ---- the city ----
        const city = sheet(W, base, 0);
        const { dot, box, line } = city;
        const lights = [];          // [x, y, colour, how strong]: they show in the river
        const lamp = (x, y, col = c.lit, much = 0.5) => {
            dot(x, y, col);
            lights.push([x, y, col, much]);
        };
        const glass = (x, y, tone, dim) => {
            if (hash(x, y, 9) < C.many) lamp(x, y);
            else dot(x, y, mixU32(tone, c.pane, dim));
        };
        // a plain tower: a light top, a side in the shade, rows of windows
        const tower = (x, w, h, tone, rows = 3) => {
            box(x, base - h, w, h, tone);
            box(x, base - h, w, 1, mixU32(tone, c.pane, 0.3));
            box(x + w - 1, base - h, 1, h, mixU32(tone, c.roof, 0.35));
            for (let y = base - h + 2; y < base - 2; y += rows) for (let i = x + 1; i < x + w - 1; i += 2) glass(i, y, tone, C.many ? 0.28 : 0.5);
        };
        const at = wide
            ? { bridge: X(0.19), dome: X(0.255), shell: X(0.395), old: X(0.485), hancock: X(0.525), crown: X(0.632), pru: X(0.665), dalton: X(0.712), citgo: X(0.845), stack: X(0.935) }
            : { bridge: X(0.1), hancock: X(0.22), crown: X(0.6), pru: X(0.68), citgo: W - 10 };
        const up = n => (wide ? n : Math.round(n * 0.82));

        // far away, and the middle-sized ones around the tall two
        for (let x = 0, i = 0; x < W; i++) {
            const w = 5 + Math.floor(hash(i, 1, 71) * 9);
            const h = 7 + Math.floor(hash(i, 2, 71) * 9);
            box(x, base - h, w, h, far[i % 2]);
            if (hash(i, 3, 71) > 0.7) box(x + (w >> 1), base - h - 3, 1, 3, far[i % 2]);
            x += w;
        }
        (wide
            ? [[0.3, 8, 13, 0], [0.33, 10, 16, 1], [0.44, 9, 17, 0], [0.462, 8, 22, 2], [0.505, 9, 25, 1], [0.555, 10, 19, 0], [0.582, 9, 24, 2], [0.607, 10, 17, 1], [0.69, 9, 23, 0], [0.735, 10, 20, 2], [0.76, 11, 15, 1], [0.79, 8, 13, 0]]
            : [[0.14, 8, 13, 0], [0.33, 8, 16, 2], [0.4, 9, 12, 1], [0.52, 8, 14, 1], [0.8, 8, 17, 2]]
        ).forEach(([u, w, h, tone]) => tower(X(u), w, h, block[tone]));
        // brick houses along the river
        for (let x = at.bridge + 4, i = 0; x < W; i++) {
            const w = 6 + Math.floor(hash(i, 1, 72) * 4);
            const h = 8 + Math.floor(hash(i, 2, 72) * 5);
            const tone = brick[Math.floor(hash(i, 3, 72) * 3)];
            box(x, base - h, w, h, tone);
            box(x + 1, base - h - 2, w - 1, 1, c.roof);
            box(x, base - h - 1, w, 1, c.roof);
            if (hash(i, 4, 72) > 0.4) box(x + 1, base - h - 4, 1, 2, mixU32(tone, c.roof, 0.4));
            box(x + w - 1, base - h, 1, h, mixU32(tone, c.roof, 0.4));
            for (let y = base - h + 2; y < base - 3; y += 3) for (let k = x + 1; k < x + w - 1; k += 2) glass(k, y, tone, night ? 0.2 : 0.55);
            x += w;
        }

        // the State House and its gold dome
        if (at.dome) {
            const x = at.dome;
            box(x - 8, base - 12, 17, 12, brick[2]);
            box(x - 4, base - 14, 9, 8, u32(night ? '#5a6488' : '#fbf6ea'));
            for (let k = -3; k <= 3; k += 2) box(x + k, base - 12, 1, 6, mixU32(brick[1], c.roof, 0.3));
            const gold = (night ? ['#8a6a35', '#c79a48', '#f0cd7a'] : ['#c98a2b', '#f0b840', '#ffe9a0']).map(u32);
            [1, 3, 4, 4, 5].forEach((half, y) => { for (let i = -half; i <= half; i++) dot(x + i, base - 19 + y, pick(gold, 1.4 + i / 3.2 - y * 0.2, x + i, y)); });
            box(x, base - 22, 1, 3, gold[1]);
        }
        // the old Hancock with its weather light: steady blue means a clear view
        if (at.old) {
            tower(at.old, 11, 22, block[1]);
            [[1, 25, 3], [2, 27, 2], [3, 29, 2], [4, 31, 2]].forEach(([k, h, n], i) => box(at.old + k, base - h, 11 - k * 2, n, block[(i + 1) % 2]));
            box(at.old + 5, base - 34, 1, 3, u32(glowing ? '#7fd0ff' : '#f0b840'));
            if (glowing) lights.push([at.old + 5, base - 33, u32('#7fd0ff'), 1]);
        }
        // 200 Clarendon, a sheet of glass that shows the sky
        const tall = up(47);
        for (let y = 0; y < tall; y++) {
            for (let i = 0; i < 11; i++) {
                const side = i > 7;
                let col = mixU32(skyAt(at.hancock + i, Math.round(y / tall * base * 0.92) + (side ? 6 : 0)), u32(night ? '#2c5f8c' : time === 'day' ? '#4f93ad' : '#5b5f93'), side ? 0.62 : night ? 0.42 : 0.3);
                if (y % 4 === 3) col = mixU32(col, c.roof, 0.12);
                if (i === 7) col = mixU32(col, c.roof, 0.5);
                if (!i) col = mixU32(col, WHITE, night ? 0.25 : 0.6);
                dot(at.hancock + i, base - tall + y, col);
                if (night && i && !side && i % 2 && y > 3 && y % 4 === 0 && hash(i, y, 44) > 0.72) lamp(at.hancock + i, base - tall + y);
            }
        }
        // the Prudential Tower between its neighbours
        tower(at.crown, 10, up(29), block[2]);
        for (let k = 0; k < 4; k++) for (let i = k; i < 10 - k; i++) if ((i + k) % 2 === 0 || k === 3) dot(at.crown + i, base - up(29) - 1 - k, mixU32(block[2], c.pane, 0.45));
        if (at.dalton) {
            tower(at.dalton, 8, 37, mixU32(block[0], skyAt(0, 20), 0.35), 4);
            box(at.dalton + 1, base - 38, 6, 1, block[1]);
        }
        const pru = base - up(42);
        const slab = mixU32(block[1], u32(night ? '#2c4166' : '#d9d2c2'), 0.35);
        box(at.pru, pru, 14, up(42), slab);
        box(at.pru + 12, pru, 2, up(42), mixU32(slab, c.roof, 0.4));
        for (let y = pru + 6; y < base - 3; y += 3) {
            for (let i = at.pru + 1; i < at.pru + 12; i += 2) {
                if (hash(i, y, 9) < C.many * 1.25) lamp(i, y);
                else dot(i, y, mixU32(slab, night ? c.pane : c.roof, night ? 0.5 : 0.42));
            }
        }
        box(at.pru, pru, 14, 1, mixU32(slab, WHITE, night ? 0.2 : 0.5));
        box(at.pru + 1, pru + 2, 11, 2, u32(glowing ? '#f4f0dc' : '#7a8f97'));
        for (let i = 0; i < 11; i += 2) dot(at.pru + 1 + i, pru + 3, slab);
        box(at.pru + 4, pru - 2, 6, 2, mixU32(slab, c.roof, 0.3));
        box(at.pru + 7, pru - 11, 1, 9, mixU32(slab, c.roof, 0.5));

        // Kenmore Square, with the sign you steer home by
        {
            const x = at.citgo;
            const paper = u32(time === 'day' ? '#fdfaf0' : '#fff3dc');
            const red = (time === 'day' ? ['#d8433f', '#ea6a4e', '#f08a62'] : ['#e23b3b', '#ff6a4a', '#ff8f5a']).map(u32);
            tower(x - 8, 18, 9, brick[1]);
            for (const k of [-5, 6]) box(x + k, base - 12, 1, 3, c.roof);
            box(x - 7, base - 27, 16, 16, u32(night ? '#16213e' : '#5a6b7c'));
            box(x - 6, base - 26, 14, 14, paper);
            for (let k = 0; k < 8; k++) for (let i = -Math.round(k * 0.72); i <= Math.round(k * 0.72); i++) dot(x + 1 + i, base - 25 + k, red[Math.sign(i) + 1]);
            for (let i = 0; i < 12; i++) box(x - 5 + i, base - (i % 3 === 1 ? 14 : 15), 1, i % 3 === 1 ? 1 : 2, u32('#2f4bab'));
            if (time !== 'day') for (let i = -6; i < 8; i += 2) lights.push([x + i, base - 14, red[i % 4 ? 1 : 0], 1]);
        }
        // boxes stacked a little out of line: where BU does its computing
        if (at.stack) [0, 2, -1, 1, -2, 1, 0].forEach((d, k) => {
            const x = at.stack + d;
            const y = base - 5 - k * 5;
            const tone = mixU32(brick[k % 2 ? 2 : 1], block[1], 0.35);
            box(x, y, 14, 5, tone);
            box(x, y, 14, 1, mixU32(tone, WHITE, night ? 0.15 : 0.45));
            box(x + 13, y, 1, 5, mixU32(tone, c.roof, 0.4));
            for (let i = 1; i < 13; i++) {
                if (i % 3 === 0) continue;
                if (night && hash(i, k, 81) < 0.5) lamp(x + i, y + 2);
                else dot(x + i, y + 2, mixU32(tone, night ? c.pane : c.roof, 0.5));
            }
        });

        // the Longfellow Bridge and its salt and pepper towers
        const deck = base - 8;
        const shade = mixU32(c.stone, c.roof, 0.45);
        const pale = mixU32(c.stone, WHITE, night ? 0.13 : 0.42);
        const SPAN = 15;
        box(0, deck, at.bridge + 6, 1, pale);
        box(0, deck + 1, at.bridge + 6, 1, c.stone);
        for (let x = at.bridge - 2; x > -SPAN; x -= SPAN) {
            box(x - 1, deck + 2, 2, base - deck - 2, c.stone);
            box(x + 1, deck + 2, 1, base - deck - 2, shade);
            for (let i = 2; i < SPAN - 1; i++) {
                box(x - i, deck + 2, 1, 1, shade);
                dot(x - i, deck + 2 + Math.round(((i - SPAN / 2) / (SPAN / 2)) ** 2 * 4.2), shade);
            }
        }
        const shakers = (wide ? [2, 3] : [0]).flatMap(n => [-3, 2].map(d => at.bridge - 2 - SPAN * n + d));
        shakers.forEach(x => {
            box(x - 1, deck - 8, 3, 9, c.stone);
            box(x + 2, deck - 8, 1, 9, shade);
            box(x - 2, deck - 9, 6, 1, pale);
            box(x - 1, deck - 11, 4, 2, shade);
            box(x, deck - 12, 2, 1, shade);
            dot(x, deck - 6, glowing ? c.lit : shade);
        });

        // the Esplanade: trees, and the Hatch Shell
        for (let x = at.bridge + 8, i = 0; x < W; i++) {
            const r = 2 + Math.floor(hash(i, 1, 77) * 2.6);
            if (!at.shell || Math.abs(x - at.shell) > 9) tree(city, x, base - 2, r, leaf);
            x += r * 2 + 1 + Math.floor(hash(i, 2, 77) ** 2 * 12);
        }
        if (at.shell) for (let y = 0; y < 7; y++) for (let i = -7; i <= 7; i++) {
            const ring = Math.hypot(i, 6 - y);
            if (ring < 7.2) dot(at.shell + i, base - 8 + y, ring > 5.6 ? u32(night ? '#6d7fa6' : '#f4f1e4') : pick([brick[0], brick[1], glowing ? c.lit : brick[2]], ring / 2.6, i, y));
        }
        line(at.bridge + 5, base - 2, W, base - 2, c.wall);
        line(at.bridge + 5, base - 1, W, base - 1, mixU32(c.wall, c.roof, 0.4));

        // ---- the river: all of that upside down, broken up by the waves ----
        const rows = bank - base + 3;
        const frames = [];
        const shine = face[face.length - 1];
        const mirror = (x, y) => city.L.buf[y * W + clamp(x, 0, W - 1)] || sky.L.buf[y * W + clamp(x, 0, W - 1)];
        const water = f => (frames[f] ||= (() => {
            const L = bitmap(W, rows);
            const sway = y => Math.round(Math.sin(y * 1.1 + f * TURN) * (0.5 + y / rows * 1.3));
            for (let y = 0; y < rows; y++) {
                const k = y / (rows - 1);
                const from = Math.max(MELT, base - 1 - Math.round(y * 1.75));
                const path = orb.r * 0.6 + y * 0.2;     // half of what the sun or the moon lays on the water
                for (let x = 0; x < W; x++) {
                    // long low waves; one that catches the light hides what is mirrored in it
                    const wave = Math.sin(x * (0.34 - k * 0.2) + y * 2.3 + f * TURN) + Math.sin(x * 0.11 - y * 1.7 - f * TURN) + (noise(x / 6, y * 1.4, 44) - 0.5) * 2.2;
                    let col = pick(deep, 2.7 - k * 2.5 + wave * 0.35, x, y);
                    const seen = 0.5 - k * 0.3 - Math.max(0, wave - 0.6) * 0.3;
                    if (seen > 0) col = mixU32(col, mirror(x + sway(y), from), step(seen, x, y, 5));
                    if (wave > (night ? 2.05 : 1.95)) col = mixU32(col, c.glint, night ? 0.35 : 0.6);
                    const aside = Math.abs(x - ox - sway(y)) / path;
                    if (shine && aside < 1 && wave > aside * 1.5 - 0.7) col = mixU32(col, shine, (night ? 0.66 : 0.85) - k * 0.3);
                    if (!y) col = mixU32(col, c.roof, 0.45);        // the shadow under the wall
                    L.set(x, y, col);
                }
            }
            // every light draws a broken streak towards us
            lights.forEach(([x, y, col, much]) => {
                const top = (base - y) / 1.75;
                const long = 5 + much * 10;
                for (let r = Math.max(1, Math.round(top - 2)); r < Math.min(rows, top + long); r++) {
                    const a = much * (1 - Math.max(0, r - top) / long);
                    const i = r * W + x + sway(r);
                    if (hash(x, r, 60 + (f >> 1)) < a * 0.9 && x + sway(r) >= 0 && x + sway(r) < W) L.buf[i] = mixU32(L.buf[i], col, 0.35 + a * 0.4);
                }
            });
            return L.done();
        })());

        // ---- our side: grass, the path, and grass again that crumbles into the footer ----
        const near = sheet(W, H, 0);
        const [stone, light, pebble] = C.path.map(u32);
        const PATH = bank + 7;
        const EDGE = H - 7;
        for (let x = 0; x < W; x++) {
            const top = bank + Math.round((noise((x + 60) / 38, 0, 7) - 0.5) * 3);
            for (let y = top; y < PATH; y++) near.dot(x, y, pick(green, (y === top ? 1.9 : 1.1 - (y - top) * 0.12) + (noise(x * 0.13, y * 0.5, 5) - 0.5) * 0.9, x, y));
            if (hash(x, 3, 71) > 0.55) near.dot(x, top - 1, green[hash(x, 4, 71) > 0.5 ? 2 : 1]);
            if (hash(x, 5, 71) > 0.88) near.dot(x, top - 2, green[2]);
            for (let y = PATH; y < EDGE; y++) {
                const k = (y - PATH) / (EDGE - PATH);
                near.dot(x, y, y === PATH || (y > PATH + 1 && hash(x, y, 16) > 0.986) ? pebble : pick([light, stone], k * 1.15 + (noise(x * 0.05, y * 0.7, 15) - 0.5) * 0.9, x, y));
            }
            for (let y = EDGE; y < H; y++) {
                const a = step(1 - (y - EDGE - 1) / (H - EDGE), x, y, 6);
                if (a) near.dot(x, y, clear(pick(green, (y === EDGE ? 1.6 : 0.8) + (noise(x * 0.15, y * 0.4, 6) - 0.5), x, y), a));
            }
            if (hash(x, 6, 71) > 0.5) near.dot(x, EDGE - 1, green[hash(x, 7, 71) > 0.5 ? 2 : 1]);
            if (hash(x, 8, 71) > 0.86) near.dot(x, EDGE - 2, green[1]);
        }
        lampposts(near, { C, W, PATH, EDGE, lamps, clear, step });

        return { W, H, time, dark, base, bank, foot: H - 11, sky: sky.L.done(), city: city.L.done(), near: near.L.done(), water, stars, look: C, wide, mast: [at.pru + 7, pru - 12] };
    }

    // ---- the lamps along the path; after dark each one lights a round piece of it ----
    const LANTERN = ['...oo...', '..oooo..', '.oyyyyo.', 'oyywwyyo', 'oyywwyyo', '.oyyyyo.', '..oyyo..', '..oooo..', '...oo...'];
    function lampposts(s, { C, W, PATH, EDGE, lamps, clear, step }) {
        const on = C.lamps || 0;
        const iron = u32(on ? '#131b30' : '#24454a');
        const edge = u32(on ? '#54628a' : '#4c7a78');
        const colors = { o: iron, y: u32(on ? '#ffc96f' : '#e9efe2'), w: u32(on ? '#fff4cf' : '#ffffff') };
        const foot = PATH + 3;
        const top = foot - 60;
        for (const x of lamps) {
            if (on) {
                for (let y = top - 14; y < EDGE + 1; y++) {
                    for (let i = -52; i <= 52; i++) {
                        const px = x + i;
                        if (px < 0 || px >= W) continue;
                        const air = 1 - Math.hypot(i, y - top - 4) / 19;
                        const floor = y >= PATH ? 1 - Math.hypot(i / 52, (y - foot - 4) / 11) : 0;
                        const a = step(Math.max(air > 0 ? air ** 1.6 * 0.62 : 0, floor > 0 ? floor ** 0.75 * 0.74 : 0) * on, px, y, 10);
                        if (!a) continue;
                        const under = s.L.buf[y * W + px];
                        s.dot(px, y, under >>> 24 === 255 ? mixU32(under, BEAM, a * 0.8) : under ? under : clear(BEAM, a));
                    }
                }
            }
            s.box(x, top + 8, 1, foot - top - 8, iron);
            s.box(x + 1, top + 8, 1, foot - top - 8, edge);
            s.box(x - 1, foot - 4, 4, 4, iron);
            s.box(x - 2, foot - 1, 6, 1, iron);
            s.box(x - 1, top + 11, 4, 1, iron);
            s.art(LANTERN, x - 3, top - 1, colors);
        }
    }

    // ------------------------------------------------------------------
    //  Who stands there. Closer than on the road, so there is room for a face.
    // ------------------------------------------------------------------
    const pictures = new Map();         // every pose is painted once
    const pose = (key, w, h, make) => {
        let c = pictures.get(key);
        if (!c) {
            const L = bitmap(w, h);
            const put = (rows, x0, y0, colors, lift) => rows.forEach((row, y) => {
                for (let x = 0; x < row.length; x++) if (row[x] !== '.') L.set(x0 + x, y0 + y - (lift ? lift(x) : 0), u32(colors[row[x]]));
            });
            make(put, L);
            c = L.done();
            pictures.set(key, c);
        }
        return c;
    };

    // ---- me: curls, shades, a red hoodie ----
    const ME = {
        colors: { k: '#17120f', M: '#5e4c3b', S: '#c08050', m: '#a5683f', h: '#e0a06a', x: '#0a0a10', w: '#f4f4f4', R: '#d8433f', r: '#a22c3a', Q: '#f0685a', n: '#2f4173', N: '#232f58', L: '#94b0c2' },
        night: { k: '#1d1a26', M: '#6b5a58', S: '#b0774f', m: '#8d5a44', h: '#d0966a', x: '#0a0a14', w: '#dfe6f2', R: '#c23b42', r: '#84283f', Q: '#dc5b55', n: '#33467a', N: '#26335f', L: '#7f97bd' },
        // to you, and down to the robot
        front: [
            '......kkkkkkk.....', '....kkkMkkkkMkk...', '...kkMkkkkMkkkkk..', '..kkkkkkMkkkkkMkk.', '..kMkkkkkkkkMkkkk.', '.kkkkMkkkkkkkkkkMk',
            '.kkMkkhhSSSSSkkkkk', '.kkkkhhSSSSSSSkMkk', '..kkxxxxxxxxxxxkk.', '..kkxwxxxSxwxxxSk.', '...SxxxxSSxxxxSS..', '...SSxxhhSSxxSSm..',
            '....SSSmhmSSSSk...', '....kkSkkkkSkkk...', '....kkkwwwwkkkk...', '.....kkkkkkkkk....'
        ],
        side: [
            '.......kkkkkkk....', '.....kkMkkkkMkkk..', '...kkkkkkMkkkkkkk.', '..kkMkkkkkkkMkkMk.', '..kkkkMkkkkkkkkkkk', '.kkMkkkkkMkkkkMkkk',
            '.kkkhhSSSSkkkkkkkk', '.kkhhSSSSSSkkkMkkk', '.kxxxxxxxxxxkkkkk.', '..xwxxxSxwxxxSSkk.', '..xxxxSSxxxxSSSk..', '..hhxxhSSxxSSmSk..',
            '..hhmSSSSSSSSkk...', '...kkkkkSSkkkkk...', '...kkwwwkkkkkk....', '....kkkkkkkkk.....'
        ],
        body: [
            '.....rrkkkkkrr....', '...RRRrrkkkrrRRR..', '..QRRRRwrrrwRRRRr.', '.QRRRRRwRRRwRRRRRr', '.QRrRRRRRRRRRRrRRr', '.QRrRRRRRRRRRRrRRr',
            '.QRrRRrrrrrrRRrRRr', '..QRRrRRRRRRrRRRr.', '...rrRRRRRRRRRrr..', '....rRRRRRRRRRr...', '....rrrrrrrrrrr...'
        ],
        // the same while the arm on the right is up
        half: [
            '.....rrkkkkkrr....', '...RRRrrkkkrrRRR..', '..QRRRRwrrrwRRRR..', '.QRRRRRwRRRwRRRr..', '.QRrRRRRRRRRRRRr..', '.QRrRRRRRRRRRRRr..',
            '.QRrRRrrrrrrRRRr..', '..QRRrRRRRRRrRr...', '...rrRRRRRRRRRr...', '....rRRRRRRRRRr...', '....rrrrrrrrrrr...'
        ],
        legs: [
            '....nnnnnnnnnnN...', '....nnnnnnnnnnN...', '....nnnnnNnnnnN...', '....nnnnN.nnnnN...', '....nnnnN.nnnnN...', '....nnnnN.nnnnN...',
            '....wwwwL.wwwwL...', '...wwwwwL.wwwwwL..', '...LLLLLL.LLLLLL..'
        ],
        arms: [
            ['....S.S..', '....SSSS.', '....hSSm.', '.....SSm.', '....rRRr.', '....QRRr.', '....QRRr.', '...QRRr..', '...QRRr..', '..QRRr...', '.QRRRr...', 'RRRRr....', 'RRRr.....', 'RRr......'],
            ['......S.S', '.....SSSS', '.....hSSm', '.....SSm.', '....rRRr.', '....QRRr.', '...QRRr..', '...QRRr..', '..QRRr...', '..QRRr...', '.QRRRr...', 'RRRRr....', 'RRRr.....', 'RRr......']
        ]
    };
    // 24 by 37, feet at the bottom
    const drawMe = (time, head, arm) => pose(`me ${time} ${head} ${arm}`, 24, 37, (put, L) => {
        const colors = time === 'night' ? ME.night : ME.colors;
        put(ME.legs, 1, 28, colors);
        put(arm < 0 ? ME.body : ME.half, 1, 17, colors);
        if (arm >= 0) put(ME.arms[arm], 14, 7, colors);
        put(ME[head], 1, 1, colors);
        if (LOOKS[time].rim) rim(L, LOOKS[time].rim);
    });

    // ---- the robot, as large as in the guided tour ----
    const BOT = {
        light: { o: '#163a34', D: '#3e5a66', G: '#5f7c88', L: '#8fa9b2', w: '#e9fffb', k: '#1e2c34', c: '#73eff7', y: '#ffb84a', a: '#ef7d57' },
        dark: { o: '#33446a', D: '#5a6c97', G: '#7488b3', L: '#a3b6da', w: '#eafcff', k: '#111b30', c: '#73eff7', y: '#ffd26b', a: '#ef7d57' },
        tip: ['yy', 'yy'],
        head: ['.........o........', '...oooooooooooo...', '..oLLLLLLLLLLLwo..', '..oLkkkkkkkkkkLo..', '..oLkkkkkkkkkkLo..', '..oLkkkkkkkkkkLo..', '..oGkkkkkkkkkkGo..', '..oGkkkkkkkkkkGo..', '..oGGGGGGGGGGGGo..', '...oooooooooooo...'],
        base: ['......oDGGDo......', '..ooooGGGGLLoooo..', '.oDDDGGGGGGLLLwwo.', 'okkkkkkkkkkkkkkkko', 'okkkkkkkkkkkkkkkko', 'okkkkkkkkkkkkkkkko', '.oooooooooooooooo.']
    };
    // Its picture is 34 by 34 with the tracks in the middle at the bottom. up: how far the front of the head is
    // lifted; eyes: open, shut or happy; look: where they go; arm: its angle, or -1 when it is folded away.
    const drawBot = (time, { up = 0, eyes = 'open', look = [0, 0], roll = 0, nod = 0, arm = -1, wag = 0, lit = 0 }) => pose(`bot ${time} ${up} ${eyes} ${look} ${roll} ${nod} ${arm} ${wag} ${lit}`, 34, 34, (put, L) => {
        const colors = BOT[time === 'night' ? 'dark' : 'light'];
        const x0 = 8;
        const y0 = 27;
        const lift = x => Math.round(up * (x - 4) / 12);
        put(BOT.base, x0, y0, colors);
        // plates that shift along as the tracks roll
        for (let i = 0; i < 16; i++) if ((i + roll) % 3 !== 2) for (const y of [4, 5]) L.set(x0 + 1 + i, y0 + y, u32(colors.D));
        const top = y0 - 10 + nod;
        put(BOT.head, x0, top, colors, lift);
        put(BOT.tip, x0 + 8 + wag, top - 2, { y: lit ? '#fff6d8' : colors.y }, () => lift(9));
        const c = u32(colors.c);
        const on = (x, y, w, h, mid) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) L.set(x0 + 4 + x + i, top + 3 + y + j - lift(4 + mid), c); };
        if (eyes === 'happy') [1, 6].forEach(x => [[0, 2], [1, 1], [2, 2]].forEach(([dx, y]) => on(x + dx, y, 1, 1, x + 1)));
        else [2, 6].forEach(x => on(x + look[0], eyes === 'shut' ? 2 : 1 + look[1], 2, eyes === 'shut' ? 1 : 2, x + 1));
        if (eyes === 'happy') on(4, 4, 2, 1, 5);
        if (arm >= 0) {
            const a = arm * Math.PI / 180;
            const spot = i => [x0 + 14 + Math.round(Math.cos(a) * i), y0 + 1 - Math.round(Math.sin(a) * i)];
            const block = ([x, y], n, col) => { for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) L.set(x + i, y + j, u32(col)); };
            for (let i = 0; i <= 8; i++) block(spot(i).map(v => v - 1), 3, colors.o);
            block(spot(9).map(v => v - 1), 4, colors.o);
            for (let i = 0; i <= 8; i++) block(spot(i), 1, i === 4 ? colors.w : colors.L);
            block(spot(9), 2, colors.a);
        }
        if (LOOKS[time].rim) rim(L, LOOKS[time].rim);
    });

    // ---- what it may bring: the seven things from the hobby bench, a size larger than on the road (world.js) ----
    const GIFTS = {
        tennis: ['the tennis ball', { o: '#3f5a1e', d: '#86ad2f', l: '#c3e045', h: '#ecf79a', w: '#ffffff' },
            ['...oooo...', '.oohhhwoo.', '.ohhhhwlo.', 'ohhhhwlllo', 'ohhhwllllo', 'ollwwllldo', 'owwllllldo', '.ollllddo.', '.oolldddo.', '...oooo...']],
        climbing: ['the climbing hold', { o: '#3b1840', d: '#8a3f8f', p: '#b14fb4', h: '#f3b4e4', l: '#d678cc', k: '#1a1c2c' },
            ['..oooooo...', '.ohhllppoo.', 'ohllddddppo', 'olpdddddppo', 'olppddddppo', '.opppppppdo', '.oppkkppddo', '..opkkpddo.', '..oddddddo.', '...ooooo...']],
        gaming: ['the controller', { o: '#1a1c2c', G: '#6b7da6', L: '#9fb0cf', w: '#f4f4f4', r: '#e0433f', y: '#ffcd75', g: '#38b764', s: '#41a6f6', D: '#4b5a80' },
            ['..ooo...ooo..', '.oLLLoooLLLo.', 'oLLwLLLLLyLLo', 'oGwwwGGGsGrGo', 'oGGwGGGGGgGGo', 'oGGGGoooGGGGo', 'oDGGo...oGGDo', '.oDo.....oDo.']],
        game: ['the game cartridge', { o: '#141b3c', b: '#3b6fd6', l: '#8fd6fb', n: '#2f4bab', w: '#fff3cc', q: '#5d275d' },
            ['oooooooooo', 'ollllllllo', 'obnbnbnbbo', 'obwwqqwwbo', 'obwwwqwwbo', 'obwwqwwwbo', 'obwwwwwwbo', 'obwwqwwwbo', 'obbbbbbbbo', '.onnnnnno.', '.oooooooo.']],
        making: ['the gear', { o: '#5a3a10', d: '#c0812a', y: '#f2b83c', h: '#ffe88a' },
            ['.....oo.....', '..ooohhooo..', '.ohhohhoyyo.', '.ohhhhyyyyo.', '.oohhyyyyoo.', 'ohhyyooyyyyo', 'ohyyyooyyddo', '.ooyyyyydoo.', '.oyyyyddddo.', '.oyyoddoddo.', '..oooddooo..', '.....oo.....']],
        agents: ['the kart', { o: '#1a1c2c', r: '#df423f', d: '#a02a3e', h: '#ffa27c', w: '#f4f4f4', c: '#73eff7', G: '#8fa3b8' },
            ['....oooo.....', '...owwwwo....', '...owccco.oo.', '...oowwoooro.', 'ooohhoohrrdo.', 'ohhrrrrrrrddo', 'ooorrrrrddooo', 'oGGoddddoGGo.', 'oGGo....oGGo.', '.oo......oo..']],
        soccer: ['the soccer ball', { o: '#1a1c2c', k: '#262b44', w: '#f4f4f4', L: '#b9c9d6' },
            ['...oooo...', '.oowkkwoo.', '.owwkkwwo.', 'owwwwwwwwo', 'okkwwwwkko', 'okkwkkwkko', 'owwwkkwwLo', '.owwwwwLo.', '.ookLLkoo.', '...oooo...']]
    };
    // turn: quarter turns while it flies
    const quarter = rows => Array.from(rows[0], (_, x) => rows.map(row => row[x]).reverse().join(''));
    const drawGift = (id, turn = 0) => {
        let rows = GIFTS[id][2];
        for (let i = 0; i < turn % 4; i++) rows = quarter(rows);
        return pose(`gift ${id} ${turn % 4}`, rows[0].length, rows.length, put => put(rows, 0, 0, GIFTS[id][1]));
    };

    // ---- boats on the river, near and far ----
    const BOATS = [
        ['......w......', '.....ww......', '.....www.....', '....swww.....', '....swwww....', '...sswwww....', '...sswwwww...', '..ssswwwww...', '..ssswwwwww..', '.sssswwwwww..', '......k......', 'RRRRRRRRRRRRR', '.rrrrrrrrrrr.'],
        ['...w....', '...ww...', '..sww...', '..swww..', '.sswww..', '...k....', 'RRRRRRRR', '.rrrrrr.']
    ];
    const SAIL = {
        dawn: { w: '#fff4e2', s: '#d9b9b4', k: '#5a4a5a', R: '#c4605a', r: '#94485a' },
        day: { w: '#fffdf6', s: '#c3d3da', k: '#4a5a66', R: '#d8573f', r: '#a8453a' },
        dusk: { w: '#ffe6c8', s: '#c78f9c', k: '#3a2f4a', R: '#a8424e', r: '#74304a' },
        night: { w: '#8fa3c8', s: '#5d7099', k: '#0f1728', R: '#7a3b4a', r: '#4a2638' }
    };
    const drawBoat = (time, i) => pose(`boat ${time} ${i}`, BOATS[i][0].length, BOATS[i].length, put => put(BOATS[i], 0, 0, SAIL[time]));

    // ------------------------------------------------------------------
    //  The riverbank
    // ------------------------------------------------------------------
    const NAMES = { dawn: 'sunrise', day: 'daytime', dusk: 'sunset', night: 'night' };

    function initRiverbank() {
        const host = section.querySelector('[data-skyline]');
        if (!host) return;
        const { world } = window;
        if (!world?.box) {
            host.hidden = true;     // the paint box comes from world.js
            return;
        }
        const root = document.documentElement;
        const isDark = () => root.classList.contains('darkmode');
        const part = name => host.querySelector(`[data-skyline-${name}]`);
        const canvas = host.querySelector('canvas');
        const ctx = canvas.getContext('2d');
        const [label, meBtn, botBtn, bubble, line] = ['label', 'noah', 'rover', 'say', 'words'].map(part);

        let W = 0;
        let H = 0;
        let unit = 3;               // CSS pixels per art pixel
        let scene = null;
        let fade = null;
        let clock = 0;
        let sunk = 0;               // the city comes up behind the river while you scroll down to it
        let near = false;
        let boats = [];
        let planes = [];
        let bits = [];              // dust and sparks
        let gift = null;            // what lies at my feet, or is on its way there
        const me = { x: 0, head: 'side', wave: 0 };
        const bot = { x: 0, up: 0, eyes: 'open', look: [0, 0], roll: 0, nod: 0, hop: 0, arm: -1, on: false, load: null, tray: 0, blink: 2, wag: 0 };
        let park = 0;               // where the robot stops: with room between us for what it brings
        let script = null;          // the generator that moves everybody right now
        let came = false;
        let parked = false;

        // ---------------- size, and the picture for this light ----------------
        function layout() {
            const dpr = window.devicePixelRatio || 1;
            const k = Math.max(2, Math.round(3 * dpr));
            unit = k / dpr;
            const w = Math.ceil(host.clientWidth / unit);
            const h = Math.ceil(host.clientHeight / unit);
            if (!w || !h || (w === W && h === H && scene)) return;
            const moved = w / (W || w);
            W = w;
            H = h;
            canvas.width = W;
            canvas.height = H;
            canvas.style.width = `${W * unit}px`;
            canvas.style.height = `${H * unit}px`;
            me.x = W >= 220 ? Math.round(W * 0.37) : Math.round(W / 2 + 6);
            const was = park;
            park = me.x - 33;
            bot.x += park - was;
            if (gift) gift.x += park - was;
            boats = [[0.12, 1, 3, 1.1], [0.5, 1, 5, 0.8], [0.8, 0, 8, 1.7]].map(([u, kind, y, speed]) => ({ x: u * W, kind, y, speed }));
            planes.forEach(plane => { plane.x *= moved; });
            fade = null;
            relight(false);
            place();
        }
        function relight(slowly = true) {
            const from = scene;
            scene = paintBoston({ W, H, time: world.time, dark: isDark(), lampAt: me.x + (W < 220 ? 34 : 27) });
            fade = slowly && from && runner.visible && !reducedMotion ? { from, start: performance.now() } : null;
            draw();
        }
        // the light or the theme has changed
        function changed() {
            tellTime();
            if (near) relight();
            else scene = null;      // painted again when somebody gets there
        }
        function tellTime() {
            label.textContent = `${world.picked ? 'Previewing' : 'Boston right now'} · ${NAMES[world.time]}`;
            host.dataset.phase = world.time;
        }

        // the buttons over me and the robot, and the bubble over my head
        function place() {
            if (!scene) return;
            // from the bottom, where the canvas stands: at some zoom levels it is a little higher than its box
            const put = (el, x, y, w, h) => Object.assign(el.style, { left: `${x * unit}px`, bottom: `${(H - y - h) * unit}px`, width: `${w * unit}px`, height: `${h * unit}px` });
            put(meBtn, me.x - 1, scene.foot - 38, 20, 40);
            put(botBtn, park - 1, scene.foot - 24, 20, 26);
            if (bubble.hidden) return;
            const mid = (me.x + 9) * unit;
            const wide = bubble.offsetWidth;
            // on a phone it leans towards the middle
            const left = clamp(mid - wide * (W < 220 ? 0.62 : 0.5), 10, Math.max(10, host.clientWidth - wide - 10));
            Object.assign(bubble.style, { left: `${Math.round(left)}px`, bottom: `${Math.round((H - scene.foot + 41) * unit)}px` });
            bubble.style.setProperty('--tail', `${Math.round(mid - left)}px`);
        }

        // ---------------- what I say ----------------
        // The bubble is a link to the note in the card above. brief: a word in between, then the link again.
        let back = 0;
        const greeting = () => (gift ? `You brought ${GIFTS[gift.id][0]}.` : 'You made it.');
        function speak(text, brief = false) {
            clearTimeout(back);
            line.textContent = text;
            bubble.classList.toggle('is-brief', brief);
            if (bubble.hidden) bubble.hidden = false;
            place();
            if (brief) back = setTimeout(() => {
                if (parked) speak(greeting());
                else bubble.hidden = true;
            }, 2400);
        }
        function wave(text = 'hi 👋') {
            me.wave = 2.2;
            me.head = 'front';
            speak(text, true);
            if (!reducedMotion) return;
            draw();
            setTimeout(() => {
                me.wave = 0;
                draw();
            }, 2200);
        }

        // ---------------- the robot comes ----------------
        const wait = function* (seconds) { for (const end = clock + seconds; clock < end;) yield; };
        const over = function* (seconds, each) {
            const start = clock;
            for (let k = 0; k < 1;) {
                k = clamp((clock - start) / seconds, 0, 1);
                each(k);
                if (k < 1) yield;
            }
        };
        const puff = (x, n, back1 = 1) => { for (let i = 0; i < n; i++) bits.push({ x, y: scene.foot, vx: -back1 * (6 + Math.random() * 16), vy: -5 - Math.random() * 12, g: 26, life: 0.5, color: 'dust' }); };
        const sparks = () => ['#ffcd75', '#73eff7', '#e0433f', '#a7f070', '#ffcd75', '#73eff7', '#ef7d57'].forEach((color, i) => bits.push({ x: bot.x + 9, y: scene.foot - 19, vx: (i - 3) * 9, vy: -30 - ((i * 7) % 5) * 5, g: 95, life: 0.7, color }));

        function* arrive() {
            const load = world.load;
            Object.assign(bot, { on: true, load, tray: load ? 1 : 0, x: -26, up: 0, look: [1, 0], eyes: 'open' });
            if (load) gift = null;
            me.head = 'front';
            yield* wait(0.2);
            // it rolls in, quick at first, and I hear it coming
            const from = bot.x;
            let last = 0;
            yield* over(clamp((park - from) / 90, 1.3, 2), k => {
                bot.x = from + (park + 2 - from) * (1 - (1 - k) ** 2.3);
                bot.roll += Math.abs(bot.x - from - last) / 3;
                last = bot.x - from;
                bot.nod = k < 0.8 && Math.floor(clock * 9) % 2 ? 1 : 0;
                if (k < 0.55 && Math.random() < 0.35) puff(bot.x + 1, 1);
                if (k > 0.3) me.head = 'side';
            });
            // a little too far, and back
            yield* over(0.22, k => { bot.x = park + 2 - 2 * k; });
            bot.nod = 1;
            yield* wait(0.1);
            bot.nod = 0;
            yield* wait(0.2);
            if (load) {
                yield* setDown();
                yield* wait(0.2);
            }
            yield* hello();
        }
        // it bucks, and what is on its back sails over its head to my feet
        function* setDown() {
            const id = bot.load;
            bot.look = [0, 1];
            bot.nod = 1;
            yield* wait(0.18);
            bot.load = null;
            world.carry(null);
            bot.nod = 0;
            bot.look = [1, -1];
            const pic = drawGift(id);
            const to = { x: park + 24, y: 0 };
            gift = { id, x: bot.x - 5, y: 5, turn: 0 };
            const start = { ...gift };
            yield* over(0.56, k => {
                gift.x = start.x + (to.x - start.x) * k;
                gift.y = start.y * (1 - k) + Math.sin(k * Math.PI) * 27;
                gift.turn = Math.floor(k * 4) % 4;
                bot.hop = k < 0.36 ? Math.sin(k / 0.36 * Math.PI) * 3 : 0;
                bot.tray = Math.max(0, 1 - k * 2);
            });
            gift.turn = 0;
            puff(to.x + pic.width / 4, 3, -0.6);
            puff(to.x - pic.width / 4, 3, 0.6);
            bot.look = [1, 0];
            // balls bounce, the rest is heavier
            for (const [high, time] of /tennis|soccer/.test(id) ? [[6, 0.3], [2, 0.18]] : [[2, 0.16]]) yield* over(time, k => { gift.y = Math.sin(k * Math.PI) * high; });
            gift.y = 0;
        }
        // it looks up at me, and I wave
        function* hello() {
            bot.look = [1, -1];
            yield* over(0.24, k => { bot.up = Math.round(k * 3); });
            yield* wait(0.25);
            me.wave = 2;
            yield* wait(0.3);
            bot.eyes = 'happy';
            parked = true;
            botBtn.hidden = false;
            speak(greeting());
            yield* over(1.4, () => { bot.arm = 78 + Math.round(Math.sin(clock * 13)) * 18; });
            Object.assign(bot, { arm: -1, eyes: 'open' });
            yield* wait(0.5);
            yield* rest();
        }
        // from here on it is quiet: now and then one of us looks at you
        function* rest() {
            for (let n = 0; ; n++) {
                Object.assign(bot, { up: 3, look: [1, -1], eyes: 'open', arm: -1 });
                me.head = n % 2 ? 'side' : 'front';
                yield* wait(3.5 + hash(n, 1, 12) * 3);
                Object.assign(bot, { up: 0, look: [0, 0] });
                if (n % 2) me.head = 'front';
                yield* wait(1.6);
            }
        }
        // pressed: two hops and some sparks
        function* joy() {
            Object.assign(bot, { up: 0, eyes: 'happy', look: [0, 0] });
            me.head = 'side';
            for (let i = 0; i < 2; i++) {
                sparks();
                yield* over(0.4, k => {
                    bot.hop = Math.sin(k * Math.PI) * (8 - i * 3);
                    bot.arm = 78 + Math.round(Math.sin(clock * 16)) * 18;
                });
                puff(bot.x + 3, 2);
                puff(bot.x + 15, 2, -1);
                yield* wait(0.06);
            }
            yield* wait(0.5);
            yield* rest();
        }
        // a second thing, picked after the first one was already here: it stands there with it when you come back
        function pack() {
            clearTimeout(back);
            Object.assign(bot, { load: world.load, tray: 1, up: 0, look: [1, 0], arm: -1, eyes: 'open' });
            me.head = 'side';
            gift = script = null;
            parked = false;
            bubble.hidden = true;
        }
        function* more() {
            yield* wait(0.5);
            yield* setDown();
            yield* wait(0.2);
            yield* hello();
        }

        // Everybody where they belong at the end, without a way there: for people who asked for less motion, and
        // when somebody scrolls away in the middle.
        function finish() {
            const id = bot.load || (script || reducedMotion ? world.load : null);
            if (id) {
                gift = { id, x: park + 24, y: 0, turn: 0 };
                world.carry(null);
            }
            if (gift) Object.assign(gift, { x: park + 24, y: 0, turn: 0 });
            Object.assign(bot, { on: true, x: park, load: null, tray: 0, hop: 0, nod: 0, up: 3, look: [1, -1], eyes: 'open', arm: -1 });
            Object.assign(me, { head: 'front', wave: 0 });
            bits = [];
            came = parked = true;
            botBtn.hidden = false;
            speak(greeting());
        }

        // ---------------- when ----------------
        // There is one robot. It comes when I am well in view, and the guided tour, which has the robot on its
        // own panel, is over or has said its last words, and does not stand in front of me.
        let seen = 0;               // how much of me is on the screen
        let settled = 0;
        const guided = () => root.classList.contains('is-guided');
        function mayCome(dt) {
            if (!guided()) return true;
            const panel = document.getElementById('siteGuide');
            const [a, b] = [panel || host, meBtn].map(el => el.getBoundingClientRect());
            const apart = a.top >= b.bottom || a.bottom <= b.top || a.left >= b.right || a.right <= b.left;
            settled = apart && panel?.classList.contains('is-done') ? settled + dt : 0;
            return settled > 2.6;
        }
        function direct(dt) {
            if (parked && world.load) pack();
            if (seen < 0.9 || !mayCome(dt)) return;
            if (!came) {
                came = true;
                script = arrive();
            } else if (bot.load && !script) script = more();
            world.setHome(true);
        }
        function gone() {
            world.setHome(false);
            if (came && script) {
                if (!parked || bot.load || gift?.y) finish();
                script = rest();
            }
        }
        // the tour takes it along again
        function leave() {
            settled = 0;
            script = null;
            came = parked = false;
            Object.assign(bot, { on: false, load: null, hop: 0 });
            Object.assign(me, { head: 'side', wave: 0 });
            botBtn.hidden = bubble.hidden = true;
            world.setHome(false);
            draw();
        }

        // ---------------- one frame ----------------
        function step(dt) {
            if (!scene) return;
            clock += dt;
            direct(dt);
            if (script?.next().done) script = null;
            me.wave = Math.max(0, me.wave - dt);
            bot.blink -= dt;
            if (bot.blink < -0.13) bot.blink = 1.8 + Math.random() * 3;
            // the tip of the antenna swings when it has moved, and once in a while by itself
            const swing = bot.hop || (clock % 6.5 < 0.9);
            bot.wag = swing ? Math.round(Math.sin(clock * 11)) : 0;
            boats.forEach(boat => {
                boat.x += boat.speed * dt;
                if (boat.x > W + 8) boat.x = -14;
            });
            planes = planes.filter(plane => {
                plane.t += dt;
                plane.x += 34 * dt;
                return plane.x < W + 12 && plane.t < 9;
            });
            bits = bits.filter(bit => {
                bit.life -= dt;
                bit.x += bit.vx * dt;
                bit.y += bit.vy * dt;
                bit.vy += bit.g * dt;
                return bit.life > 0;
            });
            const box = host.getBoundingClientRect();
            sunk = Math.round((1 - clamp((innerHeight - box.top) / (box.height * 0.96), 0, 1)) * 9);
            draw();
        }

        function backdrop(c, S) {
            const { base, time, look } = S;
            c.drawImage(S.sky, 0, 0);
            S.stars.forEach(star => {
                c.globalAlpha = (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(clock * (0.6 + star.b * 2) + star.b * 60))) * (0.4 + star.b * 0.6);
                c.fillStyle = star.b > 0.8 ? '#ffffff' : '#bcd0f0';
                c.fillRect(star.x, star.y, 1, 1);
            });
            c.globalAlpha = 1;
            c.drawImage(S.city, 0, sunk);
            // the light on the mast
            if (look.many && Math.sin(clock * 2.2) > -0.2) {
                c.fillStyle = '#ff5a4a';
                c.fillRect(S.mast[0], S.mast[1] + sunk, 1, 1);
            }
            c.drawImage(S.water(reducedMotion ? 0 : Math.floor(clock * 6.5) % 8), 0, base);
            boats.forEach(boat => {
                const pic = drawBoat(time, boat.kind);
                const x = Math.round(boat.x);
                const y = base + boat.y + (reducedMotion ? 0 : Math.round(Math.sin(clock * 1.4 + boat.speed * 9) * 0.6));
                c.drawImage(pic, x, y - pic.height + 2);
                c.globalAlpha = 0.3;
                c.fillStyle = SAIL[time].r;
                c.fillRect(x + 1, y + 2, pic.width - 3, 1);
                c.globalAlpha = 1;
            });
            c.drawImage(S.near, 0, 0);
        }

        function shadow(x, w) {
            ctx.fillStyle = 'rgba(8, 16, 34, 0.26)';
            ctx.fillRect(Math.round(x), scene.foot, w, 2);
            ctx.fillRect(Math.round(x) + 2, scene.foot + 2, w - 4, 1);
        }

        function people() {
            const { foot, time } = scene;
            // me
            shadow(me.x + 2, 15);
            ctx.drawImage(drawMe(time, me.head, me.wave ? Math.floor(clock * 7) % 2 : -1), me.x - 1, foot - 36);
            // what it brought
            if (gift) {
                const pic = drawGift(gift.id, gift.turn);
                const x = Math.round(gift.x - pic.width / 2);
                if (gift.y < 8) shadow(x + 1, pic.width - 1);
                ctx.drawImage(pic, x, foot + 1 - pic.height - Math.round(gift.y));
            }
            // the robot
            if (bot.on) {
                const x = Math.round(bot.x);
                const y = foot + 1 - Math.round(bot.hop);
                if (x > -20) shadow(x, 18);
                const colors = BOT[time === 'night' ? 'dark' : 'light'];
                if (bot.tray > 0) {
                    // a tray behind its head, folded up when it is not needed
                    const wide = Math.round(12 * bot.tray);
                    ctx.fillStyle = colors.o;
                    ctx.fillRect(x + 3 - wide, y - 6, wide, 2);
                    ctx.fillStyle = colors.G;
                    ctx.fillRect(x + 4 - wide, y - 6, Math.max(0, wide - 1), 1);
                }
                if (bot.load) {
                    const pic = drawGift(bot.load);
                    ctx.drawImage(pic, x + 3 - pic.width, y - 6 - pic.height + bot.nod);
                }
                if (time === 'night' && script && !parked) {
                    // its screen lights the path ahead
                    ctx.fillStyle = '#9ff6ff';
                    for (let i = 1; i < 15; i++) {
                        ctx.globalAlpha = 0.24 * (1 - i / 16);
                        ctx.fillRect(x + 15 + i, y - 11 - Math.floor(i / 5), 1, 4 + Math.floor(i / 1.7));
                    }
                    ctx.globalAlpha = 1;
                }
                const eyes = bot.eyes === 'open' && bot.blink < 0 ? 'shut' : bot.eyes;
                ctx.drawImage(drawBot(time, { ...bot, eyes, roll: Math.floor(bot.roll) % 3, lit: Math.floor(clock * 1.6) % 2 }), x - 8, y - 34);
            }
            bits.forEach(bit => {
                ctx.fillStyle = bit.color === 'dust' ? scene.look.path[1] : bit.color;
                const n = bit.life > 0.25 ? 2 : 1;
                ctx.fillRect(Math.round(bit.x), Math.round(bit.y), n, n);
            });
            planes.forEach(plane => paint(ctx, PLANE, Math.round(plane.x), Math.round(foot - 38 - plane.t * 9 + Math.sin(plane.t * 2.6) * 3), { o: time === 'night' ? '#7f97bd' : '#566c86', L: '#b9c9d6', w: '#ffffff' }));
        }

        function draw() {
            if (!scene) return;
            ctx.clearRect(0, 0, W, H);
            const k = fade ? (performance.now() - fade.start) / 600 : 1;
            if (k < 1) world.box.dissolve(ctx, k, c => backdrop(c, fade.from), c => backdrop(c, scene));
            else {
                fade = null;
                backdrop(ctx, scene);
            }
            people();
        }

        // ---------------- a copied address, and paper planes ----------------
        // A small envelope hops out of the button and over to me, or to the TV when I am off the screen.
        // The copying itself is long done by then.
        const LETTER = ICONS.email.slice(3, 14).map(row => row.slice(1, 15));
        let letter = null;
        function sendLetter(button) {
            if (letter) return;
            const talk = () => wave('talk soon 👋');
            if (reducedMotion || !document.body.animate) {
                talk();
                return;
            }
            const inView = el => {
                const box = el?.getBoundingClientRect();
                return box && box.width && box.top > 70 && box.bottom < innerHeight && box.left >= 0 && box.right <= innerWidth ? box : null;
            };
            const mine = inView(meBtn);
            const goal = mine || inView(section.querySelector('[data-crt-screen]'));
            const start = button.getBoundingClientRect();
            const U = 3;                      // screen pixels per art pixel
            const w = LETTER[0].length * U;
            const h = LETTER.length * U;
            const from = { x: start.left + start.width / 2 - w / 2, y: start.top - h / 2 };
            const to = goal
                ? { x: goal.left + goal.width / 2 - w / 2, y: mine ? goal.top - h : goal.top + goal.height / 2 - h / 2 }
                : { x: from.x + 24, y: from.y - 90 };
            const rise = goal ? Math.max(70, (from.y - to.y) * 0.25 + 70) : 0;
            const STEPS = 16;
            const snap = v => Math.round(v / U) * U;
            const frames = Array.from({ length: STEPS + 1 }, (_, i) => {
                const t = i / STEPS;
                const x = snap(from.x + (to.x - from.x) * t);
                const y = snap(from.y + (to.y - from.y) * t - rise * 4 * t * (1 - t));
                return { transform: `translate(${x}px, ${y}px)`, opacity: i < STEPS - 1 || mine ? 1 : 0, easing: 'steps(1, end)' };
            });
            letter = canvasFor(LETTER, 'contact-letter');
            letter.style.cssText = `position:fixed;left:0;top:0;z-index:60;width:${w}px;height:${h}px;image-rendering:pixelated;pointer-events:none`;
            document.body.append(letter);
            const done = () => {
                letter?.remove();
                letter = null;
                if (mine) talk();
            };
            letter.animate(frames, { duration: goal ? 760 : 420 }).finished.then(done, done);
        }
        function launchPlane() {
            if (planes.length < 3) planes.push({ x: me.x + 20, t: 0 });
            wave();
        }

        // ---------------- wiring ----------------
        part('cycle').addEventListener('click', () => {
            world.setTime(world.TIMES[(world.TIMES.indexOf(world.time) + 1) % world.TIMES.length], true);
            tellTime();
        });
        meBtn.addEventListener('click', () => wave());
        botBtn.addEventListener('click', () => {
            if (!parked || reducedMotion || bot.load) return;
            script = joy();
        });
        // the bubble opens the note in the card above
        bubble.addEventListener('click', event => {
            const note = section.querySelector('.composer');
            if (!note || event.ctrlKey || event.metaKey || event.shiftKey) return;
            event.preventDefault();
            note.open = true;
            // a finger would bring up the keyboard with it: there the note is only opened
            const touch = window.matchMedia('(hover: none), (pointer: coarse)').matches;
            note.querySelector(touch ? 'summary' : 'textarea').focus({ preventScroll: true });
            note.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'center' });
        });
        // reaching out sends a paper plane over the river
        document.addEventListener('click', event => {
            if (event.target.closest('#contact .contact-link, #contact .composer__send, #contact [data-composer-copy]')) launchPlane();
        });
        section.addEventListener('site:copied', event => sendLetter(event.target));   // sent by site.js

        document.addEventListener('world:time', changed);
        let dark = isDark();
        let tour = guided();
        new MutationObserver(() => {
            if (guided() !== tour) {
                tour = guided();
                if (tour) leave();
                else if (reducedMotion) finish();
            }
            if (isDark() === dark) return;
            dark = isDark();
            changed();
        }).observe(root, { attributes: true, attributeFilter: ['class'] });

        let timer = 0;
        const resized = () => {
            clearTimeout(timer);
            timer = setTimeout(() => { if (near) layout(); }, 120);
        };
        if ('ResizeObserver' in window) new ResizeObserver(resized).observe(host);
        window.addEventListener('resize', resized);

        const runner = kit.art.loop(host, step, { fps: 30, margin: '0px' });
        const arriveNear = on => {
            near = on;
            if (!on) return;
            layout();
            if (!scene) relight(false);
            if (reducedMotion && !guided()) {
                finish();
                draw();
            }
        };
        if ('IntersectionObserver' in window) {
            new IntersectionObserver(entries => arriveNear(entries[entries.length - 1].isIntersecting), { rootMargin: '500px 0px' }).observe(host);
            new IntersectionObserver(entries => {
                const now = entries[entries.length - 1];
                seen = now.isIntersecting ? now.intersectionRatio : 0;
                if (!seen) gone();
                else if (reducedMotion) world.setHome(!guided());
            }, { threshold: [0, 0.9] }).observe(meBtn);
        } else {
            seen = 1;
            arriveNear(true);
        }
        tellTime();

        // for the automated checks
        host.__skyline = {
            launchPlane,
            setPhase: name => world.setTime(name, true),
            get phase() { return world.time; },
            get planes() { return planes.length; },
            get state() { return { came, parked, gift: gift?.id || null, load: bot.load, x: bot.x, park }; }
        };
    }

    initIcons();
    // world.js comes after this one, and holds the robot and the time of day
    (function wait(tries) {
        if (window.world) initRiverbank();
        else if (tries) setTimeout(wait, 60, tries - 1);
    })(200);
})();
