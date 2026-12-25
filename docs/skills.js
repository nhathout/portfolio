// Skills. The list of tools is in index.html and works without this file; here it gets its small
// pictures, its links open a project in place, and a tool pointed at lights up its cube.
// Under it, the toolbox: the same tools as 3D logo cubes. On a laptop it lies open beside a card
// that says where a tool was used; on phones and tablets it waits behind one button.
// Nothing here rates how good I am at something: the places it was used are the evidence.
(() => {
    const kit = window.PixelKit;
    const reducedMotion = kit?.reducedMotion ?? window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    // ---------------------------------------------------------------------
    //  Data
    // ---------------------------------------------------------------------
    const CATEGORIES = [
        { id: 'hardware', label: 'Embedded & Robotics' },
        { id: 'software', label: 'Programming & AI' },
        { id: 'platforms', label: 'Platforms & OS' }
    ];

    // Roles point at stops on the timeline, by their data-role in index.html.
    const ROLES = {
        urAi: 'UR · AI Engineer Intern',
        urRd: 'UR · R&D Intern ’24',
        urAp: 'UR · Apprentice',
        umg: 'UMG · Lead Software Engineer'
    };

    // uses: 'p:<projectId>' a project · 'f' BROS2 · 'r:<role>' a job · 'a:<id>' a place on the page
    // Keep the list in index.html in step.
    const SKILLS = [
        { id: 'ur', name: 'Universal Robots', category: 'hardware', type: 'Robot', href: 'https://www.universal-robots.com/', img: 'assets/opt/ur_logo.webp',
            blurb: 'Collaborative robot arms (cobots).',
            uses: ['p:thesis', 'r:urAi', 'r:urRd', 'r:urAp'] },
        { id: 'ros2', name: 'ROS 2', category: 'hardware', type: 'Middleware', href: 'https://www.ros.org/', img: 'assets/opt/ros_logo.webp',
            blurb: 'Robot middleware: nodes, topics, and real-time messaging.',
            uses: ['p:pollux', 'f', 'r:urRd'] },
        { id: 'nvidia', name: 'NVIDIA', category: 'hardware', type: 'Hardware', href: 'https://learn.nvidia.com/courses/course-detail?course_id=course-v1:DLI+S-FX-01+V1', img: 'assets/opt/nvidia.webp',
            blurb: 'GPUs, Jetson edge computers, and robotics libraries like Nvblox and cuVSLAM.',
            uses: ['r:urRd', 'r:urAp', 'f'] },
        { id: 'raspberrypi', name: 'Raspberry Pi', category: 'hardware', type: 'Hardware', href: 'https://www.raspberrypi.org/', img: 'assets/opt/raspi_logo.webp',
            blurb: 'Tiny Linux computers for robots and gadgets.',
            uses: ['p:trashformerpro', 'p:pollux', 'f'] },
        { id: 'beaglebone', name: 'BeagleBone', category: 'hardware', type: 'Hardware', href: 'https://www.beagleboard.org/', img: 'assets/opt/beaglebone_logo.webp',
            blurb: 'Single-board Linux computers with real-time I/O.',
            uses: ['p:tiltgolf'] },
        { id: 'espressif', name: 'ESP32', category: 'hardware', type: 'Hardware', href: 'https://www.espressif.com/', img: 'assets/opt/espressif.webp',
            blurb: 'Espressif microcontrollers with Wi-Fi and Bluetooth built in.',
            uses: ['p:pira', 'p:smartpill'] },
        { id: 'arduino', name: 'Arduino', category: 'hardware', type: 'Hardware', href: 'https://www.arduino.cc/', img: 'assets/opt/arduino.webp',
            blurb: 'Microcontroller boards for fast hardware prototypes.',
            uses: ['f'] },
        { id: 'intel', name: 'Intel RealSense', category: 'hardware', type: 'Sensor', href: 'https://github.com/realsenseai/librealsense', img: 'assets/opt/intel_logo.webp',
            blurb: 'Depth cameras and SDK for 3D perception.', uses: [] },
        { id: 'orbbec', name: 'Orbbec', category: 'hardware', type: 'Sensor', href: 'https://www.orbbec.com/developers/orbbec-sdk/', img: 'assets/images/orbbec_logo.png',
            blurb: '3D depth cameras and SDK.', uses: [] },
        { id: 'ros', name: 'ROS', category: 'hardware', type: 'Middleware', href: 'https://www.ros.org/', img: 'assets/opt/ros1_logo.webp',
            blurb: 'The original Robot Operating System.', uses: [] },

        { id: 'python', name: 'Python', category: 'software', type: 'Language', href: 'https://www.python.org/', img: 'assets/opt/python_logo.webp',
            blurb: 'The multitool: scripting, ML, and robot glue code.',
            uses: ['p:sunny', 'p:trashformerpro', 'p:trashformer', 'p:pixelpose', 'p:supertuxsmart', 'p:detectron2-attention', 'p:chatsheets', 'p:smart-home-api', 'p:pyp2pchat', 'f', 'r:urRd'] },
        { id: 'c', name: 'C', category: 'software', type: 'Language', href: 'https://en.cppreference.com/w/c', img: 'assets/opt/c_logo.webp',
            blurb: 'Close to the metal: firmware, drivers, and embedded loops.',
            uses: ['p:tiltgolf', 'p:pira'] },
        { id: 'cpp', name: 'C++', category: 'software', type: 'Language', href: 'https://isocpp.org/', img: 'assets/opt/cplus_logo.webp',
            blurb: 'Performance-critical code, from algorithms to robotics stacks.',
            uses: ['p:huffman', 'p:tiltgolf', 'r:urRd'] },
        { id: 'csharp', name: 'C#', category: 'software', type: 'Language', href: 'https://dotnet.microsoft.com/en-us/languages/csharp', img: 'assets/opt/csharp_logo.webp',
            blurb: 'The .NET language behind a lot of desktop and industrial software.',
            uses: ['r:umg'] },
        { id: 'tensorflow', name: 'TensorFlow', category: 'software', type: 'Framework', href: 'https://www.tensorflow.org/', img: 'assets/opt/tensorflow.webp',
            blurb: 'Google’s machine-learning framework.', uses: [] },
        { id: 'pytorch', name: 'PyTorch', category: 'software', type: 'Framework', href: 'https://pytorch.org/', img: 'assets/opt/pytorch.webp',
            blurb: 'The deep-learning framework most research models are written in.',
            uses: ['p:pixelpose', 'p:detectron2-attention'] },
        { id: 'matlab', name: 'MATLAB', category: 'software', type: 'Tool', href: 'https://www.mathworks.com/products/matlab.html', img: 'assets/opt/matlab.webp',
            blurb: 'Numerical computing for signals, control, and linear algebra.', uses: [] },
        { id: 'javascript', name: 'JavaScript', category: 'software', type: 'Language', href: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript', img: 'assets/opt/javascript.webp',
            blurb: 'The language of the web, in the browser and in Node.js.',
            uses: ['p:personal-portfolio', 'p:editorial-portfolio', 'p:umgtinc-website', 'p:pira'] },
        { id: 'typescript', name: 'TypeScript', category: 'software', type: 'Language', href: 'https://www.typescriptlang.org/', img: 'assets/images/skills/typescript.svg',
            blurb: 'JavaScript with types, for apps that need to hold together as they grow.',
            uses: ['f'] },
        { id: 'react', name: 'React', category: 'software', type: 'Library', href: 'https://react.dev/', img: 'assets/images/skills/react.svg',
            blurb: 'Component-based UI library.',
            uses: ['f'] },
        { id: 'sqlite', name: 'SQLite', category: 'software', type: 'Database', href: 'https://sqlite.org/', img: 'assets/opt/sqlite_logo.webp',
            blurb: 'A whole SQL database in a single file.',
            uses: ['p:chatsheets'] },
        { id: 'fastapi', name: 'FastAPI', category: 'software', type: 'Framework', href: 'https://fastapi.tiangolo.com/', img: 'assets/opt/fastapi_logo.webp',
            blurb: 'Fast, typed Python web APIs.',
            uses: ['p:smart-home-api'] },
        { id: 'html', name: 'HTML', category: 'software', type: 'Language', href: 'https://developer.mozilla.org/en-US/docs/Web/HTML', img: 'assets/opt/html_logo.webp',
            blurb: 'The structure of every web page.',
            uses: ['p:personal-portfolio', 'p:editorial-portfolio', 'p:umgtinc-website', 'p:mias-portfolio'] },
        { id: 'css', name: 'CSS', category: 'software', type: 'Language', href: 'https://developer.mozilla.org/en-US/docs/Web/CSS', img: 'assets/opt/css_logo.webp',
            blurb: 'Layout, color, and motion for the web.',
            uses: ['p:personal-portfolio', 'p:editorial-portfolio', 'p:umgtinc-website', 'p:mias-portfolio'] },
        { id: 'opencv', name: 'OpenCV', category: 'software', type: 'Library', href: 'https://opencv.org/', img: 'assets/images/skills/opencv.svg',
            blurb: 'The classic computer-vision toolkit.', uses: ['p:trashformer'] },
        { id: 'pytest', name: 'pytest', category: 'software', type: 'Tool', href: 'https://docs.pytest.org/', img: 'assets/images/skills/pytest.svg',
            blurb: 'Python’s go-to testing framework.',
            uses: ['p:sunny', 'p:smart-home-api'] },
        { id: 'java', name: 'Java', category: 'software', type: 'Language', href: 'https://www.java.com/', img: 'assets/opt/java_logo.webp',
            blurb: 'Object-oriented and everywhere, courtesy of the JVM.', uses: [] },

        { id: 'github', name: 'GitHub', category: 'platforms', type: 'Platform', href: 'https://github.com/nhathout', img: 'assets/images/github_logo.png',
            blurb: 'Where the code lives (and where this site is hosted).',
            uses: ['p:personal-portfolio', 'p:editorial-portfolio', 'r:umg'] },
        { id: 'git', name: 'Git', category: 'platforms', type: 'Tool', href: 'https://git-scm.com/', img: 'assets/images/git_logo.png',
            blurb: 'Version control for everything.',
            uses: ['p:personal-portfolio', 'r:umg'] },
        { id: 'githubactions', name: 'GitHub Actions', category: 'platforms', type: 'CI / CD', href: 'https://github.com/features/actions', img: 'assets/images/skills/githubactions.svg',
            blurb: 'Pipelines that test and ship on every push.',
            uses: ['f', 'p:editorial-portfolio'] },
        { id: 'docker', name: 'Docker', category: 'platforms', type: 'Tool', href: 'https://www.docker.com/', img: 'assets/images/docker_logo.png',
            blurb: 'Containers: the same environment everywhere.',
            uses: ['r:urRd', 'f'] },
        { id: 'onshape', name: 'Onshape', category: 'platforms', type: 'CAD', href: 'https://www.onshape.com/', img: 'assets/opt/onshape.webp',
            blurb: 'Browser-based CAD for designing parts.',
            uses: ['a:aboutQuests'] },
        { id: 'bambu', name: 'Bambu Lab', category: 'platforms', type: 'Hardware', href: 'https://bambulab.com/en-us', img: 'assets/opt/bambulablogo.webp',
            blurb: 'Fast, reliable 3D printers.',
            uses: ['a:aboutQuests'] },
        { id: 'godot', name: 'Godot', category: 'platforms', type: 'Engine', href: 'https://godotengine.org/', img: 'assets/images/skills/godot.svg',
            blurb: 'Open-source engine for 2D and 3D games.',
            uses: ['p:untitled-game'] },
        { id: 'electron', name: 'Electron', category: 'platforms', type: 'Framework', href: 'https://www.electronjs.org/', img: 'assets/images/skills/electron.svg',
            blurb: 'Desktop apps built with web technology.',
            uses: ['f'] },
        { id: 'unreal', name: 'Unreal Engine 5', category: 'platforms', type: 'Engine', href: 'https://www.unrealengine.com/en-US/unreal-engine-5', img: 'assets/opt/ur5.webp',
            blurb: 'High-end real-time 3D engine.', uses: [] },
        { id: 'ubuntu', name: 'Ubuntu', category: 'platforms', type: 'OS', href: 'https://ubuntu.com/', img: 'assets/opt/ubuntu_logo.webp',
            blurb: 'The Linux distribution most of robotics runs on.', uses: [] },
        { id: 'windows', name: 'Windows', category: 'platforms', type: 'OS', href: 'https://www.microsoft.com/windows', img: 'assets/opt/windows_logo.webp',
            blurb: 'Microsoft’s desktop OS.', uses: ['p:sunny', 'f'] },
        { id: 'macos', name: 'macOS', category: 'platforms', type: 'OS', href: 'https://www.apple.com/macos/', img: 'assets/opt/macos_logo.webp',
            blurb: 'Apple’s desktop OS.', uses: ['f'] },
        { id: 'linux', name: 'Linux', category: 'platforms', type: 'OS', href: 'https://www.kernel.org/', img: 'assets/opt/linux_logo.webp',
            blurb: 'The kernel under robots, servers, and single-board computers.',
            uses: ['f', 'p:tiltgolf'] }
    ];

    const ANCHORS = {
        aboutQuests: '3D printing & CAD, a hobby'
    };

    // ---------------------------------------------------------------------
    //  Where a tool was used
    // ---------------------------------------------------------------------
    const byId = new Map(SKILLS.map(skill => [skill.id, skill]));

    function openProject(id) {
        if (window.openProjectDialog) window.openProjectDialog(id);
        else document.getElementById(id === 'bros2' ? 'featured-bros2' : `p-${id}`)?.scrollIntoView();
    }

    // the arm on the workbench fetches the 3D print, once the page has got there
    const fetchHobby = name => setTimeout(() => window.armLab?.pick(name), reducedMotion ? 0 : 900);

    // The places behind a tool's `uses`, leaving out what is not on the page.
    function placesOf(skill) {
        const projects = window.projectEntries || [];
        return skill.uses.map(ref => {
            const [kind, key] = ref.split(':');
            if (kind === 'p') {
                const project = projects.find(({ id }) => id === key);
                return project && { mark: '▸', label: project.title, name: 'Open the project', go: () => openProject(key) };
            }
            if (kind === 'f') {
                const title = document.getElementById('featuredTitle')?.textContent.trim();
                return title && { mark: '▸', label: title, name: 'Open the project', go: () => openProject('bros2') };
            }
            if (kind === 'r') {
                return document.querySelector(`.stop[data-role="${key}"]`) && {
                    mark: '◆', cls: ' is-job', label: ROLES[key], name: 'Show on the timeline',
                    go: () => document.dispatchEvent(new CustomEvent('timeline:show', { detail: key }))
                };
            }
            const place = document.getElementById(key);
            return place && {
                mark: '♦', cls: ' is-hobby', label: ANCHORS[key], name: 'Go to',
                go() {
                    place.scrollIntoView();
                    fetchHobby('making');
                }
            };
        }).filter(Boolean);
    }

    // ---------------------------------------------------------------------
    //  The list
    // ---------------------------------------------------------------------
    const list = document.querySelector('.skills-list');
    const ICONS = {
        arm: ['..kkkk.....', '.koooookk..', '.kowokkook.', '.koook.kook', '..kok..kkkk', '..kok..k..k', '..kok..k..k', '.kkokk.....', 'kDDDDDk....', 'kGGGGGk....', 'kkkkkkk....'],
        eye: ['...........', '...kkkkk...', '.kkwwwwwkk.', 'kwwwssswwwk', 'kwwsnnnswwk', 'kwwsnwnswwk', 'kwwsnnnswwk', 'kwwwssswwwk', '.kkwwwwwkk.', '...kkkkk...', '...........'],
        chip: ['..k.k.k.k..', '.kkkkkkkkk.', 'kkgggggggkk', '.kgQQQQQgk.', 'kkgQDDDQgkk', '.kgQDyDQgk.', 'kkgQDDDQgkk', '.kgQQQQQgk.', 'kkgggggggkk', '.kkkkkkkkk.', '..k.k.k.k..'],
        code: ['kkkkkkkkkkk', 'kLLLLLyLRLk', 'kkkkkkkkkkk', 'knnnnnnnnnk', 'knlnnnnnnnk', 'knnlnnnnnnk', 'knnnlnnnnnk', 'knnlnnnnnnk', 'knlnncccnnk', 'knnnnnnnnnk', 'kkkkkkkkkkk'],
        box: ['...........', '...kkkkk...', '...kyyyk...', '...kyoyk...', '...kyyyk...', 'kkkkkkkkkkk', 'kssskkkgggk', 'ksbsk.kgtgk', 'kssskkkgggk', 'kkkkkkkkkkk', '...........']
    };

    // ---------------------------------------------------------------------
    //  The toolbox: elements and state
    // ---------------------------------------------------------------------
    const panel = document.getElementById('skillsPanel');
    const opener = document.getElementById('skillsOpen');
    const box = document.getElementById('skillsBox');
    const tabsEl = document.getElementById('skillsTabs');
    const grid = document.getElementById('skillsGrid');
    const info = document.getElementById('skillsInfo');
    const heard = document.getElementById('skillsHeard');
    if (!list || !panel || !grid) return;

    const FACES = ['front', 'back', 'right', 'left', 'top', 'bottom'];
    const wide = window.matchMedia('(min-width: 1021px)');     // as in skills.css: open, with the card beside it
    const coarse = window.matchMedia('(pointer: coarse)');
    let at = 0;                 // the tab that is open
    let built = false;
    let shown = null;           // the tool on the card
    let preview = null;         // the cube a finger pressed once
    let previewTimer = 0;
    let turning = 0;
    let swipeSpent = false;
    let lastWheelAt = -Infinity;

    const cubeOf = id => grid.querySelector(`.skill-link[data-skill="${id}"]`);
    const cubes = () => Array.from(grid.children);
    const make = (tag, cls, text) => {
        const el = document.createElement(tag);
        if (cls) el.className = cls;
        if (text) el.textContent = text;
        return el;
    };

    // ---------------------------------------------------------------------
    //  The chest: shut, a jump, half open, open, with a few sparks
    // ---------------------------------------------------------------------
    const BODY = ['.DMMMMMyyMMMMMD.', '.DmmmmyDDymmmmD.', '.DmzzzyyyyzzzmD.', '.DmmmmmmmmmmmmD.', '.DmzzzzzzzzzzmD.', '.DMMMMMMMMMMMMD.', '.DDDDDDDDDDDDDD.'];
    const LID = ['..DDDDDDDDDDDD..', '.DMmmmmmmmmmmMD.', '.DmzzzzzzzzzzmD.'];
    const GOLD = ['.DyywyyycyyyyyD.', '.DykyyyyyyyykyD.'];
    const EDGE = ['.DDDDDDDDDDDDDD.'];
    const NONE = '................';
    const air = n => Array(n).fill(NONE);
    const CHEST = [                                                    // 16 x 20, the chest stands at the bottom
        [...air(10), ...LID, ...BODY],
        [...air(8), ...LID, ...EDGE, GOLD[0], ...BODY],
        [...air(6), ...LID, '.DMMMMMyyMMMMMD.', ...EDGE, ...GOLD, ...BODY]
    ];
    const SPARKS = [[4, -0.5, 'y'], [7, -0.1, 'c'], [9, 0.2, 'w'], [11, 0.5, 'y'], [6, -0.9, 'o'], [10, 0.9, 'l']];
    // [picture, lifted by, how far the sparks are], 80 ms each
    const OPENING = [[0, 1], [0, 0], [1, 0], [2, 0, 1], [2, 0, 3], [2, 0, 5], [2, 0, 6], [2, 0]];
    const SHUTTING = [[1, 0], [0, 0]];

    function chestIn(holder) {
        if (!holder || !kit) return null;
        const canvas = kit.canvasFor(CHEST[0]);
        let timer = 0;
        holder.append(canvas);
        const draw = ([picture, up = 0, far = 0]) => kit.redraw(canvas, ctx => {
            kit.paint(ctx, CHEST[picture], 0, -up);
            if (!far) return;
            SPARKS.forEach(([x, way, color], i) => {
                const y = 9 - far - (i % 3);
                if (y < 0) return;
                ctx.fillStyle = kit.PALETTE[color];
                ctx.fillRect(Math.round(x + way * far), y, 1, 1);
            });
        });
        return {
            still: open => draw([open ? 2 : 0]),
            play(open) {
                clearInterval(timer);
                const frames = open ? OPENING : SHUTTING;
                if (reducedMotion) {
                    draw(frames[frames.length - 1]);
                    return;
                }
                let i = 0;
                draw(frames[0]);
                timer = setInterval(() => {
                    i += 1;
                    draw(frames[i]);
                    if (i === frames.length - 1) clearInterval(timer);
                }, 80);
            }
        };
    }

    // ---------------------------------------------------------------------
    //  The card: what a tool is and where it was used
    // ---------------------------------------------------------------------
    let greeted = false;        // the chest on the empty card has opened

    function renderHint() {
        shown = null;
        cubes().forEach(link => link.classList.remove('is-shown'));
        const card = make('div', 'skills-info__box is-hint');
        const holder = make('span', 'skills-chest');
        holder.setAttribute('aria-hidden', 'true');
        chestIn(holder)?.still(greeted);
        card.append(holder, make('p', '', wide.matches && !coarse.matches
            ? 'Point at a cube to see where I’ve used it. Click it to visit the tool.'
            : 'Tap a cube to see where I’ve used it. Tap it again to visit the tool.'));
        info.replaceChildren(card);
    }

    // the chest opens the first time someone arrives
    function greet() {
        if (greeted) return;
        greeted = true;
        const holder = info.querySelector('.skills-chest');
        if (!holder) return;
        holder.replaceChildren();
        chestIn(holder)?.play(true);
    }

    function renderInfo(id) {
        const skill = byId.get(id);
        if (!skill || shown === id) return;
        shown = id;
        cubes().forEach(link => link.classList.toggle('is-shown', link.dataset.skill === id));

        const card = make('div', 'skills-info__box');
        const head = make('div', 'skills-info__head');
        const icon = make('img', 'skills-info__icon');
        icon.src = skill.img;
        icon.alt = '';
        const titles = make('div');
        const type = make('p', 'skills-info__type', `${skill.type} · `);
        const link = make('a', '', `${hostOf(skill)} ↗`);
        link.href = skill.href;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        type.append(link);
        titles.append(make('p', 'skills-info__name', skill.name), type);
        const close = make('button', 'skills-info__close', '×');
        close.type = 'button';
        close.setAttribute('aria-label', `Close the card about ${skill.name}`);
        close.addEventListener('click', putAway);
        head.append(icon, titles, close);

        const uses = make('div', 'skills-info__uses');
        const places = placesOf(skill);
        uses.append(make('span', '', places.length ? 'Used in' : 'Not in a project on this page yet.'));
        places.forEach(place => {
            const chip = make('button', `skills-use${place.cls || ''}`);
            chip.type = 'button';
            const mark = make('i', '', place.mark);
            mark.setAttribute('aria-hidden', 'true');
            chip.append(mark, place.label);
            chip.setAttribute('aria-label', `${place.label}. ${place.name}`);
            chip.addEventListener('click', place.go);
            uses.append(chip);
        });

        card.append(head, make('p', '', skill.blurb), uses);
        info.replaceChildren(card);
    }

    // the focus goes back to the cube, which would bring the card straight back
    let hush = false;
    function putAway() {
        const cube = cubeOf(shown);
        clearPreview();
        renderHint();
        hush = true;
        cube?.focus({ preventScroll: true });
        hush = false;
    }

    function hostOf(skill) {
        return new URL(skill.href).hostname.replace(/^www\./, '');
    }

    // ---------------------------------------------------------------------
    //  Tabs and cubes
    // ---------------------------------------------------------------------
    const tabs = CATEGORIES.map((category, i) => {
        const button = make('button', 'skills-tab chip px px--s', category.label);
        button.type = 'button';
        button.append(' ', make('small', '', String(SKILLS.filter(skill => skill.category === category.id).length)));
        button.addEventListener('click', () => turnTo(i));
        tabsEl.append(button);
        return button;
    });
    const markTabs = () => tabs.forEach((button, i) => button.setAttribute('aria-pressed', String(i === at)));

    function renderGrid() {
        clearPreview();
        const skills = SKILLS.filter(skill => skill.category === CATEGORIES[at].id);
        // two rows on a laptop, three for a long list on a narrow one
        grid.style.setProperty('--cols', Math.ceil(skills.length / 2));
        grid.style.setProperty('--cols-s', Math.ceil(skills.length / (skills.length > 14 ? 3 : 2)));
        grid.replaceChildren(...skills.map((skill, i) => {
            const link = make('a', 'skill-link');
            link.href = skill.href;
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
            link.dataset.skill = skill.id;
            link.tabIndex = i ? -1 : 0;      // one stop for the Tab key; the arrow keys do the rest
            const n = placesOf(skill).length;
            link.setAttribute('aria-label', `${skill.name}${n ? `, used in ${n} place${n > 1 ? 's' : ''} on this page` : ''}. Opens ${hostOf(skill)}`);

            const cube = make('div', 'skill-cube');
            cube.append(...FACES.map(side => {
                const face = make('div', `skill-face ${side}`);
                const img = make('img');
                img.loading = 'lazy';
                img.decoding = 'async';
                img.src = skill.img;
                img.alt = '';
                img.draggable = false;       // or a sideways swipe with a mouse drags the logo away
                face.append(img);
                return face;
            }));
            link.append(cube, make('span', 'skill-label', skill.name));
            return link;
        }));
        if (shown && byId.get(shown).category !== CATEGORIES[at].id) renderHint();
        else if (shown) cubeOf(shown)?.classList.add('is-shown');
    }

    function turnTo(next) {
        next = (next + CATEGORIES.length) % CATEGORIES.length;
        if (next === at) return;
        at = next;
        markTabs();
        clearTimeout(turning);
        grid.classList.remove('is-coming');
        if (reducedMotion) {
            renderGrid();
            return;
        }
        grid.classList.add('is-leaving');
        turning = setTimeout(() => {
            renderGrid();
            grid.classList.replace('is-leaving', 'is-coming');
            turning = setTimeout(() => grid.classList.remove('is-coming'), 300);
        }, 150);
    }

    // the cubes are some sixty pictures: made when the box is open and near the screen
    function build() {
        if (built) return;
        built = true;
        renderGrid();
    }

    // ---------------------------------------------------------------------
    //  Spinning: a cube spins while it is pointed at, focused, lit or pressed
    //  once, and eases in and out of the spin instead of jumping between the
    //  gentle wobble and the spin (which looked like a glitch, up to 115
    //  degrees in one frame). CSS leaves the spin to the .is-spinning class.
    // ---------------------------------------------------------------------
    const REST_POSE = 'rotateX(-14deg) rotateY(22deg) scale(0.92)';    // the wobble's first frame
    const SPIN_POSE = 'scale(1.08) rotateX(0deg) rotateY(0deg)';       // the spin's first frame
    const spinReasons = new WeakMap();
    const easeTimers = new WeakMap();

    function easeCube(cube, to, ms, done) {
        clearTimeout(easeTimers.get(cube));
        const from = getComputedStyle(cube).transform;
        cube.style.animation = 'none';
        cube.style.transition = 'none';
        cube.style.transform = from && from !== 'none' ? from : to;
        void cube.offsetWidth;
        cube.style.transition = `transform ${ms}ms cubic-bezier(0.2, 0.7, 0.2, 1)`;
        cube.style.transform = to;
        easeTimers.set(cube, setTimeout(() => {
            cube.style.animation = '';
            cube.style.transition = '';
            cube.style.transform = '';
            done?.();
        }, ms + 20));
    }

    function spin(link, reason) {
        if (reducedMotion || !link) return;
        const reasons = spinReasons.get(link) || new Set();
        spinReasons.set(link, reasons);
        const wasIdle = reasons.size === 0;
        reasons.add(reason);
        if (!wasIdle) return;
        // from wherever the wobble is, into the spin's first frame, then spin
        easeCube(link.firstChild, SPIN_POSE, 220, () => {
            if (spinReasons.get(link)?.size) link.classList.add('is-spinning');
        });
    }

    function unspin(link, reason) {
        const reasons = link && spinReasons.get(link);
        if (!reasons?.delete(reason) || reasons.size) return;
        // freeze the spin where it is, then ease back to the wobble's first frame
        easeCube(link.firstChild, REST_POSE, 650);
        link.classList.remove('is-spinning');
    }

    const linkAt = event => event.target.closest('.skill-link');
    grid.addEventListener('pointerover', event => {
        const link = linkAt(event);
        if (!link || event.pointerType !== 'mouse') return;
        spin(link, 'hover');
        // where the card lies over the cubes it waits for a press
        if (wide.matches) renderInfo(link.dataset.skill);
    });
    grid.addEventListener('pointerout', event => {
        const link = linkAt(event);
        if (link && !link.contains(event.relatedTarget)) unspin(link, 'hover');
    });
    grid.addEventListener('focusin', event => {
        const link = linkAt(event);
        if (!link?.matches(':focus-visible')) return;
        spin(link, 'focus');
        if (!hush) renderInfo(link.dataset.skill);
    });
    grid.addEventListener('focusout', event => unspin(linkAt(event), 'focus'));

    // The arrow keys walk over the cubes; the next Tab goes to the places on the card.
    grid.addEventListener('keydown', event => {
        const all = cubes();
        const i = all.indexOf(linkAt(event));
        if (i < 0 || event.altKey || event.ctrlKey || event.metaKey) return;
        const row = all.filter(link => link.offsetTop === all[0].offsetTop).length;
        const to = { ArrowRight: i + 1, ArrowLeft: i - 1, ArrowDown: i + row, ArrowUp: i - row, Home: 0, End: all.length - 1 }[event.key];
        if (to === undefined) return;
        event.preventDefault();
        if (!all[to]) return;
        all.forEach((link, n) => { link.tabIndex = n === to ? 0 : -1; });
        all[to].focus();
    });

    // ---------------------------------------------------------------------
    //  A finger: the first press shows the card, the second follows the link.
    //  So does a mouse where the card has no place of its own.
    // ---------------------------------------------------------------------
    function clearPreview() {
        clearTimeout(previewTimer);
        preview?.classList.remove('is-preview');
        unspin(preview, 'preview');
        preview = null;
    }

    let pressedBy = '';
    let from = null;        // where a sideways swipe began
    let swipedAt = -Infinity;
    grid.addEventListener('pointerdown', event => {
        pressedBy = event.pointerType;      // a laptop can have both: what counts is what pressed the cube
        from = pressedBy === 'touch' ? { x: event.clientX, y: event.clientY } : null;
    });
    grid.addEventListener('pointercancel', () => { from = null; });
    grid.addEventListener('pointerup', event => {
        if (!from) return;
        const x = event.clientX - from.x;
        const y = event.clientY - from.y;
        from = null;
        if (Math.abs(x) < 48 || Math.abs(x) < Math.abs(y) * 2) return;
        swipedAt = event.timeStamp;
        turnTo(at + (x < 0 ? 1 : -1));
    });
    grid.addEventListener('click', event => {
        const link = linkAt(event);
        if (!link) return;
        if (event.timeStamp - swipedAt < 400) {
            event.preventDefault();
            return;
        }
        // (a press of the Enter key has no detail, and the keyboard has seen the card already)
        const finger = pressedBy ? pressedBy === 'touch' : coarse.matches;
        if (!event.detail || link === preview || (wide.matches && !finger)) {
            clearPreview();
            renderInfo(link.dataset.skill);
            return;
        }
        event.preventDefault();
        clearPreview();
        renderInfo(link.dataset.skill);
        preview = link;
        link.classList.add('is-preview');
        spin(link, 'preview');
        previewTimer = setTimeout(clearPreview, 6000);
        const skill = byId.get(link.dataset.skill);
        const places = placesOf(skill).map(place => place.label);
        heard.textContent = `${skill.name}. ${places.length ? `Used in ${places.join(', ')}.` : 'Not in a project on this page yet.'}`;
    });
    document.addEventListener('click', event => {
        if (preview && event.target.closest('.skill-link') !== preview) clearPreview();
    });
    box.addEventListener('keydown', event => {
        if (event.key === 'Escape' && shown && !wide.matches) putAway();
    });

    // One sideways swipe turns one page. A trackpad keeps sending sideways wheel events for a
    // second or more after the fingers lift (momentum), and a fixed 600 ms lock let that tail
    // turn two or three more pages. Now a swipe stays spent until its events pause for a
    // moment (event timestamps, so a busy frame can't cut it short). The box listens, not
    // the grid: while a page changes the grid ignores the pointer and the tail would slip past.
    box.addEventListener('wheel', event => {
        const sideways = Math.abs(event.deltaX) > Math.abs(event.deltaY);
        const gap = event.timeStamp - lastWheelAt;
        lastWheelAt = event.timeStamp;
        if (swipeSpent && gap < 240) {
            if (sideways) event.preventDefault();
            return;
        }
        swipeSpent = false;
        if (!sideways || Math.abs(event.deltaX) < 15 || !grid.contains(event.target)) return;
        event.preventDefault();
        turnTo(at + (event.deltaX > 0 ? 1 : -1));
        swipeSpent = true;
    }, { passive: false });

    // ---------------------------------------------------------------------
    //  Opening and shutting it on phones and tablets
    // ---------------------------------------------------------------------
    const lid = chestIn(opener.querySelector('[data-skills-chest]'));
    const word = opener.querySelector('[data-skills-word]');
    let unfolding = 0;
    opener.addEventListener('click', () => {
        const open = panel.classList.toggle('is-open');
        opener.setAttribute('aria-expanded', String(open));
        word.textContent = `${open ? 'Close' : 'Open'} the toolbox`;
        lid?.play(open);
        clearTimeout(unfolding);
        panel.classList.toggle('is-opening', open);
        if (open) {
            build();
            unfolding = setTimeout(() => panel.classList.remove('is-opening'), 700);
        } else {
            clearPreview();
            renderHint();
        }
    });

    // ---------------------------------------------------------------------
    //  Wire up the list
    // ---------------------------------------------------------------------
    if (kit) {
        const icons = Array.from(list.querySelectorAll('[data-skill-icon]'), row => {
            const rows = ICONS[row.dataset.skillIcon];
            const canvas = kit.canvasFor(rows, 'skills-list__icon');
            row.querySelector('dt').prepend(canvas);
            return { rows, canvas };
        });
        // at night their dark outline would be lost
        const paintIcons = () => {
            const swap = document.documentElement.classList.contains('darkmode') ? { k: '#8ea1bb' } : null;
            icons.forEach(({ rows, canvas }) => kit.redraw(canvas, ctx => kit.paint(ctx, rows, 0, 0, swap)));
        };
        paintIcons();
        new MutationObserver(paintIcons).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    }

    list.addEventListener('click', event => {
        const link = event.target.closest('a');
        // a new tab or window: the address does it
        if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        if (link.dataset.fun) fetchHobby(link.dataset.fun);      // and the page goes there
        const id = link.hash === '#featured-bros2' ? 'bros2' : link.hash.startsWith('#p-') && link.hash.slice(3);
        if (!id || !window.openProjectDialog) return;            // jobs: home.js sends those to the timeline
        event.preventDefault();
        openProject(id);
    });

    // a tool that is pointed at lights its cube, when the cube is in view
    const light = on => event => {
        const item = event.target.closest('[data-skill]');
        if (!item || item.contains(event.relatedTarget)) return;
        const link = cubeOf(item.dataset.skill);
        if (!link) return;
        link.classList.toggle('is-lit', on);
        if (on) spin(link, 'list');
        else unspin(link, 'list');
    };
    const lit = light(true);
    const unlit = light(false);
    list.addEventListener('mouseover', lit);
    list.addEventListener('mouseout', unlit);
    list.addEventListener('focusin', event => event.target.matches(':focus-visible') && lit(event));
    list.addEventListener('focusout', unlit);

    // ---------------------------------------------------------------------
    panel.hidden = false;
    markTabs();
    renderHint();
    const refit = () => {
        clearPreview();
        if (!shown) renderHint();
    };
    [wide, coarse].forEach(query => query.addEventListener?.('change', refit));
    if ('IntersectionObserver' in window) {
        // a shut box has no size and is never near
        new IntersectionObserver((entries, watcher) => {
            if (!entries[entries.length - 1].isIntersecting) return;
            watcher.disconnect();
            build();
        }, { rootMargin: '500px' }).observe(box);
        new IntersectionObserver((entries, watcher) => {
            if (!entries[entries.length - 1].isIntersecting) return;
            watcher.disconnect();
            setTimeout(greet, reducedMotion ? 0 : 300);
        }, { threshold: 0.6 }).observe(box);
    } else {
        build();
        greet();
    }
})();
