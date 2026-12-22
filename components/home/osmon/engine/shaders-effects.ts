import { HASH, HEAD } from "./glsl";

/** Harakatli bezaklar: tez uchishdagi chiziqlar, meteor, kometa va yulduz beshigi. */

/**
 * Tez uchish: kamera yonidan o'tayotgan yulduzlar chiziqqa cho'ziladi.
 * aPlace: x, y — yo'ldan qancha chetda, z — masofaning ulushi; aSide: 0 — boshi, 1 — dumi.
 */
export const STREAK_VERTEX = /* glsl */ `#version 300 es
in vec3 aPlace;
in float aSide;
out vec3 vColor;
uniform vec2 uLens;
uniform float uTravel;
uniform float uStretch;
uniform float uFade;
void main() {
  const float DEPTH = 26.0;
  float z = fract(aPlace.z - uTravel);
  float w = 0.6 + z * DEPTH + aSide * uStretch;
  gl_Position = vec4(aPlace.xy * vec2(11.0, 7.0) / uLens, 0.0, w);
  float light = smoothstep(0.0, 0.10, z) * smoothstep(1.0, 0.55, z) * (1.0 - aSide);
  vec3 tint = mix(vec3(0.45, 0.72, 1.0), vec3(0.72, 1.0, 0.90), fract(aPlace.x * 71.0));
  vColor = mix(tint, vec3(1.0), 0.45) * light * uFade;
}`;

export const STREAK_FRAGMENT = /* glsl */ `${HEAD}
in vec3 vColor;
out vec4 outColor;
void main() { outColor = vec4(vColor, 0.0); }`;

/**
 * Meteor va kometa: boshidan dumiga cho'zilgan yo'l-yo'l tasma.
 * Birlik — ekranning yarim balandligi; `uAxis` — dumning yo'nalishi.
 */
export const TRAIL_VERTEX = /* glsl */ `#version 300 es
out vec2 vAt;
uniform vec2 uHead;
uniform vec2 uAxis;
uniform vec2 uSize;
uniform float uAspect;
void main() {
  float s = float(gl_VertexID & 1);
  float t = float(gl_VertexID >> 1) * 2.0 - 1.0;
  vAt = vec2(mix(-uSize.y, uSize.x, s), t * uSize.y);
  vec2 place = uHead + uAxis * vAt.x + vec2(-uAxis.y, uAxis.x) * vAt.y;
  gl_Position = vec4(place / vec2(uAspect, 1.0), 0.0, 1.0);
}`;

