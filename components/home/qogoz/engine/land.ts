import type { Gl, Program, ProgramBank } from "@/components/home/osmon/engine/gl";
import { normalize, randomFrom, type Vec3 } from "@/components/home/osmon/engine/math";

import { LAND } from "./plan";
import type { QogozProgram } from "./shaders";

/** Yer: bir marta tayyorlanadigan rasmlari, to'ri va ustidagi o't-gullar. */

export interface LandImages {
    readonly height: WebGLTexture;
    readonly surface: WebGLTexture;
    readonly detail: WebGLTexture;
}

type Pause = () => Promise<void>;

const STRIPS = 24;

export async function bakeLand(gl: Gl, bank: ProgramBank<QogozProgram>, size: number, pause: Pause, isGone: () => boolean): Promise<LandImages> {
    const empty = gl.createVertexArray();
    const framebuffer = gl.createFramebuffer();
    /** Rasm yo'l-yo'l chiziladi: bir yo'l bir necha millisekund, sahifa qotmaydi */
    const paint = async (side: number, wrap: number, isExact: boolean, program: () => Program) => {
        const texture = blank(gl, side, wrap, isExact);
        for (let strip = 0; strip < STRIPS && !isGone(); strip++) {
            gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
            gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
            gl.viewport(0, 0, side, side);
            gl.disable(gl.BLEND);
            gl.disable(gl.DEPTH_TEST);
            gl.enable(gl.SCISSOR_TEST);
            gl.scissor(0, Math.floor((side * strip) / STRIPS), side, Math.ceil(side / STRIPS) + 1);
            program();
            gl.bindVertexArray(empty);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
            gl.disable(gl.SCISSOR_TEST);
            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
            gl.flush();
            await pause();
        }
        if (!isExact && !isGone()) {
            gl.bindTexture(gl.TEXTURE_2D, texture);
            gl.generateMipmap(gl.TEXTURE_2D);
        }
        return texture;
    };
    const height = await paint(size, gl.CLAMP_TO_EDGE, true, () => bank.get("height"));
    const surface = await paint(size, gl.CLAMP_TO_EDGE, false, () => bank.get("surface").texture("uHeight", gl.TEXTURE_2D, height));
    const detail = await paint(1024, gl.REPEAT, false, () => bank.get("detail"));
    gl.deleteFramebuffer(framebuffer);
    gl.deleteVertexArray(empty);
    return { height, surface, detail };
}

/** `isExact` — qiymatlar aralashtirilmasdan, bittalab o'qiladi. */
function blank(gl: Gl, side: number, wrap: number, isExact: boolean) {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texStorage2D(gl.TEXTURE_2D, isExact ? 1 : Math.floor(Math.log2(side)) + 1, gl.RGBA8, side, side);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, isExact ? gl.NEAREST : gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, isExact ? gl.NEAREST : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    const sharp = isExact ? null : gl.getExtension("EXT_texture_filter_anisotropic");
    if (sharp) {
        const max: number = gl.getParameter(sharp.MAX_TEXTURE_MAX_ANISOTROPY_EXT);
        gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, max));
    }
    return texture;
}

/** Yer to'ri: markazdan halqa-halqa. Tog'lar turgan joyda halqalar zich — cho'qqilar silliq chiqadi. */
export function buildLand(sides: number, rows: number) {
    const reach = LAND.size * 0.49;
    const radius = (row: number) => {
        const t = row / rows;
        return reach * (0.42 * t + 0.58 * t * t);
    };
    const points = Array.from({ length: (rows + 1) * sides }, (_, n) => {
        const [row, side] = [Math.floor(n / sides), n % sides];
        const angle = ((side + (row % 2) * 0.5) / sides) * Math.PI * 2;
        return [Math.cos(angle) * radius(row), Math.sin(angle) * radius(row)];
    });
    const indices = new Uint32Array(rows * sides * 6);
    for (let row = 0; row < rows; row++) {
        for (let side = 0; side < sides; side++) {
            const next = (side + 1) % sides;
            const [a, b, c, d] = [row * sides + side, row * sides + next, (row + 1) * sides + next, (row + 1) * sides + side];
            indices.set(row % 2 ? [a, b, c, a, c, d] : [a, b, d, b, c, d], (row * sides + side) * 6);
        }
    }
    return { data: new Float32Array(points.flat()), indices };
}

