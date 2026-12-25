// "Give Trashformer something to sort": a small simulation of the tabletop sorting arm.
// A camera looks down at a round tray, finds things, decides which of four bins they belong in,
// and the arm carries them there. It copies the shape of the real rig (a lift, two flat links
// and a four-finger claw), but nothing here is the real detector, and the page says so.
(() => {
    const root = document.getElementById('sorter');
    const kit = window.PixelKit;
    const P3 = window.Pixel3D;
    const canvas = root?.querySelector('canvas');
    if (!canvas || !kit?.art || !P3) return;

    const { M, shapes, ramp, RAMPS } = P3;
    const { box, turned, cylinder, sphere, plate, capsule, baked, join, face, shape } = shapes;
    const { clamp, u32, bitmap, pick, loop, rng } = kit.art;
    const { PI, sin, cos, hypot, atan2, acos, asin, sqrt, floor, round, ceil, min, max, abs } = Math;
    const still = kit.reducedMotion;
    const $ = sel => root.querySelector(sel);
    const ctx = canvas.getContext('2d');
    const page = document.documentElement;
    const isDark = () => page.classList.contains('darkmode');
    // "Pause animations" is on: nothing moves by itself, and every control shows its result at once
    const frozen = () => !still && page.hasAttribute('data-still');
    const mix = (a, b, k) => a + (b - a) * k;
    const smooth = k => { const t = clamp(k, 0, 1); return t * t * (3 - 2 * t); };

    // ---------------- a pixel font, five pixels high ----------------
    const FONT = {
        A: '010 101 111 101 101', B: '110 101 110 101 110', C: '011 100 100 100 011', D: '110 101 101 101 110', E: '111 100 110 100 111',
        F: '111 100 110 100 100', G: '011 100 101 101 011', H: '101 101 111 101 101', I: '1 1 1 1 1', J: '001 001 001 101 010',
        K: '101 101 110 101 101', L: '100 100 100 100 111', M: '10001 11011 10101 10001 10001', N: '1001 1101 1011 1001 1001', O: '010 101 101 101 010',
        P: '110 101 110 100 100', Q: '010 101 101 110 011', R: '110 101 110 101 101', S: '011 100 010 001 110', T: '111 010 010 010 010',
        U: '101 101 101 101 111', V: '101 101 101 101 010', W: '10001 10001 10101 11011 10001', X: '101 101 010 101 101', Y: '101 101 010 010 010',
        Z: '111 001 010 100 111', 0: '111 101 101 101 111', 1: '01 11 01 01 01', 2: '110 001 010 100 111', 3: '110 001 010 001 110',
        4: '101 101 111 001 001', 5: '111 100 110 001 110', 6: '011 100 111 101 111', 7: '111 001 010 010 010', 8: '111 101 111 101 111',
        9: '111 101 111 001 110', '.': '0 0 0 0 1', '?': '110 001 010 000 010', '-': '000 000 111 000 000', '>': '100 010 001 010 100', ' ': '00 00 00 00 00'
    };
    Object.keys(FONT).forEach(k => { FONT[k] = FONT[k].split(' '); });
    const textWidth = str => [...str].reduce((n, ch) => n + (FONT[ch] || FONT[' '])[0].length + 1, -1);
    // calls dot(x, y) for every lit pixel
    function letters(str, x, y, dot) {
        [...str].forEach(ch => {
            const rows = FONT[ch] || FONT[' '];
            rows.forEach((row, j) => { for (let i = 0; i < row.length; i += 1) if (row[i] === '1') dot(x + i, y + j); });
            x += rows[0].length + 1;
        });
    }
    // dark letters on a label; each one is drawn once and then copied
    const cut = {};
    function write(g, str, x, y) {
        [...str].forEach(ch => {
            const c = cut[ch] || (cut[ch] = kit.canvasFor((FONT[ch] || FONT[' ']).map(row => row.replace(/0/g, '.').replace(/1/g, 'k'))));
            g.drawImage(c, x, y);
            x += c.width + 1;
        });
    }

    // ---------------- the four bins ----------------
    // green and blue are the colours the real overlay uses for organic and plastics
    const BINS = [
        { id: 'organic', name: 'Organic', hex: '#5fd67f', ramp: ramp('#123b2e', '#1c6b48', '#2a8f58', '#38b764', '#7fdc6f'), plate: '#0f4a33', ink: '#ffffff' },
        { id: 'paper', name: 'Paper', hex: '#ffcd75', ramp: ramp('#7a4a22', '#b9772f', '#dfa03f', '#ffcd75', '#fff0c4'), plate: '#fff0c4', ink: '#1a1c2c' },
        { id: 'plastics', name: 'Plastics', hex: '#5cb8ff', ramp: ramp('#1f2a5c', '#2c48a0', '#3a68d0', '#41a6f6', '#86dcff'), plate: '#1f2f78', ink: '#ffffff' },
        { id: 'landfill', name: 'Landfill', hex: '#c6d3dd', ramp: ramp('#1f2338', '#363f58', '#53627a', '#7690a6', '#a9bccb'), plate: '#262b44', ink: '#ffffff' }
    ];
    const LANDFILL = 3;

    // ---------------- things to sort ----------------
    // x is the long side; y = 0 is the tray. `r` is how far the fingers close, `turn` how the claw stands to it.
    const at = (s, x, y, z) => baked(s, M.move(x, y, z));
    const PAPER = ramp('#5b6b80', '#93a5b4', '#c5cfd4', '#ece9dc', '#ffffff');
    const CREAM = ramp('#a5693a', '#d9a566', '#f0cf9a', '#fbe9c6', '#fffbe9');
    const CARD = ramp('#5e3620', '#8a5531', '#b27a44', '#d29c60', '#ecc08a');
    const TAPE = ramp('#9a7a4c', '#c2a16b', '#dcc190', '#f0dcb0', '#fff4d6');
    const INK = ramp('k', 'k', 'D', 'D', 'D');
    const WATER = ramp('#1d5a72', '#2f8ea8', '#5cc0d6', '#a2e6ee', '#ffffff');
    const BAG = ramp('#4a1a4f', '#7a2a72', '#b23a86', '#e0589a', '#ff9dc0');
    const MILK = ramp('#7690a6', '#b6c8d3', '#e4ebee', '#f8f8f4', '#ffffff');
    const SKIN = ramp('#5d1f2e', '#a42c3c', '#d13a3a', '#ee5b47', '#ffa07a');
    const HOLLOW = ramp('D', 'G', 'L', '#bccbd6', '#dfe7ec');
    const PEEL = ramp('#8a5a1c', '#c98f2a', '#f0be3c', '#ffdf5e', '#fff3a8');

    // a bent strip, skin on top and flesh below
    function strip(points, widths, under) {
        const s = shape();
        for (let i = 0; i < points.length - 1; i += 1) {
            const [x1, y1] = points[i], [x2, y2] = points[i + 1];
            const a = widths[i] / 2, b = widths[i + 1] / 2;
            const quad = [[x1, y1, a], [x2, y2, b], [x2, y2, -b], [x1, y1, -a]];
            face(s, under ? quad.reverse().map(([x, y, z]) => [x, y - 0.03, z]) : quad);
        }
        return s;
    }
    // a puffed-up rectangle
    function pillow(w, d, h, y) {
        const s = shape();
        const n = 10;
        const lift = (a, b) => h * sqrt(max(0, (1 - a ** 4) * (1 - b ** 4)));
        [1, -0.35].forEach(dir => {
            const first = s.p.length / 3;
            for (let j = 0; j <= n; j += 1) {
                for (let i = 0; i <= n; i += 1) {
                    const a = -1 + (2 * i) / n, b = -1 + (2 * j) / n;
                    const e = 0.05;
                    const da = (lift(clamp(a + e, -1, 1), b) - lift(clamp(a - e, -1, 1), b)) / (e * w);
                    const db = (lift(a, clamp(b + e, -1, 1)) - lift(a, clamp(b - e, -1, 1))) / (e * d);
                    const l = hypot(da, 1, db) || 1;
                    s.p.push((a * w) / 2, y + lift(a, b) * dir, (b * d) / 2);
                    s.n.push(-da / l, dir > 0 ? 1 / l : -1 / l, -db / l);
                }
            }
            for (let j = 0; j < n; j += 1) {
                for (let i = 0; i < n; i += 1) {
                    const q = first + j * (n + 1) + i;
                    if (dir > 0) s.t.push(q, q + n + 1, q + 1, q + 1, q + n + 1, q + n + 2);
                    else s.t.push(q, q + 1, q + n + 1, q + 1, q + n + 2, q + n + 1);
                }
            }
        });
        return s;
    }

    const KINDS = {
        banana: {
            name: 'Banana peel', tag: 'BANANA', cls: 'banana', bin: 0, sure: [0.9, 0.97], r: 0.3, turn: 0, round: true, size: [0.44, 0.36, 0.44], grab: 0.05,
            parts() {
                const flap = [[0.03, 0.3], [0.17, 0.33], [0.33, 0.2], [0.47, 0.03]];
                const wide = [0.12, 0.24, 0.25, 0.09];
                const turns = [0.3, 1.75, 3.45, 5.0];
                return [
                    { shape: join(...turns.map(a => baked(strip(flap, wide), M.ry(a)))), ramp: PEEL },
                    { shape: join(...turns.map(a => baked(strip(flap, wide, true), M.ry(a)))), ramp: CREAM },
                    { shape: baked(cylinder(0.08, 0.2, 8, 0.05), M.mul(M.move(0.02, 0.4, 0), M.rz(-0.2))), ramp: PEEL, tex: (x, y) => (y > 0.45 ? RAMPS.wood : null) }
                ];
            }
        },
        apple: {
            name: 'Apple core', tag: 'APPLE', cls: 'apple', bin: 0, sure: [0.86, 0.95], r: 0.24, turn: 0, round: true, size: [0.3, 0.72, 0.3], grab: 0.06,
            parts: () => [
                {
                    shape: turned([[0, 0], [0.14, 0], [0.27, 0.07], [0.27, 0.15], [0.13, 0.25], [0.11, 0.35], [0.14, 0.43], [0.29, 0.53], [0.28, 0.63], [0.13, 0.7], [0, 0.66]], 14), ramp: CREAM,
                    tex: (x, y, z) => (y < 0.16 || y > 0.5 ? SKIN : abs(x - 0.03) < 0.03 && y > 0.26 && y < 0.36 && z > 0 ? INK : null)
                },
                { shape: baked(box(0.05, 0.18, 0.05), M.mul(M.move(0.03, 0.75, 0), M.rz(-0.35))), ramp: RAMPS.wood }
            ]
        },
        news: {
            name: 'Newspaper', tag: 'NEWS', cls: 'newspaper', bin: 1, sure: [0.88, 0.96], r: 0.34, turn: 0, size: [0.45, 0.2, 0.34], grab: 0.04,
            parts() {
                const print = (x, y, z) => {
                    if (y < 0.17) return y % 0.06 < 0.02 ? INK : null;
                    if (z < -0.12) return z > -0.25 && abs(x) < 0.34 ? INK : null;
                    if (x < -0.04) return x > -0.36 && z > -0.05 && z < 0.22 ? RAMPS.dark : null;
                    return x > 0.04 && x < 0.36 && (z + 0.05) % 0.11 < 0.045 && z > -0.05 && z < 0.24 ? RAMPS.steel : null;
                };
                return [{ shape: box(0.86, 0.18, 0.62, 0, 0.09, 0), ramp: PAPER, tex: print }];
            }
        },
        carton: {
            name: 'Cardboard box', tag: 'BOX', cls: 'cardboard box', bin: 1, sure: [0.87, 0.95], r: 0.36, turn: 0, size: [0.36, 0.54, 0.32], grab: 0.08,
            parts: () => [
                {
                    shape: box(0.68, 0.52, 0.6, 0, 0.26, 0), ramp: CARD,
                    tex: (x, y, z) => (abs(x) < 0.08 && (y > 0.515 || (z > 0.29 && y > 0.36)) ? TAPE : z > 0.29 && x > 0.12 && x < 0.26 && y > 0.08 && y < 0.22 ? INK : null)
                }
            ]
        },
        bottle: {
            name: 'Bottle', tag: 'BOTTLE', cls: 'bottle', bin: 2, sure: [0.9, 0.98], r: 0.31, turn: PI / 4, size: [0.52, 0.38, 0.19], grab: 0.05,
            parts() {
                const lay = M.mul(M.move(-0.48, 0.19, 0), M.rz(-PI / 2));
                return [
                    {
                        shape: baked(turned([[0, 0], [0.16, 0], [0.19, 0.04], [0.19, 0.54], [0.14, 0.68], [0.075, 0.78], [0.075, 0.86], [0, 0.86]], 14), lay), ramp: WATER,
                        tex: x => (x > -0.28 && x < 0.0 ? (abs(x + 0.14) < 0.05 ? RAMPS.red : RAMPS.white) : null)
                    },
                    { shape: baked(turned([[0, 0.84], [0.1, 0.84], [0.1, 0.96], [0, 0.96]], 10), lay), ramp: RAMPS.blue }
                ];
            }
        },
        spoon: {
            name: 'Plastic spoon', tag: 'SPOON', cls: 'spoon', bin: 2, sure: [0.84, 0.93], r: 0.24, turn: PI / 4, size: [0.52, 0.12, 0.16], grab: 0.03,
            parts: () => [
                { shape: baked(sphere(1, 16, 8), M.mul(M.move(-0.32, 0.07, 0), M.scale(0.21, 0.06, 0.155))), ramp: RAMPS.white, tex: (x, y, z) => (y > 0.08 && hypot((x + 0.32) / 0.15, z / 0.1) < 1 ? HOLLOW : null) },
                { shape: baked(plate([[-0.14, -0.045], [0.5, -0.07], [0.53, 0], [0.5, 0.07], [-0.14, 0.045]], 0.06), M.mul(M.move(0, 0.08, 0), M.rx(PI / 2))), ramp: RAMPS.white }
            ]
        },
        chips: {
            name: 'Chip bag', tag: 'CHIP BAG', cls: 'chip bag', bin: 3, sure: [0.8, 0.92], r: 0.33, turn: 0, size: [0.46, 0.34, 0.32], grab: 0.05,
            parts: () => [
                { shape: pillow(0.78, 0.6, 0.27, 0.08), ramp: BAG, tex: (x, y, z) => (y < 0.1 ? null : hypot(x, z) < 0.17 ? RAMPS.yellow : abs(x) > 0.27 && abs(x) < 0.32 ? RAMPS.white : null) },
                { shape: join(box(0.09, 0.05, 0.58, 0.42, 0.08, 0), box(0.09, 0.05, 0.58, -0.42, 0.08, 0)), ramp: BAG, tex: (x, y, z) => ((z + 1) % 0.12 < 0.05 ? RAMPS.purple : null) }
            ]
        },
        // part paper, part plastic: the one it is never sure about
        cup: {
            name: 'Coffee cup', tag: 'CUP', cls: 'cup', bin: LANDFILL, sure: [0.38, 0.46], r: 0.26, turn: 0, round: true, size: [0.27, 0.7, 0.27], grab: 0.08, unsure: true,
            parts: () => [
                {
                    shape: turned([[0, 0], [0.18, 0], [0.245, 0.56], [0.27, 0.56], [0.27, 0.62], [0.21, 0.68], [0, 0.68]], 16), ramp: MILK,
                    tex: (x, y) => (y > 0.555 ? RAMPS.dark : y > 0.17 && y < 0.41 ? RAMPS.wood : null)
                }
            ]
        }
    };
    const ORDER = Object.keys(KINDS);
    const mesh = kind => KINDS[kind].mesh || (KINDS[kind].mesh = KINDS[kind].parts());

    // ---------------- the arm: a lift, two flat links and a claw ----------------
    // The shoulder axis is the scene's origin; the lift stands behind it.
    const TOMATO = ramp('#5a1c2c', '#982c3a', '#cc3a38', '#e8513f', '#fb7a5c');   // the printed parts of the real one are this red
    const GREEN = ramp('#164a38', '#1f7a4c', '#2f9a58', '#4cc06a', '#7fdc85');
    const TIPS = 0.82;                       // from the finger joints down to the fingertips
    const LINK2 = TIPS + 0.17;               // heights above the fingertips
    const LINK1 = LINK2 + 0.21;
    const CARRIAGE = LINK1 + 0.2;
    const COLUMN = -0.86;                    // z of the lift
    const PIVOT = 0.13;
    const TIP = [0.13, -TIPS];
    const spread = r => asin(clamp((r - PIVOT) / hypot(...TIP), -1, 1)) - atan2(TIP[0], TIPS);

    function buildArm(L) {
        const TOP = lay.carry + CARRIAGE + 0.42;     // the lift is just tall enough
        const flat = M.rx(PI / 2);
        const quiet = true;                  // its shadow falls inside a bigger one, so leave it out
        const stand = [[-0.34, -0.2], [0.34, -0.2], [-0.34, 0.2], [0.34, 0.2]];
        const finger = plate([[-0.05, 0.03], [-0.03, -0.05], [0.28, -0.33], [0.32, -0.45], [0.27, -0.62], [0.13, -TIPS], [0.27, -0.73], [0.39, -0.58], [0.43, -0.43], [0.38, -0.27], [0.05, 0.07]], 0.12);
        return {
            still: [
                { shape: box(1.5, 0.16, 0.96, 0, 0.08, COLUMN), ramp: GREEN },
                { shape: join(...stand.map(([x, z]) => at(cylinder(0.05, TOP, 6), x, TOP / 2, COLUMN + z))), ramp: RAMPS.black },
                { shape: at(cylinder(0.055, TOP, 6), 0, TOP / 2, COLUMN), ramp: RAMPS.steel, quiet, tex: (x, y) => ((y * 9) % 1 < 0.4 ? RAMPS.dark : null) },
                { shape: box(1.02, 0.12, 0.68, 0, TOP, COLUMN), ramp: RAMPS.white },
                { shape: box(0.56, 0.4, 0.5, 0, TOP + 0.26, COLUMN), ramp: RAMPS.black, tex: (x, y) => (abs(y - TOP - 0.26) < 0.05 ? RAMPS.dark : null) }
            ],
            carriage: [
                { shape: join(box(1.02, 0.12, 0.62, 0, 0, COLUMN), box(0.5, 0.12, 0.86, 0, 0, -0.2)), ramp: RAMPS.white },
                { shape: box(0.36, 0.26, 0.46, 0, 0.18, -0.06), ramp: RAMPS.black, quiet }
            ],
            link1: [
                { shape: baked(plate(capsule(L, 0.24, 0.21, 7), 0.12), flat), ramp: RAMPS.white },
                { shape: box(0.46, 0.34, 0.32, L - 0.04, 0.12, 0), ramp: RAMPS.black }
            ],
            link2: [
                { shape: baked(plate(capsule(L, 0.21, 0.24, 7), 0.13), flat), ramp: TOMATO },
                { shape: box(0.34, 0.18, 0.24, L - 0.62, 0.15, 0), ramp: RAMPS.black, quiet },
                { shape: at(cylinder(0.1, 0.42, 10), L, 0.24, 0), ramp: RAMPS.white, quiet }
            ],
            claw: [{ shape: at(cylinder(0.17, 0.12, 12), 0, TIPS + 0.04, 0), ramp: TOMATO, quiet }],
            finger: { shape: finger, ramp: TOMATO }
        };
    }

    // ---------------- where everything stands ----------------
    // Two set-ups: a long bench, and a tall one for phones with the bins in front.
    let W = 0;                               // the canvas, in art pixels
    let H = 0;
    let lay = null;
    function layout() {
        const tall = W < 330;                // below this the four labels would not fit side by side
        const l = tall
            ? { tall, pitch: 0.8, reach: 2.2, tray: { x: -2.5, z: -0.72, r: 1.5 }, mast: [-0.95, -1.7], bin: { w: 1.64, h: 1.02, z: 2.34, xs: [-3.36, -1.62, 0.12, 1.86] }, wall: -2.8, mid: -0.75, down: 2.0, tuck: [1.35, 0.5, 1], need: [6.98, 6.55] }
            : { tall, pitch: 0.62, reach: 2.4, tray: { x: -3.3, z: 0.1, r: 1.5 }, mast: [-1.84, -0.8], bin: { w: 1.04, h: 0.88, z: 1.46, xs: [0.95, 2.1, 3.25, 4.4] }, wall: -2.25, mid: -0.28, down: 1.12, tuck: [1, 0.4, 2], need: [10.7, 5.2] };
        l.unit = min(38, floor(min(W / l.need[0], H / l.need[1]) * 2) / 2);
        const spare = W - l.need[0] * l.unit;
        l.screen = !tall && spare >= 104;    // room for the little monitor
        l.cx = round(W / 2 - l.mid * l.unit + (l.screen ? min(62, spare * 0.36) : 0));
        l.cy = round(H - l.down * l.unit - (tall ? 9 : 13));
        l.sp = sin(l.pitch);
        l.cp = cos(l.pitch);
        const u = l.unit;
        l.carry = l.bin.h + 0.24;            // height of the fingertips on the way
        // on the tall picture the camera hangs higher, or it would cover the claw at the back of the tray;
        // its post stays short enough to fit under the top edge
        const high = tall ? 4.5 : 3.3;
        l.mast = { x: l.tray.x + l.mast[0], z: l.tray.z + l.mast[1], h: high };
        l.mast.post = min(high, (l.cy + l.mast.z * l.sp * u - 7) / (l.cp * u));
        l.home = { x: l.tray.x + 1.5, y: l.carry, z: l.tray.z + 0.75 };
        l.bins = l.bin.xs.map((x, i) => {
            // the front of each bin lands on whole pixels, so its lettering stays sharp
            const X = (round(l.cx + x * u) - l.cx) / u;
            const top = l.cy - l.bin.h * l.cp * u;
            const front = (round(top + (l.bin.z + 0.42) * l.sp * u) - top) / (l.sp * u);
            return { ...BINS[i], x: X, z: front - 0.42 };
        });
        return l;
    }

    // ---------------- bins ----------------
    // The writing on the front is part of the 3D scene, so the arm can pass in front of it.
    const flatRamp = hex => { const c = u32(hex); return [c, c, c, c, c]; };
    const bins = BINS.map(b => ({ count: 0, hop: 0, pop: 0, flat: { plate: flatRamp(b.plate), ink: flatRamp(b.ink), num: flatRamp(b.id === 'paper' ? '#6e3b1f' : '#ffffff') }, meshes: null, mask: null }));
    const BIN_D = 0.84;

    function binMask(i) {
        const wide = round(lay.bin.w * lay.unit / 2) * 2;
        const high = max(4, round(lay.bin.h * lay.cp * lay.unit));
        const m = bins[i].mask = { wide, high, px: new Uint8Array(wide * high) };
        const put = v => (x, y) => { if (x >= 0 && y >= 0 && x < wide && y < high) m.px[y * wide + x] = v; };
        const label = BINS[i].name.toUpperCase();
        const y0 = high > 20 ? 3 : 1;
        for (let y = y0 - 1; y < y0 + 6; y += 1) for (let x = 2; x < wide - 2; x += 1) put(1)(x, y);
        letters(label, ceil((wide - textWidth(label)) / 2), y0, put(2));
        const n = String(bins[i].count);
        const big = high > 20 ? 2 : 1;
        const left = round((wide - textWidth(n) * big) / 2);
        const y1 = y0 + 5 + (big > 1 ? 4 : 3);
        letters(n, 0, 0, (x, y) => { for (let a = 0; a < big; a += 1) for (let b = 0; b < big; b += 1) put(3)(left + x * big + a, y1 + y * big + b); });
    }

    function buildBins() {
        const h = lay.bin.h, w = lay.bin.w / 2, d = BIN_D / 2, t = 0.08;
        lay.bins.forEach((b, i) => {
            const s = bins[i];
            const f = shape(), out = shape(), rim = shape(), inside = shape();
            face(f, [[-w, 0, d], [w, 0, d], [w, h, d], [-w, h, d]]);
            face(out, [[w, 0, d], [w, 0, -d], [w, h, -d], [w, h, d]]);
            face(out, [[-w, 0, -d], [-w, 0, d], [-w, h, d], [-w, h, -d]]);
            const o = [[-w, d], [w, d], [w, -d], [-w, -d]], n = [[-w + t, d - t], [w - t, d - t], [w - t, -d + t], [-w + t, -d + t]];
            o.forEach((a, k) => {
                const c = o[(k + 1) % 4], e = n[(k + 1) % 4], g = n[k];
                face(rim, [[a[0], h, a[1]], [c[0], h, c[1]], [e[0], h, e[1]], [g[0], h, g[1]]]);
                face(inside, [[e[0], 0.05, e[1]], [g[0], 0.05, g[1]], [g[0], h, g[1]], [e[0], h, e[1]]]);
            });
            face(inside, [[n[0][0], 0.05, n[0][1]], [n[1][0], 0.05, n[1][1]], [n[2][0], 0.05, n[2][1]], [n[3][0], 0.05, n[3][1]]]);
            const dark = b.ramp.slice(0, 2);
            s.dark = [dark[0], dark[0], dark[0], dark[1], dark[1]];
            const uw = lay.unit, uh = lay.unit * lay.cp;
            s.meshes = [
                {
                    shape: f, ramp: b.ramp, tex: (x, y) => {
                        const m = s.mask;
                        const v = m.px[clamp(floor((h - y) * uh + 0.02), 0, m.high - 1) * m.wide + clamp(floor(x * uw + m.wide / 2), 0, m.wide - 1)];
                        return v ? (v === 1 ? s.flat.plate : v === 2 ? s.flat.ink : s.flat.num) : null;
                    }
                },
                { shape: out, ramp: b.ramp }, { shape: rim, ramp: b.ramp }, { shape: inside, ramp: s.dark }
            ];
            binMask(i);
        });
    }
    const HOP = [0, 2, 3, 3, 2, 0, 0, 1, 1, 0];
    function drawBins(v) {
        lay.bins.forEach((b, i) => {
            const s = bins[i];
            const up = s.hop > 0 ? HOP[floor((1 - s.hop) * HOP.length)] || 0 : 0;
            const m = M.move(b.x, up / (lay.unit * lay.cp), b.z);
            s.meshes.forEach(x => v.draw(x, m, { part: 10 + i }));
        });
    }

    // ---------------- moving the arm ----------------
    // speeds up, cruises, slows down, like a real controller's trapezoid
    const ease = t => { const a = 0.3; if (t <= 0) return 0; if (t >= 1) return 1; const v = 1 / (1 - a); return t < a ? (v * t * t) / (2 * a) : t > 1 - a ? 1 - (v * (1 - t) * (1 - t)) / (2 * a) : v * (t - a / 2); };
    const OPEN = 0.6;
    const arm = { p: { x: 0, y: 1, z: 2 }, r: 0.3, yaw: 0, v: { x: 0, y: 0, z: 0 }, job: null, queue: [], drift: null, parts: null };
    // the angle around the shoulder, growing from the right, over the front, to the left
    const around = p => { const a = atan2(p.z, p.x); return a < -PI / 2 ? a + PI * 2 : a; };

    // closed-form inverse kinematics for two flat links, as in the project's report
    function joints(p) {
        const L = lay.reach;
        const r = clamp(hypot(p.x, p.z), 0.7, L * 2 - 0.001);
        const inner = acos(r / (2 * L));     // the links are equally long
        return { shoulder: around(p) - inner, elbow: inner * 2 };
    }

    // a way from a to b: up, around the base, down. It gives a point for every k from 0 to 1.
    function route(a, b, top) {
        const Y = max(top, a.y, b.y);
        const up = Y - a.y, down = Y - b.y;
        const fa = around(a), fb = around(b), ra = hypot(a.x, a.z), rb = hypot(b.x, b.z);
        const across = hypot((fb - fa) * (ra + rb) / 2, rb - ra) || 0.001;
        // tuck the arm in on a long swing, and on the long bench come in along the row of bins,
        // over their openings and not in front of their names
        const [most, rate, late] = lay.tuck;
        const swing = abs(fb - fa);
        let dip = min(most, swing * rate) * clamp((min(ra, rb) - 1.2) / 0.6, 0, 1);
        const gate = around(lay.bins[0]) - 0.04;
        if (!lay.tall && min(fa, fb) < gate && max(fa, fb) > 2.2) {
            const g = (max(fa, fb) - gate) / swing;
            dip = max(0, (mix(fa > fb ? ra : rb, fa > fb ? rb : ra, g) - 1.82) / sin(PI * g ** late));
        }
        const length = up * 0.7 + across + down * 0.7;
        const s0 = up * 0.7, s1 = length - down * 0.7;
        return {
            length, across,
            at(k) {
                const s = k * length;
                const m = ease((s - s0) / (s1 - s0));
                const f = mix(fa, fb, m), r = mix(ra, rb, m) - sin(PI * (fb < fa ? m ** late : 1 - (1 - m) ** late)) * dip;
                const y = s < up ? mix(a.y, Y, smooth(s / (up || 1))) : s > length - down ? mix(Y, b.y, smooth((s - length + down) / (down || 1))) : Y;
                return { x: cos(f) * r, y, z: sin(f) * r, m };
            }
        };
    }

    // queue a move. `yaw` turns the claw, `r` is how far the fingers are apart at the end.
    function go(to, { top = lay.carry, r, yaw, speed = 7, then, early = false } = {}) { arm.queue.push({ to, top, r, yaw, speed, then, early }); }
    function grip(r, seconds, then) { arm.queue.push({ r, seconds, then }); }
    function halt() {
        // let the last speed run out instead of stopping dead
        arm.p = tips();
        arm.off = null;
        arm.drift = { v: arm.v, t: 0 };
        arm.job = null;
        arm.queue = [];
    }
    const quarter = a => { let t = a % (PI / 2); if (t > PI / 4) t -= PI / 2; if (t < -PI / 4) t += PI / 2; return t; };

    function moveArm(dt) {
        const was = tips();
        let left = dt;
        for (let guard = 0; left > 1e-6 && guard < 8; guard += 1) {
            if (!arm.job) {
                const q = arm.queue.shift();
                if (!q) break;
                const way = q.to ? route(arm.p, q.to, q.top) : null;
                arm.job = { ...q, way, t: 0, T: way ? max(0.28, way.length / q.speed + 0.16) : q.seconds, r0: arm.r, yaw0: arm.yaw };
            }
            const j = arm.job;
            const use = min(left, j.T - j.t);
            j.t += use;
            left -= use;
            const k = ease(j.t / j.T);
            j.k = k;
            if (j.way) {
                arm.p = j.way.at(k);
                if (j.yaw !== undefined) arm.yaw = j.yaw0 + (j.yaw - j.yaw0) * arm.p.m;
            }
            // the fingers open early on the way to a thing, so they are clear before they come down
            if (j.r !== undefined) arm.r = mix(j.r0, j.r, j.early ? smooth(k * 2) : k);
            if (j.t < j.T - 1e-6) break;
            arm.job = null;
            j.then?.();
        }
        if (arm.drift) {
            const d = arm.drift;
            d.t += dt;
            const f = d.t < 0.3 ? d.t * (1 - d.t / 0.3) ** 2 : 0;
            arm.off = { x: d.v.x * f, y: max(0, d.v.y) * f, z: d.v.z * f };
            if (d.t >= 0.3) arm.drift = arm.off = null;
        }
        const now = tips();
        if (dt > 0) arm.v = { x: (now.x - was.x) / dt, y: (now.y - was.y) / dt, z: (now.z - was.z) / dt };
    }
    const tips = () => (arm.off ? { x: arm.p.x + arm.off.x, y: arm.p.y + arm.off.y, z: arm.p.z + arm.off.z } : arm.p);

    const NO_SHADOW = { shadow: false };
    function drawArm(v) {
        const p = tips();
        const q = joints(p);
        const A = arm.parts;
        const put = (list, m) => list.forEach(x => v.draw(x, m, x.quiet ? NO_SHADOW : undefined));
        put(A.still, M.id());
        put(A.carriage, M.move(0, p.y + CARRIAGE, 0));
        const one = M.mul(M.move(0, p.y + LINK1, 0), M.ry(-q.shoulder));
        put(A.link1, one);
        const two = M.mul(one, M.move(lay.reach, LINK2 - LINK1, 0), M.ry(-q.elbow));
        put(A.link2, two);
        const claw = M.mul(M.move(p.x, p.y, p.z), M.ry(-arm.yaw));
        put(A.claw, claw);
        const open = spread(arm.r + 0.05);
        for (let i = 0; i < 4; i += 1) v.draw(A.finger, M.mul(claw, M.ry((i * PI) / 2), M.move(PIVOT, TIPS, 0), M.rz(open)));
    }

    // ---------------- the bench ----------------
    const THEMES = {
        light: { wall: '#b4d2d0', dot: '#a3c4c3', wall2: '#9fc0bf', bench: '#ecd3a8', grain: '#ddbd8b', shine: '#f7e5c6', edge: '#b88a55', edge2: '#8e6338', drop: '#cfae7c', paper: '#f7f5ea', line: '#7ba7a6', case: '#e8edf0', case2: '#b9c7d1' },
        dark: { wall: '#1c2745', dot: '#24315a', wall2: '#162039', bench: '#54465f', grain: '#483a54', shine: '#66546f', edge: '#382c44', edge2: '#291f35', drop: '#41344d', paper: '#22456b', line: '#6fa8d8', case: '#4a5878', case2: '#333f5e' }
    };
    const TRAY = { floor: ramp('#262b3f', '#2f3650', '#39415d'), rim: u32('#566079'), rimHi: u32('#7d89a3'), rimLo: u32('#232738'), inner: u32('#1c1f30'), rib: u32('#454e6c'), line: u32(kit.PALETTE.k) };
    let bench = null;
    let monitor = null;                      // where the little screen's picture goes

    // the round tray, seen from `sp` up (1 is straight down); high is the rim's height in pixels
    function paintTray(L, cx, cy, r, rim, sp, high) {
        const ell = (x, y, q) => hypot(x - cx + 0.5, (y - cy + 0.5) / sp) / q;
        const R = r + rim;
        for (let y = floor(cy - R * sp - high - 2); y <= cy + R * sp + 3; y += 1) {
            for (let x = floor(cx - R - 2); x <= cx + R + 2; x += 1) {
                const low = ell(x, y, R), top = ell(x, y + high, R), hole = ell(x, y + high, r), flat = ell(x, y, r);
                if (low > 1 && top > 1) {
                    if (ell(x, y, R + 1.2) <= 1 || ell(x, y + high, R + 1.2) <= 1) L.set(x, y, TRAY.line);
                    continue;
                }
                if (hole <= 1) {
                    if (flat <= 1) {
                        const lit = 1.2 - (x - cx) / r * 0.7 - (y - cy) / (r * sp) * 0.7;
                        L.set(x, y, abs(x - cx) < 1 || abs(y - cy) < 1 ? TRAY.rib : pick(TRAY.floor, clamp(lit, 0, 2), x, y));
                    } else L.set(x, y, TRAY.inner);
                } else if (top <= 1) L.set(x, y, (hole < 1.03 || top > 0.985) && y + high < cy ? TRAY.rimHi : TRAY.rim);
                else L.set(x, y, TRAY.rimLo);
            }
        }
    }

    function paintBench() {
        const T = THEMES[isDark() ? 'dark' : 'light'];
        const L = bitmap(W, H);
        const c = Object.fromEntries(Object.entries(T).map(([k, v]) => [k, u32(v)]));
        const u = lay.unit;
        const back = round(lay.cy + lay.wall * lay.sp * u);
        const front = H - (lay.tall ? 5 : 7);
        const rnd = rng(11);
        const fill = (x, y, w, h, col) => { for (let b = y; b < y + h; b += 1) for (let a = x; a < x + w; a += 1) L.set(a, b, col); };
        fill(0, 0, W, back, c.wall);
        for (let y = 4; y < back - 3; y += 8) for (let x = 4 + (round(lay.cx) % 8); x < W; x += 8) L.set(x, y, c.dot);
        fill(0, back - 3, W, 3, c.wall2);
        fill(0, back, W, front - back, c.bench);
        fill(0, back, W, 1, c.edge2);
        fill(0, back + 1, W, 2, c.drop);
        // boards, narrower toward the back
        for (let y = back + 9, step = 13; y < front - 2; y += step, step += 1.4) {
            const yy = round(y);
            fill(0, yy, W, 1, c.grain);
            for (let x = floor(rnd() * 40); x < W; x += 34 + floor(rnd() * 60)) fill(x, yy + 3 + floor(rnd() * 6), 5 + floor(rnd() * 14), 1, rnd() < 0.4 ? c.shine : c.grain);
        }
        fill(0, front - 1, W, 1, c.shine);
        fill(0, front, W, H - front, c.edge);
        fill(0, H - 2, W, 2, c.edge2);

        const tx = lay.cx + lay.tray.x * u, ty = lay.cy + lay.tray.z * lay.sp * u;
        // its shadow on the bench, then the tray
        for (let y = -40; y < 60; y += 1) for (let x = -90; x < 100; x += 1) if (hypot(x - 3, (y - 3) / lay.sp) < (lay.tray.r + 0.2) * u) L.set(tx + x, ty + y, c.drop);
        paintTray(L, tx, ty, lay.tray.r * u, 0.15 * u, lay.sp, max(2, round(0.13 * lay.cp * u)));

        monitor = null;
        if (lay.screen) paintMonitor(L, c, fill, back);
        if (!lay.tall && back > 78 && W - (lay.cx + 2.2 * u) > 108) paintPlan(L, c, fill, round(W - max(100, (W - lay.cx - 2.2 * u) * 0.5 + 46)), 12);
        bench = L.done();
    }

    // the camera's picture, on a screen beside the tray
    function paintMonitor(L, c, fill, back) {
        const w = 96, h = 74;
        const x = max(8, round((lay.cx + (lay.tray.x - lay.tray.r - 0.4) * lay.unit - w) / 2)), y = back - 40;
        const line = TRAY.line;
        const foot = y + h + 17;
        fill(x + 24, foot + 1, 56, 4, c.drop);
        fill(x + 22, foot - 3, w - 44, 5, line);
        fill(x + 23, foot - 2, w - 46, 2, c.case);
        fill(x + 23, foot, w - 46, 1, c.case2);
        fill(x + w / 2 - 7, y + h, 14, 15, line);
        fill(x + w / 2 - 6, y + h, 12, 14, c.case2);
        fill(x - 1, y, w + 2, h, line);
        fill(x, y - 1, w, h + 2, line);
        fill(x, y, w, h, c.case);
        fill(x, y + h - 3, w, 3, c.case2);
        fill(x + 3, y + 3, w - 6, h - 12, line);
        fill(x + w - 8, y + h - 6, 3, 2, u32('#38b764'));
        letters('CAMERA', x + 5, y + h - 7, (a, b) => L.set(a, b, u32(isDark() ? '#c6d3dd' : '#566c86')));
        monitor = { x: x + 4, y: y + 4, w: w - 8, h: h - 14 };
    }

    // a drawing pinned to the wall: the arm from above and its ways to the four bins
    function paintPlan(L, c, fill, x, y) {
        const w = 92, h = 58;
        fill(x + 2, y + 2, w, h, c.wall2);
        fill(x - 1, y - 1, w + 2, h + 2, c.line);
        fill(x, y, w, h, c.paper);
        for (let b = y + 6; b < y + h; b += 6) for (let a = x + 6; a < x + w; a += 6) L.set(a, b, c.dot);
        [[x + 3, y + 3], [x + w - 5, y + 3]].forEach(([a, b]) => fill(a, b, 2, 2, u32('#e0433f')));
        const X = x + 46, Y = y + 35;
        for (let a = 0; a < 360; a += 4) L.set(X + cos(a * PI / 180) * 38, Y + sin(a * PI / 180) * 19, c.line);
        [[58, 47], [66, 44], [73, 39], [77, 32]].forEach(([a, b], i) => {
            const col = u32(BINS[i].id === 'landfill' ? '#7690a6' : BINS[i].hex);
            for (let k = 0; k <= 1; k += 0.02) {
                const t = 1 - k;
                L.set(x + t * t * 14 + 2 * t * k * (30 + i * 12) + k * k * a, y + t * t * 35 + 2 * t * k * (64 - i * 2) + k * k * b, col);
            }
            fill(x + a - 2, y + b - 2, 5, 5, c.line);
            fill(x + a - 1, y + b - 1, 3, 3, col);
        });
        const bar = (x1, y1, x2, y2, col) => { for (let k = 0; k <= 1; k += 0.02) { L.set(mix(x1, x2, k), mix(y1, y2, k), col); L.set(mix(x1, x2, k), mix(y1, y2, k) + 1, col); } };
        bar(X, Y, x + 32, y + 45, c.line);
        bar(x + 32, y + 45, x + 15, y + 35, u32('#ea5843'));
        fill(X - 3, Y - 3, 7, 6, u32('#2f9a58'));
        letters('PLAN', x + 9, y + 4, (a, b) => L.set(a, b, c.line));
    }

    // ---------------- the picture: one camera for the visitor, one for the robot ----------------
    let view = null;                         // what the visitor sees
    let eye = null;                          // what the camera sees: straight down, on the little screen or the whole stage
    let mast = null;
    let seeing = false;                      // the stage shows the robot's view

    // the camera on its mast, reaching over the middle of the tray from the side the arm never uses
    function buildMast() {
        const { x, z, h, post } = lay.mast;
        const { x: X, z: Z } = lay.tray;
        const reach = hypot(X - x, Z - z), a = atan2(Z - z, X - x);
        const boom = M.mul(M.move(x, post, z), M.ry(-a), M.rz(atan2(h - post, reach) - PI / 2));
        const long = hypot(reach, h - post) - 0.2;
        const eyeRing = ramp('#1d5a72', '#2f8ea8', '#41a6f6', '#73eff7', '#73eff7');
        return [
            { shape: turned([[0, 0], [0.34, 0], [0.34, 0.07], [0.2, 0.12], [0, 0.12]], 14), ramp: RAMPS.black, m: M.move(x, 0, z) },
            { shape: join(at(cylinder(0.085, post, 10), x, post / 2, z), baked(turned([[0, -0.085], [0.085, -0.085], [0.085, long], [0, long]], 10), boom)), ramp: RAMPS.black, m: M.id() },
            { shape: box(0.58, 0.26, 0.38), ramp: RAMPS.white, m: M.move(X, h - 0.1, Z) },
            { shape: turned([[0, -0.4], [0.16, -0.4], [0.16, -0.3], [0.12, -0.3], [0.12, -0.1], [0, -0.1]], 12), ramp: RAMPS.dark, m: M.move(X, h - 0.06, Z), tex: (px, py) => (py < -0.33 ? eyeRing : null) }
        ];
    }

    function buildEye() {
        eye = null;
        let area = monitor;
        if (seeing) area = lay.tall ? { x: 0, y: 0, w: W, h: H - round(118 / scale) } : { x: 0, y: 0, w: round(W * (W < 400 ? 0.52 : 0.56)), h: H };
        json.style.left = seeing && !lay.tall ? `${area.w * scale}px` : '';
        if (!area) return;
        const unit = floor(min(area.w, area.h) / (seeing ? 3.5 : 3.3) * 2) / 2;
        const ex = round(area.w / 2 - lay.tray.x * unit), ey = round(area.h / 2 - lay.tray.z * unit);
        const v = P3.view({ w: area.w, h: area.h, unit, cx: ex, cy: ey, pitch: PI / 2 - 1e-4, light: [-0.4, 1.05, 0.44] });
        v.begin();
        const T = THEMES[isDark() ? 'dark' : 'light'];
        const L = bitmap(area.w, area.h);
        L.buf.fill(u32(T.bench));
        const grain = u32(T.grain);
        for (let y = 5; y < area.h; y += 14) for (let x = 0; x < area.w; x += 1) L.set(x, y, grain);
        paintTray(L, area.w / 2, area.h / 2, lay.tray.r * unit, 0.15 * unit, 1, 0);
        eye = { ...area, v, floor: L.done(), out: document.createElement('canvas'), wait: 0 };
        eye.out.width = area.w;
        eye.out.height = area.h;
    }

    function buildScene() {
        lay = layout();
        root.classList.toggle('is-tall', lay.tall);
        view = P3.view({ w: W, h: H, unit: lay.unit, cx: lay.cx, cy: lay.cy, pitch: lay.pitch, light: [-0.4, 1.05, 0.44], floor: [round(lay.cy + lay.wall * lay.sp * lay.unit) + 3, H] });
        view.begin();                        // so that project() knows the camera
        arm.parts = buildArm(lay.reach);
        mast = buildMast();
        buildBins();
        paintBench();
        buildEye();
    }

    // ---------------- things ----------------
    // state: air (falling onto the tray), tray, held (in the claw), bin (falling into a bin)
    let things = [];
    let serial = 0;
    let clock = 0;
    let sorted = 0;
    let task = null;                         // { thing, phase, t, way }
    let scan = null;
    let ask = null;                          // { thing, t }: it wants to know which bin
    let drag = null;
    let taught = {};                         // answers the visitor gave, by kind
    const tray = p => hypot(p.x - lay.tray.x, p.z - lay.tray.z);
    const size = t => KINDS[t.kind].size;
    const wide = t => max(size(t)[0], size(t)[2]);
    const isFree = (t, x, z) => tray({ x, z }) <= lay.tray.r - 0.36
        && things.every(o => o === t || o.state === 'held' || o.state === 'bin' || hypot(o.x - x, o.z - z) > max(0.92, (wide(t) + wide(o)) * 0.96))
        && !(arm.p.y < 0.9 && hypot(arm.p.x - x, arm.p.z - z) < 0.5 + wide(t));

    // how far a place is from the links, seen from above
    function overhead(d) {
        const p = tips(), q = joints(p), ex = cos(q.shoulder) * lay.reach, ez = sin(q.shoulder) * lay.reach;
        const to = (ax, az, bx, bz) => { const k = clamp(((d.x - ax) * (bx - ax) + (d.z - az) * (bz - az)) / (lay.reach * lay.reach), 0, 1); return hypot(d.x - mix(ax, bx, k), d.z - mix(az, bz, k)); };
        return min(to(0, 0, ex, ez), to(ex, ez, p.x, p.z));
    }

    function spot(t) {
        let best = null, score = -9;
        for (let i = 0; i < 90; i += 1) {
            const a = Math.random() * PI * 2, r = sqrt(Math.random()) * (lay.tray.r - 0.38);
            const x = lay.tray.x + cos(a) * r, z = lay.tray.z + sin(a) * r;
            if (!isFree(t, x, z)) continue;
            // far from the others, and not where the arm is in the way
            const near = things.reduce((n, o) => min(n, hypot(o.x - x, o.z - z)), 1.6) + Math.random() * 0.4 - (overhead({ x, z }) < 0.6 ? 2 : 0);
            if (near > score) { score = near; best = { x, z }; }
        }
        return best;
    }

    function add(kind, { x, z, mine = false } = {}) {
        const K = KINDS[kind];
        const known = taught[kind] !== undefined;
        const [lo, hi] = known ? [0.88, 0.94] : K.sure;
        const t = { id: serial += 1, kind, x: 0, y: 2.1, z: 0, vy: 0, yaw: (Math.random() - 0.5) * 1.9, state: 'air', mine, seen: 0, lock: 0, conf: lo + Math.random() * (hi - lo), bin: null, scale: 1 };
        const place = x !== undefined && isFree(t, x, z) ? { x, z } : spot(t);
        if (!place || things.filter(o => o.state !== 'bin').length > 4) return null;
        Object.assign(t, place);
        things.push(t);
        return t;
    }

    const toBin = i => ({ x: lay.bins[i].x, y: lay.carry + 0.02, z: lay.bins[i].z });
    const right = t => (taught[t.kind] !== undefined ? taught[t.kind] : KINDS[t.kind].bin);
    const unsure = t => KINDS[t.kind].unsure && taught[t.kind] === undefined;

    // the dots of the planned way, evenly spaced; each knows when the claw gets there
    function planWay(t) {
        const from = { x: t.x, y: KINDS[t.kind].grab, z: t.z };
        const way = route(from, toBin(t.bin), lay.carry);
        const dots = [];
        let last = from, far = 0;
        const gap = lay.tall ? 0.3 : 0.24;
        for (let k = 0.01; k < 0.985; k += 0.01) {
            const p = way.at(k);
            far += hypot(p.x - last.x, p.y - last.y, p.z - last.z);
            last = p;
            if (far >= gap) { far -= gap; dots.push({ ...p, k }); }
        }
        return dots;
    }

    // ---------------- what it does ----------------
    const hover = () => ({ ...lay.home });
    function start(t) { task = { thing: t, phase: 'decide', t: 0, way: null }; }
    function plan() {
        task.phase = 'plan';
        task.t = 0;
        task.way = planWay(task.thing);
    }
    // how to stand the claw: across a long thing, and wherever its neighbours leave most room for a round one.
    // a quarter turn looks the same, so take the nearest
    function stance(t) {
        const K = KINDS[t.kind];
        if (!K.round) return arm.yaw + quarter(t.yaw + K.turn - arm.yaw);
        const tight = a => things.reduce((n, o) => {
            if (o === t || o.state !== 'tray') return n;
            const off = abs(quarter(atan2(o.z - t.z, o.x - t.x) - a));
            return n + (1 - off / (PI / 4)) * max(0, 1.5 - hypot(o.x - t.x, o.z - t.z));
        }, abs(quarter(a - arm.yaw)) * 0.05);
        let best = 0;
        for (let a = 0; a < PI / 2; a += PI / 24) if (tight(a) < tight(best)) best = a;
        return arm.yaw + quarter(best - arm.yaw);
    }

    function pickUp() {
        const t = task.thing;
        const K = KINDS[t.kind];
        task.phase = 'pick';
        halt();
        const yaw = stance(t);
        go({ x: t.x, y: K.grab, z: t.z }, { r: min(OPEN, K.r + 0.2), yaw, early: true, then: () => { t.gripped = true; } });
        grip(K.r, 0.17, () => {
            t.state = 'held';
            t.hold = t.yaw - arm.yaw;
            task.phase = 'place';
            // turn it on the way so that the long side fits the bin
            let turn = -t.yaw % PI;
            if (turn > PI / 2) turn -= PI;
            if (turn < -PI / 2) turn += PI;
            go(toBin(t.bin), { yaw: arm.yaw + turn, speed: 6 });
            grip(OPEN * 0.9, 0.13, () => letGo(t));
        });
    }
    function letGo(t) {
        t.state = 'bin';
        t.vy = 0;
        task = null;
        go(hover(), { r: 0.34, speed: 6 });
    }

    // somebody moved the thing it was going for
    function disturb(t) {
        if (!task || task.thing !== t || task.phase === 'place') return;
        task.phase = 'moved';
        halt();
        go({ x: arm.p.x, y: lay.carry, z: arm.p.z }, { r: OPEN, speed: 4 });
    }
    function settle(t) {
        if (task?.phase !== 'moved' || task.thing !== t) return;
        if (t.bin === null) { task.phase = 'decide'; task.t = 0; return; }
        plan();
        say('It moved, so the arm planned again.');
    }

    function wonder(t) {
        t.asking = true;
        ask = { thing: t, t: 0 };
        showAsk();
    }
    function answer(i, byVisitor = true) {
        if (!ask) return;
        const t = ask.thing;
        ask = null;
        hideAsk();
        t.asking = false;
        t.bin = i;
        if (byVisitor) {
            taught[t.kind] = i;
            tell(`Thanks. ${KINDS[t.kind].name}: ${BINS[i].name.toLowerCase()}. It will remember.`, true);
        } else tell('No answer, so landfill, the safe choice.');
        if (still) drop(t, i);
        else if (frozen()) skip(() => t.gone || ask);
    }

    function look(dt) {
        const fresh = things.some(t => t.state === 'tray' && !t.seen);
        if (!scan && fresh) scan = { t: 0 };
        if (scan) {
            scan.t += dt / 0.75;
            const z = lay.tray.z - lay.tray.r + scan.t * lay.tray.r * 2;
            things.forEach(t => { if (t.state === 'tray' && !t.seen && t.z < z) t.seen = clock; });
            if (scan.t >= 1.1) scan = null;
        }
        things.forEach(t => { if (t.seen) t.lock = min(1, t.lock + dt / 0.22); });
    }

    const STEPS = [...root.querySelectorAll('[data-step]')];
    let lit = null;
    function show(step) {
        if (step === lit) return;
        lit = step;
        STEPS.forEach((el, i) => {
            el.classList.toggle('is-on', i === step);
            el.classList.toggle('is-done', step !== null && i < step);
        });
    }

    let rest = 0;
    function think(dt) {
        if (ask) {
            const others = things.some(t => t.state !== 'bin' && !t.asking && !unsure(t));
            if (!others && !drag) ask.t += dt;
            if (ask.t > 10) answer(LANDFILL, false);
        }
        if (!task) {
            const next = things.find(t => t.state === 'tray' && t.seen && t.lock >= 1 && !t.asking && !t.drag && !t.slide && !(ask && unsure(t)));
            if (next) start(next);
            else {
                show(scan ? 0 : ask ? 1 : null);
                if (!things.length && !arm.job) {
                    rest += dt;
                    if (rest > 3.2 && rest - dt <= 3.2) { grip(0.12, 0.14); grip(0.4, 0.14); grip(0.12, 0.14); grip(0.34, 0.2); }
                    if (rest > 9) rest = 0;
                }
                return;
            }
        }
        rest = 0;
        const t = task.thing;
        task.t += dt;
        if (task.phase === 'decide') {
            show(1);
            if (task.t > 0.2 && t.bin === null) {
                if (unsure(t)) { task = null; wonder(t); return; }
                t.bin = right(t);
                if (taught[t.kind] !== undefined) say(`It remembers: ${KINDS[t.kind].name.toLowerCase()}, ${BINS[t.bin].name.toLowerCase()}.`);
            }
            if (task.t > 0.6) plan();
        } else if (task.phase === 'plan') {
            show(2);
            if (task.t > 0.55) pickUp();
        } else if (task.phase === 'pick') show(3);
        else if (task.phase === 'place') show(4);
        else if (task.phase === 'moved') {
            show(2);
            if (t.bin !== null) task.way = planWay(t);
        }
    }

    // in the bin a thing lies just under the rim, a little smaller if it has to be, so you can see it went there
    const snug = t => min(1, (lay.bin.w / 2 - 0.12) / size(t)[0], 0.32 / size(t)[2]);
    const peek = t => lay.bin.h - 0.04 - size(t)[1] * snug(t);

    // gravity, and things that are carried
    const specks = [];
    function fall(dt) {
        things.forEach(t => {
            const K = KINDS[t.kind];
            if (t.slide) {
                t.slide.t = min(1, t.slide.t + dt / 0.36);
                const k = smooth(t.slide.t);
                t.x = mix(t.slide.x0, t.slide.x1, k);
                t.z = mix(t.slide.z0, t.slide.z1, k);
                t.y = sin(PI * k) * 0.35;
                if (t.slide.t >= 1) { t.slide = null; t.y = 0; settle(t); }
            } else if (t.state === 'air') {
                t.vy -= 17 * dt;
                t.y += t.vy * dt;
                if (t.y <= 0) {
                    t.y = 0;
                    if (t.vy < -2.4) {
                        for (let i = 0; i < 6; i += 1) specks.push({ x: t.x, z: t.z, a: i * 1.05 + t.yaw, t: 0, r: wide(t) });
                        t.vy *= -0.24;
                    } else { t.vy = 0; t.state = 'tray'; }
                }
            } else if (t.state === 'held') {
                const p = tips();
                t.x = p.x;
                t.y = p.y - K.grab;
                t.z = p.z;
                t.yaw = arm.yaw + t.hold;
            } else if (t.state === 'bin') {
                const fit = snug(t);
                const floorY = peek(t);
                t.vy -= 20 * dt;
                t.y += t.vy * dt;
                t.scale = mix(1, fit, clamp((lay.bin.h + 0.3 - t.y) / 0.3, 0, 1));
                // whatever is on top already sinks out of the way
                if (bins[t.bin].last) bins[t.bin].last.y -= 4 * dt;
                if (t.y <= floorY) { t.y = floorY; inBin(t); }
            }
        });
        things = things.filter(t => !t.gone);
        for (let i = specks.length - 1; i >= 0; i -= 1) if ((specks[i].t += dt / 0.3) >= 1) specks.splice(i, 1);
        bins.forEach(b => { b.hop = max(0, b.hop - dt / 0.42); b.pop = max(0, b.pop - dt / 0.9); });
    }
    function inBin(t) {
        const b = bins[t.bin];
        t.gone = true;
        b.last = { kind: t.kind, y: t.y, yaw: t.yaw, scale: t.scale };
        b.count += 1;
        b.hop = b.pop = 1;
        binMask(t.bin);
        sorted += 1;
        $('[data-count]').textContent = sorted;
        if (t.mine) tell(`${KINDS[t.kind].name}: ${BINS[t.bin].name.toLowerCase()} bin.`, true, true);
        if (!things.some(o => !o.gone && o !== t)) empty();
    }

    // things arrive by themselves a couple of times, then it waits for the visitor
    const ROUNDS = [['banana', 'bottle', 'news'], ['apple', 'chips', 'cup'], ['carton', 'spoon']];
    let rounds = 0;
    let invited = false;
    let touched = false;                     // the visitor has put something on the tray
    let coming = [];                         // [seconds until it drops, kind]
    function empty() {
        if (coming.length) return;
        if (!touched && rounds < ROUNDS.length) bring(1.5);
        else if (!invited) {
            invited = true;
            say('The tray is empty. Your turn.', 4000);
        }
    }
    function bring(after) {
        ROUNDS[rounds % ROUNDS.length].forEach((kind, i) => coming.push([after + i * 0.32, kind]));
        rounds += 1;
    }

    function advance(dt) {
        clock += dt;
        coming = coming.filter(c => { c[0] -= dt; if (c[0] > 0) return true; add(c[1]); return false; });
        look(dt);
        think(dt);
        moveArm(dt);
        fall(dt);
    }
    function step(dt) {
        dt = min(dt, 0.05);
        advance(dt);
        draw(dt);
    }
    // the same work without the show: on to where `ready` says so, then one picture
    function skip(ready, most = 40) {
        for (let n = 0; n < most * 30 && !ready(); n += 1) advance(1 / 30);
        specks.length = flip = 0;
        bins.forEach(b => { b.hop = b.pop = 0; });
        if (eye) eye.wait = 0;
        draw();
    }
    const planned = () => !coming.length && !scan && (ask || (task?.phase === 'plan' && task.t > 0.45));

    // ---------------- drawing ----------------
    const pellets = Object.fromEntries([...BINS.map(b => b.hex), '#ffffff'].map(hex => [hex, { shape: box(0.075, 0.075, 0.075), ramp: flatRamp(hex), glow: true }]));
    const place = t => M.mul(M.move(t.x, t.y, t.z), M.ry(-t.yaw), M.scale(t.scale || 1));
    const drawThing = (v, t) => mesh(t.kind).forEach(m => v.draw(m, place(t), { part: 100 + t.id }));
    const waySeen = () => (!task?.way || task.phase === 'moved' ? 1 : task.phase === 'plan' ? smooth(task.t / 0.42) : 1);

    function drawScene(dt) {
        const v = view;
        v.begin();
        mast.forEach(m => v.draw(m, m.m));
        drawBins(v);
        bins.forEach((b, i) => { if (b.last) mesh(b.last.kind).forEach(m => v.draw(m, M.mul(M.move(lay.bins[i].x, b.last.y, lay.bins[i].z), M.ry(-b.last.yaw), M.scale(b.last.scale)), { shadow: false, part: 90 + i })); });
        things.forEach(t => drawThing(v, t));
        if (task?.way) {
            const shown = waySeen() * task.way.length;
            // the claw eats the dots as it goes along
            const gone = task.phase !== 'place' || arm.queue[0]?.to ? 0 : arm.job?.way ? arm.job.k || 0 : 1;
            const beat = floor(clock * 14) % 7;
            // the way goes through the air the links are in; leave out the dots they would swallow
            const low = tips().y + LINK2 - 0.3;
            task.way.forEach((d, i) => {
                if (i > shown || d.k <= gone + 0.02) return;
                if (d.y > low && overhead(d) < 0.32) return;
                v.draw(pellets[i % 7 === beat ? '#ffffff' : BINS[task.thing.bin].hex], M.move(d.x, d.y, d.z), { part: 60 });
            });
        }
        drawArm(v);
        v.end();
        ctx.drawImage(bench, 0, 0);
        if (eye) {
            eye.wait -= dt;
            if (eye.wait <= 0) { eye.wait = 0.12; drawEye(); }
            ctx.drawImage(eye.out, eye.x, eye.y);
        }
        ctx.drawImage(v.canvas, 0, 0);
        specks.forEach(s => {
            const p = v.project(s.x + cos(s.a) * (s.r + s.t * 0.22), 0.03 + sin(PI * s.t) * 0.1, s.z + sin(s.a) * (s.r + s.t * 0.22));
            ctx.fillStyle = s.t < 0.5 ? '#c6d3dd' : '#7d89a3';
            ctx.fillRect(round(p.x), round(p.y), 1, 1);
        });
        if (scan && scan.t <= 1) beam(v);
        boxes(ctx, v, W, H);
        bins.forEach((b, i) => {
            if (!b.pop) return;
            const p = v.project(lay.bins[i].x, lay.bin.h, lay.bins[i].z);
            const y = round(p.y - 8 - (1 - b.pop) * 10);
            tag(ctx, '1', round(p.x) - 2, y, BINS[i].hex, W, H, true);
        });
        if (ask && !still) question(v);
    }

    // the scan: dotted rays from the lens to a line that crosses the tray
    function beam(v) {
        const z = -1 + scan.t * 2;
        const half = sqrt(max(0, 1 - z * z)) * lay.tray.r;
        const lens = v.project(lay.tray.x, lay.mast.h - 0.44, lay.tray.z);
        const a = v.project(lay.tray.x - half, 0.02, lay.tray.z + z * lay.tray.r), b = v.project(lay.tray.x + half, 0.02, lay.tray.z + z * lay.tray.r);
        ctx.fillStyle = 'rgba(115, 239, 247, .28)';
        ctx.fillRect(round(a.x), round(a.y) - 2, round(b.x - a.x), 5);
        ctx.fillStyle = '#73eff7';
        ctx.fillRect(round(a.x), round(a.y), round(b.x - a.x), 1);
        for (let i = 0; i <= 6; i += 1) {
            const x = mix(a.x, b.x, i / 6);
            const n = floor(hypot(x - lens.x, a.y - lens.y) / 4);
            for (let k = 1; k < n; k += 1) ctx.fillRect(round(mix(lens.x, x, k / n)), round(mix(lens.y, a.y, k / n)), 1, 1);
        }
    }

    // where a thing is in a picture: a tight box around every corner of its mesh
    function frame(v, t) {
        const K = KINDS[t.kind];
        const all = K.points || (K.points = mesh(t.kind).flatMap(m => m.shape.p));
        const q = place(t);
        const o = v.project(q[3], q[7], q[11]);
        // the picture is flat, so three steps along the axes say where every corner lands
        const [ax, ay, bx, by, cx, cy] = [0, 1, 2].flatMap(i => { const p = v.project(q[3] + q[i], q[7] + q[4 + i], q[11] + q[8 + i]); return [p.x - o.x, p.y - o.y]; });
        let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
        for (let i = 0; i < all.length; i += 3) {
            const x = all[i] * ax + all[i + 1] * bx + all[i + 2] * cx, y = all[i] * ay + all[i + 1] * by + all[i + 2] * cy;
            if (x < x0) x0 = x;
            if (x > x1) x1 = x;
            if (y < y0) y0 = y;
            if (y > y1) y1 = y;
        }
        return { x0: round(o.x + x0) - 3, y0: round(o.y + y0) - 3, x1: round(o.x + x1) + 2, y1: round(o.y + y1) + 2 };
    }

    // a label: dark letters on the colour of the bin
    function tag(g, str, x, y, color, w, h, plus = false) {
        const n = textWidth(str) + 4 + (plus ? 4 : 0);
        const X = clamp(x, 1, w - n - 1), Y = clamp(y, 1, h - 9);
        g.fillStyle = kit.PALETTE.k;
        g.fillRect(X - 1, Y - 1, n + 2, 11);
        g.fillStyle = color;
        g.fillRect(X, Y, n, 9);
        g.fillStyle = kit.PALETTE.k;
        if (plus) { g.fillRect(X + 2, Y + 4, 3, 1); g.fillRect(X + 3, Y + 3, 1, 3); }
        write(g, str, X + 2 + (plus ? 4 : 0), Y + 2);
        return { x: X - 1, y: Y - 1, w: n + 2, h: 11 };
    }

    // confidences flicker a little from frame to frame, as they do in a real stream
    const sureness = t => clamp(t.conf + (still ? 0 : (kit.art.hash(t.id, floor(clock * 2.5), 3) - 0.5) * 0.03), 0.01, 0.99).toFixed(2);

    function boxes(g, v, w, h) {
        const placed = [];
        const list = things.filter(t => t.seen && t.lock > 0 && (t.state === 'tray') && !t.gripped);
        const aim = task && !task.thing.gripped ? task.thing : null;
        const binTop = view.project(0, lay.bin.h, lay.bin.z - BIN_D / 2).y;
        const mark = (t, f, color) => {
            // it snaps on: the corners jump in from outside
            const out = t.lock < 0.35 ? 6 : t.lock < 0.7 ? 3 : t.lock < 0.9 ? -1 : 0;
            const x0 = f.x0 - out, y0 = f.y0 - out, x1 = f.x1 + out, y1 = f.y1 + out;
            const n = max(3, round(min(x1 - x0, y1 - y0) * 0.28));
            const bar = (x, y, a, b) => g.fillRect(x, y, a, b);
            [[kit.PALETTE.k, 1], [color, 0]].forEach(([c, o]) => {
                g.fillStyle = c;
                [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]].forEach(([x, y, a, b]) => {
                    bar(a > 0 ? x : x - n + 1, y + o, n, 1);
                    bar(x + o, b > 0 ? y : y - n + 1, 1, n);
                });
                if (t === aim && !o) {
                    for (let x = x0 + n + 1; x < x1 - n; x += 2) { bar(x, y0, 1, 1); bar(x, y1, 1, 1); }
                    for (let y = y0 + n + 1; y < y1 - n; y += 2) { bar(x0, y, 1, 1); bar(x1, y, 1, 1); }
                }
            });
        };
        const paintOf = t => (t.asking || (t === aim && t.bin === null && unsure(t)) ? '#facc15' : t.bin === null ? '#f4f4f4' : BINS[t.bin].hex);
        list.forEach(t => mark(t, t.f = frame(v, t), paintOf(t)));
        // labels last, so that no box crosses one; they make way for each other
        list.sort((a, b) => (b === aim) - (a === aim) || b.asking - a.asking || a.f.y0 - b.f.y0).forEach(t => {
            if (t.lock < 0.9 || (w < 110 && t !== aim && !t.asking) || (lay.tall && v === view && t !== aim && !t.asking && (W < 200 || list.length > 1))) return;
            const K = KINDS[t.kind];
            const str = t === aim && t.bin !== null && task.phase !== 'moved' && !(w < 110) ? `${K.tag} > ${BINS[t.bin].name.toUpperCase()}` : `${K.tag} ${sureness(t)}`;
            const n = textWidth(str) + 6;
            const over = (x, y, a, b, c, d) => max(0, min(x + n, c) - max(x, a)) * max(0, min(y + 11, d) - max(y, b));
            const cost = ([x, y]) => placed.reduce((k, q) => k + over(x, y, q.x, q.y, q.x + q.w, q.y + q.h) * 8, 0)
                + list.reduce((k, o) => k + (o === t ? 0 : over(x, y, o.f.x0, o.f.y0, o.f.x1, o.f.y1) * (o === aim ? 4 : 1)), 0)
                + (v === view ? over(x, y, 0, binTop, w, h) * (lay.tall ? 2 : 0) : 0) + (y < 1 || y > h - 11 ? 900 : 0);
            // above or below its box, left or right, wherever it hides the least
            const xs = [clamp(t.f.x0 + 1, 1, w - n), clamp(t.f.x1 - n + 1, 1, w - n)];
            const ways = [t.f.y0 - 10, t.f.y1 + 2].flatMap((y, i) => xs.map((x, j) => [x, y, i * 8 + j * 3]));
            const [x, y] = ways.reduce((a, b) => (cost(b) + b[2] < cost(a) + a[2] ? b : a));
            t.top = min(y, t.f.y0);
            placed.push(tag(g, str, x, y, paintOf(t), w, h));
        });
    }

    // a question mark over the thing it is not sure about
    function question(v) {
        const t = ask.thing;
        if (!t.f || t.top === undefined || t.drag) return;
        const x = round((t.f.x0 + t.f.x1) / 2), y = max(2, t.top - 12 - (floor(clock * 3) % 2));
        ctx.fillStyle = kit.PALETTE.k;
        ctx.fillRect(x - 5, y - 1, 11, 11);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(x - 4, y, 9, 9);
        write(ctx, '?', x - 1, y + 2);
    }

    // the camera's own picture, straight down
    function drawEye() {
        const g = eye.out.getContext('2d');
        const v = eye.v;
        v.begin();
        things.forEach(t => { if (t.state !== 'bin') drawThing(v, t); });
        if (hypot(arm.p.x - lay.tray.x, arm.p.z - lay.tray.z) < lay.tray.r + 1.6) drawArm(v);
        v.end();
        g.drawImage(eye.floor, 0, 0);
        g.drawImage(v.canvas, 0, 0);
        if (scan && scan.t <= 1) {
            const y = round((scan.t * 1.1 - 0.05) * eye.h);
            g.fillStyle = 'rgba(115, 239, 247, .25)';
            g.fillRect(0, y - 6, eye.w, 6);
            g.fillStyle = '#73eff7';
            g.fillRect(0, y, eye.w, 1);
        }
        boxes(g, v, eye.w, eye.h);
        g.fillStyle = floor(clock * 1.4) % 2 ? '#e0433f' : '#5d275d';
        g.fillRect(seeing ? 8 : 3, seeing ? 8 : 3, 3, 3);
    }

    // the robot's view on the whole stage: its picture, and the message it sends to the arm
    const json = $('[data-json]');
    let sent = 0;
    function drawSeen(dt) {
        drawEye();
        ctx.fillStyle = '#10162a';
        ctx.fillRect(0, 0, W, H);
        ctx.drawImage(eye.out, 0, 0);
        const w = eye.w, h = eye.h;
        ctx.fillStyle = '#73eff7';
        [[4, 4, 1, 1], [w - 5, 4, -1, 1], [4, h - 5, 1, -1], [w - 5, h - 5, -1, -1]].forEach(([x, y, a, b]) => {
            ctx.fillRect(a > 0 ? x : x - 8, y, 9, 1);
            ctx.fillRect(x, b > 0 ? y : y - 8, 1, 9);
        });
        sent -= dt;
        if (sent <= 0) { sent = 0.2; send(); }
    }
    function send() {
        const seen = things.filter(t => t.seen && t.state === 'tray');
        const most = lay.tall ? 2 : 3;
        const brief = W < 480;               // a narrow panel gets the short form
        const near = n => (n / lay.tray.r).toFixed(2);
        const rows = seen.slice(0, most).map(t => {
            const bin = t.bin === null && (unsure(t) || t.asking) ? 'null' : `"${BINS[t.bin ?? right(t)].id}"`;
            return brief
                ? ` {"class": "${KINDS[t.kind].cls}",\n  "conf": ${sureness(t)}, "bin": ${bin}}`
                : `    { "class": "${KINDS[t.kind].cls}",\n      "conf": ${sureness(t)}, "bin": ${bin},\n      "mid": [${near(t.x - lay.tray.x)}, ${near(t.z - lay.tray.z)}] }`;
        });
        const more = seen.length > most ? `\n${brief ? ' ' : '    '}+ ${seen.length - most} more` : '';
        const text = brief
            ? `{"frame": ${floor(clock * 30)}, "detections": [\n${rows.join(',\n')}${more}\n]}`
            : `{\n  "frame": ${floor(clock * 30)},\n  "detections": [\n${rows.join(',\n')}${more}\n  ]\n}`;
        if (json.textContent !== text) json.textContent = text.replace('[\n\n', '[').replace(/\[\s*\]/, '[]');
    }

    let flip = 0;                            // counts down while the picture changes over
    function draw(dt = 0) {
        if (!view) return;
        if (seeing) drawSeen(dt);
        else drawScene(dt);
        if (flip > 0) {
            flip = max(0, flip - dt / 0.26);
            // blinds of static that open from top to bottom
            for (let y = 0; y < H; y += 4) {
                if (y / H < 1 - flip) continue;
                for (let x = 0; x < W; x += 6) {
                    ctx.fillStyle = ['#10162a', '#1d2743', '#566c86', '#73eff7'][floor(Math.random() * 3.15)];
                    ctx.fillRect(x, y, 6, 4);
                }
            }
        }
    }

    // ---------------- without motion: a still picture, and results at once ----------------
    function drop(t, i) {
        t.bin = i;
        t.yaw = 0;
        t.y = peek(t);
        t.scale = snug(t);
        things = things.filter(o => o !== t);
        const b = bins[i];
        b.last = { kind: t.kind, y: t.y, yaw: 0, scale: t.scale };
        b.count += 1;
        binMask(i);
        sorted += 1;
        $('[data-count]').textContent = sorted;
        tell(`${KINDS[t.kind].name}: ${BINS[i].name.toLowerCase()} bin.`, true);
        draw();
    }
    function pose() {
        if (!things.length) {
            const t = add('banana', { x: lay.tray.x - 0.1, z: lay.tray.z + 0.35 });
            Object.assign(t, { y: 0, yaw: 0.3, state: 'tray', seen: 1, lock: 1, conf: 0.94, bin: 0, sample: true });
            task = { thing: t, phase: 'plan', t: 9 };
            task.way = planWay(t);
        }
        show(2);
        draw();
    }

    // ---------------- words ----------------
    const sayEl = $('[data-say]');
    const status = $('[data-status]');
    let sayTimer = 0;
    function say(text, ms = 2200) {
        sayEl.textContent = text;
        sayEl.classList.add('is-on');
        clearTimeout(sayTimer);
        sayTimer = setTimeout(() => sayEl.classList.remove('is-on'), ms);
    }
    // the same, and for screen readers when the visitor asked for it; `quiet` leaves the picture alone
    function tell(text, aloud = false, quiet = false) {
        if (!quiet) say(text);
        if (aloud) status.textContent = text;
    }

    const askEl = $('[data-ask]');
    function showAsk() {
        const t = ask.thing;
        $('[data-ask-text]').textContent = `${KINDS[t.kind].name}? Only ${t.conf.toFixed(2)} sure. Which bin?`;
        sayEl.classList.remove('is-on');
        askEl.hidden = false;
        if (t.mine) status.textContent = `${KINDS[t.kind].name}: it is only ${t.conf.toFixed(2)} sure. Choose a bin.`;
    }
    function hideAsk() {
        const inside = askEl.contains(document.activeElement);
        askEl.hidden = true;
        if (inside) $('[data-kind="cup"]').focus({ preventScroll: true });
    }
    askEl.addEventListener('click', event => {
        const b = event.target.closest('[data-bin]');
        if (b) answer(Number(b.dataset.bin));
    });

    // ---------------- controls ----------------
    function give(kind, where) {
        if (!build()) return;
        touched = true;
        coming = [];
        if (still) {
            const t = { id: serial += 1, kind, conf: KINDS[kind].sure[1] - 0.02, mine: true };
            if (unsure(t)) {
                if (ask) return;
                ask = { thing: t, t: 0 };
                showAsk();
            } else drop(t, right(t));
            return;
        }
        const put = () => add(kind, { ...where, mine: true });
        let t = put();
        if (!t && frozen()) {
            // nothing would ever make room by itself, so sort what is there first
            skip(() => things.every(o => o.asking));
            t = put();
        }
        if (!t) say('That is plenty for one tray.');
        else if (frozen()) skip(() => t.gone || (!scan && (t.asking || (ask && unsure(t) && t.seen))));
    }
    $('[data-shelf]').addEventListener('click', event => {
        const b = event.target.closest('[data-kind]');
        if (b) give(b.dataset.kind);
    });

    const spotOf = event => {
        const b = canvas.getBoundingClientRect();
        return { x: ((event.clientX - b.left) / b.width) * W, y: ((event.clientY - b.top) / b.height) * H };
    };
    const lens = () => (seeing && eye ? eye.v : view);
    function under(p, slack = 3) {
        let best = null, near = 1e9;
        things.forEach(t => {
            if (t.state !== 'tray' || t.gripped || t.slide) return;
            const f = frame(lens(), t);
            if (p.x < f.x0 - slack || p.x > f.x1 + slack || p.y < f.y0 - slack || p.y > f.y1 + slack) return;
            const d = hypot(p.x - (f.x0 + f.x1) / 2, p.y - (f.y0 + f.y1) / 2);
            if (d < near) { near = d; best = t; }
        });
        return best;
    }
    const binAt = p => (seeing ? -1 : lay.bins.findIndex(b => {
        const a = view.project(b.x - lay.bin.w / 2, 0, b.z + BIN_D / 2), c = view.project(b.x + lay.bin.w / 2, lay.bin.h, b.z - BIN_D / 2);
        return p.x >= a.x && p.x <= c.x && p.y <= a.y && p.y >= c.y;
    }));

    let dragged = false;
    const HOLD = 300;                        // a finger that has rested this long on a thing means to move it, not the page
    canvas.addEventListener('pointerdown', event => {
        if (event.isPrimary === false) return;   // one finger at a time
        dragged = false;
        if (!view || still || (event.pointerType === 'mouse' && event.button)) return;
        const p = spotOf(event);
        const t = under(p, event.pointerType === 'mouse' ? 2 : 7);
        if (!t) return;
        const w = lens().unproject(p.x, p.y, 0);
        drag = { thing: t, dx: t.x - w.x, dz: t.z - w.z, x: p.x, y: p.y, since: event.timeStamp };
        canvas.setPointerCapture(event.pointerId);
        event.preventDefault();
    });
    canvas.addEventListener('pointermove', event => {
        if (!view || still || event.isPrimary === false) return;
        const p = spotOf(event);
        if (!drag) {
            if (event.pointerType === 'mouse') canvas.dataset.over = under(p) ? 'thing' : ask && binAt(p) > -1 ? 'bin' : tray(lens().unproject(p.x, p.y, 0)) < lay.tray.r ? 'tray' : '';
            return;
        }
        const t = drag.thing;
        if (t.gripped || t.state !== 'tray') { drag = null; return; }   // too late, the claw has it
        if (!dragged) {
            if (hypot(p.x - drag.x, p.y - drag.y) < 2) return;
            // a quick stroke up or down is a scroll
            if (event.pointerType !== 'mouse' && event.timeStamp - drag.since < HOLD && abs(p.y - drag.y) > abs(p.x - drag.x)) { drag = null; return; }
            dragged = true;
            t.drag = true;
            canvas.dataset.over = 'held';
            disturb(t);
        }
        const w = lens().unproject(p.x, p.y, 0);
        const c = lay.tray;
        let x = w.x + drag.dx, z = w.z + drag.dz;
        const far = hypot(x - c.x, z - c.z), most = c.r - 0.37;
        if (far > most) { x = c.x + ((x - c.x) * most) / far; z = c.z + ((z - c.z) * most) / far; }
        // slide along whatever is in the way
        if (isFree(t, x, z)) { t.x = x; t.z = z; } else if (isFree(t, x, t.z)) t.x = x;
        else if (isFree(t, t.x, z)) t.z = z;
        if (frozen()) {
            if (t.bin !== null && task?.thing === t) task.way = planWay(t);
            draw();
        }
    });
    const release = event => {
        if (!drag || event.isPrimary === false) return;
        const t = drag.thing;
        drag = null;
        t.drag = false;
        canvas.dataset.over = '';
        if (!dragged) return;
        touched = true;
        settle(t);
        if (frozen()) skip(planned, 2);
    };
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(type => canvas.addEventListener(type, release));
    // the page keeps scrolling under a finger, unless that finger has picked something up
    canvas.addEventListener('touchmove', event => {
        if (drag && event.cancelable && (dragged || event.timeStamp - drag.since >= HOLD)) event.preventDefault();
    }, { passive: false });
    let nextKind = 0;
    canvas.addEventListener('click', event => {
        if (!view || dragged) return;
        const p = spotOf(event);
        const i = binAt(p);
        if (i > -1) {
            if (ask) answer(i);
            else if (!still) bins[i].hop = 1;
            return;
        }
        if (still || under(p)) return;
        const w = lens().unproject(p.x, p.y, 0);
        if (tray(w) < lay.tray.r) give(ORDER[(nextKind += 3) % ORDER.length], w);
    });

    const seeBtn = $('[data-see]');
    function watch(on) {
        seeing = on;
        seeBtn.textContent = on ? 'Back to the arm' : 'What it sees';
        root.classList.toggle('is-seeing', on);
        json.hidden = !on;
        sent = 0;
        flip = still || frozen() ? 0 : 1;
        if (view) { buildEye(); draw(); }
    }
    seeBtn.addEventListener('click', () => { if (build()) watch(!seeing); });

    $('[data-nudge]').addEventListener('click', () => {
        if (!build() || still) return;
        const t = task && !task.thing.gripped && task.thing.state === 'tray' ? task.thing : things.find(o => o.state === 'tray' && !o.gripped && !o.slide);
        if (!t || t.slide) { say(task?.thing.gripped ? 'Too late, the claw has it.' : things.length ? 'Wait until it lands.' : 'Nothing to nudge. Drop something first.'); return; }
        // the free place furthest from where it is now
        let best = null, far = 0;
        for (let i = 0; i < 12; i += 1) { const s = spot(t); if (s && hypot(s.x - t.x, s.z - t.z) > far) { far = hypot(s.x - t.x, s.z - t.z); best = s; } }
        if (!best) { say('No room to move it.'); return; }
        disturb(t);
        t.slide = { t: 0, x0: t.x, z0: t.z, x1: best.x, z1: best.z };
        if (frozen()) skip(() => !t.slide && planned(), 2);
    });

    function clean() {
        things = [];
        coming = [];
        specks.length = 0;
        task = scan = drag = null;
        if (ask) { ask = null; hideAsk(); }
        taught = {};
        sorted = 0;
        $('[data-count]').textContent = 0;
        bins.forEach((b, i) => { b.count = 0; b.last = null; b.hop = b.pop = 0; binMask(i); });
        halt();
        arm.drift = arm.off = null;
        rounds = 0;
        rest = 0;
        touched = false;
    }
    $('[data-reset]').addEventListener('click', () => {
        if (!build()) return;
        clean();
        if (still) { pose(); return; }
        go(hover(), { r: 0.34, speed: 5 });
        bring(0.5);
        if (frozen()) skip(planned, 5);
    });

    // ---------------- getting ready ----------------
    let scale = 2;                           // CSS pixels per art pixel; always whole device pixels
    function resize() {
        const b = canvas.parentElement.getBoundingClientRect();
        if (!b.width || !b.height) return false;
        const dpr = window.devicePixelRatio || 1;
        scale = max(1, round(2 * dpr)) / dpr;
        const w = ceil(b.width / scale), h = ceil(b.height / scale);
        canvas.style.width = `${w * scale}px`;
        canvas.style.height = `${h * scale}px`;
        if (w === W && h === H) return true;
        const old = lay;
        W = canvas.width = w;
        H = canvas.height = h;
        buildScene();
        if (old) {
            // the tray may stand somewhere else now: take the things along and let the arm start afresh
            things = things.filter(t => t.state !== 'bin');
            things.forEach(t => {
                t.x += lay.tray.x - old.tray.x;
                t.z += lay.tray.z - old.tray.z;
                if (t.state === 'held' || t.gripped) { const s = spot(t) || lay.tray; Object.assign(t, { x: s.x, z: s.z, y: 0, state: 'tray', gripped: false }); }
                t.slide = null;
                t.drag = false;
            });
            drag = null;
            if (still && task) task.way = planWay(task.thing);
            else task = null;
        }
        arm.queue = [];
        arm.job = arm.drift = arm.off = null;
        arm.p = hover();
        arm.r = 0.34;
        return true;
    }

    // the little pictures on the buttons are the same things, drawn by the same camera
    function icons() {
        root.querySelectorAll('[data-kind]').forEach(b => {
            const c = b.querySelector('canvas');
            const v = P3.view({ w: 28, h: 24, unit: 22, cx: 14, cy: 17, pitch: 0.62, light: [-0.4, 1.05, 0.44] });
            const kind = b.dataset.kind;
            c.width = 28;
            c.height = 24;
            v.begin();
            v.cy = round(12 + (size({ kind })[1] / 2) * cos(0.62) * 22);
            mesh(kind).forEach(m => v.draw(m, M.ry({ bottle: -0.5, spoon: -0.5, news: 0.2, chips: 0.25, carton: 0.5 }[kind] || 0), { shadow: false, part: 1 }));
            c.getContext('2d').drawImage(v.end(), 0, 0);
        });
    }

    let ready = false;
    function build() {
        if (ready) return true;
        if (!resize()) return false;
        ready = true;
        // in small helpings, so that scrolling stays smooth
        setTimeout(icons, 90);
        if (still) pose();
        else {
            bring(0.6);
            setTimeout(() => { if (frozen()) skip(planned, 5); else draw(); }, 30);
        }
        return true;
    }

    if ('IntersectionObserver' in window) {
        const near = new IntersectionObserver(list => { if (list.some(e => e.isIntersecting) && build()) near.disconnect(); }, { rootMargin: '500px' });
        near.observe(root);
    } else build();
    const resized = () => { const was = view; if (ready && resize() && view !== was) draw(); };
    if ('ResizeObserver' in window) new ResizeObserver(resized).observe(canvas.parentElement);
    addEventListener('resize', resized);     // zooming may change the pixels and not the size
    // other scripts put classes on the page too; only a new theme is worth a new picture
    let theme = isDark();
    new MutationObserver(() => {
        const stop = frozen() && flip > 0;       // do not leave half a picture standing
        const turned = isDark() !== theme;
        if (!ready || !(stop || turned)) return;
        if (stop) flip = 0;
        if (turned) {
            theme = isDark();
            paintBench();
            buildEye();
        }
        draw();
    }).observe(page, { attributes: true, attributeFilter: ['class', 'data-still'] });
    loop(canvas.parentElement, dt => { if (ready) step(dt); }, { fps: 40, margin: '0px' });

    // for the guided tour: something is on the tray and being sorted
    window.sorterDemo = {
        play() {
            if (!build()) return false;
            if (seeing) watch(false);
            if (!still && !coming.length && !things.some(t => t.state !== 'bin' && !t.asking)) bring(0.2);
            if (frozen()) skip(planned, 5);
            return true;
        }
    };
})();
