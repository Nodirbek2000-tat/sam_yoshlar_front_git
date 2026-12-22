import { randomFrom, type Vec3 } from "./math";

/**
 * Samarqanddan ko'rinadigan osmon. Eng yorqin yulduzlar haqiqiy o'rnida turadi:
 * sahifa ochilgan daqiqada ular Samarqand ustida qayerda bo'lsa, shu yerda.
 * Mayda yulduzlar esa bezak — ular tasodifiy sepilgan.
 */

const LATITUDE = (39.6547 * Math.PI) / 180;
const LONGITUDE_HOURS = 66.9758 / 15;

/** Nomi, to'g'ri chiqish (soat), og'ish (gradus), yulduz kattaligi, rangi (−: ko'kish, +: qizg'ish) — J2000 */
type Star = readonly [name: string, ra: number, dec: number, mag: number, tint: number];

const STARS: readonly Star[] = [
    // Katta va Kichik Ayiq
    ["dubhe", 11.062, 61.751, 1.79, 0.6], ["merak", 11.031, 56.382, 2.37, -0.2], ["phecda", 11.897, 53.695, 2.44, -0.2],
    ["megrez", 12.257, 57.033, 3.31, -0.1], ["alioth", 12.9, 55.96, 1.77, -0.2], ["mizar", 13.399, 54.925, 2.23, -0.2],
    ["alkaid", 13.792, 49.313, 1.86, -0.6], ["polaris", 2.53, 89.264, 1.98, 0.3], ["kochab", 14.845, 74.156, 2.08, 0.8],
    ["pherkad", 15.345, 71.834, 3.05, 0], ["yildun", 17.537, 86.586, 4.3, 0], ["umi-eps", 16.766, 82.037, 4.2, 0.4],
    ["umi-zeta", 15.734, 77.794, 4.3, 0], ["umi-eta", 16.292, 75.755, 4.7, 0],
    // Kassiopeya, Sefey, Ajdar
    ["schedar", 0.675, 56.537, 2.23, 0.7], ["caph", 0.153, 59.15, 2.27, 0.1], ["cas-gamma", 0.945, 60.717, 2.47, -0.6],
    ["ruchbah", 1.43, 60.235, 2.68, 0], ["segin", 1.907, 63.67, 3.37, -0.5], ["alderamin", 21.31, 62.585, 2.51, 0],
    ["alfirk", 21.478, 70.561, 3.23, -0.6], ["errai", 23.656, 77.632, 3.21, 0.6], ["cep-zeta", 22.181, 58.201, 3.35, 0.8],
    ["cep-iota", 22.828, 66.2, 3.52, 0.6], ["eltanin", 17.943, 51.489, 2.23, 0.8], ["rastaban", 17.507, 52.301, 2.79, 0.5],
    ["dra-eta", 16.4, 61.514, 2.74, 0.5], ["thuban", 14.073, 64.376, 3.65, 0], ["dra-zeta", 17.146, 65.715, 3.17, -0.5],
    ["dra-delta", 19.209, 67.662, 3.07, 0.6], ["edasich", 15.415, 58.966, 3.29, 0.7], ["dra-xi", 17.892, 56.873, 3.75, 0.7],
    // Persey, Andromeda, Pegas, Aravakash
    ["mirfak", 3.405, 49.861, 1.79, 0.3], ["algol", 3.136, 40.956, 2.12, -0.4], ["per-gamma", 3.08, 53.506, 2.93, 0.4],
    ["per-delta", 3.715, 47.788, 3.01, -0.5], ["per-eps", 3.964, 40.01, 2.89, -0.6], ["per-zeta", 3.902, 31.884, 2.85, -0.5],
    ["alpheratz", 0.14, 29.09, 2.06, -0.5], ["mirach", 1.162, 35.621, 2.05, 0.9], ["almach", 2.065, 42.33, 2.26, 0.7],
    ["markab", 23.079, 15.205, 2.49, -0.2], ["scheat", 23.063, 28.083, 2.42, 0.9], ["algenib", 0.22, 15.184, 2.83, -0.6],
    ["enif", 21.736, 9.875, 2.39, 0.8], ["capella", 5.278, 45.998, 0.08, 0.4], ["menkalinan", 5.992, 44.947, 1.9, 0],
    ["mahasim", 5.995, 37.213, 2.62, 0], ["hassaleh", 4.95, 33.166, 2.69, 0.8], ["elnath", 5.438, 28.608, 1.65, -0.5],
    // Savr, Orion, Katta va Kichik It, Egizaklar
    ["aldebaran", 4.599, 16.509, 0.85, 0.9], ["alcyone", 3.791, 24.105, 2.87, -0.5], ["tau-zeta", 5.627, 21.143, 3, -0.5],
    ["betelgeuse", 5.919, 7.407, 0.5, 1], ["rigel", 5.242, -8.202, 0.13, -0.5], ["bellatrix", 5.419, 6.35, 1.64, -0.7],
    ["alnilam", 5.604, -1.202, 1.69, -0.7], ["alnitak", 5.679, -1.943, 1.77, -0.7], ["mintaka", 5.533, -0.299, 2.23, -0.7],
    ["saiph", 5.796, -9.67, 2.06, -0.7], ["sirius", 6.752, -16.716, -1.46, -0.3], ["mirzam", 6.378, -17.956, 1.98, -0.7],
    ["adhara", 6.977, -28.972, 1.5, -0.7], ["wezen", 7.14, -26.393, 1.84, 0.4], ["procyon", 7.655, 5.225, 0.34, 0.1],
    ["gomeisa", 7.453, 8.289, 2.9, -0.4], ["castor", 7.577, 31.888, 1.58, -0.1], ["pollux", 7.755, 28.026, 1.14, 0.6],
    ["alhena", 6.629, 16.399, 1.93, -0.1], ["mebsuta", 6.732, 25.131, 3.06, 0.8], ["tejat", 6.383, 22.514, 2.88, 0.9],
    // Asad, Ho'kizboqar, Toj, Sunbula, Gerkules
    ["regulus", 10.139, 11.967, 1.35, -0.4], ["denebola", 11.818, 14.572, 2.14, -0.1], ["algieba", 10.333, 19.842, 2.08, 0.7],
    ["zosma", 11.235, 20.524, 2.56, 0], ["algenubi", 9.764, 23.774, 2.98, 0.4], ["chertan", 11.237, 15.43, 3.33, 0],
    ["adhafera", 10.278, 23.417, 3.43, 0.2], ["arcturus", 14.261, 19.182, -0.05, 0.8], ["izar", 14.75, 27.074, 2.37, 0.6],
    ["muphrid", 13.911, 18.398, 2.68, 0.3], ["seginus", 14.535, 38.308, 3.03, 0], ["nekkar", 15.032, 40.391, 3.5, 0.5],
    ["boo-delta", 15.258, 33.315, 3.47, 0.5], ["alphecca", 15.578, 26.715, 2.23, -0.1], ["spica", 13.42, -11.161, 0.97, -0.7],
    ["porrima", 12.694, -1.449, 2.74, 0.1], ["vindemiatrix", 13.036, 10.959, 2.83, 0.5], ["kornephoros", 16.504, 21.49, 2.77, 0.5],
    ["her-zeta", 16.688, 31.603, 2.81, 0.3], ["her-eta", 16.715, 38.922, 3.5, 0.5], ["her-pi", 17.251, 36.809, 3.16, 0.8],
    ["her-eps", 17.005, 30.926, 3.92, 0], ["cor-caroli", 12.934, 38.318, 2.89, -0.2],
    // Yozgi uchburchak va janub
    ["vega", 18.616, 38.784, 0.03, -0.2], ["sheliak", 18.835, 33.363, 3.52, 0], ["sulafat", 18.982, 32.69, 3.24, -0.2],
    ["deneb", 20.69, 45.28, 1.25, -0.1], ["sadr", 20.37, 40.257, 2.23, 0.3], ["gienah", 20.77, 33.97, 2.48, 0.6],
    ["cyg-delta", 19.75, 45.131, 2.87, -0.2], ["albireo", 19.512, 27.96, 3.18, 0.7], ["altair", 19.846, 8.868, 0.77, 0],
    ["tarazed", 19.771, 10.613, 2.72, 0.9], ["alshain", 19.922, 6.407, 3.71, 0.5], ["rasalhague", 17.582, 12.56, 2.07, 0],
    ["antares", 16.49, -26.432, 1.06, 1], ["nunki", 18.921, -26.297, 2.05, -0.6], ["hamal", 2.12, 23.462, 2, 0.7],
    ["sheratan", 1.911, 20.808, 2.64, 0], ["diphda", 0.727, -17.987, 2.04, 0.6], ["menkar", 3.038, 4.09, 2.53, 0.9],
    ["fomalhaut", 22.961, -29.622, 1.16, 0], ["alphard", 9.46, -8.659, 1.98, 0.8],
];

