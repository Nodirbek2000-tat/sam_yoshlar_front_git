import type { Source } from "@/components/home/osmon/engine/gl";

import { EMPTY, HASH, HEAD, LIGHT } from "./glsl";
import { LAND_SOURCES } from "./shaders-land";

/**
 * Yer ustidagi narsalarning shaderlari: varaq va qush, ipak, sharcha, daraxt,
 * qushlar galasi va yakuniy rasm. Yer, osmon va o't — `shaders-land.ts` da.
 */

/* ---------------------------------- fonus va charxpalak ---------------------------------- */

const PAPER_VERTEX = /* glsl */ `${HEAD}
in vec3 aPos;
in vec3 aColor;
in vec3 aFace;
in vec2 aSkin;
uniform mat4 uView;
uniform mat4 uModel;
out vec3 vWorld;
out vec3 vLocal;
out vec3 vNormal;
out vec3 vColor;
out vec2 vSkin;
void main() {
  vec4 world = uModel * vec4(aPos, 1.0);
  vWorld = world.xyz;
  vLocal = aPos;
  vNormal = mat3(uModel) * aFace;
  vColor = aColor;
  vSkin = aSkin;
  gl_Position = uView * world;
}`;

const PAPER_FRAGMENT = /* glsl */ `${HEAD}
in vec3 vWorld;
in vec3 vLocal;
in vec3 vNormal;
in vec3 vColor;
in vec2 vSkin;
uniform float uRoll;
uniform float uCut;
out vec4 outColor;
${HASH}${LIGHT}
void main() {
  // Mato yig'ilgan joydagi fonuslar ham ketadi
  if (vSkin.y < uCut) discard;
  vec3 n = normalize(vNormal);
  if (dot(n, uEye - vWorld) < 0.0) n = -n;
  vec3 albedo = vColor * (1.0 + grain(vWorld, 0.37) * 0.22);
  vec3 emit = vec3(0.0);
  float glow = 0.0;
  float through = 0.05;
  if (vSkin.x > 1.5) {
    // Yog'och taxta: tolasi bo'ylab chiziqlar
    float ridge = texture(uGrain, vec2(length(vLocal.xy) * 0.16, atan(vLocal.y, vLocal.x) * 1.7 + vLocal.z)).r;
    albedo = vColor * (0.5 + ridge * 1.05);
  } else if (vSkin.x > 0.5) {
    float isOn = smoothstep(-0.012, 0.004, uRoll - vSkin.y);
    float power = mix(0.42, 1.0, uNight);
    emit = vec3(1.25, 0.56, 0.13) * isOn * power * (0.65 + 0.35 * max(dot(n, normalize(uEye - vWorld)), 0.0));
    glow = isOn * power * 0.7;
    through = 0.6;
  }
  outColor = finish(air(lightOn(albedo, n, vWorld, through) + emit, vWorld), glow);
}`;

/* ---------------------------------- varaq va qush ---------------------------------- */

const FOLD_VERTEX = /* glsl */ `${HEAD}
in vec3 aPos;
in vec2 aSheet;
uniform mat4 uView;
uniform mat4 uModel;
out vec3 vWorld;
out vec2 vSheet;
void main() {
  vec4 world = uModel * vec4(aPos, 1.0);
  vWorld = world.xyz;
  vSheet = aSheet;
  gl_Position = uView * world;
}`;

const FOLD_FRAGMENT = /* glsl */ `${HEAD}
in vec3 vWorld;
in vec2 vSheet;
uniform sampler2D uPage;
uniform float uInk;
uniform vec3 uLines;
uniform float uCrease;
uniform vec3 uBack;
out vec4 outColor;
${HASH}${LIGHT}
void main() {
  vec3 n = faceOf(vWorld);
  vec2 uv = vSheet * 0.5 + 0.5;
  // Siyoh qator-qator, chapdan o'ngga chiqadi — kimdir yozayotgandek
  float row = clamp(floor((1.0 - uv.y - uLines.x) / uLines.y), 0.0, uLines.z) + uv.x;
  float ink = texture(uPage, uv).r * smoothstep(0.0, 0.35, uInk * (uLines.z + 1.4) - row);
  float fiber = texture(uGrain, uv * 2.3).r - 0.5;
  // Samarqand qog'ozi: iliq oq, chekkalari sal to'q
  float rim = pow(max(abs(vSheet.x), abs(vSheet.y)), 14.0);
  vec3 paper = vec3(0.829, 0.724, 0.538) * (1.0 - rim * 0.24) * (1.0 + fiber * 0.3);
  vec3 albedo = gl_FrontFacing ? mix(paper, vec3(0.018, 0.05, 0.13), ink) : uBack * (1.0 + fiber * 0.2);
  // Buklanish izlari: diagonallar va o'rta chiziqlar
  vec2 a = abs(vSheet);
  float line = min(min(a.x, a.y), abs(a.x - a.y) * 0.7071);
  albedo *= 1.0 - uCrease * 0.16 * (1.0 - smoothstep(0.0, 0.012, line));
  vec3 color = lightOn(albedo, n, vWorld, 0.42);
  outColor = finish(color, 0.0);
}`;

