/**
 * Sahifa bilan bulutlar ostidagi sahna orasidagi ko'prik.
 *
 * Sahna React'dan tashqarida yashaydi (`osmon/bus.ts` bilan bir xil yondashuv):
 * varaqdagi matn shu yerdan o'qiladi, React qayta chizilmaydi.
 */

/** Varaqqa yozilgan matn */
export const qogozBus: { note: string } = { note: "" };

type Listener = () => void;
const listeners = new Set<Listener>();

/** Yozuv o'zgardi — to'xtab turgan sahna ham yangi kadr chizsin. */
export function writeQogoz(note: string) {
    qogozBus.note = note;
    listeners.forEach((listener) => listener());
}

export function onQogoz(listener: Listener) {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}

/**
 * Sahna ochilmadi: animatsiya uchun qoldirilgan bo'sh joylar yig'iladi, matnlar
 * ketma-ket turadi. O'quvchi shu yerga yetib kelgan bo'lsa, sahifa sakramasin.
 */
export function flattenStory() {
    const top = document.querySelector("[data-qogoz]")?.getBoundingClientRect().top ?? 0;
    if (top > window.innerHeight) document.documentElement.classList.add("sh-flat");
}

/** Sahna qaytadan ishga tushyapti — joylar yana kerak. */
export function unfoldStory() {
    document.documentElement.classList.remove("sh-flat");
}

const MINUTE = 60_000;
/** O'zbekiston vaqti — UTC+5, yozgi vaqtga o'tilmaydi */
const OFFSET_HOURS = 5;

/** Samarqand soati: 0..24 */
export function samarqandHour(now = Date.now()) {
    const minutes = (now / MINUTE + OFFSET_HOURS * 60) % (24 * 60);
    return minutes / 60;
}
