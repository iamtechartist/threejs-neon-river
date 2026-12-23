// The three fish that keep pace with the boat: sleek, lit from inside, with long veils of tail and fin. Each is made here (body, eyes, gill cover, barbels,
// scales, and fins with their rays) and swims by forces: its nose is steered, the rest of it follows the very path the nose has taken through the river, with
// the beat of the tail running down it. So when one leaps, it gathers itself below, drives up with fast beats, and from the moment it is clear of the water only
// its weight acts on it: the body goes over the top of the arc bent to it, and in again nose first.
import * as THREE from 'three';
import { U } from './world.js';
import { rng, clamp } from './util.js';
import { makeSpray } from './spray.js';

const G = 9.81, BODY = 0.64, LONG = 1.18, NS = 12, NP = 74, STEP = 0.055;      // m, for a fish of size 1: nose to root of tail, nose to tip of tail | points of the spine | points of the path kept
const table = (T) => (t) => { let i = 1; while (i < T.length - 1 && t > T[i][0]) i++; const [a, p] = T[i - 1], [b, q] = T[i], u = clamp((t - a) / (b - a), 0, 1), s = u * u * (3 - 2 * u) * 0.5 + u * 0.5; return p + (q - p) * s; };
const HT = table([[0, 0.003], [0.03, 0.017], [0.08, 0.031], [0.16, 0.050], [0.27, 0.066], [0.38, 0.070], [0.52, 0.060], [0.68, 0.043], [0.84, 0.027], [1, 0.021]]), HB = table([[0, 0.003], [0.03, 0.015], [0.08, 0.028], [0.17, 0.045], [0.30, 0.060], [0.44, 0.060], [0.58, 0.048], [0.72, 0.033], [0.86, 0.023], [1, 0.020]]), WD = table([[0, 0.004], [0.03, 0.020], [0.08, 0.033], [0.17, 0.047], [0.28, 0.054], [0.42, 0.051], [0.58, 0.038], [0.74, 0.023], [0.88, 0.012], [1, 0.008]]);

