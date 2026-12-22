import { STEPS } from "@/components/home/osmon/engine/glsl";

import { f, HASH, HEAD, LIGHT } from "./glsl";
import { LAND, RIVER, WATER } from "./plan";

/**
 * Haqiqiydek yer: tog'lar, daryo vodiysi, o't va osmon.
 *
 * Yer shakli ochilishda bir marta videokartada hisoblanadi: tizmalar ustidan
 * suv o'yib ketgan jarliklar tushiriladi, keyin shundan qiyalik va soyalar
 * olinadi. Har kadrda esa faqat tayyor rasmlardan o'qiladi — shuning uchun yengil.
 */

/** Yer rasmidagi joy ↔ sahnadagi joy va balandlikni o'qish */
const PLACE = /* glsl */ `
const float SIZE = ${f(LAND.size)};
const float LOW = ${f(LAND.low)};
const float RANGE = ${f(LAND.range)};
const float WATER = ${f(WATER)};
float bankAt(vec2 p) { return abs(p.y - (${f(RIVER.z)} + ${f(RIVER.sway)} * sin(p.x * ${f(RIVER.wave)} + ${f(RIVER.shift)}))); }
`;

/** Balandlik ikki baytda yotadi: silliq bo'lishi uchun to'rt qo'shni o'zimiz aralashtiriladi */
const HEIGHT_READ = /* glsl */ `
uniform sampler2D uHeight;
float heightCell(ivec2 at) {
  vec4 c = texelFetch(uHeight, clamp(at, ivec2(0), textureSize(uHeight, 0) - 1), 0);
  return (c.r * 65280.0 + c.g * 255.0) / 65535.0 * RANGE + LOW;
}
float landHeight(vec2 p) {
  vec2 q = (p / SIZE + 0.5) * vec2(textureSize(uHeight, 0)) - 0.5;
  ivec2 i = ivec2(floor(q));
  vec2 k = fract(q);
  return mix(mix(heightCell(i), heightCell(i + ivec2(1, 0)), k.x), mix(heightCell(i + ivec2(0, 1)), heightCell(i + 1), k.x), k.y);
}
`;

/* ---------------------------------- bir martalik rasmlar ---------------------------------- */

