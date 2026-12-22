import { getDirection, getDistrict, onSelect, osmonBus } from "../bus";
import { Bloom } from "./bloom";
import { cameraPose, Director, type Pose, type View } from "./director";
import { aimAt, ProgramBank, type Gl } from "./gl";
import { damp, dot, lerp, lookAt, multiply, perspective, smooth, viewMatrix, type Vec3 } from "./math";
import { Particles, type ParticleFrame } from "./particles";
import { SOURCES, type ProgramName } from "./shaders";
import { Space, type Shot } from "./space";
import { extrasOf, flareOf, isEarthVisible, sunDirection, Worlds } from "./worlds";
import { flattenStory, onQogoz } from "@/components/home/qogoz/bus";
import { Story, type Beat } from "@/components/home/qogoz/engine/story";
import type { Qogoz } from "@/components/home/qogoz/engine/world";
import { DISTRICT_SHAPES } from "@/components/home/district-map-data";

/**
 * «Samarqand koinotdan» — bosh sahifa ortidagi yagona 3D sahna.
 *
 * Kutubxona yoki tayyor model yo'q: hammasi shu papkadagi kod bilan
 * videokartada chiziladi. Yagona rasm — NASA surati asosidagi Yer (2 fayl).
 * Yengil turishi uchun:
 *   — sahifa matni chizilib bo'lgach yuklanadi va bo'lib-bo'lib quriladi;
 *   — kadr sekinlashsa aniqlik o'zi pasayadi (`LEVELS`);
 *   — varaq yashirilsa to'xtaydi, hech narsa qimirlamasa 30 kadrga tushadi.
 */

export interface OsmonOptions {
    /** «Harakatni kamaytirish» — sahna qimirlamaydi, faqat aylantirilganda yangilanadi */
    readonly isReduced: boolean;
    readonly onReady: () => void;
    readonly onFail: (error: unknown) => void;
}

/** Aniqlik bosqichlari: 1 — ekranning to'liq aniqligi. */
const LEVELS = [1, 0.84, 0.7, 0.58, 0.48] as const;
const MAX_PIXEL_RATIO = 2;
/** Kuchsiz videokartada boshlang'ich piksellar chegarasi — keyin o'zi moslashadi */
const WEAK_PIXELS = 2_300_000;
const STRONG_PIXELS = 9_000_000;
const SLOW_FRAME_MS = 21;
const SAMPLE_FRAMES = 40;
const IDLE_AFTER_MS = 5000;
const PHONE_WIDTH = 760;
/** Ochilish: chiroqlar yonishi, quyosh chiqishi va kameraning yaqinlashishi (soniya) */
const LIGHTS_ON = 2.4;
const SUNRISE = 5.5;
const OPENING = 6;
/** Shahar chiroqlari yonib bo'lgach, ustida nomi chiqadi */
const PIN_AFTER = 3;

/** Tinch joylarda ham ahyon-ahyonda yulduz uchadi (soniyasiga) */
const METEORS = 0.06;

const VEIL_MS = 1400;

/** Shu joylarga bosilganda yulduz uchmaydi */
const NOT_SKY = "a, button, input, header, footer, [role=dialog], .os-card, .os-map-pad";

const pause = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

/** Dunyoning aniqlik darajasi va kadr o'lchovlari */
const freshQuality = () => ({ level: 0, samples: [] as number[], lastMedian: 0, isTuned: false });

export class Engine {
    private readonly gl: Gl;
    private readonly bank: ProgramBank<ProgramName>;
    private readonly space: Space;
    private readonly bloom: Bloom;
    private readonly particles: Particles;
    private readonly director = new Director();
    private readonly worlds = new Worlds(this.director);
    private readonly cleanups: (() => void)[] = [];
    /** Bulutlar ostidagi Samarqand: koinot chizilib bo'lgach alohida yuklanadi */
    private readonly story = new Story();
    private qogoz: Qogoz | null = null;
    private qogozSince = 0;
    private storyScroll = -1;
    private isInside = false;
    private readonly isPhone: boolean;

