import { DISTRICT_SHAPES, MAP_HEIGHT, MAP_WIDTH } from "@/components/home/district-map-data";

import { randomFrom, type Vec3 } from "./math";

/**
 * Yulduz zarralari yig'iladigan shakllar. Har bir shaklda zarralar soni bir xil,
 * shuning uchun videokarta bir shakldan ikkinchisiga silliq o'tkaza oladi.
 *
 * O'lcham: shakl taxminan −1…1 ichida. Bitta zarra — 20 bayt:
 * joy 3 + kattalik 1 (float), rang 3 + guruh 1 (bayt). Guruh — tuman yoki
 * yo'nalishning tartib raqami (1 dan), tanlanganini yoritish uchun.
 */

export const SHAPE_NAMES = [
    "chang",
    "xarita",
    "kurra",
    "gul",
    "belgi",
    "chiroq",
    "galaktika",
    "yogdu",
] as const;

export type ShapeName = (typeof SHAPE_NAMES)[number];

export const PARTICLE_BYTES = 20;

export interface DistrictCount {
    readonly value: string;
    readonly youth: number;
    readonly startups: number;
}

type Rgb = readonly [number, number, number];

const AQUA: Rgb = [0.3, 0.92, 0.86];
const TURQ: Rgb = [0.1, 0.6, 0.62];
const LAPIS: Rgb = [0.16, 0.32, 0.86];
const GOLD: Rgb = [1, 0.68, 0.28];
const PEARL: Rgb = [0.92, 0.95, 1];

const TAU = Math.PI * 2;

const mixColor = (a: Rgb, b: Rgb, t: number): Rgb => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
];
const dim = (color: Rgb, k: number): Rgb => [color[0] * k, color[1] * k, color[2] * k];

class Cloud {
    readonly buffer: ArrayBuffer;
    private readonly floats: Float32Array;
    private readonly bytes: Uint8Array;
    private filled = 0;

    constructor(readonly count: number) {
        this.buffer = new ArrayBuffer(count * PARTICLE_BYTES);
        this.floats = new Float32Array(this.buffer);
        this.bytes = new Uint8Array(this.buffer);
    }

    get left() {
        return this.count - this.filled;
    }

    add([x, y, z]: Vec3, size: number, color: Rgb, group = 0) {
        if (this.filled >= this.count) return;
        const at = this.filled * 5;
        this.floats[at] = x;
        this.floats[at + 1] = y;
        this.floats[at + 2] = z;
        this.floats[at + 3] = size;
        const byte = this.filled * PARTICLE_BYTES + 16;
        color.forEach((value, i) => (this.bytes[byte + i] = Math.max(0, Math.min(255, value * 255))));
        this.bytes[byte + 3] = group;
        this.filled += 1;
    }
}

type Random = () => number;
type Builder = (cloud: Cloud, random: Random, districts: readonly DistrictCount[]) => void;

/** Shakl atrofida suzib yuradigan siyrak chang. */
function haze(cloud: Cloud, random: Random, amount: number) {
    for (let i = 0; i < amount; i++) {
        const r = 1.1 + random() * 1.7;
        const angle = random() * TAU;
        cloud.add(
            [Math.cos(angle) * r * 1.3, (random() * 2 - 1) * 1.1, Math.sin(angle) * r * 0.7],
            0.35 + random() * 0.45,
            dim(random() < 0.2 ? GOLD : LAPIS, 0.28 + random() * 0.3),
        );
    }
}

const chang: Builder = (cloud, random) => {
    while (cloud.left > 0) {
        const isNear = random() < 0.08;
        cloud.add(
            [(random() * 2 - 1) * 3.6, (random() * 2 - 1) * 1.9, random() * 3.4 - 3],
            isNear ? 1 + random() * 1.2 : 0.3 + random() * 0.45,
            dim(mixColor(random() < 0.16 ? GOLD : AQUA, LAPIS, random()), isNear ? 0.55 : 0.34),
        );
    }
};

/* ---------------------------------- viloyat xaritasi ---------------------------------- */

const MAP_SCALE = MAP_WIDTH / 2;

