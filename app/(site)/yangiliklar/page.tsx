import type { Metadata } from "next";
import Link from "next/link";

import { Icon } from "@/components/icon";
import { Img } from "@/components/img";
import { PageHero } from "@/components/page-hero";
import { Pager, pageParam } from "@/components/pager";
import { Stagger, StaggerItem } from "@/components/motion-primitives";
import { getNewsList } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { IMAGE_SIZES } from "@/lib/image";
import { toneClass } from "@/lib/tone";
import type { News } from "@/lib/types";

/**
 * Har sahifa o'z manzili bilan: `/yangiliklar?sahifa=2` ham alohida indekslanadi,
 * aks holda Google eski xabarlarga ro'yxat orqali yetib bormaydi.
 */
export async function generateMetadata({ searchParams }: PageProps<"/yangiliklar">): Promise<Metadata> {
    const current = pageParam((await searchParams).sahifa);
    const suffix = current > 1 ? ` — ${current}-sahifa` : "";
    return {
        alternates: { canonical: current > 1 ? `/yangiliklar?sahifa=${current}` : "/yangiliklar" },
        title: { absolute: `Samarqand yoshlari yangiliklari${suffix}` },
        description:
            "Samarqand viloyati yoshlari hayotidan eng so'nggi yangiliklar: tadbirlar, grantlar, tanlovlar, startaplar va yutuqlar. Har kuni yangilanadi.",
    };
}

/** Backend bir sahifada shuncha xabar beradi (`PAGE_SIZE` — config/settings.py) */
const PAGE_SIZE = 12;

/** Xabarlar oddiy ketma-ketlikda turadi — kategoriya bo'yicha ajratilmaydi. */
export default async function NewsPage({ searchParams }: PageProps<"/yangiliklar">) {
    const params = await searchParams;
    const current = pageParam(params.sahifa);

    const page = await getNewsList({ page: current > 1 ? current : undefined }).catch(() => null);
    const items = page?.results ?? [];
    const pages = Math.ceil((page?.count ?? 0) / PAGE_SIZE);

    // Birinchi sahifadagi eng so'nggi xabar katta karta bo'lib chiqadi
    const lead = current === 1 ? items[0] : undefined;
    const rest = current === 1 ? items.slice(1) : items;

    return (
        <>
            <PageHero
                eyebrow="Yangiliklar"
                title={
                    <>
                        Yoshlar <span className="text-accent">hayotidan</span> xabarlar
                    </>
                }
                lead="Tadbirlar, uchrashuvlar, natijalar va yoshlar muvaffaqiyati — bir joyda."
            />

            <section className="container-page py-8 md:py-10">
                {items.length ? (
                    <>
                        {lead && <LeadCard item={lead} />}

                        {rest.length > 0 && (
                            <Stagger className={`${lead ? "mt-5" : ""} grid gap-5 sm:grid-cols-2 lg:grid-cols-3`}>
                                {rest.map((item) => (
                                    <StaggerItem key={item.id}>
                                        <NewsCard item={item} />
                                    </StaggerItem>
                                ))}
                            </Stagger>
                        )}

                        <Pager
                            page={current}
                            pages={pages}
                            href={(next) => (next > 1 ? `/yangiliklar?sahifa=${next}` : "/yangiliklar")}
                        />
                    </>
                ) : (
                    <div className="rounded-2xl border border-dashed border-line py-20 text-center">
                        <span className="tone-rose mx-auto grid size-14 place-items-center rounded-2xl bg-tone-soft">
                            <Icon name="news" size={24} className="text-tone-text" strokeWidth={1.5} />
                        </span>
                        <p className="mt-4 text-[14px] text-muted">
                            Bu bo&apos;lim bo&apos;yicha xabar yo&apos;q.
                        </p>
                    </div>
                )}
            </section>
        </>
    );
}

/** Eng so'nggi xabar — kengaytirilgan karta. */
function LeadCard({ item }: { item: News }) {
    return (
        <Link
            href={`/yangiliklar/${item.slug}`}
            className={`${toneClass(item.category)} group grid overflow-hidden rounded-2xl border border-line bg-raised transition-all duration-300 hover:border-tone-line hover:shadow-[0_20px_50px_-24px_var(--tone)] md:grid-cols-2`}
        >
            <span className="relative block aspect-[16/10] overflow-hidden bg-tone-soft md:aspect-auto md:min-h-64">
                {item.image ? (
                     
                    <Img
                        src={item.image}
                        sizes={IMAGE_SIZES.half}
                        maxWidth={1200}
                        priority
                        className="size-full object-cover transition-transform duration-700 group-hover:scale-105"
                    />
                ) : (
                    <span className="grid size-full place-items-center">
                        <Icon name="news" size={40} className="text-tone-text opacity-50" strokeWidth={1.2} />
                    </span>
                )}
            </span>

            <span className="flex flex-col justify-center p-6 md:p-9">
                <span className="text-[12.5px] text-muted">{formatDate(item.published_at)}</span>

                <span className="mt-4 block text-2xl font-semibold leading-tight tracking-tight md:text-3xl">
                    {item.title}
                </span>

                <span className="mt-3 line-clamp-3 text-[14.5px] leading-relaxed text-muted">
                    {item.excerpt}
                </span>

                <span className="mt-6 inline-flex items-center gap-1.5 text-[13px] font-medium text-tone-text">
                    To&apos;liq o&apos;qish
                    <Icon
                        name="arrowRight"
                        size={14}
                        className="transition-transform duration-300 group-hover:translate-x-1"
                    />
                </span>
            </span>
        </Link>
    );
}

function NewsCard({ item }: { item: News }) {
    return (
        <Link
            href={`/yangiliklar/${item.slug}`}
            className={`${toneClass(item.category)} group flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-raised transition-all duration-300 hover:-translate-y-0.5 hover:border-tone-line hover:shadow-[0_16px_40px_-20px_var(--tone)]`}
        >
            <span className="relative block aspect-[16/9] overflow-hidden bg-tone-soft">
                {item.image ? (
                     
                    <Img
                        src={item.image}
                        sizes={IMAGE_SIZES.card}
                        maxWidth={828}
                        className="size-full object-cover transition-transform duration-700 group-hover:scale-105"
                    />
                ) : (
                    <span className="grid size-full place-items-center">
                        <Icon name="news" size={26} className="text-tone-text opacity-45" strokeWidth={1.3} />
                    </span>
                )}
            </span>

            <span className="flex flex-1 flex-col p-5">
                <span className="text-[12.5px] text-muted">{formatDate(item.published_at)}</span>

                <span className="mt-1.5 line-clamp-2 block text-[15.5px] font-semibold leading-snug">
                    {item.title}
                </span>

                <span className="mt-2 line-clamp-2 flex-1 text-[13.5px] leading-relaxed text-muted">
                    {item.excerpt}
                </span>

                <span className="mt-4 inline-flex items-center gap-1.5 text-[12.5px] font-medium text-tone-text">
                    O&apos;qish
                    <Icon
                        name="arrowRight"
                        size={13}
                        className="transition-transform duration-300 group-hover:translate-x-1"
                    />
                </span>
            </span>
        </Link>
    );
}