function shape() { const mk = () => ({ p: [], n: [], f: [], o: [], i: [] }), b = mk(), w = mk();
  const put = (g, p, n, f, o = [0, 0, 0]) => { g.p.push(...p); g.n.push(...n); g.f.push(...f); g.o.push(...o); return g.p.length / 3 - 1; };
  // ---- the body: 44 rings of 22 points. f: along it, round it from the back (0) to the belly (1), what part it is
  const NA = 44, NR = 22, ring = (t, a) => { const s = Math.sin(a), c = Math.cos(a), h = c > 0 ? HT(t) : HB(t), q = (v) => Math.sign(v) * Math.pow(Math.abs(v), 0.92); return [WD(t) * q(s), h * q(c), t * BODY]; };
  for (let i = 0; i <= NA; i++) { const t = Math.pow(i / NA, 1.25); for (let j = 0; j <= NR; j++) { const a = j / NR * Math.PI * 2, e = 1e-3, p = ring(t, a), u = ring(clamp(t + e, 0, 1), a), d = ring(clamp(t - e, 0, 1), a), l = ring(t, a + 0.02), r = ring(t, a - 0.02); const n = new THREE.Vector3(l[0] - r[0], l[1] - r[1], l[2] - r[2]).cross(new THREE.Vector3(u[0] - d[0], u[1] - d[1], u[2] - d[2])).normalize(); if (n.x * p[0] + n.y * p[1] < 0) n.negate(); put(b, p, n.toArray(), [t, 1 - Math.abs(j / NR * 2 - 1), 0, 0]); } }
  for (let i = 0; i < NA; i++) for (let j = 0; j < NR; j++) { const q = i * (NR + 1) + j, r = q + NR + 1; b.i.push(q, r, q + 1, q + 1, r, r + 1); }
  // ---- eyes: a dome on each side of the head
  for (const sd of [-1, 1]) { const t = 0.105, c = [sd * WD(t) * 0.83, HT(t) * 0.40, t * BODY], R = 0.0125, o = b.p.length / 3; for (let i = 0; i <= 6; i++) for (let j = 0; j <= 12; j++) { const a = i / 6 * 1.75, e = j / 12 * 6.283, n = [sd * Math.cos(a), Math.sin(a) * Math.cos(e), Math.sin(a) * Math.sin(e)]; put(b, [c[0] + n[0] * R * 0.75, c[1] + n[1] * R, c[2] + n[2] * R], n, [i / 6, 0, 1, 0]); } for (let i = 0; i < 6; i++) for (let j = 0; j < 12; j++) { const q = o + i * 13 + j, r = q + 13; b.i.push(q, r, q + 1, q + 1, r, r + 1); } }
  // ---- barbels: two a side, from the corners of the mouth
  for (const sd of [-1, 1]) for (const k of [0, 1]) { const o = b.p.length / 3, r0 = [sd * (0.012 + 0.006 * k), -0.008 - 0.004 * k, 0.012 + 0.012 * k], r1 = [sd * (0.034 + 0.022 * k), -0.030 - 0.012 * k, 0.060 + 0.040 * k]; for (let i = 0; i <= 6; i++) { const u = i / 6, R = 0.0027 * (1 - 0.75 * u); for (let j = 0; j < 5; j++) { const a = j / 5 * 6.283, n = [Math.cos(a), Math.sin(a), 0]; put(b, [r0[0] + (r1[0] - r0[0]) * Math.sqrt(u) + n[0] * R, r0[1] + (r1[1] - r0[1]) * u + n[1] * R, r0[2] + (r1[2] - r0[2]) * u * u], n, [u, 0, 2, sd * (1 + k)]); } } for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) { const q = o + i * 5 + j, r = o + i * 5 + (j + 1) % 5; b.i.push(q, q + 5, r, r, q + 5, r + 5); } }
  // ---- fins: sheets from a root line to a free edge, with a belly to them. f: out from the root, across, how many rays, which fin. o: how far each point goes when the fin is spread
  const fin = (NU, NV, root, tip, bow, rays, id, open) => { const o = w.p.length / 3; for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) { const u = i / NU, v = j / NV, r = root(v), t = tip(v), k = bow(v), c = 4 * u * (1 - u), op = open ? open(v) : [0, 0, 0]; put(w, [0, 1, 2].map((a) => r[a] + (t[a] - r[a]) * u + k[a] * c), [1, 0, 0], [u, v, rays, id], op.map((a) => a * Math.pow(u, 1.2))); } for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) { const q = o + i * (NV + 1) + j, r = q + NV + 1; w.i.push(q, r, q + 1, q + 1, r, r + 1); } };
  // the back fin: tall in front, running out to a trailing veil
  fin(7, 16, (v) => { const t = 0.30 + 0.36 * v; return [0, HT(t) * 0.93, t * BODY]; }, (v) => [0, HT(0.30 + 0.36 * v) + 0.090 * Math.pow(Math.sin(Math.PI * (0.16 + 0.70 * Math.pow(v, 0.8))), 0.8), (0.30 + 0.36 * v) * BODY + 0.075 + 0.085 * v * v], () => [0, 0.004, -0.008], 15, 0, (v) => [0, 0.022 * (1 - v), -0.03 * (1 - v)]);
  // the fin under the root of the tail
  fin(6, 8, (v) => { const t = 0.72 + 0.12 * v; return [0, -HB(t) * 0.92, t * BODY]; }, (v) => [0, -HB(0.72 + 0.12 * v) - 0.095 + 0.045 * v, (0.72 + 0.12 * v) * BODY + 0.11 + 0.05 * v], () => [0, -0.008, 0.0], 7, 1);
  // the tail: two veils that lean apart, each forked, its lobes long
  for (const sd of [-1, 1]) fin(16, 18, (v) => [sd * 0.003, 0.021 * (1 - 2 * v), 0.985 * BODY], (v) => { const k = 1 - 2 * v, a = k * 0.50, l = 0.21 + 0.36 * Math.pow(Math.abs(k), 1.15); return [sd * (0.050 + 0.055 * Math.abs(k)), Math.sin(a) * l * 0.78, 0.985 * BODY + Math.cos(a) * l]; }, (v) => [sd * 0.014, 0.030 * (1 - 2 * v), 0], 21, 2 + (sd > 0 ? 0.5 : 0), () => [sd * 0.05, 0, 0]);
  // the pairs: breast fins behind the gills, belly fins below. At rest they lie back along the body; spread, they stand out like wings
  for (const sd of [-1, 1]) { fin(8, 10, (v) => { const t = 0.235 + 0.035 * v; return [sd * WD(t) * 0.93, -0.016 - 0.012 * v, t * BODY]; }, (v) => [sd * (0.098 - 0.030 * v), -0.040 - 0.018 * v, 0.27 * BODY + 0.150 - 0.075 * v], () => [sd * 0.010, 0.006, 0], 10, 3 + (sd > 0 ? 0.5 : 0), (v) => [sd * (0.085 - 0.01 * v), 0.036, -0.085 + 0.03 * v]);
    fin(6, 7, (v) => { const t = 0.46 + 0.035 * v; return [sd * WD(t) * 0.5, -HB(t) * 0.86, t * BODY]; }, (v) => [sd * (0.052 - 0.015 * v), -HB(0.47) - 0.034, 0.48 * BODY + 0.115 - 0.05 * v], () => [sd * 0.006, 0, 0], 7, 4 + (sd > 0 ? 0.5 : 0), () => [sd * 0.05, 0.0, -0.03]); }
  return [b, w].map((g) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(g.p, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(g.n, 3)); q.setAttribute('aF', new THREE.Float32BufferAttribute(g.f, 4)); q.setAttribute('aO', new THREE.Float32BufferAttribute(g.o, 3)); q.setIndex(g.i); return q; }); }

