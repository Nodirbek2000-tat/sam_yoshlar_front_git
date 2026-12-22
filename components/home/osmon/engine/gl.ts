/** WebGL2 ustidagi yupqa qatlam: dastur (shader), chizish nishoni va buferlar. */

export type Gl = WebGL2RenderingContext;

export const FULLSCREEN = /* glsl */ `#version 300 es
out vec2 vUv;
void main() {
  vec2 corner = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUv = corner;
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}`;

export interface Source {
    readonly fragment: string;
    readonly vertex?: string;
    /** Atributlar tartibi — bufer joylashuvi bilan bir xil */
    readonly attributes?: readonly string[];
}

interface Pending {
    readonly handle: WebGLProgram;
    readonly shaders: readonly WebGLShader[];
}

/** Tayyor shader: uniform joylari bir marta topilib, eslab qolinadi. */
export class Program {
    private readonly places = new Map<string, WebGLUniformLocation | null>();
    private units = 0;

    constructor(
        private readonly gl: Gl,
        private readonly handle: WebGLProgram,
    ) {}

    use(): this {
        this.gl.useProgram(this.handle);
        this.units = 0;
        return this;
    }

    private at(name: string) {
        if (!this.places.has(name)) this.places.set(name, this.gl.getUniformLocation(this.handle, name));
        return this.places.get(name) ?? null;
    }

    float(name: string, value: number): this {
        this.gl.uniform1f(this.at(name), value);
        return this;
    }

    vec2(name: string, x: number, y: number): this {
        this.gl.uniform2f(this.at(name), x, y);
        return this;
    }

    vec3(name: string, [x, y, z]: readonly [number, number, number]): this {
        this.gl.uniform3f(this.at(name), x, y, z);
        return this;
    }

    vec4(name: string, x: number, y: number, z: number, w: number): this {
        this.gl.uniform4f(this.at(name), x, y, z, w);
        return this;
    }

    /** Bir nechta rang yoki yo'nalish — ketma-ket uchtadan. */
    vec3s(name: string, values: Float32Array): this {
        this.gl.uniform3fv(this.at(name), values);
        return this;
    }

    mat3(name: string, value: Float32Array): this {
        this.gl.uniformMatrix3fv(this.at(name), false, value);
        return this;
    }

    mat4(name: string, value: Float32Array): this {
        this.gl.uniformMatrix4fv(this.at(name), false, value);
        return this;
    }

    texture(name: string, target: number, texture: WebGLTexture): this {
        this.gl.activeTexture(this.gl.TEXTURE0 + this.units);
        this.gl.bindTexture(target, texture);
        this.gl.uniform1i(this.at(name), this.units);
        this.units += 1;
        return this;
    }
}

/** Shaderlar orqa fonda yig'iladi — sahifa kutib qotib turmaydi. */
export class ProgramBank<Name extends string> {
    private readonly pending = new Map<Name, Pending>();
    private readonly ready = new Map<Name, Program>();
    private readonly parallel: { COMPLETION_STATUS_KHR: number } | null;

    constructor(
        private readonly gl: Gl,
        sources: Readonly<Record<Name, Source>>,
    ) {
        this.parallel = gl.getExtension("KHR_parallel_shader_compile");
        for (const name of Object.keys(sources) as Name[]) this.pending.set(name, this.start(sources[name]));
    }

    private start(source: Source): Pending {
        const { gl } = this;
        const handle = gl.createProgram();
        const parts = [
            [gl.VERTEX_SHADER, source.vertex ?? FULLSCREEN],
            [gl.FRAGMENT_SHADER, source.fragment],
        ] as const;
        const shaders = parts.map(([type, code]) => {
            const shader = gl.createShader(type);
            if (!shader) throw new Error("WebGL shader yaratib bo'lmadi");
            gl.shaderSource(shader, code);
            gl.compileShader(shader);
            gl.attachShader(handle, shader);
            return shader;
        });
        source.attributes?.forEach((name, place) => gl.bindAttribLocation(handle, place, name));
        gl.linkProgram(handle);
        return { handle, shaders };
    }

    /** Tayyor bo'lganlarini yig'ib oladi. Hammasi tayyor bo'lsa — `true`. */
    collect(): boolean {
        const { gl } = this;
        for (const [name, { handle, shaders }] of this.pending) {
            if (this.parallel && !gl.getProgramParameter(handle, this.parallel.COMPLETION_STATUS_KHR)) continue;
            if (!gl.getProgramParameter(handle, gl.LINK_STATUS)) {
                const log = shaders.map((shader) => gl.getShaderInfoLog(shader)).join("\n");
                throw new Error(`Shader «${name}»: ${log} ${gl.getProgramInfoLog(handle) ?? ""}`);
            }
            shaders.forEach((shader) => gl.deleteShader(shader));
            this.ready.set(name, new Program(gl, handle));
            this.pending.delete(name);
        }
        return this.pending.size === 0;
    }

    get(name: Name): Program {
        const program = this.ready.get(name);
        if (!program) throw new Error(`Shader «${name}» hali tayyor emas`);
        return program.use();
    }
}

/** Ekrandan tashqari rasm: keyin undan o'qiladi (aks va yog'du uchun). */
export interface Target {
    readonly texture: WebGLTexture;
    readonly framebuffer: WebGLFramebuffer;
    readonly depth: WebGLRenderbuffer | null;
    readonly width: number;
    readonly height: number;
}

export function createTarget(gl: Gl, width: number, height: number, withDepth: boolean, isFloat: boolean): Target {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, isFloat ? gl.RGBA16F : gl.RGBA8, width, height);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    const framebuffer = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);

    let depth: WebGLRenderbuffer | null = null;
    if (withDepth) {
        depth = gl.createRenderbuffer();
        gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
        gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, width, height);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { texture, framebuffer, depth, width, height };
}

export function deleteTarget(gl: Gl, target: Target) {
    gl.deleteTexture(target.texture);
    gl.deleteFramebuffer(target.framebuffer);
    if (target.depth) gl.deleteRenderbuffer(target.depth);
}

export function aimAt(gl: Gl, target: Target | null, width: number, height: number) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, target?.framebuffer ?? null);
    gl.viewport(0, 0, width, height);
}

/** Bir buferda ketma-ket turgan atributlar: `sizes` — har birining nechta soni bor. */
export function createLayout(gl: Gl, data: Float32Array, sizes: readonly number[], indices?: Uint32Array) {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    const stride = sizes.reduce((sum, size) => sum + size, 0) * 4;
    let offset = 0;
    sizes.forEach((size, place) => {
        gl.enableVertexAttribArray(place);
        gl.vertexAttribPointer(place, size, gl.FLOAT, false, stride, offset);
        offset += size * 4;
    });
    if (indices) {
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
    }
    gl.bindVertexArray(null);
    return { vao, count: indices ? indices.length : (data.length * 4) / stride, isIndexed: indices !== undefined };
}

export type Layout = ReturnType<typeof createLayout>;
