// Things the arm works with further down the page: the rubber stamp for the moving boxes,
// and one small object per hobby. All drawn from simple shapes; used by arm.js.
(global => {
    const { helpers, facing } = global.RobotArm;

    // Where each object stands on the table, left to right.
    // half: how far the fingers close from the middle, y: height at which they hold it,
    // look: extra turn towards the visitor for the objects at the sides.
    const THINGS = [
        { id: 'tennis', x: -2.3, z: 0.5, half: 0.165, y: 0.19 },
        { id: 'climbing', x: -1.8, z: 1.3, half: 0.17, y: 0.2, look: -0.8 },
        { id: 'gaming', x: -1.02, z: 1.86, half: 0.2, y: 0.22 },
        { id: 'game', x: -0.1, z: 2.1, half: 0.15, y: 0.24 },
        { id: 'making', x: 0.84, z: 1.94, half: 0.19, y: 0.2 },
        { id: 'agents', x: 1.62, z: 1.42, half: 0.1, y: 0.17, look: -0.3 },
        { id: 'soccer', x: 2.18, z: 0.6, half: 0.19, y: 0.21 }
    ];
    THINGS.forEach(thing => { thing.turn = facing(thing.x, thing.z); });

    function build(T, colors, detail = 1) {
        const { plate, drum, alongX, merge, round } = helpers(T, detail);
        const material = (color, roughness = 0.5, metalness = 0.02) => new T.MeshStandardMaterial({ color, roughness, metalness });
        const paints = {
            red: material(colors.paint, 0.4), white: material('#eceeed', 0.45), dark: material(colors.dark, 0.55), black: material('#1d2226', 0.6),
            yellow: material(colors.blocks[1]), blue: material(colors.blocks[0], 0.6), green: material(colors.blocks[2]), ball: material('#cfe03c', 0.8), steel: material(colors.steel, 0.35, 0.8)
        };
        const add = (group, paint, ...list) => {
            const mesh = new T.Mesh(merge(list), paints[paint]);
            mesh.castShadow = mesh.receiveShadow = true;
            group.add(mesh);
        };
        // x points away from the arm, so the "front" of an object faces +x
        const upright = shape => shape.rotateY(Math.PI / 2);
        const blockOf = (w, h, d, r = 0.03) => new T.RoundedBoxGeometry(w, h, d, detail < 1 ? 1 : 3, r);

        const make = {
            tennis(g) {
                add(g, 'ball', new T.SphereGeometry(0.17, round(40), round(26)));
                const points = Array.from({ length: round(80) }, (_, i, all) => {
                    const t = i / (round(80)) * Math.PI * 2;
                    return new T.Vector3(0.75 * Math.cos(t) + 0.25 * Math.cos(3 * t), 0.75 * Math.sin(t) - 0.25 * Math.sin(3 * t), 0.866 * Math.sin(2 * t)).multiplyScalar(0.168);
                });
                add(g, 'white', new T.TubeGeometry(new T.CatmullRomCurve3(points, true), round(110), 0.0085, 5, true));
            },
            climbing(g) {
                // a jug: a lumpy half dome with a lip, bolted through the middle
                const dome = new T.SphereGeometry(0.2, round(44), round(30));
                const p = dome.attributes.position;
                for (let i = 0; i < p.count; i++) {
                    const v = new T.Vector3().fromBufferAttribute(p, i);
                    const a = Math.atan2(v.y, v.z);
                    const lump = 1 + 0.13 * Math.sin(3 * a + 0.8) + 0.07 * Math.sin(5 * a - 1) * Math.cos(v.x * 9);
                    const scoop = v.x > 0 ? 1 - 0.3 * Math.exp(-((v.y - 0.1) ** 2 + v.z ** 2) * 90) : 1;
                    v.set(Math.max(v.x, -0.05) * 0.95 * scoop, v.y * lump, v.z * lump * 0.86);
                    p.setXYZ(i, v.x, v.y, v.z);
                }
                dome.computeVertexNormals();
                add(g, 'blue', dome);
                add(g, 'steel', alongX(new T.CylinderGeometry(0.034, 0.034, 0.03, round(24))).translate(0.155, -0.045, 0));
                add(g, 'black', alongX(new T.CylinderGeometry(0.018, 0.018, 0.034, 6)).translate(0.157, -0.045, 0));
            },
            gaming(g) {
                const pad = new T.Shape();
                pad.moveTo(-0.13, 0.1);
                pad.lineTo(0.13, 0.1);
                pad.bezierCurveTo(0.2, 0.1, 0.2, 0.02, 0.22, -0.1);
                pad.bezierCurveTo(0.23, -0.17, 0.15, -0.18, 0.12, -0.1);
                pad.lineTo(0.09, -0.05);
                pad.lineTo(-0.09, -0.05);
                pad.lineTo(-0.12, -0.1);
                pad.bezierCurveTo(-0.15, -0.18, -0.23, -0.17, -0.22, -0.1);
                pad.bezierCurveTo(-0.2, 0.02, -0.2, 0.1, -0.13, 0.1);
                add(g, 'dark', upright(plate(pad, 0.11, 0.028)));
                add(g, 'white', blockOf(0.03, 0.075, 0.024, 0.006).translate(0.062, 0.035, 0.115), blockOf(0.03, 0.024, 0.075, 0.006).translate(0.062, 0.035, 0.115),
                    alongX(drum(0.026, 0.04, 0.008)).translate(0.064, -0.022, 0.045), alongX(drum(0.026, 0.04, 0.008)).translate(0.064, -0.022, -0.045));
                const dot = (y, z) => alongX(new T.CylinderGeometry(0.0145, 0.0145, 0.03, round(18))).translate(0.062, y, z);
                add(g, 'red', dot(0.065, -0.115), dot(0.005, -0.115));
                add(g, 'yellow', dot(0.035, -0.085), dot(0.035, -0.145));
            },
            game(g) {
                // a cartridge with an empty label
                add(g, 'green', blockOf(0.1, 0.3, 0.3, 0.02).translate(0, 0.03, 0), blockOf(0.08, 0.08, 0.22, 0.012).translate(0, -0.14, 0));
                add(g, 'white', blockOf(0.02, 0.17, 0.22, 0.008).translate(0.046, 0.055, 0));
                add(g, 'dark', ...[-0.055, -0.075, -0.095].map(y => blockOf(0.012, 0.009, 0.22, 0.003).translate(0.048, y, 0)));
            },
            making(g) {
                const gear = new T.Shape();
                const teeth = 11;
                for (let i = 0; i < teeth; i++) {
                    [[-0.36, 0.158], [-0.2, 0.2], [0.2, 0.2], [0.36, 0.158]].forEach(([k, r], n) => {
                        const a = (i + k) / teeth * Math.PI * 2;
                        const to = [Math.cos(a) * r, Math.sin(a) * r];
                        if (i || n) gear.lineTo(...to); else gear.moveTo(...to);
                    });
                }
                gear.closePath();
                const hub = new T.Path();
                hub.absarc(0, 0, 0.052, 0, Math.PI * 2, true);
                gear.holes.push(hub);
                for (let i = 0; i < 5; i++) {
                    const a = i / 5 * Math.PI * 2;
                    const hole = new T.Path();
                    hole.absarc(Math.cos(a) * 0.104, Math.sin(a) * 0.104, 0.024, 0, Math.PI * 2, true);
                    gear.holes.push(hole);
                }
                // stacked thin plates, like printed layers
                add(g, 'yellow', ...[-0.045, -0.015, 0.015, 0.045].map(z => upright(plate(gear, 0.031, 0.004, z))));
            },
            agents(g) {
                add(g, 'red', blockOf(0.36, 0.075, 0.19).translate(-0.01, -0.045, 0), blockOf(0.12, 0.05, 0.13, 0.02).translate(0.2, -0.055, 0), blockOf(0.03, 0.03, 0.24, 0.01).translate(-0.19, 0.075, 0));
                add(g, 'dark', blockOf(0.1, 0.13, 0.13).translate(-0.07, 0.03, 0), blockOf(0.02, 0.1, 0.02, 0.005).translate(-0.185, 0.02, 0.06), blockOf(0.02, 0.1, 0.02, 0.005).translate(-0.185, 0.02, -0.06));
                add(g, 'white', new T.SphereGeometry(0.062, round(26), round(18)).translate(-0.045, 0.125, 0));
                add(g, 'black', blockOf(0.045, 0.035, 0.085, 0.012).translate(-0.003, 0.13, 0),
                    ...[[0.13, 0.125], [0.13, -0.125], [-0.13, 0.13], [-0.13, -0.13]].map(([x, z]) => drum(0.066, 0.06, 0.014).rotateX(Math.PI / 2).translate(x, -0.074, z)));
            },
            soccer(g) {
                const r = 0.19;
                add(g, 'white', new T.SphereGeometry(r, round(44), round(30)));
                // twelve dark patches at the corners of an icosahedron
                const k = (1 + Math.sqrt(5)) / 2;
                const corners = [[0, 1, k], [0, -1, k], [0, 1, -k], [0, -1, -k], [1, k, 0], [-1, k, 0], [1, -k, 0], [-1, -k, 0], [k, 0, 1], [k, 0, -1], [-k, 0, 1], [-k, 0, -1]];
                const fan = [];
                const ring = 3;
                const spoke = (n, k) => [Math.cos(n * Math.PI * 0.4) * k * 0.078 / ring, Math.sin(n * Math.PI * 0.4) * k * 0.078 / ring];
                for (let n = 0; n < 5; n++) {
                    const [a, b] = [spoke(n, 1), spoke(n + 1, 1)];
                    const at = (i, j) => [a[0] * i + b[0] * j, a[1] * i + b[1] * j];
                    for (let i = 0; i < ring; i++) {
                        for (let j = 0; i + j < ring; j++) {
                            fan.push(at(i, j), at(i + 1, j), at(i, j + 1));
                            if (i + j < ring - 1) fan.push(at(i + 1, j), at(i + 1, j + 1), at(i, j + 1));
                        }
                    }
                }
                add(g, 'black', ...corners.map(at => {
                    const patch = new T.BufferGeometry();
                    const up = new T.Vector3(...at).normalize();
                    const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), up);
                    const spots = [], normals = [];
                    fan.forEach(([x, y]) => {
                        const v = new T.Vector3(x, y, 0).applyQuaternion(q).addScaledVector(up, r).normalize();
                        normals.push(v.x, v.y, v.z);
                        spots.push(v.x * (r + 0.004), v.y * (r + 0.004), v.z * (r + 0.004));
                    });
                    patch.setAttribute('position', new T.Float32BufferAttribute(spots, 3));
                    patch.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
                    return patch;
                }));
            }
        };
        const floor = { tennis: 0.17, climbing: 0.19, gaming: 0.17, game: 0.18, making: 0.2, agents: 0.14, soccer: 0.19 };
        const things = THINGS.map(thing => {
            const group = new T.Group();
            make[thing.id](group);
            group.position.set(thing.x, floor[thing.id], thing.z);
            group.rotation.y = thing.turn - (thing.look || 0);
            return { ...thing, group, rest: floor[thing.id], home: group.position.clone() };
        });

        // ---- the stamp: a knob in the fingers, a red block, a rubber face ----
        const stamp = new T.Group();
        const LENGTH = 0.5;
        const { turned } = helpers(T, detail);
        const wood = material('#b9773c', 0.5);
        const knob = new T.Mesh(turned([[0, 0.05], [0.05, 0.05], [0.075, 0.03], [0.08, -0.01], [0.06, -0.06], [0.05, -0.16], [0.07, -0.22], [0.12, -0.26], [0, -0.26]]), wood);
        const foot = new T.Mesh(turned([[0, -0.26], [0.27, -0.26], [0.3, -0.29], [0.3, -0.42], [0.28, -0.44], [0, -0.44]]), paints.red);
        const rubber = new T.Mesh(turned([[0, -0.44], [0.285, -0.44], [0.285, -LENGTH], [0, -LENGTH]]), paints.black);
        [knob, foot, rubber].forEach(mesh => {
            mesh.castShadow = mesh.receiveShadow = true;
            stamp.add(mesh);
        });
        return { things, stamp, LENGTH };
    }

    global.ArmThings = { build, THINGS };
})(typeof window === 'undefined' ? globalThis : window);
