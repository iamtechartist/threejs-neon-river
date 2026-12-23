// What the whole river shares: its sizes, the clock, how far the boat has come, the night air, and the sky.
// The boat stays at the middle of the world and the river runs past it: everything that belongs to the banks keeps a place
// along the river (z0) and is drawn at z0 + the distance travelled, wrapped round every L metres far off in the haze.
import * as THREE from 'three';
import { rng } from './util.js';

export const L = 220, HALF = 110, BANK = 10.5, D = Math.PI / 180;
// The river is a long bend to the left: a ring so wide (70 m to its middle) that the half of it ever drawn is twice the 220 m
// the banks repeat over. Everything of the banks is first placed on a straight river (x across, z along) and then bent round.
export const RB = 2 * L / (2 * Math.PI);
export const CYAN = new THREE.Color(0.05, 0.80, 1.0), MAGENTA = new THREE.Color(1.0, 0.10, 0.55), GOLD = new THREE.Color(1.0, 0.70, 0.24);
export const U = { uT: { value: 0 }, uScroll: { value: 0 }, uLod: { value: 38 }, uFogC: { value: new THREE.Color(0.0055, 0.0075, 0.032) }, uFogD: { value: 0.0138 }, uPx: { value: 900 }, tNoise: { value: null }, uSurge: { value: new THREE.Vector4(0, -99, 0, 0) }, uTurn: { value: new THREE.Vector4(1, 0, 0, 0) } };      // uSurge: where along the river it began, when, how strong
export const GLSL = /* glsl */`uniform float uT, uScroll, uFogD, uLod, uPx; uniform vec3 uFogC; uniform sampler2D tNoise; uniform vec4 uSurge;
  // the forest's answer to the ray's touch: a front of light that runs out along both banks at 9 m/s and up each tree as it passes
  float surge(float zv, float y) { float age = uT - uSurge.y; if (age < 0.0 || age > 10.0) return 0.0; float d = abs(zv - uSurge.x) + y * 0.9 - age * 9.0; return uSurge.z * exp(-d * d / 60.0) * exp(-age * 0.20) * smoothstep(0.0, 0.3, age); }
  float zview(float z0) { return mod(z0 + uScroll + ${HALF}.0, ${L}.0) - ${HALF}.0; }
  vec3 sideTint(float side) { return side < 0.0 ? vec3(0.05, 0.80, 1.0) : vec3(1.0, 0.10, 0.55); }
  float haze(vec3 w) { float d = length(w - cameraPosition); return 1.0 - exp(-d * d * uFogD * uFogD); }
  // the far air takes a little of each bank's colour
  vec3 airC(vec3 w) { return uFogC; }
  vec3 hazed(vec3 c, vec3 w) { return mix(c, airC(w), haze(w)); }
  mat2 rot2(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
  // from the straight river to the bent one, and back; turnAt: how far the river has turned at a place along it
  float turnAt(float z) { return -z / ${RB.toFixed(5)}; }
  vec3 bend(vec3 p) { float r = ${RB.toFixed(5)} + p.x, a = turnAt(p.z); return vec3(r * cos(a) - ${RB.toFixed(5)}, p.y, -r * sin(a)); }
  vec3 unbend(vec3 w) { float dx = w.x + ${RB.toFixed(5)}; return vec3(length(vec2(dx, w.z)) - ${RB.toFixed(5)}, w.y, atan(-w.z, dx) * -${RB.toFixed(5)}); }`;
export const bend = (v) => { const r = RB + v.x, a = -v.z / RB; v.x = r * Math.cos(a) - RB; v.z = -r * Math.sin(a); return v; };
export const unbend = (v) => { const dx = v.x + RB, r = Math.hypot(dx, v.z), a = Math.atan2(-v.z, dx); v.x = r - RB; v.z = -a * RB; return v; };
// The mist that lies on the river. It is not drawn: whatever is seen is seen through it, and how much of it lies on the way is
// worked out here for each point of the picture, in four stretches of the line of sight from 8 m out to 105 m. It is thick at the
// water and thins upward; its top rises and falls and it drifts, and it passes with the banks. Each bank's trees light their own side.
// (Under the water line there is none, so the picture in the water, which is seen from down there, has only what lies above.) rgb = its light, a = how much it hides
export const MIST = /* glsl */`
  // The whole forest passes by turning about the middle of the river's ring, so the mist's own unevenness is turned the same way (uTurn).
  // Whatever of the line of sight lies more than 5 m up has none, and is passed over
  uniform vec4 uTurn;
  vec4 mist(vec3 w) { vec3 o = cameraPosition, r = w - o; float d = length(r); vec4 m = vec4(0.0); if (d < 8.0) return m; r /= d; float a = 8.0, b = 15.2, y0 = o.y + r.y * a, e0 = exp(-max(y0, 0.0) * 0.86);
    for (int i = 0; i < 4; i++) { if (d <= a || (y0 > 5.0 && r.y > 0.0) || (y0 < 0.0 && r.y < 0.0)) break; float e = min(d, b), y1 = o.y + r.y * e, e1 = exp(-max(y1, 0.0) * 0.86);
      if (min(y0, y1) < 5.0) { vec3 q = o + r * (0.5 * (a + b)); vec2 c2 = vec2(q.x + ${RB.toFixed(5)}, q.z); float x = length(c2) - ${RB.toFixed(5)}, ax = abs(x); c2 = vec2(uTurn.x * c2.x - uTurn.y * c2.y, uTurn.y * c2.x + uTurn.x * c2.y);
        vec4 n = textureLod(tNoise, c2 * 0.031 + vec2(uT * 0.004 + q.y * 0.045, uT * 0.003 - q.y * 0.03), 1.5); float dy = y1 - y0, avg = abs(dy) < 0.002 ? step(0.0, y0) * e0 : (e0 - e1) / (0.86 * dy);
        float t = avg * (e - a) * (0.016 + 0.050 * smoothstep(1.0, 10.0, ax) + 0.060 * max(0.0, 1.0 - (ax - 11.0) * (ax - 11.0) * 0.05)) * smoothstep(0.08, 0.82, n.y) * (2.0 + 0.9 * min(r.y, 0.0)), k = 1.0 - 1.0 / (1.0 + t * (1.0 + t * (0.48 + 0.235 * t)));
        vec3 c = mix(mix(vec3(0.100, 0.070, 0.235), vec3(0.018, 0.098, 0.215), smoothstep(0.0, -11.0, x)), vec3(0.145, 0.030, 0.140), smoothstep(0.0, 11.0, x)) * (0.60 + 0.8 * n.z);
        if (uTurn.z > 0.5) c *= 1.0 + 1.6 * surge(unbend(q).z, 0.0);
        k *= 1.0 - m.a; m.rgb += k * c; m.a += k; }
      a = b; b *= 1.9; y0 = y1; e0 = e1; }
    return m; }`;
