"use client";

import { Clapperboard, ExternalLink, Mic, Pencil, Trash2, WandSparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";

import { Icon } from "@/components/icon";
import { BoardIcon } from "@/components/lessons/board-icons";
import { LessonForm } from "@/components/panel/lesson-form";
import { EmptyState, Field, Flash, INPUT, PanelHeader, refreshPublic } from "@/components/panel/ui";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";
import type { PanelLesson, PanelLessonData } from "@/lib/types";

/**
 * Panel: startap darsliklari.
 *
 * Darslar bo'limlar bo'yicha; har birida holati (saytda/qoralama, video bor-yo'q),
 * test natijalari soni. Asosiy yo'l — o'zimiz montaj qilgan videoni yuklash.
 * «AI agent» (Claude) va «Ovozlashtirish» (ElevenLabs) faqat serverda kalit
 * bo'lsa ko'rinadi — aks holda umuman chizilmaydi.
 */

/** Agent kutadigan eng qisqa matn (backend bilan bir xil) */
const AGENT_MIN_TEXT = 100;

/** Uzoq so'rov paytida o'tgan soniyalar (AI agent, ovozlashtirish). */
function useStopwatch() {
    const [startedAt, setStartedAt] = useState<number | null>(null);
    const [now, setNow] = useState(0);

    useEffect(() => {
        if (startedAt === null) return;
        const timer = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(timer);
    }, [startedAt]);

    return {
        seconds: startedAt === null ? 0 : Math.max(0, Math.round((now - startedAt) / 1000)),
        start() {
            const time = Date.now();
            setStartedAt(time);
            setNow(time);
        },
        stop() {
            setStartedAt(null);
        },
    };
}

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

export function LessonsPanel({ data }: { data: PanelLessonData }) {
    const router = useRouter();
    const [editing, setEditing] = useState<PanelLesson | "new" | null>(null);
    const [busyId, setBusyId] = useState<number | null>(null);
    const [voicingId, setVoicingId] = useState<number | null>(null);
    const [flash, setFlash] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const voiceTimer = useStopwatch();

    const { modules, lessons } = data;
    const known = new Set(modules.map((module) => module.id));
    const orphans = lessons.filter((lesson) => !known.has(lesson.module));

    function done(message: string) {
        setFlash(message);
        setError(null);
        void refreshPublic("lessons");
        router.refresh();
    }

    async function togglePublished(lesson: PanelLesson) {
        setBusyId(lesson.id);
        setError(null);
        try {
            const response = await fetch(`/api/proxy/panel/darsliklar/${lesson.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ is_published: !lesson.is_published }),
            });
            if (!response.ok) {
                setError(await detailOf(response, "Holatni o'zgartirib bo'lmadi."));
                return;
            }
            done(lesson.is_published ? "Qoralamaga olindi — saytda ko'rinmaydi." : "Dars saytga chiqdi.");
        } catch {
            setError("Tarmoqda xatolik. Qayta urinib ko'ring.");
        } finally {
            setBusyId(null);
        }
    }

    async function remove(lesson: PanelLesson) {
        const extra = lesson.attempts ? ` ${formatNumber(lesson.attempts)} ta test natijasi ham o'chadi.` : "";
        const media = lesson.has_video ? "Video, qadamlar" : "Qadamlar";
        if (!confirm(`«${lesson.title}» o'chirilsinmi? ${media} va test ham o'chadi.${extra}`)) return;
        setBusyId(lesson.id);
        setError(null);
        try {
            const response = await fetch(`/api/proxy/panel/darsliklar/${lesson.id}`, { method: "DELETE" });
            if (!response.ok) {
                setError(await detailOf(response, "O'chirib bo'lmadi."));
                return;
            }
            if (editing !== null && editing !== "new" && editing.id === lesson.id) setEditing(null);
            done("Dars o'chirildi.");
        } catch {
            setError("Tarmoqda xatolik. Qayta urinib ko'ring.");
        } finally {
            setBusyId(null);
        }
    }

    async function voice(lesson: PanelLesson) {
        if (!data.voice_enabled || voicingId !== null) return;
        const voiced = lesson.steps.filter((step) => step.audio).length;
        let force = false;
        if (voiced === lesson.steps.length && voiced > 0) {
            if (!confirm("Hamma qadamning ovozi bor. Butun dars qayta ovozlashtirilsinmi?")) return;
            force = true;
        }
        setVoicingId(lesson.id);
        setError(null);
        voiceTimer.start();
        try {
            const response = await fetch(`/api/proxy/panel/darsliklar/${lesson.id}/ovoz`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ force }),
            });
            const body = (await response.json().catch(() => null)) as { voiced?: number; detail?: string } | null;
            if (!response.ok) {
                setError(body?.detail ?? "Ovozlashtirib bo'lmadi. Birozdan keyin qayta urinib ko'ring.");
                return;
            }
            done(body?.voiced ? `${body.voiced} ta qadam ovozlashtirildi.` : "Yangi ovozlanadigan qadam yo'q.");
        } catch {
            setError("Tarmoqda xatolik — ovozlashtirish uzilgan bo'lishi mumkin. Sahifani yangilab tekshiring.");
        } finally {
            voiceTimer.stop();
            setVoicingId(null);
        }
    }

    const openEditor = (lesson: PanelLesson | "new") => {
        setEditing(lesson);
        setError(null);
        window.scrollTo({ top: 0, behavior: "smooth" });
    };

    const rowsOf = (list: PanelLesson[]) =>
        list.map((lesson) => (
            <LessonRow
                key={lesson.id}
                lesson={lesson}
                busy={busyId === lesson.id}
                voicing={voicingId === lesson.id}
                voiceSeconds={voicingId === lesson.id ? voiceTimer.seconds : 0}
                voiceEnabled={data.voice_enabled}
                aiEnabled={data.ai_enabled}
                voiceLocked={voicingId !== null && voicingId !== lesson.id}
                onEdit={() => openEditor(lesson)}
                onToggle={() => togglePublished(lesson)}
                onVoice={() => voice(lesson)}
                onRemove={() => remove(lesson)}
            />
        ));

    return (
        <>
            <PanelHeader
                title="Startap darsliklari"
                description="Video darslar va test: videoni o'zingiz yozib, montaj qilib yuklaysiz. Video bo'lmasa, dars doska qadamlari bilan ko'rsatiladi."
                action={
                    <button
                        type="button"
                        onClick={() => (editing === "new" ? setEditing(null) : openEditor("new"))}
                        disabled={!modules.length}
                        className="inline-flex items-center gap-2 rounded-full bg-invert px-4 py-2 text-[13.5px] font-medium text-on-invert transition-opacity hover:opacity-90 disabled:opacity-40"
                    >
                        <Icon name={editing === "new" ? "close" : "plus"} size={15} />
                        {editing === "new" ? "Bekor qilish" : "Dars qo'shish"}
                    </button>
                }
            />

            <Flash text={flash} onDone={() => setFlash(null)} />
            {error && (
                <p role="alert" className="mt-5 rounded-xl bg-warn-soft px-4 py-2.5 text-[13.5px] text-warn-text">
                    {error}
                </p>
            )}

            {!modules.length && (
                <p className="tone-amber mt-5 rounded-xl bg-tone-soft px-4 py-3 text-[13.5px] text-tone-text">
                    Hali bo&apos;lim yo&apos;q. Avval Django admin&apos;da «Darslik bo&apos;limlari»ga bo&apos;lim
                    qo&apos;shing (masalan: «G&apos;oya va mijoz»).
                </p>
            )}

            {editing && (
                <LessonForm
                    key={editing === "new" ? "new" : editing.id}
                    lesson={editing === "new" ? null : editing}
                    modules={modules}
                    onCancel={() => setEditing(null)}
                    onDone={(message) => {
                        setEditing(null);
                        done(message);
                    }}
                />
            )}

            {!editing && modules.length > 0 && data.ai_enabled && (
                <AgentCard
                    modules={modules}
                    onCreated={(lesson) => {
                        openEditor(lesson);
                        done("AI qoralama tayyorladi — tekshiring, kerak bo'lsa tuzating va saytga chiqaring.");
                    }}
                />
            )}

            <div className="mt-10 space-y-9">
                {lessons.length === 0 && <EmptyState text="Hali dars yo'q. «Dars qo'shish» bosib, birinchi videoni yuklang." />}
                {modules.map((module) => {
                    const list = lessons.filter((lesson) => lesson.module === module.id);
                    return (
                        <section key={module.id}>
                            <h2 className="flex items-center gap-2 text-[12px] font-medium uppercase tracking-[0.1em] text-faint">
                                <BoardIcon name={module.icon} size={14} />
                                {module.title}
                                <span className="font-normal normal-case tracking-normal">· {list.length} ta dars</span>
                            </h2>
                            {list.length ? (
                                <ul className="mt-3 space-y-2.5">{rowsOf(list)}</ul>
                            ) : (
                                <p className="mt-3 rounded-xl border border-dashed border-line px-4 py-4 text-[13px] text-faint">
                                    Bu bo&apos;limda hali dars yo&apos;q.
                                </p>
                            )}
                        </section>
                    );
                })}
                {orphans.length > 0 && (
                    <section>
                        <h2 className="text-[12px] font-medium uppercase tracking-[0.1em] text-faint">Boshqa</h2>
                        <ul className="mt-3 space-y-2.5">{rowsOf(orphans)}</ul>
                    </section>
                )}
            </div>
        </>
    );
}

