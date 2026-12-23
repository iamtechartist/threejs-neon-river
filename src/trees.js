// The two banks of bare trees. The trunks and boughs are sculpted models (two of them, each also in a light version for the
// distance), drawn very many times: tall and narrow, turned and sized each its own way. Over the bark run the lines of light
// that Blender traced on the models' own surface (tree-data.js), cyan on the left bank and magenta on the right; from the
// end of every bough they go on as fine bright twigs, and from some of them hangs a long golden thread with a drop of light
// at its end. Nothing here is moved by the page: each tree knows its place along the river and the shader slides it past.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { U, GLSL, MIST, SEEN, L, HALF, BANK, RB, zview, bend } from './world.js';
import { rng, glowTex } from './util.js';
import { TREES } from './tree-data.js';

export const gltf = () => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
// a model's first mesh as plain numbers (the files store them packed), in the model's own axes
export function flat(root) { root.updateMatrixWorld(true); let mesh = null; root.traverse((o) => { if (o.isMesh && !mesh) mesh = o; }); const g = mesh.geometry, M = mesh.matrixWorld, v = new THREE.Vector3(), n = g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), nm = new THREE.Matrix3().getNormalMatrix(M);
  for (let i = 0; i < n; i++) { v.fromBufferAttribute(g.attributes.position, i).applyMatrix4(M); pos.set([v.x, v.y, v.z], i * 3); v.fromBufferAttribute(g.attributes.normal, i).applyMatrix3(nm).normalize(); nor.set([v.x, v.y, v.z], i * 3); uv[i * 2] = g.attributes.uv.getX(i); uv[i * 2 + 1] = g.attributes.uv.getY(i); }
  return { pos, nor, uv, index: g.index ? Array.from(g.index.array) : null, mat: mesh.material, mesh }; }

// a line that starts low on the trunk, carried on down the bark to the foot of the tree (its first point is its lowest): from each
// place to the bark just under it, the mean of the four nearest points there, until it is in the ground
function rooted(ve, f) { if (ve.w < 1 || ve.p[1] > 0.06) return ve; const N = f.pos.length / 3, P = [], NN = []; let x = ve.p[0], y = ve.p[1], z = ve.p[2];
  while (y > -0.010) { y -= 0.008; const best = []; for (let i = 0; i < N; i++) { const dy = f.pos[i * 3 + 1] - y; if (Math.abs(dy) > 0.012) continue; const d = (f.pos[i * 3] - x) ** 2 + (f.pos[i * 3 + 2] - z) ** 2 + dy * dy * 2; if (best.length < 4 || d < best[3][0]) { best.push([d, i]); best.sort((a, b) => a[0] - b[0]); best.length = Math.min(best.length, 4); } }
    if (!best.length || best[0][0] > 0.02) break; let w = 0, X = 0, Z = 0, a = 0, b = 0, c = 0; for (const [d, i] of best) { const k = 1 / (d + 1e-5); w += k; X += k * f.pos[i * 3]; Z += k * f.pos[i * 3 + 2]; a += k * f.nor[i * 3]; b += k * f.nor[i * 3 + 1]; c += k * f.nor[i * 3 + 2]; }
    const l = Math.hypot(a, b, c) || 1; x += (X / w - x) * 0.7; z += (Z / w - z) * 0.7; P.unshift(x + a / l * 0.0035, y, z + c / l * 0.0035); NN.unshift(a / l, b / l, c / l); }
  return { ...ve, p: [...P, ...ve.p], n: [...NN, ...ve.n] }; }

const INST = /* glsl */`attribute vec4 aI, aJ;      // x, place along the river, height, turn | width, bank (-1 left, +1 right), brightness, foot
  vec3 place(vec3 p, out float zv) { vec3 q = p * vec3(aJ.x, aI.z, aJ.x); zv = zview(aI.y); q.xz = rot2(aI.w + turnAt(zv)) * q.xz; return bend(vec3(aI.x, aJ.w, zv)) + q; }`;