const HEIGHT_FRAGMENT = /* glsl */ `${HEAD}${STEPS}
in vec2 vUv;
out vec4 outColor;
${HASH}${PLACE}
const float TAU = 6.2831853;
vec2 lean(vec2 cell) { float a = hash(cell) * TAU; return vec2(cos(a), sin(a)); }
float swell(vec2 p) {
  vec2 i = floor(p);
  vec2 k = p - i;
  vec2 u = k * k * k * (k * (k * 6.0 - 15.0) + 10.0);
  return mix(
    mix(dot(lean(i), k), dot(lean(i + vec2(1.0, 0.0)), k - vec2(1.0, 0.0)), u.x),
    mix(dot(lean(i + vec2(0.0, 1.0)), k - vec2(0.0, 1.0)), dot(lean(i + 1.0), k - 1.0), u.x), u.y);
}
/** Tizmalar: o'tkir qirrali, bir-biriga ulanib ketgan */
float ridges(vec2 p) {
  p += vec2(swell(p / 47.0 + 3.0), swell(p / 47.0 + 19.0)) * 17.0;
  float sum = 0.0;
  float amp = 1.0;
  float wave = 1.0 / 74.0;
  float hold = 1.0;
  for (int i = 0; i < 5 + uNone; i++) {
    float n = swell(p * wave + float(i) * 7.3);
    float ridge = 1.0 - sqrt(n * n + 0.0036) * 1.9;
    ridge = max(ridge, 0.0);
    sum += ridge * ridge * amp * hold;
    hold = clamp(ridge * 1.35, 0.15, 1.0);
    amp *= 0.4;
    wave *= 2.03;
  }
  return sum / 1.62;
}
/** Suv o'yishidan oldingi yer */
float base(vec2 p) {
  float r = length(p);
  float bank = bankAt(p);
  float north = 0.2 + 0.8 * smoothstep(0.5, -0.55, p.y / max(r, 1.0));
  float rise = smoothstep(46.0, 150.0, r) * north * smoothstep(10.0, 62.0, bank);
  float peaks = ridges(p) * rise * mix(34.0, 50.0, smoothstep(110.0, 220.0, r));
  float hills = (swell(p / 27.0) + 0.5 * swell(p / 12.0 + 4.0) + 0.55) * 3.6 * smoothstep(24.0, 82.0, r) * smoothstep(3.0, 26.0, bank);
  float roll = (swell(p / 13.0 + 9.0) * 0.5 + swell(p / 5.0) * 0.13) * smoothstep(7.0, 20.0, r) * smoothstep(2.0, 11.0, bank);
  // Vodiy tubi daryo sathidan past tushmaydi
  return max(peaks + hills + roll, 0.0);
}
/** Qiyalik bo'ylab pastga cho'zilgan jo'yaklar: qiymati va qiyaligi */
vec3 gully(vec2 p, vec2 across) {
  vec2 cell = floor(p);
  vec2 k = p - cell;
  vec3 sum = vec3(0.0);
  float all = 0.0;
  for (int j = -1; j <= 2 + uNone; j++) {
    for (int i = -1; i <= 2 + uNone; i++) {
      vec2 o = vec2(float(i), float(j));
      vec2 d = k - o - (vec2(hash(cell + o), hash(cell + o + 41.7)) - 0.5) * 0.9;
      float near = exp(-dot(d, d) * 2.1);
      float phase = dot(d, across) * TAU;
      sum += vec3(cos(phase), -sin(phase) * across * TAU) * near;
      all += near;
    }
  }
  return sum / all;
}
void main() {
  vec2 p = (vUv - 0.5) * SIZE;
  float h = base(p);
  const float e = 0.8;
  vec2 slope = (vec2(base(p + vec2(e, 0.0)), base(p + vec2(0.0, e))) - h) / e;
  float amp = 2.5;
  float wave = 1.0 / 17.0;
  float top = smoothstep(1.5, 12.0, h);
  for (int i = 0; i < 6 + uNone; i++) {
    float steep = length(slope);
    vec2 across = vec2(-slope.y, slope.x) / max(steep, 1e-4);
    vec3 cut = gully(p * wave, across * 0.95);
    float power = amp * smoothstep(0.02, 0.85, steep) * mix(0.3, 1.0, top);
    h += (cut.x - 0.35) * power;
    slope += cut.yz * wave * power * 0.8;
    amp *= 0.47;
    wave *= 1.95;
  }
  // Daryo o'zani: qirg'og'i egri-bugri, chetida sayoz
  float bank = bankAt(p) + swell(p / 4.6) * 1.1 + swell(p / 1.7) * 0.25;
  h = mix(-1.3, h, smoothstep(${f(RIVER.half * 0.55)}, ${f(RIVER.half * 2.1)}, bank));
  float packed_ = clamp((h - LOW) / RANGE, 0.0, 1.0) * 65535.0;
  outColor = vec4(floor(packed_ / 256.0) / 255.0, mod(floor(packed_), 256.0) / 255.0, 0.0, 1.0);
}`;

/** Yer yuzasi: qiyalik (r, g), burchaklardagi soya (b) va taxminiy balandlik (a). */
const SURFACE_FRAGMENT = /* glsl */ `${HEAD}${STEPS}
in vec2 vUv;
out vec4 outColor;
${PLACE}${HEIGHT_READ}
void main() {
  ivec2 at = ivec2(gl_FragCoord.xy);
  float cell = SIZE / float(textureSize(uHeight, 0).x);
  float h = heightCell(at);
  vec2 slope = vec2(heightCell(at + ivec2(1, 0)) - heightCell(at - ivec2(1, 0)), heightCell(at + ivec2(0, 1)) - heightCell(at - ivec2(0, 1))) / (2.0 * cell);
  vec3 n = normalize(vec3(-slope.x, 1.0, -slope.y));
  float closed = 0.0;
  for (int i = 0; i < 12 + uNone; i++) {
    float a = float(i) * 0.5235988 + 0.2;
    vec2 way = vec2(cos(a), sin(a));
    float horizon = 0.0;
    float reach = 2.0;
    for (int j = 0; j < 6 + uNone; j++) {
      horizon = max(horizon, (heightCell(at + ivec2(way * reach)) - h) / (reach * cell));
      reach *= 1.9;
    }
    closed += horizon / sqrt(1.0 + horizon * horizon);
  }
  outColor = vec4(n.xz * 0.5 + 0.5, 1.0 - closed / 12.0, (h - LOW) / RANGE);
}`;

