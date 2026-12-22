import { createLayout, ProgramBank, type Gl, type Layout, type Program } from "@/components/home/osmon/engine/gl";
import { clamp01, cross, damp, lerp, lookAt, multiply, normalize, perspective, ramp, smooth, viewMatrix, type Frame, type Mat4, type Vec3 } from "@/components/home/osmon/engine/math";

import { qogozBus, samarqandHour } from "../bus";
import { Canvas } from "./canvas";
import { BIRD, buildFlock, NAME_WIDTH } from "./flock";
import { fromAxes, heading, PAPER_SIZES, parallel, pose, slerp, spin, STILL, sub, type Quat } from "./kit";
import { bakeLand, buildLand, buildPoppy, POPPY_SIZES, scatterSpots, TUFT, type LandImages } from "./land";
import { lightAt, type Light } from "./light";
import { BIRD_VERTICES, FOLD_SIZES, SHEET_VERTICES, writeBird, writeSheet } from "./origami";
import { createGrain, Page } from "./page";
import { SOURCES, type QogozProgram } from "./shaders";
import { buildLamps, buildSilk, buildWheel, SILK_SIZES, silkAt, WHEEL_AT } from "./silk";
import { BALL_SIZE, ballAt, ballOn, birdAt, birdOn, cameraAt, FINAL_EYE, SCENE, shadowArea, SHEET_SIZE, type Beat, type Shot } from "./story";
import { buildTree, CROWN, WOOD_SIZES } from "./tree";

/**
 * Bulutlar ostidagi Samarqand: haqiqiydek yer ustida qog'ozdan bitta g'oya.
 *
 * Koinot sahnasi bilan bitta videokarta oynasida ishlaydi: kamera bulutdan
 * o'tgach shu yerdan chiziladi. Har kadrda faqat shu paytda ko'rinadigan
 * narsalar chiziladi — shuning uchun uzun hikoya ham yengil.
 */

export interface Frameup {
    readonly beat: Beat;
    readonly time: number;
    readonly seconds: number;
    readonly width: number;
    readonly height: number;
    /** Sichqoncha: −1..1 */
    readonly pointer: readonly [number, number];
    readonly isReduced: boolean;
    /** O't va gullarning qancha qismi chizilsin: 0..1 */
    readonly lushness: number;
}

interface Stage {
    readonly s: number;
    readonly time: number;
    readonly light: Light;
    readonly shot: Shot;
    readonly frame: Frame;
    readonly aspect: number;
    readonly view: Mat4;
    readonly shadowView: Mat4;
    readonly shadowSoft: number;
    readonly lushness: number;
    readonly touch: readonly [number, number, number, number];
}

const FAR = 340;
const SUN_FAR = 70;
/** Varaq ekranga qarab turgan holat: yozuv tik, yuzi kameraga */
const FACING: Quat = fromAxes([-Math.SQRT1_2, Math.SQRT1_2, 0], [0, 0, 1], [Math.SQRT1_2, Math.SQRT1_2, 0]);
const FOLDED: Quat = heading([0.93, 0, 0.36]);
const [FOLD_FROM, FOLD_TO] = [1.05, 1.68];
/** Birinchi barg shu paytda chiqadi */
const LEAVES_FROM = 4.24;
/** Kamera yerga yaqinlashganda o't va gullar chiziladi */
const GROUND_LIFE = 3.42;
/** Nom daraxt ortida, osmonda turadi */
const NAME_BACK = -12;
/** Sayt sarlavhasining bo'yi, px */
const HEADER = 64;
/** O't qoplaydigan maydon tomoni: kamera oldida, u bilan birga suriladi */
const MEADOW = { wide: 58, narrow: 40 } as const;
const BAKE = { wide: 2048, narrow: 1024 } as const;

