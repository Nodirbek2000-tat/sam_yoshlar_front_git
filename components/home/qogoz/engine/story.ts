import { clamp01, lerp, ramp, smooth, type Vec3 } from "@/components/home/osmon/engine/math";

import { add, scale, sub, track, UP } from "./kit";
import { silkFrame } from "./silk";

/**
 * Hikoya vaqti va kamera yo'li.
 *
 * `s` — hikoyaning uzluksiz vaqti: butun qismi — sahna raqami, kasri — sahna
 * ichida qancha yurilgani. Sahifadagi `[data-qogoz-scene]` bo'limlaridan olinadi.
 *
 *   0 qog'oz · 1 qush · 2 ipak · 3 sharcha · 4 daraxt · 5 final
 */
export const SCENE = { paper: 0, bird: 1, silk: 2, ball: 3, tree: 4, name: 5 } as const;

/* ---------------------------------- sahifa ---------------------------------- */

export interface Beat {
    readonly s: number;
    /** Bulut qoplami: 0 — ochiq, 1 — oppoq */
    readonly cover: number;
    /** Kamera bulut ostida — qog'oz dunyo chiziladi */
    readonly isInside: boolean;
}

const OUTSIDE: Beat = { s: 0, cover: 0, isInside: false };

export class Story {
    private marks: readonly { readonly from: number; readonly height: number }[] = [];
    private top = 0;
    private bottom = 0;
    private viewport = 1;

    measure() {
        const root = document.querySelector<HTMLElement>("[data-qogoz]");
        this.viewport = window.innerHeight;
        this.marks = root
            ? Array.from(root.querySelectorAll<HTMLElement>("[data-qogoz-scene]"), (element) => {
                  const rect = element.getBoundingClientRect();
                  return { from: rect.top + window.scrollY, height: rect.height };
              })
            : [];
        const last = this.marks[this.marks.length - 1];
        this.top = this.marks[0]?.from ?? 0;
        this.bottom = last ? last.from + last.height : 0;
    }

    /** Sahnaning sahifadagi joyi — ekran bo'yiga nisbatan bulutlar qachon yopilib-ochiladi. */
    at(scroll: number): Beat {
        const { marks, viewport: v, top, bottom } = this;
        if (!marks.length || scroll < top - v * 1.05 || scroll > bottom + v * 0.1) return OUTSIDE;
        const [enter, leave] = [top - v * 0.3, bottom - v * 1.15];
        const isInside = scroll >= enter && scroll < leave;
        const cover = isInside
            ? Math.max(1 - ramp(scroll, enter, enter + v * 0.62), ramp(scroll, leave - v * 0.5, leave))
            : Math.max(scroll < enter ? ramp(scroll, enter - v * 0.7, enter) : 0, scroll >= leave ? 1 - ramp(scroll, leave, leave + v * 0.55) : 0);
        const index = marks.reduce((found, mark, i) => (scroll >= mark.from ? i : found), 0);
        const { from, height } = marks[index];
        return { s: index + clamp01((scroll - from) / height), cover, isInside };
    }
}

/* ---------------------------------- sharcha va qush ---------------------------------- */

export const SHEET_AT: Vec3 = [0, 40, 40];
export const SHEET_SIZE = 3.1;
/** Qush sharchani mato yo'lining shu joyida tashlaydi */
const DROP = 0.36;
const [FALL, LANDED, ARRIVED] = [3.02, 3.14, 3.86];

/** Sharchaning mato bo'ylab joyi: 0..1. */
export const ballOn = (s: number) => lerp(DROP, 1, clamp01((s - LANDED) / (ARRIVED - LANDED)) ** 1.35);
export const birdOn = (s: number) => clamp01((s - 2) / (FALL - 2)) * DROP;

export const BALL_SIZE = 0.62;

export function ballAt(s: number, bird: Vec3): Vec3 {
    if (s < FALL) return add(bird, [0, -0.95, 0]);
    const { at, normal } = silkFrame(ballOn(s));
    const rest = add(at, scale(normal, BALL_SIZE));
    if (s < LANDED) {
        const t = (s - FALL) / (LANDED - FALL);
        const hop = Math.abs(Math.cos(t * Math.PI * 1.5)) * (1 - t) ** 1.4;
        // Qushning tumshug'idan uzilgan joydan boshlanadi — sakrab ketmaydi
        const [x, y, z] = FALL_GAP;
        return add(rest, [x * (1 - t) ** 2, y * hop, z * (1 - t) ** 2]);
    }
    // Yo'l oxirida sakrab, yerga kiradi — urug'ga aylanadi
    const t = clamp01((s - ARRIVED) / 0.12);
    return t > 0 ? [rest[0] * (1 - t), rest[1] + Math.sin(t * Math.PI) * 2.6 - t * 1.6, rest[2] * (1 - t)] : rest;
}

const above = (u: number): Vec3 => {
    const { at, normal } = silkFrame(u);
    return add(at, scale(normal, 2.7));
};

/** Qushning yo'li: varaqdan matoga, keyin daraxt atrofida aylanadi. */
const BIRD_PATH = track([
    [1.72, ...SHEET_AT],
    [1.86, -1.2, 40.8, 39.6],
    ...Array.from({ length: 9 }, (_, i) => [2 + i * 0.13, ...above(birdOn(2 + i * 0.13))]),
    [3.2, 24, 21, 12],
    [3.45, 16, 22, 26],
]);