/** Choksiz takrorlanadigan mayda detal: r — tosh va tuproq, g — yumshoq bulut, (b, a) — r ning qiyaligi. */
const DETAIL_FRAGMENT = /* glsl */ `${HEAD}${STEPS}
in vec2 vUv;
out vec4 outColor;
${HASH}
/** Rasm takrorlanganda choki ko'rinmasin. mod() ayrim videokartalarda yaxlitlab yuboradi */
vec2 wrap(vec2 i, float period) { return i - period * step(period - 0.5, i); }
float tile(vec2 p, float period, float seed) {
  vec2 i = floor(p);
  vec2 k = p - i;
  k = k * k * k * (k * (k * 6.0 - 15.0) + 10.0);
  vec2 a = wrap(i, period) + seed;
  vec2 b = wrap(i + 1.0, period) + seed;
  return mix(mix(hash(a), hash(vec2(b.x, a.y)), k.x), mix(hash(vec2(a.x, b.y)), hash(b), k.x), k.y);
}
float rough(vec2 uv) {
  float sum = 0.0;
  float amp = 0.5;
  float period = 7.0;
  for (int i = 0; i < 7 + uNone; i++) {
    float n = tile(uv * period, period, float(i) * 31.0);
    sum += mix(n, 1.0 - abs(n * 2.0 - 1.0), 0.55) * amp;
    amp *= 0.54;
    period *= 2.0;
  }
  return sum;
}
float soft(vec2 uv) {
  float sum = 0.0;
  float amp = 0.5;
  float period = 5.0;
  for (int i = 0; i < 7 + uNone; i++) {
    sum += tile(uv * period, period, 300.0 + float(i) * 17.0) * amp;
    amp *= 0.5;
    period *= 2.0;
  }
  return sum;
}
void main() {
  const float e = 1.0 / 1024.0;
  float r = rough(vUv);
  vec2 slope = vec2(rough(vUv + vec2(e, 0.0)) - rough(vUv - vec2(e, 0.0)), rough(vUv + vec2(0.0, e)) - rough(vUv - vec2(0.0, e))) / (2.0 * e);
  outColor = vec4(clamp((r - 0.18) * 1.35, 0.0, 1.0), clamp((soft(vUv) - 0.5) * 1.7 + 0.5, 0.0, 1.0), clamp(slope * 0.022 + 0.5, 0.0, 1.0));
}`;

/* ---------------------------------- yer ---------------------------------- */

/** Fasllar va o'simlik: yer ham, o't ham bir xil rangda bo'lsin */
const GROWTH = /* glsl */ `
uniform sampler2D uDetail;
uniform float uSeason;
float winter() { return clamp(uSeason - 2.0, 0.0, 1.0); }
vec3 grassTone(float dry) {
  vec3 spring = mix(vec3(0.066, 0.122, 0.024), vec3(0.165, 0.185, 0.05), dry);
  vec3 summer = mix(vec3(0.082, 0.122, 0.028), vec3(0.27, 0.21, 0.08), dry);
  vec3 autumn = mix(vec3(0.19, 0.145, 0.035), vec3(0.33, 0.19, 0.055), dry);
  vec3 c = mix(spring, summer, clamp(uSeason, 0.0, 1.0));
  c = mix(c, autumn, clamp(uSeason - 1.0, 0.0, 1.0));
  return mix(c, vec3(0.36, 0.32, 0.24), winter());
}
/** Lolaqizg'aldoq qoplagan joylar */
float poppies(vec2 p) {
  vec2 front = p - vec2(-3.0, 13.0);
  // Yakuniy kadrning old qismi doim gulzor
  float drift = textureLod(uDetail, p * 0.0135 + vec2(0.37, 0.11), 0.0).g + 0.2 * exp(-dot(front, front) * 0.0045);
  return smoothstep(0.55, 0.72, drift) * smoothstep(3.0, 7.0, length(p)) * (1.0 - clamp(uSeason * 1.6 - 0.5, 0.0, 1.0));
}
`;

