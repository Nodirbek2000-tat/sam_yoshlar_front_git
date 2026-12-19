"use client";

import { ChevronRight, Clapperboard, Clock, FileText, ListChecks, RotateCcw, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";

import { cn } from "@/lib/cn";
import type { LessonDetail } from "@/lib/types";

import { handFont } from "./hand-font";
import styles from "./lesson.module.css";
import { LessonRobot } from "./robot";
import { TranscriptSheet } from "./transcript-sheet";

/**
 * Video dars: o'zimiz yozib, montaj qilib yuklagan video.
 *
 * Brauzerning o'z pleyeri (`<video controls>`) — tez, telefonda ham qulay.
 * Atrofi doska uslubida, robot esa sarlavha yonida bezak: video o'ynayotganda
 * «gapiradi». Video tugasa ustida «Testga o'tish» taklifi chiqadi.
 */
export function LessonVideo({ lesson, src }: { lesson: LessonDetail; src: string }) {
    const videoRef = useRef<HTMLVideoElement>(null);
    const [playing, setPlaying] = useState(false);
    const [ended, setEnded] = useState(false);
    const [failed, setFailed] = useState(false);
    const [sheet, setSheet] = useState(false);

    const hasSteps = lesson.steps.length > 0;
    const hasQuiz = lesson.quiz.length > 0;

    function onEnded() {
        setPlaying(false);
        setEnded(true);
        // To'liq ekranda taklif ko'rinmaydi — oddiy ko'rinishga qaytamiz
        if (document.fullscreenElement) void document.exitFullscreen().catch(() => null);
    }

    function replay() {
        const video = videoRef.current;
        setEnded(false);
        if (!video) return;
        video.currentTime = 0;
        void video.play().catch(() => null);
    }

    function retry() {
        setFailed(false);
        videoRef.current?.load();
    }

    return (
        <section aria-label="Video dars" className="tone-emerald">
            <div
                className={cn(
                    styles.board,
                    "relative overflow-hidden rounded-[1.75rem] border border-black/5 p-2.5 sm:p-4 dark:border-white/10",
                )}
            >
                <div className="flex items-center gap-3 px-1.5 pb-2.5 pt-1 sm:px-2 sm:pb-4">
                    <LessonRobot talking={playing} className="w-11 shrink-0 sm:w-[60px]" />
                    <div className="min-w-0 flex-1">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-tone-soft px-2.5 py-0.5 text-[11.5px] font-medium text-tone-text">
                            <Clapperboard size={12} aria-hidden />
                            Video dars
                        </span>
                        <p
                            className={cn(
                                handFont.className,
                                "mt-0.5 truncate text-[1.35rem] font-bold leading-tight sm:text-[1.75rem]",
                            )}
                        >
                            {lesson.title}
                        </p>
                    </div>
                    <span className="hidden shrink-0 items-center gap-1.5 rounded-full border border-current/10 px-3 py-1 text-[12.5px] opacity-75 sm:inline-flex">
                        <Clock size={13} aria-hidden />~{lesson.minutes} daqiqa
                    </span>
                </div>

                <div className="relative aspect-video overflow-hidden rounded-[1.15rem] bg-black shadow-[0_18px_40px_-22px_rgb(0_0_0/0.6)] sm:rounded-[1.35rem]">
                    <video
                        ref={videoRef}
                        src={src}
                        controls
                        playsInline
                        preload="metadata"
                        className="absolute inset-0 size-full bg-black object-contain"
                        onPlay={() => {
                            setPlaying(true);
                            setEnded(false);
                        }}
                        onPause={() => setPlaying(false)}
                        onEnded={onEnded}
                        onError={() => {
                            setPlaying(false);
                            setFailed(true);
                        }}
                    >
                        Brauzeringiz videoni ko&apos;rsata olmaydi.
                    </video>

                    {failed && (
                        <div className={cn(styles.veil, "absolute inset-0 grid place-items-center p-6 text-center")}>
                            <div>
                                <TriangleAlert size={30} className="mx-auto opacity-70" aria-hidden />
                                <p className="mt-3 text-[15px] font-medium">Videoni yuklab bo&apos;lmadi</p>
                                <p className="mt-1 text-[13px] opacity-70">Internetni tekshirib, qayta urinib ko&apos;ring.</p>
                                <button
                                    type="button"
                                    onClick={retry}
                                    className="mt-4 inline-flex items-center gap-2 rounded-full bg-tone px-5 py-2.5 text-[14px] font-medium text-white transition-opacity hover:opacity-90"
                                >
                                    <RotateCcw size={15} aria-hidden />
                                    Qayta urinish
                                </button>
                            </div>
                        </div>
                    )}

                    {ended && !failed && (
                        <div className={cn(styles.veil, "absolute inset-0 grid place-items-center p-5 text-center")}>
                            <div>
                                <p className={cn(handFont.className, "text-[2.2rem] font-bold leading-none sm:text-[3rem]")}>
                                    Dars tugadi!
                                </p>
                                <p className="mt-2 text-[13.5px] opacity-75 sm:text-[14px]">
                                    {hasQuiz
                                        ? "Endi bilimingizni qisqa testda sinab ko'ring."
                                        : "Zo'r! Keyingi darsga o'tishingiz mumkin."}
                                </p>
                                <div className="mt-4 flex flex-wrap justify-center gap-2.5 sm:mt-5">
                                    {hasQuiz && (
                                        <a
                                            href="#test"
                                            className="inline-flex items-center gap-2 rounded-full bg-tone px-5 py-2.5 text-[14px] font-medium text-white transition-opacity hover:opacity-90"
                                        >
                                            <ListChecks size={16} aria-hidden />
                                            Testga o&apos;tish
                                        </a>
                                    )}
                                    {lesson.next && (
                                        <Link
                                            href={`/darsliklar/${lesson.next.slug}`}
                                            className="inline-flex items-center gap-2 rounded-full bg-invert px-5 py-2.5 text-[14px] font-medium text-on-invert transition-opacity hover:opacity-90"
                                        >
                                            Keyingi dars
                                            <ChevronRight size={16} aria-hidden />
                                        </Link>
                                    )}
                                    <button
                                        type="button"
                                        onClick={replay}
                                        className="inline-flex items-center gap-2 rounded-full border border-current/15 px-5 py-2.5 text-[14px] font-medium transition-colors hover:bg-black/5 dark:hover:bg-white/10"
                                    >
                                        <RotateCcw size={15} aria-hidden />
                                        Qayta ko&apos;rish
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {(hasSteps || hasQuiz) && (
                <div className="mt-4 flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-raised p-3 sm:p-4">
                    <span className="text-[13px] text-muted">
                        {hasQuiz ? "Videodan keyin qisqa test bor." : "Video tugagach, dars matnini ham ko'rib chiqing."}
                    </span>
                    <div className="ml-auto flex items-center gap-1.5">
                        {hasSteps && (
                            <button
                                type="button"
                                onClick={() => setSheet(true)}
                                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line px-3.5 text-[13px] font-medium text-muted transition-colors hover:bg-surface hover:text-text"
                            >
                                <FileText size={15} aria-hidden />
                                Dars matni
                            </button>
                        )}
                        {hasQuiz && (
                            <a
                                href="#test"
                                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-tone-soft px-3.5 text-[13px] font-medium text-tone-text transition-opacity hover:opacity-85"
                            >
                                <ListChecks size={15} aria-hidden />
                                Testga o&apos;tish
                            </a>
                        )}
                    </div>
                </div>
            )}

            {sheet && <TranscriptSheet lesson={lesson} onClose={() => setSheet(false)} />}
        </section>
    );
}

/** Video ham, doska ham hali yo'q — do'stona «tez orada» kartasi. */
export function LessonVideoSoon({ hasQuiz }: { hasQuiz: boolean }) {
    return (
        <div
            className={cn(
                styles.board,
                "tone-emerald relative grid aspect-[4/3] place-items-center overflow-hidden rounded-[1.75rem] border border-black/5 p-6 text-center sm:aspect-video dark:border-white/10",
            )}
        >
            <div>
                <LessonRobot talking={false} className="mx-auto w-20 sm:w-24" />
                <p className={cn(handFont.className, "mt-3 text-[2rem] font-bold leading-none sm:text-[2.5rem]")}>
                    Video tez orada
                </p>
                <p className="mx-auto mt-2 max-w-sm text-[13.5px] opacity-70">
                    Bu dars videosi tayyorlanmoqda.
                    {hasQuiz ? " Hozircha pastdagi testda o'zingizni sinab ko'ring." : " Tez orada shu yerda ko'rasiz."}
                </p>
            </div>
        </div>
    );
}
