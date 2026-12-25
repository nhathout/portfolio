// NJPH·TV: the pixel TV in Contact, set and all, and the channels it plays (168x126).
// Tap it to flip: Giza (walking like an Egyptian with my robot and a camel),
// Roma (a Vespa past the Colosseum), an attract loop of [Course]out, and the
// test card.
(() => {
    const kit = window.PixelKit;
    const button = document.querySelector('[data-crt-screen]');
    const canvas = button?.querySelector('[data-crt-canvas]');
    if (!kit?.art || !canvas) return;
    const { u32, u32Map, expand, bitmap, pick, hash, clamp, stamp, loop, crispWidth } = kit.art;
    const { reducedMotion } = kit;
    const W = 168;
    const H = 126;

    // -----------------------------------------------------------------
    //  3x5 pixel font
    // -----------------------------------------------------------------
    const GLYPHS = {
        A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111',
        F: '111100110100100', G: '011100101101011', H: '101101111101101', I: '111010010010111', J: '001001001101010',
        K: '101101110101101', L: '100100100100111', M: '101111111101101', N: '110101101101101', O: '010101101101010',
        P: '110101110100100', Q: '010101101110011', R: '110101110101101', S: '011100010001110', T: '111010010010010',
        U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101', Y: '101101010010010',
        Z: '111001010100111', 0: '111101101101111', 1: '010110010010111', 2: '110001010100111', 3: '110001010001110',
        4: '101101111001001', 5: '111100110001110', 6: '011100111101111', 7: '111001010010010', 8: '111101111101111',
        9: '111101111001110', ':': '000010000010000', '.': '000000000000010', '-': '000000111000000', '!': '010010010000010',
        '[': '110100100100110', ']': '011001001001011', '·': '000000010000000', ' ': '000000000000000'
    };
    const textWidth = str => str.length * 4 - 1;
    function text(c, str, x, y, color) {
        c.fillStyle = color;
        [...str.toUpperCase()].forEach((ch, i) => {
            const g = GLYPHS[ch] || GLYPHS[' '];
            for (let k = 0; k < 15; k++) if (g[k] === '1') c.fillRect(x + i * 4 + (k % 3), y + Math.floor(k / 3), 1, 1);
        });
    }

    const sprite = (rows, pal, flip = false) => {
        const L = bitmap(rows[0].length, rows.length);
        stamp(L, rows, 0, 0, u32Map(pal), flip);
        return L.done();
    };
    const gradient = (L, y0, y1, ramp, x0 = 0, x1 = W) => {
        const r = expand(ramp, 3).map(u32);
        for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) L.set(x, y, pick(r, ((y - y0) / Math.max(1, y1 - y0 - 1)) * (r.length - 1), x, y));
    };

    // -----------------------------------------------------------------
    //  Shared cast: me (curls, shades, teal tee) and my robot buddy
    // -----------------------------------------------------------------
    const ME = { a: '#120b0d', A: '#3a2722', s: '#b8754d', S: '#7e4a30', k: '#0b0b12', K: '#5fa8c8', t: '#1f8f86', T: '#14615c', p: '#1d2540', b: '#e9e4d8', w: '#f4f1ea' };
    // the Egyptian walk: front arm up and forward, back arm down and back
    const WALK = [
        [
            '....aAaa.......',
            '...aaAaAaa.....',
            '..aaaaaaaaa....',
            '..aaaasssss....',
            '..aaasKkkkk....',
            '..aaassssss....',
            '...aaassss.....',
            '....aaaaa......',
            '.....sss....s..',
            '...tttttt...s..',
            '..tttttttssss..',
            's.tTttttt......',
            's.TTtttt.......',
            'ssTTtttt.......',
            '...Ttttt.......',
            '...ppppp.......',
            '...pp..pp......',
            '..pp....pp.....',
            '..pp....pp.....',
            '.bb.....bb.....'
        ],
        [
            '.....aAaa......',
            '....aaAaAaa....',
            '...aaaaaaaaa...',
            '...aaaasssss...',
            '...aaasKkkkk...',
            '...aaassssss...',
            '....aaassss....',
            '.....aaaaa.....',
            '.....sss....s..',
            '...tttttt...s..',
            '..tttttttssss..',
            's.tTttttt......',
            's.TTtttt.......',
            'ssTTtttt.......',
            '...Ttttt.......',
            '...ppppp.......',
            '....ppp........',
            '....pp.p.......',
            '....pp.p.......',
            '...bbb.bb......'
        ]
    ];
    const BOT = { o: '#0b0812', D: '#2b3348', G: '#56607a', L: '#8a94ac', c: '#73eff7', y: '#ffd26b', r: '#ff6a6a' };
    const BOT_WALK = [
        [
            '....y.....',
            '....o.....',
            '.oooooo...',
            '.oLLLLLo..',
            '.oGkkcco..',
            '.oGkkkko..',
            '..oooooo..',
            '...oGo..o.',
            'o.oGGGoooo',
            'oooGyGo...',
            '..oGGGo...',
            '..oDDDo...',
            '..o...o...',
            '.oo...oo..'
        ],
        [
            '....r.....',
            '....o.....',
            '.oooooo...',
            '.oLLLLLo..',
            '.oGkkcco..',
            '.oGkkkko..',
            '..oooooo..',
            '...oGo..o.',
            'o.oGGGoooo',
            'oooGyGo...',
            '..oGGGo...',
            '..oDDDo...',
            '...o.o....',
            '..oo.oo...'
        ]
    ].map(rows => rows.map(r => r.replace(/k/g, 'D')));
    const CAMEL = { o: '#4a2a12', c: '#c58d4c', C: '#9a6630', h: '#e6b574', k: '#120a06', r: '#c8362f', y: '#ffd26b' };
    const CAMEL_WALK = [
        [
            '.......................oo...',
            '......................ohho..',
            '.....................ohccko.',
            '.....................occccco',
            '.....................occooco',
            '...........ooo......occo....',
            '.........oohhhoo....occo....',
            '........ohhcccccoo..occo....',
            '.......ohccccccccco.occo....',
            '...ooooccccccccccccoccco....',
            '..ohhhhcccccccccccccccco....',
            '.ohcccrryrryrryrrcccccCo....',
            'o.occcrryrryrryrrccccCo.....',
            '..oCCcrrrrrrrrrrrcCCCo......',
            '...oCCCCCCCCCCCCCCCCo.......',
            '....oCo.oCo...oCo.oCo.......',
            '....oCo.oCo...oCo.oCo.......',
            '...oCo...oCo.oCo...oCo......',
            '...oCo...oCo.oCo...oCo......',
            '..ooo....ooo.ooo...ooo......'
        ],
        [
            '.......................oo...',
            '......................ohho..',
            '.....................ohccko.',
            '.....................occccco',
            '.....................occooco',
            '...........ooo......occo....',
            '.........oohhhoo....occo....',
            '........ohhcccccoo..occo....',
            '.......ohccccccccco.occo....',
            '...ooooccccccccccccoccco....',
            '..ohhhhcccccccccccccccco....',
            '.ohcccrryrryrryrrcccccCo....',
            'o.occcrryrryrryrrccccCo.....',
            '..oCCcrrrrrrrrrrrcCCCo......',
            '...oCCCCCCCCCCCCCCCCo.......',
            '....oCo.oCo...oCo.oCo.......',
            '.....oCooCo....oCooCo.......',
            '.....oCooCo....oCooCo.......',
            '.....oCooCo....oCooCo.......',
            '....ooo.ooo...ooo.ooo.......'
        ]
    ];

    // -----------------------------------------------------------------
    //  CH 03 · Giza
    // -----------------------------------------------------------------
    function pyramid(L, ax, ay, baseY, lit, shade, line, cap) {
        const slope = 0.92;
        for (let y = ay; y <= baseY; y++) {
            const half = Math.round((y - ay) * slope);
            for (let x = ax - half; x <= ax + half; x++) {
                let col = x <= ax ? shade : lit;
                if ((y - ay) % 3 === 2) col = x <= ax ? line[0] : line[1];   // stone courses
                if (cap && y - ay < 7) col = x <= ax ? cap[0] : cap[1];      // what's left of the casing
                L.set(x, y, col);
            }
        }
    }

    const giza = {
        name: 'CH 03 · GIZA',
        start: 8,   // tune in with the conga line already on screen
        paint() {
            const L = bitmap(W, H);
            gradient(L, 0, 92, ['#2a74d0', '#3f8de2', '#5aa6ee', '#86c3f6', '#bfe2fa']);
            // far dunes
            for (let x = 0; x < W; x++) {
                const top = 84 + Math.round(Math.sin(x * 0.05) * 2 + Math.sin(x * 0.13 + 1) * 1);
                for (let y = top; y < 92; y++) L.set(x, y, u32(y === top ? '#f3d08a' : '#e6b867'));
            }
            pyramid(L, 146, 62, 90, u32('#e8b460'), u32('#b47c3a'), [u32('#9a6a30'), u32('#cf9a4e')]);
            pyramid(L, 58, 30, 92, u32('#f0c06a'), u32('#bb8440'), [u32('#a06e32'), u32('#d6a256')], [u32('#d8c8a8'), u32('#f6ead0')]);
            pyramid(L, 108, 44, 92, u32('#ecba64'), u32('#b8803c'), [u32('#9c6c30'), u32('#d29e52')]);
            // sand, with wind ripples
            gradient(L, 92, H, ['#f2c470', '#e8b05a', '#dc9c48', '#cf8a3e']);
            for (let y = 96; y < H; y += 4) {
                for (let x = 0; x < W; x++) if (Math.sin(x * 0.18 + y * 0.9) > 0.55) L.set(x, y, u32('#f6d48c'));
            }
            // a date palm on the left
            for (let y = 60; y < 100; y++) L.set(12 + Math.round(Math.sin(y * 0.08) * 1.2), y, u32(y % 3 ? '#7a4e26' : '#5a3818'));
            for (let i = 0; i < 6; i++) {
                const a = -Math.PI / 2 + (i - 2.5) * 0.55;
                for (let r = 0; r < 14; r++) {
                    const x = 12 + Math.cos(a) * r * 1.1;
                    const y = 60 + Math.sin(a) * r * 0.55 + (r * r) / 22;
                    L.set(x, y, u32(r % 4 === 3 ? '#4f9a3c' : '#2f7a2c'));
                    L.set(x, y + 1, u32('#1f5a20'));
                }
            }
            return L.done();
        },
        frame(c, t) {
            // the sun and its turning rays
            const sx = 132;
            const sy = 20;
            for (let i = 0; i < 12; i++) {
                const a = (i / 12) * Math.PI * 2 + t * 0.6;
                const len = i % 2 ? 4 : 7;
                c.fillStyle = i % 2 ? '#ffe28a' : '#ffd23f';
                for (let r = 10; r < 10 + len; r++) c.fillRect(Math.round(sx + Math.cos(a) * r), Math.round(sy + Math.sin(a) * r), 1, 1);
            }
            c.fillStyle = '#ffb627';
            c.beginPath();
            for (let y = -7; y <= 7; y++) {
                const half = Math.round(Math.sqrt(49 - y * y));
                c.fillRect(sx - half, sy + y, half * 2 + 1, 1);
            }
            c.fillStyle = '#ffe066';
            for (let y = -5; y <= 5; y++) {
                const half = Math.round(Math.sqrt(25 - y * y));
                c.fillRect(sx - half, sy + y, half * 2 + 1, 1);
            }
            // the conga line: camel, robot, me, walking like an Egyptian
            const f = Math.floor(t * 4) % 2;
            const lead = ((t * 16) % (W + 110)) - 30;
            c.drawImage(cast.camel[f], Math.round(lead - 76), 93);
            c.drawImage(cast.bot[f], Math.round(lead - 38), 99);
            c.drawImage(cast.me[f], Math.round(lead - 16), 93 + (f ? 0 : 1));
        }
    };

    // -----------------------------------------------------------------
    //  CH 04 · Roma
    // -----------------------------------------------------------------
    const VESPA = {
        a: '#120b0d', A: '#3a2722', s: '#b8754d', k: '#0b0b12', K: '#5fa8c8', t: '#1f8f86', T: '#14615c', p: '#1d2540',
        r: '#d6362f', R: '#9c2420', h: '#ff8a7a', g: '#20242c', G: '#8a909c', w: '#f4f1ea', y: '#ffd26b', m: '#c9ced8'
    };
    const VESPA_ROWS = [
        [
            '.......aAaa.............',
            '......aaAaAa............',
            '.....aaaaaaaa...........',
            '.....aaasssss...........',
            '.....aasKkkkk...........',
            '.....aaassss.........m..',
            '......aassss........mm..',
            '.......ssss.........m...',
            '.....tttttt.ssss...rr...',
            '....tttttttt....s.rrr...',
            '....tTttttt......rrhr...',
            '....tTTtttt.....rrrhr...',
            '...rrrrppppppp.rrrrrr...',
            '..rrhhhhrrrrrpprrrrrrr..',
            '.rrrrrrrrrrrrrrrrrrrRR..',
            '.RRrrrrrrrrrrrrrrrrRRy..',
            '..ggg..RRRRRRRR...ggg...',
            '.gGGGg...........gGGGg..',
            '.gGgGg...........gGgGg..',
            '..ggg.............ggg...'
        ]
    ];
    VESPA_ROWS.push(VESPA_ROWS[0].map((row, y) => (y === 17 || y === 18 ? row.replace(/gGGGg/g, 'gGgGg').replace(/gGgGg(?=.*gGgGg)/, 'gGGGg') : row)));
    VESPA_ROWS[1][17] = '.gGgGg...........gGgGg..';
    VESPA_ROWS[1][18] = '.gGGGg...........gGGGg..';

    function colosseum(L) {
        const travertine = ['#7a4a2c', '#9c6440', '#c08454', '#dca46c', '#efc28a'].map(u32);
        const dark = u32('#3a2016');
        const glow = u32('#ff9a4a');
        const x0 = 22;
        const x1 = 146;
        const top = x => (x > 92 ? 30 : x > 84 ? 30 + (92 - x) * 2 : 46 + Math.round(Math.sin(x * 0.7) * 1.2));
        for (let x = x0; x <= x1; x++) {
            const u = (x - x0) / (x1 - x0);
            const light = 2.6 - Math.abs(u - 0.32) * 2.2;   // a drum lit from the low sun on the left
            for (let y = top(x); y <= 96; y++) {
                let v = light;
                const tier = y < 44 ? 3 : y < 60 ? 2 : y < 77 ? 1 : 0;
                const bandTop = [77, 60, 44, 30][tier];
                const ax = ((x - x0) % 9 + 9) % 9;
                // ledges between the tiers
                if (y === 44 || y === 60 || y === 77 || y === 45 || y === 61 || y === 78) v += y % 2 ? -0.6 : 0.8;
                else if (tier === 3) {
                    if (ax >= 3 && ax <= 5 && y > bandTop + 4 && y < bandTop + 9) v = -9;   // attic windows
                } else {
                    const archTop = bandTop + 3;
                    const archBot = tier === 0 ? 97 : bandTop + 15;
                    const inArch = ax >= 2 && ax <= 7 && y >= archTop && y <= archBot && !(y === archTop && (ax === 2 || ax === 7));
                    if (inArch) v = hash(Math.floor((x - x0) / 9), tier, 4) > 0.72 ? -8 : -9;
                    if (ax === 0 || ax === 8) v += 0.5;   // half-columns
                }
                let col = pick(travertine, v, x, y);
                if (v === -9) col = dark;
                if (v === -8) col = glow;
                L.set(x, y, col);
            }
        }
    }

    const roma = {
        name: 'CH 04 · ROMA',
        start: 2.6,
        paint() {
            const L = bitmap(W, H);
            gradient(L, 0, 100, ['#3a2a6e', '#7a3a7c', '#c4547a', '#f0806a', '#ffb56e', '#ffd896']);
            // the sun going down behind the city
            for (let y = 64; y < 100; y++) for (let x = 6; x < 40; x++) if (Math.hypot(x - 22, y - 80) < 12) L.set(x, y, u32(y % 4 === 0 && y > 76 ? '#ffb56e' : '#fff0c0'));
            // far rooftops
            for (let x = 0; x < W; x++) {
                const top = 86 + Math.round(hash(Math.floor(x / 7), 0, 3) * 6);
                for (let y = top; y < 100; y++) L.set(x, y, u32('#7a3a4c'));
            }
            colosseum(L);
            // cypresses
            [[6, 44, 1], [150, 40, 1], [160, 52, 0]].forEach(([cx, ty]) => {
                for (let y = ty; y < 100; y++) {
                    const half = Math.round(Math.sin(((y - ty) / (100 - ty)) * Math.PI * 0.85 + 0.15) * 4);
                    for (let x = cx - half; x <= cx + half; x++) L.set(x, y, u32(x > cx ? '#2f5a2a' : '#1c3a1c'));
                }
            });
            // the street
            gradient(L, 100, H, ['#5a4a52', '#4a3c46', '#3a2e38']);
            for (let x = 0; x < W; x++) L.set(x, 100, u32('#d8a878'));
            for (let x = 0; x < W; x += 12) for (let k = 0; k < 6; k++) L.set(x + k, 115, u32('#e8d8b0'));
            return L.done();
        },
        frame(c, t) {
            // pigeons
            c.fillStyle = '#2a1a2e';
            for (let i = 0; i < 3; i++) {
                const x = Math.round((((t * (10 + i * 3) + i * 60) % (W + 20)) + W + 20) % (W + 20)) - 10;
                const y = 18 + i * 9 + Math.round(Math.sin(t * 2 + i) * 2);
                const up = Math.sin(t * 9 + i * 2) > 0;
                c.fillRect(x, y + (up ? 0 : 1), 1, 1);
                c.fillRect(x + 1, y + 1, 1, 1);
                c.fillRect(x + 2, y + (up ? 0 : 1), 1, 1);
            }
            // a flag over the arena
            const wave = Math.floor(t * 6) % 2;
            [['#1f8a4a', 0], ['#f4f1ea', 3], ['#d6362f', 6]].forEach(([col, dx]) => {
                c.fillStyle = col;
                c.fillRect(124 + dx, 19 + (dx === 3 ? wave : 0), 3, 5);
            });
            c.fillStyle = '#3a2016';
            c.fillRect(123, 18, 1, 13);
            // me on a Vespa, bumping along the cobbles
            const x = Math.round(((t * 28) % (W + 60)) - 30);
            const f = Math.floor(t * 10) % 2;
            c.drawImage(cast.vespa[f], x, 92 + (Math.sin(t * 13) > 0.6 ? -1 : 0));
        }
    };

    // -----------------------------------------------------------------
    //  CH 05 · Arcade: [Course]out playing itself
    // -----------------------------------------------------------------
    const arcade = (() => {
        const ROWS = ['#e0433f', '#ef7d57', '#ffcd75', '#a7f070', '#41a6f6', '#9a6cff'];
        const COLS = 12;
        const state = { bricks: [], ball: { x: 84, y: 90, vx: 52, vy: -58 }, paddle: 84, score: 0 };
        const reset = () => {
            state.bricks = [];
            for (let r = 0; r < ROWS.length; r++) for (let k = 0; k < COLS; k++) state.bricks.push({ r, k, on: true });
        };
        reset();
        const brickRect = b => ({ x: 12 + b.k * 12, y: 22 + b.r * 6, w: 11, h: 5 });
        return {
            name: 'CH 05 · ARCADE',
            paint() {
                const L = bitmap(W, H);
                for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) L.set(x, y, u32((x + y) % 2 ? '#05060c' : '#07080f'));
                for (let x = 6; x < W - 6; x++) {
                    L.set(x, 14, u32('#56607a'));
                    L.set(x, 15, u32('#2b3348'));
                }
                for (let y = 14; y < H; y++) {
                    L.set(6, y, u32('#56607a'));
                    L.set(W - 7, y, u32('#56607a'));
                }
                return L.done();
            },
            step(dt) {
                const b = state.ball;
                b.x += b.vx * dt;
                b.y += b.vy * dt;
                if (b.x < 8 || b.x > W - 9) {
                    b.vx *= -1;
                    b.x = clamp(b.x, 8, W - 9);
                }
                if (b.y < 16) {
                    b.vy = Math.abs(b.vy);
                }
                // the paddle plays a little imperfectly
                state.paddle += clamp(b.x + Math.sin(b.y * 0.1) * 6 - state.paddle, -70 * dt, 70 * dt);
                state.paddle = clamp(state.paddle, 18, W - 19);
                if (b.y > 112 && b.y < 116 && Math.abs(b.x - state.paddle) < 13 && b.vy > 0) {
                    b.vy = -Math.abs(b.vy);
                    b.vx = clamp(b.vx + (b.x - state.paddle) * 3, -80, 80);
                }
                if (b.y > H) {
                    Object.assign(b, { x: state.paddle, y: 108, vx: (Math.random() > 0.5 ? 1 : -1) * 50, vy: -58 });
                }
                for (const br of state.bricks) {
                    if (!br.on) continue;
                    const r = brickRect(br);
                    if (b.x >= r.x - 1 && b.x <= r.x + r.w && b.y >= r.y - 1 && b.y <= r.y + r.h) {
                        br.on = false;
                        b.vy *= -1;
                        state.score += (ROWS.length - br.r) * 10;
                        break;
                    }
                }
                if (state.bricks.every(br => !br.on)) reset();
            },
            frame(c, t) {
                text(c, `SCORE ${String(state.score).padStart(5, '0')}`, 8, 5, '#f4f4f4');
                text(c, '[COURSE]OUT', (W - textWidth('[COURSE]OUT')) >> 1, 5, '#73eff7');
                state.bricks.forEach(br => {
                    if (!br.on) return;
                    const r = brickRect(br);
                    c.fillStyle = ROWS[br.r];
                    c.fillRect(r.x, r.y, r.w, r.h);
                    c.fillStyle = 'rgba(255,255,255,0.35)';
                    c.fillRect(r.x, r.y, r.w, 1);
                    c.fillStyle = 'rgba(0,0,0,0.3)';
                    c.fillRect(r.x, r.y + r.h - 1, r.w, 1);
                });
                c.fillStyle = '#f4f4f4';
                c.fillRect(Math.round(state.paddle) - 12, 115, 24, 3);
                c.fillStyle = '#94b0c2';
                c.fillRect(Math.round(state.paddle) - 12, 117, 24, 1);
                c.fillStyle = '#ffffff';
                c.fillRect(Math.round(state.ball.x) - 1, Math.round(state.ball.y) - 1, 2, 2);
                if (Math.floor(t * 1.6) % 2) text(c, 'INSERT COIN', (W - textWidth('INSERT COIN')) >> 1, 96, '#ffcd75');
            }
        };
    })();

    // -----------------------------------------------------------------
    //  CH 06 · Test card
    // -----------------------------------------------------------------
    const testCard = {
        name: 'CH 06 · TEST',
        paint() {
            const L = bitmap(W, H);
            const bars = ['#c0c0c0', '#c0c000', '#00c0c0', '#00c000', '#c000c0', '#c00000', '#0000c0'];
            const bw = W / bars.length;
            for (let y = 0; y < 84; y++) for (let x = 0; x < W; x++) L.set(x, y, u32(bars[Math.floor(x / bw)]));
            const rev = ['#0000c0', '#131313', '#c000c0', '#131313', '#00c0c0', '#131313', '#c0c0c0'];
            for (let y = 84; y < 94; y++) for (let x = 0; x < W; x++) L.set(x, y, u32(rev[Math.floor(x / bw)]));
            const low = [['#00214c', 30], ['#ffffff', 30], ['#32006a', 30], ['#131313', 78]];
            let x0 = 0;
            low.forEach(([col, w]) => {
                for (let y = 94; y < H; y++) for (let x = x0; x < x0 + w; x++) L.set(x, y, u32(col));
                x0 += w;
            });
            // the station badge
            for (let y = 28; y < 58; y++) {
                for (let x = 44; x < 124; x++) {
                    const edge = y === 28 || y === 57 || x === 44 || x === 123;
                    L.set(x, y, u32(edge ? '#f4f4f4' : '#101018'));
                }
            }
            return L.done();
        },
        frame(c, t) {
            text(c, 'NJPH·TV', (W - textWidth('NJPH·TV')) >> 1, 34, '#73eff7');
            text(c, 'PLEASE STAND BY', (W - textWidth('PLEASE STAND BY')) >> 1, 44, '#f4f4f4');
            if (Math.floor(t * 2) % 2) {
                c.fillStyle = '#e0433f';
                c.fillRect(50, 34, 3, 3);
            }
            // a slow rolling bar of interference
            const y = Math.floor((t * 22) % (H + 20)) - 10;
            c.fillStyle = 'rgba(255,255,255,0.08)';
            c.fillRect(0, y, W, 6);
        }
    };

    // -----------------------------------------------------------------
    //  The set: an old one with a real knob for the channel. One picture
    //  of it for each theme, with a hole where the glass is.
    // -----------------------------------------------------------------
    const SET = { size: 186, x: 8, y: 31, top: 22, w: 184, h: 160 };     // the channel sits at x, y
    const CASES = {
        light: { frame: '#333c57', body: '#2f7d74', lit: '#5fae93', low: '#225f5a', cream: '#efe5c8', edge: '#b9a987', metal: '#94b0c2', drop: 'rgba(26, 28, 44, 0.2)' },
        dark: { frame: '#4b5d88', body: '#235a5f', lit: '#3f8a85', low: '#183f48', cream: '#d8caa9', edge: '#8f8369', metal: '#8ea3c8', drop: 'rgba(0, 0, 0, 0.55)' }
    };
    const plain = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
    const theme = () => (document.documentElement.classList.contains('darkmode') ? 'dark' : 'light');
    // a box whose corners come in steps: how far each of the first rows is pulled in
    const slab = (g, x, y, w, h, steps, color) => {
        g.fillStyle = color;
        for (let j = 0; j < h; j++) {
            const k = steps[Math.min(j, h - 1 - j)] || 0;
            g.fillRect(x + k, y + j, w - k * 2, 1);
        }
    };
    const BIG = [5, 3, 2, 1, 1];
    const MID = [4, 2, 1, 1];
    const GLASS = [6, 4, 3, 2, 1, 1];

    const sets = {};
    const setFor = name => (sets[name] ||= (() => {
        const { frame, body, lit, low, cream, edge, drop } = CASES[name];
        const { size, x, y, top, w, h } = SET;
        const c = plain(size, size);
        const g = c.getContext('2d');
        slab(g, 2, top + 2, w, h, BIG, drop);
        for (const fx of [26, 140]) {
            slab(g, fx, top + h - 1, 18, 5, [0], frame);
            slab(g, fx + 1, top + h - 1, 16, 3, [0], low);
        }
        slab(g, 0, top, w, h, BIG, frame);
        slab(g, 1, top + 1, w - 2, h - 2, BIG.slice(1), low);
        slab(g, 1, top + 1, w - 2, h - 5, BIG.slice(1), body);
        slab(g, 4, top + 1, w - 8, 1, [0], lit);
        // a cream rim around the glass
        slab(g, x - 3, y - 4, W + 6, H + 8, MID, edge);
        slab(g, x - 2, y - 3, W + 4, H + 6, MID, cream);
        slab(g, x - 1, y - 2, W + 2, H + 4, MID, frame);
        slab(g, x, y - 1, W, H + 2, [5, 3, 2, 1, 1], '#0b0d18');
        g.globalCompositeOperation = 'destination-out';
        slab(g, x, y, W, H, GLASS, '#000');
        g.globalCompositeOperation = 'source-over';
        // what lies over the picture: its lines, darker corners, and light on the glass
        g.fillStyle = 'rgba(5, 8, 20, 0.13)';
        for (let j = 1; j < H; j += 2) {
            const k = GLASS[Math.min(j, H - 1 - j)] || 0;
            g.fillRect(x + k, y + j, W - k * 2, 1);
        }
        for (let j = 0; j < 12; j++) {
            const k = GLASS[j] || 0;
            const n = Math.max(0, 9 - j);
            for (const row of [y + j, y + H - 1 - j]) {
                g.fillRect(x + k, row, n, 1);
                g.fillRect(x + W - k - n, row, n, 1);
            }
        }
        g.fillStyle = 'rgba(255, 255, 255, 0.12)';
        for (let j = 5; j < 46; j++) {
            const from = 58 - j - (j >> 2);
            g.fillRect(x + Math.max(5, from), y + j, Math.max(0, from + 13 - Math.max(5, from)), 1);
            g.fillRect(x + Math.max(5, from + 17), y + j, 4, 1);
        }
        // the panel under it: a name, and slots for the sound
        const row = y + H + 6;
        text(g, 'NJPH·TV', 9, row + 4, cream);
        for (let k = 46; k < 122; k += 4) {
            slab(g, k, row + 1, 2, 11, [0], low);
            slab(g, k + 2, row + 1, 1, 11, [0], lit);
        }
        [131, 149].forEach(kx => {
            slab(g, kx, row - 1, 14, 14, MID, frame);
            slab(g, kx + 1, row, 12, 12, MID, edge);
            slab(g, kx + 1, row, 12, 11, MID, cream);
        });
        slab(g, 168, row + 4, 5, 5, [0], frame);
        return c;
    })());

    // rabbit ears; they shake when the channel changes
    function ears(g, { frame, body, lit, metal }, shake) {
        for (const [tip, high, side] of [[62, 3, -1], [126, 1, 1]]) {
            const x = tip + shake * side;
            for (let i = 0; i <= 20; i++) {
                const px = Math.round(92 + (x - 92) * i / 20);
                const next = Math.round(92 + (x - 92) * Math.min(20, i + 1) / 20);
                const py = Math.round(20 + (high - 20) * i / 20);
                g.fillStyle = frame;
                g.fillRect(Math.min(px, next), py, Math.abs(next - px) + 2, 2);
                g.fillStyle = metal;
                g.fillRect(Math.min(px, next), py, Math.abs(next - px) + 1, 1);
            }
            slab(g, x - 1, high - 1, 4, 4, [1], frame);
            slab(g, x, high, 2, 2, [0], metal);
        }
        slab(g, 82, 17, 22, 6, [3, 1], frame);
        slab(g, 83, 18, 20, 5, [3, 1], body);
        slab(g, 87, 18, 12, 1, [0], lit);
    }

    // -----------------------------------------------------------------
    //  Tuning
    // -----------------------------------------------------------------
    const CHANNELS = [giza, roma, arcade, testCard];
    const cast = {
        me: WALK.map(rows => sprite(rows, ME)),
        bot: BOT_WALK.map(rows => sprite(rows, BOT)),
        camel: CAMEL_WALK.map(rows => sprite(rows, CAMEL)),
        vespa: VESPA_ROWS.map(rows => sprite(rows, VESPA))
    };
    const backgrounds = new Map();
    const picture = plain(W, H);
    const pen = picture.getContext('2d');
    canvas.width = canvas.height = SET.size;
    const ctx = canvas.getContext('2d');
    const heard = document.querySelector('[data-crt-heard]');
    let index = 0;
    let t = CHANNELS[0].start || 0;
    let flip = 0;           // seconds since the knob was turned, while the picture comes back
    let named = 0;          // how much longer the channel's name stands on the screen
    let watched = false;    // pointed at, or reached with the keyboard

    // snow between two channels
    let snow = null;
    const snowAt = n => (snow ||= [1, 2, 3].map(seed => {
        const L = bitmap(W, H);
        const grey = ['#15171f', '#4a5060', '#9aa3b5', '#eef1f6'].map(u32);
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) L.set(x, y, grey[Math.floor(hash(x >> 1, y, seed) * 4)]);
        return L.done();
    }))[n % 3];

    const SNOW = 0.18;
    const BACK = 0.5;
    function draw() {
        const ch = CHANNELS[index];
        if (!backgrounds.has(ch)) backgrounds.set(ch, ch.paint());
        pen.drawImage(backgrounds.get(ch), 0, 0);
        ch.frame(pen, t);
        if (named > 0 || watched) {
            const at = W - 8 - textWidth(ch.name);
            text(pen, ch.name, at + 1, 9, '#07130c');
            text(pen, ch.name, at, 8, '#86efac');
        }
        const look = CASES[theme()];
        ctx.clearRect(0, 0, SET.size, SET.size);
        // after the snow the picture rolls once before it holds
        const k = flip ? clamp((flip - SNOW) / (BACK - SNOW), 0, 1) : 1;
        const roll = Math.round((1 - k) ** 2 * 46);
        ctx.drawImage(picture, 0, 0, W, H - roll, SET.x, SET.y + roll, W, H - roll);
        if (roll) ctx.drawImage(picture, 0, H - roll, W, roll, SET.x, SET.y, W, roll);
        if (k < 1) {
            ctx.globalAlpha = 1 - k * 0.9;
            ctx.drawImage(snowAt(Math.floor(flip * 24)), SET.x, SET.y);
            ctx.globalAlpha = 1;
        }
        ctx.drawImage(setFor(theme()), 0, 0);
        ears(ctx, look, k < 1 ? Math.round(Math.sin(flip * 40) * 2 * (1 - k)) : 0);
        // the knob on the left points at the channel, the light is on
        const row = SET.y + H + 6;
        const [dx, dy] = [[0, -1], [0.7, -0.7], [1, 0], [0.7, 0.7]][index];
        ctx.fillStyle = look.frame;
        for (let i = 1; i < 5; i++) ctx.fillRect(Math.round(137 + dx * i), Math.round(row + 5 + dy * i), 2, 2);
        ctx.fillRect(155, row + 2, 2, 5);
        ctx.fillStyle = t % 3 < 2.7 ? '#ff5a4a' : '#7a2f33';
        ctx.fillRect(169, row + 5, 3, 3);
    }

    // every pixel of the drawing on whole pixels of the screen
    function size() {
        const room = button.parentElement.clientWidth;
        if (room) button.parentElement.style.setProperty('--tv', `${crispWidth(Math.min(room, 480), SET.size, 0.6)}px`);
    }

    const runner = loop(canvas, dt => {
        t += dt;
        named = Math.max(0, named - dt);
        if (flip) flip = flip + dt < BACK ? flip + dt : 0;
        CHANNELS[index].step?.(dt);
        draw();
    }, { fps: 24 });
    size();
    draw();

    button.addEventListener('click', () => {
        index = (index + 1) % CHANNELS.length;
        t = CHANNELS[index].start || 0;
        flip = reducedMotion ? 0 : 0.001;
        named = 2.4;
        if (heard) heard.textContent = CHANNELS[index].name;
        if (!runner.visible || reducedMotion) draw();
    });
    const watch = on => () => {
        watched = on;
        if (reducedMotion) draw();
    };
    button.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') watch(true)(); });
    button.addEventListener('pointerleave', watch(false));
    button.addEventListener('focus', () => { if (button.matches(':focus-visible')) watch(true)(); });
    button.addEventListener('blur', watch(false));
    if ('ResizeObserver' in window) new ResizeObserver(size).observe(button.parentElement);
    window.addEventListener('resize', size);
    let was = theme();
    new MutationObserver(() => {
        if (theme() === was) return;
        was = theme();
        draw();
    }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
})();