const LAND_VERTEX = /* glsl */ `${HEAD}
in vec2 aPos;
uniform mat4 uView;
out vec3 vWorld;
${PLACE}${HEIGHT_READ}
void main() {
  vWorld = vec3(aPos.x, max(landHeight(aPos), WATER), aPos.y);
  gl_Position = uView * vec4(vWorld, 1.0);
}`;

const LAND_FRAGMENT = /* glsl */ `${HEAD}
in vec3 vWorld;
uniform sampler2D uSurface;
out vec4 outColor;
${HASH}${LIGHT}${PLACE}${GROWTH}
/** Tog' soyasi: quyoshga qarab bir necha qadam yuriladi */
float ridgeShade(vec3 at) {
  float open = 1.0;
  float reach = 2.2;
  for (int i = 0; i < 9; i++) {
    vec3 q = at + uSun * reach;
    open = min(open, 0.5 + (q.y - textureLod(uSurface, q.xz / SIZE + 0.5, 0.0).a * RANGE - LOW) / (reach * 0.12 + 0.35));
    reach *= 1.62;
  }
  return smoothstep(0.0, 1.0, clamp(open, 0.0, 1.0));
}
void main() {
  vec2 p = vWorld.xz;
  vec3 toEye = uEye - vWorld;
  float far = length(toEye);
  vec4 surface = texture(uSurface, p / SIZE + 0.5);
  vec2 lean = surface.xy * 2.0 - 1.0;
  vec3 n = vec3(lean.x, sqrt(max(1.0 - dot(lean, lean), 0.02)), lean.y);
  float height = surface.a * RANGE + LOW;
  float closed = surface.b;

  // Uch xil yiriklikdagi detal: uzoqdan tizma, yaqindan tosh va tuproq ko'rinadi
  vec4 wide = texture(uDetail, p * 0.0137);
  vec4 middle = texture(uDetail, p.yx * 0.061 + 0.3);
  vec4 fine = texture(uDetail, p * 0.31);
  float isNear = 1.0 - smoothstep(20.0, 70.0, far);
  float steep = 1.0 - n.y;
  float high = smoothstep(3.0, 11.0, height);
  vec2 bump = (wide.ba - 0.5) * mix(0.25, 1.1, high) + (middle.ba - 0.5) * mix(0.35, 1.25, high) + (fine.ba - 0.5) * mix(0.0, 0.8, isNear);
  // Tik qoya yuzasi yon tomondan qoplanadi: tepadan qoplansa, cho'zilib ketadi
  float cliff = smoothstep(0.12, 0.42, steep);
  vec4 crag = vec4(0.5);
  if (cliff > 0.01) {
    float turn = smoothstep(0.3, 0.7, abs(n.x) / (abs(n.x) + abs(n.z) + 1e-3));
    vec2 east = vWorld.zy * vec2(0.075, 0.034);
    vec2 south = vWorld.xy * vec2(0.075, 0.034);
    crag = mix(texture(uDetail, south), texture(uDetail, east), turn) * 0.6 + mix(texture(uDetail, south * 3.3), texture(uDetail, east * 3.3), turn) * 0.4;
    vec2 notch = (crag.ba - 0.5) * 2.6 * cliff;
    bump += vec2(notch.x * (1.0 - turn), notch.x * turn);
    n.y = max(n.y - notch.y * 0.5, 0.05);
  }
  n = normalize(n + vec3(-bump.x, 0.0, -bump.y));

  float dry = clamp(wide.g * 0.9 + middle.g * 0.5 - 0.36 + smoothstep(1.0, 9.0, height) * 0.4, 0.0, 1.0);
  vec3 grass = grassTone(dry) * (0.72 + fine.r * 0.34 + middle.r * 0.26);
  vec3 soil = mix(vec3(0.15, 0.092, 0.045), vec3(0.28, 0.19, 0.1), middle.r) * (0.75 + fine.r * 0.5);
  float strata = texture(uDetail, vec2(p.x * 0.004 + middle.r * 0.05, height * 0.05)).r;
  vec3 rock = mix(vec3(0.062, 0.052, 0.047), vec3(0.235, 0.19, 0.15), strata * 0.4 + middle.r * 0.25 + mix(0.35, crag.r, cliff) * 0.75 - 0.22);

  float bare = smoothstep(0.6, 0.8, middle.g * 0.6 + wide.r * 0.5 + steep * 0.9);
  vec3 albedo = mix(grass, soil, bare * 0.62);
  // Lolazor uzoqdan ham ko'rinadi: chetiga qarab siyraklashadi, yaqinda esa gulning o'zi turadi
  float field = poppies(p);
  float bloom = mix(0.8, 0.585, field);
  float red = step(0.01, field) * smoothstep(bloom, bloom + 0.07, fine.r * 0.62 + middle.r * 0.44) * smoothstep(20.0, 52.0, far) * (1.0 - smoothstep(1.5, 5.0, height));
  albedo = mix(albedo, vec3(0.44, 0.02, 0.01), red * 0.8);
  // Tog' yonbag'ridagi archazor
  float juniper = smoothstep(0.57, 0.66, middle.r * 0.55 + fine.r * 0.45) * smoothstep(2.0, 5.0, height) * (1.0 - smoothstep(12.0, 19.0, height)) * smoothstep(0.42, 0.6, wide.g);
  albedo = mix(albedo, vec3(0.035, 0.062, 0.026), juniper * 0.85);
  float stony = smoothstep(0.17, 0.36, steep + (middle.r - 0.5) * 0.22 + smoothstep(11.0, 24.0, height) * 0.24);
  albedo = mix(albedo, rock, stony);
  // Qor: balandda va yotiqroq joyda; qishda pastga tushadi
  float line = mix(20.0, -2.0, winter()) + (wide.g - 0.5) * 9.0 + (middle.r - 0.5) * 5.0;
  float snow = smoothstep(line, line + 2.6, height) * (1.0 - smoothstep(0.3, 0.62, steep + (fine.r - 0.5) * 0.16));
  albedo = mix(albedo, vec3(0.8, 0.85, 0.93), snow * mix(0.95, 0.78, winter() * (1.0 - high)));
  // Daryo bo'yidagi shag'al va nam qum
  float shore = (1.0 - smoothstep(WATER + 0.02, WATER + 0.27, height + (middle.r - 0.5) * 0.16)) * step(length(p), 200.0);
  vec3 pebble = mix(vec3(0.24, 0.22, 0.19), vec3(0.47, 0.44, 0.39), fine.r) * mix(0.55, 1.0, smoothstep(WATER, WATER + 0.25, height));
  albedo = mix(albedo, pebble, shore * 0.9);

  float ground = shade(vWorld, vec3(0.0, 1.0, 0.0)) * (far > 34.0 || height > 1.5 ? ridgeShade(vWorld + vec3(0.0, 0.3, 0.0)) : 1.0);
  vec3 around = mix(uGround, uSky * 0.62 + uHaze * 0.36, n.y * 0.5 + 0.5) * closed;
  around = mix(around, vec3(dot(around, vec3(0.3, 0.5, 0.2))) * vec3(1.06, 1.0, 0.92), 0.35 * (1.0 - uNight));
  albedo = moonlit(albedo);
  vec3 color = albedo * (uSunColor * max(dot(n, uSun), 0.0) * ground * mix(0.45, 1.0, closed) + around);

  float wet = 1.0 - smoothstep(WATER - 0.05, WATER + 0.015, height);
  if (wet > 0.01) {
    vec3 eye = toEye / far;
    vec2 flow = (texture(uDetail, p * vec2(0.05, 0.085) - vec2(uTime * 0.021, 0.0)).ba + texture(uDetail, p.yx * vec2(0.17, 0.12) - vec2(0.0, uTime * 0.034)).ba - 1.0) * mix(0.34, 0.07, smoothstep(15.0, 90.0, far));
    vec3 face = normalize(vec3(flow.x, 1.0, flow.y));
    vec3 bounce = reflect(-eye, face);
    vec3 seen = mix(uHaze, uSky, 1.0 - exp(-max(bounce.y, 0.0) * 3.0));
    float mirror = 0.03 + 0.97 * pow(clamp(1.0 - dot(face, eye), 0.0, 1.0), 5.0);
    float deep = smoothstep(WATER, WATER - 0.75, height);
    vec3 body = mix(vec3(0.16, 0.2, 0.15), vec3(0.018, 0.105, 0.11), deep) * (uSunColor * max(uSun.y, 0.0) * 0.55 * ground + around);
    float glint = pow(max(dot(bounce, uSun), 0.0), 260.0) * 5.0 * ground;
    float foam = smoothstep(0.62, 0.8, texture(uDetail, p * vec2(0.13, 0.3) - vec2(uTime * 0.05, 0.0)).r) * (1.0 - deep) * 0.35;
    vec3 water = mix(body, seen, mirror) + uSunColor * glint + foam * around;
    color = mix(color, water, wet);
  }
  color = air(color, vWorld);
  // Yer chetidan nari — faqat ufq
  outColor = finish(mix(color, uHaze, smoothstep(${f(LAND.size * 0.4)}, ${f(LAND.size * 0.485)}, length(p))), 0.0);
}`;

