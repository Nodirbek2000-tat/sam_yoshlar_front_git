import Link from "next/link";

import { Icon } from "@/components/icon";
import { RichText } from "@/components/rich-text";
import { cn } from "@/lib/cn";
import { formatNumber, formatShortDate, formatTime } from "@/lib/format";
import type { Poll, PollOption } from "@/lib/types";

import { inNomination, nominationEmoji, type PublicNomination } from "./contest-ui";
import { Num, remaining, ShareButton } from "./poll-board";
import { Avatar, PollPill, qualifies } from "./poll-ui";

/** Yo'nalish peshqadami — natijalar ochiq va eng kam ovoz chegarasidan o'tgan bo'lsa. */
export function leaderOf(poll: Poll, nominationId: number, min: number): PollOption | null {
    const first = poll.options.find((option) => inNomination(option, nominationId));
    return first && poll.show_results && qualifies(first, min) ? first : null;
}

/**
 * Tanlov sarlavhasi. Ataylab past: sahifaning asosiy ishi — ovoz berish,
 * shuning uchun nomzodlar birinchi ekrandayoq ko'rinib turishi kerak.
 */
export function ContestHero({
    poll,
    nominations,
    votedIn,
    leader,
    tone,
    now,
    path,
}: {
    poll: Poll;
    nominations: PublicNomination[];
    /** Foydalanuvchi ovoz bergan yo'nalishlar */
    votedIn: ReadonlySet<number>;
    /** Yagona yo'nalish peshqadami; yo'nalish ko'p bo'lsa — `null`, ular pastdagi jadvalda */
    leader: PollOption | null;
    tone: string;
    /** Brauzerdagi vaqt; serverda `null` */
    now: number | null;
    path: string;
}) {
    return (
        <section className={cn(tone, "relative overflow-hidden border-b border-line")}>
            <div aria-hidden className="aurora" />
            <div className="grid-lines absolute inset-0 opacity-[0.3] [mask-image:radial-gradient(70%_60%_at_50%_0%,#000,transparent)]" />
            <div
                aria-hidden
                className="pointer-events-none absolute -right-40 -top-48 size-[38rem] rounded-full bg-[radial-gradient(circle,color-mix(in_oklab,var(--tone)_24%,transparent),transparent_68%)] transition-colors duration-700"
            />

            {/* `min-w-0` — uzun (qisqartiriladigan) matn ustunni kengaytirib yubormasin */}
            <div className="container-page relative flex flex-col gap-4 py-5 md:py-6 lg:flex-row lg:items-end lg:justify-between lg:gap-12">
                <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5">
                        <nav className="flex items-center gap-2 text-[12.5px] text-faint">
                            <Link href="/elonlar" className="hover:text-text">
                                E&apos;lonlar
                            </Link>
                            <span>/</span>
                            <Link href="/sorovnomalar" className="hover:text-text">
                                So&apos;rovnomalar
                            </Link>
                        </nav>
                        <PollPill poll={poll} />
                    </div>

                    <h1 className="mt-3 max-w-4xl text-balance text-[1.4rem] font-semibold leading-[1.18] tracking-tight sm:text-[1.75rem]">
                        {poll.title}
                    </h1>

                    {poll.description && (
                        <RichText
                            text={poll.description}
                            className="mt-2 max-w-3xl text-[13.5px] leading-relaxed text-muted"
                        />
                    )}

                    <Facts poll={poll} now={now} />
                    {nominations.length > 1 && <Progress nominations={nominations} votedIn={votedIn} />}
                </div>

                <div className="flex min-w-0 shrink-0 items-center gap-2.5 lg:max-w-md lg:flex-col lg:items-end">
                    {leader && <LeaderBadge option={leader} closed={poll.is_closed} />}
                    <ShareButton title={poll.title} path={path} />
                </div>
            </div>
        </section>
    );
}

/** Bir qatorda: ovozlar, nomzodlar, qolgan vaqt. */
function Facts({ poll, now }: { poll: Poll; now: number | null }) {
    return (
        <ul className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[13.5px] text-muted">
            {poll.show_results && (
                <li className="inline-flex items-center gap-1.5">
                    <Icon name="vote" size={15} className="text-tone-text" />
                    <span>
                        <b className="font-semibold tabular-nums text-text">
                            <Num value={poll.total_votes ?? 0} />
                        </b>{" "}
                        ovoz
                    </span>
                </li>
            )}
            <li className="inline-flex items-center gap-1.5">
                <Icon name="users" size={15} className="text-tone-text" />
                <span>
                    <b className="font-semibold tabular-nums text-text">{formatNumber(poll.options_count)}</b> nomzod
                </span>
            </li>
            {poll.ends_at && !poll.is_closed && (
                <li
                    className="inline-flex items-center gap-1.5"
                    title={`${formatShortDate(poll.ends_at)}, ${formatTime(poll.ends_at)}`}
                >
                    <Icon name="clock" size={15} className="text-tone-text" />
                    {now ? (
                        <span>
                            <b className="font-semibold text-text">{remaining(poll.ends_at, now)}</b> qoldi
                        </span>
                    ) : (
                        <span>{formatShortDate(poll.ends_at)} gacha</span>
                    )}
                </li>
            )}
        </ul>
    );
}

