"use client";

import { ArrowDown, ArrowUp, Plus, Trash2, Volume2 } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";

import { BOARD_ICONS, BoardIcon } from "@/components/lessons/board-icons";
import { LessonVideoField, VIDEO_MAX_MB, formatMegabytes, type PickedVideo } from "@/components/panel/lesson-video-field";
import { Field, INPUT } from "@/components/panel/ui";
import { cn } from "@/lib/cn";
import type { PanelLesson, PanelLessonData } from "@/lib/types";
import { UploadAborted, uploadForm, type UploadHandle } from "@/lib/upload";

/**
 * Panel: darsni yaratish va tahrirlash.
 *
 * Dars = oddiy maydonlar + video (o'zimiz montaj qilgan) + ixtiyoriy doska
 * qadamlari + test. Forma doim `multipart/form-data` bo'lib ketadi (qadam va
 * test — JSON matn), video tanlansa yuklanish foizi ko'rsatiladi.
 * Qadamlar pozitsiya bo'yicha saqlanadi: matni o'zgarmagan qadamning ovozi qoladi.
 */

/** Backend cheklovlari (`apps/api/lesson_views.py`) */
const MAX_STEPS = 20;
const MAX_ITEMS = 4;
const MAX_QUESTIONS = 10;
const MIN_OPTIONS = 2;
const MAX_OPTIONS = 6;

type ItemDraft = { key: string; icon: string; label: string };
type StepDraft = { key: string; narration: string; heading: string; note: string; items: ItemDraft[] };
type OptionDraft = { key: string; text: string };
type QuestionDraft = {
    key: string;
    text: string;
    options: OptionDraft[];
    correct: number | null;
    explanation: string;
};

let sequence = 0;
const nextKey = () => `k${(sequence += 1)}${Date.now().toString(36)}`;

const emptyItem = (): ItemDraft => ({ key: nextKey(), icon: "lightbulb", label: "" });
const emptyStep = (): StepDraft => ({ key: nextKey(), narration: "", heading: "", note: "", items: [] });
const emptyQuestion = (): QuestionDraft => ({
    key: nextKey(),
    text: "",
    options: [
        { key: nextKey(), text: "" },
        { key: nextKey(), text: "" },
    ],
    correct: null,
    explanation: "",
});

function stepsOf(lesson: PanelLesson | null): StepDraft[] {
    // Qadamlar ixtiyoriy: video darsda bo'sh qolishi mumkin
    if (!lesson?.steps.length) return [];
    return lesson.steps.map((step) => ({
        key: `s${step.id}`,
        narration: step.narration,
        heading: step.board.heading ?? "",
        note: step.board.note ?? "",
        items: (step.board.items ?? []).map((item) => ({ key: nextKey(), icon: item.icon, label: item.label })),
    }));
}

function quizOf(lesson: PanelLesson | null): QuestionDraft[] {
    return (lesson?.quiz ?? []).map((question) => ({
        key: nextKey(),
        text: question.text,
        options: question.options.map((text) => ({ key: nextKey(), text })),
        correct: question.correct,
        explanation: question.explanation,
    }));
}

/** Ro'yxatda elementni bir pog'ona yuqoriga/pastga surish (yangi massiv). */
function moved<T>(list: T[], index: number, step: -1 | 1) {
    const target = index + step;
    if (target < 0 || target >= list.length) return list;
    const next = [...list];
    [next[index], next[target]] = [next[target], next[index]];
    return next;
}