/* ---------------------------------- osmon ---------------------------------- */

const SKY_VERTEX = /* glsl */ `${HEAD}
out vec2 vUv;
void main() {
  vUv = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
}`;

const SKY_FRAGMENT = /* glsl */ `${HEAD}
in vec2 vUv;
uniform vec3 uRight;
uniform vec3 uUp;
uniform vec3 uForward;
uniform vec4 uLens;
uniform sampler2D uDetail;
out vec4 outColor;
${HASH}${LIGHT}
/** To'p-to'p bulut: yirik shakl va parcha-parcha cheti */
float puff(vec2 p) {
  float body = texture(uDetail, p).g * 0.66 + texture(uDetail, p * 2.7 + 0.31).g * 0.22 + texture(uDetail, p * 6.9 + 0.13).r * 0.12;
  return smoothstep(0.5, 0.86, body);
}
void main() {
  vec2 lens = (vUv * 2.0 - 1.0 - uLens.zw) * uLens.xy;
  vec3 d = normalize(uForward + uRight * lens.x + uUp * lens.y);
  float rise = max(d.y, 0.0);
  vec3 color = mix(uHaze, uSky, 1.0 - exp(-rise * 3.6));
  float sun = max(dot(d, uSun), 0.0);
  float day = 1.0 - uNight;
  color += uSunColor * (pow(sun, 9.0) * 0.1 + pow(sun, 60.0) * 0.22 + pow(sun, 700.0) * 1.2);
  float disc = smoothstep(0.99955, 0.99975, sun);
  color = mix(color, mix(vec3(0.95, 0.97, 1.05), uSunColor * 2.4, day), disc);
  if (uNight > 0.01) {
    vec2 q = vec2(atan(d.x, -d.z) * 58.0, d.y * 74.0);
    vec2 cell = floor(q);
    float dice = hash(cell);
    float star = smoothstep(0.16, 0.0, length(fract(q) - 0.5 - (vec2(hash(cell + 7.0), hash(cell + 19.0)) - 0.5) * 0.6)) * step(0.9, dice);
    color += star * uNight * (0.55 + 0.45 * sin(uTime * 1.7 + dice * 80.0)) * smoothstep(0.02, 0.3, d.y);
  }
  if (d.y > 0.008) {
    vec2 p = d.xz / (d.y + 0.12) * 0.075 + vec2(uTime * 0.0011, 0.2);
    float thick = puff(p);
    if (thick > 0.002) {
      // Quyosh tomonga qarab qalinligi o'lchanadi: osti va ichi soyada qoladi
      vec2 way = uSun.xz / (abs(uSun.y) + 0.35) * 0.0085;
      float over = puff(p + way) * 0.6 + puff(p + way * 2.6) * 0.4;
      float lit = exp(-over * 1.7) * mix(1.0, 0.72, thick);
      vec3 dark = uSky * 0.5 + uHaze * 0.42;
      vec3 bright = uSunColor * 0.52 + uSky * 0.3 + uHaze * 0.3;
      vec3 cloud = mix(dark, bright, lit) + uSunColor * pow(sun, 7.0) * (1.0 - thick) * 0.55;
      float mask = (1.0 - exp(-thick * 3.4)) * smoothstep(0.008, 0.13, d.y);
      color = mix(color, mix(uHaze, cloud, smoothstep(0.0, 0.26, d.y)), mask * 0.94);
    }
  }
  outColor = finish(color, disc * 0.9);
}`;

