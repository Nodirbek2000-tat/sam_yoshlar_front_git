import { FINISH, HASH, HEAD, RAY, STEPS } from "./glsl";

/**
 * Koinot shaderlari: Yer orbitasi, sayyoralar, yulduz va quyosh nuri.
 *
 * Sayyoralar uchburchaklardan emas, har pikselda aniq formula bilan chiziladi —
 * shuning uchun cheti har qanday aniqlikda (4K'da ham) silliq chiqadi.
 */

/** Tekislikdagi yumshoq shovqin. */
const RELIEF = /* glsl */ `
float wave(vec2 x) {
  vec2 p = floor(x);
  vec2 w = x - p;
  vec2 u = w * w * w * (w * (w * 6.0 - 15.0) + 10.0);
  return mix(mix(hash12(p), hash12(p + vec2(1.0, 0.0)), u.x),
             mix(hash12(p + vec2(0.0, 1.0)), hash12(p + vec2(1.0, 1.0)), u.x), u.y);
}
const mat2 TURN = mat2(0.8, -0.6, 0.6, 0.8);
float plain(vec2 p, int octaves) {
  float sum = 0.0;
  float weight = 0.5;
  for (int i = 0; i < octaves + uNone; i++) {
    sum += weight * wave(p);
    p = TURN * p * 2.03 + 7.3;
    weight *= 0.5;
  }
  return sum;
}
`;

/**
 * Yer teksturasi markazda (Samarqandda) zichroq: bir xil o'lchamdagi rasmdan
 * kamera ostida ancha ko'p tafsilot chiqadi. `spread` va `chart` — teskari juftlik.
 * Sonlar `scripts/osmon-yer.py` dagi bilan bir xil bo'lishi shart.
 */
const CHART = /* glsl */ `
const float SPAN = 0.68;
const float PINCH = 3.4;
vec2 spread(vec2 uv) { return SPAN * sinh((uv * 2.0 - 1.0) * PINCH) / sinh(PINCH); }
vec2 chart(vec2 q) { return asinh(q / SPAN * sinh(PINCH)) / PINCH * 0.5 + 0.5; }
`;

/** Bulutlar: siklonga o'xshab buralgan, Samarqand ustida osmon ochiq. */
export const COVER_FRAGMENT = /* glsl */ `${HEAD}${HASH}${STEPS}${RELIEF}${CHART}
in vec2 vUv;
out vec4 outColor;
void main() {
  vec2 q = spread(vUv);
  const vec2 EYE = vec2(-0.33, -0.27);
  vec2 away = q - EYE;
  float whirl = 2.6 * exp(-length(away) * 6.0);
  vec2 p = (mat2(cos(whirl), -sin(whirl), sin(whirl), cos(whirl)) * away + EYE) * 5.0;
  vec2 warp = vec2(plain(p * 1.2, 4), plain(p * 1.2 + 5.2, 4));
  warp = vec2(plain(p + 3.0 * warp + 1.7, 5), plain(p + 3.0 * warp + 8.3, 5));
  float body = plain(p * 1.4 + 2.6 * warp, 10);
  float wisps = plain(p * vec2(6.0, 14.0) + warp * 6.0, 6);
  float cloud = smoothstep(0.54, 0.80, body + 0.14 * (wisps - 0.5) + 0.10 * (warp.x - 0.5));
  outColor = vec4(cloud * smoothstep(0.02, 0.16, length(q * vec2(1.0, 1.25))), wisps, 0.0, 1.0);
}`;

