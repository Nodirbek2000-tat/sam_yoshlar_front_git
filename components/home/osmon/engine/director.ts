import { clamp01, lerp, ramp, smooth, type Vec3 } from "./math";
import type { PlanetName } from "./planets";
import { SHAPE_NAMES, type ShapeName } from "./shapes";

/**
 * Rejissyor: sahifa qayergacha aylantirilganiga qarab sahnani tanlaydi.
 *
 * Sahifadagi bo'limlar o'zini `data-osmon-scene="xarita"` deb belgilaydi.
 * Sayohat Samarqand ustidagi orbitadan boshlanadi, koinot bo'ylab o'tadi va
 * tong otayotgan Samarqandga qaytadi. Qo'shni ikki bo'lim chegarasida kamera
 * bir dunyodan ikkinchisiga uchadi, qolgan vaqtda manzara sekin yashab turadi.
 */

interface Placement {
    /** Ekran markazidan surilishi: x — yarim kenglikning ulushi, y — yarim balandlikning */
    readonly x: number;
    readonly y: number;
    readonly scale: number;
    readonly alpha: number;
}

interface Spot {
    readonly x: number;
    readonly y: number;
    /** Ekranda radiusi: 1 — yarim balandlik */
    readonly r: number;
}

/** Bo'limdagi dunyo: sayyora, tanlangan yo'nalish sayyorasi yoki tug'ilayotgan yulduz. */
export interface World {
    readonly planet: PlanetName | "yonalish" | "yulduz";
    readonly wide: Spot;
    readonly tall: Spot;
    /** Yorug'lik keladigan tomon: x — o'ng, y — tepa, z — kamera tomonda */
    readonly light: Vec3;
}

export interface Stop {
    readonly shape: ShapeName;
    /** Zarralarning keng ekran va telefondagi joylashuvi */
    readonly wide: Placement;
    readonly tall: Placement;
    /** Doimiy burilish va aylanish tezligi (radian / soniya) */
    readonly tilt: Vec3;
    readonly spin: Vec3;
    /** Chapga-o'ngga tebranish kengligi */
    readonly sway?: number;
    readonly rise?: number;
    /** Yulduz turkumlari chiziqlarining ravshanligi */
    readonly figures: number;
    readonly camera: Pose | Tuple2<Pose>;
    readonly world?: World;
    /** Kometa boshi turgan joy; `r` — dumining uzunligi */
    readonly comet?: { readonly wide: Spot; readonly tall: Spot };
    /** Soniyasiga nechta meteor uchadi (o'rtacha) */
    readonly meteors?: number;
    /** Koinotning uzoq joyi: shu yerga va shu yerdan yulduzlar oralab uchib o'tiladi */
    readonly isDeep?: boolean;
}

type Tuple2<T> = readonly [wide: T, tall: T];

export interface Pose {
    /** Samarqand — (0, 0, 0), Yer radiusi — 100; x — sharq, y — tepa, −z — shimol */
    readonly eye: Vec3;
    readonly yaw: number;
    readonly pitch: number;
    /** Ko'rish burchagining yarmi (tangens) */
    readonly tan: number;
    /** Quyosh: tomoni va Yer chetidan balandligi (radian, manfiy — hali chiqmagan) */
    readonly sunYaw: number;
    readonly sunLift: number;
    readonly cities: number;
}

/* ---------------------------------- kamera joylari ---------------------------------- */

const orbit = (pose: Partial<Pose>): Pose => ({
    eye: [0, 17, 25],
    yaw: 0,
    pitch: -0.5,
    tan: 0.42,
    sunYaw: 0.42,
    sunLift: 0.004,
    cities: 1,
    ...pose,
});

/** Yerdan uzoqda: kamera yuqoriga qaraydi, har bo'limda osmonning boshqa tomoni. */
const deep = (index: number): Pose => orbit({ eye: [0, 40, 40], pitch: 1.05 + 0.05 * Math.sin(index), yaw: index * 0.16, sunLift: -0.2 });