/* ---------------------------------- o't va gullar ---------------------------------- */

/** O't kamera oldidagi maydonga «ergashadi»: chetda so'nadi, joyi esa siljimaydi */
const SPOT = /* glsl */ `
uniform vec2 uAnchor;
uniform float uSpan;
uniform vec4 uTouch;
uniform float uTime;
vec2 spotAt(vec2 cell) { return uAnchor + mod(cell * uSpan - uAnchor + uSpan * 0.5, uSpan) - uSpan * 0.5; }
float fadeAt(vec2 p) { return 1.0 - smoothstep(0.32, 0.5, distance(p, uAnchor) / uSpan); }
vec2 windAt(vec2 p, float seed) {
  float gust = textureLod(uDetail, p * 0.011 - uTime * vec2(0.021, 0.008), 0.0).g - 0.42;
  vec2 wind = vec2(0.85, 0.32) * (gust * 1.5 + sin(uTime * 2.3 + seed * 40.0 + p.x * 0.5) * 0.07);
  vec2 away = p - uTouch.xz;
  float near = exp(-dot(away, away) * 0.32) * uTouch.w;
  return wind + normalize(away + 1e-3) * near * 1.1;
}
`;

const GRASS_VERTEX = /* glsl */ `${HEAD}
in vec3 aBlade;
in vec4 aSpot;
uniform mat4 uView;
out vec3 vWorld;
out vec3 vTone;
out float vTip;
${PLACE}${HEIGHT_READ}${GROWTH}${SPOT}
void main() {
  vec2 p = spotAt(aSpot.xy);
  float ground = landHeight(p);
  float seed = fract(aSpot.z + aBlade.z * 0.377);
  float lush = textureLod(uDetail, p * 0.0137, 0.0).g;
  float bare = textureLod(uDetail, p.yx * 0.061 + 0.3, 0.0).g;
  float size = fadeAt(p) * smoothstep(WATER + 0.1, WATER + 0.28, ground) * aSpot.w * (1.3 - lush * 0.6) * smoothstep(0.98, 0.7, bare);
  float tall = (0.36 + 0.4 * seed) * size * (1.0 - 0.45 * winter());
  float a = seed * 6.2831853 + aSpot.z * 23.0;
  vec2 way = vec2(cos(a), sin(a));
  float t = aBlade.y;
  vec2 bend = (way * (0.25 + 0.3 * seed) + windAt(p, seed)) * tall * t * t;
  float wide = 0.034 * (0.7 + size * 0.5) * (1.0 + distance(p, uAnchor) * 0.03) * step(0.02, size);
  vec2 at = p + way * 0.3 * fract(seed * 7.0) + bend + vec2(-way.y, way.x) * aBlade.x * wide;
  vWorld = vec3(at.x, ground - 0.03 + tall * t * (1.0 - 0.18 * dot(bend, bend) / max(tall * tall, 1e-4)), at.y);
  float dry = clamp(lush * 0.9 + bare * 0.5 - 0.36 + (seed - 0.5) * 0.5, 0.0, 1.0);
  vTone = mix(grassTone(dry), vec3(0.78, 0.83, 0.9), winter() * 0.55);
  vTip = t;
  gl_Position = uView * vec4(vWorld, 1.0);
}`;

