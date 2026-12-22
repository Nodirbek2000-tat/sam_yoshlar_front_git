"use client";

import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { formatNumber } from "@/lib/format";
import type { Direction } from "@/lib/types";

import { pad, type Vars } from "./content";
import { setDirection } from "./osmon/bus";
import { Label, Title } from "./parts";

/**
 * Yo'nalishlar: har biri — alohida sayyora.
 *
 * Ro'yxatda ekran o'rtasiga kelgan (yoki kursor ustiga olib borilgan)
 * yo'nalish yonadi va orqadagi 3D sahnaga o'sha sayyora uchib keladi.
 */
export function DirectionList({ n, directions }: { n: number; directions: readonly Direction[] }) {
    const [active, setActive] = useState(0);
    const list = useRef<HTMLOListElement>(null);

    useEffect(() => {
        setDirection(active);
        return () => setDirection(-1);
    }, [active]);

    useEffect(() => {
        if (!list.current) return;
        // Ekran o'rtasidan o'tayotgan bitta qator
        const observer = new IntersectionObserver(
            (entries) => {
                const entry = entries.find((item) => item.isIntersecting);
                if (entry) setActive(Number((entry.target as HTMLElement).dataset.index));
            },
            { rootMargin: "-48% 0px -51% 0px" },
        );
        for (const item of list.current.children) observer.observe(item);
        return () => observer.disconnect();
    }, [directions.length]);

    const current = directions[active];

    return (
        <section id="yonalishlar" data-osmon-scene="yonalish">
            <div className="container-page os-air os-worlds grid gap-10 lg:grid-cols-[6fr_7fr] lg:gap-14">
                <div className="os-world os-sheet lg:sticky lg:self-start">
                    <div>
                        <Label n={n}>Yo&apos;nalishlar</Label>
                        <Title text={`${directions.length} yo'nalish, bitta maydon`} />
                        <p data-fx="rise" className="os-lead mt-5 max-w-md">
                            Har bir yo&apos;nalish — alohida ekotizim: tashabbus va ovozlar bilan birga o&apos;sadi.
                            O&apos;zingizga yaqinini tanlang.
                        </p>
                    </div>

                    {/* Orqada turgan sayyoraning «pasporti» */}
                    <div key={active} aria-hidden className="os-card os-passport" style={{ "--dir": current.color } as Vars}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={`/yonalish/sm/${current.id}.webp`} alt="" width={56} height={56} loading="lazy" className="size-14" />
                        <div className="min-w-0 flex-1">
                            <p className="truncate text-[15.5px] font-semibold tracking-tight">{current.name}</p>
                            <p className="mt-1 flex gap-4 text-[12.5px] text-muted">
                                <span>
                                    <b className="font-semibold tabular-nums text-text">{formatNumber(current.ideas)}</b> tashabbus
                                </span>
                                <span>
                                    <b className="font-semibold tabular-nums text-text">{formatNumber(current.votes)}</b> ovoz
                                </span>
                            </p>
                        </div>
                        <span className="os-passport-n">
                            {pad(active + 1)}
                            <span>/{pad(directions.length)}</span>
                        </span>
                    </div>
                </div>

                <ol ref={list} className="os-dirs">
                    {directions.map((direction, index) => (
                        <li
                            key={direction.id}
                            data-index={index}
                            data-active={index === active ? "" : undefined}
                            style={{ "--dir": direction.color } as Vars}
                        >
                            <Link
                                href={`/tashabbuslar/yoshlar?yonalish=${direction.id}`}
                                className="os-dir group"
                                onPointerEnter={(event) => event.pointerType === "mouse" && setActive(index)}
                                onFocus={() => setActive(index)}
                            >
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                    src={`/yonalish/sm/${direction.id}.webp`}
                                    alt=""
                                    width={56}
                                    height={56}
                                    loading="lazy"
                                    className="os-dir-img"
                                />
                                <span className="min-w-0 flex-1">
                                    <span className="os-dir-name">{direction.name}</span>
                                    {direction.tagline && <span className="os-dir-text">{direction.tagline}</span>}
                                </span>
                                <ArrowUpRight className="os-dir-arrow size-5 shrink-0" strokeWidth={1.8} />
                            </Link>
                        </li>
                    ))}
                </ol>
            </div>
        </section>
    );
}
