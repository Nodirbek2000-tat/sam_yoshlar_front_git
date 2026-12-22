import { aimAt, createTarget, deleteTarget, type Gl, type ProgramBank, type Target } from "@/components/home/osmon/engine/gl";

import type { QogozProgram } from "./shaders";

/**
 * Rasm qatlamlari: chetlari silliqlangan sahna va yog'du.
 *
 * O't, barg va qog'oz qirralari mayda — ular «tishli» ko'rinmasligi uchun sahna to'rt karra
 * aniqlikda chiziladi, keyin bitta rasmga yig'iladi (MSAA).
 */

const SAMPLES = 4;
const SHADOW = 2048;

interface Layers {
    readonly width: number;
    readonly height: number;
    readonly smooth: WebGLFramebuffer;
    readonly buffers: readonly WebGLRenderbuffer[];
    readonly color: Target;
    readonly glow: readonly [Target, Target, Target];
}

export class Canvas {
    private layers: Layers | null = null;
    private readonly empty: WebGLVertexArrayObject;
    readonly shadow: { readonly texture: WebGLTexture; readonly framebuffer: WebGLFramebuffer; readonly size: number };

    constructor(
        private readonly gl: Gl,
        private readonly bank: ProgramBank<QogozProgram>,
    ) {
        this.empty = gl.createVertexArray();
        const texture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW, SHADOW);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        const framebuffer = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, texture, 0);
        gl.drawBuffers([gl.NONE]);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        this.shadow = { texture, framebuffer, size: SHADOW };
    }

    private build(width: number, height: number): Layers {
        const { gl } = this;
        const part = (share: number) => createTarget(gl, Math.max(2, Math.ceil(width / share)), Math.max(2, Math.ceil(height / share)), false, false);
        const smooth = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, smooth);
        const samples = Math.min(SAMPLES, gl.getParameter(gl.MAX_SAMPLES) as number);
        const buffers = ([
            [gl.RGBA8, gl.COLOR_ATTACHMENT0],
            [gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT],
        ] as const).map(([format, place]) => {
            const buffer = gl.createRenderbuffer();
            gl.bindRenderbuffer(gl.RENDERBUFFER, buffer);
            gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, format, width, height);
            gl.framebufferRenderbuffer(gl.FRAMEBUFFER, place, gl.RENDERBUFFER, buffer);
            return buffer;
        });
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        return { width, height, smooth, buffers, color: part(1), glow: [part(4), part(8), part(16)] };
    }

    private drop() {
        const { gl, layers } = this;
        if (!layers) return;
        gl.deleteFramebuffer(layers.smooth);
        layers.buffers.forEach((buffer) => gl.deleteRenderbuffer(buffer));
        [layers.color, ...layers.glow].forEach((target) => deleteTarget(gl, target));
        this.layers = null;
    }

    /** Soya xaritasini chizish: quyosh ko'zi bilan faqat chuqurlik. */
    castShadow(draw: () => void) {
        const { gl, shadow } = this;
        gl.bindFramebuffer(gl.FRAMEBUFFER, shadow.framebuffer);
        gl.viewport(0, 0, shadow.size, shadow.size);
        gl.enable(gl.DEPTH_TEST);
        gl.depthMask(true);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.enable(gl.POLYGON_OFFSET_FILL);
        gl.polygonOffset(1.6, 3);
        draw();
        gl.disable(gl.POLYGON_OFFSET_FILL);
    }

    /** Sahnani chizib, yog'du bilan birga ekranga chiqaradi. */
    paint(width: number, height: number, draw: () => void) {
        const { gl, bank } = this;
        if (this.layers?.width !== width || this.layers.height !== height) {
            this.drop();
            this.layers = this.build(width, height);
        }
        const { smooth, color, glow } = this.layers;
        gl.bindFramebuffer(gl.FRAMEBUFFER, smooth);
        gl.viewport(0, 0, width, height);
        gl.disable(gl.BLEND);
        gl.enable(gl.DEPTH_TEST);
        gl.depthFunc(gl.LEQUAL);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        draw();
        gl.disable(gl.DEPTH_TEST);
        // Keraksiz qatlam xotiraga yozilmasin — telefon videokartasiga yengil
        gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.DEPTH_ATTACHMENT]);

        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, smooth);
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, color.framebuffer);
        gl.blitFramebuffer(0, 0, width, height, 0, 0, width, height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
        gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0]);

        gl.bindVertexArray(this.empty);
        this.shrink(color, glow[0], true);
        this.shrink(glow[0], glow[1], false);
        this.shrink(glow[1], glow[2], false);

        aimAt(gl, null, width, height);
        bank.get("compose")
            .texture("uColor", gl.TEXTURE_2D, color.texture)
            .texture("uGlowNear", gl.TEXTURE_2D, glow[0].texture)
            .texture("uGlowMid", gl.TEXTURE_2D, glow[1].texture)
            .texture("uGlowFar", gl.TEXTURE_2D, glow[2].texture);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    private shrink(from: Target, to: Target, isGlow: boolean) {
        const { gl, bank } = this;
        aimAt(gl, to, to.width, to.height);
        bank.get("shrink")
            .vec2("uTexel", 1 / to.width / 2, 1 / to.height / 2)
            .float("uGlow", isGlow ? 1 : 0)
            .texture("uSource", gl.TEXTURE_2D, from.texture);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
}
