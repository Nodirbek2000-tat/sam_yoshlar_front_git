import { cn } from "@/lib/cn";

import styles from "./lesson.module.css";

/**
 * Doska yonidagi yordamchi robot — o'zimizning chizma (inline SVG).
 *
 * Ovoz o'ynayotganda «gapiradi»: og'zi ochilib-yopiladi, boshi qimirlaydi,
 * qo'li doskaga ishora qiladi, antennasi yonadi. Jim turganda faqat ko'zini
 * pirpiratadi.
 */
export function LessonRobot({ talking, className }: { talking: boolean; className?: string }) {
    return (
        <svg
            viewBox="0 0 120 140"
            aria-hidden="true"
            className={cn(styles.robot, talking && styles.talking, className)}
        >
            {/* Qo'l — doskaga ishora */}
            <g className={styles.arm}>
                <path
                    d="M36 100 C 24 98, 16 90, 12 80"
                    fill="none"
                    stroke="var(--robot-line)"
                    strokeWidth="5"
                    strokeLinecap="round"
                />
                <circle cx="11" cy="77" r="6" fill="var(--robot-shell)" stroke="var(--robot-line)" strokeWidth="2.5" />
            </g>

            {/* Tana */}
            <rect x="52" y="83" width="16" height="9" rx="3" fill="var(--robot-line)" />
            <rect
                x="34"
                y="90"
                width="52"
                height="40"
                rx="15"
                fill="var(--robot-shell)"
                stroke="var(--robot-line)"
                strokeWidth="2.5"
            />
            <circle cx="60" cy="109" r="7" className={styles.light} />
            <path d="M47 121h26" stroke="var(--robot-line)" strokeWidth="2.5" strokeLinecap="round" opacity="0.35" />
            <path
                d="M86 104 C 96 106, 101 113, 102 121"
                fill="none"
                stroke="var(--robot-line)"
                strokeWidth="5"
                strokeLinecap="round"
            />

            {/* Bosh */}
            <g className={styles.head}>
                <path d="M60 23V11" stroke="var(--robot-line)" strokeWidth="2.5" strokeLinecap="round" />
                <circle cx="60" cy="8" r="5.5" className={styles.light} stroke="var(--robot-line)" strokeWidth="2" />
                <rect x="9" y="44" width="11" height="22" rx="5" fill="var(--robot-accent)" />
                <rect x="100" y="44" width="11" height="22" rx="5" fill="var(--robot-accent)" />
                <rect
                    x="17"
                    y="22"
                    width="86"
                    height="64"
                    rx="24"
                    fill="var(--robot-shell)"
                    stroke="var(--robot-line)"
                    strokeWidth="2.5"
                />
                {/* Ekran-yuz */}
                <rect x="27" y="32" width="66" height="44" rx="16" fill="var(--robot-screen)" />
                <rect x="33" y="36" width="22" height="5" rx="2.5" fill="#ffffff" opacity="0.12" />
                <rect x="40" y="45" width="10" height="13" rx="5" fill="var(--robot-glow)" className={styles.eye} />
                <rect x="70" y="45" width="10" height="13" rx="5" fill="var(--robot-glow)" className={styles.eye} />
                <circle cx="37" cy="62" r="3.5" fill="oklch(72% 0.14 20)" opacity="0.55" />
                <circle cx="83" cy="62" r="3.5" fill="oklch(72% 0.14 20)" opacity="0.55" />
                <rect x="52" y="64" width="16" height="4" rx="2" fill="var(--robot-glow)" className={styles.mouth} />
            </g>
        </svg>
    );
}