/* ---------------------------------- ipak ---------------------------------- */

const SILK_VERTEX = /* glsl */ `${HEAD}
in vec3 aCenter;
in vec3 aWide;
in vec3 aNormal;
in vec2 aUv;
uniform mat4 uView;
uniform float uTime;
uniform float uRoll;
uniform vec4 uTouch;
out vec3 vWorld;
out vec3 vNormal;
out vec3 vAlong;
out vec2 vUv;
float height(vec2 q) {
  float edge = q.y * q.y;
  float size = mix(1.0, 0.25, q.x);
  float wave = sin(q.x * 96.0 - uTime * 2.3 + q.y * 1.4) * 0.17 + sin(q.x * 41.0 + uTime * 1.2 - q.y * 2.6) * 0.3 + sin(q.x * 190.0 - uTime * 3.4 - q.y * 3.0) * 0.05;
  float away = (q.x - uRoll) * 110.0;
  float dent = exp(-away * away) * (1.0 - edge) * 0.35;
  return edge * 0.72 * size + wave * (0.18 + edge) * size - dent;
}
void main() {
  vec2 q = aUv;
  float half_ = length(aWide);
  vec3 side = aWide / half_;
  vec3 along = cross(aNormal, side);
  float h = height(q);
  vec2 e = vec2(0.0015, 0.04);
  float du = (height(q + vec2(e.x, 0.0)) - h) / (e.x * 215.0);
  float dv = (height(q + vec2(0.0, e.y)) - h) / (e.y * half_);
  vec3 at = aCenter + aWide * q.y;
  // Sichqoncha tekkan joyda mato ko'tariladi
  float reach = distance(at, uTouch.xyz);
  float ripple = exp(-reach * reach * 0.16) * uTouch.w;
  h += ripple * (0.55 + 0.35 * sin(reach * 4.0 - uTime * 7.0));
  vWorld = at + aNormal * h;
  vNormal = normalize(aNormal - along * du - side * dv);
  vAlong = along;
  vUv = q;
  gl_Position = uView * vec4(vWorld, 1.0);
}`;

