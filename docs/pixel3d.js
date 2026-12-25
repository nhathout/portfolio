// A tiny 3D renderer that draws pixel art: flat colour ramps, a little dither, dark outlines
// and shadows on the floor, straight into a small bitmap. No WebGL, so it looks the same
// everywhere. Used by the robot arm (pixel-arm.js) and the things it handles.
//
// Axes: x to the right, y up, z toward the visitor. The camera is orthographic and looks down
// by `pitch`. Everything has a material: a ramp of colours from dark to light.
(() => {
    const kit = window.PixelKit;
    if (!kit?.art) return;
    const { u32, clamp } = kit.art;
    const { sin, cos, PI, hypot, floor, ceil, min, max, round } = Math;

    // ---------------- 3x4 matrices, row by row ----------------
    const M = {
        id: () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0],
        move: (x, y, z) => [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z],
        scale: (x, y = x, z = x) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0],
        rx: a => { const c = cos(a), s = sin(a); return [1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0]; },
        ry: a => { const c = cos(a), s = sin(a); return [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0]; },
        rz: a => { const c = cos(a), s = sin(a); return [c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0]; },
        mul(...list) {
            return list.reduce((a, b) => {
                const r = new Array(12);
                for (let i = 0; i < 12; i += 4) {
                    for (let j = 0; j < 4; j += 1) {
                        r[i + j] = a[i] * b[j] + a[i + 1] * b[4 + j] + a[i + 2] * b[8 + j] + (j === 3 ? a[i + 3] : 0);
                    }
                }
                return r;
            });
        },
        at: (m, x, y, z) => ({
            x: m[0] * x + m[1] * y + m[2] * z + m[3],
            y: m[4] * x + m[5] * y + m[6] * z + m[7],
            z: m[8] * x + m[9] * y + m[10] * z + m[11]
        }),
        // the way back, for turns and moves (not for scales)
        inv: m => [
            m[0], m[4], m[8], -(m[0] * m[3] + m[4] * m[7] + m[8] * m[11]),
            m[1], m[5], m[9], -(m[1] * m[3] + m[5] * m[7] + m[9] * m[11]),
            m[2], m[6], m[10], -(m[2] * m[3] + m[6] * m[7] + m[10] * m[11])
        ]
    };

    // ---------------- shapes ----------------
    // A shape is { p: [x, y, z, ...], n: [x, y, z, ...], t: [a, b, c, ...] }; each corner has its own normal.
    const shape = () => ({ p: [], n: [], t: [] });
    const vert = (s, x, y, z, nx, ny, nz) => { s.p.push(x, y, z); s.n.push(nx, ny, nz); return s.p.length / 3 - 1; };

    // a flat polygon given counter-clockwise as seen from outside
    function face(s, points) {
        const [a, b, c] = points;
        const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
        const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
        const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        const l = hypot(...n) || 1;
        const first = points.map(q => vert(s, ...q, n[0] / l, n[1] / l, n[2] / l))[0];
        for (let i = 1; i < points.length - 1; i += 1) s.t.push(first, first + i, first + i + 1);
        return s;
    }

    function box(w, h, d, x = 0, y = 0, z = 0) {
        const s = shape();
        const X = [x - w / 2, x + w / 2], Y = [y - h / 2, y + h / 2], Z = [z - d / 2, z + d / 2];
        face(s, [[X[0], Y[0], Z[1]], [X[1], Y[0], Z[1]], [X[1], Y[1], Z[1]], [X[0], Y[1], Z[1]]]);
        face(s, [[X[1], Y[0], Z[0]], [X[0], Y[0], Z[0]], [X[0], Y[1], Z[0]], [X[1], Y[1], Z[0]]]);
        face(s, [[X[1], Y[0], Z[1]], [X[1], Y[0], Z[0]], [X[1], Y[1], Z[0]], [X[1], Y[1], Z[1]]]);
        face(s, [[X[0], Y[0], Z[0]], [X[0], Y[0], Z[1]], [X[0], Y[1], Z[1]], [X[0], Y[1], Z[0]]]);
        face(s, [[X[0], Y[1], Z[1]], [X[1], Y[1], Z[1]], [X[1], Y[1], Z[0]], [X[0], Y[1], Z[0]]]);
        face(s, [[X[0], Y[0], Z[0]], [X[1], Y[0], Z[0]], [X[1], Y[0], Z[1]], [X[0], Y[0], Z[1]]]);
        return s;
    }

    // turned around the y axis: profile is [[radius, y], ...] from bottom to top
    function turned(profile, seg = 20) {
        const s = shape();
        for (let k = 0; k < profile.length - 1; k += 1) {
            const [r1, y1] = profile[k];
            const [r2, y2] = profile[k + 1];
            const l = hypot(r1 - r2, y2 - y1) || 1;
            const ny = (r1 - r2) / l;
            const nr = (y2 - y1) / l;
            const ring = [];
            for (let i = 0; i <= seg; i += 1) {
                const a = (i / seg) * PI * 2;
                const c = cos(a), d = -sin(a);
                ring.push([vert(s, c * r1, y1, d * r1, c * nr, ny, d * nr), vert(s, c * r2, y2, d * r2, c * nr, ny, d * nr)]);
            }
            for (let i = 0; i < seg; i += 1) {
                const [a, b] = ring[i];
                const [c, d] = ring[i + 1];
                if (r1) s.t.push(a, c, b);
                if (r2) s.t.push(b, c, d);
            }
        }
        return s;
    }
    const cylinder = (r, h, seg = 20, top = r) => turned([[0, -h / 2], [r, -h / 2], [top, h / 2], [0, h / 2]], seg);

    function sphere(r, seg = 20, rings = 12) {
        const s = shape();
        for (let j = 0; j <= rings; j += 1) {
            const b = (j / rings) * PI - PI / 2;
            for (let i = 0; i <= seg; i += 1) {
                const a = (i / seg) * PI * 2;
                const n = [cos(a) * cos(b), sin(b), -sin(a) * cos(b)];
                vert(s, n[0] * r, n[1] * r, n[2] * r, ...n);
            }
        }
        const row = seg + 1;
        for (let j = 0; j < rings; j += 1) {
            for (let i = 0; i < seg; i += 1) {
                const a = j * row + i;
                s.t.push(a, a + 1, a + row, a + row, a + 1, a + row + 1);
            }
        }
        return s;
    }

    // an outline in the x-y plane (counter-clockwise) with thickness along z; it may be concave
    function plate(outline, depth, z = 0) {
        const s = shape();
        const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
        const left = outline.map((_, i) => i);
        const tris = [];
        for (let guard = 0; left.length > 3 && guard < 2000; guard += 1) {
            const ear = left.findIndex((_, i) => {
                const [a, b, c] = [left[(i + left.length - 1) % left.length], left[i], left[(i + 1) % left.length]].map(k => outline[k]);
                if (cross(a, b, c) <= 1e-9) return false;
                return !left.some(k => {
                    const p = outline[k];
                    return p !== a && p !== b && p !== c && cross(a, b, p) >= 0 && cross(b, c, p) >= 0 && cross(c, a, p) >= 0;
                });
            });
            if (ear < 0) break;
            tris.push([left[(ear + left.length - 1) % left.length], left[ear], left[(ear + 1) % left.length]]);
            left.splice(ear, 1);
        }
        tris.push(left.slice(0, 3));
        [[z + depth / 2, 1], [z - depth / 2, -1]].forEach(([at, dir]) => {
            const first = s.p.length / 3;
            outline.forEach(([x, y]) => vert(s, x, y, at, 0, 0, dir));
            tris.forEach(([a, b, c]) => (dir > 0 ? s.t.push(first + a, first + b, first + c) : s.t.push(first + a, first + c, first + b)));
        });
        outline.forEach((a, i) => {
            const b = outline[(i + 1) % outline.length];
            face(s, [[a[0], a[1], z + depth / 2], [a[0], a[1], z - depth / 2], [b[0], b[1], z - depth / 2], [b[0], b[1], z + depth / 2]]);
        });
        return s;
    }

    // the outline around two circles of different size, for the arm's links
    function capsule(length, r1, r2, steps = 8) {
        const a = Math.acos(clamp((r1 - r2) / length, -1, 1));
        const points = [];
        for (let i = 0; i <= steps; i += 1) {
            const t = a + ((PI * 2 - a * 2) * i) / steps;
            points.push([cos(t) * r1, sin(t) * r1]);
        }
        for (let i = 0; i <= steps; i += 1) {
            const t = -a + (a * 2 * i) / steps;
            points.push([length + cos(t) * r2, sin(t) * r2]);
        }
        return points;
    }

    // a shape moved for good, and several shapes as one
    function baked(s, m) {
        const out = { p: [], n: [], t: s.t.slice() };
        for (let i = 0; i < s.p.length; i += 3) {
            const p = M.at(m, s.p[i], s.p[i + 1], s.p[i + 2]);
            const x = s.n[i], y = s.n[i + 1], z = s.n[i + 2];
            const n = [m[0] * x + m[1] * y + m[2] * z, m[4] * x + m[5] * y + m[6] * z, m[8] * x + m[9] * y + m[10] * z];
            const l = hypot(...n) || 1;
            out.p.push(p.x, p.y, p.z);
            out.n.push(n[0] / l, n[1] / l, n[2] / l);
        }
        return out;
    }
    function join(...list) {
        const out = shape();
        list.forEach(s => {
            const first = out.p.length / 3;
            out.p.push(...s.p);
            out.n.push(...s.n);
            s.t.forEach(i => out.t.push(first + i));
        });
        return out;
    }

    // ---------------- colours ----------------
    // dark to light; the first tone is also used for creases
    const ramp = (...colors) => colors.map(c => u32(kit.PALETTE[c] || c));
    const RAMPS = {
        red: ramp('p', 'r', 'R', 'o', 'y'),
        white: ramp('D', 'G', 'L', '#d3dde6', 'w'),
        dark: ramp('k', '#262b44', 'D', '#465674', 'G'),
        steel: ramp('D', 'G', '#7690a6', 'L', '#dbe6ee'),
        blue: ramp('n', 'b', '#3e82e0', 's', 'c'),
        green: ramp('t', '#2c9468', 'g', '#74d36a', 'l'),
        yellow: ramp('M', 'm', '#e59a4f', 'y', '#fff0c4'),
        orange: ramp('M', 'r', 'o', '#f8a466', 'y'),
        wood: ramp('M', '#935636', 'm', 'z', 'e'),
        purple: ramp('k', 'p', '#8a3f8f', '#b566c0', '#e3b6ea'),
        black: ramp('k', 'k', '#262b44', 'D', 'G')
    };

    // ---------------- the picture ----------------
    const HOLE = [];    // what a tex answers for a pixel that should stay empty
    const BAY = kit.art.BAYER.map(n => n / 15 - 0.5);
    const inks = {};
    const ink = color => (typeof color === 'number' ? color : (inks[color] ??= u32(kit.PALETTE[color] || color)));

    // the lists of a shape as plain numbers, made when it is first drawn
    const made = new WeakMap();
    function steady(s) {
        if (!made.has(s)) made.set(s, { p: Float64Array.from(s.p), n: Float64Array.from(s.n), t: Uint16Array.from(s.t) });
        return made.get(s);
    }

    // view({ w, h, unit, cx, cy, pitch, yaw }): w x h art pixels, `unit` art pixels per scene unit,
    // (cx, cy) is where the scene's origin lands. The bitmap is `canvas`; draw it over your background.
    // sun: where shadows come from, if not from the light; floor: [first, last] row that shadows may touch.
    // closed: every shape has a back as well as a front, so the lit half of its sides is enough for the shadow.
    function view(options) {
        const v = { pitch: 0.46, yaw: 0, light: [-0.42, 0.78, 0.46], sun: null, floor: null, closed: false, ambient: 0.16, dither: 0.42, outline: u32(kit.PALETTE.k), shadow: 0x4d2c1c1a, ...options };
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        let W = 0, H = 0, img, out, depth, tone, ids, shade;
        let parts = 0;
        let cp, sp, cw, sw;
        let L, U;
        let x0, x1, y0, y1;                         // the part of the picture that has something on it
        const edges = new Uint32Array(2048);        // the outline colour of each part, 0 for none
        let under = null;                           // the layer this picture is drawn on, see keep()
        let old = null;                             // the part of the picture that differs from that layer

        function size(w, h) {
            W = w;
            H = h;
            canvas.width = w;
            canvas.height = h;
            img = ctx.createImageData(w, h);
            out = new Uint32Array(img.data.buffer);
            depth = new Float32Array(w * h);
            tone = new Uint32Array(w * h);
            ids = new Uint16Array(w * h);
            shade = new Uint8Array(w * h);
            under = old = null;
        }
        size(v.w, v.h);

        // scene to screen: sx, sy in art pixels, bigger d is nearer to the visitor
        function project(x, y, z) {
            const X = x * cw + z * sw;
            const Z = -x * sw + z * cw;
            return { x: v.cx + X * v.unit, y: v.cy - (y * cp - Z * sp) * v.unit, d: (y * sp + Z * cp) * v.unit };
        }
        // screen to the plane at height y, for pointers
        function unproject(sx, sy, y = 0) {
            const X = (sx - v.cx) / v.unit;
            const Z = (y * cp - (v.cy - sy) / v.unit) / sp;
            return { x: X * cw - Z * sw, y, z: X * sw + Z * cw };
        }

        const aim = () => {
            cp = cos(v.pitch);
            sp = sin(v.pitch);
            cw = cos(v.yaw);
            sw = sin(v.yaw);
        };
        aim();

        function ready() {
            aim();
            const unit = d => { const l = hypot(...d); return d.map(n => n / l); };
            L = unit(v.light);
            U = v.sun ? unit(v.sun) : L;
            x0 = W; x1 = -1; y0 = H; y1 = -1;
        }
        function begin() {
            ready();
            depth.fill(-1e9);
            ids.fill(0);
            shade.fill(0);
            parts = 0;
            under = old = null;
        }

        // What stands still has to be drawn only once: begin(), draw it, and keep() answers a layer.
        // again(layer) then starts a picture with that layer in place, and end() works out only the part
        // where something was added. `reuse`: a layer that is no longer needed, for its memory.
        const planes = () => [depth, tone, ids, shade, out];
        function keep(reuse = null) {
            end();
            const layer = reuse?.of === depth ? reuse : { of: depth, copies: planes().map(plane => plane.slice()), edges: edges.slice() };
            if (layer === reuse) planes().forEach((plane, i) => layer.copies[i].set(plane));
            layer.edges.set(edges);
            layer.parts = parts;
            if (under === layer) under = null;
            return layer;
        }
        function again(layer) {
            ready();
            if (layer.of !== depth) throw new Error('This layer has another size.');
            if (under !== layer) {
                planes().forEach((plane, i) => plane.set(layer.copies[i]));
                under = layer;
                old = [0, H - 1, 0, W - 1];
            } else if (old) {
                const a = old[0] * W, b = (old[1] + 1) * W;
                planes().forEach((plane, i) => plane.set(layer.copies[i].subarray(a, b), a));
            }
            edges.set(layer.edges);
            parts = layer.parts;
        }

        function newPart(part, outline) {
            const id = part ? part + 1000 : (parts += 1);
            if (id < 2048) edges[id] = outline === false ? 0 : outline === undefined ? v.outline : ink(outline);
            return id;
        }

        // piece: { shape, ramp, tex?, glow? }. tex(x, y, z) -> a ramp, asked for every pixel with the point on the shape.
        // Pieces drawn with the same `part` number share one outline.
        // outline: another colour, or false for none; clip: hide what is under the floor.
        let S = new Float64Array(4096);
        let F = new Float64Array(2048);
        function draw(piece, m, { shadow = true, part = 0, outline, clip = false } = {}) {
            hold(m);
            fill(steady(piece.shape), piece.ramp, piece.tex || null, !!piece.glow, newPart(part, outline), !!shadow, !!clip);
        }
        // The part that does the work always gets the same kinds of lists. Otherwise the browser throws its
        // fast version of it away whenever a new kind turns up, and the picture stutters.
        // So do whole numbers: ceil() turns -0.3 into a zero with a minus, which is not one of them.
        const above = n => (n > -1 && n <= 0 ? 0 : ceil(n));
        const m = new Float64Array(12);
        function hold(turn) { for (let i = 0; i < 12; i += 1) m[i] = turn[i]; }
        function fill({ p, n, t }, ramp5, tex, glow, id, shadow, clip) {
            const count = p.length / 3;
            const top = ramp5.length - 1;
            const { cx, cy, unit, ambient } = v;
            if (S.length < count * 4) S = new Float64Array(count * 6);
            if (F.length < count * 2) F = new Float64Array(count * 3);
            const s = S;
            const fx = U[0] / U[1], fz = U[2] / U[1];
            let deep = true, dips = false;
            for (let i = 0, j = 0, k = 0; i < count; i += 1, j += 3, k += 4) {
                const a = p[j], b = p[j + 1], c = p[j + 2];
                const x = m[0] * a + m[1] * b + m[2] * c + m[3];
                const y = m[4] * a + m[5] * b + m[6] * c + m[7];
                const z = m[8] * a + m[9] * b + m[10] * c + m[11];
                const Z = -x * sw + z * cw;
                s[k] = cx + (x * cw + z * sw) * unit;
                s[k + 1] = cy - (y * cp - Z * sp) * unit;
                s[k + 2] = (y * sp + Z * cp) * unit;
                if (glow) s[k + 3] = 1;
                else {
                    const e = n[j], f = n[j + 1], g = n[j + 2];
                    const ny = m[4] * e + m[5] * f + m[6] * g;
                    const lit = (m[0] * e + m[1] * f + m[2] * g) * L[0] + ny * L[1] + (m[8] * e + m[9] * f + m[10] * g) * L[2];
                    s[k + 3] = clamp(ambient + max(0, lit) * (1 - ambient) + ny * 0.06, 0, 1);
                }
                if (shadow) {
                    // where the light through this corner meets the floor
                    const up = max(0, y);
                    if (y > 0) deep = false;
                    else if (y < 0) dips = true;
                    const X = x - fx * up, Q = z - fz * up;
                    F[i * 2] = cx + (X * cw + Q * sw) * unit;
                    F[i * 2 + 1] = cy + (-X * sw + Q * cw) * sp * unit;
                }
            }
            if (shadow && !(clip && deep)) cast(t, v.closed && !dips);
            const slope = cp / sp;
            for (let k = 0; k < t.length; k += 3) {
                const ia = t[k] * 4, ib = t[k + 1] * 4, ic = t[k + 2] * 4;
                const ax = s[ia], ay = s[ia + 1], bx = s[ib], by = s[ib + 1], qx = s[ic], qy = s[ic + 1];
                const area = (bx - ax) * (qy - ay) - (by - ay) * (qx - ax);
                if (!(area < -1e-6)) continue;   // turned away from the visitor
                const left = max(0, floor(min(ax, bx, qx)));
                const right = min(W - 1, above(max(ax, bx, qx)));
                const high = max(0, floor(min(ay, by, qy)));
                const low = min(H - 1, above(max(ay, by, qy)));
                if (left > right || high > low) continue;
                const inv = 1 / area;
                // a flat side stays one clean colour; only curved ones get the dither
                const la = s[ia + 3], lb = s[ib + 3], lc = s[ic + 3];
                const rough = Math.abs(la - lb) + Math.abs(lb - lc) > 0.002 ? v.dither : 0;
                const da = s[ia + 2], db = s[ib + 2], dc = s[ic + 2];
                const ua = (by - qy) * inv, ub = (qy - ay) * inv, uc = -ua - ub;     // change per pixel to the right
                const dd = ua * da + ub * db + uc * dc;
                const dl = (ua * la + ub * lb + uc * lc) * top;
                const flat = rough ? 0 : clamp(round(la * top), 0, top);
                const px = left + 0.5;
                for (let y = high; y <= low; y += 1) {
                    const py = y + 0.5;
                    const wa = ((bx - px) * (qy - py) - (by - py) * (qx - px)) * inv;
                    const wb = ((qx - px) * (ay - py) - (qy - py) * (ax - px)) * inv;
                    const wc = 1 - wa - wb;
                    // the stretch of this row that is inside
                    let from = 0, to = right - left;
                    if (ua !== 0) {
                        const k = (-1e-4 - wa) / ua;
                        if (ua > 0 ? k > to : k < from) continue;
                        if (ua > 0) from = max(from, ceil(k)); else to = min(to, floor(k));
                    } else if (wa < -1e-4) continue;
                    if (ub !== 0) {
                        const k = (-1e-4 - wb) / ub;
                        if (ub > 0 ? k > to : k < from) continue;
                        if (ub > 0) from = max(from, ceil(k)); else to = min(to, floor(k));
                    } else if (wb < -1e-4) continue;
                    if (uc !== 0) {
                        const k = (-1e-4 - wc) / uc;
                        if (uc > 0 ? k > to : k < from) continue;
                        if (uc > 0) from = max(from, ceil(k)); else to = min(to, floor(k));
                    } else if (wc < -1e-4) continue;
                    if (y < y0) y0 = y;
                    if (y > y1) y1 = y;
                    if (left + from < x0) x0 = left + from;
                    if (left + to > x1) x1 = left + to;
                    const ground = clip ? (py - cy) * slope : -1e9;
                    const d0 = wa * da + wb * db + wc * dc;
                    const l0 = (wa * la + wb * lb + wc * lc) * top;
                    const bay = (y & 3) << 2;
                    for (let q = from, x = left + from, i = y * W + x; q <= to; q += 1, x += 1, i += 1) {
                        const d = d0 + q * dd;
                        if (d <= depth[i] || d < ground) continue;
                        let colors = ramp5;
                        if (tex) {
                            const ka = wa + q * ua, kb = wb + q * ub, kc = wc + q * uc;
                            const oa = t[k] * 3, ob = t[k + 1] * 3, oc = t[k + 2] * 3;
                            colors = tex(
                                ka * p[oa] + kb * p[ob] + kc * p[oc],
                                ka * p[oa + 1] + kb * p[ob + 1] + kc * p[oc + 1],
                                ka * p[oa + 2] + kb * p[ob + 2] + kc * p[oc + 2]
                            ) || ramp5;
                            if (colors === HOLE) continue;
                        }
                        depth[i] = d;
                        ids[i] = id;
                        if (rough) {
                            const step = round(l0 + q * dl + BAY[bay | (x & 3)] * rough);
                            tone[i] = colors[step < 0 ? 0 : step > top ? top : step];
                        } else tone[i] = colors[flat];
                    }
                }
            }
        }

        // the shadow on the floor (y = 0); half: leave out the sides that are turned away from the light
        function cast(t, half) {
            const [first, last] = v.floor || [0, H - 1];
            for (let k = 0; k < t.length; k += 3) {
                let ia = t[k] * 2, ib = t[k + 1] * 2;
                const ic = t[k + 2] * 2;
                const turn = (F[ib] - F[ia]) * (F[ic + 1] - F[ia + 1]) - (F[ib + 1] - F[ia + 1]) * (F[ic] - F[ia]);
                if (Math.abs(turn) < 0.05 || (half && turn < 0)) continue;
                if (turn < 0) { const i = ia; ia = ib; ib = i; }
                const ax = F[ia], ay = F[ia + 1], bx = F[ib], by = F[ib + 1], qx = F[ic], qy = F[ic + 1];
                const left = max(0, floor(min(ax, bx, qx))) + 0.5, right = min(W - 1, above(max(ax, bx, qx))) + 0.5;
                const high = max(0, first, floor(min(ay, by, qy))), low = min(H - 1, last, above(max(ay, by, qy)));
                const ea = by - ay, eb = qy - by, ec = ay - qy;
                for (let y = high; y <= low; y += 1) {
                    const py = y + 0.5;
                    // inside means to the left of all three sides
                    let from = left, to = right;
                    const ka = (bx - ax) * (py - ay) + ea * ax, kb = (qx - bx) * (py - by) + eb * bx, kc = (ax - qx) * (py - qy) + ec * qx;
                    if (ea > 0) to = min(to, ka / ea); else if (ea < 0) from = max(from, ka / ea); else if (ka < 0) continue;
                    if (eb > 0) to = min(to, kb / eb); else if (eb < 0) from = max(from, kb / eb); else if (kb < 0) continue;
                    if (ec > 0) to = min(to, kc / ec); else if (ec < 0) from = max(from, kc / ec); else if (kc < 0) continue;
                    if (from > to) continue;
                    const x = ceil(from - 0.5), z = floor(to - 0.5);
                    if (x > z) continue;
                    shade.fill(1, y * W + x, y * W + z + 1);
                    if (x < x0) x0 = x;
                    if (z > x1) x1 = z;
                    if (y < y0) y0 = y;
                    if (y > y1) y1 = y;
                }
            }
        }

        function dot(x, y, d, color, id, clip) {
            if (x < 0 || y < 0 || x >= W || y >= H) return;
            const i = y * W + x;
            if (d <= depth[i] || (clip && d < (y + 0.5 - v.cy) * cp / sp)) return;
            depth[i] = d;
            ids[i] = id;
            tone[i] = color;
            if (x < x0) x0 = x;
            if (x > x1) x1 = x;
            if (y < y0) y0 = y;
            if (y > y1) y1 = y;
        }

        // a round thing, drawn as a clean pixel disc that keeps its shape while it moves.
        // ball: { r, ramp, tex? }; m turns the pattern and says where the middle is.
        function ball({ r, ramp, tex }, turn, { shadow = true, part = 0, outline, clip = false } = {}) {
            hold(turn);
            disc(r, ramp, tex || null, newPart(part, outline), !!shadow, !!clip);
        }
        function disc(r, ramp, tex, id, shadow, clip) {
            const x = m[3], y = m[7], z = m[11];
            const p = project(x, y, z);
            const wide = max(2, round(r * 2 * v.unit)), R = wide / 2;
            const left = round(p.x - R), high = round(p.y - R);
            const top = ramp.length - 1;
            for (let row = 0; row < wide; row += 1) {
                const b = (R - row - 0.5) / R;          // up the disc, -1 to 1
                for (let col = 0; col < wide; col += 1) {
                    const a = (col + 0.5 - R) / R;
                    const rest = 1 - a * a - b * b;
                    if (rest < 0) continue;
                    const c = Math.sqrt(rest);          // towards the visitor
                    const Z = c * cp - b * sp;
                    const nx = a * cw - Z * sw, ny = b * cp + c * sp, nz = a * sw + Z * cw;
                    const lit = clamp(v.ambient + max(0, nx * L[0] + ny * L[1] + nz * L[2]) * (1 - v.ambient) + ny * 0.06, 0, 1) * top;
                    const px = left + col, py = high + row;
                    let colors = ramp;
                    // the same spot on the ball before it was turned
                    if (tex) colors = tex((m[0] * nx + m[4] * ny + m[8] * nz) * r, (m[1] * nx + m[5] * ny + m[9] * nz) * r, (m[2] * nx + m[6] * ny + m[10] * nz) * r) || ramp;
                    if (colors === HOLE) continue;
                    dot(px, py, p.d + c * r * v.unit, colors[clamp(round(lit + BAY[((py & 3) << 2) | (px & 3)] * v.dither), 0, top)], id, clip);
                }
            }
            if (!shadow || (clip && y < 0)) return;
            // a spot of the floor is in shadow if the way to the light passes through the ball
            const [first, last] = v.floor || [0, H - 1];
            const q = project(x - U[0] / U[1] * y, 0, z - U[2] / U[1] * y);
            const reach = r * v.unit * 2;
            for (let py = max(0, first, floor(q.y - reach)); py <= min(H - 1, last, ceil(q.y + reach)); py += 1) {
                for (let px = max(0, floor(q.x - reach)); px <= min(W - 1, ceil(q.x + reach)); px += 1) {
                    const f = unproject(px + 0.5, py + 0.5);
                    const ex = x - f.x, ez = z - f.z;
                    const along = ex * U[0] + y * U[1] + ez * U[2];
                    if (ex * ex + y * y + ez * ez - along * along > r * r) continue;
                    shade[py * W + px] = 1;
                    x0 = min(x0, px); x1 = max(x1, px); y0 = min(y0, py); y1 = max(y1, py);
                }
            }
        }

        // lines and sprites have no outline unless they ask for one, or belong to a part that has one
        const thinPart = (part, outline) => (part && outline === undefined ? part + 1000 : newPart(part, outline ?? false));

        // a line one pixel wide between two points of the scene, for nets, strings and wires
        function line(a, b, color, { outline, part = 0, clip = false } = {}) {
            const p = project(a.x, a.y, a.z), q = project(b.x, b.y, b.z);
            const steps = max(1, ceil(max(Math.abs(q.x - p.x), Math.abs(q.y - p.y))));
            const id = thinPart(part, outline);
            const c = ink(color);
            for (let i = 0; i <= steps; i += 1) {
                const k = i / steps;
                dot(floor(p.x + (q.x - p.x) * k), floor(p.y + (q.y - p.y) * k), p.d + (q.d - p.d) * k + 0.6, c, id, clip);
            }
        }

        // a flat drawing that stands in the scene and faces the visitor: rows of palette letters ('.' is empty),
        // its foot (ax, ay: 0 to 1 across and down) at the point `at`. swap: other colours for some letters.
        function sprite(rows, at, { ax = 0.5, ay = 1, flip = false, swap = null, outline, part = 0, clip = false, near = 0 } = {}) {
            const id = thinPart(part, outline);
            const p = project(at.x, at.y, at.z);
            const wide = rows[0].length;
            const left = round(p.x - wide * (flip ? 1 - ax : ax)), high = round(p.y - rows.length * ay);
            for (let y = 0; y < rows.length; y += 1) {
                const d = p.d + (p.y - (high + y)) * (sp / cp) + near;
                for (let x = 0; x < wide; x += 1) {
                    const key = rows[y][flip ? wide - 1 - x : x];
                    if (key !== '.') dot(left + x, high + y, d, ink(swap?.[key] ?? key), id, clip);
                }
            }
        }

        const edgeOf = id => (id < 2048 ? edges[id] : v.outline);
        // outlines, then everything into the bitmap
        function end() {
            const near = 5;   // a step in depth this big (in art pixels) draws a crease between two parts
            if (!under) out.fill(0);
            const xa = max(0, x0 - 1), xb = min(W - 1, x1 + 1);
            for (let y = max(0, y0 - 1); y <= min(H - 1, y1 + 1); y += 1) {
                for (let x = xa, i = y * W + xa; x <= xb; x += 1, i += 1) {
                    const id = ids[i];
                    const l = ids[x > 0 ? i - 1 : i], r = ids[x < W - 1 ? i + 1 : i], u = ids[y > 0 ? i - W : i], d = ids[y < H - 1 ? i + W : i];
                    if (!id) {
                        out[i] = (l || r || u || d) && (edgeOf(l) || edgeOf(r) || edgeOf(u) || edgeOf(d)) || (shade[i] ? v.shadow : 0);
                        continue;
                    }
                    if (l === id && r === id && u === id && d === id) {
                        out[i] = tone[i];
                        continue;
                    }
                    const mine = depth[i] + near;
                    out[i] = (l && l !== id && x > 0 && depth[i - 1] > mine && edgeOf(l))
                        || (r && r !== id && x < W - 1 && depth[i + 1] > mine && edgeOf(r))
                        || (u && u !== id && y > 0 && depth[i - W] > mine && edgeOf(u))
                        || (d && d !== id && y < H - 1 && depth[i + W] > mine && edgeOf(d))
                        || tone[i];
                }
            }
            if (!under) {
                ctx.putImageData(img, 0, 0);
                return canvas;
            }
            // only what is new here, and what was here before
            const now = [max(0, y0 - 1), min(H - 1, y1 + 1), xa, xb];
            const some = now[0] <= now[1], all = !old ? now : !some ? old : [min(now[0], old[0]), max(now[1], old[1]), min(now[2], old[2]), max(now[3], old[3])];
            if (some || old) ctx.putImageData(img, 0, 0, all[2], all[0], all[3] - all[2] + 1, all[1] - all[0] + 1);
            old = some ? now : null;
            return canvas;
        }

        return Object.assign(v, { canvas, size, begin, keep, again, draw, ball, line, sprite, end, project, unproject, get w() { return W; }, get h() { return H; } });
    }

    window.Pixel3D = { M, HOLE, shapes: { box, turned, cylinder, sphere, plate, capsule, baked, join, face, shape }, ramp, RAMPS, view };
})();
