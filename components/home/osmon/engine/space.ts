import { bakeTextures, type BakeSizes, type Textures } from "./bake";
import { Effects, type Extras } from "./effects";
import { createLayout, type Gl, type Layout, type ProgramBank } from "./gl";
import type { Mat4, Vec3 } from "./math";
import type { Planet } from "./planets";
import type { ProgramName } from "./shaders";
import { buildFigures, buildStars } from "./stars";

/** Kadrdagi sayyora yoki yulduz: joyi kameraga nisbatan (−z — oldinga). */
export interface Body {
    readonly planet: Planet | "yulduz";
    readonly at: Vec3;
    readonly radius: number;
    /** Yorug'lik keladigan tomon (kamera fazosida) */
    readonly light: Vec3;
    readonly fade: number;
    /** Yulduz uchun: 0 — endi yonmoqda, 1 — to'liq yongan */
    readonly life: number;
}

export interface Flare {
    readonly x: number;
    readonly y: number;
    readonly power: number;
    readonly color: Vec3;
}

/** Bitta kadr uchun umumiy ma'lumot: kamera, yorug'lik, vaqt va jismlar. */
export interface Shot {
    readonly eye: Vec3;
    readonly right: Vec3;
    readonly up: Vec3;
    readonly forward: Vec3;
    readonly tan: number;
    readonly aspect: number;
    /** Yulduzlar uchun: faqat burilish, joy hisobga olinmagan */
    readonly sky: Mat4;
    readonly sun: Vec3;
    readonly hasEarth: boolean;
    /** Tun chiroqlarining ravshanligi */
    readonly cities: number;
    readonly starlight: number;
    readonly figures: number;
    readonly time: number;
    readonly bodies: readonly Body[];
    readonly flare: Flare | null;
    readonly extras: Extras;
}

/** 0 — ekran, 1 — yog'du uchun faqat yorqin joylar */
export type Mode = 0 | 1;

type Pause = () => Promise<void>;
type Box = readonly [number, number, number, number];

/** Halqa va havo ham sig'adigan chegara (radiusga nisbatan) */
const HALO = 1.32;
const CORONA = 3.4;

/** Fazo: yulduzlar, Yer, sayyoralar va yulduz. Orqadagisi avval chiziladi. */
export class Space {
    readonly effects: Effects;
    private textures!: Textures;
    private stars!: Layout;
    private figures!: Layout;
    private empty!: WebGLVertexArrayObject;

    constructor(
        private readonly gl: Gl,
        private readonly bank: ProgramBank<ProgramName>,
        private readonly sizes: BakeSizes & { readonly stars: number },
    ) {
        this.effects = new Effects(gl, bank);
    }

    /** Bo'lib-bo'lib quriladi — sahifa shu payt ham silliq aylantiriladi. */
    async build(pause: Pause) {
        const { gl, bank, sizes } = this;
        this.empty = gl.createVertexArray();
        this.textures = await bakeTextures(gl, bank, sizes, pause);
        const now = new Date();
        this.stars = createLayout(gl, buildStars(now, sizes.stars), [3, 1, 3, 1]);
        this.figures = createLayout(gl, buildFigures(now), [3]);
    }

    draw(shot: Shot, mode: Mode, width: number, height: number) {
        const { gl } = this;
        gl.disable(gl.DEPTH_TEST);
        gl.disable(gl.CULL_FACE);
        if (mode === 0) this.drawSky(shot);
        this.drawStars(shot, mode, height);
        // Jismlar o'zidan orqadagini to'sadi, havosi esa ustiga qo'shiladi
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        if (mode === 0) this.effects.drawBehind(shot.extras, shot.tan, shot.aspect, shot.time, this.textures.skin);
        if (shot.hasEarth) this.drawEarth(shot, mode);
        for (const body of [...shot.bodies].sort((a, b) => a.at[2] - b.at[2])) {
            if (body.planet === "yulduz") this.drawSun(shot, body, mode, height);
            else this.drawPlanet(shot, body, body.planet, mode, height);
        }
        if (shot.flare) this.drawFlare(shot, shot.flare, mode);
        gl.disable(gl.BLEND);
        gl.viewport(0, 0, width, height);
    }

    private fill() {
        this.gl.bindVertexArray(this.empty);
        this.gl.drawArrays(this.gl.TRIANGLES, 0, 3);
    }

    private patch() {
        this.gl.bindVertexArray(this.empty);
        this.gl.drawArrays(this.gl.TRIANGLE_STRIP, 0, 4);
    }

    private drawSky(shot: Shot) {
        const { gl, bank, textures } = this;
        gl.disable(gl.BLEND);
        bank.get("sky")
            .vec3("uRight", shot.right)
            .vec3("uUp", shot.up)
            .vec3("uForward", shot.forward)
            .vec2("uLens", shot.tan * shot.aspect, shot.tan)
            .float("uAmount", 0.62 * shot.starlight)
            .float("uMode", 0)
            .texture("uNebula", gl.TEXTURE_2D, textures.nebula);
        this.fill();
    }