    private frame = 0;
    private isStopped = false;
    private startedAt = 0;
    private lastTime = 0;
    private lastActive = 0;
    private isOddFrame = false;

    private width = 1;
    private height = 1;
    /** Koinot va yer har xil og'irlikda — aniqligi ham alohida tanlanadi */
    private readonly quality = { space: freshQuality(), story: freshQuality() };
    private cover = 0;
    private isStale = false;
    private readonly pixelLimit: number;

    private position = -1;
    private hero = 0;
    private hasEarth = true;
    /** Yer ustidagi «Samarqand» belgisi — sahifadagi oddiy matn, joyini shu yerda suramiz */
    private readonly pin = document.querySelector<HTMLElement>("[data-osmon-pin]");
    private lift = 0;
    private lastDistrict = 0;
    private pointer: readonly [number, number] = [0, 0];
    private pointerGoal: readonly [number, number] = [0, 0];

    constructor(
        private readonly canvas: HTMLCanvasElement,
        private readonly options: OsmonOptions,
    ) {
        const gl = canvas.getContext("webgl2", {
            alpha: false,
            // Sayyora chetlari formula bilan silliqlanadi — brauzer silliqlashi ortiqcha yuk
            antialias: false,
            depth: false,
            stencil: false,
            powerPreference: "high-performance",
            failIfMajorPerformanceCaveat: true,
        });
        if (!gl) throw new Error("WebGL2 yo'q yoki juda sekin");
        this.gl = gl;
        // Past ekranli noutbuk telefon emas: balandlik faqat sensorli ekranda hisobga olinadi
        const isTouch = window.matchMedia("(pointer: coarse)").matches;
        const isPhone = (isTouch ? Math.min(window.innerWidth, window.innerHeight) : window.innerWidth) < PHONE_WIDTH;
        this.isPhone = isPhone;
        this.pixelLimit = isPhone || isWeak(gl) ? WEAK_PIXELS : STRONG_PIXELS;
        this.bank = new ProgramBank(gl, SOURCES);
        this.space = new Space(gl, this.bank, {
            earth: isPhone ? 1024 : 2048,
            skin: isPhone ? 1024 : 2048,
            nebula: isPhone ? 1024 : 2048,
            stars: isPhone ? 5200 : 12_000,
        });
        this.bloom = new Bloom(gl, this.bank);
        this.particles = new Particles(gl, this.bank, isPhone ? 15_000 : 38_000, () => osmonBus.districts);
    }

    async start() {
        this.listen();
        while (!this.bank.collect()) {
            await new Promise((resolve) => setTimeout(resolve, 16));
            if (this.isStopped) return;
        }
        await this.space.build(pause);
        this.particles.prepare("chang");
        if (this.isStopped) return;
        this.resize();
        this.measure();
        this.startedAt = performance.now();
        this.lastTime = this.startedAt;
        this.lastActive = this.startedAt;
        osmonBus.pick = (x, y) =>
            this.particles.pick((x / this.canvas.clientWidth) * 2 - 1, 1 - (y / this.canvas.clientHeight) * 2);
        this.render(this.startedAt, 0);
        this.options.onReady();
        this.wake();
        void this.prepareShapes().then(() => this.prepareQogoz());
    }

    private measure() {
        this.director.measure();
        this.story.measure();
    }

    /** Bulutlar ostidagi yer va daraxt — faqat koinot to'liq tayyor bo'lgach, bo'sh vaqtda. */
    private async prepareQogoz() {
        if (this.isStopped || !document.querySelector("[data-qogoz]")) return;
        try {
            const { Qogoz } = await import("@/components/home/qogoz/engine/world");
            if (this.isStopped) return;
            const qogoz = new Qogoz(this.gl, this.isPhone);
            await qogoz.prepare(pause, () => this.isStopped);
            if (this.isStopped) return;
            this.qogoz = qogoz;
            performance.mark("qogoz");
            this.qogozSince = performance.now();
            this.lastActive = performance.now();
            this.wake();
        } catch (error) {
            // Yer chizilmasa, bo'limlar koinot fonida o'qiladi
            console.warn("Bulutlar osti ochilmadi:", error);
            flattenStory();
        }
    }