const VERT = /* glsl */`attribute vec4 aF; attribute vec3 aO; uniform vec3 uS[${NS}]; uniform float uPh, uAmp, uRoll, uOpen, uSize; uniform float uT; varying vec3 vN, vW, vB; varying vec4 vF;
  vec3 at(float f, out vec3 T) { f = clamp(f, 0.0, ${(NS - 1).toFixed(1)} - 0.001); int i = int(f); float t = f - float(i); vec3 b = uS[i], c = uS[i + 1], a = i > 0 ? uS[i - 1] : b * 2.0 - c, d = i < ${NS - 2} ? uS[i + 2] : c * 2.0 - b;
    T = 0.5 * ((c - a) + 2.0 * t * (2.0 * a - 5.0 * b + 4.0 * c - d) + 3.0 * t * t * (3.0 * b - a - 3.0 * c + d)); return 0.5 * (2.0 * b + t * (c - a) + t * t * (2.0 * a - 5.0 * b + 4.0 * c - d) + t * t * t * (3.0 * b - a - 3.0 * c + d)); }
  void main() { vec3 p = position + aO * uOpen; float z = p.z, k = z / ${LONG.toFixed(2)}; vF = aF; vB = position;
    // the beat: hardly any at the head, wide at the tail, the wave going aft; the veils of the fins lag behind the body and ripple
    float w = uAmp * (0.006 + 0.012 * k + 0.115 * k * k) * sin(uPh - 5.6 * z), dw = uAmp * (0.006 + 0.012 * k + 0.115 * k * k) * -5.6 * cos(uPh - 5.6 * z);
    #ifdef FIN
    { float u = aF.x, id = floor(aF.w), s = fract(aF.w) > 0.25 ? 1.0 : -1.0; if (id == 2.0) { w += u * u * uAmp * 0.030 * sin(uPh - 5.6 * z - 1.3 + 2.4 * (aF.y - 0.5) * s); p.y += u * u * 0.018 * sin(uPh * 0.5 - 6.0 * u + s * 1.2); } else if (id < 1.5) w += u * u * 0.016 * sin(uPh - 9.0 * z - 1.0); else { p.y += u * u * 0.020 * sin(uPh * 0.5 + s * 1.6 - 3.0 * u - 2.0 * aF.y); p.x += s * u * 0.010 * sin(uPh * 0.5 + 0.8); } }
    #else
    if (aF.z > 1.5) p.x += aF.x * aF.x * 0.010 * sin(uPh * 0.7 + aF.w);
    #endif
    vec3 T, c = at(z * uSize / (${LONG.toFixed(2)} * uSize) * ${(NS - 1).toFixed(1)}, T); T = normalize(T + vec3(0.0, 0.0, 1e-5)); vec3 X = normalize(cross(vec3(0.0, 1.0, 0.0), T)), Y = cross(T, X); float cr = cos(uRoll), sr = sin(uRoll); vec3 R = X * cr + Y * sr, V = Y * cr - X * sr;
    if (z < 0.0) c += T * z * uSize;
    vW = c + (R * (p.x + w) + V * p.y) * uSize; vec3 n = normal; n.z -= n.x * dw; vN = R * n.x + V * n.y + T * n.z; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`;
const LIGHT = /* glsl */`uniform vec3 uTintA, uTintB, uLampF; uniform float uSeed; varying vec3 vN, vW, vB; varying vec4 vF; uniform sampler2D tNoise;
  vec3 under(vec3 c) { float low = 1.0 - abs(normalize(cameraPosition - vW).y); return c * exp(min(vW.y, 0.0) * vec3(1.35, 0.95, 0.60)) * (1.05 + 1.5 * low * low * low); }      // the river takes up the warm part of the light first; seen from low down its surface hides more of them, so they glow the harder
  vec3 lights(vec3 n, vec3 V, float gloss) { vec3 L = uLampF - vW; float d2 = dot(L, L); L /= sqrt(d2); vec3 H = normalize(L + V), c = vec3(1.0, 0.55, 0.20) * (max(dot(n, L), 0.0) * 0.5 + pow(max(dot(n, H), 0.0), gloss) * 2.2) * 2.4 / (1.0 + d2 * 0.30);
    c += vec3(0.05, 0.80, 1.0) * (max(-n.x, 0.0) * 0.10 + pow(max(dot(n, normalize(vec3(-0.93, 0.35, -0.1) + V)), 0.0), gloss) * 0.9) + vec3(1.0, 0.12, 0.58) * (max(n.x, 0.0) * 0.10 + pow(max(dot(n, normalize(vec3(0.93, 0.35, -0.1) + V)), 0.0), gloss) * 0.9); return c; }`;
