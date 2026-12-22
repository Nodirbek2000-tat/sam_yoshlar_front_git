import type { Source } from "./gl";
import { FINISH, HASH, HEAD, RAY, STEPS } from "./glsl";
import { CRADLE_FRAGMENT, STREAK_FRAGMENT, STREAK_VERTEX, TRAIL_FRAGMENT, TRAIL_VERTEX } from "./shaders-effects";
import {
    COVER_FRAGMENT,
    EARTH_FRAGMENT,
    FLARE_FRAGMENT,
    PATCH_VERTEX,
    PLANET_FRAGMENT,
    SKIN_FRAGMENT,
    SUN_FRAGMENT,
} from "./shaders-space";

/* ---------------------------------- osmon ---------------------------------- */

/** Qora bo'shliq va Somon yo'li. */
const SKY_FRAGMENT = /* glsl */ `${HEAD}${HASH}${RAY}
out vec4 outColor;
uniform sampler2D uNebula;
uniform float uAmount;
${FINISH}
void main() {
  vec3 d = rayAt(vUv);
  vec2 uv = vec2(atan(d.x, -d.z) / 6.2831853 + 0.5, asin(clamp(d.y, -1.0, 1.0)) / 3.14159265 + 0.5);
  vec3 cloud = textureLod(uNebula, uv, 0.0).rgb;
  outColor = vec4(finish(vec3(0.0016, 0.0026, 0.0068) + cloud * cloud * uAmount), 1.0);
}`;

/** Somon yo'li — bir marta chizib qo'yiladi, keyin har kadrda faqat o'qiladi. */
const NEBULA_FRAGMENT = /* glsl */ `${HEAD}${HASH}${STEPS}
in vec2 vUv;
out vec4 outColor;
float noise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = p - i;
  f = f * f * (3.0 - 2.0 * f);
  vec2 n = vec2(1.0, 0.0);
  return mix(
    mix(mix(hash13(i), hash13(i + n.xyy), f.x), mix(hash13(i + n.yxy), hash13(i + n.xxy), f.x), f.y),
    mix(mix(hash13(i + n.yyx), hash13(i + n.xyx), f.x), mix(hash13(i + n.yxx), hash13(i + n.xxx), f.x), f.y), f.z);
}
float fbm(vec3 p) {
  float sum = 0.0;
  float weight = 0.5;
  for (int i = 0; i < 6 + uNone; i++) {
    sum += weight * noise(p);
    p = p.yzx * 2.03 + vec3(17.1, 9.2, 5.7);
    weight *= 0.52;
  }
  return sum;
}
void main() {
  float azimuth = (vUv.x - 0.5) * 6.2831853;
  float height = (vUv.y - 0.5) * 3.14159265;
  vec3 d = vec3(sin(azimuth) * cos(height), sin(height), -cos(azimuth) * cos(height));
  vec3 pole = normalize(vec3(0.62, 0.30, 0.52));
  vec3 core = normalize(cross(pole, vec3(0.1, 0.35, 1.0)));
  float warp = fbm(d * 3.0) - 0.5;
  float across = dot(d, pole) + warp * 0.16;
  float band = exp(-across * across * 26.0);
  float heart = exp(-across * across * 130.0);
  float toCore = 0.45 + 0.55 * smoothstep(-0.4, 1.0, abs(dot(d, core)));
  float cloud = fbm(d * 5.5 + 3.0);
  float fine = fbm(d * 15.0 + 9.0);
  float dust = smoothstep(0.42, 0.74, fbm(d * vec3(7.0, 7.0, 7.0) + 21.0) + heart * 0.16);
  float light = band * (0.25 + 1.5 * cloud * cloud) + heart * 0.55 * fine;
  light *= toCore * mix(1.0, 0.16, dust * band);
  vec3 c = mix(vec3(0.050, 0.085, 0.230), vec3(0.340, 0.250, 0.260), heart * 0.9) * light;
  float veil = smoothstep(0.45, 0.85, fbm(d * 2.1 + 40.0));
  c += vec3(0.004, 0.012, 0.022) * veil + vec3(0.010, 0.003, 0.016) * smoothstep(0.5, 0.9, fbm(d * 2.6 + 70.0));
  outColor = vec4(sqrt(c), 1.0);
}`;

/* ---------------------------------- yulduzlar ---------------------------------- */