    /** Shakllar bo'sh vaqtda birma-bir tayyorlanadi — kerak bo'lganda kutib qolinmaydi. */
    private async prepareShapes() {
        const idle = () =>
            new Promise<void>((resolve) =>
                "requestIdleCallback" in window
                    ? window.requestIdleCallback(() => resolve(), { timeout: 700 })
                    : setTimeout(resolve, 120),
            );
        for (let name = this.particles.waiting; name && !this.isStopped; name = this.particles.waiting) {
            await idle();
            if (!this.isStopped) this.particles.prepare(name);
        }
    }

    stop() {
        this.isStopped = true;
        cancelAnimationFrame(this.frame);
        this.cleanups.forEach((clean) => clean());
        osmonBus.pick = null;
        // Sahna yo'q — uning joyini bilmaydigan yozuvlar ekranda osilib qolmasin
        this.pin?.removeAttribute("data-on");
        if (osmonBus.label) osmonBus.label.style.visibility = "hidden";
        this.gl.getExtension("WEBGL_lose_context")?.loseContext();
    }

    private listen() {
        const on = <K extends keyof WindowEventMap>(name: K, handler: (event: WindowEventMap[K]) => void) => {
            window.addEventListener(name, handler, { passive: true });
            this.cleanups.push(() => window.removeEventListener(name, handler));
        };
        const active = () => {
            this.lastActive = performance.now();
            this.wake();
        };
        on("scroll", active);
        this.cleanups.push(onSelect(active), onQogoz(active));
        const point = (event: PointerEvent) => {
            // Barmoq faqat bulutlar ostida kerak: mato va o't tegilganini sezadi
            if (this.options.isReduced || (event.pointerType !== "mouse" && !this.isInside)) return;
            this.pointerGoal = [(event.clientX / window.innerWidth) * 2 - 1, 1 - (event.clientY / window.innerHeight) * 2];
            active();
        };
        on("pointermove", point);
        on("pointerdown", point);
        on("click", (event) => {
            const target = event.target;
            if (this.isInside || this.options.isReduced || !(target instanceof Element) || target.closest(NOT_SKY)) return;
            const y = 1 - (event.clientY / window.innerHeight) * 2;
            const x = ((event.clientX / window.innerWidth) * 2 - 1) * (this.width / this.height);
            // Yer ustiga bosilsa, yulduz ufqdan tepada uchadi
            this.space.effects.shoot(x, this.hasEarth ? Math.max(y, 0.6) : y);
            active();
        });
        const onVisibility = () => {
            if (document.hidden) {
                cancelAnimationFrame(this.frame);
                this.frame = 0;
                return;
            }
            this.lastTime = performance.now();
            active();
        };
        document.addEventListener("visibilitychange", onVisibility);
        this.cleanups.push(() => document.removeEventListener("visibilitychange", onVisibility));

        const onLost = (event: Event) => {
            event.preventDefault();
            if (this.isStopped) return;
            this.stop();
            this.options.onFail(new Error("WebGL uzildi"));
        };
        this.canvas.addEventListener("webglcontextlost", onLost);
        this.cleanups.push(() => this.canvas.removeEventListener("webglcontextlost", onLost));

        const observer = new ResizeObserver(() => {
            if (!this.startedAt) return;
            // O'lcham o'zgarsa rasm o'chadi: shu zahoti emas, keyingi kadr chizilishidan oldin
            this.isStale = true;
            active();
        });
        observer.observe(this.canvas);
        observer.observe(document.body);
        this.cleanups.push(() => observer.disconnect());
    }