export class Qogoz {
    private readonly bank: ProgramBank<QogozProgram>;
    private readonly canvas: Canvas;
    private readonly page: Page;
    private readonly grain: WebGLTexture;
    private readonly empty: WebGLVertexArrayObject;
    private parts: Awaited<ReturnType<Qogoz["makeParts"]>> | null = null;
    private images: LandImages | null = null;

    private readonly sheet = new Float32Array(SHEET_VERTICES * 5);
    private readonly bird = new Float32Array(BIRD_VERTICES * 5);
    private light: Light = lightAt(samarqandHour());
    private ink = 0;
    private touchPower = 0;
    private wingBeat = 0;
    private wheelTurn = 0;
    private lastPointer: readonly [number, number] = [0, 0];
    private roll: Quat = [0, 0, 0, 1];
    private lastBall: Vec3 | null = null;

    constructor(
        private readonly gl: Gl,
        private readonly isPhone: boolean,
    ) {
        this.bank = new ProgramBank(gl, SOURCES);
        this.canvas = new Canvas(gl, this.bank);
        this.page = new Page(gl);
        this.grain = createGrain(gl);
        this.empty = gl.createVertexArray();
    }

    /** Bo'lib-bo'lib quriladi: sahifa aylantirilayotganda qotib qolmasin. */
    async prepare(pause: () => Promise<void>, isGone: () => boolean) {
        while (!this.bank.collect()) {
            await new Promise((resolve) => setTimeout(resolve, 30));
            if (isGone()) return;
        }
        // Yozuv shriftlari kelmasa ham sahna ochiladi — oddiyrog'i bilan yoziladi
        const styles = getComputedStyle(document.querySelector("[data-qogoz]") ?? document.body);
        const fonts = ["--font-hand", "--font-display"].map((name) => styles.getPropertyValue(name).trim()).filter(Boolean);
        await Promise.all(fonts.map((family) => document.fonts.load(`700 40px ${family}`, "SAMARQANDg‘oya").catch(() => [])));
        await pause();
        if (isGone()) return;
        this.images = await bakeLand(this.gl, this.bank, this.isPhone ? BAKE.narrow : BAKE.wide, pause, isGone);
        if (isGone()) return;
        const parts = await this.makeParts(pause);
        if (isGone()) return;
        this.page.write(qogozBus.note);
        this.parts = parts;
        await pause();
    }

    /** Shakllar birma-bir quriladi, har biridan keyin sahifaga navbat beriladi. */
    private async makeParts(pause: () => Promise<void>) {
        const { gl, isPhone } = this;
        const land = buildLand(isPhone ? 260 : 520, isPhone ? 90 : 170);
        const ground = createLayout(gl, land.data, [2], land.indices);
        await pause();
        const tree = buildTree(isPhone ? 4200 : 11000);
        const wood = createLayout(gl, tree.wood, WOOD_SIZES);
        const leaves = instanced(gl, LEAF, [3], tree.leaves, [3, 3]);
        await pause();
        const grass = instanced(gl, TUFT, [3], scatterSpots(isPhone ? 3000 : 14000, 21), [4]);
        const poppies = instanced(gl, buildPoppy(), POPPY_SIZES, scatterSpots(isPhone ? 900 : 3400, 52), [4]);
        await pause();
        const cloth = buildSilk(isPhone ? 260 : 460, 14);
        const silk = createLayout(gl, cloth.data, SILK_SIZES, cloth.indices);
        const lamps = createLayout(gl, buildLamps(0.4, isPhone ? 14 : 24), PAPER_SIZES);
        const wheel = createLayout(gl, buildWheel(), PAPER_SIZES);
        await pause();
        const flock = instanced(gl, BIRD, [4], buildFlock(isPhone ? 900 : 1900), [3, 3, 1]);
        const ball = createLayout(gl, sphere(30, 20), [3]);
        return { land: ground, wood, leaves, grass, poppies, silk, lamps, wheel, flock, ball, sheet: moving(gl, this.sheet), bird: moving(gl, this.bird) };
    }

    /* ---------------------------------- kadr ---------------------------------- */