/** Qush qo'yib yuborgan nuqta bilan mato ustidagi joy orasi */
const FALL_GAP = (() => {
    const { at, normal } = silkFrame(ballOn(FALL));
    const [x, y, z] = BIRD_PATH(FALL);
    return sub([x, y - 0.95, z], add(at, scale(normal, BALL_SIZE)));
})();

export function birdAt(s: number, time: number): Vec3 {
    const [x, y, z] = BIRD_PATH(s);
    const circle = smooth((s - 3.3) / 0.5);
    if (!circle) return [x, y, z];
    const angle = time * 0.22 + 1;
    const radius = 11.5 + Math.sin(time * 0.13) * 2;
    // Finalda pastlaydi: nom oldini to'sib qolmasin
    const high = lerp(13.4, 6.2, smooth((s - 4.9) / 0.3));
    return [lerp(x, Math.cos(angle) * radius, circle), lerp(y, high + Math.sin(time * 0.5) * 0.9, circle), lerp(z, Math.sin(angle) * radius, circle)];
}

/* ---------------------------------- kamera ---------------------------------- */

export interface Shot {
    readonly eye: Vec3;
    readonly target: Vec3;
    readonly tan: number;
    readonly shift: readonly [number, number];
}

/** Uchayotgan jism ortidan: `back` — ortda, `rise` — tepada, `side` — yonda. */
function chase(point: Vec3, u: number, back: number, rise: number, side: number, lead: number): number[] {
    const { along, side: right } = silkFrame(u);
    const eye = add(add(point, scale(along, -back)), add(scale(UP, rise), scale(right, side)));
    const target = add(point, add(scale(along, lead), [0, -0.9, 0]));
    return [...eye, ...target];
}

const BIRD_KEYS = [2.12, 2.3, 2.48, 2.66, 2.84, 2.98].map((s) => [s, ...chase(above(birdOn(s)), birdOn(s), 9, 2.7, 2.4, 6), 0.5, 0.2]);
const BALL_KEYS = [3.16, 3.28, 3.4, 3.5, 3.59, 3.67, 3.74].map((s) => {
    const u = ballOn(s);
    return [s, ...chase(silkFrame(u).at, Math.min(0.97, u), 7.4 - u * 1.6, 3.9 - u * 0.9, 1.2, 4.5), 0.5, 0.2];
});

/** Yakuniy kadrda kamera daraxtdan shuncha uzoqda */
export const FINAL_EYE = 33.5;

/** `s`, kamera, nishon, ko'rish burchagi, yonga surilish (matn chapda turadi) */
const CAMERA = track([
    [0, 0, 43, 58, 0, 40.4, 40, 0.42, 0.36],
    [0.4, 0, 40.9, 53.6, 0, 40, 40, 0.42, 0.36],
    [1, 0.6, 40.7, 52.8, 0, 40, 40, 0.42, 0.34],
    [1.32, 4.6, 43.4, 50.6, 0, 39.6, 40, 0.42, 0.32],
    [1.62, 1.2, 41.2, 52.4, 0, 40.7, 40, 0.42, 0.3],
    [1.86, 6.4, 43.6, 48.4, -2, 39.8, 38.6, 0.46, 0.26],
    ...BIRD_KEYS,
    ...BALL_KEYS,
    [3.86, 5.2, 5.4, 12.8, 0.6, 0.9, 0.4, 0.46, 0.18],
    [4.06, 1.4, 2.6, 10.4, 0, 1.5, 0, 0.46, 0.26],
    [4.45, -5.4, 4.4, 14.6, 0, 4.5, 0, 0.46, 0.28],
    [4.86, -10, 6.4, 16.6, 0, 5, 0, 0.46, 0.3],
    [5.1, -7.4, 6.2, 27, 0, 7, 0, 0.45, 0.12],
    [5.34, 0, 3.9, FINAL_EYE + 1, 0, 9.2, 0, 0.42, 0],
    [5.66, 0, 4.5, FINAL_EYE - 0.6, 0, 9.9, 0, 0.42, 0],
    [6, 0, 30, 58, 0, 28, 0, 0.42, 0],
]);

/** Telefonda ekran tik: kamera kengroq ko'radi, voqea matnning tepasida turadi. */
const TALL = { tan: 1.42, rise: 0.3 } as const;

export function cameraAt(s: number, isTall: boolean): Shot {
    const [ex, ey, ez, tx, ty, tz, tan, side] = CAMERA(s);
    const isNameShown = smooth((s - 4.95) / 0.3);
    return {
        eye: [ex, ey, ez],
        target: [tx, ty, tz],
        tan: isTall ? tan * TALL.tan : tan,
        shift: isTall ? [0, TALL.rise * (1 - isNameShown)] : [side, 0],
    };
}

/** Soya xaritasi qaysi joyni qamraydi: markaz va radius. */
export function shadowArea(s: number, bird: Vec3, ball: Vec3): { readonly center: Vec3; readonly radius: number } {
    if (s < 2) return { center: bird, radius: 5.5 };
    if (s < 3.05) return { center: bird, radius: 15 };
    if (s < 3.9) return { center: ball, radius: 17 };
    return { center: [0, 3, 0], radius: lerp(17, 13, smooth((s - 4.1) / 0.3)) };
}
