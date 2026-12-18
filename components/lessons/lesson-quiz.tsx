"use client";

import { Check, Lightbulb, ListChecks, LogIn, RotateCcw, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { cn } from "@/lib/cn";
import type { LessonQuizQuestion, LessonQuizResult } from "@/lib/types";
import { useSessionUser } from "@/lib/use-session-user";

/** Variant oldidagi harf: A, B, C… */
const letter = (index: number) => String.fromCharCode(65 + index);

/**
 * Dars oxiridagi test. To'g'ri javoblar brauzerga kelmaydi — tekshiruv
 * serverda: yuborilgach har savol yonida to'g'ri/noto'g'ri va izoh chiqadi.
 */
export function LessonQuiz({ slug, questions }: { slug: string; questions: LessonQuizQuestion[] }) {
    const { user, ready } = useSessionUser();
    const [answers, setAnswers] = useState<(number | null)[]>(() => questions.map(() => null));
    const [result, setResult] = useState<LessonQuizResult | null>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [loginNeeded, setLoginNeeded] = useState(false);

    const answered = answers.filter((value) => value !== null).length;
    const guest = (ready && !user) || loginNeeded;
    const loginHref = `/kirish?next=${encodeURIComponent(`/darsliklar/${slug}#test`)}`;

    function pick(question: number, option: number) {
        if (result) return;
        setAnswers((list) => list.map((value, at) => (at === question ? option : value)));
        setError(null);
    }

    async function submit() {
        if (busy || answered < questions.length) return;
        setBusy(true);
        setError(null);
        try {
            const response = await fetch(`/api/proxy/darsliklar/${slug}/test`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ answers }),
            });
            if (response.status === 401) {
                setLoginNeeded(true);
                return;
            }
            const data = (await response.json().catch(() => null)) as
                | (LessonQuizResult & { detail?: string })
                | null;
            if (!response.ok || !data) {
                setError(data?.detail ?? "Testni tekshirib bo'lmadi. Qayta urinib ko'ring.");
                return;
            }
            setResult(data);
        } catch {
            setError("Tarmoqda xatolik. Internetni tekshirib, qayta urinib ko'ring.");
        } finally {
            setBusy(false);
        }
    }

    function retry() {
        setResult(null);
        setAnswers(questions.map(() => null));
        setError(null);
    }

    const results = new Map(result?.results.map((row, at) => [at, row]));

    return (
        <div className="rounded-3xl border border-line bg-raised p-5 sm:p-7">
            <div className="flex items-start gap-3">
                <span className="tone-violet grid size-11 shrink-0 place-items-center rounded-2xl bg-tone-soft text-tone-text">
                    <ListChecks size={20} aria-hidden />
                </span>
                <div>
                    <h2 className="text-[19px] font-semibold tracking-tight">Bilimingizni sinang</h2>
                    <p className="mt-0.5 text-[13.5px] text-muted">
                        {questions.length} ta savol — har biriga bitta javob tanlang.
                    </p>
                </div>
            </div>

            {result && <ScoreCard result={result} onRetry={retry} />}

            <ol className="mt-6 space-y-4">
                {questions.map((question, at) => {
                    const row = results.get(at);
                    return (
                        <li
                            key={question.id}
                            className={cn(
                                "rounded-2xl border p-4 sm:p-5",
                                row
                                    ? row.is_correct
                                        ? "tone-emerald border-tone-line"
                                        : "tone-rose border-tone-line"
                                    : "border-line",
                            )}
                        >
                            <p className="flex gap-2.5 text-[15px] font-medium leading-snug">
                                <span className="shrink-0 text-faint">{at + 1}.</span>
                                <span className="flex-1">{question.text}</span>
                                {row && (
                                    <span className="grid size-6 shrink-0 place-items-center rounded-full bg-tone text-white">
                                        {row.is_correct ? <Check size={14} aria-hidden /> : <X size={14} aria-hidden />}
                                        <span className="sr-only">{row.is_correct ? "To'g'ri" : "Noto'g'ri"}</span>
                                    </span>
                                )}
                            </p>

                            <div role="radiogroup" aria-label={question.text} className="mt-3 grid gap-2">
                                {question.options.map((option, choice) => {
                                    const picked = answers[at] === choice;
                                    const correct = row?.correct === choice;
                                    const wrong = row && row.chosen === choice && !row.is_correct;
                                    return (
                                        <button
                                            key={choice}
                                            type="button"
                                            role="radio"
                                            aria-checked={picked}
                                            disabled={Boolean(result)}
                                            onClick={() => pick(at, choice)}
                                            className={cn(
                                                "flex items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left text-[14px] transition-colors",
                                                correct
                                                    ? "tone-emerald border-tone-line bg-tone-soft text-tone-text"
                                                    : wrong
                                                      ? "tone-rose border-tone-line bg-tone-soft text-tone-text"
                                                      : picked
                                                        ? "tone-violet border-tone bg-tone-soft text-text"
                                                        : "border-line hover:border-faint hover:bg-surface",
                                                result && !correct && !wrong && "opacity-60",
                                            )}
                                        >
                                            <span
                                                className={cn(
                                                    "grid size-7 shrink-0 place-items-center rounded-lg text-[12.5px] font-semibold",
                                                    picked || correct || wrong ? "bg-tone text-white" : "bg-surface text-muted",
                                                )}
                                            >
                                                {correct ? (
                                                    <Check size={14} aria-hidden />
                                                ) : wrong ? (
                                                    <X size={14} aria-hidden />
                                                ) : (
                                                    letter(choice)
                                                )}
                                            </span>
                                            <span className="flex-1">{option}</span>
                                        </button>
                                    );
                                })}
                            </div>

                            {row?.explanation && (
                                <p className="tone-amber mt-3 flex gap-2 rounded-xl bg-tone-soft px-3.5 py-2.5 text-[13.5px] leading-relaxed text-text">
                                    <Lightbulb size={16} className="mt-0.5 shrink-0 text-tone-text" aria-hidden />
                                    {row.explanation}
                                </p>
                            )}
                        </li>
                    );
                })}
            </ol>

            {!result && (
                <div className="mt-6 flex flex-wrap items-center gap-3">
                    {guest ? (
                        <>
                            <Link
                                href={loginHref}
                                className="inline-flex items-center gap-2 rounded-full bg-invert px-6 py-3 text-[14px] font-medium text-on-invert transition-opacity hover:opacity-90"
                            >
                                <LogIn size={16} aria-hidden />
                                Kirib, testni topshirish
                            </Link>
                            <span className="text-[13px] text-muted">
                                Natija shaxsiy hisobingizga yoziladi — buning uchun tizimga kiring.
                            </span>
                        </>
                    ) : (
                        <>
                            <button
                                type="button"
                                onClick={submit}
                                disabled={busy || answered < questions.length}
                                className="inline-flex items-center gap-2 rounded-full bg-invert px-6 py-3 text-[14px] font-medium text-on-invert transition-opacity hover:opacity-90 disabled:opacity-40"
                            >
                                <Check size={16} aria-hidden />
                                {busy ? "Tekshirilmoqda…" : "Javoblarni tekshirish"}
                            </button>
                            <span className="text-[13px] tabular-nums text-muted">
                                {answered} / {questions.length} ta javob tanlandi
                            </span>
                        </>
                    )}
                </div>
            )}

            {error && (
                <p role="alert" className="mt-4 rounded-xl bg-warn-soft px-4 py-2.5 text-[13.5px] text-warn-text">
                    {error}
                </p>
            )}
        </div>
    );
}

