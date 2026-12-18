"use client";

import {
    ChevronLeft,
    ChevronRight,
    FileText,
    ListChecks,
    Pause,
    Play,
    RotateCcw,
    Sparkles,
    Volume2,
    VolumeX,
    X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { cn } from "@/lib/cn";
import type { LessonDetail } from "@/lib/types";

import { handFont } from "./hand-font";
import styles from "./lesson.module.css";
import { LessonRobot } from "./robot";
import { Whiteboard } from "./whiteboard";

/**
 * «AI doska» pleyeri.
 *
 * Har qadamda doskada sarlavha yoziladi, bandlar ovoz bilan birga bittalab
 * chiqadi, pastda esa aytilayotgan so'z ajratib ko'rsatiladi. Ovoz fayli
 * bo'lmasa (yoki yuklanmasa) — qadam davomiyligi bo'yicha taymer ishlaydi.
 * Qadam tugasa keyingisiga o'zi o'tadi.
 *
 * Og'ir kutubxona yo'q: bitta `<audio>`, `requestAnimationFrame` va CSS.
 */

/** Subtitr va progress shuncha millisekundda bir yangilanadi (har kadrda emas) */
const FRAME_MS = 60;
/** Bandlar qadamning shu qismida ochilib boradi: 8% dan 83% gacha */
const ITEMS_FROM = 0.08;
const ITEMS_SPAN = 0.75;

/**
 * Har so'z qadam vaqtining qaysi qismida tugashi (0..1).
 * Uzun so'z ko'proq, tinish belgisidan keyin esa qisqa pauza vaqt oladi.
 */
function wordMarks(words: string[]) {
    const weights = words.map((word) => word.length + 1 + (/[.,!?;:…]$/.test(word) ? 3 : 0));
    const total = weights.reduce((sum, value) => sum + value, 0) || 1;
    let running = 0;
    return weights.map((value) => (running += value) / total);
}

const isTyping = (target: EventTarget | null) =>
    target instanceof HTMLElement &&
    (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));

