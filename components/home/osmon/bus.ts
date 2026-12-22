import type { DistrictCount } from "./engine/shapes";

/**
 * Sahifa bilan 3D sahna orasidagi kichik ko'prik.
 *
 * Sahna React'dan tashqarida yashaydi: har kadrda o'zgaradigan qiymatlar shu
 * yerda turadi, React qayta chizilmaydi. Faqat tanlov (tuman yoki yo'nalish)
 * o'zgarganda obunachilarga xabar boradi: ro'yxat bilan xarita birga yonadi,
 * to'xtab turgan sahna esa yangi kadr chizadi.
 */
export const DISTRICT_NONE = "";

type Listener = () => void;

const listeners = new Set<Listener>();
let district: string = DISTRICT_NONE;
let direction = -1;

export const osmonBus: {
    districts: readonly DistrictCount[];
    /** Ekrandagi nuqtada qaysi tuman turibdi — sahna tayyor bo'lgach beradi */
    pick: ((clientX: number, clientY: number) => string) | null;
    /** Tanlangan tuman ustidagi yozuv: joyini sahna har kadrda suradi */
    label: HTMLElement | null;
} = { districts: [], pick: null, label: null };

export const getDistrict = () => district;

export function setDistrict(key: string) {
    if (key === district) return;
    district = key;
    listeners.forEach((listener) => listener());
}

/** Ro'yxatda yonib turgan yo'nalish (0 dan), yo'q bo'lsa −1 */
export const getDirection = () => direction;

export function setDirection(index: number) {
    if (index === direction) return;
    direction = index;
    listeners.forEach((listener) => listener());
}

export function onSelect(listener: Listener) {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}