/** Xaritadagi nuqta → shakl fazosi (y — balandlik). */
export const mapPoint = (px: number, py: number, height = 0): Vec3 => [
    (px - MAP_WIDTH / 2) / MAP_SCALE,
    height,
    (py - MAP_HEIGHT / 2) / MAP_SCALE,
];

/** Yo'l faqat «M x y L x y … Z» dan iborat (`scripts/samarqand-map.mjs` shunday yozadi). */
function outlines(d: string): (readonly [number, number])[][] {
    return d
        .split("M")
        .filter(Boolean)
        .map((part) =>
            part
                .replace(/Z\s*$/, "")
                .split("L")
                .map((pair) => {
                    const [x, y] = pair.trim().split(/\s+/).map(Number);
                    return [x, y] as const;
                })
                .filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y)),
        );
}

/** Tumanlar ichidagi piksellar: har bir tuman o'z rangida kichik rasmga bo'yaladi. */
function districtPixels(): readonly (readonly number[])[] {
    const canvas = document.createElement("canvas");
    canvas.width = MAP_WIDTH;
    canvas.height = MAP_HEIGHT;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    const pixels: number[][] = DISTRICT_SHAPES.map(() => []);
    if (!context) return pixels;
    DISTRICT_SHAPES.forEach((shape, index) => {
        context.fillStyle = `rgb(${(index + 1) * 12}, ${255 - index * 7}, ${40 + ((index * 53) % 200)})`;
        context.fill(new Path2D(shape.d), "evenodd");
    });
    const { data } = context.getImageData(0, 0, MAP_WIDTH, MAP_HEIGHT);
    for (let i = 0; i < MAP_WIDTH * MAP_HEIGHT; i++) {
        const index = data[i * 4] / 12 - 1;
        const isExact =
            Number.isInteger(index) &&
            index >= 0 &&
            index < pixels.length &&
            data[i * 4 + 1] === 255 - index * 7 &&
            data[i * 4 + 2] === 40 + ((index * 53) % 200);
        if (isExact) pixels[index].push(i);
    }
    return pixels;
}

function addColumns(cloud: Cloud, random: Random, districts: readonly DistrictCount[], amount: number) {
    const kinds = [
        { read: (d: DistrictCount) => d.startups, color: GOLD, shift: 7 },
        { read: (d: DistrictCount) => d.youth, color: AQUA, shift: -7 },
    ];
    const columns = kinds.flatMap(({ read, color, shift }) => {
        const max = Math.max(...districts.map(read), 0);
        return DISTRICT_SHAPES.flatMap((shape, index) => {
            const count = districts.find((d) => d.value === shape.key);
            const value = count ? read(count) : 0;
            if (!value) return [];
            const height = 0.09 + 0.5 * Math.sqrt(value / max);
            return [{ x: shape.cx + shift, y: shape.cy, height, color, group: index + 1 }];
        });
    });
    const total = columns.reduce((sum, column) => sum + column.height, 0);
    for (const { x, y, height, color, group } of columns) {
        const points = Math.floor((amount * height) / total);
        for (let i = 0; i < points; i++) {
            const t = random();
            const angle = random() * TAU;
            const r = 2.1 * Math.sqrt(random());
            const isTip = i < points * 0.12;
            const p = mapPoint(x + Math.cos(angle) * r, y + Math.sin(angle) * r, isTip ? height : t * height);
            cloud.add(p, isTip ? 1.5 : 0.75, dim(isTip ? mixColor(color, PEARL, 0.5) : color, isTip ? 1 : 0.35 + 0.65 * t), group);
        }
    }
}