    private resize() {
        const { canvas, gl } = this;
        const [cssWidth, cssHeight] = [canvas.clientWidth || 1, canvas.clientHeight || 1];
        const ratio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
        const fit = Math.min(1, Math.sqrt(this.pixelLimit / (cssWidth * cssHeight * ratio * ratio)));
        const scale = ratio * fit * LEVELS[this.current.level];
        const width = Math.max(2, Math.round(cssWidth * scale));
        const height = Math.max(2, Math.round(cssHeight * scale));
        if (width === this.width && height === this.height) return;
        this.width = canvas.width = width;
        this.height = canvas.height = height;
        this.bloom.resize(width, height);
        gl.viewport(0, 0, width, height);
    }

    private wake() {
        if (!this.frame && this.startedAt && !this.isStopped && !document.hidden) {
            this.frame = requestAnimationFrame(this.tick);
        }
    }

    private readonly tick = (now: number) => {
        this.frame = 0;
        const isIdle = now - this.lastActive > IDLE_AFTER_MS;
        const elapsed = now - this.lastTime;
        this.isOddFrame = !this.isOddFrame;
        // Hech narsa bo'lmayotganda har ikkinchi kadr — batareya va videokarta tejaladi
        if (!isIdle || this.isOddFrame) {
            this.lastTime = now;
            if (this.isStale) {
                this.isStale = false;
                this.resize();
                this.measure();
            }
            if (!isIdle) this.tune(elapsed);
            const isMoving = this.render(now, Math.min(elapsed / 1000, 0.1));
            if (this.options.isReduced && !isMoving) return;
        }
        this.wake();
    };

    /** Kadrlar sekin bo'lsa aniqlikni pasaytiradi; foydasi bo'lmasa qaytarib qo'yadi. */
    private tune(elapsed: number) {
        const { current } = this;
        // Bulut pardasi paytida ikkala dunyo ustma-ust — o'lchov chalg'itadi
        if (current.isTuned || this.cover > 0 || elapsed > 250 || performance.now() - this.startedAt < 900) return;
        current.samples.push(elapsed);
        if (current.samples.length < SAMPLE_FRAMES) return;
        const median = current.samples.sort((a, b) => a - b)[SAMPLE_FRAMES >> 1];
        current.samples = [];
        if (median < SLOW_FRAME_MS) return;
        const isHelpless = current.level >= 2 && median > current.lastMedian * 0.95;
        if (isHelpless) {
            // Sekinlik piksellardan emas (masalan, brauzer 30 kadrga cheklangan)
            current.level = 1;
            current.isTuned = true;
        } else if (current.level < LEVELS.length - 1) {
            current.level += 1;
        } else {
            current.isTuned = true;
        }
        current.lastMedian = median;
        this.resize();
    }

    private get current() {
        return this.isInside ? this.quality.story : this.quality.space;
    }

    /** Kadrni chizadi. Hali joyiga yetib bormagan harakat bo'lsa — `true`. */
    private render(now: number, seconds: number): boolean {
        const { director, options } = this;
        const scroll = window.scrollY;
        const goal = director.position(scroll);
        const heroGoal = director.progress(0, scroll);
        const isFirst = this.position < 0;
        const jump = isFirst || options.isReduced || Math.abs(goal - this.position) > 2.5;
        this.position = jump ? goal : damp(this.position, goal, 7, seconds);
        this.hero = isFirst || options.isReduced ? heroGoal : damp(this.hero, heroGoal, 7, seconds);
        this.pointer = [damp(this.pointer[0], this.pointerGoal[0], 3, seconds), damp(this.pointer[1], this.pointerGoal[1], 3, seconds)];

        const time = options.isReduced ? 0 : (now - this.startedAt) / 1000;
        const beat = this.follow(scroll, seconds);
        if (beat.isInside && this.qogoz) {
            const { width, height } = this;
            this.pin?.removeAttribute("data-on");
            this.qogoz.draw({ beat, time, seconds, width, height, pointer: this.pointer, isReduced: options.isReduced, lushness: this.current.level < 2 ? 1 : 0.5 });
            this.qogoz.cloud(beat.cover, this.storyScroll, time, width, height);
            return Math.abs(scroll - this.storyScroll) > 1;
        }
        const view = director.view(this.position);
        if (!view) return false;
        const shot = this.shoot(view, time, scroll, seconds, beat.cover);
        const particle = this.particleFrame(view, time, shot.aspect, seconds);
        this.paint(shot, particle);
        this.qogoz?.cloud(beat.cover, this.storyScroll, time, this.width, this.height);
        this.placeLabel(view);
        this.placePin(shot, time);
        return Math.abs(goal - this.position) > 0.001 || this.worlds.isMoving;
    }

