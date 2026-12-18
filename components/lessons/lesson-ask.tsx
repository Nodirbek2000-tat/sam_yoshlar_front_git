"use client";

import { Bot, LogIn, SendHorizontal } from "lucide-react";
import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";

import { RichText } from "@/components/rich-text";
import { cn } from "@/lib/cn";
import type { LessonAnswer } from "@/lib/types";
import { useSessionUser } from "@/lib/use-session-user";

import styles from "./lesson.module.css";

/** Backend bilan bir xil cheklovlar */
const MIN_LENGTH = 3;
const MAX_LENGTH = 1000;

type Turn = { id: number; question: string; answer: string | null; error: string | null };

/** Har javob kodi uchun tushunarli xabar (backend `detail` bo'lsa — o'sha ustun). */
function errorText(status: number, detail: string | undefined) {
    switch (status) {
        case 503:
            return "AI yordamchi hali ulanmagan — tez orada ishga tushadi.";
        case 429:
            return detail ?? "Bugungi savollar soni tugadi — ertaga yana so'rang.";
        case 422:
            return detail ?? "Bu savolga javob bera olmayman — iltimos, dars mavzusiga oid savol bering.";
        case 502:
            return "AI hozir javob bera olmadi — birozdan keyin qayta urinib ko'ring.";
        case 400:
            return detail ?? "Savolni to'liqroq yozing.";
        default:
            return detail ?? "Savolni yuborib bo'lmadi. Qayta urinib ko'ring.";
    }
}

/**
 * «AI'dan so'rang»: dars bo'yicha tushunmagan joyni so'rash.
 * Savol-javoblar faqat shu sahifada (sessiya davomida) ko'rinadi.
 */
