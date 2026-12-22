/**
 * Bosh sahifadagi varaqqa yozilgan g'oya tashabbus formasiga shu kalit bilan
 * o'tadi. Faqat brauzer xotirasida turadi — manzilga (URL) yozilmaydi.
 * Xotira yopiq bo'lsa (maxfiy oyna) hammasi jim o'tadi: g'oya faqat sahnada qoladi.
 */
const IDEA_KEY = "sy-goya";

export function readIdeaNote() {
    try {
        return sessionStorage.getItem(IDEA_KEY)?.trim() ?? "";
    } catch {
        return "";
    }
}

export function saveIdeaNote(note: string) {
    try {
        sessionStorage.setItem(IDEA_KEY, note);
    } catch {
        // Yuqoridagi izohga qarang
    }
}

/** G'oya yuborildi — keyingi safar forma bo'sh ochilsin. */
export function clearIdeaNote() {
    saveIdeaNote("");
}
