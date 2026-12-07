"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { Icon } from "@/components/icon";
import { Img } from "@/components/img";
import { RichText } from "@/components/rich-text";
import { cn } from "@/lib/cn";
import { formatNumber, formatShortDate, formatTime } from "@/lib/format";
import type { Poll, PollOption, PollVoteResult } from "@/lib/types";
import { useSessionUser } from "@/lib/use-session-user";

import { remaining, ShareButton, useNow } from "./poll-board";
import { PollPill } from "./poll-ui";

/**
 * Oddiy so'rovnoma: istalgan savol va variantlar (tanlov emas).
 *
 * Variant tanlanadi → «Ovoz berish». Natijalar (foiz chiziqlari) ovoz bergandan
 * keyin yoki so'rovnoma tugagach ochiladi — oldindan ko'rinib, tanlovga
 * ta'sir qilmasin. Natijalar yopiq so'rovnomada faqat «ovozingiz qabul qilindi».
 */

/** Ovoz berish davom etayotganda sonlar shuncha vaqtda bir yangilanadi */
const REFRESH_MS = 15_000;

type Notice = { tone: "ok" | "warn"; text: string } | null;

export function SimpleBoard({ initial }: { initial: Poll }) {
    const router = useRouter();
    const { user, ready } = useSessionUser();
    const [poll, setPoll] = useState<Poll>(initial);
    const [picked, setPicked] = useState<number | null>(null);
    const [busy, setBusy] = useState(false);
    const [notice, setNotice] = useState<Notice>(null);
    const now = useNow();
    // Kech kelgan eski javob yangisini bosib ketmasin
    const sequence = useRef(0);

    const path = `/sorovnomalar/${poll.slug}`;
    const myVote = poll.my_vote ?? null;
    const canVote = poll.is_open && myVote === null;
    const reveal = poll.show_results && (myVote !== null || !poll.is_open);
    const total = poll.total_votes ?? 0;
    // Natija ochiq bo'lsa — ko'p ovozlisi tepada; yo'qsa — admin yozgan tartibda
    const options = reveal ? poll.options : [...poll.options].sort((a, b) => a.id - b.id);

    const refresh = useCallback(() => {
        const id = ++sequence.current;
        fetch(`/api/proxy/polls/${initial.slug}`, { cache: "no-store" })
            .then((response) => (response.ok ? (response.json() as Promise<Poll>) : null))
            .then((data) => {
                if (!data || id !== sequence.current) return;
                // Ovoz qaytarib olinmaydi — eski javob «ovoz bermagan» holatga qaytarmasin
                setPoll((previous) =>
                    previous.my_vote && !data.my_vote ? { ...data, my_vote: previous.my_vote } : data,
                );
            })
            .catch(() => null);
    }, [initial.slug]);

    // Sahifa keshdan keladi: kim ovoz bergani va yangi sonlar shu yerda so'raladi
    useEffect(() => {
        refresh();
        if (!initial.is_open) return;
        const timer = setInterval(() => {
            if (document.visibilityState === "visible") refresh();
        }, REFRESH_MS);
        return () => clearInterval(timer);
    }, [initial.is_open, refresh]);

    async function vote() {
        if (busy || picked === null) return;
        if (ready && !user) {
            router.push(`/kirish?next=${encodeURIComponent(path)}`);
            return;
        }
        setBusy(true);
        setNotice(null);
        try {
            const response = await fetch(`/api/proxy/polls/${poll.slug}/vote`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ option: picked }),
            });
            if (response.status === 401) {
                router.push(`/kirish?next=${encodeURIComponent(path)}`);
                return;
            }
            const data = (await response.json().catch(() => null)) as
                | (PollVoteResult & { detail?: string })
                | null;
            if (!response.ok || !data) {
                setNotice({ tone: "warn", text: data?.detail ?? "Ovoz berib bo'lmadi. Qayta urinib ko'ring." });
                refresh();
                return;
            }
            sequence.current += 1;
            setPoll(data);
            setPicked(null);
            setNotice({ tone: "ok", text: data.message || "Ovozingiz qabul qilindi. Rahmat!" });
        } catch {
            setNotice({ tone: "warn", text: "Tarmoqda xatolik. Qayta urinib ko'ring." });
        } finally {
            setBusy(false);
        }
    }

    return (
        <>
            {/* ------------------------------------------------ Sarlavha */}
            <section className="tone-violet relative overflow-hidden border-b border-line">
                <div className="aurora" />
                <div
                    aria-hidden
                    className="pointer-events-none absolute -right-40 -top-40 size-[34rem] rounded-full bg-[radial-gradient(circle,color-mix(in_oklab,var(--tone)_18%,transparent),transparent_68%)]"
                />

                <div className="container-page relative grid gap-8 py-10 md:py-14 lg:grid-cols-[1.2fr_1fr] lg:items-center">
                    <div>
                        <nav className="flex items-center gap-2 text-[12.5px] text-faint">
                            <Link href="/elonlar" className="hover:text-text">
                                E&apos;lonlar
                            </Link>
                            <span>/</span>
                            <Link href="/sorovnomalar" className="hover:text-text">
                                So&apos;rovnomalar
                            </Link>
                        </nav>

                        <PollPill poll={poll} className="mt-5" />

                        <h1 className="mt-4 max-w-2xl text-[2rem] font-semibold leading-[1.08] tracking-tight sm:text-[2.75rem]">
                            {poll.title}
                        </h1>

                        {poll.description && (
                            <RichText
                                text={poll.description}
                                className="mt-4 max-w-xl text-[15px] leading-relaxed text-muted"
                            />
                        )}

                        <p className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px] text-muted">
                            {poll.show_results && (
                                <span className="inline-flex items-center gap-1.5 font-medium text-text">
                                    <Icon name="vote" size={14} />
                                    {formatNumber(total)} ovoz
                                </span>
                            )}
                            <span>{poll.options_count} variant</span>
                            {poll.ends_at && !poll.is_closed && (
                                <span
                                    className="inline-flex items-center gap-1.5"
                                    title={`${formatShortDate(poll.ends_at)}, ${formatTime(poll.ends_at)}`}
                                >
                                    <Icon name="clock" size={14} />
                                    {now ? `${remaining(poll.ends_at, now)} qoldi` : formatShortDate(poll.ends_at)}
                                </span>
                            )}
                            <ShareButton title={poll.title} path={path} />
                        </p>
                    </div>

                    {poll.image && (
                        <div className="overflow-hidden rounded-3xl border border-line bg-surface shadow-sm">
                            <Img
                                src={poll.image}
                                sizes="(min-width: 1024px) 40vw, 100vw"
                                maxWidth={1200}
                                priority
                                className="aspect-[16/10] w-full object-cover"
                            />
                        </div>
                    )}
                </div>
            </section>

            {/* ------------------------------------------------ Variantlar */}
            <section className="container-page py-10 md:py-12">
                <div className="mx-auto max-w-2xl">
                    <h2 className="text-[13px] font-medium uppercase tracking-[0.1em] text-faint">
                        {canVote ? "Bittasini tanlang" : reveal ? "Natijalar" : "Variantlar"}
                    </h2>

                    <ul role={canVote ? "radiogroup" : undefined} className="mt-4 space-y-2.5">
                        {options.map((option, index) => (
                            <motion.li key={option.id} layout transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}>
                                <VariantRow
                                    option={option}
                                    index={index}
                                    canVote={canVote}
                                    picked={picked === option.id}
                                    mine={myVote === option.id}
                                    reveal={reveal}
                                    onPick={() => setPicked(option.id)}
                                />
                            </motion.li>
                        ))}
                    </ul>

                    {notice && (
                        <p
                            role="status"
                            className={cn(
                                "mt-5 inline-flex items-start gap-2 rounded-xl px-4 py-2.5 text-[13.5px]",
                                notice.tone === "ok"
                                    ? "tone-emerald bg-tone-soft text-tone-text"
                                    : "bg-warn-soft text-warn-text",
                            )}
                        >
                            <Icon name={notice.tone === "ok" ? "check" : "alert"} size={15} className="mt-0.5 shrink-0" />
                            {notice.text}
                        </p>
                    )}

                    {canVote && (
                        <div className="mt-6 flex flex-wrap items-center gap-3">
                            <button
                                type="button"
                                onClick={vote}
                                disabled={picked === null || busy}
                                className="inline-flex items-center gap-2 rounded-full bg-invert px-6 py-3 text-[14px] font-medium text-on-invert transition-opacity hover:opacity-90 disabled:opacity-40"
                            >
                                <Icon name="vote" size={16} />
                                {busy ? "Yuborilmoqda…" : ready && !user ? "Kirib ovoz berish" : "Ovoz berish"}
                            </button>
                            <span className="text-[12.5px] text-faint">
                                Har kim bir marta ovoz beradi — keyin o&apos;zgartirib bo&apos;lmaydi.
                            </span>
                        </div>
                    )}

                    {!poll.show_results && myVote !== null && (
                        <p className="mt-5 text-[13px] text-muted">
                            Natijalarni tashkilotchilar keyinroq e&apos;lon qiladi.
                        </p>
                    )}
                </div>
            </section>
        </>
    );
}