export function LessonAsk({ slug, enabled }: { slug: string; enabled: boolean }) {
    const { user, ready } = useSessionUser();
    const [question, setQuestion] = useState("");
    const [turns, setTurns] = useState<Turn[]>([]);
    const [busy, setBusy] = useState(false);
    const [remaining, setRemaining] = useState<number | null>(null);
    const [loginNeeded, setLoginNeeded] = useState(false);
    const sequence = useRef(0);
    const listRef = useRef<HTMLOListElement>(null);

    const guest = (ready && !user) || loginNeeded;
    const loginHref = `/kirish?next=${encodeURIComponent(`/darsliklar/${slug}`)}`;
    const text = question.trim();
    const canSend = enabled && !guest && !busy && text.length >= MIN_LENGTH && remaining !== 0;

    async function ask(event?: FormEvent) {
        event?.preventDefault();
        if (!canSend) return;

        const id = ++sequence.current;
        setTurns((list) => [...list, { id, question: text, answer: null, error: null }]);
        setQuestion("");
        setBusy(true);
        requestAnimationFrame(() => listRef.current?.lastElementChild?.scrollIntoView({ block: "nearest", behavior: "smooth" }));

        const settle = (changes: Partial<Turn>) =>
            setTurns((list) => list.map((turn) => (turn.id === id ? { ...turn, ...changes } : turn)));

        try {
            const response = await fetch(`/api/proxy/darsliklar/${slug}/savol`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ question: text }),
            });
            if (response.status === 401) {
                setLoginNeeded(true);
                setTurns((list) => list.filter((turn) => turn.id !== id));
                setQuestion(text);
                return;
            }
            const data = (await response.json().catch(() => null)) as
                | (LessonAnswer & { detail?: string })
                | null;
            if (!response.ok || !data?.answer) {
                settle({ error: errorText(response.status, data?.detail) });
                if (response.status === 429) setRemaining(0);
                return;
            }
            settle({ answer: data.answer });
            setRemaining(data.remaining);
        } catch {
            settle({ error: "Tarmoqda xatolik. Internetni tekshirib, qayta urinib ko'ring." });
        } finally {
            setBusy(false);
        }
    }

    return (
        <div className="tone-cyan flex flex-col rounded-3xl border border-line bg-raised p-5 sm:p-7">
            <div className="flex items-start gap-3">
                <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-tone-soft text-tone-text">
                    <Bot size={21} aria-hidden />
                </span>
                <div>
                    <h2 className="text-[19px] font-semibold tracking-tight">AI&apos;dan so&apos;rang</h2>
                    <p className="mt-0.5 text-[13.5px] text-muted">
                        Darsda tushunmagan joyingizni yozing — AI shu dars asosida tushuntiradi.
                    </p>
                </div>
            </div>

            {!enabled ? (
                <p className="mt-5 rounded-2xl border border-dashed border-line px-4 py-6 text-center text-[14px] text-muted">
                    AI yordamchi tez orada ulanadi.
                </p>
            ) : (
                <>
                    {turns.length > 0 && (
                        <ol ref={listRef} className="mt-5 max-h-[460px] space-y-4 overflow-y-auto pr-1">
                            {turns.map((turn) => (
                                <li key={turn.id} className="space-y-2">
                                    <p className="ml-auto w-fit max-w-[88%] rounded-2xl rounded-br-md bg-invert px-4 py-2.5 text-[14px] text-on-invert">
                                        {turn.question}
                                    </p>
                                    {turn.answer ? (
                                        <div className="max-w-[94%] rounded-2xl rounded-bl-md bg-tone-soft px-4 py-3 text-[14px] leading-relaxed text-text">
                                            <RichText text={turn.answer} className="[&>*:first-child]:mt-0 [&>*:last-child]:mb-0" />
                                        </div>
                                    ) : turn.error ? (
                                        <p className="max-w-[94%] rounded-2xl rounded-bl-md bg-warn-soft px-4 py-2.5 text-[13.5px] text-warn-text">
                                            {turn.error}
                                        </p>
                                    ) : (
                                        <p
                                            className={cn(
                                                styles.dots,
                                                "inline-flex items-center gap-1 rounded-2xl rounded-bl-md bg-tone-soft px-4 py-3 text-tone-text",
                                            )}
                                            aria-label="AI javob yozmoqda"
                                        >
                                            <span className="size-1.5 rounded-full bg-current" />
                                            <span className="size-1.5 rounded-full bg-current" />
                                            <span className="size-1.5 rounded-full bg-current" />
                                        </p>
                                    )}
                                </li>
                            ))}
                        </ol>
                    )}

                    {guest ? (
                        <div className="mt-5 rounded-2xl bg-surface px-4 py-4 text-center">
                            <p className="text-[13.5px] text-muted">AI&apos;ga savol berish uchun tizimga kiring.</p>
                            <Link
                                href={loginHref}
                                className="mt-3 inline-flex items-center gap-2 rounded-full bg-invert px-5 py-2.5 text-[13.5px] font-medium text-on-invert transition-opacity hover:opacity-90"
                            >
                                <LogIn size={15} aria-hidden />
                                Kirish
                            </Link>
                        </div>
                    ) : (
                        <form onSubmit={ask} className="mt-5">
                            <div className="rounded-2xl border border-line bg-page transition-colors focus-within:border-tone">
                                <textarea
                                    value={question}
                                    onChange={(event) => setQuestion(event.target.value.slice(0, MAX_LENGTH))}
                                    onKeyDown={(event) => {
                                        // Enter — yuborish, Shift+Enter — yangi qator
                                        if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                                            event.preventDefault();
                                            void ask();
                                        }
                                    }}
                                    rows={3}
                                    placeholder="Masalan: mijozni qanday topsam bo'ladi?"
                                    aria-label="Savolingiz"
                                    className="block w-full resize-none bg-transparent px-4 pt-3 text-[14px] outline-none placeholder:text-faint"
                                />
                                <div className="flex items-center justify-between gap-3 px-3 pb-3">
                                    <span className="text-[12px] tabular-nums text-faint">
                                        {remaining !== null
                                            ? remaining > 0
                                                ? `Bugun yana ${remaining} ta savol berishingiz mumkin`
                                                : "Bugungi savollar tugadi"
                                            : `${question.length} / ${MAX_LENGTH}`}
                                    </span>
                                    <button
                                        type="submit"
                                        disabled={!canSend}
                                        className="inline-flex h-9 items-center gap-1.5 rounded-full bg-tone px-4 text-[13px] font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-40"
                                    >
                                        <SendHorizontal size={15} aria-hidden />
                                        {busy ? "Yozmoqda…" : "Yuborish"}
                                    </button>
                                </div>
                            </div>
                        </form>
                    )}
                </>
            )}
        </div>
    );
}
