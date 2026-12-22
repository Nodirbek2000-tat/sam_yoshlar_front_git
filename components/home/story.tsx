import { ArrowDown, ArrowRight } from "lucide-react";
import Link from "next/link";

import { FarLink, MagneticLink } from "@/components/home/interactive";
import { Odometer } from "@/components/home/odometer";
import { CountUp } from "@/components/motion-primitives";
import { Words } from "@/components/words";
import type { Overview } from "@/lib/types";

import { FLYING_WORDS, pad, PRINCIPLES, SECTIONS, STEPS, type Vars } from "./content";
import { Label, SplitChars, Title } from "./parts";

/**
 * Bosh sahifaning «sayohat» qismi: matnlar shu yerda, orqasidagi dunyoni esa
 * `data-osmon-scene` nomiga qarab 3D sahna o'zi tanlaydi (`engine/director.ts`).
 */

type Stats = Overview["stats"];

/** Ochilish: tungi Yer, pastga aylantirilsa kamera Samarqandga tushadi va sonlar chiqadi. */
export function Hero({ stats }: { stats: Stats | undefined }) {
    const numbers = stats
        ? ([
              { value: stats.users ?? 0, label: "Foydalanuvchi", tone: "cyan" },
              { value: stats.initiatives, label: "Tashabbus", tone: "emerald" },
              { value: stats.votes, label: "Berilgan ovoz", tone: "blue" },
              { value: stats.problems, label: "Tashkilot muammosi", tone: "violet" },
              { value: stats.solutions, label: "Taklif etilgan yechim", tone: "amber" },
          ] as const)
        : [];

    return (
        <section id="orbita" data-osmon-scene="orbita">
            <span aria-hidden data-osmon-pin className="os-pin">
                <span>Samarqand</span>
            </span>
            <div data-hero-stage className="os-hero">
                <div data-hero-content className="container-page">
                    <h1 className="os-hero-title">
                        <span data-intro className="block">
                            <SplitChars text="Yoshlar tashabbusi" />
                        </span>{" "}
                        {/* Gradient qator bo'linmaydi — butunligicha niqob ichidan chiqadi */}
                        <span data-intro className="block overflow-hidden pb-[0.12em]">
                            <span data-gradient className="os-gradient block">
                                kuchga aylanadigan joy
                            </span>
                        </span>
                    </h1>

                    <p data-intro="lead" className="os-lead mt-6 max-w-xl text-text!" style={{ "--d": "0.9s" } as Vars}>
                        Muammoni ayting, g&apos;oyani bildiring, ovoz bering. Yoshlarni birlashtiruvchi,
                        qo&apos;llab-quvvatlovchi va rivojlantirishga xizmat qiluvchi yagona maydon.
                    </p>

                    <div data-intro="actions" className="mt-9 flex flex-wrap items-center gap-3">
                        <MagneticLink href="/tashabbuslar" className="os-button os-button-main group">
                            Tashabbuslarni ko&apos;rish
                            <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-1" strokeWidth={2} />
                        </MagneticLink>
                        <MagneticLink href="/royxatdan-otish" className="os-button">
                            Ro&apos;yxatdan o&apos;tish
                        </MagneticLink>
                        <FarLink href="#samarqand" className="os-dive">
                            Bulutlar ostiga tushish
                            <ArrowDown aria-hidden className="size-4" strokeWidth={2} />
                        </FarLink>
                    </div>
                </div>
                <span aria-hidden className="os-cue" />
            </div>

            {numbers.length > 0 && (
                <div className="os-landing">
                    <dl data-fx="cards" className="container-page os-stats">
                        {numbers.map((item) => (
                            <div key={item.label} className={`tone-${item.tone} os-stat`}>
                                <dd className="os-stat-value">
                                    <CountUp value={item.value} />
                                </dd>
                                <dt className="mt-1 text-[12.5px] text-muted">{item.label}</dt>
                            </div>
                        ))}
                    </dl>
                </div>
            )}
        </section>
    );
}

