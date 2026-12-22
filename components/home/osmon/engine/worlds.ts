import type { Director, Pose, View, World } from "./director";
import type { Extras } from "./effects";
import { cross, damp, lerp, normalize, smooth, type Frame, type Vec3 } from "./math";
import { DIRECTION_PLANETS, PLANETS } from "./planets";
import type { Body, Flare } from "./space";

/** Kameradan bo'lim sayyorasigacha masofa va yonidan uchib o'tish tezligi. */
const DISTANCE = 10;
const APPROACH = 2.3;
const LEAVE = 2.1;
/** Yo'nalish almashganda yangi sayyora shu tezlikda yetib keladi */
const SWAP_RATE = 5;

export interface Stage {
    readonly position: number;
    readonly scroll: number;
    readonly tan: number;
    readonly aspect: number;
    readonly isTall: boolean;
    readonly pointer: readonly [number, number];
    readonly seconds: number;
}

/** Bo'limlardagi dunyolarni kadrga joylaydi: kelayotgani kichik, o'tib ketgani yondan chiqib ketadi. */
export class Worlds {
    private shown = 0;
    private previous = 0;
    private arrival = 1;

    constructor(private readonly director: Director) {}

    /** Yo'nalish sayyoralari almashayotgan bo'lsa — `true`. */
    get isMoving() {
        return this.arrival < 0.995;
    }

    place(stage: Stage, direction: number): Body[] {
        this.follow(direction, stage.seconds);
        const { position } = stage;
        const near = [Math.floor(position) - 1, Math.floor(position), Math.floor(position) + 1, Math.floor(position) + 2];
        return near.flatMap((index) => {
            const world = this.director.stop(index)?.world;
            const travel = index - position;
            if (!world || travel < -1.2 || travel > 1.25) return [];
            return this.bodies(world, travel, stage, this.director.progress(index, stage.scroll));
        });
    }

    private follow(direction: number, seconds: number) {
        const goal = direction < 0 ? this.shown : direction % DIRECTION_PLANETS.length;
        if (goal !== this.shown) {
            this.previous = this.shown;
            this.shown = goal;
            this.arrival = 0;
        }
        this.arrival = seconds ? damp(this.arrival, 1, SWAP_RATE, seconds) : 1;
    }

    private bodies(world: World, travel: number, stage: Stage, progress: number): Body[] {
        const put = (planet: Body["planet"], shift: number): Body => ({ ...locate(world, shift, stage, progress), planet, life: smooth(progress * 1.25) });
        if (world.planet === "yulduz") {
            const star = put("yulduz", travel);
            return [{ ...star, radius: star.radius * starSize(star.life) }];
        }
        if (world.planet !== "yonalish") return [put(PLANETS[world.planet], travel)];
        const isSettled = !this.isMoving;
        const next = put(DIRECTION_PLANETS[this.shown], travel + (1 - this.arrival) * 0.9);
        return isSettled ? [next] : [next, put(DIRECTION_PLANETS[this.previous], travel - this.arrival * 1.15)];
    }
}

/** Yulduz kichik uchqundan boshlanib, bo'lim oxirida to'liq kattalashadi. */
const starSize = (life: number) => lerp(0.34, 1, life);

function locate(world: World, travel: number, { tan, aspect, isTall, pointer }: Stage, progress: number): Omit<Body, "planet" | "life"> {
    const spot = isTall ? world.tall : world.wide;
    const radius = spot.r * tan * DISTANCE;
    const drift = (progress - 0.5) * 0.06;
    const x = (spot.x + pointer[0] * 0.012 + drift) * aspect * tan * DISTANCE;
    const y = (spot.y + pointer[1] * 0.012 - drift) * tan * DISTANCE;
    // O'tib ketayotgan sayyora kameraga tegmasin: yonga suriladi
    const offset = Math.hypot(x, y) || 1;
    const push = travel < 0 ? lerp(1, Math.max(1, (radius * 2.4) / offset), smooth(-travel)) : 1;
    const depth = DISTANCE * Math.exp((travel > 0 ? APPROACH : LEAVE) * travel);
    return {
        at: [x * push, y * push, -depth],
        radius,
        light: normalize(world.light),
        fade: smooth((0.96 - travel) / 0.3) * smooth((travel + 1) / 0.45),
    };
}

/* ---------------------------------- bezaklar ---------------------------------- */

/** Yerdan koinotga (yoki qaytishda) uchish to'liq kuchda, qo'shni dunyolar orasida — yengil. */
const LEAP = 1;
const HOP = 0.34;