async function detailOf(response: Response, fallback: string) {
    const body = (await response.json().catch(() => null)) as { detail?: string } | null;
    return body?.detail ?? fallback;
}

/* ------------------------------------------------------------------------ */
/* Dars qatori                                                               */
/* ------------------------------------------------------------------------ */

function LessonRow({
    lesson,
    busy,
    voicing,
    voiceSeconds,
    voiceEnabled,
    aiEnabled,
    voiceLocked,
    onEdit,
    onToggle,
    onVoice,
    onRemove,
}: {
    lesson: PanelLesson;
    busy: boolean;
    voicing: boolean;
    voiceSeconds: number;
    voiceEnabled: boolean;
    aiEnabled: boolean;
    /** Boshqa dars ovozlanmoqda — bir vaqtda bittasi */
    voiceLocked: boolean;
    onEdit: () => void;
    onToggle: () => void;
    onVoice: () => void;
    onRemove: () => void;
}) {
    const voiced = lesson.steps.filter((step) => step.audio).length;
    const steps = lesson.steps.length;
    const voiceHint = voiced === steps && steps > 0 ? "Qayta ovozlashtirish" : "Ovozlashtirish (ElevenLabs)";
    // Ovozlashtirish faqat kalit ulangan va ovozlanadigan qadam bo'lsa ko'rinadi
    const canVoice = voiceEnabled && steps > 0;

    return (
        <li
            className={cn(
                "rounded-2xl border border-line bg-raised p-4",
                busy && "opacity-60",
                !lesson.is_published && "border-dashed",
            )}
        >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <span
                    className={cn(
                        lesson.is_published ? "tone-emerald" : "tone-slate",
                        "grid size-11 shrink-0 place-items-center rounded-xl border border-tone-line bg-tone-soft text-tone-text",
                    )}
                >
                    <BoardIcon name={lesson.icon} size={19} />
                </span>

                <div className="min-w-0 flex-1">
                    <p className="truncate text-[14.5px] font-medium">
                        <span className="text-faint">{lesson.order}.</span> {lesson.title}
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                        {lesson.is_published ? (
                            <Chip tone="tone-emerald">
                                <span className="size-1.5 rounded-full bg-tone" />
                                Saytda
                            </Chip>
                        ) : (
                            <Chip tone="tone-amber">Qoralama</Chip>
                        )}
                        {lesson.has_video ? (
                            <Chip tone="tone-blue">
                                <Clapperboard size={11} aria-hidden />
                                Video{lesson.video_minutes ? ` · ${lesson.video_minutes} daq` : ""}
                            </Chip>
                        ) : (
                            <Chip>Videosiz</Chip>
                        )}
                        {voiced === steps && steps > 0 ? (
                            <Chip tone="tone-violet">Ovozli</Chip>
                        ) : voiced > 0 ? (
                            <Chip tone="tone-violet">
                                Qisman ovozli {voiced}/{steps}
                            </Chip>
                        ) : null}
                        {steps > 0 && <Chip>{steps} qadam</Chip>}
                        <Chip>{lesson.quiz.length} test savoli</Chip>
                        <Chip>{formatNumber(lesson.attempts)} urinish</Chip>
                        {(aiEnabled || lesson.ai_questions > 0) && (
                            <Chip>{formatNumber(lesson.ai_questions)} AI savol</Chip>
                        )}
                    </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                    {canVoice && (
                        <button
                            type="button"
                            onClick={onVoice}
                            disabled={voicing || voiceLocked || busy}
                            title={voiceHint}
                            className={cn(
                                "inline-flex h-9 items-center gap-1.5 rounded-lg border border-line px-3 text-[12.5px] font-medium transition-colors disabled:cursor-not-allowed",
                                voicing ? "tone-violet border-tone-line bg-tone-soft text-tone-text" : "text-muted hover:bg-surface hover:text-text disabled:opacity-40",
                            )}
                        >
                            <Mic size={14} className={voicing ? "animate-pulse" : undefined} aria-hidden />
                            {voicing ? `Ovozlanmoqda… ${clock(voiceSeconds)}` : "Ovozlashtirish"}
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={onToggle}
                        disabled={busy}
                        className="inline-flex h-9 items-center rounded-lg border border-line px-3 text-[12.5px] font-medium text-muted transition-colors hover:bg-surface hover:text-text disabled:opacity-40"
                    >
                        {lesson.is_published ? "Yashirish" : "Saytga chiqarish"}
                    </button>
                    {lesson.is_published ? (
                        <a
                            href={`/darsliklar/${lesson.slug}`}
                            target="_blank"
                            rel="noreferrer"
                            title="Saytda ko'rish"
                            aria-label="Saytda ko'rish"
                            className="grid size-9 place-items-center rounded-lg border border-line text-muted transition-colors hover:bg-surface hover:text-text"
                        >
                            <ExternalLink size={15} aria-hidden />
                        </a>
                    ) : (
                        <span
                            title="Qoralama saytda ochilmaydi — avval saytga chiqaring"
                            className="grid size-9 cursor-not-allowed place-items-center rounded-lg border border-line text-faint opacity-40"
                        >
                            <ExternalLink size={15} aria-hidden />
                        </span>
                    )}
                    <button
                        type="button"
                        onClick={onEdit}
                        title="Tahrirlash"
                        aria-label="Tahrirlash"
                        className="grid size-9 place-items-center rounded-lg border border-line text-muted transition-colors hover:bg-surface hover:text-text"
                    >
                        <Pencil size={15} aria-hidden />
                    </button>
                    <button
                        type="button"
                        onClick={onRemove}
                        disabled={busy || voicing}
                        title="O'chirish"
                        aria-label="O'chirish"
                        className="grid size-9 place-items-center rounded-lg border border-line text-muted transition-colors hover:bg-warn-soft hover:text-warn-text disabled:opacity-40"
                    >
                        <Trash2 size={15} aria-hidden />
                    </button>
                </div>
            </div>

            {voicing && (
                <p className="tone-violet mt-3 rounded-xl bg-tone-soft px-3.5 py-2 text-[12.5px] text-tone-text">
                    Har qadam alohida ovozlanadi — bu bir necha daqiqa olishi mumkin. Sahifani yopmang.
                </p>
            )}
        </li>
    );
}

function Chip({ tone, children }: { tone?: string; children: ReactNode }) {
    return (
        <span
            className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5",
                tone ? `${tone} bg-tone-soft font-medium text-tone-text` : "bg-surface text-muted",
            )}
        >
            {children}
        </span>
    );
}

