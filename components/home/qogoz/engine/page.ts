import { randomFrom, type Vec3 } from "@/components/home/osmon/engine/math";
import type { Gl } from "@/components/home/osmon/engine/gl";

/** Qog'oz yuzasi: tolali rasm va varaqqa yozilgan matn — ikkalasi ham shu yerda chiziladi. */

const GRAIN = 256;
const PAGE = 1024;
/** Matn sig'adigan joy (varaq kengligiga nisbatan) va qatorlar chegarasi */
const MARGIN = 0.13;
const MAX_ROWS = 5;
const EMPTY_NOTE = "Mening g‘oyam…";

function texture(gl: Gl, wrap: number) {
    const made = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, made);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return made;
}

/** Choksiz takrorlanadigan qog'oz tolalari. */
export function createGrain(gl: Gl) {
    const random = randomFrom(8);
    const values = new Float32Array(GRAIN * GRAIN).map(() => 0.42 + random() * 0.16);
    for (let i = 0; i < 1500; i++) {
        let [x, y, angle] = [random() * GRAIN, random() * GRAIN, random() * 6.28];
        const tone = random() < 0.5 ? 0.17 : -0.15;
        for (let step = 0; step < 16; step++) {
            const place = (Math.floor(y + GRAIN) % GRAIN) * GRAIN + (Math.floor(x + GRAIN) % GRAIN);
            values[place] += tone * (1 - step / 20);
            angle += (random() - 0.5) * 0.5;
            x += Math.cos(angle);
            y += Math.sin(angle);
        }
    }
    const made = texture(gl, gl.REPEAT);
    const bytes = Uint8Array.from(values, (value) => Math.max(0, Math.min(255, value * 255)));
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, GRAIN, GRAIN, 0, gl.RED, gl.UNSIGNED_BYTE, bytes);
    gl.generateMipmap(gl.TEXTURE_2D);
    return made;
}

/** Matnni qatorlarga bo'ladi, sig'masa harfni kichraytiradi. */
function layout(pen: CanvasRenderingContext2D, text: string, family: string) {
    const width = PAGE * (1 - MARGIN * 2);
    for (let size = 128; size > 46; size -= 8) {
        pen.font = `600 ${size}px ${family}`;
        const rows = text.split(/\s+/).reduce<string[]>((lines, word) => {
            const last = lines[lines.length - 1];
            const joined = last ? `${last} ${word}` : word;
            return last !== undefined && pen.measureText(joined).width <= width ? [...lines.slice(0, -1), joined] : [...lines, word];
        }, []);
        const fits = rows.length <= MAX_ROWS && rows.every((row) => pen.measureText(row).width <= width);
        if (fits || size <= 54) return { rows: rows.slice(0, MAX_ROWS), size };
    }
    return { rows: [text], size: 54 };
}

/** Burchakdagi sakkiz qirrali yulduz muhr. */
function stamp(pen: CanvasRenderingContext2D) {
    pen.save();
    pen.translate(PAGE * 0.8, PAGE * 0.81);
    pen.lineWidth = 6;
    for (const turn of [0, Math.PI / 4]) {
        pen.rotate(turn);
        pen.strokeRect(-44, -44, 88, 88);
    }
    pen.beginPath();
    pen.arc(0, 0, 25, 0, Math.PI * 2);
    pen.stroke();
    pen.restore();
}

export class Page {
    /** Bitta kanal: siyoh qancha qora. Qog'ozning o'z rangi shaderda */
    readonly texture: WebGLTexture;
    private readonly pen: CanvasRenderingContext2D | null;
    private written: string | null = null;
    /** Yozuv qatorlari: birinchisining tepasi va oralig'i (varaq bo'yiga nisbatan), soni — siyoh shu bo'yicha ochiladi */
    lines: Vec3 = [0.3, 0.13, 1];

    constructor(private readonly gl: Gl) {
        this.texture = texture(gl, gl.CLAMP_TO_EDGE);
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = PAGE;
        this.pen = canvas.getContext("2d", { alpha: false });
    }

    /** Matn o'zgargan bo'lsagina qayta yoziladi. */
    write(note: string) {
        const text = note.trim() || EMPTY_NOTE;
        const { gl, pen } = this;
        if (!pen || text === this.written) return;
        this.written = text;
        const family = getComputedStyle(document.querySelector("[data-qogoz]") ?? document.body).getPropertyValue("--font-hand").trim() || "cursive";
        pen.fillStyle = "#000";
        pen.fillRect(0, 0, PAGE, PAGE);
        pen.fillStyle = pen.strokeStyle = "#fff";
        const { rows, size } = layout(pen, text, family);
        const step = size * 1.02;
        const top = PAGE * 0.45 - (rows.length - 1) * step * 0.5;
        this.lines = [(top - step * 0.5) / PAGE, step / PAGE, rows.length];
        rows.forEach((row, i) => pen.fillText(row, PAGE * MARGIN, top + i * step + size * 0.3));
        stamp(pen);
        gl.bindTexture(gl.TEXTURE_2D, this.texture);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, pen.canvas);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.generateMipmap(gl.TEXTURE_2D);
    }
}
