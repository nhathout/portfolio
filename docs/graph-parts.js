// Smaller parts of index.html: the roots wires beside the portrait, the preview of the
// course game, the project filter, the quick note, and the Boston skyline.
// graph.js runs this file through window.GraphParts once the page is ready.
(() => {
    'use strict';

    const chance = i => { const s = Math.sin(i * 12.9898 + 4.1) * 43758.5453; return s - Math.floor(s); };

    // ================================================================
    // The skyline: one line from the left edge to the right, in a 1200 x 230 box.
    // Left to right: the Zakim Bridge, the Custom House Tower, downtown, the State House
    // dome, 200 Clarendon, the Berkeley Building, the Prudential Tower, 111 Huntington,
    // the Citgo sign, the ballpark lights, and the Longfellow Bridge.
    // ================================================================
    const SKYLINE = [
        'M0 190H46V176H78L98 112V66V112L118 176H168L188 112V66V112L208 176H246V164H268',
        'V146H284V98H291V86L301 48L311 86V98H318V130H336V104H362V90H372V78H384V90H394V122H410V112H436V164H450',
        'V152H468V140C468 118 478 110 488 109V98H492V109C502 110 512 118 512 140V152H530V164H556',
        'V26L594 34V118H604V92H611V80L620 64V50V64L629 80V92H636V132H650V58H656V50H669V18V50H682V58H688V120H702V74',
        'C702 56 736 56 736 74V146H752V134H782V150H812V142H844V130H830V84H876V130H862V142H890V160H906V104H896V90H934V104H924V160H948V172H980',
        'V150H976V136C976 122 996 122 996 136V150H992V166H1084V150H1080V136C1080 122 1100 122 1100 136V150H1096V172H1146V190H1200'
    ].join('');
    const DETAILS = [
        // bridge cables and decks, arches, tower faces
        'M98 74L52 174M98 88L66 174M98 74L140 174M98 88L126 174M188 74L146 174M188 88L160 174M188 74L236 174M188 88L220 174',
        'M284 112H318M301 92V98M468 152H512M478 152V164M490 152V164M502 152V164M575 30V164M669 58V164M719 60V164',
        'M992 190C996 172 1034 172 1038 190M1038 190C1042 172 1080 172 1084 190M906 118H924M906 132H924M906 146H924'
    ].join('');
    const SIGN = 'M853 90L869 121H837Z';
    // where windows go: x from, x to, y from, y to, spacing
    const PANES = [[287, 316, 104, 156, 8], [340, 392, 110, 158, 9], [414, 434, 118, 158, 9], [560, 592, 42, 158, 9], [608, 634, 98, 158, 8], [654, 686, 64, 158, 8], [706, 734, 80, 158, 8], [756, 780, 140, 160, 8], [786, 810, 156, 178, 8], [454, 526, 157, 163, 12]];

    window.GraphSkyline = { SKYLINE, DETAILS, SIGN, PANES }; // also used to draw a still outside a browser

    (window.GraphParts = window.GraphParts || []).push(kit => {
        const { $, $$, clamp, calm, ink, addTask, fit, packet, say, KINDS } = kit;

        // ================================================================
        // Roots: three inputs, one portrait, one output
        // ================================================================
        (() => {
            const panel = $('#aboutMe');
            const canvas = $('#rootsCanvas');
            const face = $('#aboutFrame');
            const pairs = [...$$('.roots li', panel).map(li => [li, face]), [face, $('.about__home', panel)]];
            let clock = 0;
            addTask(face, dt => {
                clock += dt;
                const r = panel.getBoundingClientRect();
                const ends = pairs.map(pair => pair.map(el => el.getBoundingClientRect()));
                const ctx = fit(canvas, r.width, r.height);
                ctx.clearRect(0, 0, r.width, r.height);
                ctx.lineCap = 'round';
                ends.forEach(([a, b], i) => {
                    const across = a.right <= b.left + 2;
                    const slot = i < 3 ? (i - 1) * 26 : 0;
                    const p = across
                        ? [a.right, a.top + a.height / 2, b.left, b.top + b.height / 2 + slot]
                        : [a.left + a.width / 2, a.bottom, b.left + b.width / 2 + slot, b.top];
                    const [x0, y0, x1, y1] = [p[0] - r.left, p[1] - r.top, p[2] - r.left, p[3] - r.top];
                    const pull = (across ? x1 - x0 : y1 - y0) * 0.55;
                    const [ax, ay, bx, by] = across ? [x0 + pull, y0, x1 - pull, y1] : [x0, y0 + pull, x1, y1 - pull];
                    const at = t => {
                        const u = 1 - t;
                        return [0, 1].map(k => u * u * u * [x0, y0][k] + 3 * u * u * t * [ax, ay][k] + 3 * u * t * t * [bx, by][k] + t * t * t * [x1, y1][k]);
                    };
                    ctx.strokeStyle = ink.edge;
                    ctx.lineWidth = 2.4;
                    ctx.beginPath();
                    ctx.moveTo(x0, y0);
                    ctx.bezierCurveTo(ax, ay, bx, by, x1, y1);
                    ctx.stroke();
                    ctx.fillStyle = ink.ink;
                    [[x0, y0], [x1, y1]].forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x, y, 4, 0, 7); ctx.fill(); });
                    // roots arrive one after another, then something goes out
                    const t = calm ? 0.5 : (clock * 0.42 + (i < 3 ? i * 0.22 : 0.55)) % 1.25;
                    if (t > 1) return;
                    const [x, y] = at(t);
                    const [x2, y2] = at(Math.min(1, t + 0.03));
                    ctx.fillStyle = ink[KINDS[i]];
                    packet(ctx, x, y, Math.atan2(y2 - y, x2 - x), 7);
                });
                return !calm;
            }, '40px');
        })();

        // ================================================================
        // A preview of the course game: it plays itself, or follows the pointer
        // ================================================================
        (() => {
            const canvas = $('#gamePreview');
            const NAMES = ['EK505', 'EC601', 'CS585', 'EC535', 'EC518', 'EC414', 'EC523', 'EC418', 'Thesis'];
            let W = 0, H = 0, bricks = [], bits = [], hand = null;
            const ball = { x: 0, y: 0, vx: 0.6, vy: -0.8 };
            let bat = 0, batW = 84, broken = 0, clear = 0;
            function lay() {
                const cols = W < 460 ? 3 : 5;
                const gap = 8, h = W < 460 ? 32 : 38;
                const w = (W - 36 - gap * (cols - 1)) / cols;
                bricks = [];
                let c = 0, r = 0;
                NAMES.forEach((name, i) => {
                    const span = name === 'Thesis' && cols === 5 ? 2 : 1;
                    bricks.push({ name, x: 18 + c * (w + gap), y: 18 + r * (h + gap), w: w * span + gap * (span - 1), h, hits: name === 'Thesis' ? 3 : 1, kind: KINDS[i % 4], shake: 0 });
                    c += span;
                    if (c >= cols) { c = 0; r += 1; }
                });
                batW = clamp(W * 0.17, 62, 100);
            }
            function serve() {
                ball.x = W / 2; ball.y = H * 0.66;
                const a = -Math.PI / 2 + (chance(broken + 3) - 0.5) * 1.1;
                ball.vx = Math.cos(a); ball.vy = Math.sin(a);
            }
            function step(dt) {
                const w = canvas.clientWidth, h = canvas.clientHeight;
                if (!w) return false;
                if (w !== W || h !== H) { W = w; H = h; lay(); serve(); bat = W / 2; }
                const speed = 235 + W * 0.09;
                const R = 7, floor = H - 48; // the caption sits under the bat
                if (!calm) {
                    ball.x += ball.vx * speed * dt;
                    ball.y += ball.vy * speed * dt;
                    const goal = hand === null ? ball.x + Math.sin(ball.x * 0.03) * batW * 0.3 : hand;
                    bat += clamp(goal - bat, -dt * 640, dt * 640);
                    bat = clamp(bat, batW / 2 + 6, W - batW / 2 - 6);
                    if (ball.x < R) { ball.x = R; ball.vx = Math.abs(ball.vx); }
                    if (ball.x > W - R) { ball.x = W - R; ball.vx = -Math.abs(ball.vx); }
                    if (ball.y < R) { ball.y = R; ball.vy = Math.abs(ball.vy); }
                    if (ball.vy > 0 && ball.y > floor - R - 6 && ball.y < floor + 6 && Math.abs(ball.x - bat) < batW / 2 + R) {
                        const off = clamp((ball.x - bat) / (batW / 2), -1, 1);
                        const a = -Math.PI / 2 + off * 0.95;
                        ball.vx = Math.cos(a); ball.vy = Math.sin(a);
                    }
                    if (ball.y > H + 10) serve();
                    for (const b of bricks) {
                        if (b.hits <= 0) continue;
                        const nx = clamp(ball.x, b.x, b.x + b.w), ny = clamp(ball.y, b.y, b.y + b.h);
                        if (Math.hypot(ball.x - nx, ball.y - ny) > R) continue;
                        if (Math.abs(ball.x - nx) > Math.abs(ball.y - ny)) ball.vx = Math.sign(ball.x - nx) * Math.abs(ball.vx);
                        else ball.vy = (ball.y > b.y + b.h / 2 ? 1 : -1) * Math.abs(ball.vy);
                        b.hits -= 1;
                        b.shake = 0.25;
                        broken += 1;
                        for (let i = 0; i < (b.hits ? 4 : 10); i += 1) bits.push({ x: ball.x, y: ball.y, vx: (chance(broken * 9 + i) - 0.5) * 260, vy: (chance(broken * 7 + i) - 0.7) * 220, t: 0, kind: b.kind });
                        break;
                    }
                    if (bricks.every(b => b.hits <= 0)) { clear += dt; if (clear > 1.1) { clear = 0; lay(); } }
                    bits.forEach(b => { b.t += dt; b.vy += 520 * dt; b.x += b.vx * dt; b.y += b.vy * dt; });
                    bits = bits.filter(b => b.t < 0.8);
                }
                const ctx = fit(canvas, W, H);
                ctx.clearRect(0, 0, W, H);
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                bricks.forEach(b => {
                    if (b.hits <= 0) return;
                    b.shake = Math.max(0, b.shake - dt);
                    const x = b.x + Math.sin(b.shake * 70) * b.shake * 14;
                    ctx.fillStyle = ink.raised;
                    ctx.strokeStyle = ink[b.kind];
                    ctx.lineWidth = b.hits > 1 ? 3 : 1.5;
                    ctx.beginPath();
                    if (ctx.roundRect) ctx.roundRect(x, b.y, b.w, b.h, 6); else ctx.rect(x, b.y, b.w, b.h);
                    ctx.fill(); ctx.stroke();
                    ctx.fillStyle = ink[b.kind];
                    ctx.fillRect(x, b.y + 6, 4, b.h - 12);
                    ctx.fillStyle = ink.ink;
                    ctx.font = '600 14px "IBM Plex Sans", system-ui, sans-serif';
                    ctx.fillText(b.name, x + b.w / 2 + 2, b.y + b.h / 2 + 1);
                });
                bits.forEach(b => { ctx.globalAlpha = 1 - b.t / 0.8; ctx.fillStyle = ink[b.kind]; ctx.fillRect(b.x - 4, b.y - 2, 8, 4); });
                ctx.globalAlpha = 1;
                ctx.fillStyle = ink.ink;
                ctx.beginPath();
                if (ctx.roundRect) ctx.roundRect(bat - batW / 2, floor, batW, 10, 5); else ctx.rect(bat - batW / 2, floor, batW, 10);
                ctx.fill();
                ctx.fillStyle = ink.learn;
                ctx.beginPath(); ctx.arc(ball.x, ball.y, R, 0, 7); ctx.fill();
                return !calm;
            }
            addTask(canvas, step, '0px');
            canvas.addEventListener('pointermove', event => { hand = event.clientX - canvas.getBoundingClientRect().left; });
            ['pointerleave', 'pointerup', 'pointercancel'].forEach(name => canvas.addEventListener(name, () => { hand = null; }));
        })();

        // ================================================================
        // Project filter
        // ================================================================
        (() => {
            const box = $('#moreBox');
            const older = $('#olderBox');
            const items = $$('.pj', box);
            const buttons = $$('[data-filter]', box);
            const olderText = $('summary span', older);
            const closed = olderText.textContent;
            older.addEventListener('toggle', () => { olderText.textContent = older.open ? 'Hide the older and smaller projects' : closed; });
            buttons.forEach(button => button.addEventListener('click', () => {
                const want = button.dataset.filter;
                buttons.forEach(b => b.setAttribute('aria-pressed', String(b === button)));
                items.forEach(item => { item.hidden = want !== 'all' && !item.dataset.cat.split(' ').includes(want); });
                if (want !== 'all') older.open = true;
                box.classList.toggle('is-filtered', want !== 'all');
            }));
            // a link to a project that is filtered out or folded away brings it back first
            document.addEventListener('click', event => {
                const link = event.target.closest && event.target.closest('a[href*="#p-"]');
                const item = link && document.getElementById(link.hash.slice(1));
                if (!item) return;
                if (item.hidden) buttons[0].click();
                const fold = item.closest('details');
                if (fold) fold.open = true;
            }, true);
        })();

        // ================================================================
        // Quick note: opens a draft in the visitor's own mail app
        // ================================================================
        (() => {
            const form = $('#quick');
            const text = $('#quickText');
            const topics = $$('[data-topic]', form);
            let topic = topics[0].dataset.topic;
            topics.forEach(button => button.addEventListener('click', () => {
                topic = button.dataset.topic;
                topics.forEach(b => b.setAttribute('aria-pressed', String(b === button)));
            }));
            const to = $('.contact__mail a').textContent.trim();
            const subject = () => `${topic}, via noahhathout.com`;
            form.addEventListener('submit', event => {
                event.preventDefault();
                const body = text.value.trim();
                const link = document.createElement('a');
                link.href = `mailto:${to}?subject=${encodeURIComponent(subject())}${body ? `&body=${encodeURIComponent(body)}` : ''}`;
                document.body.append(link);
                link.click();
                link.remove();
                say('A draft should open in your email app. Nothing is sent from this page.');
            });
            $('#quickCopy').addEventListener('click', () => {
                kit.copy(`To: ${to}\nSubject: ${subject()}\n\n${text.value.trim()}`, 'Note copied. Paste it into any email.', `Copying is blocked here. The address is ${to}`);
            });
        })();

        // ================================================================
        // Boston, by its own clock
        // ================================================================
        (() => {
            const svg = $('#skyline');
            const box = $('#boston');
            const clock = $('#bostonClock');
            const button = $('#bostonTime');
            const NS = 'http://www.w3.org/2000/svg';
            const add = (tag, set, parent = svg) => {
                const el = document.createElementNS(NS, tag);
                Object.entries(set).forEach(([key, value]) => el.setAttribute(key, value));
                parent.append(el);
                return el;
            };
            const stars = add('g', { class: 'sky-stars' });
            for (let i = 0; i < 26; i += 1) {
                const x = 40 + chance(i) * 1120, y = 8 + chance(i + 40) * 74;
                add('path', { d: `M${x} ${y - 3}V${y + 3}M${x - 3} ${y}H${x + 3}` }, stars);
            }
            const orb = add('g', { class: 'sky-orb' });
            const sun = add('circle', { r: 17, class: 'sky-sun' }, orb);
            const moon = add('path', { d: 'M9 -14A17 17 0 1 0 13 11A14 14 0 0 1 9 -14Z', class: 'sky-moon' }, orb);
            const panes = add('g', { class: 'sky-panes' });
            const lights = [];
            PANES.forEach(([x0, x1, y0, y1, gap]) => {
                for (let y = y0; y <= y1 - 4; y += gap + 2) {
                    for (let x = x0; x <= x1 - 4; x += gap) lights.push({ el: add('rect', { x, y, width: 3.6, height: 4.6 }, panes), at: chance(lights.length + 7) });
                }
            });
            add('path', { d: DETAILS, class: 'sky-thin' });
            const mass = add('path', { d: SKYLINE, class: 'sky-line', pathLength: 1 });
            add('path', { d: SIGN, class: 'sky-sign' });
            add('path', { d: 'M60 204H210M250 214H420M470 204H560M600 216H790M840 204H930M960 214H1140', class: 'sky-water' });
            const boat = add('g', { class: 'sky-boat' });
            add('path', { d: 'M-13 0H13L8 6H-8ZM0 -2V-26L12 -5H0M-3 -5V-20L-11 -5Z' }, boat);
            const runner = add('rect', { x: -7, y: -3, width: 14, height: 6, rx: 1.5, class: 'sky-packet' });

            const zone = { timeZone: 'America/New_York' };
            const hourNow = () => {
                try {
                    const parts = new Intl.DateTimeFormat('en-US', { ...zone, hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(new Date());
                    const get = type => Number(parts.find(p => p.type === type).value);
                    return get('hour') + get('minute') / 60;
                } catch (error) { return 12; }
            };
            const LOOKS = [['Boston time', null], ['Morning', 8], ['Dusk', 18.6], ['Night', 22.5]];
            let look = 0;
            function paint() {
                const h = LOOKS[look][1] ?? hourNow();
                const day = h >= 6.5 && h < 18;
                const dusk = h >= 18 && h < 19.5;
                // the sun crosses from 6 to 19, the moon through the night
                const t = day || dusk ? (h - 6) / 13.5 : ((h + 24 - 19.5) % 24) / 11;
                orb.style.transform = `translate(${(330 + 540 * t).toFixed(1)}px, ${(104 - Math.sin(Math.PI * clamp(t, 0, 1)) * 82).toFixed(1)}px)`;
                sun.style.opacity = day || dusk ? 1 : 0;
                moon.style.opacity = day || dusk ? 0 : 1;
                stars.style.opacity = day ? 0 : dusk ? 0.35 : 1;
                const level = day ? 0.05 : dusk ? 0.35 : h > 22 || h < 5 ? 0.42 : 0.6;
                lights.forEach(l => l.el.classList.toggle('is-lit', l.at < level));
                clock.textContent = new Intl.DateTimeFormat('en-US', { ...zone, hour: 'numeric', minute: '2-digit', timeZoneName: 'short' }).format(new Date());
                $('span', button).textContent = look ? `Showing: ${LOOKS[look][0].toLowerCase()}` : 'Change the time of day';
            }
            button.addEventListener('click', () => { look = (look + 1) % LOOKS.length; paint(); });
            paint();
            setInterval(() => { if (!document.hidden) paint(); }, 20000);

            // the line is drawn when it comes into view
            if (calm || !('IntersectionObserver' in window)) box.classList.add('is-drawn');
            else {
                const watch = new IntersectionObserver(entries => {
                    if (!entries[entries.length - 1].isIntersecting) return;
                    watch.disconnect();
                    box.classList.add('is-drawn');
                }, { threshold: 0.45 });
                watch.observe(svg);
            }

            const whole = mass.getTotalLength();
            let s = -760, sail = 0.3; // the packet waits until the line has been drawn
            addTask(box, dt => {
                if (calm) { boat.style.transform = 'translate(560px, 206px)'; runner.style.opacity = 0; return false; }
                if (!box.classList.contains('is-drawn')) return true;
                s += dt * 210;
                sail = (sail + dt / 70) % 1;
                boat.style.transform = `translate(${(-30 + 1260 * sail).toFixed(1)}px, ${(205 + Math.sin(s * 0.008) * 1.5).toFixed(1)}px)`;
                const d = s % (whole + 500);
                const here = d >= 0 && d < whole;
                runner.style.opacity = here ? 1 : 0;
                if (here) {
                    const a = mass.getPointAtLength(d), b = mass.getPointAtLength(d + 2);
                    runner.setAttribute('transform', `translate(${a.x} ${a.y}) rotate(${Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI})`);
                }
                return true;
            }, '0px');
        })();
    });
})();