/** Sayyoralar uchun umumiy «teri»: qit'a, mayda tafsilot, bulut va yoriqlar. Butun sharni o'raydi. */
export const SKIN_FRAGMENT = /* glsl */ `${HEAD}${HASH}${STEPS}
in vec2 vUv;
out vec4 outColor;
float noise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = p - i;
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  vec2 n = vec2(1.0, 0.0);
  return mix(
    mix(mix(hash13(i), hash13(i + n.xyy), f.x), mix(hash13(i + n.yxy), hash13(i + n.xxy), f.x), f.y),
    mix(mix(hash13(i + n.yyx), hash13(i + n.xyx), f.x), mix(hash13(i + n.yxx), hash13(i + n.xxx), f.x), f.y), f.z);
}
float fbm(vec3 p, int octaves) {
  float sum = 0.0;
  float weight = 0.5;
  for (int i = 0; i < octaves + uNone; i++) {
    sum += weight * noise(p);
    p = p.yzx * 2.03 + vec3(17.1, 9.2, 5.7);
    weight *= 0.5;
  }
  return sum;
}
void main() {
  float lon = (vUv.x - 0.5) * 6.2831853;
  float lat = (vUv.y - 0.5) * 3.14159265;
  vec3 d = vec3(sin(lon) * cos(lat), sin(lat), cos(lon) * cos(lat));
  vec3 warp = vec3(fbm(d * 2.2, 4), fbm(d * 2.2 + 7.0, 4), fbm(d * 2.2 + 13.0, 4)) - 0.5;
  float land = fbm(d * 2.4 + warp * 1.9, 8);
  float fine = fbm(d * 17.0 + warp * 3.0, 6);
  float cloud = fbm(d * vec3(3.0, 6.5, 3.0) + warp * 4.2 + 31.0, 8);
  float ridge = 0.0;
  float weight = 0.55;
  vec3 p = d * 5.0 + warp * 1.5;
  for (int i = 0; i < 6 + uNone; i++) {
    float r = 1.0 - abs(noise(p) * 2.0 - 1.0);
    ridge += weight * r * r;
    p = p.zxy * 2.1 + 4.0;
    weight *= 0.5;
  }
  outColor = vec4(land, fine, cloud, ridge);
}`;

/* ---------------------------------- Yer orbitasi ---------------------------------- */

