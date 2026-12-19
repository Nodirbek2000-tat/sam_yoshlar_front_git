"use client";

import { Clapperboard, ExternalLink, RefreshCw, RotateCcw, Trash2, Upload, X } from "lucide-react";
import { useEffect, useRef, useState, type ChangeEvent, type DragEvent, type ReactNode } from "react";

import { Field, INPUT } from "@/components/panel/ui";
import { cn } from "@/lib/cn";

/**
 * Panel: dars videosi — yuklash, almashtirish, o'chirish va davomiyligi.
 *
 * Fayl shu yerda faqat tanlanadi va tekshiriladi; yuborishni forma o'zi
 * (yuklanish foizi bilan) qiladi.
 */

/** Backend cheklovlari (`apps/api/lesson_views.py`, nginx ham 500M) */
export const VIDEO_MAX_MB = 500;
const VIDEO_MAX_BYTES = VIDEO_MAX_MB * 1024 * 1024;
const VIDEO_EXTENSIONS = [".mp4", ".webm", ".mov", ".m4v"];
const MAX_MINUTES = 600;

/** Tanlangan fayl va uning brauzerdagi ko'rinishi (`blob:` manzil) */
export type PickedVideo = { file: File; url: string };

export const formatMegabytes = (bytes: number) =>
    `${(bytes / (1024 * 1024)).toLocaleString("ru-RU", { maximumFractionDigits: 1 })} MB`;

function problemOf(file: File): string | null {
    const name = file.name.toLowerCase();
    if (!VIDEO_EXTENSIONS.some((extension) => name.endsWith(extension))) {
        return "Video mp4, webm yoki mov formatida bo'lsin.";
    }
    if (file.size > VIDEO_MAX_BYTES) {
        return `Fayl ${formatMegabytes(file.size)} — ${VIDEO_MAX_MB} MB dan oshmasin. 720p ga siqib qayta eksport qiling.`;
    }
    return null;
}

