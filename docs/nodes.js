// The block diagram beside BROS2: drag the blocks, press one to switch it off.
// Messages run along the wires for as long as everything before them is on.
(() => {
    const board = document.querySelector('[data-board]');
    const kit = window.PixelKit;
    if (!board || !kit) return;
    const svg = board.querySelector('svg');
    const say = board.querySelector('[data-board-say]');
    const NS = 'http://www.w3.org/2000/svg';
    const nodes = Array.from(board.querySelectorAll('.node')).map(el => ({ el, name: el.querySelector('b').textContent, on: true }));
    const wires = nodes.slice(1).map((to, i) => {
        const path = document.createElementNS(NS, 'path');
        svg.append(path);
        const dots = [0, 0.5].map(t => {
            const dot = document.createElementNS(NS, 'rect');
            dot.setAttribute('width', 10);
            dot.setAttribute('height', 10);
            svg.append(dot);
            return { dot, t: (t + i * 0.17) % 1 };
        });
        return { from: nodes[i], to, path, dots, length: 0 };
    });

    function wire() {
        wires.forEach(w => {
            const a = w.from.el;
            const b = w.to.el;
            const x1 = a.offsetLeft + a.offsetWidth / 2;
            const y1 = a.offsetTop + a.offsetHeight / 2;
            const x2 = b.offsetLeft + b.offsetWidth / 2;
            const y2 = b.offsetTop + b.offsetHeight / 2;
            const mid = Math.round((x1 + x2) / 2);
            w.path.setAttribute('d', `M${x1} ${y1}H${mid}V${y2}H${x2}`);
            w.length = w.path.getTotalLength();
        });
        dots(0);
    }

    function dots(dt) {
        wires.forEach(w => {
            const live = w.live;
            w.dots.forEach(item => {
                item.t = (item.t + (dt * 90) / Math.max(60, w.length)) % 1;
                const p = w.path.getPointAtLength(item.t * w.length);
                item.dot.setAttribute('x', Math.round(p.x) - 5);
                item.dot.setAttribute('y', Math.round(p.y) - 5);
                item.dot.style.display = live ? '' : 'none';
            });
        });
    }

    function state() {
        let live = true;
        nodes.forEach((node, i) => {
            live = live && node.on;
            node.el.classList.toggle('is-off', !node.on);
            node.el.setAttribute('aria-pressed', String(node.on));
            if (wires[i]) {
                wires[i].live = live;
                wires[i].path.classList.toggle('is-live', live);
            }
        });
        const off = nodes.find(node => !node.on);
        if (!off) say.textContent = 'Drag the blocks. Press one to switch it off.';
        else {
            const after = nodes.slice(nodes.indexOf(off) + 1).map(node => node.name);
            say.textContent = after.length
                ? `${off.name} is off, so ${after.join(' and ')} ${after.length > 1 ? 'have' : 'has'} nothing to work with.`
                : `${off.name} are off: the plan is ready, but nothing moves.`;
        }
        dots(0);
    }

    function move(el, x, y) {
        const maxX = board.clientWidth - el.offsetWidth - 8;
        const maxY = board.clientHeight - el.offsetHeight - 50;
        el.style.left = `${Math.max(8, Math.min(maxX, x))}px`;
        el.style.top = `${Math.max(8, Math.min(maxY, y))}px`;
        wire();
    }

    nodes.forEach(node => {
        const { el } = node;
        let grab = null;
        el.addEventListener('pointerdown', event => {
            grab = { x: event.clientX - el.offsetLeft, y: event.clientY - el.offsetTop, sx: event.clientX, sy: event.clientY, moved: false };
            el.setPointerCapture(event.pointerId);
        });
        el.addEventListener('pointermove', event => {
            if (!grab) return;
            if (Math.hypot(event.clientX - grab.sx, event.clientY - grab.sy) > 5) grab.moved = true;
            if (grab.moved) move(el, event.clientX - grab.x, event.clientY - grab.y);
        });
        const drop = () => { setTimeout(() => { grab = null; }, 0); };
        el.addEventListener('pointerup', drop);
        el.addEventListener('pointercancel', drop);
        el.addEventListener('click', () => {
            if (grab?.moved) return;
            node.on = !node.on;
            state();
        });
        el.addEventListener('keydown', event => {
            const by = { ArrowLeft: [-16, 0], ArrowRight: [16, 0], ArrowUp: [0, -16], ArrowDown: [0, 16] }[event.key];
            if (!by) return;
            event.preventDefault();
            move(el, el.offsetLeft + by[0], el.offsetTop + by[1]);
        });
    });

    state();
    wire();
    if ('ResizeObserver' in window) {
        let width = board.clientWidth;
        new ResizeObserver(() => {
            if (board.clientWidth === width) return;
            width = board.clientWidth;
            nodes.forEach(({ el }) => { el.style.left = ''; el.style.top = ''; });
            wire();
        }).observe(board);
    }
    kit.art.loop(board, dots, { fps: 30 });
})();