    /** Hikoya aylantirishga yumshoq ergashadi; uzoqqa sakralsa — darhol o'sha joyda. */
    private follow(scroll: number, seconds: number): Beat {
        const isFar = this.storyScroll < 0 || Math.abs(scroll - this.storyScroll) > window.innerHeight * 2.5;
        this.storyScroll = isFar || this.options.isReduced ? scroll : damp(this.storyScroll, scroll, 7, seconds);
        const beat = this.story.at(this.storyScroll);
        const isInside = beat.isInside && this.qogoz !== null;
        if (isInside !== this.isInside) {
            this.isInside = isInside;
            this.current.samples = [];
            this.resize();
        }
        this.cover = this.qogoz ? beat.cover : 0;
        if (!this.qogoz) return { ...beat, cover: 0 };
        // Odam shu joyda turganida yuklansa: sahna birdan almashmaydi, bulut orasidan ochiladi
        const veil = isInside && !this.options.isReduced ? 1 - (performance.now() - this.qogozSince) / VEIL_MS : 0;
        return veil > beat.cover ? { ...beat, cover: veil } : beat;
    }

    /** `cover` — bulut qoplami: u quyuqlashgan sari kamera Samarqandga yaqinlashadi. */
    private shoot(view: View, time: number, scroll: number, seconds: number, cover: number): Shot {
        const { position, hero, pointer, options } = this;
        const aspect = this.width / this.height;
        const isTall = aspect < 0.95;
        const orbit = this.open(cameraPose(view, hero, isTall), time);
        const dive = lerp(1, 0.34, cover);
        const pose: Pose = { ...orbit, eye: [orbit.eye[0] * dive, orbit.eye[1] * dive, orbit.eye[2] * dive] };
        const frame = lookAt(pose.eye, aim(pose, pointer));
        const lens = perspective(pose.tan, aspect, 0.1, 1000, 0, 0);
        const hasEarth = isEarthVisible(pose.eye, frame.forward, pose.tan, aspect);
        this.hasEarth = hasEarth;
        const sun = sunDirection(pose);
        const stage = { position, scroll, tan: pose.tan, aspect, isTall, pointer, seconds: options.isReduced ? 0 : seconds };
        const bodies = this.worlds.place(stage, getDirection());
        const meteors = lerp(view.from.meteors ?? METEORS, view.to.meteors ?? METEORS, view.mix);
        if (!options.isReduced) this.space.effects.update(seconds, meteors, aspect);
        return {
            ...frame,
            tan: pose.tan,
            aspect,
            sky: multiply(lens, viewMatrix({ ...frame, eye: [0, 0, 0] })),
            sun,
            hasEarth,
            cities: pose.cities,
            starlight: lerp(1, 0.25, smooth(pose.sunLift / 0.15)),
            figures: lerp(view.from.figures, view.to.figures, view.mix),
            time,
            bodies,
            // Tez uchish chiziqlari — kuchli harakat: «harakatni kamaytirish» yoqilgan bo'lsa chizilmaydi
            extras: { ...extrasOf(view, stage, bodies, time), ...(options.isReduced && { warp: 0 }) },
            flare: hasEarth ? flareOf(sun, pose.sunLift, frame, pose.tan, aspect) : null,
        };
    }

