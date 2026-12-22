/** Hamma shaderlarga kerak bo'ladigan umumiy bo'laklar. */

export const HEAD = /* glsl */ `#version 300 es
precision highp float;
`;

export const HASH = /* glsl */ `
float hash12(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float hash13(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}
`;

/**
 * Tayyorlovchi shaderlardagi takrorlar soni shu bilan qo'shiladi. Qiymati doim 0,
 * lekin videokarta drayveri buni oldindan bilmaydi va takrorlarni yoyib yubormaydi —
 * kompilyatsiya bir necha soniya emas, bir zumda tugaydi.
 */
export const STEPS = /* glsl */ `
uniform int uNone;
`;

/**
 * Yorug'likni ekran rangiga aylantiradi (kinoplyonkadagidek yumshoq).
 * uMode: 0 — ekran, 1 — faqat yorqin joylar (yog'du uchun). `HASH` dan keyin turadi.
 */
export const FINISH = /* glsl */ `
uniform float uMode;
vec3 finish(vec3 c) {
  c = max(c, 0.0);
  if (uMode > 0.5) {
    float peak = max(c.r, max(c.g, c.b));
    return min(c * smoothstep(0.35, 1.40, peak), 4.0) * 0.33;
  }
  c = clamp((c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14), 0.0, 1.0);
  return pow(c, vec3(1.0 / 2.2)) + (hash12(gl_FragCoord.xy) - 0.5) / 200.0;
}
`;

/** Ekrandagi nuqtadan chiqadigan nur yo'nalishi. */
export const RAY = /* glsl */ `
in vec2 vUv;
uniform vec3 uRight;
uniform vec3 uUp;
uniform vec3 uForward;
uniform vec2 uLens;
vec3 rayAt(vec2 uv) {
  vec2 lens = (uv * 2.0 - 1.0) * uLens;
  return normalize(uForward + uRight * lens.x + uUp * lens.y);
}
`;
