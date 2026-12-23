// Two parts of index.html that the robot arm takes part in: the moving boxes (places) and the
// hobbies. This file runs the belt and the list; arm.js adds the arm when it can.
// Without the arm the boxes stamp themselves; with reduced motion they are stamped from the start.
(() => {
    const { $, $$, clamp, reducedMotion, icon, element, watch, on, emit } = window.ArmSite;

    // ---------------- the belt ----------------
    const track = $('#beltTrack');
    const boxes = $$('.box', track);
    const caption = $('#placesStop');
    const runButton = $('#beltRun');
    const belt = {
        track, boxes, box: $('#belt'),
        at: 0,              // the box in front of the arm
        settled: true,      // the belt stands still
        armed: false,       // the arm does the stamping
        running: false,
        seen: false,
        inked: boxes.map(() => reducedMotion)
    };
    let timer = 0;
    let settleTimer = 0;
    let started = reducedMotion;

    const middle = box => box.offsetLeft + box.offsetWidth / 2;
    const nearest = () => {
        const x = track.scrollLeft + track.clientWidth / 2;
        return boxes.reduce((best, box, i) => (Math.abs(middle(box) - x) < Math.abs(middle(boxes[best]) - x) ? i : best), 0);
    };
    function say(i) {
        const box = boxes[i];
        const number = i < 8 ? `${i + 1} of 8` : 'Bonus stamp';
        caption.replaceChildren(
            element('span', 'places__no', number),
            element('b', '', $('h3', box).textContent),
            element('span', 'places__line', $('p', box).textContent)
        );
        const extra = $('.box__note', box);
        if (extra) caption.append(element('span', 'places__note', extra.textContent));
        boxes.forEach((other, n) => other.classList.toggle('is-here', n === i));
    }
    function label() {
        const done = belt.inked.every(Boolean) && belt.at === boxes.length - 1;
        runButton.innerHTML = belt.running ? `${icon('pause')}<span>Stop the belt</span>`
            : `${icon(done ? 'again' : 'play')}<span>${done ? 'Run it again' : 'Run the belt'}</span>`;
        $('#beltPrev').disabled = belt.at === 0;
        $('#beltNext').disabled = belt.at === boxes.length - 1;
    }
    belt.ink = i => {
        for (let n = 0; n <= i; n++) {
            if (belt.inked[n]) continue;
            belt.inked[n] = true;
            boxes[n].classList.add('is-inked');
            if (n < i) boxes[n].classList.add('is-late');
        }
        label();
        next();
    };
    // while the belt runs, the following box comes in a moment after each stamp
    function next() {
        clearTimeout(timer);
        if (!belt.running || !belt.seen || !belt.settled) return;
        if (belt.at === boxes.length - 1) {
            belt.running = false;
            label();
            return;
        }
        timer = setTimeout(() => go(belt.at + 1), belt.inked[belt.at] ? 750 : 2600);
    }
    function go(i) {
        const to = clamp(i, 0, boxes.length - 1);
        track.scrollTo({ left: middle(boxes[to]) - track.clientWidth / 2, behavior: reducedMotion ? 'auto' : 'smooth' });
    }
    // from the search: bring one box in
    belt.show = i => { started = true; stopBelt(); go(i); };
    function settle() {
        belt.settled = true;
        const i = nearest();
        if (i !== belt.at) {
            belt.at = i;
            say(i);
        }
        label();
        if (!belt.inked[i] && !belt.armed && belt.seen) setTimeout(() => { if (belt.settled && belt.at === i) belt.ink(i); }, 260);
        emit('belt');
        next();
    }
    function stopBelt() {
        clearTimeout(timer);
        if (belt.running) {
            belt.running = false;
            label();
        }
        caption.setAttribute('aria-live', 'polite');
    }
    track.addEventListener('scroll', () => {
        if (belt.settled) emit('belt');
        belt.settled = false;
        const i = nearest();
        if (i !== belt.at) {
            belt.at = i;
            say(i);
        }
        clearTimeout(settleTimer);
        settleTimer = setTimeout(settle, 130);
    }, { passive: true });
    $('#beltPrev').addEventListener('click', () => { stopBelt(); go(belt.at - 1); });
    $('#beltNext').addEventListener('click', () => { stopBelt(); go(belt.at + 1); });
    runButton.addEventListener('click', () => {
        if (belt.running) return stopBelt();
        started = true;
        if (belt.at === boxes.length - 1) {
            belt.inked.fill(false);
            boxes.forEach(box => box.classList.remove('is-inked', 'is-late'));
            go(0);
        }
        belt.running = true;
        label();
        next();
    });
    track.addEventListener('keydown', event => {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
        event.preventDefault();
        stopBelt();
        go(belt.at + (event.key === 'ArrowRight' ? 1 : -1));
    });
    track.addEventListener('wheel', event => { if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) stopBelt(); }, { passive: true });
    track.addEventListener('touchstart', stopBelt, { passive: true });
    // a mouse can drag the belt, or press a box to bring it in
    let drag = null;
    track.addEventListener('pointerdown', event => {
        if (event.pointerType !== 'mouse' || event.button) return;
        stopBelt();
        drag = { x: event.clientX, from: track.scrollLeft, moved: false, box: event.target.closest('.box') };
        track.setPointerCapture(event.pointerId);
    });
    track.addEventListener('pointermove', event => {
        if (!drag) return;
        const dx = event.clientX - drag.x;
        if (Math.abs(dx) > 4 && !drag.moved) {
            drag.moved = true;
            track.classList.add('is-dragged');
        }
        if (drag.moved) track.scrollLeft = drag.from - dx;
    });
    const drop = () => {
        if (!drag) return;
        const { moved, box } = drag;
        drag = null;
        const to = moved || !box ? nearest() : boxes.indexOf(box);
        track.classList.remove('is-dragged');
        go(to);
    };
    track.addEventListener('pointerup', drop);
    track.addEventListener('pointercancel', drop);

    watch(track, seen => {
        belt.seen = seen;
        if (!seen) return clearTimeout(timer);
        if (!started) {
            // the first time it is seen it runs by itself
            started = true;
            belt.running = true;
            caption.setAttribute('aria-live', 'off');
            label();
        }
        settle();
    }, { threshold: 0.6 });
    on('layout', () => { if (belt.settled) track.scrollLeft = middle(boxes[belt.at]) - track.clientWidth / 2; });
    if (!reducedMotion) track.classList.add('is-fresh');
    say(0);
    label();

    // ---------------- hobbies: rows that send the arm to an object ----------------
    const likes = $$('.like');
    const table = { picked: null };
    const buttons = likes.map(row => {
        const title = $('h3', row);
        const button = element('button', 'like__pick', title.textContent);
        button.type = 'button';
        button.setAttribute('aria-pressed', 'false');
        button.addEventListener('click', () => {
            table.pick(row.dataset.like);
            emit('like', row.dataset.like);
        });
        return { row, title, button, text: title.textContent };
    });
    table.pick = id => {
        table.picked = id;
        buttons.forEach(({ row, button }) => {
            row.classList.toggle('is-here', row.dataset.like === id);
            button.setAttribute('aria-pressed', String(row.dataset.like === id));
        });
    };
    // the rows are only buttons while there is an arm to answer them
    table.enable = yes => buttons.forEach(({ row, title, button, text }) => {
        if (yes) title.replaceChildren(button);
        else title.textContent = text;
        if (!yes) row.classList.remove('is-here');
    });

    Object.assign(window.ArmSite, { belt, table });
})();
