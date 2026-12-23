// Water thrown up: drops that fly, slow in the air, fall and ring the river where they land; and the air a diving fish takes
// down with it, which comes up again as bubbles. Each drop is drawn as a bead of water drawn out along its flight, with the
// cyan bank, the magenta bank and the lantern in it. Speeds are given in the river's own frame: the boat goes on past them.
import * as THREE from 'three';
import { U, GLSL } from './world.js';

const G = 9.81;
export function makeSpray({ scene, boat, water, phone }) {
  const N = phone ? 520 : 960, P = new Float32Array(N * 3), V = new Float32Array(N * 3), S = new Float32Array(N), life = new Float32Array(N), age = new Float32Array(N), pull = new Float32Array(N), kind = new Uint8Array(N); let head = 0, alive = 0, budget = 0; const later = [];
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const A = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4), B = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); A.setUsage(THREE.DynamicDrawUsage); B.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aA', A); g.setAttribute('aB', B); g.instanceCount = 0;
  const uni = { ...U, uLampS: { value: new THREE.Vector3() } };
  const mat = (over) => new THREE.ShaderMaterial({ uniforms: uni, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, defines: over ? { OVER: 1 } : {},
    vertexShader: GLSL + /* glsl */`attribute vec4 aA, aB; varying vec2 vQ; varying vec4 vI; varying float vFar; uniform vec3 uLampS;      // aA: place, size | aB: velocity as seen from the boat (more of it while the drop is still a strand), how much light
      void main() { vec4 m = viewMatrix * vec4(aA.xyz, 1.0); vec3 v = mat3(viewMatrix) * aB.xyz; float sp = length(v.xy), px = -m.z / uPx, r = max(aA.w, px * 0.75), thin = min(1.0, aA.w / r); vFar = smoothstep(4.2, 1.2, r / px); vec2 d = sp > 0.02 ? v.xy / sp : vec2(0.0, 1.0);
        float l = r * (1.0 + min(sp * 0.42, 7.0)); vQ = position.xy; m.xy += d * position.y * l + vec2(-d.y, d.x) * position.x * r; vec3 L = uLampS - aA.xyz; vI = vec4(aB.w * thin, 1.0 / (1.0 + dot(L, L) * 0.22), clamp(aA.x * 0.22 + 0.5, 0.0, 1.0), d.y);
        gl_Position = projectionMatrix * m;
        #ifdef OVER
        if (aA.y < 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        #else
        if (aA.y >= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        #endif
      }`,
    fragmentShader: /* glsl */`varying vec2 vQ; varying vec4 vI; varying float vFar; void main() { float q = dot(vQ, vQ); if (q > 1.0) discard; float r = sqrt(q), body = 1.0 - smoothstep(0.75, 1.0, r), rim = smoothstep(0.35, 0.92, r) * body;
        // clear water: it turns the picture behind it over, so its foot is lit and its middle dark; the banks and the lamp run round its edge
        float foot = smoothstep(0.2, -0.9, vQ.y), side = smoothstep(-0.5, 0.9, vQ.x + (vI.z - 0.6) * 0.5); vec3 bank = mix(vec3(0.05, 0.62, 0.90), vec3(0.62, 0.10, 0.55), side), c = vec3(0.010, 0.030, 0.060) * body + bank * rim * (0.05 + 0.80 * foot) + bank * 0.16 * foot * body + vec3(1.0, 0.50, 0.16) * vI.y * rim * (0.10 + 0.45 * foot); vec2 e = vQ - vec2(-0.30, 0.36); c += vec3(0.62, 0.90, 1.0) * exp(-dot(e, e) * 22.0) * 1.15;
        c += (vec3(0.16, 0.62, 0.86) + vec3(0.5, 0.26, 0.10) * vI.y) * vFar * body * 0.95;      // too small to see into: the whole drop shines
        gl_FragColor = vec4(c * vI.x, body * 0.42 * vI.x); }` });
  for (const over of [false, true]) { const m = new THREE.Mesh(g, mat(over)); m.frustumCulled = false; m.renderOrder = over ? 31 : 7; scene.add(m); }
  const rnd = (a, b) => a + (b - a) * Math.random();
  const api = { N, get alive() { return alive; }, onLand: null,
    emit(x, y, z, vx, vy, vz, s, t = 2.2, k = 0, st = 0) { const i = head; pull[i] = st; head = (head + 1) % N; P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z; V[i * 3] = vx; V[i * 3 + 1] = vy; V[i * 3 + 2] = vz; S[i] = s; life[i] = t; age[i] = 0; kind[i] = k; },
    clear() { life.fill(0); later.length = 0; },
    // later on (seconds from now): the water answers a blow after the blow
    after(t, f) { later.push([t, f]); },
    // a body goes through the surface at (x, z), moving (vx, vz) over the river: k = how hard. What it pushes aside stands up as a ring of fingers, each thick
    // and slow at its foot, thin and fast at its tip, so it pulls out into strands and breaks into drops
    crown(x, z, vx, vz, k, { fingers = 17, r = 0.085, lean = 0.32 } = {}) { const n = Math.round(fingers * (phone ? 0.7 : 1)), a0 = Math.random() * 6.28; for (let i = 0; i < n; i++) { const a = a0 + (i + rnd(-0.3, 0.3)) / n * 6.283, out = rnd(0.55, 1.35) * k, up = rnd(1.5, 2.9) * k, ca = Math.cos(a), sa = Math.sin(a), m = 6 + (Math.random() * 3 | 0); for (let j = 0; j < m; j++) { const f = 0.42 + 0.58 * (j + rnd(0, 0.5)) / m; api.emit(x + ca * r * k, 0.01, z + sa * r * k, ca * out * f + vx * lean, up * f, sa * out * f + vz * lean, 0.0165 * (1.15 - 0.72 * f) * (0.7 + 0.5 * k) * rnd(0.7, 1.25), 2.2, 0, 6.5); } }
      // and the finest of it, thrown highest and stopped soonest by the air
      for (let i = 0; i < (phone ? 45 : 85) * k; i++) { const a = rnd(0, 6.283), o = rnd(0.1, 1.9) * k; api.emit(x + Math.cos(a) * r, 0.02, z + Math.sin(a) * r, Math.cos(a) * o + vx * lean, rnd(1.2, 4.6) * k, Math.sin(a) * o + vz * lean, 0.0022 + 0.0055 * Math.pow(Math.random(), 2.2)); } },
    // the hole closes and throws a thin column up through its middle
    jet(x, z, k) { for (let i = 0; i < 30 * k; i++) { const f = i / (30 * k), a = rnd(0, 6.283), o = rnd(0, 0.16); api.emit(x + Math.cos(a) * 0.02, 0.01, z + Math.sin(a) * 0.02, Math.cos(a) * o, (1.1 + 2.3 * f) * k * rnd(0.93, 1.05), Math.sin(a) * o, 0.0195 * (1.1 - 0.65 * f) * rnd(0.75, 1.25), 2.2, 0, 4.0); } },
    update(dt) { for (let i = later.length - 1; i >= 0; i--) if ((later[i][0] -= dt) <= 0) { const f = later[i][1]; later.splice(i, 1); f(); }
      uni.uLampS.value.copy(boat.lampAt); const flow = boat.speed; budget = Math.min(budget + dt * 420, 7); let n = 0; const a = A.array, b = B.array;
      for (let i = 0; i < N; i++) { if (life[i] <= 0) continue; const j = i * 3; age[i] += dt; life[i] -= dt; let light;
        if (kind[i]) { // a bubble: it wobbles up at its own pace
          V[j] += (Math.sin(age[i] * 11 + i) * 0.10 - V[j]) * Math.min(1, dt * 5); V[j + 1] += (0.34 + S[i] * 9 - V[j + 1]) * Math.min(1, dt * 4); V[j + 2] += (Math.cos(age[i] * 9 + i * 2) * 0.10 - V[j + 2]) * Math.min(1, dt * 3.5); light = 0.55 * Math.min(1, life[i] * 3) * Math.exp(P[j + 1] * 1.2); }
        else { const k = Math.exp(-dt * Math.min(3.0, 0.0085 / S[i])); V[j] *= k; V[j + 2] *= k; V[j + 1] = V[j + 1] * k - G * dt; light = 1; }
        P[j] += V[j] * dt; P[j + 1] += V[j + 1] * dt; P[j + 2] += (V[j + 2] + flow) * dt;
        if (kind[i] ? P[j + 1] > -0.015 : P[j + 1] < 0 && V[j + 1] < 0) { life[i] = 0; if (budget >= 1 && (kind[i] || S[i] > 0.006) && Math.random() < 0.6) { budget--; water.drop(P[j], P[j + 2], -0.055 - S[i] * 1.6, (kind[i] ? 0.0025 : Math.min(0.022, S[i] * 0.55 * -V[j + 1] * 0.5))); } continue; }
        const q = n * 4, w = 1 + pull[i] * Math.exp(-age[i] * 5.5); a[q] = P[j]; a[q + 1] = P[j + 1]; a[q + 2] = P[j + 2]; a[q + 3] = S[i] / Math.pow(w, 0.3);   b[q] = V[j] * w; b[q + 1] = V[j + 1] * w; b[q + 2] = (V[j + 2] + flow) * w; b[q + 3] = light; n++; }
      alive = n; g.instanceCount = n; if (n) { A.clearUpdateRanges(); B.clearUpdateRanges(); A.addUpdateRange(0, n * 4); B.addUpdateRange(0, n * 4); A.needsUpdate = B.needsUpdate = true; } } };
  return api;
}