export const EARTH_FRAGMENT = /* glsl */ `${HEAD}${HASH}${RAY}${CHART}
out vec4 outColor;
uniform vec3 uEye;
uniform vec3 uSunDir;
uniform float uTime;
uniform float uCities;
uniform sampler2D uDay;
uniform sampler2D uNight;
uniform sampler2D uCover;
uniform sampler2D uProvince;
${FINISH}
const float PI = 3.14159265;
const float R = 100.0;
const float SCALE = 0.21;
const float TOP = 2.0;
// Tumanlar xaritasi teksturasining yarmi (radian): 512 xarita birligi
const float PROVINCE = 0.02846;
const vec3 RAYLEIGH = vec3(0.052, 0.122, 0.300) / SCALE;
const float HAZE = 0.012 / SCALE;

// Quyosh nurigacha bo'lgan havo qalinligi (Chapman yaqinlashuvi)
float depthToSun(float r, float mu) {
  float grazing = sqrt(PI * R / (2.0 * SCALE));
  float h = r - R;
  float up = exp(-h / SCALE) * SCALE * grazing / (1.0 + (grazing - 1.0) * abs(mu));
  if (mu >= 0.0) return up;
  float low = r * sqrt(max(1.0 - mu * mu, 0.0)) - R;
  return 2.0 * grazing * SCALE * exp(-max(low, -0.8) / SCALE) - up;
}

vec4 air(vec3 from, vec3 d, float near, float far, float jitter, out vec3 through) {
  const int STEPS = 14;
  float span = (far - near) / float(STEPS);
  float along = 0.0;
  vec3 blue = vec3(0.0);
  vec3 white = vec3(0.0);
  for (int i = 0; i < STEPS; i++) {
    vec3 p = from + d * (near + span * (float(i) + jitter));
    float r = length(p);
    float density = exp(-max(r - R, 0.0) / SCALE) * span;
    along += density;
    float sun = depthToSun(r, dot(p, uSunDir) / r);
    vec3 fade = exp(-(RAYLEIGH + HAZE) * (sun + along - 0.5 * density));
    blue += density * fade;
    white += density * fade;
  }
  through = exp(-(RAYLEIGH + HAZE) * along);
  float mu = dot(d, uSunDir);
  float g = 0.78;
  float soft = 0.0597 * (1.0 + mu * mu);
  float sharp = 0.1194 * (1.0 - g * g) * (1.0 + mu * mu) / ((2.0 + g * g) * pow(1.0 + g * g - 2.0 * g * mu, 1.5));
  vec3 light = blue * RAYLEIGH * soft + white * HAZE * min(sharp, 3.0);
  return vec4(light * 8.0, along);
}

vec2 flatten_(vec3 n) {
  float angle = acos(clamp(n.y, -1.0, 1.0));
  return n.xz * angle / max(sin(angle), 1e-4);
}

vec3 ground(vec3 n, vec3 d) {
  vec2 q = flatten_(n);
  vec2 uv = chart(q);
  vec2 wind = vec2(uTime * 0.00010, 0.0);
  float edge = smoothstep(1.0, 0.80, max(abs(q.x), abs(q.y)) / SPAN);
  float cloud = texture(uCover, chart(q + wind)).r * edge;
  vec3 photo = texture(uDay, uv).rgb;
  vec3 col = photo * photo * 1.25;
  float water = smoothstep(0.02, 0.10, photo.b - photo.r) * smoothstep(0.45, 0.20, photo.g);

  float mu = dot(n, uSunDir);
  vec3 sun = 3.6 * exp(-(RAYLEIGH + HAZE) * depthToSun(R + 0.03, mu)) * smoothstep(-0.03, 0.03, mu);
  float day = smoothstep(-0.12, 0.25, mu);
  vec3 sky = mix(vec3(0.0100, 0.0160, 0.0400), vec3(0.07, 0.11, 0.20), day);
  vec3 lit = col * (sun * max(mu, 0.0) + sky);
  lit += water * vec3(1.0, 0.62, 0.34) * sun * pow(max(dot(n, normalize(uSunDir - d)), 0.0), 240.0) * 1.2;

  // Bulut soyasi quyoshga teskari tomonga tushadi
  vec3 east = normalize(vec3(n.y, -n.x, 0.0));
  vec3 south = cross(east, n);
  vec2 toSun = vec2(dot(uSunDir, east), dot(uSunDir, south)) * 0.006 / max(mu + 0.12, 0.10);
  lit *= 1.0 - 0.75 * texture(uCover, chart(q + toSun * 0.5 + wind)).r * edge * day;

  // Tun chiroqlari — haqiqiy surat; Samarqand viloyati yorqinroq va chegarasi bilan
  float night = smoothstep(0.10, -0.10, mu) * uCities;
  float lamps = texture(uNight, uv).r * edge;
  // Suratdan ham mayda: ko'chalar miltillashi yaqindan bilinib turadi
  vec2 street = q * 5200.0;
  float near = smoothstep(0.55, 0.10, max(fwidth(street.x), fwidth(street.y)));
  lamps *= mix(1.0, 0.55 + 1.1 * hash12(floor(street)), near * 0.75);
  vec3 glow = mix(vec3(1.00, 0.50, 0.17), vec3(1.00, 0.83, 0.58), smoothstep(0.25, 0.95, lamps)) * (lamps * 0.35 + lamps * lamps * 1.9);
  if (max(abs(q.x), abs(q.y)) < PROVINCE) {
    vec4 home = texture(uProvince, q / PROVINCE * 0.5 + 0.5);
    glow *= 1.0 + 1.5 * home.g;
    glow += vec3(0.10, 0.62, 0.50) * (home.r * 0.42 + home.g * 0.010);
  }
  lit += glow * night;

  float puff = texture(uCover, chart(q + toSun * 0.18 + wind)).r;
  float relief = clamp(0.62 + 1.5 * (cloud - puff), 0.25, 1.35);
  vec3 white = vec3(0.86) * (sun * max(mu + 0.04, 0.0) * relief * 0.95 + sky * 1.1) + glow * night * 0.35;
  return mix(lit, white, cloud * 0.92);
}

void main() {
  vec3 d = rayAt(vUv);
  vec3 from = uEye + vec3(0.0, R, 0.0);
  float b = dot(from, d);
  float c = dot(from, from);
  float shell = b * b - c + (R + TOP) * (R + TOP);
  if (shell <= 0.0 || (b > 0.0 && c > (R + TOP) * (R + TOP))) discard;
  float solid = b * b - c + R * R;
  float near = max(-b - sqrt(shell), 0.0);
  float low = sqrt(max(c - b * b, 0.0)) - R;
  float pixel = max(uLens.y / 450.0, 0.0006) * -b * 0.5;
  bool isHit = solid > 0.0 && b < 0.0;
  float far = isHit ? -b - sqrt(solid) : -b + sqrt(shell);
  vec3 through;
  vec4 light = air(from, d, near, far, 0.35 + 0.3 * hash12(gl_FragCoord.xy), through);
  vec3 col = light.rgb;
  float alpha = 1.0 - dot(through, vec3(0.333));
  if (isHit) {
    vec3 n = (from + d * far) / R;
    float cover = smoothstep(0.0, -pixel, low);
    col += ground(n, d) * through * cover;
    alpha = max(alpha, cover);
  }
  outColor = vec4(finish(col), alpha);
}`;