const BODYF = LIGHT + /* glsl */`void main() { vec3 n = normalize(vN), V = normalize(cameraPosition - vW); float f = max(dot(n, V), 0.0), a = vF.x, b = vF.y, air = smoothstep(-0.02, 0.05, vW.y); vec3 c;
    if (vF.z > 1.5) c = mix(uTintB, vec3(0.3, 0.8, 1.0), vF.x) * 0.9;
    else if (vF.z > 0.5) { float r = vF.x; c = r < 0.42 ? vec3(0.004, 0.004, 0.012) : mix(vec3(1.0, 0.62, 0.18), vec3(0.10, 0.06, 0.10), smoothstep(0.52, 0.72, r)) * 0.9; c += pow(max(dot(n, normalize(vec3(-0.3, 0.8, 0.5))), 0.0), 60.0) * vec3(1.2); }
    else { // light from inside: strongest where the body is thick, a coloured edge where it is thin
      float thick = pow(f, 1.7); vec4 nz = texture2D(tNoise, vec2(a * 0.55 + uSeed, b * 0.22 + uSeed * 1.7)), nf = texture2D(tNoise, vec2(a * 1.7 - uSeed, b * 0.7));
      vec3 pearl = mix(vec3(1.0, 0.54, 0.24), vec3(0.30, 0.74, 1.0), smoothstep(0.38, 0.98, a)); float mark = smoothstep(0.44, 0.54, nz.x * 0.75 + nf.y * 0.25 + 0.07 * (1.0 - b)) * smoothstep(0.99, 0.80, a) * smoothstep(0.92, 0.55, b); c = mix(pearl, uTintA * 1.15, mark * 0.92);
      c = c * (0.16 + 1.10 * thick) + vec3(1.0, 0.70, 0.38) * pow(f, 7.0) * 0.38 * smoothstep(1.0, 0.7, a) + uTintB * pow(1.0 - f, 1.8) * 1.05; c *= mix(0.80, 1.06, smoothstep(0.0, 0.5, b));
      // scales: rows of half rounds, each lit along its free edge; none on the head
      vec2 q = vec2(a * 40.0, b * 11.0); q.y += 0.5 * mod(floor(q.x), 2.0); vec2 g = vec2(fract(q.x), fract(q.y) - 0.5); float r = length(g * vec2(1.0, 1.15)), px = fwidth(a * 40.0) + fwidth(b * 11.0) * 0.6, show = (1.0 - smoothstep(0.35, 1.1, px)) * smoothstep(0.25, 0.31, a) * smoothstep(1.0, 0.9, a); c *= 1.0 + show * (0.30 * smoothstep(0.62, 0.86, r) * smoothstep(1.06, 0.92, r) - 0.24 * smoothstep(0.90, 1.0, r) - 0.10 * (1.0 - smoothstep(0.0, 0.5, r)));
      // the edge of the gill cover, the mouth, the line down its side
      float gill = a + 0.045 * (b - 0.55) * (b - 0.55) * 4.0 - 0.235; c *= 1.0 - 0.55 * exp(-gill * gill * 26000.0) * smoothstep(0.12, 0.3, b); c += uTintB * 0.35 * exp(-(gill + 0.012) * (gill + 0.012) * 9000.0) * smoothstep(0.12, 0.3, b); c *= 1.0 - 0.6 * smoothstep(0.012, 0.0, abs(b - 0.56 - a * 0.9)) * step(a, 0.055);
      float side = b - 0.52 + 0.03 * sin(a * 5.0); c += vec3(0.55, 0.95, 1.0) * exp(-side * side * 2600.0) * smoothstep(0.27, 0.34, a) * (0.25 + 0.35 * smoothstep(0.3, 0.7, sin(a * 250.0))) * (1.0 - smoothstep(0.5, 1.4, px)); c *= 0.95; }
    vec3 wet = lights(n, V, 46.0); c = mix(under(c) * vec3(1.18, 0.92, 0.66), c * vec3(0.56, 0.43, 0.38) + wet * 0.62, air); gl_FragColor = vec4(c, 1.0); }`;
