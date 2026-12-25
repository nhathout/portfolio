// The home page: where you are, the resume pop-up, the search box (Ctrl K or /), the note
// writer, the scroll effects, the small icons, and the arcade screen. Projects live in projects.js.
(() => {
    const $ = (sel, from = document) => from.querySelector(sel);
    const $$ = (sel, from = document) => Array.from(from.querySelectorAll(sel));
    // if one of the shared scripts did not arrive, the search, the links and the note still work
    const { copy, switchTheme, holdPage, reducedMotion } = window.site || {};
    const kit = window.PixelKit;
    const EMAIL = 'nhathout@bu.edu';
    const RESUME = 'assets/files/noah_hathout_resume.pdf';

    // ---------------- small icons (9x9), for the character sheet and the search box ----------------
    const ICONS = {
        bot: ['....o....', '.kkkkkkk.', '.kLLLLLk.', '.kkckckk.', '.kLLLLLk.', '.kkkkkkk.', '..kGGGk..', '.kGGGGGk.', '.kkkkkkk.'],
        crest: ['kkkkkkkkk', 'kRRRRRRRk', 'kRRRwRRRk', 'kRRwwwRRk', 'kRwwRwwRk', 'krwRRRwrk', '.krRRRrk.', '..krRrk..', '...kkk...'],
        cup: ['.kkkkkkk.', 'kkyywyokk', 'k.kywyk.k', 'kkkyyykkk', '..kyyok..', '...kok...', '...kok...', '..kyook..', '..kkkkk..'],
        scroll: ['.kkkkkkk.', 'kzhhhhhzk', '.khhRhhk.', '.khhRhhk.', '.khhRhhk.', '.khhhhhk.', '.khhRhhk.', 'kzhhhhhzk', '.kkkkkkk.'],
        blocks: ['kkkkk....', 'ksssk....', 'ksskk....', 'kssskkkkk', 'kkkkkoook', 'kgggkkook', 'kggkkoook', 'kgggkkkkk', 'kkkkk....'],
        tool: ['..kk.kk..', '.kLk.kLk.', '.kLk.kLk.', '.kLLkLLk.', '..kLLLk..', '...kGk...', '...kGk...', '...kGk...', '...kkk...'],
        house: ['....k....', '...kRk...', '..kRRRk..', '.kRRRRRk.', 'kkkkkkkkk', '.kyyyyyk.', '.kysyMMk.', '.kyyyMMk.', '.kkkkkkk.'],
        tree: ['...kkk...', '..kgggk..', '.kglgggk.', '.kggglgk.', '.kgggggk.', '..kkmkk..', '...kmk...', '..kmmmk..', '.kmkmkmk.'],
        globe: ['..kkkkk..', '.ksggssk.', 'ksgggsssk', 'kssggssgk', 'ksssgsggk', 'kssssgggk', 'ksssssggk', '.kssssgk.', '..kkkkk..'],
        flag: ['.kk......', '.kRRkk...', '.kRRRRkk.', '.kRRRRRRk', '.kRRRRkk.', '.kRRkk...', '.kkk.....', '.kk......', '.kk......'],
        doc: ['.kkkkkk..', '.kwwwkwk.', '.kwwwkkk.', '.kwGGwwk.', '.kwwwwwk.', '.kwGGGwk.', '.kwwwwwk.', '.kwGGwwk.', '.kkkkkkk.'],
        mail: ['.........', 'kkkkkkkkk', 'kLwwwwwLk', 'kwLwwwLwk', 'kwwLwLwwk', 'kwwwLwwwk', 'kwwwwwwwk', 'kkkkkkkkk', '.........'],
        theme: ['..kkkkk..', '.kyyynnk.', 'kyywynnnk', 'kywyynnnk', 'kyyyynwnk', 'kyyyynnnk', 'kyyyynnnk', '.kyyynnk.', '..kkkkk..'],
        pad: ['.........', '.kkkkkkk.', 'kGGGGGGGk', 'kGwGGGRGk', 'kwwwGyGGk', 'kGwGGGGGk', 'kGGkkkGGk', 'kGk...kGk', '.k.....k.'],
        link: ['..kkkkkkk', '..ksssssk', '..kkksssk', '...kssssk', '..ksssksk', '.kssskksk', 'kssskkkkk', 'kssk.....', 'kkk......'],
        up: ['....k....', '...kgk...', '..kgggk..', '.kgggggk.', 'kkkgggkkk', '..kgggk..', '..kgggk..', '..kgggk..', '..kkkkk..'],
        bag: ['...kkk...', '..kk.kk..', 'kkkkkkkkk', 'kmmmmmmmk', 'kmmmmmmmk', 'kkkkykkkk', 'kmmmkmmmk', 'kmmmmmmmk', 'kkkkkkkkk']
    };
    const icon = (name, cls) => kit?.canvasFor(ICONS[name], cls) || '';
    $$('.sheet [data-icon]').forEach(row => $('dt', row).prepend(icon(row.dataset.icon, 'sheet__icon')));

    // the robot from the landing page, on the button that starts its tour
    const ROVER = [
        '.....y.......', '.....o.......', '..ooooooo....', '.oGLLLLLwo...', '.oGkkkkcco...', '.oGkkkkkko...',
        '..ooooooo....', '...oDGGo.....', '.ooGGGGLwoo..', 'okkkkkkkkkko.', 'okDkDkDkDkko.', '.oooooooooo..'
    ];
    $$('[data-rover]').forEach(canvas => kit?.paint(canvas.getContext('2d'), ROVER, 0, 0, {
        o: '#163a34', D: '#3e5a66', G: '#5f7c88', L: '#8fa9b2', w: '#e9fffb', k: '#1e2c34', y: '#ef7d57'
    }));

    // links to the two sections that were renamed (index.html does the same for a fresh visit)
    addEventListener('hashchange', () => {
        const moved = { '#education-experience': '#experience', '#awards-affiliations': '#awards' }[location.hash];
        if (moved) location.replace(moved);
    });

    // ---------------- header: where you are, and how far ----------------
    const path = $('#path');
    const bar = $('#progress');
    const navLinks = $$('#siteNav a[href^="#"]');
    const sections = $$('main > section').map(el => ({ el, name: el.id }));
    let spot = null;
    // what the header calls a section, and which menu entry lights up for one without its own
    const PATHS = { glance: 'tldr', products: 'projects/bros2', 'more-projects': 'projects/more' };
    const MENU = { products: 'projects', 'more-projects': 'projects' };

    function onScroll() {
        const max = document.documentElement.scrollHeight - innerHeight;
        bar.style.setProperty('--p', max > 0 ? Math.min(1, scrollY / max).toFixed(4) : 0);
        const line = innerHeight * 0.4;
        let now = '';
        sections.forEach(({ el, name }) => {
            if (el.getBoundingClientRect().top <= line) now = name;
        });
        if (now === spot) return;
        spot = now;
        path.textContent = now ? `/ ~/${PATHS[now] || now}` : '/ ~';
        const menuName = MENU[now] || now;
        navLinks.forEach(link => {
            if (link.hash === `#${menuName}`) link.setAttribute('aria-current', 'true');
            else link.removeAttribute('aria-current');
        });
    }
    let ticking = false;
    let afterScroll = null;   // the resume pop-up checks what it covers
    addEventListener('scroll', () => {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(() => {
            ticking = false;
            onScroll();
            afterScroll?.();
        });
    }, { passive: true });
    addEventListener('resize', onScroll);
    onScroll();

    // ---------------- things below the fold rise into place once ----------------
    if (!reducedMotion && 'IntersectionObserver' in window) {
        const rising = $$('.rv, .card, .stop, .glance li').filter(el => el.getBoundingClientRect().top > innerHeight * 0.92);
        const watcher = new IntersectionObserver(entries => {
            entries.filter(entry => entry.isIntersecting).forEach((entry, i) => {
                const el = entry.target;
                watcher.unobserve(el);
                el.style.setProperty('--rv-delay', `${Math.min(i, 5) * 80}ms`);
                el.classList.add('rv-in');
                el.classList.remove('rv-wait');
                setTimeout(() => el.classList.remove('rv-in'), 2200);
            });
        }, { rootMargin: '0px 0px -8% 0px' });
        rising.forEach(el => {
            el.classList.add('rv-wait');
            watcher.observe(el);
        });
        // something the keyboard reaches early must be visible
        document.addEventListener('focusin', event => event.target.closest('.rv-wait')?.classList.remove('rv-wait'));
    }

    // the short version can point at one stop on the timeline (timeline.js cancels the event when it has it)
    $$('a[data-timeline]').forEach(link => link.addEventListener('click', event => {
        const show = new CustomEvent('timeline:show', { detail: link.dataset.timeline, cancelable: true });
        if (!document.dispatchEvent(show)) event.preventDefault();
    }));

    // on paper nothing opens: unfold the early roles while the page prints
    let unfolded = [];
    addEventListener('beforeprint', () => {
        unfolded = $$('.stop details:not([open])');
        unfolded.forEach(el => { el.open = true; });
    });
    addEventListener('afterprint', () => unfolded.forEach(el => { el.open = false; }));

    // ---------------- resume pop-up ----------------
    // It comes once the landing page's own button is gone, and keeps out of the way: it slides off as
    // soon as it would cover something to play with, and returns when the page rests with its corner
    // free. A phone has no room beside the text: there it shows itself once, and from then on only
    // when someone scrolls up, as the browser's own bar does.
    (() => {
        const pop = $('#resumePop');
        const hero = $('.hero-panel');
        const away = [$('#contact'), $('.s-footer')];
        const TOYS = '.glance__row, .chips, #tabletop, #sorter, [data-board], #career, #aboutPortrait, #aboutTour, #aboutQuests, #skillsPanel';
        const wide = matchMedia('(min-width: 1280px)');
        const phone = matchMedia('(max-width: 640px), (max-height: 480px)');
        const inView = new Set();
        let ready = false;
        let closed = false;
        try { closed = sessionStorage.getItem('resumePopClosed') === '1'; } catch (error) {}
        if (closed || !('IntersectionObserver' in window)) return;

        // where the toys are on the page and the pop-up is on the screen, measured again only after a change
        const AIR = 10;
        let boxes = [];
        let corner = null;
        let stale = true;
        function measure() {
            stale = false;
            const { right, bottom } = getComputedStyle(pop);
            const x = document.documentElement.clientWidth - parseFloat(right);
            const y = innerHeight - parseFloat(bottom);
            corner = { left: x - pop.offsetWidth, right: x, top: y - pop.offsetHeight - AIR, bottom: y + AIR };
            boxes = $$(TOYS).map(el => el.getBoundingClientRect()).filter(box => box.width).map(box => (
                { left: box.left, right: box.right, top: box.top + scrollY, bottom: box.bottom + scrollY }));
        }
        function covers() {
            if (stale) measure();
            return boxes.some(box => box.left < corner.right && box.right > corner.left
                && box.top - scrollY < corner.bottom && box.bottom - scrollY > corner.top);
        }

        let lastY = scrollY;
        let down = true;
        let met = false;         // it has shown itself once
        let quietUntil = 0;      // a moment of peace after a press in a toy
        let back = 0;
        function free() {
            if (!ready || closed) return false;
            if (pop.contains(document.activeElement)) return true;   // never pulled away from the keyboard
            // on small screens it would cover the landing page, which has its own button
            if ((inView.has(hero) && !wide.matches) || away.some(el => inView.has(el))) return false;
            return !(phone.matches && met && down) && !covers();
        }
        function update() {
            clearTimeout(back);
            const small = !inView.has(hero);
            if (small !== pop.classList.contains('is-small')) {
                pop.classList.toggle('is-small', small);
                stale = true;
            }
            if (!free()) pop.classList.remove('is-on');
            else if (!pop.classList.contains('is-on')) {
                back = setTimeout(() => {
                    stale = true;   // parts of the page may have moved into place meanwhile
                    if (!free()) return;
                    pop.classList.add('is-on');
                    met = true;
                }, Math.max(400, quietUntil - performance.now()));
            }
        }
        afterScroll = () => {
            if (Math.abs(scrollY - lastY) > 6) {
                down = scrollY > lastY;
                lastY = scrollY;
            }
            update();
        };
        const changed = () => {
            stale = true;
            update();
        };
        addEventListener('resize', changed);
        if ('ResizeObserver' in window) new ResizeObserver(changed).observe(document.body);
        document.addEventListener('pointerdown', event => {
            if (!event.target.closest?.(TOYS)) return;
            quietUntil = performance.now() + 2000;
            update();
        }, { capture: true, passive: true });

        const watcher = new IntersectionObserver(entries => {
            entries.forEach(entry => (entry.isIntersecting ? inView.add(entry.target) : inView.delete(entry.target)));
            update();
        });
        [hero, ...away].forEach(el => watcher.observe(el));
        setTimeout(() => {
            ready = true;
            update();
        }, 2200);
        const close = () => {
            closed = true;
            try { sessionStorage.setItem('resumePopClosed', '1'); } catch (error) {}
            update();
        };
        $('.resume-pop__close', pop).addEventListener('click', close);
        $('.btn', pop).addEventListener('click', () => setTimeout(close, 400));
    })();

    // ---------------- search (Ctrl K, or /) ----------------
    (() => {
        const box = $('#palette');
        const input = $('input', box);
        const list = $('#palList');
        const none = $('.pal__none', box);
        const count = $('#palCount');
        const mac = /mac|iphone|ipad/i.test(navigator.userAgentData?.platform || navigator.platform || '');
        if (mac) $$('[data-kbd]').forEach(kbd => { kbd.textContent = '⌘K'; });

        const text = sel => $$(sel).map(el => el.textContent).join(' ');
        // same as pressing a link to the section: the address changes and Back works
        const go = id => () => {
            if (location.hash === `#${id}`) document.getElementById(id)?.scrollIntoView();
            else location.hash = id;
        };
        const open = url => () => window.open(url, '_blank', 'noopener');
        const save = () => {
            const a = document.createElement('a');
            a.href = RESUME;
            a.download = 'Noah_Hathout_Resume.pdf';
            a.click();
        };

        // [name, icon, what it does, hidden words that also find it, a note on the right]
        const PLACES = [
            ['Robotics projects', 'flag', go('projects'), 'portfolio work robots robotics demos'],
            ['BROS2', 'flag', go('featured-bros2'), 'bros2 ros ros2 visual builder blocks nodes product early access'],
            ['More projects', 'flag', go('more-projects'), 'portfolio work web apps all projects code repos'],
            ["Master's thesis", 'flag', go('thesis'), 'thesis masters research universal robots publication embargo'],
            ['Experience and education', 'flag', go('experience'), `timeline career jobs work school degree gpa internship intern history ${text('.stop h3, .stop__org')}`],
            ['Awards and communities', 'flag', go('awards'), `honors dean deans list ieee affiliations scholarship ${text('.award h3')}`],
            ['About me', 'flag', go('about'), 'bio background who character sheet roots egypt italy boston player one'],
            ["Places I've lived", 'flag', go('aboutTour'), 'world tour countries travel map journey lived abroad germany turkey netherlands china'],
            ['What I do for fun', 'flag', go('aboutQuests'), 'side quests hobbies climbing tennis gaming soccer football 3d printing twitch robot arm'],
            ['Skills', 'flag', go('skills'), `stack languages tools tech ${text('.skills-list dd')}`],
            ['Contact', 'flag', go('contact'), 'email linkedin instagram phone hello hi hire hiring jobs recruiter message note'],
            ['Back to top', 'up', go('top'), 'home hero start landing']
        ];
        const ACTIONS = [
            ['Take the 60-second tour', 'bot', () => window.siteGuide?.start(), 'guide guided tour robot show me around short quick hurry'],
            ['Download my resume', 'doc', save, 'cv resume pdf hire hiring jobs recruiter', 'PDF'],
            ['Copy my email', 'mail', () => copy(EMAIL, `Copied ${EMAIL}`, `My email is ${EMAIL}`), 'email address contact clipboard hire'],
            ['Send an email', 'mail', () => { location.href = `mailto:${EMAIL}`; }, 'email mail contact write message hire'],
            ['Pause or resume animations', 'theme', () => window.site?.toggleStill(), 'pause stop still motion animations moving calm accessibility'],
            ['Switch theme', 'theme', switchTheme, 'theme dark light mode appearance night day'],
            ['Play the course game', 'pad', () => location.assign('play.html'), 'game breakout atari courseout arcade play leaderboard'],
            ['GitHub', 'link', open('https://github.com/nhathout'), 'github code repos repositories source', 'new tab'],
            ['LinkedIn', 'link', open('https://www.linkedin.com/in/noah-hathout/'), 'linkedin profile hire jobs recruiter', 'new tab']
        ];
        const make = (group, quiet) => ([name, icon, run, words = '', note = '']) => ({ group, quiet, name, icon, run, words, note });
        const items = [
            ...PLACES.map(make('Go to')),
            ...ACTIONS.map(make('Do')),
            // (the thesis is a place on the page already)
            ...(window.projectEntries || []).filter(({ id }) => id !== 'thesis').map(({ id, title, words }) => make('Projects')([title, 'bot', () => window.openProjectDialog(id), words])),
            // single stops of the timeline turn up in a search, but would make the full list long
            ...$$('.stop[data-role]').map(stop => {
                const org = ($('.stop__org', stop)?.textContent || '').split(/[,.]/)[0];
                return make('Timeline', true)([
                    `${$('h3', stop)?.textContent.trim()}, ${org}`, 'bag',
                    () => document.dispatchEvent(new CustomEvent('timeline:show', { detail: stop.dataset.role })),
                    stop.textContent
                ]);
            })
        ];
        const tour = items.find(item => item.group === 'Do' && item.icon === 'bot');
        const theme = items.find(item => item.icon === 'theme');
        let found = [];
        let at = 0;

        // rows are made once, the first time the box opens, and then only reordered
        function row(item, i) {
            const el = document.createElement('div');
            el.id = `pal-${i}`;
            el.className = 'pal__item';
            el.setAttribute('role', 'option');
            const name = document.createElement('span');
            const note = document.createElement('small');
            name.textContent = item.name;
            el.append(icon(item.icon), name, note);
            el.addEventListener('pointermove', () => {
                if (found[at] !== item) mark(found.indexOf(item), false);
            });
            el.addEventListener('click', () => run(item));
            return { el, name, note };
        }
        function score(item, terms) {
            const name = item.name.toLowerCase();
            const words = `${item.words} ${item.group}`.toLowerCase();
            let sum = 0;
            for (const term of terms) {
                if (name.startsWith(term)) sum += 6;
                else if (name.includes(` ${term}`)) sum += 4;
                else if (name.includes(term)) sum += 3;
                else if (` ${words}`.includes(` ${term}`)) sum += 2;
                else if (words.includes(term)) sum += 1;
                else return -1;
            }
            return sum;
        }
        function mark(next, scroll = true) {
            at = found.length ? (next + found.length) % found.length : 0;
            found.forEach((item, i) => item.row.el.setAttribute('aria-selected', String(i === at)));
            const el = found[at]?.row.el;
            input.setAttribute('aria-activedescendant', el ? el.id : '');
            // from the bottom back up to the first one: show its heading again too
            if (scroll && at === 0) list.scrollTop = 0;
            else if (scroll) el?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
        }
        function search() {
            const terms = input.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
            const ready = items.filter(item => item !== tour || window.siteGuide);
            found = terms.length
                ? ready.map(item => ({ item, sum: score(item, terms) })).filter(hit => hit.sum >= 0).sort((a, b) => b.sum - a.sum).map(hit => hit.item)
                : ready.filter(item => !item.quiet);
            const parts = [];
            found.forEach((item, i) => {
                // headings for the full list; once they type, the best match comes first and names its group
                if (!terms.length && item.group !== found[i - 1]?.group) {
                    const head = document.createElement('p');
                    head.className = 'pal__group';
                    head.setAttribute('role', 'presentation');
                    head.textContent = item.group;
                    parts.push(head);
                }
                item.row.note.textContent = item.note || (terms.length ? item.group : '');
                parts.push(item.row.el);
            });
            list.replaceChildren(...parts);
            list.hidden = !found.length;
            none.hidden = Boolean(found.length);
            input.setAttribute('aria-expanded', String(Boolean(found.length)));
            count.textContent = terms.length ? `${found.length || 'No'} ${found.length === 1 ? 'result' : 'results'}` : '';
            mark(0);
        }
        function shut() {
            box.close();
            holdPage?.();
        }
        function run(item) {
            shut();
            setTimeout(item.run, 0);   // after the box has handed the focus back
        }
        // an on-screen keyboard takes its room from the list
        const view = window.visualViewport;
        function fit() {
            const keyboard = view && box.open && view.scale < 1.05 && innerHeight - view.height > 120;
            box.style.maxHeight = keyboard ? `${Math.round(view.offsetTop + view.height - box.getBoundingClientRect().top - 10)}px` : '';
        }
        view?.addEventListener('resize', fit);
        function show() {
            if (box.open) return;
            const project = $('#projectDialog');
            if (project?.open) project.close();
            if (!theme.row) items.forEach((item, i) => { item.row = row(item, i); });
            theme.name = `Switch to ${document.documentElement.classList.contains('darkmode') ? 'light' : 'dark'} mode`;
            theme.row.name.textContent = theme.name;
            input.value = '';
            search();
            box.showModal();
            holdPage?.();
            input.focus();
            fit();
        }
        box.addEventListener('close', () => holdPage?.());

        $$('[data-search]').forEach(el => el.addEventListener('click', show));
        addEventListener('keydown', event => {
            if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === 'k') {
                event.preventDefault();
                if (box.open) shut();
                else show();
                return;
            }
            if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) return;
            // a slash someone is typing, or one pressed in another window of the page, stays theirs
            if (event.target.closest?.('input, textarea, select, [contenteditable]') || $('dialog[open]')) return;
            event.preventDefault();
            show();
        });
        input.addEventListener('input', search);
        input.addEventListener('keydown', event => {
            if (event.isComposing) return;
            if (event.key === 'ArrowDown') mark(at + 1);
            else if (event.key === 'ArrowUp') mark(at - 1);
            else if (event.key === 'Enter') { if (found[at]) run(found[at]); }
            else return;
            event.preventDefault();
        });
        $$('button', none).forEach(button => button.addEventListener('click', () => {
            input.value = button.textContent;
            search();
            input.focus();
        }));
        $('.pal__close', box).addEventListener('click', shut);
        box.addEventListener('click', event => { if (event.target === box) shut(); });
    })();

    // ---------------- write me a note ----------------
    (() => {
        const form = $('[data-composer]');
        const topics = $$('[data-topic]', form);
        const text = $('textarea', form);
        const topic = () => topics.find(chip => chip.getAttribute('aria-pressed') === 'true').dataset.topic;
        const subject = () => `${topic()} · via noahhathout.com`;
        topics.forEach(chip => chip.addEventListener('click', () => {
            topics.forEach(other => other.setAttribute('aria-pressed', String(other === chip)));
        }));
        form.addEventListener('submit', event => {
            event.preventDefault();
            const body = text.value.trim();
            location.href = `mailto:${EMAIL}?subject=${encodeURIComponent(subject())}${body ? `&body=${encodeURIComponent(body)}` : ''}`;
        });
        $('[data-composer-copy]', form).addEventListener('click', () => {
            copy(`To: ${EMAIL}\nSubject: ${subject()}\n\n${text.value.trim()}`, 'Note copied. Paste it into any email.', `Couldn't copy. My email is ${EMAIL}`);
        });
    })();

    // ---------------- the arcade screen that leads to the game ----------------
    (() => {
        const canvas = $('[data-arcade]');
        if (!canvas || !kit) return;
        const ctx = canvas.getContext('2d');
        const { width: W, height: H } = canvas;
        const colors = ['r', 'o', 'y', 'g', 's', 'b'];
        let bricks;
        const ball = { x: 60, y: 80, vx: 62, vy: -58 };
        let paddle = 60;
        const fill = () => {
            bricks = [];
            for (let row = 0; row < 5; row += 1) {
                for (let col = 0; col < 10; col += 1) bricks.push({ x: 6 + col * 19, y: 12 + row * 8, c: colors[(row + (col >> 2)) % 6] });
            }
        };
        function draw() {
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(0, 0, W, H);
            bricks.forEach(b => {
                ctx.fillStyle = kit.PALETTE[b.c];
                ctx.fillRect(b.x, b.y, 17, 6);
                ctx.fillStyle = 'rgba(255,255,255,.28)';
                ctx.fillRect(b.x, b.y, 17, 1);
            });
            ctx.fillStyle = kit.PALETTE.w;
            ctx.fillRect(Math.round(ball.x) - 1, Math.round(ball.y) - 1, 3, 3);
            ctx.fillStyle = kit.PALETTE.c;
            ctx.fillRect(Math.round(paddle) - 14, H - 10, 28, 4);
        }
        fill();
        for (let i = 0; i < 9; i += 1) bricks.splice((i * 17) % bricks.length, 1);
        draw();
        kit.art.loop(canvas, dt => {
            ball.x += ball.vx * dt;
            ball.y += ball.vy * dt;
            if (ball.x < 3 || ball.x > W - 3) { ball.vx *= -1; ball.x = Math.max(3, Math.min(W - 3, ball.x)); }
            if (ball.y < 3) { ball.vy = Math.abs(ball.vy); }
            if (ball.y > H - 12 && ball.vy > 0) {
                ball.vy = -Math.abs(ball.vy);
                ball.vx = Math.max(-85, Math.min(85, ball.vx + (ball.x - paddle) * 3));
            }
            // the paddle plays by itself, a touch late
            paddle += Math.max(-95 * dt, Math.min(95 * dt, ball.x + Math.sin(ball.y / 9) * 6 - paddle));
            const hit = bricks.findIndex(b => ball.x > b.x - 1 && ball.x < b.x + 18 && ball.y > b.y - 1 && ball.y < b.y + 7);
            if (hit > -1) {
                bricks.splice(hit, 1);
                ball.vy *= -1;
            }
            if (!bricks.length) fill();
            draw();
        }, { fps: 40 });
    })();
})();