const xarita: Builder = (cloud, random, districts) => {
    const pixels = districtPixels();
    const { count } = cloud;
    haze(cloud, random, Math.floor(count * 0.04));

    // Chegaralar: butun chiziq bo'ylab bir tekis
    const lines = DISTRICT_SHAPES.map((shape) => outlines(shape.d));
    const lengthOf = (line: (readonly [number, number])[]) =>
        line.reduce((sum, [x, y], i) => (i ? sum + Math.hypot(x - line[i - 1][0], y - line[i - 1][1]) : 0), 0);
    const total = lines.flat().reduce((sum, line) => sum + lengthOf(line), 0);
    const spacing = total / (count * 0.34);
    lines.forEach((parts, index) => {
        for (const line of parts) {
            let carry = random() * spacing;
            for (let i = 1; i < line.length; i++) {
                const [[ax, ay], [bx, by]] = [line[i - 1], line[i]];
                const length = Math.hypot(bx - ax, by - ay);
                for (; carry < length; carry += spacing) {
                    const t = carry / length;
                    const p = mapPoint(ax + (bx - ax) * t, ay + (by - ay) * t, 0.012);
                    cloud.add(p, 0.62 + random() * 0.3, dim(mixColor(AQUA, PEARL, random() * 0.5), 0.8), index + 1);
                }
                carry -= length;
            }
        }
    });

    addColumns(cloud, random, districts, Math.floor(count * 0.14));

    const flat = pixels.flatMap((list, index) => list.map((pixel) => [pixel, index] as const));
    while (cloud.left > 0 && flat.length) {
        const [pixel, index] = flat[Math.floor(random() * flat.length)];
        const px = (pixel % MAP_WIDTH) + random();
        const py = Math.floor(pixel / MAP_WIDTH) + random();
        const tone = ((index * 5) % 7) / 6;
        const color = dim(mixColor(LAPIS, TURQ, tone), 0.34 + random() * 0.4);
        cloud.add(mapPoint(px, py, -random() * 0.03), 0.5 + random() * 0.35, color, index + 1);
    }
};

/* ---------------------------------- naqshlar ---------------------------------- */

interface Curve {
    readonly at: (t: number) => Vec3;
    readonly length: number;
    readonly color: Rgb;
    readonly size?: number;
    readonly group?: number;
}

/** Egri chiziqlarni uzunligiga qarab zarralarga bo'lib chiqadi. */
function trace(cloud: Cloud, random: Random, curves: readonly Curve[], amount: number, blur = 0.004) {
    const total = curves.reduce((sum, curve) => sum + curve.length, 0);
    for (const { at, length, color, size = 0.8, group = 0 } of curves) {
        const points = Math.round((amount * length) / total);
        for (let i = 0; i < points; i++) {
            const [x, y, z] = at((i + random()) / points);
            const jitter = () => (random() - 0.5) * 2 * blur;
            cloud.add([x + jitter(), y + jitter(), z + jitter()], size * (0.75 + random() * 0.5), dim(color, 0.65 + random() * 0.35), group);
        }
    }
}

const circle = (r: number, color: Rgb, z = 0, size?: number): Curve => ({
    at: (t) => [Math.cos(t * TAU) * r, Math.sin(t * TAU) * r, z],
    length: TAU * r,
    color,
    size,
});

/** Yulduzsimon ko'pburchak {n/k}: girih naqshining asosi. */
function starLines(n: number, k: number, r: number, turn: number, z: number, color: Rgb, size?: number): Curve[] {
    const corner = (i: number): Vec3 => {
        const angle = turn + (i / n) * TAU;
        return [Math.cos(angle) * r, Math.sin(angle) * r, z];
    };
    return Array.from({ length: n }, (_, i) => {
        const [a, b] = [corner(i), corner(i + k)];
        return {
            at: (t: number): Vec3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, z],
            length: Math.hypot(b[0] - a[0], b[1] - a[1]),
            color,
            size,
        };
    });
}

/* ---------------------------------- raqamlar ---------------------------------- */

const onSphere = (i: number, n: number, r: number): Vec3 => {
    const y = 1 - ((i + 0.5) / n) * 2;
    const flat = Math.sqrt(1 - y * y);
    const angle = i * 2.399963;
    return [Math.cos(angle) * flat * r, y * r, Math.sin(angle) * flat * r];
};

