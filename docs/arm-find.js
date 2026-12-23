// Search for index.html (Ctrl K, or the magnifier). The list is read from the page itself the
// first time it opens, so new projects, jobs and skills show up without touching this file.
(() => {
    const { $, $$, element, reveal } = window.ArmSite;
    const finder = $('#finder');
    const input = $('#finderInput');
    const results = $('#finderList');
    const none = $('#finderNone');
    if (!finder?.showModal) return $$('[data-finder]').forEach(button => button.remove());

    const text = node => (node?.textContent || '').replace(/\s+/g, ' ').trim();
    const goTo = hash => () => {
        reveal(hash);       // unfolds the list of projects where needed
        const target = $(hash);
        target.scrollIntoView();
        if (!target.hasAttribute('tabindex')) target.tabIndex = -1;
        target.focus({ preventScroll: true });
        try { history.pushState(null, '', hash); } catch (error) {}
    };
    const press = selector => () => $(selector).click();

    let entries = null;
    function collect() {
        const list = [];
        const add = (kind, title, more, run, words = '') => list.push({ kind, title, more, run, words: `${title} ${more} ${words} ${kind}`.toLowerCase() });
        $$('.step').forEach(step => add('Project', step.dataset.title, text($('.step__what', step)), goTo(`#${step.id}`), text($('.step__more', step)) + text($('.stack', step))));
        add('Project', 'BROS2', 'A visual builder for ROS 2.', goTo('#featured-bros2'), 'what I am building now');
        $$('.row:not([data-step-of])').forEach(row => add('Project', text($('h3', row)), text($('.row__what', row)), goTo(`#${row.id}`), text($('.row__more', row))));
        $$('.role').forEach(role => add('Job', text($('h3', role)), text($('.role__org', role)), goTo(`#${role.id}`), text($('ul', role))));
        $$('#education .entry').forEach(entry => add('Education', text($('h3', entry)), text($('.role__org', entry)), goTo('#education')));
        $$('#awards .entry').forEach(entry => add('Award', text($('h3', entry)), text($('p', entry)), goTo('#awards')));
        const places = new Map();
        $$('.box').forEach((box, i) => {
            const name = text($('h3', box));
            if (!places.has(name)) places.set(name, add('Place', name, text($('p', box)), () => {
                goTo('#places')();
                window.ArmSite.belt.show(i);
            }, text($('.box__note', box))));
        });
        $$('.like').forEach(like => add('Hobby', text($('h3', like)), text($('.like__more p', like)), () => {
            goTo('#likes')();
            $('.like__pick', like)?.click();
        }));
        $$('.cap').forEach(cap => add('Skill', text(cap), cap.parentElement.dataset.about || '', () => {
            goTo('#skills')();
            window.ArmSite.showSkill(cap);
        }));
        [['Experience', '#experience'], ['Education', '#education'], ['Awards', '#awards'], ['Skills', '#skills'], ['All projects', '#more-projects'], ['About', '#about'], ['Contact', '#contact']]
            .forEach(([title, hash]) => add('Section', title, '', goTo(hash)));
        add('Do', 'Download my resume', 'PDF', press('.top [data-resume]'), 'cv');
        add('Do', 'Copy my email address', 'nhathout@bu.edu', press('[data-copy-email]'), 'contact');
        add('Do', 'Play the course game', 'Atari [Course]out', () => { location.href = 'beyond.html#mini-game'; }, 'arcade breakout');
        add('Do', 'Switch between light and dark', '', press('[data-theme-toggle]'), 'theme mode');
        add('Do', 'Open my GitHub', 'nhathout', press('.hero__keys a[href*="github"]'));
        add('Do', 'Open my LinkedIn', 'noah-hathout', press('.hero__keys a[href*="linkedin"]'));
        return list;
    }

    const START = ['Pollux', 'TrashformerPro', 'BROS2', 'AI Engineer Intern, M.S. thesis', 'Lead Software Engineer, part-time', 'Skills', 'Download my resume', 'Copy my email address'];
    let shown = [];
    let at = 0;
    function find() {
        const query = input.value.toLowerCase().trim();
        const words = query.split(/\s+/).filter(Boolean);
        if (!words.length) return START.map(title => entries.find(entry => entry.title === title)).filter(Boolean);
        const score = entry => {
            const title = entry.title.toLowerCase();
            if (title === query) return 0;
            if (title.startsWith(query)) return 1;
            if (title.split(/[^\w+#]+/).some(part => part.startsWith(words[0]))) return 2;
            return title.includes(words[0]) ? 3 : 4;
        };
        return entries.filter(entry => words.every(word => entry.words.includes(word)))
            .map((entry, i) => ({ entry, rank: score(entry) * 1000 + i }))
            .sort((a, b) => a.rank - b.rank).slice(0, 9).map(item => item.entry);
    }
    function mark(i) {
        at = i;
        Array.from(results.children).forEach((row, n) => row.setAttribute('aria-selected', String(n === at)));
        const row = results.children[at];
        input.setAttribute('aria-activedescendant', row ? row.id : '');
        row?.scrollIntoView({ block: 'nearest' });
    }
    function list() {
        shown = find();
        results.replaceChildren(...shown.map((entry, i) => {
            const row = element('li');
            row.id = `found-${i}`;
            row.setAttribute('role', 'option');
            const copy = element('span', 'finder__copy');
            copy.append(element('b', '', entry.title));
            if (entry.more) copy.append(element('span', '', entry.more));
            row.append(copy, element('span', 'finder__kind', entry.kind));
            row.addEventListener('click', () => choose(i));
            row.addEventListener('pointermove', () => { if (at !== i) mark(i); });
            return row;
        }));
        none.hidden = shown.length > 0;
        mark(0);
    }
    function choose(i) {
        const entry = shown[i];
        if (!entry) return;
        finder.close();
        entry.run();
    }
    function open() {
        if (finder.open || $('#viewer').open) return;
        entries = entries || collect();
        input.value = '';
        list();
        finder.showModal();
        input.focus();
    }
    $$('[data-finder]').forEach(button => button.addEventListener('click', open));
    $('#finderClose').addEventListener('click', () => finder.close());
    finder.addEventListener('click', event => { if (event.target === finder) finder.close(); });
    input.addEventListener('input', list);
    input.addEventListener('keydown', event => {
        const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
        if (step && shown.length) {
            event.preventDefault();
            mark((at + step + shown.length) % shown.length);
        } else if (event.key === 'Enter' && !event.isComposing) {
            event.preventDefault();
            choose(at);
        }
    });
    document.addEventListener('keydown', event => {
        const typing = event.target.closest?.('input, textarea, select');
        const wanted = (event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === 'k' || event.key === '/' && !typing && !event.ctrlKey && !event.metaKey;
        if (!wanted) return;
        event.preventDefault();
        if (finder.open) finder.close();
        else open();
    });
    if (/Mac|iPhone|iPad/.test(navigator.platform)) $$('.key--find kbd').forEach(key => { key.textContent = '⌘ K'; });
})();