/** Maqsad: avval Yerdan koinotga sakrash, keyin halqali sayyora yonida matn va to'rt tamoyil. */
export function Purpose({ n }: { n: number }) {
    return (
        <section id="maqsad" data-osmon-scene="maqsad" data-osmon-leap="0.35 1.7">
            <div aria-hidden className="os-warp">
                <div className="os-warp-view">
                    {FLYING_WORDS.map((word, index) => (
                        <span key={word} style={{ "--i": index } as Vars}>
                            {word}
                        </span>
                    ))}
                </div>
            </div>

            <div className="container-page os-split os-split-right os-air">
                <div>
                    <Label n={n}>Maqsad</Label>
                    <Title text="Samarqand yoshlari nima?" />

                    {/* O'qilgan sari so'zlar to'ladi */}
                    <p data-fx="fill" className="mt-7 text-[1.2rem] font-medium leading-[1.55] tracking-tight md:text-[1.45rem]">
                        <Words
                            mask={false}
                            text="Samarqand yoshlari — viloyat yoshlarining g'oyasi, ovozi va imkoniyatlari bir joyga jamlangan ochiq maydon. Bu yerda tashabbus bildiriladi, ovoz bilan saralanadi, tashkilotlar muammosiga yechim taklif qilinadi, startap va bizneslar esa o'z hamkorini topadi."
                        />
                    </p>

                    <ol data-fx="cards" className="mt-12 grid gap-4 sm:grid-cols-2">
                        {PRINCIPLES.map((item, index) => (
                            <li key={item.title} className={`tone-${item.tone} os-card p-6`}>
                                <p className="os-card-n">{pad(index + 1)}</p>
                                <h3 className="mt-4 text-[18px] font-semibold tracking-tight">{item.title}</h3>
                                <p className="mt-2 text-[14px] leading-relaxed text-muted">{item.text}</p>
                            </li>
                        ))}
                    </ol>
                </div>
            </div>
        </section>
    );
}

export interface NumberStep {
    readonly label: string;
    readonly value: number;
    readonly unit: string;
    readonly text: string;
    /** Yulduz zarralari yig'iladigan shakl (`engine/shapes.ts`) */
    readonly shape: "kurra" | "gul" | "belgi" | "chiroq";
}

/** Raqamlarda: bo'lim joyida turadi — raqam va yulduzlardan yig'ilgan shakl almashadi. */
export function Numbers({ n, steps }: { n: number; steps: readonly NumberStep[] }) {
    return (
        <section
            id="raqamlar"
            data-osmon-scene="raqam"
            data-osmon-shapes={steps.map((step) => step.shape).join(",")}
            data-scene="pin"
            data-steps={steps.length}
            className="lp-story"
            style={{ "--steps": steps.length } as Vars}
        >
            <div className="lp-story-pin">
                <div className="container-page grid h-full content-center items-center gap-4 lg:grid-cols-2 lg:gap-10">
                    <div className="relative order-2 lg:order-1">
                        <Label n={n}>Raqamlarda</Label>

                        <div className="lp-steps mt-7 lg:mt-9">
                            {steps.map((step, index) => (
                                <article key={step.label} data-step-item className="lp-step" style={{ "--i": index } as Vars}>
                                    <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-accent-text">
                                        {step.label}
                                    </p>
                                    <p className="lp-number mt-2">
                                        <Odometer value={step.value} />
                                    </p>
                                    <p className="mt-3 text-[12.5px] font-semibold uppercase tracking-[0.14em]">{step.unit}</p>
                                    <p className="os-lead mt-4 max-w-md">{step.text}</p>
                                </article>
                            ))}
                        </div>

                        <div aria-hidden className="lp-ticks mt-8">
                            {steps.map((step, index) => (
                                <span key={step.label} style={{ "--i": index } as Vars} />
                            ))}
                        </div>
                    </div>
                    {/* 3D shakl uchun joy (telefonda — matn tepasida) */}
                    <div aria-hidden className="lp-story-art order-1 lg:order-2" />
                </div>
            </div>
        </section>
    );
}

/** Yo'l: to'rt qadam — changdan yulduz tug'iladi. */
export function Journey({ n }: { n: number }) {
    return (
        <section id="yol" data-osmon-scene="yol" data-scene="spy">
            <div className="container-page os-split os-air">
                <div>
                    <Label n={n}>Yo&apos;l</Label>
                    <Title text="Qanday ishlaydi" />
                    <p data-fx="rise" className="os-lead mt-5 max-w-sm">
                        Ro&apos;yxatdan o&apos;tishdan natijagacha — to&apos;rt qadam.
                    </p>

                    <ol className="os-steps">
                        {STEPS.map((step, index) => (
                            <li key={step.title} data-spy-item className={`tone-${step.tone} os-step`}>
                                <span aria-hidden className="os-step-dot" />
                                <p className="os-step-n">{pad(index + 1)}</p>
                                <p className="os-badge mt-3">{step.badge}</p>
                                <h3 className="mt-4 text-[1.7rem] font-semibold tracking-tight sm:text-[2.2rem]">{step.title}</h3>
                                <p className="os-lead mt-3 max-w-md">{step.text}</p>
                            </li>
                        ))}
                    </ol>
                </div>
            </div>
        </section>
    );
}

