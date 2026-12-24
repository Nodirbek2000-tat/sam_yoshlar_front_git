import { Clapperboard, ChevronLeft, ChevronRight, Clock, Layers, Volume2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { preload } from "react-dom";

import { HAND_FONT_FILE } from "@/components/lessons/hand-font";
import { LessonAsk } from "@/components/lessons/lesson-ask";
import { LessonPlayer } from "@/components/lessons/lesson-player";
import { LessonQuiz } from "@/components/lessons/lesson-quiz";
import { LessonVideo, LessonVideoSoon } from "@/components/lessons/lesson-video";
import { JsonLd } from "@/components/seo/json-ld";
import { ApiError, getLesson } from "@/lib/api";
import { cn } from "@/lib/cn";
import { breadcrumbSchema, lessonSchema, shareMetadata } from "@/lib/seo";
import type { LessonLink } from "@/lib/types";

/** Dars keshdan beriladi; test va AI savollari brauzerdan proksi orqali ketadi. */
export const revalidate = 300;

export async function generateStaticParams() {
    return [];
}

export async function generateMetadata({ params }: PageProps<"/darsliklar/[slug]">): Promise<Metadata> {
    try {
        const lesson = await getLesson((await params).slug);
        return shareMetadata({
            title: `${lesson.title} — startap darsi`,
            description:
                lesson.summary ||
                (lesson.has_video
                    ? `«${lesson.module.title}» bo'limidan ~${lesson.minutes} daqiqalik video dars va qisqa test.`
                    : `«${lesson.module.title}» bo'limidan ${lesson.steps_count} qadamli qisqa dars va test.`),
            path: `/darsliklar/${lesson.slug}`,
        });
    } catch {
        return { title: "Startap darsi" };
    }
}

export default async function LessonPage({ params }: PageProps<"/darsliklar/[slug]">) {
    preload(HAND_FONT_FILE, { as: "font", type: "font/woff2", crossOrigin: "anonymous" });

    const { slug } = await params;

    let lesson;
    try {
        lesson = await getLesson(slug);
    } catch (error) {
        // Faqat haqiqatan yo'q bo'lsa 404 — server bir lahza xato bersa «topilmadi» keshga tushmasin
        if (error instanceof ApiError && error.status === 404) notFound();
        throw error;
    }

    const hasQuiz = lesson.quiz.length > 0;
    // AI yordamchi serverda ulanmagan bo'lsa — umuman ko'rsatilmaydi
    const showAsk = lesson.ai_enabled;

    return (
        <>
            <JsonLd
                data={breadcrumbSchema([
                    { name: "Startap darsliklari", path: "/darsliklar" },
                    { name: lesson.title, path: `/darsliklar/${lesson.slug}` },
                ])}
            />
            <JsonLd data={lessonSchema(lesson)} />

            {/* ------------------------------------------------ Sarlavha */}
            <section className="tone-emerald relative overflow-hidden border-b border-line">
                <div className="aurora" />
                <div className="container-page relative py-8 md:py-10">
                    <nav aria-label="Sahifa yo'li" className="flex flex-wrap items-center gap-2 text-[12.5px] text-faint">
                        <Link href="/darsliklar" className="hover:text-text">
                            Startap darsliklari
                        </Link>
                        <span>/</span>
                        <span className="text-muted">{lesson.module.title}</span>
                    </nav>

                    <h1 className="mt-4 max-w-3xl text-[1.9rem] font-semibold leading-[1.1] tracking-tight sm:text-[2.5rem]">
                        {lesson.title}
                    </h1>
                    {lesson.summary && (
                        <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-muted">{lesson.summary}</p>
                    )}

                    <p className="mt-5 flex flex-wrap items-center gap-2 text-[12.5px] text-muted">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-page/70 px-3 py-1">
                            <Clock size={13} aria-hidden />~{lesson.minutes} daqiqa
                        </span>
                        {lesson.has_video && (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-tone-soft px-3 py-1 font-medium text-tone-text">
                                <Clapperboard size={13} aria-hidden />
                                Video
                            </span>
                        )}
                        {!lesson.has_video && lesson.steps_count > 0 && (
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-page/70 px-3 py-1">
                                <Layers size={13} aria-hidden />
                                {lesson.steps_count} qadam
                            </span>
                        )}
                        {lesson.has_audio && (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-tone-soft px-3 py-1 font-medium text-tone-text">
                                <Volume2 size={13} aria-hidden />
                                ovozli
                            </span>
                        )}
                        {hasQuiz && (
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-page/70 px-3 py-1">
                                {lesson.quiz.length} ta test savoli
                            </span>
                        )}
                    </p>
                </div>
            </section>

            {/* ------------------------------------------------ Pleyer */}
            <section className="container-page py-6 md:py-8">
                <div className="mx-auto max-w-5xl">
                    {lesson.video ? (
                        <LessonVideo lesson={lesson} src={lesson.video} />
                    ) : lesson.steps.length ? (
                        <LessonPlayer lesson={lesson} />
                    ) : (
                        <LessonVideoSoon hasQuiz={hasQuiz} />
                    )}
                </div>
            </section>

            {/* ------------------------------------------------ Test va AI */}
            {(hasQuiz || showAsk) && (
                <section className="container-page pb-10">
                    <div
                        className={cn(
                            "mx-auto grid items-start gap-5",
                            hasQuiz && showAsk ? "max-w-5xl lg:grid-cols-[1.35fr_1fr]" : hasQuiz ? "max-w-3xl" : "max-w-5xl",
                        )}
                    >
                        {hasQuiz && (
                            <div id="test" className="scroll-mt-24">
                                <LessonQuiz slug={lesson.slug} questions={lesson.quiz} />
                            </div>
                        )}
                        {showAsk && (
                            <div className="lg:sticky lg:top-24">
                                <LessonAsk slug={lesson.slug} />
                            </div>
                        )}
                    </div>
                </section>
            )}

            {/* ------------------------------------------------ Qo'shni darslar */}
            {(lesson.prev || lesson.next) && (
                <nav aria-label="Boshqa darslar" className="container-page pb-14">
                    <div className="mx-auto grid max-w-5xl gap-3 sm:grid-cols-2">
                        {lesson.prev ? <NeighbourLink lesson={lesson.prev} direction="prev" /> : <span />}
                        {lesson.next && <NeighbourLink lesson={lesson.next} direction="next" />}
                    </div>
                </nav>
            )}
        </>
    );
}

function NeighbourLink({ lesson, direction }: { lesson: LessonLink; direction: "prev" | "next" }) {
    const next = direction === "next";
    return (
        <Link
            href={`/darsliklar/${lesson.slug}`}
            className={cn(
                "group flex items-center gap-3 rounded-2xl border border-line bg-raised p-4 transition-colors hover:border-accent/40",
                next && "sm:flex-row-reverse sm:text-right",
            )}
        >
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-surface text-muted transition-colors group-hover:text-accent">
                {next ? <ChevronRight size={18} aria-hidden /> : <ChevronLeft size={18} aria-hidden />}
            </span>
            <span className="min-w-0">
                <span className="block text-[12px] text-faint">{next ? "Keyingi dars" : "Oldingi dars"}</span>
                <span className="block truncate text-[14.5px] font-medium">{lesson.title}</span>
            </span>
        </Link>
    );
}