const SILK_FRAGMENT = /* glsl */ `${HEAD}
in vec3 vWorld;
in vec3 vNormal;
in vec3 vAlong;
in vec2 vUv;
uniform vec2 uReveal;
out vec4 outColor;
${HASH}${LIGHT}
/** Xonatlas: iplar bo'ylab «yoyilgan» chekkali bodom va qoshiq naqshlar */
vec3 atlas(vec2 uv) {
  float thread = floor(uv.y * 150.0);
  float bleed = (hash(vec2(thread, 3.0)) - 0.5) * 0.15 + (noise(vec2(uv.y * 26.0, 1.0)) - 0.5) * 0.16;
  float column = floor((uv.y + 1.0) * 2.0);
  vec2 q = vec2(uv.x * 84.0 + bleed + mod(column, 2.0) * 0.5, abs(fract((uv.y + 1.0) * 2.0) - 0.5) * 2.0);
  float x = abs(fract(q.x) - 0.5) * 2.0;
  float shape = x + q.y * q.y * 0.55;
  float spoon = abs(fract(q.x + 0.5) - 0.5) * 2.0 + abs(q.y - 0.72) * 2.4;
  vec3 c = vec3(0.6, 0.27, 0.02);
  c = mix(c, vec3(0.7, 0.58, 0.39), step(shape, 1.12));
  c = mix(c, vec3(0.36, 0.012, 0.016), step(shape, 0.98));
  c = mix(c, vec3(0.012, 0.035, 0.15), step(shape, 0.7));
  c = mix(c, vec3(0.012, 0.17, 0.13), step(shape, 0.5));
  c = mix(c, vec3(0.68, 0.4, 0.05), step(shape, 0.26));
  return mix(c, vec3(0.03, 0.03, 0.05), step(spoon, 0.34));
}
void main() {
  if (vUv.x < uReveal.x || vUv.x > uReveal.y) discard;
  vec3 eye = normalize(uEye - vWorld);
  vec3 n = normalize(vNormal);
  if (dot(n, eye) < 0.0) n = -n;
  vec3 albedo = atlas(vUv);
  float hem = smoothstep(0.95, 0.97, abs(vUv.y));
  albedo = mix(albedo, vec3(0.62, 0.33, 0.05), hem);
  vec3 color = lightOn(albedo, n, vWorld, 0.5);
  // Ipak tovlanishi: nur iplarga ko'ndalang cho'ziladi
  float across = dot(normalize(vAlong), normalize(uSun + eye));
  float sheen = pow(max(1.0 - across * across, 0.0), 26.0) * max(dot(n, uSun) * 0.6 + 0.4, 0.0);
  float rim = pow(clamp(1.0 - dot(n, eye), 0.0, 1.0), 3.0);
  color += (uSunColor * sheen * 0.34 + uSky * rim * 0.5) * (albedo * 0.7 + 0.3) * mix(0.35, 1.0, shade(vWorld, n));
  float fold = smoothstep(uReveal.x, uReveal.x + 0.01, vUv.x);
  outColor = finish(air(color * mix(0.6, 1.0, fold), vWorld), 0.0);
}`;

/* ---------------------------------- oltin sharcha ---------------------------------- */

const BALL_VERTEX = /* glsl */ `${HEAD}
in vec3 aPos;
uniform mat4 uView;
uniform mat4 uModel;
out vec3 vWorld;
out vec3 vNormal;
out vec3 vLocal;
void main() {
  vec4 world = uModel * vec4(aPos, 1.0);
  vWorld = world.xyz;
  vNormal = mat3(uModel) * aPos;
  vLocal = aPos;
  gl_Position = uView * world;
}`;

const BALL_FRAGMENT = /* glsl */ `${HEAD}
in vec3 vWorld;
in vec3 vNormal;
in vec3 vLocal;
out vec4 outColor;
${HASH}${LIGHT}
void main() {
  vec3 n = normalize(vNormal);
  vec3 eye = normalize(uEye - vWorld);
  // O'yma naqsh: sharchaning dumalagani shundan bilinadi
  vec3 p = normalize(vLocal);
  float angle = atan(p.z, p.x);
  float ring = abs(p.y);
  float star = abs(fract(angle * 1.2732395 + 0.5) - 0.5) * 2.0;
  float line = min(abs(ring - 0.3 - star * 0.26), min(abs(ring - 0.08), abs(ring - 0.82)));
  float carve = 1.0 - smoothstep(0.012, 0.035, line);
  vec3 bounce = reflect(-eye, n);
  vec3 sky = mix(uHaze * 1.1, uSky * 1.15, smoothstep(0.0, 0.7, bounce.y));
  vec3 seen = mix(uGround * 1.3, sky, smoothstep(-0.16, 0.08, bounce.y));
  float sun = pow(max(dot(bounce, uSun), 0.0), 90.0) * 3.0 + pow(max(dot(bounce, uSun), 0.0), 9.0) * 0.55;
  float light = shade(vWorld, n);
  vec3 gold = mix(vec3(1.0, 0.66, 0.2), vec3(0.42, 0.19, 0.04), carve);
  vec3 color = gold * (seen * 1.25 + uSunColor * (sun * light + max(dot(n, uSun), 0.0) * light * 0.4) + 0.12);
  outColor = finish(air(color, vWorld), min(sun * 0.4, 0.6) + 0.12);
}`;

/* ---------------------------------- daraxt ---------------------------------- */

