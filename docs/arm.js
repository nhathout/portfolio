// "What I do for fun": a workbench in pixel-art 3D. Pick a hobby and the arm goes and gets it,
// does something with it, and puts it back. Or drive the arm yourself.
//
//   things   the seven objects on the bench
//   sets     what comes up through the bench for each hobby: a goal, a net, a TV, ...
//   room     the wall, the window and the bench, painted once for each size and theme
//   motion   overlapping moves with the speed profile of a robot controller
//   acts     what happens for each hobby, one generator each, stepped 60 times a second, and a greeting
//   page     the cards, the readout, and driving by hand
//
// The arm and its inverse kinematics are in pixel-arm.js, the renderer is pixel3d.js.
// Everything is a drawing: no robot of mine looks or works like this one.
(() => {
    const root = document.getElementById('aboutQuests');
    const kit = window.PixelKit;
    if (!root?.querySelector('[data-fun-stage]') || !kit?.art || !window.Pixel3D || !window.PixelArm) return;

    // Setting up the bench takes a moment, so it waits until someone is near.
    let choose = null;
    const open = () => (choose ||= build());
    window.armLab = { pick: id => open()(id) };     // the guided tour starts a hobby from here
    if ('IntersectionObserver' in window) {
        const near = new IntersectionObserver(entries => {
            if (!entries.some(entry => entry.isIntersecting)) return;
            near.disconnect();
            open();
        }, { rootMargin: '600px' });
        near.observe(root);
    } else open();

    function build() {
        const P3 = window.Pixel3D;
        const { u32, clamp, bitmap, pick, hash, noise, expand, mixU32, rng } = kit.art;
        const { M, shapes, ramp, RAMPS } = P3;
        const { box, cylinder, sphere, plate, baked, join, shape, face } = shapes;
        const { PI, sin, cos, hypot, atan2, abs, min, max, sqrt, floor, ceil, round, sign, exp } = Math;
        const TAU = PI * 2;

        // ================ things ================
        const flat = color => ramp(color, color, color, color, color);
        const INK = {
            lime: ramp('#557a25', '#86ad2f', '#b9d93f', '#dcf066', '#f4fbae'),
            seam: ramp('#8ba57a', '#b7cda4', '#e6f0d6', '#f8fbf0', '#ffffff'),
            chalk: ramp('G', 'L', '#d3dde6', 'w', 'w'),
            patch: ramp('k', 'k', '#262b44', 'D', 'D'),
            hold: ramp('p', '#8a3f8f', '#b14fb4', '#d678cc', '#f3b4e4'),
            scoop: ramp('#3b1840', 'p', '#7a3180', '#9a43a0', '#b75bbb'),
            pad: ramp('#262b44', 'D', '#4b5a80', '#6b7da6', '#9fb0cf'),
            cart: ramp('n', '#2f4bab', '#3b6fd6', '#4fa4f0', '#8fd6fb'),
            label: ramp('#c98a4b', '#e9b27a', '#ffe9a8', '#fff3cc', '#fffbe8'),
            sun: ramp('#7d5216', '#c0812a', '#f2b83c', '#ffd75e', '#fff0a6'),
            kart: ramp('#64203a', '#a02a3e', '#df423f', '#f26d50', '#ffa27c'),
            flash: flat('w')
        };
        const put = (s, x, y, z, ...turns) => baked(s, M.mul(M.move(x, y, z), ...turns));
        const disc = (r, h, x, y, z, seg = 12) => put(cylinder(r, h, seg), x, y, z, M.rx(PI / 2));   // facing the visitor
        const circle = (r, n) => Array.from({ length: n }, (_, i) => [cos(i / n * TAU) * r, sin(i / n * TAU) * r]);

        // a flat ring: the outline `a` around the hole `b`, both with the same number of points
        function band(a, b, depth, z = 0) {
            const s = shape();
            const f = z + depth / 2, k = z - depth / 2;
            a.forEach((p, i) => {
                const j = (i + 1) % a.length;
                face(s, [[...p, f], [...a[j], f], [...b[j], f], [...b[i], f]]);
                face(s, [[...b[i], k], [...b[j], k], [...a[j], k], [...p, k]]);
                face(s, [[...p, f], [...p, k], [...a[j], k], [...a[j], f]]);
                face(s, [[...b[j], f], [...b[j], k], [...b[i], k], [...b[i], f]]);
            });
            return s;
        }

        // a ball pushed out of shape, with the light worked out again for the new surface
        function lump(push, seg = 24, rings = 16) {
            const s = sphere(1, seg, rings);
            const spots = {};
            const keys = [];
            for (let i = 0; i < s.p.length; i += 3) {
                const q = push(s.p[i], s.p[i + 1], s.p[i + 2]);
                q.forEach((n, k) => { s.p[i + k] = n; });
                keys.push(q.map(n => n.toFixed(4)).join());
            }
            const corner = i => s.p.slice(i * 3, i * 3 + 3);
            for (let i = 0; i < s.t.length; i += 3) {
                const three = s.t.slice(i, i + 3);
                const [a, b, c] = three.map(corner);
                const u = b.map((n, k) => n - a[k]), v = c.map((n, k) => n - a[k]);
                const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
                three.forEach(j => { const sum = (spots[keys[j]] ||= [0, 0, 0]); n.forEach((q, k) => { sum[k] += q; }); });
            }
            s.n = keys.flatMap(key => { const n = spots[key] || [0, 1, 0]; const l = hypot(...n) || 1; return n.map(q => q / l); });
            return s;
        }

        // a printed gear: a wheel with teeth, and a thicker ring around its hole
        const gear = (teeth, r, depth, colors) => {
            const low = r * 0.767, high = r * 1.2, hole = 0.075;
            const line = Array.from({ length: teeth }, (_, i) => [[-0.29, low], [-0.18, high], [0.18, high], [0.29, low]]
                .map(([k, q]) => [cos((i + k) / teeth * TAU) * q, sin((i + k) / teeth * TAU) * q])).flat();
            return [
                { shape: band(line, circle(hole, teeth * 4), depth), ramp: colors },
                { shape: band(circle(hole + 0.05, 20), circle(hole, 20), depth + 0.05), ramp: colors }
            ];
        };

        // the twelve dark patches of a soccer ball sit on the corners of an icosahedron
        const GOLD = (1 + sqrt(5)) / 2;
        const PATCHES = [1, -1].flatMap(s => [GOLD, -GOLD].flatMap(q => [[0, s, q], [s, q, 0], [q, 0, s]])).map(c => c.map(n => n / hypot(1, GOLD)));

        const PAD = [[-0.11, 0.13], [0.11, 0.13], [0.18, 0.1], [0.22, 0], [0.23, -0.13], [0.195, -0.19], [0.145, -0.17], [0.09, -0.06], [-0.09, -0.06], [-0.145, -0.17], [-0.195, -0.19], [-0.23, -0.13], [-0.22, 0], [-0.18, 0.1]].reverse();
        const BUTTONS = [['jump', 'g', 0.125, -0.012], ['a', 'R', 0.172, 0.036], ['b', 's', 0.078, 0.036], ['c', 'y', 0.125, 0.084]];
        const wheel = (x, z) => disc(0.085, 0.09, x, -0.085, z, 10);

        // half: how far each finger is from the middle when closed on it; grab: how high the fingertips are then;
        // rest: how high its middle is on the bench; across: the fingers close at a right angle to its front;
        // r: it is a ball; mark: a question mark painted on the front, in whole pixels
        const THINGS = {
            tennis: {
                x: -2.3, z: 0.5, half: 0.2, grab: 0.2, rest: 0.2, r: 0.2, pose: [2.7, 1.45], ramp: INK.lime,
                // the seam is where a saddle meets the ball
                tex: (x, y, z) => (abs(z * 0.2 - 1.35 * (x * x - y * y)) < 0.021 * hypot(2.7 * x, 2.7 * y, 0.2) ? INK.seam : null)
            },
            climbing: {
                x: -1.8, z: 1.3, half: 0.225, grab: 0.21, rest: 0.2,
                parts: [
                    {
                        shape: lump((x, y, z) => {
                            const a = atan2(y, x);
                            const bump = 1 + 0.09 * sin(3 * a + 0.5) + 0.05 * sin(4 * a - 1.2);
                            // the lip you hang on sticks out, with a hollow above it for the fingers
                            const lip = z > 0 ? 0.075 * max(0, 1 - abs(y - 0.1) * 1.7) : 0;
                            const scoop = z > 0 ? 0.11 * max(0, 1 - hypot(x * 1.15, (y - 0.62) * 2.3)) : 0;
                            return [x * 0.235 * bump, y * 0.21 * bump, max(z, -0.3) * 0.16 + lip - scoop];
                        }),
                        ramp: INK.hold, tex: (x, y, z) => (z > 0.02 && hypot(x * 4.6, (y - 0.115) * 11) < 0.82 ? INK.scoop : null)
                    },
                    { shape: disc(0.062, 0.02, 0, -0.055, 0.215), ramp: RAMPS.steel },
                    { shape: box(0.045, 0.045, 0.02, 0, -0.055, 0.225), ramp: flat('k') }
                ]
            },
            gaming: {
                x: -1.02, z: 1.86, half: 0.23, grab: 0.2, rest: 0.19,
                parts: [
                    { shape: plate(PAD, 0.13), ramp: INK.pad },
                    { shape: join(box(0.105, 0.036, 0.03, -0.122, 0.035, 0.075), box(0.036, 0.105, 0.03, -0.122, 0.035, 0.075)), ramp: INK.chalk },
                    ...BUTTONS.map(([id, color, x, y]) => ({ id, shape: box(0.045, 0.045, 0.03, x, y, 0.075), ramp: flat(color) }))
                ]
            },
            game: {
                x: -0.08, z: 2.12, half: 0.21, grab: 0.25, rest: 0.22, mark: [0, 0.035, 0.075],
                parts: [
                    { shape: join(box(0.42, 0.34, 0.12, 0, 0.06, 0), box(0.32, 0.12, 0.1, 0, -0.16, 0)), ramp: INK.cart },
                    { shape: box(0.31, 0.225, 0.02, 0, 0.035, 0.062), ramp: INK.label },
                    { shape: join(...[-1, 0, 1].map(k => box(0.07, 0.02, 0.02, k * 0.11, 0.193, 0.06))), ramp: flat('n') }
                ]
            },
            making: { x: 0.86, z: 1.94, half: 0.088, grab: 0.27, rest: 0.24, across: true, parts: gear(9, 0.2, 0.12, INK.sun) },
            agents: {
                // the driving agent: the kart heads for the front left
                x: 1.66, z: 1.42, yaw: PI + 0.55, half: 0.09, grab: 0.155, rest: 0.17, across: true,
                parts: [
                    { shape: join(box(0.5, 0.075, 0.16, 0, -0.06, 0), box(0.17, 0.075, 0.12, 0.14, -0.015, 0), box(0.09, 0.12, 0.17, -0.2, 0.005, 0), box(0.09, 0.03, 0.27, -0.235, 0.09, 0)), ramp: INK.kart },
                    { shape: box(0.05, 0.035, 0.27, 0.255, -0.085, 0), ramp: RAMPS.white },
                    { shape: join(wheel(0.16, 0.13), wheel(0.16, -0.13), wheel(-0.17, 0.135), wheel(-0.17, -0.135)), ramp: RAMPS.black },
                    { shape: join(...[0.18, -0.18].flatMap(z => [0.16, -0.17].map(x => disc(0.036, 0.02, x, -0.085, z, 8)))), ramp: RAMPS.steel },
                    { shape: box(0.12, 0.09, 0.11, -0.045, 0.03, 0), ramp: RAMPS.dark },
                    { shape: box(0.17, 0.135, 0.17, -0.045, 0.145, 0), ramp: RAMPS.white },
                    // the visor goes around the front of its head
                    { shape: join(box(0.13, 0.062, 0.18, -0.015, 0.15, 0), box(0.02, 0.062, 0.13, 0.045, 0.15, 0)), ramp: flat('k') },
                    { id: 'eyes', shape: join(...[-1, 1].flatMap(k => [box(0.02, 0.04, 0.035, 0.05, 0.15, k * 0.035), box(0.035, 0.04, 0.02, 0.012, 0.15, k * 0.086)])), ramp: flat('c') }
                ]
            },
            soccer: {
                x: 2.24, z: 0.58, half: 0.23, grab: 0.23, rest: 0.23, r: 0.23, pose: [2.7, 1.45], ramp: INK.chalk,
                tex: (x, y, z) => {
                    for (const c of PATCHES) if (c[0] * x + c[1] * y + c[2] * z > 0.2128) return INK.patch;
                    return null;
                }
            }
        };
        const IDS = Object.keys(THINGS);
        const MARKS = {
            big: ['.kkk.', 'kk.kk', '...kk', '..kk.', '..kk.', '.....', '..kk.'],
            small: ['kkk', '..k', '.k.', '...', '.k.']
        };
        // every thing at its own place, facing the way it does there
        const homeOf = t => (t.pose
            ? M.mul(M.move(t.x, t.rest, t.z), M.ry(t.pose[0]), M.rx(t.pose[1]))
            : M.mul(M.move(t.x, t.rest, t.z), M.ry(t.yaw || 0)));

        // flash: the parts that light up
        function drawThing(v, t, m, { outline, clip = false, flash = null, part = 0, shadow = true } = {}) {
            const how = { outline, clip, part, shadow };
            if (t.r) {
                v.ball(t, m, how);
                return;
            }
            t.parts.forEach(piece => v.draw(flash && piece.id && flash.includes(piece.id) ? { shape: piece.shape, ramp: INK.flash } : piece, m, how));
            if (t.mark && m[10] > 0.6) {
                const rows = v.unit > 36 ? MARKS.big : MARKS.small;
                v.sprite(rows, M.at(m, ...t.mark), { swap: { k: 'p' }, ay: 0.5, near: 1, part, outline, clip });
            }
        }

        // ================ sets ================
        // Each one waits under the bench and comes up through a hatch when its hobby is picked.
        // foot: the hatch [left, right, back, front]; tall: how far down it has to go to be gone;
        // body(v, m, s) draws what stands still once it is up, live(v, m, s) what moves on it: m lifts it, s is
        // what is going on with it. look(s): changes when the body looks different, null while it moves.
        const PAINT = {
            slate: ramp('#1f2540', '#2c3557', '#3d4a70', '#55678f', '#8496b8'),
            cream: ramp('#6f6250', '#a8977c', '#d8caa9', '#efe5c8', '#fffaf0'),
            panel: ramp('#38425f', '#4d5b7c', '#66789b', '#8496b5', '#b3c2d6'),
            chrome: ramp('#54627a', '#8698ad', '#b9c8d6', '#e2eaf0', '#ffffff'),
            blue: ramp('n', '#2f55b0', '#3f7fe0', '#5fb0f5', '#a8e2fb'),
            orange: ramp('#7a3318', '#b8542a', '#e87b43', '#f8a466', '#ffd49a'),
            filament: ramp('#1c6f9e', '#2f9fd8', '#4fc8f0', '#8feaf7', '#e0fdff')
        };
        // the shapes of a set are made when they are first needed, see rehearse()
        const lazy = make => { let made = null; return () => (made ||= make()); };
        const spot = (m, x, y, z) => M.at(m, x, y, z);
        const stick = (w, x0, y0, z0, x1, y1, z1) => box(abs(x1 - x0) + w, abs(y1 - y0) + w, abs(z1 - z0) + w, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);

        // ---- the goal ----
        const GOAL = { x: 2.02, z: -0.84, turn: -0.5, w: 1.24, h: 0.88, d: 0.5 };
        const goalFrame = lazy(() => [
            { shape: join(stick(0.055, -0.62, 0, 0, -0.62, 0.88, 0), stick(0.055, 0.62, 0, 0, 0.62, 0.88, 0), stick(0.055, -0.62, 0.88, 0, 0.62, 0.88, 0)), ramp: RAMPS.white },
            { shape: join(stick(0.03, -0.62, 0.01, -0.5, 0.62, 0.01, -0.5), stick(0.03, -0.62, 0.01, -0.5, -0.62, 0.01, 0), stick(0.03, 0.62, 0.01, -0.5, 0.62, 0.01, 0)), ramp: RAMPS.steel }
        ]);
        // the net hangs from the bar, a little back, then slopes down; `push` bends it outwards around one spot
        function netSpot(u, s, push) {
            const x = (u - 0.5) * GOAL.w;
            const top = 0.16;
            let y = GOAL.h, z = -s / 0.18 * top;
            if (s > 0.18) {
                const k = (s - 0.18) / 0.82;
                y = GOAL.h * (1 - k);
                z = -top - (GOAL.d - top) * k;
            }
            if (push.k) {
                const dx = x - push.x, dy = y - push.y;
                const near = exp(-(dx * dx + dy * dy) / 0.11) * push.k * sin(min(1, s * 1.6) * PI / 2) * min(1, (1 - s) * 5);
                z -= near;
                y += near * 0.15;
                // the threads give way to the sides as well, so that it shows from the front
                const side = near * 0.55 / (hypot(dx, dy) + 0.12);
                return [x + dx * side * min(1, u * 6, (1 - u) * 6), y + dy * side, z];
            }
            return [x, y, z];
        }
        function goalBody(v, lift, s) {
            // the frame shakes as long as the net does
            const m = M.mul(lift, M.move(GOAL.x + s.push.k * 0.07 * (s.push.beat % 4 < 2 ? 1 : -1), 0, GOAL.z), M.ry(GOAL.turn));
            goalFrame().forEach(piece => v.draw(piece, m, { clip: true, part: 40 }));
            const nx = max(6, round(GOAL.w * v.unit / 5.5)), ny = max(5, round(1.15 * v.unit / 6));
            const node = (i, j) => spot(m, ...netSpot(i / nx, j / ny, s.push));
            const how = { clip: true, part: 41, outline: false };
            const line = (a, b) => v.line(a, b, '#e6edf2', how);
            for (let j = 0; j <= ny; j += 1) {
                for (let i = 0; i <= nx; i += 1) {
                    const here = node(i, j);
                    if (i < nx && j) line(here, node(i + 1, j));
                    if (j < ny) line(here, node(i, j + 1));
                }
                // the sides
                if (j > 1 && j < ny) [0, 1].forEach(u => { const [x, y] = netSpot(u, j / ny, s.push); line(spot(m, x, y, 0), node(u * nx, j)); });
            }
        }

        // ---- the television, and the console beside it ----
        const TV = { x: -1.9, y: 0.66, z: -1.02, screen: [-0.115, 0.01, 1.06, 0.8] };
        const tvParts = lazy(() => [
            { shape: join(box(1.46, 1.04, 0.46, 0, 0, -0.02), box(0.16, 0.14, 0.3, -0.5, -0.58, 0), box(0.16, 0.14, 0.3, 0.5, -0.58, 0)), ramp: PAINT.slate },
            { shape: box(1.18, 0.92, 0.04, TV.screen[0], TV.screen[1], 0.23), ramp: PAINT.cream },
            { shape: join(disc(0.07, 0.06, 0.6, 0.24, 0.23), disc(0.07, 0.06, 0.6, 0.02, 0.23)), ramp: PAINT.cream },
            { shape: join(...[0, 1, 2].map(k => box(0.14, 0.022, 0.02, 0.6, -0.2 - k * 0.065, 0.215))), ramp: flat('#1f2540') }
        ]);
        const CONSOLE = { x: -0.72, z: -0.98, top: 0.21, float: 0.4 };      // float: the foot of what hovers over it
        const consoleParts = lazy(() => [
            { shape: join(box(0.62, 0.15, 0.5, 0, 0.075, 0), box(0.52, 0.06, 0.2, 0, 0.18, 0)), ramp: PAINT.chrome },
            { shape: box(0.46, 0.02, 0.14, 0, 0.205, 0), ramp: flat('#8698ad') },
            { shape: join(box(0.1, 0.05, 0.02, -0.18, 0.08, 0.25), box(0.1, 0.05, 0.02, -0.04, 0.08, 0.25)), ramp: flat('D') }
        ]);
        function tvBody(v, lift, s) {
            const m = M.mul(lift, M.move(TV.x, TV.y, TV.z));
            tvParts().forEach(piece => v.draw(piece, m, { clip: true, part: 42 }));
            const base = spot(m, 0.1, 0.5, 0);
            [[-0.34, 0.42], [0.3, 0.46]].forEach(([x, y]) => {
                const tip = spot(m, 0.1 + x, 0.5 + y, 0);
                v.line(base, tip, '#b9c8d6', { clip: true, outline: 'k', part: 43 });
                v.sprite(['LL', 'LL'], tip, { clip: true, outline: 'k', part: 43, ay: 0.5 });
            });
            if (s.console) consoleParts().forEach(piece => v.draw(piece, M.mul(lift, M.move(CONSOLE.x, 0, CONSOLE.z)), { clip: true, part: 44 }));
        }
        function tvLive(v, lift, s) {
            const m = M.mul(lift, M.move(TV.x, TV.y, TV.z));
            // the picture is painted in whole pixels, straight onto the glass
            const [x, y, w, h] = TV.screen;
            const a = spot(m, x - w / 2, y + h / 2, 0.26), b = spot(m, x + w / 2, y - h / 2, 0.26);
            const p = v.project(a.x, a.y, a.z), q = v.project(b.x, b.y, b.z);
            const wide = round(q.x - p.x), high = round(q.y - p.y);
            v.sprite(glass(wide, high), { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: a.z }, { ay: 0.5, near: 1.5, clip: true, part: 42 });
            if (!s.console) return;
            // the pad on top of it lights up, and carries what floats above it
            const at = (x, y, z) => spot(lift, CONSOLE.x + x, y, CONSOLE.z + z);
            v.sprite([s.on ? 'g' : 'r'], at(0.2, 0.08, 0.26), { ay: 0.5, near: 2, clip: true, part: 44 });
            if (!s.on) return;
            v.sprite(['c'.repeat(max(5, round(0.38 * v.unit)))], at(0, CONSOLE.top, 0), { ay: 0.5, near: 2, clip: true, part: 44 });
            for (let k = 0; k < 7; k += 1) {
                const u = (clock * 0.9 + k / 7) % 1;
                v.sprite([u < 0.5 ? 'cc' : 'c'], at((k * 3 % 7 / 6 - 0.5) * 0.36, CONSOLE.top + 0.03 + u * (CONSOLE.float - CONSOLE.top - 0.06), 0.02), { ay: 0.5, clip: true });
            }
        }

        // ---- the climbing wall ----
        const WALL = { x: -1.95, z: -1.0, w: 1.36, h: 1.6, d: 0.14, spot: [0.27, 1.38] };
        // the small holds: x, y on the wall, size, colour
        const HOLDS = [[-0.42, 0.24, 0.07, 'y'], [-0.12, 0.42, 0.06, 'g'], [-0.45, 0.62, 0.06, 's'], [0.2, 0.3, 0.06, 'o'], [0.02, 0.74, 0.07, 'y'], [0.42, 0.62, 0.07, 'g'], [-0.3, 0.98, 0.07, 'o'], [0.24, 0.98, 0.06, 's'], [-0.46, 1.32, 0.06, 'g'], [0.52, 1.1, 0.05, 'y']];
        const wallParts = lazy(() => [
            {
                shape: box(WALL.w, WALL.h, WALL.d, 0, WALL.h / 2, 0), ramp: PAINT.panel,
                // two boards
                tex: (x, y, z) => (z > 0 && abs(y - 0.84) < 0.012 ? RAMPS.dark : null)
            },
            ...HOLDS.map(([x, y, r, color]) => ({ shape: put(sphere(r, 10, 6), x, y, WALL.d / 2, M.scale(1.15, 0.85, 0.8)), ramp: { y: INK.sun, g: RAMPS.green, s: PAINT.blue, o: PAINT.orange }[color] }))
        ]);
        function wallBody(v, lift, s) {
            const m = M.mul(lift, M.move(WALL.x, 0, WALL.z));
            wallParts().forEach((piece, i) => v.draw(piece, m, { clip: true, part: 45 + (i ? 1 : 0), shadow: !i }));
            // the pattern of the boards, and the cross where the missing hold goes
            for (let i = 0; i < 6; i += 1) {
                for (let j = 0; j < 7; j += 1) v.sprite(['D'], spot(m, -0.55 + i * 0.22, 0.12 + j * 0.225, WALL.d / 2), { ay: 0.5, near: 0.5, clip: true, part: 45 });
            }
            if (!s.full) v.sprite(['w.w', '.w.', 'w.w'], spot(m, WALL.spot[0], WALL.spot[1], WALL.d / 2), { ay: 0.5, near: 1, clip: true, part: 45 });
        }

        // ---- tennis: a net, and a racket in its stand ----
        const COURT = { a: [-1.27, 1.52], b: [-0.78, 0.5], h: 0.42, stand: [1.32, 0.72], grip: 1.07 };
        const oval = (rx, ry, x, n = 22) => Array.from({ length: n }, (_, i) => [x + cos(i / n * TAU) * rx, sin(i / n * TAU) * ry]);
        // it points along x from the fingers to its head, and its strings lie in the x-y plane
        const RACKET = { sweet: 0.7 };
        const racketParts = lazy(() => [
            { shape: band(oval(0.33, 0.255, 0.7), oval(0.275, 0.2, 0.7), 0.055), ramp: RAMPS.red },
            { shape: join(...[1, -1].map(k => put(box(0.24, 0.035, 0.045), 0.31, k * 0.052, 0, M.rz(k * 0.42)))), ramp: RAMPS.red },
            { shape: box(0.36, 0.06, 0.065, 0.03, 0, 0), ramp: RAMPS.dark }
        ]);
        function drawRacket(v, m, how = {}) {
            racketParts().forEach(piece => v.draw(piece, m, { part: 48, ...how }));
            const n = v.unit > 36 ? 5 : 4;
            for (let i = 1; i < n; i += 1) {
                const k = i / n * 2 - 1;
                const half = sqrt(1 - k * k);
                v.line(spot(m, 0.7 + k * 0.29, -half * 0.215, 0), spot(m, 0.7 + k * 0.29, half * 0.215, 0), '#f4f4f4', { part: 49, ...how, outline: false });
                v.line(spot(m, 0.7 - half * 0.29, k * 0.215, 0), spot(m, 0.7 + half * 0.29, k * 0.215, 0), '#f4f4f4', { part: 49, ...how, outline: false });
            }
        }
        const HANG = M.rz(-PI / 2);      // the head points down
        const racketAtStand = lift => M.mul(lift, M.move(COURT.stand[0], COURT.grip, COURT.stand[1]), HANG);
        // a flat foot, and a low rail to lean on
        const standParts = lazy(() => [{ shape: join(box(0.5, 0.05, 0.34, 0, 0.025, 0), box(0.44, 0.16, 0.05, 0, 0.1, -0.1)), ramp: PAINT.slate }]);
        const LONG = hypot(COURT.b[0] - COURT.a[0], COURT.b[1] - COURT.a[1]);
        const netParts = lazy(() => [
            { shape: join(box(0.05, 0.47, 0.05, -LONG / 2, 0.235, 0), box(0.05, 0.47, 0.05, LONG / 2, 0.235, 0)), ramp: PAINT.slate },
            { shape: box(LONG, 0.085, 0.03, 0, COURT.h, 0), ramp: RAMPS.white }
        ]);
        function courtBody(v, lift, s) {
            const [ax, az] = COURT.a, [bx, bz] = COURT.b;
            const at = (u, y) => spot(lift, ax + (bx - ax) * u, y, az + (bz - az) * u);
            const how = { clip: true, part: 47, outline: false };
            const m = M.mul(lift, M.move((ax + bx) / 2, 0, (az + bz) / 2), M.ry(atan2(az - bz, bx - ax)));
            netParts().forEach(piece => v.draw(piece, m, { clip: true, part: 46 }));
            const nx = max(7, round(LONG * v.unit / 5)), ny = v.unit > 36 ? 4 : 3;
            for (let i = 1; i < nx; i += 1) v.line(at(i / nx, 0.02), at(i / nx, COURT.h), '#2c3557', how);
            for (let j = 1; j < ny; j += 1) v.line(at(0, COURT.h * j / ny), at(1, COURT.h * j / ny), '#2c3557', how);
            const st = M.mul(lift, M.move(COURT.stand[0], 0, COURT.stand[1]));
            standParts().forEach(piece => v.draw(piece, st, { clip: true, part: 50 }));
            if (s.racket === 'stand') drawRacket(v, racketAtStand(lift), { clip: true });
        }

        // ---- the 3D printer, and the tiny robot it makes ----
        // plate: how high the bed is; rail: where the head runs, behind the middle; out: how far the bed slides
        // towards the visitor when the print is done
        const PRINTER = { x: 2.02, z: -1.02, w: 1.28, plate: 0.27, rail: -0.2, top: 1.5, out: 0.34 };
        const printerParts = lazy(() => [
            { shape: join(box(1.5, 0.15, 0.84, 0, 0.075, 0), box(1.5, 0.05, 0.3, 0, 0.17, PRINTER.rail)), ramp: PAINT.slate },
            { shape: join(...[-1, 1].map(k => box(0.13, 1.32, 0.15, k * PRINTER.w / 2, 0.84, PRINTER.rail)), box(PRINTER.w + 0.13, 0.13, 0.17, 0, PRINTER.top, PRINTER.rail)), ramp: PAINT.chrome },
            { shape: box(0.42, 0.09, 0.02, -0.42, 0.08, 0.42), ramp: flat('k') }
        ]);
        const plateParts = lazy(() => [{ shape: box(0.82, 0.05, 0.62, 0, PRINTER.plate - 0.025, 0), ramp: RAMPS.dark }]);
        const railParts = lazy(() => [{ shape: box(PRINTER.w - 0.1, 0.09, 0.09), ramp: RAMPS.steel }]);
        const headParts = lazy(() => [
            { shape: box(0.27, 0.25, 0.2, 0, 0.23, 0), ramp: RAMPS.dark },
            { shape: box(0.13, 0.06, 0.02, 0, 0.27, 0.105), ramp: INK.sun },
            { shape: box(0.07, 0.11, 0.07, 0, 0.055, 0), ramp: RAMPS.yellow }
        ]);
        // the roll of filament at its side
        const SPOOL = { x: 0.73, y: 0.98, z: 0, r: 0.21 };
        const spoolParts = lazy(() => [
            { shape: band(circle(SPOOL.r, 18), circle(0.07, 18), 0.13), ramp: RAMPS.dark },
            { shape: band(circle(SPOOL.r - 0.035, 18), circle(0.1, 18), 0.17), ramp: PAINT.filament }
        ]);

        // The tiny robot is made of boxes only, so it can be cut at any height: [w, h, d, x, y, z, colour].
        // half and grab are for the fingers, as with the things above.
        const TINY = { half: 0.185, grab: 0.42, tall: 0.6, layers: 15 };
        const tinyBoxes = [
            [0.13, 0.1, 0.24, -0.095, 0.05, 0, 'foot'], [0.13, 0.1, 0.24, 0.095, 0.05, 0, 'foot'],
            [0.25, 0.17, 0.17, 0, 0.18, 0, 'coat'], [0.1, 0.06, 0.02, 0, 0.19, 0.09, 'lamp'],
            [0.07, 0.14, 0.1, -0.17, 0.19, 0, 'coat'],
            [0.37, 0.23, 0.26, 0, 0.385, 0, 'coat'], [0.29, 0.14, 0.02, 0, 0.385, 0.135, 'face'],
            [0.035, 0.05, 0.035, 0, 0.52, 0, 'foot'], [0.075, 0.06, 0.075, 0, 0.57, 0, 'lamp']
        ];
        const tinyArm = [0.07, 0.14, 0.1, 0.17, 0.19, 0, 'coat'];
        const COLORS = { foot: RAMPS.dark, coat: PAINT.filament, lamp: INK.sun, face: flat('k'), hot: ramp('#ef7d57', '#ef7d57', '#f8a466', '#ffcd75', '#ffe9a8') };
        // the robot as far as it is printed, with the newest layer still glowing
        const cuts = {};
        function tinyCut(layers) {
            return (cuts[layers] ||= (() => {
                const top = layers / TINY.layers * TINY.tall, done = layers >= TINY.layers;
                const byColor = {};
                [...tinyBoxes, ...(done ? [] : [tinyArm])].forEach(([w, h, d, x, y, z, color]) => {
                    const low = y - h / 2, high = min(y + h / 2, top);
                    if (high <= low + 0.004) return;
                    (byColor[color] ||= []).push(box(w, high - low, d, x, (low + high) / 2, z));
                    if (!done && high === top) (byColor.hot ||= []).push(box(w + 0.01, 0.03, d + 0.01, x, high, z));
                });
                return Object.entries(byColor).map(([color, list]) => ({ shape: join(...list), ramp: COLORS[color] }));
            })());
        }
        const tinyHand = { shape: box(0.07, 0.14, 0.1, 0, -0.045, 0), ramp: COLORS.coat };
        // awake: its eyes are open; lift: how far it raises its arm; glad: it smiles with its eyes
        function drawTiny(v, m, { layers = TINY.layers, awake = false, lift = 0, glad = false } = {}, how = {}) {
            const all = { part: 60, ...how };
            tinyCut(layers).forEach(piece => v.draw(piece, m, all));
            if (layers < TINY.layers) return;
            v.draw(tinyHand, M.mul(m, M.move(0.172, 0.235, 0), M.rz(lift)), all);
            if (m[10] < 0.35) return;
            // the eyes are whole pixels, so that they stay sharp
            const big = v.unit > 36;
            const eye = !awake ? (big ? ['DD'] : ['D']) : glad ? (big ? ['.cc.', 'c..c'] : ['c']) : big ? ['cc', 'cc', 'cc'] : ['c', 'c'];
            [-1, 1].forEach(k => v.sprite(eye, M.at(m, k * 0.075, 0.385, 0.146), { ay: 0.5, near: 1.5, ...all }));
        }

        function printerBody(v, lift) {
            const m = M.mul(lift, M.move(PRINTER.x, 0, PRINTER.z));
            printerParts().forEach((piece, i) => v.draw(piece, m, { clip: true, part: 51 + (i === 1) }));
        }
        // s: grown, how many layers are done; x, y: where the tip of the nozzle is; slide: the bed; turn: the roll
        function printerLive(v, lift, s) {
            const m = M.mul(lift, M.move(PRINTER.x, 0, PRINTER.z));
            const { x, y } = s;
            const all = (parts, at, part) => parts.forEach(piece => v.draw(piece, M.mul(m, at), { clip: true, part }));
            all(plateParts(), M.move(0, 0, s.slide), 53);
            all(railParts(), M.move(0, y + 0.24, PRINTER.rail), 54);
            all(headParts(), M.move(x, y, PRINTER.rail + 0.18), 55);
            all(spoolParts(), M.move(SPOOL.x, SPOOL.y, SPOOL.z), 56);
            for (let k = 0; k < 3; k += 1) {
                const a = s.turn + k / 3 * TAU;
                v.sprite(['w'], spot(m, SPOOL.x + cos(a) * 0.12, SPOOL.y + sin(a) * 0.12, SPOOL.z + 0.09), { ay: 0.5, near: 1.5, clip: true, part: 56 });
            }
            // the filament goes up over the frame and down to the head
            const over = spot(m, 0.42, PRINTER.top + 0.07, PRINTER.rail + 0.1);
            v.line(spot(m, SPOOL.x, SPOOL.y + SPOOL.r - 0.03, SPOOL.z + 0.08), over, '#4fc8f0', { clip: true });
            v.line(over, spot(m, x, y + 0.35, PRINTER.rail + 0.18), '#4fc8f0', { clip: true });
            // how much is done, on its little screen
            const n = v.unit > 36 ? 9 : 5, done = round(s.grown / TINY.layers * n);
            v.sprite(['g'.repeat(done) + 'D'.repeat(n - done)], spot(m, -0.42, 0.08, 0.44), { ay: 0.5, near: 2, clip: true, part: 51 });
        }

        const SETS = {
            goal: { foot: [1.28, 2.95, -1.55, -0.45], tall: 1.05, body: goalBody, look: s => (s.push.k ? null : 'at rest') },
            tv: { foot: [-2.68, -1.12, -1.32, -0.72], tall: 1.7, body: tvBody, live: tvLive, look: s => `${s.console}` },
            wall: { foot: [-2.68, -1.22, -1.15, -0.85], tall: 1.75, body: wallBody, look: s => `${s.full}` },
            court: { foot: null, tall: 1.75, body: courtBody, look: s => s.racket },
            printer: { foot: [1.28, 2.95, -1.55, -0.45], tall: 1.75, body: printerBody, live: printerLive, look: () => 'always the same' }
        };
        // ================ room ================
        // Painted once for each size and theme: a sunny morning, or a night with the lamp on.
        const PITCH = 0.46;
        const SP = sin(PITCH), CP = cos(PITCH);
        const BACK = -1.75, FRONT = 2.72;       // the edges of the bench, in scene units
        const len = (x, y) => sqrt(x * x + y * y);      // hypot() is too slow to ask for every pixel
        const LOOKS = {
            day: {
                wall: ['#6fa396', '#7fb1a4', '#90beb1', '#a3ccbf', '#b8dacd'],
                rail: ['#4f7f74', '#5d8f83', '#86b5a8'],
                frame: ['#8f8a74', '#cfc9b0', '#ebe6d2', '#fbf8ea'],
                sky: ['#8fd0e0', '#a9dde6', '#c4e9ea', '#def3ec', '#f4f8e6'],
                hills: [['#a3cdd0', '#b7dadb'], ['#7fb8ac', '#93c6b9'], ['#4d9483', '#5fa593'], ['#2f7162', '#3d8272']],
                wood: ['#7f5231', '#a87345', '#c99763', '#dbb07b', '#ebc897'],
                face: ['#5e3a22', '#7f5231', '#96643b'],
                mat: ['#1f5a55', '#27695f', '#2f776b', '#4b9b88', '#7fc2ac'],
                shelf: ['#7f5231', '#a87345', '#dbb07b'],
                spool: '#566c86', shadow: 0x55302818
            },
            night: {
                wall: ['#0d152c', '#121c38', '#182545', '#213155', '#2f3f66'],
                rail: ['#0b1226', '#141e3a', '#263458'],
                frame: ['#0c1226', '#1d2846', '#2b3860', '#43527c'],
                sky: ['#050a1a', '#0a142b', '#10203f', '#183052', '#24466a'],
                hills: [['#142844', '#1b3352'], ['#0f2038', '#152a45'], ['#0a182c', '#0f2036'], ['#060e1e', '#0a1528']],
                wood: ['#2a1f2e', '#3b2b38', '#523a40', '#6d4d49', '#8f6a55'],
                face: ['#17121f', '#231a29', '#33262f'],
                mat: ['#0d2b36', '#113440', '#173f4b', '#2a606b', '#478d90'],
                shelf: ['#231a29', '#3b2b38', '#6d4d49'],
                spool: '#0d152c', shadow: 0x70140a05
            }
        };
        const ROVER = ['....llll.....', '..hhRRRRhh...', '..ooooooo....', '.oGLLLLLwo...', '.oGkkkkcco...', '.oGkkkkkko...', '..ooooooo....', '...oDGGo.....', '.ooGGGGLwoo..', 'okkkkkkkkkko.', 'okDkDkDkDkko.', '.oooooooooo..'];
        const PLANT = ['...l...g...', '.g.gl.gl.g.', '.lg.gglg.gl', '..gglgtgg..', '.g.ggtgg.g.', '..kkkkkkk..', '..krRRRok..', '...kRRok...', '...kkkkk...'];
        const TOOLS = [
            ['.kkk.kkk.', 'kLwk.kwLk', 'kLwkkkwLk', 'kGLwwwLGk', '.kGLLLGk.', '..kkLkk..', '...kLk...', '...kLk...', '...kLk...', '...kLk...', '...kLk...', '...kGk...', '...kkk...'],
            ['.kkk.', 'kRok.', 'kRok.', 'kRok.', 'krRk.', '.kkk.', '.kLk.', '.kLk.', '.kLk.', '.kLk.', '.kGk.', '..k..'],
            ['..k...k..', '.kGk.kGk.', '.kGLkLGk.', '..kGGGk..', '...kDk...', '..kbkbk..', '.kbk.kbk.', '.kbk.kbk.', '.kbk.kbk.', '.kbk.kbk.', '..k...k..']
        ];

        // where the scene lands in a picture of W by H art pixels
        function framing(W, H) {
            const unit = min(W / 6.1, H / 4.95);
            const cx = round(W / 2);
            const cy = round(H - max(7, unit * 0.27) - FRONT * SP * unit);
            return { W, H, unit, cx, cy, back: round(cy + BACK * SP * unit), front: round(cy + FRONT * SP * unit) };
        }

        // in four steps, so that the page can put a frame between them
        function* paintRoom({ W, H, unit, cx, cy, back, front }, night) {
            const B = bitmap(W, H);
            const look = LOOKS[night ? 'night' : 'day'];
            const tones = list => list.map(c => (Array.isArray(c) ? c.map(u32) : u32(c)));
            const c = Object.fromEntries(Object.entries(look).filter(([, value]) => Array.isArray(value)).map(([key, value]) => [key, tones(value)]));
            const pal = Object.fromEntries(Object.entries({ ...kit.PALETTE, o: night ? '#05070f' : '#1a1c2c', O: '#ef7d57', h: '#d9a94e', l: '#f3d98a' }).map(([key, value]) => [key, u32(value)]));
            const rect = (x, y, w, h, color) => { for (let j = 0; j < h; j += 1) for (let i = 0; i < w; i += 1) B.set(x + i, y + j, color); };
            const stamp = (rows, x, y, swap = {}) => rows.forEach((row, j) => [...row].forEach((key, i) => { if (key !== '.') B.set(x + i, y + j, pal[swap[key] || key]); }));
            const mix = (x, y, color, f) => { if (x >= 0 && y >= 0 && x < W && y < H) B.buf[y * W + x] = mixU32(B.buf[y * W + x], color, f); };
            // broad flat tones with a narrow dithered seam between them
            const tone = (list, value, x, y) => { const v = clamp(value, 0, list.length - 1), i = floor(v); return pick(list, i + clamp((v - i - 0.5) * 3 + 0.5, 0, 1), x, y); };
            const small = W < 240;

            // ---- the wall, lit by the window by day and by the lamp at night ----
            const win = { w: round(clamp(unit * 1.72, 38, 84)), h: round(clamp(back * 0.56, 30, 70)), y: max(8, round(back * 0.14)) };
            win.x = max(6, round(cx - unit * (small ? 2.95 : 3.3)));
            for (let y = 0; y < back; y += 1) {
                for (let x = 0; x < W; x += 1) {
                    const v = night
                        ? 3.6 - len((x - cx) / (unit * 2.7), (y - back * 0.62) / (unit * 1.9)) * 2.1
                        : 3.5 - len((x - win.x - win.w * 0.9) / (unit * 3.6), (y - back * 0.4) / (unit * 3.2)) * 1.8;
                    B.set(x, y, tone(c.wall, v, x, y));
                }
            }
            if (!night) {
                // the sun draws the window on the wall
                const w = win.w * 0.42, h = win.h * 0.42;
                for (let k = 0; k < 4; k += 1) {
                    for (let y = 0; y < h; y += 1) {
                        for (let x = 0; x < w; x += 1) {
                            const down = (k >> 1) * (h + 3) + y;
                            const X = round(win.x + win.w + unit * 0.5 + (k & 1) * (w + 3) + x + down * 0.45), Y = round(win.y + unit * 0.35 + down);
                            if (Y < back - 7 && X < W) B.set(X, Y, c.wall[4]);
                        }
                    }
                }
            }

            yield;
            // ---- the window, with the hills of the landing page behind it ----
            {
                const { x: X, y: Y, w, h } = win;
                rect(X - 3, Y - 3, w + 6, h + 6, c.frame[1]);
                rect(X - 3, Y - 3, w + 6, 1, c.frame[3]);
                rect(X - 3, Y - 3, 1, h + 6, c.frame[2]);
                rect(X - 1, Y - 1, w + 2, h + 2, c.frame[0]);
                const sky = expand(look.sky, 2).map(u32);
                for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) B.set(X + x, Y + y, tone(sky, y / h * 0.95 * (sky.length - 1), x, y));
                const r = rng(8);
                if (night) {
                    for (let i = 0; i < w * h / 80; i += 1) B.set(X + floor(r() * w), Y + floor(r() ** 1.3 * h * 0.6), u32(r() > 0.5 ? '#c8d2f0' : '#6f86b8'));
                    for (let y = -5; y <= 5; y += 1) for (let x = -5; x <= 5; x += 1) if (hypot(x, y) < 4.6 && hypot(x + 2.4, y - 1) > 3.9) B.set(X + round(w * 0.74) + x, Y + round(h * 0.2) + y, u32('#f4ecca'));
                } else {
                    [[0.2, 0.2, 9], [0.66, 0.3, 12]].forEach(([u, q, n]) => {
                        const x = X + round(u * w) - (n >> 1), y = Y + round(q * h);
                        rect(x, y, n, 2, u32('#fbfdf8'));
                        rect(x + 2, y - 2, n >> 1, 2, u32('#fbfdf8'));
                        rect(x + 1, y + 2, n - 2, 1, u32('#dbeaee'));
                    });
                }
                c.hills.forEach(([dark, lit], i) => {
                    for (let x = 0; x < w; x += 1) {
                        const u = abs(x / w - 0.5) * 2;
                        const lift = [0.16, 0.1, 0.08, 0.04][i];
                        const top = round(h * ([0.62, 0.72, 0.82, 0.92][i] - lift * noise(x * 0.09 + 3, 0, 40 + i) - lift * 0.7 * u * u));
                        for (let y = max(0, top); y < h; y += 1) B.set(X + x, Y + y, y - top < (i ? 1 : 2) ? lit : dark);
                        // pines
                        if (i % 3 && hash(x, i, 61) < 0.3) {
                            const n = 2 + floor(hash(x, i, 62) * (2 + i));
                            for (let k = 0; k < n; k += 1) for (let q = k > n / 2 ? -1 : 0; q <= (k > n / 2 ? 1 : 0); q += 1) if (x + q >= 0 && x + q < w) B.set(X + x + q, Y + top - n + k, dark);
                        }
                    }
                });
                const mid = X + (w >> 1) - 1, bar = Y + floor(h * 0.46);
                rect(mid, Y, 2, h, c.frame[2]);
                rect(mid + 2, Y, 1, h, c.frame[0]);
                rect(X, bar, w, 2, c.frame[2]);
                rect(X, bar + 2, w, 1, c.frame[0]);
                rect(X - 6, Y + h + 3, w + 12, 3, c.frame[2]);
                rect(X - 6, Y + h + 3, w + 12, 1, c.frame[3]);
                rect(X - 5, Y + h + 6, w + 10, 1, c.wall[night ? 0 : 1]);
            }

            // ---- a shelf: a plant, filament for the printer, and my robot in my hat ----
            const shelf = { w: round(clamp(unit * (small ? 1.72 : 2.05), 44, 100)), y: round(back * 0.42) };
            shelf.x = min(W - shelf.w - (small ? 4 : 8), round(cx + unit * 1.5));
            const end = shelf.x + shelf.w;
            rect(shelf.x, shelf.y, shelf.w, 1, c.shelf[2]);
            rect(shelf.x, shelf.y + 1, shelf.w, 2, c.shelf[1]);
            rect(shelf.x, shelf.y + 3, shelf.w, 1, c.shelf[0]);
            rect(shelf.x + 1, shelf.y + 4, shelf.w, 2, c.wall[night ? 0 : 1]);
            [0.14, 0.84].forEach(u => rect(shelf.x + round(shelf.w * u), shelf.y + 4, 2, 4, c.shelf[0]));
            const R = clamp(round(unit * 0.16), 5, 7);
            stamp(PLANT, shelf.x + 2, shelf.y - PLANT.length);
            let next = shelf.x + 15;
            [['#d8403f', '#f2805c'], ['#3b5dc9', '#5fa8f5'], ['#dd9440', '#ffcd75']].forEach(([color, light]) => {
                if (next + R * 2 > end - 15) return;
                for (let j = -R; j < R; j += 1) {
                    for (let i = -R; i < R; i += 1) {
                        const d = hypot(i + 0.5, j + 0.5) / R;
                        if (d <= 1) B.set(next + R + i, shelf.y - R + j, u32(d > 0.84 ? '#1a1c2c' : d > 0.42 ? (i + j < -R * 0.6 ? light : color) : d > 0.24 ? '#333c57' : look.spool));
                    }
                }
                next += R * 2 + 1;
            });
            stamp(ROVER, end - 14, shelf.y - ROVER.length);
            // the tools hang from a magnetic strip
            const strip = { x: shelf.x + round(shelf.w * 0.2), y: shelf.y + 9 };
            let hook = strip.x + 2;
            const hung = TOOLS.filter(rows => strip.y + rows.length + 2 < back - 9);
            if (hung.length === 3) {
                rect(strip.x, strip.y, 39, 2, pal.k);
                rect(strip.x, strip.y, 39, 1, pal[night ? 'D' : 'G']);
                hung.forEach(rows => {
                    stamp(rows, hook, strip.y + 1);
                    hook += rows[0].length + 6;
                });
            }
            // on a very wide stage the far wall gets a pinboard with sketches
            if (W > 400) {
                const x = round(cx + unit * 4), y = round(back * 0.2), w = round(unit * 1.5), h = round(back * 0.42);
                rect(x, y, w, h, c.shelf[0]);
                rect(x + 2, y + 2, w - 4, h - 4, c.shelf[1]);
                [[0.1, 0.14, 0.36, 0.42], [0.54, 0.1, 0.34, 0.34], [0.16, 0.62, 0.3, 0.26], [0.52, 0.52, 0.38, 0.38]].forEach(([u, q, a, b], i) => {
                    const px = x + round(u * w), py = y + round(q * h), pw = round(a * w), ph = round(b * h);
                    rect(px + 1, py + 1, pw, ph, c.shelf[0]);
                    rect(px, py, pw, ph, c.frame[night ? 2 : 3]);
                    for (let k = 3; k < ph - 2; k += 3) rect(px + 2, py + k, pw - 4 - (hash(k, i) * 5 | 0), 1, c.frame[night ? 3 : 1]);
                    rect(px + (pw >> 1), py, 2, 2, pal[['R', 'y', 's', 'g'][i]]);
                });
                // and a bookcase stands on the other side
                const bx = round(cx - unit * 5.4), by = round(back * 0.24), bw = round(unit * 1.5);
                rect(bx, by, bw, back - by, c.shelf[1]);
                rect(bx, by, bw, 1, c.shelf[2]);
                for (let k = 0; k < 3; k += 1) {
                    const top = by + 3 + round(k * (back - by - 6) / 3), high = round((back - by - 6) / 3) - 3;
                    rect(bx + 2, top, bw - 4, high, c.shelf[0]);
                    for (let q = bx + 3, n = 0; q < bx + bw - 6; n += 1) {
                        const thick = 3 + floor(hash(n, k, 5) * 3), tall = floor(high * (0.6 + hash(n, k, 6) * 0.35));
                        if (hash(n, k, 7) > 0.16) rect(q, top + high - tall, thick - 1, tall, mixU32(pal[['R', 's', 'y', 'g', 'L', 'o', 't'][floor(hash(n, k, 8) * 7)]], c.wall[0], night ? 0.55 : 0.2));
                        q += thick;
                    }
                }
            }

            // ---- the lamp ----
            {
                const y = round(back * 0.08), w = round(clamp(unit * 0.5, 13, 24)), x = cx - round(unit * 0.35);
                rect(x, 0, 1, y, pal.k);
                for (let j = 0; j < 7; j += 1) {
                    const half = round(2 + (w / 2 - 2) * (j / 6) ** 0.7);
                    rect(x - half, y + j, half * 2 + 1, 1, pal.k);
                    if (j) rect(x - half + 1, y + j, half * 2 - 1, 1, pal.r);
                    if (j) rect(x - half + 1, y + j, max(1, half), 1, pal.R);
                }
                rect(x - 3, y + 7, 7, 1, u32(night ? '#fff0b8' : '#d9cfa0'));
                if (night) rect(x - 2, y + 8, 5, 1, u32('#ffe08a'));
            }

            yield;
            // ---- the bench ----
            rect(0, back - 6, W, 1, c.rail[2]);
            rect(0, back - 5, W, 4, c.rail[1]);
            rect(0, back - 1, W, 1, c.rail[0]);
            const X = px => (px + 0.5 - cx) / unit, Z = py => (py + 0.5 - cy) / (SP * unit);
            const lit = (x, z) => (night ? 3.5 - len(x / 2.8, (z - 0.7) / 2.5) * 2 : 3.3 - len((x + 1.6) / 5.5, (z + 0.6) / 5) * 1.7);
            const board = z => floor((z + 5) / 0.78);
            for (let y = back; y < front; y += 1) {
                const seam = board(Z(y + 1)) !== board(Z(y));
                for (let x = 0; x < W; x += 1) {
                    const n = board(Z(y));
                    let v = lit(X(x), Z(y)) + (hash(n, 7) - 0.5) * 0.5;
                    if (noise(x * 0.05 + n * 9, y * 0.9, 5) > 0.72) v -= 0.9;
                    B.set(x, y, seam ? c.wood[max(0, floor(v) - 2)] : tone(c.wood, v, x, y));
                }
            }
            rect(0, back, W, 1, c.wood[0]);
            yield;
            // ---- the mat, with the reach of the arm drawn on it ----
            const mat = { x: 2.98, back: -0.42, front: FRONT - 0.17, r: 0.22 };
            const onMat = (x, z, grow = 0) => {
                const dx = max(0, abs(x) - (mat.x + grow - mat.r)), dz = max(0, abs(z - (mat.back + mat.front) / 2) - ((mat.front - mat.back) / 2 + grow - mat.r));
                return len(dx, dz) <= mat.r;
            };
            const rings = IDS.map(id => THINGS[id]);
            // half the width of a line one pixel wide, across a circle around the arm
            const thin = (x, z) => 0.55 / unit * len(x, z / SP) / (len(x, z) || 1);
            for (let y = back; y < front; y += 1) {
                for (let px = 0; px < W; px += 1) {
                    const x = X(px), z = Z(y);
                    if (!onMat(x, z)) {
                        if (onMat(x - 0.05, z - 0.07)) mix(px, y, pal.k, 0.35);
                        continue;
                    }
                    const v = clamp(lit(x, z) - 1.1, 0, 2);
                    let color = tone(c.mat.slice(0, 3), v, px, y);
                    const r = len(x, z), line = c.mat[3];
                    if (abs(r - 1.35) < 0.08 || (r > 2.4 && r < 2.72)) {
                        const a = (atan2(z, x) + TAU) % TAU * 180 / PI;
                        if (abs(r - 1.35) < thin(x, z) && floor(a / 5) % 2) color = line;
                        if (abs(r - 2.62) < thin(x, z)) color = line;
                        const tick = min(a % 15, 15 - a % 15) * PI / 180 * r;
                        const long = min(a % 45, 45 - a % 45) < 1 ? 0.2 : 0.11;
                        if (r < 2.62 && r > 2.62 - long && tick < 0.55 / unit / len(x / r, z / r / SP)) color = line;
                    }
                    if (!onMat(x, z, -0.1) && onMat(x, z, -0.1 + 1.2 / unit)) color = c.mat[min(3, floor(v) + 1)];
                    // each thing has its own ring to stand in
                    for (const t of rings) {
                        const dx = x - t.x, dz = z - t.z;
                        if (abs(dx) > 0.4 || abs(dz) > 0.4) continue;
                        const d = len(dx, dz) || 1;
                        if (abs(d - 0.31) < 0.55 / unit * len(dx / d, dz / d / SP)) color = c.mat[4];
                    }
                    B.set(px, y, color);
                }
            }
            // ---- the hatches ----
            const row = z => round(cy + z * SP * unit), col = x => round(cx + x * unit);
            [SETS.tv.foot, SETS.goal.foot].forEach(([x0, x1, z0, z1]) => {
                const l = col(x0), r = col(x1), t = row(z0), b = row(z1);
                for (let x = l; x <= r; x += 1) [t, b].forEach(y => mix(x, y, pal.k, night ? 0.5 : 0.32));
                for (let y = t; y <= b; y += 1) [l, r, (l + r) >> 1].forEach(x => mix(x, y, pal.k, night ? 0.5 : 0.32));
            });
            // ---- the front of the bench ----
            rect(0, front, W, 2, c.wood[4]);
            for (let y = front + 2; y < H; y += 1) for (let x = 0; x < W; x += 1) B.set(x, y, c.face[noise(x * 0.04, y * 0.8, 3) > 0.66 ? 1 : 2]);
            rect(0, front + 2, W, 1, c.face[0]);
            return B.done();
        }

        // ================ motion ================
        // Time runs in steps of a sixtieth of a second, however fast the screen is.
        const STEP = 1 / 60;
        const GRAVITY = 7.5;
        // Where the fingertips are: a turn around the base (a), the distance from it (r) and the height (y).
        // The gripper points straight down, or tilts away from that by `tilt` towards the compass angle `lean`.
        // psi is the compass angle along which the fingers open.
        // Compass angles: 0 points right, -90 degrees at the visitor. The seam is behind the arm, so that no
        // way from one place to another ever leads through there.
        const AXES = ['a', 'r', 'y', 'tilt', 'lean', 'psi'];
        const READY = { a: -0.78, r: 1.42, y: 1.62, tilt: 0.2, lean: -1.2, psi: -PI };
        const HOVER = 0.98;
        const REACH = 2.95;      // things further away than this are out of reach
        const highest = r => 0.03 + sqrt(max(0, 9.7 - r * r));      // how high the gripper gets there, pointing down
        const OPEN = 0.065;      // room on each side of a thing before the fingers close
        const compass = (x, z) => { const a = atan2(-z, x); return a > PI / 2 ? a - TAU : a; };
        const above = (x, z) => ({ a: compass(x, z), r: hypot(x, z) });
        const place = (q = hand) => ({ x: cos(q.a) * q.r, y: q.y, z: -sin(q.a) * q.r });

        const arm = window.PixelArm.create({ jaw: 0.28 });
        let clock = 0;
        let hand = { ...READY };        // now
        let from = { ...READY };        // where the moves under way started
        let goal = { ...READY };        // where they end
        let legs = [];                  // moves under way; they may overlap, which rounds off the corners
        let pace = { a: 0, r: 0, y: 0, tilt: 0, lean: 0, psi: 0 };
        let grip = 0.16;
        let gripGoal = 0.16;
        let held = null;

        // speeds up, cruises, slows down: the trapezoid of a motion controller
        const RAMP = 0.32;
        function share(u) {
            if (u <= 0) return 0;
            if (u >= 1) return 1;
            const top = 1 / (1 - RAMP);
            if (u < RAMP) return top * u * u / (2 * RAMP);
            if (u > 1 - RAMP) return 1 - top * (1 - u) * (1 - u) / (2 * RAMP);
            return top * (u - RAMP / 2);
        }

        // how long a way takes with a top speed and an acceleration that a small arm could manage
        const travel = (far, haste) => { const v = 4.8 * haste, a = 13 * haste * haste; return far > v * v / a ? far / v + v / a : 2 * sqrt(far / a); };
        // adds a move to where all the moves so far end; answers when it will be done
        function plan(to, { haste = 1, time = 0, at = clock } = {}) {
            const way = {};
            const turn = to.a ?? goal.a;
            AXES.forEach(axis => { way[axis] = to[axis] === undefined ? 0 : to[axis] - goal[axis]; });
            if (to.psi !== undefined && held?.r) {
                way.psi = 0;        // a ball looks the same from every side
            } else if (to.psi !== undefined) {
                // The fingers are alike, so an empty gripper may also come in half a turn round: take what the
                // wrist reaches with the least twist. With something in it, only a full turn looks the same.
                const full = held || mini?.mode === 'hand';
                const step = full ? TAU : PI, wish = to.psi + (held?.twist || 0);
                let best = null;
                for (let k = -4; k <= 4; k += 1) {
                    const psi = wish + k * step;
                    const cost = abs(psi - goal.psi) + (abs(psi - turn + PI / 2) > (full ? 3.16 : 2.7) ? 100 : 0);
                    if (!best || cost < best.cost) best = { psi, cost };
                }
                way.psi = best.psi - goal.psi;
            }
            if (to.lean !== undefined) {
                way.lean = atan2(sin(way.lean), cos(way.lean));
                // pointing straight down there is no direction to turn away from
                if (abs(goal.tilt) < 0.02) {
                    from.lean += way.lean;
                    goal.lean += way.lean;
                    way.lean = 0;
                }
            }
            const far = hypot(way.r, way.y, way.a * (goal.r + way.r / 2));
            const lasts = time || max(travel(far, haste), abs(way.tilt) / 3.4, abs(way.lean) / 5, abs(way.psi) / 4.6, 0.1);
            AXES.forEach(axis => { goal[axis] += way[axis]; });
            legs.push({ way, at, lasts });
            return at + lasts;
        }

        // stop without a jolt: what is moving runs out over a sixth of a second
        function brake() {
            const lasts = 0.17;
            const way = {};
            AXES.forEach(axis => { way[axis] = pace[axis] * lasts / 2; });
            from = { ...hand };
            goal = { ...hand };
            AXES.forEach(axis => { goal[axis] += way[axis]; });
            legs = [{ way, at: clock, lasts, braking: true }];
        }

        function followPlan() {
            const now = { ...from };
            legs = legs.filter(leg => {
                const u = (clock - leg.at) / leg.lasts;
                const done = u >= 1;
                const k = leg.braking ? (done ? 1 : 2 * u - u * u) : share(u);
                AXES.forEach(axis => {
                    now[axis] += leg.way[axis] * k;
                    if (done) from[axis] += leg.way[axis];
                });
                return !done;
            });
            return now;
        }

        // after something that keeps moving: as quick as it may, and never with a jerk
        const TOP = { a: 2.4, r: 3.6, y: 3.6, tilt: 3, lean: 3, psi: 5 };
        function chase(to, haste = 1) {
            const now = { ...hand };
            AXES.forEach(axis => {
                if (to[axis] === undefined) {
                    pace[axis] *= 0.8;
                } else {
                    const top = TOP[axis] * haste;
                    const want = clamp((to[axis] - now[axis]) * 8, -top, top);
                    pace[axis] += clamp(want - pace[axis], -top * 6 * STEP, top * 6 * STEP);
                }
                now[axis] += pace[axis] * STEP;
            });
            from = { ...now };
            goal = { ...now };
            legs = [];
            return now;
        }

        // hands the pose to the arm, which works out its six joints
        let tool = null;
        function pose() {
            const s = sin(hand.tilt), c = cos(hand.tilt);
            const lx = cos(hand.lean), lz = -sin(hand.lean);
            // the fingers lean with the gripper: the part of their direction that lies along the lean rises
            const jx = cos(hand.psi), jz = -sin(hand.psi), along = jx * lx + jz * lz;
            arm.jump({
                p: place(),
                d: { x: lx * s, y: -c, z: lz * s },
                j: { x: jx + along * lx * (c - 1), y: along * s, z: jz + along * lz * (c - 1) },
                grip
            });
            tool = arm.frames().tool;
        }
        // the same pose from scratch, with the wrist in the middle of its range
        function poseAfresh() {
            Object.assign(arm.state.pose, { yaw: hand.a, roll: hand.a - hand.psi - PI / 2 });
            pose();
        }

        // ================ things in motion ================
        // home: on its ring; held; free: it falls and rolls; ride: an act moves it; set: it is part of a set;
        // sink: the bench takes it down and brings it up again on its ring
        const things = {};
        const sets = {};
        let bits = [];                  // confetti, dust, sparks
        let holes = [];                 // round openings in the bench
        let mini = null;                // the tiny robot from the printer, see stepMini()
        const spotOf = m => ({ x: m[3], y: m[7], z: m[11] });
        const headingOf = m => atan2(-m[8], m[0]);
        const standing = (t, x, z, yaw) => M.mul(M.move(x, t.rest, z), M.ry(yaw));

        function moveTo(t, x, y, z) {
            t.m = t.m.slice();
            t.m[3] = x;
            t.m[7] = y;
            t.m[11] = z;
        }
        // turns a ball by the way it has rolled
        function roll(t, dx, dz) {
            const far = hypot(dx, dz);
            if (!t.r || far < 1e-5) return;
            const heading = atan2(-dz, dx), angle = far / t.r;
            const { x, y, z } = spotOf(t.m);
            t.m = M.mul(M.move(x, y, z), M.ry(heading), M.rz(-angle), M.ry(-heading), M.move(-x, -y, -z), t.m);
        }

        // the way the fingers point when they close on a thing that stands like this
        const fingersOf = (t, m = t.m) => (t.r ? 0 : headingOf(m) + (t.across ? PI / 2 : 0));

        function take(t) {
            held = t;
            t.mode = 'held';
            t.grasp = M.mul(M.inv(tool), t.m);
            t.twist = round((hand.psi - fingersOf(t)) / PI) * PI;
            t.v = { x: 0, y: 0, z: 0 };
            t.afloat = null;
        }
        function letGo(t = held) {
            if (!t) return;
            held = null;
            t.mode = 'free';
            gripGoal = t.half + OPEN;
        }
        // on its ring, as it was. A ball keeps the side it has rolled onto.
        function settle(t) {
            if (held === t) held = null;
            t.mode = 'home';
            t.hurry = null;
            if (t.r) moveTo(t, t.x, t.rest, t.z);
            else t.m = homeOf(t);
            t.v = { x: 0, y: 0, z: 0 };
        }

        function puff(x, y, z, { n = 6, color = 'w', speed = 0.9, up = 0.5, life = 0.4, size = 1 } = {}) {
            for (let i = 0; i < n; i += 1) {
                const a = (i + hash(i, n, floor(clock * 60)) * 0.7) / n * TAU, k = speed * (0.6 + hash(i, 3, floor(clock * 60)) * 0.6);
                bits.push({ x, y, z, vx: cos(a) * k, vy: up * (0.5 + hash(i, 5) * 0.8), vz: sin(a) * k, life, left: life * (0.7 + hash(i, 9) * 0.5), color: Array.isArray(color) ? color[i % color.length] : color, size, g: 1 });
            }
        }

        // the edges of the bench for something that rolls or is dropped
        const EDGE = { x: 2.85, back: -1.3, front: 2.5 };
        function fall(t) {
            const p = spotOf(t.m);
            const v = t.v;
            v.y -= GRAVITY * STEP;
            let { x, y, z } = p;
            x += v.x * STEP;
            y += v.y * STEP;
            z += v.z * STEP;
            const low = t.rest;
            if (y <= low) {
                y = low;
                const hit = -v.y;
                const keep = t.r ? 0.72 : 0.28;
                v.y = hit > (t.r ? 0.45 : 0.9) ? hit * keep : 0;
                if (hit > 2.2 && !t.r) puff(x, 0.03, z, { n: 6, color: 'L', speed: 0.7, up: 0.3, life: 0.3 });
                const slow = t.r ? 0.985 : 0.55;
                v.x *= slow;
                v.z *= slow;
                t.landed = true;
            }
            if (abs(x) > EDGE.x) { x = sign(x) * EDGE.x; v.x *= -0.5; }
            if (z < EDGE.back) { z = EDGE.back; v.z *= -0.5; }
            if (z > EDGE.front) { z = EDGE.front; v.z *= -0.5; }
            // the foot of the arm, and the other things, are in the way
            const push = (ox, oz, reach) => {
                const dx = x - ox, dz = z - oz, far = hypot(dx, dz) || 0.01;
                if (far >= reach) return;
                const nx = dx / far, nz = dz / far, into = v.x * nx + v.z * nz;
                x += nx * (reach - far) * 0.35;
                z += nz * (reach - far) * 0.35;
                if (into < 0) { v.x -= nx * into * 1.5; v.z -= nz * into * 1.5; }
            };
            const size = t.r || 0.24;
            if (y < 0.55) push(0, 0, 0.62 + size);
            // the bench rises a little towards its edges, so that a ball always comes back into reach
            const far = hypot(x, z) || 1;
            if (far > 2.8 && y <= low) {
                v.x -= x / far * (far - 2.8) * 7 * STEP;
                v.z -= z / far * (far - 2.8) * 7 * STEP;
            }
            IDS.forEach(id => {
                const o = things[id];
                if (o === t || (o.mode !== 'home' && o.mode !== 'free')) return;
                const q = spotOf(o.m);
                if (abs(q.y - y) < 0.42) push(q.x, q.z, size + (o.r || 0.24));
            });
            const dx = x - p.x, dz = z - p.z;
            moveTo(t, x, y, z);
            roll(t, dx, dz);
            const still = y === low && v.y === 0 && hypot(dx, dz) < 0.0006;
            if (still) { v.x = 0; v.z = 0; }
            t.quiet = still ? (t.quiet || 0) + STEP : 0;
            // on its way home: down through the bench as soon as it lies on it
            if (t.leaving && t.landed && y < low + 0.12) sink(t);
        }

        // The bench takes a thing down and brings it up again on its ring, like the pins of a bowling alley.
        function sink(t) {
            t.leaving = false;
            t.mode = 'sink';
            const p = spotOf(t.m);
            t.dive = { time: 0, x: p.x, z: p.z, y: p.y, turn: t.m };
            holes.push({ x: p.x, z: p.z, time: 0, lasts: 0.42 });
        }
        function surface(t) {
            t.mode = 'sink';
            t.m = homeOf(t);
            t.afloat = null;
            t.dive = { time: 0, up: true };
            holes.push({ x: t.x, z: t.z, time: 0, lasts: 0.5 });
        }
        function sendHome(t) {
            if (t.mode === 'home' || t.mode === 'sink' || t === held) return;
            if (t.mode === 'set') return;       // it comes up when its set is down
            if (t.hurry) { t.hurry(); return; } // it is at home, and only has to come to rest
            t.mode = 'free';
            t.landed = false;
            t.leaving = true;
            t.ride = null;
        }
        // a small jump on the spot, only for show
        const hop = (t, high = 0.13, wait = 0) => { t.hop = { time: -wait, high }; };
        function hopOf({ hop: h }) {
            if (!h || h.time <= 0) return 0;
            const u = h.time / 0.3, w = (h.time - 0.3) / 0.16;
            return h.high * (u < 1 ? 4 * u * (1 - u) : w < 1 ? 1.2 * w * (1 - w) : 0);
        }
        const pop = u => 1 + 2.4 * (u - 1) ** 3 + 1.4 * (u - 1) ** 2;      // a little too far, then back

        function stepThing(t) {
            if (t.hop && (t.hop.time += STEP) > 0.46) t.hop = null;
            if (t.mode === 'held') {
                const p = spotOf(t.m);
                t.m = M.mul(tool, t.grasp);
                const q = spotOf(t.m);
                t.v = { x: (q.x - p.x) / STEP, y: (q.y - p.y) / STEP, z: (q.z - p.z) / STEP };
            } else if (t.mode === 'free') {
                fall(t);
            } else if (t.mode === 'ride') {
                t.ride?.();
            } else if (t.mode === 'set') {
                const s = sets[t.set];
                if (t.afloat) t.within = t.afloat();
                t.m = M.mul(liftOf(t.set), t.within);
                if (s.up <= 0.001 && !s.goal) surface(t);
            } else if (t.mode === 'sink') {
                const d = t.dive;
                d.time += STEP;
                const deep = t.rest * 2 + 0.12;
                if (d.up) {
                    const u = clamp((d.time - 0.1) / 0.32, 0, 1);
                    t.m = homeOf(t);
                    t.m[7] = t.rest - (1 - pop(u)) * deep;
                    if (u === 1) settle(t);
                } else {
                    const u = clamp((d.time - 0.08) / 0.2, 0, 1);
                    moveTo(t, d.x, d.y - u * u * (deep + d.y - t.rest), d.z);
                    if (u === 1) surface(t);
                }
            }
        }

        // The tiny robot. bed: on the printer; hand: in the gripper; bench: it stands there; gone: it falls or
        // stands, and the bench takes it.
        const standAt = ({ x, z }, y = 0) => M.move(x, y, z);
        function stepMini() {
            if (!mini) return;
            if (mini.mode === 'bed') {
                const s = sets.printer;
                if (!s.goal && s.up <= 0.001) mini = null;
                else mini.m = M.mul(liftOf('printer'), M.move(PRINTER.x, PRINTER.plate, PRINTER.z + s.slide));
            } else if (mini.mode === 'hand') mini.m = M.mul(tool, mini.grasp);
            else if (mini.mode === 'bench') {
                if (mini.hop && (mini.hop.time += STEP) > 0.46) mini.hop = null;
                mini.m = standAt(mini, hopOf(mini));
            } else {
                const { x, y, z } = spotOf(mini.m);
                if (!mini.hole && y > 0.12) {
                    mini.fall = (mini.fall || 0) + GRAVITY * STEP;
                    mini.m = standAt({ x, z }, max(0, y - mini.fall * STEP));
                    return;
                }
                if (!mini.hole) {
                    mini.hole = 0.001;
                    holes.push({ x, z, time: 0, lasts: 0.42 });
                }
                mini.hole += STEP;
                const u = clamp((mini.hole - 0.08) / 0.22, 0, 1);
                mini.m = standAt({ x, z }, u > 0 ? -u * u * (TINY.tall + 0.15) : y);
                if (u === 1) mini = null;
            }
        }

        // ================ sets in motion ================
        const liftOf = id => M.move(0, -(1 - sets[id].up) * SETS[id].tall, 0);
        const raise = (id, more) => { Object.assign(sets[id], { goal: 1 }, more); };
        const lower = id => { sets[id].goal = 0; };
        function stepSet(s) {
            if (s.goal) {
                // comes up on a spring
                s.speed += ((1 - s.up) * 150 - s.speed * 17) * STEP;
            } else {
                s.speed = max(s.speed - 26 * STEP, -5.5);
            }
            s.up += s.speed * STEP;
            if (!s.goal && s.up <= 0) { s.up = 0; s.speed = 0; }
            if (s.goal && abs(1 - s.up) < 0.002 && abs(s.speed) < 0.02) { s.up = 1; s.speed = 0; }
        }

        function stepBits() {
            bits = bits.filter(bit => {
                bit.left -= STEP;
                bit.vy -= GRAVITY * 0.5 * bit.g * STEP;
                bit.x += bit.vx * STEP;
                bit.y = max(0.02, bit.y + bit.vy * STEP);
                bit.z += bit.vz * STEP;
                return bit.left > 0;
            });
            holes = holes.filter(hole => (hole.time += STEP) < hole.lasts);
        }

        // ================ acts ================
        let phase = 'ready';
        let atBest = false;             // the moment a still picture shows
        let actors = [];                // small drawings an act puts in the scene
        let dots = [];                  // spots of paint on the mat: { x, z, color }
        let racket = null;              // while the arm holds it: where it sits in the gripper
        const say = word => { phase = word; };
        const best = () => { atBest = true; };
        const closed = () => abs(grip - gripGoal) < 0.004;
        function* rest(seconds) { const end = clock + seconds; while (clock < end - 1e-6) yield; }
        function* until(test, most = 5) { const end = clock + most; while (!test() && clock < end) yield; }
        // early: go on with the next move this long before the end of this one
        function* go(to, { early = 0, ...how } = {}) { const end = plan(to, how); while (clock < end - early - 1e-6) yield; }
        const isUp = id => sets[id].goal && sets[id].up > 0.96;

        // where the gripper has to be to close on a thing, wherever it stands
        function holdOf(t, m = t.m) {
            const p = spotOf(m);
            return { ...above(p.x, p.z), y: p.y + t.grab - t.rest, tilt: 0, psi: fingersOf(t, m) };
        }

        function* fetch(t) {
            say('approach');
            const at = holdOf(t);
            gripGoal = t.half + OPEN;
            yield* go({ ...at, y: max(HOVER, at.y + 0.45) }, { early: 0.13 });
            yield* go({ y: at.y }, { haste: 0.9 });
            say('grasp');
            gripGoal = t.half;
            yield* until(closed);
            take(t);
            yield* rest(0.05);
            say('lift');
            yield* go({ y: min(at.y + 0.85, highest(at.r)) }, { haste: 0.95, early: 0.2 });
        }

        function* putBack(t, haste = 1) {
            say('return');
            const at = holdOf(t, homeOf(t));
            yield* go({ ...at, y: at.y + 0.6 }, { haste, early: 0.13 });
            say('place');
            yield* go({ y: at.y }, { haste: 0.85 * haste });
            letGo(t);
            settle(t);
            yield* until(closed);
            yield* go({ y: HOVER + 0.1 }, { haste, early: 0.15 });
        }

        // the ball has rolled home: check that it sits right
        function* pat(t) {
            say('check');
            gripGoal = t.half + OPEN;
            const at = { ...above(t.x, t.z), tilt: 0, psi: 0 };
            yield* go({ ...at, y: HOVER }, { early: 0.1 });
            yield* until(() => t.mode === 'home');
            yield* go({ y: t.grab });
            gripGoal = t.half;
            yield* until(closed);
            yield* rest(0.08);
            gripGoal = t.half + OPEN;
            yield* until(closed);
            yield* go({ y: HOVER + 0.1 }, { early: 0.15 });
        }

        // along the bench to its ring, slower and slower
        function rollHome(t, speed = 2.2) {
            const p = spotOf(t.m);
            const far = hypot(t.x - p.x, t.z - p.z), lasts = max(0.35, far / speed * 1.6), start = clock;
            t.mode = 'ride';
            t.ride = () => {
                const u = min(1, (clock - start) / lasts), k = 1 - (1 - u) ** 2;
                const q = spotOf(t.m);
                const x = p.x + (t.x - p.x) * k, z = p.z + (t.z - p.z) * k;
                moveTo(t, x, t.rest, z);
                roll(t, x - q.x, z - q.z);
                if (u === 1) settle(t);
            };
        }

        // ---- soccer: it drops the ball, and kicks it on the bounce ----
        function* soccer(t) {
            yield* fetch(t);
            raise('goal', { push: { k: 0, x: 0, y: 0, beat: 0 } });
            const net = sets.goal.push;
            say('carry');
            const KICK = { x: 0.95, y: 0.5, z: 1.3 };
            yield* go({ ...above(KICK.x, KICK.z), y: 1.35 });
            yield* until(() => isUp('goal'));
            // from the ball to a spot low in the goal
            const to = { x: 2.24, y: 0.46, z: -1.1 }, away = hypot(to.x - KICK.x, to.z - KICK.z);
            const ux = (to.x - KICK.x) / away, uz = (to.z - KICK.z) / away, aim = compass(ux, uz);
            say('aim');
            yield* go({ tilt: 0.42, lean: aim }, { time: 0.24 });
            yield* rest(0.08);
            yield* go({ tilt: 0 }, { time: 0.2 });
            say('drop');
            // when it comes down again after the first bounce, by the same rule as in fall()
            const drop = sqrt(2 * (hand.y - t.rest) / GRAVITY), bounce = GRAVITY * drop * 0.72;
            const hit = clock + drop + bounce / GRAVITY + sqrt(max(0, 2 * (t.rest + bounce * bounce / 2 / GRAVITY - KICK.y) / GRAVITY));
            letGo(t);
            t.v = { x: 0, y: 0, z: 0 };
            // the foot is the closed gripper; the swing goes through the ball halfway, at full speed
            const reach = t.r + 0.1, SWING = 0.44;
            const middle = above(KICK.x - ux * reach, KICK.z - uz * reach), start = above(KICK.x - ux * (reach + 0.66), KICK.z - uz * (reach + 0.66));
            yield* rest(0.14);
            yield* go({ ...start, y: 1.05, tilt: 0.5, lean: aim + PI }, { time: 0.5, early: 0.05 });
            gripGoal = 0.05;
            say('kick');
            const swing = hit - SWING / 2;
            yield* until(() => clock >= swing - 0.12);
            plan({ y: KICK.y - 0.03 }, { at: swing - 0.12, time: SWING / 2 + 0.12 });
            plan({ y: 1.25 }, { at: hit, time: 0.42 });
            const end = plan({ a: 2 * middle.a - start.a, r: 2 * middle.r - start.r, tilt: -0.75 }, { at: swing, time: SWING });
            yield* until(() => clock >= hit - 1e-6);
            const flight = 0.44, ball = spotOf(t.m);
            const v = { x: (to.x - ball.x) / flight, y: (to.y - ball.y) / flight + GRAVITY * flight / 2, z: (to.z - ball.z) / flight };
            puff(ball.x - ux * 0.2, ball.y, ball.z - uz * 0.2, { n: 7, color: ['w', 'y'], speed: 1.6, up: 0.6, life: 0.22 });
            const bang = { rows: ['w...w...w', '.w..w..w.', '..w.y.w..', '...yyy...', 'wwyyyyyww', '...yyy...', '..w.y.w..', '.w..w..w.', 'w...w...w'], at: { x: ball.x - ux * 0.1, y: ball.y + 0.05, z: ball.z }, ay: 0.5, near: 60, outline: false };
            actors.push(bang);
            t.mode = 'ride';
            const c = cos(GOAL.turn), s = sin(GOAL.turn);
            let caught = 0;
            t.ride = () => {
                let { x, y, z } = spotOf(t.m);
                v.y -= GRAVITY * STEP;
                // in the goal's own directions: across, and out of its mouth
                const across = (x - GOAL.x) * c - (z - GOAL.z) * s, out = (x - GOAL.x) * s + (z - GOAL.z) * c;
                const down = clamp(1 - y / GOAL.h, 0, 1);
                const deep = -(0.16 + (GOAL.d - 0.16) * down) + t.r - out;
                if (deep > 0 && out < 0.1) {
                    if (!caught) {
                        caught = clock;
                        net.x = across;
                        net.y = y;
                        [-0.62, 0.62].forEach(side => puff(GOAL.x + side * c, 0.95, GOAL.z - side * s, { n: 9, color: ['y', 'o', 's', 'l', 'w'], speed: 0.8, up: 2.3, life: 0.9, size: 2 }));
                    }
                    const back = deep * 120;
                    v.x += (s * back - v.x * 9) * STEP;
                    v.z += (c * back - v.z * 9) * STEP;
                    v.y -= v.y * 6 * STEP;
                }
                net.beat += 1;
                net.k = caught ? max(max(0, deep) * 1.5, 0.16 * exp(-(clock - caught) * 4) * cos((clock - caught) * 17)) : 0;
                const px = x, pz = z;
                x += v.x * STEP;
                y += v.y * STEP;
                z += v.z * STEP;
                if (y < t.r) { y = t.r; v.y = v.y < -0.5 ? -v.y * 0.5 : 0; v.x *= 0.94; v.z *= 0.94; }
                moveTo(t, x, y, z);
                roll(t, x - px, z - pz);
            };
            yield* until(() => clock >= hit + 0.09);
            actors = actors.filter(actor => actor !== bang);
            yield* until(() => clock >= end);
            yield* until(() => caught && clock > caught + 0.06);
            best();
            say('goal');
            // two claps
            yield* go({ y: 1.95, r: 1.25, tilt: 0.5, lean: -1.4 }, { early: 0.1 });
            for (let i = 0; i < 2; i += 1) {
                gripGoal = 0.2;
                yield* rest(0.13);
                gripGoal = 0.04;
                yield* rest(0.13);
            }
            net.k = 0;
            rollHome(t);
            lower('goal');
            yield* pat(t);
        }

        // ---- tennis: a toss, a quick grab for the racket, two bounces and over the net ----
        function* tennis(t) {
            yield* fetch(t);
            raise('court', { racket: 'stand' });
            say('carry');
            // the ball goes up and down above this spot; the strings meet it at this height
            const HIT = { x: 1.27, y: 1.42, z: 1.8 }, far = above(HIT.x, HIT.z);
            yield* go({ ...far, y: 1.15 });
            yield* until(() => isUp('court'));
            // the gripper turns up on the way, so that the ball can leave it upwards
            say('toss');
            yield* go({ y: 0.9, tilt: 1.1, lean: far.a }, { time: 0.32 });
            const up = clock;
            plan({ y: 2.12, tilt: 1.95 }, { time: 0.35 });
            yield* until(() => hand.y >= HIT.y + 0.1);
            // from here on the ball knows when it will be where
            const low = HIT.y + t.r;
            const fly = { x: HIT.x, y: spotOf(t.m).y, z: HIT.z, vx: 0, vy: pace.y, vz: 0, since: clock };
            letGo(t);
            t.mode = 'ride';
            t.ride = () => {
                const s = clock - fly.since, q = spotOf(t.m);
                const x = fly.x + fly.vx * s, z = fly.z + fly.vz * s;
                moveTo(t, x, fly.y + fly.vy * s - GRAVITY * s * s / 2, z);
                roll(t, (x - q.x) * 0.7 + 0.004, (z - q.z) * 0.7);
            };
            const lands = () => fly.since + (fly.vy + sqrt(fly.vy * fly.vy + 2 * GRAVITY * (fly.y - low))) / GRAVITY;
            yield* until(() => clock >= up + 0.31);
            // the racket stands with its handle up
            say('swap');
            gripGoal = 0.085;
            const handle = above(...COURT.stand);
            plan({ ...handle, tilt: 0, psi: PI / 2 }, { time: 0.5 });
            yield* go({ y: COURT.grip }, { at: clock + 0.12, time: 0.42 });
            gripGoal = 0.033;
            yield* until(closed);
            sets.court.racket = 'hand';
            racket = M.mul(M.inv(tool), racketAtStand(M.id()));
            // up, and flat under the ball like a tray
            const tray = { a: far.a, r: far.r - RACKET.sweet, y: HIT.y, tilt: PI / 2, lean: far.a, psi: far.a };
            const time = max(0.36, lands() - clock - 0.05);
            plan({ y: HIT.y + 0.12 }, { time: 0.2 });
            plan({ a: tray.a, r: tray.r, tilt: tray.tilt, lean: tray.lean, psi: tray.psi }, { at: clock + 0.06, time: time - 0.06 });
            plan({ y: HIT.y - 0.1 }, { at: clock + 0.2, time: time - 0.2 });
            say('bounce');
            for (const height of [0.66, 0]) {
                const hit = lands();
                // meet it on the way up
                yield* until(() => clock >= hit - 0.09);
                plan({ y: HIT.y + 0.06 }, { time: 0.17 });
                if (!height) plan({ psi: goal.psi + 0.42, a: goal.a - 0.12 }, { at: hit - 0.1, time: 0.24 });
                yield* until(() => clock >= hit - 1e-6);
                puff(HIT.x, HIT.y + 0.05, HIT.z, { n: 6, color: ['w', 'l'], speed: 1.2, up: 0.3, life: 0.2 });
                Object.assign(fly, { y: low, vy: sqrt(2 * GRAVITY * height), since: hit });
                if (height) plan({ y: HIT.y - 0.1 }, { at: clock + 0.12, time: 0.3 });
            }
            // over the net, one bounce, and onto its ring
            say('over');
            const start = clock, one = { x: -1.72, z: 0.76 };
            const hops = [[HIT.x, low, HIT.z, one.x, t.r, one.z, 1], [one.x, t.r, one.z, t.x, t.r, t.z, 0.42], [t.x, t.r, t.z, t.x, t.r, t.z, 0.24]];
            let n = 0, since = start;
            t.ride = () => {
                if (clock - since >= hops[n][6]) {
                    const [, , , x, , z, lasts] = hops[n];
                    puff(x, 0.03, z, { n: 5, color: 'L', speed: 0.5, up: 0.25, life: 0.22 });
                    n += 1;
                    since += lasts;
                    if (n === hops.length) { settle(t); return; }
                }
                const [ax, ay, az, bx, by, bz, lasts] = hops[n];
                const s = clock - since, u = s / lasts, q = spotOf(t.m);
                const x = ax + (bx - ax) * u, z = az + (bz - az) * u;
                moveTo(t, x, ay + (by - ay) * u + GRAVITY * s * (lasts - s) / 2, z);
                roll(t, (x - q.x) * 0.8, (z - q.z) * 0.8);
            };
            plan({ y: HIT.y + 0.2, a: goal.a - 0.2 }, { time: 0.3 });
            yield* until(() => clock >= start + 0.62);
            best();
            // it watches the ball go, then the racket goes back into its stand
            yield* until(() => clock >= start + 0.85);
            say('return');
            plan({ y: COURT.grip + 0.5 }, { time: 0.4 });
            yield* go({ ...handle, tilt: 0, psi: PI / 2 }, { time: 0.75, early: 0.1 });
            yield* go({ y: COURT.grip });
            racket = null;
            sets.court.racket = 'stand';
            gripGoal = 0.1;
            yield* until(closed);
            yield* go({ y: 1.5 }, { early: 0.1 });
            lower('court');
            yield* until(() => t.mode === 'home');
        }

        // ---- climbing: it puts the missing hold on a wall, and I climb it ----
        const ME = {
            wait: ['...kkkkk...', '..kkMkkkk..', '..kMkkkMk..', '..kkkkkkk..', '..kkkkkkk..', '...kkkkk...', '....zzz....', '..RRRRRRr..', '.RRRRRRRrr.', '.RRRRRRRrr.', '.zRRRRRRrz.', '.z.RRRRr.z.', '...RwwRr...', '...nwwnn...', '...nnnnn...', '...nn.nn...', '...nn.nn...', '...yy.yy...'],
            reach: ['........zz..', '........z...', '..kkkkk.R...', '.kkMkkkkR...', '.kMkkMkkR...', '.kkkkkkkR...', '..kkkkkR....', '...zzzRR....', '..RRRRRr....', '.RRRRRRr....', '.RrRRRRr....', '.zrRRwRr....', 'zz.nnwnn....', '...nnnnnn...', '..nnn..nnn..', '..nn....nn..', '..yy....yy..'],
            hang: ['.zz......zz.', '..z......z..', '..R.kkkk.R..', '..RkkMkkkR..', '..RkMkkMkR..', '..RkkkkkkR..', '...RkkkkR...', '...RRzzRR...', '....RRRRr...', '....RRRRr...', '....RRRRr...', '....RwwRr...', '....nwwnn...', '....nn.nn...', '....nn.nn...', '....nn.nn...', '....yy.yy...'],
            kick: ['.zz......zz.', '..z......z..', '..R.kkkk.R..', '..RkkMkkkR..', '..RkMkkMkR..', '..RkkkkkkR..', '...RkkkkR...', '...RRzzRR...', '....RRRRr...', '....RRRRr...', '.....RRRRr..', '.....RwwRr..', '.....nwwnn..', '......nn.nn.', '......nn.nn.', '.......nn.nn', '.......yy.yy'],
            cheer: ['.....kkkkk.....', '....kkMkkkk....', 'zz..kMkkkMk..zz', 'zz..kkkkkkk..zz', '.R..kwkkkwk..R.', '.RR.zkkzkkz.RR.', '..R.zzzzzzz.R..', '..RR.zwwwz.RR..', '...RR.zzz.RR...', '....RRRRRRr....', '....RRRRRRr....', '....RRRRRRr....', '....RRRRRRr....', '....nnnnnnn....', '....nnn.nnn....', '....nn...nn....', '....yy...yy....'],
            wave: ['.zz..kkkkk..zz.', '.zz.kkMkkkk.zz.', '..R.kMkkkMk.R..', '..R.kkkkkkk.R..', '..R.kwkkkwk.R..', '..R.zkkzkkz.R..', '..RRzzzzzzzRR..', '...R.zwwwz.R...', '...RR.zzz.RR...', '....RRRRRRr....', '....RRRRRRr....', '....RRRRRRr....', '....RRRRRRr....', '....nnnnnnn....', '....nnn.nnn....', '....nn...nn....', '....yy...yy....']
        };
        function* climbing(t) {
            yield* fetch(t);
            raise('wall', { full: false });
            // I wait at the foot of the wall and look up
            const front = WALL.z + WALL.d / 2;
            const me = { rows: ME.wait, on: 'wall', at: { x: WALL.x - 0.4, y: 0, z: front + 0.1 }, ay: 1, clip: true };
            actors.push(me);
            say('carry');
            const p = { x: WALL.x + WALL.spot[0], y: WALL.spot[1] + t.grab - t.rest, z: front + 0.078 };
            yield* go({ ...above(p.x, p.z + 0.42), y: p.y + 0.05, psi: 0 });
            yield* until(() => isUp('wall'));
            say('place');
            yield* go({ ...above(p.x, p.z + 0.2), y: p.y }, { haste: 0.75 });
            // the last bit it jumps by itself
            letGo(t);
            const jumps = clock, off = spotOf(t.m);
            t.mode = 'ride';
            t.ride = () => {
                const u = min(1, (clock - jumps) / 0.13);
                moveTo(t, off.x + (p.x - off.x) * u, off.y + (WALL.spot[1] - off.y) * u, off.z + (p.z - off.z) * u);
            };
            yield* until(() => clock >= jumps + 0.15);
            puff(p.x, p.y, p.z, { n: 8, color: ['w', 'L'], speed: 0.9, up: 0.4, life: 0.35 });
            sets.wall.full = true;
            hang(t, 'wall');
            say('watch');
            const see = { x: -0.85, z: 0.85 };
            plan({ y: 1.92 }, { time: 0.4 });
            plan({ ...above(see.x, see.z), tilt: 0.85, lean: compass(WALL.x - see.x, WALL.z - see.z) }, { at: clock + 0.16, time: 0.62 });
            yield* rest(0.3);
            // hand over hand; each step is held for a moment, as in a game
            const climb = [[-0.36, 0.4, true], [-0.2, 0.56, false], [-0.12, 0.74, true], [0.04, 0.92, false]];
            Object.assign(me, { ay: 0.53 });
            me.at.z = front + 0.04;
            for (const [x, y, flip] of climb) {
                const from = { ...me.at }, start = clock;
                Object.assign(me, { rows: ME.reach, flip });
                if (y > 0.5) puff(WALL.x + x, y + 0.2, front + 0.06, { n: 3, color: 'w', speed: 0.35, up: 0.1, life: 0.3 });
                while (clock < start + 0.1) {
                    const u = (clock - start) / 0.1;
                    me.at.x = from.x + (WALL.x + x - from.x) * u;
                    me.at.y = from.y + (y - from.y) * u;
                    yield;
                }
                yield* rest(0.13);
            }
            // the feet cut loose on the big one
            Object.assign(me, { rows: ME.hang, ay: 0.06, flip: false });
            me.at.x = p.x;
            me.at.y = WALL.spot[1] + 0.06;
            me.at.z = front + 0.3;
            for (const [rows, flip, time] of [['kick', false, 0.16], ['hang', false, 0.1], ['kick', true, 0.15], ['hang', false, 0.22]]) {
                Object.assign(me, { rows: ME[rows], flip });
                yield* rest(time);
            }
            Object.assign(me, { rows: ME.reach, flip: true, ay: 0.45 });
            me.at.y = WALL.h - 0.02;
            yield* rest(0.16);
            Object.assign(me, { rows: ME.cheer, ay: 1, flip: false });
            me.at.y = WALL.h;
            me.at.x = p.x - 0.2;
            me.at.z = WALL.z;
            puff(me.at.x, WALL.h + 0.6, WALL.z, { n: 9, color: ['y', 'o', 'c', 'l'], speed: 0.7, up: 1.6, life: 0.7, size: 2 });
            best();
            for (let i = 0; i < 4; i += 1) {
                me.at.y = WALL.h + (i % 2 ? 0 : 0.07);
                me.rows = i % 2 ? ME.cheer : ME.wave;
                if (i === 1) gripGoal = 0.08;
                if (i === 2) gripGoal = t.half + OPEN;
                yield* rest(0.17);
            }
            // down behind the wall, while the arm comes for the hold
            const jump = clock;
            me.at.z = WALL.z - 0.12;
            say('approach');
            gripGoal = t.half + OPEN;
            const at = holdOf(t);
            const there = plan({ ...at, y: at.y + 0.42 });
            while (clock < there - 0.1) {
                const s = clock - jump;
                me.at.y = max(-0.6, WALL.h + 1.4 * s - 5.5 * s * s);
                yield;
            }
            actors = [];
            yield* go({ y: at.y });
            say('grasp');
            gripGoal = t.half;
            yield* until(closed);
            take(t);
            yield* go(above(p.x, p.z + 0.36), { haste: 0.9, early: 0.08 });
            lower('wall');
            yield* putBack(t);
        }
        // leaves a thing in a set: it moves with it from now on
        function hang(t, id, within = M.mul(M.inv(liftOf(id)), t.m)) {
            t.mode = 'set';
            t.set = id;
            t.within = within;
        }

        // ---- what is on television: every program answers with rows of palette letters ----
        const grid = (w, h, key) => Array.from({ length: h }, () => new Array(w).fill(key));
        function block(g, x, y, w, h, key) {
            for (let j = max(0, y); j < min(g.length, y + h); j += 1) for (let i = max(0, x); i < min(g[0].length, x + w); i += 1) g[j][i] = key;
        }
        function decal(g, rows, x, y) {
            rows.forEach((row, j) => { for (let i = 0; i < row.length; i += 1) if (row[i] !== '.' && g[y + j]?.[x + i]) g[y + j][x + i] = row[i]; });
        }
        const RUNNER = [['.kkkk.', 'kkMkkk', 'kzzzzk', '.kkkk.', '.zzzz.', '.RRRR.', 'zRRRRz', '.n..n.'], ['.kkkk.', 'kkMkkk', 'kzzzzk', '.kkkk.', '.zzzz.', '.RRRRz', 'zRRRR.', '..nn..']];
        const PLAY = { jumps: [0.7, 1.35, 2.0, 2.65], air: 0.44, speed: 1.15, end: 3.5 };
        const SHOWS = {
            // a small game in which I jump over things
            run(w, h, s) {
                const g = grid(w, h, 's');
                const ground = h - max(3, round(h * 0.16)), man = round(w * 0.28);
                const pace = w * PLAY.speed;                      // pixels a second
                const t = min(s, PLAY.end - 0.35);
                [[0.2, 0.2], [0.75, 0.12], [1.3, 0.24], [1.9, 0.15], [2.5, 0.22]].forEach(([u, v]) => { const x = round(u * w - t * pace * 0.25), y = round(v * h); block(g, x, y, 6, 2, 'w'); block(g, x + 1, y - 1, 3, 1, 'w'); });
                for (let x = 0; x < w; x += 1) { const y = ground - 2 - round(2 + 2 * sin((x + t * pace * 0.45) * 0.16)); block(g, x, y, 1, ground - y, 'P'); }
                block(g, 0, ground, w, h - ground, 'm');
                for (let x = 0; x < w; x += 1) { g[ground][x] = 'l'; if ((x + floor(t * pace)) % 6 === 0) block(g, x, ground + 1, 1, h, 'M'); }
                PLAY.jumps.forEach((at, i) => {
                    // each thing to jump over arrives halfway through a jump
                    const x = man + round((at + PLAY.air / 2 - t) * pace), tall = 4 + (i % 2);
                    block(g, x - 2, ground - tall, 5, tall, 'g');
                    block(g, x - 2, ground - tall, 1, tall, 'k');
                    block(g, x + 2, ground - tall, 1, tall, 't');
                    block(g, x - 3, ground - tall, 7, 2, 'g');
                    if (t < at + PLAY.air / 2) block(g, x - 1, ground - tall - 6, 2, 3, floor(s * 8) % 2 ? 'y' : 'w');
                });
                const flag = man + 9 + round((PLAY.end - 0.35 - t) * pace);
                block(g, flag, ground - 12, 1, 12, 'w');
                block(g, flag + 1, ground - 12 + min(6, max(0, floor((s - PLAY.end + 0.35) * 20))), 5, 4, 'R');
                const now = PLAY.jumps.find(at => t >= at && t < at + PLAY.air);
                const u = now === undefined ? 0 : (t - now) / PLAY.air;
                const done = s > PLAY.end - 0.35;
                decal(g, RUNNER[done || u ? 0 : floor(s * 10) % 2], man - 3, ground - 8 - round(4 * u * (1 - u) * min(9, h * 0.42)) - (done && floor(s * 8) % 2 ? 2 : 0));
                // live
                if (floor(s * 2.5) % 3) block(g, w - 4, 1, 3, 3, 'R');
                // coins so far
                PLAY.jumps.forEach((at, i) => { if (t > at + PLAY.air / 2) block(g, 1 + i * 3, 1, 2, 2, 'y'); });
                return g;
            },
            // not yet
            secret(w, h, s) {
                const g = grid(w, h, 'k');
                const beat = floor(s * 18);
                const snow = s < 0.55 || (s % 1.1 > 0.92);
                for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) g[y][x] = snow ? 'kDGLw'[floor(hash(x, y, beat) * 5)] : (y + floor(s * 14)) % 7 === 0 ? 'b' : 'n';
                if (snow) return g;
                // a question mark that spins like a coin now and then
                const big = ['.yyyyy.', 'yyyyyyy', 'yy...yy', '.....yy', '...yyy.', '..yyy..', '..yy...', '.......', '..yy...', '..yy...'];
                const tall = h > 24 ? 2 : 1;
                const spin = clamp((s % 1.5 - 0.95) / 0.55, 0, 1), turn = cos(spin * TAU), wide = max(1, round(abs(turn) * 7 * tall));
                const x0 = (w >> 1) - (wide >> 1), y0 = round(h / 2 - 5 * tall);
                for (let j = 0; j < 10 * tall; j += 1) {
                    const slip = hash(j >> 1, beat, 3) > 0.93 ? 2 : 0;
                    for (let i = 0; i < wide; i += 1) {
                        let u = floor((i + 0.5) / wide * 7);
                        if (turn < 0) u = 6 - u;
                        if (big[floor(j / tall)][u] !== '.' && g[y0 + j]?.[x0 + i + slip]) g[y0 + j][x0 + i + slip] = abs(turn) < 0.5 ? 'o' : 'y';
                    }
                }
                return g;
            }
        };
        // the tube warms up as a line, opens, and closes again to a dot
        function glass(w, h) {
            const s = sets.tv;
            const off = grid(w, h, 'k');
            block(off, 2, 2, max(2, w >> 3), 1, 'D');
            block(off, 2, 2, 1, max(2, h >> 3), 'D');
            const age = clock - (s.since || 0);
            if (!s.show) {
                if (s.since && age < 0.22) {
                    const half = round(w / 2 * (1 - age / 0.22));
                    block(off, (w >> 1) - half, h >> 1, half * 2 + 1, 1, 'w');
                }
                return off.map(row => row.join(''));
            }
            const open = clamp((age - 0.12) / 0.16, 0, 1);
            const g = SHOWS[s.show](w, h, age);
            const half = max(1, round(h / 2 * open));
            const mid = h >> 1;
            return g.map((row, y) => (abs(y - mid) < half ? (open < 0.4 ? 'w'.repeat(w) : row.join('')) : off[y].join('')));
        }
        const tune = show => { sets.tv.show = show; sets.tv.since = clock; };

        // ---- gaming: it plays, with the pad where everyone can see it ----
        let steer = null;               // while set, the gripper goes after what this answers
        function* gaming(t) {
            yield* fetch(t);
            raise('tv', { console: 0, show: '', since: 0 });
            say('carry');
            const seat = { ...above(-0.82, 0.6), y: 1.28 };
            yield* go({ ...seat, psi: 0 });
            yield* until(() => isUp('tv'));
            say('play');
            tune('run');
            const start = clock;
            steer = () => {
                const s = clock - start;
                const now = PLAY.jumps.find(at => s >= at - 0.05 && s < at + 0.2);
                t.flash = now !== undefined ? ['jump'] : floor(s * 5) % 9 === 4 ? ['b'] : null;
                const bob = now !== undefined ? 0.1 : 0;
                return { ...seat, y: seat.y + bob, tilt: 0.16 * sin(s * 3.1) + (now !== undefined ? 0.06 : 0), lean: 0, psi: goal.psi };
            };
            let hearts = 0;
            while (clock < start + PLAY.end + 0.25) {
                const s = clock - start;
                // someone in the stream liked that
                const n = PLAY.jumps.filter(at => s > at + PLAY.air).length + (s > PLAY.end - 0.3 ? 2 : 0);
                if (n > hearts) {
                    hearts += 1;
                    actors.push({ rows: ['.k.k.', 'kpkpk', 'kPppk', '.kpk.', '..k..'].map(r => r.replace(/p/g, 'q')), swap: { q: ['#c06be0', '#ff7aa8', '#8f7bf0'][hearts % 3], P: '#ffffff', k: '#3a2352' }, born: clock, at: { x: TV.x + 0.5 + hash(n, 2) * 0.25, y: 1.3, z: TV.z }, ay: 1, outline: false });
                }
                actors = actors.filter(heart => {
                    const age = clock - heart.born;
                    heart.at.y = 1.3 + age * 0.62;
                    heart.at.x += sin(age * 6 + heart.born * 9) * 0.004;
                    return age < 1.1;
                });
                if (s > PLAY.jumps[1] + 0.2) best();
                yield;
            }
            t.flash = null;
            actors = [];
            steer = null;
            brake();
            tune('');
            yield* go({ tilt: 0 }, { time: 0.2 });
            yield* rest(0.12);
            lower('tv');
            yield* putBack(t);
        }

        // ---- my own game: the console catches the cartridge in the air, and the screen keeps the secret ----
        function* game(t) {
            yield* fetch(t);
            raise('tv', { console: 1, show: '', since: 0, on: false });
            say('carry');
            const over = { ...above(CONSOLE.x, CONSOLE.z), y: CONSOLE.float + t.grab };
            yield* go({ ...over, y: 1.15, psi: 0 });
            yield* until(() => isUp('tv'));
            say('load');
            yield* go({ y: over.y }, { time: 0.36 });
            sets.tv.on = true;
            puff(CONSOLE.x, CONSOLE.float, CONSOLE.z + 0.1, { n: 8, color: ['c', 'w'], speed: 0.8, up: 0.3, life: 0.3 });
            letGo(t);
            hang(t, 'tv');
            // it floats there, and turns around twice
            const caught = clock;
            t.afloat = () => {
                const s = clock - caught, u = min(1, s / 2.7);
                return M.mul(M.move(CONSOLE.x, CONSOLE.float + t.rest + 0.03 * sin(s * 4.5) * (1 - u), CONSOLE.z), M.ry(2 * TAU * share(u)));
            };
            yield* until(closed);
            tune('secret');
            say('watch');
            const see = { x: -0.3, z: 0.95 };
            const lean = compass(TV.x - see.x, TV.z - see.z);
            plan({ y: 2.15 }, { time: 0.4 });
            yield* go({ ...above(see.x, see.z), tilt: 0.95, lean, psi: lean + PI / 2 }, { at: clock + 0.14, time: 0.85 });
            // it tilts its head: what is that?
            yield* go({ psi: goal.psi + 0.42 }, { time: 0.26 });
            yield* rest(0.4);
            best();
            yield* go({ psi: goal.psi - 0.84 }, { time: 0.34 });
            yield* rest(0.5);
            yield* go({ psi: goal.psi + 0.42 }, { time: 0.22 });
            tune('');
            yield* fetch(t);
            sets.tv.on = false;
            lower('tv');
            yield* putBack(t);
        }

        // ---- 3D printing: the gear spins like a coin, and the printer makes a tiny robot ----
        // quick at first, then slower and slower, until it faces the front again
        function spin(t, way) {
            const place = spotOf(t.m);
            let start = clock, lasts = 4.6, from = headingOf(t.m), far = way * 7 * TAU - from;
            const now = () => { const u = min(1, (clock - start) / lasts); return { u, yaw: from + far * (1 - (1 - u) ** 2) }; };
            t.mode = 'ride';
            t.ride = () => {
                const { u, yaw } = now();
                if (u === 1) { settle(t); return; }
                // it leans a little, and wanders around its place
                const lean = 0.1 * sin(PI * min(1, u * 1.3)), around = clock * 3.1, off = 0.05 * sin(PI * u);
                const back = min(1, (clock - start) / 0.3);
                const x = t.x + (place.x - t.x) * (1 - back) + cos(around) * off, z = t.z + (place.z - t.z) * (1 - back) + sin(around) * off;
                t.m = M.mul(M.move(x, 0, z), M.ry(yaw), M.rx(lean), M.move(0, t.rest, 0));
            };
            // someone wants to go on: it only finishes this turn, or the next one
            t.hurry = () => {
                const { u, yaw } = now(), speed = 2 * abs(far) * (1 - u) / lasts;
                const end = way * TAU * ceil((max(0.4, speed * 0.16) + way * yaw) / TAU);
                [from, far, start] = [yaw, end - yaw, clock];
                lasts = clamp(2 * abs(far) / max(speed, 1), 0.15, 0.6);
                t.hurry = () => {};
            };
        }
        function* making(t) {
            const PARK = 0.92;
            say('approach');
            gripGoal = t.half + OPEN;
            const at = holdOf(t);
            yield* go({ ...at, y: max(HOVER, at.y + 0.45) }, { early: 0.13 });
            raise('printer', { grown: 0, x: -0.3, y: PARK, slide: 0, turn: 0 });
            const s = sets.printer;
            yield* go({ y: at.y }, { haste: 0.9 });
            say('grasp');
            gripGoal = t.half;
            yield* until(closed);
            take(t);
            say('spin');
            // it winds up, and flicks its wrist towards the side where that has more room
            const room = goal.psi - goal.a + PI / 2, way = room > 0 ? -1 : 1;
            // (a plan asks for the way the gear lies, which may be half a turn from the way the fingers do)
            yield* go({ psi: goal.psi - t.twist - way * min(0.8, 3.05 - abs(room)) }, { time: 0.2 });
            plan({ psi: goal.psi - t.twist + way * 2.2 }, { time: 0.3 });
            yield* rest(0.17);
            letGo(t);
            spin(t, way);
            gripGoal = 0.2;
            plan({ y: 1.5 }, { time: 0.42 });
            const see = { x: 0.72, z: 0.95 };
            const watch = () => {
                const x = PRINTER.x + s.x, z = PRINTER.z;
                return { ...above(see.x, see.z), y: 1.82, tilt: 0.78, lean: compass(x - see.x, z - see.z) };
            };
            plan({ ...watch(), psi: -PI }, { at: clock + 0.2, time: 0.6 });
            say('print');
            yield* until(() => isUp('printer'));
            mini = { mode: 'bed', layers: 0, m: M.id() };
            // the head comes down, works its way up, and gets out of the way
            const glide = function* (to, time) {
                const start = clock, was = { x: s.x, y: s.y, slide: s.slide };
                while (clock < start + time) {
                    const k = share((clock - start) / time);
                    Object.keys(to).forEach(key => { s[key] = was[key] + (to[key] - was[key]) * k; });
                    yield;
                }
                Object.assign(s, to);
            };
            const tip = () => PRINTER.plate + 0.02 + floor(s.grown) / TINY.layers * TINY.tall;
            yield* glide({ x: 0, y: tip() }, 0.22);
            steer = watch;
            steer.haste = 0.7;
            const start = clock, RUN = 2.2;
            while (clock < start + RUN) {
                const u = (clock - start) / RUN;
                s.grown = u * TINY.layers;
                mini.layers = floor(s.grown);
                s.x = 0.16 * sin(u * RUN * 17);
                s.y += (tip() - s.y) * 0.4;
                s.slide = 0.05 * sin(u * RUN * 11);
                s.turn += 3.4 * STEP;
                yield;
            }
            s.grown = mini.layers = TINY.layers;
            const done = spotOf(mini.m);
            puff(done.x, done.y + 0.5, done.z + 0.1, { n: 10, color: ['y', 'c', 'w'], speed: 0.8, up: 1.3, life: 0.6, size: 2 });
            steer = null;
            brake();
            say('pick');
            const parked = glide({ x: -0.38, y: PARK, slide: PRINTER.out }, 0.4);
            while (clock < start + RUN + 0.16) { parked.next(); yield; }
            const p = { x: PRINTER.x, z: PRINTER.z + PRINTER.out }, high = PRINTER.plate + TINY.grab;
            gripGoal = TINY.half + OPEN;
            const there = plan({ ...above(p.x, p.z), y: high + 0.42, tilt: 0, psi: 0 }, { haste: 1.15 });
            while (!parked.next().done || clock < there - 0.08) yield;
            yield* go({ y: high }, { haste: 0.95 });
            gripGoal = TINY.half;
            yield* until(closed);
            mini.grasp = M.mul(M.inv(tool), mini.m);
            mini.mode = 'hand';
            yield* rest(0.05);
            yield* go({ y: high + 0.55 }, { early: 0.16 });
            say('admire');
            // up to the window, turning it all the way round, leaning back a little so that its face can be seen
            const front = goal.psi, LIGHT = { x: -1.42, z: 0.86 };
            yield* go({ ...above(LIGHT.x, LIGHT.z), y: 2.05, psi: front, tilt: 0.3, lean: -PI / 2 }, { haste: 1.2, early: 0.14 });
            actors.push({ rows: ['...w...', '...w...', '..www..', 'wwwwwww', '..www..', '...w...', '...w...'], at: { x: LIGHT.x + 0.34, y: 2.06, z: LIGHT.z }, ay: 0.5, near: 40, outline: false, wink: true });
            for (const [side, time] of [[0.85, 0.32], [-0.85, 0.5], [0, 0.32]]) yield* go({ psi: front + side }, { time });
            actors = [];
            say('place');
            const SPOT = { x: -1.12, z: 0.8 };
            yield* go({ ...above(SPOT.x, SPOT.z), y: TINY.grab + 0.4, tilt: 0 }, { early: 0.1 });
            yield* go({ y: TINY.grab }, { haste: 0.9 });
            Object.assign(mini, SPOT, { mode: 'bench' });
            gripGoal = TINY.half + 0.1;
            yield* until(closed);
            // it steps back to have a look
            const look = above(SPOT.x, SPOT.z);
            plan({ r: 0.92, y: 1.32, tilt: 0.52, lean: look.a }, { time: 0.55 });
            yield* rest(0.3);
            // its eyes flicker, and then it is there
            say('wake up');
            for (const [awake, time] of [[true, 0.05], [false, 0.1], [true, 0.05], [false, 0.1], [true, 0.2]]) {
                mini.awake = awake;
                yield* rest(time);
            }
            hop(mini, 0.16);
            puff(SPOT.x, 0.03, SPOT.z, { n: 6, color: ['w', 'l'], speed: 0.7, up: 0.3, life: 0.3 });
            yield* rest(0.3);
            say('wave');
            mini.glad = true;
            const wave = clock, turn = goal.psi;
            plan({ psi: turn + 0.4 }, { time: 0.22 });
            plan({ psi: turn - 0.4 }, { at: clock + 0.26, time: 0.34 });
            plan({ psi: turn + 0.4 }, { at: clock + 0.64, time: 0.34 });
            plan({ psi: turn }, { at: clock + 1.02, time: 0.22 });
            while (clock < wave + 1.35) {
                const q = clock - wave;
                mini.lift = min(1, q / 0.12) * (2.5 + 0.5 * (floor(q * 7) % 2 ? 1 : -1));
                gripGoal = floor(q * 5) % 2 ? 0.1 : 0.2;
                if (q > 0.3) best();
                yield;
            }
            lower('printer');
            mini.mode = 'gone';
            yield* until(() => t.mode === 'home' && !mini);
        }

        // ---- teaching agents: the kart drives a lap by itself ----
        function* agents(t) {
            yield* fetch(t);
            const LANE = 1.35, start = -0.95, ahead = a => a - PI / 2;     // the angle gets smaller as it drives
            const lineUp = { a: start, r: LANE, y: t.grab, psi: ahead(start) + PI / 2 };
            say('carry');
            yield* go({ ...lineUp, y: 1.0 }, { early: 0.05 });
            say('place');
            yield* go({ y: t.grab }, { haste: 0.8 });
            letGo(t);
            // the way it is going to take
            const COUNT = 30, LAP = TAU - 0.42;
            const lane = u => LANE + 0.12 * sin(u * 22) * max(0, 1 - u * 2.6);
            const plot = Array.from({ length: COUNT }, (_, i) => { const u = (i + 1) / COUNT, a = start - LAP * u, r = lane(u); return { u, x: cos(a) * r, z: -sin(a) * r, color: 'c' }; });
            const p = spotOf(t.m);
            t.mode = 'ride';
            t.ride = null;
            t.m = standing(t, p.x, p.z, ahead(start));
            yield* until(closed);
            say('watch');
            const look = () => {
                const k = spotOf(t.m);
                // over its shoulder as far as it goes, then round the other way
                const a = clamp(compass(k.x, k.z), -3.5, 0.5);
                const me = { x: cos(a) * 0.95, z: -sin(a) * 0.95 };
                return { a, r: 0.95, y: 1.86, tilt: 0.75, lean: compass(k.x - me.x, k.z - me.z) };
            };
            steer = look;
            // it revs while the way ahead lights up
            const rev = clock;
            while (clock < rev + 0.55) {
                const s = clock - rev;
                dots = plot.slice(0, ceil(s / 0.55 * COUNT));
                t.m = standing(t, p.x + (floor(s * 30) % 2 ? 0.012 : 0), p.z, ahead(start));
                if (floor(s * 60) % 7 === 0) puff(p.x - cos(ahead(start)) * 0.3, 0.1, p.z + sin(ahead(start)) * 0.3, { n: 2, color: 'L', speed: 0.3, up: 0.3, life: 0.35, size: 2 });
                yield;
            }
            const go0 = clock, TIME = 2.7;
            let was = { x: p.x, z: p.z }, yaw = ahead(start);
            while (clock < go0 + TIME) {
                // the first turns are clumsy, the rest of the lap is not
                const u = share(min(1, (clock - go0) / TIME) * 0.84) / share(0.84);
                const a = start - LAP * u, r = lane(u);
                const x = cos(a) * r, z = -sin(a) * r;
                const way = compass(x - was.x, z - was.z);
                if (hypot(x - was.x, z - was.z) > 0.002) yaw += atan2(sin(way - 0.12 * min(1, u * 5) - yaw), cos(way - 0.12 * min(1, u * 5) - yaw)) * 0.4;
                was = { x, z };
                t.m = standing(t, x, z, yaw);
                dots = plot.filter(dot => dot.u > u + 0.02);
                if (floor(clock * 60) % 5 === 0 && u > 0.05) puff(x - cos(yaw) * 0.26, 0.06, z + sin(yaw) * 0.26, { n: 1, color: 'L', speed: 0.15, up: 0.35, life: 0.3, size: 2 });
                if (u > 0.2) best();
                yield;
            }
            // a drift into its parking place
            dots = [];
            const from = { x: was.x, z: was.z, yaw }, park = clock, PARK = 0.62;
            const vx = cos(yaw) * 1.5, vz = -sin(yaw) * 1.5;
            const last = from.yaw + atan2(sin(t.yaw - from.yaw), cos(t.yaw - from.yaw));
            while (clock < park + PARK) {
                const u = (clock - park) / PARK, e = 1 - (1 - u) ** 2;
                const b = u * (1 - u) * (1 - u);
                t.m = standing(t, from.x + (t.x - from.x) * e + vx * b, from.z + (t.z - from.z) * e + vz * b, from.yaw + (last - from.yaw) * min(1, u * 1.25) ** 1.5);
                if (floor(clock * 60) % 3 === 0 && u < 0.8) { const k = spotOf(t.m); puff(k.x, 0.05, k.z, { n: 2, color: ['w', 'L'], speed: 0.5, up: 0.3, life: 0.35, size: 2 }); }
                yield;
            }
            settle(t);
            say('nod');
            yield* rest(0.15);
            steer = null;
            brake();
            for (const tilt of [1.15, 0.7, 1.1, 0.75]) yield* go({ tilt }, { time: 0.16 });
        }

        // ---- nobody has touched anything yet: it says hello, and shows that the things can be picked ----
        let greeting = false;
        function* greet() {
            doing = '';
            greeting = true;
            say('hello');
            const t = things.soccer, tap = { x: t.x - 0.56, z: t.z + 0.04 };
            gripGoal = 0.2;
            // it raises its hand and waves
            const side = -0.42;
            yield* go({ a: side, r: 1.62, y: 2.36, tilt: PI, lean: side, psi: 0 }, { time: 0.7, early: 0.05 });
            for (const [sway, time] of [[-0.45, 0.18], [0.45, 0.26], [-0.45, 0.26], [0, 0.16]]) yield* go({ tilt: PI + sway, r: 1.62 - sway * 0.4 }, { time });
            say('pick one');
            gripGoal = 0.05;
            const lie = goal.psi;
            yield* go({ ...above(tap.x, tap.z), y: 0.62, tilt: 0, psi: PI / 2 }, { time: 0.66 });
            for (const high of [0.12, 0.2]) {
                yield* go({ y: 0.09 }, { time: 0.15 });
                puff(tap.x, 0.03, tap.z, { n: 8, color: ['w', 'l'], speed: 1.1, up: 0.2, life: 0.28 });
                hop(t, high);
                yield* go({ y: 0.42 }, { time: 0.17 });
                yield* rest(0.08);
            }
            // and the others follow, from right to left
            ['agents', 'making', 'game', 'gaming', 'climbing', 'tennis'].forEach((id, i) => { if (things[id].mode === 'home') hop(things[id], 0.19, i * 0.075); });
            yield* go({ y: 1.1 }, { time: 0.4, early: 0.1 });
            yield* go({ a: -1.05, r: 1.35, y: 1.68, tilt: 0.95, lean: -PI / 2, psi: lie }, { time: 0.55 });
            gripGoal = 0.2;
            yield* rest(0.3);
            greeting = false;
        }
        // ================ who does what ================
        const ACTS = { tennis, climbing, gaming, game, making, agents, soccer };
        let act = null;                 // the generator that runs now
        let doing = '';                 // the hobby it belongs to
        let eye = null;                 // where a visitor points on the bench
        let aim = { x: 0.95, z: 1.2 };  // the spot under the gripper while someone drives
        let squeeze = '';               // they asked it to grip or to let go: 'now', 'soon', or when it is 'there'
        let driving = false;

        function reset() {
            clock = 0;
            hand = { ...READY };
            from = { ...READY };
            goal = { ...READY };
            legs = [];
            AXES.forEach(axis => { pace[axis] = 0; });
            grip = gripGoal = 0.16;
            held = racket = steer = act = mini = null;
            bits = [];
            holes = [];
            actors = [];
            dots = [];
            phase = 'ready';
            atBest = driving = greeting = false;
            squeeze = '';
            doing = '';
            IDS.forEach(id => { things[id] = { id, yaw: 0, ...THINGS[id], mode: 'home', m: homeOf(THINGS[id]), v: { x: 0, y: 0, z: 0 } }; });
            Object.keys(SETS).forEach(id => { sets[id] = { up: 0, goal: 0, speed: 0 }; });
            sets.goal.push = { k: 0, x: 0, y: 0, beat: 0 };
            sets.court.racket = 'stand';
            Object.assign(sets.printer, { grown: 0, x: 0, y: 0.92, slide: 0, turn: 0 });
            sets.tv.console = 0;
            poseAfresh();
        }

        // Finishes what is going on, quickly and cleanly: what is in the gripper goes back to its place, the sets
        // go down, and whatever lies about is taken home by the bench.
        // keep: leave the things that lie about where they are, the arm is going to fetch them
        function* tidy(next = '', keep = false) {
            const hurry = 1.55;
            dots = [];
            actors = actors.filter(actor => actor.on);
            IDS.forEach(id => { things[id].flash = null; });
            if (sets.tv.show) tune('');
            sets.goal.push.k = 0;
            // the printer takes the tiny robot along, or the bench does
            if (mini && mini.mode !== 'bed') mini.mode = 'gone';
            Object.keys(SETS).forEach(id => { if (id !== 'court') lower(id); });
            IDS.forEach(id => { if (things[id].mode !== 'free' || (id !== next && !keep)) sendHome(things[id]); });
            if (racket) {
                say('return');
                gripGoal = 0.033;
                const handle = { ...above(...COURT.stand), tilt: 0, psi: PI / 2 };
                yield* go({ ...handle, y: COURT.grip + 0.35 }, { haste: hurry, early: 0.06 });
                yield* go({ y: COURT.grip }, { haste: hurry });
                racket = null;
                sets.court.racket = 'stand';
                gripGoal = 0.1;
                yield* until(closed);
                yield* go({ y: 1.45 }, { haste: hurry, early: 0.08 });
            } else if (held) {
                yield* putBack(held, hurry);
            } else if (hand.tilt > 1.2) {
                // the hand was up: turn it down before it goes anywhere
                yield* go({ tilt: 0.35, y: max(goal.y, 1.75) }, { time: hand.tilt * 0.18, early: 0.06 });
            } else if (hand.y < HOVER - 0.08) {
                // straight up first, so that nothing on the bench is swept away
                gripGoal = max(gripGoal, grip + OPEN);
                yield* go({ y: HOVER }, { haste: 1.3, early: 0.06 });
            }
            lower('court');
        }

        function* whole(id) {
            doing = id;
            atBest = false;
            const t = things[id];
            if (t.mode !== 'home' && t.mode !== 'free') {
                say('wait');
                yield* until(() => t.mode === 'home');
            }
            yield* ACTS[id](t);
            doing = '';
            actors = [];
            dots = [];
            window.world?.carry?.(id);      // the rover in the footer takes a small one along
        }

        // looks at a spot on the bench
        function gaze({ x, z }) {
            const a = clamp(compass(x, z) * 0.55 + READY.a * 0.45, -2.6, 0.2);
            const me = { x: cos(a) * READY.r, z: -sin(a) * READY.r };
            const far = hypot(x - me.x, z - me.z);
            return { a, r: READY.r, y: READY.y, tilt: min(0.75, atan2(far, READY.y - 0.2)), lean: compass(x - me.x, z - me.z), psi: goal.psi };
        }
        function* idle() {
            doing = '';
            say('ready');
            gripGoal = 0.16;
            steer = null;
            yield* go({ ...READY, psi: 0 }, { haste: 0.62 });
            let next = clock + 3, look = null, n = 0;
            for (;;) {
                if (clock > next) {
                    n += 1;
                    look = look ? null : THINGS[IDS[floor(hash(n, 4, floor(clock)) * IDS.length)]];
                    next = clock + (look ? 1.8 : 3 + hash(n, 8) * 3);
                    // opens and closes its fingers now and then
                    gripGoal = n % 4 === 3 ? 0.22 : 0.16;
                }
                const to = eye || look;
                steer = () => (to ? gaze(to) : READY);
                steer.haste = eye ? 0.55 : 0.28;
                yield;
            }
        }

        // ---- someone else drives ----
        // a spot the gripper can reach without folding up
        function reachable({ x, z }) {
            const far = clamp(hypot(x, z), 0.98, 2.75), a = compass(x, z);
            return { x: clamp(cos(a) * far, -2.8, 2.8), z: clamp(-sin(a) * far, -1.3, 2.45) };
        }
        const under = ({ x, z }, reach = 0.36) => {
            let near = null;
            IDS.forEach(id => {
                const t = things[id];
                if (t === held || (t.mode !== 'home' && t.mode !== 'free')) return;
                const p = spotOf(t.m), far = hypot(p.x - x, p.z - z);
                if (far < reach && hypot(p.x, p.z) < REACH && (!near || far < near.far)) near = { t, far };
            });
            return near?.t || null;
        };
        const CARRY = 0.98;
        function* byHand() {
            doing = '';
            const over = () => {
                const spot = reachable(aim), t = held ? null : under(spot);
                const at = above(...(t ? [t.m[3], t.m[11]] : [spot.x, spot.z]));
                // the wrist has an end: from there on it turns with the arm
                const mid = at.a - PI / 2, psi = clamp(t && !t.r ? nearestTurn(fingersOf(t)) : goal.psi, mid - 3, mid + 3);
                return { ...at, y: held ? CARRY : 0.9, tilt: 0, psi };
            };
            const free = () => { steer = over; steer.haste = 1.15; say('by hand'); };
            const gap = () => { const to = over(), p = place(); return hypot(cos(to.a) * to.r - p.x, sin(to.a) * to.r + p.z); };
            if (!held) gripGoal = 0.26;
            free();
            for (;;) {
                if (squeeze) {
                    const when = squeeze;
                    squeeze = '';
                    if (held) {
                        // on a click it goes there first; at the end of a drag it is nearly there
                        const [near, most] = { there: [0.02, 2.5], soon: [0.2, 0.4], now: [9, 0] }[when];
                        yield* until(() => gap() < near || squeeze === 'now', most);
                        squeeze = '';
                        // it falls from there, with the speed it has
                        const t = held;
                        say('let go');
                        letGo(t);
                        t.landed = false;
                        yield* until(closed);
                        gripGoal = 0.26;
                    } else {
                        const t = under(reachable(aim));
                        // it may still be rolling
                        if (t?.mode === 'free') yield* until(() => t.quiet > 0.08, 2);
                        steer = null;
                        brake();
                        if (t) {
                            say('approach');
                            gripGoal = t.half + OPEN;
                            const at = holdOf(t);
                            yield* go({ ...at, y: max(0.9, at.y + 0.45) }, { haste: 1.1, early: 0.08 });
                            yield* until(closed);
                            yield* go({ y: at.y }, { haste: 0.95 });
                            say('grasp');
                            gripGoal = t.half;
                            yield* until(closed);
                            take(t);
                            say('lift');
                            yield* go({ y: CARRY }, { haste: 1, early: 0.08 });
                            // a second click on the same spot was one too many
                            if (hypot(aim.x - t.m[3], aim.z - t.m[11]) < 0.4) squeeze = '';
                        } else {
                            // nothing there: a pinch at the air
                            gripGoal = 0.05;
                            yield* until(closed);
                            yield* rest(0.12);
                            gripGoal = 0.26;
                            yield* until(closed);
                        }
                    }
                    free();
                }
                yield;
            }
        }
        const nearestTurn = psi => psi + round((goal.psi - psi) / PI) * PI;

        // puts everything that lies somewhere else back on its ring, one after the other
        function* clearUp() {
            for (const id of IDS) {
                const t = things[id];
                if (t.mode !== 'free') continue;
                yield* until(() => t.quiet > 0.2, 3);
                if (hypot(t.m[3], t.m[11]) > REACH) sendHome(t);
                else {
                    yield* fetch(t);
                    yield* putBack(t, 1.15);
                }
            }
        }

        function* inTurn(...list) { for (const one of list) yield* one(); }
        function run(...list) {
            greeting = false;
            steer = null;
            brake();
            act = inTurn(...list);
        }
        function pickHobby(id) {
            if (!THINGS[id]) return false;
            if (doing === id && act) return true;
            driving = false;
            run(() => tidy(id), () => whole(id), idle);
            doing = id;
            return true;
        }
        function drive(on) {
            if (on === driving) return;
            driving = on;
            squeeze = '';
            if (on) {
                const p = place();
                aim = reachable(p);
                run(tidy, byHand);
            } else {
                run(() => tidy('', true), clearUp, idle);
            }
            doing = '';
        }

        // nothing to do and nothing on its way
        const resting = () => phase === 'ready' && !driving && !doing && !mini && !bits.length && !holes.length && !actors.length
            && IDS.every(id => things[id].mode === 'home' && !things[id].hop) && Object.values(sets).every(s => !s.up && !s.goal);

        function step() {
            clock += STEP;
            if (act?.next().done) act = null;
            const now = steer ? chase(steer(), steer.haste) : followPlan();
            AXES.forEach(axis => { pace[axis] = (now[axis] - hand[axis]) / STEP; });
            hand = now;
            const close = 1.25 * STEP;
            grip += clamp(gripGoal - grip, -close, close);
            pose();
            Object.keys(sets).forEach(id => {
                stepSet(sets[id]);
                if (!sets[id].up && !sets[id].goal && actors.length) actors = actors.filter(actor => actor.on !== id);
            });
            IDS.forEach(id => stepThing(things[id]));
            stepMini();
            stepBits();
        }

        // The finished picture of a hobby, for people who asked for less motion: play it unseen up to its best moment.
        function still(id) {
            reset();
            if (!id) return;
            act = whole(id);
            for (let i = 0; i < 60 * 14 && act && !atBest; i += 1) step();
        }

        // ================ drawing ================
        let frame = null;
        let view = null;
        let rooms = {};                 // one for each theme: { steps, picture }
        let layer = null;               // what stands still, drawn once: { still: what is in it, picture }
        let spare = null;               // the picture of an older layer, for its memory
        const NAME = ['k..k.k.k', 'kk.k.k.k', 'k.kk.kkk', 'k..k.k.k', 'k..k.k.k'];

        function resize(W, H) {
            frame = framing(W, H);
            rooms = {};
            layer = null;
            const { unit, cx, cy } = frame;
            view = P3.view({ w: W, h: H, unit, cx, cy, pitch: PITCH, sun: [-0.36, 0.86, 0.2], closed: true, floor: [frame.back, frame.front - 1] });
        }

        // does one more step of the painting; true when the room is ready
        function paintAhead(night) {
            const room = rooms[night ? 'night' : 'day'] ||= { steps: paintRoom(frame, night), picture: null };
            if (!room.picture) room.picture = room.steps.next().value || null;
            return !!room.picture;
        }

        function draw(ctx, night, { hot = '', target = null } = {}) {
            const { unit, cx, cy, W, H } = frame;
            const look = night ? 'night' : 'day';
            while (!paintAhead(night));
            ctx.drawImage(rooms[look].picture, 0, 0);

            // ---- flat on the bench: the hatches, round openings, paint ----
            const row = z => cy + z * SP * unit, col = x => cx + x * unit;
            ctx.fillStyle = night ? '#05070f' : '#23202b';
            Object.keys(SETS).forEach(id => {
                const { foot } = SETS[id], { up } = sets[id];
                if (!foot || up <= 0 || up >= 1) return;
                // two doors slide apart, and close around what came up
                const open = clamp(min(up * 7, (1 - up) * 7), 0, 1);
                const mid = (foot[0] + foot[1]) / 2, half = (foot[1] - foot[0]) / 2 * open;
                const l = round(col(mid - half)), t = round(row(foot[2]));
                ctx.fillRect(l, t, round(col(mid + half)) - l, round(row(foot[3])) - t);
            });
            const disk = (x, z, r) => {
                for (let y = floor(row(z - r)); y <= ceil(row(z + r)); y += 1) {
                    const d = (y + 0.5 - cy) / (SP * unit) - z;
                    if (abs(d) >= r) continue;
                    const half = sqrt(r * r - d * d), l = round(col(x - half));
                    ctx.fillRect(l, y, round(col(x + half)) - l, 1);
                }
            };
            holes.forEach(({ x, z, time, lasts }) => disk(x, z, 0.33 * clamp(min(time / 0.09, (lasts - time) / 0.09), 0, 1)));
            dots.forEach(({ x, z, color, wide = 2, high = 1 }) => {
                ctx.fillStyle = kit.PALETTE[color] || color;
                ctx.fillRect(round(col(x)) - (wide >> 1), round(row(z)) - (high >> 1), wide, high);
            });
            // while someone drives: four corners around the spot the gripper is sent to
            const below = target && !held ? under(target) : null;
            if (target) {
                const p = below ? spotOf(below.m) : target;
                const s = (below ? 0.43 : 0.32) + (floor(clock * 3) % 2 ? 0.035 : 0);
                const l = round(col(p.x - s)), r = round(col(p.x + s)), t = round(row(p.z - s)), b = round(row(p.z + s));
                const n = max(4, round(unit * 0.17)), h = max(3, round(n * 0.6));
                [['#1a1c2c', 1], [below ? '#ffffff' : '#ffcd75', 0]].forEach(([color, down]) => {
                    ctx.fillStyle = color;
                    [[l, t, 1, 1], [r, t, -1, 1], [l, b, 1, -1], [r, b, -1, -1]].forEach(([x, y, sx, sy]) => {
                        ctx.fillRect(sx > 0 ? x : x - n + 1, y + down, n, 1);
                        ctx.fillRect(sx > 0 ? x : x - 1, (sy > 0 ? y : y - h + 1) + down, 2, h);
                    });
                });
            }

            // ---- everything that stands up ----
            const v = view;
            v.shadow = LOOKS[look].shadow;
            // Most of it stands still most of the time: that part is drawn when it changes, and kept.
            const still = IDS.map(id => { const t = things[id]; return t.mode === 'home' && id !== hot && t !== below && !t.hop ? t.m : null; });
            Object.keys(SETS).forEach(id => still.push(sets[id].up === 1 ? SETS[id].look(sets[id]) : null));
            still.push(look);
            const show = (id, i) => {
                const t = things[id], up = hopOf(t);
                drawThing(v, t, up ? M.mul(M.move(0, up, 0), t.m) : t.m, { part: i + 1, clip: t.mode === 'sink' || t.mode === 'set', outline: (id === hot && t.mode === 'home') || t === below ? 'w' : 'k', flash: t.flash });
            };
            if (!layer || still.some((mark, i) => mark !== layer.still[i])) {
                spare = layer?.picture || spare;
                v.begin();
                arm.drawFoot(v);
                if (unit > 38) v.sprite(NAME, { x: 0, y: 0.27, z: 0.44 }, { ay: 0.5, near: 2 });
                IDS.forEach((id, i) => { if (still[i]) show(id, i); });
                Object.keys(SETS).forEach((id, i) => { if (still[IDS.length + i]) SETS[id].body(v, M.id(), sets[id]); });
                layer = { still, picture: v.keep(spare) };
            }
            v.again(layer.picture);
            arm.draw(v, { foot: false });
            const lamp = phase === 'ready' ? (clock % 2.4 < 2.1 ? 'g' : 'q') : phase === 'by hand' ? 'y' : 's';
            v.sprite([lamp + lamp], { x: 0, y: 0.48, z: 0.42 }, { ay: 0.5, near: 2 });
            IDS.forEach((id, i) => { if (!still[i]) show(id, i); });
            Object.keys(SETS).forEach((id, i) => {
                if (!sets[id].up) return;
                const lift = liftOf(id);
                if (!still[IDS.length + i]) SETS[id].body(v, lift, sets[id]);
                SETS[id].live?.(v, lift, sets[id]);
            });
            if (mini) drawTiny(v, mini.m, mini, { clip: mini.mode === 'bed' || mini.mode === 'gone' });
            if (racket) drawRacket(v, M.mul(tool, racket));
            if (target) {
                // a plumb line, to see what the gripper is above
                const { x, y, z } = place();
                const step = 5 / (unit * CP);
                for (let k = y - (held ? held.grab : 0) - step * 0.6; k > 0; k -= step) v.sprite(['w', 'w'], { x, y: k, z }, { ay: 0.5 });
            }
            actors.forEach(({ rows, at, on, born, wink, ...how }, i) => (!wink || clock % 0.5 < 0.3) && v.sprite(rows, on ? { ...at, y: at.y + liftOf(on)[7] } : at, { outline: night ? '#3f4f74' : 'k', part: 70 + i, ...how }));
            bits.forEach(({ x, y, z, color, size, left, life }) => {
                const n = left < life * 0.35 ? 1 : size;
                v.sprite(n > 1 ? [color + color, color + color] : [color], { x, y, z }, { ay: 0.5 });
            });
            v.end();
            ctx.drawImage(v.canvas, 0, 0);
        }

        // ================ the page ================
        const $ = sel => root.querySelector(sel);
        const stage = $('[data-fun-stage]');
        const canvas = stage.querySelector('canvas');
        const driveBtn = $('[data-fun-drive]');
        const ctx = canvas.getContext('2d');
        // no motion: asked for in the system's settings, or with "Pause animations" at the end of the page
        const isCalm = () => kit.reducedMotion || document.documentElement.hasAttribute('data-still');
        let calm = isCalm();
        new MutationObserver(() => { calm = isCalm(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-still'] });
        const isDark = () => document.documentElement.classList.contains('darkmode');
        // for people who do not see the drawing
        const TELL = {
            tennis: 'The arm tosses the ball up, grabs a racket, bounces the ball on it and plays it over a small net.',
            climbing: 'The arm puts the hold on a small climbing wall, and a tiny me climbs up it.',
            gaming: 'A small TV lights up, and the arm plays a game on it with the controller.',
            game: 'The arm lets go of the cartridge above a console, which holds it in the air. The screen shows static and a question mark.',
            soccer: 'The arm drops the ball and kicks it into a small goal.',
            agents: 'The arm puts the kart down, and the little robot in it drives a lap by itself.',
            making: 'The arm spins the gear like a coin while a small printer prints a tiny robot. It holds the robot up to the window and puts it on the bench, where it wakes up and waves.'
        };
        const HOW = 'Drag the gripper. Let go over a thing to pick it up, and again to drop it.';
        const KEYS = 'The arrow keys move the gripper, space grips and lets go, Escape stops.';

        // ---- size ----
        let unit = 2;                   // CSS pixels for each art pixel
        let ready = false;
        function measure() {
            const { clientWidth: w, clientHeight: h } = canvas.parentElement;
            if (w < 40 || h < 40) return false;
            // every art pixel is a whole number of screen pixels, about two CSS pixels wide
            const dpr = window.devicePixelRatio || 1;
            let n = max(1, round(dpr * 2));
            while (n > 1 && w * dpr / n < 168) n -= 1;
            unit = n / dpr;
            const W = ceil(w / unit), H = ceil(h / unit);
            canvas.style.width = `${W * unit}px`;
            canvas.style.height = `${H * unit}px`;
            if (frame && canvas.width === W && canvas.height === H) return true;
            canvas.width = W;
            canvas.height = H;
            resize(W, H);
            return true;
        }
        let hot = '';                   // the thing or the card under the pointer
        function paint() {
            draw(ctx, isDark(), { hot, target: driving ? reachable(aim) : null });
            read();
        }

        // ---- the readout: what it does, and its six joints ----
        const word = $('[data-fun-phase]');
        const joints = Array.from(root.querySelectorAll('[data-fun-joint]'));
        let readAt = -1;
        // the page is only touched when a word changes
        const written = new Map();
        function write(el, text) {
            if (written.get(el) === text) return;
            written.set(el, text);
            el.textContent = text;
        }
        function read() {
            if (clock >= readAt && clock - readAt < 0.1 && !calm) return;
            readAt = clock;
            write(word, phase);
            const state = driving ? 'hand' : phase === 'ready' ? 'ready' : 'busy';
            if (stage.dataset.state !== state) stage.dataset.state = state;
            // the first joint reads 0 when the arm faces the visitor
            const { yaw, shoulder, elbow, pitch, side, roll } = arm.state.pose;
            [compass(cos(yaw), -sin(yaw)) + PI / 2, shoulder, elbow, pitch, side, roll].forEach((a, i) => {
                const turn = round(atan2(sin(a), cos(a)) * 180 / PI);
                write(joints[i], `${turn < 0 ? '\u2212' : ''}${abs(turn)}\u00b0`);
            });
        }

        // ---- the cards: the title becomes a button, the thing itself is the picture ----
        const cards = {};
        root.querySelectorAll('[data-fun-pick]').forEach(card => {
            const id = card.dataset.funPick, title = card.querySelector('h3');
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'fun__pick';
            button.textContent = title.textContent;
            title.replaceChildren(button);
            const icon = document.createElement('canvas');
            icon.className = 'fun__icon';
            icon.width = 24;
            icon.height = 20;
            icon.setAttribute('aria-hidden', 'true');
            card.prepend(icon);
            cards[id] = { id, card, button, icon, turn: 0 };
            button.addEventListener('click', () => pickOne(id, true));
            card.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') point(id); });
            card.addEventListener('pointerleave', () => point(''));
            button.addEventListener('focus', () => { if (button.matches(':focus-visible')) point(id); });
            button.addEventListener('blur', () => point(''));
        });
        // the project opens here, unless they ask for another tab
        root.addEventListener('click', event => {
            const link = event.target.closest('[data-fun-project]');
            if (!link || !window.openProjectDialog || event.ctrlKey || event.metaKey || event.shiftKey) return;
            event.preventDefault();
            window.openProjectDialog(link.dataset.funProject);
        });

        const small = P3.view({ w: 24, h: 20, unit: 40, cx: 12, cy: 17.8, pitch: PITCH });
        function drawIcon({ id, icon, turn }) {
            const t = THINGS[id], g = icon.getContext('2d');
            small.unit = { tennis: 42, soccer: 38, game: 36, making: 35, agents: 37 }[id] || 42;
            small.begin();
            drawThing(small, t, M.mul(M.move(0, t.rest, 0), M.ry(turn), M.move(0, -t.rest, 0), M.move(-t.x, 0, -t.z), homeOf(t)), { shadow: false });
            small.end();
            g.clearRect(0, 0, 24, 20);
            g.drawImage(small.canvas, 0, 0);
        }
        function sizeIcons() {
            const room = matchMedia('(max-width: 640px)').matches ? 40 : 48, dpr = window.devicePixelRatio || 1;
            const wide = max(1, floor(room * dpr / 24 + 0.01)) * 24 / dpr;
            Object.values(cards).forEach(({ icon }) => {
                icon.style.width = `${wide}px`;
                icon.style.height = `${wide * 20 / 24}px`;
            });
        }
        // the one that is pointed at turns around once, and again
        function turnIcons(dt) {
            Object.values(cards).forEach(entry => {
                const on = hot === entry.id;
                if (!on && !entry.turn) return;
                entry.turn += dt * (on ? 2.8 : 8);
                if (entry.turn >= TAU) entry.turn = on ? entry.turn - TAU : 0;
                drawIcon(entry);
            });
        }
        sizeIcons();
        setTimeout(() => Object.values(cards).forEach(drawIcon), 60);

        // On a phone the cards are small buttons, and the words of the chosen one stand under the bench.
        const said = $('[data-fun-said]');
        const firstWords = said.innerHTML;
        const heard = $('[data-fun-heard]');
        function tell(id) {
            Object.values(cards).forEach(entry => entry.card.classList.toggle('is-on', entry.id === id));
            if (id) {
                const name = document.createElement('b');
                name.textContent = cards[id].button.textContent;
                said.replaceChildren(name, ...Array.from(cards[id].card.querySelectorAll('p, a'), el => el.cloneNode(true)));
            } else if (driving) said.textContent = HOW;
            else said.innerHTML = firstWords;
        }
        let busy = '';                  // the card the arm works for right now
        function follow() {
            if (busy === doing) return;
            busy = doing;
            Object.values(cards).forEach(entry => entry.card.classList.toggle('is-busy', entry.id === busy));
        }

        // ---- start ----
        let late = 0;
        let had = null;
        function start() {
            if (ready) return true;
            if (!measure()) return false;
            ready = true;
            reset();
            paint();
            rehearse();
            return true;
        }
        // Every set once in the wings, one in each quiet moment, so that its first entrance does not stutter.
        function rehearse() {
            const later = window.requestIdleCallback ? fn => requestIdleCallback(fn, { timeout: 1500 }) : fn => setTimeout(fn, 60);
            const jobs = Object.keys(SETS).flatMap(id => [0, 1, 2].map(k => () => {
                const s = { ...sets[id], up: 1, console: 1, on: true, push: { k: 0.1, x: 0, y: 0.4, beat: 0 } };
                view.begin();
                SETS[id].body(view, M.id(), s);
                SETS[id].live?.(view, M.id(), s);
                if (id === 'tv') SHOWS[k ? 'run' : 'secret'](48, 36, k + 0.6);
                if (id === 'court') drawRacket(view, tool);
                if (id === 'printer') for (let n = k; n <= TINY.layers; n += 3) drawTiny(view, M.id(), { layers: n });
            }));
            const next = () => {
                const job = jobs.shift();
                if (!job) return;
                if (!driving && !doing) job();
                later(next);
            };
            later(next);
        }
        const runner = kit.art.loop(stage, dt => {
            if (!start()) return;
            steerByKeys(dt);
            for (late = min(late + dt, 0.1); late >= STEP; late -= STEP) step();
            turnIcons(dt);
            invite(dt);
            if (stirs()) paint();
            follow();
            tellGrip();
        }, { fps: 30, margin: '60px' });
        // Between two jobs it only looks around now and then: half as many pictures do for that, and none at all
        // while nothing moves by as much as a third of a pixel.
        let shown = null;
        let skipped = false;
        let practice = 50;      // the first pictures are drawn in full, so that the browser gets used to the work
        function stirs() {
            if (practice) {
                practice -= 1;
                layer = null;
                return true;
            }
            if (eye || !resting()) {
                shown = null;
                return true;
            }
            skipped = !skipped;
            if (skipped && shown) return false;
            const u = frame.unit;
            const now = [hand.a * u * 1.5, hand.r * u, hand.y * u, hand.tilt * u, hand.lean * u * sin(hand.tilt), hand.psi * u * 0.4, grip * u, clock % 2.4 < 2.1 ? 0 : 9, IDS.indexOf(hot)];
            if (shown?.every((n, i) => abs(n - now[i]) < 0.34)) return false;
            shown = now;
            return true;
        }

        // ---- an invitation ----
        // Someone who has the bench in view and has touched nothing for a while gets one greeting in a visit.
        // Whatever they do ends it at once.
        const NOTE = 'funHello';
        let waited = 0;
        let greeted = calm;
        try { greeted ||= sessionStorage.getItem(NOTE) === '1'; } catch (error) { /* no storage: once for this page */ }
        const inputs = [[window, 'pointerdown touchstart touchmove wheel keydown', touched], [root, 'pointermove', touched], [window, 'scroll', wait]];
        const passive = { passive: true, capture: true };
        const listen = on => inputs.forEach(([target, types, answer]) => types.split(' ').forEach(type => {
            if (on) target.addEventListener(type, answer, passive);
            else target.removeEventListener(type, answer, passive);
        }));
        if (!greeted) listen(true);
        function wait() { waited = 0; }
        function touched() {
            waited = 0;
            if (greeting) {
                run(tidy, idle);
                say('ready');
            }
            if (greeted) listen(false);
        }
        // they know how this works, or they are just being shown
        function noMoreGreetings() {
            greeted = true;
            try { sessionStorage.setItem(NOTE, '1'); } catch (error) { /* as above */ }
        }
        function inView() {
            const { top, bottom, height } = stage.getBoundingClientRect();
            return min(bottom, innerHeight) - max(top, 0) > min(height, innerHeight * 0.9) * 0.8;
        }
        function invite(dt) {
            if (greeted) return;
            if (doing || driving) {
                noMoreGreetings();
                return;
            }
            waited += dt;
            if (waited < 2.5) return;
            if (!inView()) wait();
            if (waited < 2.5 || !resting() || hot || document.documentElement.classList.contains('is-guided') || document.querySelector('dialog[open]')) return;
            noMoreGreetings();
            run(tidy, greet, idle);
        }
        function tellGrip() {
            if (driving && held !== had) heard.textContent = held ? `The gripper holds: ${cards[held.id].button.textContent}.` : 'The gripper is empty.';
            had = held;
        }
        // without motion: work it out unseen, and show the result
        function skip(seconds) {
            for (let i = 0; i < seconds / STEP; i += 1) step();
            tellGrip();
            paint();
        }

        // back to the bench if most of it is out of sight
        function showStage() {
            const { top, bottom, height } = stage.getBoundingClientRect();
            if (top < 64 - height * 0.3 || bottom > innerHeight + height * 0.3) stage.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' });
        }

        function pickOne(id, byVisitor = false) {
            if (!THINGS[id] || !start()) return false;
            if (driving) setDriving(false, true);
            if (calm) {
                still(id);
                paint();
                window.world?.carry?.(id);
            } else pickHobby(id);
            tell(id);
            follow();
            heard.textContent = TELL[id];
            if (byVisitor) showStage();
            return true;
        }
        function point(id) {
            if (hot === id || (id && (driving || !ready))) return;
            hot = id;
            Object.values(cards).forEach(entry => entry.card.classList.toggle('is-hot', entry.id === id));
            eye = id ? spotOf(things[id].m) : null;
            if (id && !calm && things[id].mode === 'home') hop(things[id]);
            if (calm && ready) paint();
        }

        // ---- pointing at the bench ----
        const spotAt = event => {
            const { left, top } = canvas.getBoundingClientRect();
            return [(event.clientX - left) / unit, (event.clientY - top) / unit];
        };
        const ground = ([x, y]) => view.unproject(x, y, 0.12);
        function thingAt([x, y], reach) {
            let near = null;
            IDS.forEach(id => {
                const t = things[id];
                if (t.mode !== 'home' && t.mode !== 'free') return;
                const p = spotOf(t.m), q = view.project(p.x, p.y, p.z), far = hypot(q.x - x, q.y - y);
                if (far < reach && (!near || far < near.far)) near = { id, far };
            });
            return near?.id || '';
        }
        const tag = $('[data-fun-tag]');
        canvas.addEventListener('pointermove', event => {
            if (!ready || event.isPrimary === false) return;     // one finger at a time
            const at = spotAt(event);
            if (driving) {
                if (pressing && hypot(at[0] - pressing[0], at[1] - pressing[1]) > 4) pressing.moved = true;
                if (pressing) aimAt(at);
                return;
            }
            if (event.pointerType !== 'mouse') return;
            const id = thingAt(at, frame.unit * 0.36);
            point(id);
            if (!id) eye = ground(at);
            canvas.style.cursor = id ? 'pointer' : '';
            tag.hidden = !id;
            if (!id) return;
            const p = spotOf(things[id].m), q = view.project(p.x, p.y + 0.4, p.z);
            tag.textContent = cards[id].button.textContent;
            tag.style.left = `${clamp(q.x * unit, tag.offsetWidth / 2 + 6, canvas.parentElement.clientWidth - tag.offsetWidth / 2 - 6)}px`;
            tag.style.top = `${q.y * unit}px`;
        });
        canvas.addEventListener('pointerleave', () => {
            tag.hidden = true;
            point('');
            eye = null;
        });
        canvas.addEventListener('click', event => {
            if (!ready || driving) return;
            tag.hidden = true;
            // a finger is wider than the tip of a mouse pointer
            const id = thingAt(spotAt(event), max(frame.unit * 0.42, event.pointerType === 'mouse' ? 0 : 22 / unit));
            if (id) pickOne(id, true);
        });

        // ---- drive it yourself ----
        let pressing = null;            // where the finger or the mouse button went down
        const keys = new Set();
        const note = $('[data-fun-note]');
        const firstNote = note.textContent;
        const label = canvas.getAttribute('aria-label');
        function setDriving(on, quiet = false) {
            if (on === driving || !start()) return;
            point('');
            tag.hidden = true;
            keys.clear();
            pressing = null;
            drive(on);
            if (calm) skip(on ? 1.5 : 20);
            stage.classList.toggle('is-driving', on);
            driveBtn.setAttribute('aria-pressed', String(on));
            note.textContent = on ? `${HOW} Arrow keys and space work too.` : firstNote;
            canvas.style.cursor = '';
            canvas.tabIndex = on ? 0 : -1;
            canvas.setAttribute('role', on ? 'application' : 'img');
            canvas.setAttribute('aria-label', on ? `The robot arm, driven by you. ${KEYS}` : label);
            had = held;
            follow();
            tell('');
            if (quiet) return;
            heard.textContent = on ? `You are driving. ${KEYS}` : 'The arm tidies up and works by itself again.';
            if (on) {
                canvas.focus({ preventScroll: true });
                showStage();
            }
        }
        driveBtn.addEventListener('click', () => setDriving(!driving));
        function aimAt(at) {
            // at a thing, or at the bench under the pointer
            const id = held ? '' : thingAt(at, frame.unit * 0.4);
            aim = reachable(id ? spotOf(things[id].m) : ground(at));
            if (calm) skip(0.8);
        }
        canvas.addEventListener('pointerdown', event => {
            if (!driving || event.button || event.isPrimary === false) return;
            pressing = spotAt(event);
            canvas.setPointerCapture?.(event.pointerId);
            aimAt(pressing);
        });
        canvas.addEventListener('pointerup', event => {
            if (!pressing || event.isPrimary === false) return;
            aimAt(spotAt(event));
            squeeze = pressing.moved ? 'soon' : 'there';
            pressing = null;
            if (calm) skip(2.6);
        });
        canvas.addEventListener('pointercancel', event => { if (event.isPrimary !== false) pressing = null; });
        const WAYS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
        const push = far => {
            let x = 0, z = 0;
            keys.forEach(key => { x += WAYS[key][0]; z += WAYS[key][1]; });
            const k = far / (hypot(x, z) || 1);
            aim = reachable({ x: aim.x + x * k, z: aim.z + z * k });
        };
        function steerByKeys(dt) {
            if (keys.size) push(2.3 * dt);
        }
        canvas.addEventListener('keydown', event => {
            if (!driving || event.ctrlKey || event.metaKey || event.altKey) return;
            if (WAYS[event.key]) {
                keys.add(event.key);
                if (calm) {
                    push(0.2);
                    skip(0.5);
                }
            } else if (event.key === ' ' || event.key === 'Enter') {
                if (!event.repeat) squeeze = 'now';
                if (calm) skip(2.6);
            } else if (event.key === 'Escape') {
                setDriving(false);
                driveBtn.focus({ preventScroll: true });
            } else return;
            event.preventDefault();
        });
        canvas.addEventListener('keyup', event => {
            if (!keys.delete(event.key) || !driving || held) return;
            const t = under(reachable(aim));
            if (t) heard.textContent = `Above: ${cards[t.id].button.textContent}.`;
        });
        canvas.addEventListener('blur', () => keys.clear());

        // ---- the page around it ----
        // one part of the room in each frame, so that scrolling stays smooth
        let waiting = 0;
        function ahead() {
            if (waiting) return;
            waiting = requestAnimationFrame(() => {
                waiting = 0;
                if (ready || !measure()) return;
                if (rooms[isDark() ? 'night' : 'day']?.picture) start();
                else {
                    paintAhead(isDark());
                    ahead();
                }
            });
        }
        // the other room: at once if someone is looking, otherwise also part by part
        let dark = isDark();
        function reroom() {
            if (runner.visible || paintAhead(isDark())) paint();
            else requestAnimationFrame(reroom);
        }
        new MutationObserver(() => {
            if (isDark() === dark) return;
            dark = isDark();
            if (ready) reroom();
        }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
        const remeasure = () => {
            sizeIcons();
            if (!ready) ahead();
            else if (measure()) paint();
        };
        if ('ResizeObserver' in window) new ResizeObserver(remeasure).observe(canvas.parentElement);
        addEventListener('resize', remeasure);
        if ('IntersectionObserver' in window) {
            // nobody drives a bench that is out of sight, and the page has to scroll again
            new IntersectionObserver(entries => {
                if (driving && !entries[entries.length - 1].isIntersecting) setDriving(false, true);
            }).observe(stage);
        }
        ahead();
        return pickOne;
    }
})();
