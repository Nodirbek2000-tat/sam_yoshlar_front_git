import { cross, lerp, normalize, randomFrom, type Vec3 } from "@/components/home/osmon/engine/math";

import { add, scale, sub } from "./kit";

/**
 * Tut daraxti: urug'dan o'sadi, to'rt faslni ko'rsatadi.
 * Tut bejiz emas — Samarqand qog'ozi ham, ipak ham shu daraxtdan boshlanadi.
 */

/** Yog'och: joy 3, shoxning boshlangan nuqtasi 3, (o'sish vaqti, davomi) 2, yuzasi 3 */
export const WOOD_SIZES = [3, 3, 2, 3] as const;
/** Barglar to'pining o'rtasi va yarim kengligi — qushlar ham shu yerdan uchib chiqadi */
export const CROWN = { center: [0, 6.1, 0] as Vec3, radius: 4.6 } as const;

interface Branch {
    readonly from: Vec3;
    /** Shox to'g'ri emas: o'rtasi shu nuqtaga tortilib egiladi */
    readonly bow: Vec3;
    readonly to: Vec3;
    readonly thick: number;
    readonly thin: number;
    readonly depth: number;
    readonly birth: number;
    readonly span: number;
}

const DEPTH = 6;
const NARROW = 0.68;

/** Barglar: joy 3, urug', o'sish vaqti, o'lcham */
export function buildTree(leafCount: number) {
    const random = randomFrom(1370);
    const branches: Branch[] = [];

    const grow = (from: Vec3, direction: Vec3, length: number, radius: number, depth: number, birth: number) => {
        const span = 0.17 * 0.9 ** depth;
        const to = add(from, scale(direction, length));
        const [side, front] = basis(direction);
        const sag = (random() - 0.5) * 0.22 * length;
        const bow = add(add(scale(add(from, to), 0.5), scale(side, sag)), scale(front, (random() - 0.5) * 0.22 * length));
        branches.push({ from, bow, to, thick: radius, thin: radius * NARROW, depth, birth, span });
        if (depth >= DEPTH) return;
        const count = depth === 0 ? 4 : depth < 3 ? 3 : 2;
        const start = random() * Math.PI * 2;
        // Davomi egilgan shoxning uchidagi yo'nalishdan ketadi — bo'g'inda sinmaydi
        const ahead = normalize(sub(to, bow));
        for (let i = 0; i < count; i++) {
            const turn = start + (i / count) * Math.PI * 2 + (random() - 0.5) * 0.6;
            const spread = 0.42 + random() * 0.36;
            const out = add(scale(side, Math.cos(turn)), scale(front, Math.sin(turn)));
            const bent = add(add(scale(ahead, Math.cos(spread)), scale(out, Math.sin(spread))), [0, 0.12, 0]);
            grow(to, normalize(bent), length * (0.7 + random() * 0.16), radius * NARROW, depth + 1, birth + span * 0.8);
        }
    };
    grow([0, -0.25, 0], [0.04, 1, 0.03], 2.5, 0.42, 0, 0);

    const last = Math.max(...branches.map(({ birth, span }) => birth + span));
    const wood = branches.flatMap((branch) => bark(branch, last));
    const twigs = branches.filter(({ depth }) => depth >= DEPTH - 1);
    const leaves = Array.from({ length: leafCount }, () => {
        const twig = twigs[Math.floor(random() * twigs.length)];
        const t = 0.1 + random() * 1.05;
        const near = (axis: 0 | 1 | 2) => lerp(twig.from[axis], twig.to[axis], t) + (random() - 0.5) * 0.56;
        return [near(0), near(1), near(2), random(), (twig.birth + twig.span * t) / last, 0.13 + random() * 0.11];
    }).flat();
    return { wood: new Float32Array(wood), leaves: new Float32Array(leaves) };
}

function basis(direction: Vec3): readonly [Vec3, Vec3] {
    const side = normalize(cross(direction, Math.abs(direction[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0]));
    return [side, cross(side, direction)];
}

/** Shoxning po'stlog'i: egri o'q bo'ylab halqalar, ildiz tomonda yerga yoyiladi. */
function bark({ from, bow, to, thick, thin, depth, birth, span }: Branch, last: number): number[] {
    const sides = depth < 2 ? 12 : depth < 4 ? 7 : 5;
    const steps = depth === 0 ? 7 : depth < 4 ? 4 : 2;
    const [side, front] = basis(normalize(sub(to, from)));
    const rings = Array.from({ length: steps + 1 }, (_, step) => {
        const t = step / steps;
        const center = add(add(scale(from, (1 - t) ** 2), scale(bow, 2 * t * (1 - t))), scale(to, t * t));
        const flare = depth === 0 ? 1 + 1.15 * Math.exp(-t * 7) : 1;
        return Array.from({ length: sides }, (__, i) => {
            const angle = (i / sides) * Math.PI * 2;
            // Tana qirrali: ildizlar yo'g'onlashgan joylarda bo'rtib chiqadi
            const knot = depth === 0 ? 1 + 0.16 * Math.sin(angle * 5 + 0.6) * Math.exp(-t * 3.2) + 0.05 * Math.sin(angle * 3 + t * 5) : 1;
            const face = add(scale(side, Math.cos(angle)), scale(front, Math.sin(angle)));
            return { at: add(center, scale(face, lerp(thick, thin, t) * flare * knot)), face };
        });
    });
    const vertex = ({ at, face }: { at: Vec3; face: Vec3 }) => [...at, ...from, birth / last, span / last, ...face];
    return rings.slice(0, -1).flatMap((low, step) => {
        const high = rings[step + 1];
        return low.flatMap((point, i) => {
            const next = (i + 1) % sides;
            return [point, low[next], high[next], point, high[next], high[i]].flatMap(vertex);
        });
    });
}
