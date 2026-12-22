import { createLayout, type Gl, type Layout, type ProgramBank } from "./gl";
import { clamp01, randomFrom, smooth } from "./math";
import type { ProgramName } from "./shaders";

const STREAKS = 1500;
const METEOR_SECONDS = 1.1;
const MAX_METEORS = 7;

interface Meteor {
    readonly x: number;
    readonly y: number;
    readonly axis: readonly [number, number];
    readonly length: number;
    readonly speed: number;
    readonly age: number;
}

/** Kadrdagi bezaklar. Birlik — ekranning yarim balandligi. */
export interface Extras {
    /** Tez uchish kuchi (0…1) va bosib o'tilgan yo'l */
    readonly warp: number;
    readonly travel: number;
    /** Kometa: boshi va ravshanligi */
    readonly comet: { readonly x: number; readonly y: number; readonly fade: number; readonly length: number } | null;
    /** Yulduz beshigi: markazi, kattaligi, yulduzning yonganlik darajasi */
    readonly cradle: { readonly x: number; readonly y: number; readonly reach: number; readonly life: number; readonly fade: number } | null;
}

/** Yulduz chiziqlari, meteorlar, kometa va rangli tumanlik. */
export class Effects {
    private readonly streaks: Layout;
    private readonly empty: WebGLVertexArrayObject;
    private readonly random = randomFrom(2026);
    private meteors: readonly Meteor[] = [];

    constructor(
        private readonly gl: Gl,
        private readonly bank: ProgramBank<ProgramName>,
    ) {
        this.empty = gl.createVertexArray();
        const values: number[] = [];
        for (let i = 0; i < STREAKS; i++) {
            const place = [this.random() * 2 - 1, this.random() * 2 - 1, this.random()];
            values.push(...place, 0, ...place, 1);
        }
        this.streaks = createLayout(gl, new Float32Array(values), [3, 1]);
    }

    /** `rate` — soniyasiga nechta meteor. */
    update(seconds: number, rate: number, aspect: number) {
        const alive = this.meteors
            .map((meteor) => ({ ...meteor, age: meteor.age + seconds }))
            .filter((meteor) => meteor.age < METEOR_SECONDS);
        const isBorn = alive.length < MAX_METEORS && this.random() < rate * seconds;
        this.meteors = isBorn ? [...alive, this.spawn((this.random() * 1.7 - 0.5) * aspect, 0.35 + this.random() * 0.75)] : alive;
    }

    /** Foydalanuvchi bo'sh osmonga bosganda ham yulduz uchadi. */
    shoot(x: number, y: number) {
        this.meteors = [...this.meteors.slice(-MAX_METEORS + 1), this.spawn(x, y)];
    }

    get isMoving() {
        return this.meteors.length > 0;
    }

    private spawn(x: number, y: number): Meteor {
        // Yomg'irdek: hammasi osmonning bitta tomonidan keladi
        const angle = 0.5 + (this.random() - 0.5) * 0.24;
        return { x, y, axis: [Math.cos(angle), Math.sin(angle)], length: 0.35 + this.random() * 0.5, speed: 1.1 + this.random() * 0.9, age: 0 };
    }

    /** Sayyoralar ortidagi qatlam. Aralashtirish: oldindan ko'paytirilgan shaffoflik. */
    drawBehind({ cradle, comet, warp, travel }: Extras, tan: number, aspect: number, time: number, skin: WebGLTexture) {
        const { gl, bank } = this;
        if (cradle && cradle.fade > 0.01) {
            const [x, y, r] = [cradle.x / aspect, cradle.y, cradle.reach];
            bank.get("cradle")
                .vec4("uBox", Math.max(-1, x - r / aspect), Math.max(-1, y - r), Math.min(1, x + r / aspect), Math.min(1, y + r))
                .vec2("uPlace", cradle.x, cradle.y)
                .float("uAspect", aspect)
                .float("uReach", r)
                .float("uLife", cradle.life)
                .float("uFade", cradle.fade)
                .float("uTime", time)
                .texture("uSkin", gl.TEXTURE_2D, skin);
            this.strip();
        }
        if (comet && comet.fade > 0.01) this.trail([comet.x, comet.y], [0.93, 0.37], [comet.length, comet.length * 0.34], 1, comet.fade, aspect, time, skin);
        for (const { x, y, axis, length, speed, age } of this.meteors) {
            const life = age / METEOR_SECONDS;
            const fade = smooth(life / 0.15) * smooth((1 - life) / 0.5);
            const head = [x - axis[0] * speed * age, y - axis[1] * speed * age] as const;
            this.trail(head, axis, [length * clamp01(0.25 + life * 2), 0.035], 0, fade, aspect, time, skin);
        }
        if (warp > 0.01) this.drawStreaks(warp, travel, tan, aspect);
    }

    private drawStreaks(warp: number, travel: number, tan: number, aspect: number) {
        const { gl, bank } = this;
        bank.get("streak")
            .vec2("uLens", tan * aspect, tan)
            .float("uTravel", travel)
            .float("uStretch", 0.2 + warp * 7)
            .float("uFade", smooth(warp * 1.4) * 0.8);
        gl.bindVertexArray(this.streaks.vao);
        gl.drawArrays(gl.LINES, 0, this.streaks.count);
    }

    private trail(
        head: readonly [number, number],
        axis: readonly [number, number],
        size: readonly [number, number],
        kind: 0 | 1,
        fade: number,
        aspect: number,
        time: number,
        skin: WebGLTexture,
    ) {
        this.bank
            .get("trail")
            .vec2("uHead", ...head)
            .vec2("uAxis", ...axis)
            .vec2("uSize", ...size)
            .float("uAspect", aspect)
            .float("uKind", kind)
            .float("uFade", fade)
            .float("uTime", time)
            .texture("uSkin", this.gl.TEXTURE_2D, skin);
        this.strip();
    }

    private strip() {
        this.gl.bindVertexArray(this.empty);
        this.gl.drawArrays(this.gl.TRIANGLE_STRIP, 0, 4);
    }
}