/** Tez uchish chiziqlari, kometa va yulduz beshigi — hammasi sahifaning joyiga bog'liq. */
export function extrasOf({ from, to, mix }: View, { position, tan, aspect, isTall }: Stage, bodies: readonly Body[], time: number): Extras {
    const isLeap = Boolean(from.isDeep) !== Boolean(to.isDeep);
    const isHop = Boolean(from.isDeep && to.isDeep) && from.camera !== to.camera;
    const warp = (isLeap ? LEAP : isHop ? HOP : 0) * Math.sin(Math.PI * mix) ** 1.5;

    const comets = [{ stop: from, near: 1 - mix, side: -mix }, { stop: to, near: mix, side: 1 - mix }];
    const seen = comets.find(({ stop, near }) => stop.comet && near > 0.02);
    const spot = seen?.stop.comet?.[isTall ? "tall" : "wide"];

    const star = bodies.find((body) => body.planet === "yulduz");
    const depth = star ? -star.at[2] * tan : 1;
    return {
        warp,
        travel: position * 1.7 + time * 0.02,
        comet:
            seen && spot
                ? {
                      x: (spot.x + seen.side * 0.7) * aspect - (time * 0.004) % 0.4,
                      y: spot.y + seen.side * 0.3,
                      length: spot.r,
                      fade: smooth(seen.near * 1.4),
                  }
                : null,
        cradle: star
            ? { x: star.at[0] / depth, y: star.at[1] / depth, reach: (star.radius / starSize(star.life) / depth) * 4.2, life: star.life, fade: star.fade }
            : null,
    };
}

/* ---------------------------------- quyosh ---------------------------------- */

const EARTH_CENTER = -100;
const EARTH_RADIUS = 100;

/** Yer cheti kameradan gorizontga nisbatan necha radian pastda ko'rinadi. */
function horizon(eye: Vec3) {
    const from: Vec3 = [eye[0], eye[1] - EARTH_CENTER, eye[2]];
    const distance = Math.hypot(...from);
    return { up: normalize(from), dip: Math.acos(Math.min(1, EARTH_RADIUS / distance)) };
}

/** Quyosh yo'nalishi: Yer chetining `sunYaw` tomonida, chetdan `sunLift` radian balandda. */
export function sunDirection({ eye, sunYaw, sunLift }: Pose): Vec3 {
    const { up, dip } = horizon(eye);
    const east = normalize(cross([0, 0, -1], up));
    const north = cross(up, east);
    const [c, s] = [Math.cos(sunYaw), Math.sin(sunYaw)];
    const level: Vec3 = [north[0] * c + east[0] * s, north[1] * c + east[1] * s, north[2] * c + east[2] * s];
    const angle = dip - sunLift;
    const [down, along] = [Math.sin(angle), Math.cos(angle)];
    return normalize([level[0] * along - up[0] * down, level[1] * along - up[1] * down, level[2] * along - up[2] * down]);
}

/** Yer kadrda ko'rinadimi: chetining eng baland nuqtasi pastki chetdan yuqoridami. */
export function isEarthVisible(eye: Vec3, forward: Vec3, tan: number, aspect: number) {
    const { up, dip } = horizon(eye);
    const tilt = Math.asin(Math.max(-1, Math.min(1, forward[0] * up[0] + forward[1] * up[1] + forward[2] * up[2])));
    const reach = Math.atan(tan * Math.hypot(1, Math.min(aspect, 1.2) * 0.5));
    return tilt - reach < -dip + 0.06;
}

/** Quyosh Yer chetidan mo'ralasa — linzadagi nur. Chetga yaqin joyda havo uni qizartiradi. */
export function flareOf(sun: Vec3, lift: number, frame: Frame, tan: number, aspect: number): Flare | null {
    const dot = (axis: Vec3) => sun[0] * axis[0] + sun[1] * axis[1] + sun[2] * axis[2];
    const front = dot(frame.forward);
    const power = smooth((lift + 0.012) / 0.03);
    if (front < 0.2 || power < 0.01) return null;
    const [x, y] = [dot(frame.right) / front / (tan * aspect), dot(frame.up) / front / tan];
    const edge = smooth((1.5 - Math.max(Math.abs(x), Math.abs(y))) / 0.5);
    if (edge < 0.01) return null;
    const high = smooth(lift / 0.09);
    return { x, y, power: power * edge * lerp(0.9, 1.15, high), color: [1, lerp(0.66, 0.92, high), lerp(0.36, 0.8, high)] };
}