export function LessonVideoField({
    current,
    picked,
    onPick,
    removed,
    onRemoved,
    minutes,
    onMinutes,
    disabled,
}: {
    /** Serverdagi joriy video manzili */
    current: string | null;
    picked: PickedVideo | null;
    onPick: (video: PickedVideo | null) => void;
    /** Joriy video saqlanganda o'chiriladi */
    removed: boolean;
    onRemoved: (value: boolean) => void;
    minutes: string;
    onMinutes: (value: string) => void;
    disabled?: boolean;
}) {
    const inputRef = useRef<HTMLInputElement>(null);
    const [problem, setProblem] = useState<string | null>(null);
    const [dragging, setDragging] = useState(false);

    // Forma yopilsa tanlangan faylning `blob:` manzili bo'shatiladi
    const pickedUrl = useRef<string | null>(null);
    useEffect(() => {
        pickedUrl.current = picked?.url ?? null;
    }, [picked]);
    useEffect(() => () => {
        if (pickedUrl.current) URL.revokeObjectURL(pickedUrl.current);
    }, []);

    function choose(file: File | undefined) {
        if (!file) return;
        const issue = problemOf(file);
        setProblem(issue);
        if (issue) return;
        if (picked) URL.revokeObjectURL(picked.url);
        onPick({ file, url: URL.createObjectURL(file) });
        onRemoved(false);
    }

    function clearPicked() {
        if (picked) URL.revokeObjectURL(picked.url);
        onPick(null);
        setProblem(null);
    }

    function onInput(event: ChangeEvent<HTMLInputElement>) {
        choose(event.target.files?.[0]);
        // Shu faylni qayta tanlash ham `change` bersin
        event.target.value = "";
    }

    function onDrop(event: DragEvent<HTMLElement>) {
        event.preventDefault();
        setDragging(false);
        if (!disabled) choose(event.dataTransfer.files?.[0]);
    }

    const showCurrent = Boolean(current) && !removed && !picked;
    const openPicker = () => inputRef.current?.click();

    return (
        <div className="mt-3 space-y-4">
            <input
                ref={inputRef}
                type="file"
                accept="video/*,.mp4,.webm,.mov,.m4v"
                onChange={onInput}
                disabled={disabled}
                className="hidden"
                aria-hidden
                tabIndex={-1}
            />

            {picked ? (
                <VideoBox
                    src={picked.url}
                    onDuration={(seconds) => {
                        // Davomiylik yozilmagan bo'lsa — videodan o'zimiz to'ldiramiz
                        if (!minutes.trim()) onMinutes(String(Math.max(1, Math.round(seconds / 60))));
                    }}
                >
                    <p className="text-[13.5px] font-medium">Yangi video</p>
                    <p className="mt-0.5 break-all text-[12.5px] text-muted">
                        {picked.file.name} · {formatMegabytes(picked.file.size)}
                    </p>
                    <p className="mt-1 text-[12px] text-faint">Saqlash bosilganda yuklanadi.</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                        <BoxButton onClick={openPicker} disabled={disabled}>
                            <RefreshCw size={13} aria-hidden />
                            Boshqa fayl
                        </BoxButton>
                        <BoxButton onClick={clearPicked} disabled={disabled} danger>
                            <X size={13} aria-hidden />
                            Olib tashlash
                        </BoxButton>
                    </div>
                </VideoBox>
            ) : showCurrent && current ? (
                <VideoBox src={current}>
                    <p className="tone-emerald inline-flex items-center gap-1.5 rounded-full bg-tone-soft px-2.5 py-0.5 text-[11.5px] font-medium text-tone-text">
                        <Clapperboard size={12} aria-hidden />
                        Joriy video
                    </p>
                    <a
                        href={current}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-2 flex items-center gap-1.5 text-[12.5px] text-accent hover:underline"
                    >
                        <ExternalLink size={13} aria-hidden />
                        Yangi oynada ochish
                    </a>
                    <div className="mt-3 flex flex-wrap gap-2">
                        <BoxButton onClick={openPicker} disabled={disabled}>
                            <RefreshCw size={13} aria-hidden />
                            Almashtirish
                        </BoxButton>
                        <BoxButton onClick={() => onRemoved(true)} disabled={disabled} danger>
                            <Trash2 size={13} aria-hidden />
                            Videoni o&apos;chirish
                        </BoxButton>
                    </div>
                </VideoBox>
            ) : (
                <>
                    {removed && current && (
                        <p className="tone-amber flex flex-wrap items-center gap-2 rounded-xl bg-tone-soft px-3.5 py-2.5 text-[13px] text-tone-text">
                            Joriy video saqlanganda o&apos;chiriladi.
                            <button
                                type="button"
                                onClick={() => onRemoved(false)}
                                disabled={disabled}
                                className="inline-flex items-center gap-1 font-medium underline-offset-2 hover:underline"
                            >
                                <RotateCcw size={12} aria-hidden />
                                Bekor qilish
                            </button>
                        </p>
                    )}
                    <button
                        type="button"
                        onClick={openPicker}
                        disabled={disabled}
                        onDragOver={(event) => {
                            event.preventDefault();
                            setDragging(true);
                        }}
                        onDragLeave={() => setDragging(false)}
                        onDrop={onDrop}
                        className={cn(
                            "flex w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-4 py-8 text-center transition-colors disabled:opacity-50",
                            dragging ? "border-accent bg-surface" : "border-line hover:border-accent",
                        )}
                    >
                        <span className="grid size-11 place-items-center rounded-full bg-surface text-accent">
                            <Upload size={19} aria-hidden />
                        </span>
                        <span className="text-[13.5px] font-medium">Video faylni tanlang yoki shu yerga tashlang</span>
                        <span className="text-[12px] text-faint">
                            Tavsiya: 720p, MP4, {VIDEO_MAX_MB} MB gacha (webm va mov ham bo&apos;ladi)
                        </span>
                    </button>
                </>
            )}

            {problem && (
                <p role="alert" className="rounded-xl bg-warn-soft px-3.5 py-2.5 text-[13px] text-warn-text">
                    {problem}
                </p>
            )}

            <Field label="Davomiyligi (daqiqa)" className="max-w-xs">
                <input
                    type="number"
                    min={1}
                    max={MAX_MINUTES}
                    inputMode="numeric"
                    value={minutes}
                    onChange={(event) => onMinutes(event.target.value.replace(/\D/g, "").slice(0, 3))}
                    placeholder="Masalan: 8"
                    disabled={disabled}
                    className={INPUT}
                />
                <span className="mt-1 block text-[11.5px] text-faint">
                    Kartada «~N daqiqa» bo&apos;lib ko&apos;rinadi. Yangi video tanlansa, o&apos;zi to&apos;ladi.
                </span>
            </Field>
        </div>
    );
}

function VideoBox({
    src,
    onDuration,
    children,
}: {
    src: string;
    onDuration?: (seconds: number) => void;
    children: ReactNode;
}) {
    return (
        <div className="flex flex-col gap-4 rounded-xl border border-line bg-page p-3 sm:flex-row sm:items-start">
            <video
                src={src}
                controls
                playsInline
                preload="metadata"
                onLoadedMetadata={(event) => {
                    const seconds = event.currentTarget.duration;
                    if (onDuration && Number.isFinite(seconds) && seconds > 0) onDuration(seconds);
                }}
                className="aspect-video w-full shrink-0 rounded-lg bg-black object-contain sm:w-64"
            />
            <div className="min-w-0 flex-1">{children}</div>
        </div>
    );
}

function BoxButton({
    onClick,
    disabled,
    danger,
    children,
}: {
    onClick: () => void;
    disabled?: boolean;
    danger?: boolean;
    children: ReactNode;
}) {
    return (
        <button
            type="button"
            onClick={onClick}
            disabled={disabled}
            className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-lg border border-line px-3 text-[12.5px] font-medium text-muted transition-colors disabled:opacity-40",
                danger ? "hover:bg-warn-soft hover:text-warn-text" : "hover:bg-surface hover:text-text",
            )}
        >
            {children}
        </button>
    );
}