/** Bo'limlar: sakkiz qo'lli galaktika oldidan kartalar yonga yuradi. */
export function Sections({ n }: { n: number }) {
    return (
        <section
            id="bolimlar"
            data-osmon-scene="bolim"
            data-scene="pin"
            data-count={SECTIONS.length}
            className="lp-rail"
            style={{ "--count": SECTIONS.length } as Vars}
        >
            <div className="lp-rail-pin">
                <div className="container-page">
                    <Label n={n}>Bo&apos;limlar</Label>
                    <Title text="Platformada nima bor" />
                    <p className="os-lead mt-4 max-w-md">
                        Sakkizta bo&apos;lim — hammasi ochiq. Ko&apos;rish uchun ro&apos;yxatdan o&apos;tish shart emas.
                    </p>
                    {/* Qaysi karta o'rtada — raqam shunga qarab almashadi */}
                    <p aria-hidden className="lp-rail-count mt-4 hidden lg:flex">
                        <span className="lp-rail-count-cur">
                            {SECTIONS.map((item, index) => (
                                <span key={item.href} style={{ "--i": index } as Vars}>
                                    {pad(index + 1)}
                                </span>
                            ))}
                        </span>
                        <span className="lp-rail-count-all">/ {pad(SECTIONS.length)}</span>
                    </p>
                    <div aria-hidden className="lp-rail-line mt-4">
                        <span />
                    </div>
                </div>

                <div className="lp-rail-view relative mt-7">
                    <ul className="lp-rail-track">
                        {SECTIONS.map((item, index) => (
                            <li key={item.href} style={{ "--i": index } as Vars}>
                                <Link href={item.href} className={`lp-rail-card os-card os-card-live group tone-${item.tone}`}>
                                    <span className="flex items-start justify-between">
                                        <span className="os-card-n">{pad(index + 1)}</span>
                                        <span className="grid size-11 place-items-center rounded-xl border border-tone-line bg-tone-soft transition-transform duration-500 group-hover:-rotate-6 group-hover:scale-110">
                                            <item.icon className="size-5 text-tone-text" strokeWidth={1.6} />
                                        </span>
                                    </span>
                                    <span className="mt-auto block pt-8">
                                        <span className="block text-[20px] font-semibold tracking-tight">{item.title}</span>
                                        <span className="mt-2 block text-[14px] leading-relaxed text-muted">{item.description}</span>
                                        <span className="mt-5 inline-flex items-center gap-1.5 text-[13px] font-medium text-tone-text">
                                            Ochish
                                            <ArrowRight className="size-3.5 transition-transform duration-300 group-hover:translate-x-1" strokeWidth={2} />
                                        </span>
                                    </span>
                                </Link>
                            </li>
                        ))}
                    </ul>
                </div>
            </div>
        </section>
    );
}

/** Chaqiriq: Samarqandga qaytamiz — tong otadi. */
export function Call() {
    return (
        <section id="chaqiriq" data-osmon-scene="chaqiriq" data-osmon-leap="0.9 1.3" className="os-call">
            <div className="container-page os-call-view">
                <div className="mx-auto max-w-4xl text-center">
                    <h2 data-fx="heading" className="os-hero-title">
                        <Words text="Ovoz berish uchun qo'shiling" chars />
                    </h2>
                    <p data-fx="rise" className="os-lead mx-auto mt-6 max-w-xl text-text!">
                        Sahifalarni ko&apos;rish hamma uchun ochiq. Ovoz berish va taklif yozish uchun Telegram bot orqali bir
                        daqiqada ro&apos;yxatdan o&apos;ting.
                    </p>
                    <div data-fx="rise" className="mt-9">
                        <MagneticLink href="/royxatdan-otish" className="os-button os-button-main group">
                            Ro&apos;yxatdan o&apos;tish
                            <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-1" strokeWidth={2} />
                        </MagneticLink>
                    </div>
                </div>
            </div>
        </section>
    );
}
