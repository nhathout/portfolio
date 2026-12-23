// The timeline: a pixel icon for each stop, a rail that fills as you scroll,
// and a small pixel me who walks down it.
(() => {
    const kit = window.PixelKit;
    const list = document.getElementById('timeline');
    if (!kit || !list) return;
    const SPRITES = {
        cobot: [
            '................',
            '................',
            '......DDDDDDD...',
            '.....DsbDwwwLD..',
            '.....DbbDLLLLDD.',
            '....DwDDDDDDsbD.',
            '....DwLD....DbbD',
            '...DwLD......DD.',
            '...DwLD.....DLLD',
            '..DwLD......DGGD',
            '..DDsbD.....DkkD',
            '.DsbbbbD.....DD.',
            '.DbbbbbD........',
            'DLLLLLLLD.......',
            'DGGGGGGGD.......',
            'DDDDDDDDD.......'
        ],
        vision: [
            '................',
            '................',
            '..DDDDDDDDDDDD..',
            '.DGGGGGGGGGGGGD.',
            '.DGDDDGGGGDDDGD.',
            '.DDkcsDGGDkcsDD.',
            '.DDksbDGGDksbDD.',
            '.DGDDDGRGGDDDGD.',
            '.DGGGGGGGGGGGGD.',
            '..DDDDDDDDDDDD..',
            '.......DD.......',
            '.......DD.......',
            '......DLLD......',
            '....DDLLLLDD....',
            '...DGGGGGGGGD...',
            '...DDDDDDDDDD...'
        ],
        chip: [
            '................',
            '...y.y.y.y.y....',
            '..DDDDDDDDDDD...',
            '.yDqqqqqqqqqDy..',
            '..DqkkkkkkkqD...',
            '.yDqkDDDDDkqDy..',
            '..DqkDcccDkqD...',
            '.yDqkDcwcDkqDy..',
            '..DqkDcccDkqD...',
            '.yDqkDDDDDkqDy..',
            '..DqkkkkkkkqD...',
            '.yDqqqqqqqgqDy..',
            '..DDDDDDDDDDD...',
            '...y.y.y.y.y....',
            '................',
            '................'
        ],
        gear: [
            '....D...DDD.....',
            '...DLD.DLLLD....',
            '..DLLLDLLLD.DD..',
            '..DLLLLLLLLDGGD.',
            '.D.DLLLLLLLGGGGD',
            'DLDLLLGGGGGGGGD.',
            'DLLLLGRRRRGGGD..',
            'DLLLLGRRRRGGGGD.',
            '.DLLLGRRRRGGGGGD',
            '..DLLGRRRRGGGGGD',
            '.DLLLGGGGGGGGDGD',
            'DLLLGGGGGGGGD.D.',
            '.DLGDGGGGGGGGD..',
            '..DD.DGGGDGGGD..',
            '....DGGGD.DGD...',
            '.....DDD...D....'
        ],
        mortarboard: [
            '................',
            '................',
            '.......DD.......',
            '.....DDkkDD.....',
            '...DDkkkkkkDD...',
            '.DDkkkkkkkkkkDD.',
            'DkkkkkkkykkkkkkD',
            '.DDkkkkkkyykkDD.',
            '...DDkkkkkkyDD..',
            '....DDDkkDDDyD..',
            '....DrrrrrrDyD..',
            '....DrrrrrrDyyD.',
            '....DrrrrrrD.D..',
            '....DDrrrrDD....',
            '......DDDD......',
            '................'
        ],
        diploma: [
            '................',
            '................',
            '................',
            '..DDDDDDDDDDDD..',
            '.DhwwwwwwwwwwhD.',
            'DhDwwwwwwwwwwDhD',
            'DhDwLLLLLLLLwDhD',
            'DhDwwwwwwwwwwDhD',
            'DhDwLLLLLRRwwDhD',
            'DhDwwwwwwRyRwDhD',
            'DhDwLLLLwRRwwDhD',
            '.DhwwwwwwRwRwhD.',
            '..DDDDDDDRDRDD..',
            '.........R.R....',
            '................',
            '................'
        ],
        chalkboard: [
            '................',
            '.MMMMMMMMMMMMMM.',
            '.MmmmmmmmmmmmmM.',
            '.MmqqqqqqqqqqmM.',
            '.MmqwwqqqwqqqmM.',
            '.MmqqqwqwqwqqmM.',
            '.MmqqwqqqqqwqmM.',
            '.MmqwwwqqwwwqmM.',
            '.MmqqqqqqqqqqmM.',
            '.MmmmmmmmmmmmmM.',
            '.MMMMMwwMyMMMMM.',
            '..MM........MM..',
            '..MM........MM..',
            '.MM..........MM.',
            '.M............M.',
            '................'
        ],
        megaphone: [
            '................',
            '..........DD....',
            '........DDsD..y.',
            '......DDssbD...y',
            '....DDsssbbD.y..',
            '.DDDDssssbbD..y.',
            '.DwwDssssbbD.y.y',
            '.DwwDssssbbD..y.',
            '.DDDDssssbbD.y..',
            '....DDsssbbD...y',
            '...DDDDDssbD..y.',
            '...DGGD.DDsD....',
            '...DGGD...DD....',
            '...DGGD.........',
            '....DD..........',
            '................'
        ],
        bag: [
            '................',
            '.....DDDDDD.....',
            '....DD....DD....',
            '....D......D....',
            '..DDDDDDDDDDDD..',
            '..DyyyyyyyyyyD..',
            '..DyyRRyyRRyyD..',
            '..DyRRRRRRRRyD..',
            '..DyRRRRRRwRyD..',
            '..DyRRRRRRRRyD..',
            '..DyyRRRRRRyyD..',
            '..DyyyRRRRyyyD..',
            '..DyyyyRRyyyyD..',
            '..DzzzzzzzzzzD..',
            '..DDDDDDDDDDDD..',
            '................'
        ],
        school: [
            '.......DRR......',
            '.......DRRR.....',
            '.......D........',
            '......DDD.......',
            '.....DpppD......',
            '....DpppppD.....',
            '...DpppypppD....',
            '..DDDDDDDDDDD...',
            '..DhhhhhhhhhD...',
            '..DhcchhhcchD...',
            '..DhcchhhcchD...',
            '..DhhhhhhhhhD...',
            '..DhhhDDDhhhD...',
            '..DhhhDMDhhhD...',
            '.DDDDDDDDDDDDD..',
            '................'
        ],
        globe: [
            '................',
            '.....DDDDDD.....',
            '...DDsssggsDD...',
            '..DssggggggssD..',
            '..DsggggggsssD..',
            '.DssgggggsssssD.',
            '.DsssgggsssggsD.',
            '.DssssgssssgggD.',
            '.DsssssssssgggD.',
            '.DbsssgggsssggD.',
            '.DbbssggggssssD.',
            '..DbbsggggsssD..',
            '..DbbbsggsssbD..',
            '...DDbbsssbDD...',
            '.....DDDDDD.....',
            '................'
        ],
        walk_0: [
            '...kkkkkk...',
            '..kkMkkkMkk.',
            '.kkkkkkkkkkk',
            '.kMkkkkkMkkk',
            '.kkzzzzzzkk.',
            '..kzzzzzzk..',
            '..kkkkkkkk..',
            '..kwkkkwkk..',
            '..zzzzozzz..',
            '..zkkkkkkz..',
            '...kkkkkk...',
            '..DDDwwDDD..',
            '.zDDDwwDDDz.',
            '...DDwwDD...',
            '...nnnnnn...',
            '...nn..nn...',
            '...kk..kk...'
        ],
        walk_1: [
            '...kkkkkk...',
            '..kkMkkkMkk.',
            '.kkkkkkkkkkk',
            '.kMkkkkkMkkk',
            '.kkzzzzzzkk.',
            '..kzzzzzzk..',
            '..kkkkkkkk..',
            '..kwkkkwkk..',
            '..zzzzozzz..',
            '..zkkkkkkz..',
            '...kkkkkk...',
            '..DDDwwDDD..',
            '.zDDDwwDDD..',
            '...DDwwDDDz.',
            '...nnnnnn...',
            '...nn..nn...',
            '...kk...kk..'
        ],
        walk_2: [
            '...kkkkkk...',
            '..kkMkkkMkk.',
            '.kkkkkkkkkkk',
            '.kMkkkkkMkkk',
            '.kkzzzzzzkk.',
            '..kzzzzzzk..',
            '..kkkkkkkk..',
            '..kwkkkwkk..',
            '..zzzzozzz..',
            '..zkkkkkkz..',
            '...kkkkkk...',
            '..DDDwwDDD..',
            '..DDDwwDDDz.',
            '.zDDDwwDD...',
            '...nnnnnn...',
            '...nn..nn...',
            '..kk...kk...'
        ]
    };

    const draw = (canvas, name) => {
        const rows = SPRITES[name];
        canvas.width = rows[0].length;
        canvas.height = rows.length;
        kit.paint(canvas.getContext('2d'), rows);
    };
    document.querySelectorAll('[data-sprite-canvas]').forEach(canvas => draw(canvas, canvas.dataset.spriteCanvas));

    const stops = Array.from(list.querySelectorAll('.stop')).map(el => {
        const node = document.createElement('span');
        node.className = 'stop__node px px--s';
        node.setAttribute('aria-hidden', 'true');
        const icon = document.createElement('canvas');
        draw(icon, el.dataset.sprite);
        node.append(icon);
        el.prepend(node);
        return { el, node };
    });

    // ---------------- rail and walker ----------------
    const rail = document.createElement('li');
    rail.className = 'tl__rail';
    rail.setAttribute('role', 'presentation');
    rail.setAttribute('aria-hidden', 'true');
    const fill = document.createElement('span');
    fill.className = 'tl__fill';
    const me = document.createElement('canvas');
    me.className = 'tl__me';
    draw(me, 'walk_0');
    rail.append(fill, me);
    list.prepend(rail);   // first, so the icons paint over it

    let last = null;
    let frame = 0;
    let lastStep = 0;
    let idle = 0;
    function place() {
        const box = rail.getBoundingClientRect();
        const y = Math.round(Math.max(0, Math.min(box.height, innerHeight * 0.52 - box.top)));
        if (y === last) return;
        fill.style.setProperty('--fill', `${y}px`);
        me.style.transform = `translateY(${Math.max(0, y - me.offsetHeight)}px)`;
        stops.forEach(({ el, node }) => {
            const top = el.offsetTop + node.offsetTop - rail.offsetTop;
            el.classList.toggle('is-passed', y > top + 8);
        });
        const moving = last !== null && y > 0 && y < box.height;
        last = y;
        if (!moving || kit.reducedMotion) return;
        const now = performance.now();
        if (now - lastStep > 120) {
            lastStep = now;
            frame = frame === 1 ? 2 : 1;
            draw(me, `walk_${frame}`);
        }
        clearTimeout(idle);
        idle = setTimeout(() => draw(me, 'walk_0'), 180);
    }
    let queued = false;
    const queue = () => {
        if (queued) return;
        queued = true;
        requestAnimationFrame(() => {
            queued = false;
            place();
        });
    };
    addEventListener('scroll', queue, { passive: true });
    addEventListener('resize', () => { last = null; queue(); });
    if ('ResizeObserver' in window) new ResizeObserver(() => { last = null; queue(); }).observe(list);
    place();

    // ---------------- work / school ----------------
    const chips = Array.from(document.querySelectorAll('#stopFilter .chip'));
    function show(kind) {
        chips.forEach(chip => chip.setAttribute('aria-pressed', String(chip.dataset.kind === kind)));
        stops.forEach(({ el }) => { el.hidden = kind !== 'all' && el.dataset.kind !== kind; });
        last = null;
        place();
    }
    chips.forEach(chip => chip.addEventListener('click', () => show(chip.dataset.kind)));

    // Skills links here: bring the stop into view and point it out
    document.addEventListener('timeline:show', event => {
        const el = list.querySelector(`[data-role="${event.detail}"]`);
        if (!el) return;
        if (el.hidden) show('all');
        el.querySelector('details')?.setAttribute('open', '');
        el.classList.remove('rv-wait', 'is-pinged');
        el.scrollIntoView();
        requestAnimationFrame(() => el.classList.add('is-pinged'));
        setTimeout(() => el.classList.remove('is-pinged'), 2600);
    });
})();
