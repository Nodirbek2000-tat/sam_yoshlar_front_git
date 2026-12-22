import { clamp01, lerp, mixVec, type Vec3 } from "@/components/home/osmon/engine/math";

import { add, scale, sub } from "./kit";

/**
 * Varaqdan qushgacha: haqiqiy origami («qanot qoqadigan qush»).
 *
 * Harakat rasm almashtirish emas — kvadrat varaqning buklanish chiziqlari
 * bo'yicha hisoblanadi, qog'oz cho'zilmaydi:
 *   0 → 1  varaq soyabondek yopiladi (kvadrat asos)
 *   1 → 2  old va orqa qavat tepaga ochiladi (qush asosi)
 *   2 → 3  bo'yin va dum ko'tariladi, bosh egiladi
 *   3 → 4  qanotlar yoyiladi
 * Varaq yarim tomoni — 1, markaz (0, 0, 0), qush x o'qi bo'ylab qaraydi.
 */

const ROOT = Math.SQRT2;
const HALF = Math.SQRT1_2;
/** Qanot buklanadigan chiziq: markazdan shuncha pastda */
const HINGE = -(ROOT - 1);
const NECK = 1 / 6;
const TAIL = 0.3;
const HEAD = 0.28;

/* ---------------------------------- varaqdagi nuqtalar ---------------------------------- */

type Uv = readonly [number, number];
const mixUv = (a: Uv, b: Uv, t: number): Uv => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];

const [O, A, B, C, D]: readonly Uv[] = [[0, 0], [1, 1], [-1, 1], [-1, -1], [1, -1]];
const M: readonly Uv[] = [[0, 1], [-1, 0], [0, -1], [1, 0]];
const K = M.map((point) => mixUv(O, point, 2 - ROOT));
const R = [A, B, C, D].map((point) => mixUv(O, point, 1 - HALF));
const S = [mixUv(K[0], B, NECK), mixUv(K[1], B, NECK), mixUv(K[2], D, TAIL), mixUv(K[3], D, TAIL)];
const H = [M[0], S[0], R[1], S[1], M[1]].map((point) => mixUv(B, point, HEAD));
const FRONT = [M[0], K[0], R[0], K[3], M[3]].map((point) => mixUv(A, point, 0.5));
const BACK = [M[1], K[1], R[2], K[2], M[2]].map((point) => mixUv(C, point, 0.5));

const SHEET: readonly Uv[] = [O, A, B, C, D, ...M, ...K, ...R, ...S, ...H, ...FRONT, ...BACK];
const [m, k, r, s, h, front, back] = [5, 9, 13, 17, 21, 26, 31];

/** Uchma-uch qatlam: tepa nuqta, o'rta chiziq va asos chizig'i. */
const fan = (tip: number, middle: number, base: readonly number[]) =>
    base.slice(1).flatMap((_, i): (readonly number[])[] => [
        [tip, middle + i, middle + i + 1],
        [middle + i, base[i], base[i + 1]],
        [middle + i, base[i + 1], middle + i + 1],
    ]);

const FACES: readonly (readonly number[])[] = [
    ...fan(1, front, [m, k, r, k + 3, m + 3]),
    ...fan(3, back, [m + 1, k + 1, r + 2, k + 2, m + 2]),
    ...fan(2, h, [m, s, r + 1, s + 1, m + 1]),
    // Tana
    [0, k, r], [0, r, k + 3], [0, k, r + 1], [0, r + 1, k + 1],
    [0, k + 1, r + 2], [0, r + 2, k + 2], [0, k + 2, r + 3], [0, r + 3, k + 3],
    [m, k, s], [s, k, r + 1], [m + 1, k + 1, s + 1], [s + 1, k + 1, r + 1],
    // Dum
    [4, m + 3, s + 3], [m + 3, k + 3, s + 3], [4, s + 3, r + 3], [s + 3, k + 3, r + 3],
    [4, m + 2, s + 2], [m + 2, k + 2, s + 2], [4, s + 2, r + 3], [s + 2, k + 2, r + 3],
].map((face) => (area(face) < 0 ? [face[0], face[2], face[1]] : face));