    draw({ beat, time, seconds, width, height, pointer, isReduced, lushness }: Frameup) {
        const { parts } = this;
        if (!parts) return;
        const { s } = beat;
        this.light = lightAt(samarqandHour());
        this.page.write(qogozBus.note);
        this.ink = isReduced ? 1 : clamp01(this.ink + seconds * 0.45);
        // Tezlik o'zgarganda qanot va g'ildirak sakramasin: burchak vaqtdan emas, qadamlardan yig'iladi
        const pass = isReduced ? 0 : seconds;
        this.wingBeat += pass * lerp(5.2, 8.4, smooth((s - 1.8) / 0.3));
        this.wheelTurn += pass * 0.55 * wheelPush(s);

        const aspect = width / height;
        const shot = cameraAt(s, aspect < 0.95);
        const [px, py] = pointer;
        const base = lookAt(shot.eye, shot.target);
        const depth = Math.hypot(...sub(shot.target, shot.eye));
        const sway = depth * 0.035;
        const eye: Vec3 = [
            shot.eye[0] + base.right[0] * px * sway,
            Math.max(0.8, shot.eye[1] + py * sway * 0.6),
            shot.eye[2] + base.right[2] * px * sway,
        ];
        const frame = lookAt(eye, shot.target);
        const view = multiply(perspective(shot.tan, aspect, 0.3, FAR, shot.shift[0], shot.shift[1]), viewMatrix(frame));

        const birdPlace = birdAt(s, time);
        const ballPlace = ballAt(s, birdPlace);
        const area = shadowArea(s, birdPlace, ballPlace);
        const { sun } = this.light;
        const from: Vec3 = [area.center[0] + sun[0] * SUN_FAR, area.center[1] + sun[1] * SUN_FAR, area.center[2] + sun[2] * SUN_FAR];
        const stage: Stage = {
            s,
            time,
            light: this.light,
            shot,
            frame,
            aspect,
            view,
            shadowView: multiply(parallel(area.radius, 1, SUN_FAR * 2), viewMatrix(lookAt(from, area.center))),
            shadowSoft: (area.radius * 2) / this.canvas.shadow.size,
            lushness,
            touch: this.touchAt(frame, shot, aspect, pointer, s, seconds),
        };

        const birdModel = this.foldBird(stage, birdPlace);
        const ballModel = this.rollBall(ballPlace, s);
        this.canvas.castShadow(() => this.cast(stage, birdModel, ballModel));
        this.canvas.paint(width, height, () => this.show(stage, birdModel, ballModel));
    }

    /** Sichqoncha ko'rsatgan joy: ipak yoki yer ustida. */
    private touchAt(frame: Frame, shot: Shot, aspect: number, pointer: readonly [number, number], s: number, seconds: number) {
        const moved = Math.hypot(pointer[0] - this.lastPointer[0], pointer[1] - this.lastPointer[1]);
        this.lastPointer = pointer;
        const isMeadow = s > SCENE.tree;
        this.touchPower = isMeadow ? 1 : clamp01(damp(this.touchPower, 0, 1.4, seconds) + moved * 5);
        const [x, y] = [(pointer[0] - shot.shift[0]) * shot.tan * aspect, (pointer[1] - shot.shift[1]) * shot.tan];
        const ray = normalize([
            frame.forward[0] + frame.right[0] * x + frame.up[0] * y,
            frame.forward[1] + frame.right[1] * x + frame.up[1] * y,
            frame.forward[2] + frame.right[2] * x + frame.up[2] * y,
        ]);
        const level = isMeadow ? 0.3 : silkAt(Math.min(1, (s < SCENE.ball ? birdOn(s) : ballOn(s)) + 0.04))[1];
        const far = (level - frame.eye[1]) / ray[1];
        const isHit = far > 0 && far < 90;
        return [frame.eye[0] + ray[0] * far, level, frame.eye[2] + ray[2] * far, isHit ? this.touchPower : 0] as const;
    }

