import { Clapperboard, GraduationCap, ListChecks, Smartphone } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { Stagger, StaggerItem } from "@/components/motion-primitives";
import { PageHero } from "@/components/page-hero";
import { BoardIcon } from "@/components/lessons/board-icons";
import { LessonCard, MODULE_TONES } from "@/components/lessons/lesson-card";
import { JsonLd } from "@/components/seo/json-ld";
import { getLessons } from "@/lib/api";
import { cn } from "@/lib/cn";
import { breadcrumbSchema } from "@/lib/seo";

export const revalidate = 300;

export const metadata: Metadata = {
    alternates: { canonical: "/darsliklar" },
    title: { absolute: "Startap darsliklari — bepul video darslar | Samarqand yoshlari" },
    description:
        "G'oyani tekshirish, mijoz topish, sotuv, moliya va investorga taqdimot: qisqa video darslar va test. Yosh tadbirkorlar uchun bepul.",
    openGraph: {
        title: "Startap darsliklari — bepul video darslar",
        description:
            "Qisqa video darslar: g'oyadan birinchi sotuvgacha. Har dars oxirida bilimingizni tekshiradigan test.",
        url: "/darsliklar",
        type: "website",
        locale: "uz_UZ",
        siteName: "Samarqand yoshlari",
    },
};

const FEATURES = [
    { icon: Clapperboard, tone: "tone-emerald", title: "Video dars", text: "Har mavzu qisqa videoda sodda tilda, misollar bilan tushuntiriladi." },
    { icon: ListChecks, tone: "tone-violet", title: "Qisqa test", text: "Dars oxirida bilimingizni darhol tekshiring." },
    { icon: Smartphone, tone: "tone-cyan", title: "Istalgan joyda", text: "Telefon yoki kompyuterdan, o'zingizga qulay vaqtda ko'ring." },
];

export default async function LessonsPage() {
    const data = await getLessons().catch(() => null);
    const modules = data?.modules ?? [];
    const total = data?.total ?? 0;

    return (
        <>
            <JsonLd data={breadcrumbSchema([{ name: "Startap darsliklari", path: "/darsliklar" }])} />

            <PageHero
                eyebrow="Startap darsliklari"
                title={
                    <>
                        G&apos;oyadan startapgacha — <span className="text-accent">qadamma-qadam</span>
                    </>
                }
                lead="Qisqa video darslar: har mavzu sodda tilda, misollar bilan tushuntiriladi, oxirida esa bilimingizni tekshiradigan test bor."
                action={
                    total > 0 ? (
                        <div className="flex flex-wrap gap-2 text-[13px]">
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-page/70 px-3.5 py-1.5 backdrop-blur">
                                <GraduationCap size={15} className="text-accent" aria-hidden />
                                <b className="font-semibold">{total}</b> ta dars
                            </span>
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-page/70 px-3.5 py-1.5 backdrop-blur">
                                <b className="font-semibold">{modules.length}</b> ta bo&apos;lim
                            </span>
                        </div>
                    ) : undefined
                }
            />

            <section className="container-page py-8 md:py-10">
                <ul className="grid gap-3 sm:grid-cols-3">
                    {FEATURES.map((item) => (
                        <li key={item.title} className={cn(item.tone, "flex items-start gap-3 rounded-2xl border border-line bg-raised p-4")}>
                            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-tone-soft text-tone-text">
                                <item.icon size={19} aria-hidden />
                            </span>
                            <span>
                                <span className="block text-[14.5px] font-semibold">{item.title}</span>
                                <span className="mt-0.5 block text-[13px] leading-relaxed text-muted">{item.text}</span>
                            </span>
                        </li>
                    ))}
                </ul>

                {modules.length ? (
                    <div className="mt-12 space-y-14">
                        {modules.map((module, moduleIndex) => {
                            const tone = MODULE_TONES[moduleIndex % MODULE_TONES.length];
                            return (
                                <section key={module.id} aria-labelledby={`bolim-${module.slug}`}>
                                    <div className={cn(tone, "flex items-start gap-3.5")}>
                                        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-tone text-white shadow-[0_10px_24px_-12px_var(--tone)]">
                                            <BoardIcon name={module.icon} size={22} />
                                        </span>
                                        <div className="min-w-0">
                                            <p className="text-[11.5px] font-medium uppercase tracking-[0.12em] text-tone-text">
                                                {moduleIndex + 1}-bo&apos;lim · {module.lessons.length} ta dars
                                            </p>
                                            <h2
                                                id={`bolim-${module.slug}`}
                                                className="mt-0.5 text-[1.45rem] font-semibold tracking-tight sm:text-[1.7rem]"
                                            >
                                                {module.title}
                                            </h2>
                                            {module.description && (
                                                <p className="mt-1 max-w-2xl text-[14px] text-muted">{module.description}</p>
                                            )}
                                        </div>
                                    </div>

                                    <Stagger className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                                        {module.lessons.map((lesson, lessonIndex) => (
                                            <StaggerItem key={lesson.id}>
                                                <LessonCard lesson={lesson} number={lessonIndex + 1} tone={tone} />
                                            </StaggerItem>
                                        ))}
                                    </Stagger>
                                </section>
                            );
                        })}
                    </div>
                ) : (
                    <div className="mt-10 rounded-3xl border border-dashed border-line py-20 text-center">
                        <span className="tone-emerald mx-auto grid size-14 place-items-center rounded-2xl bg-tone-soft text-tone-text">
                            <GraduationCap size={24} strokeWidth={1.6} aria-hidden />
                        </span>
                        <p className="mt-4 text-[15px] font-medium">Darslar tayyorlanmoqda</p>
                        <p className="mt-1 text-[14px] text-muted">Birinchi darslar tez orada shu yerda chiqadi.</p>
                        <Link
                            href="/startaplar"
                            className="mt-4 inline-block text-[13px] font-medium text-accent hover:underline"
                        >
                            Startaplar bo&apos;limiga o&apos;tish
                        </Link>
                    </div>
                )}
            </section>
        </>
    );
}