    private drawStars(shot: Shot, mode: Mode, height: number) {
        const { gl, bank } = this;
        if (shot.starlight < 0.02) return;
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE);
        bank.get("star")
            .mat4("uViewProjection", shot.sky)
            .float("uPixels", Math.max(0.8, gl.drawingBufferHeight / 900) * (mode ? height / gl.drawingBufferHeight : 1))
            .float("uTime", shot.time)
            .float("uMode", mode)
            .float("uFade", shot.starlight);
        gl.bindVertexArray(this.stars.vao);
        gl.drawArrays(gl.POINTS, 0, this.stars.count);
        if (mode === 1 || shot.figures < 0.01) return;
        bank.get("line").mat4("uViewProjection", shot.sky).float("uFade", shot.figures * shot.starlight * 0.42);
        gl.bindVertexArray(this.figures.vao);
        gl.drawArrays(gl.LINES, 0, this.figures.count);
    }

    private drawEarth(shot: Shot, mode: Mode) {
        const { gl, bank, textures } = this;
        bank.get("earth")
            .vec3("uRight", shot.right)
            .vec3("uUp", shot.up)
            .vec3("uForward", shot.forward)
            .vec2("uLens", shot.tan * shot.aspect, shot.tan)
            .vec3("uEye", shot.eye)
            .vec3("uSunDir", shot.sun)
            .float("uTime", shot.time)
            .float("uCities", shot.cities)
            .float("uMode", mode)
            .texture("uDay", gl.TEXTURE_2D, textures.day)
            .texture("uNight", gl.TEXTURE_2D, textures.night)
            .texture("uCover", gl.TEXTURE_2D, textures.cover)
            .texture("uProvince", gl.TEXTURE_2D, textures.province);
        this.fill();
    }

    private drawPlanet(shot: Shot, body: Body, planet: Planet, mode: Mode, height: number) {
        const { gl, bank, textures } = this;
        const box = boxOf(shot, body, Math.max(HALO, planet.ring[2] ? planet.ring[1] : 0));
        if (!box) return;
        const lit = body.light;
        bank.get("planet")
            .vec4("uBox", ...box)
            .vec2("uLens", shot.tan * shot.aspect, shot.tan)
            .float("uPixel", shot.tan / height)
            .vec3("uCenter", body.at)
            .float("uRadius", body.radius)
            .mat3("uTurn", turnOf(planet.tilt))
            .vec3("uSunDir", lit)
            .float("uKind", planet.kind)
            .float("uSeed", planet.seed)
            .float("uSpin", shot.time * planet.spin + planet.seed * 9)
            .vec3s("uTints", planet.tints)
            .vec4("uAir", ...planet.air)
            .vec3("uRing", planet.ring)
            .float("uFade", body.fade)
            .float("uMode", mode)
            .texture("uSkin", gl.TEXTURE_2D, textures.skin);
        this.patch();
    }

    private drawSun(shot: Shot, body: Body, mode: Mode, height: number) {
        const { gl, bank, textures } = this;
        const box = boxOf(shot, body, CORONA);
        if (!box) return;
        bank.get("sun")
            .vec4("uBox", ...box)
            .vec2("uLens", shot.tan * shot.aspect, shot.tan)
            .float("uPixel", shot.tan / height)
            .vec3("uCenter", body.at)
            .float("uRadius", body.radius)
            .float("uTime", shot.time)
            .float("uLife", body.life)
            .float("uFade", body.fade)
            .float("uMode", mode)
            .texture("uSkin", gl.TEXTURE_2D, textures.skin);
        this.patch();
    }

    private drawFlare(shot: Shot, flare: Flare, mode: Mode) {
        this.bank
            .get("flare")
            .vec2("uPlace", flare.x, flare.y)
            .float("uAspect", shot.aspect)
            .float("uPower", flare.power)
            .vec3("uColor", flare.color)
            .float("uMode", mode);
        this.fill();
    }
}

/** Jism ekranda egallaydigan to'rtburchak (−1…1); ko'rinmasa — `null`. */
function boxOf({ tan, aspect }: Shot, { at, radius, fade }: Body, reach: number): Box | null {
    const [x, y, z] = at;
    const size = radius * reach;
    const depth = -z;
    if (fade < 0.01 || depth + size <= 0) return null;
    const near = depth - size;
    if (near < 0.05) return [-1, -1, 1, 1];
    const span = (center: number, lens: number) => {
        const [low, high] = [center - size, center + size];
        const from = low / (low < 0 ? near : depth + size) / lens;
        const to = high / (high > 0 ? near : depth + size) / lens;
        return [Math.max(-1, from), Math.min(1, to)] as const;
    };
    const [left, right] = span(x, tan * aspect);
    const [bottom, top] = span(y, tan);
    return left < right && bottom < top ? [left, bottom, right, top] : null;
}

/** Kamera fazosidan sayyoraning o'z fazosiga burish (ustunma-ustun 3×3). */
function turnOf([toward, side]: readonly [number, number]): Float32Array {
    const [ct, st, cs, ss] = [Math.cos(toward), Math.sin(toward), Math.cos(side), Math.sin(side)];
    // Avval yonga (z), keyin kameraga (x) — teskarisi bilan
    return new Float32Array([cs, -ss * ct, ss * st, ss, cs * ct, -cs * st, 0, st, ct]);
}