function ScoreCard({ result, onRetry }: { result: LessonQuizResult; onRetry: () => void }) {
    const percent = result.total ? Math.round((result.score / result.total) * 100) : 0;
    const tone = percent >= 80 ? "tone-emerald" : percent >= 50 ? "tone-amber" : "tone-rose";
    const radius = 34;
    const length = 2 * Math.PI * radius;
    const message =
        percent >= 80
            ? "A'lo natija! Mavzuni yaxshi tushungansiz."
            : percent >= 50
              ? "Yomon emas! Xato javoblar izohini o'qib chiqing."
              : "Darsni yana bir bor ko'rib chiqing — keyin qayta urinib ko'ring.";

    return (
        <div
            role="status"
            className={cn(tone, "mt-6 flex flex-col items-center gap-5 rounded-2xl bg-tone-soft p-5 sm:flex-row")}
        >
            <div className="relative size-24 shrink-0">
                <svg viewBox="0 0 80 80" className="size-full -rotate-90" aria-hidden="true">
                    <circle cx="40" cy="40" r={radius} fill="none" stroke="var(--tone-line)" strokeWidth="7" />
                    <circle
                        cx="40"
                        cy="40"
                        r={radius}
                        fill="none"
                        stroke="var(--tone)"
                        strokeWidth="7"
                        strokeLinecap="round"
                        strokeDasharray={length}
                        strokeDashoffset={length * (1 - percent / 100)}
                        className="transition-[stroke-dashoffset] duration-1000 ease-out"
                    />
                </svg>
                <span className="absolute inset-0 grid place-items-center text-[20px] font-semibold text-tone-text">
                    {percent}%
                </span>
            </div>
            <div className="flex-1 text-center sm:text-left">
                <p className="text-[17px] font-semibold text-text">
                    {result.score} / {result.total} to&apos;g&apos;ri javob
                </p>
                <p className="mt-1 text-[14px] text-muted">{message}</p>
            </div>
            <button
                type="button"
                onClick={onRetry}
                className="inline-flex items-center gap-2 rounded-full border border-tone-line bg-page px-4 py-2 text-[13.5px] font-medium text-tone-text transition-opacity hover:opacity-85"
            >
                <RotateCcw size={15} aria-hidden />
                Qayta topshirish
            </button>
        </div>
    );
}
