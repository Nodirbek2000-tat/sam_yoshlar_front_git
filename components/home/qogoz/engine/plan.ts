/**
 * Bulutlar ostidagi yerning o'lchamlari. Yerni yasaydigan shader ham, unga
 * ekin ekadigan kod ham shu sonlardan foydalanadi. x — sharq, y — tepa, z — janub.
 */

/** Yer kvadratining tomoni, eng past joyi va balandlik farqi */
export const LAND = { size: 480, low: -4, range: 60 } as const;

/** Zarafshon suvining sathi */
export const WATER = -0.3;

/** Zarafshon: x bo'ylab oqadi */
export const RIVER = { z: -19, sway: 4.5, wave: 0.07, shift: 0.6, half: 2.3 } as const;
export const riverAt = (x: number) => RIVER.z + RIVER.sway * Math.sin(x * RIVER.wave + RIVER.shift);