export function LessonForm({
    lesson,
    modules,
    onCancel,
    onDone,
}: {
    lesson: PanelLesson | null;
    modules: PanelLessonData["modules"];
    onCancel: () => void;
    onDone: (message: string, saved: PanelLesson) => void;
}) {
    const [moduleId, setModuleId] = useState<string>(String(lesson?.module ?? modules[0]?.id ?? ""));
    const [title, setTitle] = useState(lesson?.title ?? "");
    const [summary, setSummary] = useState(lesson?.summary ?? "");
    const [icon, setIcon] = useState(lesson?.icon ?? "lightbulb");
    const [order, setOrder] = useState(String(lesson?.order ?? 0));
    const [published, setPublished] = useState(lesson?.is_published ?? false);
    const [steps, setSteps] = useState<StepDraft[]>(() => stepsOf(lesson));
    const [quiz, setQuiz] = useState<QuestionDraft[]>(() => quizOf(lesson));
    const [video, setVideo] = useState<PickedVideo | null>(null);
    const [removeVideo, setRemoveVideo] = useState(false);
    const [videoMinutes, setVideoMinutes] = useState(lesson?.video_minutes ? String(lesson.video_minutes) : "");
    const [busy, setBusy] = useState(false);
    /** Video yuklanish foizi; `null` — video yuborilmayapti */
    const [progress, setProgress] = useState<number | null>(null);
    const [error, setError] = useState<string | null>(null);
    const uploadRef = useRef<UploadHandle | null>(null);

    // Forma yopilsa (yoki sahifadan chiqilsa) yarim yuklangan so'rov to'xtatiladi
    useEffect(() => () => uploadRef.current?.abort(), []);

    // Video yuklanayotganda varaqni yopishdan oldin ogohlantirish
    const uploading = progress !== null;
    useEffect(() => {
        if (!uploading) return;
        const warn = (event: BeforeUnloadEvent) => event.preventDefault();
        window.addEventListener("beforeunload", warn);
        return () => window.removeEventListener("beforeunload", warn);
    }, [uploading]);

    /* ---------------------------------------------------------- Qadamlar */

    const updateStep = (key: string, changes: Partial<StepDraft>) =>
        setSteps((list) => list.map((step) => (step.key === key ? { ...step, ...changes } : step)));

    const updateItem = (stepKey: string, itemKey: string, changes: Partial<ItemDraft>) =>
        setSteps((list) =>
            list.map((step) =>
                step.key === stepKey
                    ? { ...step, items: step.items.map((item) => (item.key === itemKey ? { ...item, ...changes } : item)) }
                    : step,
            ),
        );

    /* ---------------------------------------------------------- Test */

    const updateQuestion = (key: string, changes: Partial<QuestionDraft>) =>
        setQuiz((list) => list.map((question) => (question.key === key ? { ...question, ...changes } : question)));

    function removeOption(question: QuestionDraft, index: number) {
        const options = question.options.filter((_, at) => at !== index);
        // To'g'ri javob belgisi variant bilan birga siljiydi
        const correct =
            question.correct === null || question.correct === index
                ? null
                : question.correct > index
                  ? question.correct - 1
                  : question.correct;
        updateQuestion(question.key, { options, correct });
    }

    /* ---------------------------------------------------------- Saqlash */

    function validate(): string | null {
        if (!moduleId) return "Bo'limni tanlang.";
        if (!title.trim()) return "Dars nomini yozing.";
        const silent = steps.findIndex((step) => !step.narration.trim());
        if (silent >= 0) return `${silent + 1}-qadam: ovozli matnni yozing.`;
        for (const [at, question] of quiz.entries()) {
            const filled = question.options.filter((option) => option.text.trim()).length;
            if (!question.text.trim()) return `${at + 1}-savol: savol matnini yozing.`;
            if (filled < MIN_OPTIONS || filled !== question.options.length) {
                return `${at + 1}-savol: ${MIN_OPTIONS}–${MAX_OPTIONS} ta variant, hammasi to'ldirilgan bo'lsin.`;
            }
            if (question.correct === null) return `${at + 1}-savol: to'g'ri javobni belgilang.`;
        }
        return null;
    }

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (busy) return;
        const problem = validate();
        if (problem) {
            setError(problem);
            return;
        }

        const form = new FormData();
        form.append("module", moduleId);
        form.append("title", title.trim());
        form.append("summary", summary.trim());
        form.append("icon", icon);
        form.append("order", String(Number(order) || 0));
        form.append("is_published", published ? "true" : "false");
        form.append("video_minutes", videoMinutes.trim());
        if (video) form.append("video", video.file, video.file.name);
        else if (removeVideo) form.append("remove_video", "true");
        form.append(
            "steps",
            JSON.stringify(
                steps.map((step) => ({
                    narration: step.narration.trim(),
                    board: {
                        heading: step.heading.trim(),
                        note: step.note.trim(),
                        items: step.items
                            .filter((item) => item.label.trim())
                            .map((item) => ({ icon: item.icon, label: item.label.trim() })),
                    },
                })),
            ),
        );
        form.append(
            "quiz",
            JSON.stringify(
                quiz.map((question) => ({
                    text: question.text.trim(),
                    options: question.options.map((option) => option.text.trim()),
                    correct: question.correct,
                    explanation: question.explanation.trim(),
                })),
            ),
        );

        setBusy(true);
        setError(null);
        setProgress(video ? 0 : null);
        const handle = uploadForm(
            lesson ? `/api/proxy/panel/darsliklar/${lesson.id}` : "/api/proxy/panel/darsliklar",
            lesson ? "PATCH" : "POST",
            form,
            (percent) => {
                if (video) setProgress(percent);
            },
        );
        uploadRef.current = handle;
        try {
            const { status, data } = await handle.promise;
            if (status === 413) {
                setError(`Fayl juda katta — ${VIDEO_MAX_MB} MB gacha video yuklang (720p, MP4 tavsiya).`);
                return;
            }
            if (status < 200 || status >= 300 || !data) {
                setError(
                    firstError(data) ??
                        (status >= 500
                            ? "Serverda xatolik. Birozdan keyin qayta urinib ko'ring."
                            : "Saqlab bo'lmadi. Qayta urinib ko'ring."),
                );
                return;
            }
            onDone(lesson ? "Dars saqlandi." : "Dars qo'shildi.", data as PanelLesson);
        } catch (failure) {
            setError(
                failure instanceof UploadAborted
                    ? "Yuklash to'xtatildi. Qaytadan «Saqlash»ni bosing."
                    : "Tarmoqda xatolik — video yuklanmadi. Internetni tekshirib, qayta urinib ko'ring.",
            );
        } finally {
            uploadRef.current = null;
            setBusy(false);
            setProgress(null);
        }
    }

    return (
        <form onSubmit={submit} className="mt-6 rounded-2xl border border-line bg-raised p-5 sm:p-6">
            <h2 className="text-[16px] font-semibold">{lesson ? `«${lesson.title}» — tahrirlash` : "Yangi dars"}</h2>

            {/* ------------------------------------------------ Asosiy */}
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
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
                        placeholder="Masalan: Mijozingiz kim?"
                        className={INPUT}
                    />
                </Field>
                <Field label="Qisqacha (ro'yxatda va Google'da ko'rinadi)" className="sm:col-span-2">
                    <textarea
                        value={summary}
                        onChange={(event) => setSummary(event.target.value)}
                        maxLength={400}
                        rows={2}
                        className={cn(INPUT, "resize-y")}
                    />
                </Field>
                <Field label="Ikonka">
                    <IconSelect value={icon} onChange={setIcon} />
                </Field>
                <div className="grid grid-cols-[1fr_auto] items-end gap-4">
                    <Field label="Tartib (kichigi oldin)">
                        <input
                            type="number"
                            min={0}
                            value={order}
                            onChange={(event) => setOrder(event.target.value)}
                            className={INPUT}
                        />
                    </Field>
                    <Switch checked={published} onChange={setPublished} label="Saytda" />
                </div>
            </div>

            {/* ------------------------------------------------ Video */}
            <SectionTitle
                title="Dars videosi"
                hint={`O'zingiz yozib, montaj qilgan videoni yuklang. Tavsiya: 720p, MP4, ${VIDEO_MAX_MB} MB gacha.`}
            />
            <LessonVideoField
                current={lesson?.video ?? null}
                picked={video}
                onPick={setVideo}
                removed={removeVideo}
                onRemoved={setRemoveVideo}
                minutes={videoMinutes}
                onMinutes={setVideoMinutes}
                disabled={busy}
            />

            {/* ------------------------------------------------ Qadamlar */}
            <SectionTitle
                title={`Doska qadamlari (ixtiyoriy — video bo'lmasa) · ${steps.length}`}
                hint="Video bo'lmasa, dars shu qadamlar bilan «doska» bo'lib ko'rsatiladi. Video bo'lsa — qadamlar «Dars matni» konspekti bo'ladi. Bo'sh qoldirsangiz ham bo'ladi."
            />
            <ol className="mt-3 space-y-3">
                {steps.map((step, at) => {
                    const saved = lesson?.steps[at];
                    const keepsAudio = Boolean(saved?.audio) && saved?.narration === step.narration.trim();
                    const losesAudio = Boolean(saved?.audio) && !keepsAudio;
                    return (
                        <li key={step.key} className="rounded-xl border border-line bg-page p-4">
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="grid size-7 place-items-center rounded-full bg-invert text-[12px] font-semibold text-on-invert">
                                    {at + 1}
                                </span>
                                <span className="text-[13.5px] font-medium">{at + 1}-qadam</span>
                                {keepsAudio && (
                                    <span className="tone-emerald inline-flex items-center gap-1 rounded-full bg-tone-soft px-2 py-0.5 text-[11px] font-medium text-tone-text">
                                        <Volume2 size={11} aria-hidden />
                                        ovozli
                                    </span>
                                )}
                                {losesAudio && (
                                    <span className="tone-amber rounded-full bg-tone-soft px-2 py-0.5 text-[11px] font-medium text-tone-text">
                                        matn o&apos;zgardi — ovozi qayta yoziladi
                                    </span>
                                )}
                                <span className="ml-auto flex gap-1">
                                    <SmallButton label="Yuqoriga" disabled={at === 0} onClick={() => setSteps((list) => moved(list, at, -1))}>
                                        <ArrowUp size={14} aria-hidden />
                                    </SmallButton>
                                    <SmallButton
                                        label="Pastga"
                                        disabled={at === steps.length - 1}
                                        onClick={() => setSteps((list) => moved(list, at, 1))}
                                    >
                                        <ArrowDown size={14} aria-hidden />
                                    </SmallButton>
                                    <SmallButton
                                        label="Qadamni o'chirish"
                                        danger
                                        onClick={() => setSteps((list) => list.filter((item) => item.key !== step.key))}
                                    >
                                        <Trash2 size={14} aria-hidden />
                                    </SmallButton>
                                </span>
                            </div>

                            <Field label="Ovozli matn (aytiladi va subtitr bo'lib chiqadi)" className="mt-3">
                                <textarea
                                    value={step.narration}
                                    onChange={(event) => updateStep(step.key, { narration: event.target.value })}
                                    rows={3}
                                    className={cn(INPUT, "resize-y")}
                                />
                            </Field>
                            <div className="mt-3 grid gap-3 sm:grid-cols-2">
                                <Field label="Doskadagi sarlavha">
                                    <input
                                        value={step.heading}
                                        onChange={(event) => updateStep(step.key, { heading: event.target.value })}
                                        maxLength={80}
                                        className={INPUT}
                                    />
                                </Field>
                                <Field label="Yashil izoh">
                                    <input
                                        value={step.note}
                                        onChange={(event) => updateStep(step.key, { note: event.target.value })}
                                        maxLength={120}
                                        className={INPUT}
                                    />
                                </Field>
                            </div>

                            <div className="mt-3 space-y-2">
                                {step.items.map((item) => (
                                    <div key={item.key} className="flex items-center gap-2">
                                        <div className="w-44 shrink-0">
                                            <IconSelect value={item.icon} onChange={(value) => updateItem(step.key, item.key, { icon: value })} />
                                        </div>
                                        <input
                                            value={item.label}
                                            onChange={(event) => updateItem(step.key, item.key, { label: event.target.value })}
                                            maxLength={60}
                                            placeholder="Band yozuvi"
                                            aria-label="Band yozuvi"
                                            className={INPUT}
                                        />
                                        <SmallButton
                                            label="Bandni o'chirish"
                                            danger
                                            onClick={() =>
                                                updateStep(step.key, { items: step.items.filter((entry) => entry.key !== item.key) })
                                            }
                                        >
                                            <Trash2 size={14} aria-hidden />
                                        </SmallButton>
                                    </div>
                                ))}
                                {step.items.length < MAX_ITEMS && (
                                    <button
                                        type="button"
                                        onClick={() => updateStep(step.key, { items: [...step.items, emptyItem()] })}
                                        className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-accent hover:underline"
                                    >
                                        <Plus size={13} aria-hidden />
                                        Band qo&apos;shish ({step.items.length}/{MAX_ITEMS})
                                    </button>
                                )}
                            </div>
                        </li>
                    );
                })}
            </ol>
            {steps.length < MAX_STEPS && (
                <AddButton onClick={() => setSteps((list) => [...list, emptyStep()])}>Qadam qo&apos;shish</AddButton>
            )}

            {/* ------------------------------------------------ Test */}
            <SectionTitle
                title={`Test savollari (${quiz.length})`}
                hint="Har savolda 2–6 variant; to'g'ri javobni doira bilan belgilang. Izoh natijada ko'rsatiladi."
            />
            <ol className="mt-3 space-y-3">
                {quiz.map((question, at) => (
                    <li key={question.key} className="rounded-xl border border-line bg-page p-4">
                        <div className="flex items-start gap-2">
                            <span className="mt-2.5 text-[13px] font-medium text-faint">{at + 1}.</span>
                            <input
                                value={question.text}
                                onChange={(event) => updateQuestion(question.key, { text: event.target.value })}
                                maxLength={400}
                                placeholder="Savol matni"
                                aria-label={`${at + 1}-savol matni`}
                                className={INPUT}
                            />
                            <SmallButton
                                label="Savolni o'chirish"
                                danger
                                onClick={() => setQuiz((list) => list.filter((item) => item.key !== question.key))}
                            >
                                <Trash2 size={14} aria-hidden />
                            </SmallButton>
                        </div>

                        <div className="mt-3 space-y-2 pl-5">
                            {question.options.map((option, choice) => (
                                <div key={option.key} className="flex items-center gap-2">
                                    <input
                                        type="radio"
                                        name={`correct-${question.key}`}
                                        checked={question.correct === choice}
                                        onChange={() => updateQuestion(question.key, { correct: choice })}
                                        aria-label={`${choice + 1}-variant to'g'ri javob`}
                                        className="size-4 shrink-0 accent-[var(--accent)]"
                                    />
                                    <input
                                        value={option.text}
                                        onChange={(event) =>
                                            updateQuestion(question.key, {
                                                options: question.options.map((entry) =>
                                                    entry.key === option.key ? { ...entry, text: event.target.value } : entry,
                                                ),
                                            })
                                        }
                                        placeholder={`${choice + 1}-variant`}
                                        aria-label={`${choice + 1}-variant`}
                                        className={cn(INPUT, question.correct === choice && "border-accent")}
                                    />
                                    <SmallButton
                                        label="Variantni o'chirish"
                                        danger
                                        disabled={question.options.length <= MIN_OPTIONS}
                                        onClick={() => removeOption(question, choice)}
                                    >
                                        <Trash2 size={14} aria-hidden />
                                    </SmallButton>
                                </div>
                            ))}
                            {question.options.length < MAX_OPTIONS && (
                                <button
                                    type="button"
                                    onClick={() =>
                                        updateQuestion(question.key, {
                                            options: [...question.options, { key: nextKey(), text: "" }],
                                        })
                                    }
                                    className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-accent hover:underline"
                                >
                                    <Plus size={13} aria-hidden />
                                    Variant qo&apos;shish
                                </button>
                            )}
                            <Field label="Izoh (nega shu javob to'g'ri)" className="pt-1">
                                <textarea
                                    value={question.explanation}
                                    onChange={(event) => updateQuestion(question.key, { explanation: event.target.value })}
                                    rows={2}
                                    className={cn(INPUT, "resize-y")}
                                />
                            </Field>
                        </div>
                    </li>
                ))}
            </ol>
            {quiz.length < MAX_QUESTIONS && (
                <AddButton onClick={() => setQuiz((list) => [...list, emptyQuestion()])}>Savol qo&apos;shish</AddButton>
            )}

            {/* ------------------------------------------------ Saqlash */}
            {error && (
                <p role="alert" className="mt-5 rounded-xl bg-warn-soft px-4 py-2.5 text-[13.5px] text-warn-text">
                    {error}
                </p>
            )}
            {progress !== null && video && <UploadProgress percent={progress} size={video.file.size} />}
            <div className="mt-6 flex flex-wrap items-center gap-2.5 border-t border-line pt-5">
                <button
                    type="submit"
                    disabled={busy}
                    className="inline-flex items-center gap-2 rounded-full bg-invert px-5 py-2.5 text-[13.5px] font-medium text-on-invert transition-opacity hover:opacity-90 disabled:opacity-50"
                >
                    {progress !== null
                        ? progress < 100
                            ? `Yuklanmoqda… ${progress}%`
                            : "Saqlanmoqda…"
                        : busy
                          ? "Saqlanmoqda…"
                          : lesson
                            ? "Saqlash"
                            : "Darsni qo'shish"}
                </button>
                <button
                    type="button"
                    onClick={() => (busy ? uploadRef.current?.abort() : onCancel())}
                    disabled={busy && progress === null}
                    className="rounded-full disabled:opacity-40 px-4 py-2.5 text-[13.5px] text-muted transition-colors hover:bg-surface hover:text-text"
                >
                    {busy && progress !== null ? "Yuklashni to'xtatish" : "Bekor qilish"}
                </button>
                {!published && (
                    <span className="text-[12.5px] text-faint">Qoralama — saytda ko&apos;rinmaydi.</span>
                )}
            </div>
        </form>
    );
}

