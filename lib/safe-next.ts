/**
 * Kirgandan keyin qaytiladigan manzil. Faqat shu saytning ichki yo'li o'tadi:
 * «//boshqa-sayt» ham «/» bilan boshlanadi, lekin tashqariga olib chiqadi.
 */
export function safeNext(value: string | string[] | undefined, fallback = "/kabinet") {
    return typeof value === "string" && /^\/(?![/\\])/.test(value) ? value : fallback;
}

/** Ro'yxatdan o'tishning qolgan qadamlari — oxirida `next` ga qaytadi. */
export const onboardingUrl = (next: string) => `/kirish/rol?next=${encodeURIComponent(next)}`;