    /* ---------------------------------- qush va sharcha ---------------------------------- */

    private foldBird({ s, time }: Stage, at: Vec3): Mat4 {
        const { gl } = this;
        const raw = clamp01((s - FOLD_FROM) / (FOLD_TO - FOLD_FROM)) * 4;
        const step = Math.min(3, Math.floor(raw));
        const t = step + smooth(raw - step);
        const isFlat = t === 0;
        if (isFlat) writeSheet(this.sheet, time, 1 - smooth((s - 0.86) / 0.17));
        else {
            const power = smooth((t - 3.2) / 0.8);
            writeBird(this.bird, t, { wing: 98 + Math.sin(this.wingBeat) * 34 * power, bend: (12 + Math.cos(this.wingBeat) * 26) * power });
        }
        gl.bindBuffer(gl.ARRAY_BUFFER, (isFlat ? this.parts?.sheet : this.parts?.bird)?.buffer ?? null);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, isFlat ? this.sheet : this.bird);

        const fly = smooth((s - 1.7) / 0.18);
        const size = SHEET_SIZE * lerp(1, 0.6, smooth((s - 1.72) / 0.5));
        const folded = slerp(FACING, FOLDED, smooth(t));
        const float = Math.sin(time * 0.8) * 0.12;
        const place: Vec3 = [at[0], at[1] + size * 0.12 * smooth(t) * (1 - fly) + float, at[2]];
        if (!fly) return pose(folded, place, size);

