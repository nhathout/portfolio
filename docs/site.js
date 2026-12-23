// Shared by index.html and beyond.html: theme switch, small-screen menu,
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
    themeButton?.addEventListener('click', () => {
        const dark = !root.classList.contains('darkmode');
        applyTheme(dark);
        try {
            if (dark) localStorage.setItem('darkmode', 'active');
            else localStorage.removeItem('darkmode');
        } catch (error) {}
    });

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

    // ---------------- copy email ----------------
    document.querySelectorAll('[data-copy-email]').forEach(button => {
        const original = button.textContent;
        let timer = 0;
        button.addEventListener('click', async () => {
            try {
                await navigator.clipboard.writeText(button.dataset.copyEmail);
                button.textContent = 'Copied';
            } catch (error) {
                button.textContent = 'Copy failed';
            }
            clearTimeout(timer);
            timer = setTimeout(() => { button.textContent = original; }, 2000);
        });
    });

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