/** Ochilish: baland orbitadan Samarqand chiroqlariga yaqinlashiladi. Avval u o'ngda — chapda matn turadi. */
const ARRIVE: Tuple2<Pose> = [orbit({ eye: [0.6, 11, 16.5], pitch: -0.37, yaw: -0.27, sunYaw: 0.24 }), orbit({ eye: [0, 15, 21], pitch: -0.5, tan: 0.6, sunYaw: 0.16 })];
const OVER: Tuple2<Pose> = [orbit({ eye: [0.8, 6.2, 8.4], pitch: -0.57 }), orbit({ eye: [0, 9, 11.5], pitch: -0.54, tan: 0.6, sunYaw: 0.16 })];

const NONE: Placement = { x: 0, y: 0, scale: 1, alpha: 0 };
const dust = (alpha: number): Placement => ({ x: 0, y: 0, scale: 1, alpha });
const STILL = { tilt: [0, 0, 0], spin: [0, 0.01, 0] } as const;

const STOPS: Readonly<Record<string, Stop>> = {
    orbita: { shape: "chang", wide: NONE, tall: NONE, ...STILL, figures: 0, camera: OVER },
    mablag: {
        shape: "chang",
        wide: dust(0.25),
        tall: dust(0.25),
        ...STILL,
        figures: 0.5,
        meteors: 0.1,
        comet: { wide: { x: 0.34, y: 0.5, r: 1.25 }, tall: { x: -0.2, y: 0.55, r: 1 } },
        camera: [orbit({ eye: [4, 15, 22], pitch: -0.2, yaw: 0.16 }), orbit({ eye: [3, 18, 26], pitch: -0.16, yaw: 0.1, tan: 0.6, sunYaw: 0.16 })],
    },
    xarita: {
        shape: "xarita",
        wide: { x: 0.32, y: -0.02, scale: 0.86, alpha: 1 },
        tall: { x: 0, y: 0.38, scale: 0.44, alpha: 1 },
        tilt: [0.86, 0, 0],
        spin: [0, 0, 0],
        sway: 0.16,
        figures: 0.2,
        camera: [orbit({ eye: [-6, 30, 36], pitch: -0.08, yaw: -0.15, sunLift: -0.05 }), orbit({ eye: [0, 30, 40], pitch: -0.06, tan: 0.6, sunLift: -0.05 })],
    },
    maqsad: {
        shape: "chang",
        wide: dust(0.35),
        tall: dust(0.3),
        ...STILL,
        figures: 0.2,
        isDeep: true, camera: deep(1),
        world: { planet: "gigant", wide: { x: -0.6, y: -0.04, r: 0.52 }, tall: { x: 0.35, y: 0.62, r: 0.26 }, light: [-0.78, 0.4, 0.36] },
    },
    raqam: {
        shape: "kurra",
        wide: { x: 0.44, y: 0, scale: 0.78, alpha: 1 },
        tall: { x: 0, y: 0.42, scale: 0.4, alpha: 1 },
        tilt: [0.16, 0, 0],
        spin: [0, 0.16, 0],
        figures: 0.24,
        isDeep: true, camera: deep(2),
        world: { planet: "oy", wide: { x: -0.82, y: 0.62, r: 0.13 }, tall: { x: -0.7, y: 0.8, r: 0.07 }, light: [0.85, 0.2, 0.4] },
    },
    yonalish: {
        shape: "chang",
        wide: dust(0.35),
        tall: dust(0.25),
        ...STILL,
        figures: 0.2,
        isDeep: true, camera: deep(3),
        world: { planet: "yonalish", wide: { x: -0.5, y: -0.25, r: 0.42 }, tall: { x: 0.45, y: 0.66, r: 0.27 }, light: [0.8, 0.42, 0.3] },
    },
    yol: {
        shape: "chang",
        wide: dust(0.4),
        tall: dust(0.3),
        ...STILL,
        figures: 0.2,
        isDeep: true, camera: deep(4),
        world: { planet: "yulduz", wide: { x: 0.54, y: 0, r: 0.5 }, tall: { x: 0.3, y: 0.6, r: 0.24 }, light: [0, 0, 1] },
    },
    bolim: {
        shape: "galaktika",
        wide: { x: 0.34, y: 0.3, scale: 1.05, alpha: 0.95 },
        tall: { x: 0.12, y: 0.7, scale: 0.72, alpha: 0.85 },
        tilt: [-1.02, 0.16, 0],
        spin: [0, 0, 0.035],
        figures: 0.15,
        isDeep: true,
        camera: deep(5),
    },
    royxat: {
        shape: "chang",
        wide: dust(0.3),
        tall: dust(0.25),
        ...STILL,
        figures: 0.5,
        meteors: 0.7,
        isDeep: true,
        camera: deep(6),
        world: { planet: "moviy", wide: { x: 0.1, y: -2.08, r: 1.5 }, tall: { x: 0, y: -1.8, r: 1.1 }, light: [0.5, 0.78, -0.3] },
    },
    // Bulutlar ostiga tushish oldidan: kunduzgi Yer, kamera Samarqand ustida
    tushish: {
        shape: "chang",
        wide: NONE,
        tall: NONE,
        ...STILL,
        figures: 0,
        camera: [orbit({ eye: [0, 8.4, 10.8], pitch: -0.6, sunYaw: 0.3, sunLift: 0.34 }), orbit({ eye: [0, 11, 14], pitch: -0.62, tan: 0.6, sunYaw: 0.14, sunLift: 0.4 })],
    },
    chaqiriq: {
        shape: "yogdu",
        wide: dust(0.5),
        tall: dust(0.45),
        tilt: [0, 0, 0],
        spin: [0, 0, 0],
        rise: 0.07,
        figures: 0,
        // Quyosh Samarqand ustiga ham chiqqan: yer tungi emas, tonggi rangda
        camera: [orbit({ eye: [0, 6, 10.5], pitch: -0.17, sunYaw: 0.3, sunLift: 0.365 }), orbit({ eye: [0, 9, 15], pitch: -0.24, tan: 0.6, sunYaw: 0.14, sunLift: 0.42 })],
    },
};