        // Aylantirish bilan yurgan yo'l va vaqt bilan aylangan yo'l — ikkalasidan yo'nalish chiqadi
        const next = birdAt(s + 0.012, time + 0.06);
        const last = birdAt(s - 0.012, time - 0.06);
        const way = normalize(sub(next, last));
        const later = normalize(sub(birdAt(s + 0.06, time + 0.3), next));
        const bank = Math.max(-0.7, Math.min(0.7, cross(way, later)[1] * -1.6));
        return pose(slerp(folded, heading(way, bank), fly), place, size);
    }

    /** Sharcha qancha yurgan bo'lsa, shuncha aylanadi — orqaga aylantirilsa ham. */
    private rollBall(at: Vec3, s: number): Mat4 {
        const step = this.lastBall ? sub(at, this.lastBall) : ([0, 0, 0] as const);
        this.lastBall = at;
        const way = Math.hypot(step[0], step[2]);
        if (way > 1e-4 && way < 6) this.roll = spin(this.roll, [step[2] / way, 0, -step[0] / way], way / BALL_SIZE);
        const seen = smooth((s - 1.95) / 0.1) * (1 - smooth((s - 3.965) / 0.03));
        return pose(this.roll, at, BALL_SIZE * Math.max(0.001, seen) * lerp(0.55, 1, smooth((s - 2.9) / 0.15)));
    }

    /* ---------------------------------- chizish ---------------------------------- */

    private fill(layout: Layout) {
        const { gl } = this;
        gl.bindVertexArray(layout.vao);
        if (layout.isIndexed) gl.drawElements(gl.TRIANGLES, layout.count, gl.UNSIGNED_INT, 0);
        else gl.drawArrays(gl.TRIANGLES, 0, layout.count);
    }

    private scatter(crowd: Crowd, share = 1) {
        this.gl.bindVertexArray(crowd.vao);
        this.gl.drawArraysInstanced(this.gl.TRIANGLES, 0, crowd.count, Math.round(crowd.instances * share));
    }

    private wheelModel(s: number): Mat4 {
        return pose(spin([0, 0, 0, 1], [0, 0, 1], -this.wheelTurn - wheelPush(s) * 1.4), WHEEL_AT, 1);
    }

    /** Quyosh ko'zi bilan: soya tashlaydigan narsalar. */
    private cast({ s, time, shadowView: view }: Stage, birdModel: Mat4, ballModel: Mat4) {
        const { bank, parts } = this;
        if (!parts) return;
        bank.get("foldShade").mat4("uView", view).mat4("uModel", birdModel);
        this.fill(s < FOLD_FROM ? parts.sheet : parts.bird);
        if (s > 1.95 && s < 4) {
            bank.get("ballShade").mat4("uView", view).mat4("uModel", ballModel);
            this.fill(parts.ball);
        }
        if (s > SCENE.ball) {
            bank.get("paperShade").mat4("uView", view).mat4("uModel", this.wheelModel(s));
            this.fill(parts.wheel);
        }
        if (s > 3.9) {
            this.tree(bank.get("woodShade").mat4("uView", view), s, time);
            this.fill(parts.wood);
            if (s > LEAVES_FROM) {
                this.tree(bank.get("leafShade").mat4("uView", view), s, time);
                this.scatter(parts.leaves);
            }
        }
    }

    /** Daraxt vaqti: o'sish, to'rt fasl va qayta ko'karish. */
    private tree(program: Program, s: number, time: number) {
        return program
            .float("uTime", time)
            .float("uGrow", (s - 3.95) / 0.42)
            .float("uFall", ramp(s, 4.66, 4.86))
            .float("uBack", ramp(s, 4.88, 5.04))
            .float("uSeason", seasonAt(s))
            .vec4("uCrown", ...CROWN.center, CROWN.radius);
    }

    private lit(name: QogozProgram, stage: Stage): Program {
        const { gl, canvas, grain } = this;
        const { light, frame, view, time } = stage;
        return this.bank
            .get(name)
            .mat4("uView", view)
            .float("uTime", time)
            .vec3("uEye", frame.eye)
            .vec3("uSun", light.sun)
            .vec3("uSunColor", light.sunColor)
            .vec3("uSky", light.sky)
            .vec3("uHaze", light.haze)
            .vec3("uGround", light.ground)
            .float("uNight", light.night)
            .mat4("uShadowView", stage.shadowView)
            .float("uShadowSoft", stage.shadowSoft)
            .texture("uGrain", gl.TEXTURE_2D, grain)
            .texture("uShadow", gl.TEXTURE_2D, canvas.shadow.texture);
    }

    private show(stage: Stage, birdModel: Mat4, ballModel: Mat4) {
        const { gl, parts, images } = this;
        if (!parts || !images) return;
        const { s, time, touch } = stage;

        this.showBird(stage, birdModel);
        if (s > 1.95 && s < 4) {
            this.lit("ball", stage).mat4("uModel", ballModel);
            this.fill(parts.ball);
        }
        this.showPaper(stage);
        if (s > 3.9) {
            this.tree(this.lit("wood", stage).texture("uDetail", gl.TEXTURE_2D, images.detail), s, time);
            this.fill(parts.wood);
            if (s > LEAVES_FROM) {
                this.tree(this.lit("leaf", stage), s, time);
                this.scatter(parts.leaves);
            }
        }
        const [from, to] = [ramp(s, 3.9, 4.35), ramp(s, 1.74, 2.2)];
        if (to > 0 && from < 1) {
            this.lit("silk", stage)
                .vec2("uReveal", from, to)
                .float("uRoll", s > 3.1 && s < 3.95 ? ballOn(s) : -1)
                .vec4("uTouch", ...touch);
            this.fill(parts.silk);
        }
        if (s > SCENE.name + 0.02) {
            const reach = stage.shot.tan * stage.aspect * (FINAL_EYE - NAME_BACK) * 1.62;
            // Past ekranda (yotiq telefon) sayt sarlavhasi ko'proq joy oladi: nom kichrayib, pastlaydi
            const tight = Math.min(0.2, Math.max(0, (2 * HEADER) / window.innerHeight - 0.18));
            this.lit("flock", stage)
                .float("uGather", clamp01((s - SCENE.name - 0.03) / 0.32))
                .vec4("uName", 0, 20 - tight * 9, NAME_BACK, Math.min(1, reach / NAME_WIDTH) * (1 - tight * 1.5));
            this.scatter(parts.flock);
        }
        if (s > GROUND_LIFE) this.showMeadow(stage);
        this.lit("land", stage)
            .float("uSeason", seasonAt(s))
            .texture("uHeight", gl.TEXTURE_2D, images.height)
            .texture("uSurface", gl.TEXTURE_2D, images.surface)
            .texture("uDetail", gl.TEXTURE_2D, images.detail);
        this.fill(parts.land);

        const { frame, shot, aspect } = stage;
        this.lit("sky", stage)
            .texture("uDetail", gl.TEXTURE_2D, images.detail)
            .vec3("uRight", frame.right)
            .vec3("uUp", frame.up)
            .vec3("uForward", frame.forward)
            .vec4("uLens", shot.tan * aspect, shot.tan, shot.shift[0], shot.shift[1]);
        gl.bindVertexArray(this.empty);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    /** O't va lolalar: kamera qarab turgan joy atrofida. */
    private showMeadow(stage: Stage) {
        const { gl, parts, images, isPhone } = this;
        if (!parts || !images) return;
        const { s, frame, touch } = stage;
        const [x, , z] = normalize([frame.forward[0], 0, frame.forward[2]]);
        const far = Math.max(15, Math.min(30, frame.eye[1] * 2.6 + 9));
        for (const [name, crowd] of [["grass", parts.grass], ["poppy", parts.poppies]] as const) {
            // Lola faqat bahorda ochiladi
            if (name === "poppy" && seasonAt(s) > 0.94) continue;
            this.lit(name, stage)
                .float("uSeason", seasonAt(s))
                .vec2("uAnchor", frame.eye[0] + x * far, frame.eye[2] + z * far)
                .float("uSpan", isPhone ? MEADOW.narrow : MEADOW.wide)
                .vec4("uTouch", ...touch)
                .texture("uHeight", gl.TEXTURE_2D, images.height)
                .texture("uDetail", gl.TEXTURE_2D, images.detail);
            this.scatter(crowd, stage.lushness);
        }
    }

    private showBird(stage: Stage, model: Mat4) {
        const { gl, parts } = this;
        if (!parts) return;
        this.lit("fold", stage)
            .mat4("uModel", model)
            .float("uInk", this.ink)
            .vec3("uLines", this.page.lines)
            .float("uCrease", smooth((stage.s - 1.04) / 0.1))
            .vec3("uBack", [0.05, 0.5, 0.49])
            .texture("uPage", gl.TEXTURE_2D, this.page.texture);
        this.fill(stage.s < FOLD_FROM ? parts.sheet : parts.bird);
    }

    /** Fonuslar va charxpalak — bitta shader. */
    private showPaper(stage: Stage) {
        const { parts } = this;
        const { s } = stage;
        if (!parts || s < 2) return;
        const program = this.lit("paper", stage)
            .float("uRoll", s > 3.1 ? ballOn(s) : 0)
            .float("uCut", ramp(s, 3.9, 4.35))
            .mat4("uModel", STILL);
        if (s < 4.4) this.fill(parts.lamps);
        program.float("uCut", -1).mat4("uModel", this.wheelModel(s));
        this.fill(parts.wheel);
    }

    /** Koinot yoki yer ustiga bulut pardasi tortiladi. */
    cloud(cover: number, scroll: number, time: number, width: number, height: number) {
        const { gl, light, images } = this;
        if (cover <= 0.001 || !images) return;
        const tone = (k: number, sun: number): Vec3 => {
            const raw = (i: 0 | 1 | 2) => (light.haze[i] * 0.75 + light.sky[i] * 0.55) * k + light.sunColor[i] * sun * (1 - light.night * 0.72);
            const grey = (raw(0) + raw(1) + raw(2)) / 3;
            const at = (i: 0 | 1 | 2) => {
                const c = lerp(raw(i), grey, 0.35);
                return clamp01((c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14)) ** (1 / 2.2);
            };
            return [at(0), at(1), at(2)];
        };
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        this.bank
            .get("cloud")
            .float("uCover", cover)
            .float("uDrift", scroll / Math.max(1, window.innerHeight))
            .float("uAspect", width / height)
            .float("uTime", time)
            .vec3("uTone", tone(1, 0.26))
            .vec3("uShadeTone", tone(0.44, 0.02))
            .texture("uDetail", gl.TEXTURE_2D, images.detail);
        gl.bindVertexArray(this.empty);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.disable(gl.BLEND);
    }

}

