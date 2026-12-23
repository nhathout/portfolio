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

    // the new theme spreads out from the button, where the browser can do that
    function switchTheme() {
        const dark = !root.classList.contains('darkmode');
        const change = () => {
            applyTheme(dark);
            try {
                if (dark) localStorage.setItem('darkmode', 'active');
                else localStorage.removeItem('darkmode');
            } catch (error) {}
        };
        if (reducedMotion || !document.startViewTransition) {
            change();
            return;
        }
        const box = themeButton.getBoundingClientRect();
        const x = box.left + box.width / 2;
        const y = box.top + box.height / 2;
        const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
        document.startViewTransition(change).ready.then(() => {
            root.animate(
                { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
                { duration: 520, easing: 'steps(14, end)', pseudoElement: '::view-transition-new(root)' }
            );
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
        } catch (error) {
            say(failed);
        }
    }

    document.querySelectorAll('[data-copy-email]').forEach(button => {
        const email = button.dataset.copyEmail;
        button.addEventListener('click', () => copy(email, `Copied ${email}`, `My email is ${email}`));
    });

    window.site = { say, copy, switchTheme, reducedMotion };

    // ---------------- clips ----------------
    // Each clip loads when it comes near the screen and stops when it leaves.
    // The button pauses it for good; with reduced motion nothing starts alone.
    const clips = Array.from(document.querySelectorAll('.clip')).map(box => {
        const video = box.querySelector('video');
        const button = box.querySelector('.clip__btn');
        const name = button.dataset.name;
        const clip = { box, video, wanted: !reducedMotion, visible: false };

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

    // ---------------- year ----------------
    const year = document.getElementById('copyrightYear');
    if (year) year.textContent = `2024-${new Date().getFullYear()}`;
})();