const WOOD_VERTEX = /* glsl */ `${HEAD}
in vec3 aPos;
in vec3 aFrom;
in vec2 aBirth;
in vec3 aFace;
uniform mat4 uView;
uniform float uGrow;
out vec3 vWorld;
out vec3 vNormal;
void main() {
  float g = clamp((uGrow - aBirth.x) / aBirth.y, 0.0, 1.0);
  vWorld = mix(aFrom, aPos, g * g * (3.0 - 2.0 * g));
  vNormal = aFace;
  gl_Position = uView * vec4(vWorld, 1.0);
}`;

const WOOD_FRAGMENT = /* glsl */ `${HEAD}
in vec3 vWorld;
in vec3 vNormal;
uniform sampler2D uDetail;
out vec4 outColor;
${HASH}${LIGHT}
void main() {
  vec3 n = normalize(vNormal);
  // Po'stloq: tana bo'ylab cho'zilgan chuqur yoriqlar
  vec2 q = vec2(atan(n.z, n.x) * 0.24, vWorld.y * 0.085);
  vec4 crack = texture(uDetail, q);
  vec4 fine = texture(uDetail, q * vec2(3.0, 4.0) + 0.4);
  vec3 side = normalize(vec3(-n.z, 0.0, n.x) + 1e-4);
  n = normalize(n - side * ((crack.b - 0.5) * 1.7 + (fine.b - 0.5) * 0.9) - vec3(0.0, (crack.a - 0.5) * 0.5, 0.0));
  float ridge = crack.r * 0.62 + fine.r * 0.38;
  vec3 albedo = mix(vec3(0.055, 0.036, 0.024), vec3(0.3, 0.215, 0.145), smoothstep(0.2, 0.75, ridge));
  // Pastda mox va tuproq soyasi
  albedo = mix(albedo, vec3(0.1, 0.12, 0.045), (1.0 - smoothstep(0.2, 1.8, vWorld.y)) * fine.g * 0.7);
  float closed = mix(0.45, 1.0, smoothstep(-0.1, 1.1, vWorld.y)) * mix(1.0, 0.62, smoothstep(2.6, 5.0, vWorld.y));
  outColor = finish(air(lightOn(albedo, n, vWorld, 0.0) * closed, vWorld), 0.0);
}`;

const LEAF_VERTEX = /* glsl */ `${HEAD}
in vec3 aCorner;
in vec3 aAt;
in vec3 aMeta;
uniform mat4 uView;
uniform float uTime;
uniform float uGrow;
uniform float uFall;
uniform float uBack;
uniform vec4 uCrown;
out vec3 vWorld;
out vec3 vCrown;
out vec2 vLeaf;
out float vSeed;
void main() {
  float seed = aMeta.x;
  float size = aMeta.z * smoothstep(aMeta.y, aMeta.y + 0.12, uGrow);
  // Kuzda uzilib tushadi, bahorda o'sha shoxda qaytadan chiqadi
  float back = clamp(uBack * 1.6 - seed * 0.6, 0.0, 1.0);
  float drop = back > 0.35 ? 0.0 : clamp((uFall * 1.5 - seed) / 0.5, 0.0, 1.0);
  size *= back > 0.35 ? smoothstep(0.35, 1.0, back) : 1.0 - smoothstep(0.0, 0.3, back);
  vec3 at = aAt;
  float landed = 0.06 + seed * 0.05;
  at.y = mix(at.y, landed, drop * drop);
  at.xz += vec2(sin(seed * 60.0 + drop * 9.0), cos(seed * 47.0 + drop * 7.0)) * drop * (0.6 + seed * 3.4);
  float a = seed * 151.0 + drop * 7.0;
  float b = (seed * 37.0 + sin(uTime * (1.2 + seed) + seed * 50.0) * 0.28 * (1.0 - step(0.99, drop))) * (1.0 - step(0.99, drop)) + drop * 5.0 * (1.0 - step(0.99, drop));
  vec3 x = vec3(cos(a), 0.0, sin(a));
  vec3 y = normalize(vec3(-sin(a) * cos(b), sin(b), cos(a) * cos(b)));
  vec3 z = cross(x, y);
  vWorld = at + (x * aCorner.x + y * aCorner.y + z * aCorner.z) * size * 1.5;
  vCrown = (aAt - uCrown.xyz) / uCrown.w * (1.0 - step(0.5, drop));
  vLeaf = aCorner.xz;
  vSeed = seed;
  gl_Position = uView * vec4(vWorld, 1.0);
}`;