/** Hamjamiyat: yoshlar bir sharni tashkil qiladi, atrofida yo'llar aylanadi. */
const kurra: Builder = (cloud, random) => {
    haze(cloud, random, Math.floor(cloud.count * 0.06));
    const orbit = (r: number, tiltX: number, tiltZ: number, color: Rgb): Curve => ({
        at: (t) => {
            const [x, z] = [Math.cos(t * TAU) * r, Math.sin(t * TAU) * r];
            const y = z * Math.sin(tiltX) + x * Math.sin(tiltZ);
            return [x * Math.cos(tiltZ), y, z * Math.cos(tiltX)];
        },
        length: TAU * r,
        color,
        size: 0.8,
    });
    trace(cloud, random, [orbit(0.96, 0.95, 0.2, GOLD), orbit(1.04, -0.6, 0.35, AQUA), orbit(0.9, 0.6, -0.7, LAPIS)], cloud.left * 0.24);
    // Katta nuqtalar — odamlar, orasidagi mayda nuqtalar — ular orasidagi bog'lanish
    const people = 170;
    const perHead = Math.floor((cloud.left * 0.42) / people);
    for (let i = 0; i < people; i++) {
        const [x, y, z] = onSphere(i, people, 0.7);
        const color = i % 6 === 0 ? GOLD : i % 3 === 0 ? PEARL : AQUA;
        for (let j = 0; j < perHead; j++) {
            const r = 0.026 * Math.cbrt(random());
            const [dx, dy, dz] = onSphere(Math.floor(random() * 97), 97, r);
            cloud.add([x + dx, y + dy, z + dz], 0.7 + random() * 0.4, color);
        }
    }
    const rest = cloud.left;
    for (let i = 0; i < rest; i++) cloud.add(onSphere(i, rest, 0.7), 0.42 + random() * 0.2, dim(mixColor(LAPIS, TURQ, random()), 0.55));
};

/** Tashabbuslar: o'rtadan o'sib chiqqan o'n to'rt shox. */
const gul: Builder = (cloud, random) => {
    haze(cloud, random, Math.floor(cloud.count * 0.05));
    const arms = 14;
    const curves: Curve[] = [];
    for (let i = 0; i < arms; i++) {
        const angle = (i / arms) * TAU;
        const lift = i % 2 ? 0.26 : -0.16;
        const reach = i % 2 ? 0.82 : 0.92;
        const at = (t: number, spread: number): Vec3 => {
            const r = 0.16 + (reach - 0.16) * t;
            const bend = angle + spread * Math.sin(t * Math.PI) + 0.5 * t * (1 - t);
            return [Math.cos(bend) * r, lift * t * t + 0.1 * Math.sin(t * Math.PI), Math.sin(bend) * r];
        };
        for (const spread of [-0.13, 0, 0.13]) {
            curves.push({ at: (t) => at(t, spread), length: spread ? 0.8 : 0.6, color: spread ? TURQ : AQUA });
        }
    }
    trace(cloud, random, curves, cloud.left * 0.42);
    const perBud = Math.floor((cloud.left * 0.72) / arms);
    for (let i = 0; i < arms; i++) {
        const angle = (i / arms) * TAU;
        const reach = i % 2 ? 0.82 : 0.92;
        const [cx, cy, cz] = [Math.cos(angle) * reach, i % 2 ? 0.26 : -0.16, Math.sin(angle) * reach];
        for (let j = 0; j < perBud; j++) {
            const [x, y, z] = onSphere(j, perBud, 0.085);
            cloud.add([cx + x, cy + y, cz + z], 0.6 + random() * 0.3, dim(i % 2 ? GOLD : AQUA, 0.45 + 0.55 * random()));
        }
    }
    const rest = cloud.left;
    for (let i = 0; i < rest; i++) cloud.add(onSphere(i, rest, 0.15), 0.6 + random() * 0.3, mixColor(GOLD, PEARL, random()));
};

