"use client";

import { useEffect, useRef } from "react";

import { flattenStory, unfoldStory } from "@/components/home/qogoz/bus";
import type { DistrictStat } from "@/lib/types";

import { osmonBus } from "./bus";

declare global {
    interface Window {
        /** Tekshiruv uchun: birinchi 3D kadr chizildi */
        __osmonReady?: boolean;
    }
}

/**
 * Bosh sahifa ortidagi 3D sahna: «Samarqand koinotdan».
 *
 * Avval matn va CSS bilan chizilgan tun ko'rinadi, 3D kod esa sahifa
 * tayyor bo'lgach alohida yuklanadi — sahifaning ochilishini kutdirmaydi.
 * WebGL bo'lmasa yoki juda sekin bo'lsa, o'sha CSS tun qolaveradi.
 */
export function OsmonStage({ districts }: { districts: readonly DistrictStat[] }) {
    const canvas = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        osmonBus.districts = districts;
    }, [districts]);

    useEffect(() => {
        const element = canvas.current;
        if (!element) return;
        let isGone = false;
        let stop: (() => void) | undefined;
        unfoldStory();

        async function launch(target: HTMLCanvasElement) {
            const { Engine } = await import("./engine/engine");
            if (isGone) return;
            const engine = new Engine(target, {
                isReduced: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
                onReady: () => {
                    target.dataset.ready = "";
                    window.__osmonReady = true;
                },
                onFail: () => {
                    delete target.dataset.ready;
                    flattenStory();
                },
            });
            stop = () => engine.stop();
            await engine.start();
        }

        const begin = () => {
            launch(element).catch((error: unknown) => {
                // Sahna — bezak: chizilmasa ham sahifa to'liq ishlaydi, CSS tun qoladi
                console.warn("3D sahna ochilmadi:", error);
                stop?.();
                flattenStory();
            });
        };
        const hasIdle = "requestIdleCallback" in window;
        const handle = hasIdle ? window.requestIdleCallback(begin, { timeout: 1200 }) : window.setTimeout(begin, 200);

        return () => {
            isGone = true;
            if (hasIdle) window.cancelIdleCallback(handle);
            else window.clearTimeout(handle);
            stop?.();
        };
    }, []);

    return (
        <div aria-hidden className="osmon">
            <canvas ref={canvas} className="osmon-canvas" />
        </div>
    );
}
