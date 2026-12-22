/**
 * Hamma shaderga umumiy bo'laklar: tasodifiy sonlar, yorug'lik, havo va rang.
 *
 * Rangning to'rtinchi qiymati (alfa) — nur sochish kuchi: chiroq va oltin
 * atrofidagi yog'du shundan yig'iladi.
 */

export const f = (value: number) => value.toFixed(3);

export const HEAD = /* glsl */ `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2DShadow;
`;

export const HASH = /* glsl */ `
float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 k = p - i;
  k = k * k * (3.0 - 2.0 * k);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), k.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), k.x), k.y);
}
`;

export const LIGHT = /* glsl */ `
uniform vec3 uEye;
uniform vec3 uSun;
uniform vec3 uSunColor;
uniform vec3 uSky;
uniform vec3 uHaze;
uniform vec3 uGround;
uniform float uNight;
uniform float uTime;
uniform sampler2D uGrain;
uniform sampler2DShadow uShadow;
uniform mat4 uShadowView;
uniform float uShadowSoft;

float shade(vec3 world, vec3 n) {
  vec3 q = (uShadowView * vec4(world + n * uShadowSoft * 1.6, 1.0)).xyz * 0.5 + 0.5;
  if (q.x < 0.004 || q.y < 0.004 || q.x > 0.996 || q.y > 0.996 || q.z > 1.0) return 1.0;
  vec2 e = vec2(1.1 / 2048.0);
  float sum = texture(uShadow, vec3(q.xy + e * vec2(-0.7, -1.2), q.z)) + texture(uShadow, vec3(q.xy + e * vec2(1.2, -0.7), q.z))
    + texture(uShadow, vec3(q.xy + e * vec2(0.7, 1.2), q.z)) + texture(uShadow, vec3(q.xy + e * vec2(-1.2, 0.7), q.z));
  return sum * 0.25;
}
/** Oy nurida ko'z rangni kam ajratadi: qizil so'nadi, hammasi kumushrang bo'ladi */
vec3 moonlit(vec3 albedo) {
  return mix(albedo, dot(albedo, vec3(0.22, 0.6, 0.18)) * vec3(0.92, 1.04, 1.16), 0.32 * uNight);
}
/** through — qog'ozdan o'tadigan nur ulushi */
vec3 lightOn(vec3 albedo, vec3 n, vec3 world, float through) {
  albedo = moonlit(albedo);
  float d = dot(n, uSun);
  float direct = max(d, 0.0) * shade(world, n);
  vec3 around = mix(uGround, uSky * 0.62 + uHaze * 0.3, n.y * 0.5 + 0.5);
  // Soyadagi rang ko'karib ketmasin: osmon nuri qisman oqartiriladi
  around = mix(around, vec3(dot(around, vec3(0.3, 0.5, 0.2))) * vec3(1.08, 1.0, 0.9), 0.5 * (1.0 - uNight));
  return albedo * (uSunColor * (direct + max(-d, 0.0) * through) + around);
}
vec3 faceOf(vec3 world) {
  vec3 n = normalize(cross(dFdx(world), dFdy(world)));
  return dot(n, uEye - world) < 0.0 ? -n : n;
}
float grain(vec3 world, float size) {
  return texture(uGrain, (world.xz + world.yy * vec2(0.71, 0.53)) * size).r - 0.5;
}
vec3 air(vec3 color, vec3 world) {
  float far = length(world - uEye);
  float thick = 1.0 - exp(-pow(max(far - 34.0, 0.0) * 0.0034, 1.5));
  float toSun = pow(max(dot(normalize(world - uEye), uSun), 0.0), 6.0);
  return mix(color, uHaze * 0.74 + uSky * 0.2 + uSunColor * toSun * 0.14, thick);
}
vec4 finish(vec3 c, float glow) {
  c = max(c, 0.0);
  c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14);
  return vec4(pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2)), glow);
}
`;

/** Soya uchun: faqat chuqurlik yoziladi. */
export const EMPTY = /* glsl */ `${HEAD}void main() {}`;
