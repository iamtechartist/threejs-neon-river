// The great ray that keeps the boat company. The body is a sculpted model; its wings are bent here, in the drawing of each
// point: a wave that starts at the body and runs out to the tips. It flies with the boat, weaving slowly from side to side
// above and ahead of it, always heading down the river, and trails a long ribbon of light that lies along the way it came.
// Called, it comes down ahead of the bow, crosses low over the water with one wingtip drawing a line in it, and climbs back.
import * as THREE from 'three';
import { gltf, flat } from './trees.js';
import { U, GLSL, MIST, SEEN, D } from './world.js';

const SPAN = 8.6, HALFSPAN = SPAN / 2, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export async function makeRay({ scene, boat, water }) {
  const f = flat((await gltf().loadAsync('./models/ray.glb')).scene), n = f.pos.length / 3;
  // the model lies head to -x, wings along z. Here: head to -z, wings along x, one unit from tip to tip. Its stiff whip of a
  // tail is drawn in to a short point: the ribbon further down is its tail
  for (let i = 0; i < n; i++) { const x = f.pos[i * 3], y = f.pos[i * 3 + 1], z = f.pos[i * 3 + 2]; let Z = x, Y = y - 0.045; if (Z > 0.14 && Math.abs(z) < 0.06) { Z = 0.14 + (Z - 0.14) * 0.18; Y = 0.02 + (Y - 0.02) * 0.5; } f.pos.set([-z, Y, Z], i * 3); const a = f.nor[i * 3], b = f.nor[i * 3 + 1], c = f.nor[i * 3 + 2]; f.nor.set([-c, b, a], i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(f.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(f.nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(f.uv, 2)); if (f.index) g.setIndex(f.index);
  const uni = { uPh: { value: 0 }, uAmp: { value: 0.5 } }, src = f.mat;
  const BEND = /* glsl */`uniform float uPh, uAmp; varying float vS; varying vec3 vP, vWp;
      // the wing turns about the body's long axis, more the further out, and the turn runs outward and tailward as a wave
      float wingA(vec3 p) { float s = clamp((abs(p.x) - 0.045) / 0.455, 0.0, 1.0); return uAmp * (0.16 + 0.84 * s) * s * sin(uPh - 2.1 * s - 1.6 * (p.z + 0.1)) + 0.10 * s * s; }
      vec3 bend(vec3 p) { float sg = sign(p.x), r = max(abs(p.x) - 0.045, 0.0), a = wingA(p), c = cos(a), s = sin(a); vec3 q = p; q.x = sg * (0.045 * min(abs(p.x) / 0.045, 1.0) + r * c - p.y * s * step(0.0001, r)); q.y = p.y * mix(1.0, c, step(0.0001, r)) + r * s;
        float tl = smoothstep(0.12, 0.47, p.z) * (1.0 - smoothstep(0.03, 0.09, abs(p.x))); q.y += 0.030 * tl * sin(uPh * 1.0 - 7.0 * p.z); q.x += 0.012 * tl * sin(uPh * 0.5 - 5.0 * p.z); q.y += 0.006 * sin(uPh - 1.2) * (1.0 - smoothstep(0.0, 0.2, abs(p.x))); return q; }`;
  const mat = new THREE.MeshStandardMaterial({ map: src.map, normalMap: src.normalMap, roughness: 0.6, metalness: 0, side: THREE.DoubleSide, transparent: true, depthWrite: false, forceSinglePass: true });
  mat.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U, uni);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + BEND)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(normal); { float a = wingA(position) * sign(position.x), c = cos(a), s = sin(a); objectNormal.xy = vec2(objectNormal.x * c - objectNormal.y * s, objectNormal.x * s + objectNormal.y * c); }')
      .replace('#include <begin_vertex>', 'vec3 transformed = bend(position); vS = clamp(abs(position.x) / 0.5, 0.0, 1.0); vP = position; vWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + GLSL + MIST + SEEN + 'varying float vS; varying vec3 vP, vWp; float h31(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }')
      .replace('#include <fog_fragment>', 'gl_FragColor.rgb = seen(gl_FragColor.rgb, vWp, 0.6, mist(vWp));')
      .replace('#include <emissivemap_fragment>', /* glsl */`#include <emissivemap_fragment>
        { vec3 b = diffuseColor.rgb; float net = smoothstep(0.13, 0.55, b.r), gold = smoothstep(0.42, 0.95, b.r) * smoothstep(0.03, 0.30, b.g), p = fract(vS * 1.4 - uT * 0.23), pulse = smoothstep(0.0, 0.12, p) * smoothstep(0.5, 0.12, p);
          float face = clamp(abs(dot(normalize(vNormal), normalize(vViewPosition))), 0.0, 1.0), rim = pow(1.0 - face, 3.0), core = exp(-abs(vP.x) * 17.0) * smoothstep(-0.40, -0.16, vP.z) * smoothstep(0.30, 0.10, vP.z);
          // sparks: a few points on the wings that come and go
          vec3 id = floor(vP * vec3(74.0, 30.0, 74.0)), fr = fract(vP * vec3(74.0, 30.0, 74.0)) - 0.5; float hs = h31(id), spark = step(0.955, hs) * smoothstep(0.30, 0.05, length(fr.xz)) * smoothstep(0.35, 1.0, sin(uT * (0.8 + hs * 1.7) + hs * 900.0)) * smoothstep(0.12, 0.45, vS);
          float root = smoothstep(0.05, 0.13, vP.z) * smoothstep(0.085, 0.045, abs(vP.x)); net *= 1.0 - gold; vec3 wing = mix(vec3(0.050, 0.012, 0.250), vec3(0.018, 0.040, 0.300), smoothstep(-0.02, -0.22, vP.z) * smoothstep(0.15, 0.6, vS)) * (0.40 + 1.7 * b.b);
          float iris = smoothstep(1.7, 3.0, b.g / (b.b + 0.008)) * (1.0 - gold) * smoothstep(0.02, 0.08, b.g) * smoothstep(-0.12, -0.2, vP.z); wing *= 1.0 - 0.9 * gold; rim *= 1.0 - 0.9 * gold; net *= 1.0 - iris;
          totalEmissiveRadiance = wing + iris * vec3(1.5, 0.80, 0.10) + net * mix(vec3(0.50, 0.085, 0.62), vec3(1.25, 0.40, 0.07), exp(-abs(vP.x) * 7.5) * 0.92) * (0.7 + 0.9 * pulse) + gold * vec3(1.55, 0.50, 0.045) * (0.80 + 1.0 * pulse) + core * vec3(1.10, 0.36, 0.06) * (0.30 + 1.2 * net) + root * vec3(1.05, 0.38, 0.12) + rim * vec3(0.26, 0.12, 0.80) + spark * vec3(2.6, 1.5, 0.7);
          diffuseColor.a = clamp(0.50 + 0.40 * net + 0.5 * gold + 0.45 * core + 0.35 * rim + spark, 0.0, 1.0); diffuseColor.a = mix(0.96, diffuseColor.a, smoothstep(0.03, 0.14, vS)); diffuseColor.rgb *= 0.16; }`); };
  // the same bend, worked here for some two hundred of its points: where its lowest point is, so that near the water only a wingtip touches
  const pick = []; { const st = Math.max(1, Math.floor(n / 6000)); for (let i = 0; i < n; i += st) pick.push([f.pos[i * 3], f.pos[i * 3 + 1], f.pos[i * 3 + 2]]); let zmin = 0, zmax = 0; for (let i = 0; i < n; i++) { zmin = Math.min(zmin, f.pos[i * 3 + 2]); zmax = Math.max(zmax, f.pos[i * 3 + 2]); } pick.push([0.5, 0, 0.02], [-0.5, 0, 0.02], [0, -0.03, zmin], [0, -0.03, zmax]); }
  const low3 = new THREE.Vector3(), lowAt = new THREE.Vector3();
  function lowest() { let m = 1e9; const ph = uni.uPh.value, am = uni.uAmp.value; for (const p of pick) { const ax = Math.abs(p[0]), s = clamp((ax - 0.045) / 0.455, 0, 1), a = am * (0.16 + 0.84 * s) * s * Math.sin(ph - 2.1 * s - 1.6 * (p[2] + 0.1)) + 0.10 * s * s, r = Math.max(ax - 0.045, 0), on = r > 0.0001 ? 1 : 0, tl = sm(0.12, 0.47, p[2]) * (1 - sm(0.03, 0.09, ax));
      low3.set(Math.sign(p[0]) * (0.045 * Math.min(ax / 0.045, 1) + r * Math.cos(a) - p[1] * Math.sin(a) * on), p[1] * (on ? Math.cos(a) : 1) + r * Math.sin(a) + 0.030 * tl * Math.sin(ph - 7 * p[2]) + 0.006 * Math.sin(ph - 1.2) * (1 - sm(0, 0.2, ax)), p[2]).applyMatrix4(group.matrixWorld); if (low3.y < m) { m = low3.y; lowAt.copy(low3); } } return m; }
  const body = new THREE.Mesh(g, mat); body.frustumCulled = false; body.renderOrder = 27;
  // only its nearest skin is drawn: the first of these two marks how near that is, and the second lights it
  const skin = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide, transparent: true, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 })); skin.material.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, uni); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + BEND).replace('#include <begin_vertex>', 'vec3 transformed = bend(position); vS = 0.0; vP = position; vWp = position;'); }; skin.frustumCulled = false; skin.renderOrder = 26;
  const group = new THREE.Group(); group.scale.setScalar(SPAN); group.add(skin, body); scene.add(group);
  const light = new THREE.PointLight(new THREE.Color(0.62, 0.34, 1.0), 16, 30, 1.5); scene.add(light);

  // ---- where it flies (boat's frame) ----
  // it wheels slowly over the water ahead of the bow, always turning to its right, its back to the middle of the turn
  const cruise = (t, out) => { const a = t * 2 * Math.PI / 28; return out.set(-0.6 + 2.3 * Math.sin(a), 6.6 + 1.1 * Math.cos(a), -11.5 - 3.3 * Math.cos(a)); };      // a long oval, so its tail lies in one open curve and never closes into a hoop
  // the way down: through these points, then back on to the cruise. The river bends to the left, so far ahead its middle lies to
  // the left of the boat's line (2.2 m at 17.5 m ahead): the far turn is set over to that side
  const DIVE = 14.5, REJOIN = 7, pts = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(-2.5, 5.4, -17.4), new THREE.Vector3(-0.9, 4.3, -19.4), new THREE.Vector3(0.6, 3.0, -17.8), new THREE.Vector3(0.6, 1.9, -16.0), new THREE.Vector3(0.1, 1.5, -12.9), new THREE.Vector3(-1.3, 1.9, -11.7), new THREE.Vector3(-2.1, 3.3, -13.0), new THREE.Vector3(-1.9, 5.0, -15.4), new THREE.Vector3(-0.5, 6.3, -17.2), cruise(REJOIN - 2.8, new THREE.Vector3()), cruise(REJOIN, new THREE.Vector3())], curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  const pos = new THREE.Vector3(), prev = new THREE.Vector3(), vel = new THREE.Vector3(0, 0, -1), tip = new THREE.Vector3(), tmp = new THREE.Vector3(), tail = new THREE.Vector3(), e = new THREE.Euler(0, 0, 0, 'YXZ');
  let want = false, pace = 1, t = 15.5, dive = -1, yaw = 0, roll = 0, pitch = 0, ph = 0, amp = 0.5, first = true, hush = 0, tipOff = -1.2;

  // ---- the tail: one long, wide ribbon of light from the end of the body. It leaves the body along the body's own line, then lies
  // along the way the body came, sinking slowly: one falling curve, with no joint in it ----
  const NR = 60, STEP = 0.165, SAG = 0.25, trail = [], hist = [], walk = new THREE.Vector3(), soft = new THREE.Vector3(), rc = new Float32Array(NR * 3), rw = new Float32Array(NR); const rg = new THREE.BufferGeometry(), rp = new Float32Array(NR * 2 * 3), ru = new Float32Array(NR * 2 * 2), ri = []; for (let i = 0; i < NR; i++) { ru.set([i / (NR - 1), -1, i / (NR - 1), 1], i * 4); if (i) { const q = i * 2; ri.push(q - 2, q - 1, q, q - 1, q + 1, q); } }
  rg.setAttribute('position', new THREE.BufferAttribute(rp, 3)); rg.setAttribute('aU', new THREE.BufferAttribute(ru, 2)); rg.setIndex(ri);
  const ribbon = new THREE.Mesh(rg, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute vec2 aU; varying vec2 vU; void main() { vU = aU; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: GLSL + /* glsl */`varying vec2 vU;
      void main() { float k = clamp(vU.x, 0.0, 1.0), v = vU.y, av = clamp(abs(v), 0.0, 1.0);
        // gold where it leaves the body, then rose, violet, and blue at its end
        vec3 c = mix(vec3(1.0, 0.55, 0.22), vec3(1.0, 0.26, 0.74), smoothstep(0.0, 0.12, k)); c = mix(c, vec3(0.66, 0.24, 1.0), smoothstep(0.10, 0.45, k)); c = mix(c, vec3(0.36, 0.32, 1.0), smoothstep(0.70, 1.0, k));
        vec4 n1 = texture2D(tNoise, vec2(k * 1.6 - uT * 0.03, v * 0.10 + 0.3)), n2 = texture2D(tNoise, vec2(k * 4.0 - uT * 0.05, v * 0.28 + 0.7));
        // silk, not a sheet: light gathers along its two edges and in a few soft folds that drift across it as they run its length
        float fold = 0.5 + 0.5 * cos(v * 6.2 + (n1.x - 0.5) * 7.0 + k * 9.0 - uT * 0.5), edge = pow(av, 2.6) * (1.0 - smoothstep(0.82, 1.0, av)), veil = 1.0 - pow(av, 4.0);
        float gone = smoothstep(0.74, 1.0, k), mask = smoothstep(gone - 0.30, gone + 0.12, n2.y * 0.8 + 0.2), fade = pow(max(1.0 - k, 0.0), 0.45) * mask * smoothstep(0.0, 0.055, k);      // towards its end it thins to wisps
        float a = (veil * (0.11 + 0.42 * fold * fold * fold) + edge * 1.0) * fade;
        c = max(mix(vec3(dot(c, vec3(0.3, 0.5, 0.2))), c, 1.25), 0.0); gl_FragColor = vec4(c * a * 1.35 + vec3(1.0, 0.62, 0.55) * edge * edge * fade * 0.5, 1.0); }` }));
  ribbon.frustumCulled = false; ribbon.renderOrder = 28; scene.add(ribbon);
  const side = new THREE.Vector3(), tan = new THREE.Vector3(), cam = new THREE.Vector3(), back = new THREE.Vector3(), lat = new THREE.Vector3(); let clock = 0;
  const halfW = (k) => (0.05 + 0.41 * sm(0, 0.24, k)) * (1 - 0.88 * sm(0.66, 1, k));
  // drawn facing the eye. A slow wave runs down it, and it narrows and widens as a ribbon does that turns over as it goes
  function drawRibbon(camera) { cam.setFromMatrixPosition(camera.matrixWorld); const T = U.uT.value;
    for (let i = 0; i < NR; i++) { const p = trail[i], k = i / (NR - 1), g = sm(0.04, 0.4, k); tan.subVectors(trail[Math.min(i + 1, NR - 1)], trail[Math.max(i - 1, 0)]); if (tan.lengthSq() < 1e-8) tan.copy(back); tan.normalize(); lat.set(tan.z, 0, -tan.x);
      const wl = 0.45 * g * Math.sin(k * 5.0 - T * 0.7 + 1.7), w = halfW(k) * (1 - 0.34 * g * (0.5 - 0.5 * Math.cos(k * 9.0 - T * 0.55))), x = p.x + lat.x * wl, z = p.z + lat.z * wl, y = Math.max(p.y + 0.20 * g * Math.sin(k * 8.5 - T * 1.1), w + 0.12);
      side.set(cam.x - x, cam.y - y, cam.z - z).cross(tan).normalize(); rc.set([x, y, z], i * 3); rw[i] = w; rp.set([x + side.x * w, y + side.y * w, z + side.z * w, x - side.x * w, y - side.y * w, z - side.z * w], i * 6); } rg.attributes.position.needsUpdate = true; }

  // ---- dust of light shed by the tail: motes that leave the ribbon, sink slowly and go out; one that reaches the river leaves a small ring.
  // None lives inside the ray's own body, and none comes down among the moths ----
  const NM = 150, mp = new Float32Array(NM * 3).fill(-999), mq = new Float32Array(NM * 2), motes = Array.from({ length: NM }, (_, i) => ({ on: false, life: 0, max: 1, vy: 0, seed: (i * 0.618034) % 1 })), mg = new THREE.BufferGeometry(); let owe = 0;
  mg.setAttribute('position', new THREE.BufferAttribute(mp, 3)); mg.setAttribute('aQ', new THREE.BufferAttribute(mq, 2));
  const dust = new THREE.Points(mg, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: GLSL + /* glsl */`attribute vec2 aQ; varying vec3 vC; void main() { vec4 mv = viewMatrix * vec4(position, 1.0); float d = max(-mv.z, 0.1), tw = 0.6 + 0.4 * sin(uT * (3.0 + 4.0 * aQ.y) + aQ.y * 50.0);
        gl_PointSize = clamp((0.07 + 0.06 * aQ.y) * uPx / d, 1.0, 16.0); vC = mix(vec3(1.0, 0.72, 0.30), vec3(1.0, 0.45, 0.85), aQ.y) * aQ.x * tw * 1.3; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: 'varying vec3 vC; void main() { vec2 q = gl_PointCoord - 0.5; float r = dot(q, q) * 4.0; gl_FragColor = vec4(vC * (exp(-r * 5.0) + 1.5 * exp(-r * 40.0)), 1.0); }' }));
  dust.frustumCulled = false; dust.renderOrder = 29; scene.add(dust); const dinv = new THREE.Matrix4(), dl = new THREE.Vector3();
  function shed(dt) { const T = U.uT.value; owe += dt * (dive >= 0 ? 26 : 15); dinv.copy(group.matrixWorld).invert();
    while (owe >= 1) { owe -= 1; const m = motes.find((q) => !q.on); if (!m) break; const j = 14 + Math.floor(Math.random() * (NR - 16)), w = rw[j]; m.on = true; m.life = 0; m.max = 2.8 + Math.random() * 2.0; m.vy = -(0.22 + 0.25 * Math.random()); m.x = rc[j * 3] + (Math.random() - 0.5) * 1.6 * w; m.y = rc[j * 3 + 1] + (Math.random() - 0.5) * 1.2 * w; m.z = rc[j * 3 + 2] + (Math.random() - 0.5) * 1.6 * w; }
    for (let i = 0; i < NM; i++) { const m = motes[i]; if (!m.on) continue; m.life += dt; m.y += m.vy * dt; m.x += Math.sin(T * 1.3 + m.seed * 30) * 0.07 * dt; m.z += Math.cos(T * 1.1 + m.seed * 47) * 0.07 * dt;
      let f = sm(0, 0.35, m.life) * (1 - sm(m.max - 1.2, m.max, m.life)); if (m.z > -7.6) f *= sm(2.95, 3.4, m.y); dl.set(m.x, m.y, m.z).applyMatrix4(dinv); const inRay = Math.abs(dl.x) < 0.56 && dl.z > -0.56 && dl.z < 0.26 && Math.abs(dl.y) < 0.22;
      if (m.life >= m.max || inRay || (m.life > 0.4 && f <= 0)) { m.on = false; mp[i * 3 + 1] = -999; continue; } if (m.y < 0.03) { m.on = false; mp[i * 3 + 1] = -999; api.onDust?.(m.x, m.z); continue; }
      mp.set([m.x, m.y, m.z], i * 3); mq.set([f, m.seed], i * 2); } mg.attributes.position.needsUpdate = true; mg.attributes.aQ.needsUpdate = true; }

  const api = { group, body, ribbon, dust, motes, light, pos, vel, SPAN, uni, trail, rc, rw, NR, cruise, curve, DIVE, tips: [new THREE.Vector3(), new THREE.Vector3()], onSkim: null, onCall: null, onDust: null, get busy() { return dive >= 0 || want; }, get roll() { return roll; }, get yaw() { return yaw; },
    // come down to the water. Returns false if it is already on its way. It leaves its round along the round's own line, and comes
    // back on to it the same way, always at the same place on the far side. Asked anywhere but on its way out along the left side, it first
    // goes round to there at three and a half times its pace, so the way down never doubles back on its own tail
    call(force) { if (dive >= 0 || want) return false; if (hush > 0 && !force) return false; want = true; api.onCall?.(); return true; },
    // where it is at a moment of the dive (checks)
    diveAt(u, out) { return curve.getPoint(u, out); },
    update(dt, camera) { const ph28 = ((t % 28) + 28) % 28, ok = ph28 > 16.1 && ph28 < 24.5; pace += ((want && !ok ? 3.5 : 1) - pace) * (1 - Math.exp(-dt * 2.5)); t += dt * (dive >= 0 ? 1 : pace); hush = Math.max(0, hush - dt); prev.copy(pos);
      if (want && ok && dive < 0) { want = false; cruise(t, pts[0]); cruise(t + 3.0, pts[1]); curve.updateArcLengths(); dive = 0; }
      if (dive >= 0) { dive += dt / DIVE; if (dive >= 1) { dive = -1; hush = 4; t = REJOIN; cruise(t, pos); } else { const u = dive, w = u * u * (3 - 2 * u) * 0.55 + u * 0.45; curve.getPoint(w, pos); } } else cruise(t, pos);
      if (first) prev.copy(pos);
      if (dt > 0) { tmp.subVectors(pos, prev).divideScalar(dt); vel.lerp(tmp, first ? 1 : 1 - Math.exp(-dt * 5)); } first = false;
      const sp = Math.hypot(vel.x, vel.z), wantYaw = Math.atan2(-vel.x, -vel.z), dy = ((wantYaw - yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI, rate = dt > 0 ? dy * 2.2 : 0; yaw += rate * dt;
      const low = dive >= 0 ? sm(0.30, 0.42, dive) * (1 - sm(0.60, 0.72, dive)) : 0;                      // 1 while it skims
      // while it skims it is held at the height that puts its lower wingtip just into the water
      if (low > 0) pos.y += (-0.03 - tipOff - pos.y) * low; const skimming = low;
      // nose and tail are long: near the water it may tip only as far as keeps both out of it
      const wantRoll = clamp(rate * 5.5, -0.85, 0.85) * (1 - low) + low * 0.42, pLo = -Math.asin(clamp((pos.y - 0.7) / (0.5 * SPAN), 0, 0.6)), pHi = Math.asin(clamp((pos.y - 0.95) / (0.5 * SPAN), 0, 0.6)), wantPitch = clamp(Math.atan2(vel.y, Math.max(sp, 0.3)), -0.6, 0.6) * 0.8 * (1 - low) + 0.05 * low;
      roll += (wantRoll - roll) * (1 - Math.exp(-dt * 2.4)); pitch += (wantPitch - pitch) * (1 - Math.exp(-dt * 3)); pitch = clamp(pitch, Math.max(pLo, low > 0.5 ? 0.02 : -1), pHi);
      // wings: slow beats, held nearly still on the way down and while it skims
      const wantAmp = dive >= 0 ? 0.42 - 0.36 * sm(0.05, 0.3, dive) * (1 - sm(0.66, 0.8, dive)) : 0.30 + 0.06 * Math.sin(t * 0.21); amp += (wantAmp - amp) * (1 - Math.exp(-dt * 2)); ph += dt * (1.75 + 0.5 * amp); uni.uPh.value = ph; uni.uAmp.value = amp;
      group.position.copy(pos); e.set(pitch, yaw, roll); group.quaternion.setFromEuler(e); group.updateMatrixWorld(true); light.position.copy(pos).y -= 1.6;
      // wingtips (as the wave leaves them) and the tail's end
      for (let k = 0; k < 2; k++) { const sg = k ? 1 : -1, a = amp * Math.sin(ph - 2.1 - 1.6 * 0.1) + 0.10, r = 0.455; api.tips[k].set(sg * (0.045 + r * Math.cos(a)), r * Math.sin(a), 0.02).applyMatrix4(group.matrixWorld); }
      // set it right at once: skimming, its lowest point is just in the water; coming down and climbing away, nothing of it is
      if (dive >= 0) { const lo = lowest(), fix = (-0.03 - lo) * skimming + (1 - skimming) * Math.max(0, 0.15 - lo); pos.y += fix; group.position.y += fix; group.updateMatrixWorld(true); api.tips[0].y += fix; api.tips[1].y += fix; light.position.y += fix; lowAt.y += fix; tipOff = lowAt.y - pos.y; }
      back.set(0, 0, 1).transformDirection(group.matrixWorld); tail.set(0, 0.018, 0.15).applyMatrix4(group.matrixWorld);
      // the ribbon lies along the way the ray itself came (the body's middle, which never swings as its tail end does), and sinks with age;
      // its first metres ease from the body's own line on to that way, so it leaves the body without a joint
      if (!trail.length) { for (let i = 0; i < NR; i++) trail.push(tail.clone().addScaledVector(back, i * STEP)); for (let i = 0; i < 260; i++) hist.push({ p: pos.clone().addScaledVector(back, i * 0.06), t: -i * 0.06 / 0.7 }); soft.copy(pos); }
      if (dt > 0) { clock += dt; soft.lerp(pos, 1 - Math.exp(-dt * 3)); if (hist[0].p.distanceToSquared(soft) > 0.0036) { const h = hist.pop(); h.p.copy(soft); h.t = clock; hist.unshift(h); }
        walk.copy(soft); let idx = 0, wt = clock, t0 = clock;
        for (let i = 0; i < NR; i++) { let need = i ? STEP : 0.15 * SPAN; while (idx < hist.length) { const h = hist[idx], d = walk.distanceTo(h.p); if (d >= need) { const f = need / d; walk.lerp(h.p, f); wt += (h.t - wt) * f; break; } need -= d; walk.copy(h.p); wt = h.t; idx++; } if (!i) t0 = wt;
          const p = trail[i], sl = i * STEP, k = i / (NR - 1), fl = halfW(k) + 0.14; p.copy(walk); p.y -= SAG * (t0 - wt); if (sl < 3.6) { tmp.copy(tail).addScaledVector(back, sl); p.lerp(tmp, 1 - sm(0, 3.6, sl)); }
          if (p.y < fl + 0.4) p.y = fl + 0.4 * Math.exp((p.y - fl - 0.4) / 0.4); } }
      drawRibbon(camera); if (dt > 0) shed(dt);
      // a wingtip in the water draws a line of rings
      if (dive >= 0 && lowAt.y < 0.02 && dt > 0) api.onSkim?.(lowAt.x, lowAt.z); } };
  api.update(0, { matrixWorld: new THREE.Matrix4() }); return api;
}
