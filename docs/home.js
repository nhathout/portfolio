// The home page: resume pop-up, project cards and their detail view, filters,
// the search box (Ctrl K), the note writer, and the scroll effects.
(() => {
    const $ = (sel, from = document) => from.querySelector(sel);
    const $$ = (sel, from = document) => Array.from(from.querySelectorAll(sel));
    const { say, copy, switchTheme, reducedMotion } = window.site;
    const EMAIL = 'nhathout@bu.edu';
    const RESUME = 'assets/files/noah_hathout_resume.pdf';

    // ---------------- header: where you are, and how far ----------------
    const path = $('#path');
    const bar = $('#progress');
    const navLinks = $$('#siteNav a[href^="#"]');
    const sections = $$('main > section').map(el => ({ el, name: el.id }));
    let spot = null;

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
        path.textContent = now ? `/ ~/${now}` : '/ ~';
        // sections without a menu entry of their own light up the one before them
        const menuName = { products: 'projects', awards: 'experience' }[now] || now;
        navLinks.forEach(link => {
            if (link.hash === `#${menuName}`) link.setAttribute('aria-current', 'true');
            else link.removeAttribute('aria-current');
        });
    }
    let ticking = false;
    addEventListener('scroll', () => {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(() => {
            ticking = false;
            onScroll();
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

    // the short version can point at one stop on the timeline
    $$('a[data-timeline]').forEach(link => link.addEventListener('click', event => {
        event.preventDefault();
        document.dispatchEvent(new CustomEvent('timeline:show', { detail: link.dataset.timeline }));
    }));

    // ---------------- resume pop-up ----------------
    (() => {
        const pop = $('#resumePop');
        const hero = $('.hero-panel');
        const away = [$('#contact'), $('.s-footer')];
        const wide = matchMedia('(min-width: 1280px)');
        const inView = new Set();
        let ready = false;
        let closed = false;
        try { closed = sessionStorage.getItem('resumePopClosed') === '1'; } catch (error) {}
        if (closed || !('IntersectionObserver' in window)) return;

        const update = () => {
            // on small screens it would cover the landing page, which has its own button
            const heroBusy = inView.has(hero) && !wide.matches;
            const on = ready && !closed && !heroBusy && !away.some(el => inView.has(el));
            pop.classList.toggle('is-on', on);
            if (on) pop.classList.toggle('is-small', !inView.has(hero));
        };
        const watcher = new IntersectionObserver(entries => {
            entries.forEach(entry => (entry.isIntersecting ? inView.add(entry.target) : inView.delete(entry.target)));
            update();
        });
        [hero, ...away].forEach(el => watcher.observe(el));
        setTimeout(() => {
            ready = true;
            update();
        }, 2600);
        const close = () => {
            closed = true;
            try { sessionStorage.setItem('resumePopClosed', '1'); } catch (error) {}
            update();
        };
        $('.resume-pop__close', pop).addEventListener('click', close);
        $('.btn', pop).addEventListener('click', () => setTimeout(close, 400));
    })();

    // ---------------- project cards ----------------
    const cards = $$('.card[data-project]');
    window.projectEntries = cards.map(card => ({ id: card.dataset.project, title: $('.card__open', card).textContent.trim() }));

    // a card leans a little toward the mouse
    if (!reducedMotion && matchMedia('(hover: hover) and (pointer: fine)').matches) {
        cards.filter(card => !card.classList.contains('card--lead')).forEach(card => {
            card.addEventListener('pointermove', event => {
                const box = card.getBoundingClientRect();
                card.classList.add('is-tilting');
                card.style.setProperty('--ry', `${((event.clientX - box.left) / box.width - 0.5) * 7}deg`);
                card.style.setProperty('--rx', `${(0.5 - (event.clientY - box.top) / box.height) * 5}deg`);
            });
            card.addEventListener('pointerleave', () => {
                card.classList.remove('is-tilting');
                card.style.removeProperty('--rx');
                card.style.removeProperty('--ry');
            });
        });
    }

    // ---------------- project details ----------------
    const dialog = $('#projectDialog');
    let openIndex = 0;
    let opener = null;

    function button(label, text, cls = '') {
        const el = document.createElement('button');
        el.type = 'button';
        el.className = `btn px px--s ${cls}`;
        el.textContent = text;
        if (label !== text) el.setAttribute('aria-label', label);
        return el;
    }

    function showProject(index) {
        openIndex = (index + cards.length) % cards.length;
        const card = cards[openIndex];
        const head = document.createElement('div');
        head.className = 'dlg__bar';
        const count = document.createElement('span');
        count.textContent = `${openIndex + 1} / ${cards.length}`;
        const prev = button('Previous project', '<');
        const next = button('Next project', '>');
        const shut = button('Close', 'Close');
        prev.addEventListener('click', () => { showProject(openIndex - 1); $('[aria-label="Previous project"]', dialog).focus(); });
        next.addEventListener('click', () => { showProject(openIndex + 1); $('[aria-label="Next project"]', dialog).focus(); });
        shut.addEventListener('click', () => dialog.close());
        head.append(count, prev, next, shut);

        const media = $('.card__media', card).cloneNode(true);
        media.className = `dlg__media${media.classList.contains('card__media--pixel') ? ' card__media--pixel' : ''}`;
        $('.clip__btn', media)?.remove();
        const video = $('video', media);
        if (video) {
            video.src = video.dataset.src;
            video.controls = true;
            video.muted = true;
            if (!reducedMotion) video.autoplay = true;
        }

        const body = document.createElement('div');
        body.className = 'dlg__body';
        const title = document.createElement('h3');
        title.id = 'dlgTitle';
        title.textContent = $('.card__open', card).textContent;
        body.append(title);
        ['.card__what', '.meters, .card__body > .meter', '.card__more', '.tags', '.card__foot'].forEach(sel => {
            const part = $(sel, card);
            if (part && part.childElementCount + part.textContent.trim().length) body.append(part.cloneNode(true));
        });
        dialog.replaceChildren(head, media, body);
        dialog.scrollTop = 0;
        video?.play?.().catch(() => {});
    }

    window.openProjectDialog = id => {
        const index = cards.findIndex(card => card.dataset.project === id);
        if (index === -1) return;
        opener = document.activeElement;
        showProject(index);
        if (!dialog.open) dialog.showModal();
        $('[aria-label="Next project"]', dialog).focus({ preventScroll: true });
    };
    dialog.addEventListener('close', () => {
        dialog.replaceChildren();
        opener?.focus?.({ preventScroll: true });
    });
    dialog.addEventListener('click', event => {
        if (event.target === dialog) dialog.close();
    });
    dialog.addEventListener('keydown', event => {
        if (event.target.closest('video')) return;
        if (event.key === 'ArrowRight') showProject(openIndex + 1);
        else if (event.key === 'ArrowLeft') showProject(openIndex - 1);
        else return;
        event.preventDefault();
        $('[aria-label="Next project"]', dialog).focus();
    });
    cards.forEach(card => {
        card.addEventListener('click', event => {
            if (event.target.closest('a, button:not(.card__open)')) return;
            if (String(getSelection())) return;   // they were selecting text
            window.openProjectDialog(card.dataset.project);
        });
    });

    // ---------------- filters on the other projects ----------------
    (() => {
        const grid = $('#moreGrid');
        const all = $$('.card', grid);
        const chips = $$('#moreFilter .chip');
        const more = $('#moreButton');
        const FIRST = 6;
        let filter = 'all';
        let opened = false;

        function render(pop) {
            const match = all.filter(card => filter === 'all' || card.dataset.cats.split(' ').includes(filter));
            const shown = filter === 'all' && !opened ? match.slice(0, FIRST) : match;
            all.forEach(card => {
                const on = shown.includes(card);
                const was = !card.hidden;
                card.hidden = !on;
                card.classList.toggle('is-popping', pop && on && !was);
                if (on && pop) card.classList.remove('rv-wait');
            });
            more.hidden = shown.length === match.length;
            more.textContent = `Show all ${match.length}`;
            chips.forEach(chip => chip.setAttribute('aria-pressed', String(chip.dataset.filter === filter)));
        }
        chips.forEach(chip => chip.addEventListener('click', () => {
            filter = chip.dataset.filter;
            render(true);
        }));
        more.addEventListener('click', () => {
            opened = true;
            render(true);
            all[FIRST].querySelector('.card__open').focus({ preventScroll: true });
        });
        render(false);
    })();

    // ---------------- search (Ctrl K) ----------------
    (() => {
        const box = $('#palette');
        const input = $('input', box);
        const list = $('#palList');
        const go = id => () => $(`#${id}`)?.scrollIntoView();
        const open = url => () => window.open(url, '_blank', 'noopener');
        const items = [
            ['Robotics projects', 'section', go('projects')],
            ['BROS2', 'section', go('products')],
            ['Experience and education', 'section', go('experience')],
            ["Master's thesis", 'section', go('thesis')],
            ['Awards and communities', 'section', go('awards')],
            ['About me', 'section', go('about')],
            ["Places I've lived", 'section', go('aboutTour')],
            ['What I like', 'section', go('aboutQuests')],
            ['Skills', 'section', go('skills')],
            ['Software and other projects', 'section', go('more-projects')],
            ['Contact', 'section', go('contact')],
            ['Download my resume', 'action', () => {
                const a = document.createElement('a');
                a.href = RESUME;
                a.download = 'Noah_Hathout_Resume.pdf';
                a.click();
            }],
            ['Copy my email', 'action', () => copy(EMAIL, `Copied ${EMAIL}`, `My email is ${EMAIL}`)],
            ['Switch between light and dark', 'action', switchTheme],
            ['Play the course game', 'page', () => location.assign('play.html')],
            ['GitHub', 'link', open('https://github.com/nhathout')],
            ['LinkedIn', 'link', open('https://www.linkedin.com/in/noah-hathout/')],
            ...cards.map(card => [
                $('.card__open', card).textContent.trim(), 'project',
                () => window.openProjectDialog(card.dataset.project),
                `${$('.card__what', card).textContent} ${$('.tags', card).textContent}`
            ])
        ].map(([name, kind, run, words = '']) => ({ name, kind, run, words: `${name} ${kind} ${words}`.toLowerCase() }));
        let found = [];
        let at = 0;

        function mark() {
            Array.from(list.children).forEach((li, i) => li.setAttribute('aria-selected', String(i === at)));
            list.children[at]?.scrollIntoView({ block: 'nearest' });
            input.setAttribute('aria-activedescendant', found.length ? `pal-${at}` : '');
        }
        function search() {
            const words = input.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
            found = items.filter(item => words.every(word => item.words.includes(word)));
            // a match in the name counts for more than one in the description
            if (words.length) found.sort((a, b) => b.name.toLowerCase().includes(words[0]) - a.name.toLowerCase().includes(words[0]));
            at = 0;
            list.replaceChildren(...found.map((item, i) => {
                const li = document.createElement('li');
                li.id = `pal-${i}`;
                li.setAttribute('role', 'option');
                li.append(item.name);
                const kind = document.createElement('small');
                kind.textContent = item.kind;
                li.append(kind);
                li.addEventListener('pointermove', () => { if (at !== i) { at = i; mark(); } });
                li.addEventListener('click', () => run(item));
                return li;
            }));
            if (!found.length) {
                const li = document.createElement('li');
                li.textContent = 'Nothing by that name.';
                list.append(li);
            }
            mark();
        }
        function run(item) {
            box.close();
            setTimeout(item.run, 0);
        }
        function show() {
            if (box.open) return;
            if (dialog.open) dialog.close();
            input.value = '';
            search();
            box.showModal();
            input.focus();
        }
        $$('[data-search]').forEach(el => el.addEventListener('click', show));
        addEventListener('keydown', event => {
            if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
                event.preventDefault();
                if (box.open) box.close();
                else show();
            }
        });
        input.setAttribute('role', 'combobox');
        input.setAttribute('aria-expanded', 'true');
        input.addEventListener('input', search);
        input.addEventListener('keydown', event => {
            if (event.key === 'ArrowDown') at = Math.min(found.length - 1, at + 1);
            else if (event.key === 'ArrowUp') at = Math.max(0, at - 1);
            else if (event.key === 'Enter') { if (found[at]) run(found[at]); }
            else return;
            event.preventDefault();
            if (box.open) mark();
        });
        box.addEventListener('click', event => { if (event.target === box) box.close(); });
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
        const kit = window.PixelKit;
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
