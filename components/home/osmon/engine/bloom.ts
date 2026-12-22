import { aimAt, createTarget, deleteTarget, type Gl, type ProgramBank, type Target } from "./gl";
import type { ProgramName } from "./shaders";

const LEVELS = 4;

/**
 * Yog'du: chiroq va yulduzlar atrofidagi yumshoq nur.
 * Yorqin joylar chorak o'lchamda qayta chiziladi, bosqichma-bosqich
 * kichraytirilib, yana kattalashtiriladi va rasm ustiga qo'shiladi.
 */
export class Bloom {
    private targets: readonly Target[] = [];
    private readonly empty: WebGLVertexArrayObject;
    private readonly isFloat: boolean;

    constructor(
        private readonly gl: Gl,
        private readonly bank: ProgramBank<ProgramName>,
    ) {
        this.empty = gl.createVertexArray();
        this.isFloat = !!gl.getExtension("EXT_color_buffer_float") || !!gl.getExtension("EXT_color_buffer_half_float");
    }

    resize(width: number, height: number) {
        const { gl } = this;
        this.targets.forEach((target) => deleteTarget(gl, target));
        this.targets = Array.from({ length: LEVELS }, (_, i) => {
            const shrink = 4 * 2 ** i;
            return createTarget(gl, Math.max(2, Math.ceil(width / shrink)), Math.max(2, Math.ceil(height / shrink)), false, this.isFloat);
        });
    }

    /** `draw` — sahnaning faqat yorqin joylarini chizadi. */
    render(draw: (width: number, height: number) => void, width: number, height: number, strength: number) {
        const { gl, bank, targets } = this;
        const [first] = targets;
        if (!first) return;
        aimAt(gl, first, first.width, first.height);
        gl.clearColor(0, 0, 0, 1);
        gl.clear(gl.COLOR_BUFFER_BIT);
        draw(first.width, first.height);

        gl.disable(gl.DEPTH_TEST);
        gl.disable(gl.BLEND);
        gl.bindVertexArray(this.empty);
        for (let i = 1; i < targets.length; i++) {
            aimAt(gl, targets[i], targets[i].width, targets[i].height);
            bank.get("shrink").texture("uSource", gl.TEXTURE_2D, targets[i - 1].texture);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
        }
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE);
        for (let i = targets.length - 1; i > 0; i--) {
            aimAt(gl, targets[i - 1], targets[i - 1].width, targets[i - 1].height);
            this.grow(targets[i], 0.85, false);
        }
        aimAt(gl, null, width, height);
        this.grow(first, strength, true);
        gl.disable(gl.BLEND);
    }

    private grow(source: Target, strength: number, toScreen: boolean) {
        const { gl, bank } = this;
        bank.get("grow")
            .float("uStrength", strength)
            .float("uToScreen", toScreen ? 1 : 0)
            .texture("uSource", gl.TEXTURE_2D, source.texture);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
}
