import { DISTRICT_SHAPES, MAP_HEIGHT, MAP_WIDTH } from "@/components/home/district-map-data";

import type { Stop, View } from "./director";
import type { Gl, ProgramBank } from "./gl";
import { apply, multiply, perspective, placement, rotation, type Mat4, type Vec3 } from "./math";
import type { ProgramName } from "./shaders";
import { buildShape, mapPoint, PARTICLE_BYTES, SHAPE_NAMES, type DistrictCount, type ShapeName } from "./shapes";

/** Zarralar o'z «sahnasida» turadi: kamera markazdan shu masofada, ekran balandligi — 2 birlik. */
const DISTANCE = 3.2;

export interface ParticleFrame {
    readonly view: View;
    readonly time: number;
    readonly aspect: number;
    readonly isTall: boolean;
    readonly pointer: readonly [number, number];
    /** Harakat: 0 — «harakatni kamaytirish» yoqilgan */
    readonly motion: number;
    readonly lift: number;
    readonly district: number;
}

/** Yulduz zarralari: shakldan shaklga oqadi. */
export class Particles {
    private readonly buffers = new Map<ShapeName, WebGLBuffer>();
    private readonly pairs = new Map<string, WebGLVertexArrayObject>();
    private readonly paths = DISTRICT_SHAPES.map((shape) => new Path2D(shape.d));
    private readonly ruler = document.createElement("canvas").getContext("2d");
    private stage: Mat4 = placement(0, 0, 0);
    private map: { model: Mat4; spin: Mat4; at: Vec3; scale: number; aspect: number } | null = null;

    constructor(
        private readonly gl: Gl,
        private readonly bank: ProgramBank<ProgramName>,
        private readonly count: number,
        private readonly districts: () => readonly DistrictCount[],
    ) {}