/** Sharcha yonidan o'tgach charxpalak aylana boshlaydi */
const wheelPush = (s: number) => (s > SCENE.ball ? smooth((ballOn(s) - 0.66) / 0.06) : 0);

/** 0 bahor · 1 yoz · 2 kuz · 3 qish */
function seasonAt(s: number) {
    if (s < 4.4) return 0;
    if (s > 4.88) return lerp(3, 0, ramp(s, 4.88, 4.92));
    return ramp(s, 4.44, 4.56) + ramp(s, 4.6, 4.72) + ramp(s, 4.76, 4.86);
}

/* ---------------------------------- buferlar ---------------------------------- */

/** Tut bargi: o'rtasidan sal buklangan, uchi o'tkir. x — eni, z — bo'yi */
const LEAF = new Float32Array(
    [-1, 1].flatMap((side) => [
        [0, 0, -0.62], [0.4 * side, 0.13, -0.3], [0.34 * side, 0.12, 0.16],
        [0, 0, -0.62], [0.34 * side, 0.12, 0.16], [0, -0.03, 0.72],
    ]).flat(),
);

interface Crowd {
    readonly vao: WebGLVertexArrayObject;
    readonly count: number;
    readonly instances: number;
}

/** Bitta shakl ko'p marta chiziladi: har nusxaning o'z joyi va urug'i bor. */
function instanced(gl: Gl, shape: Float32Array, shapeSizes: readonly number[], data: Float32Array, sizes: readonly number[]): Crowd {
    const { vao, count } = createLayout(gl, shape, shapeSizes);
    const stride = sizes.reduce((sum, size) => sum + size, 0);
    const first = shapeSizes.length;
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    sizes.forEach((size, i) => {
        const offset = sizes.slice(0, i).reduce((sum, value) => sum + value, 0) * 4;
        gl.enableVertexAttribArray(first + i);
        gl.vertexAttribPointer(first + i, size, gl.FLOAT, false, stride * 4, offset);
        gl.vertexAttribDivisor(first + i, 1);
    });
    gl.bindVertexArray(null);
    return { vao, count, instances: data.length / stride };
}

/** Har kadrda yangilanadigan to'r (varaq va qush). */
function moving(gl: Gl, data: Float32Array) {
    const stride = FOLD_SIZES[0] + FOLD_SIZES[1];
    const vao = gl.createVertexArray();
    const buffer = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, FOLD_SIZES[0], gl.FLOAT, false, stride * 4, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, FOLD_SIZES[1], gl.FLOAT, false, stride * 4, FOLD_SIZES[0] * 4);
    gl.bindVertexArray(null);
    return { vao, buffer, count: data.length / stride, isIndexed: false };
}

function sphere(columns: number, rows: number) {
    const point = (i: number, j: number) => {
        const [a, b] = [(i / columns) * Math.PI * 2, (j / rows) * Math.PI];
        return [Math.cos(a) * Math.sin(b), Math.cos(b), Math.sin(a) * Math.sin(b)];
    };
    const data = Array.from({ length: columns * rows }, (_, n) => {
        const [i, j] = [n % columns, Math.floor(n / columns)];
        const [a, b, c, d] = [point(i, j), point(i + 1, j), point(i + 1, j + 1), point(i, j + 1)];
        return [...a, ...b, ...c, ...a, ...c, ...d];
    });
    return new Float32Array(data.flat());
}