/** Yulduz turkumlari — chiziqlar bilan ulanadigan yulduzlar */
const FIGURES: readonly (readonly string[])[] = [
    ["alkaid", "mizar", "alioth", "megrez", "phecda", "merak", "dubhe", "megrez"],
    ["polaris", "yildun", "umi-eps", "umi-zeta", "kochab", "pherkad", "umi-eta", "umi-zeta"],
    ["caph", "schedar", "cas-gamma", "ruchbah", "segin"],
    ["alderamin", "alfirk", "errai", "cep-iota", "cep-zeta", "alderamin"],
    ["eltanin", "rastaban", "dra-xi", "eltanin"],
    ["dra-xi", "dra-delta", "dra-zeta", "dra-eta", "edasich", "thuban"],
    ["per-gamma", "mirfak", "per-delta", "per-eps", "per-zeta"], ["mirfak", "algol"],
    ["alpheratz", "mirach", "almach"], ["alpheratz", "scheat", "markab", "algenib", "alpheratz"], ["markab", "enif"],
    ["capella", "menkalinan", "mahasim", "elnath", "hassaleh", "capella"],
    ["betelgeuse", "bellatrix", "mintaka", "alnilam", "alnitak", "betelgeuse"], ["mintaka", "rigel", "saiph", "alnitak"],
    ["sirius", "mirzam"], ["sirius", "wezen", "adhara"], ["procyon", "gomeisa"],
    ["castor", "pollux"], ["castor", "mebsuta", "tejat"], ["pollux", "alhena"],
    ["regulus", "algieba", "adhafera", "algenubi"], ["algieba", "zosma", "denebola", "chertan", "regulus"],
    ["arcturus", "izar", "boo-delta", "nekkar", "seginus", "arcturus", "muphrid"],
    ["spica", "porrima", "vindemiatrix"], ["kornephoros", "her-zeta", "her-eta", "her-pi", "her-eps", "her-zeta"],
    ["vega", "sheliak", "sulafat", "vega"], ["deneb", "sadr", "albireo"], ["gienah", "sadr", "cyg-delta"],
    ["tarazed", "altair", "alshain"], ["hamal", "sheratan"],
];