/** «Raqamlarda» bo'limida shakl qadam bilan almashadi — har biri boshqacha turadi. */
const STEP_MOTION: Partial<Record<ShapeName, Pick<Stop, "tilt" | "spin" | "sway">>> = {
    kurra: { tilt: [0.16, 0, 0], spin: [0, 0.16, 0] },
    gul: { tilt: [0.62, 0, 0.1], spin: [0, 0.12, 0] },
    belgi: { tilt: [0, 0, 0], spin: [0, 0, 0], sway: 0.5 },
    chiroq: { tilt: [0.08, 0, 0], spin: [0, 0.22, 0] },
};

/* ---------------------------------- sahifa ---------------------------------- */

interface Mark {
    readonly stop: Stop;
    /** Bo'lim boshi va bo'yi (piksel) */
    readonly from: number;
    readonly height: number;
    readonly leap: Leap;
}

/** Bo'limga o'tish: tepasi ekranning qayeriga kelganda boshlanadi va qancha davom etadi (ekran bo'yida). */
interface Leap {
    readonly lead: number;
    readonly span: number;
}

const LEAP: Leap = { lead: 0.92, span: 0.6 };

/** `data-osmon-leap="0.35 1.7"` — uzunroq uchish kerak bo'lgan bo'lim uchun. */
function leapOf(element: HTMLElement): Leap {
    const [lead, span] = (element.dataset.osmonLeap ?? "").split(" ").map(Number);
    return lead > 0 && span > 0 ? { lead, span } : LEAP;
}

export interface View {
    readonly from: Stop;
    readonly to: Stop;
    readonly mix: number;
    readonly index: number;
}

