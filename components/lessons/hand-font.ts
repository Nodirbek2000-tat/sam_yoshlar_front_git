import { Caveat } from "next/font/google";

/**
 * Doskadagi «qo'lda yozilgan» shrift — faqat darslik sahifasida yuklanadi.
 * `latin-ext` — o'zbekcha ʻ va boshqa belgilar to'g'ri chiqishi uchun.
 */
export const handFont = Caveat({
    subsets: ["latin", "latin-ext"],
    weight: ["500", "700"],
    display: "swap",
});