export function LessonPlayer({ lesson }: { lesson: LessonDetail }) {
    const steps = lesson.steps;
    const total = steps.length;
    const last = total - 1;

    const [index, setIndex] = useState(0);
    const [playing, setPlaying] = useState(false);
    const [progress, setProgress] = useState(0);
    const [started, setStarted] = useState(false);
    const [finished, setFinished] = useState(false);
    const [muted, setMuted] = useState(false);
    const [sheet, setSheet] = useState(false);
    /** Ovozi yuklanmagan qadamlar — ular taymer bilan ko'rsatiladi */
    const [broken, setBroken] = useState<ReadonlySet<number>>(() => new Set());

    const audioRef = useRef<HTMLAudioElement>(null);
    const rootRef = useRef<HTMLElement>(null);
    /** Taymer rejimi: qadam boshlangan payt va o'tgan vaqt (ms) */
    const clock = useRef({ start: 0, elapsed: 0 });
    /** Pleyer ekranda ko'rinib turibdimi — bo'sh joy tugmasi faqat shunda ishlaydi */
    const inView = useRef(true);

    const step = steps[index];
    const withAudio = Boolean(step.audio) && !broken.has(index);

    const words = useMemo(() => step.narration.split(/\s+/).filter(Boolean), [step.narration]);
    const marks = useMemo(() => wordMarks(words), [words]);
    const active = playing || progress > 0;
    // Aytilayotgan so'z: hali boshlanmagan bo'lsa -1, qadam tugagan bo'lsa — hammasi aytilgan
    const found = marks.findIndex((mark) => mark > progress);
    const spoken = !active ? -1 : found === -1 ? words.length : found;

    const itemCount = Math.min(4, step.board.items?.length ?? 0);
    const byProgress = itemCount
        ? Math.max(0, Math.floor((progress - ITEMS_FROM) / (ITEMS_SPAN / itemCount)) + 1)
        : 0;
    // To'xtab turgan qadamni varaqlayotganda doska to'liq ko'rinadi
    const shown = !playing && progress === 0 ? itemCount : Math.min(itemCount, byProgress);

    /* ---------------------------------------------------------- Boshqaruv */

    function goTo(target: number, play = playing) {
        const next = Math.min(Math.max(target, 0), last);
        clock.current = { start: performance.now(), elapsed: 0 };
        const audio = audioRef.current;
        // O'sha qadamning o'zi qayta boshlansa — manba o'zgarmaydi, vaqtni nolga qaytaramiz
        if (audio && next === index) audio.currentTime = 0;
        setIndex(next);
        setProgress(0);
        setFinished(false);
        setPlaying(play);
        if (play) {
            setStarted(true);
            // iPhone ovozni faqat bosish ichida boshlashga ruxsat beradi
            if (audio && next === index && withAudio) audio.play().catch(() => setPlaying(false));
        }
    }

    function finish() {
        setPlaying(false);
        setProgress(1);
        setFinished(true);
    }

    function toggle() {
        if (finished) {
            goTo(0, true);
            return;
        }
        if (playing) {
            if (!withAudio) clock.current.elapsed = performance.now() - clock.current.start;
            audioRef.current?.pause();
            setPlaying(false);
            return;
        }
        setStarted(true);
        setPlaying(true);
        if (withAudio) audioRef.current?.play().catch(() => setPlaying(false));
    }

    function advance() {
        if (index < last) goTo(index + 1, true);
        else finish();
    }

    // Kadr va hodisa ichidan doim eng so'nggi holat bilan chaqirilsin
    const latest = useRef({ advance, toggle, goTo, index, sheet });
    useEffect(() => {
        latest.current = { advance, toggle, goTo, index, sheet };
    });

    /* ---------------------------------------------------------- Ovoz */

    useEffect(() => {
        const audio = audioRef.current;
        if (!audio || !withAudio) return;
        if (playing) {
            audio.play().catch(() => setPlaying(false));
        } else {
            audio.pause();
        }
    }, [playing, withAudio, index]);

    useEffect(() => {
        if (audioRef.current) audioRef.current.muted = muted;
    }, [muted]);

    /* ---------------------------------------------------------- Soat */

    useEffect(() => {
        if (!playing) return;
        const duration = Math.max(1, step.seconds) * 1000;
        if (!withAudio) clock.current.start = performance.now() - clock.current.elapsed;

        let frame = 0;
        let painted = 0;
        const tick = (now: number) => {
            let value: number;
            if (withAudio) {
                const audio = audioRef.current;
                const length =
                    audio && Number.isFinite(audio.duration) && audio.duration > 0
                        ? audio.duration
                        : step.seconds;
                value = audio ? audio.currentTime / length : 0;
            } else {
                clock.current.elapsed = now - clock.current.start;
                value = clock.current.elapsed / duration;
            }

            if (!withAudio && value >= 1) {
                latest.current.advance();
                return;
            }
            if (now - painted >= FRAME_MS) {
                painted = now;
                setProgress(Math.min(1, value));
            }
            frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(frame);
    }, [playing, index, withAudio, step.seconds]);

    // Ovozsiz qadam boshqa varaqda «o'tib ketmasin»: varaq yashirilsa to'xtaydi
    useEffect(() => {
        const onHide = () => {
            if (document.visibilityState === "hidden" && playing && !withAudio) {
                clock.current.elapsed = performance.now() - clock.current.start;
                setPlaying(false);
            }
        };
        document.addEventListener("visibilitychange", onHide);
        return () => document.removeEventListener("visibilitychange", onHide);
    }, [playing, withAudio]);

    /* ---------------------------------------------------------- Klaviatura */

    useEffect(() => {
        const root = rootRef.current;
        const observer =
            root && "IntersectionObserver" in window
                ? new IntersectionObserver(([entry]) => {
                      inView.current = entry.isIntersecting;
                  })
                : null;
        if (root) observer?.observe(root);

        const onKey = (event: KeyboardEvent) => {
            if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
            const { sheet: sheetOpen, toggle: flip, goTo: jump, index: at } = latest.current;
            if (event.key === "Escape" && sheetOpen) {
                setSheet(false);
                return;
            }
            if (isTyping(event.target) || !inView.current) return;

            if (event.key === " " || event.code === "Space") {
                // Tugma ustida bo'sh joy — tugmaning o'zi bosiladi
                if (event.target instanceof HTMLButtonElement || event.target instanceof HTMLAnchorElement) return;
                event.preventDefault();
                flip();
            } else if (event.key === "ArrowRight") {
                event.preventDefault();
                jump(at + 1);
            } else if (event.key === "ArrowLeft") {
                event.preventDefault();
                jump(at - 1);
            }
        };
        window.addEventListener("keydown", onKey);
        return () => {
            window.removeEventListener("keydown", onKey);
            observer?.disconnect();
        };
    }, []);

    /* ---------------------------------------------------------- Ko'rinish */

    const overall = total ? ((index + Math.min(1, progress)) / total) * 100 : 0;

    return (
        <section ref={rootRef} aria-label="Dars pleyeri" className="tone-emerald">
            <audio
                ref={audioRef}
                src={withAudio ? (step.audio ?? undefined) : undefined}
                preload="auto"
                onEnded={() => latest.current.advance()}
                onError={() => {
                    if (!step.audio) return;
                    // Ovoz ochilmadi — shu qadam taymer bilan davom etadi
                    clock.current = { start: performance.now(), elapsed: 0 };
                    setBroken((previous) => new Set(previous).add(index));
                }}
            />

            {/* ------------------------------------------------ Doska */}
            <div
                className={cn(
                    styles.board,
                    "relative overflow-hidden rounded-[1.75rem] border border-black/5 dark:border-white/10",
                )}
            >
                <div className="flex items-center justify-between gap-3 px-5 pt-4 sm:px-8 sm:pt-6">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-tone-soft px-2.5 py-1 text-[11.5px] font-medium text-tone-text">
                        <Sparkles size={12} aria-hidden />
                        AI doska
                    </span>
                    <span className={cn(handFont.className, "text-[1.35rem] font-bold opacity-60")}>
                        {index + 1} / {total}
                    </span>
                </div>

                <div className="relative min-h-[330px] px-5 pb-28 pt-3 sm:min-h-[420px] sm:px-8 sm:pb-10 sm:pr-44 md:min-h-[460px]">
                    <Whiteboard key={step.id} board={step.board} fallback={lesson.title} shown={shown} />
                </div>

                <LessonRobot
                    talking={playing}
                    className="pointer-events-none absolute bottom-2 right-3 w-[84px] sm:bottom-4 sm:right-6 sm:w-[130px]"
                />

                {/* Boshlash pardasi */}
                {!started && (
                    <div className={cn(styles.veil, "absolute inset-0 grid place-items-center p-6 text-center")}>
                        <div>
                            <button
                                type="button"
                                onClick={toggle}
                                className="group mx-auto grid size-20 place-items-center rounded-full bg-tone text-white shadow-[0_14px_40px_-10px_var(--tone)] transition-transform duration-200 hover:scale-105 active:scale-95 sm:size-24"
                                aria-label="Darsni boshlash"
                            >
                                <Play size={34} className="translate-x-0.5" fill="currentColor" aria-hidden />
                            </button>
                            <p className={cn(handFont.className, "mt-4 text-[1.9rem] font-bold leading-none")}>
                                Darsni boshlash
                            </p>
                            <p className="mt-2 text-[13px] opacity-70">
                                {total} qadam · ~{lesson.minutes} daqiqa
                                {lesson.has_audio ? " · ovozli" : ""}
                            </p>
                        </div>
                    </div>
                )}

                {/* Yakun pardasi */}
                {finished && (
                    <div className={cn(styles.veil, "absolute inset-0 grid place-items-center p-6 text-center")}>
                        <div>
                            <p className={cn(handFont.className, "text-[2.4rem] font-bold leading-none sm:text-[3rem]")}>
                                Dars tugadi!
                            </p>
                            <p className="mt-2 text-[14px] opacity-75">
                                {lesson.quiz.length
                                    ? "Endi bilimingizni qisqa testda sinab ko'ring."
                                    : "Zo'r! Keyingi darsga o'tishingiz mumkin."}
                            </p>
                            <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                                {lesson.quiz.length > 0 && (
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
                                    onClick={() => goTo(0, true)}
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

            {/* ------------------------------------------------ Boshqaruv */}
            <div className="mt-4 rounded-2xl border border-line bg-raised p-3 sm:p-4">
                <div className="flex gap-1" role="group" aria-label="Qadamlar">
                    {steps.map((item, at) => (
                        <button
                            key={item.id}
                            type="button"
                            onClick={() => goTo(at)}
                            aria-label={`${at + 1}-qadam`}
                            aria-current={at === index ? "step" : undefined}
                            className="group relative h-4 flex-1 cursor-pointer"
                        >
                            <span className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 overflow-hidden rounded-full bg-line transition-[height] group-hover:h-2">
                                <span
                                    className="block h-full rounded-full bg-tone"
                                    style={{
                                        width: `${at < index || (at === index && finished) ? 100 : at === index ? progress * 100 : 0}%`,
                                    }}
                                />
                            </span>
                        </button>
                    ))}
                </div>

                <div className="mt-2.5 flex flex-wrap items-center gap-2 sm:gap-3">
                    <div className="flex items-center gap-1.5">
                        <ControlButton label="Boshidan" onClick={() => goTo(0)}>
                            <RotateCcw size={16} aria-hidden />
                        </ControlButton>
                        <ControlButton label="Oldingi qadam (←)" onClick={() => goTo(index - 1)} disabled={index === 0}>
                            <ChevronLeft size={19} aria-hidden />
                        </ControlButton>
                        <button
                            type="button"
                            onClick={toggle}
                            aria-label={playing ? "To'xtatish (bo'sh joy)" : "Davom ettirish (bo'sh joy)"}
                            title={playing ? "To'xtatish (bo'sh joy)" : "Ijro etish (bo'sh joy)"}
                            className="grid size-11 place-items-center rounded-full bg-tone text-white shadow-[0_8px_20px_-8px_var(--tone)] transition-transform hover:scale-105 active:scale-95"
                        >
                            {playing ? (
                                <Pause size={19} fill="currentColor" aria-hidden />
                            ) : (
                                <Play size={19} className="translate-x-px" fill="currentColor" aria-hidden />
                            )}
                        </button>
                        <ControlButton label="Keyingi qadam (→)" onClick={() => goTo(index + 1)} disabled={index === last}>
                            <ChevronRight size={19} aria-hidden />
                        </ControlButton>
                        {withAudio && (
                            <ControlButton label={muted ? "Ovozni yoqish" : "Ovozni o'chirish"} onClick={() => setMuted((value) => !value)}>
                                {muted ? <VolumeX size={16} aria-hidden /> : <Volume2 size={16} aria-hidden />}
                            </ControlButton>
                        )}
                    </div>

                    <span className="text-[13px] tabular-nums text-muted">
                        <b className="font-semibold text-text">{index + 1}</b> / {total}
                        <span className="ml-2 hidden text-faint sm:inline">{Math.round(overall)}%</span>
                    </span>

                    <div className="ml-auto flex items-center gap-1.5">
                        <button
                            type="button"
                            onClick={() => setSheet(true)}
                            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line px-3.5 text-[13px] font-medium text-muted transition-colors hover:bg-surface hover:text-text"
                        >
                            <FileText size={15} aria-hidden />
                            Dars matni
                        </button>
                        {lesson.quiz.length > 0 && (
                            <a
                                href="#test"
                                className="hidden h-9 items-center gap-1.5 rounded-full bg-tone-soft px-3.5 text-[13px] font-medium text-tone-text transition-opacity hover:opacity-85 sm:inline-flex"
                            >
                                <ListChecks size={15} aria-hidden />
                                Testga o&apos;tish
                            </a>
                        )}
                    </div>
                </div>
            </div>

            {/* ------------------------------------------------ Subtitr */}
            <div className="mt-3 rounded-2xl border border-line bg-raised px-4 py-4 sm:px-6 sm:py-5" aria-live="off">
                <div className="mb-2 flex items-center gap-2 text-[11.5px] font-medium uppercase tracking-[0.1em] text-faint">
                    <span className={cn("size-1.5 rounded-full", playing ? "animate-pulse bg-tone" : "bg-line")} />
                    {withAudio ? "Ovozli tushuntirish" : "Tushuntirish (ovozsiz — o'zingiz o'qing)"}
                </div>
                <p className="text-[15.5px] leading-[1.75] sm:text-[17px]">
                    {words.map((word, at) => (
                        <span
                            key={at}
                            className={cn(
                                "rounded-[5px] px-[1px] transition-colors duration-150",
                                spoken === -1 || at < spoken
                                    ? "text-text"
                                    : at === spoken
                                        ? "bg-tone-soft font-medium text-tone-text"
                                        : "text-muted",
                            )}
                        >
                            {word}{" "}
                        </span>
                    ))}
                </p>
            </div>

            {sheet && (
                <TranscriptSheet
                    lesson={lesson}
                    current={index}
                    onClose={() => setSheet(false)}
                    onPick={(at) => {
                        setSheet(false);
                        goTo(at);
                    }}
                />
            )}
        </section>
    );
}

function ControlButton({
    label,
    disabled,
    onClick,
    children,
}: {
    label: string;
    disabled?: boolean;
    onClick: () => void;
    children: ReactNode;
}) {
    return (
        <button
            type="button"
            onClick={onClick}
            disabled={disabled}
            aria-label={label}
            title={label}
            className="grid size-9 place-items-center rounded-full text-muted transition-colors hover:bg-surface hover:text-text disabled:pointer-events-none disabled:opacity-35"
        >
            {children}
        </button>
    );
}

/** «Dars matni»: butun dars yozuvi, joriy qadam ajratilgan, bosilsa o'sha qadamga o'tadi. */
function TranscriptSheet({
    lesson,
    current,
    onClose,
    onPick,
}: {
    lesson: LessonDetail;
    current: number;
    onClose: () => void;
    onPick: (index: number) => void;
}) {
    const listRef = useRef<HTMLOListElement>(null);

    useEffect(() => {
        // Joriy qadam ro'yxat o'rtasida — faqat ro'yxat suriladi, sahifa joyida qoladi
        const list = listRef.current;
        const item = list?.children[current] as HTMLElement | undefined;
        if (list && item) list.scrollTop = item.offsetTop - list.clientHeight / 2 + item.clientHeight / 2;
        const previous = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        return () => {
            document.body.style.overflow = previous;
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
                    {lesson.steps.map((item, at) => (
                        <li key={item.id}>
                            <button
                                type="button"
                                onClick={() => onPick(at)}
                                className={cn(
                                    "w-full rounded-xl border px-4 py-3 text-left transition-colors",
                                    at === current
                                        ? "border-tone-line bg-tone-soft"
                                        : "border-transparent hover:bg-surface",
                                )}
                            >
                                <span className="flex items-center gap-2 text-[12px] font-medium text-faint">
                                    <span
                                        className={cn(
                                            "grid size-5 place-items-center rounded-full text-[11px]",
                                            at === current ? "bg-tone text-white" : "bg-surface text-muted",
                                        )}
                                    >
                                        {at + 1}
                                    </span>
                                    {item.board.heading || `${at + 1}-qadam`}
                                </span>
                                <span
                                    className={cn(
                                        "mt-1.5 block text-[14px] leading-relaxed",
                                        at === current ? "text-text" : "text-muted",
                                    )}
                                >
                                    {item.narration}
                                </span>
                            </button>
                        </li>
                    ))}
                </ol>
            </aside>
        </div>,
        document.body,
    );
}
