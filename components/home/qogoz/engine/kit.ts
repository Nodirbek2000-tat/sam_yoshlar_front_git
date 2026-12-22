import { clamp01, cross, normalize, type Mat4, type Vec3 } from "@/components/home/osmon/engine/math";

/** Egri chiziqlar, burilishlar va to'r (mesh) yig'uvchi. */

export const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];

export const UP: Vec3 = [0, 1, 0];

/** `#rrggbb` → yorug'lik hisobi uchun chiziqli rang */
export function linear(hex: string): Vec3 {
    const value = Number.parseInt(hex.replace("#", ""), 16);
    if (Number.isNaN(value)) return [0.8, 0.8, 0.8];
    const part = (shift: number) => (((value >> shift) & 255) / 255) ** 2.2;
    return [part(16), part(8), part(0)];
}

/* ---------------------------------- burilishlar ---------------------------------- */

export type Quat = readonly [x: number, y: number, z: number, w: number];

/** Uchta o'q (ustunlar) dan burilish. */
export function fromAxes(x: Vec3, y: Vec3, z: Vec3): Quat {
    const trace = x[0] + y[1] + z[2];
    if (trace > 0) {
        const s = Math.sqrt(trace + 1) * 2;
        return [(y[2] - z[1]) / s, (z[0] - x[2]) / s, (x[1] - y[0]) / s, s / 4];
    }
    if (x[0] > y[1] && x[0] > z[2]) {
        const s = Math.sqrt(1 + x[0] - y[1] - z[2]) * 2;
        return [s / 4, (y[0] + x[1]) / s, (z[0] + x[2]) / s, (y[2] - z[1]) / s];
    }
    if (y[1] > z[2]) {
        const s = Math.sqrt(1 + y[1] - x[0] - z[2]) * 2;
        return [(y[0] + x[1]) / s, s / 4, (z[1] + y[2]) / s, (z[0] - x[2]) / s];
    }
    const s = Math.sqrt(1 + z[2] - x[0] - y[1]) * 2;
    return [(z[0] + x[2]) / s, (z[1] + y[2]) / s, s / 4, (x[1] - y[0]) / s];
}

/** Oldinga (`forward`) qaragan jism: x — oldinga, y — tepa, `bank` — yonboshlash. */
export function heading(forward: Vec3, bank = 0): Quat {
    const x = normalize(forward);
    const flat = normalize(cross(x, UP));
    const rise = cross(flat, x);
    const [c, s] = [Math.cos(bank), Math.sin(bank)];
    const z = add(scale(flat, c), scale(rise, s));
    return fromAxes(x, cross(z, x), z);
}

export function slerp(a: Quat, b: Quat, t: number): Quat {
    const cosine = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
    const sign = cosine < 0 ? -1 : 1;
    const angle = Math.acos(Math.min(1, Math.abs(cosine)));
    const [p, q] = angle < 1e-3 ? [1 - t, t] : [Math.sin((1 - t) * angle) / Math.sin(angle), Math.sin(t * angle) / Math.sin(angle)];
    const mix = (i: 0 | 1 | 2 | 3) => a[i] * p + b[i] * q * sign;
    const out = [mix(0), mix(1), mix(2), mix(3)];
    const length = Math.hypot(...out) || 1;
    return [out[0] / length, out[1] / length, out[2] / length, out[3] / length];
}

/** `turn` ustiga o'q atrofida yana burilish (radian). */
export function spin([x, y, z, w]: Quat, axis: Vec3, angle: number): Quat {
    const [s, c] = [Math.sin(angle / 2), Math.cos(angle / 2)];
    const [a, b, d] = [axis[0] * s, axis[1] * s, axis[2] * s];
    const out = [c * x + a * w + b * z - d * y, c * y - a * z + b * w + d * x, c * z + a * y - b * x + d * w, c * w - a * x - b * y - d * z];
    const length = Math.hypot(...out) || 1;
    return [out[0] / length, out[1] / length, out[2] / length, out[3] / length];
}

export function pose([x, y, z, w]: Quat, at: Vec3, size: number): Mat4 {
    return new Float32Array([
        (1 - 2 * (y * y + z * z)) * size, 2 * (x * y + z * w) * size, 2 * (x * z - y * w) * size, 0,
        2 * (x * y - z * w) * size, (1 - 2 * (x * x + z * z)) * size, 2 * (y * z + x * w) * size, 0,
        2 * (x * z + y * w) * size, 2 * (y * z - x * w) * size, (1 - 2 * (x * x + y * y)) * size, 0,
        at[0], at[1], at[2], 1,
    ]);
}

export const STILL: Mat4 = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);

