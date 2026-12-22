/**
 * Sayyoralar ro'yxati. Har biri — bir nechta son: turi, ranglari, havosi va
 * halqasi. Rasm yuklanmaydi, qolganini `PLANET_FRAGMENT` chizadi.
 */

type Rgb = readonly [number, number, number];

const GAS = 0;
const ROCK = 1;
const OCEAN = 2;
const LAVA = 3;

export interface Planet {
    readonly kind: number;
    /** Bir xil «teri»dan har xil qit'alar chiqishi uchun surilish (0…1) */
    readonly seed: number;
    /** Gaz va tosh: qorong'idan yorug'ga. Suv: chuqur, sayoz, vodiy, tog'. Vulqon: qobiq ×2, cho'g' ×2 */
    readonly tints: Float32Array;
    /** Havo rangi va qalinligi */
    readonly air: readonly [number, number, number, number];
    /** Ichki va tashqi radius (sayyora radiusiga nisbatan), zichlik */
    readonly ring: readonly [number, number, number];
    /** O'qning kameraga va yonga og'ishi (radian) */
    readonly tilt: readonly [number, number];
    /** O'z o'qi atrofida aylanishi (radian / soniya) */
    readonly spin: number;
}

/** Odatdagi rang kodi → yorug'lik miqdori (videokarta shunda hisoblaydi). */
const linear = (hex: string): Rgb => {
    const value = Number.parseInt(hex, 16);
    const part = (shift: number) => (((value >> shift) & 255) / 255) ** 2.2;
    return [part(16), part(8), part(0)];
};

const NO_RING = [0, 0, 0] as const;

interface Look {
    readonly kind: number;
    readonly seed: number;
    readonly tints: readonly [string, string, string, string];
    readonly air: readonly [hex: string, amount: number];
    readonly ring?: readonly [number, number, number];
    readonly tilt?: readonly [number, number];
    readonly spin?: number;
}

const make = ({ kind, seed, tints, air, ring = NO_RING, tilt = [0.2, 0.15], spin = 0.03 }: Look): Planet => ({
    kind,
    seed,
    tints: new Float32Array(tints.flatMap(linear)),
    air: [...linear(air[0]), air[1]],
    ring,
    tilt,
    spin,
});

/** Yo'nalishlar bo'limidagi 14 dunyo — har yo'nalishga bittadan. */
export const DIRECTION_PLANETS: readonly Planet[] = [
    make({ kind: OCEAN, seed: 0.12, tints: ["052a57", "1c7f9e", "3f6b35", "a58c5c"], air: ["5aa9ff", 0.85], tilt: [0.25, 0.3] }),
    make({ kind: GAS, seed: 0.31, tints: ["6d3b22", "b9774a", "e4c79e", "f6ead6"], air: ["e8b98a", 0.35], tilt: [0.12, 0.1], spin: 0.05 }),
    make({ kind: LAVA, seed: 0.55, tints: ["140d0c", "3b2a26", "d13a08", "ffb13c"], air: ["ff6a2a", 0.4] }),
    make({ kind: GAS, seed: 0.72, tints: ["8a6a3e", "c9a870", "e9d6ab", "fbf2dc"], air: ["f0d9a4", 0.3], ring: [1.32, 2.25, 1], tilt: [0.42, 0.42] }),
    make({ kind: ROCK, seed: 0.18, tints: ["5b1f12", "a3431f", "cf7742", "e9b283"], air: ["ff9d6b", 0.35], tilt: [0.1, 0.44] }),
    make({ kind: GAS, seed: 0.44, tints: ["0d2b6b", "1d56b8", "3f8fe0", "a7d8ff"], air: ["4fa0ff", 0.6], tilt: [0.3, -0.4], spin: 0.045 }),
    make({ kind: OCEAN, seed: 0.63, tints: ["06333a", "1aa08f", "2f7a4a", "c7b26a"], air: ["63f0d0", 0.8], tilt: [0.1, -0.2] }),
    make({ kind: ROCK, seed: 0.81, tints: ["2b2c33", "5f6069", "9a9aa0", "dcdcdc"], air: ["8fa3c8", 0.05], tilt: [0, 0.1], spin: 0.02 }),
    make({ kind: GAS, seed: 0.05, tints: ["2f1552", "6b2f9a", "b065c9", "f1c3ea"], air: ["c48aff", 0.5], ring: [1.5, 1.95, 0.7], tilt: [0.32, -0.5] }),
    make({ kind: ROCK, seed: 0.27, tints: ["6f8ea6", "a9c7d8", "dcecf3", "ffffff"], air: ["a5dcff", 0.6], tilt: [0.2, 0.2] }),
    make({ kind: GAS, seed: 0.9, tints: ["0f5a5e", "2a9a93", "86d6c4", "e6fbf0"], air: ["8affe6", 0.6], tilt: [0.1, 1.2], spin: 0.04 }),
    make({ kind: ROCK, seed: 0.38, tints: ["3b2a12", "7b5a24", "b98f3f", "ecd08a"], air: ["ffd37a", 0.45], tilt: [0.15, -0.3] }),
    make({ kind: OCEAN, seed: 0.48, tints: ["1a1145", "4a3bb0", "7a3f7d", "e0a0c0"], air: ["b79aff", 0.75], tilt: [0.3, 0.1] }),
    make({ kind: LAVA, seed: 0.77, tints: ["0b1016", "23323c", "0a7f8c", "7cf7ff"], air: ["36d6ff", 0.45] }),
];

/** Bo'limlar orasida uchraydigan dunyolar. */
export const PLANETS = {
    /** Oltinrang halqali ulkan gaz sayyorasi */
    gigant: make({
        kind: GAS,
        seed: 0.2,
        tints: ["7a5230", "c08a52", "e8c994", "fff3da"],
        air: ["f3cf98", 0.35],
        ring: [1.28, 2.35, 1],
        tilt: [0.34, 0.38],
        spin: 0.035,
    }),
    /** Raqamlar ortidagi oysimon tosh */
    oy: make({ kind: ROCK, seed: 0.81, tints: ["26272e", "565862", "8f9199", "d5d5d8"], air: ["8fa3c8", 0.04], spin: 0.012 }),
    /** Bo'limlar ostidagi ulkan moviy dunyo */
    moviy: make({
        kind: OCEAN,
        seed: 0.35,
        tints: ["04224a", "157096", "35603a", "b09a6a"],
        air: ["5cb2ff", 1],
        tilt: [0.5, 0.35],
        spin: 0.012,
    }),
} as const satisfies Record<string, Planet>;

export type PlanetName = keyof typeof PLANETS;