const LEAF_FRAGMENT = /* glsl */ `${HEAD}
in vec3 vWorld;
in vec3 vCrown;
in vec2 vLeaf;
in float vSeed;
uniform float uSeason;
out vec4 outColor;
${HASH}${LIGHT}
void main() {
  // Yakka barg emas, butun toj yoritiladi: quyosh tomoni yorug', ichi va osti soyada
  float depth = length(vCrown);
  vec3 n = normalize(faceOf(vWorld) * 0.55 + vCrown * 1.25 + vec3(0.0, 0.25, 0.0));
  float tone = fract(vSeed * 71.0);
  vec3 spring = mix(vec3(0.1, 0.215, 0.026), vec3(0.2, 0.31, 0.045), tone);
  vec3 summer = mix(vec3(0.05, 0.135, 0.022), vec3(0.13, 0.22, 0.04), tone);
  vec3 autumn = mix(vec3(0.62, 0.34, 0.035), vec3(0.42, 0.07, 0.022), tone * tone);
  vec3 albedo = mix(spring, summer, smoothstep(0.1, 0.9, uSeason - fract(vSeed * 13.0) * 0.25));
  albedo = mix(albedo, autumn, smoothstep(1.0, 1.6, uSeason - fract(vSeed * 29.0) * 0.35));
  float vein = smoothstep(0.03, 0.0, abs(vLeaf.x)) * 0.3 + 0.12 * step(0.0, vLeaf.x);
  albedo *= 0.94 + vein - 0.12;
  float open = depth < 0.01 ? 1.0 : mix(0.3, 1.0, smoothstep(0.25, 1.0, depth)) * mix(0.62, 1.0, smoothstep(-0.7, 0.5, vCrown.y));
  vec3 eye = normalize(uEye - vWorld);
  float behind = pow(max(dot(-eye, uSun), 0.0), 2.0);
  vec3 color = lightOn(albedo, n, vWorld, 0.5) * open + albedo * vec3(1.15, 1.1, 0.5) * uSunColor * behind * shade(vWorld, n) * 0.8 * open;
  // Kechasi barglar orasida mayda chiroqlar yonadi
  float lamp = step(0.955, fract(vSeed * 191.0)) * uNight * (0.6 + 0.4 * sin(uTime * 2.0 + vSeed * 90.0));
  outColor = finish(air(color + vec3(1.8, 1.05, 0.4) * lamp, vWorld), lamp);
}`;

/* ---------------------------------- qushlar ---------------------------------- */

const FLOCK_VERTEX = /* glsl */ `${HEAD}
in vec4 aPos;
in vec3 aHome;
in vec3 aGoal;
in float aSeed;
uniform mat4 uView;
uniform float uTime;
uniform float uGather;
uniform vec4 uName;
uniform float uNight;
out vec3 vWorld;
out vec3 vTone;
out float vGlow;
vec3 path(float t) {
  vec3 goal = uName.xyz + aGoal * uName.w;
  float k = t * t * (3.0 - 2.0 * t);
  vec3 p = mix(aHome, goal, k);
  float turn = (1.0 - k) * k * (5.0 + aSeed * 4.0);
  p.xz = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * p.xz;
  p.y += sin(k * 3.14159) * (3.0 + aSeed * 6.0);
  return p;
}
void main() {
  float t = clamp((uGather * 1.75 - aSeed * 0.75), 0.0, 1.0);
  vec3 at = path(t);
  float set = smoothstep(0.86, 1.0, t);
  vec3 ahead = normalize(path(min(t + 0.02, 1.0)) - path(max(t - 0.02, 0.0)) + vec3(1e-4, 0.0, 0.0));
  // Joyiga yetgach qanotini tomoshabinga ochib turadi
  vec3 x = normalize(mix(ahead, vec3(0.22, 1.0, 0.0), set));
  vec3 up = normalize(mix(vec3(0.0, 1.0, 0.0), vec3(0.0, 0.0, 1.0), set));
  vec3 z = normalize(cross(x, up));
  up = cross(z, x);
  float beat = mix(sin(uTime * 11.0 + aSeed * 90.0), sin(uTime * 3.2 + aSeed * 90.0), set);
  float flap = beat * mix(0.95, 0.42, set) + 0.18;
  vec3 p = aPos.xyz;
  if (abs(aPos.w) > 0.5) p = vec3(p.x, p.y + sin(flap) * 0.82, sign(p.z) * cos(flap) * 0.82);
  at += (sin(uTime * 0.9 + aSeed * 40.0) * up * 0.07 + cos(uTime * 0.7 + aSeed * 60.0) * z * 0.05) * set;
  float size = smoothstep(0.0, 0.1, t) * mix(0.62, 0.5 * uName.w + 0.06, set);
  vWorld = at + (x * p.x + up * p.y + z * p.z) * size;
  float line = step(aGoal.y, 0.0);
  // Kunduzi osmon och — qushlar to'q rangda, kechasi yorug'
  vec3 written = mix(mix(vec3(0.02, 0.08, 0.27), vec3(0.62, 0.09, 0.03), line), mix(vec3(0.96, 0.93, 0.85), vec3(0.98, 0.62, 0.16), line), uNight);
  vTone = mix(mix(vec3(0.95, 0.93, 0.88), vec3(0.16, 0.72, 0.68), step(0.72, aSeed)), written, set);
  vGlow = set;
  gl_Position = uView * vec4(vWorld, 1.0);
}`;

