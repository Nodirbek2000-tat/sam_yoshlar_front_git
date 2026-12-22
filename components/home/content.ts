import { Briefcase, Building2, CalendarDays, Earth, Megaphone, Newspaper, Rocket, Sparkles, type LucideIcon } from "lucide-react";
import type { CSSProperties } from "react";

import type { Tone } from "@/lib/tone";

/** Bosh sahifaning o'zgarmas matnlari — bo'limlar, tamoyillar va qadamlar. */

export type Vars = CSSProperties & Record<`--${string}`, string | number>;

export const pad = (value: number) => String(value).padStart(2, "0");

export const SECTIONS: readonly {
    href: string;
    title: string;
    description: string;
    icon: LucideIcon;
    tone: Tone;
}[] = [
    {
        href: "/tashabbuslar/yoshlar",
        title: "Yoshlar tashabbuslari",
        description:
            "G'oyangizni bildiring va ovoz bering. Har bir yo'nalishning tirik ekotizimi siz bilan o'sadi.",
        icon: Sparkles,
        tone: "emerald",
    },
    {
        href: "/tashabbuslar/muammolar",
        title: "Tashkilotlar",
        description: "Tashkilotlar real muammolarini kiritadi, yoshlar esa ularga yechim taklif etadi.",
        icon: Building2,
        tone: "violet",
    },
    {
        href: "/tadbirlar",
        title: "Tadbirlar",
        description: "Trening, forum va uchrashuvlar. Bir bosishda joyingizni band qiling.",
        icon: CalendarDays,
        tone: "blue",
    },
    {
        href: "/tadbirkorlar",
        title: "Tadbirkorlar",
        description: "Yoshlarning bizneslari — rasmlari, sohasi va aloqasi bilan.",
        icon: Briefcase,
        tone: "amber",
    },
    {
        href: "/startaplar",
        title: "Startaplar",
        description: "Yosh startupperlarning loyihalari: bosqichi, jamoasi, kerakli investitsiya.",
        icon: Rocket,
        tone: "orange",
    },
    {
        href: "/elonlar",
        title: "E'lonlar",
        description: "Grant, kredit, tanlov va vakansiyalar — muddati bilan birga.",
        icon: Megaphone,
        tone: "pink",
    },
    {
        href: "/tengdoshlar",
        title: "Chet eldagi tengdoshim",
        description: "Chet elda o'qiyotgan va ishlayotgan tengdoshlar bilan tanishing.",
        icon: Earth,
        tone: "cyan",
    },
    {
        href: "/yangiliklar",
        title: "Yangiliklar",
        description: "Samarqand yoshlari hayotidan xabarlar: tadbirlar, uchrashuvlar va yutuqlar.",
        icon: Newspaper,
        tone: "rose",
    },
];

/** Platformaning to'rt tamoyili — «Maqsad» bo'limi. */
export const PRINCIPLES: readonly { title: string; text: string; tone: Tone }[] = [
    {
        title: "G'oyangizni ayting",
        text: "Muammo yoki taklifingizni yo'nalishini tanlab yozing — u darhol hammaga ko'rinadi.",
        tone: "emerald",
    },
    {
        title: "Ovoz bering",
        text: "Har bir ovoz tashabbusni reytingda yuqoriga ko'taradi. Eng kuchlilari birinchi o'rinda turadi.",
        tone: "blue",
    },
    {
        title: "Yechim taklif qiling",
        text: "Tashkilotlar real muammosini kiritadi. Siz yechim yozasiz — tashkilot o'zi bog'lanadi.",
        tone: "violet",
    },
    {
        title: "Imkoniyatni ushlang",
        text: "Grant, tanlov, tadbir va investor — hammasi muddati bilan bir joyda.",
        tone: "amber",
    },
];

/** «Qanday ishlaydi» — har qadamda yulduz kuchliroq yonadi. */
export const STEPS: readonly { title: string; badge: string; text: string; tone: Tone }[] = [
    {
        title: "Ro'yxatdan o'ting",
        badge: "1 daqiqa",
        text: "Telegram bot raqamingizni tasdiqlaydi va kirish kodini beradi. Parol eslab qolish shart emas.",
        tone: "emerald",
    },
    {
        title: "Yozing",
        badge: "G'oya yoki muammo",
        text: "Yo'nalishni tanlang, fikringizni qisqa va aniq yozing. Tashabbus darhol hammaga ko'rinadi.",
        tone: "cyan",
    },
    {
        title: "Ovoz to'plang",
        badge: "Ochiq reyting",
        text: "Boshqalar ovoz beradi va o'z taklifini qo'shadi. Tashabbusingiz o'rni har bir ovoz bilan o'zgaradi.",
        tone: "blue",
    },
    {
        title: "Natijani kuzating",
        badge: "Shaxsiy kabinet",
        text: "Ovozlar, takliflar va javoblar kabinetingizda turadi. Yangilik bo'lsa — sayt va bot xabar beradi.",
        tone: "violet",
    },
];

/** Yerdan koinotga sakrashda yulduzlar bilan birga uchib o'tadigan so'zlar */
export const FLYING_WORDS = ["G'oya", "Ovoz", "Yechim", "Imkoniyat"] as const;

/** Reyting o'rinlari uchun rang — birinchi uchtasi ajralib tursin. */
export const RANK_TONES = ["amber", "slate", "orange"] as const;
