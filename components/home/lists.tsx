import { ArrowRight, ArrowUpRight, Briefcase, MapPin, Newspaper, Plane, Rocket } from "lucide-react";
import Link from "next/link";

import { CategoryTile } from "@/components/category-tile";
import { BusinessCard, StartupCard } from "@/components/directory/cards";
import { MagneticLink } from "@/components/home/interactive";
import { Img } from "@/components/img";
import { dayAndMonth, formatShortDate } from "@/lib/format";
import { IMAGE_SIZES } from "@/lib/image";
import { toneClass } from "@/lib/tone";
import type { Overview } from "@/lib/types";

import { RANK_TONES, type Vars } from "./content";
import { Empty, JoinCard, SectionHead } from "./parts";

/** Bosh sahifaning jonli ma'lumotli qismi: reyting, xabarlar, e'lonlar va hamjamiyat. */

const ROW = "os-card os-card-live group flex items-center gap-4 p-3.5";

export function Rating({ n, ideas }: { n: number; ideas: Overview["top_initiatives"] }) {
    const topVotes = Math.max(1, ...ideas.map((idea) => idea.vote_count));

    return (
        <section id="reyting" className="cv-auto overflow-x-clip">
            <div className="container-page os-block">
                <SectionHead n={n} label="Reyting" title="Eng ko'p ovoz olganlar" href="/tashabbuslar/yoshlar" />

                {/* Qatorlar navbat bilan ikki yondan kiradi */}
                <ol data-fx="zip" className="mt-10 space-y-2.5">
                    {ideas.map((idea, index) => (
                        <li key={idea.id} style={{ "--i": index } as Vars}>
                            <Link
                                href={`/tashabbuslar/${idea.id}`}
                                className={`tone-${RANK_TONES[index] ?? "slate"} os-card os-card-live group relative flex items-center gap-4 overflow-hidden p-4 md:gap-6 md:p-5`}
                            >
                                {/* Ovozlar ulushi — qator ko'ringanda to'ladi */}
                                <span aria-hidden className="lp-bar" style={{ "--w": idea.vote_count / topVotes } as Vars} />
                                <span
                                    className={`grid size-10 shrink-0 place-items-center rounded-xl border text-[14px] font-semibold tabular-nums ${
                                        index < 3 ? "border-tone-line bg-tone-soft text-tone-text" : "border-line text-muted"
                                    }`}
                                >
                                    {index + 1}
                                </span>

                                <span className="min-w-0 flex-1">
                                    <span className="line-clamp-2 block text-[15.5px] font-medium leading-snug">{idea.title}</span>
                                    <span className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-muted">
                                        <span
                                            className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5"
                                            style={{
                                                color: `color-mix(in oklab, ${idea.direction_info.color} 72%, white)`,
                                                background: `color-mix(in oklab, ${idea.direction_info.color} 18%, transparent)`,
                                            }}
                                        >
                                            <span className="size-1.5 rounded-full bg-current" />
                                            {idea.direction_info.name}
                                        </span>
                                        <span>{idea.author_label}</span>
                                    </span>
                                </span>

                                <span className="shrink-0 text-right">
                                    <span className="block text-[18px] font-semibold tabular-nums">{idea.vote_count}</span>
                                    <span className="text-[11.5px] text-muted">ovoz</span>
                                </span>
                                <ArrowUpRight
                                    className="hidden size-4 shrink-0 text-muted transition-all duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-tone-text sm:block"
                                    strokeWidth={2}
                                />
                            </Link>
                        </li>
                    ))}
                </ol>
            </div>
        </section>
    );
}