/* ------------------------------------------------------------------------ */
/* AI agent                                                                  */
/* ------------------------------------------------------------------------ */

/** Kutish paytida ko'rsatiladigan bosqichlar (taxminiy vaqt bo'yicha) */
const AGENT_STAGES = [
    { after: 0, text: "Matn o'qilmoqda…" },
    { after: 8, text: "Asosiy g'oyalar ajratilmoqda…" },
    { after: 20, text: "Doska qadamlari chizilmoqda…" },
    { after: 38, text: "Test savollari tuzilmoqda…" },
    { after: 60, text: "Oxirgi tekshiruv — ozgina qoldi…" },
];

/** Faqat serverda AI kaliti bo'lsa chiziladi (`ai_enabled`). */
function AgentCard({
    modules,
    onCreated,
}: {
    modules: PanelLessonData["modules"];
    onCreated: (lesson: PanelLesson) => void;
}) {
    const [moduleId, setModuleId] = useState(String(modules[0]?.id ?? ""));
    const [title, setTitle] = useState("");
    const [text, setText] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const timer = useStopwatch();

    const ready = !busy && moduleId && title.trim() && text.trim().length >= AGENT_MIN_TEXT;
    const stage = [...AGENT_STAGES].reverse().find((item) => timer.seconds >= item.after) ?? AGENT_STAGES[0];
    // Taxminiy progress: ~75 soniyada 95% ga yetadi, javob kelguncha to'xtab turadi
    const percent = Math.min(95, Math.round((1 - Math.exp(-timer.seconds / 30)) * 100));

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!ready) return;
        setBusy(true);
        setError(null);
        timer.start();
        try {
            const response = await fetch("/api/proxy/panel/darsliklar/agent", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ module: Number(moduleId), title: title.trim(), text: text.trim() }),
            });
            const data = (await response.json().catch(() => null)) as (PanelLesson & { detail?: string }) | null;
            if (!response.ok || !data?.id) {
                setError(data?.detail ?? "AI dars tuza olmadi. Birozdan keyin qayta urinib ko'ring.");
                return;
            }
            setTitle("");
            setText("");
            onCreated(data);
        } catch {
            setError("Tarmoqda xatolik — javob kelmadi. Qoralama yaratilgan bo'lishi mumkin: ro'yxatni yangilab tekshiring.");
        } finally {
            timer.stop();
            setBusy(false);
        }
    }

    return (
        <form
            onSubmit={submit}
            className="tone-violet relative mt-6 overflow-hidden rounded-2xl border border-tone-line bg-raised p-5 sm:p-6"
        >
            <div
                aria-hidden
                className="pointer-events-none absolute -right-24 -top-24 size-64 rounded-full bg-[radial-gradient(circle,color-mix(in_oklab,var(--tone)_16%,transparent),transparent_70%)]"
            />
            <div className="relative flex items-start gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-tone text-white">
                    <WandSparkles size={19} aria-hidden />
                </span>
                <div>
                    <h2 className="text-[15.5px] font-semibold">AI agent: matndan dars</h2>
                    <p className="mt-0.5 text-[13px] text-muted">
                        Maqola, konspekt yoki kitob bobini joylang — AI uni doska qadamlari va testga aylantiradi.
                        Natija qoralama bo&apos;lib tushadi.
                    </p>
                </div>
            </div>

            <fieldset disabled={busy} className="relative mt-5 grid gap-4 disabled:opacity-60 sm:grid-cols-2">
                <Field label="Bo'lim">
                    <select value={moduleId} onChange={(event) => setModuleId(event.target.value)} className={INPUT}>
                        {modules.map((item) => (
                            <option key={item.id} value={item.id}>
                                {item.title}
                            </option>
                        ))}
                    </select>
                </Field>
                <Field label="Dars nomi">
                    <input
                        value={title}
                        onChange={(event) => setTitle(event.target.value)}
                        maxLength={200}
                        placeholder="Masalan: Birinchi mijozni qanday topish mumkin"
                        className={INPUT}
                    />
                </Field>
                <Field label="Dars matnini joylang" className="sm:col-span-2">
                    <textarea
                        value={text}
                        onChange={(event) => setText(event.target.value)}
                        rows={9}
                        placeholder="Kamida 100 belgi. Qancha aniq va misollarga boy bo'lsa, dars shuncha yaxshi chiqadi."
                        className={cn(INPUT, "resize-y leading-relaxed")}
                    />
                    <span
                        className={cn(
                            "mt-1 block text-right text-[11.5px] tabular-nums",
                            text.trim().length >= AGENT_MIN_TEXT ? "text-faint" : "text-warn-text",
                        )}
                    >
                        {formatNumber(text.trim().length)} belgi
                        {text.trim().length < AGENT_MIN_TEXT ? ` (kamida ${AGENT_MIN_TEXT})` : ""}
                    </span>
                </Field>
            </fieldset>

            {busy && (
                <div className="relative mt-4 rounded-xl bg-tone-soft px-4 py-3" role="status">
                    <div className="flex items-center justify-between gap-3 text-[13px] text-tone-text">
                        <span className="inline-flex items-center gap-2 font-medium">
                            <WandSparkles size={14} className="animate-pulse" aria-hidden />
                            {stage.text}
                        </span>
                        <span className="tabular-nums">{clock(timer.seconds)}</span>
                    </div>
                    <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-tone-line">
                        <div
                            className="h-full rounded-full bg-tone transition-[width] duration-1000 ease-linear"
                            style={{ width: `${percent}%` }}
                        />
                    </div>
                    <p className="mt-2 text-[12px] text-muted">Odatda 1 daqiqagacha davom etadi — sahifani yopmang.</p>
                </div>
            )}

            {error && (
                <p role="alert" className="relative mt-4 rounded-xl bg-warn-soft px-4 py-2.5 text-[13.5px] text-warn-text">
                    {error}
                </p>
            )}

            <div className="relative mt-5">
                <button
                    type="submit"
                    disabled={!ready}
                    className="inline-flex items-center gap-2 rounded-full bg-tone px-5 py-2.5 text-[13.5px] font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-40"
                >
                    <WandSparkles size={15} aria-hidden />
                    {busy ? "AI ishlamoqda…" : "Qoralama dars tuzish"}
                </button>
            </div>
        </form>
    );
}