/** Yulduzlar cheksiz uzoqda: ularga faqat kameraning burilishi ta'sir qiladi. */
const STAR_VERTEX = /* glsl */ `#version 300 es
in vec3 aPlace;
in float aSize;
in vec3 aColor;
in float aPhase;
out vec3 vColor;
out float vSharp;
uniform mat4 uViewProjection;
uniform float uPixels;
uniform float uTime;
uniform float uFade;
void main() {
  gl_Position = uViewProjection * vec4(aPlace, 1.0);
  float size = aSize * uPixels;
  // Pikseldan kichik yulduz miltillamaydi: o'lchami emas, yorug'ligi kamayadi
  float light = uFade * (0.86 + 0.14 * sin(uTime * (0.7 + aPhase * 1.9) + aPhase * 40.0)) * min(1.0, size * size / 2.6);
  vSharp = smoothstep(4.5, 9.0, aSize);
  gl_PointSize = clamp(size, 1.6, 64.0);
  vColor = aColor * light;
}`;

const STAR_FRAGMENT = /* glsl */ `${HEAD}
in vec3 vColor;
in float vSharp;
out vec4 outColor;
uniform float uMode;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float r = dot(p, p);
  if (r > 1.0) discard;
  float edge = 1.0 - r;
  float glow = edge * edge * edge * (0.35 + 0.65 * exp(-r * 9.0));
  float rays = exp(-abs(p.x) * 22.0) + exp(-abs(p.y) * 22.0);
  glow = mix(glow, exp(-r * 42.0) * 1.4 + exp(-r * 7.0) * 0.16 + rays * edge * edge * 0.34, vSharp);
  outColor = uMode > 0.5 ? vec4(vColor * glow * 0.33, 1.0) : vec4(vColor * glow, 1.0);
}`;

const LINE_VERTEX = /* glsl */ `#version 300 es
in vec3 aPlace;
uniform mat4 uViewProjection;
void main() {
  gl_Position = uViewProjection * vec4(aPlace, 1.0);
  gl_Position.z = gl_Position.w * 0.99999;
}`;

const LINE_FRAGMENT = /* glsl */ `${HEAD}
out vec4 outColor;
uniform float uFade;
void main() {
  outColor = vec4(vec3(0.40, 0.72, 0.86) * uFade, 1.0);
}`;

/* ---------------------------------- zarralar ---------------------------------- */

const PARTICLE_VERTEX = /* glsl */ `#version 300 es
in vec4 aFrom;
in vec4 aFromColor;
in vec4 aTo;
in vec4 aToColor;
out vec3 vColor;
uniform mat4 uFromModel;
uniform mat4 uToModel;
uniform mat4 uViewProjection;
uniform float uMix;
uniform float uTime;
uniform float uPixels;
uniform float uSwirl;
uniform float uLift;
// x — ravshanlik, y — ko'tarilish tezligi, z — yoritilgan guruh
uniform vec3 uFromLook;
uniform vec3 uToLook;

float seedOf(float n) { return fract(sin(n * 12.9898) * 43758.5453); }

vec3 move(vec3 p, vec3 look, float group) {
  if (look.y > 0.0) p.y = mod(p.y + uTime * look.y + 1.6, 3.2) - 1.6;
  if (look.z > 0.5 && abs(group - look.z) < 0.5) p.y += 0.055 * uLift;
  return p;
}
float shine(vec3 look, float group) {
  float isOn = look.z > 0.5 ? step(abs(group - look.z), 0.5) : 0.0;
  float isOther = look.z > 0.5 ? step(0.5, group) * (1.0 - isOn) : 0.0;
  return look.x * (1.0 + (1.5 * isOn - 0.35 * isOther) * uLift);
}

void main() {
  float seed = seedOf(float(gl_VertexID) + 1.0);
  float t = clamp(uMix * 1.55 - seed * 0.55, 0.0, 1.0);
  t = t * t * (3.0 - 2.0 * t);
  float fromGroup = floor(aFromColor.a * 255.0 + 0.5);
  float toGroup = floor(aToColor.a * 255.0 + 0.5);
  vec3 a = (uFromModel * vec4(move(aFrom.xyz, uFromLook, fromGroup), 1.0)).xyz;
  vec3 b = (uToModel * vec4(move(aTo.xyz, uToLook, toGroup), 1.0)).xyz;
  vec3 p = mix(a, b, t);

  // Yo'lda zarralar to'g'ri emas, girdob bo'lib uchadi
  float way = 4.0 * t * (1.0 - t) * uSwirl;
  float turn = seed * 6.2831853 + p.y * 2.2 + uTime * 0.5;
  p += way * (0.16 + 0.34 * seed) * vec3(cos(turn), sin(turn * 1.3) * 0.75, sin(turn));
  p += 0.0045 * uSwirl * vec3(sin(uTime * 0.9 + seed * 90.0), cos(uTime * 0.7 + seed * 70.0), 0.0);

  gl_Position = uViewProjection * vec4(p, 1.0);
  float size = mix(aFrom.w, aTo.w, t) * uPixels / gl_Position.w;
  float light = mix(shine(uFromLook, fromGroup), shine(uToLook, toGroup), t);
  light *= 0.86 + 0.14 * sin(uTime * (1.0 + seed * 2.0) + seed * 50.0);
  light *= min(1.0, size * size / 3.2) * (1.0 + 0.7 * way);
  // Kameraga juda yaqin zarra katta dog' bo'lib qolmasin
  light *= smoothstep(0.35, 1.1, gl_Position.w);
  gl_PointSize = clamp(size, 1.8, 26.0);
  vColor = mix(aFromColor.rgb, aToColor.rgb, t) * light;
}`;