/* ---------------------------------- o't va gullar ---------------------------------- */

const BLADES = 5;

/** Bir tup o't: (yon tomoni, balandligi 0..1, nechanchi barg) */
export const TUFT = new Float32Array(
    Array.from({ length: BLADES }, (_, i) => [
        [-1, 0, i], [1, 0, i], [0.72, 0.5, i],
        [-1, 0, i], [0.72, 0.5, i], [-0.72, 0.5, i],
        [-0.72, 0.5, i], [0.72, 0.5, i], [0, 1, i],
    ]).flat(2),
);

/** Tup joyi (0..1 katakda) 2, urug'i va kattaligi */
export function scatterSpots(count: number, seed: number) {
    const random = randomFrom(seed);
    // Tekis sochiladi: har katakda bittadan, joyi tasodifiy
    const side = Math.ceil(Math.sqrt(count));
    const spots = Array.from({ length: side * side }, (_, i) => [((i % side) + random()) / side, (Math.floor(i / side) + random()) / side, random(), 0.72 + random() * 0.56]);
    // Aralash tartib: kuchsiz qurilmada ro'yxatning faqat boshi chizilsa ham maydon tekis siyraklashadi
    const order = spots.map((spot) => ({ spot, key: random() })).sort((a, b) => a.key - b.key);
    return new Float32Array(order.flatMap(({ spot }) => spot));
}

/** Lolaqizg'aldoq: poya va to'rtta egik gulbarg. Joy 3, qism (0 poya, 1 gul), yuzasi 3. */
export const POPPY_SIZES = [4, 3] as const;

export function buildPoppy() {
    const data: number[] = [];
    const put = ([x, y, z]: Vec3, part: number, face: Vec3) => data.push(x, y, z, part, ...face);
    for (const turn of [0, Math.PI / 2]) {
        const [c, s] = [Math.cos(turn) * 0.011, Math.sin(turn) * 0.011];
        const face: Vec3 = [Math.sin(turn), 0, Math.cos(turn)];
        for (const [side, y] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]]) put([c * side, y, s * side], 0, face);
    }
    const [across, along] = [3, 2];
    for (let petal = 0; petal < 4; petal++) {
        const isInner = petal % 2;
        /** u — yon tomonga (−1..1), v — o'zagidan chetiga (0..1) */
        const at = (u: number, v: number): Vec3 => {
            const angle = (petal / 4) * Math.PI * 2 + u * 0.95 * (0.55 + 0.45 * v);
            const radius = (0.012 + 0.165 * Math.sin(v * 1.35)) * (1 - 0.13 * u * u * v);
            const cup = 0.035 + 0.135 * v ** 1.7 + 0.016 * Math.sin(u * 5 + petal) * v - isInner * 0.008;
            return [Math.cos(angle) * radius, cup, Math.sin(angle) * radius];
        };
        const face = (u: number, v: number): Vec3 => {
            const [x, y, z] = at(u, v);
            return normalize([-x * 5, 0.55 + y, -z * 5]);
        };
        for (let i = 0; i < across; i++) {
            for (let j = 0; j < along; j++) {
                const spot = (di: number, dj: number) => [((i + di) / across) * 2 - 1, (j + dj) / along] as const;
                for (const [u, v] of [spot(0, 0), spot(1, 0), spot(1, 1), spot(0, 0), spot(1, 1), spot(0, 1)]) put(at(u, v), 1, face(u, v));
            }
        }
    }
    return new Float32Array(data);
}