    /** Birinchi soniyalar: qorong'i Yer chetidan quyosh mo'ralaydi, Samarqand chiroqlari yonadi. */
    private open(pose: Pose, time: number): Pose {
        if (this.options.isReduced || time > OPENING) return pose;
        const isHere = Math.max(0, 1 - this.position);
        const away = (1 - smooth(time / OPENING)) * isHere;
        return {
            ...pose,
            eye: [pose.eye[0], pose.eye[1] + away * 7, pose.eye[2] + away * 12],
            sunLift: pose.sunLift - (1 - smooth(time / SUNRISE)) * 0.09 * isHere,
            cities: pose.cities * lerp(1, flicker((time - 0.4) / LIGHTS_ON), isHere),
        };
    }

    private particleFrame(view: View, time: number, aspect: number, seconds: number): ParticleFrame {
        const key = getDistrict();
        const district = key ? DISTRICT_SHAPES.findIndex((shape) => shape.key === key) + 1 : 0;
        const goal = district ? 1 : 0;
        this.lift = this.options.isReduced ? goal : damp(this.lift, goal, 8, seconds || 1);
        if (district) this.lastDistrict = district;
        return {
            view,
            time,
            aspect,
            isTall: aspect < 0.95,
            pointer: this.pointer,
            motion: this.options.isReduced ? 0 : 1,
            lift: this.lift,
            district: this.lift > 0.02 ? district || this.lastDistrict : 0,
        };
    }

    private paint(shot: Shot, particle: ParticleFrame) {
        const { gl, space, bloom, particles, width, height } = this;
        particles.update(particle);
        aimAt(gl, null, width, height);
        space.draw(shot, 0, width, height);
        particles.draw(particle, 0, height);
        bloom.render(
            (w, h) => {
                space.draw(shot, 1, w, h);
                particles.draw(particle, 1, h);
            },
            width,
            height,
            0.62,
        );
    }

    /** Samarqand — sahnaning (0, 0, 0) nuqtasi; belgi faqat ochilishda ko'rinadi. */
    private placePin({ eye, right, up, forward, tan, aspect }: Shot, time: number) {
        const { pin } = this;
        if (!pin) return;
        const isShown = this.position < 0.25 && (this.options.isReduced || time > PIN_AFTER);
        pin.toggleAttribute("data-on", isShown);
        if (!isShown) return;
        const toCity: Vec3 = [-eye[0], -eye[1], -eye[2]];
        const depth = dot(toCity, forward) * tan;
        const x = ((dot(toCity, right) / (depth * aspect) + 1) / 2) * this.canvas.clientWidth;
        const y = ((1 - dot(toCity, up) / depth) / 2) * this.canvas.clientHeight;
        pin.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
    }

    private placeLabel({ from, to, mix }: View) {
        const { label } = osmonBus;
        const key = getDistrict();
        if (!label || !key) return;
        const isMap = mix < 0.5 ? from.shape === "xarita" : to.shape === "xarita";
        const at = isMap ? this.particles.locate(key) : null;
        label.style.visibility = at ? "visible" : "hidden";
        if (!at) return;
        const x = ((at[0] + 1) / 2) * this.canvas.clientWidth;
        const y = ((1 - at[1]) / 2) * this.canvas.clientHeight;
        label.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
    }
}

function aim({ eye, yaw, pitch }: Pose, pointer: readonly [number, number]): Vec3 {
    const [side, rise] = [yaw + pointer[0] * 0.012, pitch + pointer[1] * 0.008];
    return [eye[0] + Math.sin(side) * Math.cos(rise), eye[1] + Math.sin(rise), eye[2] - Math.cos(side) * Math.cos(rise)];
}

/** Shahar chiroqlari bir zumda emas, bir-ikki miltillab yonadi. */
function flicker(t: number) {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    const blink = t > 0.16 && t < 0.24 ? 0.35 : t > 0.34 && t < 0.38 ? 0.6 : 1;
    return smooth(t * 1.15) * blink;
}

/** Ichki (integratsiyalangan) va eski telefon videokartalari — kamroq pikseldan boshlaymiz. */
function isWeak(gl: Gl) {
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    return /intel|mali|adreno|powervr|radeon\(tm\) graphics|vega \d\b|basic render/i.test(name);
}