/* ---------------------------------- sayyora ---------------------------------- */

/** Ekrandagi to'rtburchak: faqat sayyora turgan joy hisoblanadi, qolgan piksellar tegilmaydi. */
export const PATCH_VERTEX = /* glsl */ `#version 300 es
uniform vec4 uBox;
out vec2 vUv;
void main() {
  vec2 corner = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1));
  vec2 place = mix(uBox.xy, uBox.zw, corner);
  vUv = place * 0.5 + 0.5;
  gl_Position = vec4(place, 0.0, 1.0);
}`;

export const PLANET_FRAGMENT = /* glsl */ `${HEAD}${HASH}
in vec2 vUv;
out vec4 outColor;
uniform vec2 uLens;
uniform float uPixel;
uniform vec3 uCenter;
uniform float uRadius;
uniform mat3 uTurn;
uniform vec3 uSunDir;
uniform float uKind;
uniform float uSeed;
uniform float uSpin;
uniform vec3 uTints[4];
uniform vec4 uAir;
uniform vec3 uRing;
uniform float uFade;
uniform sampler2D uSkin;
${FINISH}
const float PI = 3.14159265;

vec4 skin(vec3 l, float lod) {
  vec2 uv = vec2(atan(l.x, l.z) / (2.0 * PI) + 0.5 + uSeed, asin(clamp(l.y, -1.0, 1.0)) / PI + 0.5);
  return textureLod(uSkin, uv, lod);
}
vec3 ramp(float t) {
  t = clamp(t, 0.0, 1.0) * 3.0;
  if (t < 1.0) return mix(uTints[0], uTints[1], smoothstep(0.0, 1.0, t));
  if (t < 2.0) return mix(uTints[1], uTints[2], smoothstep(0.0, 1.0, t - 1.0));
  return mix(uTints[2], uTints[3], smoothstep(0.0, 1.0, t - 2.0));
}
vec3 spin(vec3 l, float a) {
  return vec3(l.x * cos(a) + l.z * sin(a), l.y, l.z * cos(a) - l.x * sin(a));
}

float ringDensity(float r) {
  float x = (r - uRing.x) / (uRing.y - uRing.x);
  if (x < 0.0 || x > 1.0) return 0.0;
  float wide = textureLod(uSkin, vec2(0.13, 0.30 + x * 0.34), 2.0).r;
  float thin = textureLod(uSkin, vec2(0.61, 0.20 + x * 0.55), 0.0).g;
  float hair = textureLod(uSkin, vec2(0.37, 0.10 + fract(x * 5.0) * 0.6), 0.0).g;
  float gap = 1.0 - 0.93 * smoothstep(0.022, 0.010, abs(x - 0.66)) - 0.6 * smoothstep(0.012, 0.004, abs(x - 0.88));
  float body = smoothstep(0.30, 0.62, wide) * 0.55 + smoothstep(0.35, 0.62, thin) * 0.55 + (hair - 0.5) * 0.5;
  return clamp(body, 0.0, 1.0) * gap * smoothstep(0.0, 0.10, x) * smoothstep(1.0, 0.95, x) * uRing.z;
}

vec3 surface(vec3 n, vec3 v, float lod) {
  vec3 l = spin(uTurn * n, uSpin);
  vec3 sun = spin(uTurn * uSunDir, uSpin);
  vec3 bump = l;
  vec3 col;
  float shine = 0.0;
  vec3 own = vec3(0.0);
  if (uKind < 0.5) {
    // Gaz gigant: oqimlar bir-birining yonidan har xil tezlikda o'tadi
    vec4 a = skin(spin(l, 0.35 * sin(l.y * 9.0) + uSpin * 0.22 * cos(l.y * 14.0)), lod);
    vec4 b = skin(normalize(l * vec3(1.0, 2.6, 1.0)), lod + 1.0);
    float curl = (a.r - 0.5) * 0.13 + (a.g - 0.5) * 0.045 + (b.b - 0.5) * 0.05;
    float lat = l.y + curl;
    float bands = 0.5 + 0.30 * sin(lat * 23.0 + uSeed * 40.0) + 0.20 * sin(lat * 51.0 + 2.0 + uSeed * 9.0) + (a.g - 0.5) * 0.45;
    vec3 eye = normalize(vec3(0.72, -0.34, 0.60));
    vec3 q = (l - eye) * vec3(1.0, 2.1, 1.0);
    float storm = length(q + (a.r - 0.5) * 0.10);
    bands = mix(bands, 0.92 + 0.10 * sin(storm * 70.0 - a.r * 9.0), smoothstep(0.27, 0.17, storm));
    col = ramp(bands) * (0.82 + 0.36 * a.g);
  } else if (uKind < 1.5) {
    // Toshli: tog', vodiy va kraterlar
    vec4 a = skin(l, lod);
    float e = 0.0035 * exp2(max(lod, 0.0));
    vec3 east = normalize(vec3(l.z, 0.0, -l.x) + 1e-5);
    vec3 north = cross(l, east);
    float h = a.r * 1.5 + a.a * 0.55 + a.g * 0.22;
    vec4 x = skin(normalize(l + east * e), lod);
    vec4 y = skin(normalize(l + north * e), lod);
    float hx = x.r * 1.5 + x.a * 0.55 + x.g * 0.22;
    float hy = y.r * 1.5 + y.a * 0.55 + y.g * 0.22;
    bump = normalize(l - (east * (hx - h) + north * (hy - h)) / e * 0.075);
    col = ramp((a.r - 0.32) * 2.4 + (a.g - 0.5) * 0.5) * (0.75 + 0.5 * a.a);
  } else if (uKind < 2.5) {
    // Suvli: okean, quruqlik va bulutlar
    vec4 a = skin(l, lod);
    vec4 w = skin(spin(l, uSpin * 0.35 + 1.0), lod);
    float land = smoothstep(0.492, 0.512, a.r + (a.g - 0.5) * 0.06);
    col = mix(mix(uTints[0], uTints[1], smoothstep(0.36, 0.5, a.r)), mix(uTints[2], uTints[3], smoothstep(0.35, 0.75, a.g + (a.a - 0.5) * 0.5)), land);
    shine = 1.0 - land;
    float cloud = smoothstep(0.52, 0.74, w.b + (w.g - 0.5) * 0.10);
    col = mix(col, vec3(0.86), cloud * 0.92);
    shine *= 1.0 - cloud;
  } else {
    // Vulqonli: qotgan qobiq yoriqlaridan olov ko'rinadi
    vec4 a = skin(l, lod);
    float crack = smoothstep(0.60, 0.92, a.a + (a.r - 0.5) * 0.5);
    col = mix(uTints[0], uTints[1], a.g) * (0.5 + a.r);
    own = mix(uTints[2], uTints[3], smoothstep(0.3, 1.0, crack)) * crack * crack * (1.6 + 1.2 * a.g);
  }

  float mu = dot(l, sun);
  float light = max(dot(bump, sun), 0.0) * smoothstep(-0.06, 0.12, mu);
  float soft = smoothstep(-0.25, 0.6, mu);
  vec3 low = mix(vec3(1.0), vec3(1.0, 0.55, 0.32), exp(-max(mu, 0.0) * 9.0) * uAir.a);
  // Halqa soyasi sayyora ustiga tushadi
  float shade = 1.0;
  if (uRing.z > 0.0 && abs(sun.y) > 1e-3) {
    vec3 at = l - sun * (l.y / sun.y);
    if (-l.y / sun.y > 0.0) shade = 1.0 - 0.78 * ringDensity(length(at));
  }
  vec3 c = col * (vec3(1.75, 1.67, 1.56) * light * low * shade + vec3(0.010, 0.013, 0.022) + uAir.rgb * 0.05 * soft * uAir.a);
  vec3 h = normalize(sun - spin(uTurn * v, uSpin));
  c += shine * vec3(1.0, 0.82, 0.60) * pow(max(dot(l, h), 0.0), 130.0) * 3.2 * step(0.0, mu);
  float rim = pow(1.0 - max(dot(n, -v), 0.0), 2.6);
  c = mix(c, uAir.rgb * 1.0 * soft, clamp(rim * uAir.a * 0.85, 0.0, 1.0) * soft);
  return c + own;
}

void main() {
  vec3 d = normalize(vec3((vUv * 2.0 - 1.0) * uLens, -1.0));
  float b = dot(uCenter, d);
  float miss = sqrt(max(dot(uCenter, uCenter) - b * b, 0.0));
  float pixel = uPixel * b;
  float cover = smoothstep(pixel, -pixel, miss - uRadius) * step(0.0, b);
  vec3 col = vec3(0.0);
  float alpha = 0.0;
  float hit = 1e9;
  if (cover > 0.0) {
    hit = b - sqrt(max(uRadius * uRadius - miss * miss, 0.0));
    vec3 n = normalize(d * hit - uCenter);
    float facing = max(dot(n, -d), 0.12);
    float lod = log2(max(pixel / uRadius / facing / (2.0 * PI / 2048.0), 0.5));
    col = surface(n, d, lod) * cover;
    alpha = cover;
  }
  // Havo qatlami: chetdan tashqarida yupqa nur
  if (uAir.a > 0.0 && b > 0.0) {
    vec3 side = normalize(d * b - uCenter);
    float out_ = max(miss - uRadius, 0.0) / uRadius;
    float halo = exp(-out_ * 34.0) * 0.9 + exp(-out_ * 9.0) * 0.10;
    float lit = smoothstep(-0.35, 0.55, dot(side, uSunDir));
    col += uAir.rgb * uAir.a * halo * lit * (1.0 - cover) * 0.85;
  }
  if (uRing.z > 0.0) {
    vec3 axis = vec3(uTurn[0].y, uTurn[1].y, uTurn[2].y);
    float t = dot(uCenter, axis) / dot(d, axis);
    vec3 p = d * t - uCenter;
    float density = t > 0.0 ? ringDensity(length(p) / uRadius) : 0.0;
    if (density > 0.0 && (t < hit || cover < 0.999)) {
      float along = dot(p, uSunDir);
      float off = length(p - uSunDir * along);
      float dark = along < 0.0 ? smoothstep(uRadius * 0.96, uRadius * 1.05, off) : 1.0;
      float back = pow(max(dot(d, uSunDir), 0.0), 6.0);
      vec3 ice = mix(uTints[1], vec3(0.80, 0.74, 0.66), 0.6) * (0.80 + 1.6 * back) * (0.04 + 0.96 * dark);
      float veil = density * (t < hit ? 1.0 : 1.0 - cover);
      col = mix(col, ice, veil);
      alpha = max(alpha, veil) + alpha * (1.0 - veil) * 0.0;
    }
  }
  outColor = vec4(finish(col * uFade) , alpha * uFade);
}`;

