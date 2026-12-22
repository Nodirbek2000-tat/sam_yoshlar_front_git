import { randomFrom } from "@/components/home/osmon/engine/math";

import { CROWN } from "./tree";

/** Qog'oz qushlar galasi: finalda daraxt tojidan uchib chiqib, nomni yozadi. */

/** Kichik qush: joy 3 va qanot belgisi (0 — tana, ±1 — qanot uchi). x — oldinga. */
export const BIRD = new Float32Array([
    // tana
    0.5, 0.06, 0, 0, -0.1, 0, 0.1, 0, -0.1, 0, -0.1, 0,
    -0.1, 0, 0.1, 0, -0.62, 0.1, 0, 0, -0.1, 0, -0.1, 0,
    // qanotlar
    0.2, 0.02, 0.05, 0, -0.26, 0.02, 0.05, 0, -0.1, 0.02, 0.82, 1,
    0.2, 0.02, -0.05, 0, -0.1, 0.02, -0.82, -1, -0.26, 0.02, -0.05, 0,
]);

const NAME = ["SAMARQAND", "YOSHLARI"] as const;
/** Yozuv kengligi (sahna birligida) — kamera bilan birga tanlangan */
export const NAME_WIDTH = 47;

/** Har qush: uchib chiqadigan joyi 3, yozuvdagi joyi 3, urug' 1 */
export function buildFlock(count: number) {
    const random = randomFrom(2026);
    const spots = nameSpots(count, random);
    return new Float32Array(
        spots.flatMap(([x, y]) => {
            const angle = random() * Math.PI * 2;
            const radius = CROWN.radius * Math.sqrt(random());
            const [cx, cy, cz] = CROWN.center;
            return [cx + Math.cos(angle) * radius, cy + (random() - 0.42) * CROWN.radius, cz + Math.sin(angle) * radius, x, y, (random() - 0.5) * 0.7, random()];
        }),
    );
}

/** Nom oddiy matn qilib chiziladi, qushlar esa uning bo'yalgan joylaridan o'rin oladi. */
function nameSpots(count: number, random: () => number): (readonly [number, number])[] {
    const [width, height] = [940, 330];
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const pen = canvas.getContext("2d", { willReadFrequently: true });
    if (!pen) return [];
    const family = getComputedStyle(document.body).getPropertyValue("--font-display").trim() || "sans-serif";
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    NAME.forEach((line, i) => {
        pen.font = `800 148px ${family}`;
        const fit = Math.min(1, (width * 0.98) / pen.measureText(line).width);
        pen.font = `800 ${Math.floor(148 * fit)}px ${family}`;
        pen.fillText(line, width / 2, height * (0.27 + i * 0.5));
    });
    const ink = pen.getImageData(0, 0, width, height).data;
    const filled: number[] = [];
    for (let i = 0; i < width * height; i++) if (ink[i * 4 + 3] > 140) filled.push(i);
    if (!filled.length) return [];

    // Tekis sepiladi: maydon teng bo'laklarga bo'linadi, har biridan bitta nuqta olinadi
    const cell = Math.sqrt(filled.length / count);
    const taken = new Map<string, number>();
    filled.forEach((place) => {
        const key = `${Math.floor((place % width) / cell)}:${Math.floor(Math.floor(place / width) / cell)}`;
        if (!taken.has(key) || random() < 0.3) taken.set(key, place);
    });
    const unit = NAME_WIDTH / width;
    return [...taken.values()].map((place) => [((place % width) - width / 2) * unit, (height / 2 - Math.floor(place / width)) * unit] as const);
}
