// About section: the scroll-driven world tour (the portrait is in about-portrait.js, the
// hobbies are in arm.js). Its stops are the array right below. The pixel art
// is hand-drawn in SPRITES (one character per pixel, colors from PIXEL_PALETTE,
// "." = transparent) and painted onto tiny canvases scaled up with CSS.
(() => {
    const section = document.getElementById('about');
    if (!section) return;

    // -----------------------------------------------------------------
    //  Content: edit this array to add stops
    // -----------------------------------------------------------------

    // World tour stops, in order. Optional fields:
    //   photo: 'assets/opt/....webp'  shows a real picture instead of the pixel scene
    //   note:  extra line under the title
    //   stamp: ['line', 'line', ...]  a passport stamp on the card
    const aboutStops = [
        { flag: '🇺🇸', country: 'United States', region: 'North America', title: 'Where it all started', sprite: 'liberty', sky: ['#a9dcff', '#f4f9ff'], ground: '#5fae93' },
        { flag: '🇩🇪', country: 'Germany', region: 'Europe', title: 'First move abroad', sprite: 'brandenburg', sky: ['#bcc8ff', '#eef1ff'], ground: '#94b0c2' },
        { flag: '🇹🇷', country: 'Türkiye', region: 'Europe · Asia', title: 'Where East meets West', sprite: 'mosque', sky: ['#ffc38f', '#ffefdc'], ground: '#c98a4b' },
        { flag: '🇳🇱', country: 'Netherlands', region: 'Europe', title: 'Windmills, canals & bikes', sprite: 'windmill', sky: ['#9fdcff', '#e9fbff'], ground: '#38b764' },
        { flag: '🇹🇷', country: 'Türkiye', region: 'Europe · Asia', title: 'Back for round two', sprite: 'tea', sky: ['#ffb99c', '#fff0e6'], ground: '#b13e53' },
        { flag: '🇨🇳', country: 'China', region: 'Asia', title: 'Three continents, unlocked', sprite: 'pagoda', sky: ['#ffcfc2', '#fff4ee'], ground: '#566c86' },
        { flag: '🇩🇪', country: 'Germany', region: 'Europe', title: 'Another chapter in Germany', sprite: 'pretzel', sky: ['#cdd3ff', '#f6f3ff'], ground: '#94b0c2' },
        {
            flag: '🇺🇸',
            country: 'United States',
            region: 'North America',
            title: 'Home base 📍',
            sprite: 'citgo',
            night: true,
            sky: ['#1f2a55', '#5a4b99'],
            ground: '#333c57',
            note: 'High school at Ardrey Kell in Charlotte, NC (2017–2021), then Boston University: B.S. CE ’25, M.S. R&AS (thesis defended Dec 2026).',
            stamp: ['Odense · DK', 'Summer ’24', 'UR R&D intern']
        }
    ];

    // -----------------------------------------------------------------
    //  Pixel art
    // -----------------------------------------------------------------
    const PIXEL_PALETTE = {
        k: '#1a1c2c', D: '#333c57', G: '#566c86', L: '#94b0c2', w: '#f4f4f4',
        r: '#b13e53', o: '#ef7d57', y: '#ffcd75', l: '#a7f070', g: '#38b764',
        t: '#257179', n: '#29366f', b: '#3b5dc9', s: '#41a6f6', c: '#73eff7',
        p: '#5d275d', P: '#9ad9bd', Q: '#5fae93', q: '#2f6f5e', m: '#b86f3c',
        M: '#6e3b1f', e: '#e9b27a', R: '#e0433f', z: '#c98a4b', h: '#f2c9a0'
    };
    const SPRITES = {
        liberty: [
            '....y...............',
            '...yoy..............',
            '...oyo..............',
            '...kzk..............',
            '....Q....P.P.P......',
            '....Qq..PPPPPPP.....',
            '.....Qq..PPPPQ......',
            '.....Qq..PPPPQ......',
            '......QqqQPPQ.......',
            '.......QQQQQQQ......',
            '.......QPPPQQQQ.....',
            '.......QPPQQQPPPq...',
            '.......QPPQQQPPPq...',
            '.......QPQQQQPPPq...',
            '......QPPQQQQqqqq...',
            '......QPPQQQQQq.....',
            '......QPQQQQQQq.....',
            '.....QPPQQQQQQQq....',
            '...LLLLLLLLLLLLLLL..',
            '....GGGGGGGGGGGGG...',
            '....GLGGDGGGDGGLG...',
            '....GLGGDGGGDGGLG...',
            '....GGGGGGGGGGGGG...',
            '...DDDDDDDDDDDDDDD..'
        ],
        brandenburg: [
            '....................',
            '....................',
            '.........kk.........',
            '........kGGk........',
            '......k.kGGk.k......',
            '.....kGkGGGGkGk.....',
            '....kkkkkkkkkkkk....',
            '..mmmmmmmmmmmmmmmm..',
            '..meeeeeeeeeeeeeem..',
            '..mzzzzzzzzzzzzzzm..',
            '.yyyyyyyyyyyyyyyyyy.',
            '.eeeeeeeeeeeeeeeeee.',
            '.ye.ye.ye..ye.ye.ye.',
            '.ye.ye.ye..ye.ye.ye.',
            '.ye.ye.ye..ye.ye.ye.',
            '.ye.ye.ye..ye.ye.ye.',
            '.ye.ye.ye..ye.ye.ye.',
            '.ye.ye.ye..ye.ye.ye.',
            '.ye.ye.ye..ye.ye.ye.',
            '.ye.ye.ye..ye.ye.ye.',
            '.ye.ye.ye..ye.ye.ye.',
            'yyyyyyyyyyyyyyyyyyyy',
            'eeeeeeeeeeeeeeeeeeee',
            'mmmmmmmmmmmmmmmmmmmm'
        ],
        mosque: [
            '.y................y.',
            '.D................D.',
            'DDD..............DDD',
            'LLL......yy......LLL',
            'LwL......GG......LwL',
            'LLL.....DGGD.....LLL',
            'LLL....DLGGGD....LLL',
            'GGG...DLLGGGGD...GGG',
            'LwL..DLLGGGGGGD..LwL',
            'LLL..DLGGGGGGGD..LLL',
            'LLL.DDDDDDDDDDDD.LLL',
            'LLL.LnLLnLLnLLnL.LLL',
            'LLL.DDDDDDDDDDDD.LLL',
            'LLL.DGGD....DGGD.LLL',
            'LLLDLGGGDLLDLGGGDLLL',
            'LLLLLLLLLLLLLLLLLLLL',
            'LLLLnLLnLLLLnLLnLLLL',
            'LLLLnLLnLLLLnLLnLLLL',
            'LLLLLLLLLnnLLLLLLLLL',
            'LLLLLLLLnnnnLLLLLLLL',
            'LLLLLLLLnnnnLLLLLLLL',
            'GGGGGGGGGGGGGGGGGGGG',
            'DDDDDDDDDDDDDDDDDDDD',
            '....................'
        ],
        windmill: [
            '.ww..............ww.',
            '.wLw............wLw.',
            '..wLw..........wLw..',
            '...wLw........wLw...',
            '....wLw......wLw....',
            '.....wLw....wLw.....',
            '......wLw..wLw......',
            '.......wLkkLw.......',
            '........kyyk........',
            '.......wMkkMw.......',
            '......wLMmmMLw......',
            '.....wLwMmmMwLw.....',
            '....wLw.MmmmMwLw....',
            '...wLw.MmmmmmMwLw...',
            '..wLw..MmmwmmM.wLw..',
            '.ww....MmmwmmM..ww..',
            '.......MmmmmmM......',
            '......MmmmmmmmM.....',
            '......MmmyymmmM.....',
            '......MmmyymmmM.....',
            '.....MmmmyymmmmM....',
            '.....MmmmyymmmmM....',
            '....gggggggggggggg..',
            '...gggggggggggggggg.'
        ],
        windmill_b: [
            '.........ww.........',
            '.........wL.........',
            '.........wL.........',
            '.........wL.........',
            '.........wL.........',
            '.........wL.........',
            '.........wL.........',
            '.........kk.........',
            'wwwwwwwwkyykwwwwwwww',
            'LLLLLLLMkkkkMLLLLLLL',
            '........MmmM........',
            '........MmmM........',
            '........wLmmM.......',
            '.......MwLmmmM......',
            '.......MwLwmmM......',
            '.......MwLwmmM......',
            '.......MmwwmmM......',
            '......MmmmmmmmM.....',
            '......MmmyymmmM.....',
            '......MmmyymmmM.....',
            '.....MmmmyymmmmM....',
            '.....MmmmyymmmmM....',
            '....gggggggggggggg..',
            '...gggggggggggggggg.'
        ],
        tea: [
            '....................',
            '........w...w.......',
            '.......w...w........',
            '........w...w.......',
            '.......w...w........',
            '....................',
            '.....LLLLLLLLLL.....',
            '.....LwrrrrrrrL.....',
            '.....LworrrrrrL.....',
            '......LworrrrL......',
            '......LworrrrL......',
            '.......LorrrL.......',
            '........LrrL........',
            '.......LworrL.......',
            '......LworrrrL......',
            '......LworrrrL......',
            '......LworrrrL......',
            '......LLLLLLLL......',
            '....RRRRRRRRRRRR....',
            '...RwwwwwwwwwwwwR...',
            '....RRRRRRRRRRRR....',
            '......RRRRRRRR......',
            '....................',
            '....................'
        ],
        pagoda: [
            '.........yy.........',
            '.........yy.........',
            '........kyyk........',
            '..t....tttttt....t..',
            '...tttttttttttttt...',
            '......rrrrrrrr......',
            '......ryrrrryr......',
            '......rrrrrrrr......',
            '.t...tttttttttt...t.',
            '..tttttttttttttttt..',
            '.....rrrrrrrrrr.....',
            '.....ryrrrrrryr.....',
            '.....rrrrrrrrrr.....',
            't..tttttttttttttt..t',
            '.tttttttttttttttttt.',
            '....rrrrrrrrrrrr....',
            '....ryrrryyrrryr....',
            '....rrrrryyrrrrr....',
            '....rrrrryyrrrrr....',
            '....rrrrryyrrrrr....',
            '..LLLLLLLLLLLLLLLL..',
            '.GGGGGGGGGGGGGGGGGG.',
            '....................',
            '....................'
        ],
        pretzel: [
            '....................',
            '....................',
            '....................',
            '....................',
            '...MMM........MMM...',
            '.MemwmmM....MeemmmM.',
            '.MmmmmmmM..MemmwmmM.',
            'MemM.MmmmMMemmM.MmmM',
            'MmmM..MmmMMmmM..MmmM',
            'Mmm....MmmMmM....emM',
            'Mmw.....MmmM.....emM',
            'MmmM....MmmM....MemM',
            'MmmM....eMmm....MwmM',
            '.mmM...MeMmmM...Mmm.',
            '.MMM...emMMmm...MMM.',
            '.MmmM.MmmMMmmM.MemM.',
            '.MmmM.wmM..Mmm.MmmM.',
            '..MmmMmmM..MmmMmmM..',
            '...MmMmMMMMMMmMmM...',
            '....MMMMmwmmMMMM....',
            '......MMMMMMMM......',
            '....................',
            '....................',
            '....................'
        ],
        citgo: [
            '....................',
            '..DDDDDDDDDDDDDDDD..',
            '..DwwwwwwwwwwwwwwD..',
            '..DwwwwwwRRwwwwwwD..',
            '..DwwwwwRRRRwwwwwD..',
            '..DwwwwRRRRRRwwwwD..',
            '..DwwwRRwwwwRRwwwD..',
            '..DwwRRRRwwRRRRwwD..',
            '..DwRRRRRRRRRRRRwD..',
            '..DwwwwwwwwwwwwwwD..',
            '..DbbbbbbbbbbbbbbD..',
            '..DbwwbwwbwwbwwbbD..',
            '..DbwwbwwbwwbwwbbD..',
            '..DbbbbbbbbbbbbbbD..',
            '..DDDDDDDDDDDDDDDD..',
            '....G..G....G..G....',
            '....GG.G....G.GG....',
            '....G.GG....GG.G....',
            '....GG.G....G.GG....',
            '....G.GG....GG.G....',
            '..mmmmmmmmmmmmmmmm..',
            '..meMeMeMeMeMeMeMm..',
            '..mmmmmmmmmmmmmmmm..',
            '..meMeMeMeMeMeMeMm..'
        ],
        plane: [
            '...........DD...',
            '..........DsD...',
            'DD.......DssD...',
            'DsD.....DssD....',
            'DwwwwwwwwwwwwwD.',
            'DwsDsDsDsDsDwwwD',
            '.DwwwwwwwwwwwwD.',
            '......DssD......',
            '.....DssD.......',
            '.....DD.........'
        ]
    };

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

    // Paint a sprite at (dx, dy). `swap` maps palette keys to other keys or raw colors.
    function paint(ctx, rows, dx = 0, dy = 0, swap = null) {
        for (let y = 0; y < rows.length; y++) {
            const row = rows[y];
            for (let x = 0; x < row.length; x++) {
                let key = row[x];
                if (key === '.') continue;
                if (swap && swap[key]) key = swap[key];
                if (key === '.') continue;
                ctx.fillStyle = PIXEL_PALETTE[key] || key;
                ctx.fillRect(dx + x, dy + y, 1, 1);
            }
        }
    }

    function createSpriteCanvas(name, className) {
        const rows = SPRITES[name];
        const canvas = document.createElement('canvas');
        canvas.width = rows[0].length;
        canvas.height = rows.length;
        canvas.className = className;
        canvas.setAttribute('aria-hidden', 'true');
        paint(canvas.getContext('2d'), rows);
        return canvas;
    }

    function repaint(canvas, draw) {
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        draw(ctx);
    }

    // One slow shared ticker drives every pixel animation; it idles when nothing is active.
    const animators = new Set();
    let tickTimer = null;
    let tickFrame = 0;

    function tick() {
        tickFrame += 1;
        let busy = false;
        animators.forEach(animator => {
            if (!animator.active) return;
            busy = true;
            animator.step(tickFrame);
        });
        if (!busy) {
            clearInterval(tickTimer);
            tickTimer = null;
        }
    }

    function setAnimatorActive(animator, active) {
        if (!animator || animator.active === active) return;
        animator.active = active;
        if (active && !reducedMotion && !tickTimer) {
            tickTimer = setInterval(tick, 140);
        }
        if (!active) animator.rest?.();
    }

    function registerAnimator(animator) {
        animator.active = false;
        animators.add(animator);
        return animator;
    }

    // Per-sprite animations of the stops. Each returns { step(frame), rest() }.
    const spriteAnimations = {
        windmill(canvas) {
            return {
                step: frame => repaint(canvas, ctx => paint(ctx, SPRITES[frame % 4 < 2 ? 'windmill' : 'windmill_b'])),
                rest: () => repaint(canvas, ctx => paint(ctx, SPRITES.windmill))
            };
        },
        liberty(canvas) {
            return {
                step: frame => repaint(canvas, ctx => paint(ctx, SPRITES.liberty, 0, 0, frame % 2 ? { y: 'o', o: 'y' } : null)),
                rest: () => repaint(canvas, ctx => paint(ctx, SPRITES.liberty))
            };
        },
        tea(canvas) {
            const cup = SPRITES.tea.map((row, y) => (y < 5 ? '.'.repeat(row.length) : row));
            const steam = SPRITES.tea.slice(0, 5);
            return {
                step: frame => repaint(canvas, ctx => {
                    paint(ctx, cup);
                    paint(ctx, steam, frame % 4 < 2 ? 0 : 1, frame % 2 ? 0 : -1);
                }),
                rest: () => repaint(canvas, ctx => paint(ctx, SPRITES.tea))
            };
        },
        citgo(canvas) {
            return {
                step: frame => repaint(canvas, ctx => paint(ctx, SPRITES.citgo, 0, 0, frame % 7 === 0 ? { R: '#7d2230' } : null)),
                rest: () => repaint(canvas, ctx => paint(ctx, SPRITES.citgo))
            };
        }
    };

    function attachSpriteAnimation(canvas, spriteName) {
        const factory = spriteAnimations[spriteName];
        if (!factory) return null;
        const animation = factory(canvas);
        animation.rest();
        return registerAnimator(animation);
    }

    // -----------------------------------------------------------------
    //  World tour
    // -----------------------------------------------------------------
    function initTour() {
        const tour = document.getElementById('aboutTour');
        if (!tour) return;
        const pin = tour.querySelector('.about-tour__pin');
        const viewport = tour.querySelector('[data-tour-viewport]');
        const track = tour.querySelector('[data-tour-track]');
        const routeEl = tour.querySelector('[data-route]');
        const statusEl = tour.querySelector('[data-tour-status]');
        const dotsEl = tour.querySelector('[data-tour-dots]');
        const hintEl = tour.querySelector('[data-tour-hint]');
        const stopCount = aboutStops.length;
        // pinned (scroll to fly) on wide screens, and on narrower windows that have a mouse or
        // trackpad, whose wheel only scrolls down; finger screens below 1024px swipe the cards
        const pinQuery = window.matchMedia('(min-width: 1024px), (min-width: 600px) and (hover: hover) and (pointer: fine)');
        section.classList.add('about-enhanced');

        // --- cards
        const stops = aboutStops.map((stop, index) => {
            const item = document.createElement('li');
            item.className = `about-stop${stop.night ? ' about-stop--night' : ''}${stop.note ? ' about-stop--wide' : ''}`;
            item.tabIndex = 0;
            item.dataset.index = String(index);
            item.setAttribute('aria-label', `Stop ${index + 1} of ${stopCount}: ${stop.country}. ${stop.title}`);
            item.style.setProperty('--sky-top', stop.sky[0]);
            item.style.setProperty('--sky-bottom', stop.sky[1]);
            item.style.setProperty('--ground', stop.ground);

            const scene = document.createElement('div');
            scene.className = 'about-stop__scene';
            const number = document.createElement('span');
            number.className = 'about-stop__num';
            number.textContent = String(index + 1).padStart(2, '0');
            const region = document.createElement('span');
            region.className = 'about-stop__region';
            region.textContent = stop.region;
            scene.append(number, region);
            for (let i = 0; i < 2; i++) {
                const cloud = document.createElement('span');
                cloud.className = `about-stop__${stop.night ? 'star' : 'cloud'} about-stop__${stop.night ? 'star' : 'cloud'}--${i + 1}`;
                cloud.setAttribute('aria-hidden', 'true');
                scene.appendChild(cloud);
            }

            let animator = null;
            if (stop.photo) {
                const photo = document.createElement('img');
                photo.className = 'about-stop__photo';
                photo.src = stop.photo;
                photo.alt = `${stop.country}: ${stop.title}`;
                photo.loading = 'lazy';
                photo.decoding = 'async';
                scene.appendChild(photo);
                scene.appendChild(createSpriteCanvas(stop.sprite, 'about-stop__badge'));
            } else {
                const sprite = createSpriteCanvas(stop.sprite, 'about-stop__sprite');
                scene.appendChild(sprite);
                animator = attachSpriteAnimation(sprite, stop.sprite);
            }
            const ground = document.createElement('span');
            ground.className = 'about-stop__ground';
            ground.setAttribute('aria-hidden', 'true');
            scene.appendChild(ground);

            const body = document.createElement('div');
            body.className = 'about-stop__body';
            const country = document.createElement('p');
            country.className = 'about-stop__country';
            country.textContent = `${stop.flag} ${stop.country}`;
            const title = document.createElement('p');
            title.className = 'about-stop__title';
            title.textContent = stop.title;
            body.append(country, title);
            if (stop.note) {
                const note = document.createElement('p');
                note.className = 'about-stop__note';
                note.textContent = stop.note;
                body.appendChild(note);
            }
            if (stop.stamp) {
                const stamp = document.createElement('span');
                stamp.className = 'about-stop__stamp';
                stamp.setAttribute('role', 'img');
                stamp.setAttribute('aria-label', `Bonus stamp: ${stop.stamp.join(', ')}`);
                stop.stamp.forEach(line => {
                    const span = document.createElement('span');
                    span.textContent = line;
                    stamp.appendChild(span);
                });
                body.appendChild(stamp);
            }

            item.append(scene, body);
            track.appendChild(item);
            return { item, animator };
        });

        // --- dots
        const dots = aboutStops.map((stop, index) => {
            const dot = document.createElement('button');
            dot.type = 'button';
            dot.className = 'about-tour__dot';
            dot.setAttribute('aria-label', `Stop ${index + 1}: ${stop.country}`);
            dot.addEventListener('click', () => goToStop(index));
            dotsEl.appendChild(dot);
            return dot;
        });

        // --- route (dotted flight path, waypoints, plane)
        const svgNS = 'http://www.w3.org/2000/svg';
        const svg = document.createElementNS(svgNS, 'svg');
        svg.classList.add('about-route__svg');
        const todoPath = document.createElementNS(svgNS, 'path');
        todoPath.classList.add('about-route__todo');
        const donePath = document.createElementNS(svgNS, 'path');
        donePath.classList.add('about-route__done');
        svg.append(todoPath, donePath);
        routeEl.appendChild(svg);
        const pins = aboutStops.map((stop, index) => {
            const pinEl = document.createElement('span');
            pinEl.className = `about-route__pin${index % 2 ? ' is-high' : ''}`;
            const flag = document.createElement('span');
            flag.className = 'about-route__flag';
            flag.textContent = index === stopCount - 1 ? `${stop.flag}📍` : stop.flag;
            pinEl.appendChild(flag);
            routeEl.appendChild(pinEl);
            return pinEl;
        });
        const plane = createSpriteCanvas('plane', 'about-route__plane');
        routeEl.appendChild(plane);
        let pathLength = 0;

        function renderRoute() {
            const width = routeEl.clientWidth;
            const height = routeEl.clientHeight;
            if (!width || !height) return;
            const pad = Math.min(36, width * 0.05);
            const points = aboutStops.map((_, index) => [
                pad + (index * (width - pad * 2)) / (stopCount - 1),
                index % 2 ? height * 0.3 : height * 0.7
            ]);
            let d = `M ${points[0][0]} ${points[0][1]}`;
            for (let i = 1; i < points.length; i++) {
                const [x0, y0] = points[i - 1];
                const [x1, y1] = points[i];
                const half = (x1 - x0) / 2;
                d += ` C ${x0 + half} ${y0}, ${x1 - half} ${y1}, ${x1} ${y1}`;
            }
            svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
            svg.setAttribute('width', String(width));
            svg.setAttribute('height', String(height));
            todoPath.setAttribute('d', d);
            donePath.setAttribute('d', d);
            pathLength = donePath.getTotalLength();
            donePath.style.strokeDasharray = `${pathLength} ${pathLength}`;
            points.forEach(([x, y], index) => {
                pins[index].style.left = `${x}px`;
                pins[index].style.top = `${y}px`;
            });
        }

        // --- progress
        let mode = 'swipe';
        let maxShift = 0;
        let travel = 0;
        let pinTop = 96;
        let progress = 0;
        let activeIndex = -1;
        let tourVisible = false;

        function placePlane(p) {
            if (!pathLength) return;
            const at = p * pathLength;
            const point = donePath.getPointAtLength(at);
            const ahead = donePath.getPointAtLength(Math.min(pathLength, at + 2));
            const behind = donePath.getPointAtLength(Math.max(0, at - 2));
            const angle = Math.atan2(ahead.y - behind.y, ahead.x - behind.x) * (180 / Math.PI);
            plane.style.transform = `translate(${point.x}px, ${point.y}px) translate(-50%, -50%) rotate(${angle}deg)`;
            donePath.style.strokeDashoffset = String(pathLength * (1 - p));
        }

        // The cards sit inside the swipe strip, a scroll-snap container. Changing them (or the
        // text under them) while a finger or momentum is moving the strip can make Safari re-snap
        // it to the card it started from, so the swipe gets nowhere. In swipe mode the cards
        // and the status line wait until the strip is at rest; the plane, route and dots, which
        // only move or recolour, follow the finger live.
        let restIndex = -1;
        let swiping = false;
        let touching = false;
        let settleTimer = null;

        function setText(el, text) {
            if (el && el.textContent !== text) el.textContent = text;
        }

        function showAtRest() {
            const index = activeIndex;
            if (index !== restIndex) {
                restIndex = index;
                stops.forEach(({ item, animator }, i) => {
                    const active = i === index;
                    item.classList.toggle('is-active', active);
                    setAnimatorActive(animator, active && tourVisible);
                });
                const stop = aboutStops[index];
                setText(statusEl, `Stop ${index + 1} / ${stopCount} · ${stop.flag} ${stop.country}`);
            }
            setText(hintEl, progress > 0.97
                ? 'Landed in Boston 📍'
                : (mode === 'pin' ? 'Keep scrolling to fly →' : 'Swipe to fly →'));
        }

        function settle() {
            clearTimeout(settleTimer);
            if (touching) return;
            swiping = false;
            showAtRest();
        }

        function setActive(index) {
            if (index !== activeIndex) {
                activeIndex = index;
                dots.forEach((dot, i) => {
                    dot.classList.toggle('is-active', i === index);
                    if (i === index) dot.setAttribute('aria-current', 'step');
                    else dot.removeAttribute('aria-current');
                });
            }
            if (mode !== 'swipe' || !swiping) showAtRest();
        }

        function setProgress(p) {
            progress = clamp(p, 0, 1);
            placePlane(progress);
            pins.forEach((pinEl, i) => pinEl.classList.toggle('is-reached', i / (stopCount - 1) <= progress + 0.02));
            setActive(Math.round(progress * (stopCount - 1)));
        }

        function update() {
            if (mode === 'pin') {
                const rect = tour.getBoundingClientRect();
                const p = travel > 0 ? (pinTop - rect.top) / travel : 0;
                const clamped = clamp(p, 0, 1);
                track.style.transform = `translate3d(${-clamped * maxShift}px, 0, 0)`;
                setProgress(clamped);
            } else {
                const max = viewport.scrollWidth - viewport.clientWidth;
                setProgress(max > 0 ? viewport.scrollLeft / max : 0);
            }
        }

        function applyMode() {
            pinTop = (document.getElementById('topNav')?.offsetHeight || 80) + 16;
            tour.style.setProperty('--about-pin-top', `${pinTop}px`);
            tour.style.height = '';
            track.style.transform = '';
            // pinned mode sizes the panel to the screen, so it needs enough height for readable cards
            const wantPin = pinQuery.matches && !reducedMotion && window.innerHeight - pinTop >= 560;
            tour.classList.toggle('is-pinned', wantPin);
            if (wantPin && pin.offsetHeight > window.innerHeight - pinTop - 8) {
                // the panel wouldn't fit on screen while pinned; fall back to swiping
                tour.classList.remove('is-pinned');
            }
            mode = tour.classList.contains('is-pinned') ? 'pin' : 'swipe';
            // keep the viewport's side padding visible at both ends of the pinned slide
            const viewportStyle = getComputedStyle(viewport);
            const sidePadding = parseFloat(viewportStyle.paddingLeft) + parseFloat(viewportStyle.paddingRight);
            maxShift = Math.max(0, track.offsetWidth + sidePadding - viewport.clientWidth);
            travel = 0;
            if (mode === 'pin') {
                // the cards move a little faster than the page, so the flight takes less scrolling
                travel = Math.round(maxShift * 0.72);
                tour.style.height = `${pin.offsetHeight + travel}px`;
                // the strip may have snapped sideways before it was pinned; the slide starts at 0
                viewport.scrollLeft = 0;
            }
            renderRoute();
            update();
        }

        function goToStop(index) {
            const p = index / (stopCount - 1);
            const behavior = reducedMotion ? 'auto' : 'smooth';
            if (mode === 'pin') {
                const top = tour.getBoundingClientRect().top + window.scrollY - pinTop + p * travel;
                window.scrollTo({ top, behavior });
            } else {
                const max = viewport.scrollWidth - viewport.clientWidth;
                viewport.scrollTo({ left: p * max, behavior });
            }
        }

        let queued = false;
        const schedule = () => {
            if (queued) return;
            queued = true;
            requestAnimationFrame(() => {
                queued = false;
                update();
            });
        };
        window.addEventListener('scroll', () => {
            if (mode === 'pin') schedule();
        }, { passive: true });
        viewport.addEventListener('scroll', () => {
            if (mode !== 'swipe') return;
            swiping = true;
            clearTimeout(settleTimer);
            settleTimer = setTimeout(settle, 180);
            schedule();
        }, { passive: true });
        viewport.addEventListener('scrollend', settle);
        viewport.addEventListener('touchstart', () => {
            touching = true;
        }, { passive: true });
        const lift = () => {
            touching = false;
            // momentum may still be running: wait for the strip to go quiet
            clearTimeout(settleTimer);
            settleTimer = setTimeout(settle, 180);
        };
        viewport.addEventListener('touchend', lift, { passive: true });
        viewport.addEventListener('touchcancel', lift, { passive: true });

        let resizeTimer = null;
        const onResize = () => {
            clearTimeout(resizeTimer);
            resizeTimer = setTimeout(applyMode, 120);
        };
        window.addEventListener('resize', onResize);
        pinQuery.addEventListener?.('change', applyMode);
        if ('ResizeObserver' in window) {
            let lastWidth = 0;
            new ResizeObserver(entries => {
                const width = Math.round(entries[0].contentRect.width);
                if (width !== lastWidth) {
                    lastWidth = width;
                    onResize();
                }
            }).observe(viewport);
        }

        // keyboard: tab / arrow through the stops (keeps the pinned view in sync)
        track.addEventListener('focusin', event => {
            const item = event.target.closest('.about-stop');
            if (!item || mode !== 'pin') return;
            // focusing a card can scroll the clipped viewport itself; the slide is transform-driven
            viewport.scrollLeft = 0;
            const index = Number(item.dataset.index);
            if (index !== activeIndex) goToStop(index);
        });
        track.addEventListener('keydown', event => {
            const item = event.target.closest('.about-stop');
            if (!item) return;
            const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
            if (!step) return;
            event.preventDefault();
            const nextIndex = clamp(Number(item.dataset.index) + step, 0, stopCount - 1);
            stops[nextIndex].item.focus({ preventScroll: mode === 'pin' });
            if (mode === 'pin') goToStop(nextIndex);
        });

        // only animate sprites while the tour is on screen
        if ('IntersectionObserver' in window) {
            new IntersectionObserver(entries => {
                tourVisible = entries[entries.length - 1].isIntersecting;
                stops.forEach(({ animator }, i) => setAnimatorActive(animator, tourVisible && i === restIndex));
            }, { threshold: 0.15 }).observe(tour);
        }

        // the landmarks on the landing page link here
        document.addEventListener('tour:show', event => {
            if (mode !== 'pin') tour.scrollIntoView({ block: 'start' });
            goToStop(event.detail);
        });

        applyMode();
        // fonts and lazy images can change the panel height after first layout
        window.addEventListener('load', applyMode, { once: true });
        document.fonts?.ready?.then(applyMode);
    }

    // hero-art.js puts these on the hills of the landing page
    window.homePlaces = { sprites: SPRITES, stops: aboutStops, paint };

    initTour();
})();
