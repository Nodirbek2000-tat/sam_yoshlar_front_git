import { ArrowRight, ArrowUpRight, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { Fragment, type ReactNode } from "react";

import { Words } from "@/components/words";

import { pad, type Vars } from "./content";

/** Bosh sahifadagi bo'limlar uchun umumiy mayda qismlar. */

/** Sarlavhani harflarga bo'ladi: har bir so'z niqob ichida, harflar navbat bilan chiqadi. */
export function SplitChars({ text }: { text: string }) {
    const words = text.split(" ");
    const startOf = (at: number) => words.slice(0, at).reduce((sum, word) => sum + word.length, 0);

    return words.map((word, at) => (
        <Fragment key={at}>
            <span className="fx-mask">
                {Array.from(word).map((char, i) => (
                    <span key={i} className="hero-char" style={{ "--c": startOf(at) + i } as Vars}>
                        {char}
                    </span>
                ))}
            </span>
            {at < words.length - 1 && " "}
        </Fragment>
    ));
}

/** Bo'lim belgisi: tartib raqami, chiziq va nom. */
export function Label({ n, children }: { n?: number; children: ReactNode }) {
    return (
        <p className="os-label">
            {n ? <span className="os-label-n">{pad(n)}</span> : null}
            <span aria-hidden className="os-label-line" />
            {children}
        </p>
    );
}

export function Title({ text, small = false }: { text: string; small?: boolean }) {
    return (
        <h2 data-fx="heading" className={small ? "os-title os-title-small" : "os-title"}>
            <Words text={text} chars />
        </h2>
    );
}

/** Ro'yxatli bo'limlar sarlavhasi: belgi, sarlavha va «Barchasi». */
export function SectionHead({
    n,
    label,
    title,
    lead,
    href,
    compact = false,
}: {
    n?: number;
    label: string;
    title: string;
    lead?: string;
    href: string;
    /** Yarim kenglikdagi ustun uchun — sarlavha kichikroq */
    compact?: boolean;
}) {
    return (
        <header className="flex flex-wrap items-end justify-between gap-4">
            <div>
                <Label n={n}>{label}</Label>
                <Title text={title} small={compact} />
                {lead && (
                    <p data-fx="rise" className="os-lead mt-4 max-w-xl">
                        {lead}
                    </p>
                )}
            </div>
            <div data-fx="from-right">
                <Link href={href} className="os-all group">
                    Barchasi
                    <ArrowUpRight
                        className="size-3.5 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                        strokeWidth={2}
                    />
                </Link>
            </div>
        </header>
    );
}

/** Bo'lim hali bo'sh bo'lsa — bo'sh joy emas, qo'shilishga taklif. */
export function JoinCard({
    href,
    tone,
    icon: Glyph,
    title,
    text,
}: {
    href: string;
    tone: string;
    icon: LucideIcon;
    title: string;
    text: string;
}) {
    return (
        <Link
            href={href}
            data-fx="rise"
            className={`${tone} os-card os-card-live group mt-10 flex flex-col items-start gap-5 p-6 sm:flex-row sm:items-center sm:p-8`}
        >
            <span className="grid size-14 shrink-0 place-items-center rounded-2xl border border-tone-line bg-tone-soft text-tone-text">
                <Glyph className="size-6" strokeWidth={1.6} />
            </span>
            <span className="min-w-0 flex-1">
                <span className="block text-[16.5px] font-semibold">{title}</span>
                <span className="mt-1 block max-w-xl text-[13.5px] leading-relaxed text-muted">{text}</span>
            </span>
            <span className="inline-flex shrink-0 items-center gap-2 rounded-full bg-invert px-5 py-2.5 text-[13.5px] font-medium text-on-invert transition-opacity group-hover:opacity-90">
                Ro&apos;yxatdan o&apos;tish
                <ArrowRight className="size-3.5 transition-transform duration-300 group-hover:translate-x-1" strokeWidth={2} />
            </span>
        </Link>
    );
}

export function Empty({ text }: { text: string }) {
    return <p className="os-card py-10 text-center text-[13.5px] text-muted">{text}</p>;
}
