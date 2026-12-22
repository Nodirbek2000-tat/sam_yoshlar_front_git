import { DISTRICT_SHAPES, MAP_HEIGHT, MAP_WIDTH } from "@/components/home/district-map-data";

import type { Gl, Program, ProgramBank } from "./gl";
import type { ProgramName } from "./shaders";

/**
 * Bir marta tayyorlanadigan rasmlar: bulutlar, sayyoralar «terisi», Somon yo'li va
 * tumanlar chegarasi shu yerda chiziladi. Yerning kunduzi va tungi chiroqlari —
 * NASA suratidan yasalgan ikkita yengil fayl (`scripts/osmon-yer.py`).
 */

export interface Textures {
    readonly day: WebGLTexture;
    readonly night: WebGLTexture;
    readonly cover: WebGLTexture;
    readonly skin: WebGLTexture;
    readonly nebula: WebGLTexture;
    readonly province: WebGLTexture;
}

export interface BakeSizes {
    readonly earth: 1024 | 2048;
    readonly skin: number;
    readonly nebula: number;
}

type Pause = () => Promise<void>;

interface Plan {
    readonly width: number;
    readonly height: number;
    readonly strips: number;
    readonly isRound: boolean;
    readonly program: () => Program;
}

export async function bakeTextures(gl: Gl, bank: ProgramBank<ProgramName>, sizes: BakeSizes, pause: Pause): Promise<Textures> {
    const empty = gl.createVertexArray();
    const bake = (plan: Plan) => paint(gl, empty, plan, pause);
    const ball = (name: "skin" | "nebula", width: number, strips: number) =>
        bake({ width, height: width / 2, strips, isRound: true, program: () => bank.get(name) });
    // Suratlar yo'lda bo'lgan paytda qolgani chiziladi
    const photos = Promise.all([loadPhoto(`/osmon/yer-kun-${sizes.earth}.webp`), loadPhoto(`/osmon/yer-tun-${sizes.earth}.webp`)]);
    const cover = await bake({ width: sizes.earth, height: sizes.earth, strips: 16, isRound: false, program: () => bank.get("cover") });
    const province = provinceTexture(gl);
    await pause();
    const nebula = await ball("nebula", sizes.nebula, 10);
    const skin = await ball("skin", sizes.skin, 16);
    gl.deleteVertexArray(empty);
    const [day, night] = (await photos).map((photo) => photoTexture(gl, photo));
    return { day, night, cover, skin, nebula, province };
}

/** Rasm yo'l-yo'l chiziladi: bir yo'l — bir necha millisekund, sahifa qotmaydi. */
async function paint(gl: Gl, empty: WebGLVertexArrayObject, plan: Plan, pause: Pause): Promise<WebGLTexture> {
    const { width, height, strips, isRound, program } = plan;
    const texture = emptyTexture(gl, width, height, isRound);
    const framebuffer = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    for (let strip = 0; strip < strips; strip++) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
        gl.viewport(0, 0, width, height);
        gl.enable(gl.SCISSOR_TEST);
        gl.scissor(0, Math.floor((height * strip) / strips), width, Math.ceil(height / strips) + 1);
        program();
        gl.disable(gl.BLEND);
        gl.bindVertexArray(empty);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.disable(gl.SCISSOR_TEST);
        gl.flush();
        await pause();
    }
    gl.deleteFramebuffer(framebuffer);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.generateMipmap(gl.TEXTURE_2D);
    return texture;
}

function emptyTexture(gl: Gl, width: number, height: number, isRound: boolean): WebGLTexture {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(Math.max(width, height))) + 1, gl.RGBA8, width, height);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, isRound ? gl.REPEAT : gl.MIRRORED_REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, isRound ? gl.CLAMP_TO_EDGE : gl.MIRRORED_REPEAT);
    const sharp = gl.getExtension("EXT_texture_filter_anisotropic");
    if (sharp) {
        const max: number = gl.getParameter(sharp.MAX_TEXTURE_MAX_ANISOTROPY_EXT);
        gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, max));
    }
    return texture;
}

/* ---------------------------------- Yer ---------------------------------- */

async function loadPhoto(url: string): Promise<ImageBitmap> {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Yer surati ochilmadi: ${url} (${response.status})`);
    return createImageBitmap(await response.blob(), { colorSpaceConversion: "none", premultiplyAlpha: "none" });
}

function photoTexture(gl: Gl, photo: ImageBitmap): WebGLTexture {
    const texture = emptyTexture(gl, photo.width, photo.height, false);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, photo);
    gl.generateMipmap(gl.TEXTURE_2D);
    photo.close();
    return texture;
}

const PROVINCE_SIZE = 1024;

/** Samarqand viloyati: r — tumanlar chegarasi, g — viloyat hududi (cheti yumshoq). */
function provinceTexture(gl: Gl): WebGLTexture {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = PROVINCE_SIZE;
    const pen = canvas.getContext("2d");
    if (pen) {
        const paths = DISTRICT_SHAPES.map((shape) => new Path2D(shape.d));
        pen.fillStyle = "#000";
        pen.fillRect(0, 0, PROVINCE_SIZE, PROVINCE_SIZE);
        pen.translate((PROVINCE_SIZE - MAP_WIDTH) / 2, (PROVINCE_SIZE - MAP_HEIGHT) / 2);
        pen.globalCompositeOperation = "lighter";
        pen.filter = "blur(8px)";
        pen.fillStyle = "#0f0";
        paths.forEach((path) => pen.fill(path, "evenodd"));
        pen.filter = "none";
        pen.lineJoin = "round";
        for (const [width, light] of BORDER_LINES) {
            pen.lineWidth = width;
            pen.strokeStyle = `rgb(${light},0,0)`;
            paths.forEach((path) => pen.stroke(path));
        }
    }
    const texture = emptyTexture(gl, PROVINCE_SIZE, PROVINCE_SIZE, false);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.generateMipmap(gl.TEXTURE_2D);
    return texture;
}

/** Chegara: keng xira nur, uning ichida ingichka yorqin chiziq (qo'shni tumanlar ustma-ust chizadi). */
const BORDER_LINES = [
    [9, 10],
    [4, 22],
    [1.6, 80],
] as const;