// light seen through the haze and the mist (m: worked out at the point itself, or, for the trees' small triangles, at their corners).
// A line of light (glow = 1) burns through the mist better than bark or earth does. grain: half a step of the picture buffer's own
// grain, so its smooth parts never show steps
export const SEEN = /* glsl */`
  float grain() { return 1.0 + (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) * 0.030; }
  vec3 seen(vec3 c, vec3 w, float glow, vec4 m) { return (hazed(c, w) * (1.0 - m.a * (1.0 - 0.55 * glow)) + m.rgb) * grain(); }`;
// how high the earth of the banks lies at a place (x across the river, z along it): below 0 it is under water
export const BED = /* glsl */`float gh(vec2 p) { float d = abs(p.x) - ${BANK.toFixed(1)}, z = p.y - uScroll; vec4 n = textureLod(tNoise, vec2(p.x / 9.0, z * ${(20 / L).toFixed(8)}), 0.0), m = textureLod(tNoise, vec2(p.x / 31.0, z * ${(5 / L).toFixed(8)}), 0.0);
        return -0.32 + smoothstep(-1.5, 3.0, d + (m.x - 0.5) * 3.2) * 0.62 + (n.y - 0.5) * 0.30 * smoothstep(-1.0, 2.0, d) + smoothstep(6.0, 40.0, d) * (m.z * 1.6); }`;
// where a thing of the banks is drawn now
export const zview = (z0) => ((z0 + U.uScroll.value + HALF) % L + L) % L - HALF;

// four sheets of soft noise that repeat at their edges (the river's ripples, the banks, the mist)
export function noiseTex() { const N = 256, d = new Uint8Array(N * N * 4), R = rng(77);
  for (let c = 0; c < 4; c++) { const f = new Float32Array(N * N); let amp = 1, tot = 0; for (const P of [8, 16, 32, 64]) { const g = new Float32Array(P * P); for (let i = 0; i < g.length; i++) g[i] = R(); const s = (t) => t * t * (3 - 2 * t);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N * P, v = y / N * P, x0 = Math.floor(u), y0 = Math.floor(v), fx = s(u - x0), fy = s(v - y0), x1 = (x0 + 1) % P, y1 = (y0 + 1) % P; f[y * N + x] += amp * ((g[y0 * P + x0] * (1 - fx) + g[y0 * P + x1] * fx) * (1 - fy) + (g[y1 * P + x0] * (1 - fx) + g[y1 * P + x1] * fx) * fy); } tot += amp; amp *= 0.5; }
    for (let i = 0; i < N * N; i++) d[i * 4 + c] = Math.max(0, Math.min(255, Math.round(((f[i] / tot - 0.5) * 1.9 + 0.5) * 255))); }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; }

// the night: near black overhead, the haze of the forest low down, lit faintly from each bank, a few stars
export function makeSky(scene) {
  const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: U,
    vertexShader: 'varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); gl_Position = p.xyww; }',
    fragmentShader: GLSL + MIST + SEEN + /* glsl */`varying vec3 vD;
      float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main() { vec3 d = normalize(vD); float h = d.y, az = atan(d.x, -d.z);
        vec3 zen = vec3(0.0015, 0.002, 0.012), hor = uFogC; vec3 c = mix(hor, zen, smoothstep(0.0, 0.55, h));
        // down the river, and back up it, the haze glows
        float ax = 1.0 - abs(d.x); c += vec3(0.012, 0.010, 0.050) * pow(max(ax, 0.0), 6.0) * exp(-max(h, 0.0) * 5.0);
        c += sideTint(d.x) * 0.006 * smoothstep(0.15, 0.95, abs(d.x)) * exp(-max(h, 0.0) * 3.2);
        // stars: few, small, only high up
        vec2 g = vec2(az * 90.0, h * 150.0), id = floor(g), f = fract(g) - 0.5; float r = h21(id); float st = step(0.9965, r) * smoothstep(0.30, 0.0, length(f)) * smoothstep(0.22, 0.5, h);
        c += vec3(0.7, 0.75, 1.0) * st * (0.5 + 0.5 * sin(uT * (0.6 + r * 2.0) + r * 40.0)) * 0.9;
        if (h < 0.0) c = mix(hor, hor * 0.25, smoothstep(0.0, -0.12, h));
        vec4 m = h > -0.012 ? mist(cameraPosition + d * 104.0) * smoothstep(-0.012, 0.0, h) : vec4(0.0); gl_FragColor = vec4((c * (1.0 - m.a) + m.rgb) * grain(), 1.0); }` });
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), mat); m.frustumCulled = false; m.renderOrder = -100; scene.add(m); return m; }