const FINF = LIGHT + /* glsl */`void main() { 
    #ifdef OVER
    if (vW.y < 0.0) discard;
    #else
    if (vW.y >= 0.0) discard;
    #endif
    vec3 n = normalize(cross(dFdx(vW), dFdy(vW))), V = normalize(cameraPosition - vW); if (dot(n, V) < 0.0) n = -n; float f = dot(n, V), u = vF.x, v = vF.y, id = floor(vF.w), air = smoothstep(-0.02, 0.05, vW.y), px = fwidth(v * vF.z);
    // rays that fork toward the free edge, a skin between them as thin as the light can find, an uneven hem
    float ray = pow(abs(cos(v * vF.z * 3.14159)), 9.0), fork = pow(abs(cos((v * vF.z * 2.0 + 0.5) * 3.14159)), 9.0) * smoothstep(0.35, 0.75, u), rays = mix(max(ray, fork * 0.8), 0.30, smoothstep(0.35, 1.0, px)), hem = 0.93 + 0.012 * sin(v * vF.z * 6.283) + 0.045 * sin(v * 17.0 + uSeed * 30.0);
    float edge = 1.0 - smoothstep(hem - 0.13, hem, u), sides = smoothstep(0.0, 0.05, v) * smoothstep(1.0, 0.95, v), graze = 1.0 - f; if (edge < 0.01) discard;
    vec3 root = mix(vec3(0.95, 0.72, 0.62), uTintB, 0.35), mid = vec3(0.06, 0.62, 1.30), end = vec3(0.46, 0.20, 1.25), c = mix(mix(root, mid, smoothstep(0.0, 0.30, u)), end, smoothstep(0.45, 1.0, u));
    float a = (0.24 + 0.40 * rays * (1.0 - 0.6 * u) + 0.34 * graze * graze + 0.16 * smoothstep(0.35, 0.0, u)) * edge * mix(0.6, 1.0, sides) * (1.0 - 0.45 * u); c *= 0.85 + 0.75 * rays * (1.0 - 0.5 * u) + 0.45 * smoothstep(0.35, 0.0, u);
    c = mix(under(c), c * (0.75 - 0.35 * graze) + lights(n, V, 22.0) * 0.42 * f, air); gl_FragColor = vec4(c, clamp(a, 0.0, 1.0)); }`;

