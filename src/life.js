// The small lives of the river: the three fish beside the boat (fish.js), and the moths that the lantern draws, which fly ahead of the bow.
// A moth is built here (a body, two pairs of veined wings, two feelers).
import * as THREE from 'three';
import { U, GLSL } from './world.js';
import { rng } from './util.js';
import { makeFish } from './fish.js';

export async function makeLife({ scene, boat, water, phone }) {
  const R = rng(515);
  // ---- moths ----
  const NM = 8, mp = [], mu = [], mi = []; const tri = (a, b, c) => { const q = mp.length / 3; mp.push(...a, ...b, ...c); mi.push(q, q + 1, q + 2); };
  // one moth, heading -z, a unit across the open wings. aU: x = which wing (-1 left, +1 right, 0 body), y, z = place on the wing (out from the root, along it)
  const wing = (sg, pts, zc) => { const root = [sg * 0.03, 0, zc]; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1]; tri(root, [sg * a[0], 0, a[1]], [sg * b[0], 0, b[1]]); mu.push(sg, 0, 0.5, sg, a[2], a[3], sg, b[2], b[3]); } };
  for (const sg of [-1, 1]) { wing(sg, [[0.03, -0.20, 0, 0], [0.22, -0.30, 0.6, 0], [0.44, -0.27, 1, 0.1], [0.5, -0.14, 1, 0.4], [0.40, 0.0, 0.85, 0.8], [0.03, 0.03, 0, 1]], -0.06);
    wing(sg, [[0.03, 0.0, 0, 0], [0.30, 0.02, 0.8, 0.1], [0.34, 0.16, 1, 0.5], [0.22, 0.30, 0.8, 1], [0.03, 0.14, 0, 1]], 0.06); }
  { const B = [[0, 0, -0.17], [0.028, 0, -0.08], [0, 0.028, -0.08], [-0.028, 0, -0.08], [0, -0.028, -0.08], [0, 0, 0.22]]; for (let i = 0; i < 4; i++) { tri(B[0], B[1 + (i + 1) % 4], B[1 + i]); tri(B[5], B[1 + i], B[1 + (i + 1) % 4]); for (let k = 0; k < 6; k++) mu.push(0, 0, 0); }
    for (const sg of [-1, 1]) { tri([sg * 0.008, 0.01, -0.16], [sg * 0.09, 0.07, -0.33], [sg * 0.10, 0.074, -0.32]); mu.push(0, 1, 0, 0, 1, 0, 0, 1, 0); } }
  const mg = new THREE.InstancedBufferGeometry(); mg.setAttribute('position', new THREE.Float32BufferAttribute(mp, 3)); mg.setAttribute('aU', new THREE.Float32BufferAttribute(mu, 3)); mg.setIndex(mi);
  const mA = new Float32Array(NM * 4), mB = new Float32Array(NM * 4), aA = new THREE.InstancedBufferAttribute(mA, 4), aB = new THREE.InstancedBufferAttribute(mB, 4); aA.setUsage(THREE.DynamicDrawUsage); aB.setUsage(THREE.DynamicDrawUsage); mg.setAttribute('aA', aA); mg.setAttribute('aB', aB); mg.instanceCount = NM;
  const mothMat = new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide,
    vertexShader: GLSL + /* glsl */`attribute vec3 aU; attribute vec4 aA, aB; varying vec3 vU; varying float vTint;      // aA: place, size | aB: heading, wing angle, tint, climb
      void main() { vec3 p = position; float sg = aU.x; if (sg != 0.0) { float a = aB.y * (p.z > 0.02 ? 0.85 : 1.0), r = abs(p.x) - 0.03; p.x = sg * (0.03 + r * cos(a)); p.y = r * sin(a); }
        float cp = cos(aB.w), sp = sin(aB.w); p.yz = vec2(p.y * cp - p.z * sp, p.y * sp + p.z * cp); p.xz = rot2(aB.x) * p.xz; vec3 w = aA.xyz + p * aA.w; vU = aU; vTint = aB.z; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`,
    fragmentShader: /* glsl */`varying vec3 vU; varying float vTint; void main() { vec3 gold = vec3(1.0, 0.72, 0.30), tint = mix(mix(vec3(0.25, 0.9, 1.0), gold, smoothstep(0.0, 0.5, vTint)), vec3(1.0, 0.35, 0.75), smoothstep(0.5, 1.0, vTint));
        if (vU.x == 0.0) { gl_FragColor = vec4(mix(vec3(0.9, 0.75, 0.5), gold * 1.6, vU.y), 1.0); return; }
        float out_ = vU.y, along = vU.z, vein = pow(abs(sin(along * 9.5 + out_ * 1.5)), 14.0) * smoothstep(0.05, 0.3, out_), edge = smoothstep(0.78, 1.0, out_);
        vec3 c = tint * (0.55 + 0.5 * out_) + vec3(1.0, 0.95, 0.85) * vein * 1.3 + tint * edge * 1.6; gl_FragColor = vec4(c * 0.7, 1.0); }` });
  const moths = new THREE.Mesh(mg, mothMat); moths.frustumCulled = false; scene.add(moths);
  // each keeps to its own part of the air ahead of the lantern, so no two can meet
  const M = []; for (let i = 0; i < NM; i++) { const col = i % 4, row = i >> 2; M.push({ c: new THREE.Vector3(-0.3 + col * 1.34, 2.12 + (((i * 5) % 8) / 8) * 0.33, -2.9 - row * 2.7 - (col % 2) * 0.15), ax: 0.42, ay: 0.22, az: 1.0, w: [0.31 + 0.2 * R(), 0.43 + 0.2 * R(), 0.23 + 0.15 * R()], p: [R() * 6.28, R() * 6.28, R() * 6.28], size: 0.28 + 0.08 * R(), rate: 9 + 4 * R(), tint: 0.3 + ((i * 0.37) % 1) * 0.42, pos: new THREE.Vector3(), yaw: 0, t: R() * 50 }); }

  const tmp = new THREE.Vector3();
  const f = makeFish({ scene, boat, water, phone }), api = { fish: f.fish, spray: f.spray, school: f, moths, M, set onSplash(v) { f.onSplash = v; }, get onSplash() { return f.onSplash; }, set mayLeap(v) { f.mayLeap = v; }, centre: f.centre, place: f.place, leap: f.leap,
    update(dt) { f.update(dt);
      for (let i = 0; i < NM; i++) { const m = M[i]; m.t += dt; const a = m.t; tmp.copy(m.pos); m.pos.set(m.c.x + m.ax * Math.sin(a * m.w[0] + m.p[0]), m.c.y + m.ay * Math.sin(a * m.w[1] + m.p[1]) + 0.03 * Math.sin(a * m.rate), m.c.z + m.az * Math.sin(a * m.w[2] + m.p[2]));
        const vx = m.ax * m.w[0] * Math.cos(a * m.w[0] + m.p[0]), vz = m.az * m.w[2] * Math.cos(a * m.w[2] + m.p[2]) - boat.speed * 0.5, want = Math.atan2(-vx, -vz), d = ((want - m.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI; m.yaw += d * (1 - Math.exp(-dt * 4));
        mA.set([m.pos.x, m.pos.y, m.pos.z, m.size], i * 4); mB.set([m.yaw, 0.25 + 0.95 * Math.sin(a * m.rate), m.tint, 0.3], i * 4); }
      aA.needsUpdate = true; aB.needsUpdate = true; } };
  api.update(0); return api;
}
