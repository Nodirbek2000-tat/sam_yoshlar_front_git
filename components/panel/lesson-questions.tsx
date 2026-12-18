"use client";

import { Bot, ChevronDown, ListChecks } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { EmptyState, PanelHeader, SearchBox } from "@/components/panel/ui";
import { cn } from "@/lib/cn";
import { foldText, formatNumber, formatShortDate, formatTime } from "@/lib/format";
import type { PanelLessonQuestions } from "@/lib/types";

/**
 * Panel kuzatuvi: o'quvchilar AI'ga bergan savollar (oxirgi 200 ta) va
 * har dars bo'yicha test natijalari — qaysi mavzu qiyin ekanini ko'rsatadi.
 */
export function LessonQuestionsView({ data }: { data: PanelLessonQuestions }) {
    const [query, setQuery] = useState("");
    const [onlyFailed, setOnlyFailed] = useState(false);

    const needle = foldText(query.trim());
    const questions = data.questions.filter(
        (item) =>
            (!onlyFailed || item.status === "failed") &&
            (!needle || foldText(`${item.question} ${item.lesson} ${item.user}`).includes(needle)),
    );
    const failed = data.questions.filter((item) => item.status === "failed").length;

    return (
        <>
            <PanelHeader
                title="Savollar va natijalar"
                description="O'quvchilar AI yordamchiga bergan savollar va har dars bo'yicha test natijalari."
            />

            {/* ------------------------------------------------ Test natijalari */}
            <section className="mt-8">
                <h2 className="flex items-center gap-2 text-[12px] font-medium uppercase tracking-[0.1em] text-faint">
                    <ListChecks size={14} aria-hidden />
                    Test natijalari
                </h2>
                {data.quiz_stats.length ? (
                    <div className="mt-3 overflow-x-auto rounded-2xl border border-line bg-raised">
                        <table className="w-full min-w-[520px] text-left text-[13.5px]">
                            <thead className="border-b border-line text-[12px] text-faint">
                                <tr>
                                    <th className="px-4 py-3 font-medium">Dars</th>
                                    <th className="px-4 py-3 text-right font-medium">Urinishlar</th>
                                    <th className="px-4 py-3 text-right font-medium">Odamlar</th>
                                    <th className="w-48 px-4 py-3 font-medium">O&apos;rtacha natija</th>
                                </tr>
                            </thead>
                            <tbody>
                                {data.quiz_stats.map((row) => {
                                    const tone =
                                        row.avg_percent >= 80 ? "tone-emerald" : row.avg_percent >= 50 ? "tone-amber" : "tone-rose";
                                    return (
                                        <tr key={row.lesson} className="border-b border-line-soft last:border-0">
                                            <td className="px-4 py-3 font-medium">{row.lesson}</td>
                                            <td className="px-4 py-3 text-right tabular-nums">{formatNumber(row.attempts)}</td>
                                            <td className="px-4 py-3 text-right tabular-nums">{formatNumber(row.people)}</td>
                                            <td className={cn(tone, "px-4 py-3")}>
                                                <div className="flex items-center gap-2.5">
                                                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-tone-soft">
                                                        <div
                                                            className="h-full rounded-full bg-tone"
                                                            style={{ width: `${Math.min(100, row.avg_percent)}%` }}
                                                        />
                                                    </div>
                                                    <span className="w-10 text-right font-medium tabular-nums text-tone-text">
                                                        {row.avg_percent}%
                                                    </span>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                ) : (
                    <EmptyState text="Hali hech kim test topshirmagan." />
                )}
            </section>

            {/* ------------------------------------------------ AI savollari */}
            <section className="mt-10">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="flex items-center gap-2 text-[12px] font-medium uppercase tracking-[0.1em] text-faint">
                        <Bot size={14} aria-hidden />
                        AI savollari · {formatNumber(data.questions.length)}
                    </h2>
                    <div className="flex flex-1 flex-wrap items-center justify-end gap-2">
                        {failed > 0 && (
                            <button
                                type="button"
                                onClick={() => setOnlyFailed((value) => !value)}
                                aria-pressed={onlyFailed}
                                className={cn(
                                    "rounded-full border px-3 py-1.5 text-[12.5px] transition-colors",
                                    onlyFailed
                                        ? "tone-rose border-tone-line bg-tone-soft text-tone-text"
                                        : "border-line text-muted hover:text-text",
                                )}
                            >
                                Faqat xatolar ({failed})
                            </button>
                        )}
                        <SearchBox value={query} onChange={setQuery} placeholder="Savol, dars yoki ism…" />
                    </div>
                </div>

                {questions.length ? (
                    <ul className="mt-3 space-y-2.5">
                        {questions.map((item) => (
                            <li key={item.id} className="rounded-2xl border border-line bg-raised p-4">
                                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-faint">
                                    <span className="font-medium text-text">{item.user}</span>
                                    <span>·</span>
                                    <Link
                                        href={`/darsliklar/${item.lesson_slug}`}
                                        target="_blank"
                                        className="truncate text-accent hover:underline"
                                    >
                                        {item.lesson}
                                    </Link>
                                    <span>·</span>
                                    <time dateTime={item.created_at}>
                                        {formatShortDate(item.created_at)}, {formatTime(item.created_at)}
                                    </time>
                                    <span
                                        className={cn(
                                            item.status === "answered" ? "tone-emerald" : "tone-rose",
                                            "ml-auto rounded-full bg-tone-soft px-2.5 py-0.5 text-[11px] font-medium text-tone-text",
                                        )}
                                    >
                                        {item.status === "answered" ? "Javob berildi" : "Xato"}
                                    </span>
                                </div>
                                <p className="mt-2 whitespace-pre-line text-[14px] leading-relaxed">{item.question}</p>
                                {item.answer && (
                                    <details className="group mt-2.5 rounded-xl bg-surface">
                                        <summary className="flex cursor-pointer list-none items-center gap-1.5 px-3.5 py-2 text-[12.5px] font-medium text-muted hover:text-text [&::-webkit-details-marker]:hidden">
                                            <ChevronDown
                                                size={14}
                                                className="transition-transform group-open:rotate-180"
                                                aria-hidden
                                            />
                                            AI javobi
                                        </summary>
                                        <p className="whitespace-pre-line px-3.5 pb-3 text-[13.5px] leading-relaxed text-muted">
                                            {item.answer}
                                        </p>
                                    </details>
                                )}
                            </li>
                        ))}
                    </ul>
                ) : (
                    <EmptyState text={data.questions.length ? "Qidiruv bo'yicha hech narsa topilmadi." : "Hali AI'ga savol berilmagan."} />
                )}
            </section>
        </>
    );
}