/** Hamma uchburchak varaqning yozuvli tomonidan bir xil aylanadi — old va orqa beti adashmaydi. */
function area([a, b, c]: readonly number[]) {
    const [p, q, t] = [SHEET[a], SHEET[b], SHEET[c]];
    return (q[0] - p[0]) * (t[1] - p[1]) - (q[1] - p[1]) * (t[0] - p[0]);
}

export const BIRD_VERTICES = FACES.length * 3;
/** Joy 3 + varaqdagi o'rni 2 */
export const FOLD_SIZES = [3, 2] as const;

/* ---------------------------------- buklanish ---------------------------------- */

const turn = (degrees: number) => (degrees * Math.PI) / 180;
const flip = ([x, y, z]: Vec3): Vec3 => [-x, y, z];
const behind = ([x, y, z]: Vec3): Vec3 => [x, y, -z];

/** Qanot uchi: `angle` — 0 pastda, 180 tepada, 90 yonga yoyilgan. */
const wing = (angle: number, length = 1): Vec3 => [0, HINGE - Math.cos(turn(angle)) * length, Math.sin(turn(angle)) * length];

/** 0 → 1: hamma burchaklar bir vaqtda pastga yig'iladi. */
function umbrella(t: number) {
    const [sine, cosine] = [Math.sin(turn(t * 90)), Math.cos(turn(t * 90))];
    const side = 2 * Math.atan(sine);
    const tip: Vec3 = [0, -ROOT * sine, ROOT * cosine];
    const flank: Vec3 = [ROOT * Math.cos(side), -ROOT * Math.sin(side), 0];
    return { tip, flank, middle: [HALF, -HALF * sine, HALF * cosine] as Vec3 };
}

/** 1 → 2: qavat ko'tarilganda chekka o'rtasi (M) qayerda turishi — uchta masofadan topiladi. */
function tuck(tip: Vec3): Vec3 {
    const [center, out, radius]: [Vec3, Vec3, number] = [[0.35355, -0.56066, 0], [0.92388, -0.38268, 0], 0.38268];
    const gap = sub(tip, [0, -ROOT, 0]);
    const [a, b] = [radius * (out[0] * gap[0] + out[1] * gap[1]), radius * gap[2]];
    const reach = Math.hypot(a, b);
    if (reach < 1e-4) return [HALF, -HALF, 0];
    const goal = (tip[0] ** 2 + tip[1] ** 2 + tip[2] ** 2 - 2) / 2 - (center[0] * gap[0] + center[1] * gap[1]);
    const angle = Math.atan2(b, a) - Math.acos(Math.max(-1, Math.min(1, goal / reach)));
    return add(center, [out[0] * Math.cos(angle) * radius, out[1] * Math.cos(angle) * radius, Math.sin(angle) * radius]);
}

/** Oyoq (bo'yin yoki dum) buklanish chizig'idan aylanib chiqadi; oxirida aynan aksiga tushadi. */
function swing(foot: Vec3, crease: Vec3, t: number, side: 1 | -1): Vec3 {
    const pivot: Vec3 = [0, HINGE, 0];
    const line = Math.atan2(crease[1] - pivot[1], crease[0] - pivot[0]);
    const arm = sub(foot, crease);
    const start = Math.atan2(arm[1], arm[0]);
    const full = Math.PI * 2;
    const sweep = (((2 * (line - start)) % full) + full) % full;
    const angle = start + (side > 0 ? sweep : sweep - full) * t;
    const length = Math.hypot(arm[0], arm[1]);
    return [crease[0] + Math.cos(angle) * length, crease[1] + Math.sin(angle) * length, 0];
}

export interface Flap {
    /** Qanot burchagi: 90 — tekis yoyilgan, kattarog'i — ko'tarilgan */
    readonly wing: number;
    /** Qanot uchining egilishi */
    readonly bend: number;
}

