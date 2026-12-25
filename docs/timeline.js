// Experience and education, and the awards after it.
// The page holds one <li class="stop"> per role or school; everything else is read from those:
// the chart on top (one bar each, and a small pixel me walking through the years), the counts,
// the durations, an icon per stop, and the rail I walk down as you scroll.
// It also paints the small sprites elsewhere on the page: <canvas data-sprite-canvas="name">.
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
        // for a business
        shop: [
            '................',
            '.DDDDDDDDDDDDDD.',
            '.DRRwwRRwwRRwwD.',
            '.DRRwwRRwwRRwwD.',
            'DRRRwwRRwwRRwwwD',
            'DRRRwwRRwwRRwwwD',
            '.DDDDDDDDDDDDDD.',
            '..DhhhhhhhhhhD..',
            '..DhDDDDDhDDDD..',
            '..DhDccwDhDmmD..',
            '..DhDcwcDhDmmD..',
            '..DhDwccDhDymD..',
            '..DhDDDDDhDmmD..',
            '..DhhhhhhhDmmD..',
            '.DDDDDDDDDDDDDD.',
            '................'
        ],
        rocket: [
            '.......DD.......',
            '......DRRD......',
            '.....DRRRRD.....',
            '.....DDDDDD.....',
            '....DwwwwwLD....',
            '....DwwDDwLD....',
            '....DwDcsDLD....',
            '....DwDsbDLD....',
            '....DwwDDwLD....',
            '...DDwwwwwLDD...',
            '..DRDwwwwwLDRD..',
            '.DRRDwwwwLLDRRD.',
            '.DRDDDDDDDDDDRD.',
            '.DD..DoyyoD..DD.',
            '......oyyo......',
            '.......yy.......'
        ],
        // marks on an icon: finished, or still going
        check: [
            '..........',
            '........DD',
            '.......DgD',
            '......DgD.',
            '.DD..DgD..',
            'DgDDDgD...',
            '.DggggD...',
            '..DggD....',
            '...DD.....',
            '..........'
        ],
        going: [
            '..........',
            '..DDDDDD..',
            '.DyyyyyyD.',
            '.DyDDyyyD.',
            '.DyDDDDyD.',
            '.DyDDDDyD.',
            '.DyDDyyyD.',
            '.DyyyyyyD.',
            '..DDDDDD..',
            '..........'
        ],
        lock: [
            '..............',
            '.....DDDD.....',
            '....DLLLLD....',
            '...DLDDDDLD...',
            '...DLD..DLD...',
            '...DLD..DLD...',
            '..DDDDDDDDDD..',
            '..DLLLLLLLLD..',
            '..DLLLDDLLLD..',
            '..DGLLDDLLGD..',
            '..DGGLDDLGGD..',
            '..DGGGGGGGGD..',
            '..DDDDDDDDDD..',
            '..............'
        ],
        lock_open: [
            '.....DDDD.....',
            '....DLLLLD....',
            '...DLDDDDLD...',
            '...DLD..DLD...',
            '...DLD..DDD...',
            '...DLD........',
            '..DDDDDDDDDD..',
            '..DLLLLLLLLD..',
            '..DLLLDDLLLD..',
            '..DGLLDDLLGD..',
            '..DGGLDDLGGD..',
            '..DGGGGGGGGD..',
            '..DDDDDDDDDD..',
            '..............'
        ],
        trophy: [
            '..............',
            '..DDDDDDDDDD..',
            'DDDwyyyyyyoDDD',
            'DyDwyyyyyyoDyD',
            'DyDwyyyyyyoDyD',
            '.DyDwyyyyoDyD.',
            '..DDwyyyyoDD..',
            '....DyyyoD....',
            '.....DyoD.....',
            '......DD......',
            '.....DyoD.....',
            '....DyyyoD....',
            '...DDDDDDDD...',
            '..............'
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

    const { art } = kit;
    const calm = kit.reducedMotion;
    const root = document.documentElement;

    const draw = (canvas, name) => {
        const rows = SPRITES[name];
        if (!rows) return;
        canvas.width = rows[0].length;
        canvas.height = rows.length;
        kit.paint(canvas.getContext('2d'), rows);
    };
    const sprite = (name, className = '') => {
        const canvas = document.createElement('canvas');
        canvas.className = className;
        draw(canvas, name);
        return canvas;
    };
    const make = (tag, className, text = '') => {
        const el = document.createElement(tag);
        if (className) el.className = className;
        if (text) el.textContent = text;
        return el;
    };
    document.querySelectorAll('[data-sprite-canvas]').forEach(canvas => draw(canvas, canvas.dataset.spriteCanvas));

    // ---------------- dates ----------------
    // A date is a count of months: year * 12 + month. Today also has a fraction, for the day.
    const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
    const clock = new Date();
    const thisMonth = clock.getFullYear() * 12 + clock.getMonth();
    const today = thisMonth + (clock.getDate() - 1) / 31;

    function monthOf(text) {
        const found = /([a-z]{3})[a-z]*\.?\s+(\d{4})/i.exec(text || '');
        const month = found ? MONTHS.indexOf(found[1].toLowerCase()) : -1;
        return month < 0 ? null : Number(found[2]) * 12 + month;
    }

    // first and last month both count: May 2024 – Aug 2024 is 4 months
    function lengthLabel(from, to) {
        const months = to - from + 1;
        const years = Math.floor(months / 12);
        const rest = months % 12;
        return [years && `${years} yr${years > 1 ? 's' : ''}`, rest && `${rest} mo${rest > 1 ? 's' : ''}`].filter(Boolean).join(' ');
    }

    // ---------------- the stops ----------------
    const stops = Array.from(list.querySelectorAll('.stop')).map((el, i) => {
        const whenEl = el.querySelector('.stop__when');
        const when = whenEl.firstChild.textContent.trim();
        const [start, end] = when.split(/\s*[-–]\s*/);
        const open = /present/i.test(end || '');
        const from = monthOf(start) ?? thisMonth;
        const to = open ? thisMonth : monthOf(end) ?? from;
        const place = el.querySelector('.stop__place')?.textContent.trim() || '';
        const region = place.split(',').pop().trim();

        const id = `stop-${el.dataset.role || i}`;
        el.id ||= document.getElementById(id) ? `${id}-${i}` : id;
        if (el.dataset.kind === 'work') whenEl.firstChild.after(make('span', '', lengthLabel(from, to)), ' ');

        const node = make('span', 'stop__node px px--s');
        node.setAttribute('aria-hidden', 'true');
        node.append(sprite(el.dataset.sprite), sprite(!open && to <= thisMonth ? 'check' : 'going', 'stop__mark'));
        el.prepend(node);
        return {
            el, node, when, open, from,
            to: open ? today : to + 1,   // a bar runs to the end of its last month
            kind: el.dataset.kind,
            role: el.dataset.role,
            place,
            country: /^[A-Z]{2}$/.test(region) ? 'US' : region,
            title: el.querySelector('h3').textContent,
            label: (el.dataset.chart || '').split('|')
        };
    });
    const shown = () => stops.filter(({ el }) => !el.hidden);

    // ---------------- the chart ----------------
    const chart = (() => {
        const host = document.getElementById('career');
        const sum = document.getElementById('stopSum');
        if (!host || !stops.length) return null;

        const GROUND = 6;        // art pixels under the rows, for the years' ruler
        const SWEEP = 2.3;       // seconds from the first year to today
        const PACE = 210;        // art pixels a second when I walk to a bar
        const first = Math.floor(Math.min(...stops.map(stop => stop.from)) / 12) * 12;
        const last = Math.ceil(Math.max(today, ...stops.map(stop => stop.to))) + 5;
        const share = month => ((month - first) / (last - first)) * 100;

        // the list of links, over the canvas that holds the bars
        const plot = make('div', 'career__plot');
        const canvas = make('canvas', 'career__art');
        canvas.setAttribute('aria-hidden', 'true');
        const rowsEl = make('ol', 'career__rows');
        const years = make('p', 'career__years');
        years.setAttribute('aria-hidden', 'true');
        const rows = stops.map(stop => {
            const [what = '', where = '', brief = ''] = stop.label;
            const link = make('a', 'career__row');
            link.href = `#${stop.el.id}`;
            // the name goes on the side of the bar with more room
            const after = first + last - stop.from - stop.to > 0;
            link.classList.toggle('career__row--after', after);
            link.style.setProperty('--at', `${share(after ? stop.to : stop.from).toFixed(2)}%`);
            const label = make('span', 'career__label');
            const whereEl = make('span', '', where);
            label.append(make('b', '', what || stop.title), ' ', whereEl, ' ', make('small', '', stop.when));
            link.append(label);
            const li = make('li');
            li.append(link);
            rowsEl.append(li);
            return { stop, li, link, label, whereEl, where, brief };
        });
        plot.append(canvas, rowsEl, years);
        host.append(plot);

        const ctx = canvas.getContext('2d');
        const walkers = [0, 1, 2].map(i => sprite(`walk_${i}`));
        const flag = ['PRRRR.', 'PRRRRR', 'PRRRRR', 'PRRRR.', 'P.....'];
        const LIGHT = {
            line: '#333c57', faint: '#d3dbd8', lead: '#a9b8b5', rule: '#566c86', lit: '#00796b', now: '#b13e53', P: '#566c86', R: '#b13e53',
            work: { hi: '#9ad9bd', body: '#5fae93', lo: '#2f6f5e', mark: '#2f6f5e' },
            school: { hi: '#ffe7b3', body: '#ffcd75', lo: '#d98f45', mark: '#eab062' }
        };
        const DARK = {
            line: '#0a1222', faint: '#2a3b5c', lead: '#4a6088', rule: '#94b0c2', lit: '#73eff7', now: '#ff8fa3', P: '#94b0c2', R: '#e0433f',
            work: { hi: '#b9ecd6', body: '#5fae93', lo: '#37806c', mark: '#1f5548' },
            school: { hi: '#ffe7b3', body: '#ffcd75', lo: '#d98f45', mark: '#e0a052' }
        };
        const wide = window.matchMedia('(min-width: 821px)');
        const touch = window.matchMedia('(pointer: coarse)');

        let W = 0;               // art pixels across
        let ROW = 13;            // art pixels per row
        let unit = 2;            // CSS pixels per art pixel
        let view = rows;
        let empty = null;        // the chart before any bar is drawn, and with all of them
        let full = null;
        let phase = 'wait';      // wait, sweep, rest
        let t = 0;
        let me = 0;              // where I stand, in art pixels
        let step = 0;
        let lit = null;

        const px = month => Math.round(((month - first) / (last - first)) * (W - 1));
        const barTop = i => i * ROW + ((ROW - barH()) >> 1);
        const barH = () => (ROW > 16 ? 10 : 9);

        // A bar is a row of blocks, one a month where there is room. What lies after today is only outlined;
        // a role that goes on dissolves to the right. Work has a stud in each block, school has lines like a page.
        function paintBar(g, row, i, C, bright) {
            const { from, to, open, kind } = row.stop;
            const K = C[kind] || C.work;
            const line = bright ? C.lit : C.line;
            const y = barTop(i);
            const h = barH();
            const perMonth = (W - 1) / (last - first);
            const span = [1, 3, 6, 12].find(n => n * perMonth >= 4) || 12;
            const x0 = px(from);
            const x1 = Math.max(x0 + 3, px(to));
            const now = px(today);
            const solid = Math.min(x1, now);

            g.fillStyle = line;
            g.fillRect(x0 + 1, y, x1 - x0 - 1, 1);
            g.fillRect(x0 + 1, y + h - 1, x1 - x0 - 1, 1);
            g.fillRect(x0, y + 1, 1, h - 2);
            if (!open) g.fillRect(x1, y + 1, 1, h - 2);

            g.fillStyle = K.body;
            g.fillRect(x0 + 1, y + 1, solid - x0 - (solid === x1 && !open ? 1 : 0), h - 2);
            g.fillStyle = K.hi;
            g.fillRect(x0 + 1, y + 1, solid - x0 - 1, bright ? 3 : 1);
            g.fillStyle = K.lo;
            g.fillRect(x0 + 1, y + h - 2, solid - x0 - 1, 1);
            for (let m = Math.floor(from / span) * span; m < to; m += span) {
                const a = Math.max(x0, px(m));
                const b = Math.min(solid, px(m + span));
                if (b - a < 2) continue;
                g.fillStyle = K.lo;
                if (m > from) g.fillRect(a, y + 2, 1, h - 3);
                if (b - a < 4) continue;
                g.fillStyle = K.mark;
                if (kind === 'school') {
                    g.fillRect(a + 2, y + 3, b - a - 2, 1);
                    g.fillRect(a + 2, y + 5, b - a - 2, 1);
                } else {
                    g.fillRect(a + ((b - a + 1) >> 1), y + 4, 1, 1);
                }
            }
            // still to come: every other pixel
            g.fillStyle = K.body;
            const end = open ? W : x1;
            for (let x = solid + 1; x < end; x += 1) {
                const keep = open ? 1 - (x - solid) / Math.max(4, end - solid) : 0.5;
                for (let q = 1; q < h - 1; q += 1) if (keep > art.th(x, y + q)) g.fillRect(x, y + q, 1, 1);
            }
            if (open) {
                g.fillStyle = line;
                for (let x = solid + 1; x < end; x += 1) if ((x - solid) % 4 < 2 && x - solid < (end - solid) * 0.8) { g.fillRect(x, y, 1, 1); g.fillRect(x, y + h - 1, 1, 1); }
            }
        }

        function layers() {
            const C = root.classList.contains('darkmode') ? DARK : LIGHT;
            const sheet = () => {
                const c = document.createElement('canvas');
                c.width = canvas.width;
                c.height = canvas.height;
                return [c, c.getContext('2d')];
            };
            const [base, g] = sheet();
            const floor = view.length * ROW;
            const now = px(today);
            // no dots behind the last row's name: it has no background, so that I can walk past it
            const bottom = view[view.length - 1];
            const clear = bottom.link.classList.contains('career__row--after') ? px(bottom.stop.to) : W;
            g.fillStyle = C.faint;
            for (let year = first; year < last; year += 12) {
                const x = px(year);
                if (Math.abs(x - now) < 4) continue;
                for (let y = 1; y < floor - (x > clear ? ROW : 0); y += 3) g.fillRect(x, y, 1, 1);
            }
            g.fillStyle = C.lead;
            view.forEach((row, i) => {
                if (row.link.classList.contains('career__row--after')) return;
                const y = i * ROW + (ROW >> 1);
                for (let x = 1; x < px(row.stop.from) - 2; x += 3) g.fillRect(x, y, 1, 1);   // from the name to its bar
            });
            // the ruler: a tick a year, a short one each quarter
            g.fillStyle = C.rule;
            g.fillRect(0, floor, W, 1);
            for (let m = first; m <= last; m += 3) g.fillRect(px(m), floor + 1, 1, m % 12 ? 1 : 4);
            const [done, d] = sheet();
            d.drawImage(base, 0, 0);
            view.forEach((row, i) => paintBar(d, row, i, C, false));
            empty = base;
            full = done;
        }

        function paint() {
            if (!W) return;
            const C = root.classList.contains('darkmode') ? DARK : LIGHT;
            const floor = view.length * ROW;
            const now = px(today);
            const reach = phase === 'rest' ? W : phase === 'wait' ? 0 : Math.round(me);
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            if (reach < W) ctx.drawImage(empty, 0, 0);
            if (reach > 0) ctx.drawImage(full, 0, 0, reach, canvas.height, 0, 0, reach, canvas.height);

            if (phase === 'rest') {
                ctx.fillStyle = C.now;
                for (let y = 0; y < floor - 16; y += 4) ctx.fillRect(now, y, 1, 2);
                const up = Math.min(1, t / 0.25);   // the flag goes up last
                ctx.fillStyle = C.P;
                ctx.fillRect(now, floor - 16, 1, 16);
                kit.paint(ctx, flag, now, floor - 6 - Math.round(up * 10), C);
                const i = view.indexOf(lit);
                if (i >= 0) {
                    const a = px(lit.stop.from);
                    const b = Math.min(W - 1, Math.max(a + 3, px(lit.stop.to)));
                    ctx.fillStyle = C.lit;
                    for (let y = barTop(i) + barH() + 1; y < floor; y += 2) {
                        ctx.fillRect(a, y, 1, 1);
                        ctx.fillRect(b, y, 1, 1);
                    }
                    ctx.fillRect(a, floor, b - a + 1, 3);
                    paintBar(ctx, lit, i, C, true);
                }
            }
            ctx.drawImage(walkers[step], Math.round(me) - 6, floor - 17);
        }

        // ---- how far I have walked, and what I have passed on the way ----
        const say = (n, one, many) => [String(n), ` ${n === 1 ? one : many}`];
        const visual = make('span');
        visual.setAttribute('aria-hidden', 'true');
        const spoken = make('span', 'vh');
        sum?.append(visual, spoken);
        let told = '';
        function tell(month) {
            if (!sum) return;
            const seen = shown().filter(stop => stop.from <= month);
            const parts = [
                say(seen.length, 'stop', 'stops'),
                say(new Set(seen.map(stop => stop.place).filter(Boolean)).size, 'city', 'cities')
            ];
            const text = parts.map(part => part.join('')).join(', ');
            if (text === told) return;
            told = text;
            visual.replaceChildren(...parts.map(([n, word]) => {
                const item = make('span', '', word);
                item.prepend(make('b', '', n));
                return item;
            }));
        }
        function speak() {
            tell(Infinity);
            if (spoken.textContent !== told) spoken.textContent = told;   // read out only when a filter changed it
        }

        const home = () => px(today) - 8;
        const goal = () => {
            if (!lit || !view.includes(lit)) return home();
            return art.clamp(px((lit.stop.from + Math.min(today, lit.stop.to)) / 2), 6, home());
        };

        // ask for it right after this frame
        const rest = () => queueMicrotask(() => loop.stop());
        const loop = art.loop(host, dt => {
            if (phase === 'wait') {
                rest();
                return;
            }
            t += dt;
            if (phase === 'sweep') {
                const p = Math.min(1, t / SWEEP);
                me = 6 + (home() - 6) * p;
                step = 1 + (Math.floor(t * 11) % 2);
                tell(first + ((me + 8) / (W - 1)) * (last - first));
                if (p === 1) {
                    phase = 'rest';
                    t = 0;
                    speak();
                }
            } else {
                const gap = goal() - me;
                const stride = PACE * dt;
                if (Math.abs(gap) > stride) {
                    me += Math.sign(gap) * stride;
                    step = 1 + (Math.floor(t * 11) % 2);
                } else {
                    me = goal();
                    step = 0;
                    if (t > 0.3) {   // nothing left to move
                        rest();
                    }
                }
            }
            paint();
        }, { fps: 30, onVisible: () => layout() });

        // jump to the finished chart
        function settle() {
            phase = 'rest';
            t = 1;
            me = goal();
            step = 0;
            speak();
            paint();
        }

        function light(stop) {
            const row = rows.find(item => item.stop === stop) || null;
            if (row === lit) return;
            rows.forEach(({ stop: { el } }) => el.classList.toggle('is-lit', !!row && el === row.stop.el));
            lit = row;
            if (phase !== 'rest') return;
            if (calm) {
                me = goal();
                paint();
            } else {
                paint();
                loop.start();
            }
        }

        // ---- sizes ----
        function rowSize() {
            ROW = wide.matches && !touch.matches ? 13 : 20;
            unit = art.crispNear(2, 1);
            view = rows.filter(row => !row.li.hidden);
            host.style.setProperty('--row', `${ROW * unit}px`);
            host.style.setProperty('--ground', `${GROUND * unit}px`);
        }

        function layout() {
            rowSize();
            const room = host.querySelector('.career__plot').clientWidth;
            if (!room) return;
            W = Math.floor(room / unit);
            canvas.width = W;
            canvas.height = view.length * ROW + GROUND;
            canvas.style.width = `${W * unit}px`;
            canvas.style.height = `${canvas.height * unit}px`;

            // on a phone the place gets its short name where the long one has no room
            rows.forEach(row => { row.whereEl.textContent = row.where; });
            const cut = rows.filter(row => row.brief && row.whereEl.offsetTop > 4);
            cut.forEach(row => { row.whereEl.textContent = row.brief; });
            // I stand at the end of the last row, so its name stops before me
            const bottom = view[view.length - 1];
            rows.forEach(row => row.link.classList.toggle('career__row--last', row === bottom));
            host.style.setProperty('--keep', `${(W - home() + 8) * unit}px`);

            // year numbers, as many as fit, and today's in place of one that would touch it
            const now = px(today) * unit;
            const every = Math.ceil(42 / ((W * unit * 12) / (last - first)));
            const marks = [];
            for (let year = first, i = 0; year < last; year += 12, i += 1) {
                const x = px(year) * unit;
                if (i % every || x + 34 > now - 22) continue;
                const mark = make('span', '', String(year / 12));
                mark.style.left = `${x}px`;
                marks.push(mark);
            }
            const mark = make('b', '', 'Today');
            mark.style.left = `${Math.min(now, W * unit - 20)}px`;
            years.replaceChildren(...marks, mark);

            layers();
            if (phase === 'rest') me = goal();
            paint();
        }

        rowSize();
        speak();

        // ---- the chart and the stops point at each other ----
        rows.forEach(({ stop, link }) => {
            link.addEventListener('pointerenter', event => event.pointerType === 'touch' || light(stop));
            link.addEventListener('pointerleave', () => light(null));
            link.addEventListener('focus', () => light(stop));
            link.addEventListener('blur', () => light(null));
            stop.el.addEventListener('pointerenter', event => event.pointerType === 'touch' || light(stop));
            stop.el.addEventListener('pointerleave', () => light(null));
            // the link works by itself; the event also opens the stop and points it out
            link.addEventListener('click', event => {
                if (event.ctrlKey || event.metaKey || event.shiftKey) return;
                document.dispatchEvent(new CustomEvent('timeline:show', { detail: stop.role || stop.el.id }));
            });
        });
        rowsEl.addEventListener('keydown', event => {
            const way = { ArrowDown: 1, ArrowUp: -1 }[event.key];
            const next = way && view[view.findIndex(row => row.link === document.activeElement) + way];
            if (!next) return;
            event.preventDefault();
            next.link.focus();
        });

        // ---- once, when most of it is on screen, the years go by ----
        if (calm || !('IntersectionObserver' in window)) {
            phase = 'rest';
            art.loop(host, () => {}, { onVisible: () => { layout(); settle(); } });
        } else {
            const watcher = new IntersectionObserver(entries => {
                if (!entries[entries.length - 1].isIntersecting || phase !== 'wait') return;
                watcher.disconnect();
                layout();
                phase = 'sweep';
                t = 0;
                loop.start();
            }, { threshold: 0.45 });
            watcher.observe(host);
        }

        let seenWidth = 0;
        if ('ResizeObserver' in window) {
            new ResizeObserver(entries => {
                const now = Math.round(entries[0].contentRect.width);
                if (now === seenWidth || !W) return;
                seenWidth = now;
                layout();
            }).observe(host);
        }
        let night = root.classList.contains('darkmode');
        new MutationObserver(() => {
            if (night === root.classList.contains('darkmode')) return;
            night = !night;
            if (!W) return;
            layers();
            paint();
        }).observe(root, { attributes: true, attributeFilter: ['class'] });

        return {
            filter() {
                rows.forEach(row => { row.li.hidden = row.stop.el.hidden; });
                rowSize();
                if (W) {
                    layout();
                    settle();
                } else {
                    speak();
                }
            }
        };
    })();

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
        if (!moving || calm) return;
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
    const fits = (kind, stop) => kind === 'all' || stop.kind === kind;
    function show(kind) {
        chips.forEach(chip => chip.setAttribute('aria-pressed', String(chip.dataset.kind === kind)));
        stops.forEach(stop => { stop.el.hidden = !fits(kind, stop); });
        chart?.filter();
        last = null;
        place();
    }
    chips.forEach(chip => {
        chip.append(' ', make('small', '', String(stops.filter(stop => fits(chip.dataset.kind, stop)).length)));
        chip.addEventListener('click', () => show(chip.dataset.kind));
    });

    // The chart, the skills and the short version link here: bring the stop into view and point it out
    document.addEventListener('timeline:show', event => {
        const stop = stops.find(({ role, el }) => role === event.detail || el.id === event.detail);
        if (!stop) return;
        event.preventDefault();   // tells the link that it is taken care of
        const { el } = stop;
        if (el.hidden) show('all');
        el.querySelector('details')?.setAttribute('open', '');
        el.classList.remove('rv-wait', 'is-pinged');
        el.scrollIntoView();
        // the keyboard goes along
        el.tabIndex = -1;
        el.focus({ preventScroll: true });
        el.addEventListener('blur', () => el.removeAttribute('tabindex'), { once: true });
        requestAnimationFrame(() => el.classList.add('is-pinged'));
        setTimeout(() => el.classList.remove('is-pinged'), 2600);
    });

    // ---------------- awards ----------------
    // A small ribbon hangs on each card: grey with a lock, then gold with a trophy, once.
    (() => {
        const cards = Array.from(document.querySelectorAll('#awardCards .award'));
        const SIZE = 22;   // the trophy with room for its sparks
        const sparks = [[-1, -0.7], [0, -1], [1, -0.7], [-1, 0.2], [1, 0.2], [-0.6, -0.95], [0.6, -0.95]];
        const icon = (canvas, name, grow = 1, spark = 0) => {
            const g = canvas.getContext('2d');
            const from = sprite(name);
            const size = Math.round(from.width * grow);
            const at = (SIZE - size) >> 1;
            g.clearRect(0, 0, SIZE, SIZE);
            g.imageSmoothingEnabled = false;
            g.drawImage(from, at, at, size, size);
            if (!spark) return;
            sparks.forEach(([x, y], i) => {
                g.fillStyle = kit.PALETTE[i % 2 ? 'o' : 'y'];
                const far = 6 + spark * 5;
                const s = spark < 0.7 ? 2 : 1;
                g.fillRect(Math.round(SIZE / 2 + x * far - s / 2), Math.round(SIZE / 2 + y * far - s / 2), s, s);
            });
        };
        const ribbons = cards.map(card => {
            const ribbon = make('span', 'award__ribbon');
            ribbon.setAttribute('aria-hidden', 'true');
            const canvas = make('canvas');
            canvas.width = canvas.height = SIZE;
            const text = make('span', '', 'Locked');
            ribbon.append(canvas, text);
            card.append(ribbon);
            icon(canvas, 'lock');
            return { card, canvas, text };
        });
        const gold = ({ card, canvas, text }) => {
            card.classList.add('is-unlocked');
            text.textContent = 'Achievement unlocked';
            icon(canvas, 'trophy');
        };
        // [ms, what the icon shows]
        const FRAMES = [
            [0, 'lock_open'], [240, 'trophy', 0.6], [310, 'trophy', 1.25, 0.2], [380, 'trophy', 1.15, 0.45],
            [450, 'trophy', 0.95, 0.7], [520, 'trophy', 1, 0.95], [620, 'trophy', 1]
        ];
        const unlock = ribbon => {
            FRAMES.forEach(([ms, name, grow, spark], i) => setTimeout(() => {
                if (i === 1) {
                    gold(ribbon);
                    ribbon.card.classList.add('is-unlocking');
                }
                icon(ribbon.canvas, name, grow, spark);
            }, ms));
            setTimeout(() => ribbon.card.classList.remove('is-unlocking'), 1500);
        };
        if (calm || !('IntersectionObserver' in window)) {
            ribbons.forEach(gold);
            return;
        }
        const watcher = new IntersectionObserver(entries => {
            entries.filter(entry => entry.isIntersecting).forEach((entry, i) => {
                watcher.unobserve(entry.target);
                const ribbon = ribbons.find(({ card }) => card === entry.target);
                setTimeout(() => unlock(ribbon), 500 + i * 420);
            });
        }, { threshold: 0.7 });
        cards.forEach(card => watcher.observe(card));
    })();
})();