const FLOCK_FRAGMENT = /* glsl */ `${HEAD}
in vec3 vWorld;
in vec3 vTone;
in float vGlow;
out vec4 outColor;
${HASH}${LIGHT}
void main() {
  vec3 n = faceOf(vWorld);
  vec3 color = lightOn(vTone, n, vWorld, 0.6) + vTone * vGlow * mix(0.12, 0.5, uNight);
  outColor = finish(mix(air(color, vWorld), color, vGlow * 0.8), vGlow * mix(0.05, 0.3, uNight));
}`;

/* ---------------------------------- yakuniy rasm ---------------------------------- */

/** Kichraytirish. uGlow: 1 — faqat nur sochadigan joylar qoladi. */
const SHRINK_FRAGMENT = /* glsl */ `${HEAD}
in vec2 vUv;
uniform sampler2D uSource;
uniform vec2 uTexel;
uniform float uGlow;
out vec4 outColor;
vec4 tap(vec2 at) {
  vec4 c = texture(uSource, vUv + at * uTexel);
  return uGlow > 0.5 ? vec4(c.rgb * c.rgb * c.a, c.a) : c;
}
void main() {
  outColor = tap(vec2(0.0)) * 0.25
    + (tap(vec2(-1.5, -1.5)) + tap(vec2(1.5, -1.5)) + tap(vec2(-1.5, 1.5)) + tap(vec2(1.5, 1.5))) * 0.125
    + (tap(vec2(0.0, 2.4)) + tap(vec2(0.0, -2.4)) + tap(vec2(2.4, 0.0)) + tap(vec2(-2.4, 0.0))) * 0.0625;
}`;

/** Rasm + yog'du. */
const COMPOSE_FRAGMENT = /* glsl */ `${HEAD}
in vec2 vUv;
uniform sampler2D uColor;
uniform sampler2D uGlowNear;
uniform sampler2D uGlowMid;
uniform sampler2D uGlowFar;
out vec4 outColor;
${HASH}
void main() {
  vec3 color = texture(uColor, vUv).rgb;
  color += texture(uGlowNear, vUv).rgb * 0.4 + texture(uGlowMid, vUv).rgb * 0.6 + texture(uGlowFar, vUv).rgb * 0.75;
  // Fotosuratdagidek: soyalar quyuqroq, ranglar to'qroq
  color = clamp(color, 0.0, 1.0);
  color = mix(color, color * color * (3.0 - 2.0 * color), 0.42);
  color = max(mix(vec3(dot(color, vec3(0.3, 0.59, 0.11))), color, 1.12), 0.0);
  vec2 q = vUv - 0.5;
  color *= 1.0 - dot(q, q) * 0.36;
  outColor = vec4(color + (hash(gl_FragCoord.xy) - 0.5) / 190.0, 1.0);
}`;

