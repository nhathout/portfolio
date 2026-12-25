// Projects: the cards and their pictures, the detail view with an address for each
// project, and the filters that cover every project on the page.
(() => {
    const $ = (sel, from = document) => from.querySelector(sel);
    const $$ = (sel, from = document) => Array.from(from.querySelectorAll(sel));
    const { reducedMotion } = window.site;
    const kit = window.PixelKit;
    const CATEGORIES = { robotics: 'Robotics', ai: 'AI / ML', embedded: 'Embedded', software: 'Software & web', games: 'Games' };
    const textOf = (sel, from) => $(sel, from)?.textContent.trim() || '';

    // ---------------- every project, in page order ----------------
    // BROS2 has its own panel instead of a card, so the little that differs is written here.
    const projects = $$('.card[data-project], #featured-bros2').map(el => {
        const card = el.matches('.card');
        return {
            el,
            card,
            id: card ? el.dataset.project : 'bros2',
            title: textOf(card ? '.card__open' : '#featuredTitle', el),
            cats: (card ? el.dataset.cats : 'robotics software').split(' '),
            short: card ? el.dataset.short || textOf('.card__short', el) : 'A visual builder for ROS 2',
            above: !el.closest('#moreGrid'),
            place: el.closest('#products') ? "In what I'm building now" : 'In robotics projects'
        };
    });
    const byId = new Map(projects.map(project => [project.id, project]));

    // the search box, the skill cubes, and the hobbies look projects up here
    window.projectEntries = projects.filter(project => project.card).map(({ id, title, cats, el }) => ({
        id,
        title,
        words: ['.card__meta', '.card__what', '.card__more ul', '.tags'].map(sel => textOf(sel, el)).join(' ') + cats.map(cat => ` ${CATEGORIES[cat]}`).join('')
    }));

    // ---------------- pictures drawn in code ----------------
    // Sizes a canvas so whole art pixels cover its box; `px` is their size on screen.
    function fit(canvas, px) {
        const { clientWidth: w, clientHeight: h } = canvas.parentElement;
        const dpr = window.devicePixelRatio || 1;
        const k = Math.max(1, Math.floor(px(h) * dpr + 0.01)) / dpr;
        if (!w || !h) return;
        canvas.width = Math.ceil(w / k);
        canvas.height = Math.ceil(h / k);
        canvas.style.width = `${canvas.width * k}px`;
        canvas.style.height = `${canvas.height * k}px`;
    }
    const onResize = (el, run) => {
        if ('ResizeObserver' in window) new ResizeObserver(run).observe(el);
    };

    const toys = {
        // the thesis: sun rays behind the mortarboard, and confetti that falls once
        graduation(canvas) {
            const { art, PALETTE } = kit;
            const ctx = canvas.getContext('2d');
            const COLORS = ['R', 's', 'g', 'b', 'w', 'p'].map(key => PALETTE[key]);
            const RAYS = [['#fff0c4', '#ffe3a0', '#ffd98a'], ['#ffd987', '#ffcd75', '#f2a95f', '#ef9450']].map(ramp => art.expand(ramp, 2).map(art.u32));
            const FLOOR = [art.u32('#c9743a'), art.u32('#a95a30')];
            let back = null;
            let bits = [];
            function build() {
                fit(canvas, h => (h > 300 ? 12 : 6));   // as big as the hat's own pixels
                const { width: W, height: H } = canvas;
                const L = art.bitmap(W, H);
                const cx = W / 2;
                const cy = H / 2;
                for (let y = 0; y < H; y += 1) {
                    for (let x = 0; x < W; x += 1) {
                        const turn = Math.atan2(y + 0.5 - cy, x + 0.5 - cx) / Math.PI + 1.04;
                        const ramp = RAYS[Math.floor(turn * 8) % 2];
                        const far = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / Math.hypot(cx, cy);
                        L.set(x, y, y > H - 4 ? FLOOR[y === H - 3 ? 0 : 1] : art.pick(ramp, far * (ramp.length - 1), x, y));
                    }
                }
                back = L.done();
                const random = art.rng(12);
                bits = Array.from({ length: Math.round(W * 0.95) }, (_, i) => ({
                    x: Math.floor(random() * W),
                    end: H - 1 - Math.floor(random() * 4),
                    wait: random() * 0.5,
                    speed: 26 + random() * 20,
                    wide: random() > 0.5,
                    color: COLORS[i % COLORS.length]
                }));
            }
            function draw(time) {
                ctx.drawImage(back, 0, 0);
                bits.forEach((bit, i) => {
                    const y = Math.min(bit.end, Math.floor((time - bit.wait) * bit.speed) - 2);
                    const landed = y >= bit.end;
                    ctx.fillStyle = bit.color;
                    // a piece flutters sideways on its way down and turns as it goes
                    const flat = landed || (Math.floor(time * 9) + i) % 2 === (bit.wide ? 0 : 1);
                    ctx.fillRect(bit.x + (landed ? 0 : Math.round(Math.sin(time * 7 + i))), y, flat ? 2 : 1, flat ? 1 : 2);
                });
            }
            build();
            draw(9);
            onResize(canvas.parentElement, () => { build(); draw(9); });
            if (reducedMotion) return;
            const media = canvas.parentElement;
            let time = 9;
            let loop = null;
            const toss = () => {
                if (time < 2) return;
                time = 0;
                draw(0);
                media.classList.remove('is-tossing');
                void media.offsetWidth;   // restart the hat's jump
                media.classList.add('is-tossing');
                loop?.start();
            };
            loop = art.loop(canvas, dt => {
                time += dt;
                draw(time);
                if (time > 3) setTimeout(loop.stop);   // all landed
            }, { fps: 24, margin: '-12% 0px', onVisible: toss });
            media.closest('.card')?.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') toss(); });
        },

        // the game with no name yet: a cartridge whose label is all static
        cartridge(canvas) {
            const { art, PALETTE } = kit;
            const ctx = canvas.getContext('2d');
            const FONT = { C: ['###', '#..', '#..', '#..', '###'], O: ['###', '#.#', '#.#', '#.#', '###'], D: ['##.', '#.#', '#.#', '#.#', '##.'], E: ['###', '#..', '##.', '#..', '###'], N: ['##.', '#.#', '#.#', '#.#', '#.#'], A: ['.#.', '#.#', '###', '#.#', '#.#'], M: ['#...#', '##.##', '#.#.#', '#...#', '#...#'] };
            const MARK = ['..######..', '.########.', '###....###', '###....###', '.......###', '.....####.', '....####..', '....###...', '....###...', '..........', '....###...', '....###...'];
            const SNOW = ['k', 'k', 'n', 'D', 'D', 'G', 'L'].map(key => PALETTE[key]);
            const random = art.rng(7);
            let back = null;
            let left = 0;
            let top = 0;

            const box = (key, x, y, w, h) => {
                ctx.fillStyle = PALETTE[key] || key;
                ctx.fillRect(x, y, w, h);
            };
            const rows = (list, key, x, y) => kit.paint(ctx, list, x, y, { '#': key });

            function build() {
                fit(canvas, h => h / 90);
                const { width: W, height: H } = canvas;
                const L = art.bitmap(W, H);
                const sky = art.expand(['#0b1120', '#1a1c3c', '#33306b', '#5d275d'], 3).map(art.u32);
                const line = art.u32('#6b4a9c');
                const dim = art.u32('#3a2f6b');
                const ground = art.u32('#161735');
                const horizon = Math.round(H * 0.7);
                for (let y = 0; y < H; y += 1) {
                    for (let x = 0; x < W; x += 1) L.set(x, y, y < horizon ? art.pick(sky, (y / horizon) * (sky.length - 1), x, y) : ground);
                }
                // a floor grid in perspective, the one hint that the game is 3D
                const deep = H - horizon;
                for (let n = -6; n <= 6; n += 1) {
                    const across = n * 34;
                    for (let i = 0, far = Math.max(deep, Math.abs(across)); i <= far; i += 1) {
                        const depth = i / far;
                        if (depth > 0.16) L.set(Math.floor(W / 2 + across * depth), horizon + Math.round(deep * depth), depth > 0.45 ? line : dim);
                    }
                }
                [1, 0.62, 0.38, 0.23].forEach((depth, i) => {
                    for (let x = 0; x < W; x += 1) L.set(x, horizon + Math.round(deep * depth), i < 2 ? line : dim);
                });
                for (let x = 0; x < W; x += 1) L.set(x, horizon, line);
                for (let i = 0; i < W / 5; i += 1) L.set(random() * W, random() * horizon * 0.8, art.u32(i % 4 ? '#566c86' : '#cfe3ee'));
                back = L.done();
                left = Math.round(W / 2) - 29;
                top = Math.round(H / 2) - 35;
            }

            // `kick` shifts slices of the label sideways, `ghost` pulls its colours apart
            function draw(bob, kick, ghost) {
                const { width: W } = canvas;
                ctx.drawImage(back, 0, 0);
                const y = top + bob;
                ctx.fillStyle = 'rgba(5, 6, 18, 0.55)';
                ctx.fillRect(left + 5 + bob, top + 73, 48 - bob * 2, 3);
                // the shell
                box('k', left, y, 58, 66);
                box('k', left + 6, y + 66, 46, 5);
                box('L', left + 1, y + 1, 56, 64);
                box('w', left + 1, y + 1, 56, 1);
                box('w', left + 1, y + 1, 1, 64);
                box('G', left + 55, y + 2, 2, 63);
                box('G', left + 1, y + 63, 56, 2);
                box('D', left + 7, y + 66, 44, 4);
                for (let x = 0; x < 11; x += 1) box('y', left + 9 + x * 4, y + 66, 2, 3);
                for (let x = 0; x < 6; x += 1) { box('G', left + 12 + x * 6, y + 3, 4, 3); box('D', left + 12 + x * 6, y + 3, 4, 1); }
                [[3, 60], [53, 60]].forEach(([x, dy]) => box('D', left + x, y + dy, 2, 2));
                // the label
                const lx = left + 7;
                const ly = y + 9;
                box('k', lx - 1, ly - 1, 46, 50);
                box('R', lx, ly, 44, 9);
                box('#ff7a70', lx, ly, 44, 1);
                let at = lx + 5;
                'CODENAME'.split('').forEach(letter => {
                    rows(FONT[letter], 'w', at, ly + 2);
                    at += FONT[letter][0].length + 1;
                });
                for (let row = 0; row < 30; row += 1) {
                    for (let x = 0; x < 44; x += 2) {
                        ctx.fillStyle = SNOW[Math.floor(random() * SNOW.length)];
                        ctx.fillRect(lx + x, ly + 9 + row, 2, 1);
                    }
                }
                const mark = (key, dx, dy) => MARK.forEach((line, row) => {
                    const slip = kick && row >= kick.from && row < kick.from + 4 ? kick.by : 0;
                    rows([line], key, lx + 17 + dx + slip, ly + 18 + dy + row);
                });
                [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1]].forEach(([dx, dy]) => mark('k', dx, dy));
                if (ghost) { mark('R', -2, 0); mark('c', 2, 0); }
                mark('y', 0, 0);
                // the name, blacked out
                box('w', lx, ly + 39, 44, 9);
                box('k', lx + 4, ly + 42, 15, 4);
                box('k', lx + 21, ly + 42, 19, 4);
                if (ghost) { ctx.fillStyle = 'rgba(115, 239, 247, 0.16)'; ctx.fillRect(0, y + 14 + (kick ? kick.from * 2 : 0), W, 3); }
            }
            build();
            draw(0, null, false);
            onResize(canvas.parentElement, () => { build(); draw(0, null, false); });
            let time = 0;
            art.loop(canvas, dt => {
                time += dt;
                // mostly calm; every three seconds the picture slips for a moment
                const beat = time % 3.2;
                const kick = beat > 2.8 ? { from: Math.floor(random() * 9), by: random() > 0.5 ? 3 : -3 } : null;
                draw(Math.floor(time / 0.9) % 2, kick, beat > 2.9 && beat < 3.1);
            }, { fps: 10 });
        }
    };
    if (kit) $$('canvas[data-toy]').forEach(canvas => toys[canvas.dataset.toy](canvas));

    // A copy of a card's picture. Canvases come out of cloneNode() blank: the drawn ones
    // are started again by wake() once the copy is on the page, the rest are copied across.
    function copyPicture(media) {
        const copy = media.cloneNode(true);
        $$('.clip__btn, .status, .card__blocks', copy).forEach(el => el.remove());
        copy.classList.remove('is-tossing', 'is-typing');
        const from = $$('canvas:not(.card__blocks)', media);
        $$('canvas', copy).forEach((canvas, i) => canvas.getContext('2d').drawImage(from[i], 0, 0));
        return copy;
    }
    function logo() {
        const mark = new Image();
        mark.src = 'assets/opt/bros2/mark.svg';
        mark.alt = '';
        return mark;
    }
    function wake(media) {
        if (kit) $$('canvas[data-toy]', media).forEach(canvas => toys[canvas.dataset.toy](canvas));
    }

    // ---------------- pictures sharpen from big pixels, once ----------------
    const BLOCKS = [9, 18, 36, 72];   // how many blocks across, step by step
    function sharpen(media) {
        const picture = $('img, video', media);
        const card = media.closest('.card');
        if (!picture) return;
        let source = picture;
        if (picture.matches('video')) {
            source = new Image();
            source.src = picture.dataset.poster || picture.getAttribute('poster');
        }
        const begin = () => {
            const w = media.clientWidth;
            const h = media.clientHeight;
            const iw = source.naturalWidth;
            const ih = source.naturalHeight;
            if (!w || !iw) return;
            const style = getComputedStyle(picture);
            const [px = 50, py = 50] = (style.objectPosition || '').split(' ').map(parseFloat).map(v => (Number.isFinite(v) ? v : 50));
            const scale = Math[style.objectFit === 'contain' ? 'min' : 'max'](w / iw, h / ih);
            const canvas = document.createElement('canvas');
            canvas.className = 'card__blocks';
            canvas.setAttribute('aria-hidden', 'true');
            const ctx = canvas.getContext('2d');
            const paint = across => {
                canvas.width = across;
                canvas.height = Math.max(1, Math.round((across * h) / w));
                const k = across / w;
                ctx.drawImage(source, (w - iw * scale) * (px / 100) * k, (h - ih * scale) * (py / 100) * k, iw * scale * k, ih * scale * k);
            };
            let step = 0;
            const next = () => {
                if (step === BLOCKS.length) { canvas.remove(); return; }
                paint(BLOCKS[step]);
                step += 1;
                setTimeout(next, 85);
            };
            paint(BLOCKS[0]);
            media.append(canvas);
            // a card that is still waiting to rise starts when home.js lets it go
            const start = () => setTimeout(next, (parseFloat(card.style.getPropertyValue('--rv-delay')) || 0) + 30);
            if (!card.classList.contains('rv-wait')) { next(); return; }
            const watcher = new MutationObserver(() => {
                if (card.classList.contains('rv-wait')) return;
                watcher.disconnect();
                start();
            });
            watcher.observe(card, { attributes: true, attributeFilter: ['class'] });
        };
        if (source.complete && source.naturalWidth) begin();
        else source.addEventListener('load', begin, { once: true });
    }

    if (!reducedMotion && 'IntersectionObserver' in window) {
        const watcher = new IntersectionObserver(entries => entries.forEach(entry => {
            if (!entry.isIntersecting) return;
            watcher.unobserve(entry.target);
            if (entry.target.matches('.term')) entry.target.classList.add('is-typing');
            else sharpen(entry.target);
        }), { threshold: 0.15 });
        $$('.card .card__media, .card .term').forEach(el => watcher.observe(el));
    }

    // a card leans a little toward the mouse
    if (!reducedMotion && matchMedia('(hover: hover) and (pointer: fine)').matches) {
        $$('.card[data-project]:not(.card--lead, .card--banner)').forEach(card => {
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
    let run = projects;      // what the arrow keys walk through: everything, or the current filter
    let at = 0;
    let opener = null;
    let main = null;

    function button(label, icon, act, cls = '') {
        const el = document.createElement('button');
        el.type = 'button';
        el.className = `btn px px--s ${cls}`;
        el.innerHTML = `<svg aria-hidden="true"><use href="#i-${icon}"/></svg><span></span>`;
        el.lastChild.textContent = label;
        el.addEventListener('click', act);
        return el;
    }
    const bar = document.createElement('div');
    bar.className = 'dlg__bar';
    const count = document.createElement('span');
    count.className = 'dlg__count';
    count.setAttribute('role', 'status');
    const track = document.createElement('i');
    track.className = 'dlg__track';
    track.setAttribute('aria-hidden', 'true');
    const copyButton = button('Copy link', 'link', copyLink, 'dlg__copy');
    copyButton.lastChild.setAttribute('role', 'status');
    bar.append(
        count,
        copyButton,
        button('Previous project', 'prev', () => flip(-1), 'dlg__icon'),
        button('Next project', 'next', () => flip(1), 'dlg__icon'),
        button('Close', 'close', () => dialog.close(), 'dlg__shut'),
        track
    );
    const tip = document.createElement('p');
    tip.className = 'dlg__tip';
    tip.textContent = 'Tip: use the arrow keys to flip through projects';

    let copied = 0;
    function setCopy(text) {
        copyButton.lastChild.textContent = text;
        copyButton.classList.toggle('is-said', text !== 'Copy link');
    }
    async function copyLink() {
        let done = true;
        try {
            await navigator.clipboard.writeText(location.origin + location.pathname + hashOf(run[at].id));
        } catch (error) {
            done = false;
        }
        setCopy(done ? 'Copied' : 'Not copied');
        clearTimeout(copied);
        copied = setTimeout(setCopy, 1800, 'Copy link');
    }

    // the big picture: the card's own, with sound off and a pause button for clips
    function bigPicture(project) {
        const media = project.card ? copyPicture($('.card__media', project.el)) : document.createElement('div');
        if (!project.card) {
            media.className = 'card__media--mark';
            media.append(logo());
        }
        media.classList.remove('card__media', 'clip', 'clip--top', 'is-paused');
        media.classList.add('dlg__media');
        $$('img', media).forEach(img => { img.loading = 'eager'; img.decoding = 'sync'; });
        const video = $('video', media);
        if (!video) return media;
        video.src = video.dataset.src;
        video.muted = true;
        const toggle = document.createElement('button');
        toggle.type = 'button';
        toggle.className = 'clip__btn';
        const show = () => {
            media.classList.toggle('is-paused', video.paused);
            toggle.setAttribute('aria-label', `${video.paused ? 'Play' : 'Pause'} the ${project.title} clip`);
        };
        toggle.addEventListener('click', () => (video.paused ? video.play().catch(() => {}) : video.pause()));
        ['play', 'pause'].forEach(type => video.addEventListener(type, show));
        show();
        media.append(toggle);
        if (!reducedMotion) video.play()?.catch(() => {});
        return media;
    }

    function details(project) {
        const { el, card } = project;
        const body = document.createElement('div');
        body.className = 'dlg__body';
        const kicker = document.createElement('p');
        kicker.className = 'dlg__kicker';
        const status = $('.status', el)?.cloneNode(true);
        if (status) kicker.append(status);
        if (project.id === 'thesis') kicker.insertAdjacentHTML('beforeend', '<span class="status status--done">Completed</span>');
        kicker.append(project.cats.map(cat => CATEGORIES[cat]).join(' · '));
        const title = document.createElement('h3');
        title.id = 'dlgTitle';
        title.tabIndex = -1;
        title.textContent = project.title;
        body.append(kicker, title);
        const parts = card
            ? ['.card__meta', '.card__what', '.card__text', '.meters, .card__body > .meter', '.steps', '.card__more', '.tags', '.card__note', '.card__foot']
            : ['.product__tag', '.product__copy > p:not([class])', '.product__award'];
        parts.forEach(sel => {
            const part = $(sel, el)?.cloneNode(true);
            if (!part) return;
            $$('[id]', part).forEach(inner => inner.removeAttribute('id'));
            part.classList.remove('rv', 'rv-wait', 'rv-in');
            body.append(part);
        });
        if (!card) {
            const foot = document.createElement('div');
            foot.className = 'card__foot';
            foot.innerHTML = '<a class="btn px px--s" href="#featured-bros2"><svg aria-hidden="true"><use href="#i-visit"/></svg><span>See it on the page</span></a>';
            body.append(foot);
        }
        return body;
    }

    function render(way = 0) {
        const project = run[at];
        const pics = document.createElement('div');
        pics.className = 'dlg__pics';
        const media = bigPicture(project);
        const body = details(project);
        pics.append(media, ...$$('.card__shot', body));
        const old = main;
        main = document.createElement('div');
        main.className = `dlg__main${way ? (way > 0 ? ' from-right' : ' from-left') : ''}`;
        main.append(pics, body);
        count.innerHTML = `${at + 1} / ${run.length}<span class="vh">, </span>`;
        count.lastChild.append(project.title);   // read out after a flip
        track.style.setProperty('--n', run.length);
        track.style.setProperty('--at', at);
        setCopy('Copy link');
        if (old?.isConnected) {
            $$('video', old).forEach(video => video.pause());
            old.replaceWith(main);
        } else {
            dialog.replaceChildren(bar, main, tip);
        }
        wake(media);
        return media;
    }

    function flip(way) {
        at = (at + way + run.length) % run.length;
        setAddress('replace');
        // a button keeps the focus so it can be pressed again; anything else goes to the new title
        const keep = bar.contains(document.activeElement);
        render(way);
        if (!keep) $('#dlgTitle', dialog).focus({ preventScroll: true });
    }

    // the pressed picture grows into the dialog, where the browser can do that
    let growing = false;
    function grow(media, show) {
        const box = media?.getBoundingClientRect();
        if (reducedMotion || !document.startViewTransition || !box?.width || box.bottom < 0 || box.top > innerHeight) {
            show();
            return;
        }
        let big = null;
        growing = true;
        media.style.viewTransitionName = 'project-picture';
        const move = document.startViewTransition(() => {
            media.style.viewTransitionName = '';
            big = show();
            big.style.viewTransitionName = 'project-picture';
        });
        const done = () => {
            growing = false;
            media.style.viewTransitionName = '';
            if (big) big.style.viewTransitionName = '';
        };
        move.finished.then(done, done);
    }

    // ---------------- each project has its own address ----------------
    // Opening adds #p-<id> to the history, so Back closes the dialog; flipping only swaps it.
    const hashOf = id => `#p-${id}`;
    const idIn = hash => (hash.startsWith('#p-') && byId.has(hash.slice(3)) ? hash.slice(3) : null);
    let pushed = false;     // did we add the history entry that is showing now?
    let leaving = 0;        // timer while the step back is on its way
    let after = null;       // what to do once it has landed

    function setAddress(way) {
        try {
            if (way === 'push') history.pushState({ project: true }, '', hashOf(run[at].id));
            else history.replaceState(history.state, '', hashOf(run[at].id));
        } catch (error) {}   // some browsers limit how often this may happen
    }
    function settle() {
        clearTimeout(leaving);
        leaving = 0;
        const next = after;
        after = null;
        next?.();
    }

    function open(id, { from = null, list = projects, address = 'push' } = {}) {
        if (growing) return;
        if (leaving) {
            after = () => open(id, { from, list, address });
            return;
        }
        run = list.some(project => project.id === id) ? list : projects;
        at = run.findIndex(project => project.id === id);
        if (dialog.open) {
            setAddress('replace');
            render(1);
            return;
        }
        opener = document.activeElement;
        if (address === 'push') setAddress('push');
        pushed = address === 'push' || Boolean(history.state?.project);
        grow(from, () => {
            const media = render();
            dialog.showModal();
            $('#dlgTitle', dialog).focus({ preventScroll: true });
            return media;
        });
    }
    window.openProjectDialog = id => { if (byId.has(id)) open(id); };

    dialog.addEventListener('close', () => {
        $$('video', dialog).forEach(video => video.pause());
        main = null;
        dialog.replaceChildren();
        opener?.focus?.({ preventScroll: true });
        if (pushed) {
            pushed = false;
            leaving = setTimeout(settle, 500);   // in case the browser never reports back
            history.back();
            return;
        }
        if (idIn(location.hash)) {
            try { history.replaceState(null, '', location.pathname + location.search); } catch (error) {}
        }
        settle();
    });

    // came by a link: bring the card into view first, then open it
    function arrive(id) {
        const { el } = byId.get(id);
        el.classList.remove('rv-wait');
        el.scrollIntoView({ block: 'center', behavior: 'instant' });
        open(id, { address: 'keep' });
    }
    function follow() {
        if (leaving) {
            // the browser puts the old scroll position back first
            clearTimeout(leaving);
            leaving = setTimeout(settle, 30);
            return;
        }
        const id = idIn(location.hash);
        if (id && !dialog.open) arrive(id);
        else if (id && run[at]?.id !== id) { run = projects; at = run.findIndex(project => project.id === id); render(1); }
        else if (!id && dialog.open) { pushed = false; dialog.close(); }
    }
    addEventListener('popstate', follow);
    addEventListener('hashchange', follow);
    if (idIn(location.hash)) setTimeout(() => arrive(idIn(location.hash)), 200);

    // ---------------- mouse, keys, and swipes in the dialog ----------------
    dialog.addEventListener('click', event => {
        if (event.target === dialog) dialog.close();
        // a link into this page: close first, then go there
        const link = event.target.closest('a[href^="#"]');
        if (!link) return;
        event.preventDefault();
        after = () => {
            if (link.dataset.timeline) document.dispatchEvent(new CustomEvent('timeline:show', { detail: link.dataset.timeline }));
            else $(link.hash)?.scrollIntoView();
        };
        dialog.close();
    });
    dialog.addEventListener('keydown', event => {
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        if (event.key === 'ArrowRight') flip(1);
        else if (event.key === 'ArrowLeft') flip(-1);
        else return;
        event.preventDefault();
    });
    let swipe = null;
    dialog.addEventListener('pointerdown', event => {
        if (event.pointerType === 'mouse' || !event.isPrimary || !main?.contains(event.target)) return;
        swipe = { x: event.clientX, y: event.clientY, dx: 0 };
    });
    dialog.addEventListener('pointermove', event => {
        if (!swipe || !event.isPrimary) return;
        const dx = event.clientX - swipe.x;
        if (!swipe.dx && (Math.abs(dx) < 12 || Math.abs(dx) < Math.abs(event.clientY - swipe.y) * 1.4)) return;
        swipe.dx = dx;
        main.style.translate = `${Math.round(dx * 0.5)}px`;
    });
    const letGo = event => {
        if (!swipe) return;
        const { dx } = swipe;
        swipe = null;
        main.style.translate = '';
        if (event.type === 'pointerup' && Math.abs(dx) > 56) flip(dx < 0 ? 1 : -1);
    };
    dialog.addEventListener('pointerup', letGo);
    dialog.addEventListener('pointercancel', letGo);

    // ---------------- filters ----------------
    const grid = $('#moreGrid');
    const chips = $$('#moreFilter .chip');
    const say = $('#moreSay');
    const above = projects.filter(project => project.above);
    const matches = kind => projects.filter(project => kind === 'all' || project.cats.includes(kind));
    let filter = 'all';
    // the numbers in the heading keep themselves right when a project is added
    $$('[data-total]').forEach(el => { el.textContent = projects.length; });
    $$('[data-rest]').forEach(el => { el.textContent = projects.length - above.length; });

    // a small tile for a project that lives further up, so a filter can show it too
    function tileFor(project) {
        const tile = document.createElement(project.card ? 'article' : 'a');
        tile.className = 'card tile tile--above px px--live';
        tile.dataset.above = project.id;
        const media = document.createElement('div');
        media.className = 'card__media';
        if (project.card) {
            const copy = copyPicture($('.card__media', project.el));
            media.className = copy.className;
            media.classList.remove('clip', 'is-paused');
            const video = $('video', copy);
            if (video) {
                const poster = new Image();
                poster.src = video.dataset.poster || video.getAttribute('poster');
                poster.alt = '';
                media.append(poster);
            } else {
                media.append(...copy.childNodes);
                $$('img', media).forEach(img => { img.alt = ''; });
                $$('[role="img"]', media).forEach(el => { el.removeAttribute('role'); el.removeAttribute('aria-label'); el.setAttribute('aria-hidden', 'true'); });
            }
            const status = $('.status', project.el);
            if (status) media.append(status.cloneNode(true));
        } else {
            media.classList.add('card__media--mark');
            media.append(logo());
        }
        const body = document.createElement('div');
        body.className = 'card__body';
        const name = document.createElement('h3');
        const label = document.createElement(project.card ? 'button' : 'span');
        label.className = 'card__open';
        if (project.card) label.type = 'button';
        label.textContent = project.title;
        name.append(label);
        const short = document.createElement('p');
        short.className = 'card__short';
        short.textContent = project.short;
        const place = document.createElement('p');
        place.className = 'card__place';
        place.textContent = project.place;
        body.append(name, short, place);
        const tags = $('.tags', project.el);
        if (tags) body.append(tags.cloneNode(true));
        tile.append(media, body);
        if (!project.card) tile.href = `#${project.el.id}`;
        project.tile = tile;
        return tile;
    }

    const NAMES = { robotics: 'robotics', ai: 'AI and machine learning', embedded: 'embedded', software: 'software and web', games: 'game' };
    function choose(kind) {
        if (!above[0]?.tile) {
            const tiles = above.map(tileFor);
            grid.prepend(...tiles);
            tiles.forEach(wake);
        }
        const all = Array.from(grid.children);
        const seen = el => !el.hidden;
        const before = new Map(all.filter(seen).map(el => [el, el.getBoundingClientRect()]));
        filter = kind;
        const list = matches(kind);
        const on = new Set(list.map(project => project.tile || project.el));
        all.forEach(el => {
            el.hidden = !on.has(el) || (kind === 'all' && el.matches('.tile--above'));
            if (!el.hidden) el.classList.remove('rv-wait');
        });
        grid.classList.toggle('is-filtered', kind !== 'all');
        $('#moreAbove').hidden = kind !== 'all';
        chips.forEach(chip => chip.setAttribute('aria-pressed', String(chip.dataset.filter === kind)));
        const up = list.filter(project => project.above).length;
        const who = up === list.length ? 'All of them have a' : `${up} of them ${up === 1 ? 'has' : 'have'} a`;
        say.textContent = kind === 'all' ? '' : `${list.length} ${NAMES[kind]} projects. ${who} bigger card further up the page.`;
        if (reducedMotion) return;
        // tiles that stay slide to their new place in steps, new ones pop in
        all.filter(seen).forEach((el, i) => {
            const was = before.get(el);
            const now = el.getBoundingClientRect();
            if (!was) {
                el.animate([{ opacity: 0, scale: 0.85 }, { opacity: 1, scale: 1 }], { duration: 220, delay: Math.min(i, 10) * 18, easing: 'steps(5, end)', fill: 'backwards' });
            } else if (was.left !== now.left || was.top !== now.top) {
                el.animate([{ translate: `${was.left - now.left}px ${was.top - now.top}px` }, { translate: '0px 0px' }], { duration: 260, easing: 'steps(8, end)' });
            }
        });
    }
    chips.forEach(chip => {
        $('small', chip).textContent = matches(chip.dataset.filter).length;
        chip.addEventListener('click', () => { if (filter !== chip.dataset.filter) choose(chip.dataset.filter); });
    });

    // ---------------- a press anywhere on a card opens it ----------------
    $$('.card[data-project] .card__open').forEach(el => el.setAttribute('aria-haspopup', 'dialog'));
    document.addEventListener('click', event => {
        const card = event.target.closest('.card[data-project], .tile--above');
        if (!card || event.target.closest('a, button:not(.card__open)')) return;
        if (String(getSelection())) return;   // they were selecting text
        open(card.dataset.project || card.dataset.above, {
            from: $('.card__media', card),
            list: grid.contains(card) && filter !== 'all' ? matches(filter) : projects
        });
    });
    // the names of the ones above open here too, without leaving this spot
    $('#moreAbove')?.addEventListener('click', event => {
        const id = idIn(event.target.closest('a')?.hash || '');
        if (!id || event.ctrlKey || event.metaKey || event.shiftKey) return;
        event.preventDefault();
        open(id);
    });
})();