const FAR = 400;

/** Mahalliy yulduz vaqti (radian) — shu daqiqada Samarqand meridianidan qaysi yulduzlar o'tayotgani. */
export function siderealAngle(now: Date): number {
    const days = now.getTime() / 86_400_000 + 2_440_587.5 - 2_451_545;
    const hours = 18.697374558 + 24.06570982441908 * days + LONGITUDE_HOURS;
    return ((((hours % 24) + 24) % 24) / 24) * Math.PI * 2;
}

/** Osmon koordinatasidan sahnaga: x — sharq, y — tepa, −z — shimol. */
export function skyDirection(raHours: number, decDegrees: number, sidereal: number): Vec3 {
    const hour = sidereal - (raHours / 24) * Math.PI * 2;
    const dec = (decDegrees * Math.PI) / 180;
    const up = Math.sin(dec) * Math.sin(LATITUDE) + Math.cos(dec) * Math.cos(LATITUDE) * Math.cos(hour);
    const north = Math.sin(dec) * Math.cos(LATITUDE) - Math.cos(dec) * Math.sin(LATITUDE) * Math.cos(hour);
    const east = -Math.cos(dec) * Math.sin(hour);
    return [east, up, -north];
}

const tintColor = (tint: number): Vec3 =>
    tint < 0 ? [1 + tint * 0.32, 1 + tint * 0.16, 1] : [1, 1 - tint * 0.24, 1 - tint * 0.52];

