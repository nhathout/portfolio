// Shared by index.html and play.html: theme switch, small-screen menu,
// copy-email button, and looping clips that play only while they are on screen.
(() => {
    const root = document.documentElement;
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    // ---------------- theme (same storage key as before) ----------------
    const themeColor = document.querySelector('meta[name="theme-color"]');
    const themeButton = document.querySelector('[data-theme-toggle]');

    function applyTheme(dark) {
        root.classList.toggle('darkmode', dark);
        themeColor?.setAttribute('content', dark ? '#071120' : '#f6f8f3');
        const label = dark ? 'Switch to light mode' : 'Switch to dark mode';
        themeButton?.setAttribute('aria-label', label);
        themeButton?.setAttribute('title', label);
    }

    applyTheme(root.classList.contains('darkmode'));

    // One outline of a filled circle, `n` blocks of `b` pixels in radius, drawn on a square grid
    // around (x, y): the edge is a staircase, as in the drawings. Rows off the screen are left out.
    function blockCircle(x, y, n, b) {
        const right = [];
        const left = [];
        const first = Math.max(-n, -Math.ceil(y / b));
        const last = Math.min(n, Math.ceil((innerHeight - y) / b));
        for (let row = first; row < last; row += 1) {
            const off = (row < 0 ? -row - 1 : row) + 0.5;
            const half = Math.round(Math.sqrt(n * n - off * off)) * b;
            const top = y + row * b;
            right.push(`${x + half}px ${top}px`, `${x + half}px ${top + b}px`);
            left.push(`${x - half}px ${top}px`, `${x - half}px ${top + b}px`);
        }
        return `polygon(${right.concat(left.reverse()).join(',') || `${x}px ${y}px`})`;
    }

    // the new theme opens from the button in blocks, where the browser can do that
    function switchTheme() {
        const dark = !root.classList.contains('darkmode');
        const change = () => {
            applyTheme(dark);
            try {
                if (dark) localStorage.setItem('darkmode', 'active');
                else localStorage.removeItem('darkmode');
            } catch (error) {}
        };
        if (reducedMotion || !document.startViewTransition || !themeButton) {
            change();
            return;
        }
        const box = themeButton.getBoundingClientRect();
        const x = Math.round(box.left + box.width / 2);
        const y = Math.round(box.top + box.height / 2);
        const block = Math.max(18, Math.round(Math.min(innerWidth, innerHeight) / 24));
        const reach = Math.ceil(Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) / block) + 1;
        const STEPS = 13;
        // each outline is held until the next one: steps(1) keeps the browser from blending them
        const frames = Array.from({ length: STEPS + 1 }, (_, i) => ({
            clipPath: blockCircle(x, y, Math.max(1, Math.round(reach * (i / STEPS) ** 1.35)), block),
            easing: 'steps(1, end)'
        }));
        document.startViewTransition(change).ready.then(() => {
            root.animate(frames, { duration: 460, pseudoElement: '::view-transition-new(root)' });
        }).catch(() => {});
    }
    themeButton?.addEventListener('click', switchTheme);

    // ---------------- menu ----------------
    const menuButton = document.getElementById('menuButton');
    const menu = document.getElementById('siteNav');

    function setMenu(open) {
        menu?.classList.toggle('is-open', open);
        menuButton?.setAttribute('aria-expanded', String(open));
    }

    menuButton?.addEventListener('click', () => setMenu(!menu.classList.contains('is-open')));
    menu?.addEventListener('click', event => {
        if (event.target.closest('a')) setMenu(false);
    });
    document.addEventListener('keydown', event => {
        if (event.key !== 'Escape' || !menu?.classList.contains('is-open')) return;
        setMenu(false);
        menuButton.focus();
    });
    document.addEventListener('click', event => {
        if (!event.target.closest('.s-header')) setMenu(false);
    });

    // ---------------- small message at the bottom, and copying ----------------
    const toast = document.getElementById('toast');
    let toastTimer = 0;

    function say(message) {
        if (!toast) return;
        toast.textContent = message;
        toast.classList.add('is-on');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => toast.classList.remove('is-on'), 2600);
    }

    async function copy(text, done, failed) {
        try {
            await navigator.clipboard.writeText(text);
            say(done);
            return true;
        } catch (error) {
            say(failed);
            return false;
        }
    }

    document.querySelectorAll('[data-copy-email]').forEach(button => {
        const email = button.dataset.copyEmail;
        const label = button.querySelector('span');
        const words = label?.textContent;
        let back = 0;
        button.addEventListener('click', async () => {
            if (!await copy(email, `Copied ${email}`, `My email is ${email}`)) return;
            button.dispatchEvent(new CustomEvent('site:copied', { bubbles: true }));   // contact.js adds a flourish
            if (!label) return;
            if (!back) button.style.minWidth = `${button.offsetWidth}px`;   // same width with the shorter word
            label.textContent = 'Copied';
            clearTimeout(back);
            back = setTimeout(() => {
                back = 0;
                label.textContent = words;
                button.style.minWidth = '';
            }, 1800);
        });
    });

    // ---------------- while a dialog is open ----------------
    // The page behind holds still, and is exactly where it was once the last dialog has closed.
    // Call it right after opening or closing one.
    let heldAt = 0;

    function holdPage() {
        const on = !!document.querySelector('dialog[open]');
        if (on === root.hasAttribute('data-held')) return;
        if (on) {
            heldAt = scrollY;
            root.style.setProperty('--bar', `${innerWidth - root.clientWidth}px`);
        }
        root.toggleAttribute('data-held', on);   // not a class: the drawings watch that for the theme
        if (!on && Math.abs(scrollY - heldAt) > 1) scrollTo({ top: heldAt, behavior: 'instant' });
    }
    // a finger on the dimmed part around a dialog must not drag the page along either
    document.querySelectorAll('dialog').forEach(box => box.addEventListener('touchmove', event => {
        if (event.target === box && event.touches.length === 1 && event.cancelable) event.preventDefault();
    }, { passive: false }));

    window.site = { say, copy, switchTheme, holdPage, reducedMotion, toggleStill: () => setStill(!isStill()) };

    // ---------------- pause animations ----------------
    // One switch at the end of the page for everything that moves by itself: PixelKit's loops, the
    // clips and the CSS animations rest while data-still is on <html>. The controls keep working.
    const isStill = () => root.hasAttribute('data-still');
    const stillButton = document.querySelector('[data-still-toggle]');
    function setStill(on) {
        root.toggleAttribute('data-still', on);
        try { localStorage.setItem('still', on ? '1' : ''); } catch (error) {}
        stillButton?.setAttribute('aria-pressed', String(on));
        clips.forEach(clip => {
            clip.wanted = !on && !reducedMotion;
            clip.update();
        });
    }
    try { if (localStorage.getItem('still') === '1') root.setAttribute('data-still', ''); } catch (error) {}
    if (stillButton && !reducedMotion) {
        stillButton.hidden = false;
        stillButton.setAttribute('aria-pressed', String(isStill()));
        stillButton.addEventListener('click', () => setStill(!isStill()));
    }

    // ---------------- clips ----------------
    // Each clip loads when it comes near the screen and stops when it leaves.
    // The button pauses it for good; with reduced motion, or data saving on, nothing starts alone.
    const clips = Array.from(document.querySelectorAll('.clip')).map(box => {
        const video = box.querySelector('video');
        const button = box.querySelector('.clip__btn');
        const name = button.dataset.name;
        const clip = { box, video, wanted: !reducedMotion && !isStill() && !navigator.connection?.saveData, visible: false };

        clip.update = () => {
            if (clip.wanted && clip.visible) {
                if (!video.getAttribute('src')) video.src = video.dataset.src;
                video.play().catch(() => {});
            } else {
                video.pause();
            }
            box.classList.toggle('is-paused', !clip.wanted);
            button.setAttribute('aria-label', `${clip.wanted ? 'Pause' : 'Play'} the ${name} clip`);
        };
        button.hidden = false;
        button.addEventListener('click', () => {
            clip.wanted = !clip.wanted;
            clip.update();
        });
        clip.update();
        return clip;
    });

    if (clips.length && 'IntersectionObserver' in window) {
        const observer = new IntersectionObserver(entries => {
            entries.forEach(entry => {
                const clip = clips.find(item => item.box === entry.target);
                clip.visible = entry.isIntersecting;
                clip.update();
            });
        }, { rootMargin: '120px 0px' });
        clips.forEach(clip => observer.observe(clip.box));
    } else {
        clips.forEach(clip => { clip.visible = true; clip.update(); });
    }

    // A still written as data-poster (instead of poster) also waits until its card is about a
    // screen away. A plain poster is fetched with the page, however far down it is.
    const stills = Array.from(document.querySelectorAll('video[data-poster]'));
    const showStill = video => { video.poster = video.dataset.poster; };
    if ('IntersectionObserver' in window) {
        const observer = new IntersectionObserver(entries => {
            entries.filter(entry => entry.isIntersecting).forEach(entry => {
                observer.unobserve(entry.target);
                showStill(entry.target);
            });
        }, { rootMargin: '900px 0px' });
        stills.forEach(video => observer.observe(video));
    } else {
        stills.forEach(showStill);
    }
    addEventListener('beforeprint', () => stills.forEach(showStill));

    // ---------------- year ----------------
    const year = document.getElementById('copyrightYear');
    if (year) year.textContent = `2024-${new Date().getFullYear()}`;
})();