/** Quyosh ko'zi bilan (soya uchun): parallel nurlar, `radius` — qamrov yarmi. */
export function parallel(radius: number, near: number, far: number): Mat4 {
    return new Float32Array([1 / radius, 0, 0, 0, 0, 1 / radius, 0, 0, 0, 0, -2 / (far - near), 0, 0, 0, -(far + near) / (far - near), 1]);
}

/* ---------------------------------- egri chiziq ---------------------------------- */

const spline = (a: number, b: number, c: number, d: number, t: number) =>
    b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));

/** Nuqtalar orqali o'tadigan silliq yo'l, `t` — 0..1. */
export function curve(points: readonly Vec3[]) {
    const last = points.length - 1;
    const at = (i: number) => points[Math.max(0, Math.min(last, i))];
    return (t: number): Vec3 => {
        const x = clamp01(t) * last;
        const i = Math.min(last - 1, Math.floor(x));
        const f = x - i;
        const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
        return [spline(a[0], b[0], c[0], d[0], f), spline(a[1], b[1], c[1], d[1], f), spline(a[2], b[2], c[2], d[2], f)];
    };
}

/** Vaqti ko'rsatilgan qiymatlar orasida silliq o'tish: `[vaqt, qiymat…]` qatorlari. */
export function track(rows: readonly (readonly number[])[]) {
    const last = rows.length - 1;
    const row = (i: number) => rows[Math.max(0, Math.min(last, i))];
    return (time: number): readonly number[] => {
        if (time <= rows[0][0]) return rows[0].slice(1);
        if (time >= rows[last][0]) return rows[last].slice(1);
        let i = 0;
        while (rows[i + 1][0] < time) i += 1;
        const [b, c] = [row(i), row(i + 1)];
        const f = (time - b[0]) / (c[0] - b[0]);
        // Qo'shni bo'laklar uzunligi har xil — qiyalik vaqtga nisbatan olinadi, kamera siltanmaydi
        const slope = (j: number, k: number) => {
            const [p, n] = [row(j - 1), row(j + 1)];
            return j <= 0 || j >= last ? 0 : ((n[k] - p[k]) / (n[0] - p[0])) * (c[0] - b[0]);
        };
        return b.slice(1).map((value, n) => {
            const k = n + 1;
            const [m0, m1] = [slope(i, k), slope(i + 1, k)];
            const d = c[k] - value;
            return value + f * (m0 + f * (3 * d - 2 * m0 - m1 + f * (m0 + m1 - 2 * d)));
        });
    };
}

/* ---------------------------------- to'r ---------------------------------- */

/** Bitta uch: joy 3, rang 3, yuzasi 3, (turi, urug') 2 */
export const PAPER_SIZES = [3, 3, 3, 2] as const;

export const KIND = { plain: 0, lamp: 1, wood: 2 } as const;

export interface Look {
    readonly color: Vec3;
    readonly kind: (typeof KIND)[keyof typeof KIND];
    readonly seed?: number;
}

/** Qattiq narsalar (fonus, charxpalak) uchun to'r yig'uvchi. */
export class PaperMesh {
    private readonly data: number[] = [];

    private vertex(at: Vec3, face: Vec3, { color, kind, seed = 0 }: Look) {
        this.data.push(...at, ...color, ...face, kind, seed);
    }

    /** To'rtburchak: burchaklar aylana bo'ylab. */
    quad(a: Vec3, b: Vec3, c: Vec3, d: Vec3, look: Look) {
        const face = normalize(cross(sub(b, a), sub(d, a)));
        for (const at of [a, b, c, a, c, d]) this.vertex(at, face, look);
    }

    /** Aylanma jism: `rows` — pastdan tepaga [radius, balandlik] qatorlari, yuzasi silliq. */
    lathe([x, y, z]: Vec3, rows: readonly (readonly [number, number])[], sides: number, look: Look) {
        const slope = (i: number): Vec3 => {
            const [low, high] = [rows[Math.max(0, i - 1)], rows[Math.min(rows.length - 1, i + 1)]];
            return normalize([high[1] - low[1], low[0] - high[0], 0]);
        };
        const point = (i: number, side: number) => {
            const angle = (side / sides) * Math.PI * 2;
            const [c, s] = [Math.cos(angle), Math.sin(angle)];
            const [out, up] = slope(i);
            const at: Vec3 = [x + c * rows[i][0], y + rows[i][1], z + s * rows[i][0]];
            return { at, face: [c * out, up, s * out] as Vec3 };
        };
        for (let i = 0; i + 1 < rows.length; i++) {
            for (let side = 0; side < sides; side++) {
                const [a, b, c, d] = [point(i, side), point(i, side + 1), point(i + 1, side + 1), point(i + 1, side)];
                for (const { at, face } of [a, b, c, a, c, d]) this.vertex(at, face, look);
            }
        }
    }

    build() {
        return new Float32Array(this.data);
    }
}
