// index.html: theme, command menu, the block graph on the opening screen, the wire
// that runs down the page, the clips, the table-covering toy, the BROS2 wire, the
// experience chart, and the skill links. The places map, the interests, and the smaller
// parts have files of their own (graph-places.js, graph-toys.js, graph-parts.js) and are
// started from here. No libraries. Every moving part runs only while it is on screen,
// and holds still when reduced motion is asked for.
(() => {
    'use strict';

    // Some previewers add the stylesheet late. Everything below measures the page,
    // so it waits until the styles are there.
    function begin() {
        if (getComputedStyle(document.documentElement).getPropertyValue('--ink').trim()) start();
        else setTimeout(begin, 30);
    }

    function start() {

        const root = document.documentElement;
        const $ = (sel, from = document) => from.querySelector(sel);
        const $$ = (sel, from = document) => Array.from(from.querySelectorAll(sel));
        const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
        const media = query => window.matchMedia ? window.matchMedia(query) : { matches: false };
        // the part of the page a link points to, also when a viewer has rewritten the address
        const target = link => document.getElementById(link.hash.slice(1));
        const calm = media('(prefers-reduced-motion: reduce)').matches;
        const store = {
            get(key) { try { return localStorage.getItem(key); } catch (error) { return null; } },
            set(key, value) { try { localStorage.setItem(key, value); } catch (error) {} },
            drop(key) { try { localStorage.removeItem(key); } catch (error) {} }
        };

        // ---------------- colours for the canvases, read from the stylesheet ----------------
        const KINDS = ['see', 'learn', 'plan', 'build'];
        const ink = {};
        function readInk() {
            const css = getComputedStyle(root);
            ['bg', 'panel', 'raised', 'line', 'edge', 'ink', 'muted', 'now', ...KINDS].forEach(name => {
                ink[name] = css.getPropertyValue(`--${name}`).trim();
            });
        }

        // ---------------- one clock for everything that moves ----------------
        // step(dt, time) runs while el is on screen. With reduced motion, or once it has
        // answered false, it runs only for a few frames after wake(), so dragging still redraws.
        const tasks = [];
        let ticking = 0;
        let last = 0;

        function tick(now) {
            ticking = 0;
            const dt = Math.min(0.04, (now - last) / 1000 || 0.016);
            last = now;
            let more = false;
            tasks.forEach(task => {
                if (!task.near || ((calm || task.idle) && task.frames <= 0)) return;
                if (task.frames > 0) task.frames -= 1;
                task.idle = task.step(dt, now / 1000) === false;
                more = true;
            });
            if (more && !document.hidden) schedule();
        }
        function schedule() {
            if (!ticking) ticking = requestAnimationFrame(tick);
        }
        function addTask(el, step, margin = '80px') {
            const task = { step, near: !('IntersectionObserver' in window), frames: 2 };
            task.wake = (frames = 3) => { task.frames = Math.max(task.frames, frames); schedule(); };
            tasks.push(task);
            if ('IntersectionObserver' in window) {
                new IntersectionObserver(entries => {
                    task.near = entries[entries.length - 1].isIntersecting;
                    if (task.near) task.wake();
                }, { rootMargin: margin }).observe(el);
            }
            schedule();
            return task;
        }
        document.addEventListener('visibilitychange', () => { if (!document.hidden) schedule(); });

        // Sizes a canvas to its box and returns its context, scaled to CSS pixels.
        function fit(canvas, width, height) {
            const ratio = Math.min(2, window.devicePixelRatio || 1);
            const w = Math.round(width * ratio);
            const h = Math.round(height * ratio);
            if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
            const ctx = canvas.getContext('2d');
            ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
            return ctx;
        }

        // Drag helper: calls start() once the pointer has really moved, then move(), then end().
        // With touch-action: pan-y on the element, a vertical swipe still scrolls the page.
        function draggable(el, { start, move, end, slop = 6 }) {
            let from = null;
            let moved = false;
            el.addEventListener('dragstart', event => event.preventDefault());
            el.addEventListener('pointerdown', event => {
                if (event.button) return;
                from = { x: event.clientX, y: event.clientY, id: event.pointerId };
                moved = false;
            });
            el.addEventListener('pointermove', event => {
                if (!from || event.pointerId !== from.id) return;
                const dx = event.clientX - from.x;
                const dy = event.clientY - from.y;
                if (!moved) {
                    if (Math.hypot(dx, dy) < slop) return;
                    moved = true;
                    try { el.setPointerCapture(from.id); } catch (error) {}
                    start(event);
                }
                move(dx, dy, event);
            });
            const finish = event => {
                if (!from || event.pointerId !== from.id) return;
                from = null;
                if (moved) end(event);
            };
            el.addEventListener('pointerup', finish);
            el.addEventListener('pointercancel', finish);
            // a drag is not a click
            el.addEventListener('click', event => {
                if (!moved) return;
                event.preventDefault();
                event.stopImmediatePropagation();
                moved = false;
            }, true);
        }

        // ---------------- notice in the corner ----------------
        const note = $('#note');
        const noteText = $('#noteText');
        const noteAct = $('#noteAct');
        let noteTimer = 0;
        function say(text, action, time = 4200) {
            noteText.textContent = text;
            noteAct.hidden = !action;
            if (action) {
                noteAct.textContent = action.label;
                if (action.download) noteAct.setAttribute('download', 'Noah_Hathout_Resume.pdf');
                else noteAct.removeAttribute('download');
                if (action.open) { noteAct.target = '_blank'; noteAct.rel = 'noopener'; }
                else noteAct.removeAttribute('target');
            }
            note.hidden = true;
            void note.offsetWidth; // restart the entrance
            note.hidden = false;
            clearTimeout(noteTimer);
            noteTimer = setTimeout(() => { note.hidden = true; }, time);
        }
        $('#noteClose').addEventListener('click', () => { note.hidden = true; });

        let resumeTaken = false;
        $$('[data-resume]').forEach(link => link.addEventListener('click', () => {
            resumeTaken = true;
            say('Resume download started.', { label: 'Open it instead', open: true }, 7000);
        }));
        noteAct.addEventListener('click', () => { resumeTaken = true; setTimeout(() => { note.hidden = true; }, 200); });

        // ---------------- copy email ----------------
        function copy(text, done, blocked) {
            const byHand = () => {
                const box = document.createElement('textarea');
                box.value = text;
                box.style.cssText = 'position:fixed;top:0;opacity:0';
                document.body.append(box);
                box.select();
                let ok = false;
                try { ok = document.execCommand('copy'); } catch (error) {}
                box.remove();
                say(ok ? done : blocked);
            };
            if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(text).then(() => say(done), byHand);
            } else byHand();
        }
        function copyEmail() {
            const email = $('.contact__mail a').textContent.trim();
            copy(email, `Copied ${email}`, `Copying is blocked here. The address is ${email}`);
        }
        $$('[data-copy-email]').forEach(button => button.addEventListener('click', copyEmail));

        // ---------------- theme: dark unless the visitor picked light ----------------
        const themeButton = $('[data-theme-toggle]');
        const themeColor = $('meta[name="theme-color"]');
        function showTheme() {
            readInk();
            const light = root.classList.contains('light');
            themeColor.setAttribute('content', ink.bg);
            themeButton.setAttribute('aria-label', light ? 'Switch to dark theme' : 'Switch to light theme');
            themeButton.title = themeButton.getAttribute('aria-label');
            tasks.forEach(task => task.wake());
        }
        function flipTheme() {
            const light = root.classList.toggle('light');
            store.set('graph-theme', light ? 'light' : 'dark');
            showTheme();
        }
        // The second page keeps its theme under a key of its own and starts light. It gets
        // this page's theme on the way there, so the light does not change between the two.
        const handOver = event => {
            const link = event.target.closest && event.target.closest('a[href*="beyond.html"]');
            if (!link) return;
            if (root.classList.contains('light')) store.drop('darkmode'); else store.set('darkmode', 'active');
        };
        ['pointerdown', 'click', 'auxclick'].forEach(name => document.addEventListener(name, handOver, true));
        themeButton.addEventListener('click', flipTheme);
        showTheme();

        // ================================================================
        // Opening screen: blocks and wires
        // ================================================================
        const hero = $('#top');
        const graph = $('#graph');
        const graphSay = $('#graphSay');
        const graphReset = $('#graphReset');
        const me = $('#me');
        const heroCanvas = $('#heroCanvas');
        const narrow = media('(max-width: 999px)');
        const hint = graphSay.textContent;

        // Side by side: where each block sits, as a share of the graph's box. The middle column
        // is stacked with even gaps, because the wires to the right column run through them.
        const SPOTS = {
            see: [0.125, 0.13], learn: [0.115, 0.355], plan: [0.115, 0.58], build: [0.125, 0.805],
            pixelpose: [0.475, 0], pollux: [0.485, 0], tiltgolf: [0.47, 0],
            trashformerpro: [0.88, 0.2], trashformer: [0.888, 0.5], pira: [0.872, 0.79]
        };
        const MIDDLE = ['pixelpose', 'pollux', 'tiltgolf'];
        // Stacked: the four kinds run down the middle as rails, and every project taps its own.
        const SIDES = [['pollux', 'pixelpose', 'tiltgolf'], ['trashformerpro', 'trashformer', 'pira']];
        const RAIL = 9;
        const SAYS = {
            see: 'See: the projects that sense the world.',
            learn: 'Learn: the projects that run a trained model.',
            plan: 'Plan: the projects that work out where to go next.',
            build: 'Build: the projects with hardware of their own.'
        };

        const nodes = {};
        $$('.gn', graph).forEach(el => {
            const key = el.dataset.key;
            nodes[key] = {
                key, el, project: el.classList.contains('gn--proj'),
                x: 0, y: 0, vx: 0, vy: 0, ax: 0, ay: 0, w: 0, h: 0, moved: false, hit: 0
            };
        });
        const wires = [];
        function addWire(from, to, kind) {
            wires.push({
                from, to, kind,
                a: { x: 0, y: 0, vx: 0, vy: 0 }, b: { x: 0, y: 0, vx: 0, vy: 0 }, fresh: true,
                packets: from === 'noah' ? [Math.random()] : [Math.random() * 0.5, 0.5 + Math.random() * 0.5], pts: [], len: 1, lane: null, ly: 0, vy: 0,
                slotFrom: 0, slotTo: 0
            });
        }
        KINDS.forEach(kind => addWire('noah', kind, kind));
        Object.values(nodes).filter(n => n.project).forEach(n => {
            n.el.dataset.from.split(' ').forEach(kind => addWire(kind, n.key, kind));
        });

        let box = { x: 0, y: 0, w: 0, h: 0, cw: 0, ch: 0 };
        const source = { x: 0, y: 0 };
        let grown = calm ? 1 : 0;
        let focus = null;
        let held = null;
        let top = 3;
        let burst = 0; // seconds left of the rush of packets after a press on the portrait
        let stirred = true; // some block has moved, so the wires need a new shape

        // Reads the layout, then puts every block that was not dragged at its place.
        function placeGraph() {
            const isNarrow = narrow.matches;
            const all = Object.values(nodes);
            if (isNarrow) {
                // two columns with a gutter for the rails; the height follows from the blocks
                const w = graph.clientWidth;
                const gutter = clamp(w * 0.19, 60, 130);
                graph.style.setProperty('--card', `${Math.min(300, Math.floor((w - gutter) / 2))}px`);
                all.forEach(node => { node.w = node.el.offsetWidth; node.h = node.el.offsetHeight; });
                const caps = KINDS.map(kind => nodes[kind]);
                const capY = 46 + caps[0].h / 2;
                const start = 46 + caps[0].h + 66;
                let low = 0;
                SIDES.forEach((side, i) => {
                    let y = start + i * 24;
                    side.forEach(key => {
                        const node = nodes[key];
                        node.home = [w / 2 + (i ? 1 : -1) * (gutter + node.w) / 2, y + node.h / 2];
                        y += node.h + 16;
                    });
                    low = Math.max(low, y);
                });
                const slack = (w - caps.reduce((sum, c) => sum + c.w, 0)) / 3;
                let x = 0;
                caps.forEach(c => { c.home = [x + c.w / 2, capY]; x += c.w + slack; });
                graph.style.height = `${Math.round(low + 46)}px`;
                box.gutter = gutter;
                box.railTop = 46 + caps[0].h + 44;
            } else {
                graph.style.removeProperty('height');
                all.forEach(node => { node.w = node.el.offsetWidth; node.h = node.el.offsetHeight; });
            }
            const h = hero.getBoundingClientRect();
            const g = graph.getBoundingClientRect();
            const m = me.getBoundingClientRect();
            const changed = box.w !== g.width || box.narrow !== isNarrow;
            box = { ...box, x: g.left - h.left, y: g.top - h.top, w: g.width, h: g.height, cw: h.width, ch: h.height, narrow: isNarrow };
            if (isNarrow) { source.x = box.x + box.w / 2; source.y = box.y + 8; }
            else { source.x = m.right - h.left + 2; source.y = m.top - h.top + m.height / 2; }
            if (!isNarrow) {
                const room = box.h - 62;
                const gap = (room - 14 - MIDDLE.reduce((sum, key) => sum + nodes[key].h, 0)) / 2;
                let y = 14;
                all.forEach(node => { node.home = [SPOTS[node.key][0] * box.w, SPOTS[node.key][1] * box.h]; });
                MIDDLE.forEach(key => { nodes[key].home[1] = y + nodes[key].h / 2; y += nodes[key].h + gap; });
            }
            all.forEach(node => {
                if (changed) node.moved = false;
                if (node.moved) return;
                [node.ax, node.ay] = node.home;
                keepIn(node);
                if (!graph.classList.contains('is-ready') || changed) { node.x = node.ax; node.y = node.ay; }
            });
            if (changed) graphReset.hidden = true;
            // wires that share a block meet it side by side
            const along = isNarrow ? 'ax' : 'ay';
            [['to', 'slotTo'], ['from', 'slotFrom']].forEach(([end, slot]) => {
                const other = end === 'to' ? 'from' : 'to';
                Object.keys(nodes).concat('noah').forEach(key => {
                    const list = wires.filter(w => w[end] === key);
                    list.sort((p, q) => (nodes[p[other]]?.[along] ?? 0) - (nodes[q[other]]?.[along] ?? 0));
                    list.forEach((w, i) => { w[slot] = (i - (list.length - 1) / 2) * 11; });
                });
            });
            wires.forEach(w => { if (changed) w.fresh = true; });
            stirred = true;
            graph.classList.add('is-ready');
            heroTask?.wake(4);
        }
        function keepIn(node) {
            const top = box.narrow ? 0 : 6;
            node.ax = clamp(node.ax, node.w / 2, box.w - node.w / 2);
            node.ay = clamp(node.ay, node.h / 2 + top, box.h - node.h / 2 - (box.narrow ? 46 : 56));
        }

        const sideOf = node => (node.x < box.w / 2 ? -1 : 1);
        function endpoints(w) {
            const to = nodes[w.to];
            const from = nodes[w.from];
            const p = {};
            if (!from) {
                p.x0 = source.x + (box.narrow ? w.slotFrom : 0); p.y0 = source.y + (box.narrow ? 4 : w.slotFrom * 1.6);
            } else if (box.narrow) { p.x0 = box.x + from.x; p.y0 = box.y + from.y + from.h / 2 + 3; }
            else { p.x0 = box.x + from.x + from.w / 2 + 3; p.y0 = box.y + from.y + w.slotFrom; }
            if (!box.narrow) { p.x1 = box.x + to.x - to.w / 2 - 4; p.y1 = box.y + to.y + w.slotTo; }
            else if (!from) { p.x1 = box.x + to.x; p.y1 = box.y + to.y - to.h / 2 - 4; }
            else { p.x1 = box.x + to.x - sideOf(to) * (to.w / 2 + 4); p.y1 = box.y + to.y - to.h * 0.12 + w.slotTo * 1.15; }
            return p;
        }
        const curve = (q, t) => {
            const u = 1 - t;
            const k0 = u * u * u, k1 = 3 * u * u * t, k2 = 3 * u * t * t, k3 = t * t * t;
            return [k0 * q[0] + k1 * q[2] + k2 * q[4] + k3 * q[6], k0 * q[1] + k1 * q[3] + k2 * q[5] + k3 * q[7]];
        };
        function reachOf(p) {
            const far = Math.hypot(p.x1 - p.x0, p.y1 - p.y0);
            return [clamp(far * 0.45, 34, 190), Math.min(16, far * 0.05)];
        }

        // Side by side only: a wire that would pass behind another block takes the nearest gap
        // between the blocks instead. Wires in the same gap run next to each other.
        function findLanes() {
            const groups = {};
            wires.forEach(w => {
                w.goLane = null;
                const from = nodes[w.from];
                if (box.narrow || !from) return;
                const to = nodes[w.to];
                const p = w.p;
                const [reach, sag] = reachOf(p);
                const q = [p.x0, p.y0, p.x0 + reach, p.y0 + sag, p.x1 - reach, p.y1 + sag, p.x1, p.y1].map((v, i) => v - (i % 2 ? box.y : box.x));
                const between = Object.values(nodes).filter(n => n !== from && n !== to
                    && n.x + n.w / 2 > q[0] + 10 && n.x - n.w / 2 < q[6] - 10);
                let blocked = false;
                for (let i = 1; i < 24 && !blocked; i += 1) {
                    const [x, y] = curve(q, i / 24);
                    blocked = between.some(n => Math.abs(x - n.x) < n.w / 2 + 3 && Math.abs(y - n.y) < n.h / 2 + 3);
                }
                if (!blocked) return;
                const spans = between.map(n => [n.y - n.h / 2 - 5, n.y + n.h / 2 + 5]).sort((a, b) => a[0] - b[0]);
                const gaps = [];
                let edge = -30;
                spans.forEach(([a, b]) => { if (a - edge > 12) gaps.push([edge, a]); edge = Math.max(edge, b); });
                if (box.h - 48 - edge > 12) gaps.push([edge, box.h - 48]); // the hint sits below that
                const want = q[1] * 0.4 + q[7] * 0.6;
                const miss = gap => Math.max(gap[0] - want, want - gap[1], 0) + (gap[1] - gap[0] < 26 ? 60 : 0) + (gap[0] < 0 ? 70 : 0);
                const gap = gaps.sort((a, b) => miss(a) - miss(b))[0];
                if (!gap) return;
                w.goLane = {
                    a: box.x + Math.max(q[0] + 14, Math.min(...between.map(n => n.x - n.w / 2)) - 16),
                    b: box.x + Math.min(q[6] - 14, Math.max(...between.map(n => n.x + n.w / 2)) + 16)
                };
                const key = gap.map(Math.round).join();
                (groups[key] = groups[key] || { gap, list: [] }).list.push(w);
            });
            Object.values(groups).forEach(({ gap, list }) => {
                list.sort((v, w) => nodes[v.to].y - nodes[w.to].y || nodes[v.from].y - nodes[w.from].y);
                const pitch = Math.min(9, (gap[1] - gap[0] - 8) / Math.max(1, list.length - 1));
                list.forEach((w, i) => { w.goLane.y = box.y + (gap[0] + gap[1]) / 2 + (i - (list.length - 1) / 2) * pitch; });
            });
        }

        // Each wire is one to three pieces: curves (8 numbers) and straight runs (4 numbers).
        // The loose parts hang on springs, so a wire swings when its block moves.
        function shapeWire(w, dt) {
            const p = w.p;
            const [reach, sag] = reachOf(p);
            let moving = false;
            const spring = (c, gx, gy) => {
                if (w.fresh || calm) { c.x = gx; c.y = gy; c.vx = c.vy = 0; return; }
                c.vx += ((gx - c.x) * 120 - c.vx * 8) * dt;
                c.vy += ((gy - c.y) * 120 - c.vy * 8) * dt;
                c.x += c.vx * dt;
                c.y += c.vy * dt;
                if (Math.abs(c.vx) + Math.abs(c.vy) > 0.5 || Math.hypot(gx - c.x, gy - c.y) > 0.2) moving = true;
            };
            const lane = w.goLane;
            if (box.narrow && w.from !== 'noah') {
                const rail = box.x + box.w / 2 + (KINDS.indexOf(w.kind) - 1.5) * RAIL;
                const top = box.y + box.railTop;
                const dir = sideOf(nodes[w.to]);
                const y = Math.max(p.y1, top + 12);
                const c = Math.min(10, Math.abs(p.x1 - rail) * 0.6);
                w.tap = [rail, y - c];
                w.parts = [
                    [p.x0, p.y0, p.x0, p.y0 + 26, rail, top - 24, rail, top],
                    [rail, top, rail, y - c],
                    [rail, y - c, rail, y - c * 0.4, rail + dir * c * 0.4, y, rail + dir * c, y],
                    [rail + dir * c, y, p.x1, y]
                ];
            } else if (lane) {
                if (!w.lane) { w.ly = lane.y; w.vy = 0; }
                if (calm || w.fresh) w.ly = lane.y;
                w.vy += ((lane.y - w.ly) * 120 - w.vy * 9) * dt;
                w.ly += w.vy * dt;
                if (Math.abs(w.vy) > 0.5 || Math.abs(lane.y - w.ly) > 0.2) moving = true;
                const r0 = (lane.a - p.x0) * 0.55, r1 = (p.x1 - lane.b) * 0.55;
                w.parts = [
                    [p.x0, p.y0, p.x0 + r0, p.y0, lane.a - r0, w.ly, lane.a, w.ly],
                    [lane.a, w.ly, lane.b, w.ly],
                    [lane.b, w.ly, lane.b + r1, w.ly, p.x1 - r1, p.y1, p.x1, p.y1]
                ];
                w.a.x = p.x0 + reach; w.a.y = p.y0 + sag; w.b.x = p.x1 - reach; w.b.y = p.y1 + sag;
            } else {
                if (box.narrow) {
                    const drop = Math.max(14, (p.y1 - p.y0) * 0.6);
                    spring(w.a, p.x0, p.y0 + drop);
                    spring(w.b, p.x1, p.y1 - drop);
                } else {
                    spring(w.a, p.x0 + reach, p.y0 + sag);
                    spring(w.b, p.x1 - reach, p.y1 + sag);
                }
                w.parts = [[p.x0, p.y0, w.a.x, w.a.y, w.b.x, w.b.y, p.x1, p.y1]];
            }
            w.lane = lane;
            w.fresh = false;
            // points along it, for the packets
            const pts = [];
            let len = 0;
            w.parts.forEach(q => {
                const n = q.length === 4 ? 1 : 14;
                for (let i = pts.length ? 1 : 0; i <= n; i += 1) {
                    const [x, y] = q.length === 4 ? [q[0] + (q[2] - q[0]) * i / n, q[1] + (q[3] - q[1]) * i / n] : curve(q, i / n);
                    if (pts.length) len += Math.hypot(x - pts[pts.length - 1][0], y - pts[pts.length - 1][1]);
                    pts.push([x, y, len]);
                }
            });
            w.pts = pts;
            w.len = Math.max(1, len);
            return moving;
        }
        // the spot at share t of a wire, and its direction there
        function at(w, t) {
            const goal = clamp(t, 0, 1) * w.len;
            let i = 1;
            while (i < w.pts.length - 1 && w.pts[i][2] < goal) i += 1;
            const [x0, y0, d0] = w.pts[i - 1], [x1, y1, d1] = w.pts[i];
            const f = d1 > d0 ? (goal - d0) / (d1 - d0) : 0;
            return [x0 + (x1 - x0) * f, y0 + (y1 - y0) * f, Math.atan2(y1 - y0, x1 - x0)];
        }
        const lit = w => !focus || w.to === focus || w.from === focus
            || (w.from === 'noah' && nodes[focus].project && nodes[focus].el.dataset.from.split(' ').includes(w.to));

        function packet(ctx, x, y, angle, size) {
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(angle);
            ctx.fillRect(-size, -size * 0.45, size * 2, size * 0.9);
            ctx.restore();
        }

        function stepHero(dt) {
            const ctx = fit(heroCanvas, box.cw, box.ch);
            ctx.clearRect(0, 0, box.cw, box.ch);
            if (grown < 1) grown = Math.min(1, grown + dt / 1.5);
            burst = Math.max(0, burst - dt);
            Object.values(nodes).forEach(node => {
                const k = held === node ? 420 : 150;
                const c = held === node ? 34 : 15;
                if (calm) {
                    if (node.x !== node.ax || node.y !== node.ay) stirred = true;
                    node.x = node.ax; node.y = node.ay;
                } else {
                    node.vx += ((node.ax - node.x) * k - node.vx * c) * dt;
                    node.vy += ((node.ay - node.y) * k - node.vy * c) * dt;
                    node.x += node.vx * dt;
                    node.y += node.vy * dt;
                    if (Math.abs(node.vx) + Math.abs(node.vy) > 0.4) stirred = true;
                }
                const place = `translate3d(${(node.x - node.w / 2).toFixed(1)}px, ${(node.y - node.h / 2).toFixed(1)}px, 0)`;
                if (place !== node.place) { node.place = place; node.el.style.transform = place; }
                if (node.hit > 0) {
                    node.hit -= dt;
                    if (node.hit <= 0) node.el.classList.remove('is-hit');
                }
            });
            if (stirred) {
                wires.forEach(w => { w.p = endpoints(w); });
                findLanes();
                stirred = wires.filter(w => shapeWire(w, dt)).length > 0;
            }
            ctx.lineCap = 'round';
            [false, true].forEach(front => wires.forEach(w => {
                const on = lit(w);
                if (on !== front) return;
                const strong = on && focus;
                const trunk = w.from === 'noah';
                const railed = box.narrow && !trunk;
                const g = clamp(trunk ? grown * 2.2 : grown * 2.2 - 1.1, 0, 1);
                if (!g) return;
                ctx.globalAlpha = on ? (strong || railed ? 1 : 0.8) : railed ? 0.07 : 0.16;
                ctx.strokeStyle = ink[w.kind];
                ctx.lineWidth = strong ? 3 : trunk ? 2.4 : railed ? 2.2 : 1.9;
                ctx.beginPath();
                w.parts.forEach((q, i) => {
                    if (!i) ctx.moveTo(q[0], q[1]);
                    if (q.length === 4) ctx.lineTo(q[2], q[3]);
                    else ctx.bezierCurveTo(q[2], q[3], q[4], q[5], q[6], q[7]);
                });
                if (g < 1) ctx.setLineDash([g * w.len, 9999]);
                ctx.stroke();
                ctx.setLineDash([]);
                if (g < 1) return;
                // sockets
                ctx.fillStyle = ink[w.kind];
                ctx.beginPath();
                ctx.arc(w.p.x1, w.pts[w.pts.length - 1][1], strong ? 5 : 4, 0, 7);
                if (!trunk) { ctx.moveTo(w.p.x0 + 4, w.p.y0); ctx.arc(w.p.x0, w.p.y0, 4, 0, 7); }
                if (railed) { ctx.moveTo(w.tap[0] + 3, w.tap[1]); ctx.arc(w.tap[0], w.tap[1], 3, 0, 7); }
                ctx.fill();
                ctx.globalAlpha = on ? 1 : 0.16;
                const speed = (strong ? 260 : 105) * (1 + burst * 4.5) / Math.max(90, w.len);
                w.packets.forEach((t, i) => {
                    if (!calm) t += speed * dt;
                    if (t > 1) {
                        t -= 1;
                        const node = nodes[w.to];
                        if ((node.project || burst) && on) {
                            node.hit = 0.16;
                            node.el.style.setProperty('--hit', `var(--${w.kind})`);
                            node.el.classList.add('is-hit');
                        }
                    }
                    w.packets[i] = t;
                    const [x, y, angle] = at(w, t);
                    packet(ctx, x, y, angle, strong || burst > 0.3 ? 7 : 5.5);
                });
            }));
            ctx.globalAlpha = 1;
            // the socket the four wires come out of: the portrait's edge, or a bar under the buttons
            ctx.fillStyle = box.narrow ? ink.edge : ink.panel;
            ctx.strokeStyle = ink.edge;
            ctx.lineWidth = 2;
            ctx.beginPath();
            if (box.narrow) ctx.rect(source.x - 29, source.y - 6, 58, 11);
            else ctx.rect(source.x - 1, source.y - 36, 9, 72);
            ctx.fill();
            ctx.stroke();
        }

        function setFocus(key) {
            focus = key;
            const on = new Set();
            if (key) {
                wires.filter(lit).forEach(w => { on.add(w.to); on.add(w.from); });
            }
            Object.values(nodes).forEach(n => n.el.classList.toggle('is-lit', on.has(n.key)));
            graph.classList.toggle('has-focus', Boolean(key));
            if (!key) graphSay.textContent = hint;
            else if (nodes[key].project) graphSay.textContent = $(`#${key} .what`).textContent;
            else graphSay.textContent = SAYS[key];
            heroTask?.wake();
        }

        let pinned = null;
        function pin(key) {
            pinned = key;
            Object.values(nodes).forEach(n => { if (!n.project) n.el.setAttribute('aria-pressed', String(n.key === key)); });
            setFocus(key);
        }
        Object.values(nodes).forEach(node => {
            const { el, key } = node;
            let base = null;
            draggable(el, {
                start() {
                    held = node;
                    base = { x: node.ax, y: node.ay, pull: [] };
                    // blocks wired to this one lean after it a little
                    wires.forEach(w => {
                        const other = w.from === key ? nodes[w.to] : w.to === key ? nodes[w.from] : null;
                        if (other) base.pull.push({ other, x: other.ax, y: other.ay });
                    });
                    top += 1;
                    el.style.zIndex = top; // the last block moved stays on top
                    el.classList.add('is-held');
                    setFocus(key);
                },
                move(dx, dy) {
                    node.ax = base.x + dx;
                    node.ay = base.y + dy;
                    keepIn(node);
                    const px = (node.ax - base.x) * 0.09;
                    const py = (node.ay - base.y) * 0.09;
                    base.pull.forEach(p => { p.other.ax = p.x + px; p.other.ay = p.y + py; });
                    heroTask.wake();
                },
                end() {
                    base.pull.forEach(p => { p.other.ax = p.x; p.other.ay = p.y; });
                    // stacked, a project goes back to its side of the rails, or over to the other
                    if (box.narrow && node.project) node.ax = box.w / 2 + sideOf(node) * (box.gutter + node.w) / 2;
                    held = null;
                    node.moved = true;
                    if (!calm && !box.narrow) { node.ax += node.vx * 0.07; node.ay += node.vy * 0.07; keepIn(node); }
                    el.classList.remove('is-held');
                    graphReset.hidden = false;
                    setFocus(pinned);
                }
            });
            el.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse' && !held) setFocus(key); });
            el.addEventListener('pointerleave', event => { if (event.pointerType === 'mouse' && !held) setFocus(pinned); });
            el.addEventListener('focus', () => { if (el.matches(':focus-visible')) setFocus(key); });
            el.addEventListener('blur', () => { if (!held) setFocus(pinned); });
            el.addEventListener('click', () => {
                if (node.project) { setFocus(key); setTimeout(() => setFocus(pinned), 900); }
                else pin(pinned === key ? null : key);
            });
        });
        document.addEventListener('keydown', event => { if (event.key === 'Escape' && pinned) pin(null); });
        function tidy() {
            Object.values(nodes).forEach(n => { n.moved = false; });
            pin(null);
            placeGraph();
            graphReset.hidden = true;
        }
        graphReset.addEventListener('click', tidy);
        me.addEventListener('click', () => {
            burst = 1.6;
            me.classList.remove('is-sending');
            void me.offsetWidth;
            me.classList.add('is-sending');
            heroTask.wake();
        });

        let heroTask = null;
        placeGraph();
        heroTask = addTask(hero, stepHero, '0px');

        // the Pollux block shows its clip
        const heroClip = $('.gn--big video');
        if (!calm && 'IntersectionObserver' in window) {
            new IntersectionObserver(entries => {
                if (entries[entries.length - 1].isIntersecting) {
                    if (!heroClip.getAttribute('src')) heroClip.src = heroClip.dataset.src;
                    heroClip.play().catch(() => {});
                } else heroClip.pause();
            }).observe(heroClip);
        }

        // ================================================================
        // Clips: load near the screen, play on screen once their block is on
        // ================================================================
        const clips = $$('.clip').filter(b => $('video', b)).map(el => {
            const video = $('video', el);
            const button = $('.clip__btn', el);
            const clip = { el, video, wanted: !calm, visible: false, block: el.closest('.block') };
            clip.update = () => {
                const on = clip.wanted && clip.visible && clip.block.classList.contains('is-on');
                if (on) {
                    if (!video.getAttribute('src')) video.src = video.dataset.src;
                    video.play().catch(() => {});
                } else video.pause();
                el.classList.toggle('is-paused', !clip.wanted);
                button.setAttribute('aria-label', `${clip.wanted ? 'Pause' : 'Play'} the ${button.dataset.name} clip`);
            };
            button.hidden = false;
            button.addEventListener('click', () => { clip.wanted = !clip.wanted; clip.update(); });
            clip.update();
            return clip;
        });
        if ('IntersectionObserver' in window) {
            const watch = new IntersectionObserver(entries => entries.forEach(entry => {
                const clip = clips.find(c => c.el === entry.target);
                clip.visible = entry.isIntersecting;
                clip.update();
            }), { rootMargin: '60px 0px' });
            clips.forEach(c => watch.observe(c.el));
        } else clips.forEach(c => { c.visible = true; });

        // ================================================================
        // The wire down the page
        // ================================================================
        const svg = $('#wire');
        const SVG = 'http://www.w3.org/2000/svg';
        const stops = $$('[data-node]').map(el => ({
            el, dot: el.classList.contains('port'), start: el.id === 'cue',
            block: el.classList.contains('block'), jump: 'jump' in el.dataset,
            fin: Number(el.dataset.in ?? 0.5), fout: Number(el.dataset.out ?? 0.5)
        }));
        stops.forEach(s => {
            if (!s.block) return;
            s.el.style.setProperty('--in', s.fin);
            s.el.style.setProperty('--out', s.fout);
        });
        stops[stops.length - 1].el.classList.add('is-last');
        const segments = stops.slice(1).map(() => {
            const base = document.createElementNS(SVG, 'path');
            const over = document.createElementNS(SVG, 'path');
            over.setAttribute('class', 'wire__lit');
            svg.append(base, over);
            return { base, over, shown: -1 };
        });
        const runners = Array.from({ length: calm ? 0 : 16 }, () => {
            const r = document.createElementNS(SVG, 'rect');
            r.setAttribute('x', -7); r.setAttribute('y', -3);
            r.setAttribute('width', 14); r.setAttribute('height', 6); r.setAttribute('rx', 1.5);
            r.setAttribute('visibility', 'hidden');
            svg.append(r);
            return r;
        });
        const headDot = document.createElementNS(SVG, 'circle');
        headDot.setAttribute('r', 6);
        headDot.setAttribute('visibility', 'hidden');
        svg.append(headDot);

        let pageH = 0;
        let viewH = window.innerHeight;
        let reached = -1;

        function layWire() {
            viewH = window.innerHeight;
            pageH = root.scrollHeight;
            const sy = window.scrollY;
            const heroBox = hero.getBoundingClientRect();
            // read
            stops.forEach(s => {
                const r = s.el.getBoundingClientRect();
                if (s.start) {
                    const x = r.width ? r.left + 12 : heroBox.left + heroBox.width / 2;
                    s.in = s.out = [x, heroBox.bottom + sy];
                    s.top = s.bottom = s.in[1];
                } else if (s.dot) {
                    const x = r.left + r.width / 2;
                    s.in = [x, r.top + sy + 1];
                    s.out = [x, r.bottom + sy - 1];
                    s.top = s.in[1]; s.bottom = s.out[1];
                } else {
                    s.in = [r.left + r.width * s.fin, r.top + sy - 5];
                    s.out = [r.left + r.width * s.fout, r.bottom + sy + 5];
                    s.top = r.top + sy; s.bottom = r.bottom + sy;
                    s.sideIn = s.sideOut = false;
                }
                s.rect = { left: r.left, right: r.right };
            });
            roleTops = roles.map(role => role.getBoundingClientRect().top + sy);
            // a block on the same row is reached sideways
            stops.forEach((s, i) => {
                s.at = s.top + (s.block ? 30 : 0);
                const before = stops[i - 1];
                if (!before || !before.block || !s.block || s.top >= before.bottom) return;
                before.sideOut = s.sideIn = true;
                before.out = [before.rect.right + 5, before.top + 72];
                s.in = [s.rect.left - 5, s.top + 72];
                s.at = before.at + 110;
            });
            // write
            stops.forEach(s => {
                if (!s.block) return;
                s.el.classList.toggle('side-in', Boolean(s.sideIn));
                s.el.classList.toggle('side-out', Boolean(s.sideOut));
            });
            segments.forEach((seg, i) => {
                const a = stops[i];
                const b = stops[i + 1];
                const [x0, y0] = a.out;
                const [x1, y1] = b.in;
                const side = a.sideOut;
                const pull = side ? (x1 - x0) * 0.5 : 0;
                const turn = (xa, ya, xb, yb) => { const p = Math.max(18, (yb - ya) * 0.55); return `C${xa} ${ya + p} ${xb} ${yb - p} ${xb} ${yb}`; };
                // over a long way the wire crosses in the gap beside the block, not through the text
                const long = y1 - y0 > 150 && a.dot !== b.dot;
                const path = !long ? turn(x0, y0, x1, y1)
                    : a.dot ? `V${y1 - 58}${turn(x0, y1 - 58, x1, y1)}` : `${turn(x0, y0, x1, y0 + 58)}V${y1}`;
                seg.jump = b.jump;
                const d = b.jump ? `M${x1} ${y1 - 1}V${y1}` : side
                    ? `M${x0} ${y0}C${x0 + pull} ${y0} ${x1 - pull} ${y1} ${x1} ${y1}`
                    : `M${x0} ${y0}${path}`;
                seg.base.setAttribute('d', d);
                seg.over.setAttribute('d', d);
                seg.len = seg.over.getTotalLength();
                seg.from = side ? a.at + 20 : a.bottom;
                seg.to = b.at - (side ? 0 : b.block ? 30 : 0);
                if (seg.to <= seg.from) seg.to = seg.from + 1;
                seg.y0 = Math.min(y0, y1) - 20;
                seg.y1 = Math.max(y0, y1) + 20;
                seg.pts = [];
                const n = 24;
                for (let k = 0; k <= n; k += 1) {
                    const p = seg.over.getPointAtLength(seg.len * k / n);
                    seg.pts.push(p.x, p.y);
                }
                seg.base.setAttribute('visibility', seg.jump ? 'hidden' : 'visible');
                seg.shown = -1;
            });
            reached = -1;
            follow();
        }
        function along(seg, s) {
            const f = clamp(s / seg.len, 0, 0.9999) * 24;
            const k = Math.floor(f);
            const u = f - k;
            const [x0, y0, x1, y1] = [seg.pts[k * 2], seg.pts[k * 2 + 1], seg.pts[k * 2 + 2], seg.pts[k * 2 + 3]];
            return [x0 + (x1 - x0) * u, y0 + (y1 - y0) * u, Math.atan2(y1 - y0, x1 - x0) * 180 / Math.PI];
        }

        function switchOn(s) {
            s.on = true;
            s.el.classList.add('is-on');
            if (!s.block) return;
            clips.forEach(c => { if (c.block === s.el) c.update(); });
            if (s.el.id === 'try-pollux') simTask?.wake();
        }

        // Moves the lit end of the wire to follow the scroll, and switches blocks on.
        function follow() {
            const y = window.scrollY;
            const left = pageH - viewH - y;
            const line = y + viewH * (0.7 + 0.32 * clamp(1 - left / (viewH * 0.8), 0, 1));
            const head = calm ? Infinity : Math.max(line, reached);
            reached = head; // the wire stays lit once it has been drawn
            stops.forEach(s => { if (!s.on && head >= s.at) switchOn(s); });
            let tip = null;
            segments.forEach((seg, i) => {
                const part = clamp((head - seg.from) / (seg.to - seg.from), 0, 1);
                seg.part = part;
                if (part === seg.shown) return;
                seg.shown = part;
                const n = seg.len * part;
                seg.over.setAttribute('stroke-dasharray', part >= 1 ? 'none' : `${n} ${seg.len + 10}`);
                seg.over.setAttribute('visibility', part > 0 && !seg.jump ? 'visible' : 'hidden');
                if (part > 0 && part < 1 && !seg.jump) tip = along(seg, n);
            });
            if (segments.some(seg => seg.part > 0 && seg.part < 1)) {
                if (tip) { headDot.setAttribute('cx', tip[0]); headDot.setAttribute('cy', tip[1]); }
                headDot.setAttribute('visibility', 'visible');
            } else headDot.setAttribute('visibility', 'hidden');
            followRoles(y);
        }

        let scrollAsked = false;
        window.addEventListener('scroll', () => {
            if (scrollAsked) return;
            scrollAsked = true;
            requestAnimationFrame(() => { scrollAsked = false; follow(); });
        }, { passive: true });

        // packets on the page wire: they drift on their own and hurry when the page moves
        const GAP = 170;
        let drift = 0;
        let seenY = window.scrollY;
        const wireTask = { near: !calm, frames: 0, wake() { schedule(); } };
        wireTask.step = dt => {
            const y = window.scrollY;
            drift += dt * 80 + clamp((y - seenY) * 0.45, -60, 60);
            seenY = y;
            let used = 0;
            for (let i = 0; i < segments.length && used < runners.length; i += 1) {
                const seg = segments[i];
                if (!seg.part || seg.jump || seg.y1 < y || seg.y0 > y + viewH) continue;
                const end = seg.len * seg.part;
                const turns = Math.floor(drift / GAP);
                let k = 0;
                for (let s = drift - turns * GAP; s < end && used < runners.length; s += GAP, k += 1) {
                    const [x, py, angle] = along(seg, s);
                    const r = runners[used];
                    r.setAttribute('transform', `translate(${x.toFixed(1)} ${py.toFixed(1)}) rotate(${angle.toFixed(1)})`);
                    const kind = KINDS[(((k - turns + i) % 4) + 4) % 4];
                    if (r.kind !== kind) { r.kind = kind; r.setAttribute('class', kind); }
                    if (!r.shown) { r.shown = true; r.setAttribute('visibility', 'visible'); }
                    used += 1;
                }
            }
            for (; used < runners.length; used += 1) {
                const r = runners[used];
                if (r.shown) { r.shown = false; r.setAttribute('visibility', 'hidden'); }
            }
        };
        tasks.push(wireTask);

        // ================================================================
        // Experience: the playhead follows the role being read
        // ================================================================
        const playhead = $('#playhead');
        const runs = $$('.run');
        const roles = runs.map(target);
        let current = -1;
        let roleTops = [];
        function followRoles(y) {
            const line = y + viewH * 0.42;
            let now = 0;
            roleTops.forEach((top, i) => { if (top < line) now = i; });
            if (now === current) return;
            current = now;
            runs.forEach((run, i) => run.classList.toggle('is-now', i === now));
            const css = runs[now].style;
            const month = Number(css.getPropertyValue('--a')) + Number(css.getPropertyValue('--n')) / 2;
            playhead.style.transform = `translateX(${(month / 84 * 100).toFixed(2)}%)`;
        }

        // ================================================================
        // Table toy: a small robot covers a table while its range rays keep it
        // off the obstacles. Hand-written rules, drawn for this page.
        // ================================================================
        let simTask = null;
        (() => {
            const stage = $('#simStage');
            const panel = $('#try-pollux');
            const canvas = $('#simCanvas');
            const layer = $('#simThings');
            const pct = $('#simPct');
            const bar = $('#simBar');
            const nowEl = $('#simNow');
            const playButton = $('#simPlay');
            const CELL = 12;
            const MAX = 9;
            let W = 0, H = 0, cols = 0, rows = 0, R = 22;
            let covered, known, blocked, dist, prev, skip, trail;
            let goal = -1, goalFor = 0, spareGoal = -1, best = -1; // best: the nearest ground still to cover
            const table = { x0: 0, y0: 0, x1: 0, y1: 0 };
            const bot = { x: 0, y: 0, a: 0, w: 0 };
            const things = [];
            let path = [];
            let think = 0;
            let playing = !calm;
            let fast = false;
            let done = 0;
            let rays = [];
            let count = 0;
            let label = '';
            let shownPct = -1, shownLabel = '', since = 0;

            const cellOf = (x, y) => Math.floor((y - table.y0) / CELL) * cols + Math.floor((x - table.x0) / CELL);
            const centre = i => [table.x0 + (i % cols + 0.5) * CELL, table.y0 + (Math.floor(i / cols) + 0.5) * CELL];

            function setup() {
                const r = stage.getBoundingClientRect();
                W = r.width; H = r.height;
                R = W < 560 ? 18 : 22;
                const rim = W < 560 ? 16 : 26;
                cols = Math.floor((W - rim * 2) / CELL);
                rows = Math.floor((H - rim * 2) / CELL);
                table.x0 = (W - cols * CELL) / 2; table.x1 = table.x0 + cols * CELL;
                table.y0 = (H - rows * CELL) / 2; table.y1 = table.y0 + rows * CELL;
                const n = cols * rows;
                known = new Uint8Array(n);
                blocked = new Uint8Array(n);
                dist = new Int32Array(n);
                prev = new Int32Array(n);
                trail = document.createElement('canvas');
                fresh();
            }
            function fresh() {
                covered = new Uint8Array(cols * rows);
                skip = new Uint8Array(cols * rows); // spots given up on
                goal = -1;
                known.fill(0);
                count = 0;
                path = [];
                think = 0;
                done = 0;
                bot.x = table.x0 + R + 10; bot.y = table.y1 - R - 10; bot.a = -Math.PI / 2; bot.w = 0;
                const ratio = Math.min(2, window.devicePixelRatio || 1);
                trail.width = Math.round(W * ratio); trail.height = Math.round(H * ratio);
                trail.getContext('2d').setTransform(ratio, 0, 0, ratio, 0, 0);
                show();
            }

            // ---- obstacles are real buttons: drag them, or focus one and use the arrow keys ----
            function placeThing(t) {
                t.x = clamp(t.x, table.x0 + t.r, table.x1 - t.r);
                t.y = clamp(t.y, table.y0 + t.r, table.y1 - t.r);
                t.el.style.transform = `translate(${t.x - t.r}px, ${t.y - t.r}px)`;
            }
            function forget(t) {
                for (let i = 0; i < known.length; i += 1) {
                    const [x, y] = centre(i);
                    if (Math.hypot(x - t.x, y - t.y) < t.r * 1.5 + CELL) known[i] = 0;
                }
                think = 0;
                skip.fill(0);
                if (done) done = 0;
            }
            function addThing(x, y, r, round) {
                if (things.length >= (W < 560 ? 6 : MAX)) { removeThing(things[0]); }
                const el = document.createElement('button');
                el.type = 'button';
                el.className = `thing${round ? ' thing--round' : ''}`;
                el.style.width = el.style.height = `${r * 2}px`;
                el.setAttribute('aria-label', `${round ? 'Cup' : 'Box'}: drag, or move with the arrow keys. Delete removes it.`);
                const t = { el, x, y, r, round };
                things.push(t);
                layer.append(el);
                placeThing(t);
                let base = null;
                draggable(el, {
                    slop: 2,
                    start() { base = [t.x, t.y]; el.classList.add('is-held'); },
                    move(dx, dy) { forget(t); t.x = base[0] + dx; t.y = base[1] + dy; placeThing(t); simTask.wake(); },
                    end() { el.classList.remove('is-held'); think = 0; }
                });
                el.addEventListener('keydown', event => {
                    const step = { ArrowLeft: [-14, 0], ArrowRight: [14, 0], ArrowUp: [0, -14], ArrowDown: [0, 14] }[event.key];
                    if (step) {
                        event.preventDefault();
                        forget(t); t.x += step[0]; t.y += step[1]; placeThing(t); simTask.wake();
                    } else if (event.key === 'Delete' || event.key === 'Backspace') {
                        event.preventDefault();
                        removeThing(t); $('#simAdd').focus(); simTask.wake();
                    }
                });
                think = 0;
                return t;
            }
            function removeThing(t) {
                forget(t);
                things.splice(things.indexOf(t), 1);
                t.el.remove();
            }
            // distance from a point to the outside of an obstacle, negative inside
            function gapTo(t, x, y) {
                if (t.round) return Math.hypot(x - t.x, y - t.y) - t.r;
                const dx = Math.abs(x - t.x) - t.r;
                const dy = Math.abs(y - t.y) - t.r;
                return dx > 0 && dy > 0 ? Math.hypot(dx, dy) : Math.max(dx, dy);
            }

            // ---- sensing: each ray marks what it passes as free and what it hits as an obstacle ----
            function sense() {
                const reach = W < 560 ? 105 : 150;
                rays = [];
                for (let i = 0; i < 24; i += 1) {
                    const a = bot.a + i / 24 * Math.PI * 2;
                    const cx = Math.cos(a), cy = Math.sin(a);
                    let d = R - 6;
                    let hit = 0;
                    for (; d < reach; d += 5) {
                        const x = bot.x + cx * d, y = bot.y + cy * d;
                        if (x < table.x0 || x >= table.x1 || y < table.y0 || y >= table.y1) { hit = 2; break; }
                        if (things.some(t => gapTo(t, x, y) <= 0)) {
                            const k = cellOf(x, y);
                            if (known[k] !== 2) { known[k] = 2; think = Math.min(think, 0.02); }
                            hit = 1;
                            break;
                        }
                        const k = cellOf(x, y);
                        if (!known[k]) known[k] = 1; // a found obstacle is cleared by forget(), when it moves
                    }
                    rays.push([bot.x + cx * d, bot.y + cy * d, hit]);
                }
            }

            // ---- planning: breadth-first search over the cells the robot believes are free ----
            function plan() {
                const keep = Math.ceil((R + 5) / CELL);
                blocked.fill(0);
                for (let i = 0; i < blocked.length; i += 1) {
                    const c = i % cols, r = Math.floor(i / cols);
                    const [x, y] = centre(i);
                    if (x < table.x0 + R || x > table.x1 - R || y < table.y0 + R || y > table.y1 - R) blocked[i] = 1;
                    if (known[i] !== 2) continue;
                    for (let dr = -keep; dr <= keep; dr += 1) {
                        for (let dc = -keep; dc <= keep; dc += 1) {
                            const cc = c + dc, rr = r + dr;
                            if (cc < 0 || rr < 0 || cc >= cols || rr >= rows) continue;
                            if (Math.hypot(dc, dr) * CELL < R + 7) blocked[rr * cols + cc] = 1;
                        }
                    }
                }
                dist.fill(-1);
                const startCell = cellOf(bot.x, bot.y);
                const queue = [startCell];
                dist[startCell] = 0;
                prev[startCell] = -1;
                best = -1;
                let bestScore = Infinity, limit = Infinity, spare = -1;
                const wide = Math.ceil((R + 4) / CELL);
                for (let q = 0; q < queue.length; q += 1) {
                    const i = queue[q];
                    if (dist[i] > limit) break;
                    const c = i % cols, r = Math.floor(i / cols);
                    if (i !== startCell && !blocked[i] && !skip[i]) {
                        if (!covered[i]) {
                            // near, straight ahead, and beside ground already covered: this gives tidy lanes
                            const [x, y] = centre(i);
                            let turn = Math.abs(Math.atan2(y - bot.y, x - bot.x) - bot.a) % (Math.PI * 2);
                            if (turn > Math.PI) turn = Math.PI * 2 - turn;
                            let sides = 0;
                            for (const [dc, dr] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) {
                                const cc = c + dc, rr = r + dr;
                                if (cc < 0 || rr < 0 || cc >= cols || rr >= rows || covered[rr * cols + cc] || blocked[rr * cols + cc]) sides += 1;
                            }
                            const score = dist[i] + turn * 3.2 - sides * 1.6;
                            if (score < bestScore) { bestScore = score; best = i; }
                            if (limit === Infinity) limit = dist[i] + 9;
                        } else if (spare < 0 && limit === Infinity) {
                            // a spot from which some still uncovered edge can be reached
                            for (let dr = -wide; dr <= wide && spare < 0; dr += 1) {
                                for (let dc = -wide; dc <= wide; dc += 1) {
                                    const cc = c + dc, rr = r + dr;
                                    if (cc < 0 || rr < 0 || cc >= cols || rr >= rows) continue;
                                    const k = rr * cols + cc;
                                    if (!covered[k] && known[k] !== 2 && Math.hypot(dc, dr) * CELL < R + 2) { spare = i; break; }
                                }
                            }
                        }
                    }
                    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                        const cc = c + dc, rr = r + dr;
                        if (cc < 0 || rr < 0 || cc >= cols || rr >= rows) continue;
                        const k = rr * cols + cc;
                        // leaving a blocked cell is allowed, entering one is not
                        if (dist[k] >= 0 || (blocked[k] && (!blocked[i] || known[k] === 2 || dist[i] > 5))) continue;
                        dist[k] = dist[i] + 1;
                        prev[k] = i;
                        queue.push(k);
                    }
                }
                // stay with a goal until it is covered, so it does not dither between two
                const keepGoal = goal >= 0 && (!covered[goal] || (goal === spareGoal && best < 0)) && !skip[goal] && !blocked[goal] && dist[goal] > 0;
                if (!keepGoal) { goal = best >= 0 ? best : spare; spareGoal = best >= 0 ? -1 : spare; goalFor = 0; }
                path = [];
                for (let i = goal; i >= 0 && i !== startCell; i = prev[i]) path.push(i);
                path.reverse();
                return goal >= 0;
            }
            function clear(x, y) {
                const d = Math.hypot(x - bot.x, y - bot.y);
                for (let s = CELL; s < d; s += CELL * 0.7) {
                    if (blocked[cellOf(bot.x + (x - bot.x) * s / d, bot.y + (y - bot.y) * s / d)]) return false;
                }
                return true;
            }

            function cover() {
                const reach = R + 4;
                const n = Math.ceil(reach / CELL);
                const c0 = Math.floor((bot.x - table.x0) / CELL), r0 = Math.floor((bot.y - table.y0) / CELL);
                for (let r = Math.max(0, r0 - n); r <= Math.min(rows - 1, r0 + n); r += 1) {
                    for (let c = Math.max(0, c0 - n); c <= Math.min(cols - 1, c0 + n); c += 1) {
                        const i = r * cols + c;
                        if (covered[i]) continue;
                        const [x, y] = centre(i);
                        if (Math.hypot(x - bot.x, y - bot.y) < reach) { covered[i] = 1; count += 1; }
                    }
                }
                const t = trail.getContext('2d');
                t.fillStyle = '#fff';
                t.beginPath();
                t.arc(bot.x, bot.y, reach, 0, 7);
                t.fill();
            }

            function move(dt) {
                think -= dt;
                goalFor += dt;
                if (goalFor > 7 && goal >= 0) { skip[goal] = 1; goal = -1; think = 0; }
                if (path.length === 1 && goal >= 0) {
                    const [x, y] = centre(goal);
                    if (Math.hypot(x - bot.x, y - bot.y) < 4) { if (covered[goal]) skip[goal] = 1; goal = -1; think = 0; }
                } else if (goal >= 0 && covered[goal] && best >= 0) { goal = -1; think = 0; }
                if (think <= 0) {
                    think = 0.5;
                    if (!plan()) {
                        if (!done) done = 0.01;
                        label = 'Done: covered all it can reach';
                    }
                }
                let state = done ? 'Done: covered all it can reach' : 'Covering the table';
                if (path.length) {
                    while (path.length > 1 && Math.hypot(centre(path[0])[0] - bot.x, centre(path[0])[1] - bot.y) < CELL) path.shift();
                    let aim = path[0];
                    for (let k = Math.min(path.length - 1, 12); k > 0; k -= 1) {
                        const [x, y] = centre(path[k]);
                        if (clear(x, y)) { aim = path[k]; break; }
                    }
                    const [tx, ty] = centre(aim);
                    let turn = Math.atan2(ty - bot.y, tx - bot.x) - bot.a;
                    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
                    const spin = clamp(turn * 7, -4.2, 4.2);
                    bot.w += (spin - bot.w) * Math.min(1, dt * 14);
                    bot.a += bot.w * dt;
                    const speed = (W < 560 ? 115 : 145) * Math.max(0, Math.cos(turn)) ** 3;
                    bot.x += Math.cos(bot.a) * speed * dt;
                    bot.y += Math.sin(bot.a) * speed * dt;
                    const front = rays.filter((_, i) => i < 3 || i > 21);
                    if (Math.abs(turn) > 0.5) {
                        if (front.some(r => r[2] === 1)) state = 'Turning away from an obstacle';
                        else if (front.some(r => r[2] === 2)) state = 'Turning at the edge';
                        else state = 'Turning';
                    } else if (rays.some(r => r[2] === 1 && Math.hypot(r[0] - bot.x, r[1] - bot.y) < R + 26)) state = 'Going around an obstacle';
                }
                // keep clear of obstacles and the edge: slide along them, and back out
                // when something is put down on top of it
                things.forEach(t => {
                    const lack = R + 2 - gapTo(t, bot.x, bot.y);
                    if (lack <= 0) return;
                    const gx = gapTo(t, bot.x + 1, bot.y) - gapTo(t, bot.x - 1, bot.y);
                    const gy = gapTo(t, bot.x, bot.y + 1) - gapTo(t, bot.x, bot.y - 1);
                    const g = Math.hypot(gx, gy);
                    const push = Math.min(lack, 260 * dt);
                    bot.x += (g ? gx / g : 1) * push;
                    bot.y += (g ? gy / g : 0) * push;
                });
                bot.x = clamp(bot.x, table.x0 + R, table.x1 - R);
                bot.y = clamp(bot.y, table.y0 + R, table.y1 - R);
                label = state;
                if (done) {
                    done += dt;
                    if (done > 6) fresh();
                }
            }

            function show() {
                let open = 0;
                let mine = 0;
                for (let i = 0; i < covered.length; i += 1) {
                    const [x, y] = centre(i);
                    if (things.some(t => gapTo(t, x, y) <= 0)) continue;
                    open += 1;
                    mine += covered[i];
                }
                const v = Math.floor(100 * mine / Math.max(1, open));
                if (v !== shownPct) { shownPct = v; pct.textContent = `${v}%`; bar.style.transform = `scaleX(${v / 100})`; }
                if (label !== shownLabel) { shownLabel = label; nowEl.textContent = label || 'Ready'; }
            }

            function draw() {
                const ctx = fit(canvas, W, H);
                ctx.clearRect(0, 0, W, H);
                ctx.fillStyle = ink.bg;
                ctx.fillRect(0, 0, W, H);
                // table
                const tw = table.x1 - table.x0, th = table.y1 - table.y0;
                ctx.fillStyle = ink.panel;
                ctx.fillRect(table.x0, table.y0, tw, th);
                // covered ground, tinted
                const t = trail.getContext('2d');
                t.save();
                t.setTransform(1, 0, 0, 1, 0, 0);
                t.globalCompositeOperation = 'source-in';
                t.fillStyle = ink.learn;
                t.fillRect(0, 0, trail.width, trail.height);
                t.restore();
                ctx.save();
                ctx.beginPath();
                ctx.rect(table.x0, table.y0, tw, th);
                ctx.clip();
                ctx.globalAlpha = 0.24;
                ctx.drawImage(trail, 0, 0, W, H);
                ctx.restore();
                // grid
                ctx.strokeStyle = ink.line;
                ctx.globalAlpha = 0.55;
                ctx.lineWidth = 1;
                ctx.beginPath();
                for (let x = table.x0 + CELL * 4; x < table.x1; x += CELL * 4) { ctx.moveTo(x, table.y0); ctx.lineTo(x, table.y1); }
                for (let y = table.y0 + CELL * 4; y < table.y1; y += CELL * 4) { ctx.moveTo(table.x0, y); ctx.lineTo(table.x1, y); }
                ctx.stroke();
                ctx.globalAlpha = 1;
                ctx.strokeStyle = ink.ink;
                ctx.lineWidth = 2;
                ctx.strokeRect(table.x0, table.y0, tw, th);
                // what the rays have found
                ctx.fillStyle = ink.build;
                for (let i = 0; i < known.length; i += 1) {
                    if (known[i] !== 2) continue;
                    const [x, y] = centre(i);
                    ctx.fillRect(x - 4, y - 4, 8, 8);
                }
                // next stretch of the plan
                if (path.length) {
                    ctx.strokeStyle = ink.plan;
                    ctx.lineWidth = 2.5;
                    ctx.setLineDash([3, 6]);
                    ctx.beginPath();
                    ctx.moveTo(bot.x, bot.y);
                    path.forEach(i => ctx.lineTo(...centre(i)));
                    ctx.stroke();
                    ctx.setLineDash([]);
                }
                // rays
                ctx.strokeStyle = ink.see;
                ctx.lineWidth = 1.3;
                ctx.globalAlpha = 0.75;
                ctx.beginPath();
                rays.forEach(([x, y]) => { ctx.moveTo(bot.x, bot.y); ctx.lineTo(x, y); });
                ctx.stroke();
                ctx.globalAlpha = 1;
                rays.forEach(([x, y, hit]) => {
                    if (!hit) return;
                    ctx.fillStyle = hit === 1 ? ink.build : ink.see;
                    ctx.beginPath();
                    ctx.arc(x, y, 3.5, 0, 7);
                    ctx.fill();
                });
                // the robot: round back, flat front
                ctx.save();
                ctx.translate(bot.x, bot.y);
                ctx.rotate(bot.a);
                ctx.fillStyle = ink.edge;
                ctx.fillRect(-R * 0.45, -R - 2, R * 0.9, R * 2 + 4);
                ctx.fillStyle = ink.raised;
                ctx.strokeStyle = ink.ink;
                ctx.lineWidth = 2.5;
                ctx.beginPath();
                ctx.arc(-R * 0.05, 0, R - 2, Math.PI * 0.5, Math.PI * 1.5);
                ctx.lineTo(R * 0.55, -R + 2);
                ctx.quadraticCurveTo(R * 0.9, -R + 2, R * 0.9, -R * 0.5);
                ctx.lineTo(R * 0.9, R * 0.5);
                ctx.quadraticCurveTo(R * 0.9, R - 2, R * 0.55, R - 2);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = ink.see;
                [-0.45, 0, 0.45].forEach(k => ctx.fillRect(R * 0.55, k * R - 2.5, 5, 5));
                ctx.restore();
            }

            function step(dt) {
                if (playing && panel.classList.contains('is-on')) {
                    const n = fast ? 3 : 1;
                    for (let i = 0; i < n; i += 1) { sense(); move(dt); cover(); }
                    since += dt;
                    if (since > 0.12) { since = 0; show(); }
                } else sense();
                draw();
                if (calm && playing) simTask.wake(2);
            }

            function setPlaying(on) {
                playing = on;
                panel.classList.toggle('is-stopped', !on);
                $('span', playButton).textContent = on ? 'Pause' : 'Play';
                simTask?.wake();
            }
            playButton.addEventListener('click', () => setPlaying(!playing));
            $('#simReset').addEventListener('click', () => { fresh(); setPlaying(true); });
            $('#simFast').addEventListener('click', event => {
                fast = !fast;
                event.currentTarget.setAttribute('aria-pressed', String(fast));
            });
            let turn = 0;
            function drop(x, y) {
                turn += 1;
                addThing(x, y, turn % 2 ? (W < 560 ? 22 : 26) : (W < 560 ? 20 : 24), Boolean(turn % 2));
                simTask.wake();
            }
            $('#simAdd').addEventListener('click', () => {
                // the free spot that is farthest from the robot and the other obstacles
                let best = [W / 2, H / 2], far = -1;
                for (let i = 0; i < 40; i += 1) {
                    const x = table.x0 + 50 + Math.random() * (table.x1 - table.x0 - 100);
                    const y = table.y0 + 50 + Math.random() * (table.y1 - table.y0 - 100);
                    const d = Math.min(Math.hypot(x - bot.x, y - bot.y), ...things.map(t => gapTo(t, x, y) + 40));
                    if (d > far) { far = d; best = [x, y]; }
                }
                drop(...best);
            });
            canvas.addEventListener('click', event => {
                const r = canvas.getBoundingClientRect();
                const x = event.clientX - r.left, y = event.clientY - r.top;
                if (x > table.x0 && x < table.x1 && y > table.y0 && y < table.y1) drop(x, y);
            });

            setup();
            addThing(W * 0.3, H * 0.36, W < 560 ? 24 : 30, true);
            addThing(W * 0.62, H * 0.62, W < 560 ? 24 : 30, false);
            addThing(W * 0.78, H * 0.28, W < 560 ? 18 : 22, true);
            simTask = addTask(stage, step, '0px');
            setPlaying(playing);
            let wasW = W;
            window.addEventListener('resize', () => {
                const r = stage.getBoundingClientRect();
                if (Math.abs(r.width - wasW) < 2) return;
                const k = r.width / wasW;
                wasW = r.width;
                setup();
                things.forEach(t => { t.x *= k; placeThing(t); });
                simTask.wake();
            });
        })();

        // ================================================================
        // BROS2: a loose wire to plug in
        // ================================================================
        (() => {
            const panel = $('#plug');
            const canvas = $('#plugCanvas');
            const end = $('#plugEnd');
            const a = $('#plugA');
            const b = $('#plugB');
            const topic = $('#plugTopic');
            const button = $('#plugBtn');
            const N = 15;
            const rope = Array.from({ length: N }, () => ({ x: 0, y: 0, px: 0, py: 0 }));
            let W = 0, H = 0, p0, p1, seg = 0;
            let grab = null;
            let plugged = false;
            let flow = 0;
            let ready = false;

            function measure() {
                const r = panel.getBoundingClientRect();
                const ra = a.getBoundingClientRect();
                const rb = b.getBoundingClientRect();
                W = r.width; H = r.height;
                p0 = [ra.right - r.left + 9, ra.top - r.top + ra.height / 2];
                p1 = [rb.left - r.left - 13, rb.top - r.top + rb.height / 2];
                seg = (Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) * 1.14 + 12) / (N - 1);
                if (!ready) {
                    ready = true;
                    rope.forEach((k, i) => { k.x = k.px = p0[0] + i * 2; k.y = k.py = p0[1] + i * seg * 0.7; });
                    if (calm) for (let i = 0; i < 200; i += 1) solve(0.016);
                }
                task?.wake(4);
            }
            function solve(dt) {
                rope.forEach(k => {
                    const vx = (k.x - k.px) * 0.985, vy = (k.y - k.py) * 0.985;
                    k.px = k.x; k.py = k.y;
                    k.x += vx; k.y += vy + 1500 * dt * dt;
                });
                const tail = rope[N - 1];
                for (let n = 0; n < 14; n += 1) {
                    rope[0].x = p0[0]; rope[0].y = p0[1];
                    if (plugged) { tail.x = p1[0]; tail.y = p1[1]; }
                    else if (grab) { tail.x = grab[0]; tail.y = grab[1]; }
                    for (let i = 0; i < N - 1; i += 1) {
                        const k = rope[i], m = rope[i + 1];
                        const dx = m.x - k.x, dy = m.y - k.y;
                        const d = Math.hypot(dx, dy) || 1;
                        const off = (d - seg) / d / 2;
                        k.x += dx * off; k.y += dy * off;
                        m.x -= dx * off; m.y -= dy * off;
                    }
                }
                rope[0].x = p0[0]; rope[0].y = p0[1];
                const floor = H - 74;
                rope.forEach(k => { if (k.y > floor) { k.y = floor; k.px = k.x; } k.x = clamp(k.x, 8, W - 8); });
            }
            function setPlugged(on) {
                plugged = on;
                panel.classList.toggle('is-plugged', on);
                $('span', button).textContent = on ? 'Unplug the wire' : 'Connect the wire';
                if (calm) for (let i = 0; i < 160; i += 1) solve(0.016);
                task.wake();
            }
            button.addEventListener('click', () => setPlugged(!plugged));
            draggable(end, {
                slop: 1,
                start() { if (plugged) setPlugged(false); },
                move(dx, dy, event) {
                    const r = panel.getBoundingClientRect();
                    grab = [event.clientX - r.left, event.clientY - r.top];
                    if (Math.hypot(grab[0] - p1[0], grab[1] - p1[1]) < 26) { grab = null; setPlugged(true); }
                    else if (plugged) setPlugged(false);
                    task.wake();
                },
                end(event) {
                    const tail = rope[N - 1];
                    if (!plugged && Math.hypot(tail.x - p1[0], tail.y - p1[1]) < 48) setPlugged(true);
                    grab = null;
                    task.wake();
                }
            });
            let left = 0;
            function step(dt) {
                left = Math.min(0.05, left + dt);
                while (left > 0) { solve(1 / 60); left -= 1 / 60; }
                const ctx = fit(canvas, W, H);
                ctx.clearRect(0, 0, W, H);
                ctx.strokeStyle = plugged ? ink.plan : ink.edge;
                ctx.lineWidth = 4;
                ctx.lineCap = ctx.lineJoin = 'round';
                ctx.beginPath();
                ctx.moveTo(rope[0].x, rope[0].y);
                for (let i = 1; i < N - 1; i += 1) {
                    ctx.quadraticCurveTo(rope[i].x, rope[i].y, (rope[i].x + rope[i + 1].x) / 2, (rope[i].y + rope[i + 1].y) / 2);
                }
                const tail = rope[N - 1];
                ctx.lineTo(tail.x, tail.y);
                ctx.stroke();
                // sockets
                ctx.fillStyle = plugged ? ink.plan : ink.edge;
                ctx.beginPath(); ctx.arc(p0[0], p0[1], 7, 0, 7); ctx.fill();
                ctx.lineWidth = 3;
                ctx.strokeStyle = plugged ? ink.plan : ink.ink;
                ctx.fillStyle = ink.panel;
                ctx.beginPath(); ctx.arc(p1[0], p1[1], 10, 0, 7); ctx.fill(); ctx.stroke();
                // plug
                const near = rope[N - 2];
                ctx.save();
                ctx.translate(tail.x, tail.y);
                ctx.rotate(plugged ? 0 : Math.atan2(tail.y - near.y, tail.x - near.x));
                ctx.fillStyle = ink.ink;
                ctx.fillRect(-15, -7, 15, 14);
                ctx.fillRect(0, -2.5, 7, 5);
                ctx.restore();
                if (plugged) {
                    if (!calm) flow = (flow + dt * 0.55) % 1;
                    ctx.fillStyle = ink.ink;
                    [0, 1 / 3, 2 / 3].forEach(k => {
                        const f = ((flow + k) % 1) * (N - 1.001);
                        const i = Math.floor(f), u = f - i;
                        const x = rope[i].x + (rope[i + 1].x - rope[i].x) * u;
                        const y = rope[i].y + (rope[i + 1].y - rope[i].y) * u;
                        packet(ctx, x, y, Math.atan2(rope[i + 1].y - rope[i].y, rope[i + 1].x - rope[i].x), 7);
                    });
                }
                end.style.transform = `translate(${tail.x.toFixed(1)}px, ${tail.y.toFixed(1)}px)`;
                const mid = rope[Math.floor(N / 2)];
                const [tx, ty] = W < 560 ? [W * 0.72, p0[1] - 22] : [mid.x, mid.y + 14];
            topic.style.transform = `translate(calc(${tx.toFixed(1)}px - 50%), ${ty.toFixed(1)}px)`;
            }
            let task = null;
            measure();
            task = addTask(panel, step, '0px');
            window.addEventListener('resize', measure);
            if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
        })();

        // ================================================================
        // Skills: a picked skill is wired to the parts of the page that name it
        // ================================================================
        (() => {
            const panel = $('#skillGraph');
            const canvas = $('#skillCanvas');
            const line = $('#skillSay');
            const groups = $('.sk__groups', panel);
            const chips = $$('button.chip', panel).map(el => ({
                el, name: el.textContent, uses: el.dataset.use.split(' '),
                kind: KINDS.find(k => el.closest(`.c-${k}`))
            }));
            const uses = $$('.sk__uses a', panel);
            let links = [];
            let pickedAt = 0;
            let touched = false;
            let cycle = 0;
            let turn = 0;
            let settled = null;

            function show(list, label) {
                links = [];
                chips.forEach(c => c.el.classList.toggle('is-lit', list.some(l => l[0] === c)));
                uses.forEach(u => u.classList.toggle('is-lit', list.some(l => l[1] === u)));
                list.forEach(([c, u]) => links.push({ from: c.el, to: u, kind: c.kind }));
                line.textContent = label;
                pickedAt = 0;
                task?.wake(4);
            }
            function pick(c) {
                chips.forEach(o => o.el.setAttribute('aria-pressed', String(o === c)));
                show(uses.filter(u => c.uses.includes(u.dataset.key)).map(u => [c, u]), `${c.name} is used in`);
            }
            function pickUse(u) {
                show(chips.filter(c => c.uses.includes(u.dataset.key)).map(c => [c, u]), `${u.firstChild.textContent.trim()} uses`);
            }
            function stopCycle() {
                if (!touched) line.setAttribute('aria-live', 'polite');
                touched = true;
            }
            chips.forEach(c => {
                c.el.addEventListener('click', () => { stopCycle(); settled = c; pick(c); });
                c.el.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') { stopCycle(); pick(c); } });
                c.el.addEventListener('pointerleave', event => { if (event.pointerType === 'mouse' && settled) pick(settled); });
                c.el.addEventListener('focus', () => { if (c.el.matches(':focus-visible')) { stopCycle(); settled = c; pick(c); } });
            });
            uses.forEach(u => {
                u.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') { stopCycle(); pickUse(u); } });
                u.addEventListener('focus', () => { if (u.matches(':focus-visible')) { stopCycle(); pickUse(u); } });
                u.addEventListener('click', () => {
                    // older projects sit in a closed list
                    const place = target(u);
                    const fold = place && place.closest('details');
                    if (fold) fold.open = true;
                });
            });
            const DEMO = ['ROS 2', 'Python', 'Reinforcement learning (PPO)', 'C', '3D printing', 'Raspberry Pi'].map(name => chips.find(c => c.name === name)).filter(Boolean);

            function step(dt) {
                if (!touched && !calm) {
                    cycle += dt;
                    if (cycle > 3.2) { cycle = 0; turn = (turn + 1) % DEMO.length; pick(DEMO[turn]); }
                }
                pickedAt += dt;
                const r = panel.getBoundingClientRect();
                const ends = links.map(l => [l, l.from.getBoundingClientRect(), l.to.getBoundingClientRect()]);
                const ctx = fit(canvas, r.width, r.height);
                ctx.clearRect(0, 0, r.width, r.height);
                const grow = calm ? 1 : clamp(pickedAt / 0.5, 0, 1);
                const lane = groups.getBoundingClientRect().right - r.left + 14;
                ends.forEach(([l, f, t], n) => {
                    if (t.left < f.right) return; // stacked on phones: the list below says it
                    // out of the chip, along the gap under its row, then across to the list
                    const x0 = f.left + f.width / 2 - r.left;
                    const y0 = f.bottom - r.top;
                    const run = y0 + 6;
                    const x1 = t.left - r.left;
                    const y1 = t.top + t.height / 2 - r.top;
                    const pull = (x1 - lane) * 0.55;
                    const bow = [lane, run, lane + pull, run, x1 - pull, y1, x1, y1];
                    const flat = lane - x0 + 6;
                    const bend = Math.hypot(x1 - lane, y1 - run) * 1.08;
                    const all = flat + bend;
                    ctx.strokeStyle = ctx.fillStyle = ink[l.kind];
                    ctx.lineWidth = 2.5;
                    ctx.lineCap = ctx.lineJoin = 'round';
                    if (grow < 1) ctx.setLineDash([all * 1.05 * grow, 9999]);
                    ctx.beginPath();
                    ctx.moveTo(x0, y0);
                    ctx.lineTo(x0, run);
                    ctx.lineTo(lane, run);
                    ctx.bezierCurveTo(...bow.slice(2));
                    ctx.stroke();
                    ctx.setLineDash([]);
                    if (grow < 1) return;
                    ctx.beginPath(); ctx.arc(x1, y1, 4.5, 0, 7); ctx.fill();
                    const s = calm ? all * 0.6 : (pickedAt * 140 + n * 60) % all;
                    if (s < flat) packet(ctx, x0 + s, run, 0, 6.5);
                    else {
                        const u = (s - flat) / bend;
                        const [x, y] = curve(bow, u);
                        const [x2, y2] = curve(bow, Math.min(1, u + 0.02));
                        packet(ctx, x, y, Math.atan2(y2 - y, x2 - x), 6.5);
                    }
                });
            }
            let task = null;
            pick(chips[0]);
            task = addTask(panel, step, '0px');
            if (calm) window.addEventListener('scroll', () => task.wake(1), { passive: true });
        })();

        // ================================================================
        // Command menu
        // ================================================================
        (() => {
            const menu = $('#menu');
            const input = $('#menuInput');
            const list = $('#menuList');
            const go = hash => () => {
                const place = $(hash);
                const fold = place.closest('details');
                if (fold) fold.open = true;
                place.scrollIntoView({ behavior: calm ? 'auto' : 'smooth' });
                try { history.replaceState(null, '', hash); } catch (error) {}
            };
            const press = sel => () => $(sel).click();
            const ENTRIES = [
                ['Quick actions', [
                    ['download', 'Download resume', 'PDF', () => { const a = $('.hero__btns [data-resume]'); a.click(); }],
                    ['copy', 'Copy email', 'nhathout@bu.edu', copyEmail],
                    ['github', 'Open GitHub', '', press('.hero__btns a[href*="github"]')],
                    ['linkedin', 'Open LinkedIn', '', press('.hero__btns a[href*="linkedin"]')],
                    ['mail', 'Write a quick note', '', () => { go('#quick')(); setTimeout(() => $('#quickText').focus({ preventScroll: true }), calm ? 0 : 900); }]
                ]],
                ['Projects', [
                    ['check', 'M.S. thesis', 'Completed', go('#thesis')],
                    ['down', 'Pollux', 'Table-disinfecting robot', go('#pollux')],
                    ['play', 'Try the table simulation', 'Interactive', go('#try-pollux')],
                    ['down', 'TrashformerPro', 'Smart bin', go('#trashformerpro')],
                    ['down', 'Trashformer', 'Sorting arm', go('#trashformer')],
                    ['down', 'PixelPose', 'Camera position', go('#pixelpose')],
                    ['down', 'PIRA', 'Indoor robots', go('#pira')],
                    ['down', 'TiltGolf', 'Handheld game', go('#tiltgolf')],
                    ['down', 'BROS2', 'Visual builder for ROS 2', go('#products')]
                ]],
                ['Sections', [
                    ['down', 'Robotics projects', '', go('#projects')],
                    ['down', 'Experience', '', go('#experience')],
                    ['down', 'Education and awards', '', go('#education')],
                    ['down', 'About', '', go('#about')],
                    ['down', "Where I've lived", 'Map', go('#places')],
                    ['down', "What I'm into", 'Interests', go('#interests')],
                    ['down', 'Skills', '', go('#skills')],
                    ['down', 'Software and other projects', '', go('#more-projects')],
                    ['down', 'Contact', '', go('#contact')],
                    ['game', 'Play Atari [Course]out', 'Second page', press('#game a')],
                    ['external', 'Beyond work', 'Second page', press('.foot a[href*="beyond.html"]')]
                ]],
                ['Page', [
                    ['sun', 'Switch between light and dark', '', flipTheme],
                    ['reset', 'Tidy up the graph', '', () => { tidy(); go('#top')(); }]
                ]]
            ];
            let items = [];
            let at = 0;

            function mark(i, scroll = true) {
                at = clamp(i, 0, items.length - 1);
                items.forEach((item, k) => {
                    item.el.classList.toggle('is-at', k === at);
                    item.el.setAttribute('aria-selected', String(k === at));
                });
                if (items[at]) {
                    input.setAttribute('aria-activedescendant', items[at].el.id);
                    if (scroll) items[at].el.scrollIntoView({ block: 'nearest' });
                } else input.removeAttribute('aria-activedescendant');
            }
            function fill() {
                const words = input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
                list.textContent = '';
                items = [];
                ENTRIES.forEach(([group, entries]) => {
                    const hits = entries.filter(e => words.every(w => `${group} ${e[1]} ${e[2]}`.toLowerCase().includes(w)));
                    if (!hits.length) return;
                    const head = document.createElement('li');
                    head.className = 'menu__group';
                    head.setAttribute('role', 'presentation');
                    head.textContent = group;
                    list.append(head);
                    hits.forEach(([icon, name, extra, run]) => {
                        const el = document.createElement('li');
                        el.className = 'menu__item';
                        el.id = `menu-${items.length}`;
                        el.setAttribute('role', 'option');
                        el.innerHTML = `<svg aria-hidden="true" class="i"><use href="#i-${icon}"/></svg><span></span><small></small>`;
                        el.children[1].textContent = name;
                        el.children[2].textContent = extra;
                        const index = items.length;
                        el.addEventListener('pointermove', () => { if (at !== index) mark(index, false); });
                        el.addEventListener('click', () => choose(index));
                        items.push({ el, run });
                        list.append(el);
                    });
                });
                if (!items.length) {
                    const none = document.createElement('li');
                    none.className = 'menu__none';
                    none.textContent = 'Nothing matches. Try a project name, or "resume".';
                    list.append(none);
                }
                mark(0);
            }
            function choose(i) {
                const item = items[i];
                if (!item) return;
                close();
                item.run();
            }
            function open() {
                if (menu.open) return;
                input.value = '';
                if (menu.showModal) menu.showModal(); else menu.setAttribute('open', '');
                fill();
                list.scrollTop = 0;
                // on touch, opening the keyboard would hide half of the list
                if (media('(hover: hover)').matches) input.focus();
                else $('#menuClose').focus({ preventScroll: true });
            }
            function close() { if (menu.close) menu.close(); else menu.removeAttribute('open'); }

            $$('[data-menu]').forEach(b => b.addEventListener('click', open));
            $('#menuClose').addEventListener('click', close);
            menu.addEventListener('click', event => { if (event.target === menu) close(); });
            input.addEventListener('input', fill);
            input.addEventListener('keydown', event => {
                if (event.key === 'ArrowDown') { event.preventDefault(); mark(at + 1 >= items.length ? 0 : at + 1); }
                else if (event.key === 'ArrowUp') { event.preventDefault(); mark(at ? at - 1 : items.length - 1); }
                else if (event.key === 'Enter') { event.preventDefault(); choose(at); }
            });
            document.addEventListener('keydown', event => {
                if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
                    event.preventDefault();
                    if (menu.open) close(); else open();
                }
            });
            if (/Mac|iPhone|iPad/.test(navigator.platform || '')) $$('.jump kbd').forEach(k => { k.textContent = '⌘ K'; });
        })();

        // ---------------- the places map, the interests, and the smaller parts ----------------
        const kit = { $, $$, clamp, calm, ink, KINDS, addTask, fit, draggable, packet, say, copy };
        (window.GraphParts || []).forEach(part => part(kit));

        // ---------------- offer the resume once, when the first project has been reached ----------------
        let offered = false;
        try { offered = sessionStorage.getItem('resume-offered') === '1'; } catch (error) {}
        if (!offered && 'IntersectionObserver' in window) {
            const watch = new IntersectionObserver(entries => {
                if (!entries[0].isIntersecting) return;
                watch.disconnect();
                setTimeout(() => {
                    if (resumeTaken || !note.hidden) return;
                    try { sessionStorage.setItem('resume-offered', '1'); } catch (error) {}
                    say('Hiring for robotics or AI? Here is my resume.', { label: 'Download', download: true }, 8000);
                }, 1200);
            }, { threshold: 0.2 });
            watch.observe($('#trashformerpro'));
        }

        // ---------------- keep positions right when the page changes size ----------------
        let asked = 0;
        const relay = () => {
            cancelAnimationFrame(asked);
            asked = requestAnimationFrame(() => { placeGraph(); layWire(); });
        };
        layWire();
        if ('ResizeObserver' in window) new ResizeObserver(relay).observe(document.body);
        let wide = window.innerWidth;
        window.addEventListener('resize', () => {
            // a phone's address bar changes the height only: nothing moves then
            if (window.innerWidth === wide) { viewH = window.innerHeight; follow(); return; }
            wide = window.innerWidth;
            relay();
        });
        window.addEventListener('load', relay);
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(relay);

        $('#copyrightYear').textContent = `2024-${new Date().getFullYear()}`;
    }

    begin();
})();