export function Feed({ n, data }: { n: number; data: Overview | null }) {
    return (
        <section id="yangiliklar" className="cv-auto overflow-x-clip">
            <div className="container-page os-block grid gap-14 lg:grid-cols-2 lg:gap-16">
                <div>
                    <SectionHead n={n} label="Yangiliklar" title="So'nggi xabarlar" href="/yangiliklar" compact />
                    {/* Yangiliklar chapdan, tadbirlar o'ngdan kiradi */}
                    <div data-fx="left" className="mt-8 space-y-2.5">
                        {data?.latest_news?.length ? (
                            data.latest_news.map((item, index) => (
                                <div key={item.id} style={{ "--i": index } as Vars}>
                                    <Link href={`/yangiliklar/${item.slug}`} className={`tone-rose ${ROW}`}>
                                        <span className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-lg border border-tone-line bg-tone-soft text-tone-text">
                                            {item.image ? (
                                                <Img src={item.image} sizes="56px" maxWidth={256} className="size-full object-cover" />
                                            ) : (
                                                <Newspaper className="size-[19px]" strokeWidth={1.8} />
                                            )}
                                        </span>
                                        <span className="min-w-0 flex-1">
                                            <span className="line-clamp-2 block text-[14.5px] font-medium leading-snug">{item.title}</span>
                                            <span className="mt-1.5 block text-[12.5px] text-muted">{formatShortDate(item.published_at)}</span>
                                        </span>
                                    </Link>
                                </div>
                            ))
                        ) : (
                            <Empty text="Hozircha yangilik yo'q." />
                        )}
                    </div>
                </div>

                <div>
                    <SectionHead label="Tadbirlar" title="Yaqin kunlarda" href="/tadbirlar" compact />
                    <div data-fx="right" className="mt-8 space-y-2.5">
                        {data?.upcoming_events?.length ? (
                            data.upcoming_events.map((event, index) => {
                                const { day, month } = dayAndMonth(event.starts_at);
                                return (
                                    <div key={event.id} style={{ "--i": index } as Vars}>
                                        <Link href={`/tadbirlar/${event.slug}`} className={`${toneClass(event.slug)} ${ROW}`}>
                                            <span className="grid size-14 shrink-0 place-content-center rounded-lg border border-tone-line bg-tone-soft text-center leading-none">
                                                <span className="text-[17px] font-semibold tabular-nums text-tone-text">{day}</span>
                                                <span className="mt-1 text-[10px] uppercase tracking-wide text-muted">{month}</span>
                                            </span>
                                            <span className="min-w-0 flex-1">
                                                <span className="line-clamp-2 block text-[14.5px] font-medium leading-snug">{event.title}</span>
                                                <span className="mt-1.5 flex items-center gap-1.5 text-[12.5px] text-muted">
                                                    <MapPin className="size-3" strokeWidth={2} />
                                                    <span className="truncate">{event.location}</span>
                                                </span>
                                            </span>
                                        </Link>
                                    </div>
                                );
                            })
                        ) : (
                            <Empty text="Rejalashtirilgan tadbir yo'q." />
                        )}
                    </div>
                </div>
            </div>
        </section>
    );
}

export function Offers({ n, items }: { n: number; items: Overview["announcements"] | undefined }) {
    return (
        <section id="elonlar" className="cv-auto overflow-x-clip">
            <div className="container-page os-block">
                <SectionHead n={n} label="E'lonlar" title="Grant va imkoniyatlar" href="/elonlar" />
                {/* Chap ustun chapdan, o'ng ustun o'ngdan */}
                <div data-fx="zip" className="mt-10 grid gap-2.5 md:grid-cols-2">
                    {items?.length ? (
                        items.map((item, index) => (
                            <div key={item.id} style={{ "--i": index } as Vars}>
                                <Link href={`/elonlar/${item.slug}`} className={`${toneClass(item.icon)} ${ROW}`}>
                                    {item.image ? (
                                        <Img
                                            src={item.image}
                                            sizes="56px"
                                            maxWidth={256}
                                            className="size-14 shrink-0 rounded-2xl border border-line object-cover"
                                        />
                                    ) : (
                                        <CategoryTile slug={item.icon} size="lg" />
                                    )}
                                    <span className="min-w-0 flex-1">
                                        <span className="line-clamp-2 block text-[14.5px] font-medium leading-snug">{item.title}</span>
                                        <span className="mt-1.5 flex flex-wrap items-center gap-x-3 text-[12.5px]">
                                            <span className="font-medium text-tone-text">{formatShortDate(item.posted_at)}</span>
                                            {item.deadline && !item.is_expired && (
                                                <span className="text-muted">{formatShortDate(item.deadline)} gacha</span>
                                            )}
                                        </span>
                                    </span>
                                </Link>
                            </div>
                        ))
                    ) : (
                        <Empty text="Faol e'lon yo'q." />
                    )}
                </div>
            </div>
        </section>
    );
}