    /** Shaklni tayyorlaydi (bir marta). */
    prepare(name: ShapeName): WebGLBuffer {
        const ready = this.buffers.get(name);
        if (ready) return ready;
        const { gl } = this;
        const buffer = gl.createBuffer();
        gl.bindVertexArray(null);
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, buildShape(name, this.count, this.districts()), gl.STATIC_DRAW);
        this.buffers.set(name, buffer);
        return buffer;
    }

    /** Hali tayyorlanmagan keyingi shakl; hammasi tayyor bo'lsa — `null`. */
    get waiting(): ShapeName | null {
        return SHAPE_NAMES.find((name) => !this.buffers.has(name)) ?? null;
    }

    private pair(from: ShapeName, to: ShapeName) {
        const key = `${from}>${to}`;
        const ready = this.pairs.get(key);
        if (ready) return ready;
        const { gl } = this;
        const buffers = [this.prepare(from), this.prepare(to)];
        const vao = gl.createVertexArray();
        gl.bindVertexArray(vao);
        buffers.forEach((buffer, i) => {
            gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
            gl.enableVertexAttribArray(i * 2);
            gl.vertexAttribPointer(i * 2, 4, gl.FLOAT, false, PARTICLE_BYTES, 0);
            gl.enableVertexAttribArray(i * 2 + 1);
            gl.vertexAttribPointer(i * 2 + 1, 4, gl.UNSIGNED_BYTE, true, PARTICLE_BYTES, 16);
        });
        gl.bindVertexArray(null);
        this.pairs.set(key, vao);
        return vao;
    }

    private model(stop: Stop, { time, aspect, isTall, pointer, motion }: ParticleFrame) {
        const { x, y, scale } = isTall ? stop.tall : stop.wide;
        const t = time * motion;
        const sway = (stop.sway ?? 0) * (Math.sin(t * 0.32) + pointer[0] * 0.9);
        const spin = rotation(
            stop.tilt[0] + stop.spin[0] * t + pointer[1] * 0.05,
            stop.tilt[1] + stop.spin[1] * t + sway,
            stop.tilt[2] + stop.spin[2] * t,
        );
        // Tor ekranda shakl eniga sig'sin
        const fit = Math.min(scale, aspect * 0.94);
        const at: Vec3 = [x * aspect, y, 0];
        const model = multiply(placement(at[0], at[1], at[2], 0, fit), spin);
        if (stop.shape === "xarita") this.map = { model, spin, at, scale: fit, aspect };
        return model;
    }

    update(frame: ParticleFrame) {
        const { aspect, pointer } = frame;
        const lens = perspective(1 / DISTANCE, aspect, 0.1, 20, 0, 0);
        this.stage = multiply(lens, placement(-pointer[0] * 0.05, pointer[1] * 0.03, -DISTANCE));
    }

    draw(frame: ParticleFrame, mode: 0 | 1, height: number) {
        const { gl, bank } = this;
        const { view, time, isTall, motion, lift, district } = frame;
        const { from, to, mix } = view;
        const alphaOf = (stop: Stop) => (isTall ? stop.tall : stop.wide).alpha;
        if (alphaOf(from) * (1 - mix) + alphaOf(to) * mix < 0.01) return;
        const vao = this.pair(from.shape, to.shape);
        const active = (stop: Stop) => (stop.shape === "xarita" ? district : 0);
        bank.get("particle")
            .mat4("uViewProjection", this.stage)
            .mat4("uFromModel", this.model(from, frame))
            .mat4("uToModel", this.model(to, frame))
            .float("uMix", mix)
            .float("uTime", time * motion)
            .float("uPixels", height * 0.0098)
            .float("uSwirl", motion)
            .float("uLift", lift)
            .float("uMode", mode)
            .vec3("uFromLook", [alphaOf(from), from.rise ?? 0, active(from)])
            .vec3("uToLook", [alphaOf(to), to.rise ?? 0, active(to)]);
        gl.disable(gl.DEPTH_TEST);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE);
        gl.bindVertexArray(vao);
        gl.drawArrays(gl.POINTS, 0, this.count);
        gl.bindVertexArray(null);
        gl.disable(gl.BLEND);
    }

    /** Ekrandagi nuqta (−1…1) ostidagi tuman kaliti yoki bo'sh satr. */
    pick(x: number, y: number): string {
        const { map, ruler, stage } = this;
        if (!map || !ruler) return "";
        const eye: Vec3 = [-stage[12] / stage[0], -stage[13] / stage[5], DISTANCE];
        const way: Vec3 = [(x * map.aspect) / DISTANCE, y / DISTANCE, -1];
        const toLocal = (v: Vec3): Vec3 => {
            const m = map.spin;
            return [
                (m[0] * v[0] + m[1] * v[1] + m[2] * v[2]) / map.scale,
                (m[4] * v[0] + m[5] * v[1] + m[6] * v[2]) / map.scale,
                (m[8] * v[0] + m[9] * v[1] + m[10] * v[2]) / map.scale,
            ];
        };
        const start = toLocal([eye[0] - map.at[0], eye[1] - map.at[1], eye[2] - map.at[2]]);
        const ray = toLocal(way);
        if (Math.abs(ray[1]) < 1e-4) return "";
        const t = -start[1] / ray[1];
        const half = MAP_WIDTH / 2;
        const px = (start[0] + ray[0] * t) * half + half;
        const py = (start[2] + ray[2] * t) * half + MAP_HEIGHT / 2;
        return DISTRICT_SHAPES.find((_, i) => ruler.isPointInPath(this.paths[i], px, py, "evenodd"))?.key ?? "";
    }

    /** Tuman markazining ekrandagi joyi (−1…1). */
    locate(key: string): readonly [number, number] | null {
        const shape = DISTRICT_SHAPES.find((item) => item.key === key);
        if (!shape || !this.map) return null;
        const [x, y, z] = apply(this.map.model, mapPoint(shape.cx, shape.cy, 0.12));
        const m = this.stage;
        const w = m[3] * x + m[7] * y + m[11] * z + m[15];
        const at = apply(m, [x, y, z]);
        return [at[0] / w, at[1] / w];
    }
}
