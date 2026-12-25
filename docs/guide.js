// "Let my robot show you around": the rover from the landing page takes a visitor through the
// page in about a minute. It drives along the top edge of a small panel; every stretch of that
// edge is one stop, and it fills as the time runs. On a phone it would stand on the very things
// it talks about, so there it stays inside the panel. Nothing starts until someone asks for it, and
// any scroll, click or key hands the page back at once.
(() => {
    const kit = window.PixelKit;
    if (!kit) return;
    const root = document.documentElement;
    // no motion wanted, or "Pause animations" is on: no clock, no rolling, the visitor presses Next
    const calm = () => kit.reducedMotion || root.hasAttribute('data-still');
    const small = window.matchMedia('(max-width: 720px)');      // the same width as in guide.css
    const { clamp } = kit.art;
    const $ = (sel, from = document) => from.querySelector(sel);
    const EMAIL = 'nhathout@bu.edu';
    const RESUME = 'assets/files/noah_hathout_resume.pdf';

    // ---------------- the stops ----------------
    // at:    what to show: the first one that fits between the header and the panel, or else the last
    // or:    shown when none of those is on the page
    // frame: draw the corners around this part instead (the tour's outer box is a tall runway)
    // point: the detail the rover points at
    // act:   starts the demo there; false means "not ready yet, ask again"
    // secs:  how long the stop lasts, the drive to it included; a minute in all
    const call = (name, method, ...args) => {
        const demo = window[name];
        if (typeof demo?.[method] !== 'function') return false;
        try { return demo[method](...args) !== false; } catch (error) { return false; }
    };
    const STOPS = [
        { name: 'Hello', secs: 3, line: 'Hi, I\'m Noah\'s rover. Sit back for a minute. Scroll any time and I\'ll wait.' },
        { name: 'The thesis', secs: 6, at: ['#p-thesis'], or: '#thesis', point: '.banner__stamp, .thesis__stamp',
            line: 'Master\'s thesis with Universal Robots. Defended and submitted, December 2026.' },
        { name: 'Pollux', secs: 5.8, at: ['#p-pollux', '#p-pollux .card__media'], point: '.meter--plain',
            line: 'Pollux is built to clean tables and trained to stay off the edge. I respect that.' },
        { name: 'Pollux, simulated', secs: 7.2, at: ['#tabletop', '#tabletop .table__stage'], point: '.table__stage',
            line: 'A small simulation of it. Get in its way, or try to drive it off the edge.',
            act: () => call('tableRobot', 'play') },
        { name: 'TrashformerPro', secs: 6, at: ['#p-trashformerpro', '#p-trashformerpro .card__body'], point: '.meter',
            line: 'A smart-bin prototype that tells four kinds of waste apart, with 95.3% test accuracy.' },
        { name: 'Trashformer, simulated', secs: 6.8, at: ['#sorter', '#sorter canvas'], point: 'canvas',
            line: 'Trashformer is an arm built to sort waste. Here is a small simulation of it.',
            act: () => call('sorterDemo', 'play') },
        { name: 'BROS2', secs: 7, at: ['#featured-bros2', '#featured-bros2 .board', '#featured-bros2 .board__scene'], point: '.product__award',
            line: 'A visual builder for ROS 2, and Best Project in BU EC601, Fall 2025.',
            act: () => call('brosDemo', 'play') },
        { name: 'Experience', secs: 6.4, at: ['#career'], or: '#experience', point: 'a[href="#stop-urAi"]',
            line: 'Universal Robots three times, and leading software at UMG Technologies.' },
        { name: 'Places', secs: 5.6, at: ['#aboutTour'], frame: '.about-tour__pin', point: '.about-tour__title',
            line: 'Noah has lived in five countries on three continents. Fly the route later.' },
        { name: 'For fun', secs: 6.2, at: ['#aboutQuests'], point: 'canvas',
            line: () => (window.armLab ? 'What Noah does for fun. Pick one and the arm fetches it.' : 'What Noah does for fun, from climbing to 3D printing.'),
            act: () => call('armLab', 'pick', 'soccer') },
        { name: 'Say hi', last: true, at: ['#contact', '#contact .contact', '#contact .contact__card'],
            line: 'That\'s the tour. Noah is open to robotics, AI, and software roles.' }
    ];
    const lineOf = stop => (typeof stop.line === 'function' ? stop.line() : stop.line);

    // ---------------- the rover ----------------
    // the one from the landing page, drawn larger so that its screen can hold a face
    const HEAD = [
        '........yy........',
        '........yy........',
        '.........o........',
        '...oooooooooooo...',
        '..oLLLLLLLLLLLwo..',
        '..oLkkkkkkkkkkLo..',
        '..oLkkkkkkkkkkLo..',
        '..oLkkkkkkkkkkLo..',
        '..oGkkkkkkkkkkGo..',
        '..oGkkkkkkkkkkGo..',
        '..oGGGGGGGGGGGGo..',
        '...oooooooooooo...'
    ];
    const BASE = [
        '......oDGGDo......',
        '..ooooGGGGLLoooo..',
        '.oDDDGGGGGGLLLwwo.',
        'okkkkkkkkkkkkkkkko',
        'okkkkkkkkkkkkkkkko',
        'okkkkkkkkkkkkkkkko',
        '.oooooooooooooooo.'
    ];
    // e is the thin edge around it, so that it stands out from whatever is behind it
    const COATS = {
        light: { o: '#163a34', D: '#3e5a66', G: '#5f7c88', L: '#8fa9b2', w: '#e9fffb', k: '#1e2c34', c: '#73eff7', y: '#ffb84a', e: '#f6f8f3' },
        dark: { o: '#0a1222', D: '#33415f', G: '#50648a', L: '#8197bd', w: '#d7ecff', k: '#0a101f', c: '#73eff7', y: '#ffd26b', e: '#5a71a3' }
    };
    const AW = 46;          // the rover's canvas, in art pixels, with room to hop, wave and kick up dust
    const AH = 40;
    const MID = 23;
    const TOP = AH - HEAD.length - BASE.length;

    const rover = {
        x: -40, from: 0, to: 0, t: 1, time: 0,
        face: 1, roll: 0, look: [0, 0], arm: null, armFor: 0, since: 0,
        blink: 2, joy: 0, wave: 0, rest: 0, talking: false, bits: [], tip: [MID, 20]
    };

    function drive(to, secs = 0.8) {
        Object.assign(rover, { from: rover.x, to, t: 0, secs, arm: null, look: [1, 0] });
        rover.face = to < rover.x - 2 ? -1 : 1;
        if (calm()) Object.assign(rover, { x: to, t: 1, look: [0, 0] });
    }

    function stepRover(dt) {
        rover.time += dt;
        if (rover.t < 1) {
            rover.t = Math.min(1, rover.t + dt / rover.secs);
            const e = 1 - (1 - rover.t) ** 2.4;
            const x = rover.from + (rover.to - rover.from) * e;
            // inside the panel it drives on the spot
            const way = small.matches ? (1 - rover.t) * 8 : Math.abs(x - rover.x);
            rover.roll += way / 3;
            // dust behind the tracks while it is quick, but not into the words
            if (way > 2 && !small.matches && rover.bits.length < 8) rover.bits.push({ x: MID - rover.face * 9, y: AH - 2, vx: -rover.face * (9 + Math.random() * 12), vy: -4 - Math.random() * 9, g: 14, life: 0.45, key: 'L' });
            rover.x = x;
        }
        rover.blink -= dt;
        if (rover.blink < -0.13) rover.blink = 1.6 + Math.random() * 2.6;
        if (rover.arm !== null && (rover.armFor -= dt) < 0) rover.arm = null;
        if (rover.wave > 0) rover.wave -= dt;
        if (rover.rest > 0) rover.rest -= dt;
        if (rover.joy > 0) {
            const before = rover.joy;
            rover.joy = Math.max(0, rover.joy - dt);
            // three hops, with a few sparks from the antenna on the first two
            [1.5, 0.9].forEach(at => {
                if (before < at || rover.joy >= at) return;
                for (let i = 0; i < 9; i += 1) rover.bits.push({ x: MID, y: TOP - 1, vx: (i - 4) * 7, vy: -26 - ((i * 7) % 5) * 6, g: 95, life: 0.75, key: ['y', 'c', '#e0433f', '#a7f070'][i % 4] });
            });
        }
        rover.bits = rover.bits.filter(bit => {
            bit.life -= dt;
            bit.x += bit.vx * dt;
            bit.y += bit.vy * dt;
            bit.vy += bit.g * dt;
            return bit.life > 0;
        });
    }

    const layer = document.createElement('canvas');
    layer.width = AW;
    layer.height = AH;
    let coat = COATS.light;

    function drawRover(ctx) {
        // the panel is dark on both themes, so inside it the lighter greys always read better
        coat = COATS[root.classList.contains('darkmode') && !small.matches ? 'dark' : 'light'];
        const g = layer.getContext('2d');
        const px = (x, y, w, h, key) => {
            g.fillStyle = coat[key] || key;
            g.fillRect(x, y, w, h);
        };
        const { time, t, face } = rover;
        const rolling = t < 1;
        // hopping for joy
        const hopT = rover.joy > 0 ? ((1.8 - rover.joy) % 0.6) / 0.6 : 0;
        const hop = rover.joy > 0 && rover.joy < 1.8 ? Math.round(Math.sin(hopT * Math.PI) * 7) : 0;
        // the head sits on a spring: it nods while driving and talking
        const nod = (rolling && Math.floor(time * 9) & 1) || (rover.talking && Math.floor(time * 4) & 1) ? 1 : 0;
        const X = MID - 9;
        const headY = TOP - hop + nod;
        const baseY = TOP + HEAD.length - hop;

        g.setTransform(1, 0, 0, 1, 0, 0);
        g.clearRect(0, 0, AW, AH);
        if (face < 0) g.setTransform(-1, 0, 0, 1, AW, 0);

        kit.paint(g, BASE, X, baseY, coat);
        // the tracks: plates that shift along as it rolls
        const slip = Math.floor(rover.roll) % 3;
        for (let i = 0; i < 16; i += 1) if ((i + slip) % 3 !== 2) px(X + 1 + i, baseY + 4, 1, 2, 'D');
        kit.paint(g, HEAD, X, headY, coat);
        if (Math.floor(time * 1.6) & 1) px(X + 8, headY, 1, 1, '#fff6d8');

        // ---- the face, on a screen of 10 by 5
        const s = (x, y, w, h, key = 'c') => px(X + 4 + x, headY + 5 + y, w, h, key);
        // it looks at what it talks about, and every few seconds at you
        const atYou = !rolling && !rover.talking && (time - rover.since) % 4.2 > 2.6;
        const lx = atYou ? 0 : rover.look[0] * face;
        const ly = atYou ? 0 : rover.look[1];
        if (rover.joy > 0 || (ended && time % 5 < 1.6)) {
            [2, 6].forEach(x => { s(x - 1, 2, 1, 1); s(x, 1, 2, 1); s(x + 2, 2, 1, 1); });
            s(4, 4, 2, 1);
        } else if (rover.rest > 0) {
            s(3, 1, 1, 3, 'y');
            s(6, 1, 1, 3, 'y');
        } else {
            const shut = rover.blink < 0;
            [2, 6].forEach(x => s(x + lx, shut ? 2 : 1 + ly, 2, shut ? 1 : 2));
            if (rover.talking) {
                const mouth = Math.floor(time * 11) % 3;
                s(mouth ? 3 : 4, 4, mouth ? 4 : 2, 1);
            }
        }

        // ---- the arm: folded away unless it points at something or waves
        let angle = null;
        if (rover.joy > 0) angle = 70 + Math.sin(time * 16) * 22;
        else if (rover.wave > 0) angle = 62 + Math.sin(time * 13) * 24;
        else if (rover.arm !== null) angle = rover.arm;
        const sx = X + 14;
        const sy = baseY + 1;
        if (angle !== null) {
            const a = angle * Math.PI / 180;
            const along = i => [Math.round(sx + Math.cos(a) * i), Math.round(sy - Math.sin(a) * i)];
            for (let i = 0; i <= 9; i += 1) { const [x, y] = along(i); px(x - 1, y - 1, 3, 3, 'o'); }
            const [tx, ty] = along(10);
            px(tx - 1, ty - 1, 4, 4, 'o');
            for (let i = 0; i <= 9; i += 1) { const [x, y] = along(i); px(x, y, 1, 1, i === 4 ? 'w' : 'L'); }
            px(tx, ty, 2, 2, '#ef7d57');
            rover.tip = [face < 0 ? AW - tx - 1 : tx + 1, ty + 1];
        } else rover.tip = [face < 0 ? AW - X - 9 : X + 9, headY + 1];
        g.setTransform(1, 0, 0, 1, 0, 0);

        rover.bits.forEach(bit => {
            const big = bit.life > 0.25 ? 2 : 1;
            px(Math.round(bit.x), Math.round(bit.y), big, big, bit.key);
        });

        // the edge: the same picture in one colour, a pixel out on each side
        ctx.clearRect(0, 0, AW, AH);
        [[1, 0], [-1, 0], [0, -1]].forEach(([dx, dy]) => ctx.drawImage(layer, dx, dy));
        ctx.globalCompositeOperation = 'source-in';
        ctx.fillStyle = coat.e;
        ctx.fillRect(0, 0, AW, AH);
        ctx.globalCompositeOperation = 'source-over';
        ctx.drawImage(layer, 0, 0);
    }

    // ---------------- the panel ----------------
    const icon = path => `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${path}"/></svg>`;
    const PLAY = 'M6 3h3v2h3v2h3v2h3v6h-3v2h-3v2H9v2H6z';
    const PAUSE = 'M5 4h5v16H5zM14 4h5v16h-5z';
    const NEXT = 'M7 3h4v3h3v3h3v6h-3v3h-3v3H7v-3h3v-3h3V9h-3V6H7z';
    const BACK = 'M17 3h-4v3h-3v3H7v6h3v3h3v3h4v-3h-3v-3h-3V9h3V6h3z';
    const CLOSE = 'M4 4h4v3h3v3h2V7h3V4h4v4h-3v3h-3v2h3v3h3v4h-4v-3h-3v-3h-2v3H8v3H4v-4h3v-3h3v-2H7V8H4z';

    let panel = null;
    let ui = {};
    let ctx = null;
    let unit = 3;           // CSS pixels per art pixel of the rover

    function build() {
        panel = document.createElement('section');
        panel.className = 'guide px';
        panel.id = 'siteGuide';
        panel.hidden = true;
        panel.tabIndex = -1;
        panel.setAttribute('aria-label', 'Guided tour');
        // the words are typed on screen; the paragraph at the end holds them whole for a screen reader
        panel.innerHTML = `
            <div aria-hidden="true" class="guide__road"></div>
            <div class="guide__body">
             <div aria-hidden="true" class="guide__words">
              <canvas class="guide__rover" height="${AH}" width="${AW}"></canvas>
              <p class="guide__name"><b></b><span></span></p>
              <div class="guide__lines"><p class="guide__line"><span></span><span class="guide__rest"></span></p></div>
             </div>
             <div class="guide__keys">
              <button aria-label="Back" class="btn px px--s guide__icon" data-do="back" title="Back" type="button">${icon(BACK)}</button>
              <button class="btn px px--s guide__play" data-do="play" type="button">${icon(PAUSE)}<span>Pause</span></button>
              <button aria-label="Next stop" class="btn px px--s guide__icon" data-do="next" title="Next stop" type="button">${icon(NEXT)}</button>
              <a class="btn btn--main px px--s guide__resume" data-end="" download="Noah_Hathout_Resume.pdf" href="${RESUME}">Download resume</a>
              <a class="btn px px--s" data-end="" href="mailto:${EMAIL}">Say hi</a>
              <button class="btn px px--s" data-do="top" data-end="" type="button">Back to top</button>
              <button aria-label="End the tour" class="btn px px--s guide__icon" data-do="close" title="End the tour" type="button">${icon(CLOSE)}</button>
             </div>
            </div>
            <p aria-live="polite" class="vh"></p>`;
        const key = name => $(`[data-do="${name}"]`, panel);
        ui = {
            canvas: $('.guide__rover', panel), road: $('.guide__road', panel), lines: $('.guide__lines', panel),
            name: $('.guide__name b', panel), count: $('.guide__name span', panel),
            said: $('.guide__line span', panel), rest: $('.guide__rest', panel), heard: $('[aria-live]', panel),
            back: key('back'), play: key('play'), next: key('next'), close: key('close'),
            end: Array.from(panel.querySelectorAll('[data-end]'))
        };
        ctx = ui.canvas.getContext('2d');
        // every line is laid out here unseen, so the box is as tall as the tallest from the start
        STOPS.forEach(stop => {
            const ghost = document.createElement('i');
            ghost.className = 'guide__ghost';
            ghost.textContent = lineOf(stop);
            ui.lines.append(ghost);
        });
        // the corners around the thing it shows, the dot it points with, and the dotted line to it
        spotEl = document.createElement('div');
        spotEl.className = 'guide-spot';
        spotEl.innerHTML = '<i></i><i></i><i></i><i></i>';
        dotEl = document.createElement('div');
        dotEl.className = 'guide-dot';
        beamEl = document.createElement('div');
        beamEl.className = 'guide-beam';
        beamEl.innerHTML = '<i></i>'.repeat(14);
        [spotEl, dotEl, beamEl].forEach(el => {
            el.setAttribute('aria-hidden', 'true');
            el.hidden = true;
        });
        document.body.append(spotEl, dotEl, beamEl, panel);

        panel.addEventListener('click', event => {
            const what = event.target.closest('[data-do]')?.dataset.do;
            if (what === 'play') (paused ? play : pause)();
            else if (what === 'next') go(at + 1, 1);
            else if (what === 'back') go(Math.max(first(), at - 1), -1);
            else if (what === 'close') stop();
            else if (what === 'top') {
                stop();
                glide(() => 0);
            }
        });
        // a finger that lands on the panel but scrolls the page
        panel.addEventListener('pointercancel', () => pause());
        listen();
        new MutationObserver(() => {
            if (!on) return;
            if (calm() !== held) hold();
            drawRover(ctx);
        }).observe(root, { attributes: true, attributeFilter: ['class', 'data-still'] });
    }

    // ---------------- state ----------------
    let on = false;
    let paused = false;
    let held = false;       // calm() when it was last looked at
    let ended = false;
    let stops = [];
    let at = 0;
    let clock = 0;
    let typed = 0;
    let line = '';
    let arrived = false;
    let acted = false;
    let actedAt = -1e4;
    let trip = 0;           // goes up with every move; what was planned for an older one is dropped
    let opener = null;
    let graceUntil = 0;     // a trackpad may still be coasting when the tour starts
    let watchIn = 0;
    let spot = null;        // the part of the page on show
    let framed = null;      // what the corners go around
    let spotEl;
    let dotEl;
    let beamEl;
    let parked = 0;         // where we left the page, and where the target was, to notice changes
    let home = 0;

    const first = () => (calm() ? stops.findIndex(stop => stop.at) : 0);
    const sized = el => {
        const box = el?.getBoundingClientRect();
        return !!box && box.width > 8 && box.height > 24;
    };

    // ---------------- where things go on the screen ----------------
    let head = 0;           // the height of the header, and of the panel with the gap below it
    let foot = 0;
    let widths = [];
    function measure() {
        head = $('#topNav')?.getBoundingClientRect().bottom || 0;
        foot = panel.offsetHeight + (parseFloat(getComputedStyle(panel).bottom) || 14);
        widths = Array.from(ui.road.children, bar => bar.offsetWidth || 30);
        root.style.setProperty('--guide-h', `${Math.round(foot)}px`);
    }
    function room() {
        const top = head + 16;
        const bottom = innerHeight - foot;
        // where the rover stands on the panel, leave it some air if there is enough
        return { top, bottom: bottom - 14, clear: bottom - (small.matches ? 14 : 58) };
    }
    function choose(stop) {
        const { top, bottom } = room();
        const list = stop.at.map(sel => $(sel)).filter(sized);
        if (!list.length) return (stop.or && [$(stop.or)].find(sized)) || null;
        return list.find(el => el.getBoundingClientRect().height <= bottom - top) || list[list.length - 1];
    }
    // how far the page has to be scrolled to show the target well
    function aim() {
        const box = spot.getBoundingClientRect();
        const { top, bottom, clear } = room();
        const free = (box.height <= clear - top ? clear : bottom) - top;
        const gap = Math.max(0, (free - box.height) / 2);
        return clamp(box.top + scrollY - top - gap, 0, Math.max(0, root.scrollHeight - innerHeight));
    }

    // ---------------- moving the page ----------------
    // A short way is a quick scroll. A long way would be a blur, so the page dissolves in blocks,
    // jumps, and comes back while the last stretch rolls in.
    let gliding = 0;
    let cut = null;
    const jump = y => window.scrollTo(0, y);
    function dissolve(level) {
        if (!level) {
            cut?.el.remove();
            cut = null;
            return;
        }
        if (!cut) {
            const el = document.createElement('canvas');
            el.className = 'guide-cut';
            el.setAttribute('aria-hidden', 'true');
            el.width = Math.ceil(innerWidth / 8);
            el.height = Math.ceil(innerHeight / 8);
            el.style.width = `${el.width * 8}px`;
            el.style.height = `${el.height * 8}px`;
            document.body.append(el);
            cut = { el, c: el.getContext('2d'), level: 0, color: getComputedStyle(root).getPropertyValue('--surface').trim() || '#f6f8f3' };
        }
        if (cut.level === level) return;
        cut.level = level;
        const tile = document.createElement('canvas');
        tile.width = tile.height = 4;
        const c = tile.getContext('2d');
        c.fillStyle = cut.color;
        kit.art.BAYER.forEach((b, i) => { if (b < level) c.fillRect(i & 3, i >> 2, 1, 1); });
        cut.c.clearRect(0, 0, cut.el.width, cut.el.height);
        cut.c.fillStyle = cut.c.createPattern(tile, 'repeat');
        cut.c.fillRect(0, 0, cut.el.width, cut.el.height);
    }
    function halt() {
        cancelAnimationFrame(gliding);
        gliding = 0;
        dissolve(0);
        root.style.removeProperty('scroll-behavior');
    }
    function glide(where, done) {
        halt();
        // the page scrolls smoothly by itself, which would lag behind every step taken here
        root.style.scrollBehavior = 'auto';
        const from = scrollY;
        const way = where() - from;
        const finish = () => {
            jump(where());
            halt();
            done?.();
        };
        if (calm() || Math.abs(way) < 3) {
            finish();
            return;
        }
        const far = Math.abs(way) > innerHeight * 1.6;
        const dir = Math.sign(way);
        const run = far ? 520 : clamp(360 + Math.abs(way) * 0.42, 420, 860);
        const OUT = 200;
        let start = 0;
        let jumped = false;
        const frame = now => {
            start ||= now;
            const t = now - start;
            if (far && t < OUT) {
                const k = t / OUT;
                dissolve(Math.max(1, Math.round(k * 16)));
                jump(from + dir * innerHeight * 0.1 * k * k);
            } else if (far && !jumped) {
                // one frame fully covered while the browser lays out the new place
                jumped = true;
                dissolve(16);
                jump(where() - dir * innerHeight * 0.3);
                start = now - OUT;
            } else {
                const k = Math.min(1, (far ? t - OUT : t) / run);
                if (far) dissolve(Math.max(0, Math.round((1 - k * 2) * 16)));
                if (k === 1) {
                    gliding = 0;
                    finish();
                    return;
                }
                // the goal is asked again each time: things above it may still be growing
                const goal = where();
                if (far) jump(goal - dir * innerHeight * 0.3 * (1 - k) ** 3);
                else jump(from + (goal - from) * (k < 0.5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2));
            }
            gliding = requestAnimationFrame(frame);
        };
        gliding = requestAnimationFrame(frame);
    }

    // ---------------- the corners, the dot and the dotted line ----------------
    function place() {
        if (!framed || spotEl.hidden) return;
        const box = framed.getBoundingClientRect();
        const { top, bottom } = room();
        const out = 9;
        Object.assign(spotEl.style, {
            left: `${Math.round(box.left + scrollX - out)}px`,
            top: `${Math.round(box.top + scrollY - out)}px`,
            width: `${Math.round(box.width + out * 2)}px`,
            // something taller than the screen gets its corners around the part in view
            height: `${Math.round(Math.min(box.height, bottom - top) + out * 2)}px`
        });
    }
    function clearSpot() {
        spot?.classList.remove('is-guide-spot');
        spotEl.classList.remove('is-set');
        [spotEl, dotEl, beamEl].forEach(el => { el.hidden = true; });
        spot = framed = null;
    }
    // the rover looks at a spot on the screen and lifts its arm towards it
    function lookAt(x, y) {
        const box = ui.canvas.getBoundingClientRect();
        const dx = x - (box.left + box.width / 2);
        const dy = box.top + box.height / 2 - y;
        rover.face = dx < 0 ? -1 : 1;
        rover.arm = clamp(Math.atan2(dy, Math.abs(dx)) * 180 / Math.PI, 18, 84);
        rover.look = [Math.abs(dx) > 60 ? Math.sign(dx) : 0, -1];
        rover.since = rover.time;
    }
    function showPoint(stop) {
        if (!stop.point) return;
        const { top, bottom } = room();
        const found = spot.matches(stop.point) ? [spot] : Array.from(spot.querySelectorAll(stop.point));
        const box = found.map(el => el.getBoundingClientRect()).find(b => b.width > 4 && b.height > 6);
        if (!box) return;
        const big = box.height > 130;
        // beside a small thing, or above it where there is no room on the left; in the middle of a big one
        const beside = box.left >= 22;
        const x = Math.round(big ? box.left + box.width / 2 : (beside ? box.left - 13 : box.left + 8));
        const y = Math.round(big ? (Math.max(box.top, top) + Math.min(box.bottom, bottom)) / 2 : (beside ? box.top + box.height / 2 : box.top - 12));
        if (y < top - 12 || y > bottom || x > innerWidth) return;
        lookAt(x, y);
        rover.armFor = big ? 1.5 : 60;
        drawRover(ctx);
        if (calm() && big) return;
        dotEl.hidden = false;
        dotEl.style.left = `${x + scrollX}px`;
        dotEl.style.top = `${y + scrollY}px`;
        dotEl.classList.toggle('is-passing', big);
        if (calm()) return;
        const own = ui.canvas.getBoundingClientRect();
        const fx = own.left + rover.tip[0] * unit;
        const fy = own.top + rover.tip[1] * unit;
        const n = clamp(Math.round(Math.hypot(x - fx, y - fy) / 26), 3, beamEl.children.length);
        beamEl.hidden = true;
        Array.from(beamEl.children).forEach((bit, i) => {
            const k = (i + 1) / (n + 1);
            bit.hidden = i >= n;
            bit.style.transform = `translate(${Math.round((fx + (x - fx) * k) / 3) * 3}px, ${Math.round((fy + (y - fy) * k) / 3) * 3}px)`;
            bit.style.animationDelay = `${Math.round(k * 260)}ms`;
        });
        dotEl.style.setProperty('--wait', '300ms');
        void beamEl.offsetWidth;
        beamEl.hidden = false;
    }

    // ---------------- one stop to the next ----------------
    // for a screen reader; a moment late, because a box that has only just appeared is not listened to
    let hearing = 0;
    function hear(text) {
        clearTimeout(hearing);
        hearing = setTimeout(() => { ui.heard.textContent = text; }, 120);
    }
    function show(text) {
        const n = calm() ? text.length : Math.min(text.length, Math.floor(typed));
        rover.talking = n < text.length && !paused;
        if (ui.said.textContent.length === n && ui.said.textContent + ui.rest.textContent === text) return;
        ui.said.textContent = text.slice(0, n);
        ui.rest.textContent = text.slice(n);
    }
    function label() {
        const stop = stops[at];
        const places = stops.filter(item => item.at);
        panel.classList.toggle('is-paused', paused);
        panel.classList.toggle('is-done', ended);
        ui.name.textContent = stop.name;
        ui.count.textContent = stop.at ? `${places.indexOf(stop) + 1} / ${places.length}` : '';
        ui.play.innerHTML = `${icon(paused ? PLAY : PAUSE)}<span>${paused ? 'Play' : 'Pause'}</span>`;
        ui.play.classList.toggle('btn--main', paused);
        ui.back.hidden = ended;
        ui.next.hidden = ended;
        ui.play.hidden = ended || calm();
        // without a clock Next is the main button
        if (ui.next.classList.contains('btn--main') !== calm()) {
            ui.next.className = calm() ? 'btn btn--main px px--s guide__play' : 'btn px px--s guide__icon';
            ui.next.innerHTML = `${calm() ? '<span>Next</span>' : ''}${icon(NEXT)}`;
        }
        ui.end.forEach(el => { el.hidden = !ended; });
    }
    function fill() {
        const bars = ui.road.children;
        stops.forEach((stop, i) => {
            const k = i < at || ended ? 1 : (i > at ? 0 : (calm() ? 1 : Math.min(1, clock / stop.secs)));
            // it grows by whole pixels of the drawing
            const width = k === 1 ? '100%' : `${Math.round(k * widths[i] / 3) * 3}px`;
            const bar = bars[i].firstChild;
            if (bar.style.width !== width) bar.style.width = width;
        });
    }
    // the rover parks in the middle of the stretch that belongs to the stop
    function parkAt(i) {
        const bar = ui.road.children[i];
        const w = panel.clientWidth || 300;
        return clamp(bar.offsetLeft + bar.offsetWidth / 2, 34, Math.max(34, w - 34));
    }
    function put() {
        const wide = AW * unit;
        // inside the panel guide.css says where it stands
        ui.canvas.style.transform = small.matches ? '' : `translateX(${Math.round((rover.x - wide / 2) / unit) * unit}px)`;
    }
    // whole screen pixels for every pixel of the drawing
    function fit() {
        const wide = kit.art.crispNear(AW * (small.matches ? 2 : 3), AW);
        unit = wide / AW;
        ui.canvas.style.width = `${wide}px`;
    }

    function go(i, dir = 1) {
        const mine = (trip += 1);
        halt();
        clearSpot();
        const had = panel.contains(document.activeElement);
        // a part that is missing, or that has not drawn itself, is passed over
        let to = clamp(i, 0, stops.length - 1);
        while (stops[to]?.at && !choose(stops[to]) && stops[to + dir]) to += dir;
        if (stops[to].at && !choose(stops[to])) {
            if (dir < 0 && to < stops.length - 1) go(to + 1, 1);
            else stop();
            return;
        }
        at = to;
        const next = stops[at];
        clock = 0;
        typed = 0;
        arrived = false;
        acted = false;
        ended = !!next.last;
        if (ended) paused = false;
        line = lineOf(next);
        label();
        show(line);
        measure();
        fill();
        hear(next.at ? `${next.name}. ${line}` : line);
        // a button that just went away must not take the focus with it
        const now = document.activeElement;
        if (had && (!panel.contains(now) || now.hidden)) (ended ? ui.end[0] : ui.next).focus({ preventScroll: true });
        drive(parkAt(at), next.at ? 0.85 : 1.1);
        if (!next.at) {
            rover.wave = 2.2;
            arrived = true;
        } else {
            spot = choose(next);
            // parts of the page fade in when they are first reached; this one is needed now
            for (let el = spot; el; el = el.parentElement) el.classList.remove('rv-wait');
            glide(aim, () => { if (trip === mine) arrive(); });
        }
        if (calm()) {
            put();
            drawRover(ctx);
        }
    }

    function arrive() {
        const mine = trip;
        const next = stops[at];
        arrived = true;
        parked = scrollY;
        home = spot.getBoundingClientRect().top + scrollY;
        framed = (next.frame && $(next.frame, spot)) || spot;
        spot.classList.add('is-guide-spot');
        spotEl.hidden = false;
        place();
        void spotEl.offsetWidth;
        spotEl.classList.add('is-set');
        if (ended) {
            rover.joy = calm() ? 0 : 1.9;
            rover.look = [0, 0];
            return;
        }
        const wait = calm() ? 0 : 260;
        setTimeout(() => { if (trip === mine && on) showPoint(next); }, wait);
        runDemo(wait + 320);
    }

    // demos build themselves when they come near the screen, so the first call can be early
    function runDemo(wait, tries = 12) {
        const mine = trip;
        const { act } = stops[at];
        if (!act || acted) return;
        setTimeout(() => {
            if (trip !== mine || !on) return;
            actedAt = performance.now();
            acted = act() !== false;
            if (!acted && tries) runDemo(200, tries - 1);
        }, wait);
    }

    function pause() {
        if (!on || paused || ended || calm()) return;
        paused = true;
        trip += 1;
        if (gliding) arrived = false;
        halt();
        beamEl.hidden = true;
        rover.arm = null;
        rover.look = [0, 0];
        rover.rest = 1.5;
        label();
        ui.name.textContent = 'Paused, take your time';
        hear('Paused, take your time.');
        typed = line.length;
        show(line);
    }

    function play() {
        if (!on || !paused) return;
        paused = false;
        rover.rest = 0;
        label();
        // leave enough of the stop to be worth coming back to
        clock = Math.min(clock, Math.max(0, stops[at].secs - 2.6));
        hear(`${stops[at].name}.`);
        if (!spot) return;
        const mine = (trip += 1);
        if (arrived && Math.abs(scrollY - aim()) < 40) {
            parked = scrollY;
            if (dotEl.hidden) showPoint(stops[at]);
            runDemo(200);
            return;
        }
        glide(aim, () => { if (trip === mine) arrive(); });
    }

    // after a small correction: the same stop, a little further up or down
    function settle() {
        parked = scrollY;
        home = spot.getBoundingClientRect().top + scrollY;
        place();
        showPoint(stops[at]);
    }

    // the page can change under us: a demo that builds itself, or someone dragging the scrollbar
    function watch() {
        if (!arrived || !spot || gliding || paused || ended) return;
        const top = spot.getBoundingClientRect().top + scrollY;
        const grew = Math.abs(top - home) > 4;
        const moved = Math.abs(scrollY - parked) > 30;
        const ours = grew || performance.now() - actedAt < 1200;
        if (moved && !ours) {
            pause();
            return;
        }
        if (moved || Math.abs(top - home) > 24) {
            dotEl.hidden = beamEl.hidden = true;
            home = top;
            glide(aim, settle);
        }
    }

    function tick(dt) {
        if (!on) return;
        stepRover(dt);
        put();
        drawRover(ctx);
        if (typed < line.length) {
            typed += dt * 62;
            show(line);
        } else rover.talking = false;
        watchIn -= dt;
        if (watchIn <= 0) {
            watchIn = 0.25;
            place();
            watch();
        }
        if (paused || ended) return;
        clock += dt;
        fill();
        if (clock >= stops[at].secs) go(at + 1, 1);
    }

    // The tour keeps its own time: it is not one of the animations that "Pause animations" stops,
    // it changes to going by hand instead.
    let beat = 0;
    let beatAt = 0;
    function turn(now) {
        beat = 0;
        if (!on || calm() || document.hidden) return;
        if (now - beatAt >= 31) {
            tick(Math.min(0.1, (now - beatAt) / 1000));
            beatAt = now;
        }
        if (!beat) wind(beatAt);
    }
    function wind(since = performance.now()) {
        if (beat || !on || calm() || document.hidden) return;
        beatAt = since;
        beat = requestAnimationFrame(turn);
    }
    // that switch was pressed during the tour: the page stays where it is
    function hold() {
        held = calm();
        trip += 1;
        if (gliding) arrived = false;
        halt();
        beamEl.hidden = true;
        typed = line.length;
        paused = !held && !ended;
        Object.assign(rover, { x: parkAt(at), t: 1, joy: 0, wave: 0, rest: 0, talking: false, bits: [] });
        label();
        if (paused) ui.name.textContent = 'Paused, take your time';
        show(line);
        fill();
        put();
        wind();
    }

    // ---------------- start and stop ----------------
    function start(from) {
        if (on) {
            play();
            return;
        }
        stops = STOPS.filter(stop => !stop.at || stop.at.concat(stop.or || []).some(sel => $(sel)));
        if (!stops.some(stop => stop.at)) return;
        if (!panel) build();
        opener = from instanceof Element ? from : (document.activeElement !== document.body ? document.activeElement : null);
        on = true;
        paused = ended = false;
        graceUntil = performance.now() + 700;
        actedAt = -1e4;
        root.classList.add('is-guided');
        ui.road.replaceChildren(...stops.map(stop => {
            const bar = document.createElement('i');
            bar.style.setProperty('--w', stop.secs || 3);
            bar.append(document.createElement('b'));
            return bar;
        }));
        panel.hidden = false;
        held = calm();
        fit();
        Object.assign(rover, { x: -40, t: 1, joy: 0, wave: 0, rest: 0, arm: null, bits: [], face: 1 });
        go(first(), 1);
        wind();
        (calm() ? ui.next : ui.play).focus({ preventScroll: true });
    }

    function stop() {
        if (!on) return;
        on = false;
        trip += 1;
        halt();
        clearSpot();
        hear('');
        // the button that started it gets the focus back, wherever it is, and the page stays put
        const back = opener?.isConnected ? opener : $('#main');
        back?.focus({ preventScroll: true });
        panel.hidden = true;
        root.classList.remove('is-guided');
        root.style.removeProperty('--guide-h');
    }

    // ---------------- the visitor is in charge ----------------
    function listen() {
        const ours = event => panel.contains(event.target);
        addEventListener('wheel', event => {
            if (Math.abs(event.deltaY) <= 1 || performance.now() < graceUntil) return;
            if (on) pause();
            else halt();
        }, { passive: true });
        document.addEventListener('pointerdown', event => {
            if (!on) halt();
            else if (!ours(event)) pause();
        }, true);
        document.addEventListener('focusin', event => {
            if (on && !ours(event) && performance.now() - actedAt > 300) pause();
        });
        document.addEventListener('keydown', event => {
            if (!on) return;
            const { key } = event;
            if (key === 'Escape') {
                // Escape first closes whatever is open on top
                if (!$('dialog[open]') && !$('#siteNav.is-open')) stop();
                return;
            }
            if (/^(Tab|Shift|Control|Alt|Meta|AltGraph|CapsLock|Fn.*|Audio.*|Media.*|Volume.*)$/.test(key)) return;
            if (ours(event) && (key === 'Enter' || key === ' ') && event.target.closest('button, a')) return;
            pause();
        }, true);
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) pause();
            else wind();
        });
        addEventListener('scroll', () => { if (on) place(); }, { passive: true });
        if ('ResizeObserver' in window) new ResizeObserver(() => { if (on) place(); }).observe(document.body);
        let timer = 0;
        addEventListener('resize', () => {
            clearTimeout(timer);
            timer = setTimeout(() => {
                if (!on) return;
                fit();
                measure();
                Object.assign(rover, { x: parkAt(at), t: 1 });
                put();
                fill();
                place();
                if (!spot || paused || gliding || !arrived) return;
                dotEl.hidden = beamEl.hidden = true;
                glide(aim, settle);
            }, 160);
        });
    }

    // ---------------- the buttons that start it ----------------
    document.querySelectorAll('[data-guide-start]').forEach(button => { button.hidden = false; });
    document.addEventListener('click', event => {
        const button = event.target.closest?.('[data-guide-start]');
        if (button) start(button);
    });

    window.siteGuide = { start, stop, get running() { return on; } };
})();