const GRASS_FRAGMENT = /* glsl */ `${HEAD}
in vec3 vWorld;
in vec3 vTone;
in float vTip;
out vec4 outColor;
${HASH}${LIGHT}
void main() {
  vec3 eye = normalize(uEye - vWorld);
  float light = shade(vWorld, vec3(0.0, 1.0, 0.0));
  float through = pow(max(dot(-eye, uSun), 0.0), 3.0) * 0.9;
  vec3 albedo = vTone * mix(0.5, 1.5, vTip);
  albedo = moonlit(albedo);
  vec3 color = albedo * (uSunColor * (max(uSun.y, 0.0) * 0.8 + 0.12 + through * vTip) * light + (uSky * 0.5 + uHaze * 0.32) * mix(0.45, 1.0, vTip));
  outColor = finish(air(color, vWorld), 0.0);
}`;

const POPPY_VERTEX = /* glsl */ `${HEAD}
in vec4 aShape;
in vec3 aFace;
in vec4 aSpot;
uniform mat4 uView;
out vec3 vWorld;
out vec3 vNormal;
out vec2 vPart;
${PLACE}${HEIGHT_READ}${GROWTH}${SPOT}
void main() {
  vec2 p = spotAt(aSpot.xy);
  float ground = landHeight(p);
  float seed = aSpot.z;
  float size = fadeAt(p) * step(WATER + 0.24, ground) * smoothstep(seed * 0.8, seed * 0.8 + 0.2, poppies(p)) * aSpot.w;
  float tall = 0.5 + 0.34 * fract(seed * 17.0);
  float a = seed * 151.0;
  mat2 turn = mat2(cos(a), sin(a), -sin(a), cos(a));
  vec2 sway = (windAt(p, seed) * 0.32 + vec2(cos(a * 3.0), sin(a * 3.0)) * 0.12) * tall;
  bool isStem = aShape.w < 0.5;
  float t = isStem ? aShape.y : 1.0;
  vec3 at = isStem ? vec3(aShape.x, aShape.y * tall, aShape.z) : vec3(0.0, tall, 0.0) + aShape.xyz * (0.8 + 0.4 * fract(seed * 5.0));
  at.xz = turn * at.xz + sway * t * t;
  // Gul boshi shamolga qarab egiladi
  if (!isStem) at.y -= dot(turn * aShape.xz, sway) * 0.9;
  vWorld = vec3(p.x, ground, p.y) + at * size;
  vNormal = vec3(turn * aFace.xz, aFace.y).xzy;
  vPart = vec2(aShape.w, length(aShape.xz));
  gl_Position = uView * vec4(vWorld, 1.0);
}`;