export function makeFish({ scene, boat, water, phone }) {
  const [gb, gw] = shape(), group = new THREE.Group(), R = rng(515), fish = [], spray = makeSpray({ scene, boat, water, phone }), lamp = { value: new THREE.Vector3() }; scene.add(group); let t = 0;
  const LOOK = [{ a: [1.0, 0.24, 0.03], b: [1.0, 0.30, 0.42], s: 0.13 }, { a: [1.0, 0.38, 0.04], b: [0.78, 0.30, 0.95], s: 0.47 }, { a: [1.0, 0.16, 0.08], b: [1.0, 0.36, 0.30], s: 0.81 }], LANES = [[1.3, 1.2], [2.1, 0.5], [2.9, 1.3]], DEEP = [-0.115, -0.135, -0.125];
  // ---- the light each leaves in the water, along the path it swam ----
  const trailMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: {},
    vertexShader: 'attribute vec2 aU; varying vec3 vU; varying float vL; void main() { vU = vec3(aU, position.y); vL = 1.0 - abs(normalize(cameraPosition - position).y); gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`varying vec3 vU; varying float vL; void main() { float k = vU.x, y = 1.0 - abs(vU.y), a = (pow(max(y, 0.0), 1.6) * 0.45 + exp(-vU.y * vU.y * 40.0)) * (1.0 - k) * (1.0 - k) * smoothstep(0.0, 0.10, k) * smoothstep(-0.01, -0.07, vU.z); gl_FragColor = vec4(mix(vec3(0.14, 0.80, 1.0), vec3(0.24, 0.22, 1.0), smoothstep(0.0, 0.7, k)) * a * (0.80 + 2.2 * vL * vL * vL), 1.0); }` });
  for (let i = 0; i < 3; i++) { const size = [1.26, 1.17, 1.1][i], L = LOOK[i], uni = { uS: { value: Array.from({ length: NS }, () => new THREE.Vector3()) }, uPh: { value: R() * 6 }, uAmp: { value: 1 }, uRoll: { value: 0 }, uOpen: { value: 0.3 }, uSize: { value: size }, uTintA: { value: new THREE.Vector3(...L.a) }, uTintB: { value: new THREE.Vector3(...L.b) }, uSeed: { value: L.s }, uLampF: lamp, uT: U.uT, tNoise: U.tNoise };
    const mesh = new THREE.Mesh(gb, new THREE.ShaderMaterial({ uniforms: uni, vertexShader: VERT, fragmentShader: BODYF, side: THREE.DoubleSide })); mesh.frustumCulled = false; group.add(mesh);
    for (const over of [0, 1]) { const m = new THREE.Mesh(gw, new THREE.ShaderMaterial({ uniforms: uni, vertexShader: VERT, fragmentShader: FINF, side: THREE.DoubleSide, transparent: true, depthWrite: false, forceSinglePass: true, defines: over ? { FIN: 1, OVER: 1 } : { FIN: 1 } })); m.frustumCulled = false; m.renderOrder = over ? 30 : 6; group.add(m); }
    const NT = 34, tg = new THREE.BufferGeometry(), tp = new Float32Array(NT * 6), tu = new Float32Array(NT * 4), ti = []; for (let j = 0; j < NT; j++) { tu.set([j / (NT - 1), -1, j / (NT - 1), 1], j * 4); if (j) { const q = j * 2; ti.push(q - 2, q - 1, q, q - 1, q + 1, q); } } tg.setAttribute('position', new THREE.BufferAttribute(tp, 3)); tg.setAttribute('aU', new THREE.BufferAttribute(tu, 2)); tg.setIndex(ti); const tm = new THREE.Mesh(tg, trailMat); tm.frustumCulled = false; tm.renderOrder = 5; group.add(tm);
    const nose = new THREE.Vector3(LANES[i][0], DEEP[i], LANES[i][1]); fish.push({ mesh, uni, size, lane: { x: nose.x, z: nose.z, d: DEEP[i] }, to: { x: nose.x, z: nose.z }, nose, pos: new THREE.Vector3(), v: new THREE.Vector3(0, 0, -1.15), path: Array.from({ length: NP }, (_, j) => new THREE.Vector3(nose.x, nose.y, nose.z + j * STEP)), S: uni.uS.value, state: 'swim', clock: 0, next: 18 + i * 7 + R() * 4, amp: 1, roll: 0, open: 0.3, sub: 1, wet: 0, side: i % 2 ? 1 : -1, p: [R() * 6, R() * 6, R() * 6, R() * 6], w: [0.17 + 0.06 * R(), 0.10 + 0.05 * R(), 0.31 + 0.1 * R()], tail: false, tg, tp, NT }); }

  const des = new THREE.Vector3(), dir = new THREE.Vector3(), acc = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), tan = new THREE.Vector3(), rnd = (x, y) => x + (y - x) * Math.random();
  // a place on the path, s metres behind the nose
  const along = (q, s, out) => { const P = q.path, d0 = P[0].distanceTo(P[1]); if (s <= d0) return out.copy(P[0]).lerp(P[1], d0 > 1e-6 ? s / d0 : 0); const f = 1 + (s - d0) / STEP, i = Math.min(f | 0, NP - 2); return out.copy(P[i]).lerp(P[i + 1], Math.min(f - i, 1)); };
  const lay = (q) => { let n = 0; for (let i = 0; i < NS; i++) { along(q, i / (NS - 1) * LONG * q.size, q.S[i]); if (q.S[i].y < 0) n++; } q.sub = n / NS; q.pos.copy(q.S[3]); };
  const turn = (v, to, most) => { const s = v.length(); if (s < 1e-5) return; dir.copy(v).divideScalar(s); const c = clamp(dir.dot(to), -1, 1), an = Math.acos(c); if (an < 1e-4) return; const k = Math.min(1, most / an); dir.lerp(to, k).normalize(); v.copy(dir).multiplyScalar(s); };
  const LAUNCH = new THREE.Vector3(0, Math.sin(0.98), -Math.cos(0.98)), LEVEL = new THREE.Vector3(0, 0.10, -1).normalize();
  const api = { group, fish, spray, LONG, onSplash: null, mayLeap: null,
    centre(out) { out.set(0, 0, 0); for (const q of fish) out.add(q.pos); return out.multiplyScalar(1 / fish.length); },
    // where the three noses are to be beside the boat: at once (while the picture is dark), or by swimming there
    place(at, now) { if (!now) { let least = 1e9, pick = at; for (const p of [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]) { const s = fish.reduce((n, q, i) => n + (q.lane.x - at[p[i]][0]) ** 2 + (q.lane.z - at[p[i]][1]) ** 2, 0); if (s < least - 1e-6) { least = s; pick = p.map((i) => at[i]); } } at = pick; } else spray.clear();      // each to the place that lets none cross another's way
      fish.forEach((q, i) => { const [x, z] = at[i]; q.to.x = x; q.to.z = z; if (!now) return; const dx = x - q.lane.x, dz = z - q.lane.z; q.lane.x = x; q.lane.z = z; q.nose.x += dx; q.nose.z += dz; for (const p of q.path) { p.x += dx; p.z += dz; } lay(q); trail(q); }); },
    // a fish leaps, this many seconds from now
    leap(delay = 0, i = 0) { const q = fish[i]; if (q.state === 'swim') q.next = delay; },
    update(dt) { t += dt; lamp.value.copy(boat.lampAt); const near = 1 - Math.exp(-dt * 0.7), n = Math.max(1, Math.ceil(dt * 120)), h = dt / n;
      for (const q of fish) { q.lane.x += (q.to.x - q.lane.x) * near; q.lane.z += (q.to.z - q.lane.z) * near; if (dt > 0) for (let i = 0; i < n; i++) swim(q, h); lay(q); trail(q);
        q.uni.uAmp.value = q.amp; q.uni.uRoll.value = q.roll; q.uni.uOpen.value = q.open;
        // a back fin that cuts the surface leaves its own thin wake
        if (dt > 0 && q.state === 'swim') { const y = q.S[4].y; water.drop(q.S[4].x, q.S[4].z, -0.085, 0.0009 * clamp((y + 0.26) / 0.12, 0, 1)); } }
      if (dt > 0) spray.update(dt); } };

  function swim(q, h) { const flow = boat.speed, s = q.size; q.clock += h; let beat, amp, open, roll = 0; const v = q.v;
    if (q.state === 'swim') { q.next -= h; const T = t * 1; des.set(q.lane.x + 0.12 * Math.sin(T * q.w[0] + q.p[0]) + 0.05 * Math.sin(T * q.w[2] + q.p[1]), q.lane.d + 0.028 * Math.sin(T * 0.43 + q.p[2]), q.lane.z + 0.26 * Math.sin(T * q.w[1] + q.p[3]));
      // it asks for a speed that will bring it home, and the push of its tail is only so strong
      a.set(clamp((des.x - q.nose.x) * 0.8, -0.35, 0.35), clamp((des.y - q.nose.y) * 1.6, -0.5, 0.42), clamp((des.z - q.nose.z) * 0.55, -0.7, 0.62)); a.z -= flow; acc.subVectors(a, v).multiplyScalar(2.2); if (acc.length() > 2.6) acc.setLength(2.6); v.addScaledVector(acc, h); v.z = Math.min(v.z, -0.35);
      const work = clamp(v.length() / 1.15, 0.5, 1.5), burst = 0.5 + 0.5 * Math.sin(T * 0.9 + q.p[1] * 2); beat = 1.35 * work * (0.82 + 0.36 * burst); amp = 0.72 + 0.42 * burst; open = 0.15 + 0.55 * (1 - burst); roll = clamp(-acc.x * 0.22, -0.3, 0.3);
      if (q.next <= 0 && Math.abs(q.nose.z - q.lane.z) < 0.6) { if (api.mayLeap && !api.mayLeap(q)) { q.next = rnd(4, 7); const o = fish[(fish.indexOf(q) + 1 + (Math.random() * 2 | 0)) % 3]; if (o.state === 'swim') o.next = Math.min(o.next, rnd(0.5, 2)); } else { q.state = 'gather'; q.clock = 0; } } }
    else if (q.state === 'gather') { // down and a little back, fins out
      a.set(0, -1.45, -flow * 0.86); acc.subVectors(a, v).multiplyScalar(4.5); v.addScaledVector(acc, h); beat = 1.1; amp = 0.7; open = 0.8; if (q.nose.y < -0.66 || q.clock > 0.7) { q.state = 'drive'; q.clock = 0; } }
    else if (q.state === 'drive') { // the tail's whole strength, the head coming up
      const sp = v.length(); turn(v, LAUNCH, h * 8.5); v.setLength(Math.min(sp + 12.0 * h, 3.75)); beat = 6.2; amp = 1.45; open = 0; if (q.nose.y > 0) { q.state = 'air'; q.clock = 0; q.wet = 1; q.high = 0; q.tail = false; out_(q); } }
    else if (q.state === 'air') { // its weight, on as much of it as is out of the water; the tail still drives while it is in
      const up = v.y > 0; v.y -= G * (1 - q.sub) * h; if (up && q.sub > 0.05) v.addScaledVector(dir.copy(v).normalize(), 3.0 * q.sub * h); q.high = Math.max(q.high, q.nose.y); beat = 3.0; amp = 0.85; open = clamp(q.clock * 4, 0, 1); roll = q.side * 0.62 * Math.sin(Math.min(q.clock / 0.8, 1) * Math.PI);
      if (q.nose.y < 0 && v.y < 0) { q.state = 'dive'; q.clock = 0; q.tail = true; in_(q); } }
    else { // the river stops it, and it turns up again below
      const sp = v.length(); turn(v, LEVEL, h * (1.5 + 3.2 * q.clock)); v.setLength(Math.max(sp - (1.05 * sp * sp + 0.2) * h, 1.05)); beat = 1.6; amp = 0.5; open = 1; if (q.tail && q.S[NS - 2].y < 0) { q.tail = false; flick(q); } if (q.clock > 0.25 && Math.random() < h * 46 * (1.1 - q.clock)) bubble(q, 1);
      if (q.clock > 1.0) { q.state = 'swim'; q.clock = 0; q.next = rnd(15, 31); } }
    q.nose.addScaledVector(v, h); q.nose.z += flow * h; const k = 1 - Math.exp(-h * 9), P = q.path; q.amp += (amp - q.amp) * k; q.open += (open - q.open) * k; q.roll += (roll - q.roll) * k; q.uni.uPh.value += beat * 6.2832 * h;
    for (const p of P) p.z += flow * h; P[0].copy(q.nose); let guard = 0; for (let d; (d = P[0].distanceTo(P[1])) > STEP && guard++ < 6;) { const p = P.pop(); p.copy(P[1]).lerp(P[0], STEP / d); P.splice(1, 0, p); }
    // water runs off it in strings while it is in the air
    if (q.state === 'air' || (q.state === 'dive' && q.sub < 0.98)) { lay(q); q.wet *= Math.exp(-h * 2.1); if (Math.random() < h * 300 * q.wet) { const i = 1 + Math.random() * (NS - 2) | 0, p = q.S[i]; if (p.y > 0.04) { tan.subVectors(q.S[i - 1], q.S[Math.min(i + 1, NS - 1)]).normalize(); const sp = v.length() * 0.80; spray.emit(p.x + rnd(-0.05, 0.05) * s, p.y - 0.045 * s, p.z + rnd(-0.03, 0.03), tan.x * sp + rnd(-0.18, 0.18), tan.y * sp + rnd(-0.2, 0.12), tan.z * sp + rnd(-0.12, 0.12), rnd(0.004, 0.012)); } } } }
  const bubble = (q, n) => { for (let i = 0; i < n; i++) { const p = q.S[Math.random() * 6 | 0]; spray.emit(p.x + rnd(-0.06, 0.06), Math.min(p.y, -0.05), p.z + rnd(-0.06, 0.06), q.v.x * 0.3 + rnd(-0.2, 0.2), q.v.y * 0.35, q.v.z * 0.45, rnd(0.004, 0.011), rnd(0.9, 2.2), 1); } };
  // out: it lifts a skin of water on its back, which slides off. In: a crown, then the hole closes and throws up its column. The tail goes in last, with a slap
  const out_ = (q) => { const { x, z } = q.nose; water.drop(x, z, -0.20, 0.055); water.drop(x, z, 0.15, 0.007); spray.crown(x, z, q.v.x, q.v.z, 0.95, { fingers: 15, r: 0.10, lean: 0.55 }); spray.after(0.14, () => { water.drop(x, z + boat.speed * 0.14, -0.17, -0.05); spray.crown(x, z + boat.speed * 0.14 - 0.1, 0, q.v.z, 0.66, { fingers: 11, r: 0.09, lean: 0.3 }); }); api.onSplash?.(x, z, 0.4); };
  const in_ = (q) => { const { x, z } = q.nose, w = boat.speed; water.drop(x, z, -0.24, -0.085); water.drop(x, z, 0.22, 0.012); spray.crown(x, z, q.v.x, q.v.z, 1.36, { fingers: 24 }); bubble(q, 16); spray.after(0.10, () => { water.drop(x, z + w * 0.10, -0.20, -0.06); bubble(q, 14); spray.crown(x, z + w * 0.10 - 0.08, 0, q.v.z, 1.0, { fingers: 15, r: 0.13 }); }); spray.after(0.26, () => { water.drop(x, z + w * 0.26, -0.15, 0.085); spray.jet(x, z + w * 0.26 - 0.10, 1.25); }); spray.after(0.62, () => water.drop(x, z + w * 0.62, -0.22, -0.035)); api.onSplash?.(x, z, 0.7); };
  const flick = (q) => { const p = q.S[NS - 2]; water.drop(p.x, p.z, -0.16, -0.035); spray.crown(p.x, p.z, 0, q.v.z * 0.5, 0.6, { fingers: 8, r: 0.07, lean: 0.4 }); };
  function trail(q) { const N = q.NT, s0 = LONG * q.size * 0.74, s1 = (NP - 3) * STEP; for (let j = 0; j < N; j++) { const s = s0 + (s1 - s0) * j / (N - 1); along(q, s, a); along(q, s + 0.08, b); tan.set(b.z - a.z, 0, -(b.x - a.x)); if (tan.lengthSq() < 1e-9) tan.set(1, 0, 0); tan.multiplyScalar(1 / 0.08); const lvl = Math.min(tan.length(), 1); tan.normalize().multiplyScalar(0.13 * (0.35 + 0.65 * j / N) * clamp((lvl - 0.72) * 5, 0, 1));      // none where it swims steeply
      const wv = 0.05 * Math.sin(q.uni.uPh.value - 5.6 * s / q.size) * Math.exp(-(s - s0) * 0.7), y = Math.min(a.y, 0.02); a.x += wv; q.tp.set([a.x + tan.x, y, a.z + tan.z, a.x - tan.x, y, a.z - tan.z], j * 6); } q.tg.attributes.position.needsUpdate = true; }
  for (const q of fish) { lay(q); trail(q); } return api; }