/* ---------------------------------- yulduz ---------------------------------- */

export const SUN_FRAGMENT = /* glsl */ `${HEAD}${HASH}
in vec2 vUv;
out vec4 outColor;
uniform vec2 uLens;
uniform float uPixel;
uniform vec3 uCenter;
uniform float uRadius;
uniform float uTime;
uniform float uLife;
uniform float uFade;
uniform sampler2D uSkin;
${FINISH}
const float PI = 3.14159265;
vec4 skin(vec3 l, float lod) {
  return textureLod(uSkin, vec2(atan(l.x, l.z) / (2.0 * PI) + 0.5, asin(clamp(l.y, -1.0, 1.0)) / PI + 0.5), lod);
}
vec3 spin(vec3 l, float a) {
  return vec3(l.x * cos(a) + l.z * sin(a), l.y, l.z * cos(a) - l.x * sin(a));
}
vec3 heat(float t) {
  return vec3(1.00, 0.13, 0.015) * smoothstep(0.0, 0.50, t) * 0.55
       + vec3(1.00, 0.36, 0.05) * smoothstep(0.30, 0.90, t) * 0.75
       + vec3(1.00, 0.80, 0.42) * smoothstep(0.75, 1.25, t) * 1.7;
}
void main() {
  vec3 d = normalize(vec3((vUv * 2.0 - 1.0) * uLens, -1.0));
  float b = dot(uCenter, d);
  if (b <= 0.0) discard;
  float miss = sqrt(max(dot(uCenter, uCenter) - b * b, 0.0));
  float pixel = uPixel * b;
  float cover = smoothstep(pixel, -pixel, miss - uRadius);
  vec3 col = vec3(0.0);
  float r = miss / uRadius;
  vec3 side = normalize(d * b - uCenter);
  float angle = atan(side.y, side.x) / (2.0 * PI);
  if (cover > 0.0) {
    vec3 n = normalize(d * (b - sqrt(max(uRadius * uRadius - miss * miss, 0.0))) - uCenter);
    float mu = max(dot(n, -d), 0.0);
    // Qaynoq plazma: uch xil tezlikdagi oqim bir-birini buradi
    vec4 slow = skin(spin(n, uTime * 0.020), 1.0);
    vec3 bent = normalize(n + (slow.rgb - 0.5) * 0.34);
    vec4 a = skin(spin(bent, uTime * 0.035), 0.0);
    vec4 c = skin(spin(normalize(bent.yzx + (a.gbr - 0.5) * 0.22), -uTime * 0.028), 0.0);
    vec4 e = skin(spin(bent.zxy, uTime * 0.050), 0.0);
    float cells = a.g * 0.55 + c.g * 0.60 + (e.a - 0.4) * 0.55;
    float spots = smoothstep(0.30, 0.44, slow.r + (a.g - 0.5) * 0.12);
    float t = (0.12 + 1.15 * smoothstep(0.32, 0.98, cells)) * mix(0.28, 1.0, spots);
    t += smoothstep(0.62, 0.9, c.a) * 0.35;
    t *= mix(0.62, 1.05, pow(mu, 0.45));
    col = heat(t * mix(0.55, 1.0, uLife)) * cover;
    col += vec3(1.0, 0.30, 0.05) * pow(1.0 - mu, 3.0) * 1.1 * cover;
  }
  // Toj: nurlar va chetdan otilib chiqayotgan alanga
  float out_ = max(r - 1.0, 0.0);
  float rays = textureLod(uSkin, vec2(angle + uTime * 0.0012, 0.42 + out_ * 0.030 - uTime * 0.0020), 1.0).g;
  float fine = textureLod(uSkin, vec2(angle * 2.0 - uTime * 0.0016, 0.60 + out_ * 0.05 - uTime * 0.004), 0.0).g;
  float edge = smoothstep(2.35, 0.9, out_);
  float corona = exp(-out_ * 3.4) * (0.60 + 0.75 * smoothstep(0.36, 0.72, rays)) * 0.55 + exp(-out_ * 1.15) * 0.14 * (0.5 + rays);
  float tongue = textureLod(uSkin, vec2(angle * 3.0 + uTime * 0.0010, 0.30 + out_ * 0.16 - uTime * 0.0030), 0.0).a;
  float flame = smoothstep(0.40 + out_ * 3.2, 0.95 + out_ * 3.2, tongue + fine * 0.28) * exp(-out_ * 7.0);
  col += (1.0 - cover) * uLife * edge * (vec3(1.0, 0.40, 0.12) * corona * 0.55 + vec3(1.0, 0.22, 0.04) * flame * 2.0);
  float seen = clamp(max(col.r, max(col.g, col.b)), 0.0, 1.0);
  outColor = vec4(finish(col * uFade), max(cover, seen * 0.4) * uFade);
}`;

