// The banks under the trees (dark earth that shelves into the river along a wandering edge) and the specks of light that drift on the river itself so the water is seen to pass.
import * as THREE from 'three';
import { U, GLSL, MIST, SEEN, BED, L, HALF, BANK } from './world.js';
import { rng } from './util.js';

export function makeBanks({ scene, phone }) {
  const group = new THREE.Group(); scene.add(group);
  // ---- the ground: one strip a side, its shape a matter of where along the river it is ----
  const xs = [-1.5, -1, -0.6, -0.3, 0, 0.25, 0.5, 0.75, 1, 1.3, 1.6, 2, 2.4, 2.9, 3.4, 5, 8, 13, 22, 40, 90], NZ = 300, pos = [], idx = []; for (const side of [-1, 1]) { const b = pos.length / 3; for (let j = 0; j <= NZ; j++) for (let i = 0; i < xs.length; i++) pos.push(side * (BANK + (side < 0 ? Math.min(xs[i], 56) : xs[i])), 0, -HALF - 40 + j * (L + 80) / NZ);
    for (let j = 0; j < NZ; j++) for (let i = 0; i < xs.length - 1; i++) { const q = b + j * xs.length + i, r = q + xs.length; side < 0 ? idx.push(q, q + 1, r, q + 1, r + 1, r) : idx.push(q, r, q + 1, q + 1, r, r + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const ground = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide,
    vertexShader: GLSL + BED + /* glsl */`varying vec3 vW, vP; varying float vH;
      void main() { vec3 w = position; w.y = gh(w.xz); vH = w.y; vP = w; w = bend(w); vW = w; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`,
    fragmentShader: GLSL + MIST + SEEN + /* glsl */`varying vec3 vW, vP; varying float vH; void main() { vec2 p = vec2(vP.x, vP.z - uScroll); vec4 n = texture2D(tNoise, vec2(p.x / 2.3, p.y * ${(96 / L).toFixed(8)}));
      vec3 c = mix(vec3(0.003, 0.004, 0.010), vec3(0.008, 0.008, 0.018), n.x) + sideTint(vP.x) * (0.004 + 0.008 * n.z) * smoothstep(0.05, 0.7, vH); gl_FragColor = vec4(vW.y < -0.10 ? uFogC * 0.25 : mix(uFogC * 0.25, seen(c, vW, 0.0, mist(vW)), smoothstep(-0.10, 0.02, vW.y)), 1.0); }` }));
  ground.frustumCulled = false; group.add(ground);

  const R = rng(9090);
  // ---- specks on the water: dust of light that lies on the river and passes with it ----
  const NS = phone ? 500 : 1100, sp = new Float32Array(NS * 3), sq = new Float32Array(NS * 2); for (let i = 0; i < NS; i++) { sp.set([(R() * 2 - 1) * (BANK - 0.3), 0.012, -HALF + R() * L], i * 3); sq.set([R(), R()], i * 2); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('aS', new THREE.BufferAttribute(sq, 2));
  const specks = new THREE.Points(sg, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: GLSL + /* glsl */`attribute vec2 aS; varying vec3 vC; void main() { float zv = zview(position.z); vec3 c = bend(vec3(position.x + sin(uT * 0.07 + aS.x * 40.0) * 0.3, position.y, zv)); vec4 mv = viewMatrix * vec4(c, 1.0); float d = -mv.z;
        gl_PointSize = clamp((0.035 + 0.03 * aS.y) * uPx / d, 1.0, 9.0); float tw = 0.55 + 0.45 * sin(uT * (0.5 + aS.x) + aS.y * 30.0);
        vC = mix(sideTint(position.x), vec3(1.0, 0.8, 0.5), step(0.82, aS.x)) * (0.5 + 0.5 * aS.y) * tw * (1.0 - haze(c)) * smoothstep(60.0, 20.0, d) * 0.9; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: 'varying vec3 vC; void main() { vec2 q = gl_PointCoord - 0.5; float r = dot(q, q) * 4.0; gl_FragColor = vec4(vC * exp(-r * 4.0), 1.0); }' }));
  specks.frustumCulled = false; specks.renderOrder = 12; group.add(specks);
  return { group, ground, specks };
}
