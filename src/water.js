// The river. Its surface mirrors the night (a second picture, taken from below the water line), is see-through enough for
// the fish to shine up through it, and carries rings: a wave sheet round the boat that anything touching the water drops a
// pulse into. Waves on the sheet run slower than the boat, so the bow leaves a V. The sheet stays with the boat while its
// water stays with the river: each step the whole sheet slides astern by as many cells as the boat has come.
import * as THREE from 'three';
import { U, GLSL, MIST, SEEN, BED, L, unbend } from './world.js';
import { hdr } from './util.js';

const CELL = 0.04, RW = 512, RH = 1024, BOX = { x0: -RW * CELL / 2, z0: -30.72, w: RW * CELL, d: RH * CELL }, ND = 24;
export function makeWater({ renderer, scene, phone }) {
  // ---- the wave sheet: r height, g height before, b/a slope ----
  const o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping };
  let a = new THREE.WebGLRenderTarget(RW, RH, o), b = new THREE.WebGLRenderTarget(RW, RH, o);
  const drops = Array.from({ length: ND }, () => new THREE.Vector4(0, 0, 0, 0)); let nd = 0, carry = 0, pend = 0;
  const qcam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), qs = new THREE.Scene(); quad.frustumCulled = false; qs.add(quad);
  const step = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { tA: { value: null }, uTx: { value: new THREE.Vector2(1 / RW, 1 / RH) }, uDrops: { value: drops }, uBox: { value: new THREE.Vector4(BOX.x0, BOX.z0, BOX.w, BOX.d) }, uShift: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: /* glsl */`precision highp float; varying vec2 vUv; uniform sampler2D tA; uniform vec2 uTx; uniform vec4 uDrops[${ND}], uBox; uniform float uShift;
      void main() { vec2 q = vUv - vec2(0.0, uShift * uTx.y); vec4 c = texture2D(tA, q); float l = texture2D(tA, q - vec2(uTx.x, 0.0)).r, r = texture2D(tA, q + vec2(uTx.x, 0.0)).r, d = texture2D(tA, q - vec2(0.0, uTx.y)).r, u = texture2D(tA, q + vec2(0.0, uTx.y)).r;
        float h = (2.0 * c.r - c.g + 0.05 * (l + r + d + u - 4.0 * c.r)); h *= 0.9972; vec2 p = uBox.xy + vUv * uBox.zw;
        for (int i = 0; i < ${ND}; i++) { vec4 k = uDrops[i]; if (k.w != 0.0) { vec2 e = (p - k.xy) / k.z; h += k.w * exp(-dot(e, e)); } }
        vec2 edge = min(vUv, 1.0 - vUv); h *= smoothstep(0.0, 0.03, min(edge.x, edge.y)); if (q.y < 0.0) h = 0.0;
        gl_FragColor = vec4(h, c.r, (r - l) * 0.5 / (uTx.x * uBox.z), (u - d) * 0.5 / (uTx.y * uBox.w)); }` });

  // ---- the water's own light: where anything touches it, it glows and fades over a second or two. Kept on a sheet of its own
  // (half the wave sheet's grain) that slides astern with it. Light touches count for much: the boat's own wake is thousands of very small ones ----
  const og = { ...o }; let ga = new THREE.WebGLRenderTarget(RW / 2, RH / 2, og), gb = new THREE.WebGLRenderTarget(RW / 2, RH / 2, og);
  const gstep = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { tG: { value: null }, uTy: { value: 1 / RH }, uDrops: { value: drops }, uBox: step.uniforms.uBox, uShift: step.uniforms.uShift, uKeep: { value: 0.985 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: /* glsl */`precision highp float; varying vec2 vUv; uniform sampler2D tG; uniform vec4 uDrops[${ND}], uBox; uniform float uShift, uTy, uKeep;
      void main() { vec2 q = vUv - vec2(0.0, uShift * uTy); float g = q.y < 0.0 ? 0.0 : texture2D(tG, q).r * uKeep; vec2 p = uBox.xy + vUv * uBox.zw;
        for (int i = 0; i < ${ND}; i++) { vec4 k = uDrops[i]; if (k.w != 0.0 && k.z > 0.0) { vec2 e = (p - k.xy) / (k.z * 1.4); g += min(abs(k.w) * 40.0, 0.6) * exp(-dot(e, e)); } }
        gl_FragColor = vec4(min(g, 1.0), 0.0, 0.0, 1.0); }` });

  // ---- the mirror ----
  const mirror = new THREE.WebGLRenderTarget(4, 4, { ...hdr(renderer), minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true, samples: phone ? 0 : 2 }), mcam = new THREE.PerspectiveCamera();
  // the same picture drawn out up and down, at a quarter of its height: what the ripples close by make of an upright light
  const streak = new THREE.WebGLRenderTarget(4, 4, { ...hdr(renderer), minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }), smear = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { tA: { value: mirror.texture }, uTx: { value: 1 } }, vertexShader: step.vertexShader,
    fragmentShader: /* glsl */`precision highp float; varying vec2 vUv; uniform sampler2D tA; uniform float uTx; void main() { vec3 c = vec3(0.0); float w = 0.0; for (int i = -7; i <= 7; i++) { float t = float(i) / 7.0, k = exp(-t * t * 2.6); vec2 q = vUv + vec2(0.0, t * 0.060); c += k * 0.5 * (min(textureLod(tA, q - vec2(uTx, 0.0), 0.0).rgb, 24.0) + min(textureLod(tA, q + vec2(uTx, 0.0), 0.0).rgb, 24.0)); w += k; } gl_FragColor = vec4(c / w, 1.0); }` });
  const n = new THREE.Vector3(0, 1, 0), O = new THREE.Vector3(), cp = new THREE.Vector3(), view = new THREE.Vector3(), rot = new THREE.Matrix4(), look = new THREE.Vector3(), tgt = new THREE.Vector3(), plane = new THREE.Plane(), clip = new THREE.Vector4(), q = new THREE.Vector4(), tm = new THREE.Matrix4();
  function aim(camera) { cp.setFromMatrixPosition(camera.matrixWorld); view.subVectors(O, cp).reflect(n).negate().add(O); rot.extractRotation(camera.matrixWorld); look.set(0, 0, -1).applyMatrix4(rot).add(cp); tgt.subVectors(O, look).reflect(n).negate().add(O);
    mcam.position.copy(view); mcam.up.set(0, 1, 0).applyMatrix4(rot).reflect(n); mcam.lookAt(tgt); mcam.near = camera.near; mcam.far = camera.far; mcam.updateMatrixWorld(); mcam.projectionMatrix.copy(camera.projectionMatrix); mcam.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    tm.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(mcam.projectionMatrix).multiply(mcam.matrixWorldInverse);
    plane.setFromNormalAndCoplanarPoint(n, O).applyMatrix4(mcam.matrixWorldInverse); clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant); const e = mcam.projectionMatrix.elements;
    q.x = (Math.sign(clip.x) + e[8]) / e[0]; q.y = (Math.sign(clip.y) + e[9]) / e[5]; q.z = -1; q.w = (1 + e[10]) / e[14]; clip.multiplyScalar(2 / clip.dot(q)); e[2] = clip.x; e[6] = clip.y; e[10] = clip.z + 1 - 0.003; e[14] = clip.w; }

  // ---- the surface ----
  const u = { ...U, tMirror: { value: mirror.texture }, tStreak: { value: streak.texture }, uMirror: { value: tm }, tRip: { value: a.texture }, tBio: { value: ga.texture }, uBox: { value: new THREE.Vector4(BOX.x0, BOX.z0, 1 / BOX.w, 1 / BOX.d) }, uFrac: { value: 0 }, uFov: { value: new THREE.Vector2(1, 1) }, uLamp: { value: new THREE.Vector4(0, 1, -1.8, 1) }, uGlow: { value: new THREE.Vector4(0, 6, -9, 1) } };
  const mat = new THREE.ShaderMaterial({ uniforms: u, transparent: true, premultipliedAlpha: true, depthWrite: false,
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: GLSL + MIST + SEEN + BED + /* glsl */`varying vec3 vW; uniform sampler2D tMirror, tStreak, tRip, tBio; uniform mat4 uMirror; uniform vec4 uBox, uLamp, uGlow; uniform float uFrac; uniform vec2 uFov;
      void main() {
        // none inside the boat: its floor lies 4 cm below the river, and the sides (this line runs in the thickness of their planks) keep the water out
        { float bz = vW.z + 0.15; if (abs(vW.x + 0.018) < 0.53 - 0.0525 * bz * bz && vW.z > -1.0 && vW.z < 1.35) discard; }
        vec3 V = normalize(cameraPosition - vW); float dist = length(cameraPosition - vW);
        // rings and the wake, from the sheet
        vec3 S = unbend(vW); mat2 back = rot2(turnAt(S.z));      // the place on the straight river, and the turn from there to here
        vec2 ru = (S.xz - uBox.xy) * uBox.zw; ru.y -= uFrac; vec2 eg = min(ru, 1.0 - ru); float inb = smoothstep(0.0, 0.03, min(eg.x, eg.y)); vec4 rp = texture2D(tRip, clamp(ru, 0.0, 1.0)); vec2 slope = rp.ba * inb * vec2(0.16, 0.3);
        // the river's own surface: long slow swells, the wind's ripples, fine chop near by. It belongs to the river, so it passes with the banks
        vec2 p = vec2(S.x, S.z - uScroll); float near = 1.0 / (1.0 + dist * 0.045), mid = 1.0 / (1.0 + dist * 0.012);
        // its ripples are long crests that lie across the river, so a light in it is broken into rungs and never curls into rings
        vec4 n1 = texture2D(tNoise, vec2(p.x / 15.0 + uT * 0.006, p.y * ${(40 / L).toFixed(8)} + uT * 0.007)), n2 = texture2D(tNoise, vec2(p.x / 6.5 - uT * 0.010, p.y * ${(128 / L).toFixed(8)} + uT * 0.026)), n3 = texture2D(tNoise, vec2(p.x / 32.0 + uT * 0.004, p.y * ${(10 / L).toFixed(8)} - uT * 0.003));
        slope += (n1.xy - 0.5) * 0.050 * mid + (n2.zw - 0.5) * 0.034 * near + (n3.yz - 0.5) * 0.030;
        slope = back * slope; vec3 N = normalize(vec3(-slope.x, 1.0, -slope.y));
        // the night in the water. A slope tips the mirrored ray by twice its angle, so what is seen moves across the picture by that much
        vec4 mc = uMirror * vec4(vW, 1.0); vec2 mu = mc.xy / mc.w; vec2 fw = normalize(vW.xz - cameraPosition.xz), rt = vec2(-fw.y, fw.x);
        // seen low over the water, a tilt toward you moves the picture up and down by its whole angle, a tilt sideways by far less: so lights draw out into long upright streaks
        mu += vec2(dot(slope, rt) * 2.0 * clamp(V.y, 0.06, 1.0) / uFov.x, clamp(dot(slope, fw) * 2.0 / uFov.y, -0.22, 0.22));
        mu = clamp(mu, 0.002, 0.998);
        // the nearer the water, the longer each light is drawn out; the ripples' faces catch it and lose it by turns
        float close = smoothstep(34.0, 3.5, dist), rung = n2.x * 0.6 + n1.z * 0.4; vec3 refl = mix(texture2D(tMirror, mu).rgb, texture2D(tStreak, mu).rgb, 0.18 + 0.30 * close) * mix(1.0, 0.36 + 1.45 * smoothstep(0.34, 0.66, rung), (0.40 + 0.45 * close) * smoothstep(70.0, 20.0, dist));
        float F = 0.20 + 0.80 * pow(1.0 - max(dot(N, V), 0.0), 5.0);      // a blacker, more mirror-like water than plain water: the lights stay strong close by
        // the water's own body: black with a little of the banks' light in it, and the lantern's pool
        vec3 body = vec3(0.0015, 0.0025, 0.010) + sideTint(S.x) * 0.003 * smoothstep(2.0, 10.0, abs(S.x));
        vec2 lv = vW.xz - uLamp.xz; body += vec3(1.0, 0.42, 0.10) * 0.30 * uLamp.w / (1.0 + dot(lv, lv) * 0.45);
        // crests of the rings catch what light there is
        float crest = length(rp.ba) * inb * 5.0; vec3 lit = sideTint(S.x) * 0.10 * smoothstep(0.0, 9.0, abs(S.x)) + vec3(1.0, 0.5, 0.15) * 0.5 * uLamp.w / (1.0 + dot(lv, lv) * 0.5) + vec3(0.3, 0.25, 0.6) * 0.03;
        // over the last hand's depth of water before the bank the lights fade out, unevenly, so the river has no drawn edge
        if (abs(S.x) > 8.0) refl *= smoothstep(0.0, 0.17, 0.10 * n2.x + 0.06 * n1.y - 0.06 - gh(S.xz));
        vec3 col = refl * F + lit * min(crest, 1.5) * 0.5; float T = 0.62;      // how much of what lies under the surface comes up through it
        // the lantern in the water: each ripple that is tilted just right throws its light back, so it lies as a broken path of gold toward whoever looks
        { vec3 Ll = uLamp.xyz - vW; float dl = length(Ll); float sp = pow(max(dot(reflect(-V, N), Ll / dl), 0.0), 260.0); col += vec3(1.0, 0.52, 0.16) * sp * uLamp.w * 9.0 / (1.0 + dl * dl * 0.10); }
        // the water's own light where it was touched: not a sheet but a drift of bright grains, in the river's cyan with a little of the near bank's colour
        { float g = texture2D(tBio, clamp(ru, 0.0, 1.0)).r * inb; vec4 gn = texture2D(tNoise, vec2(p.x / 0.9, p.y * ${(240 / L).toFixed(8)}) + uT * 0.004); float grain = 0.25 + 2.2 * gn.x * gn.z;
          col += mix(vec3(0.08, 0.80, 1.0), sideTint(S.x), 0.22) * pow(g, 1.25) * grain * 0.85; }
        col += body * (1.0 - F) * (1.0 - T); float al = 1.0 - (1.0 - F) * T;
        float hz = haze(vW); col = mix(col, airC(vW), hz); al = mix(al, 1.0, hz); vec4 m = mist(vW); col = (col * (1.0 - m.a) + m.rgb) * grain(); al = mix(al, 1.0, m.a);
        gl_FragColor = vec4(col, al); }` });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), mat); mesh.renderOrder = 10; mesh.frustumCulled = false; scene.add(mesh);

  const tv = new THREE.Vector3();
  return { mesh, mirror, mcam, BOX, mat, CELL,
    // something touches the water at (x, z): r = how wide (m; below 0: the same, but it wakes no light in the water), k = how hard
    drop(wx, wz, r = 0.12, k = 0.012) { const { x, z } = unbend(tv.set(wx, 0, wz)); if (nd < ND && x > BOX.x0 + 0.5 && x < BOX.x0 + BOX.w - 0.5 && z > BOX.z0 + 0.5 && z < BOX.z0 + BOX.d - 0.5) drops[nd++].set(x, z - carry, r, k); },
    // the boat has come this much further
    travel(m) { pend += m; },
    setSize(w, h, camera) { const k = phone ? 0.5 : 0.6, a = Math.max(2, Math.round(w * k)), b = Math.max(2, Math.round(h * k)); mirror.setSize(a, b); streak.setSize(a, Math.max(2, b >> 2)); smear.uniforms.uTx.value = 0.4 / a; },
    // after the picture in the water is drawn: draw it out
    draw() { quad.material = smear; renderer.setRenderTarget(streak); renderer.render(qs, qcam); },
    fov(camera) { const v = camera.fov * Math.PI / 180; u.uFov.value.set(2 * Math.atan(Math.tan(v / 2) * camera.aspect), v); },
    waves() { carry += pend; pend = 0; const sh = Math.floor(carry / CELL); carry -= sh * CELL; step.uniforms.uShift.value = sh; u.uFrac.value = carry / BOX.d;
      step.uniforms.tA.value = a.texture; quad.material = step; renderer.setRenderTarget(b); renderer.render(qs, qcam); [a, b] = [b, a]; u.tRip.value = a.texture;
      gstep.uniforms.tG.value = ga.texture; quad.material = gstep; renderer.setRenderTarget(gb); renderer.render(qs, qcam); [ga, gb] = [gb, ga]; u.tBio.value = ga.texture; for (let i = 0; i < nd; i++) drops[i].w = 0; nd = 0; },
    aim };
}