const PARTICLE_FRAGMENT = /* glsl */ `${HEAD}
in vec3 vColor;
out vec4 outColor;
uniform float uMode;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float r = dot(p, p);
  if (r > 1.0) discard;
  float dot_ = smoothstep(1.0, 0.15, r);
  outColor = vec4(vColor * dot_ * (uMode > 0.5 ? 0.30 : 0.95), 1.0);
}`;

/* ---------------------------------- yog'du ---------------------------------- */

const SHRINK_FRAGMENT = /* glsl */ `${HEAD}
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uSource;
void main() {
  vec2 px = 1.0 / vec2(textureSize(uSource, 0));
  vec3 sum = texture(uSource, vUv).rgb * 4.0;
  sum += texture(uSource, vUv + px * vec2(1.0, 1.0)).rgb + texture(uSource, vUv + px * vec2(-1.0, 1.0)).rgb;
  sum += texture(uSource, vUv + px * vec2(1.0, -1.0)).rgb + texture(uSource, vUv + px * vec2(-1.0, -1.0)).rgb;
  outColor = vec4(sum / 8.0, 1.0);
}`;

const GROW_FRAGMENT = /* glsl */ `${HEAD}${HASH}
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uSource;
uniform float uStrength;
uniform float uToScreen;
void main() {
  vec2 px = 1.0 / vec2(textureSize(uSource, 0));
  vec3 sum = texture(uSource, vUv + px * vec2(-1.0, 0.0)).rgb + texture(uSource, vUv + px * vec2(1.0, 0.0)).rgb;
  sum += texture(uSource, vUv + px * vec2(0.0, -1.0)).rgb + texture(uSource, vUv + px * vec2(0.0, 1.0)).rgb;
  sum = sum * 2.0 + texture(uSource, vUv + px * 0.5).rgb + texture(uSource, vUv - px * 0.5).rgb;
  sum += texture(uSource, vUv + px * vec2(0.5, -0.5)).rgb + texture(uSource, vUv + px * vec2(-0.5, 0.5)).rgb;
  vec3 c = sum / 12.0 * uStrength;
  if (uToScreen > 0.5) c = pow(c / (1.0 + c), vec3(0.80)) + (hash12(gl_FragCoord.xy) - 0.5) / 255.0;
  outColor = vec4(max(c, 0.0), 1.0);
}`;

export const SOURCES = {
    nebula: { fragment: NEBULA_FRAGMENT },
    cover: { fragment: COVER_FRAGMENT },
    skin: { fragment: SKIN_FRAGMENT },
    sky: { fragment: SKY_FRAGMENT },
    star: { vertex: STAR_VERTEX, fragment: STAR_FRAGMENT, attributes: ["aPlace", "aSize", "aColor", "aPhase"] },
    line: { vertex: LINE_VERTEX, fragment: LINE_FRAGMENT, attributes: ["aPlace"] },
    earth: { fragment: EARTH_FRAGMENT },
    planet: { vertex: PATCH_VERTEX, fragment: PLANET_FRAGMENT },
    sun: { vertex: PATCH_VERTEX, fragment: SUN_FRAGMENT },
    flare: { fragment: FLARE_FRAGMENT },
    streak: { vertex: STREAK_VERTEX, fragment: STREAK_FRAGMENT, attributes: ["aPlace", "aSide"] },
    trail: { vertex: TRAIL_VERTEX, fragment: TRAIL_FRAGMENT },
    cradle: { vertex: PATCH_VERTEX, fragment: CRADLE_FRAGMENT },
    particle: {
        vertex: PARTICLE_VERTEX,
        fragment: PARTICLE_FRAGMENT,
        attributes: ["aFrom", "aFromColor", "aTo", "aToColor"],
    },
    shrink: { fragment: SHRINK_FRAGMENT },
    grow: { fragment: GROW_FRAGMENT },
} as const satisfies Record<string, Source>;

export type ProgramName = keyof typeof SOURCES;
