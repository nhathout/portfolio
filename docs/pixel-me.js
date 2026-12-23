// PixelMe on the second page: my original PixelMe redrawn at 52px. The shades catch a glint now
// and then; hover (or tap) and I throw up a peace sign while they shine. The static copies
// (assets/opt/PixelMe.webp and friends) are this same sprite exported.
(() => {
    const kit = window.PixelKit;
    if (!kit?.art) return;
    const { u32Map, bitmap, clamp, crispNear, loop } = kit.art;
    const { reducedMotion } = kit;
    const img = document.querySelector('.pixel-me');
    if (!img) return;
    const S = 52;
    const PAL = {
        '.': '#9df4fe',
        x: '#100c09', h: '#1d1813', H: '#2c251e', L: '#41362b', Y: '#5e4c3b',
        k: '#000000', w: '#f3f0e3', g: '#d3e3b8',
        s: '#c08050', m: '#a5683f', S: '#86502f', n: '#ec9a5e', d: '#5e3a26',
        r: '#ad4943', i: '#5a3420', p: '#120a08'
    };
    const FACE = [
        '....................................................',
        '............................HYL.....................',
        '.........................HHhHHY.....................',
        '........................HLYHHHHxhHLH................',
        '.....................HYHHhHYhHxxhHhL................',
        '.................HLYxHhLhHHhHLHhhhHHHLh.............',
        '.................HhLxHHhxxxhxhHhHLhhhxHhHL..........',
        '................HHhhHHLxhxxxhhxhxHhLhhxhhHh.........',
        '...............HhLHxhhHhHLxhLhxxhxhxHHHLhh..........',
        '...............hHHHxhhhhxhhxxHxxhLxxhhhHxxx..hH.....',
        '............HLHxxhxhLxxxxxxxhhxxxhxxxxhxxhLYxHHH....',
        '...........xHhLxhHLhxhxxhLxxxxxhxxxxhLHxxHhHxhHh....',
        '...........xhhHxhxHxhhLhhxhxxxhhLxxxHhLxxxhHxxH.....',
        '...........HYHxxxxxxxhxHhhxxhLxxhxhHhhHhHLxxxhHL....',
        '..........HHHYxxHxxHLHxhhhhxxhhxxxHHHhxhhHxxHHHHh...',
        '..........hhhHxHHLxhhLxxxhHhxhxhhxhHhxhHhxxHHYhYH...',
        '.........HHLhYHhhHxhhhxxxxxHxxxhhLxxxxHHHhHhhhHHLH..',
        '.........HLYHhLHhhxxhxhhxhhxxxxhxhhhxxhHxHLHhxhhHH..',
        '.........HhLHHhHLxhHLhhHhhHhxHLHxhHLhhhxxhhHhHhhH...',
        '.........xHHHHhhHLhhHLxhhxhHxxhhxhxhhhHhxhhxHHHx....',
        '..........xhHYHhHHSShhxSSShxSShhSSxhhxhHxhhxhHHHLH..',
        '...........HhhLhhxSShHSSSSLhSShYSSxxhhhxxhHLxxhhHL..',
        '...........xhHhxxhLxhxSSSxxhhLHhLxxxhHLxxhxhxxhhHh..',
        '............xxxxhxhhxhSSxhxhxhhhhxxxhxhxxxhxxxxhx...',
        '..............kkkxhxxHSSkkkkkkkkkkkkshxhLHxhHh......',
        '..............kkkkkxHHSkkkkkkkkkkkkkssxhhLxhxH......',
        '..............kkwwkkhhkkkkwwkkkkkkkkssmmxHHHxx......',
        '..............kkwwkkxhkkkkwwkkkkkkkkksmmmhHLHx......',
        '..............kkkkkkkknnkkkkkkkkkkmmkkmmmhhhHx......',
        '...............kkkkkknnnnkkkkkkkkkmmkkmmmmhhh.......',
        '...............kkkkkknnnnkkkkkkkkssskkmmmwHLx.......',
        '.................kkknnnnnnnkkkkssssskkmmwwHY........',
        '..................mmnnnnssnnsssssssskkmmSShH........',
        '..................mmnnnnssnnssssssskkkmmmSxh........',
        '..................mmkkkkkkkkssssssskkksmmm..........',
        '..................mkmkkkkkkkksssskkkkkssmm..........',
        '..................kmmmSSSSmkksssskkkkkssHHw.........',
        '...................kmmSSSSmmkksskkkkksssHwww........',
        '...................kkkrrrrsskkkkkkkkksswwwwmhhh.....',
        '....................kkkrrrsskkkkkkkssswwwmmhhhhh....',
        '....................kkkkkksskkkkkkkssdggmmmhhhhh....',
        '....................kkkkkksskkkkkssdddggmhhhhhhhh...',
        '....................kkkkkkkkkkkkkssdddwwhhhhhhhhh...',
        '.....................kkkkkkkkkkksdddddwhhhhhhhhhhhh.',
        '.....................kkkkkkkkkkddddwgghhhhhhhhkkkkhh',
        '.......................kkkkkkdddddwwghhhhhhhhkkkkkkh',
        '..........................ssddddHHwwhhhhhhhhkkhhhhhk',
        '..........................ssdddHHHwhhhhhhhhhkkhhhhkk',
        '..........................ssddHHHdhhhkkkkkhhhhhkkkkk',
        '..........................sdddHHdhhkkkkkkkhhhhkkkkkk',
        '..........................dddwgghhhkkkkkkhhhhkkkkkkk',
        '..........................ddwwgghhkkkkkkhhhhkkkkkkkk'
    ];
    // where the shades are, so a glint only crosses the lenses
    const LENS = [
        'kkk.......kkkkkkkkkkkk.',
        'kkkkk....kkkkkkkkkkkkk.',
        'kkwwkk..kkkkwwkkkkkkkk.',
        'kkwwkk..kkkkwwkkkkkkkkk',
        'kkkkkkkk..kkkkkkkkkk...',
        '.kkkkkk....kkkkkkkkk...',
        '.kkkkkk....kkkkkkkk....',
        '...kkk.......kkkk......'
    ];
    const LENS_AT = { x: 14, y: 24 };
    const PEACE = [
        '.SS.......SS.',
        'SnsS.....SnsS',
        'SnsS.....SnsS',
        '.SnsS...SnsS.',
        '.SnsS...SnsS.',
        '.SnssS.SnssS.',
        '..SnsS.SnsS..',
        '..SnssSnssS..',
        '...SnsSnsS...',
        '..SSmssssSS..',
        '.SmmSmmmSmmS.',
        '.SmmmmmmmmmsS',
        'SsmmmmmmmssS.',
        'SssssmmsssssS',
        '.SsssssssssS.',
        '.SsssssssssS.',
        '..SsssssssS..',
        '..kkkkkkkkk..',
        '.kkkkkkkkkkk.',
        '.kkddkkkkkkk.',
        '.kkkkkkkkkkk.',
        '.kkkkkkkkkkk.'
    ];

    const canvas = document.createElement('canvas');
    canvas.width = S;
    canvas.height = S;
    canvas.className = img.className;
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', img.alt || 'Pixel-art portrait of Noah');
    const ctx = canvas.getContext('2d');
    const pal = u32Map(PAL);
    const face = bitmap(S, S);
    face.buf.fill(pal['.']);   // '.' is the sky here, not transparency
    kit.art.stamp(face, FACE, 0, 0, pal);
    const faceCanvas = face.done();
    const hand = bitmap(PEACE[0].length, PEACE.length);
    kit.art.stamp(hand, PEACE, 0, 0, pal);
    const handCanvas = hand.done();
    const lens = [];
    LENS.forEach((row, y) => [...row].forEach((k, x) => k === 'k' && lens.push([LENS_AT.x + x, LENS_AT.y + y])));

    const state = { hand: 0, target: 0, glint: -1, nextGlint: 2.5, sparkle: 0 };
    // ease out with a little overshoot, so the hand pops up
    const pop = p => 1 + 2.2 * (p - 1) ** 3 + 1.2 * (p - 1) ** 2;

    function draw() {
        ctx.drawImage(faceCanvas, 0, 0);
        if (state.hand > 0.01) ctx.drawImage(handCanvas, 2, S - PEACE.length + Math.round((1 - pop(state.hand)) * (PEACE.length + 2)));
        if (state.glint >= 0) {
            const g = -6 + state.glint * 36;
            ctx.fillStyle = 'rgba(190, 236, 255, 0.6)';
            lens.forEach(([x, y]) => {
                const d = x - LENS_AT.x + (y - LENS_AT.y) * 0.6 - g;
                if (d >= 0 && d < 2) ctx.fillRect(x, y, 1, 1);
            });
        }
        if (state.sparkle > 0) {
            // a four-point twinkle on the right lens
            ctx.fillStyle = '#ffffff';
            const big = state.sparkle > 0.25;
            ctx.fillRect(33, 25, 1, 1);
            ctx.fillRect(32, 25, big ? 3 : 1, 1);
            ctx.fillRect(33, big ? 23 : 24, 1, big ? 5 : 3);
        }
    }

    function step(dt) {
        const speed = state.target > state.hand ? 4.5 : 6;
        state.hand = clamp(state.hand + Math.sign(state.target - state.hand) * dt * speed, 0, 1);
        state.sparkle = Math.max(0, state.sparkle - dt);
        if (state.glint >= 0) {
            state.glint += dt * 1.4;
            if (state.glint > 1) state.glint = -1;
        } else if ((state.nextGlint -= dt) <= 0) {
            state.glint = 0;
            state.nextGlint = 4 + Math.random() * 4;
        }
        draw();
    }

    img.replaceWith(canvas);
    const size = () => {
        const target = window.matchMedia('(max-width: 859px)').matches ? 104 : 156;
        const css = crispNear(target, S);
        canvas.style.width = `${css}px`;
        canvas.style.height = `${css}px`;
    };
    size();
    window.addEventListener('resize', size);
    loop(canvas, step, { fps: 30 });
    draw();

    let tapTimer = 0;
    const peace = on => {
        state.target = on ? 1 : 0;
        if (on) {
            state.glint = 0;
            state.sparkle = 0.6;
        }
        if (reducedMotion) {
            state.hand = state.target;
            state.glint = -1;
            draw();
        }
    };
    canvas.addEventListener('pointerenter', event => {
        if (event.pointerType === 'mouse') peace(true);
    });
    canvas.addEventListener('pointerleave', event => {
        if (event.pointerType === 'mouse') peace(false);
    });
    canvas.addEventListener('click', () => {
        peace(true);
        clearTimeout(tapTimer);
        tapTimer = setTimeout(() => peace(canvas.matches(':hover')), 1800);
    });
})();
