/**
 * Sahifa manzillari: raqam + nom, masalan `/startaplar/15-agro-dron`.
 *
 * Google manzildagi so'zlarni ham o'qiydi — `/startaplar/15` dan ko'ra
 * `/startaplar/15-agro-dron` qidiruvda yaxshiroq chiqadi. Raqam boshida
 * turgani uchun nom o'zgarsa ham sahifa topiladi: eski manzil yangisiga
 * yo'naltiriladi (`canonicalRedirect`).
 */

/** Kirill harflari lotinchaga — nom kirillcha yozilgan bo'lsa ham manzil o'qiladigan bo'lsin. */
const CYRILLIC: Record<string, string> = {
    а: "a", б: "b", в: "v", г: "g", ғ: "g", д: "d", е: "e", ё: "yo", ж: "j", з: "z",
    и: "i", й: "y", к: "k", қ: "q", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r",
    с: "s", т: "t", у: "u", ў: "o", ф: "f", х: "x", ҳ: "h", ц: "ts", ч: "ch", ш: "sh",
    щ: "sh", ъ: "", ы: "i", ь: "", э: "e", ю: "yu", я: "ya",
};

/** «O'zbek startapi» → `ozbek-startapi`. Ko'pi bilan 60 belgi. */
export function slugify(text: string) {
    return text
        .toLowerCase()
        .replace(/[а-яёғқўҳ]/g, (char) => CYRILLIC[char] ?? "")
        // o' g' — tutuq belgisi tashlanadi: «o'quv» → «oquv»
        .replace(/['‘’ʻʼ`´]/g, "")
        .normalize("NFKD")
        .replace(/[̀-ͯ]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 60)
        .replace(/-+$/, "");
}

/** `15-agro-dron` (nomdan hech narsa qolmasa — faqat `15`). */
export function idSlug(id: number, name: string) {
    const slug = slugify(name);
    return slug ? `${id}-${slug}` : String(id);
}

/** Manzildagi qismdan raqamni ajratadi: `15-agro-dron` → `15`. Raqam bo'lmasa — null. */
export function idFromParam(param: string) {
    const match = /^(\d+)(?:-|$)/.exec(param);
    return match ? match[1] : null;
}

type Named = { id: number; name: string };

export const startupPath = (item: Named) => `/startaplar/${idSlug(item.id, item.name)}`;
export const businessPath = (item: Named) => `/tadbirkorlar/${idSlug(item.id, item.name)}`;
export const officeStartupPath = (item: Named) => `/startuplar-ofisi/${idSlug(item.id, item.name)}`;
