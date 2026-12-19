import { Clapperboard, Clock, Layers, Volume2 } from "lucide-react";
import Link from "next/link";

import { cn } from "@/lib/cn";
import type { LessonCard as LessonCardData } from "@/lib/types";

import { BoardIcon } from "./board-icons";
import { handFont } from "./hand-font";

/** Bo'lim kartalari navbat bilan shu ohanglarni oladi */
export const MODULE_TONES = ["tone-emerald", "tone-violet", "tone-amber", "tone-blue", "tone-rose", "tone-cyan"] as const;

/** Darslik ro'yxatidagi bitta dars: ikonka, raqam, nom, qisqacha va davomiyligi. */
export function LessonCard({
    lesson,
    number,
    tone,
}: {
    lesson: LessonCardData;
    /** Bo'lim ichidagi tartib raqami */
    number: number;
    tone: string;
}) {
    return (
        <Link
            href={`/darsliklar/${lesson.slug}`}
            className={cn(
                tone,
                "group relative flex h-full flex-col overflow-hidden rounded-3xl border border-line bg-raised p-5 transition-[border-color,transform,box-shadow] duration-300 hover:-translate-y-0.5 hover:border-tone-line hover:shadow-[0_18px_40px_-24px_var(--tone)]",
            )}
        >
            <span
                aria-hidden
                className={cn(
                    handFont.className,
                    "pointer-events-none absolute -right-1 -top-4 text-[5.5rem] font-bold leading-none text-tone opacity-[0.12] transition-opacity group-hover:opacity-20",
                )}
            >
                {number}
            </span>

            <span className="grid size-12 place-items-center rounded-2xl border border-tone-line bg-tone-soft text-tone-text">
                <BoardIcon name={lesson.icon} size={22} />
            </span>

            <h3 className="mt-4 text-[16.5px] font-semibold leading-snug tracking-tight">
                <span className="text-tone-text">{number}.</span> {lesson.title}
            </h3>
            {lesson.summary && (
                <p className="mt-1.5 line-clamp-3 text-[13.5px] leading-relaxed text-muted">{lesson.summary}</p>
            )}

            <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-4 text-[12.5px] text-muted">
                {lesson.has_video && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-tone px-2 py-0.5 font-medium text-white">
                        <Clapperboard size={12} aria-hidden />
                        Video
                    </span>
                )}
                <span className="inline-flex items-center gap-1">
                    <Clock size={13} aria-hidden />~{lesson.minutes} daqiqa
                </span>
                {!lesson.has_video && lesson.steps_count > 0 && (
                    <span className="inline-flex items-center gap-1">
                        <Layers size={13} aria-hidden />
                        {lesson.steps_count} qadam
                    </span>
                )}
                {lesson.has_audio && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-tone-soft px-2 py-0.5 font-medium text-tone-text">
                        <Volume2 size={12} aria-hidden />
                        ovozli
                    </span>
                )}
            </div>
        </Link>
    );
}
