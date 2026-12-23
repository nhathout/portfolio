// beyond.html, apart from the bigger pieces that have their own files: theme, menu,
// the flag-emoji fallback for Windows, and the Boston clock under the TV.
(() => {
    const root = document.documentElement;

    // ---------------- theme: same storage key as the first page, dark unless light was picked ----------------
    const themeColor = document.querySelector('meta[name="theme-color"]');
    const themeButton = document.querySelector('[data-theme-toggle]');
    function applyTheme(light) {
        root.classList.toggle('light', light);
        root.classList.toggle('darkmode', !light);
        themeColor.setAttribute('content', light ? '#eceeed' : '#121517');
        themeButton.setAttribute('aria-label', light ? 'Switch to dark theme' : 'Switch to light theme');
        themeButton.title = themeButton.getAttribute('aria-label');
    }
    applyTheme(root.classList.contains('light'));
    themeButton.addEventListener('click', () => {
        const light = !root.classList.contains('light');
        applyTheme(light);
        try { localStorage.setItem('graph-theme', light ? 'light' : 'dark'); } catch (error) {}
    });

    // ---------------- header and menu ----------------
    const menuButton = document.getElementById('menuButton');
    const menu = document.getElementById('siteNav');
    function setMenu(open) {
        menu.classList.toggle('is-open', open);
        menuButton.setAttribute('aria-expanded', String(open));
    }
    menuButton.addEventListener('click', () => setMenu(!menu.classList.contains('is-open')));
    menu.addEventListener('click', event => { if (event.target.closest('a')) setMenu(false); });
    document.addEventListener('click', event => { if (!event.target.closest('#siteHeader')) setMenu(false); });
    document.addEventListener('keydown', event => {
        if (event.key !== 'Escape' || !menu.classList.contains('is-open')) return;
        setMenu(false);
        menuButton.focus();
    });

    document.getElementById('copyrightYear').textContent = `2024-${new Date().getFullYear()}`;

    // Windows ships no flag glyphs, so 🇺🇸 renders as "US". Detection adapted from
    // country-flag-emoji-polyfill (MIT); the font is Twemoji Country Flags (graphics
    // CC-BY 4.0, Twitter, Inc. and contributors), limited to flags by unicode-range.
    function canRenderEmoji(emoji) {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 1;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return true;
        ctx.textBaseline = 'top';
        ctx.font = '100px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
        ctx.scale(0.01, 0.01);
        const sample = color => {
            ctx.clearRect(0, 0, 100, 100);
            ctx.fillStyle = color;
            ctx.fillText(emoji, 0, 0);
            return ctx.getImageData(0, 0, 1, 1).data.join(',');
        };
        const onWhite = sample('#fff');
        const onBlack = sample('#000');
        // a color glyph ignores fillStyle; a monochrome fallback does not
        return onWhite === onBlack && !onBlack.startsWith('0,0,0,');
    }

    try {
        if (canRenderEmoji('\u{1F60A}') && !canRenderEmoji('\u{1F1FA}\u{1F1F8}')) {
            const style = document.createElement('style');
            style.textContent = `@font-face {
                font-family: "Twemoji Country Flags";
                unicode-range: U+1F1E6-1F1FF;
                src: url("assets/fonts/TwemojiCountryFlags.woff2") format("woff2");
                font-display: swap;
            }`;
            document.head.appendChild(style);
            document.documentElement.classList.add('flag-fallback');
        }
    } catch (error) {}

    const clock = document.querySelector('[data-boston-clock]');
    if (clock) {
        const format = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });
        const render = () => {
            const now = new Date();
            clock.textContent = format.format(now);
            clock.dateTime = now.toISOString();
        };
        render();
        setInterval(render, 30000);
    }
})();