/** Bufer: joy 3, o'lcham 1, rang 3, miltillash fazasi 1. */
export function buildStars(now: Date, faintCount: number): Float32Array {
    const values: number[] = [];
    const random = randomFrom(1420);
    const sidereal = siderealAngle(now);
    const push = (d: Vec3, size: number, color: Vec3, light: number) =>
        values.push(d[0] * FAR, d[1] * FAR, d[2] * FAR, size, color[0] * light, color[1] * light, color[2] * light, random());

    for (let i = 0; i < faintCount; i++) {
        // Yarmi Somon yo'li bo'ylab quyuqroq — `NEBULA_FRAGMENT` dagi qutb bilan bir xil
        const angle = random() * Math.PI * 2;
        const isBand = random() < 0.55;
        const spread = isBand ? (random() + random() + random() - 1.5) * 0.3 : random() * 2 - 1;
        const flat = Math.sqrt(Math.max(0, 1 - spread * spread));
        const d = fromPole([Math.cos(angle) * flat, spread, Math.sin(angle) * flat]);
        const bright = random() ** 7;
        push(d, 1.5 + bright * 3.6, tintColor(random() * 1.5 - 0.8), 0.42 + bright * 0.8);
    }
    for (const [, ra, dec, mag, tint] of STARS) {
        const d = skyDirection(ra, dec, sidereal);
        const power = 10 ** (-0.4 * (mag - 2));
        push(d, 6 + 5.5 * power ** 0.34, tintColor(tint), 0.75 + 0.3 * Math.min(2, power ** 0.4));
    }
    return new Float32Array(values);
}

const POLE: Vec3 = (() => {
    const length = Math.hypot(0.62, 0.3, 0.52);
    return [0.62 / length, 0.3 / length, 0.52 / length];
})();

/** Somon yo'li tekisligidagi nuqtani sahna yo'nalishiga aylantiradi. */
function fromPole([x, y, z]: Vec3): Vec3 {
    const length = Math.hypot(POLE[0], POLE[2]);
    const right: Vec3 = [POLE[2] / length, 0, -POLE[0] / length];
    const front: Vec3 = [
        POLE[1] * right[2] - POLE[2] * right[1],
        POLE[2] * right[0] - POLE[0] * right[2],
        POLE[0] * right[1] - POLE[1] * right[0],
    ];
    return [
        right[0] * x + POLE[0] * y + front[0] * z,
        right[1] * x + POLE[1] * y + front[1] * z,
        right[2] * x + POLE[2] * y + front[2] * z,
    ];
}

/** Turkum chiziqlari: har ikki nuqta — bitta kesma, uchlari yulduzga tegmaydi. */
export function buildFigures(now: Date): Float32Array {
    const sidereal = siderealAngle(now);
    const places = new Map(STARS.map(([name, ra, dec]) => [name, skyDirection(ra, dec, sidereal)]));
    const values: number[] = [];
    for (const figure of FIGURES) {
        for (let i = 0; i < figure.length - 1; i++) {
            const [a, b] = [places.get(figure[i]), places.get(figure[i + 1])];
            if (!a || !b) continue;
            const gap = 0.012 / Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
            for (const t of [gap, 1 - gap]) {
                values.push(...a.map((from, axis) => (from + (b[axis] - from) * t) * FAR));
            }
        }
    }
    return new Float32Array(values);
}
