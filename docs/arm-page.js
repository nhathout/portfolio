// Page behaviour for index.html, apart from the robot arm: theme, menu, notices, clips,
// the full view, the experience path, skills, the project index, the BROS2 sketch,
// the note form, the Boston skyline and the resume that is held out from the side.
// Shares its helpers with arm-tour.js and arm.js through window.ArmSite.
(() => {
    const root = document.documentElement;
    const $ = (selector, scope = document) => scope.querySelector(selector);
    const $$ = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));
    const media = query => window.matchMedia?.(query).matches ?? false;
    const reducedMotion = media('(prefers-reduced-motion: reduce)');
    const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
    const mix = (a, b, t) => a + (b - a) * t;
    const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
    const icon = name => `<svg aria-hidden="true" class="ic"><use href="#i-${name}"></use></svg>`;
    const pageTop = element => element.getBoundingClientRect().top + window.scrollY;
    const element = (tag, className, text) => {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    };
    // calls back with true or false as an element comes and goes
    const watch = (target, callback, options) => new IntersectionObserver(entries => callback(entries[entries.length - 1].isIntersecting), options).observe(target);

    // small message board between the scripts: 'theme', 'nod', 'layout', 'stop', 'like'
    const listeners = {};
    const on = (name, callback) => (listeners[name] = listeners[name] || []).push(callback);
    const emit = (name, ...values) => (listeners[name] || []).forEach(callback => callback(...values));

    // ---------------- theme (same storage key as the second page) ----------------
    const themeColor = $('meta[name="theme-color"]');
    const themeButton = $('[data-theme-toggle]');
    function applyTheme(dark) {
        root.classList.toggle('darkmode', dark);
        themeColor?.setAttribute('content', dark ? '#14171a' : '#e3e9ec');
        themeButton?.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
        emit('theme', dark);
    }
    themeButton?.addEventListener('click', () => {
        const dark = !root.classList.contains('darkmode');
        applyTheme(dark);
        try {
            if (dark) localStorage.setItem('darkmode', 'active');
            else localStorage.removeItem('darkmode');
        } catch (error) {}
    });
    applyTheme(root.classList.contains('darkmode'));

    // ---------------- header and menu ----------------
    const header = $('#siteHeader');
    const menuButton = $('#menuButton');
    const menu = $('#siteNav');
    function setMenu(open) {
        menu.classList.toggle('is-open', open);
        menuButton.setAttribute('aria-expanded', String(open));
    }
    menuButton.addEventListener('click', () => setMenu(!menu.classList.contains('is-open')));
    menu.addEventListener('click', event => { if (event.target.closest('a, button')) setMenu(false); });
    document.addEventListener('click', event => { if (!event.target.closest('#siteHeader')) setMenu(false); });
    document.addEventListener('keydown', event => {
        if (event.key !== 'Escape' || !menu.classList.contains('is-open')) return;
        setMenu(false);
        menuButton.focus();
    });

    // ---------------- short notice ----------------
    const toast = $('#toast');
    let toastTimer = 0;
    function notify(text) {
        toast.textContent = text;
        toast.classList.add('is-on');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => toast.classList.remove('is-on'), 2600);
    }
    async function copyText(text, done, failed) {
        try {
            await navigator.clipboard.writeText(text);
            notify(done);
            emit('nod');
        } catch (error) {
            notify(failed);
        }
    }
    $$('[data-resume]').forEach(link => link.addEventListener('click', () => {
        notify('Resume downloading: Noah_Hathout_Resume.pdf');
        emit('nod');
    }));
    $$('[data-copy-email]').forEach(button => button.addEventListener('click', () => {
        const address = button.dataset.copyEmail;
        copyText(address, 'Email address copied', `Copying was blocked. The address is ${address}`);
    }));

    // ---------------- greeting: two short pieces of the name are typed in ----------------
    if (!reducedMotion) {
        const letters = $$('[data-type]').flatMap(part => {
            const spans = Array.from(part.textContent, letter => element('span', 'is-waiting', letter));
            part.replaceChildren(...spans);
            return spans;
        });
        letters.forEach((letter, i) => setTimeout(() => {
            letter.className = 'is-typed';
            setTimeout(() => letter.removeAttribute('class'), 110);
        }, 350 + i * 62));
    }

    // ---------------- clips ----------------
    // Each clip loads when it comes near the screen and stops when it leaves.
    // Its button pauses it for good; with reduced motion nothing starts alone.
    const panels = $$('.step .panel').map((box, index) => {
        const video = $('video', box);
        const button = $('.panel__btn', box);
        const panel = {
            box, video, index, wanted: !reducedMotion, near: false, held: true,
            ratio: Number(box.style.getPropertyValue('--w')) / Number(box.style.getPropertyValue('--h'))
        };
        panel.update = () => {
            if (!video) return;
            if (panel.wanted && panel.near && panel.held) {
                if (!video.getAttribute('src')) video.src = video.dataset.src;
                video.play().catch(() => {});
            } else {
                video.pause();
            }
            button.innerHTML = icon(panel.wanted ? 'pause' : 'play');
            button.setAttribute('aria-label', `${panel.wanted ? 'Pause' : 'Play'} the ${box.dataset.name} clip`);
        };
        button?.addEventListener('click', () => {
            panel.wanted = !panel.wanted;
            panel.update();
        });
        panel.update();
        watch(box, near => {
            panel.near = near;
            panel.update();
        }, { rootMargin: '160px 0px' });
        return panel;
    });

    // ---------------- small entrances: figures rise into place, the "Completed" stamp lands ----------------
    if (!reducedMotion) {
        const watcher = new IntersectionObserver(entries => entries.forEach(entry => {
            if (!entry.isIntersecting) return;
            watcher.unobserve(entry.target);
            entry.target.classList.replace('is-dry', 'is-wet');
        }), { threshold: 0.6 });
        $$('.figs, [data-ink]').forEach(item => {
            item.classList.add('is-dry');
            watcher.observe(item);
        });
    }

    // ---------------- full view of a project ----------------
    // First the six robotics projects, then the other rows of the index.
    const steps = $$('.step');
    const rows = $$('.row');
    const entries = [
        ...steps.map((step, i) => ({ target: step, copy: '.step__copy', ratio: panels[i].ratio })),
        ...rows.filter(row => row.querySelector('.row__more') || row.dataset.full).map(row => ({ target: row, copy: '.row__copy', ratio: 1 }))
    ];
    const viewer = $('#viewer');
    const viewerMedia = $('#viewerMedia');
    const viewerCopy = $('#viewerCopy');
    let viewing = 0;
    let opener = null;
    function picture(entry) {
        const { target } = entry;
        const original = $('.panel video, .panel img', target) || (target.classList.contains('step') && panels[steps.indexOf(target)].box.querySelector('video, img'));
        if (original) {
            const copy = original.cloneNode(true);
            copy.removeAttribute('loading');
            if (copy.dataset.src) copy.src = copy.dataset.src;
            return copy;
        }
        if (target.dataset.video) {
            const video = element('video');
            Object.assign(video, { src: target.dataset.video, poster: target.dataset.full, muted: true, loop: true, playsInline: true });
            video.setAttribute('aria-label', target.dataset.alt);
            entry.ratio = 1.5;
            return video;
        }
        if (target.dataset.full) {
            const image = element('img');
            image.src = target.dataset.full;
            image.alt = target.dataset.alt;
            image.onload = () => viewerMedia.style.setProperty('--ratio', image.naturalWidth / image.naturalHeight);
            return image;
        }
        return $('.row__pic', target).cloneNode(true);
    }
    function show(index) {
        viewing = (index + entries.length) % entries.length;
        const entry = entries[viewing];
        const copy = picture(entry);
        const isVideo = copy.tagName === 'VIDEO';
        if (isVideo) {
            copy.preload = 'auto';
            copy.controls = true;
        }
        viewerMedia.style.setProperty('--ratio', entry.ratio);
        viewerMedia.replaceChildren(copy);
        if (isVideo && !reducedMotion) copy.play().catch(() => {});

        const text = $(entry.copy, entry.target).cloneNode(true);
        $$('.perch, [data-open]', text).forEach(node => node.remove());
        $('.figs', text)?.classList.remove('is-dry', 'is-wet');
        const title = $('h3', text);
        const heading = element('h2', '', title.textContent);
        heading.id = 'viewerTitle';
        title.replaceWith(heading);
        viewerCopy.replaceChildren(...text.childNodes);
        $('#viewerCount').textContent = `${viewing + 1} of ${entries.length}`;
        viewer.scrollTop = 0;
        if (!reducedMotion) {
            viewerMedia.animate?.([{ transform: 'translateY(18px) scale(.97)', opacity: 0.4 }, { transform: 'none', opacity: 1 }],
                { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' });
        }
    }
    function openViewer(target, button) {
        opener = button;
        show(entries.findIndex(entry => entry.target === target));
        viewer.showModal();
        $('[data-close]', viewer).focus();
        root.classList.add('is-locked');
        panels.forEach(panel => panel.video?.pause());
    }
    steps.forEach((step, index) => {
        const button = $('[data-open]', step);
        button.addEventListener('click', () => openViewer(step, button));
        // the picture itself opens it too
        $('video, img', panels[index].box).addEventListener('click', () => openViewer(step, button));
    });
    entries.slice(steps.length).forEach(({ target }) => {
        const button = element('button', 'key key--s');
        button.type = 'button';
        button.dataset.open = target.id;
        button.innerHTML = `${icon('expand')}<span>Details</span>`;
        $('span', button).append(element('span', 'vh', ` of ${$('h3', target).textContent}`));
        const keys = $('.keys', target) || $('.row__copy', target).appendChild(element('p', 'keys'));
        keys.prepend(button);
        button.addEventListener('click', () => openViewer(target, button));
        const pic = $('.row__pic', target);
        pic.classList.add('is-open');
        pic.addEventListener('click', () => openViewer(target, button));
    });
    viewer.addEventListener('close', () => {
        root.classList.remove('is-locked');
        viewerMedia.replaceChildren();
        panels.forEach(panel => panel.update());
        opener?.focus({ preventScroll: true });
    });
    viewer.addEventListener('click', event => {
        const button = event.target.closest('button');
        if (event.target.closest('a[href^="#"]')) viewer.close();
        else if (event.target === viewer || button?.hasAttribute('data-close')) viewer.close();
        else if (button?.dataset.step) show(viewing + Number(button.dataset.step));
    });
    viewer.addEventListener('keydown', event => {
        if (event.target.tagName === 'VIDEO') return;
        if (event.key === 'ArrowLeft') show(viewing - 1);
        if (event.key === 'ArrowRight') show(viewing + 1);
    });

    // the tab of the robotics project on screen
    const tabs = $$('.tab');
    const stepWatcher = new IntersectionObserver(seen => seen.forEach(entry => {
        if (!entry.isIntersecting) return;
        tabs.forEach(tab => tab.classList.toggle('is-here', tab.getAttribute('href') === `#${entry.target.id}`));
    }), { rootMargin: '-45% 0px -45% 0px' });
    steps.forEach(step => stepWatcher.observe(step));

    // ---------------- all projects: filter keys and "show all" ----------------
    const FILTERS = [['all', 'All'], ['robotics', 'Robotics'], ['ai', 'AI / ML'], ['embedded', 'Embedded'], ['software', 'Software & web'], ['games', 'Games']];
    const rowsMore = $('#rowsMore');
    const list = { filter: 'all', open: false, first: media('(max-width: 859px)') ? 5 : 8 };
    const filterKeys = FILTERS.map(([id, label]) => {
        const button = element('button', 'chip', label);
        button.type = 'button';
        button.addEventListener('click', () => {
            list.filter = id;
            filterRows();
        });
        $('#filters').append(button);
        return { id, button };
    });
    function filterRows(animate = !reducedMotion) {
        const before = new Map(rows.filter(row => !row.hidden).map(row => [row, row.getBoundingClientRect()]));
        const matching = rows.filter(row => list.filter === 'all' || row.dataset.cats.split(' ').includes(list.filter));
        const cut = list.filter === 'all' && !list.open ? list.first : Infinity;
        rows.forEach(row => { row.hidden = matching.indexOf(row) < 0 || matching.indexOf(row) >= cut; });
        filterKeys.forEach(({ id, button }) => button.setAttribute('aria-pressed', String(id === list.filter)));
        rowsMore.hidden = list.filter !== 'all' || list.open;
        rowsMore.textContent = `Show all ${rows.length} projects`;
        $('#filterCount').textContent = `${Math.min(matching.length, cut)} projects shown`;
        if (!animate) return;
        rows.filter(row => !row.hidden).forEach((row, i) => {
            const from = before.get(row);
            const to = row.getBoundingClientRect();
            const steps = from
                ? [{ transform: `translate(${from.left - to.left}px, ${from.top - to.top}px)` }, { transform: 'none' }]
                : [{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'none' }];
            if (from && Math.hypot(from.left - to.left, from.top - to.top) < 1) return;
            row.animate?.(steps, { duration: 380, delay: from ? 0 : Math.min(i, 8) * 30, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' });
        });
    }
    rowsMore.addEventListener('click', () => {
        list.open = true;
        filterRows();
        rows[list.first]?.querySelector('a, button')?.focus({ preventScroll: true });
    });
    filterRows(false);
    // a link to a row that is folded away shows it first
    function reveal(hash) {
        const row = /^#m-/.test(hash) && $(hash);
        if (!row?.hidden) return;
        list.filter = 'all';
        list.open = true;
        filterRows(false);
    }
    document.addEventListener('click', event => reveal(event.target.closest('a[href^="#m-"]')?.getAttribute('href') || ''));
    reveal(location.hash);

    // ---------------- experience: a path that is driven as you scroll ----------------
    const route = $('.route');
    const routeSvg = $('#routeSvg');
    const stops = $$('.role');
    const path = { samples: [], length: 0, drawn: 0 };
    function layoutRoute() {
        const box = route.getBoundingClientRect();
        const gutter = parseFloat(getComputedStyle(route).getPropertyValue('--gutter'));
        const points = stops.map((stop, i) => ({
            x: gutter * (i % 2 ? 0.7 : 0.3),
            y: $('.role__logo', stop).getBoundingClientRect().top - box.top + 22
        }));
        let d = `M${points[0].x} 0L${points[0].x} ${points[0].y}`;
        points.slice(1).forEach((p, i) => {
            const q = points[i];
            const bend = Math.min((p.y - q.y) * 0.5, 120);
            d += `C${q.x} ${q.y + bend} ${p.x} ${p.y - bend} ${p.x} ${p.y}`;
        });
        routeSvg.setAttribute('viewBox', `0 0 ${gutter} ${box.height}`);
        routeSvg.style.height = `${box.height}px`;
        routeSvg.innerHTML = `<path class="route__plan" d="${d}"/><path class="route__done" d="${d}"/>`
            + points.map(p => `<circle class="route__stop" cx="${p.x}" cy="${p.y}" r="7"/>`).join('')
            + '<g class="route__tool"><circle r="13"/><path d="M-5-3v6l3 3M5-3v6l-3 3M-5-3H5M0-3v-4"/></g>';
        path.line = $('.route__done', routeSvg);
        path.tool = $('.route__tool', routeSvg);
        path.dots = $$('.route__stop', routeSvg);
        path.points = points;
        path.length = path.line.getTotalLength();
        path.top = box.top + window.scrollY;
        path.samples = Array.from({ length: 121 }, (_, i) => path.line.getPointAtLength(path.length * i / 120).y);
        path.line.style.strokeDasharray = path.length;
        path.drawn = -1;
        drawRoute(true);
    }
    function drawRoute(jump) {
        if (!path.line) return false;
        const y = window.scrollY + window.innerHeight * 0.62 - path.top;
        let i = path.samples.findIndex(v => v > y);
        if (i < 0 || reducedMotion) i = 120;
        const before = path.samples[Math.max(0, i - 1)], after = path.samples[i];
        const part = after > before ? clamp((y - before) / (after - before), 0, 1) : 1;
        const goal = reducedMotion || i === 120 && y >= after ? path.length : path.length * clamp(i - 1 + part, 0, 120) / 120;
        path.drawn = jump || path.drawn < 0 ? goal : mix(path.drawn, goal, 0.16);
        if (Math.abs(goal - path.drawn) < 0.4) path.drawn = goal;
        const at = path.line.getPointAtLength(path.drawn);
        path.line.style.strokeDashoffset = path.length - path.drawn;
        path.tool.setAttribute('transform', `translate(${at.x.toFixed(1)} ${at.y.toFixed(1)})`);
        path.dots.forEach((dot, n) => {
            const reached = path.points[n].y <= at.y + 2;
            dot.classList.toggle('is-on', reached);
            stops[n].classList.toggle('is-on', reached);
        });
        return path.drawn !== goal;
    }
    let routeFrame = 0;
    function routeTick() {
        routeFrame = drawRoute(false) ? requestAnimationFrame(routeTick) : 0;
    }
    window.addEventListener('scroll', () => {
        if (!routeFrame) routeFrame = requestAnimationFrame(routeTick);
        header.classList.toggle('is-stuck', window.scrollY > 12);
    }, { passive: true });

    // ---------------- skills: press a key, see what it is and where it was used ----------------
    const screen = $('#skillScreen');
    const caps = $$('[data-used]').map(item => {
        const button = element('button', 'cap', item.textContent);
        button.type = 'button';
        button.setAttribute('aria-pressed', 'false');
        button.addEventListener('click', () => pressSkill(button, item));
        item.replaceChildren(button);
        return { button, item };
    });
    function pressSkill(button, item) {
        caps.forEach(cap => cap.button.setAttribute('aria-pressed', String(cap.button === button)));
        const { used, about, href } = item.dataset;
        const parts = [element('p', 'screen__title', button.textContent)];
        if (about) parts.push(element('p', 'screen__about', about));
        const ids = used.split(' ').filter(Boolean);
        if (ids.length) {
            const links = element('ul');
            links.append(...ids.map(id => {
                const target = document.getElementById(id);
                const li = element('li');
                const link = element('a');
                link.href = `#${id}`;
                link.append(element('b', '', $('h3', target).textContent.trim()));
                if (ids.length < 5) link.append(element('span', '', $('.role__org, .bros__what, .step__what, .row__what, .like__more p', target).textContent.trim()));
                li.append(link);
                return li;
            }));
            links.classList.toggle('is-short', ids.length > 4);
            parts.push(element('p', 'screen__label', 'Used in'), links);
        }
        if (href) {
            const site = element('a', 'screen__site', 'About the tool');
            Object.assign(site, { href, target: '_blank', rel: 'noopener' });
            site.insertAdjacentHTML('beforeend', icon('out'));
            parts.push(site);
        }
        screen.replaceChildren(...parts);
        screen.scrollTop = 0;
    }
    screen.hidden = false;
    pressSkill(caps[0].button, caps[0].item);
    // on small screens one group shows at a time
    const banks = $$('.bank');
    const bankKeys = banks.map((bank, i) => {
        const button = element('button', 'chip', $('h3', bank).textContent);
        button.type = 'button';
        button.addEventListener('click', () => showBank(i));
        $('#bankTabs').append(button);
        return button;
    });
    function showBank(i) {
        banks.forEach((bank, n) => bank.classList.toggle('is-here', n === i));
        bankKeys.forEach((button, n) => button.setAttribute('aria-pressed', String(n === i)));
    }
    showBank(0);
    function showSkill(button) {
        const cap = caps.find(item => item.button === button);
        if (!cap) return;
        showBank(banks.findIndex(bank => bank.contains(button)));
        pressSkill(button, cap.item);
    }

    // ---------------- BROS2: three blocks and two wires to play with ----------------
    const graph = $('#graph');
    const wires = $('.graph__wires', graph);
    const nodes = $$('.node', graph).map((block, i) => {
        const node = { block, x: Number(block.dataset.x), y: Number(block.dataset.y) };
        block.tabIndex = 0;
        block.setAttribute('role', 'group');
        block.setAttribute('aria-label', `Block ${i + 1} of the illustration. Arrow keys move it.`);
        const place = (x, y) => {
            node.x = clamp(x, 0, 1 - block.offsetWidth / graph.clientWidth);
            node.y = clamp(y, 0, 0.86 - block.offsetHeight / graph.clientHeight);
            drawGraph();
        };
        let start = null;
        block.addEventListener('pointerdown', event => {
            block.setPointerCapture(event.pointerId);
            start = { px: event.clientX, py: event.clientY, x: node.x, y: node.y };
            block.classList.add('is-held');
        });
        block.addEventListener('pointermove', event => {
            if (start) place(start.x + (event.clientX - start.px) / graph.clientWidth, start.y + (event.clientY - start.py) / graph.clientHeight);
        });
        const release = () => { start = null; block.classList.remove('is-held'); };
        block.addEventListener('pointerup', release);
        block.addEventListener('pointercancel', release);
        block.addEventListener('keydown', event => {
            const move = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
            if (!move) return;
            event.preventDefault();
            place(node.x + move[0] * 0.04, node.y + move[1] * 0.05);
        });
        return node;
    });
    function drawGraph() {
        const w = graph.clientWidth, h = graph.clientHeight;
        nodes.forEach(n => { n.block.style.transform = `translate(${n.x * w}px, ${n.y * h}px)`; });
        const goal = nodes[2];
        wires.setAttribute('viewBox', `0 0 ${w} ${h}`);
        wires.innerHTML = nodes.slice(0, 2).map((n, i) => {
            const x1 = n.x * w + n.block.offsetWidth, y1 = n.y * h + n.block.offsetHeight / 2;
            const x2 = goal.x * w, y2 = goal.y * h + goal.block.offsetHeight * (i ? 0.68 : 0.32);
            const bend = Math.max(40, Math.abs(x2 - x1) * 0.5);
            const d = `M${x1} ${y1}C${x1 + bend} ${y1} ${x2 - bend} ${y2} ${x2} ${y2}`;
            return `<path class="wire" d="${d}"/><path class="wire wire--flow" d="${d}"/>`
                + `<circle class="port" cx="${x1}" cy="${y1}" r="6"/><circle class="port" cx="${x2}" cy="${y2}" r="6"/>`
                + `<text x="${(x1 + x2) / 2}" y="${(y1 + y2) / 2 + 5}">topic</text>`;
        }).join('');
    }
    watch(graph, seen => graph.classList.toggle('is-live', seen));

    // ---------------- the pixel portrait: its scripts load once it is about two screens away ----------------
    const portrait = $('#aboutPortrait');
    const nearPortrait = new IntersectionObserver(seen => {
        if (!seen[0].isIntersecting) return;
        nearPortrait.disconnect();
        ['pixel-kit.js?v=28', 'about-portrait.js?v=28'].forEach(src => {
            const script = element('script');
            script.async = false;
            script.src = src;
            document.body.append(script);
        });
    }, { rootMargin: '1600px 0px' });
    nearPortrait.observe(portrait);

    // ---------------- quick note: opens a draft in the visitor's own mail app ----------------
    const note = $('#note');
    const noteText = $('#noteText');
    const topics = $$('[data-topic]', note);
    let topic = '';
    topics.forEach(button => {
        button.setAttribute('aria-pressed', 'false');
        button.addEventListener('click', () => {
            topic = button.dataset.topic;
            topics.forEach(other => other.setAttribute('aria-pressed', String(other === button)));
            // only replace a text the visitor has not changed
            if (!noteText.value.trim() || topics.some(other => other.dataset.start.trim() === noteText.value.trim())) noteText.value = button.dataset.start;
            noteText.focus();
            noteText.setSelectionRange(noteText.value.length, noteText.value.length);
        });
    });
    note.addEventListener('submit', event => {
        event.preventDefault();
        const subject = topic || 'Hello from your portfolio';
        location.href = `mailto:nhathout@bu.edu?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(noteText.value)}`;
        notify('Opening a draft in your email app');
        emit('nod');
    });
    $('#noteCopy').addEventListener('click', () => {
        if (!noteText.value.trim()) {
            notify('Write a message first');
            noteText.focus();
            return;
        }
        copyText(noteText.value, 'Message copied', 'Copying was blocked in this browser');
    });

    // ---------------- Boston: the clock and the light of the moment ----------------
    const sky = $('#sky');
    const PHASES = ['dawn', 'day', 'dusk', 'night'];
    let chosen = false;
    function boston() {
        const now = new Date();
        try {
            const hour = Number(new Intl.DateTimeFormat('en-US', { hour: 'numeric', hourCycle: 'h23', timeZone: 'America/New_York' }).format(now));
            const text = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' }).format(now);
            return { hour, text };
        } catch (error) {
            return { hour: 12, text: '' };
        }
    }
    function tellTime() {
        const { hour, text } = boston();
        $('#bostonTime').textContent = text;
        if (!chosen) sky.dataset.phase = hour < 5 || hour >= 20 ? 'night' : hour < 8 ? 'dawn' : hour < 17 ? 'day' : 'dusk';
    }
    tellTime();
    setInterval(tellTime, 20000);
    $('#skyTurn').addEventListener('click', () => {
        chosen = true;
        sky.dataset.phase = PHASES[(PHASES.indexOf(sky.dataset.phase) + 1) % PHASES.length];
        emit('nod');
    });

    // ---------------- the resume, held out from the side ----------------
    const handout = $('#handout');
    const offer = { ready: false, away: false, closed: false };
    try { offer.closed = sessionStorage.getItem('resume-closed') === 'yes'; } catch (error) {}
    const small = media('(max-width: 699px)');
    let leaving = 0;
    function updateOffer() {
        const out = offer.ready && !offer.away && !offer.closed;
        handout.classList.toggle('is-on', out);
        // on a small screen it does not stay in the way for long
        if (out && small && !leaving) {
            leaving = setTimeout(() => {
                offer.closed = true;
                updateOffer();
            }, 8000);
        }
    }
    handout.hidden = false;
    new IntersectionObserver(seen => {
        offer.ready = seen[0].boundingClientRect.top < window.innerHeight * 0.5;
        updateOffer();
    }, { rootMargin: '0px 0px -50% 0px' }).observe($('#experience'));
    // it steps aside where there are things to press, and where the resume is already in reach
    const awayFrom = new Set();
    ['.pendant', '#places', '#likes', '#contact'].forEach(id => watch($(id), seen => {
        awayFrom[seen ? 'add' : 'delete'](id);
        offer.away = awayFrom.size > 0;
        updateOffer();
    }));
    $('#handoutClose').addEventListener('click', () => {
        offer.closed = true;
        updateOffer();
        try { sessionStorage.setItem('resume-closed', 'yes'); } catch (error) {}
    });

    // ---------------- the game on the second page, playing itself ----------------
    const arcade = $('#arcade');
    const pen = arcade.getContext('2d');
    if (pen) {
        const scale = 2, W = 240, H = 150;
        arcade.width = W * scale;
        arcade.height = H * scale;
        const shades = ['#cf3817', '#f0ae22', '#1f8a70', '#3f7fdc'];
        const game = { bricks: [], x: 120, y: 110, vx: 62, vy: -74, paddle: 120, last: 0, frame: 0, seen: false };
        const refill = () => {
            game.bricks = Array.from({ length: 32 }, (_, i) => ({ x: 9 + (i % 8) * 28, y: 14 + Math.floor(i / 8) * 13, color: shades[Math.floor(i / 8)], left: true }));
        };
        const paint = () => {
            pen.setTransform(scale, 0, 0, scale, 0, 0);
            pen.fillStyle = '#14171a';
            pen.fillRect(0, 0, W, H);
            game.bricks.forEach(brick => {
                if (!brick.left) return;
                pen.fillStyle = brick.color;
                pen.fillRect(brick.x, brick.y, 25, 10);
            });
            pen.fillStyle = '#e4e7e6';
            pen.fillRect(game.paddle - 19, 134, 38, 6);
            pen.beginPath();
            pen.arc(game.x, game.y, 4, 0, 7);
            pen.fill();
        };
        const move = dt => {
            game.x += game.vx * dt;
            game.y += game.vy * dt;
            if (game.x < 5 || game.x > W - 5) { game.vx *= -1; game.x = clamp(game.x, 5, W - 5); }
            if (game.y < 5) { game.vy = Math.abs(game.vy); game.y = 5; }
            game.paddle = mix(game.paddle, clamp(game.x + Math.sin(game.last / 700) * 13, 20, W - 20), Math.min(1, dt * 9));
            if (game.vy > 0 && game.y > 129) {
                game.vy = -Math.abs(game.vy);
                game.vx = clamp((game.x - game.paddle) * 6 + game.vx * 0.6, -95, 95) || 40;
            }
            const hit = game.bricks.find(b => b.left && game.x > b.x - 4 && game.x < b.x + 29 && game.y > b.y - 4 && game.y < b.y + 14);
            if (hit) {
                hit.left = false;
                game.vy *= -1;
                if (!game.bricks.some(b => b.left)) refill();
            }
        };
        const tick = now => {
            const dt = clamp((now - game.last) / 1000, 0, 0.04);
            game.last = now;
            move(dt);
            paint();
            game.frame = game.seen && !document.hidden ? requestAnimationFrame(tick) : 0;
        };
        const start = () => { if (!game.frame && game.seen && !document.hidden && !reducedMotion) game.frame = requestAnimationFrame(tick); };
        refill();
        for (let i = 0; i < 260; i++) move(0.03);
        paint();
        watch(arcade, seen => {
            game.seen = seen;
            start();
        });
        document.addEventListener('visibilitychange', start);
    }

    // ---------------- layout ----------------
    let resizeTimer = 0;
    function layout() {
        emit('layout');
        layoutRoute();
        drawGraph();
        if (linked) linked.scrollIntoView({ behavior: 'instant' });
    }
    const later = () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(layout, 120);
    };
    // The arm changes the length of the page, so a shared link to a part of it is held in
    // place while the page settles, until the visitor does something.
    const arrived = performance.getEntriesByType?.('navigation')[0]?.type;
    let linked = (!arrived || arrived === 'navigate') && /^#[\w-]+$/.test(location.hash) && $(location.hash);
    const letGo = () => { linked = null; };
    ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach(type => window.addEventListener(type, letGo, { once: true, passive: true }));
    window.addEventListener('load', () => {
        layout();
        setTimeout(letGo, 4000);
    });
    document.fonts?.ready.then(layout);
    new ResizeObserver(later).observe(document.body);
    window.addEventListener('resize', later);

    $('#copyrightYear').textContent = `2024-${new Date().getFullYear()}`;

    window.ArmSite = { $, $$, media, reducedMotion, clamp, mix, smooth, icon, pageTop, element, watch, on, emit, notify, steps, panels, layout, showSkill };
})();
