// The robot arm: a six-joint arm in pixel-art 3D (pixel3d.js), its inverse kinematics, and
// smooth moves between poses. It is an original drawing, not a model of any product.
// arm.js uses it to fetch hobbies.
(() => {
    const P3 = window.Pixel3D;
    if (!P3) return;
    const { M, shapes, RAMPS } = P3;
    const { box, turned, cylinder, plate, capsule, baked, join } = shapes;
    const { clamp } = window.PixelKit.art;
    const { PI, hypot, atan2, acos, asin, cos, sin } = Math;

    // ---------------- sizes, in scene units ----------------
    const SHOULDER = 0.9;   // height of the shoulder axis
    const UPPER = 1.7;      // shoulder to elbow
    const FORE = 1.5;       // elbow to wrist
    const WRIST = 0.25;     // wrist pitch to wrist yaw
    const TOOL = 0.62;      // wrist yaw to the point between the fingertips
    const REACH = UPPER + FORE + WRIST + TOOL;
    const LIMITS = { yaw: [-3.6, 3.6], shoulder: [-0.35, 3], elbow: [-2.75, -0.12], pitch: [-2.5, 2.5], side: [-1.4, 1.4], roll: [-3.2, 3.2] };
    const wrap = a => atan2(sin(a), cos(a));

    // ---------------- inverse kinematics ----------------
    // p: where the fingertips should be, d: the way the gripper points (a unit vector),
    // j: the way the fingers open (or null to keep them level). `last` keeps the answer continuous.
    function solve(p, d, j, last = { yaw: 0, roll: 0 }) {
        let yaw = last.yaw;
        let pitch = 0;
        let w = { x: p.x - d.x * (TOOL + WRIST), y: p.y - d.y * (TOOL + WRIST), z: p.z - d.z * (TOOL + WRIST) };
        for (let i = 0; i < 4; i += 1) {
            if (hypot(w.x, w.z) > 0.12) yaw = atan2(-w.z, w.x);
            const c = cos(yaw), s = sin(yaw);
            pitch = atan2(d.y, d.x * c - d.z * s);
            const e = cos(pitch);
            w = { x: p.x - d.x * TOOL - WRIST * e * c, y: p.y - d.y * TOOL - WRIST * sin(pitch), z: p.z - d.z * TOOL + WRIST * e * s };
        }
        yaw = last.yaw + wrap(yaw - last.yaw);
        if (yaw > LIMITS.yaw[1]) yaw -= PI * 2;
        if (yaw < LIMITS.yaw[0]) yaw += PI * 2;

        const c = cos(yaw), s = sin(yaw);
        const forward = w.x * c - w.z * s;
        const up = w.y - SHOULDER;
        const wanted = hypot(forward, up);
        const reach = clamp(wanted, 0.72, (UPPER + FORE) * 0.997);
        const inner = acos(clamp((UPPER * UPPER + reach * reach - FORE * FORE) / (2 * UPPER * reach), -1, 1));
        const bend = acos(clamp((UPPER * UPPER + FORE * FORE - reach * reach) / (2 * UPPER * FORE), -1, 1));
        const shoulder = clamp(atan2(up, forward) + inner, ...LIMITS.shoulder);
        const elbow = clamp(bend - PI, ...LIMITS.elbow);
        const side = clamp(-asin(clamp(d.x * s + d.z * c, -1, 1)), ...LIMITS.side);
        const wrist = clamp(wrap(pitch - shoulder - elbow), ...LIMITS.pitch);

        let roll = 0;
        if (j) {
            const y = { x: -sin(pitch) * c, y: cos(pitch), z: sin(pitch) * s };
            const zx = sin(side) * cos(pitch), zy = sin(side) * sin(pitch), zz = cos(side);
            const z = { x: zx * c + zz * s, y: zy, z: -zx * s + zz * c };
            roll = atan2(-(j.x * y.x + j.y * y.y + j.z * y.z), j.x * z.x + j.y * z.y + j.z * z.z);
            // the fingers are symmetric, so take the half turn nearest to where the wrist is
            while (roll - last.roll > PI / 2) roll -= PI;
            while (roll - last.roll < -PI / 2) roll += PI;
            roll = clamp(roll, ...LIMITS.roll);
        }
        return { yaw, shoulder, elbow, pitch: wrist, side, roll, reachable: Math.abs(wanted - reach) < 0.02 };
    }

    // ---------------- the parts ----------------
    const ring = (r, h, x, y, z, seg = 16) => baked(cylinder(r, h, seg), M.mul(M.move(x, y, z), M.rx(PI / 2)));   // an axle along z
    // jaw: how far each finger may go out from the middle; a wider jaw gets a wider palm
    function build(colors = {}, { jaw = 0.22 } = {}) {
        const paint = colors.paint || RAMPS.red;
        const shell = colors.shell || RAMPS.white;
        const dark = colors.dark || RAMPS.dark;
        const pad = colors.pad || RAMPS.yellow;
        const cheek = [[-0.29, 0.5], [0.29, 0.5], [0.29, SHOULDER], [0.2, SHOULDER + 0.21], [0, SHOULDER + 0.29], [-0.2, SHOULDER + 0.21], [-0.29, SHOULDER]];
        const blade = [[0.36, 0.012], [0.665, 0.012], [0.665, 0.05], [0.44, 0.13], [0.36, 0.13]];
        const finger = sign => baked(plate(sign > 0 ? blade : blade.map(([x, y]) => [x, -y]).reverse(), 0.15), M.rx(PI / 2));
        return {
            base: [
                { shape: turned([[0, 0], [0.62, 0], [0.62, 0.1], [0.5, 0.14], [0, 0.14]], 24), ramp: dark },
                { shape: turned([[0, 0.12], [0.46, 0.12], [0.37, 0.42], [0, 0.42]], 24), ramp: shell }
            ],
            yaw: [
                { shape: turned([[0, 0.4], [0.39, 0.4], [0.39, 0.56], [0, 0.56]], 22), ramp: dark },
                { shape: join(plate(cheek, 0.12, 0.23), plate(cheek, 0.12, -0.23)), ramp: shell },
                { shape: ring(0.17, 0.62, 0, SHOULDER, 0), ramp: dark }
            ],
            upper: [
                { shape: plate(capsule(UPPER, 0.28, 0.22, 9), 0.28), ramp: paint },
                { shape: join(plate(capsule(0.8, 0.07, 0.07, 4).map(([x, y]) => [x + 0.45, y]), 0.31)), ramp: dark }
            ],
            fore: [
                { shape: join(plate(capsule(FORE, 0.215, 0.145, 8), 0.08, 0.19), plate(capsule(FORE, 0.215, 0.145, 8), 0.08, -0.19)), ramp: shell },
                { shape: join(box(1, 0.2, 0.28, 0.76, 0, 0), ring(0.12, 0.5, 0, 0, 0), ring(0.09, 0.48, FORE, 0, 0)), ramp: dark }
            ],
            pitch: [{ shape: join(box(0.26, 0.17, 0.22, 0.12, 0, 0), baked(cylinder(0.12, 0.3, 14), M.move(WRIST, 0, 0))), ramp: shell }],
            side: [
                { shape: baked(cylinder(0.12, 0.09, 14), M.mul(M.move(0.18, 0, 0), M.rz(PI / 2))), ramp: paint },
                { shape: baked(cylinder(0.09, 0.2, 12), M.mul(M.move(0.08, 0, 0), M.rz(PI / 2))), ramp: dark }
            ],
            roll: [{ shape: box(0.13, 0.17, Math.max(0.5, jaw * 2 + 0.06), 0.32, 0, 0), ramp: dark }],
            fingers: [1, -1].map(sign => [
                { shape: finger(sign), ramp: shell },
                { shape: box(0.16, 0.13, 0.03, 0.57, 0, sign * 0.012), ramp: pad }
            ])
        };
    }

    // ---------------- an arm that moves ----------------
    // const arm = PixelArm.create({ rest: pose }); arm.moveTo(target, seconds) queues a move; arm.step(dt) runs it.
    // A target is { p, d, j, grip }: see solve(). `grip` is the distance from the middle to each finger.
    const DOWN = { x: 0, y: -1, z: 0 };
    const KEYS = ['yaw', 'shoulder', 'elbow', 'pitch', 'side', 'roll'];
    // speeds up, cruises, slows down, like a real controller's trapezoid
    const ease = t => { const a = 0.32; if (t <= 0) return 0; if (t >= 1) return 1; const v = 1 / (1 - a); return t < a ? (v * t * t) / (2 * a) : t > 1 - a ? 1 - (v * (1 - t) * (1 - t)) / (2 * a) : v * (t - a / 2); };

    function create({ colors, at = { x: 0, y: 0, z: 0 }, rest, jaw } = {}) {
        const parts = build(colors, { jaw });
        const home = { p: { x: 0.35, y: 2.5, z: 1.5 }, d: { x: 0.12, y: -0.6, z: 0.79 }, j: { x: 1, y: 0, z: 0 }, grip: 0.16, ...rest };
        const local = p => ({ x: p.x - at.x, y: p.y - at.y, z: p.z - at.z });
        const norm = d => { const l = hypot(d.x, d.y, d.z) || 1; return { x: d.x / l, y: d.y / l, z: d.z / l }; };
        const state = { pose: null, grip: home.grip, p: home.p, d: norm(home.d), j: home.j };
        state.pose = solve(local(home.p), state.d, home.j, { yaw: -PI / 2, roll: 0 });
        let queue = [];
        let job = null;

        // the fingertips follow a line (lifted in the middle by `arc`); the joints follow the fingertips
        function moveTo(target, seconds = 0.6, { arc = 0, then } = {}) { queue.push({ target, seconds: Math.max(0.001, seconds), arc, then }); return api; }
        function wait(seconds, then) { return moveTo({}, seconds, { then }); }
        function call(fn) { queue.push({ target: {}, seconds: 0.001, arc: 0, then: fn }); return api; }
        function clear() { queue = []; job = null; return api; }

        // around the base rather than through it: angles and distance change, not x and z
        const polar = p => { const q = local(p); return { a: atan2(-q.z, q.x), r: hypot(q.x, q.z), y: p.y }; };
        function between(a, b, t, arc) {
            const u = polar(a), w = polar(b);
            let turn = w.a - u.a;
            // stay on the visitor's side: never swing around the back
            const back = PI / 2;
            const norm2 = v => { let k = v; while (k > back) k -= PI * 2; while (k < back - PI * 2) k += PI * 2; return k; };
            turn = norm2(w.a) - norm2(u.a);
            const an = norm2(u.a) + turn * t;
            const r = u.r + (w.r - u.r) * t;
            return { x: at.x + cos(an) * r, y: u.y + (w.y - u.y) * t + sin(PI * t) * arc, z: at.z - sin(an) * r };
        }

        function step(dt) {
            let left = dt;
            for (let guard = 0; left > 0 && guard < 20; guard += 1) {
                if (!job) {
                    const next = queue.shift();
                    if (!next) break;
                    const t = next.target;
                    job = { ...next, from: { p: state.p, d: state.d, j: state.j, grip: state.grip }, to: { p: t.p || state.p, d: t.d ? norm(t.d) : state.d, j: t.j || state.j, grip: t.grip ?? state.grip }, time: 0 };
                }
                const use = Math.min(left, job.seconds - job.time);
                job.time += use;
                left -= use;
                const k = ease(job.time / job.seconds);
                const { from, to } = job;
                const mix = (a, b) => norm({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k });
                state.p = from.p === to.p ? to.p : between(from.p, to.p, k, job.arc);
                state.d = from.d === to.d ? to.d : mix(from.d, to.d);
                state.j = from.j === to.j ? to.j : mix(from.j, to.j);
                state.grip = from.grip + (to.grip - from.grip) * k;
                state.pose = solve(local(state.p), state.d, state.j, state.pose);
                if (job.time >= job.seconds - 1e-6) {
                    const done = job.then;
                    state.p = to.p; state.d = to.d; state.j = to.j; state.grip = to.grip;
                    job = null;
                    done?.();
                } else break;
            }
            return api;
        }

        // put it somewhere at once (dragging, reduced motion)
        function jump(target) {
            if (target.p) state.p = target.p;
            if (target.d) state.d = norm(target.d);
            if (target.j) state.j = target.j;
            if (target.grip !== undefined) state.grip = target.grip;
            state.pose = solve(local(state.p), state.d, state.j, state.pose);
            return api;
        }

        // matrices from the base to the point between the fingertips
        function frames() {
            const q = state.pose;
            const base = M.move(at.x, at.y, at.z);
            const yaw = M.mul(base, M.ry(q.yaw));
            const upper = M.mul(yaw, M.move(0, SHOULDER, 0), M.rz(q.shoulder));
            const fore = M.mul(upper, M.move(UPPER, 0, 0), M.rz(q.elbow));
            const pitch = M.mul(fore, M.move(FORE, 0, 0), M.rz(q.pitch));
            const side = M.mul(pitch, M.move(WRIST, 0, 0), M.ry(q.side));
            const roll = M.mul(side, M.rx(q.roll));
            return { base, yaw, upper, fore, pitch, side, roll, tool: M.mul(roll, M.move(TOOL, 0, 0)) };
        }

        // the foot never moves; it can be drawn by itself, and left out here
        function drawFoot(view) { parts.base.forEach(piece => view.draw(piece, M.move(at.x, at.y, at.z))); }
        function draw(view, { foot = true } = {}) {
            const f = frames();
            if (foot) drawFoot(view);
            ['yaw', 'upper', 'fore', 'pitch', 'side', 'roll'].forEach(name => parts[name].forEach(piece => view.draw(piece, f[name])));
            parts.fingers.forEach((list, i) => {
                const m = M.mul(f.roll, M.move(0, 0, i ? -state.grip : state.grip));
                list.forEach(piece => view.draw(piece, m));
            });
            return f;
        }

        const api = {
            moveTo, wait, call, clear, step, jump, draw, drawFoot, frames, state, home, at,
            get busy() { return Boolean(job || queue.length); },
            // joint angles in whole degrees, for a readout
            get degrees() { return KEYS.map(k => Math.round((state.pose[k] * 180) / PI)); }
        };
        return api;
    }

    window.PixelArm = { create, solve, build, DOWN, REACH, SHOULDER, UPPER, FORE, WRIST, TOOL };
})();