/** Ovozlar: halqa ichidagi hajmli tasdiq belgisi. */
const belgi: Builder = (cloud, random) => {
    haze(cloud, random, Math.floor(cloud.count * 0.06));
    const ring: Curve[] = [0, 1, 2, 3].map((i) => ({
        ...circle(0.94 - i * 0.025, i % 2 ? AQUA : TURQ, 0),
        at: (t: number): Vec3 => {
            const wave = 0.07 * Math.sin(t * TAU * 3 + i * 1.4);
            const r = 0.94 - i * 0.025;
            return [Math.cos(t * TAU) * r, Math.sin(t * TAU) * r, wave];
        },
    }));
    trace(cloud, random, ring, cloud.left * 0.3);
    const corners: readonly (readonly [number, number])[] = [[-0.5, 0.02], [-0.14, -0.36], [0.56, 0.42]];
    const lengths = [0.523, 1.048];
    const width = 0.105;
    while (cloud.left > 0) {
        const isShort = random() < lengths[0] / (lengths[0] + lengths[1]);
        const [a, b] = isShort ? [corners[0], corners[1]] : [corners[1], corners[2]];
        const t = random() * 1.06 - 0.03;
        const length = isShort ? lengths[0] : lengths[1];
        const [nx, ny] = [-(b[1] - a[1]) / length, (b[0] - a[0]) / length];
        // Zarralarning ko'pi yuzada — hajmi bilinib turadi
        const isSide = random() < 0.45;
        const across = isSide ? (random() < 0.5 ? -width : width) : (random() * 2 - 1) * width;
        const deep = isSide ? (random() * 2 - 1) * 0.1 : random() < 0.5 ? -0.1 : 0.1;
        const color = isSide ? PEARL : mixColor(AQUA, GOLD, t);
        cloud.add(
            [a[0] + (b[0] - a[0]) * t + nx * across, a[1] + (b[1] - a[1]) * t + ny * across, deep],
            0.55 + random() * 0.3,
            dim(color, 0.5 + random() * 0.4),
        );
    }
};

/** Yechimlar: chiroq — sim yonib turadi. */
const chiroq: Builder = (cloud, random) => {
    haze(cloud, random, Math.floor(cloud.count * 0.06));
    const outline = (t: number): readonly [number, number] => {
        // t: 0 — tepa, 1 — sokol
        if (t < 0.72) {
            const angle = (t / 0.72) * 2.28;
            return [Math.sin(angle) * 0.56, 0.36 + Math.cos(angle) * 0.56];
        }
        const k = (t - 0.72) / 0.28;
        return [0.425 - 0.2 * k * (2 - k), -0.005 - 0.4 * k];
    };
    const glass = Math.floor(cloud.left * 0.46);
    for (let i = 0; i < glass; i++) {
        const [r, y] = outline(random());
        const angle = random() < 0.5 ? (Math.floor(random() * 24) / 24) * TAU : random() * TAU;
        cloud.add([Math.cos(angle) * r, y, Math.sin(angle) * r], 0.45 + random() * 0.3, dim(mixColor(AQUA, LAPIS, random()), 0.65));
    }
    const thread: Curve = {
        at: (t) => {
            const angle = t * TAU * 5;
            return [Math.cos(angle) * 0.215, -0.44 - t * 0.28, Math.sin(angle) * 0.215];
        },
        length: 6.4,
        color: PEARL,
    };
    const wire: Curve = {
        at: (t) => {
            const angle = t * TAU * 7;
            const x = (t - 0.5) * 0.44;
            return [x, 0.32 + 0.12 * Math.sin(t * Math.PI) + Math.cos(angle) * 0.045, Math.sin(angle) * 0.045];
        },
        length: 6,
        color: GOLD,
        size: 1.05,
    };
    const stems: Curve[] = [-1, 1].map((side) => ({
        at: (t: number): Vec3 => [side * (0.22 - 0.12 * t), 0.32 - t * 0.74, 0],
        length: 1.4,
        color: GOLD,
    }));
    const rays: Curve[] = Array.from({ length: 16 }, (_, i) => {
        const angle = (i / 16) * TAU;
        const from = i % 2 ? 0.72 : 0.68;
        const to = i % 2 ? 0.84 : 0.98;
        return {
            at: (t: number): Vec3 => {
                const r = from + (to - from) * t;
                return [Math.cos(angle) * r, 0.36 + Math.sin(angle) * r, 0];
            },
            length: Math.sin(angle) < -0.55 ? 0 : (to - from) * 3,
            color: GOLD,
        };
    });
    trace(cloud, random, [thread, wire, ...stems, ...rays], cloud.left);
    while (cloud.left > 0) cloud.add([(random() - 0.5) * 0.3, 0.36 + (random() - 0.5) * 0.2, (random() - 0.5) * 0.2], 0.5, dim(GOLD, 0.6));
};

/* ---------------------------------- galaktika ---------------------------------- */

const ARMS = 8;
const CORE = 0.2;

