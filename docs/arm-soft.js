// A small software renderer for the robot arm, for browsers without WebGL.
// It takes the same scene and camera as three.js and draws with a depth buffer on a 2D canvas:
// shading comes from one lookup table per material, the shadow is the scene flattened onto the floor.
// Used by arm.js. Needs the three.js bundle for its math.
(global => {
    const SIZE = 64;            // resolution of a shading table
    const HALF = SIZE / 2;
    const LIGHT = [0.372, 0.802, 0.466];
    const FILL = [-0.72, 0.42, 0.55];

    const encode = v => 255 * (v <= 0 ? 0 : v >= 1 ? 1 : v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055);

    class SoftRenderer {
        constructor({ canvas, T }) {
            this.canvas = canvas;
            this.context = canvas.getContext('2d');
            if (!this.context) throw new Error('No 2D canvas');
            this.isSoft = true;
            this.shadowMap = {};
            this.ratio = 1;
            this.samples = 2;     // along each side of a pixel, 1 or 2
            this.shapes = new Map();
            this.tables = new Map();
            this.full = new T.Matrix4();
            this.flat = new T.Matrix4();
            this.projection = new T.Matrix4();
            this.last = null;
            this.turn = '';
        }

        setPixelRatio(ratio) { this.ratio = ratio; }

        setSize(w, h) {
            this.w = Math.max(1, Math.round(w * this.ratio));
            this.h = Math.max(1, Math.round(h * this.ratio));
            this.ss = this.samples;
            this.canvas.width = this.w;
            this.canvas.height = this.h;
            const count = this.w * this.h * this.ss * this.ss;
            this.color = new Uint32Array(count);
            this.depth = new Float32Array(count).fill(2);
            this.rowStart = new Int32Array(this.h * this.ss).fill(1e9);
            this.rowEnd = new Int32Array(this.h * this.ss).fill(-1);
            this.image = this.context.createImageData(this.w, this.h);
            this.pixels = new Uint32Array(this.image.data.buffer);
            // the shadow is soft, so half the resolution is plenty
            this.sw = (this.w >> 1) + 1;
            this.sh = (this.h >> 1) + 1;
            this.mask = new Uint8Array(this.sw * this.sh);
            this.blurred = new Uint8Array(this.sw * this.sh);
            this.last = null;
        }

        // positions and normals of a geometry as flat triangles
        shape(geometry) {
            let shape = this.shapes.get(geometry);
            if (!shape) {
                const g = geometry.index ? geometry.toNonIndexed() : geometry;
                const count = g.attributes.position.count;
                shape = { p: g.attributes.position.array, n: g.attributes.normal.array, count, at: new Float32Array(count * 5) };
                this.shapes.set(geometry, shape);
            }
            return shape;
        }

        // colour for every direction a surface can face, seen from the current camera
        table(material, view) {
            let entry = this.tables.get(material);
            const { r, g, b } = material.color;
            const key = `${this.turn}${r},${g},${b}`;
            if (entry?.key === key) return entry.data;
            entry = entry || { data: new Uint32Array(SIZE * SIZE) };
            entry.key = key;
            this.tables.set(material, entry);
            const e = view.elements;
            const seen = v => [e[0] * v[0] + e[4] * v[1] + e[8] * v[2], e[1] * v[0] + e[5] * v[1] + e[9] * v[2], e[2] * v[0] + e[6] * v[1] + e[10] * v[2]];
            const [lx, ly, lz] = seen(LIGHT), [fx, fy, fz] = seen(FILL), [ux, uy, uz] = seen([0, 1, 0]);
            const hl = Math.hypot(lx, ly, lz + 1);
            const hx = lx / hl, hy = ly / hl, hz = (lz + 1) / hl;
            const metal = material.metalness, rough = material.roughness;
            const shine = 2 / (rough ** 4 + 0.01), gloss = (1 - rough) * (0.3 + metal * 0.9);
            for (let j = 0; j < SIZE; j++) {
                for (let i = 0; i < SIZE; i++) {
                    let x = (i + 0.5) / HALF - 1, y = (j + 0.5) / HALF - 1;
                    const long = Math.hypot(x, y);
                    if (long > 0.999) { x /= long * 1.001; y /= long * 1.001; }
                    const z = Math.sqrt(Math.max(0, 1 - x * x - y * y));
                    const sky = 0.5 + 0.5 * (x * ux + y * uy + z * uz);
                    const key1 = Math.max(0, x * lx + y * ly + z * lz);
                    const fill = Math.max(0, x * fx + y * fy + z * fz);
                    const light = 0.24 + 0.4 * sky * sky + 0.74 * key1 + 0.24 * fill;
                    const spec = Math.pow(Math.max(0, x * hx + y * hy + z * hz), shine) * gloss + (1 - z) ** 4 * 0.14 * sky;
                    entry.data[j * SIZE + i] = 0xff000000
                        | encode(b * light + spec) << 16 | encode(g * light + spec) << 8 | encode(r * light + spec);
                }
            }
            return entry.data;
        }

        render(scene, camera) {
            const { w, h, ss } = this;
            const W = w * ss, H = h * ss;
            scene.updateMatrixWorld();
            const view = camera.matrixWorldInverse;
            this.turn = [0, 1, 2, 4, 5, 6].map(i => view.elements[i].toFixed(2)).join();
            this.projection.multiplyMatrices(camera.projectionMatrix, view);
            this.box = [W, H, 0, 0];
            this.shade = [this.sw, this.sh, 0, 0];

            const solids = [], spots = [];
            let floor = null;
            const walk = object => {
                if (!object.visible) return;
                const m = object.material;
                if (m?.isMeshStandardMaterial) solids.push(object);
                else if (m?.isShadowMaterial) floor = object;
                else if (m?.map) spots.push(object);
                object.children.forEach(walk);
            };
            walk(scene);

            solids.forEach(mesh => this.solid(mesh, view, W, H));
            const strength = floor ? floor.material.opacity * 1.5 : 0;
            if (strength > 0.01) {
                // everything pressed flat onto the floor, along the light
                const y = floor.matrixWorld.elements[13];
                const [a, b, c] = LIGHT;
                this.flat.set(1, -a / b, 0, a * y / b, 0, 0, 0, y, 0, -c / b, 1, c * y / b, 0, 0, 0, 1).premultiply(this.projection);
                solids.forEach(mesh => { if (mesh.castShadow) this.flatten(mesh, y); });
                this.soften(Math.max(2, Math.round(h * 0.006)));
            }
            this.resolve(strength);
            spots.forEach(mesh => this.spot(mesh));
        }

        solid(mesh, view, W, H) {
            const { p, n, count, at } = this.shape(mesh.geometry);
            const m = this.full.multiplyMatrices(this.projection, mesh.matrixWorld).elements;
            const v = view.elements, o = mesh.matrixWorld.elements;
            const size = Math.hypot(o[0], o[1], o[2]) || 1;
            // normals into the camera's frame, ready for the table lookup
            const row = (r, c) => (v[r] * o[c] + v[r + 4] * o[c + 1] + v[r + 8] * o[c + 2]) / size * (HALF - 1);
            const a0 = row(0, 0), a1 = row(0, 4), a2 = row(0, 8), b0 = row(1, 0), b1 = row(1, 4), b2 = row(1, 8);
            for (let i = 0, k = 0, q = 0; i < count; i++, k += 3, q += 5) {
                const x = p[k], y = p[k + 1], z = p[k + 2];
                const d = 1 / (m[3] * x + m[7] * y + m[11] * z + m[15]);
                at[q] = ((m[0] * x + m[4] * y + m[8] * z + m[12]) * d + 1) * 0.5 * W;
                at[q + 1] = (1 - (m[1] * x + m[5] * y + m[9] * z + m[13]) * d) * 0.5 * H;
                at[q + 2] = (m[2] * x + m[6] * y + m[10] * z + m[14]) * d;
                at[q + 3] = a0 * n[k] + a1 * n[k + 1] + a2 * n[k + 2] + HALF;
                at[q + 4] = b0 * n[k] + b1 * n[k + 1] + b2 * n[k + 2] + HALF;
            }
            const table = this.table(mesh.material, view);
            const { color, depth, box, rowStart, rowEnd } = this;
            for (let q = 0, end = count * 5; q < end; q += 15) {
                const x0 = at[q], y0 = at[q + 1], x1 = at[q + 5], y1 = at[q + 6], x2 = at[q + 10], y2 = at[q + 11];
                const area = (x1 - x0) * (y2 - y0) - (y1 - y0) * (x2 - x0);
                if (area >= 0) continue;
                const left = Math.max(0, Math.ceil(Math.min(x0, x1, x2) - 0.5)), right = Math.min(W - 1, Math.floor(Math.max(x0, x1, x2) - 0.5));
                const top = Math.max(0, Math.ceil(Math.min(y0, y1, y2) - 0.5)), bottom = Math.min(H - 1, Math.floor(Math.max(y0, y1, y2) - 0.5));
                if (left > right || top > bottom) continue;
                if (left < box[0]) box[0] = left;
                if (top < box[1]) box[1] = top;
                if (right > box[2]) box[2] = right;
                if (bottom > box[3]) box[3] = bottom;
                const inv = 1 / area;
                const e0x = (y1 - y2) * inv, e0y = (x2 - x1) * inv, e1x = (y2 - y0) * inv, e1y = (x0 - x2) * inv;
                const cx = left + 0.5, cy = top + 0.5;
                let r0 = (cx - x1) * e0x + (cy - y1) * e0y, r1 = (cx - x2) * e1x + (cy - y2) * e1y;
                const z0 = at[q + 2], z1 = at[q + 7], z2 = at[q + 12];
                const n0 = at[q + 3], n1 = at[q + 8], n2 = at[q + 13], m0 = at[q + 4], m1 = at[q + 9], m2 = at[q + 14];
                const e2x = -e0x - e1x;
                for (let y = top; y <= bottom; y++, r0 += e0y, r1 += e1y) {
                    // where this row enters and leaves the triangle
                    const r2 = 1 - r0 - r1;
                    let from = 0, to = right - left;
                    if (e0x > 0) from = Math.max(from, -r0 / e0x); else if (e0x < 0) to = Math.min(to, -r0 / e0x); else if (r0 < 0) continue;
                    if (e1x > 0) from = Math.max(from, -r1 / e1x); else if (e1x < 0) to = Math.min(to, -r1 / e1x); else if (r1 < 0) continue;
                    if (e2x > 0) from = Math.max(from, -r2 / e2x); else if (e2x < 0) to = Math.min(to, -r2 / e2x); else if (r2 < 0) continue;
                    from = Math.ceil(from - 1e-4);
                    to = Math.floor(to + 1e-4);
                    if (from > to) continue;
                    if (left + from < rowStart[y]) rowStart[y] = left + from;
                    if (left + to > rowEnd[y]) rowEnd[y] = left + to;
                    const a = r0 + from * e0x, b = r1 + from * e1x, c = 1 - a - b;
                    let z = a * z0 + b * z1 + c * z2, u = a * n0 + b * n1 + c * n2, v = a * m0 + b * m1 + c * m2;
                    const dz = e0x * z0 + e1x * z1 + e2x * z2, du = e0x * n0 + e1x * n1 + e2x * n2, dv = e0x * m0 + e1x * m1 + e2x * m2;
                    for (let k = y * W + left + from, last = k + to - from; k <= last; k++, z += dz, u += du, v += dv) {
                        if (z >= depth[k]) continue;
                        depth[k] = z;
                        color[k] = table[(v | 0) * SIZE + (u | 0)];
                    }
                }
            }
        }

        flatten(mesh, level) {
            const { p, count, at } = this.shape(mesh.geometry);
            const o = mesh.matrixWorld.elements;
            if (o[13] < level - 0.5) return;
            const m = this.full.multiplyMatrices(this.flat, mesh.matrixWorld).elements;
            const W = this.w / 2, H = this.h / 2, { mask, sw, sh, shade } = this;
            for (let i = 0, k = 0, q = 0; i < count; i++, k += 3, q += 2) {
                const x = p[k], y = p[k + 1], z = p[k + 2];
                const d = 1 / (m[3] * x + m[7] * y + m[11] * z + m[15]);
                at[q] = ((m[0] * x + m[4] * y + m[8] * z + m[12]) * d + 1) * 0.5 * W;
                at[q + 1] = (1 - (m[1] * x + m[5] * y + m[9] * z + m[13]) * d) * 0.5 * H;
            }
            for (let q = 0, end = count * 2; q < end; q += 6) {
                const x0 = at[q], y0 = at[q + 1], x1 = at[q + 2], y1 = at[q + 3], x2 = at[q + 4], y2 = at[q + 5];
                const area = (x1 - x0) * (y2 - y0) - (y1 - y0) * (x2 - x0);
                if (area >= 0) continue;
                const left = Math.max(0, Math.ceil(Math.min(x0, x1, x2) - 0.5)), right = Math.min(sw - 1, Math.floor(Math.max(x0, x1, x2) - 0.5));
                const top = Math.max(0, Math.ceil(Math.min(y0, y1, y2) - 0.5)), bottom = Math.min(sh - 1, Math.floor(Math.max(y0, y1, y2) - 0.5));
                if (left > right || top > bottom) continue;
                shade[0] = Math.min(shade[0], left);
                shade[1] = Math.min(shade[1], top);
                shade[2] = Math.max(shade[2], right);
                shade[3] = Math.max(shade[3], bottom);
                for (let y = top; y <= bottom; y++) {
                    const cy = y + 0.5;
                    for (let x = left, k = y * sw + left; x <= right; x++, k++) {
                        const cx = x + 0.5;
                        if ((x1 - x0) * (cy - y0) - (y1 - y0) * (cx - x0) <= 0
                            && (x2 - x1) * (cy - y1) - (y2 - y1) * (cx - x1) <= 0
                            && (x0 - x2) * (cy - y2) - (y0 - y2) * (cx - x2) <= 0) mask[k] = 255;
                    }
                }
            }
        }

        // two box blurs over the part that was drawn
        soften(r) {
            const { mask, blurred, sw, sh, shade } = this;
            if (shade[0] > shade[2]) return;
            const pad = r * 2 + 1;
            const x0 = shade[0] = Math.max(0, shade[0] - pad), y0 = shade[1] = Math.max(0, shade[1] - pad);
            const x1 = shade[2] = Math.min(sw - 1, shade[2] + pad), y1 = shade[3] = Math.min(sh - 1, shade[3] + pad);
            const scale = 1 / (r * 2 + 1);
            const pass = (from, to, start, stop, step, first, last, stride) => {
                for (let line = start; line <= stop; line++) {
                    const base = line * step;
                    let sum = 0;
                    for (let i = first; i <= Math.min(last, first + r); i++) sum += from[base + i * stride];
                    for (let i = first; i <= last; i++) {
                        to[base + i * stride] = sum * scale;
                        if (i + r + 1 <= last) sum += from[base + (i + r + 1) * stride];
                        if (i - r >= first) sum -= from[base + (i - r) * stride];
                    }
                }
            };
            for (let i = 0; i < 2; i++) {
                pass(mask, blurred, y0, y1, sw, x0, x1, 1);
                pass(blurred, mask, x0, x1, 1, y0, y1, sw);
            }
        }

        // average the samples, put the shadow behind them, and clear the buffers for the next frame
        resolve(strength) {
            const { w, h, ss, sw, color, depth, mask, pixels, box, shade, rowStart, rowEnd } = this;
            const W = w * ss, all = ss * ss;
            const x0 = Math.min(Math.floor(box[0] / ss), shade[0] * 2), y0 = Math.min(Math.floor(box[1] / ss), shade[1] * 2);
            const x1 = Math.min(w - 1, Math.max(Math.floor(box[2] / ss), shade[2] * 2 + 1)), y1 = Math.min(h - 1, Math.max(Math.floor(box[3] / ss), shade[3] * 2 + 1));
            if (this.last) this.context.clearRect(this.last[0], this.last[1], this.last[2], this.last[3]);
            this.last = null;
            if (x0 > x1 || y0 > y1) return;
            for (let y = y0; y <= y1; y++) {
                // the part of this row that holds anything solid
                let first = 1e9, last = -1;
                for (let j = y * ss; j < y * ss + ss; j++) {
                    first = Math.min(first, rowStart[j]);
                    last = Math.max(last, rowEnd[j]);
                    rowStart[j] = 1e9;
                    rowEnd[j] = -1;
                }
                first = Math.floor(first / ss);
                last = Math.floor(last / ss);
                const line = (y >> 1) * sw;
                for (let x = x0, k = y * w + x0; x <= x1; x++, k++) {
                    const dark = mask[line + (x >> 1)] / 255 * strength;
                    if (x < first || x > last) {
                        pixels[k] = dark * 255 << 24;
                        continue;
                    }
                    let hits = 0, r = 0, g = 0, b = 0;
                    let q = y * ss * W + x * ss;
                    for (let j = 0; j < ss; j++, q += W) {
                        for (let i = 0; i < ss; i++) {
                            const c = color[q + i];
                            if (c) {
                                hits++;
                                r += c & 255;
                                g += c >> 8 & 255;
                                b += c >> 16 & 255;
                                color[q + i] = 0;
                                depth[q + i] = 2;
                            }
                        }
                    }
                    if (hits === all) {
                        pixels[k] = 0xff000000 | b / all << 16 | g / all << 8 | r / all;
                        continue;
                    }
                    const alpha = hits / all + (1 - hits / all) * dark;
                    const part = alpha > 0 ? 1 / (all * alpha) : 0;
                    pixels[k] = alpha * 255 << 24 | b * part << 16 | g * part << 8 | r * part;
                }
            }
            if (shade[0] <= shade[2]) {
                for (let y = shade[1]; y <= shade[3]; y++) mask.fill(0, y * sw + shade[0], y * sw + shade[2] + 1);
            }
            this.context.putImageData(this.image, 0, 0, x0, y0, x1 - x0 + 1, y1 - y0 + 1);
            this.last = [x0, y0, x1 - x0 + 1, y1 - y0 + 1];
        }

        // a soft round contact shadow, drawn underneath what is already there
        spot(mesh) {
            const { context: c, w, h } = this;
            const { width, height } = mesh.geometry.parameters;
            const m = this.full.multiplyMatrices(this.projection, mesh.matrixWorld).elements;
            const place = (x, z) => {
                const d = m[3] * x + m[11] * z + m[15];
                return [((m[0] * x + m[8] * z + m[12]) / d + 1) / 2 * w, (1 - (m[1] * x + m[9] * z + m[13]) / d) / 2 * h];
            };
            const [ax, ay] = place(-width / 2, -height / 2), [bx, by] = place(width / 2, -height / 2), [cx, cy] = place(-width / 2, height / 2);
            const image = mesh.material.map.image;
            if (!image?.width || !image.getContext) return;
            c.save();
            c.globalCompositeOperation = 'destination-over';
            c.globalAlpha = Math.min(1, mesh.material.opacity);
            c.setTransform((bx - ax) / image.width, (by - ay) / image.width, (cx - ax) / image.height, (cy - ay) / image.height, ax, ay);
            c.drawImage(image, 0, 0);
            c.restore();
            const xs = [ax, bx, cx, bx + cx - ax], ys = [ay, by, cy, by + cy - ay];
            const box = [Math.min(...xs) - 2, Math.min(...ys) - 2, Math.max(...xs) + 2, Math.max(...ys) + 2];
            const l = this.last;
            if (l) {
                box[0] = Math.min(box[0], l[0]);
                box[1] = Math.min(box[1], l[1]);
                box[2] = Math.max(box[2], l[0] + l[2]);
                box[3] = Math.max(box[3], l[1] + l[3]);
            }
            this.last = [box[0], box[1], box[2] - box[0], box[3] - box[1]];
        }

        dispose() {}
    }

    global.ArmSoft = SoftRenderer;
})(typeof window === 'undefined' ? globalThis : window);
