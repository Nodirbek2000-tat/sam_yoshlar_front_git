import { cn } from "@/lib/cn";
import type { LessonBoard } from "@/lib/types";

import { BoardIcon } from "./board-icons";
import { handFont } from "./hand-font";
import styles from "./lesson.module.css";

/** Bandlar navbat bilan shu ohanglarda — doska rang-barang, lekin tartibli */
const ITEM_TONES = ["tone-emerald", "tone-violet", "tone-amber", "tone-blue"] as const;

/**
 * Doskaning bitta qadami: qo'lda yozilgan sarlavha, yashil izoh va
 * ikonkali bandlar. Ota komponent qadam almashganda `key` beradi —
 * shunda animatsiyalar har safar boshidan o'ynaydi.
 *
 * `shown` — nechta band ko'rinib turibdi (ovoz bilan birga ochilib boradi).
 */
export function Whiteboard({
    board,
    fallback,
    shown,
}: {
    board: LessonBoard;
    /** Doskada sarlavha bo'lmasa — dars nomi */
    fallback: string;
    shown: number;
}) {
    const heading = board.heading?.trim() || fallback;
    const items = (board.items ?? []).filter((item) => item.label?.trim()).slice(0, 4);

    return (
        <div className={cn(handFont.className, "flex h-full flex-col")}>
            <div className="relative inline-block max-w-full self-start pr-2">
                <h2
                    className={cn(
                        // Sahifadagi `h2` umumiy shriftini bosib o'tadi
                        handFont.className,
                        styles.write,
                        "text-[2.1rem] font-bold leading-[1.05] sm:text-[2.7rem] md:text-[3.1rem]",
                    )}
                >
                    {heading}
                </h2>
                <svg
                    viewBox="0 0 240 14"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                    className="mt-0.5 h-3 w-full text-[oklch(62%_0.14_162)] sm:h-3.5"
                >
                    <path
                        d="M3 9 C 40 3, 78 12, 118 7 S 196 3, 237 8"
                        pathLength={1}
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="3.2"
                        strokeLinecap="round"
                        className={styles.stroke}
                    />
                </svg>
            </div>

            {board.note?.trim() && (
                <p className={cn(styles.rise, styles.note, "mt-3 max-w-2xl text-[1.35rem] font-medium leading-snug sm:text-[1.6rem]")}>
                    {board.note}
                </p>
            )}

            {items.length > 0 && (
                <ul className="mt-5 grid gap-3 sm:mt-7 sm:grid-cols-2 sm:gap-x-6 sm:gap-y-4">
                    {items.map((item, index) => (
                        <li
                            key={`${index}-${item.label}`}
                            className={cn(
                                styles.item,
                                index < shown && styles.itemOn,
                                ITEM_TONES[index % ITEM_TONES.length],
                                "flex items-center gap-3",
                            )}
                        >
                            <span className="grid size-11 shrink-0 place-items-center rounded-full border-2 border-tone-line bg-tone-soft text-tone-text shadow-[0_2px_0_var(--tone-line)] sm:size-13">
                                <BoardIcon name={item.icon} size={22} strokeWidth={2} />
                            </span>
                            <span className="min-w-0">
                                <span className="block text-[1.35rem] font-semibold leading-tight sm:text-[1.55rem]">
                                    {item.label}
                                </span>
                                <svg viewBox="0 0 120 8" preserveAspectRatio="none" aria-hidden="true" className="h-1.5 w-20 text-tone">
                                    <path
                                        d="M2 5 C 30 2, 60 7, 118 3"
                                        pathLength={1}
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="2.4"
                                        strokeLinecap="round"
                                        className={styles.tick}
                                    />
                                </svg>
                            </span>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