/** Quyosh kamera linzasida: yorqin o'zak, ingichka nurlar va gorizontal chiziq. */
export const FLARE_FRAGMENT = /* glsl */ `${HEAD}${HASH}
in vec2 vUv;
out vec4 outColor;
uniform vec2 uPlace;
uniform float uAspect;
uniform float uPower;
uniform vec3 uColor;
${FINISH}
void main() {
  vec2 p = (vUv * 2.0 - 1.0 - uPlace) * vec2(uAspect, 1.0);
  float r = length(p);
  float angle = atan(p.y, p.x);
  float core = 0.0030 / (r * r + 0.0005) * exp(-r * 5.0);
  float halo = 0.020 / (r + 0.05) * exp(-r * 4.2);
  float spikes = 0.0;
  for (int i = 0; i < 3; i++) {
    float a = angle + float(i) * 1.0471976 + 0.26;
    spikes += exp(-abs(sin(a)) * r * 260.0) * exp(-r * 7.5);
  }
  float rays = 0.5 + 0.5 * sin(angle * 23.0 + sin(angle * 7.0) * 3.0);
  float streak = exp(-abs(p.y) * 190.0) * exp(-abs(p.x) * 2.2);
  vec3 c = uColor * (core + halo * (0.75 + 0.35 * rays * exp(-r * 3.0)) + spikes * 0.55);
  c += vec3(0.45, 0.62, 1.0) * streak * 0.16;
  vec2 q = (vUv * 2.0 - 1.0 + uPlace * 0.55) * vec2(uAspect, 1.0);
  c += vec3(0.20, 0.42, 0.55) * smoothstep(0.075, 0.068, length(q)) * 0.0015;
  q = (vUv * 2.0 - 1.0 + uPlace * 0.25) * vec2(uAspect, 1.0);
  c += vec3(0.50, 0.26, 0.12) * smoothstep(0.034, 0.028, length(q)) * 0.004;
  outColor = vec4(finish(c * uPower), 0.0);
}`;