function VariantRow({
    option,
    index,
    canVote,
    picked,
    mine,
    reveal,
    onPick,
}: {
    option: PollOption;
    index: number;
    canVote: boolean;
    picked: boolean;
    mine: boolean;
    reveal: boolean;
    onPick: () => void;
}) {
    const percent = option.percent ?? 0;
    const leading = reveal && option.rank === 1 && (option.votes ?? 0) > 0;

    return (
        <button
            type="button"
            role={canVote ? "radio" : undefined}
            aria-checked={canVote ? picked : undefined}
            disabled={!canVote}
            onClick={onPick}
            className={cn(
                "group relative flex w-full items-center gap-3.5 overflow-hidden rounded-2xl border bg-raised p-3.5 text-left transition-colors sm:p-4",
                picked || mine ? "tone-violet border-tone" : "border-line",
                canVote && !picked && "hover:border-tone-line hover:bg-surface",
                !canVote && "cursor-default",
            )}
        >
            {/* Foiz chizig'i — natija ochilganda chapdan to'ladi */}
            {reveal && (
                <motion.span
                    aria-hidden
                    className={cn("absolute inset-y-0 left-0", leading ? "tone-violet bg-tone-soft" : "bg-surface")}
                    initial={{ width: 0 }}
                    animate={{ width: `${percent}%` }}
                    transition={{ duration: 0.9, delay: index * 0.05, ease: [0.22, 1, 0.36, 1] }}
                />
            )}

            <span
                aria-hidden
                className={cn(
                    "relative grid size-6 shrink-0 place-items-center rounded-full border-2 transition-colors",
                    picked || mine ? "tone-violet border-tone bg-tone text-page" : "border-line",
                )}
            >
                {(picked || mine) && <Icon name="check" size={13} strokeWidth={3} />}
            </span>

            {option.photo && (
                <Img
                    src={option.photo}
                    sizes="48px"
                    maxWidth={160}
                    className="relative size-12 shrink-0 rounded-xl object-cover"
                />
            )}

            <span className="relative min-w-0 flex-1">
                <span className="block text-[15px] font-medium leading-snug">{option.name}</span>
                {option.note && <span className="mt-0.5 block text-[12.5px] text-muted">{option.note}</span>}
                {mine && (
                    <span className="tone-violet mt-1 inline-block text-[11.5px] font-medium text-tone-text">
                        Sizning ovozingiz
                    </span>
                )}
            </span>

            {reveal && (
                <span className="relative shrink-0 text-right">
                    <span className="block text-[16px] font-semibold tabular-nums">{percent}%</span>
                    <span className="block text-[11.5px] tabular-nums text-faint">
                        {formatNumber(option.votes ?? 0)} ovoz
                    </span>
                </span>
            )}
        </button>
    );
}
