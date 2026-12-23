// A generic six-joint robot arm: geometry, inverse kinematics and pose handling.
// It is an original illustration, not a model of any product.
// Used by arm.js. Needs the small three.js bundle in assets/vendor/three-arm.min.js.
(global => {
    // ---------------- dimensions (scene units) ----------------
    const SHOULDER = 0.9;   // height of the shoulder axis
    const UPPER = 1.7;      // shoulder to elbow
    const FORE = 1.5;       // elbow to wrist pitch
    const WRIST = 0.25;     // wrist pitch to wrist yaw
    const TOOL = 0.62;      // wrist yaw to the point between the fingertips
    const LIMITS = {
        yaw: [-3.6, 3.6],
        shoulder: [-0.35, 3.0],
        elbow: [-2.75, -0.12],
        pitch: [-2.5, 2.5],
        side: [-1.4, 1.4],
        roll: [-3.2, 3.2]
    };
    const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
    const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

    // ---------------- inverse kinematics ----------------
    // p: fingertip position, d: unit vector the gripper points along,
    // j: axis the fingers open along (or null to keep them level).
    // All are {x, y, z} in the arm's own frame. lastYaw and lastRoll keep the solution continuous.
    function solve(p, d, j, lastYaw = 0, lastRoll = 0) {
        let yaw = lastYaw;
        let pitch = 0;
        let w = { x: p.x - d.x * (TOOL + WRIST), y: p.y - d.y * (TOOL + WRIST), z: p.z - d.z * (TOOL + WRIST) };
        for (let i = 0; i < 4; i++) {
            if (Math.hypot(w.x, w.z) > 0.12) yaw = Math.atan2(-w.z, w.x);
            const c = Math.cos(yaw), s = Math.sin(yaw);
            pitch = Math.atan2(d.y, d.x * c - d.z * s);
            const e = Math.cos(pitch);
            w = {
                x: p.x - d.x * TOOL - WRIST * e * c,
                y: p.y - d.y * TOOL - WRIST * Math.sin(pitch),
                z: p.z - d.z * TOOL + WRIST * e * s
            };
        }
        yaw = lastYaw + wrap(yaw - lastYaw);
        if (yaw > LIMITS.yaw[1]) yaw -= Math.PI * 2;
        if (yaw < LIMITS.yaw[0]) yaw += Math.PI * 2;

        const c = Math.cos(yaw), s = Math.sin(yaw);
        const forward = w.x * c - w.z * s;
        const up = w.y - SHOULDER;
        const reach = clamp(Math.hypot(forward, up), 0.72, (UPPER + FORE) * 0.997);
        const inner = Math.acos(clamp((UPPER * UPPER + reach * reach - FORE * FORE) / (2 * UPPER * reach), -1, 1));
        const bend = Math.acos(clamp((UPPER * UPPER + FORE * FORE - reach * reach) / (2 * UPPER * FORE), -1, 1));
        const shoulder = clamp(Math.atan2(up, forward) + inner, ...LIMITS.shoulder);
        const elbow = clamp(bend - Math.PI, ...LIMITS.elbow);

        const side = clamp(-Math.asin(clamp(d.x * s + d.z * c, -1, 1)), ...LIMITS.side);
        const wristPitch = clamp(wrap(pitch - shoulder - elbow), ...LIMITS.pitch);

        let roll = 0;
        if (j) {
            const y = { x: -Math.sin(pitch) * c, y: Math.cos(pitch), z: Math.sin(pitch) * s };
            const zx = Math.sin(side) * Math.cos(pitch), zy = Math.sin(side) * Math.sin(pitch), zz = Math.cos(side);
            const z = { x: zx * c + zz * s, y: zy, z: -zx * s + zz * c };
            roll = Math.atan2(-(j.x * y.x + j.y * y.y + j.z * y.z), j.x * z.x + j.y * z.y + j.z * z.z);
            // the fingers are symmetric, so take the half turn nearest to where the wrist is
            while (roll - lastRoll > Math.PI / 2) roll -= Math.PI;
            while (roll - lastRoll < -Math.PI / 2) roll += Math.PI;
            roll = clamp(roll, ...LIMITS.roll);
        }
        return { yaw, shoulder, elbow, pitch: wristPitch, side, roll };
    }

    // ---------------- geometry helpers ----------------
    // detail: 1 for WebGL, less for the software renderer
    function helpers(T, detail = 1) {
        const round = n => Math.max(6, Math.round(n * detail));
        // rounded outline around two circles of different size
        function taper(length, r1, r2, holes = []) {
            const shape = new T.Shape();
            const a = Math.acos((r1 - r2) / length);
            shape.absarc(0, 0, r1, a, Math.PI * 2 - a, false);
            shape.absarc(length, 0, r2, -a, a, false);
            shape.closePath();
            holes.forEach(([x1, x2, h1, h2]) => {
                const hole = new T.Path();
                hole.absarc(x1, 0, h1, Math.PI / 2, Math.PI * 1.5, false);
                hole.absarc(x2, 0, h2, -Math.PI / 2, Math.PI / 2, false);
                hole.closePath();
                shape.holes.push(hole);
            });
            return shape;
        }
        function plate(shape, thickness, bevel = 0.025, z = 0) {
            const geometry = new T.ExtrudeGeometry(shape, {
                depth: thickness - bevel * 2, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel,
                bevelSegments: detail < 1 ? 1 : 3, curveSegments: round(28)
            });
            geometry.translate(0, 0, z - thickness / 2 + bevel);
            return T.toCreasedNormals(geometry, 0.7);
        }
        // turned part with rounded rims. profile: [[radius, height], ...]; axis y
        function turned(profile, segments = round(56)) {
            const geometry = new T.LatheGeometry(profile.map(([r, y]) => new T.Vector2(r, y)), segments);
            return T.toCreasedNormals(geometry, 0.6);
        }
        function drum(r, width, bevel = 0.02) {
            const h = width / 2;
            const b = bevel;
            return turned([[0, -h], [r - b, -h], [r - b * 0.3, -h + b * 0.3], [r, -h + b], [r, h - b], [r - b * 0.3, h - b * 0.3], [r - b, h], [0, h]]);
        }
        const alongZ = geometry => geometry.rotateX(Math.PI / 2);
        const alongX = geometry => geometry.rotateZ(-Math.PI / 2);
        const plain = geometry => {
            const g = geometry.index ? geometry.toNonIndexed() : geometry;
            Object.keys(g.attributes).forEach(name => { if (name !== 'position' && name !== 'normal') g.deleteAttribute(name); });
            return g;
        };
        const merge = list => T.mergeGeometries(list.map(plain), false);
        // ring of small bolt heads on a face that looks along +z or -z
        function bolts(count, ring, r, z, x = 0, y = 0) {
            return Array.from({ length: count }, (_, i) => {
                const a = i / count * Math.PI * 2 + 0.3;
                const g = alongZ(new T.CylinderGeometry(r, r, 0.02, 6));
                return g.translate(x + Math.cos(a) * ring, y + Math.sin(a) * ring, z);
            });
        }
        return { taper, plate, turned, drum, alongZ, alongX, merge, bolts, round };
    }

    // ---------------- the arm ----------------
    // Returns { root, joints, setPose(pose), setGrip(gap), materials }
    function build(T, colors, detail = 1) {
        const { taper, plate, turned, drum, alongZ, alongX, merge, bolts, round } = helpers(T, detail);
        const corners = detail < 1 ? 1 : 3;
        const paint = new T.MeshStandardMaterial({ color: colors.paint, roughness: 0.38, metalness: 0.02 });
        const shell = new T.MeshStandardMaterial({ color: colors.shell, roughness: 0.46, metalness: 0.02 });
        const dark = new T.MeshStandardMaterial({ color: colors.dark, roughness: 0.5, metalness: 0.25 });
        const steel = new T.MeshStandardMaterial({ color: colors.steel, roughness: 0.3, metalness: 0.85 });
        const grip = new T.MeshStandardMaterial({ color: colors.grip, roughness: 0.7, metalness: 0 });
        const materials = { paint, shell, dark, steel, grip };

        const add = (parent, material, list) => {
            const mesh = new T.Mesh(merge(list), material);
            mesh.castShadow = mesh.receiveShadow = true;
            parent.add(mesh);
            return mesh;
        };
        const node = (parent, x = 0, y = 0, z = 0) => {
            const group = new T.Group();
            group.position.set(x, y, z);
            parent.add(group);
            return group;
        };

        const root = new T.Group();

        // base
        add(root, dark, [
            turned([[0, 0], [0.6, 0], [0.62, 0.02], [0.62, 0.06], [0.6, 0.08], [0.42, 0.08]]),
            turned([[0.345, 0.39], [0.345, 0.45]])
        ]);
        add(root, shell, [turned([[0.46, 0.08], [0.44, 0.12], [0.39, 0.24], [0.37, 0.36], [0.36, 0.39], [0.3, 0.4]])]);
        add(root, steel, Array.from({ length: 8 }, (_, i) => {
            const a = i / 8 * Math.PI * 2 + 0.2;
            return new T.CylinderGeometry(0.03, 0.03, 0.025, 6).translate(Math.cos(a) * 0.53, 0.09, Math.sin(a) * 0.53);
        }));

        // turret with a fork that carries the shoulder
        const yaw = node(root);
        const cheek = new T.Shape();
        cheek.moveTo(-0.3, 0.56);
        cheek.lineTo(-0.29, SHOULDER);
        cheek.absarc(0, SHOULDER, 0.29, Math.PI, 0, true);
        cheek.lineTo(0.3, 0.56);
        cheek.closePath();
        add(yaw, shell, [
            turned([[0.3, 0.45], [0.36, 0.46], [0.385, 0.49], [0.385, 0.57], [0.36, 0.6], [0, 0.61]]),
            plate(cheek, 0.12, 0.025, 0.225),
            plate(cheek, 0.12, 0.025, -0.225)
        ]);
        add(yaw, dark, [
            alongZ(drum(0.2, 0.62, 0.025)).translate(0, SHOULDER, 0)
        ]);
        add(yaw, steel, [...bolts(6, 0.13, 0.022, 0.315, 0, SHOULDER), ...bolts(6, 0.13, 0.022, -0.315, 0, SHOULDER)]);

        // upper arm: one painted body with a window and a push rod inside it
        const shoulder = node(yaw, 0, SHOULDER, 0);
        add(shoulder, paint, [plate(taper(UPPER, 0.275, 0.215, [[0.52, 1.24, 0.1, 0.085]]), 0.27, 0.035)]);
        add(shoulder, dark, [
            alongZ(drum(0.045, 0.12)).translate(0.46, 0, 0),
            alongZ(drum(0.045, 0.12)).translate(1.3, 0, 0)
        ]);
        add(shoulder, steel, [alongX(new T.CylinderGeometry(0.03, 0.03, 0.95, round(18))).translate(0.88, 0, 0)]);

        // forearm: two light plates with a dark drive between them
        const elbow = node(shoulder, UPPER, 0, 0);
        const side = () => taper(FORE, 0.215, 0.145, [[0.44, 0.62, 0.075, 0.072], [0.86, 1.04, 0.062, 0.06]]);
        add(elbow, shell, [plate(side(), 0.075, 0.02, 0.19), plate(side(), 0.075, 0.02, -0.19)]);
        add(elbow, dark, [
            alongZ(drum(0.15, 0.5, 0.022)),
            new T.RoundedBoxGeometry(0.86, 0.2, 0.29, corners, 0.04).translate(0.78, 0, 0),
            alongZ(drum(0.105, 0.46, 0.018)).translate(FORE, 0, 0)
        ]);
        add(elbow, paint, [alongZ(turned([[0.152, -0.24], [0.185, -0.24], [0.19, -0.235], [0.19, 0.235], [0.185, 0.24], [0.152, 0.24]]))]);
        add(elbow, steel, [
            ...bolts(6, 0.095, 0.017, 0.255), ...bolts(6, 0.095, 0.017, -0.255),
            ...bolts(4, 0.06, 0.014, 0.235, FORE), ...bolts(4, 0.06, 0.014, -0.235, FORE)
        ]);

        // wrist: pitch, side, roll
        const pitch = node(elbow, FORE, 0, 0);
        add(pitch, shell, [
            new T.RoundedBoxGeometry(0.3, 0.17, 0.2, corners, 0.05).translate(0.11, 0, 0),
            drum(0.115, 0.3, 0.02).translate(WRIST, 0, 0)
        ]);
        const sideJoint = node(pitch, WRIST, 0, 0);
        add(sideJoint, dark, [drum(0.09, 0.34, 0.015), alongX(drum(0.085, 0.16, 0.012)).translate(0.12, 0, 0)]);
        add(sideJoint, paint, [alongX(drum(0.125, 0.07, 0.015)).translate(0.2, 0, 0)]);
        const roll = node(sideJoint);
        add(roll, shell, [alongX(drum(0.12, 0.05, 0.012)).translate(0.265, 0, 0)]);
        add(roll, dark, [new T.RoundedBoxGeometry(0.11, 0.17, 0.5, corners, 0.03).translate(0.34, 0, 0)]);

        // two parallel fingers with soft pads
        const blade = new T.Shape();
        [[0.36, 0.012], [0.36, 0.12], [0.42, 0.125], [0.63, 0.06], [0.665, 0.03], [0.665, 0.012]].forEach(([x, z], i) => {
            if (i) blade.lineTo(x, z); else blade.moveTo(x, z);
        });
        blade.closePath();
        const fingers = [1, -1].map(sign => {
            const finger = node(roll);
            const flip = g => (sign > 0 ? g.rotateX(Math.PI / 2) : g.rotateX(-Math.PI / 2));
            add(finger, shell, [flip(plate(blade, 0.12, 0.01))]);
            add(finger, grip, [new T.RoundedBoxGeometry(0.17, 0.11, 0.024, 2, 0.008).translate(0.572, 0, sign * 0.012)]);
            return finger;
        });
        const joints = { yaw, shoulder, elbow, pitch, side: sideJoint, roll };

        function setPose(pose) {
            yaw.rotation.y = pose.yaw;
            shoulder.rotation.z = pose.shoulder;
            elbow.rotation.z = pose.elbow;
            pitch.rotation.z = pose.pitch;
            sideJoint.rotation.y = pose.side;
            roll.rotation.x = pose.roll;
        }
        // gap: distance from the centre line to each pad
        function setGrip(gap) {
            fingers[0].position.z = gap;
            fingers[1].position.z = -gap;
        }
        setGrip(0.2);
        return { root, joints, materials, setPose, setGrip };
    }

    // ---------------- blocks and tray for the opening screen ----------------
    // Everything is turned towards the base so the fingers always meet flat sides.
    const facing = (x, z) => Math.atan2(-z, x);
    const BLOCKS = [
        { name: 'blue block', x: -1.5, z: 1.0, half: 0.17 },
        { name: 'yellow block', x: -0.72, z: 1.72, half: 0.17 },
        { name: 'green block', x: 0.16, z: 1.98, half: 0.155 }
    ];
    const TRAY = { angle: -0.56, slots: [2.36, 1.93, 1.5] };
    TRAY.at = r => ({ x: Math.cos(TRAY.angle) * r, z: -Math.sin(TRAY.angle) * r });

    function buildProps(T, colors, detail = 1) {
        const { merge, round } = helpers(T, detail);
        const corners = detail < 1 ? 1 : 3;
        const material = (color, roughness = 0.45) => new T.MeshStandardMaterial({ color, roughness, metalness: 0.02 });
        const shapes = [
            () => new T.RoundedBoxGeometry(0.34, 0.34, 0.34, corners + 1, 0.035),
            () => new T.CylinderGeometry(0.17, 0.17, 0.34, round(48)),
            () => T.toCreasedNormals(new T.CylinderGeometry(0.179, 0.179, 0.34, 6), 0.3)
        ];
        const blocks = BLOCKS.map((block, i) => {
            const mesh = new T.Mesh(shapes[i](), material(colors.blocks[i]));
            mesh.position.set(block.x, 0.17, block.z);
            mesh.rotation.y = facing(block.x, block.z);
            mesh.castShadow = mesh.receiveShadow = true;
            return mesh;
        });
        const tray = new T.Group();
        const centre = TRAY.at(TRAY.slots[1]);
        tray.position.set(centre.x, 0, centre.z);
        tray.rotation.y = TRAY.angle;
        const base = new T.Mesh(merge([
            new T.RoundedBoxGeometry(1.5, 0.05, 0.62, corners, 0.02).translate(0, 0.026, 0),
            new T.RoundedBoxGeometry(1.5, 0.12, 0.05, corners, 0.02).translate(0, 0.06, 0.3),
            new T.RoundedBoxGeometry(1.5, 0.12, 0.05, corners, 0.02).translate(0, 0.06, -0.3),
            new T.RoundedBoxGeometry(0.05, 0.12, 0.62, corners, 0.02).translate(0.74, 0.06, 0),
            new T.RoundedBoxGeometry(0.05, 0.12, 0.62, corners, 0.02).translate(-0.74, 0.06, 0)
        ]), material(colors.dark, 0.55));
        base.castShadow = base.receiveShadow = true;
        tray.add(base);
        return { blocks, tray };
    }

    global.RobotArm = { solve, build, buildProps, helpers, facing, BLOCKS, TRAY, SHOULDER, UPPER, FORE, WRIST, TOOL, MAX_REACH: UPPER + FORE + WRIST + TOOL };
})(typeof window === 'undefined' ? globalThis : window);