export async function makeTrees({ scene, phone, onProgress }) {
  const gl = gltf(), names = ['tree-a', 'tree-b'], R = rng(4242), group = new THREE.Group(); scene.add(group);
  const files = await Promise.all(names.flatMap((n) => [gl.loadAsync(`./models/${n}.glb`), gl.loadAsync(`./models/${n}-far.glb`)])); onProgress?.(0.6);
  // ---- where every tree stands ----
  const rows = [{ x0: BANK + 0.2, x1: BANK + 2.6, sp: 10.5, h: [17, 23], w: [4.4, 5.8], y0: -0.22, b: 1.0 }, { x0: BANK + 5.6, x1: BANK + 10, sp: 12, h: [18, 25], w: [5, 6.6], y0: 0.0, b: 0.8 }, { x0: BANK + 13, x1: BANK + 21, sp: 14, h: [19, 27], w: [5.6, 7.4], y0: 0.1, b: 0.62 }];
  const trees = []; for (const side of [-1, 1]) rows.forEach((r, ri) => { const n = Math.round(L / (r.sp * (side < 0 ? 1.45 : 1))), sp = L / n; for (let i = 0; i < n; i++) trees.push({ side, row: ri, v: R() < 0.5 ? 0 : 1, x: side * (r.x0 + R() * (r.x1 - r.x0)), z0: -HALF + (i + 0.15 + 0.7 * R()) * sp, h: r.h[0] + R() * (r.h[1] - r.h[0]), w: r.w[0] + R() * (r.w[1] - r.w[0]), rot: (R() - 0.5) * 0.9 + (R() < 0.5 ? Math.PI : 0), y0: r.y0, b: r.b * (0.8 + 0.3 * R()) }); });
  const instAttr = (list) => { const aI = new Float32Array(list.length * 4), aJ = new Float32Array(list.length * 4); list.forEach((t, i) => { aI.set([t.x, t.z0, t.h, t.rot], i * 4); aJ.set([t.w, t.side, t.b, t.y0], i * 4); }); return [new THREE.InstancedBufferAttribute(aI, 4), new THREE.InstancedBufferAttribute(aJ, 4)]; };
  const bark = [], veins = [], twigs = [], unit = [], sets = [];

  for (let v = 0; v < 2; v++) { const near = flat(files[v * 2].scene), data = { tips: TREES[names[v]].tips, veins: TREES[names[v]].veins.map((ve) => rooted(ve, near)) }, far = flat(files[v * 2 + 1].scene), mine = trees.filter((t) => t.v === v), list = () => { const [I, J] = instAttr(mine); I.setUsage(THREE.DynamicDrawUsage); J.setUsage(THREE.DynamicDrawUsage); return { I, J, n: 0, on: [] }; }, all = list(), full = list(), light = list(), aI = all.I, aJ = all.J; unit.push(near); sets.push({ mine, all, full, light });      // every tree in sight | those near enough for the full model | the rest
    // ---- the lines of light, as ribbons lying on the bark ----
    const vp = [], vu = [], vi = [], pts = [], fpts = []; const A = new THREE.Vector3(), B = new THREE.Vector3(), Tn = new THREE.Vector3(), Nn = new THREE.Vector3(), X = new THREE.Vector3();
    // the five longest lines of each tree are fat tubes of light that stand out from the bark; the rest stay fine
    const vlen = (ve) => { let s = 0; for (let i = 3; i < ve.p.length; i += 3) s += Math.hypot(ve.p[i] - ve.p[i - 3], ve.p[i + 1] - ve.p[i - 2], ve.p[i + 2] - ve.p[i - 1]); return s; }, fatSet = new Set(data.veins.filter((q) => q.w >= 1).sort((q, r) => vlen(r) - vlen(q)).slice(0, 5));
    for (const ve of data.veins) { const p = ve.p, nn = ve.n, m = p.length / 3, base = vp.length / 3, fat = fatSet.has(ve); let s = 0; const len = []; for (let i = 0; i < m; i++) { if (i) s += Math.hypot(p[i * 3] - p[i * 3 - 3], (p[i * 3 + 1] - p[i * 3 - 2]) * 2.2, p[i * 3 + 2] - p[i * 3 - 1]); len.push(s); }
      for (let i = 0; i < m; i++) { A.set(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]); const j0 = Math.max(0, i - 1), j1 = Math.min(m - 1, i + 1); Tn.set(p[j1 * 3] - p[j0 * 3], p[j1 * 3 + 1] - p[j0 * 3 + 1], p[j1 * 3 + 2] - p[j0 * 3 + 2]).normalize(); Nn.set(nn[i * 3], nn[i * 3 + 1], nn[i * 3 + 2]); X.crossVectors(Tn, Nn).normalize();
        const k = len[i] / Math.max(s, 1e-4), hw = (ve.w < 1 ? 0.0045 : fat ? 0.026 * (1 - 0.86 * k) + 0.002 : 0.0105 * (1 - 0.7 * k)) * Math.min(1, i / 2) * (ve.w < 1 ? Math.min(1, (m - 1 - i) / 3) : 1); pts.push(A.x, A.y, A.z); if (fat) fpts.push(A.x, A.y, A.z);
        for (const sd of [-1, -0.5, 0.5, 1]) { B.copy(A).addScaledVector(X, sd * hw).addScaledVector(Nn, 0.0015 + (fat ? 0.55 : 0.2) * hw * (1 - sd * sd)); vp.push(B.x, B.y, B.z); vu.push(sd, len[i] * 13, fat ? 2 : ve.w); }
        if (i) { const q = base + i * 4; for (let c = 0; c < 3; c++) vi.push(q - 4 + c, q - 3 + c, q + c, q - 3 + c, q + 1 + c, q + c); } } }
    const vg = new THREE.InstancedBufferGeometry(); vg.setAttribute('position', new THREE.Float32BufferAttribute(vp, 3)); vg.setAttribute('aUV', new THREE.Float32BufferAttribute(vu, 3)); vg.setIndex(vi); vg.setAttribute('aI', aI); vg.setAttribute('aJ', aJ); vg.instanceCount = mine.length;
    const vm = new THREE.Mesh(vg, veinMat()); vm.frustumCulled = false; group.add(vm); veins.push(vm);
    // ---- how near each point of the bark is to a line: that much of the line's light lies on it ----
    const glow = (f) => { const n = f.pos.length / 3, g = new Float32Array(n), m = pts.length / 3; for (let i = 0; i < n; i++) { const x = f.pos[i * 3], y = f.pos[i * 3 + 1], z = f.pos[i * 3 + 2]; let best = 1e9, bf = 1e9; for (let j = 0; j < m; j++) { const dx = pts[j * 3] - x, dy = (pts[j * 3 + 1] - y) * 2.2, dz = pts[j * 3 + 2] - z, d = dx * dx + dy * dy + dz * dz; if (d < best) best = d; } for (let j = 0; j < fpts.length; j += 3) { const dx = fpts[j] - x, dy = (fpts[j + 1] - y) * 2.2, dz = fpts[j + 2] - z, d = dx * dx + dy * dy + dz * dz; if (d < bf) bf = d; } g[i] = Math.min(1.6, Math.exp(-Math.sqrt(best) / 0.018) + 1.1 * Math.exp(-Math.sqrt(bf) / 0.05)); } return g; };
    // ---- the bark: near trees in full, far ones light, and all of them light for the picture in the water ----
    const mk = (f, kind, set) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(f.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(f.nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(f.uv, 2)); g.setAttribute('aGlow', new THREE.BufferAttribute(f.glow ||= glow(f), 1)); if (f.index) g.setIndex(f.index); g.setAttribute('aI', set.I); g.setAttribute('aJ', set.J); g.instanceCount = mine.length; set.on.push(g);
      const m = new THREE.Mesh(g, barkMat(f.mat)); m.frustumCulled = false; m.userData.kind = kind; group.add(m); bark.push(m); return m; };
    mk(near, 0, full); mk(far, 1, light); mk(far, 2, all); all.on.push(vg);
    // ---- twigs: from the end of each bough the light goes on, finer and finer ----
    const tp = [], tt = [], Rt = rng(900 + v), dir = new THREE.Vector3(), d2 = new THREE.Vector3(), ax = new THREE.Vector3();
    // no twig grows out over the river at the heights where the ray and its tail fly, on any tree that wears it
    const over = (e) => mine.some((t) => e.y * t.h + t.y0 < 13.5 && Math.abs(t.x + Math.cos(t.rot) * e.x * t.w + Math.sin(t.rot) * e.z * t.w) < 7.95);
    const grow = (p, d, n, seg, depth, t0) => { let q = p.clone(); const dd = d.clone(); for (let i = 0; i < n; i++) { ax.set(Rt() - 0.5, (Rt() - 0.5) * 0.3, Rt() - 0.5).normalize(); dd.applyAxisAngle(ax, (Rt() - 0.5) * 0.7); dd.y += 0.1; dd.normalize(); const e = q.clone().addScaledVector(d2.set(dd.x * 1.9, dd.y, dd.z * 1.9), seg); if (over(e)) break; const t1 = t0 + (1 - t0) * (i + 1) / n * (depth === 0 ? 1 : 0.6);
        tp.push(q.x, q.y, q.z, e.x, e.y, e.z); tt.push(t0 + (t1 - t0) * (i / n), t0 + (t1 - t0) * ((i + 1) / n)); q = e; if (depth > 0 && i >= 1 && Rt() < 0.40) { ax.set(Rt() - 0.5, 0, Rt() - 0.5).normalize(); grow(q, dd.clone().applyAxisAngle(ax, (Rt() < 0.5 ? -1 : 1) * (0.5 + 0.5 * Rt())), n - 1, seg * 0.8, depth - 1, t0 + (t1 - t0) * ((i + 1) / n)); } } };
    for (const t of data.tips) { dir.set(t[3], t[4] * 0.6 + 0.5, t[5]).normalize(); grow(new THREE.Vector3(t[0], t[1], t[2]), dir, 6, 0.024, 2, 0); if (Rt() < 0.15) grow(new THREE.Vector3(t[0], t[1], t[2]), dir.clone().applyAxisAngle(ax.set(0, 1, 0), 2 + Rt() * 2), 5, 0.022, 2, 0); }
    const tg = new THREE.InstancedBufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(tp, 3)); tg.setAttribute('aT', new THREE.Float32BufferAttribute(tt, 1)); tg.setAttribute('aI', aI); tg.setAttribute('aJ', aJ); tg.instanceCount = mine.length;
    const tl = new THREE.LineSegments(tg, twigMat()); tl.frustumCulled = false; group.add(tl); twigs.push(tl); all.on.push(tg);
    // how far each tree reaches: the ball round it, for telling whether it can be seen
    { let r = 0, top = 0; for (const p of [near.pos, tp]) for (let i = 0; i < p.length; i += 3) { r = Math.max(r, Math.hypot(p[i], p[i + 2])); top = Math.max(top, p[i + 1]); } for (const t of mine) { t.cy = t.y0 + t.h * top / 2; t.reach = Math.hypot(r * t.w, t.h * top / 2) + 0.5; } }
  }
  onProgress?.(0.9);

  // ---- the hanging threads: each from the end of a bough that reaches out over the river, with nothing under it ----
  const world = (t, x, y, z, out) => { const c = Math.cos(t.rot), s = Math.sin(t.rot), qx = x * t.w, qz = z * t.w; return out.set(t.x + c * qx + s * qz, y * t.h + t.y0, t.z0 - s * qx + c * qz); };
  const P = new THREE.Vector3(), Q = new THREE.Vector3(), strands = [], Rs = rng(31337), front = trees.filter((t) => t.row < 2);
  // how near a thread hung at (X, Z0) from Ytop down to Ybot comes to any wood, its own sway allowed for. Its own bough is let off for the first 30 cm
  const clearOf = (X, Z0, Ytop, Ybot, amp) => { let best = 9; for (const t of front) { let dz = Math.abs(t.z0 - Z0); dz = Math.min(dz, L - dz); if (dz > 7 || Math.abs(t.x - X) > 7) continue; const f = unit[t.v], c = Math.cos(t.rot), s = Math.sin(t.rot), n = f.pos.length / 3;
      for (let i = 0; i < n; i++) { const y = f.pos[i * 3 + 1] * t.h + t.y0; if (y > Ytop - 0.3 || y < Ybot - 0.2) continue; const qx = f.pos[i * 3] * t.w, qz = f.pos[i * 3 + 2] * t.w, wx = t.x + c * qx + s * qz - X; if (Math.abs(wx) > 1) continue; let wz = t.z0 - s * qx + c * qz - Z0; wz -= Math.round(wz / L) * L; const tt = (Ytop - y) / (Ytop - Ybot), d = Math.hypot(wx, wz) - amp * tt * tt; if (d < best) best = d; } } return best; };
  for (const t of front) { const tips = TREES[names[t.v]].tips.map((k) => world(t, k[0], k[1], k[2], new THREE.Vector3())).filter((p) => Math.abs(p.x) > 7.4 && Math.abs(p.x) < BANK + 4.5 && p.y > 6).sort((p, q) => Math.abs(p.x) - Math.abs(q.x)); let got = 0; const want = t.row ? (Rs() < 0.5 ? 1 : 0) : (Rs() < 0.6 ? 2 : 1);
    for (const p of tips) { if (got >= want) break; if (strands.some((s) => Math.hypot(s.x - p.x, s.z0 - p.z) < 1.2)) continue; const over = Math.abs(p.x) < BANK - 0.6, tipY = !over ? 0.75 + Rs() * 2.2 : Rs() < 0.3 ? 0.07 + Rs() * 0.1 : 0.3 + Rs() * Rs() * 2.6, len = p.y - tipY, amp = 0.12 + 0.2 * Rs(); if (clearOf(p.x, p.z, p.y, tipY, amp) < 0.1) continue;
      strands.push({ x: p.x, z0: p.z, top: p.y, len, ph: Rs() * 6.283, amp, om: Math.sqrt(9.81 / len) * (0.9 + 0.2 * Rs()), seed: Rs(), next: 3 + Rs() * 14 }); got++; } }
  // one thread: a narrow band that always faces you and is never thinner than a hair on the screen
  const SEG = 14, sp = [], si = []; for (let i = 0; i <= SEG; i++) { sp.push(i / SEG, -1, 0, i / SEG, 1, 0); if (i) { const q = i * 2; si.push(q - 2, q - 1, q, q - 1, q + 1, q); } }
  const sg = new THREE.InstancedBufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); sg.setIndex(si); const aP = new Float32Array(strands.length * 4), aQ = new Float32Array(strands.length * 4); strands.forEach((s, i) => { aP.set([s.x, s.z0, s.top, s.len], i * 4); aQ.set([s.ph, s.amp, s.seed, s.om], i * 4); });
  sg.setAttribute('aP', new THREE.InstancedBufferAttribute(aP, 4)); sg.setAttribute('aQ', new THREE.InstancedBufferAttribute(aQ, 4)); sg.instanceCount = strands.length;
  const SW = /* glsl */`attribute vec4 aP, aQ; vec3 strand(float t, out float zv) { zv = zview(aP.y); float a = aQ.y * t * t, w = uT * aQ.w + aQ.x; return bend(vec3(aP.x + a * sin(w), aP.z - t * aP.w + a * a * 0.04, zv + a * 0.6 * sin(w * 0.83 + 1.7))); }`;
  const thread = new THREE.Mesh(sg, new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide,
    vertexShader: GLSL + MIST + SW + /* glsl */`varying float vT; varying vec3 vW; varying float vL; varying vec4 vM; void main() { float zv; vec3 c = strand(position.x, zv); float d = length(cameraPosition - c); vec3 sd = normalize(cross(vec3(0.0, 1.0, 0.0), cameraPosition - c));
      c += sd * position.y * max(0.006, 0.7 * d / uPx); vT = position.x; vL = aP.w; vW = c; vM = mist(c); gl_Position = projectionMatrix * viewMatrix * vec4(c, 1.0); }`,
    fragmentShader: GLSL + SEEN + /* glsl */`varying float vT; varying vec3 vW; varying float vL; varying vec4 vM; void main() { float s = vT * vL, bead = smoothstep(0.75, 1.0, sin(s * 5.2 + sin(s * 1.3) * 2.0)); vec3 c = vec3(1.0, 0.62, 0.17) * (0.75 + 1.7 * bead + 3.0 * smoothstep(0.93, 1.0, vT)) * smoothstep(0.0, 0.3, vT); gl_FragColor = vec4(seen(c, vW, 1.0, vM), 1.0); }` }));
  thread.frustumCulled = false; group.add(thread);
  // the drop of light at each thread's end
  const bg = new THREE.InstancedBufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); bg.setIndex([0, 1, 2, 0, 2, 3]); bg.setAttribute('aP', sg.attributes.aP); bg.setAttribute('aQ', sg.attributes.aQ); bg.instanceCount = strands.length;
  const beads = new THREE.Mesh(bg, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: GLSL + SW + /* glsl */`varying vec2 vQ; varying float vF, vK; void main() { float zv; vec3 c = strand(1.0, zv); c.y -= 0.02; float d = length(cameraPosition - c), r = max(0.13, 3.0 * d / uPx); vec4 mv = viewMatrix * vec4(c, 1.0); mv.xy += position.xy * r; vQ = position.xy; vF = 1.0 - haze(c);
      vK = (0.75 + 0.25 * sin(uT * 1.7 + aQ.z * 30.0)) * min(1.0, 0.13 / r * 1.6 + 0.25); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */`varying vec2 vQ; varying float vF, vK; void main() { float r = length(vQ), g = exp(-r * r * 9.0) * 2.6 + exp(-r * 3.2) * 0.35; g *= smoothstep(1.0, 0.6, r); gl_FragColor = vec4(vec3(1.0, 0.74, 0.30) * g * vF * vK, 1.0); }` }));
  beads.frustumCulled = false; beads.renderOrder = 30; group.add(beads);
  // drops that let go of a thread and fall to the water
  const ND = 10, dpos = new Float32Array(ND * 3).fill(-999), dgeo = new THREE.BufferGeometry(); dgeo.setAttribute('position', new THREE.BufferAttribute(dpos, 3)); const fall = Array.from({ length: ND }, () => ({ on: false }));
  const dropsM = new THREE.Points(dgeo, new THREE.PointsMaterial({ map: glowTex(), color: new THREE.Color(2.4, 1.7, 0.7), size: 0.2, sizeAttenuation: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); dropsM.frustumCulled = false; dropsM.renderOrder = 31; group.add(dropsM);
  // a thread's end: on the straight river (tipS), and where it is drawn
  const tipS = (s, out) => { const a = s.amp, w = U.uT.value * s.om + s.ph; return out.set(s.x + a * Math.sin(w), s.top - s.len + a * a * 0.04 - 0.02, zview(s.z0) + a * 0.6 * Math.sin(w * 0.83 + 1.7)); }, tipAt = (s, out) => bend(tipS(s, out));

  const V = new THREE.Frustum(), M4 = new THREE.Matrix4(), ball = new THREE.Sphere();
  const api = { group, trees, sets, strands, bark, veins, twigs, thread, beads, tipAt, tipS, world, onDrip: null, unit, names,
    // which meshes show: the picture itself (near trees in full, the rest light), or the picture in the water (all light). And which
    // trees can be seen in it, how finely each is to be drawn: made anew for each of the two
    pass(water, camera, eye) { for (const m of bark) m.visible = water ? m.userData.kind === 2 : m.userData.kind !== 2; const cz = camera.position.z; V.setFromProjectionMatrix(M4.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse));
      const put = (s, t) => { s.I.array.set([t.x, t.z0, t.h, t.rot], s.n * 4); s.J.array.set([t.w, t.side, t.b, t.y0], s.n * 4); s.n++; };
      for (const s of sets) { s.all.n = s.full.n = s.light.n = 0; for (const t of s.mine) { const zv = zview(t.z0); bend(ball.center.set(t.x, t.cy, zv)); ball.radius = t.reach; if (!V.intersectsSphere(ball)) continue; put(s.all, t); if (!water) put(Math.abs(zv - cz) <= U.uLod.value ? s.full : s.light, t); }
        for (const q of water ? [s.all] : [s.all, s.full, s.light]) { q.I.needsUpdate = q.J.needsUpdate = true; for (const g of q.on) g.instanceCount = q.n; } } },
    update(dt) { let live = false;
      for (const s of strands) { s.next -= dt; if (s.next > 0) continue; s.next = 12 + Math.random() * 24; tipS(s, P); if (Math.abs(P.z + 8) > 24) continue; const f = fall.find((q) => !q.on); if (!f) continue; f.on = true; f.x = P.x; f.y = P.y - 0.05; f.z0 = s.z0 + (P.z - zview(s.z0)); f.v = 0; }
      for (let i = 0; i < ND; i++) { const f = fall[i]; if (!f.on) { dpos[i * 3 + 1] = -999; continue; } live = true; f.v += 5.5 * dt; f.y -= f.v * dt; bend(Q.set(f.x, f.y, zview(f.z0))); if (f.y <= 0.01) { f.on = false; dpos[i * 3 + 1] = -999; api.onDrip?.(Q.x, Q.z); continue; } dpos.set([Q.x, Q.y, Q.z], i * 3); }
      if (live || api.was) dgeo.attributes.position.needsUpdate = true; api.was = live; } };
  return api;
}

function barkMat(src) { const m = new THREE.MeshStandardMaterial({ map: src.map, normalMap: src.normalMap, roughness: 0.92, metalness: 0, color: new THREE.Color(0.05, 0.05, 0.08) }); if (m.normalMap) m.normalScale.set(1.2, 1.2);
  m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + GLSL + MIST + INST + 'attribute float aGlow; varying float vGlow; varying vec3 vTint, vWp; varying vec4 vM;')
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normal / vec3(aJ.x, aI.z, aJ.x); objectNormal.xz = rot2(aI.w + turnAt(zview(aI.y))) * objectNormal.xz; objectNormal = normalize(objectNormal);')
      .replace('#include <begin_vertex>', `float zv; vec3 transformed = place(position, zv);
        vGlow = aGlow * aJ.z * (1.0 + 2.0 * surge(zv, position.y * aI.z)); vTint = sideTint(aJ.y); vWp = transformed; vM = mist(transformed);`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + GLSL + SEEN + 'varying float vGlow; varying vec3 vTint, vWp; varying vec4 vM;').replace('#include <fog_fragment>', 'gl_FragColor.rgb = seen(gl_FragColor.rgb, vWp, 0.0, vM);').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vTint * (vGlow * 0.26 + 0.0012) * (0.4 + 0.6 * diffuseColor.rgb * 3.0);'); };
  m.customProgramCacheKey = () => 'bark'; return m; }

function veinMat() { return new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide,
  vertexShader: GLSL + MIST + INST + /* glsl */`attribute vec3 aUV; varying vec4 vM; varying vec3 vUV; varying vec3 vTint; varying vec3 vW; varying float vSeed, vB;
    void main() { float zv; vec3 w = place(position, zv); vUV = aUV; vTint = sideTint(aJ.y); vW = w; vM = mist(w); vSeed = fract(aI.y * 7.131); vB = aJ.z * (1.0 + 2.2 * surge(zv, position.y * aI.z)); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`,
  fragmentShader: GLSL + SEEN + /* glsl */`varying vec4 vM; varying vec3 vUV; varying vec3 vTint; varying vec3 vW; varying float vSeed, vB;
    void main() { float core = clamp(1.0 - abs(vUV.x), 0.0, 1.0), p = fract(vUV.y * 0.085 - uT * 0.11 + vSeed), pulse = smoothstep(0.0, 0.08, p) * smoothstep(0.42, 0.08, p);
      float fat = step(1.5, vUV.z), I = (1.05 + 1.5 * pulse + 0.25 * sin(uT * 0.7 + vSeed * 20.0)) * vB * (vUV.z < 1.0 ? 0.42 : 1.0) * (1.0 + 0.3 * fat);
      vec3 c = vTint * (mix(0.7, 0.5, fat) + mix(2.3, 2.9, fat) * core * core) * I + vec3(1.0) * pow(core, mix(4.0, 3.2, fat)) * mix(0.45, 0.6, fat) * I; gl_FragColor = vec4(seen(c, vW, 1.0, vM), 1.0); }` }); }

function twigMat() { return new THREE.ShaderMaterial({ uniforms: U,
  vertexShader: GLSL + MIST + INST + /* glsl */`attribute float aT; varying vec4 vM; varying vec3 vC; varying vec3 vW;
    void main() { float zv; vec3 w = place(position, zv); vW = w; vM = mist(w); float tw = 0.8 + 0.2 * sin(uT * 0.9 + aI.y + aT * 5.0); vC = (sideTint(aJ.y) * (0.60 - 0.5 * aT) * aJ.z * tw + vec3(0.07) * (1.0 - aT) * aJ.z) * (1.0 + 2.6 * surge(zv, position.y * aI.z)); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`,
  fragmentShader: GLSL + SEEN + 'varying vec4 vM; varying vec3 vC; varying vec3 vW; void main() { gl_FragColor = vec4(seen(vC, vW, 1.0, vM), 1.0); }' }); }
