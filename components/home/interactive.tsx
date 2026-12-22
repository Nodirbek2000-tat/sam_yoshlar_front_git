"use client";

import Link from "next/link";
import type { PointerEvent, ReactNode } from "react";

/**
 * Bosh sahifaning qo'lga «javob beradigan» tugmasi — kutubxonasiz.
 *
 * MagneticLink — kursor yaqinlashganda tugma unga tortiladi, qo'yib
 *                yuborilganda prujina bilan joyiga qaytadi.
 *
 * Harakat CSS o'tishlari bilan: JS faqat kursor joyini o'zgaruvchiga yozadi,
 * React qayta chizilmaydi. Faqat sichqonchada ishlaydi (telefonda keraksiz).
 */

/** Prujinaga o'xshash — biroz oshib, joyiga qaytadi */
const SPRING = "cubic-bezier(0.34, 1.56, 0.64, 1)";

function motionAllowed(event: PointerEvent) {
    return (
        event.pointerType === "mouse" &&
        !window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
}

export function MagneticLink({
    href,
    className,
    children,
    strength = 0.28,
}: {
    href: string;
    className?: string;
    children: ReactNode;
    strength?: number;
}) {
    function onMove(event: PointerEvent<HTMLDivElement>) {
        if (!motionAllowed(event)) return;
        const element = event.currentTarget;
        const rect = element.getBoundingClientRect();
        element.style.translate = `${(event.clientX - rect.left - rect.width / 2) * strength}px ${
            (event.clientY - rect.top - rect.height / 2) * strength
        }px`;
    }

    function onLeave(event: PointerEvent<HTMLDivElement>) {
        event.currentTarget.style.translate = "0px 0px";
    }

    return (
        <div
            onPointerMove={onMove}
            onPointerLeave={onLeave}
            className="inline-flex transition-[translate,scale] duration-500 active:scale-95"
            style={{ transitionTimingFunction: SPRING }}
        >
            <Link href={href} className={className}>
                {children}
            </Link>
        </div>
    );
}

/**
 * Sahifaning uzoq pastiga havola. Ko'rilmagan bo'limlarning balandligi taxminiy
 * turadi (`cv-auto`), shuning uchun yo'lga chiqishdan oldin hammasi o'lchanadi —
 * aks holda sahifa kerakli joydan o'tib ketadi.
 */
export function FarLink({ href, className, children }: { href: `#${string}`; className?: string; children: ReactNode }) {
    const measureAll = () => {
        const { classList } = document.documentElement;
        classList.add("cv-all");
        window.addEventListener("scrollend", () => classList.remove("cv-all"), { once: true });
    };
    return (
        <Link href={href} className={className} onClick={measureAll}>
            {children}
        </Link>
    );
}