/** Har yo'nalishda bitta ovoz — qaysilarida berilgani nuqtalarda. */
function Progress({
    nominations,
    votedIn,
}: {
    nominations: PublicNomination[];
    votedIn: ReadonlySet<number>;
}) {
    return (
        <div className="mt-3.5 flex flex-wrap items-center gap-3">
            <span className="flex gap-1.5">
                {nominations.map((item) => (
                    <span
                        key={item.id}
                        title={item.title}
                        className={cn(
                            item.tone,
                            "size-2.5 rounded-full transition-colors duration-500",
                            votedIn.has(item.id) ? "bg-tone" : "bg-line",
                        )}
                    />
                ))}
            </span>
            <span className="text-[13px] text-muted">
                {votedIn.size
                    ? `${votedIn.size} / ${nominations.length} yo'nalishda ovoz berdingiz`
                    : `Har ${nominations.length} yo'nalishda bittadan ovoz berasiz`}
            </span>
        </div>
    );
}

/** Yagona peshqadam — bitta kichik karta. */
function LeaderBadge({ option, closed }: { option: PollOption; closed: boolean }) {
    return (
        <div className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl border border-tone-line bg-page/80 p-2 pr-3.5 backdrop-blur sm:flex-none lg:max-w-full">
            <span className="relative shrink-0">
                <Avatar option={option} size={42} className="rounded-xl" />
                <span className="absolute -right-1.5 -top-1.5 grid size-[18px] place-items-center rounded-full bg-tone text-page">
                    <Icon name="trophy" size={10} />
                </span>
            </span>
            <span className="min-w-0">
                <span className="block truncate text-[11.5px] text-muted">
                    {closed ? "G'olib" : "Peshqadam"} ·{" "}
                    <span className="font-medium tabular-nums text-tone-text">
                        <Num value={option.votes ?? 0} /> ovoz
                    </span>
                </span>
                <span className="block truncate text-[14px] font-semibold">{option.name}</span>
            </span>
        </div>
    );
}

/** Nomzodlar ostidagi jadval: har yo'nalish peshqadami — bosilsa o'sha yo'nalish ochiladi. */
export function LeadersPanel({
    poll,
    nominations,
    active,
    min,
    onPick,
}: {
    poll: Poll;
    nominations: PublicNomination[];
    active: number;
    min: number;
    onPick: (id: number) => void;
}) {
    return (
        <section className="container-page pb-12 md:pb-16">
            <h2 className="text-[1.2rem] font-semibold tracking-tight">
                {poll.is_closed ? "G'oliblar" : "Yo'nalishlar peshqadamlari"}
            </h2>
            <ul className="mt-4 grid gap-2.5 md:grid-cols-2 xl:grid-cols-3">
                {nominations.map((item) => {
                    const leader = leaderOf(poll, item.id, min);
                    const on = item.id === active;
                    return (
                        <li key={item.id}>
                            <button
                                type="button"
                                onClick={() => onPick(item.id)}
                                aria-pressed={on}
                                className={cn(
                                    item.tone,
                                    "group flex w-full items-center gap-3 rounded-2xl border p-2.5 text-left transition-all duration-300",
                                    on ? "border-tone-line bg-tone-soft" : "border-line bg-raised hover:border-tone-line",
                                )}
                            >
                                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-tone-soft text-[19px] transition-transform duration-300 group-hover:scale-110">
                                    {nominationEmoji(item)}
                                </span>
                                <span className="min-w-0 flex-1">
                                    <span className="block truncate text-[12.5px] text-muted">{item.title}</span>
                                    <span className="mt-0.5 block truncate text-[14px] font-semibold">
                                        {leader ? (
                                            leader.name
                                        ) : (
                                            <span className="font-normal text-faint">
                                                {item.options_count} nomzod
                                                {poll.is_open && " · ovoz bering"}
                                            </span>
                                        )}
                                    </span>
                                </span>
                                {leader && (
                                    <span className="flex shrink-0 items-center gap-2">
                                        <span className="text-right">
                                            <span className="block text-[14px] font-semibold tabular-nums leading-none">
                                                <Num value={leader.votes ?? 0} />
                                            </span>
                                            <span className="text-[11px] text-faint">ovoz</span>
                                        </span>
                                        <Avatar option={leader} size={38} className="rounded-full ring-2 ring-tone/60" />
                                    </span>
                                )}
                            </button>
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}