/**
 * Bo'limlar: sakkiz qo'lli galaktika. O'zagi — sakkiz qirrali yulduz naqshi,
 * har bir uchidan bittadan yulduzli yo'l buralib chiqadi (sakkizta bo'lim).
 */
const galaktika: Builder = (cloud, random) => {
    haze(cloud, random, Math.floor(cloud.count * 0.02));
    const spread = () => (random() + random() + random() - 1.5) / 1.5;
    trace(cloud, random, [...starLines(ARMS, 3, CORE, 0, 0.01, PEARL, 0.55), ...starLines(ARMS, 2, CORE, 0, 0.01, GOLD, 0.55)], cloud.left * 0.035, 0.004);
    const bulge = Math.floor(cloud.left * 0.17);
    for (let i = 0; i < bulge; i++) {
        const r = 0.5 * random() ** 2;
        const angle = random() * TAU;
        const isGlow = random() < 0.05;
        const color = dim(mixColor(PEARL, GOLD, Math.min(1, r * 5)), isGlow ? 0.07 : 0.26 + 0.3 * random());
        cloud.add([Math.cos(angle) * r, Math.sin(angle) * r, spread() * 0.06 * Math.exp(-r * 6)], isGlow ? 8 + random() * 5 : 0.4 + random() * 0.35, color);
    }
    while (cloud.left > 0) {
        // Yulduzlarning bir qismi qo'llar orasiga sochilgan — qo'llar bir-biriga yumshoq ulanadi
        const isLoose = random() < 0.3;
        const arm = Math.floor(random() * ARMS);
        const isMain = arm % 2 === 0;
        if (!isMain && random() < 0.4) continue;
        const t = random() ** 0.85;
        const r = CORE * 0.9 + (isMain ? 1.06 : 0.84) * t;
        const wide = (isLoose ? 0.3 : 0.055) + 0.16 * t;
        const angle = (arm / ARMS) * TAU + 1.75 * Math.log(r / CORE) + (spread() * wide) / (r + 0.12);
        const place = r + spread() * wide * 0.5;
        const kind = random();
        // Yorug' bulutlar (juda xira, katta) va yangi tug'ilgan yulduzlar to'dasi (pushti)
        const isGlow = !isLoose && kind < 0.055;
        const isKnot = !isLoose && kind > 0.97;
        const tone = mixColor(mixColor(GOLD, AQUA, Math.min(1, t * 2.2)), LAPIS, Math.max(0, t - 0.25) * 0.95);
        const color = isKnot ? ([1, 0.42, 0.62] as const) : mixColor(tone, PEARL, isGlow ? 0 : random() * 0.4);
        const light = isGlow ? 0.075 : isKnot ? 0.8 : (isLoose ? 0.42 : 0.8) * (0.5 + 0.5 * random());
        cloud.add(
            [Math.cos(angle) * place, Math.sin(angle) * place, spread() * 0.04],
            isGlow ? 7 + random() * 6 : isKnot ? 0.9 + random() * 0.7 : 0.4 + 0.55 * random() ** 3,
            dim(color, light * (1 - 0.4 * t)),
        );
    }
};

/** Chaqiriq: tong otganda osmonga ko'tariladigan chiroqlar. */
const yogdu: Builder = (cloud, random) => {
    while (cloud.left > 0) {
        const isLantern = random() < 0.02;
        cloud.add(
            [(random() * 2 - 1) * 3, (random() * 2 - 1) * 1.6, random() * 2.6 - 2],
            isLantern ? 2.4 + random() * 1.6 : 0.4 + random() * 0.5,
            dim(isLantern ? GOLD : mixColor(GOLD, PEARL, random() * 0.4), isLantern ? 0.85 : 0.3 * random()),
        );
    }
};

const BUILDERS: Readonly<Record<ShapeName, Builder>> = {
    chang,
    xarita,
    kurra,
    gul,
    belgi,
    chiroq,
    galaktika,
    yogdu,
};

export function buildShape(name: ShapeName, count: number, districts: readonly DistrictCount[]): ArrayBuffer {
    const cloud = new Cloud(count);
    const random = randomFrom(SHAPE_NAMES.indexOf(name) * 977 + 41);
    BUILDERS[name](cloud, random, districts);
    return cloud.buffer;
}