const isShape = (name: string): name is ShapeName => (SHAPE_NAMES as readonly string[]).includes(name);

export class Director {
    private marks: readonly Mark[] = [];
    private viewport = 1;

    /** Bo'limlar joyini o'lchaydi. Har kadrda emas — faqat sahifa bo'yi o'zgarganda. */
    measure() {
        const { innerHeight: viewport, scrollY } = window;
        this.viewport = viewport;
        const sections = Array.from(document.querySelectorAll<HTMLElement>("[data-osmon-scene]"));
        this.marks = sections.flatMap((element) => {
            const stop = STOPS[element.dataset.osmonScene ?? ""];
            if (!stop) return [];
            const rect = element.getBoundingClientRect();
            const top = rect.top + scrollY;
            const shapes = (element.dataset.osmonShapes ?? "").split(",").filter(isShape);
            const leap = leapOf(element);
            if (shapes.length < 2) return [{ stop, from: top, height: rect.height, leap }];
            const walk = (rect.height - viewport) / shapes.length;
            return shapes.map((shape, i) => ({
                stop: { ...stop, ...STEP_MOTION[shape], shape },
                from: i === 0 ? top : top + walk * i + viewport * 0.62,
                height: walk,
                leap,
            }));
        });
    }

    /** Bo'limlar bo'ylab kasr tartib raqami: 2.4 — ikkinchidan uchinchiga 40% o'tildi. */
    position(scroll: number) {
        const { viewport } = this;
        return this.marks
            .slice(1)
            .reduce((sum, { from, leap }) => sum + ramp(scroll + viewport * leap.lead, from, from + viewport * leap.span), 0);
    }

    /** Bo'lim ichida qancha yurilgani: 0 — endi ko'rindi, 1 — tugadi. */
    progress(index: number, scroll: number) {
        const mark = this.marks[index];
        if (!mark) return 0;
        const start = index === 0 ? 0 : this.viewport * 0.35;
        return clamp01((scroll + start - mark.from) / Math.max(1, mark.height - this.viewport + start));
    }

    stop(index: number): Stop | null {
        return this.marks[index]?.stop ?? null;
    }

    view(position: number): View | null {
        if (!this.marks.length) return null;
        const last = this.marks.length - 1;
        const index = Math.min(last, Math.max(0, Math.floor(position)));
        const next = Math.min(last, index + 1);
        return { from: this.marks[index].stop, to: this.marks[next].stop, mix: index === last ? 0 : position - index, index };
    }
}

/* ---------------------------------- kamera ---------------------------------- */

const mixPose = (a: Pose, b: Pose, t: number): Pose => ({
    eye: [lerp(a.eye[0], b.eye[0], t), lerp(a.eye[1], b.eye[1], t), lerp(a.eye[2], b.eye[2], t)],
    yaw: lerp(a.yaw, b.yaw, t),
    pitch: lerp(a.pitch, b.pitch, t),
    tan: lerp(a.tan, b.tan, t),
    sunYaw: lerp(a.sunYaw, b.sunYaw, t),
    sunLift: lerp(a.sunLift, b.sunLift, t),
    cities: lerp(a.cities, b.cities, t),
});

const isPair = (camera: Stop["camera"]): camera is Tuple2<Pose> => Array.isArray(camera);

function poseOf(stop: Stop, isTall: boolean): Pose {
    if (isPair(stop.camera)) return stop.camera[isTall ? 1 : 0];
    return isTall ? { ...stop.camera, tan: 0.6 } : stop.camera;
}

/** `hero` — ochilish bo'limida qancha yurilgani. */
export function cameraPose({ from, to, mix, index }: View, hero: number, isTall: boolean): Pose {
    const side = isTall ? 1 : 0;
    const start = index === 0 ? mixPose(ARRIVE[side], OVER[side], smooth(hero)) : poseOf(from, isTall);
    return mixPose(start, poseOf(to, isTall), smooth(mix));
}
