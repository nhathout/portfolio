// Page behaviour for index.html: theme, menu, clips, the full view, the experience
// path, the skills panel, the BROS2 sketch, and the robot arm that runs through it all.
// The arm's shape and its inverse kinematics are in arm-robot.js.
(() => {
    const root = document.documentElement;
    const $ = (selector, scope = document) => scope.querySelector(selector);
    const $$ = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));
    const media = query => window.matchMedia?.(query).matches ?? false;
    const reducedMotion = media('(prefers-reduced-motion: reduce)');
    const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
    const mix = (a, b, t) => a + (b - a) * t;
    const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
    const icon = name => `<svg aria-hidden="true" class="ic"><use href="#i-${name}"></use></svg>`;
    const pageTop = element => element.getBoundingClientRect().top + window.scrollY;

    // ---------------- theme (same storage key as the second page) ----------------
    const themeColor = $('meta[name="theme-color"]');
    const themeButton = $('[data-theme-toggle]');
    function applyTheme(dark) {
        root.classList.toggle('darkmode', dark);
        themeColor?.setAttribute('content', dark ? '#14171a' : '#e3e9ec');
        themeButton?.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
        rig?.setTheme(dark);
    }
    themeButton?.addEventListener('click', () => {
        const dark = !root.classList.contains('darkmode');
        applyTheme(dark);
        try {
            if (dark) localStorage.setItem('darkmode', 'active');
            else localStorage.removeItem('darkmode');
        } catch (error) {}
    });

    // ---------------- menu ----------------
    const menuButton = $('#menuButton');
    const menu = $('#siteNav');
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

    // ---------------- short notice ----------------
    const toast = $('#toast');
    let toastTimer = 0;
    function notify(text) {
        toast.textContent = text;
        toast.classList.add('is-on');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => toast.classList.remove('is-on'), 2600);
    }
    $$('[data-resume]').forEach(link => link.addEventListener('click', () => {
        notify('Resume downloading: Noah_Hathout_Resume.pdf');
        rig?.nod();
    }));
    $$('[data-copy-email]').forEach(button => button.addEventListener('click', async () => {
        try {
            await navigator.clipboard.writeText(button.dataset.copyEmail);
            notify('Email address copied');
            rig?.nod();
        } catch (error) {
            notify(`Copying was blocked. The address is ${button.dataset.copyEmail}`);
        }
    }));

    // ---------------- clips ----------------
    // Each clip loads when it comes near the screen and stops when it leaves.
    // Its button pauses it for good; with reduced motion nothing starts alone.
    const panels = $$('.step .panel').map((box, index) => {
        const video = $('video', box);
        const button = $('.panel__btn', box);
        const panel = {
            box, video, index, wanted: !reducedMotion, near: false, held: true,
            ratio: Number(box.style.getPropertyValue('--w')) / Number(box.style.getPropertyValue('--h'))
        };
        panel.update = () => {
            if (!video) return;
            if (panel.wanted && panel.near && panel.held) {
                if (!video.getAttribute('src')) video.src = video.dataset.src;
                video.play().catch(() => {});
            } else {
                video.pause();
            }
            button.innerHTML = icon(panel.wanted ? 'pause' : 'play');
            button.setAttribute('aria-label', `${panel.wanted ? 'Pause' : 'Play'} the ${box.dataset.name} clip`);
        };
        button?.addEventListener('click', () => {
            panel.wanted = !panel.wanted;
            panel.update();
        });
        panel.update();
        return panel;
    });
    const nearScreen = new IntersectionObserver(entries => entries.forEach(entry => {
        const panel = panels.find(item => item.box === entry.target);
        panel.near = entry.isIntersecting;
        panel.update();
    }), { rootMargin: '160px 0px' });
    panels.forEach(panel => nearScreen.observe(panel.box));

    // ---------------- figures count up once ----------------
    function countUp(element) {
        const end = Number(element.dataset.count);
        const digits = Number(element.dataset.dec || 0);
        if (!end) return;
        const start = performance.now();
        const step = now => {
            const t = clamp((now - start) / 1100, 0, 1);
            element.textContent = (end * (1 - (1 - t) ** 3)).toFixed(digits);
            if (t < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
    }
    if (!reducedMotion) {
        const watcher = new IntersectionObserver(entries => entries.forEach(entry => {
            if (!entry.isIntersecting) return;
            watcher.unobserve(entry.target);
            countUp(entry.target);
        }), { threshold: 1 });
        $$('[data-count]').forEach(element => watcher.observe(element));
    }

    // ---------------- full view of a project ----------------
    const steps = $$('.step');
    const viewer = $('#viewer');
    const viewerMedia = $('#viewerMedia');
    const viewerCopy = $('#viewerCopy');
    let viewing = 0;
    function show(index) {
        viewing = (index + steps.length) % steps.length;
        const step = steps[viewing];
        const { box, video } = panels[viewing];
        const copy = (video || $('img', box)).cloneNode(true);
        copy.removeAttribute('loading');
        if (video) {
            copy.src = video.dataset.src;
            copy.preload = 'auto';
            copy.controls = true;
        }
        viewerMedia.style.setProperty('--ratio', panels[viewing].ratio);
        viewerMedia.replaceChildren(copy);
        if (video && !reducedMotion) copy.play().catch(() => {});

        const text = $('.step__copy', step).cloneNode(true);
        $('.perch', text)?.remove();
        $('[data-open]', text)?.remove();
        $$('[data-count]', text).forEach(n => { n.textContent = n.dataset.count; });
        const title = $('h3', text);
        const heading = document.createElement('h2');
        heading.id = 'viewerTitle';
        heading.textContent = title.textContent;
        title.replaceWith(heading);
        viewerCopy.replaceChildren(...text.childNodes);
        $('#viewerCount').textContent = `Project ${viewing + 1} of ${steps.length}`;
        viewer.scrollTop = 0;
        if (!reducedMotion) {
            viewerMedia.animate?.([{ transform: 'translateY(18px) scale(.97)', opacity: 0.4 }, { transform: 'none', opacity: 1 }],
                { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' });
        }
    }
    function openViewer(index) {
        show(index);
        viewer.showModal();
        $('[data-close]', viewer).focus();
        root.classList.add('is-locked');
        panels.forEach(panel => panel.video?.pause());
    }
    steps.forEach((step, index) => {
        $('[data-open]', step).addEventListener('click', () => openViewer(index));
        // the picture itself opens it too
        $('video, img', panels[index].box).addEventListener('click', () => openViewer(index));
    });
    viewer.addEventListener('close', () => {
        root.classList.remove('is-locked');
        viewerMedia.replaceChildren();
        panels.forEach(panel => panel.update());
        $('[data-open]', steps[viewing]).focus({ preventScroll: true });
    });
    viewer.addEventListener('click', event => {
        const button = event.target.closest('button');
        if (event.target === viewer || button?.hasAttribute('data-close')) viewer.close();
        else if (button?.dataset.step) show(viewing + Number(button.dataset.step));
    });
    viewer.addEventListener('keydown', event => {
        if (event.target.tagName === 'VIDEO') return;
        if (event.key === 'ArrowLeft') show(viewing - 1);
        if (event.key === 'ArrowRight') show(viewing + 1);
    });

    // ---------------- experience: a path that is driven as you scroll ----------------
    const route = $('.route');
    const routeSvg = $('#routeSvg');
    const stops = $$('.role');
    const path = { samples: [], length: 0, drawn: 0 };
    function layoutRoute() {
        const box = route.getBoundingClientRect();
        const gutter = parseFloat(getComputedStyle(route).getPropertyValue('--gutter'));
        const points = stops.map((stop, i) => ({
            x: gutter * (i % 2 ? 0.7 : 0.3),
            y: $('.role__logo', stop).getBoundingClientRect().top - box.top + 22
        }));
        let d = `M${points[0].x} 0L${points[0].x} ${points[0].y}`;
        points.slice(1).forEach((p, i) => {
            const q = points[i];
            const bend = Math.min((p.y - q.y) * 0.5, 120);
            d += `C${q.x} ${q.y + bend} ${p.x} ${p.y - bend} ${p.x} ${p.y}`;
        });
        routeSvg.setAttribute('viewBox', `0 0 ${gutter} ${box.height}`);
        routeSvg.style.height = `${box.height}px`;
        routeSvg.innerHTML = `<path class="route__plan" d="${d}"/><path class="route__done" d="${d}"/>`
            + points.map(p => `<circle class="route__stop" cx="${p.x}" cy="${p.y}" r="7"/>`).join('')
            + '<g class="route__tool"><circle r="13"/><path d="M-5-3v6l3 3M5-3v6l-3 3M-5-3H5M0-3v-4"/></g>';
        path.line = $('.route__done', routeSvg);
        path.tool = $('.route__tool', routeSvg);
        path.dots = $$('.route__stop', routeSvg);
        path.points = points;
        path.length = path.line.getTotalLength();
        path.top = box.top + window.scrollY;
        path.samples = Array.from({ length: 121 }, (_, i) => path.line.getPointAtLength(path.length * i / 120).y);
        path.line.style.strokeDasharray = path.length;
        path.drawn = -1;
        drawRoute(true);
    }
    function drawRoute(jump) {
        if (!path.line) return false;
        const y = window.scrollY + window.innerHeight * 0.62 - path.top;
        let i = path.samples.findIndex(v => v > y);
        if (i < 0 || reducedMotion) i = 120;
        const before = path.samples[Math.max(0, i - 1)], after = path.samples[i];
        const part = after > before ? clamp((y - before) / (after - before), 0, 1) : 1;
        const goal = reducedMotion || i === 120 && y >= after ? path.length : path.length * clamp(i - 1 + part, 0, 120) / 120;
        path.drawn = jump || path.drawn < 0 ? goal : mix(path.drawn, goal, 0.16);
        if (Math.abs(goal - path.drawn) < 0.4) path.drawn = goal;
        const at = path.line.getPointAtLength(path.drawn);
        path.line.style.strokeDashoffset = path.length - path.drawn;
        path.tool.setAttribute('transform', `translate(${at.x.toFixed(1)} ${at.y.toFixed(1)})`);
        path.dots.forEach((dot, n) => {
            const reached = path.points[n].y <= at.y + 2;
            dot.classList.toggle('is-on', reached);
            stops[n].classList.toggle('is-on', reached);
        });
        return path.drawn !== goal;
    }

    // ---------------- skills: press a key, see where it was used ----------------
    const screen = $('#skillScreen');
    const caps = $$('[data-used]').map(item => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'cap';
        button.textContent = item.textContent;
        button.setAttribute('aria-pressed', 'false');
        button.addEventListener('click', () => pressSkill(button, item));
        item.replaceChildren(button);
        return { button, item };
    });
    function pressSkill(button, item) {
        caps.forEach(cap => cap.button.setAttribute('aria-pressed', String(cap.button === button)));
        const list = item.dataset.used.split(' ').map(id => {
            const target = document.getElementById(id);
            const title = $('h3', target).textContent.trim();
            const note = $('.role__org, .bros__what, .step__what, p', target).textContent.trim();
            const li = document.createElement('li');
            const link = document.createElement('a');
            const name = document.createElement('b');
            const about = document.createElement('span');
            link.href = `#${id}`;
            name.textContent = title;
            about.textContent = note;
            link.append(name, about);
            link.insertAdjacentHTML('beforeend', icon('right'));
            li.append(link);
            return li;
        });
        const heading = document.createElement('p');
        heading.className = 'screen__title';
        const skill = document.createElement('b');
        skill.textContent = button.textContent;
        heading.append(skill, ' used in');
        const ul = document.createElement('ul');
        ul.append(...list);
        screen.replaceChildren(heading, ul);
    }
    screen.hidden = false;
    pressSkill(caps[0].button, caps[0].item);
    // rows inside the closed list open first
    document.addEventListener('click', event => {
        const id = event.target.closest('a[href^="#m-"]')?.getAttribute('href').slice(1);
        const older = $('#olderProjects');
        if (id && older.contains(document.getElementById(id))) older.open = true;
    });

    // ---------------- BROS2: three blocks and two wires to play with ----------------
    const graph = $('#graph');
    const wires = $('.graph__wires', graph);
    const nodes = $$('.node', graph).map((element, i) => {
        const node = { element, x: Number(element.dataset.x), y: Number(element.dataset.y) };
        element.tabIndex = 0;
        element.setAttribute('role', 'group');
        element.setAttribute('aria-label', `Block ${i + 1} of the illustration. Arrow keys move it.`);
        const place = (x, y) => {
            node.x = clamp(x, 0, 1 - element.offsetWidth / graph.clientWidth);
            node.y = clamp(y, 0, 0.86 - element.offsetHeight / graph.clientHeight);
            drawGraph();
        };
        let start = null;
        element.addEventListener('pointerdown', event => {
            element.setPointerCapture(event.pointerId);
            start = { px: event.clientX, py: event.clientY, x: node.x, y: node.y };
            element.classList.add('is-held');
        });
        element.addEventListener('pointermove', event => {
            if (start) place(start.x + (event.clientX - start.px) / graph.clientWidth, start.y + (event.clientY - start.py) / graph.clientHeight);
        });
        const release = () => { start = null; element.classList.remove('is-held'); };
        element.addEventListener('pointerup', release);
        element.addEventListener('pointercancel', release);
        element.addEventListener('keydown', event => {
            const move = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
            if (!move) return;
            event.preventDefault();
            place(node.x + move[0] * 0.04, node.y + move[1] * 0.05);
        });
        return node;
    });
    function drawGraph() {
        const w = graph.clientWidth, h = graph.clientHeight;
        nodes.forEach(n => { n.element.style.transform = `translate(${n.x * w}px, ${n.y * h}px)`; });
        const goal = nodes[2];
        wires.setAttribute('viewBox', `0 0 ${w} ${h}`);
        wires.innerHTML = nodes.slice(0, 2).map((n, i) => {
            const x1 = n.x * w + n.element.offsetWidth, y1 = n.y * h + n.element.offsetHeight / 2;
            const x2 = goal.x * w, y2 = goal.y * h + goal.element.offsetHeight * (i ? 0.68 : 0.32);
            const bend = Math.max(40, Math.abs(x2 - x1) * 0.5);
            const d = `M${x1} ${y1}C${x1 + bend} ${y1} ${x2 - bend} ${y2} ${x2} ${y2}`;
            return `<path class="wire" d="${d}"/><path class="wire wire--flow" d="${d}"/>`
                + `<circle class="port" cx="${x1}" cy="${y1}" r="6"/><circle class="port" cx="${x2}" cy="${y2}" r="6"/>`
                + `<text x="${(x1 + x2) / 2}" y="${(y1 + y2) / 2 + 5}">topic</text>`;
        }).join('');
    }
    new IntersectionObserver(entries => graph.classList.toggle('is-live', entries[0].isIntersecting)).observe(graph);

    // ---------------- robot arm ----------------
    let rig = null;
    function without(reason) {
        $('#rigNote').textContent = reason;
        return null;
    }

    function createRig() {
        const T = window.ArmThree;
        const R = window.RobotArm;
        if (reducedMotion) return null;
        if (!T || !R) return without('The interactive arm could not be loaded, so this is a still picture of it.');
        const canvas = document.createElement('canvas');
        canvas.className = 'rig-canvas';
        canvas.setAttribute('aria-hidden', 'true');
        let renderer;
        try {
            renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
        } catch (error) {
            return without('This browser cannot show 3D, so this is a still picture of the interactive arm.');
        }
        const coarse = media('(pointer: coarse)');
        const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);

        // ---- scene ----
        renderer.toneMapping = T.NeutralToneMapping;
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = T.PCFShadowMap;
        const scene = new T.Scene();
        const camera = new T.PerspectiveCamera(22, 1, 1, 40);
        const DISTANCE = 13;

        // a small studio for the reflections: grey room, three soft lights
        const studio = new T.Scene();
        const box = (color, power, size, at) => {
            const material = new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(power), side: T.DoubleSide });
            const mesh = new T.Mesh(new T.BoxGeometry(...size), material);
            mesh.position.set(...at);
            studio.add(mesh);
        };
        box('#9aa1a6', 0.75, [20, 12, 20], [0, 4, 0]);
        box('#ffffff', 7, [6, 0.1, 5], [2, 8, 3]);
        box('#ffffff', 4, [0.1, 5, 6], [-8, 4, 2]);
        box('#ffffff', 2.4, [5, 3, 0.1], [4, 4, 8]);
        const pmrem = new T.PMREMGenerator(renderer);
        scene.environment = pmrem.fromScene(studio, 0.03).texture;
        scene.environmentIntensity = 0.85;
        pmrem.dispose();

        const sun = new T.DirectionalLight('#fff6ea', 1.9);
        sun.position.set(2.6, 5.6, 3.6);
        sun.castShadow = true;
        sun.shadow.mapSize.setScalar(coarse ? 1024 : 2048);
        Object.assign(sun.shadow.camera, { left: -3.4, right: 3.4, top: 4.2, bottom: -2.6, near: 0.5, far: 16 });
        sun.shadow.radius = 9;
        sun.shadow.normalBias = 0.02;
        scene.add(sun, new T.HemisphereLight('#ffffff', '#b9bec2', 0.55));

        const colors = {
            paint: '#e23c18', shell: '#e4e7e6', dark: '#3a4249', steel: '#a9b1b7', grip: '#f0ae22',
            blocks: ['#1f5fbf', '#f0ae22', '#1f8a70']
        };
        const arm = R.build(T, colors);
        scene.add(arm.root);

        // the column that lifts the arm beside the projects
        const { drum } = R.helpers(T);
        const column = new T.Mesh(drum(0.42, 6, 0.03).translate(0, -3, 0), arm.materials.dark);
        column.receiveShadow = true;
        column.visible = false;
        scene.add(column);

        const floor = new T.Mesh(new T.PlaneGeometry(14, 14).rotateX(-Math.PI / 2), new T.ShadowMaterial({ opacity: 0.2 }));
        floor.receiveShadow = true;
        scene.add(floor);

        // soft contact shadows
        const spot = document.createElement('canvas');
        spot.width = spot.height = 128;
        const ink = spot.getContext('2d');
        const fade = ink.createRadialGradient(64, 64, 8, 64, 64, 64);
        fade.addColorStop(0, 'rgba(8,12,16,.75)');
        fade.addColorStop(0.55, 'rgba(8,12,16,.32)');
        fade.addColorStop(1, 'rgba(8,12,16,0)');
        ink.fillStyle = fade;
        ink.fillRect(0, 0, 128, 128);
        const spotMaterial = new T.MeshBasicMaterial({ map: new T.CanvasTexture(spot), transparent: true, depthWrite: false, opacity: 0.55 });
        const contact = (sx, sz) => {
            const mesh = new T.Mesh(new T.PlaneGeometry(sx, sz).rotateX(-Math.PI / 2), spotMaterial);
            mesh.position.y = 0.004;
            return mesh;
        };
        const baseSpot = contact(2, 2);
        scene.add(baseSpot);

        // blocks and tray
        const { blocks: blockMeshes, tray } = R.buildProps(T, colors);
        const props = new T.Group();
        props.add(tray);
        const traySpot = contact(2, 1.1);
        tray.add(traySpot);
        const blocks = blockMeshes.map((mesh, i) => {
            const spotMesh = contact(0.66, 0.66);
            props.add(mesh, spotMesh);
            const home = R.BLOCKS[i];
            return { mesh, spot: spotMesh, half: home.half, home: V(home.x, 0.17, home.z), slot: -1, hop: null, swell: 0 };
        });
        scene.add(props);

        // what the gripper holds a project clip by
        const handle = new T.Group();
        const bar = new T.Mesh(new T.RoundedBoxGeometry(0.1, 0.36, 0.09, 2, 0.02).translate(0, -0.14, 0), arm.materials.dark);
        const clampBar = new T.Mesh(new T.RoundedBoxGeometry(0.92, 0.1, 0.1, 3, 0.03).translate(0, -0.31, 0), arm.materials.paint);
        handle.add(bar, clampBar);
        handle.visible = false;
        scene.add(handle);
        const STEM = 0.29;

        // ---- state ----
        const tool = { p: V(-0.6, 1.5, 0.7), v: V(), d: V(-0.3, -0.6, 0.6).normalize(), gap: 0.19, yaw: -2.4, roll: 0 };
        const want = { p: tool.p.clone(), d: tool.d.clone(), gap: 0.19, speed: 5 };
        const view = { cx: 0, cy: 0, s: 100, az: 0.24, el: 0.28 };
        const pointer = { x: 0, y: 0, at: -1e9, down: null };
        const queue = [];
        let stepStart = 0;
        let held = null;
        const heldOffset = new T.Matrix4();
        let pop = 1;
        let nodUntil = 0;
        let pinchUntil = 0;

        let slot = null;            // where the canvas is now
        let W = 1, H = 1;
        let wide = false;           // projects are presented beside the text
        let k = 0;                  // 0 = opening screen, 1 = beside the projects
        const stagePanels = $('#stagePanels');
        const stage = { phase: 'away', swing: 1, from: 1, t: 0, shown: -1, goal: 0, tilt: 0, tiltV: 0, roll: 0, rollV: 0, lastSpeed: 0 };
        const marks = { hero: 1, arcEnd: 0, steps: [], slots: [] };

        // ---- layout ----
        function heroView() {
            if (slot.kind === 'stage') {
                const s = Math.min(H * 0.19, W * 0.108);
                return { cx: W * 0.725, cy: H * 0.695, s, az: 0.24, el: 0.28 };
            }
            if (slot.kind === 'rig') {
                const s = Math.min(W / 4.75, (H - 40) / 3.35);
                return { cx: W * 0.475, cy: H - s * 0.95, s, az: 0.24, el: 0.3 };
            }
            if (slot.kind === 'perch') return { cx: W * 0.7, cy: H - 5, s: H / 3.25, az: 0.32, el: 0.1 };
            const s = Math.min(W / 4.4, H / 3.7);
            return { cx: W * 0.6, cy: H - s * 0.55, s, az: 0.3, el: 0.22 };
        }
        function panelBox(panel) {
            const w = Math.min(W * 0.36, 720, H * 0.56 * panel.ratio);
            const h = w / panel.ratio;
            return { w, h, cx: W * 0.645, top: H * 0.645 - h / 2 };
        }
        function stageView() {
            // scale the arm so that it can always reach the top of the clip
            const { cx, top, w } = panelBox(panels[Math.max(0, stage.shown)]);
            const cy = H * 0.72;
            let s = H * 0.165;
            const base = () => Math.min(cx + w / 2 + s * 0.8, W * 0.92);
            const reach = () => Math.hypot((cy - top) / s + STEM + R.TOOL + R.WRIST - R.SHOULDER, (base() - cx) / s);
            while (reach() > 2.98 && s < H * 0.4) s *= 1.02;
            return { cx: base(), cy, s, az: 0.09, el: 0.05 };
        }
        function applyView() {
            const a = heroView();
            const e = slot.kind === 'stage' ? smooth(0, 1, k) : 0;
            const b = e > 0 ? stageView() : a;
            const drift = slot.kind === 'stage' ? clamp((pointer.x / W - 0.5), -0.5, 0.5) * 0.07 : 0;
            const goal = {};
            ['cx', 'cy', 's', 'az', 'el'].forEach(key => { goal[key] = mix(a[key], b[key], e); });
            goal.az += drift;
            const ease = view.fresh ? 1 : 0.14;
            Object.keys(goal).forEach(key => { view[key] += (goal[key] - view[key]) * ease; });
            view.fresh = false;
            const flat = Math.cos(view.el) * DISTANCE;
            camera.position.set(Math.sin(view.az) * flat, Math.sin(view.el) * DISTANCE, Math.cos(view.az) * flat);
            camera.lookAt(0, 0, 0);
            camera.fov = 2 * Math.atan(H / (2 * DISTANCE * view.s)) * 180 / Math.PI;
            camera.aspect = W / H;
            camera.setViewOffset(W, H, W / 2 - view.cx, H / 2 - view.cy, W, H);
            camera.updateMatrixWorld(true);
            floor.material.opacity = (root.classList.contains('darkmode') ? 0.5 : 0.17) * (1 - e);
            column.visible = e > 0.01;
            column.scale.y = Math.max(0.001, e);
            baseSpot.visible = e < 0.5 && slot.kind !== 'perch';
            const size = slot.kind === 'stage' ? 1 - smooth(0.05, 0.45, k) : slot.kind === 'rig' ? 1 : 0;
            props.visible = size > 0.01;
            props.scale.setScalar(Math.max(size, 0.001));
        }

        // ---- screen to scene ----
        const caster = new T.Raycaster();
        const ground = new T.Plane(V(0, 1, 0), 0);
        const hit = V();
        function castTo(plane, x, y, out) {
            caster.setFromCamera(new T.Vector2(x / W * 2 - 1, 1 - y / H * 2), camera);
            return caster.ray.intersectPlane(plane, out);
        }
        function onGround(x, y, height, out) {
            ground.constant = -height;
            return castTo(ground, x, y, out);
        }
        const sheet = new T.Plane();
        function onSheet(x, y, depth, out) {
            const n = V().setFromMatrixColumn(camera.matrixWorld, 2);
            n.y = 0;
            sheet.setFromNormalAndCoplanarPoint(n.normalize(), n.clone().multiplyScalar(depth));
            return castTo(sheet, x, y, out);
        }
        function toScreen(point) {
            const p = point.clone().project(camera);
            return { x: (p.x + 1) / 2 * W, y: (1 - p.y) / 2 * H };
        }

        // ---- blocks ----
        const ABOVE = 0.95;
        const DOWN = V(0, -1, 0);
        const push = (p, gap, then, hold = 0) => queue.push({ p, gap, then, hold });
        function pick(block) {
            const at = block.mesh.position;
            push(V(at.x, ABOVE, at.z), block.half + 0.1);
            push(V(at.x, 0.2, at.z), block.half + 0.1);
            push(V(at.x, 0.2, at.z), block.half, () => {
                held = block;
                block.slot = -1;
                arm.root.updateMatrixWorld(true);
                heldOffset.copy(arm.joints.roll.matrixWorld).invert().multiply(block.mesh.matrixWorld);
                count();
            }, 120);
            push(V(at.x, ABOVE, at.z), block.half);
        }
        function place(x, z, slotIndex) {
            const block = held || blocks.find(item => item.taken);
            const lift = slotIndex >= 0 ? 0.05 : 0;
            push(V(x, ABOVE, z), block.half);
            push(V(x, 0.2 + lift, z), block.half);
            push(V(x, 0.2 + lift, z), block.half + 0.1, () => {
                const done = held;
                if (!done) return;
                held = null;
                done.slot = slotIndex;
                const m = done.mesh;
                m.rotation.set(0, R.facing(x, z), 0);
                m.position.set(x, 0.17 + lift, z);
                count();
            }, 60);
            push(V(x, ABOVE, z), 0.19);
        }
        function toTray() {
            const free = R.TRAY.slots.findIndex((_, i) => !blocks.some(b => b.slot === i));
            const at = R.TRAY.at(R.TRAY.slots[Math.max(0, free)]);
            place(at.x, at.z, Math.max(0, free));
        }
        const sortButton = $('#rigSort');
        const sortLabel = $('span', sortButton);
        const counter = $('#rigCount');
        const hint = $('.rig__hint');
        const hints = coarse
            ? ['Touch to steer the arm. Tap a block to pick it up.', 'Now tap the tray, or any free spot, to put it down.']
            : [hint.textContent, 'Now press the tray, or any free spot, to put it down.'];
        hint.textContent = hints[0];
        function count() {
            const done = blocks.filter(b => b.slot >= 0).length;
            counter.textContent = done === 3 ? 'All three are in the tray' : `Simulated arm, ${done} of 3 in the tray`;
            hint.textContent = hints[held ? 1 : 0];
            sortLabel.textContent = done === 3 ? 'Start again' : held ? 'Drop it in the tray' : 'Sort one for me';
            if (done === 3) nodUntil = performance.now() + 900;
        }
        function resetBlocks() {
            queue.length = 0;
            held = null;
            blocks.forEach((block, i) => {
                block.slot = -1;
                if (block.mesh.position.distanceTo(block.home) > 0.02) {
                    block.hop = { from: block.mesh.position.clone(), turn: block.mesh.rotation.y, t: -i * 0.12 };
                    block.mesh.rotation.set(0, block.mesh.rotation.y, 0);
                }
            });
            count();
        }
        sortButton.addEventListener('click', () => {
            if (queue.length > 1) return;
            pointer.at = -1e9;
            if (held) return toTray();
            const next = blocks.filter(b => b.slot < 0 && !b.hop).pop();
            if (!next) return resetBlocks();
            pick(next);
            const free = R.TRAY.slots.findIndex((_, i) => !blocks.some(b => b.slot === i));
            const at = R.TRAY.at(R.TRAY.slots[free]);
            next.taken = true;
            place(at.x, at.z, free);
            next.taken = false;
            poke();
        });
        const playing = () => props.visible && k < 0.25 && (slot.kind === 'stage' || slot.kind === 'rig');
        function blockAt(x, y) {
            const range = Math.max(view.s * 0.34, coarse ? 34 : 20);
            let best = null, near = range;
            blocks.forEach(block => {
                if (block === held || block.hop) return;
                const p = toScreen(block.mesh.position);
                const distance = Math.hypot(p.x - x, p.y - y);
                if (distance < near) { near = distance; best = block; }
            });
            return best;
        }
        function dropAt(x, y) {
            onGround(x, y, 0.1, hit);
            const centre = R.TRAY.at(R.TRAY.slots[1]);
            const radius = Math.hypot(hit.x, hit.z);
            const blocked = blocks.some(b => b !== held && Math.hypot(b.mesh.position.x - hit.x, b.mesh.position.z - hit.z) < 0.5);
            const open = hit.z > -0.2 && radius > 1.15 && radius < 2.7 && !blocked;
            if (Math.hypot(centre.x - hit.x, centre.z - hit.z) < 0.95 || !open) toTray();
            else place(hit.x, hit.z, -1);
        }
        const local = event => {
            const area = canvas.getBoundingClientRect();
            return { x: event.clientX - area.left, y: event.clientY - area.top };
        };
        const control = event => event.target.closest?.('a, button, summary, dialog, .top');
        const inside = p => p.x >= 0 && p.y >= 0 && p.x <= W && p.y <= H;

        window.addEventListener('pointermove', event => {
            if (!slot || event.pointerType === 'touch') return;
            const p = local(event);
            pointer.x = p.x;
            pointer.y = p.y;
            if (inside(p)) pointer.at = performance.now();
            if (slot.kind === 'stage' || slot.kind === 'rig') {
                const over = playing() && !control(event) && (held ? inside(p) : blockAt(p.x, p.y));
                hovered = playing() && !held && over ? over : null;
                document.body.classList.toggle('can-grab', Boolean(over));
            }
            poke();
        }, { passive: true });
        let hovered = null;
        // touch: passive, so the page scrolls as usual while the arm watches the finger
        const touched = event => {
            if (!slot || !event.touches[0]) return;
            Object.assign(pointer, local(event.touches[0]));
            if (inside(pointer)) pointer.at = performance.now();
            poke();
        };
        window.addEventListener('touchstart', touched, { passive: true });
        window.addEventListener('touchmove', touched, { passive: true });

        window.addEventListener('pointerdown', event => {
            if (!slot || !playing() || event.pointerType !== 'mouse' || event.button || control(event)) return;
            const p = local(event);
            const block = !held && !queue.length && blockAt(p.x, p.y);
            if (block) {
                event.preventDefault();
                pointer.down = p;
                pointer.ignoreClick = false;
                pick(block);
            }
        });
        window.addEventListener('pointerup', event => {
            if (!pointer.down) return;
            const p = local(event);
            // dragged: let go where the button was released. Pressed only: keep holding.
            if (Math.hypot(p.x - pointer.down.x, p.y - pointer.down.y) > 50) {
                const grabbed = blocks.find(blockIsNext);
                if (held || grabbed) { if (grabbed) grabbed.taken = true; dropAt(p.x, p.y); if (grabbed) grabbed.taken = false; }
            }
            pointer.ignoreClick = true;
            pointer.down = null;
            poke();
        });
        // the block that the waiting moves are about to pick up
        const blockIsNext = block => queue.length && Math.hypot(queue[0].p.x - block.mesh.position.x, queue[0].p.z - block.mesh.position.z) < 0.05;
        window.addEventListener('click', event => {
            if (pointer.ignoreClick) { pointer.ignoreClick = false; return; }
            if (!slot || !slot.box.contains(event.target) && slot.kind !== 'stage' || !playing() || control(event)) return;
            const p = local(event);
            if (!inside(p) || queue.length) return;
            const block = !held && blockAt(p.x, p.y);
            if (block) pick(block);
            else if (held) dropAt(p.x, p.y);
            else pinchUntil = performance.now() + 240;
            poke();
        });

        // ---- where the gripper wants to be ----
        const out = V();
        function follow(now) {
            const sinceMove = now - pointer.at;
            const t = now / 1000;
            const busy = slot.kind === 'perch' || sinceMove > (coarse ? 1600 : 4500);
            if (busy) {
                // idle: slow, small moves
                if (slot.kind === 'perch') {
                    const box = slot.top - window.scrollY;
                    const part = clamp(box / window.innerHeight, 0, 1);
                    want.p.set(-1.5 + 0.12 * Math.sin(t * 0.9), mix(1.9, 0.75, part), 0.75 + 0.15 * Math.cos(t * 0.7));
                    want.d.set(-0.55, mix(0.1, -0.95, part), 0.45).normalize();
                } else {
                    want.p.set(-1.35 + 0.4 * Math.sin(t * 0.45), 2.05 + 0.24 * Math.sin(t * 0.62 + 1), 1.2 + 0.25 * Math.cos(t * 0.38));
                    want.d.set(-0.45 + 0.15 * Math.sin(t * 0.5), -0.35 + 0.2 * Math.sin(t * 0.8), 0.75).normalize();
                }
                want.speed = 2.2;
            } else {
                const x = pointer.x, y = pointer.y;
                onSheet(x, y, 1.15, out);
                const low = 1 - smooth(0.55, 1.25, out.y);
                if (low > 0) {
                    const table = V();
                    if (onGround(x, y, 0.62, table)) {
                        table.z = clamp(table.z, 0.4, 2.3);
                        out.lerp(table, low);
                    }
                }
                out.y = clamp(out.y, 0.6, 3.5);
                out.x = Math.max(out.x, slot.kind === 'stage' ? -2.05 : -2.3);
                const radius = Math.hypot(out.x, out.z);
                const nearest = out.y < 1.7 ? 1.15 : 0.75;
                if (radius < nearest) { out.x *= nearest / radius; out.z = Math.max(0.4, out.z * nearest / radius); }
                if (radius > 2.75) { out.x *= 2.75 / radius; out.z *= 2.75 / radius; }
                want.p.copy(out);
                // look along the reach, a little towards the visitor, and down near the table
                want.d.set(out.x, (out.y - R.SHOULDER) * 0.55 - 0.35, out.z + 0.9).normalize().lerp(DOWN, low).normalize();
                want.speed = 8.5;
            }
            want.gap = 0.19;
            if (held) {
                want.p.y = Math.max(want.p.y, ABOVE);
                want.d.copy(DOWN);
                want.gap = held.half;
            }
            if (now < pinchUntil) want.gap = 0.012;
            if (now < nodUntil) {
                want.p.y += Math.sin((nodUntil - now) / 900 * Math.PI * 4) * 0.22;
                want.speed = 12;
            }
        }
        function runQueue(now) {
            const step = queue[0];
            if (!stepStart) stepStart = now;
            want.p.copy(step.p);
            want.d.copy(DOWN);
            want.gap = step.gap;
            want.speed = 9.5;
            const there = tool.p.distanceTo(step.p) < (step.p.y < 0.5 ? 0.02 : 0.12)
                && Math.abs(tool.gap - step.gap) < 0.012 && tool.d.dot(DOWN) > 0.985;
            if ((there && now - stepStart > step.hold) || now - stepStart > 2600) {
                queue.shift();
                stepStart = 0;
                step.then?.();
            }
        }

        // ---- presenting a project ----
        const AWAY = Math.PI / 2 - 0.22;
        function present(dt) {
            if (stage.phase === 'away') {
                if (k > 0.55) {
                    stage.shown = stage.goal;
                    stage.phase = 'fetch';
                    stage.t = 0;
                }
            } else if (stage.phase === 'fetch') {
                stage.t += dt;
                if (k <= 0.55) stage.phase = 'away';
                else if (stage.t > 0.35 && Math.abs(tool.yaw - AWAY) < 0.35 || stage.t > 1) {
                    stage.phase = 'in';
                    stage.t = 0;
                    stage.shown = stage.goal;
                }
            } else {
                const leave = stage.goal !== stage.shown || k <= 0.55;
                if (stage.phase !== 'out' && leave) {
                    stage.phase = 'out';
                    stage.from = stage.swing;
                    stage.t = 0;
                }
                stage.t += dt;
                if (stage.phase === 'out') {
                    const t = clamp(stage.t / 0.4, 0, 1);
                    stage.swing = mix(stage.from, 1, t * t * (2 - t));
                    if (t === 1 && stage.hidden) {
                        stage.shown = stage.goal;
                        stage.phase = k > 0.55 ? 'in' : 'away';
                        stage.t = 0;
                    }
                } else if (stage.phase === 'in') {
                    const t = clamp(stage.t / 0.62, 0, 1);
                    stage.swing = 1 - (1 - (1 - t) ** 3);
                    if (t === 1) stage.phase = 'hold';
                }
            }
            if (stage.phase === 'away' || stage.phase === 'fetch') stage.swing = 1;
            handle.visible = stage.phase === 'in' || stage.phase === 'out' || stage.phase === 'hold';
        }
        function stagePose() {
            const { cx, top } = panelBox(panels[Math.max(0, stage.shown)]);
            // where the top of the clip is on screen, on the plane through the base that faces us
            const n = V().setFromMatrixColumn(camera.matrixWorld, 2);
            n.y = 0;
            sheet.setFromNormalAndCoplanarPoint(n.normalize(), V());
            castTo(sheet, cx, top, out);
            const lift = 0.07 * clamp((marks.here || 0), -1, 1);
            const radius = Math.hypot(out.x, out.z) * mix(1, 0.86, stage.swing);
            const angle = mix(Math.atan2(-out.z, out.x), AWAY, stage.swing);
            const full = angle < 0 ? angle + Math.PI * 2 : angle;
            want.p.set(Math.cos(full) * radius, out.y + STEM + lift + 0.1 * stage.swing, -Math.sin(full) * radius);
            want.d.copy(DOWN);
            want.gap = handle.visible ? 0.05 : 0.16;
            want.speed = 15;
        }

        // the clip is a normal page element, drawn with the same projection as the arm
        const right = V(), up = V(), normal = V(), corner = V();
        const toPixels = new T.Matrix4(), panelMatrix = new T.Matrix4(), tiltQ = new T.Quaternion(), basis = new T.Matrix4();
        function hangPanel(dt) {
            const visible = handle.visible;
            const angle = tool.yaw;
            // the clip lags a little behind the arm, like something that hangs
            const speed = clamp((angle - (stage.lastYaw ?? angle)) / Math.max(dt, 0.004), -8, 8);
            stage.lastYaw = angle;
            const push1 = (speed - stage.lastSpeed) * 0.34;
            stage.lastSpeed = speed;
            stage.tiltV += push1 - (stage.tilt * 90 + stage.tiltV * 7) * dt;
            stage.tilt = clamp(stage.tilt + stage.tiltV * dt, -0.7, 0.7);
            const sway = clamp((view.az - (stage.lastAz ?? view.az)) * 14 + (tool.v.y || 0) * 0.02, -0.4, 0.4);
            stage.lastAz = view.az;
            stage.rollV += sway - (stage.roll * 60 + stage.rollV * 6) * dt;
            stage.roll = clamp(stage.roll + stage.rollV * dt, -0.3, 0.3);

            right.set(-Math.cos(angle), 0, Math.sin(angle));
            up.set(0, 1, 0);
            normal.crossVectors(right, up);
            tiltQ.setFromAxisAngle(right, stage.tilt);
            up.applyQuaternion(tiltQ);
            normal.applyQuaternion(tiltQ);
            tiltQ.setFromAxisAngle(normal, stage.roll);
            up.applyQuaternion(tiltQ);
            right.applyQuaternion(tiltQ);

            basis.makeBasis(right, up, normal);
            handle.position.copy(tool.p);
            handle.quaternion.setFromRotationMatrix(basis);

            const toCamera = camera.position.clone().sub(tool.p).normalize();
            stage.hidden = !visible || normal.dot(toCamera) < 0.02;
            panels.forEach((panel, i) => {
                const on = !stage.hidden && i === stage.shown;
                if (panel.on !== on) {
                    panel.on = on;
                    panel.held = on;
                    panel.box.style.visibility = on ? 'visible' : 'hidden';
                    panel.update();
                }
                if (!on) return;
                const size = panelBox(panel);
                if (panel.w !== size.w) {
                    panel.w = size.w;
                    panel.box.style.width = `${size.w}px`;
                    panel.box.style.height = `${size.h}px`;
                }
                const unit = 1 / view.s;
                corner.copy(tool.p).addScaledVector(up, -STEM).addScaledVector(right, -size.w / 2 * unit);
                panelMatrix.makeBasis(right.clone().multiplyScalar(unit), up.clone().multiplyScalar(-unit), normal).setPosition(corner);
                toPixels.set(W / 2, 0, 0, W / 2, 0, -H / 2, 0, H / 2, 0, 0, 1, 0, 0, 0, 0, 1)
                    .multiply(camera.projectionMatrix).multiply(camera.matrixWorldInverse).multiply(panelMatrix);
                const m = toPixels.elements;
                const scale = m[15];
                m[2] = m[6] = m[14] = 0;
                m[10] = scale;
                panel.box.style.transform = `matrix3d(${m.map(v => (v / scale).toFixed(7)).join(',')})`;
            });
        }

        // ---- one frame ----
        const dNow = V(), step3 = V(), aim = V();
        function advance(dt, now) {
            pop = Math.min(1, pop + dt * 2.6);
            const grown = 1 - (1 - pop) ** 3;
            arm.root.scale.setScalar(Math.max(0.001, grown));

            applyView();
            const presenting = slot.kind === 'stage' && (k > 0.5 || handle.visible);
            if (slot.kind === 'stage') present(dt);
            if (presenting) {
                if (queue.length || held) resetBlocks();
                stagePose();
            } else if (queue.length) runQueue(now);
            else follow(now);

            // go round the base, never across it
            aim.copy(want.p);
            const from = Math.atan2(-tool.p.z, tool.p.x);
            const round = Math.atan2(Math.sin(R.facing(want.p.x, want.p.z) - from), Math.cos(R.facing(want.p.x, want.p.z) - from));
            if (Math.abs(round) > 0.9) {
                const radius = Math.max(1.15, (Math.hypot(tool.p.x, tool.p.z) + Math.hypot(want.p.x, want.p.z)) / 2);
                const angle = from + Math.sign(round) * 0.9;
                want.speed = Math.max(want.speed, 6);
                aim.set(Math.cos(angle) * radius, Math.max(want.p.y, 1), -Math.sin(angle) * radius);
            }

            // critically damped follow, so the arm starts and stops gently
            const rate = want.speed;
            const steps = Math.max(1, Math.ceil(dt / 0.02));
            const h = dt / steps;
            for (let i = 0; i < steps; i++) {
                step3.copy(aim).sub(tool.p).multiplyScalar(rate * rate).addScaledVector(tool.v, -2 * rate);
                tool.v.addScaledVector(step3, h);
                tool.p.addScaledVector(tool.v, h);
            }
            const turn = 1 - Math.exp(-dt * Math.min(12, rate * 1.1));
            dNow.copy(want.d);
            if (dNow.dot(tool.d) < -0.95) dNow.z += 0.4;
            tool.d.lerp(dNow, turn).normalize();
            tool.gap = mix(tool.gap, want.gap, 1 - Math.exp(-dt * 22));

            const across = presenting ? { x: Math.cos(tool.yaw), y: 0, z: -Math.sin(tool.yaw) } : null;
            const pose = R.solve(tool.p, tool.d, across, tool.yaw, tool.roll);
            tool.yaw = pose.yaw;
            tool.roll = mix(tool.roll, pose.roll, 1 - Math.exp(-dt * 14));
            pose.roll = tool.roll;
            arm.setPose(pose);
            arm.setGrip(tool.gap);
            arm.root.updateMatrixWorld(true);
            if (slot.kind === 'stage') hangPanel(dt);

            blocks.forEach(block => {
                const { mesh, spot: shade } = block;
                if (block === held) {
                    const m = arm.joints.roll.matrixWorld.clone().multiply(heldOffset);
                    m.decompose(mesh.position, mesh.quaternion, step3);
                } else if (block.hop) {
                    block.hop.t += dt * 1.8;
                    const t = clamp(block.hop.t, 0, 1);
                    mesh.position.lerpVectors(block.hop.from, block.home, t * t * (3 - 2 * t));
                    mesh.position.y += Math.sin(t * Math.PI) * 0.7;
                    mesh.rotation.y = mix(block.hop.turn, R.facing(block.home.x, block.home.z), t);
                    if (t === 1) { block.hop = null; count(); }
                }
                block.swell = mix(block.swell, block === hovered ? 1 : 0, 0.2);
                mesh.scale.setScalar(1 + block.swell * 0.09);
                shade.position.set(mesh.position.x, 0.005, mesh.position.z);
                shade.visible = mesh.position.y < 0.6 && block.slot < 0;
            });
        }

        // ---- running ----
        let raf = 0, last = 0, onScreen = false, slow = 0, frames = 0, spent = 0, still = 0;
        let ratio = Math.min(window.devicePixelRatio || 1, 2);
        function frame(now) {
            raf = 0;
            if (!onScreen || document.hidden || !slot) return;
            const dt = clamp((now - last) / 1000 || 0.016, 0.001, 0.05);
            // lower the resolution when the device cannot keep up
            if (now - last < 400) { spent += now - last; frames++; }
            if (frames === 40 || spent > 1500) {
                // still far too slow at the lowest setting: show the still picture instead
                if (slow === 4 && spent / frames > 90) return retire();
                if (spent / frames > 26 && slow < 4) {
                    slow++;
                    ratio = Math.max(0.6, ratio * 0.75);
                    renderer.setPixelRatio(ratio);
                    renderer.setSize(W, H, false);
                }
                frames = spent = 0;
            }
            last = now;
            readScroll(dt);
            advance(dt, now);
            renderer.render(scene, camera);
            // while a clip is simply being held nothing moves, so stop drawing
            const resting = stage.phase === 'hold' && tool.v.length() < 0.002 && Math.abs(stage.tilt) + Math.abs(stage.tiltV) < 0.003
                && Math.abs(stage.roll) + Math.abs(stage.rollV) < 0.003 && slot.kind === 'stage' && marks.kGoal === k;
            still = resting ? still + 1 : 0;
            if (still < 30) wake();
        }
        // something changed: draw again even if the arm was resting
        function poke() {
            still = 0;
            wake();
        }
        function wake() {
            if (raf || !onScreen || document.hidden || !slot) return;
            if (performance.now() - last > 300) last = performance.now() - 16;
            raf = requestAnimationFrame(frame);
        }

        // ---- scroll ----
        function readScroll(dt) {
            const y = window.scrollY;
            marks.kGoal = slot.kind === 'stage' ? smooth(marks.hero * 0.1, marks.hero * 0.62, y) : 0;
            k = Math.abs(marks.kGoal - k) < 0.002 ? marks.kGoal : mix(k, marks.kGoal, 1 - Math.exp(-dt * 9));
            const middle = y + window.innerHeight / 2;
            let best = 0, near = Infinity;
            marks.steps.forEach((step, i) => {
                const distance = Math.abs(step.middle - middle);
                if (distance < near) { near = distance; best = i; }
            });
            stage.goal = best;
            const step = marks.steps[best];
            marks.here = step ? (step.middle - middle) / step.height : 0;
        }
        const slots = [
            { box: $('#stage'), kind: 'stage' },
            { box: $('#rigView'), kind: 'rig' },
            ...$$('.perch').map(box => ({ box, kind: 'perch' })),
            { box: $('#contactRig'), kind: 'contact' }
        ];
        function moveTo(next) {
            if (slot === next) return;
            slot = next;
            // whatever was being presented stays behind
            handle.visible = false;
            stage.phase = 'away';
            stage.hidden = true;
            panels.forEach(panel => {
                if (!panel.on) return;
                panel.on = panel.held = false;
                panel.box.style.visibility = 'hidden';
                panel.update();
            });
            if (slot.kind === 'stage') k = smooth(marks.hero * 0.1, marks.hero * 0.62, window.scrollY);
            slot.box.prepend(canvas);
            hovered = null;
            document.body.classList.remove('can-grab');
            queue.length = 0;
            if (held) resetBlocks();
            if (slot.kind === 'perch' || slot.kind === 'contact') {
                pop = 0;
                tool.p.set(-0.7, 1.2, 0.8);
                tool.v.set(0, 0, 0);
            }
            pointer.at = -1e9;
            resize();
        }
        function resize() {
            W = slot.box.clientWidth || 1;
            H = slot.box.clientHeight || 1;
            renderer.setPixelRatio(ratio);
            renderer.setSize(W, H, false);
            view.fresh = true;
            poke();
        }
        // pick the slot that is on screen; positions are cached by measure()
        function choose() {
            if (!slots.length) return;
            const top = window.scrollY, bottom = top + window.innerHeight, middle = (top + bottom) / 2;
            let best = null, near = Infinity;
            marks.slots.forEach(item => {
                if (item.end < top || item.top > bottom) return;
                const distance = middle < item.top ? item.top - middle : middle > item.end ? middle - item.end : 0;
                if (distance < near) { near = distance; best = item.slot; }
            });
            onScreen = Boolean(best);
            if (best) moveTo(best);
            poke();
        }
        function measure() {
            const wasWide = wide;
            wide = media('(min-width: 1000px) and (min-height: 560px)');
            root.classList.toggle('stage-on', wide);
            if (wide !== wasWide) {
                panels.forEach((panel, i) => {
                    if (wide) stagePanels.append(panel.box);
                    else {
                        $('.step__media', steps[i]).append(panel.box);
                        panel.box.removeAttribute('style');
                        const media = panel.video || $('img', panel.box);
                        panel.box.style.setProperty('--w', media.getAttribute('width'));
                        panel.box.style.setProperty('--h', media.getAttribute('height'));
                    }
                    panel.held = !wide;
                    panel.on = undefined;
                    panel.w = 0;
                    panel.update();
                });
                handle.visible = false;
                stage.phase = 'away';
            }
            marks.hero = $('#top').offsetHeight;
            marks.steps = steps.map(step => ({ middle: pageTop(step) + step.offsetHeight / 2, height: step.offsetHeight }));
            const arc = $('#arc');
            marks.slots = slots.filter(s => s.box.offsetWidth > 0 && (s.kind === 'contact' || (s.kind === 'stage') === wide)).map(s => {
                const area = s.kind === 'stage' ? arc : s.box;
                s.top = pageTop(area);
                return { slot: s, top: s.top, end: s.top + area.offsetHeight };
            });
            if (slot && (slot.box.clientWidth !== W || slot.box.clientHeight !== H)) resize();
            choose();
        }
        window.addEventListener('scroll', choose, { passive: true });
        document.addEventListener('visibilitychange', wake);
        // give the page back its still picture and its normal layout
        function retire() {
            if (!rig) return;
            onScreen = false;
            slot = null;
            slots.length = 0;
            wide = false;
            root.classList.remove('rig-on', 'stage-on');
            document.body.classList.remove('can-grab');
            panels.forEach((panel, i) => {
                $('.step__media', steps[i]).append(panel.box);
                ['transform', 'visibility', 'width', 'height'].forEach(name => panel.box.style.removeProperty(name));
                panel.held = true;
                panel.update();
            });
            canvas.remove();
            rig = null;
        }
        canvas.addEventListener('webglcontextlost', retire);

        root.classList.add('rig-on');
        return {
            measure,
            setTheme(dark) {
                spotMaterial.opacity = dark ? 0.9 : 0.55;
                scene.environmentIntensity = dark ? 0.7 : 0.85;
                poke();
            },
            nod() {
                nodUntil = performance.now() + 900;
                pinchUntil = performance.now() + 300;
                poke();
            }
        };
    }

    try {
        rig = createRig();
    } catch (error) {
        root.classList.remove('rig-on', 'stage-on');
        rig = without('The interactive arm could not start, so this is a still picture of it.');
    }
    applyTheme(root.classList.contains('darkmode'));

    // ---------------- layout and scroll ----------------
    let routeFrame = 0;
    function routeTick() {
        routeFrame = drawRoute(false) ? requestAnimationFrame(routeTick) : 0;
    }
    window.addEventListener('scroll', () => {
        if (!routeFrame) routeFrame = requestAnimationFrame(routeTick);
        header.classList.toggle('is-stuck', window.scrollY > 12);
    }, { passive: true });
    const header = $('#siteHeader');

    let resizeTimer = 0;
    function layout() {
        rig?.measure();
        layoutRoute();
        drawGraph();
    }
    layout();
    window.addEventListener('load', layout);
    document.fonts?.ready.then(layout);
    new ResizeObserver(() => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(layout, 120);
    }).observe(document.body);
    window.addEventListener('resize', () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(layout, 120);
    });

    // the tab of the project on screen
    const tabs = $$('.tab');
    const stepWatcher = new IntersectionObserver(entries => entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        tabs.forEach(tab => tab.classList.toggle('is-here', tab.getAttribute('href') === `#${entry.target.id}`));
    }), { rootMargin: '-45% 0px -45% 0px' });
    steps.forEach(step => stepWatcher.observe(step));

    $('#copyrightYear').textContent = `2024-${new Date().getFullYear()}`;
})();