/** Bosqich `t` (0..4) dagi hamma nuqtalar. */
function points(t: number, flap: Flap): readonly Vec3[] {
    const stage = (n: number) => clamp01(t - n);
    const { tip, flank, middle } = umbrella(stage(0));
    const isBase = t > 1;
    const lift = stage(1);
    const open = stage(3);

    const angle = isBase ? lerp(lift * 180, flap.wing, open) : 0;
    const apex = isBase ? wing(angle) : tip;
    const edge = isBase ? tuck(wing(Math.max(0.5, lift * 180))) : middle;

    // Yotqizilgan qavatlar bir-biriga tegib «miltillamasin» — orasi qalinlikcha ochiq
    const gap = 0.014 * clamp01(t - 0.6);
    const edges: readonly Vec3[] = [edge, behind(edge), flip(behind(edge)), flip(edge)].map((p, i) => add(p, [0, 0, (i === 0 || i === 3 ? 1 : -1) * gap]));
    const folds = [middle, behind(middle), flip(behind(middle)), flip(middle)].map((p) => scale(p, 2 - ROOT));
    const legs = { neck: flank, tail: flip(flank) };
    const tips = [tip, legs.neck, behind(tip), legs.tail];
    const ridges = tips.map((p, i) => add(scale(p, 1 - HALF), [0, 0, i === 0 ? gap * 2 : i === 2 ? -gap * 2 : 0]));
    const creases = [
        mixVec(folds[0], legs.neck, NECK),
        mixVec(folds[1], legs.neck, NECK),
        mixVec(folds[2], legs.tail, TAIL),
        mixVec(folds[3], legs.tail, TAIL),
    ];

    const raise = stage(2);
    const neck = raise > 0 ? swing(legs.neck, creases[0], clamp01(raise * 1.35), 1) : legs.neck;
    const tail = raise > 0 ? swing(legs.tail, creases[3], clamp01(raise * 1.2 - 0.2), -1) : legs.tail;

    const base = [edges[0], creases[0], ridges[1], creases[1], edges[1]];
    const collar = base.map((p) => mixVec(neck, p, HEAD));
    const nod = clamp01(raise * 3 - 2);
    const joint = collar[2];
    const beak = sub(neck, joint);
    const [c, sn] = [Math.cos(-1.5 * nod), Math.sin(-1.5 * nod)];
    const head: Vec3 = nod ? add(joint, [beak[0] * c - beak[1] * sn, beak[0] * sn + beak[1] * c, 0]) : neck;

    const bend = flap.bend * open;
    const half = (point: Vec3) => mixVec(apex, point, 0.5);
    const last = isBase && open > 0 ? add(mixVec(apex, [0, HINGE, 0], 0.5), sub(wing(angle - bend, 0.5), [0, HINGE, 0])) : apex;

    return [
        [0, 0, 0], last, head, behind(last), tail,
        ...edges, ...folds, ...ridges, ...creases, ...collar,
        ...[edges[0], folds[0], ridges[0], folds[3], edges[3]].map(half),
        ...[edges[1], folds[1], ridges[2], folds[2], edges[2]].map((p) => behind(half(behind(p)))),
    ];
}

export function writeBird(out: Float32Array, t: number, flap: Flap) {
    const at = points(t, flap);
    let place = 0;
    for (const face of FACES) {
        for (const index of face) {
            out.set(at[index], place);
            out.set(SHEET[index], place + 3);
            place += 5;
        }
    }
}

/* ---------------------------------- tekis varaq ---------------------------------- */

const CELLS = 22;
export const SHEET_VERTICES = CELLS * CELLS * 6;

/**
 * Hali buklanmagan varaq shamolda yengil to'lqinlanadi. `wave` nolga tushganda
 * shakli qush to'rining birinchi holati bilan bir xil — almashgani sezilmaydi.
 */
export function writeSheet(out: Float32Array, time: number, wave: number) {
    let place = 0;
    const put = (i: number, j: number) => {
        const [u, v] = [(i / CELLS) * 2 - 1, (j / CELLS) * 2 - 1];
        const far = u * u + v * v;
        const lift = (Math.sin(u * 1.7 + v * 0.8 + time * 1.1) * 0.09 + Math.sin(v * 2.6 - u + time * 1.7) * 0.035) * far + 0.05 * u * v;
        out[place] = (v - u) * HALF;
        out[place + 1] = lift * wave;
        out[place + 2] = (u + v) * HALF;
        out[place + 3] = u;
        out[place + 4] = v;
        place += 5;
    };
    for (let i = 0; i < CELLS; i++) {
        for (let j = 0; j < CELLS; j++) {
            put(i, j);
            put(i + 1, j);
            put(i + 1, j + 1);
            put(i, j);
            put(i + 1, j + 1);
            put(i, j + 1);
        }
    }
}