/** Video yuklanish chizig'i: foiz, hajm va 100% dan keyin «server saqlamoqda». */
function UploadProgress({ percent, size }: { percent: number; size: number }) {
    const done = percent >= 100;
    return (
        <div className="tone-emerald mt-5 rounded-xl bg-tone-soft px-4 py-3" role="status" aria-live="polite">
            <div className="flex items-center justify-between gap-3 text-[13px] text-tone-text">
                <span className="font-medium">
                    {done ? "Video yuklandi — server saqlamoqda…" : `Video yuklanmoqda: ${percent}%`}
                </span>
                <span className="tabular-nums">
                    {formatMegabytes((size * Math.min(100, percent)) / 100)} / {formatMegabytes(size)}
                </span>
            </div>
            <div
                className="mt-2.5 h-2 overflow-hidden rounded-full bg-tone-line"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={percent}
                aria-label="Video yuklanishi"
            >
                <div
                    className={cn("h-full rounded-full bg-tone transition-[width] duration-300", done && "animate-pulse")}
                    style={{ width: `${percent}%` }}
                />
            </div>
            <p className="mt-2 text-[12px] text-muted">Katta video bir necha daqiqa olishi mumkin — sahifani yopmang.</p>
        </div>
    );
}

/** DRF xatosi: `{detail}` yoki `{maydon: ["xabar"]}` — birinchi tushunarli xabar. */
function firstError(data: unknown): string | null {
    if (!data || typeof data !== "object") return null;
    const record = data as Record<string, unknown>;
    if (typeof record.detail === "string") return record.detail;
    for (const value of Object.values(record)) {
        if (Array.isArray(value) && typeof value[0] === "string") return value[0];
        if (typeof value === "string") return value;
    }
    return null;
}

