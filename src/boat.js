// The skiff, its lantern and the boatman. The boat, lantern, man are sculpted models; the man's skeleton and his one slow
// stroke of the stern pole were made in Blender, where the pole was kept clear of his body and of the
// boat by measurement. The pole itself is built here and carried by the 'pole' bone of that stroke.
// Boat axes: bow to -z, the man's left to -x, the water at y = 0. The boat's floor where he stands is at the water's height.
import * as THREE from 'three';
import { gltf } from './trees.js';
import { U, D } from './world.js';

export const HOOK = new THREE.Vector3(0.005, 1.16, -1.78), V0 = 1.15, STROKE = 3.6;
export async function makeBoat({ scene, onProgress }) {
  const gl = gltf(), [bf, lf, mf] = await Promise.all(['boat', 'lantern', 'boatman'].map((n) => gl.loadAsync(`./models/${n}.glb`))); onProgress?.(0.8);
  const root = new THREE.Group(); scene.add(root);
  const tame = (o) => o.traverse((m) => { if (m.isMesh) { m.geometry.deleteAttribute('tangent');      /* the files' tangents lack their fourth number, and light on them goes wrong */ m.material.metalness = Math.min(m.material.metalness, 0.1); m.material.roughness = Math.max(m.material.roughness, 0.62); m.frustumCulled = false; } });
  // ---- the boat: 5.2 m, drawing 19 cm ----
  const boat = bf.scene; boat.scale.setScalar(5.2); boat.rotation.y = Math.PI; boat.position.y = -0.19; tame(boat); root.add(boat);
  // ---- the lantern on the bow hook: it hangs by its ring and swings ----
  const hang = new THREE.Group(); hang.position.copy(HOOK); root.add(hang); const lan = lf.scene; lan.scale.setScalar(0.56); lan.position.y = -0.538; tame(lan); hang.add(lan);
  lan.traverse((m) => { if (!m.isMesh) return; const k = m.material; k.emissive = new THREE.Color(1, 1, 1); k.emissiveMap = k.map; k.emissiveIntensity = 1; k.color.setScalar(0.0);
    k.onBeforeCompile = (sh) => { sh.uniforms.uT = U.uT; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n { vec3 b = totalEmissiveRadiance; float lm = dot(b, vec3(0.3, 0.6, 0.1)), pane = smoothstep(0.30, 0.60, lm); totalEmissiveRadiance = b * 0.16 + b * vec3(1.0, 0.56, 0.18) * 9.5 * pane * (0.9 + 0.07 * sin(uT * 9.0) * sin(uT * 5.3) + 0.04 * sin(uT * 23.0)); }'); }; });
  const lamp = new THREE.PointLight(new THREE.Color(1.0, 0.50, 0.16), 7.5, 18, 1.0); lamp.position.y = -0.30; hang.add(lamp);
  // the light it throws into the mist round it: brightest at the lamp, falling away with distance and gone at 3.4 m with no edge, uneven where the mist drifts through it.
  // It lies 0.8 m behind the lantern, so that hook and post are all before it and their ironwork stands dark against it, and has faded out by the height of the hull, so it never cuts into that
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`varying vec2 vQ; varying float vY; void main() { vec3 c = modelMatrix[3].xyz; vec4 mv = viewMatrix * vec4(c, 1.0); float k = 1.0 + 0.80 / length(mv.xyz); mv.xyz *= k; mv.xy += position.xy * 3.4 * k; vQ = position.xy; vY = c.y + position.y * 3.4; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */`uniform float uT; uniform sampler2D tNoise; varying vec2 vQ; varying float vY; void main() { float q = min(dot(vQ, vQ), 1.0), r = sqrt(q) * 3.4, w = (1.0 - q) * (1.0 - q) * (1.0 - q); vec4 n = textureLod(tNoise, vQ * vec2(0.30, 0.55) + vec2(uT * 0.012, -uT * 0.006), 0.0);
        float a = 0.165 / (r * r * 6.0 + r * 0.40 + 0.16) * w * mix(1.0, 0.45 + 1.1 * n.x, smoothstep(0.1, 1.0, r)) * mix(0.10, 1.0, smoothstep(0.0, 0.75, vY)); gl_FragColor = vec4(mix(vec3(1.0, 0.33, 0.03), vec3(1.0, 0.46, 0.09), exp(-r * 1.6)) * a, 1.0); }` })); halo.position.y = -0.30; halo.frustumCulled = false; halo.renderOrder = 32; hang.add(halo);
  // ---- the boatman ----
  const man = mf.scene; man.rotation.y = Math.PI / 2; man.position.set(0, -0.005, 1.0); tame(man); root.add(man);
  const mixer = new THREE.AnimationMixer(man), act = mixer.clipAction(mf.animations[0]); act.play();
  const bone = (n) => man.getObjectByName(n) || man.getObjectByName(n.replace('.', '')), poleB = bone('pole'), head = bone('head'), neck = bone('neck');
  // ---- his cloth: the hem of the robe and the short cape on his shoulders sway with the stroke and the air, on his starboard side
  // and behind him only (the pole works close along his port side). Two ribbons stream astern from the back of his hat's brim ----
  const cloth = { value: 1 }; let skin = null; man.traverse((m) => { if (m.isSkinnedMesh) skin = m; });
  skin.material.onBeforeCompile = (sh) => { sh.uniforms.uT = U.uT; sh.uniforms.uCloth = cloth;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT, uCloth;').replace('#include <begin_vertex>', /* glsl */`#include <begin_vertex>
      { float r = length(vec2(position.x, position.z * 0.85)), hem = smoothstep(0.80, 0.45, position.y) * smoothstep(0.34, 0.40, position.y) * smoothstep(0.18, 0.26, r), cape = smoothstep(-0.10, -0.22, position.x) * smoothstep(1.60, 1.50, position.y) * smoothstep(1.22, 1.34, position.y);
        float ok = smoothstep(-0.05, 0.12, position.z), ph = uT * 2.3 + position.y * 9.0;
        transformed.z += (hem * 0.032 * sin(ph + position.x * 7.0) + cape * 0.014 * sin(ph * 1.3 + 2.0)) * ok * uCloth;
        transformed.x += (hem * 0.026 * sin(ph * 0.8 + position.z * 8.0 + 1.0) - cape * 0.020 * (0.5 + 0.5 * sin(ph * 1.1))) * ok * uCloth; }`); };
  const NRB = 10, RLEN = 0.52, hb = skin.skeleton.bones.indexOf(head), tails = [-1, 1].map((sg) => { const g = new THREE.BufferGeometry(), pos = new Float32Array(NRB * 2 * 3), nor = new Float32Array(NRB * 2 * 3), idx = []; for (let i = 1; i < NRB; i++) { const q = i * 2; idx.push(q - 2, q - 1, q, q - 1, q + 1, q); }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setIndex(idx); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: new THREE.Color(0.55, 0.05, 0.09), roughness: 0.8, metalness: 0, side: THREE.DoubleSide, emissive: new THREE.Color(0.05, 0.004, 0.008) })); m.frustumCulled = false; scene.add(m);
    return { sg, g, pos, nor, at: new THREE.Vector3(-0.25, 1.675, sg * 0.055).applyMatrix4(skin.skeleton.boneInverses[hb]), nodes: Array.from({ length: NRB }, () => new THREE.Vector3()) }; }), RA = new THREE.Vector3(), RT = new THREE.Vector3(), RW = new THREE.Vector3(), RN = new THREE.Vector3();
  function ribbons(T, gust) { for (const r of tails) { RA.copy(r.at).applyMatrix4(head.matrixWorld); for (let i = 0; i < NRB; i++) { const sl = i / (NRB - 1) * RLEN, am = 0.085 * (sl / RLEN) * (0.55 + 0.6 * gust), ph = T * 4.6 - sl * 11 + r.sg * 0.9;
        r.nodes[i].set(RA.x + r.sg * 0.03 * (sl / RLEN) + am * Math.sin(ph), RA.y - 0.10 * sl - 0.75 * sl * sl + am * 0.6 * Math.cos(T * 3.7 - sl * 9 + r.sg), RA.z + sl * 0.86); }
      for (let i = 0; i < NRB; i++) { const p = r.nodes[i]; RT.subVectors(r.nodes[Math.min(i + 1, NRB - 1)], r.nodes[Math.max(i - 1, 0)]).normalize(); RW.set(0.35 * Math.sin(T * 2.9 - i * 0.7 + r.sg), 1, 0).normalize(); RN.crossVectors(RT, RW).normalize(); RW.crossVectors(RN, RT).normalize();
        const w = 0.017 * (1 - 0.45 * i / (NRB - 1)); r.pos.set([p.x + RW.x * w, p.y + RW.y * w, p.z + RW.z * w, p.x - RW.x * w, p.y - RW.y * w, p.z - RW.z * w], i * 6); r.nor.set([RN.x, RN.y, RN.z, RN.x, RN.y, RN.z], i * 6); }
      r.g.attributes.position.needsUpdate = true; r.g.attributes.normal.needsUpdate = true; } }
  // ---- the pole: 3.56 m, a long sweep with a narrow blade, bound where the hands hold it ----
  const LEN = 3.56, wood = new THREE.MeshStandardMaterial({ color: 0x4a3524, roughness: 0.78, metalness: 0 }), wrap = new THREE.MeshStandardMaterial({ color: 0x15110f, roughness: 0.95 }), pole = new THREE.Group(); poleB.add(pole);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.019, LEN - 0.7, 12).translate(0, (LEN - 0.7) / 2, 0), wood); pole.add(shaft);
  const bg = new THREE.CylinderGeometry(0.03, 0.024, 0.78, 12, 6).translate(0, LEN - 0.39, 0), bp = bg.attributes.position; for (let i = 0; i < bp.count; i++) { const k = THREE.MathUtils.smoothstep(bp.getY(i), LEN - 0.78, LEN - 0.5); bp.setX(i, bp.getX(i) * (1 + 1.9 * k)); bp.setZ(i, bp.getZ(i) * (1 - 0.55 * k)); } bg.computeVertexNormals(); pole.add(new THREE.Mesh(bg, wood));
  for (const y of [0.27, 0.66]) pole.add(new THREE.Mesh(new THREE.CylinderGeometry(0.0235, 0.0245, 0.2, 12).translate(0, y, 0), wrap));
  pole.add(new THREE.Mesh(new THREE.SphereGeometry(0.026, 12, 8).scale(1, 0.7, 1), wood));
  pole.traverse((m) => { m.frustumCulled = false; });

  const P = new THREE.Vector3(), Q = new THREE.Vector3(), last = new THREE.Vector3(), swing = { a: 0, v: 0, b: 0, w: 0 }; let t = 0, speed = V0, look = 0, lookW = 0, first = true;
  const api = { root, boat, man, hang, lamp, halo, mixer, pole, poleB, head, skin, tails, LEN, lampAt: new THREE.Vector3(), entry: new THREE.Vector3(), entryV: 0, get speed() { return speed; }, get phase() { return (act.time / STROKE) % 1; },
    // turn his head toward something (a bearing off the bow, radians, + to his left), w = how much
    watch(bearing, w) { look = bearing; lookW = w; },
    update(dt) { t += dt; mixer.update(dt); const u = api.phase, a = 2 * Math.PI * u;
      // the stroke drives the boat a little harder as the blade comes back; the hull heels to his side and rolls with him
      speed = V0 * (1 + 0.09 * Math.sin(a - 0.5)); const was = speed;
      root.rotation.z = (1.1 + 0.8 * (0.5 - 0.5 * Math.cos(a)) + 0.35 * Math.sin(t * 0.61)) * D; root.rotation.x = (0.28 * Math.sin(a + 0.8) + 0.2 * Math.sin(t * 0.43 + 1)) * D; root.position.y = 0.006 * Math.sin(t * 0.9) + 0.004 * Math.sin(a);
      // the lantern is a pendulum: the boat's surge and roll set it going, and it settles
      const acc = V0 * 0.09 * Math.cos(a - 0.5) * 2 * Math.PI / STROKE; swing.v += (-9.81 / 0.44 * swing.a - 0.9 * swing.v - acc / 0.44) * dt; swing.a += swing.v * dt; swing.w += (-9.81 / 0.44 * swing.b - 0.9 * swing.w - root.rotation.z * 3.0 * Math.sin(t * 0.61 + 1.2)) * dt; swing.b += swing.w * dt;
      hang.rotation.x = swing.a - root.rotation.x; hang.rotation.z = swing.b - root.rotation.z;
      if (lookW > 0.001 && head) { head.rotateY(look * 0.6 * lookW); neck?.rotateY(look * 0.4 * lookW); }
      root.updateMatrixWorld(true); lamp.getWorldPosition(api.lampAt); { const gust = 0.5 + 0.5 * Math.sin(a - 0.5); cloth.value = 0.7 + 0.6 * gust; ribbons(t, gust); }
      // where the pole goes into the water, and how fast that place is moving
      P.setFromMatrixPosition(pole.matrixWorld); Q.set(0, 1, 0).transformDirection(pole.matrixWorld); const k = Q.y < -0.01 ? -P.y / Q.y : 0; api.entry.copy(P).addScaledVector(Q, k); api.entryV = first || dt <= 0 ? 0 : api.entry.distanceTo(last) / dt; last.copy(api.entry); first = false; api.tip = P.clone().addScaledVector(Q, LEN); return was; },
    // what the hull and the pole do to the water, each step of the wave sheet
    wake(water, n) { const v = speed / V0; water.drop(0.0, -2.42, 0.17, 0.0010 * v); water.drop(0.22, -1.9, 0.14, 0.0004 * v); water.drop(-0.22, -1.9, 0.14, 0.0004 * v); water.drop(0, 2.5, 0.26, -0.00066 * v);      // what the bow pushes up, the stern lets down: as much
      if (n % 2 === 0) water.drop(api.entry.x, api.entry.z, 0.075, (n % 4 ? 1 : -1) * (0.0006 + 0.0022 * Math.min(api.entryV, 1.2))); } };
  return api;
}

// the light on things that are lit: a breath of sky, the cyan bank from the left, the magenta bank from the right
export function makeLights(scene) { const hemi = new THREE.HemisphereLight(new THREE.Color(0.06, 0.08, 0.30), new THREE.Color(0.01, 0.008, 0.03), 0.55); scene.add(hemi);
  const left = new THREE.DirectionalLight(new THREE.Color(0.05, 0.80, 1.0), 0.62); left.position.set(-10, 4.5, -3); scene.add(left); const right = new THREE.DirectionalLight(new THREE.Color(1.0, 0.10, 0.55), 0.68); right.position.set(10, 4.5, -3); scene.add(right); return { hemi, left, right }; }