export const TRAIL_FRAGMENT = /* glsl */ `${HEAD}${HASH}
in vec2 vAt;
out vec4 outColor;
uniform vec2 uSize;
uniform float uKind;
uniform float uFade;
uniform float uTime;
uniform sampler2D uSkin;
void main() {
  float s = vAt.x / uSize.x;
  float r = length(vAt);
  float edge = smoothstep(1.0, 0.72, abs(vAt.y) / uSize.y);
  vec3 c;
  if (uKind < 0.5) {
    // Meteor: bir zumda yonib o'tadigan ingichka iz
    float width = 0.0016 + 0.0030 * (1.0 - clamp(s, 0.0, 1.0));
    float body = exp(-vAt.y * vAt.y / (width * width)) * step(0.0, s) * pow(1.0 - clamp(s, 0.0, 1.0), 2.2);
    float head = 0.000050 / (r * r + 0.00005);
    c = mix(vec3(0.55, 1.0, 0.85), vec3(1.0, 0.95, 0.85), exp(-s * 5.0)) * body * 1.3 + vec3(1.0, 0.98, 0.92) * head;
  } else {
    // Kometa: ko'k gaz dumi to'g'ri, oltinrang chang dumi biroz egik
    float t = clamp(s, 0.0, 1.0);
    float bend = vAt.y - 0.16 * uSize.x * t * t;
    float dustWidth = 0.014 + 0.17 * uSize.x * pow(t, 0.80);
    float lane = textureLod(uSkin, vec2(bend / dustWidth * 0.050 + 0.31, 0.45 + t * 0.045 - uTime * 0.0022), 0.0).g;
    float dust = exp(-pow(bend / dustWidth, 2.0) * 1.8) * exp(-t * 2.9) * (0.45 + 1.1 * smoothstep(0.32, 0.70, lane));
    float gasWidth = 0.008 + 0.050 * uSize.x * t;
    float wisp = textureLod(uSkin, vec2(vAt.y / gasWidth * 0.030 + 0.70, 0.40 + t * 0.080 - uTime * 0.0050), 0.0).g;
    float gas = exp(-pow((vAt.y + 0.05 * uSize.x * t) / gasWidth, 2.0) * 1.6) * exp(-t * 1.9) * (0.25 + 1.6 * smoothstep(0.36, 0.72, wisp));
    float isTail = smoothstep(-0.012, 0.020, vAt.x);
    float coma = 0.00042 / (r * r + 0.00026) + 0.016 * exp(-r * 13.0) / (r + 0.06);
    c = (vec3(1.0, 0.80, 0.55) * dust * 0.62 + vec3(0.30, 0.66, 1.0) * gas * 0.72) * isTail;
    c += mix(vec3(0.55, 1.0, 0.92), vec3(1.0), exp(-r * 60.0)) * coma;
    c *= smoothstep(1.0, 0.82, s);
  }
  c = c / (1.0 + c * 0.55) * edge * uFade;
  outColor = vec4(c + (hash12(gl_FragCoord.xy) - 0.5) / 255.0 * uFade, 0.0);
}`;

/** Yulduz beshigi: rangli gaz buluti. Yulduz yongan sari ichidan yorishib, tarqaladi. */
export const CRADLE_FRAGMENT = /* glsl */ `${HEAD}${HASH}
in vec2 vUv;
out vec4 outColor;
uniform vec2 uPlace;
uniform float uAspect;
uniform float uReach;
uniform float uLife;
uniform float uFade;
uniform float uTime;
uniform sampler2D uSkin;
vec4 skin(vec2 p, float lod) { return textureLod(uSkin, p * vec2(0.11, 0.16) + vec2(0.42, 0.5), lod); }
void main() {
  vec2 p = (vUv * 2.0 - 1.0) * vec2(uAspect, 1.0) - uPlace;
  p /= uReach;
  float r = length(p);
  if (r > 1.0) discard;
  // Bulut yulduz atrofida sekin buraladi
  float turn = 0.9 * exp(-r * 2.4) + uTime * 0.010;
  vec2 q = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * p;
  vec4 a = skin(q, 1.0);
  vec4 b = skin(q * 1.7 + (a.rb - 0.5) * 1.5 + 3.0, 0.0);
  vec4 d = skin(q * 0.8 - (a.gr - 0.5) * 1.3 - 5.0, 0.0);
  float body = smoothstep(0.36, 0.74, b.r * 0.55 + a.b * 0.55 + (b.g - 0.5) * 0.22);
  float lane = smoothstep(0.44, 0.70, d.b + (d.g - 0.5) * 0.25);
  float mask = pow(1.0 - r, 1.25);
  vec3 cold = mix(vec3(0.10, 0.03, 0.34), vec3(0.02, 0.30, 0.34), smoothstep(0.35, 0.65, a.r));
  vec3 hot = vec3(0.95, 0.32, 0.20);
  vec3 c = mix(cold, hot, exp(-r * 3.0) * (0.55 + 0.35 * uLife)) * body * (1.0 - 0.75 * lane) * 1.9;
  c += vec3(0.16, 0.95, 0.72) * pow(body, 3.0) * 0.30;
  c *= mask * (0.75 + 1.1 * exp(-r * 3.0) * uLife) * mix(1.25, 0.70, uLife);
  float veil = lane * body * mask * 0.45;
  c = c / (1.0 + c * 0.5);
  outColor = vec4((c + (hash12(gl_FragCoord.xy) - 0.5) / 255.0) * uFade, veil * uFade);
}`;