export function Peers({ n, peers }: { n: number; peers: Overview["peers"] | undefined }) {
    return (
        <section id="tengdoshlar" className="cv-auto overflow-x-clip">
            <div className="container-page os-block">
                <SectionHead
                    n={n}
                    label="Chet eldagi tengdoshlar"
                    title="Dunyo universitetlarida o'qiyotgan yoshlarimiz"
                    lead="Ular bilan bog'laning, tajriba so'rang — grant, qabul va hayot haqida birinchi qo'ldan bilib oling."
                    href="/tengdoshlar"
                />

                {peers?.length ? (
                    // Kartalar yelpig'ich bo'lib ochiladi
                    <div
                        data-fx="deck"
                        className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
                        style={{ "--mid": (peers.length - 1) / 2 } as Vars}
                    >
                        {peers.map((peer, index) => (
                            <div key={peer.id} style={{ "--i": index } as Vars}>
                                <PeerTile peer={peer} />
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="mt-10">
                        <Empty text="Hozircha tengdosh qo'shilmagan." />
                    </div>
                )}

                <div data-fx="rise" className="os-card mt-8 flex flex-col items-start gap-4 p-5 sm:flex-row sm:items-center">
                    <span className="tone-blue grid size-12 shrink-0 place-items-center rounded-2xl border border-tone-line bg-tone-soft text-tone-text">
                        <Plane className="size-6" strokeWidth={1.7} />
                    </span>
                    <p className="flex-1 text-[14.5px] leading-relaxed text-muted">
                        <span className="font-semibold text-text">Chet elda o&apos;qiysizmi?</span> Ro&apos;yxatdan
                        o&apos;ting — profilingiz shu yerda chiqadi va yurtdoshlaringiz siz bilan bog&apos;lana oladi.
                    </p>
                    <MagneticLink
                        href="/royxatdan-otish"
                        className="group inline-flex shrink-0 items-center gap-2 rounded-full bg-invert px-5 py-2.5 text-[14px] font-medium text-on-invert"
                    >
                        Qo&apos;shilish
                        <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-1" strokeWidth={2} />
                    </MagneticLink>
                </div>
            </div>
        </section>
    );
}

/** Tengdosh — rasmi katta, davlati rangida, universiteti va kursi bilan. */
function PeerTile({ peer }: { peer: Overview["peers"][number] }) {
    return (
        <Link href={`/tengdoshlar/${peer.id}`} className="tone-cyan os-card os-card-live group flex h-full flex-col overflow-hidden">
            <span className="relative block aspect-[4/3] overflow-hidden" style={{ background: peer.country_color }}>
                {peer.photo ? (
                    <Img
                        src={peer.photo}
                        sizes={IMAGE_SIZES.smallCard}
                        maxWidth={640}
                        className="size-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.06]"
                    />
                ) : (
                    <span className="grid size-full place-items-center text-4xl font-semibold text-white">{peer.initials}</span>
                )}
                <span className="absolute inset-0 bg-[linear-gradient(to_top,rgba(0,0,0,0.62),transparent_55%)]" />
                <span
                    className="absolute left-3 top-3 rounded-md px-2 py-1 text-[11px] font-bold tracking-wide text-white shadow-lg"
                    style={{ background: peer.country_color }}
                >
                    {peer.country_short}
                </span>
                <span className="absolute inset-x-3 bottom-3 flex items-center gap-1.5 truncate text-[12.5px] font-medium text-white">
                    <MapPin className="size-3.5 shrink-0" strokeWidth={2} />
                    {peer.city ? `${peer.city}, ` : ""}
                    {peer.country_name}
                </span>
            </span>

            <span className="flex flex-1 flex-col p-4">
                <span className="truncate text-[15.5px] font-semibold tracking-tight">{peer.full_name}</span>
                {peer.institution && (
                    <span className="mt-1 line-clamp-2 text-[13px] leading-snug text-muted">{peer.institution}</span>
                )}
                <span className="mt-auto flex flex-wrap gap-1.5 pt-3 text-[11.5px]">
                    {peer.course && (
                        <span className="rounded-full bg-surface px-2.5 py-1 font-medium text-text">{peer.course}-kurs</span>
                    )}
                    {peer.field && (
                        <span className="max-w-full truncate rounded-full bg-surface px-2.5 py-1 text-muted">{peer.field}</span>
                    )}
                </span>
            </span>
        </Link>
    );
}

export function Businesses({ n, items }: { n: number; items: Overview["businesses"] | undefined }) {
    return (
        <section id="tadbirkorlar" className="cv-auto overflow-x-clip">
            <div className="container-page os-block">
                <SectionHead n={n} label="Tadbirkorlar" title="Yoshlarning bizneslari" href="/tadbirkorlar" />
                {items?.length ? (
                    <div
                        data-fx="deck"
                        className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3"
                        style={{ "--mid": (items.length - 1) / 2 } as Vars}
                    >
                        {items.map((business, index) => (
                            <div key={business.id} style={{ "--i": index } as Vars}>
                                <BusinessCard business={business} />
                            </div>
                        ))}
                    </div>
                ) : (
                    <JoinCard
                        href="/royxatdan-otish"
                        tone="tone-amber"
                        icon={Briefcase}
                        title="Biznesingizni shu yerda ko'rsating"
                        text="Ro'yxatdan o'ting, biznesingizni rasmlari bilan tanishtiring — tasdiqlangach shu yerda chiqadi."
                    />
                )}
            </div>
        </section>
    );
}

export function Startups({ n, items }: { n: number; items: Overview["startups"] | undefined }) {
    return (
        <section id="startaplar" className="cv-auto overflow-x-clip">
            <div className="container-page os-block">
                <SectionHead n={n} label="Startaplar" title="G'oyadan bozorgacha" href="/startaplar" />
                {items?.length ? (
                    <div
                        data-fx="deck"
                        className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4"
                        style={{ "--mid": (items.length - 1) / 2 } as Vars}
                    >
                        {items.map((startup, index) => (
                            <div key={startup.id} style={{ "--i": index } as Vars}>
                                <StartupCard startup={startup} />
                            </div>
                        ))}
                    </div>
                ) : (
                    <JoinCard
                        href="/royxatdan-otish"
                        tone="tone-orange"
                        icon={Rocket}
                        title="Startapingizni investorlarga ko'rsating"
                        text="Anketa to'ldiring — bosqichi, jamoasi va kerakli investitsiya bilan startaplar ro'yxatiga tushadi."
                    />
                )}
            </div>
        </section>
    );
}