/** Bulut orasidan o'tish: koinot bilan yer orasidagi parda. */
const CLOUD_FRAGMENT = /* glsl */ `${HEAD}
in vec2 vUv;
uniform float uCover;
uniform float uDrift;
uniform float uAspect;
uniform float uTime;
uniform vec3 uTone;
uniform vec3 uShadeTone;
uniform sampler2D uDetail;
out vec4 outColor;
${HASH}
/** Tayyor bulut rasmi: har pikselda qaytadan hisoblansa, videokartaga og'ir */
const mat2 TURN = mat2(0.8, 0.6, -0.6, 0.8);
float heap(vec2 p) {
  // Qatlamlar bir-biriga burilgan: rasm katakchalari bir chiziqqa tushib qolmaydi
  vec2 q = TURN * p;
  vec2 r = TURN * q;
  return texture(uDetail, q * 0.13).g * 0.58 + texture(uDetail, r * 0.37 + 0.31).g * 0.26 + texture(uDetail, TURN * r * 0.95 + 0.13).r * 0.16;
}
void main() {
  vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
  float full = 0.0;
  vec3 color = uTone;
  for (int i = 0; i < 3; i++) {
    float layer = float(i);
    // Yaqin qavat tezroq o'tadi — balandlik seziladi
    vec2 q = p * (2.6 - layer * 0.8) + vec2(uTime * 0.03 * (layer + 1.0), -uDrift * (1.6 + layer * 1.7) + layer * 13.0);
    float body = heap(q);
    float open = 1.04 - uCover * (1.22 + layer * 0.08);
    float mask = smoothstep(open, open + 0.2, body);
    // Quyosh tepadan: do'ngliklar usti yorug', oralaridagi chuqurlar ko'kish soyada
    float shadow = heap(q + vec2(0.09, 0.24)) - body;
    vec3 tone = mix(uTone, uShadeTone, clamp(0.48 + shadow * 2.4 + (0.52 - body) * 1.7 - layer * 0.05, 0.0, 1.0));
    color = mix(color, tone, mask);
    full = max(full, mask);
  }
  full = max(full, smoothstep(0.86, 1.0, uCover));
  outColor = vec4(color + (hash(gl_FragCoord.xy) - 0.5) / 190.0, full);
}`;

const PAPER_PLACES = ["aPos", "aColor", "aFace", "aSkin"] as const;
const FOLD_PLACES = ["aPos", "aSheet"] as const;
const SILK_PLACES = ["aCenter", "aWide", "aNormal", "aUv"] as const;
const WOOD_PLACES = ["aPos", "aFrom", "aBirth", "aFace"] as const;
const LEAF_PLACES = ["aCorner", "aAt", "aMeta"] as const;

export const SOURCES = {
    ...LAND_SOURCES,
    paper: { vertex: PAPER_VERTEX, fragment: PAPER_FRAGMENT, attributes: PAPER_PLACES },
    paperShade: { vertex: PAPER_VERTEX, fragment: EMPTY, attributes: PAPER_PLACES },
    fold: { vertex: FOLD_VERTEX, fragment: FOLD_FRAGMENT, attributes: FOLD_PLACES },
    foldShade: { vertex: FOLD_VERTEX, fragment: EMPTY, attributes: FOLD_PLACES },
    silk: { vertex: SILK_VERTEX, fragment: SILK_FRAGMENT, attributes: SILK_PLACES },
    ball: { vertex: BALL_VERTEX, fragment: BALL_FRAGMENT, attributes: ["aPos"] },
    ballShade: { vertex: BALL_VERTEX, fragment: EMPTY, attributes: ["aPos"] },
    wood: { vertex: WOOD_VERTEX, fragment: WOOD_FRAGMENT, attributes: WOOD_PLACES },
    woodShade: { vertex: WOOD_VERTEX, fragment: EMPTY, attributes: WOOD_PLACES },
    leaf: { vertex: LEAF_VERTEX, fragment: LEAF_FRAGMENT, attributes: LEAF_PLACES },
    leafShade: { vertex: LEAF_VERTEX, fragment: EMPTY, attributes: LEAF_PLACES },
    flock: { vertex: FLOCK_VERTEX, fragment: FLOCK_FRAGMENT, attributes: ["aPos", "aHome", "aGoal", "aSeed"] },
    shrink: { fragment: SHRINK_FRAGMENT },
    compose: { fragment: COMPOSE_FRAGMENT },
    cloud: { fragment: CLOUD_FRAGMENT },
} as const satisfies Record<string, Source>;

export type QogozProgram = keyof typeof SOURCES;
