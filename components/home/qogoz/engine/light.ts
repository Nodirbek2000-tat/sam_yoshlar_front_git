import { clamp01, lerp, mixVec, normalize, smooth, type Vec3 } from "@/components/home/osmon/engine/math";

/**
 * Samarqand vaqti bo'yicha quyosh va ranglar.
 *
 * Quyosh joyi haqiqiy: kenglik, yil kuni va soatdan hisoblanadi — Samarqandda
 * tong otsa, sahnada ham tong. Kechasi yorug'likni oy beradi.
 * Fazo: x — sharq, y — tepa, z — janub.
 */

export interface Light {
    /** Yorug'lik keladigan tomon (quyosh yoki oy) */
    readonly sun: Vec3;
    readonly sunColor: Vec3;
    readonly sky: Vec3;
    /** Ufq va uzoqdagi tuman */
    readonly haze: Vec3;
    /** Yerdan qaytgan nur */
    readonly ground: Vec3;
    /** 0 — kunduz, 1 — tun: fonuslar yonadi, yulduzlar chiqadi */
    readonly night: number;
}

const LATITUDE = (39.65 * Math.PI) / 180;
/** Samarqand 66.96° da, soat mintaqasi esa 75° bo'yicha — quyosh yarim soat kech */
const SOLAR_SHIFT = (66.96 - 75) / 15;
const DAY_MS = 86_400_000;

const MOON: Vec3 = normalize([-0.5, 0.62, 0.55]);
/** Ufqdagi quyosh soyani cheksiz cho'zmasin */
const LOWEST = 0.2;

function sunAt(hour: number, date: Date): Vec3 {
    const day = (date.getTime() - Date.UTC(date.getUTCFullYear(), 0, 1)) / DAY_MS;
    const tilt = ((-23.44 * Math.PI) / 180) * Math.cos((2 * Math.PI * (day + 10)) / 365.24);
    const angle = ((hour + SOLAR_SHIFT - 12) * Math.PI) / 12;
    return [
        -Math.cos(tilt) * Math.sin(angle),
        Math.sin(LATITUDE) * Math.sin(tilt) + Math.cos(LATITUDE) * Math.cos(tilt) * Math.cos(angle),
        Math.sin(LATITUDE) * Math.cos(tilt) * Math.cos(angle) - Math.cos(LATITUDE) * Math.sin(tilt),
    ];
}

type Tones = Omit<Light, "sun" | "night"> & { readonly at: number };

/** Quyosh balandligi (gradus) bo'yicha ranglar. */
const TONES: readonly Tones[] = [
    { at: -12, sunColor: [0.42, 0.52, 0.8], sky: [0.011, 0.024, 0.08], haze: [0.045, 0.08, 0.185], ground: [0.075, 0.085, 0.14] },
    { at: -4, sunColor: [0.62, 0.4, 0.5], sky: [0.07, 0.11, 0.3], haze: [0.5, 0.25, 0.27], ground: [0.12, 0.08, 0.12] },
    { at: 3, sunColor: [2.5, 1.18, 0.5], sky: [0.17, 0.27, 0.56], haze: [1.02, 0.56, 0.32], ground: [0.3, 0.19, 0.15] },
    { at: 13, sunColor: [2.35, 1.68, 1.05], sky: [0.13, 0.33, 0.72], haze: [0.5, 0.64, 0.78], ground: [0.33, 0.27, 0.21] },
    { at: 32, sunColor: [2.3, 2.0, 1.55], sky: [0.12, 0.36, 0.82], haze: [0.4, 0.64, 0.88], ground: [0.33, 0.31, 0.27] },
];

export function lightAt(hour: number, date = new Date()): Light {
    const sun = sunAt(hour, date);
    const height = (Math.asin(sun[1]) * 180) / Math.PI;
    const next = Math.max(1, TONES.findIndex((tone) => tone.at > height));
    const upper = height >= TONES[TONES.length - 1].at ? TONES.length - 1 : next;
    const [from, to] = [TONES[upper - 1], TONES[upper]];
    const t = smooth((height - from.at) / (to.at - from.at));
    const mix = (key: "sunColor" | "sky" | "haze" | "ground") => mixVec(from[key], to[key], t);

    // Kun botgach yorug'lik oyga o'tadi: shu payt quyosh rangi deyarli so'ngan bo'ladi
    const moon = smooth((-3 - height) / 5);
    const [x, , z] = normalize([sun[0], 0, sun[2]]);
    const lift = Math.max(LOWEST, sun[1]);
    const flat = Math.sqrt(1 - lift * lift);
    const day: Vec3 = [x * flat, lift, z * flat];

    return {
        sun: normalize(mixVec(day, MOON, moon)),
        // Quyosh oyga almashadigan lahzada nur pasayadi — soya sakrab ketgani sezilmaydi
        sunColor: mixVec(mix("sunColor"), [0.1, 0.1, 0.16], 1 - Math.abs(moon * 2 - 1)),
        sky: mix("sky"),
        haze: mix("haze"),
        ground: mix("ground"),
        night: clamp01(lerp(1, 0, (height + 5) / 9)),
    };
}