const POPPY_FRAGMENT = /* glsl */ `${HEAD}
in vec3 vWorld;
in vec3 vNormal;
in vec2 vPart;
out vec4 outColor;
${HASH}${LIGHT}
void main() {
  vec3 n = normalize(vNormal);
  if (dot(n, uEye - vWorld) < 0.0) n = -n;
  vec3 petal = mix(vec3(0.02, 0.008, 0.012), vec3(0.74, 0.035, 0.012), smoothstep(0.025, 0.06, vPart.y));
  petal = mix(petal, vec3(0.86, 0.1, 0.03), smoothstep(0.1, 0.17, vPart.y));
  vec3 albedo = vPart.x < 0.5 ? vec3(0.11, 0.2, 0.05) : petal;
  outColor = finish(air(lightOn(albedo, n, vWorld, 0.75), vWorld), 0.0);
}`;

export const LAND_SOURCES = {
    height: { fragment: HEIGHT_FRAGMENT },
    surface: { fragment: SURFACE_FRAGMENT },
    detail: { fragment: DETAIL_FRAGMENT },
    land: { vertex: LAND_VERTEX, fragment: LAND_FRAGMENT, attributes: ["aPos"] },
    sky: { vertex: SKY_VERTEX, fragment: SKY_FRAGMENT },
    grass: { vertex: GRASS_VERTEX, fragment: GRASS_FRAGMENT, attributes: ["aBlade", "aSpot"] },
    poppy: { vertex: POPPY_VERTEX, fragment: POPPY_FRAGMENT, attributes: ["aShape", "aFace", "aSpot"] },
} as const;
