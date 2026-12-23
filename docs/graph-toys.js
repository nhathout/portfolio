// "What I'm into": seven small scenes, one per interest, drawn on a canvas each.
// A scene is grey and still until its block is plugged in. Then it runs while it is
// on screen, and pressing it does something. Nothing here is a real recording.
// graph.js runs this file through window.GraphParts once the page is ready.
(() => {
    'use strict';

    const TAU = Math.PI * 2;
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    const lerp = (a, b, t) => a + (b - a) * t;
    const ease = t => t * t * (3 - 2 * t);
    const chance = i => { const s = Math.sin(i * 12.9898 + 4.1) * 43758.5453; return s - Math.floor(s); };

    function line(ctx, points, close) {
        ctx.beginPath();
        points.forEach(([x, y], i) => { if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
        if (close) ctx.closePath();
        ctx.stroke();
    }
    function disc(ctx, x, y, r, fill, stroke) {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, TAU);
        if (fill) { ctx.fillStyle = fill; ctx.fill(); }
        if (stroke) { ctx.strokeStyle = stroke; ctx.stroke(); }
    }
    function slab(ctx, x, y, w, h, r, fill, stroke) {
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h);
        if (fill) { ctx.fillStyle = fill; ctx.fill(); }
        if (stroke) { ctx.strokeStyle = stroke; ctx.stroke(); }
    }
    function word(ctx, text, x, y, size, color, align = 'left') {
        ctx.fillStyle = color;
        ctx.font = `600 ${size}px "IBM Plex Sans", system-ui, sans-serif`;
        ctx.textAlign = align;
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(text, x, y);
    }

    // Every scene has step(dt, w, h), draw(ctx, w, h, c, on) and press(x, y, w, h).
    // c holds the colours: the four block colours when plugged in, greys when not.
    const SCENES = {

        // A climber who moves one hand or foot at a time, always to the next hold.
        climb() {
            let p = 0.55;
            let extra = 0;
            const GAP = 17;
            const hold = (i, w, k) => [w / 2 + (i % 2 ? 1 : -1) * (13 + 17 * chance(i)) * k, -i * GAP * k];
            // which hold each limb is on after s moves; hands lead, the opposite foot follows
            const LIMBS = [
                { turn: 0, base: 6, arm: true, side: -1 },
                { turn: 1, base: 3, side: 1 },
                { turn: 2, base: 7, arm: true, side: 1 },
                { turn: 3, base: 2, side: -1 }
            ];
            function joint(ax, ay, bx, by, len, bend) {
                const dx = bx - ax, dy = by - ay;
                const d = Math.min(Math.hypot(dx, dy), len * 1.98) || 1;
                const lift = Math.sqrt(Math.max(0, len * len - d * d / 4));
                return [ax + dx / 2 - dy / d * lift * bend, ay + dy / 2 + dx / d * lift * bend];
            }
            return {
                hint: 'Press to climb faster',
                step(dt) {
                    const push = Math.min(extra, dt * 9);
                    extra -= push;
                    p += dt * 1.25 + push;
                },
                press() { extra = Math.min(extra + 4, 12); },
                draw(ctx, w, h, c) {
                    const k = h / 150;
                    const s = Math.floor(p);
                    const f = ease(p - s);
                    const at = {};
                    LIMBS.forEach(l => {
                        const moves = Math.floor((s + 3 - l.turn) / 4);
                        const from = hold(l.base + moves * 2, w, k);
                        at[l.turn] = from;
                        if (s % 4 === l.turn) {
                            const to = hold(l.base + moves * 2 + 2, w, k);
                            at[l.turn] = [lerp(from[0], to[0], f) + l.side * Math.sin(f * Math.PI) * 7 * k, lerp(from[1], to[1], f)];
                        }
                    });
                    const chestX = (at[0][0] + at[2][0]) / 2 * 0.55 + (at[1][0] + at[3][0]) / 2 * 0.45;
                    const chestY = (at[0][1] + at[2][1]) / 2 + 21 * k;
                    const hipX = lerp(chestX, (at[1][0] + at[3][0]) / 2, 0.4);
                    const hipY = chestY + 24 * k;
                    ctx.save();
                    ctx.translate(0, h * 0.44 - chestY);
                    // holds
                    const low = Math.floor(-(chestY + h * 0.65) / (GAP * k));
                    for (let i = low; i < low + h * 1.3 / (GAP * k) + 2; i += 1) {
                        const [x, y] = hold(i, w, k);
                        const near = Object.values(at).some(a => Math.hypot(a[0] - x, a[1] - y) < 2 * k);
                        slab(ctx, x - 6 * k, y - 3.5 * k, 12 * k, 7 * k, 3.5 * k, near ? c.plan : c.soft);
                        const far = x < w / 2 ? -1 : 1;
                        slab(ctx, w / 2 + far * (58 + 30 * chance(i + 50)) * k - 4 * k, y + 6 * k, 8 * k, 5 * k, 2.5 * k, c.faint);
                    }
                    ctx.lineCap = ctx.lineJoin = 'round';
                    // rope
                    ctx.strokeStyle = c.learn;
                    ctx.lineWidth = 1.8 * k;
                    ctx.beginPath();
                    ctx.moveTo(hipX, hipY);
                    ctx.quadraticCurveTo(chestX - 10 * k, chestY - h * 0.3, w / 2 - 4 * k, chestY - h);
                    ctx.stroke();
                    // body
                    ctx.strokeStyle = c.ink;
                    ctx.lineWidth = 5 * k;
                    LIMBS.forEach(l => {
                        const [ox, oy] = l.arm ? [chestX + l.side * 5 * k, chestY] : [hipX + l.side * 3 * k, hipY];
                        const [tx, ty] = at[l.turn];
                        line(ctx, [[ox, oy], joint(ox, oy, tx, ty, (l.arm ? 15.5 : 17.5) * k, l.arm ? l.side : -l.side), [tx, ty]]);
                    });
                    ctx.lineWidth = 9 * k;
                    line(ctx, [[chestX, chestY], [hipX, hipY]]);
                    disc(ctx, chestX, chestY - 12 * k, 6.5 * k, c.ink);
                    disc(ctx, hipX, hipY, 3 * k, c.learn);
                    ctx.restore();
                }
            };
        },

        // A rally seen from above. The left racket follows the pointer.
        tennis() {
            let t = 0.35, dir = 1, y0 = 0.4, y1 = 0.62, fast = 0;
            let left = 0.45, right = 0.6, rally = 0, turn = 1;
            let hand = null, handFor = 0, out = 0;
            const next = () => { turn += 1; return 0.2 + 0.6 * chance(turn); };
            return {
                hint: 'Move to play the left racket',
                press(x, y, w, h) { hand = y / h; handFor = 2.5; fast = 1; },
                move(x, y, w, h) { hand = y / h; handFor = 2.5; },
                step(dt) {
                    handFor -= dt;
                    if (handFor <= 0) hand = null;
                    const goalL = hand !== null ? hand : (dir < 0 ? y1 : 0.5);
                    left += clamp(goalL - left, -dt * 2.6, dt * 2.6);
                    right += clamp((dir > 0 ? y1 : 0.5) - right, -dt * 1.4, dt * 1.4);
                    if (out > 0) {
                        out -= dt;
                        t += dt * 1.1;
                        if (out <= 0) { rally = 0; t = 0; dir = 1; y0 = left; y1 = next(); }
                        return;
                    }
                    t += dt * (fast > 0 && dir > 0 ? 1.9 : 1.15 + Math.min(rally, 20) * 0.015);
                    if (t < 1) return;
                    if (dir < 0 && Math.abs(left - y1) > 0.15) { out = 0.7; return; }
                    rally += 1;
                    t = 0; dir = -dir; y0 = y1; y1 = next();
                    if (dir < 0) fast = 0;
                },
                draw(ctx, w, h, c) {
                    const k = h / 150;
                    const m = 16 * k;
                    const x0 = 30 * k, x1 = w - 30 * k;
                    ctx.lineWidth = 1.6 * k;
                    ctx.strokeStyle = c.soft;
                    ctx.strokeRect(m, m, w - m * 2, h - m * 2);
                    ctx.beginPath();
                    ctx.moveTo(m, h * 0.24); ctx.lineTo(w - m, h * 0.24);
                    ctx.moveTo(m, h * 0.76); ctx.lineTo(w - m, h * 0.76);
                    ctx.moveTo(w * 0.29, h * 0.24); ctx.lineTo(w * 0.29, h * 0.76);
                    ctx.moveTo(w * 0.71, h * 0.24); ctx.lineTo(w * 0.71, h * 0.76);
                    ctx.moveTo(w * 0.29, h / 2); ctx.lineTo(w * 0.71, h / 2);
                    ctx.stroke();
                    ctx.strokeStyle = c.ink;
                    ctx.setLineDash([3 * k, 3 * k]);
                    ctx.lineWidth = 2.4 * k;
                    line(ctx, [[w / 2, m - 5 * k], [w / 2, h - m + 5 * k]]);
                    ctx.setLineDash([]);
                    [[x0 - 8 * k, left, c.see, -1], [x1 + 8 * k, right, c.build, 1]].forEach(([x, y, color, side]) => {
                        ctx.save();
                        ctx.translate(x, y * h);
                        ctx.lineCap = 'round';
                        ctx.lineWidth = 4 * k;
                        ctx.strokeStyle = color;
                        line(ctx, [[side * 2 * k, 11 * k], [side * 7 * k, 25 * k]]);
                        ctx.lineWidth = 2.6 * k;
                        ctx.beginPath();
                        ctx.ellipse(0, 0, 8 * k, 11.5 * k, -side * 0.16, 0, TAU);
                        ctx.fillStyle = c.panel;
                        ctx.fill();
                        ctx.stroke();
                        ctx.lineWidth = k;
                        line(ctx, [[-6 * k, 0], [6 * k, 0]]);
                        line(ctx, [[0, -9 * k], [0, 9 * k]]);
                        ctx.restore();
                    });
                    const f = dir > 0 ? t : 1 - t;
                    const bx = lerp(x0, x1, f);
                    const by = lerp(y0, y1, t) * h;
                    const up = out > 0 ? 0 : Math.abs(Math.sin(Math.min(t, 1) * Math.PI)) * 13 * k;
                    disc(ctx, bx, by + 2 * k, 3.6 * k, c.faint);
                    disc(ctx, bx, by - up, 4.6 * k + up * 0.1, c.learn);
                    word(ctx, `Rally ${rally}`, w / 2 + 7 * k, h - m - 6 * k, 12 * Math.max(1, k * 0.9), c.muted);
                }
            };
        },

        // A shot on goal: press where it should go. The keeper is quick but not that quick.
        soccer() {
            let t = -1, tx = 0.7, ty = 0.25, goals = 0, wait = 1.4, bulge = 0, saved = false;
            let keeper = 0.5, phase = 0, turn = 3, dive = 0;
            const shoot = (x, y) => { if (t >= 0) return; tx = x; ty = y; t = 0; saved = false; };
            return {
                hint: 'Press where to shoot',
                press(x, y, w, h) { shoot(clamp(x / w, 0.2, 0.8), clamp(y / h, 0.18, 0.62)); },
                step(dt) {
                    phase += dt;
                    bulge = Math.max(0, bulge - dt * 1.6);
                    if (t < 0) {
                        wait -= dt;
                        dive = 0;
                        keeper = 0.5 + 0.15 * Math.sin(phase * 1.7);
                        if (wait <= 0) { turn += 1; shoot((chance(turn) < 0.5 ? 0.22 : 0.63) + 0.15 * chance(turn + 4), 0.2 + 0.36 * chance(turn + 9)); }
                        return;
                    }
                    if (t < 1) {
                        const go = clamp(tx - keeper, -dt * 0.24, dt * 0.24);
                        keeper += go;
                        dive = clamp((tx - keeper) * 2.4, -1, 1);
                    }
                    const was = t;
                    t += dt * (t < 1 ? 1.9 : 1.1);
                    if (was < 1 && t >= 1) {
                        saved = Math.abs(tx - keeper) < 0.065;
                        if (!saved) { goals += 1; bulge = 1; }
                    }
                    if (t > 2) { t = -1; wait = 2.6; }
                },
                draw(ctx, w, h, c) {
                    const k = h / 150;
                    const gx = w * 0.14, gw = w * 0.72, gy = h * 0.12, gh = h * 0.56;
                    const cols = Math.round(gw / (15 * k)), rows = Math.round(gh / (14 * k));
                    const push = (x, y) => {
                        const d = Math.hypot(x - tx * w, y - ty * h) / (34 * k);
                        const f = bulge * Math.exp(-d * d) * 9 * k * Math.cos((1 - bulge) * 9);
                        return [x + (x - tx * w) * f * 0.012 / k, y - f];
                    };
                    ctx.strokeStyle = c.soft;
                    ctx.lineWidth = k;
                    for (let i = 0; i <= cols; i += 1) {
                        line(ctx, Array.from({ length: 9 }, (_, j) => push(gx + gw * i / cols, gy + gh * j / 8)));
                    }
                    for (let j = 1; j < rows; j += 1) {
                        line(ctx, Array.from({ length: 17 }, (_, i) => push(gx + gw * i / 16, gy + gh * j / rows)));
                    }
                    line(ctx, [[8 * k, gy + gh], [w - 8 * k, gy + gh]]);
                    ctx.strokeStyle = c.ink;
                    ctx.lineWidth = 4 * k;
                    ctx.lineJoin = 'round';
                    line(ctx, [[gx, gy + gh], [gx, gy], [gx + gw, gy], [gx + gw, gy + gh]]);
                    // keeper
                    ctx.save();
                    ctx.translate(keeper * w, gy + gh - 3 * k);
                    ctx.rotate(dive * 0.7);
                    ctx.strokeStyle = c.build;
                    ctx.lineCap = 'round';
                    ctx.lineWidth = 5 * k;
                    line(ctx, [[-4 * k, 0], [-3 * k, -14 * k]]);
                    line(ctx, [[4 * k, 0], [3 * k, -14 * k]]);
                    ctx.lineWidth = 9 * k;
                    line(ctx, [[0, -17 * k], [0, -28 * k]]);
                    ctx.lineWidth = 4.5 * k;
                    line(ctx, [[-14 * k, -42 * k], [0, -30 * k], [14 * k, -42 * k]]);
                    disc(ctx, 0, -39 * k, 5.5 * k, c.build);
                    ctx.restore();
                    // ball
                    let x = w / 2, y = h * 0.88, r = 9 * k;
                    if (t >= 0) {
                        const f = Math.min(t, 1);
                        const g = 1 - (1 - f) * (1 - f);
                        x = lerp(x, tx * w, g);
                        y = lerp(y, ty * h, g) - Math.sin(f * Math.PI) * 10 * k;
                        r = lerp(9, 5.4, f) * k;
                        if (t > 1) {
                            const d = t - 1;
                            if (saved) { x += (tx < 0.5 ? -1 : 1) * d * 60 * k; y += d * 70 * k; r += d * 5 * k; }
                            else y = Math.min(gy + gh - r, y + d * d * 190 * k);
                        }
                    }
                    ctx.lineWidth = 1.6 * k;
                    disc(ctx, x, y, r, c.panel, c.ink);
                    ctx.save();
                    ctx.translate(x, y);
                    ctx.rotate(x * 0.05);
                    ctx.beginPath();
                    for (let i = 0; i < 5; i += 1) ctx.lineTo(Math.cos(i * TAU / 5) * r * 0.45, Math.sin(i * TAU / 5) * r * 0.45);
                    ctx.closePath();
                    ctx.fillStyle = c.ink;
                    ctx.fill();
                    ctx.lineWidth = 1.2 * k;
                    for (let i = 0; i < 5; i += 1) line(ctx, [[Math.cos(i * TAU / 5) * r * 0.45, Math.sin(i * TAU / 5) * r * 0.45], [Math.cos(i * TAU / 5) * r, Math.sin(i * TAU / 5) * r]]);
                    ctx.restore();
                    word(ctx, `Goals ${goals}`, 10 * k, h - 9 * k, 12 * Math.max(1, k * 0.9), c.muted);
                }
            };
        },

        // A tiny jump game on a screen, played by the pad below it.
        stream() {
            let run = 0, y = 0, v = 0, pressed = 0, mine = 0, ouch = 0, best = 0, from = 0, sent = 1;
            const jump = () => { if (y <= 0.001) v = 1; pressed = 0.2; sent = 0; };
            const block = (i, gap) => (i * gap) + 26 * chance(i + 20);
            return {
                hint: 'Press to jump',
                press() { mine = 3; jump(); },
                step(dt) {
                    mine -= dt;
                    pressed -= dt;
                    ouch -= dt;
                    sent = Math.min(1, sent + dt * 3.2);
                    run += dt * 72;
                    v -= dt * 3.1;
                    y = Math.max(0, y + v * dt * 105);
                    if (y === 0) v = Math.max(0, v);
                    const GAP = 92;
                    for (let i = Math.floor(run / GAP); i < run / GAP + 3; i += 1) {
                        if (i < 3) continue;
                        const x = block(i, GAP) - run;
                        if (mine <= 0 && x > 8 && x < 22 && y === 0) jump();
                        if (x > -8 && x < 8 && y < 11 && ouch <= 0) { ouch = 0.5; from = run; }
                    }
                    best = Math.max(best, Math.floor((run - from) / 10));
                },
                draw(ctx, w, h, c, on) {
                    const k = h / 150;
                    const sx = w / 2 - Math.min(w * 0.42, 118 * k), sw = Math.min(w * 0.84, 236 * k), sy = 11 * k, sh = 76 * k;
                    const px = w / 2, py = 121 * k;
                    // cable
                    ctx.strokeStyle = c.learn;
                    ctx.lineWidth = 2.2 * k;
                    const cable = u => {
                        const q = 1 - u;
                        return [q * q * px + 2 * q * u * (px + 16 * k) + u * u * px, lerp(py - 14 * k, sy + sh, u)];
                    };
                    line(ctx, Array.from({ length: 9 }, (_, i) => cable(i / 8)));
                    if (on && sent < 1) { const [x, yy] = cable(sent); ctx.fillStyle = c.ink; ctx.fillRect(x - 3 * k, yy - 4 * k, 6 * k, 8 * k); }
                    // screen
                    ctx.lineWidth = 2.6 * k;
                    slab(ctx, sx, sy, sw, sh, 7 * k, c.bg, c.ink);
                    ctx.save();
                    ctx.beginPath();
                    ctx.rect(sx + 3 * k, sy + 3 * k, sw - 6 * k, sh - 6 * k);
                    ctx.clip();
                    const floor = sy + sh - 15 * k;
                    ctx.strokeStyle = c.soft;
                    ctx.lineWidth = 1.6 * k;
                    line(ctx, [[sx, floor], [sx + sw, floor]]);
                    for (let i = 0; i < 12; i += 1) {
                        const x = sx + sw - ((run * 0.3 * k + i * 37 * k) % (sw + 20 * k));
                        ctx.fillStyle = c.faint;
                        ctx.fillRect(x, sy + (12 + 26 * chance(i)) * k, 9 * k, 2.4 * k);
                        ctx.fillRect(sx + sw - ((run * k + i * 31 * k) % (sw + 20 * k)), floor + 6 * k, 8 * k, 2 * k);
                    }
                    const me = sx + sw * 0.24;
                    const GAP = 92;
                    for (let i = Math.max(3, Math.floor(run / GAP) - 2); i < run / GAP + sw / k / GAP + 1; i += 1) {
                        const x = me + (block(i, GAP) - run) * k;
                        slab(ctx, x - 5 * k, floor - 12 * k, 10 * k, 12 * k, 2 * k, c.build);
                    }
                    ctx.save();
                    ctx.translate(me, floor - 7 * k - y * k);
                    ctx.rotate(y > 0 ? -y * 0.07 : 0);
                    if (ouch <= 0 || Math.floor(ouch * 14) % 2) slab(ctx, -7 * k, -7 * k, 14 * k, 14 * k, 3 * k, c.see);
                    ctx.restore();
                    ctx.restore();
                    // pad
                    ctx.lineWidth = 2.6 * k;
                    slab(ctx, px - 42 * k, py - 14 * k, 84 * k, 33 * k, 15 * k, c.raised, c.ink);
                    ctx.fillStyle = c.ink;
                    ctx.fillRect(px - 30 * k, py - 1 * k, 15 * k, 5 * k);
                    ctx.fillRect(px - 25 * k, py - 6 * k, 5 * k, 15 * k);
                    disc(ctx, px + 17 * k, py + 5 * k, 4.4 * k, c.soft);
                    const down = pressed > 0;
                    disc(ctx, px + 28 * k, py - 2 * k + (down ? k : 0), 5 * k, down ? c.learn : c.soft);
                }
            };
        },

        // An agent learns a track: it wanders at first, then holds the line. Each lap leaves a trace.
        agent() {
            let shape = 0, s = 0, lap = 1, traces = [], now = [], errors = [], sum = 0, n = 0, flash = 0;
            const point = (a, w, h, off = 0) => {
                const k = h / 150;
                const wob = 1 + 0.1 * Math.cos(2 * a + shape * 1.7) + 0.08 * Math.sin(3 * a + shape);
                const rx = Math.min(w * 0.345, 205 * k) * wob, ry = 49 * k * wob;
                const x = Math.cos(a) * rx, y = Math.sin(a) * ry;
                const l = Math.hypot(x / rx / rx, y / ry / ry) || 1;
                return [w * 0.5 + x + (x / rx / rx) / l * off * k, h * 0.5 + y + (y / ry / ry) / l * off * k];
            };
            const HALF = 13;
            const amp = () => 30 * 0.52 ** (lap - 1) + 0.7;
            const drift = a => amp() * (0.62 * Math.sin(a * 5 + lap * 2.1) + 0.38 * Math.sin(a * 11 + lap));
            return {
                hint: 'Press for a new track',
                press() { shape += 1.3 + chance(lap + shape); s = 0; lap = 1; traces = []; now = []; errors = []; sum = n = 0; flash = 0.4; },
                step(dt) {
                    flash = Math.max(0, flash - dt);
                    s += dt * (0.95 + Math.min(lap, 7) * 0.16);
                    const off = drift(s);
                    now.push([s, off]);
                    sum += Math.abs(off); n += 1;
                    if (s < TAU) return;
                    s -= TAU;
                    traces.push(now);
                    if (traces.length > 5) traces.shift();
                    errors.push(sum / n);
                    if (errors.length > 9) errors.shift();
                    now = []; sum = n = 0;
                    lap += 1;
                },
                draw(ctx, w, h, c, on) {
                    const k = h / 150;
                    const ring = off => Array.from({ length: 73 }, (_, i) => point(i / 72 * TAU, w, h, off));
                    ctx.lineJoin = 'round';
                    ctx.strokeStyle = c.raised;
                    ctx.lineWidth = HALF * 2 * k;
                    line(ctx, ring(0), true);
                    ctx.strokeStyle = flash > 0 ? c.ink : c.soft;
                    ctx.lineWidth = 2 * k;
                    line(ctx, ring(HALF), true);
                    line(ctx, ring(-HALF), true);
                    ctx.setLineDash([4 * k, 7 * k]);
                    ctx.lineWidth = 1.2 * k;
                    line(ctx, ring(0), true);
                    ctx.setLineDash([]);
                    ctx.strokeStyle = c.learn;
                    traces.forEach((trace, i) => {
                        ctx.globalAlpha = 0.16 + 0.12 * i / traces.length;
                        ctx.lineWidth = 1.6 * k;
                        line(ctx, trace.map(([a, off]) => point(a, w, h, off)));
                    });
                    ctx.globalAlpha = 1;
                    ctx.lineWidth = 2.6 * k;
                    if (now.length > 1) line(ctx, now.map(([a, off]) => point(a, w, h, off)));
                    // the kart and what it senses
                    const off = drift(s);
                    const [x, y] = point(s, w, h, off);
                    const [x2, y2] = point(s + 0.05, w, h, drift(s + 0.05));
                    const a = Math.atan2(y2 - y, x2 - x);
                    ctx.strokeStyle = c.see;
                    ctx.lineWidth = 1.4 * k;
                    [0.16, 0.3, 0.44].forEach(d => {
                        [HALF, -HALF].forEach(side => {
                            const [ex, ey] = point(s + d, w, h, side);
                            line(ctx, [[x, y], [ex, ey]]);
                            disc(ctx, ex, ey, 1.8 * k, c.see);
                        });
                    });
                    ctx.save();
                    ctx.translate(x, y);
                    ctx.rotate(a);
                    slab(ctx, -7 * k, -6.4 * k, 5 * k, 12.8 * k, 1.5 * k, c.soft);
                    slab(ctx, 3 * k, -6 * k, 4 * k, 12 * k, 1.5 * k, c.soft);
                    slab(ctx, -8 * k, -3.8 * k, 17 * k, 7.6 * k, 3 * k, Math.abs(off) > HALF ? c.build : c.ink);
                    ctx.restore();
                    // distance from the line, lap by lap
                    const size = 12 * Math.max(1, k * 0.9);
                    word(ctx, `Lap ${lap}`, w / 2, h / 2 - 8 * k, size + 3 * k, c.ink, 'center');
                    const bw = 6 * k;
                    const x0 = w / 2 - (9 * (bw + 2 * k)) / 2;
                    for (let i = 0; i < 9; i += 1) {
                        const e = errors[i];
                        const bh = e === undefined ? 1.5 * k : Math.max(2 * k, Math.min(1, e / 14) * 20 * k);
                        ctx.fillStyle = e === undefined ? c.soft : c.learn;
                        ctx.fillRect(x0 + i * (bw + 2 * k), h / 2 + 20 * k - bh, bw, bh);
                    }
                    if (on && w > 480) word(ctx, 'Bars: distance from the line, per lap', 12, h - 10, 12, c.muted);
                }
            };
        },

        // A printer that lays down a small part, line by line.
        print() {
            const PARTS = [
                // rows from top to bottom, one character per nozzle width
                ['.......##.......', '.......##.......', '...##########...', '...#........#...', '...#.##..##.#...', '...#.##..##.#...', '...#........#...', '...##########...', '......####......', '.##############.', '.#.##########.#.', '.#.##########.#.', '.#.##########.#.', '...##########...', '...###....###...', '...###....###...', '..####....####..'],
                ['.....######.....', '....########....', '.....######.....', '......####......', '......####......', '.....######.....', '....########....', '...##########...', '..############..', '..############..', '..############..', '..############..', '...##########...', '....########....', '.....######.....', '....########....', '....########....'],
                ['..####..........', '..####..........', '..####..........', '..####..........', '..####..........', '..####..........', '..#####.........', '..######........', '..#######.......', '..########......', '..#########.....', '..##########....', '..############..', '..####..######..', '..####..######..', '..############..', '..############..']
            ];
            let part = 0, p = 0.0;
            const rows = PARTS[0].length;
            return {
                hint: 'Press for another part',
                press() { part = (part + 1) % PARTS.length; p = 0; },
                step(dt) {
                    p += dt * 4.4;
                    if (p > rows + 6) { p = 0; part = (part + 1) % PARTS.length; }
                },
                draw(ctx, w, h, c) {
                    const k = h / 150;
                    const lh = 5.2 * k, cw = 6 * k;
                    const bed = h - 20 * k;
                    const x0 = w / 2 - 8 * cw;
                    const done = Math.min(rows, Math.floor(p));
                    const f = p - Math.floor(p);
                    const busy = p < rows;
                    const map = PARTS[part];
                    // frame
                    ctx.lineCap = 'round';
                    ctx.strokeStyle = c.soft;
                    ctx.lineWidth = 3 * k;
                    const fx = 74 * k;
                    line(ctx, [[w / 2 - fx, bed + 7 * k], [w / 2 - fx, 12 * k], [w / 2 + fx, 12 * k], [w / 2 + fx, bed + 7 * k]]);
                    slab(ctx, w / 2 - 60 * k, bed + 1 * k, 120 * k, 6 * k, 2 * k, c.ink);
                    // finished lines, then the one being drawn
                    ctx.lineWidth = lh - 1.4 * k;
                    const at = row => bed - (row + 0.5) * lh;
                    const runs = row => {
                        const text = map[rows - 1 - row];
                        const out = [];
                        text.replace(/#+/g, (m, i) => { out.push([x0 + i * cw + lh / 2, x0 + (i + m.length) * cw - lh / 2]); return m; });
                        return out;
                    };
                    ctx.strokeStyle = c.build;
                    for (let row = 0; row < done; row += 1) runs(row).forEach(([a, b]) => line(ctx, [[a, at(row)], [b, at(row)]]));
                    let nx = w / 2 + fx - 20 * k, ny = at(rows + 1);
                    if (busy) {
                        const list = runs(done);
                        const a0 = list[0][0], b0 = list[list.length - 1][1];
                        const back = done % 2 === 1;
                        nx = back ? lerp(b0, a0, f) : lerp(a0, b0, f);
                        ny = at(done);
                        list.forEach(([a, b]) => {
                            if (back ? nx < b : nx > a) line(ctx, back ? [[Math.max(a, nx), ny], [b, ny]] : [[a, ny], [Math.min(b, nx), ny]]);
                        });
                    }
                    // gantry, filament and nozzle
                    const bar = ny - 17 * k;
                    ctx.strokeStyle = c.ink;
                    ctx.lineWidth = 3 * k;
                    line(ctx, [[w / 2 - fx, bar], [w / 2 + fx, bar]]);
                    ctx.strokeStyle = c.build;
                    ctx.lineWidth = 1.8 * k;
                    ctx.beginPath();
                    ctx.moveTo(w / 2 + fx + 17 * k, 27 * k);
                    ctx.bezierCurveTo(w / 2 + fx - 8 * k, 2 * k, nx, bar - 40 * k, nx, bar - 5 * k);
                    ctx.stroke();
                    ctx.lineWidth = 2.4 * k;
                    disc(ctx, w / 2 + fx + 17 * k, 36 * k, 11 * k, c.panel, c.build);
                    disc(ctx, w / 2 + fx + 17 * k, 36 * k, 3.5 * k, c.soft);
                    slab(ctx, nx - 8 * k, bar - 6 * k, 16 * k, 13 * k, 2 * k, c.ink);
                    ctx.fillStyle = c.ink;
                    ctx.beginPath();
                    ctx.moveTo(nx - 4 * k, bar + 7 * k); ctx.lineTo(nx + 4 * k, bar + 7 * k); ctx.lineTo(nx, ny - lh * 0.3);
                    ctx.fill();
                }
            };
        },

        // A closed crate: the first video game stays in it until it is ready.
        crate() {
            let ry = 0.65, rx = 0.46, spin = 0.5, lid = 0, open = 0, bits = [];
            return {
                hint: 'Drag to turn, press to peek',
                press() {
                    open = 1.1;
                    for (let i = 0; i < 12; i += 1) bits.push({ a: chance(i + ry * 9) * TAU, v: 0.6 + chance(i + 30), t: -i * 0.035, kind: i % 4 });
                },
                drag(dx, dy) { ry += dx * 0.012; rx = clamp(rx + dy * 0.008, 0.05, 1.2); spin = clamp(dx * 0.6, -4, 4); },
                step(dt) {
                    spin += (0.5 - spin) * Math.min(1, dt * 1.5);
                    ry += spin * dt;
                    open -= dt;
                    lid += ((open > 0 ? 1 : 0) - lid) * Math.min(1, dt * 7);
                    bits.forEach(b => { b.t += dt; });
                    bits = bits.filter(b => b.t < 1.2);
                },
                draw(ctx, w, h, c) {
                    const k = h / 150;
                    const S = 33 * k;
                    const cy = Math.cos(ry), sy = Math.sin(ry), cx = Math.cos(rx), sx = Math.sin(rx);
                    const eye = (x, y, z) => {
                        const X = x * cy + z * sy, Z = -x * sy + z * cy;
                        const Y = y * cx - Z * sx, D = y * sx + Z * cx;
                        const f = 5.2 / (5.2 + D);
                        return [w / 2 + X * S * f, h * 0.56 + Y * S * f, D];
                    };
                    const face = (list, fill, stroke, wide = 2.4) => {
                        const pts = list.map(p => eye(...p));
                        const turn = (pts[1][0] - pts[0][0]) * (pts[2][1] - pts[0][1]) - (pts[1][1] - pts[0][1]) * (pts[2][0] - pts[0][0]);
                        ctx.lineWidth = wide * k;
                        ctx.lineJoin = 'round';
                        ctx.beginPath();
                        pts.forEach(([x, y], i) => { if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
                        ctx.closePath();
                        if (fill) { ctx.fillStyle = fill; ctx.fill(); }
                        ctx.strokeStyle = stroke;
                        ctx.stroke();
                        return turn;
                    };
                    const seen = list => {
                        const pts = list.map(p => eye(...p));
                        return (pts[1][0] - pts[0][0]) * (pts[2][1] - pts[0][1]) - (pts[1][1] - pts[0][1]) * (pts[2][0] - pts[0][0]) > 0;
                    };
                    // floor
                    ctx.strokeStyle = c.faint;
                    ctx.lineWidth = 1.2 * k;
                    for (let i = -3; i <= 3; i += 1) {
                        line(ctx, [eye(i * 0.8, 1, -2.4), eye(i * 0.8, 1, 2.4)]);
                        line(ctx, [eye(-2.4, 1, i * 0.8), eye(2.4, 1, i * 0.8)]);
                    }
                    const T = -0.5; // where the lid sits
                    const walls = [
                        [[-1, T, -1], [1, T, -1], [1, 1, -1], [-1, 1, -1]],
                        [[1, T, 1], [-1, T, 1], [-1, 1, 1], [1, 1, 1]],
                        [[-1, T, 1], [-1, T, -1], [-1, 1, -1], [-1, 1, 1]],
                        [[1, T, -1], [1, T, 1], [1, 1, 1], [1, 1, -1]]
                    ];
                    walls.filter(q => !seen(q)).forEach(q => face(q, c.bg, c.soft, 1.6));
                    if (bits.length) {
                        const kinds = [c.see, c.learn, c.plan, c.build];
                        bits.forEach(b => {
                            if (b.t < 0) return;
                            const u = b.t / 1.2;
                            const [x, y] = eye(Math.cos(b.a) * u * 1.3, 0.2 - Math.sin(u * 2.4) * 2.1 * b.v, Math.sin(b.a) * u * 1.3);
                            ctx.globalAlpha = 1 - u * u;
                            ctx.fillStyle = kinds[b.kind];
                            ctx.fillRect(x - 5 * k, y - 2.4 * k, 10 * k, 4.8 * k);
                        });
                        ctx.globalAlpha = 1;
                    }
                    walls.filter(seen).forEach(q => {
                        face(q, c.raised, c.ink);
                        // a slat across each side
                        const mid = q.map(p => p.slice());
                        const y1 = 0.08, y2 = 0.42;
                        face([[mid[0][0], y1, mid[0][2]], [mid[1][0], y1, mid[1][2]], [mid[2][0], y2, mid[2][2]], [mid[3][0], y2, mid[3][2]]], c.panel, c.ink, 1.6);
                    });
                    // lid, hinged at the back edge
                    const a = lid * 0.95;
                    const swing = (y, z) => {
                        const Y = y - T, Z = z - 1.08;
                        return [T + Y * Math.cos(a) + Z * Math.sin(a), 1.08 + Z * Math.cos(a) - Y * Math.sin(a)];
                    };
                    const L = 1.1, lo = T, hi = T - 0.34;
                    const p = (x, y, z) => { const [Y, Z] = swing(y, z); return [x, Y, Z]; };
                    const tops = [
                        [p(-L, lo, -L), p(L, lo, -L), p(L, lo, L), p(-L, lo, L)].reverse(),
                        [p(-L, hi, -L), p(L, hi, -L), p(L, lo, -L), p(-L, lo, -L)],
                        [p(L, hi, L), p(-L, hi, L), p(-L, lo, L), p(L, lo, L)],
                        [p(-L, hi, L), p(-L, hi, -L), p(-L, lo, -L), p(-L, lo, L)],
                        [p(L, hi, -L), p(L, hi, L), p(L, lo, L), p(L, lo, -L)],
                        [p(-L, hi, L), p(L, hi, L), p(L, hi, -L), p(-L, hi, -L)]
                    ];
                    tops.filter(seen).forEach(q => face(q, c.raised, c.learn));
                }
            };
        }
    };

    window.GraphToys = SCENES; // also used to draw stills when this file is checked outside a browser

    (window.GraphParts = window.GraphParts || []).push(kit => {
        const { $, $$, calm, ink, addTask, fit, draggable } = kit;
        const group = $('#interests');
        if (!group) return;
        const allButton = $('#funAll');
        const toys = $$('.toy', group).map(el => {
            const stage = $('.toy__stage', el);
            const canvas = $('canvas', el);
            const plug = $('.toy__plug', el);
            const hint = $('.toy__hint', el);
            const name = $('h4', el).textContent;
            const scene = SCENES[el.dataset.toy]();
            const toy = { el, on: false, scene };
            hint.textContent = scene.hint;

            const size = () => [canvas.clientWidth, canvas.clientHeight];
            const colours = () => (toy.on
                ? { ...ink, soft: ink.edge, faint: ink.line }
                : { ...ink, see: ink.edge, learn: ink.edge, plan: ink.edge, build: ink.edge, ink: ink.muted, soft: ink.edge, faint: ink.line });
            function draw() {
                const [w, h] = size();
                if (!w) return;
                const ctx = fit(canvas, w, h);
                ctx.clearRect(0, 0, w, h);
                scene.draw(ctx, w, h, colours(), toy.on);
            }
            toy.task = addTask(stage, dt => {
                if (toy.on) scene.step(Math.min(dt, 0.033), ...size());
                draw();
                return toy.on;
            }, '40px');

            toy.set = on => {
                toy.on = on;
                el.classList.toggle('is-in', on);
                plug.setAttribute('aria-pressed', String(on));
                stage.setAttribute('aria-label', on ? `${name}: ${scene.hint.toLowerCase()}` : `Plug in ${name.toLowerCase()}`);
                // without free movement, a press still shows a later moment of the scene
                if (on && calm) for (let i = 0; i < 40; i += 1) scene.step(0.033, ...size());
                toy.task.wake();
                tell();
            };
            plug.addEventListener('click', () => toy.set(!toy.on));

            const place = event => { const r = canvas.getBoundingClientRect(); return [event.clientX - r.left, event.clientY - r.top]; };
            stage.addEventListener('click', event => {
                if (!toy.on) { toy.set(true); return; }
                const [w, h] = size();
                // a key press has no position: use the middle, a little up
                const [x, y] = event.detail ? place(event) : [w * (0.3 + 0.4 * Math.random()), h * 0.4];
                scene.press(x, y, w, h);
                if (calm) for (let i = 0; i < 24; i += 1) scene.step(0.033, w, h);
                toy.task.wake();
            });
            if (scene.move) {
                stage.addEventListener('pointermove', event => { if (toy.on) scene.move(...place(event), ...size()); });
            }
            if (scene.drag) {
                let was = [0, 0];
                draggable(stage, {
                    start() { was = [0, 0]; if (!toy.on) toy.set(true); },
                    move(dx, dy) { scene.drag(dx - was[0], dy - was[1]); was = [dx, dy]; toy.task.wake(); },
                    end() {}
                });
            }
            return toy;
        });

        function tell() {
            const all = toys.every(t => t.on);
            $('span', allButton).textContent = all ? 'Unplug everything' : 'Plug everything in';
            group.classList.toggle('is-full', all);
        }
        allButton.addEventListener('click', () => {
            const on = !toys.every(t => t.on);
            toys.forEach((t, i) => { if (t.on !== on) setTimeout(() => t.set(on), calm ? 0 : i * 90); });
        });

        // the first two switch on by themselves, so it is clear what the plugs do
        if (!calm && 'IntersectionObserver' in window) {
            const watch = new IntersectionObserver(entries => {
                if (!entries[entries.length - 1].isIntersecting) return;
                watch.disconnect();
                [0, 4].forEach((n, i) => setTimeout(() => { if (toys[n] && !toys.some(t => t.on && t !== toys[0])) toys[n].set(true); }, 500 + i * 700));
            }, { threshold: 0.25 });
            watch.observe($('.fun__grid', group));
        }
    });
})();
