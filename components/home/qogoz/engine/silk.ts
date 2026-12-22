import { cross, dot, lerp, normalize, type Vec3 } from "@/components/home/osmon/engine/math";

import { add, curve, KIND, linear, PaperMesh, scale, sub, UP } from "./kit";
import { riverAt } from "./plan";

/**
 * Atlas mato — osmondan daraxt o'sadigan joygacha tushadigan yo'l.
 * Qush uning ustida uchadi, oltin sharcha esa uning o'rtasidan dumalaydi.
 */

const PATH = curve([
    [-10, 37, 34],
    [-19, 32, 13],
    [-10, 26, -11],
    [12, 21, -15],
    [23, 16, 4],
    [11, 11.5, 21],
    [-10, 8, 17],
    [-17, 5.4, -3],
    [-8, 3.9, -14.4],
    [6, 2.6, -10],
    [7.5, 1.5, 0.5],
    [2.4, 0.7, 3.6],
    [0, 0.1, 0.3],
]);

export const silkAt = PATH;

const STEP = 0.004;
export const silkAlong = (u: number): Vec3 => normalize(sub(PATH(Math.min(1, u + STEP)), PATH(Math.max(0, u - STEP))));

export const silkWidth = (u: number) => lerp(5.4, 1.7, u);

/** Yo'l ustidagi nuqta: burilishda mato ichkariga og'adi — sharcha tushib ketmaydi. */
export function silkFrame(u: number) {
    const at = PATH(u);
    const along = silkAlong(u);
    const inward = normalize([-at[0], 0, -at[2]]);
    const lean = add(UP, scale(inward, 0.42 * (1 - u * u)));
    const normal = normalize(sub(lean, scale(along, dot(along, lean))));
    return { at, along, normal, side: cross(along, normal) };
}

/** O'rta chiziq 3, yon 3, tepa 3, (u, v) 2 */
export const SILK_SIZES = [3, 3, 3, 2] as const;

export function buildSilk(rows: number, columns: number) {
    const data: number[] = [];
    const indices: number[] = [];
    for (let i = 0; i <= rows; i++) {
        const u = i / rows;
        const { at, normal, side } = silkFrame(u);
        const wide = scale(side, silkWidth(u) / 2);
        for (let j = 0; j <= columns; j++) data.push(...at, ...wide, ...normal, u, (j / columns) * 2 - 1);
    }
    const row = columns + 1;
    for (let i = 0; i < rows; i++) {
        for (let j = 0; j < columns; j++) {
            const a = i * row + j;
            indices.push(a, a + 1, a + row, a + 1, a + row + 1, a + row);
        }
    }
    return { data: new Float32Array(data), indices: new Uint32Array(indices) };
}

/** Mato yoqalab osilgan qog'oz fonuslar: sharcha yetib borganda yonadi (`v` — yo'ldagi joyi). */
export function buildLamps(from: number, count: number) {
    const mesh = new PaperMesh();
    const [shell, rim] = [linear("#f3bd7c"), linear("#a83a26")];
    for (let i = 0; i < count; i++) {
        const u = lerp(from, 0.965, i / (count - 1));
        const { at, side } = silkFrame(u);
        const reach = silkWidth(u) / 2 + 0.75;
        for (const hand of [-1, 1]) {
            const [x, y, z] = add(at, scale(side, reach * hand));
            const size = lerp(0.42, 0.24, u);
            const shade = [[0.52, -0.04], [0.8, 0.12], [1, 0.42], [1.04, 0.72], [0.94, 1.06], [0.7, 1.34], [0.5, 1.44]] as const;
            mesh.lathe([x, y, z], shade.map(([r, h]) => [r * size, h * size] as const), 20, { color: shell, kind: KIND.lamp, seed: u });
            const cap = [[0.02, 1.78], [0.1, 1.7], [0.34, 1.6], [0.66, 1.42]] as const;
            mesh.lathe([x, y, z], [...cap].reverse().map(([r, h]) => [r * size, h * size] as const), 20, { color: rim, kind: KIND.plain, seed: u });
            mesh.lathe([x, y, z], [[0.03, -0.34], [0.05, -0.12], [0.5, -0.1], [0.55, 0]].map(([r, h]) => [r * size, h * size] as const), 20, { color: rim, kind: KIND.plain, seed: u });
        }
    }
    return mesh.build();
}

/** Konigildagi qog'oz ustaxonalaridagidek charxpalak — o'z o'qi atrofida chiziladi. */
export function buildWheel() {
    const mesh = new PaperMesh();
    const blades = 16;
    const [wood, dark] = [{ color: linear("#b98a5e"), kind: KIND.wood }, { color: linear("#8a6240"), kind: KIND.wood }];
    const ring = (radius: number, angle: number, z: number): Vec3 => [Math.cos(angle) * radius, Math.sin(angle) * radius, z];
    for (let i = 0; i < blades; i++) {
        const [a, b] = [(i / blades) * Math.PI * 2, ((i + 1) / blades) * Math.PI * 2];
        for (const z of [-0.45, 0.45]) {
            mesh.quad(ring(2, a, z), ring(2, b, z), ring(2.22, b, z), ring(2.22, a, z), wood);
            mesh.quad(ring(0.1, a - 0.4, z), ring(0.1, a + 0.4, z), ring(2.05, a + 0.035, z), ring(2.05, a - 0.035, z), dark);
        }
        mesh.quad(ring(1.75, a, -0.45), ring(1.75, a, 0.45), ring(2.6, a + 0.1, 0.45), ring(2.6, a + 0.1, -0.45), wood);
    }
    return mesh.build();
}

export const WHEEL_AT: Vec3 = [-11, 1.75, riverAt(-11) + 0.4];