/** Ikonka tanlovi: ro'yxat + tanlangan ikonka ko'rinishi. */
export function IconSelect({ value, onChange }: { value: string; onChange: (value: string) => void }) {
    return (
        <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-accent">
                <BoardIcon name={value} size={16} />
            </span>
            <select
                value={value}
                onChange={(event) => onChange(event.target.value)}
                aria-label="Ikonka"
                className={cn(INPUT, "pl-9")}
            >
                {!BOARD_ICONS.includes(value as (typeof BOARD_ICONS)[number]) && <option value={value}>{value}</option>}
                {BOARD_ICONS.map((name) => (
                    <option key={name} value={name}>
                        {name}
                    </option>
                ))}
            </select>
        </div>
    );
}

function Switch({ checked, onChange, label }: { checked: boolean; onChange: (value: boolean) => void; label: string }) {
    return (
        <label className="inline-flex cursor-pointer items-center gap-2.5 pb-2.5 text-[13.5px]">
            <button
                type="button"
                role="switch"
                aria-checked={checked}
                aria-label={label}
                onClick={() => onChange(!checked)}
                className={cn(
                    "relative h-5 w-9 shrink-0 rounded-full transition-colors duration-200",
                    checked ? "bg-accent" : "bg-line",
                )}
            >
                <span
                    className={cn(
                        "absolute top-0.5 size-4 rounded-full bg-page shadow-sm transition-[left] duration-200",
                        checked ? "left-[18px]" : "left-0.5",
                    )}
                />
            </button>
            {label}
        </label>
    );
}

function SectionTitle({ title, hint }: { title: string; hint: string }) {
    return (
        <div className="mt-8 border-t border-line pt-6">
            <h3 className="text-[14.5px] font-semibold">{title}</h3>
            <p className="mt-0.5 text-[12.5px] text-muted">{hint}</p>
        </div>
    );
}

function AddButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
    return (
        <button
            type="button"
            onClick={onClick}
            className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-line py-3 text-[13px] font-medium text-muted transition-colors hover:border-accent hover:text-accent"
        >
            <Plus size={15} aria-hidden />
            {children}
        </button>
    );
}

function SmallButton({
    label,
    danger,
    disabled,
    onClick,
    children,
}: {
    label: string;
    danger?: boolean;
    disabled?: boolean;
    onClick: () => void;
    children: ReactNode;
}) {
    return (
        <button
            type="button"
            onClick={onClick}
            disabled={disabled}
            title={label}
            aria-label={label}
            className={cn(
                "grid size-8 shrink-0 place-items-center rounded-lg border border-line text-muted transition-colors disabled:opacity-35",
                danger ? "hover:bg-warn-soft hover:text-warn-text" : "hover:bg-surface hover:text-text",
            )}
        >
            {children}
        </button>
    );
}
