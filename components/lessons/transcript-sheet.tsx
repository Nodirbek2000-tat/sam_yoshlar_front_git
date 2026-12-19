"use client";

import { FileText, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";

import { cn } from "@/lib/cn";
import type { LessonDetail } from "@/lib/types";

import styles from "./lesson.module.css";

/**
 * «Dars matni»: butun dars yozuvi o'ng tomondan ochiladi.
 *
 * Doska pleyerida joriy qadam ajratiladi va bosilsa o'sha qadamga o'tadi
 * (`onPick`). Video darsda esa oddiy konspekt — bosiladigan joy yo'q.
 */
export function TranscriptSheet({
    lesson,
    current = -1,
    onClose,
    onPick,
}: {
    lesson: LessonDetail;
    /** Ajratiladigan qadam; `-1` — hech biri */
    current?: number;
    onClose: () => void;
    onPick?: (index: number) => void;
}) {
    const listRef = useRef<HTMLOListElement>(null);

    useEffect(() => {
        // Joriy qadam ro'yxat o'rtasida — faqat ro'yxat suriladi, sahifa joyida qoladi
        const list = listRef.current;
        const item = current >= 0 ? (list?.children[current] as HTMLElement | undefined) : undefined;
        if (list && item) list.scrollTop = item.offsetTop - list.clientHeight / 2 + item.clientHeight / 2;
        const previous = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        const onKey = (event: KeyboardEvent) => {
            if (event.key === "Escape") onClose();
        };
        window.addEventListener("keydown", onKey);
        return () => {
            document.body.style.overflow = previous;
            window.removeEventListener("keydown", onKey);
        };
        // Faqat ochilganda bir marta
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    return createPortal(
        <div className="fixed inset-0 z-[90]" role="dialog" aria-modal="true" aria-label="Dars matni">
            <button
                type="button"
                aria-label="Yopish"
                onClick={onClose}
                className={cn(styles.fade, "absolute inset-0 cursor-default bg-black/45 backdrop-blur-[2px]")}
            />
            <aside
                className={cn(
                    styles.sheet,
                    "tone-emerald absolute inset-y-0 right-0 flex w-full max-w-md flex-col border-l border-line bg-page shadow-2xl",
                )}
            >
                <header className="flex items-center gap-3 border-b border-line px-5 py-4">
                    <FileText size={18} className="text-tone-text" aria-hidden />
                    <div className="min-w-0 flex-1">
                        <h2 className="text-[15px] font-semibold">Dars matni</h2>
                        <p className="truncate text-[12.5px] text-muted">{lesson.title}</p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        autoFocus
                        aria-label="Yopish"
                        className="grid size-9 place-items-center rounded-full text-muted hover:bg-surface hover:text-text"
                    >
                        <X size={18} aria-hidden />
                    </button>
                </header>

                <ol ref={listRef} className="relative flex-1 space-y-2 overflow-y-auto p-4">
                    {lesson.steps.map((item, at) => {
                        const isCurrent = at === current;
                        const body = (
                            <>
                                <span className="flex items-center gap-2 text-[12px] font-medium text-faint">
                                    <span
                                        className={cn(
                                            "grid size-5 place-items-center rounded-full text-[11px]",
                                            isCurrent ? "bg-tone text-white" : "bg-surface text-muted",
                                        )}
                                    >
                                        {at + 1}
                                    </span>
                                    {item.board.heading || `${at + 1}-qadam`}
                                </span>
                                <span
                                    className={cn(
                                        "mt-1.5 block text-[14px] leading-relaxed",
                                        isCurrent || !onPick ? "text-text" : "text-muted",
                                    )}
                                >
                                    {item.narration}
                                </span>
                            </>
                        );
                        const box = cn(
                            "block w-full rounded-xl border px-4 py-3 text-left transition-colors",
                            isCurrent ? "border-tone-line bg-tone-soft" : "border-transparent",
                        );
                        return (
                            <li key={item.id}>
                                {onPick ? (
                                    <button
                                        type="button"
                                        onClick={() => onPick(at)}
                                        className={cn(box, !isCurrent && "hover:bg-surface")}
                                    >
                                        {body}
                                    </button>
                                ) : (
                                    <div className={box}>{body}</div>
                                )}
                            </li>
                        );
                    })}
                </ol>
            </aside>
        </div>,
        document.body,
    );
}
