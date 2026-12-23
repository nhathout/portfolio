// The robot arm that runs through index.html: opening screen, robotics projects, moving boxes,
// hobbies and contact. One canvas moves between those places ("slots").
// The arm's shape and inverse kinematics are in arm-robot.js, the small objects in arm-things.js,
// and arm-soft.js draws the same scene in browsers without WebGL.
(() => {
    const { $, $$, media, reducedMotion, clamp, mix, smooth, pageTop, on, steps, panels, belt, table } = window.ArmSite;
    const root = document.documentElement;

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
        if (!T || !R || !window.ArmThings) return without('The interactive arm could not be loaded, so this is a still picture of it.');
        const canvas = document.createElement('canvas');
        canvas.className = 'rig-canvas';
        canvas.setAttribute('aria-hidden', 'true');
        // WebGL where the graphics card does the work, the software renderer everywhere else
        const probe = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true });
        probe?.getExtension('WEBGL_lose_context')?.loseContext();
        const soft = !probe;
        const detail = soft ? 0.45 : 1;
        const renderer = soft ? new window.ArmSoft({ canvas, T })
            : new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
        const coarse = media('(pointer: coarse)');
        let dark = root.classList.contains('darkmode');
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
        if (!soft) {
            const pmrem = new T.PMREMGenerator(renderer);
            scene.environment = pmrem.fromScene(studio, 0.03).texture;
            scene.environmentIntensity = 0.85;
            pmrem.dispose();
        }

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
        const arm = R.build(T, colors, detail);
        scene.add(arm.root);

        // the column that lifts the arm beside the projects
        const { drum } = R.helpers(T, detail);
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
        const { blocks: blockMeshes, tray } = R.buildProps(T, colors, detail);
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

        // the rubber stamp hangs in the gripper; the hobby objects stand around the arm
        const { things, stamp, LENGTH } = window.ArmThings.build(T, colors, detail);
        stamp.position.set(R.TOOL, 0, 0);
        stamp.rotation.z = Math.PI / 2;
        stamp.visible = false;
        arm.joints.roll.add(stamp);
        const shelf = new T.Group();
        things.forEach(thing => {
            const shade = contact(0.7, 0.7);
            shade.position.set(thing.x, 0.005, thing.z);
            shelf.add(thing.group, shade);
            Object.assign(thing, { shade, turnHome: thing.group.quaternion.clone(), swell: 0, hop: null, free: null });
        });
        shelf.visible = false;
        scene.add(shelf);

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
        let waveUntil = 0;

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
            if (slot.kind === 'belt') return beltView();
            if (slot.kind === 'table') {
                const s = Math.min(W / 5.35, H / 4.05);
                return { cx: W * 0.505, cy: H - s * 1.02, s, az: 0.1, el: 0.3 };
            }
            const s = Math.min(W / 4.1, H / 3.65);
            return { cx: W * 0.62, cy: H - s * 0.3, s, az: 0.3, el: 0.12 };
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
        // view: where the arm's foot is on screen, pixels per unit, and the angles of the camera
        function aimCamera({ cx, cy, s, az, el }, w, h) {
            const flat = Math.cos(el) * DISTANCE;
            camera.position.set(Math.sin(az) * flat, Math.sin(el) * DISTANCE, Math.cos(az) * flat);
            camera.lookAt(0, 0, 0);
            camera.fov = 2 * Math.atan(h / (2 * DISTANCE * s)) * 180 / Math.PI;
            camera.aspect = w / h;
            camera.setViewOffset(w, h, w / 2 - cx, h / 2 - cy, w, h);
            camera.updateMatrixWorld(true);
        }
        function applyView(dt) {
            const a = heroView();
            const e = slot.kind === 'stage' ? smooth(0, 1, k) : 0;
            const b = e > 0 ? stageView() : a;
            const drift = slot.kind === 'stage' ? clamp((pointer.x / W - 0.5), -0.5, 0.5) * 0.07 : 0;
            const goal = {};
            ['cx', 'cy', 's', 'az', 'el'].forEach(key => { goal[key] = mix(a[key], b[key], e); });
            goal.az += drift;
            const ease = view.fresh ? 1 : 1 - Math.exp(-dt * 9);
            Object.keys(goal).forEach(key => { view[key] += (goal[key] - view[key]) * ease; });
            view.fresh = false;
            aimCamera(view, W, H);
            floor.material.opacity = (slot.kind === 'belt' ? 0.3 : dark && slot.kind !== 'contact' ? 0.5 : 0.17) * (1 - e);
            floor.position.y = slot.kind === 'belt' ? BOX : 0;
            column.visible = e > 0.01;
            column.scale.y = Math.max(0.001, e);
            baseSpot.visible = e < 0.5 && slot.kind !== 'perch';
            const size = slot.kind === 'stage' ? 1 - smooth(0.05, 0.45, k) : slot.kind === 'rig' ? 1 : 0;
            props.visible = size > 0.01;
            props.scale.setScalar(Math.max(size, 0.001));
            stamp.visible = slot.kind === 'belt';
            shelf.visible = slot.kind === 'table';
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
        // draws a page element as a flat sheet in the scene: its left top corner, and one pixel to the right and down
        const toPixels = new T.Matrix4(), sheetMatrix = new T.Matrix4(), across = V(), down = V(), out3 = V();
        function drawSheet(target, corner, rightways, downways, w, h) {
            out3.crossVectors(rightways, downways).normalize();
            sheetMatrix.makeBasis(rightways, downways, out3).setPosition(corner);
            toPixels.set(w / 2, 0, 0, w / 2, 0, -h / 2, 0, h / 2, 0, 0, 1, 0, 0, 0, 0, 1)
                .multiply(camera.projectionMatrix).multiply(camera.matrixWorldInverse).multiply(sheetMatrix);
            const m = toPixels.elements;
            const scale = m[15];
            m[2] = m[6] = m[14] = 0;
            m[10] = scale;
            target.style.transform = `matrix3d(${m.map(v => (v / scale).toFixed(7)).join(',')})`;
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
        const playing = () => slot.kind === 'table' || props.visible && k < 0.25 && (slot.kind === 'stage' || slot.kind === 'rig');
        function blockAt(x, y) {
            if (slot.kind === 'table') return thingAt(x, y);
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
            if (slot.kind !== 'perch' && slot.kind !== 'contact' && slot.kind !== 'belt') {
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
            if (slot.kind === 'table') return;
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
            if (slot.kind === 'table') {
                const thing = inside(p) && thingAt(p.x, p.y);
                if (thing) table.pick(thing.id), fetchThing(thing);
                return;
            }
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
            const busy = slot.kind === 'perch' || slot.kind === 'belt' || now < waveUntil || sinceMove > (coarse ? 1600 : 4500);
            if (busy) {
                // idle: slow, small moves
                if (now < waveUntil) {
                    // hello: hand up, side to side
                    const swing = Math.sin((waveUntil - now) / 1000 * 7);
                    want.p.set(-0.95 + swing * 0.34, 2.75, 1);
                    want.d.set(swing * 0.5 - 0.1, 0.95, 0.25).normalize();
                    want.speed = 7;
                } else if (slot.kind === 'perch') {
                    const box = slot.top - window.scrollY;
                    const part = clamp(box / window.innerHeight, 0, 1);
                    want.p.set(-1.5 + 0.12 * Math.sin(t * 0.9), mix(1.9, 0.75, part), 0.75 + 0.15 * Math.cos(t * 0.7));
                    want.d.set(-0.55, mix(0.1, -0.95, part), 0.45).normalize();
                } else {
                    want.p.set(-1.35 + 0.4 * Math.sin(t * 0.45), 2.05 + 0.24 * Math.sin(t * 0.62 + 1), 1.2 + 0.25 * Math.cos(t * 0.38));
                    want.d.set(-0.45 + 0.15 * Math.sin(t * 0.5), -0.35 + 0.2 * Math.sin(t * 0.8), 0.75).normalize();
                }
                if (now >= waveUntil) want.speed = 2.2;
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
        const tiltQ = new T.Quaternion(), basis = new T.Matrix4();
        function hangPanel(dt) {
            const visible = handle.visible;
            const angle = tool.yaw;
            // the clip lags a little behind the arm, like something that hangs
            const speed = clamp((angle - (stage.lastYaw ?? angle)) / Math.max(dt, 0.004), -8, 8);
            stage.lastYaw = angle;
            stage.tiltV += (speed - stage.lastSpeed) * 0.34;
            stage.lastSpeed = speed;
            const sway = clamp((view.az - (stage.lastAz ?? view.az)) * 14 + (tool.v.y || 0) * 0.02, -0.4, 0.4);
            stage.lastAz = view.az;
            stage.rollV += sway;
            const turns = Math.ceil(dt / 0.017), h = dt / turns;
            for (let i = 0; i < turns; i++) {
                stage.tiltV -= (stage.tilt * 90 + stage.tiltV * 7) * h;
                stage.tilt = clamp(stage.tilt + stage.tiltV * h, -0.7, 0.7);
                stage.rollV -= (stage.roll * 60 + stage.rollV * 6) * h;
                stage.roll = clamp(stage.roll + stage.rollV * h, -0.3, 0.3);
            }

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
                drawSheet(panel.box, corner, across.copy(right).multiplyScalar(unit), down.copy(up).multiplyScalar(-unit), W, H);
            });
        }

        // ---- moving boxes: the arm stamps the one in front of it ----
        const BOX = 0.34;           // height of the lids
        const press = { phase: 'hover', t: 0 };
        const target = V();           // where the stamp lands
        let beltSight = null;
        function beltView() {
            return beltSight || layBelt();
        }
        // the belt is a page element that scrolls as usual, drawn lying flat in front of the arm
        function layBelt() {
            const stageBox = $('#beltRig');
            const w = stageBox.clientWidth || 1, h = stageBox.clientHeight || 1;
            const ink = $('.ink', belt.boxes[0]);
            const width = belt.boxes[0].offsetWidth;
            const roomy = w >= 1000;
            const inkX = ink.offsetLeft + ink.offsetWidth / 2 - width / 2;
            const inkY = belt.boxes[0].offsetTop + ink.offsetTop + ink.offsetHeight / 2;
            const depth = belt.box.offsetHeight;
            const s = width / 1.57;
            const x = roomy ? w * 0.575 : w * 0.43 + inkX;
            const y = h - (roomy ? 18 : 12) - (depth - inkY) * 0.87;
            target.set(roomy ? -1.5 : -0.72, BOX, roomy ? 1.95 : 2.12);
            const sight = { cx: 0, cy: 0, s, az: 0, el: 1 };
            aimCamera(sight, w, h);
            const at = target.clone().project(camera);
            sight.cx = x - (at.x + 1) / 2 * w;
            sight.cy = y - (1 - at.y) / 2 * h;
            aimCamera(sight, w, h);
            const middle = x - inkX;
            const length = Math.ceil(2 * Math.max(middle, w - middle) * 1.16);
            belt.box.style.width = `${length}px`;
            const unit = 1 / s;
            corner.set(target.x - (length / 2 + inkX) * unit, BOX, target.z - inkY * unit);
            drawSheet(belt.box, corner, across.set(unit, 0, 0), down.set(0, 0, unit), w, h);
            beltSight = sight;
            return sight;
        }
        function stampBoxes(dt) {
            press.t += dt;
            const phase = name => { press.phase = name; press.t = 0; };
            const waiting = belt.settled && belt.seen && !belt.inked[belt.at];
            if (press.phase === 'hover' || press.phase === 'rest') {
                if (waiting) phase('over');
                else if (!belt.settled) press.phase = 'hover';
                else if (press.phase === 'hover' && press.t > 0.4) phase('rest');
            }
            want.d.copy(DOWN);
            want.gap = 0.078;
            const level = target.y + LENGTH;
            if (press.phase === 'rest') {
                if (wide) want.p.set(target.x + 0.8, level + 0.75, target.z - 1.05);
                // little room above the belt: rest low and to the side
                else want.p.set(-1.72, level + 0.06, 0.62);
                want.speed = 6;
            } else if (press.phase === 'down' || press.phase === 'hit') {
                want.p.set(target.x, level, target.z);
                want.speed = 18;
                if (press.phase === 'down' && (tool.p.y - level < 0.02 || press.t > 0.8)) {
                    belt.ink(belt.at);
                    phase('hit');
                }
                if (press.phase === 'hit' && press.t > 0.13) phase('rest');
            } else {
                want.p.set(target.x, level + 0.24, target.z);
                want.speed = 11;
                const off = Math.hypot(tool.p.x - target.x, tool.p.z - target.z);
                if (press.phase === 'over' && !waiting) phase('hover');
                else if (press.phase === 'over' && (off < 0.05 || press.t > 1.5)) phase('down');
            }
        }

        // ---- hobbies: fetch an object, then do something with it ----
        const SHOW = V(-0.15, 1.5, 1.55);
        let act = null;             // { thing, t } while something is being shown
        let gripped = null;         // the object in the fingers
        let spin = 0;
        function thingAt(x, y) {
            let best = null, near = Math.max(view.s * 0.42, 24);
            things.forEach(thing => {
                if (thing === gripped || thing.hop || thing.free) return;
                const p = toScreen(thing.group.position);
                const distance = Math.hypot(p.x - x, p.y - y);
                if (distance < near) { near = distance; best = thing; }
            });
            return best;
        }
        function sendHome(thing) {
            thing.free = null;
            if (gripped === thing) gripped = null;
            const { group, home } = thing;
            if (group.position.distanceTo(home) > 0.01) thing.hop = { from: group.position.clone(), turn: group.quaternion.clone(), t: 0 };
        }
        function fetchThing(thing) {
            things.forEach(sendHome);
            queue.length = 0;
            stepStart = 0;
            act = null;
            spin = 0;
            poke();
            if (thing.id === 'agents') {
                // the kart needs no carrying
                thing.hop = null;
                thing.free = { t: 0 };
                act = { thing, t: 0 };
                return;
            }
            const { x, z } = thing.home;
            push(V(x, 0.95, z), thing.half + 0.09);
            push(V(x, thing.y, z), thing.half + 0.09);
            push(V(x, thing.y, z), thing.half, () => {
                thing.hop = null;
                thing.group.position.copy(thing.home);
                thing.group.quaternion.copy(thing.turnHome);
                thing.group.updateMatrixWorld(true);
                arm.root.updateMatrixWorld(true);
                gripped = thing;
                heldOffset.copy(arm.joints.roll.matrixWorld).invert().multiply(thing.group.matrixWorld);
            }, 110);
            push(V(x, 0.9, z), thing.half, () => { act = { thing, t: 0 }; });
        }
        function letGo(thing, x) {
            gripped = null;
            thing.free = { v: V(x, 0, 0), t: 0 };
        }
        function perform(dt, now) {
            const { thing } = act;
            const t = act.t += dt;
            const at = thing.group.position;
            want.p.copy(SHOW);
            want.p.y += Math.sin(now / 900) * 0.03;
            want.d.copy(DOWN);
            want.gap = gripped ? thing.half : 0.2;
            want.speed = 7.5;
            if (thing.id === 'climbing') {
                // hold by hold, up the wall
                const step = [0.4, 1, 1.6, 2.2].reduce((sum, from) => sum + smooth(from, from + 0.32, t), 0);
                const top = 1 - smooth(4, 4.8, t);
                want.p.set(-0.3 + 0.3 * Math.sin(step * Math.PI * 0.5) * top, mix(SHOW.y, 1.05 + step * 0.27, top), 1.5);
                want.speed = 13;
            } else if (thing.id === 'tennis' || thing.id === 'soccer') {
                want.p.set(-0.55, thing.id === 'tennis' ? 1.6 : 1.3, 1.22);
                if (gripped && t > 0.75) letGo(thing, thing.id === 'tennis' ? 0.2 : 0.34);
                else if (!gripped) {
                    want.p.set(at.x, Math.max(1.15, at.y + 0.55), Math.max(1.1, at.z));
                    if (!thing.free) act = null;
                }
            } else if (thing.id === 'gaming') {
                const play = 1 - smooth(2.4, 3, t);
                want.p.x += Math.sin(t * 15) * 0.07 * play;
                want.p.y += Math.sin(t * 21) * 0.05 * play;
                want.d.set(Math.sin(t * 7.5) * 0.35 * play, -1, 0.12).normalize();
                want.speed = 16;
            } else if (thing.id === 'making') {
                if (t < 3.4) spin += dt * 3.3 * smooth(0.2, 0.8, t);
                else spin = mix(spin, Math.ceil(spin / Math.PI - 0.02) * Math.PI, 1 - Math.exp(-dt * 6));
            } else if (thing.id === 'game' && t > 1) {
                // not yet: behind the back with it
                want.p.set(-0.55, 1.2, -1.3);
                want.speed = 6.5;
            } else if (thing.id === 'agents') {
                want.p.set(at.x * 0.8, 1.2, clamp(at.z, 0.85, 1.9));
                want.speed = 7;
                if (!thing.free) act = null;
            }
        }
        const step3 = V();
        const turnQ = new T.Quaternion(), UP = V(0, 1, 0), axis = V();
        function moveThings(dt) {
            things.forEach(thing => {
                const { group, home, shade, free, rest } = thing;
                if (thing === gripped) {
                    arm.joints.roll.matrixWorld.clone().multiply(heldOffset).decompose(group.position, group.quaternion, step3);
                } else if (thing.hop) {
                    const { hop } = thing;
                    hop.t = Math.min(1, hop.t + dt * 1.7);
                    const e = hop.t * hop.t * (3 - 2 * hop.t);
                    group.position.lerpVectors(hop.from, home, e);
                    group.position.y += Math.sin(hop.t * Math.PI) * 0.45;
                    group.quaternion.slerpQuaternions(hop.turn, thing.turnHome, e);
                    if (hop.t === 1) thing.hop = null;
                } else if (free?.v) {
                    // a ball: falls, bounces, rolls out
                    free.t += dt;
                    free.v.y -= 6.4 * dt;
                    group.position.addScaledVector(free.v, dt);
                    if (group.position.y < rest) {
                        group.position.y = rest;
                        free.v.y = free.v.y < -0.35 ? -free.v.y * 0.78 : 0;
                        free.v.x *= 0.97;
                    }
                    const speed = Math.hypot(free.v.x, free.v.z);
                    axis.set(free.v.z, 0, -free.v.x).normalize();
                    group.quaternion.premultiply(turnQ.setFromAxisAngle(axis, speed / rest * dt));
                    if (free.t > 4.2) sendHome(thing);
                } else if (free) {
                    // the kart: one lap around the arm
                    free.t = Math.min(1, free.t + dt / 4.8);
                    const u = free.t * free.t * (3 - 2 * free.t);
                    const lane = smooth(0, 0.16, u) - smooth(0.84, 1, u);
                    const place = v => {
                        const a = Math.atan2(home.z, home.x) + v * Math.PI * 2;
                        const r = mix(Math.hypot(home.x, home.z), 1.24, smooth(0, 0.16, v) - smooth(0.84, 1, v));
                        return [Math.cos(a) * r, Math.sin(a) * r];
                    };
                    const [x, z] = place(u), [nx, nz] = place(Math.min(1, u + 0.01)), [px, pz] = place(Math.max(0, u - 0.01));
                    group.position.set(x, rest, z);
                    turnQ.setFromAxisAngle(UP, Math.atan2(-(nz - pz), nx - px));
                    group.quaternion.slerpQuaternions(thing.turnHome, turnQ, clamp(lane * 3, 0, 1));
                    if (free.t === 1) thing.free = null;
                }
                thing.swell = mix(thing.swell, thing === hovered ? 1 : 0, 0.2);
                group.scale.setScalar(1 + thing.swell * 0.1);
                shade.position.set(group.position.x, 0.005, group.position.z);
                shade.visible = group.position.y < 0.75;
            });
        }

        // ---- the six joint angles, as the arm solves them ----
        const joints = [1, 2, 3, 4, 5, 6].map(() => $('#rigJoints').appendChild(document.createElement('span')));
        let jointsAt = 0;
        function readJoints(pose, now) {
            if (now - jointsAt < 90 || !(slot.kind === 'rig' || slot.kind === 'stage' && k < 0.4)) return;
            jointsAt = now;
            const angles = [pose.yaw, pose.shoulder, pose.elbow, pose.pitch, pose.side, pose.roll];
            angles.forEach((a, i) => { joints[i].textContent = `J${i + 1} ${String(Math.round(a * 180 / Math.PI)).replace('-', '\u2212').padStart(4)}\u00b0`; });
        }

        // ---- one frame ----
        const dNow = V(), aim = V();
        function advance(dt, now) {
            pop = Math.min(1, pop + dt * 2.6);
            const grown = 1 - (1 - pop) ** 3;
            arm.root.scale.setScalar(Math.max(0.001, grown));
            baseSpot.scale.setScalar(Math.max(0.001, grown));

            applyView(dt);
            const presenting = slot.kind === 'stage' && (k > 0.5 || handle.visible);
            if (slot.kind === 'stage') present(dt);
            if (presenting) {
                if (queue.length || held) resetBlocks();
                stagePose();
            } else if (slot.kind === 'belt') stampBoxes(dt);
            else if (queue.length) runQueue(now);
            else if (slot.kind === 'table' && act) perform(dt, now);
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
            pose.roll = tool.roll + spin;
            arm.setPose(pose);
            arm.setGrip(tool.gap);
            arm.root.updateMatrixWorld(true);
            if (slot.kind === 'stage') hangPanel(dt);
            if (slot.kind === 'table') moveThings(dt);
            readJoints(pose, now);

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
        let shownAt = 0;
        let raf = 0, last = 0, onScreen = false, slow = 0, frames = 0, spent = 0, still = 0;
        // sharpness, from best to cheapest: [pixels per CSS pixel, samples per pixel along each side]
        const dense = Math.min(window.devicePixelRatio || 1, 2);
        const LEVELS = soft
            ? [[dense, dense < 1.6 ? 2 : 1], [Math.min(dense * 1.35, 1.5), 1], [1, 1], [0.8, 1], [0.65, 1]]
            : [1, 0.75, 0.56, 0.42, 0.32].map(part => [Math.max(0.6, dense * part), 1]);
        const BUDGET = soft ? [45, 150] : [26, 90];     // milliseconds per frame: get cheaper, give up
        let warmUp = 0;
        function sharpness() {
            renderer.samples = LEVELS[slow][1];
            renderer.setPixelRatio(LEVELS[slow][0]);
            renderer.setSize(W, H, false);
        }
        function frame(now) {
            raf = 0;
            if (!onScreen || document.hidden || !slot) return;
            const dt = clamp((now - last) / 1000 || 0.016, 0.001, soft ? 0.1 : 0.05);
            // lower the resolution when the device cannot keep up
            if (now - last < 400 && now > warmUp) { spent += now - last; frames++; }
            if (frames === 40 || spent > 1500) {
                // still far too slow at the lowest setting: show the still picture instead
                if (slow === 4 && spent / frames > BUDGET[1]) return retire();
                if (spent / frames > BUDGET[0] && slow < 4) {
                    slow++;
                    sharpness();
                }
                frames = spent = 0;
            }
            last = now;
            readScroll(dt);
            advance(dt, now);
            renderer.render(scene, camera);
            // while a clip is simply being held nothing moves, so stop drawing
            const quiet = slot.kind === 'belt' ? press.phase === 'rest' && belt.settled : slot.kind !== 'stage' && now - Math.max(pointer.at, shownAt) > (soft ? 14000 : 60000) && !act && !queue.length;
            const resting = quiet && (slot.kind !== 'belt' || tool.v.length() < 0.004) || stage.phase === 'hold' && tool.v.length() < 0.002 && Math.abs(stage.tilt) + Math.abs(stage.tiltV) < 0.003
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
            // the hint and its button leave before the arm does, and come back after it
            const away = slot.kind === 'stage' && k > 0.04;
            if (away !== marks.away) root.classList.toggle('rig-away', marks.away = away);
            const step = marks.steps[best];
            marks.here = step ? (step.middle - middle) / step.height : 0;
        }
        const slots = [
            { box: $('#stage'), kind: 'stage' },
            { box: $('#rigView'), kind: 'rig' },
            ...$$('.perch').map(box => ({ box, kind: 'perch' })),
            { box: $('#beltRig'), kind: 'belt' },
            { box: $('#tableRig'), kind: 'table' },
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
            belt.armed = slot.kind === 'belt';
            act = gripped = null;
            spin = 0;
            things.forEach(thing => {
                thing.hop = thing.free = null;
                thing.group.position.copy(thing.home);
                thing.group.quaternion.copy(thing.turnHome);
            });
            if (slot.kind !== 'stage' && slot.kind !== 'rig') {
                // it grows out of its foot, ready for the next job
                pop = 0;
                if (slot.kind === 'belt' && wide) tool.p.set(target.x + 0.8, BOX + LENGTH + 0.75, target.z - 1.05);
                else if (slot.kind === 'belt') tool.p.set(-1.72, BOX + LENGTH + 0.06, 0.62);
                else tool.p.set(-0.7, 1.2, 0.8);
                tool.v.set(0, 0, 0);
                press.phase = 'rest';
                press.t = 0;
            }
            shownAt = performance.now();
            waveUntil = slot.kind === 'contact' ? shownAt + 3200 : 0;
            if (slot.kind === 'table') setTimeout(firstPick, 900);
            pointer.at = -1e9;
            resize();
        }
        // when the table comes into view the arm fetches the chosen object, or starts with one
        function firstPick() {
            if (slot?.kind !== 'table' || act || queue.length) return;
            const thing = things.find(item => item.id === (table.picked || 'climbing'));
            table.pick(thing.id);
            fetchThing(thing);
        }
        function resize() {
            W = slot.box.clientWidth || 1;
            H = slot.box.clientHeight || 1;
            sharpness();
            frames = spent = 0;
            warmUp = performance.now() + 700;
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
            beltSight = null;
            layBelt();
            marks.slots = slots.filter(s => s.box.offsetWidth > 0 && (['contact', 'belt', 'table'].includes(s.kind) || (s.kind === 'stage') === wide)).map(s => {
                // the hobby view is sticky, so its whole block counts, not its resting place
                const area = s.kind === 'stage' ? arc : s.kind === 'table' ? s.box.parentElement : s.box;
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
            belt.box.removeAttribute('style');
            belt.armed = false;
            table.enable(false);
            rig = null;
        }
        canvas.addEventListener('webglcontextlost', retire);

        root.classList.add('rig-on');
        root.classList.toggle('rig-soft', soft);
        table.enable(true);
        on('belt', poke);
        on('like', id => {
            const thing = things.find(item => item.id === id);
            if (slot?.kind === 'table') fetchThing(thing);
        });
        return {
            measure,
            setTheme(yes) {
                dark = yes;
                spotMaterial.opacity = dark ? 0.9 : 0.55;
                scene.environmentIntensity = dark ? 0.7 : 0.85;
                poke();
            },
            nod() {
                if (slot?.kind === 'contact') waveUntil = performance.now() + 2200;
                else nodUntil = performance.now() + 900;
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
    rig?.setTheme(root.classList.contains('darkmode'));
    on('theme', dark => rig?.setTheme(dark));
    on('nod', () => rig?.nod());
    on('layout', () => rig?.measure());
    window.ArmSite.layout();
})();
