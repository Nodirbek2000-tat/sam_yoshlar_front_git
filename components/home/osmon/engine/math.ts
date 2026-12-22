/** Bosh sahifadagi 3D sahna uchun kichik matematika — kutubxonasiz. */

export type Vec3 = readonly [number, number, number];
export type Mat4 = Float32Array;

export const clamp01 = (value: number) => Math.max(0, Math.min(1, value));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (t: number) => {
    const x = clamp01(t);
    return x * x * (3 - 2 * x);
};
export const ramp = (value: number, from: number, to: number) => smooth((value - from) / (to - from));

/** Kadr tezligiga bog'liq bo'lmagan yumshatish. */
export const damp = (current: number, target: number, rate: number, seconds: number) =>
    lerp(target, current, Math.exp(-rate * seconds));

export const mixVec = (a: Vec3, b: Vec3, t: number): Vec3 => [
    lerp(a[0], b[0], t),
    lerp(a[1], b[1], t),
    lerp(a[2], b[2], t),
];

export const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export const cross = (a: Vec3, b: Vec3): Vec3 => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
];

export const normalize = (a: Vec3): Vec3 => {
    const length = Math.hypot(a[0], a[1], a[2]) || 1;
    return [a[0] / length, a[1] / length, a[2] / length];
};

/** Har safar bir xil natija beradigan tasodifiy sonlar — sahna har ochilganda bir xil. */
export function randomFrom(seed: number) {
    let state = seed >>> 0;
    return () => {
        state = (state + 0x6d2b79f5) >>> 0;
        let t = state;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/* ---------------------------------- matritsalar (ustunma-ustun) ---------------------------------- */

export function multiply(a: Mat4, b: Mat4): Mat4 {
    const out = new Float32Array(16);
    for (let column = 0; column < 4; column++) {
        for (let row = 0; row < 4; row++) {
            out[column * 4 + row] =
                a[row] * b[column * 4] +
                a[4 + row] * b[column * 4 + 1] +
                a[8 + row] * b[column * 4 + 2] +
                a[12 + row] * b[column * 4 + 3];
        }
    }
    return out;
}

/** `shiftY` — ufq chizig'ini ekranda yuqori yoki pastga suradi, binolar og'ib ketmaydi. */
export function perspective(tan: number, aspect: number, near: number, far: number, shiftX: number, shiftY: number) {
    const out = new Float32Array(16);
    out[0] = 1 / (tan * aspect);
    out[5] = 1 / tan;
    out[8] = -shiftX;
    out[9] = -shiftY;
    out[10] = (far + near) / (near - far);
    out[11] = -1;
    out[14] = (2 * far * near) / (near - far);
    return out;
}

export interface Frame {
    readonly eye: Vec3;
    readonly right: Vec3;
    readonly up: Vec3;
    readonly forward: Vec3;
}

export function lookAt(eye: Vec3, target: Vec3): Frame {
    const forward = normalize([target[0] - eye[0], target[1] - eye[1], target[2] - eye[2]]);
    const right = normalize(cross(forward, [0, 1, 0]));
    return { eye, right, up: cross(right, forward), forward };
}

export function viewMatrix({ eye, right, up, forward }: Frame): Mat4 {
    const back: Vec3 = [-forward[0], -forward[1], -forward[2]];
    return new Float32Array([
        right[0], up[0], back[0], 0,
        right[1], up[1], back[1], 0,
        right[2], up[2], back[2], 0,
        -dot(right, eye), -dot(up, eye), -dot(back, eye), 1,
    ]);
}

export function placement(x: number, y: number, z: number, turn = 0, scale = 1): Mat4 {
    const c = Math.cos(turn) * scale;
    const s = Math.sin(turn) * scale;
    return new Float32Array([c, 0, -s, 0, 0, scale, 0, 0, s, 0, c, 0, x, y, z, 1]);
}

export function rotation(x: number, y: number, z: number): Mat4 {
    const [cx, sx, cy, sy, cz, sz] = [Math.cos(x), Math.sin(x), Math.cos(y), Math.sin(y), Math.cos(z), Math.sin(z)];
    const rx = new Float32Array([1, 0, 0, 0, 0, cx, sx, 0, 0, -sx, cx, 0, 0, 0, 0, 1]);
    const ry = new Float32Array([cy, 0, -sy, 0, 0, 1, 0, 0, sy, 0, cy, 0, 0, 0, 0, 1]);
    const rz = new Float32Array([cz, sz, 0, 0, -sz, cz, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    return multiply(rx, multiply(ry, rz));
}

export function apply(m: Mat4, [x, y, z]: Vec3): Vec3 {
    return [
        m[0] * x + m[4] * y + m[8] * z + m[12],
        m[1] * x + m[5] * y + m[9] * z + m[13],
        m[2] * x + m[6] * y + m[10] * z + m[14],
    ];
}
