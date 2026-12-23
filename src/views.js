// The camera: five places to be (all of them travel with the boat), and a tour that goes round the sights by itself.
// River is the picture the whole piece was built from. In each, drag looks round within a held arc and the wheel or a pinch moves in and
// out. From place to place it goes by a short dark fade (the camera moves at the half, when nothing shows), so it never
// passes through the boat, a tree or the ray.
import * as THREE from 'three';

const D = Math.PI / 180, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), V3 = (x, y, z) => new THREE.Vector3(x, y, z);
export function makeViews({ camera, canvas, world }) {
  const { ray, life, boat } = world;
  // pos: where the camera is. look: what it looks at (a point, or a thing that moves)
  const V = {
    river: { pos: V3(3.6, 1.12, 9.0), look: V3(-2.16, 1.42, -7.0), fov: 50, yawLim: [-40 * D, 40 * D], pitchLim: [-14 * D, 22 * D] },
    boat: { pos: V3(-3.4, 1.2, -3.5), look: V3(0.15, 1.12, 0.6), fov: 46, yawLim: [-50 * D, 46 * D], pitchLim: [-14 * D, 26 * D] },
    ray: { pos: V3(4.4, 0.75, 5.1), look: () => ray.pos, fov: 56, yawLim: [-30 * D, 30 * D], pitchLim: [-14 * D, 14 * D] },
    water: { pos: V3(4.55, 0.62, 5.5), look: V3(1.35, 0.32, -0.6), fov: 56, yawLim: [-50 * D, 55 * D], pitchLim: [-8 * D, 28 * D] },
    above: { pos: V3(0.5, 13.5, 13.0), look: V3(0, 0, -4.5), fov: 50, yawLim: [-30 * D, 30 * D], pitchLim: [-16 * D, 26 * D] },
    tour: { pos: V3(0, 2, 9), look: V3(0, 1, 0), fov: 50, yawLim: [-22 * D, 22 * D], pitchLim: [-12 * D, 12 * D] },
  };
  { const c = new URLSearchParams(location.search).get('cam'); if (c) { const [x, y, z, lx, ly, lz, fv] = c.split(',').map(Number); V.river.pos.set(x, y, z); V.river.look.set(lx, ly, lz); if (fv) V.river.fov = fv; } }

  // the tour: each shot says where the camera is (P) and what it looks at (L), u running 0 to 1 over its time
  const SHOTS = [
    // the whole river, as the picture has it
    { name: 'river', T: 11, fov: 50, at(u, P, L) { P.set(3.6 - 0.4 * u, 1.12, 9.0 - 0.7 * u); L.set(-2.16, 1.42, -7.0); } },
    // the boatman at his pole, the lantern behind him
    { name: 'boatman', T: 9.5, fov: 44, at(u, P, L) { P.set(-3.4 + 0.4 * u, 1.25 + 0.1 * u, -3.5); L.set(0.1, 1.15, 0.7); } },
    // the lantern on its hook, and the moths it draws
    { name: 'moths', T: 9, fov: 50, at(u, P, L) { P.set(-2.9 + 0.4 * u, 0.95, -0.3 - 0.5 * u); L.set(0.6, 2.1, -4.2); } },
    // the fish alongside, from just over the water
    { name: 'fish', T: 9.5, fov: 54, start() { life.leap(2.4); }, at(u, P, L) { P.set(4.7 - 0.4 * u, 0.62, 4.7 - 0.5 * u); L.set(1.75, 0.22, 0.75 - 0.3 * u); } },
    // the ray comes down to the water ahead of the bow
    { name: 'ray', T: 18, fov: 56, start() { ray.call(true); }, at(u, P, L) { P.set(4.4, 0.75, 5.1); L.copy(ray.pos); } },
    // the threads of light that hang from the boughs, passing
    { name: 'threads', T: 9, fov: 52, at(u, P, L) { P.set(-5.6, 1.5 + 0.3 * u, 4.0); L.set(-10.2, 2.6, -11.2); } },
    // the trees of the right bank, close, the light climbing them
    { name: 'trees', T: 9.5, fov: 56, at(u, P, L) { P.set(5.6, 1.9 + 0.5 * u, 3.0); L.set(11.3, 6.6 + 1.2 * u, -10.5); } },
    // from above: the boat's V on the water and the river going on
    { name: 'above', T: 10, fov: 50, at(u, P, L) { P.set(0.5, 13.5 - 1.2 * u, 13.0 - 1.2 * u); L.set(0, 0, -4.5); } },
  ];
  let name = 'river', at = 'river', dy = 0, dp = 0, ty = 0, tp = 0, zoom = 1, tz = 1, cut = 0, shot = 0, ts = 0, nextShot = -1, snapL = true;
  const FADE = 0.9, e = new THREE.Euler(0, 0, 0, 'YXZ'), P = V3(0, 0, 0), L = V3(0, 0, 0), Ls = V3(0, 0, 0), Pr = V3(0, 0, 0), Lr = V3(0, 0, 0), ease = (u) => u * u * (3 - 2 * u);
  function arrive() { at = name; dy = dp = ty = tp = 0; zoom = tz = 1; snapL = true; if (at === 'tour') { shot = nextShot >= 0 ? nextShot : 0; nextShot = -1; ts = 0; SHOTS[shot].start?.(); } }
  const api = { V, SHOTS, onDrag: null, onTap: null, get name() { return name; }, get at() { return at; }, get shot() { return at === 'tour' ? SHOTS[shot].name : ''; }, get settled() { return cut === 0; },
    go(n, snap) { if (!V[n] || (n === name && !snap)) return; name = n; nextShot = -1; if (snap) { arrive(); cut = 0; return; } if (cut > 0 && cut < 0.5) return; cut = cut > 0 ? 1 - cut : 1e-6; },
    // straight to one of the tour's shots (checks)
    toShot(i) { name = 'tour'; nextShot = i; arrive(); cut = 0; },
    // another camera, set as this one comes to rest in the place it is at (in the tour: at part u of its shot)
    rest(cam, u = 0) { const v = V[at], s = at === 'tour' ? SHOTS[shot] : v; if (at === 'tour') s.at(u, Pr, Lr); else { Pr.copy(v.pos); Lr.copy(typeof v.look === 'function' ? v.look() : v.look); }
      cam.position.copy(Pr); cam.lookAt(Lr); cam.aspect = camera.aspect; cam.fov = clamp(2 * Math.atan(Math.tan(s.fov * D / 2) * Math.max(1, 1.6 / cam.aspect)) / D, s.fov, 84); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); return cam; },
    get veil() { const q = 1 - Math.abs(2 * cut - 1), u = cut > 0 ? clamp(q * 1.25, 0, 1) : 0; return u * u * (3 - 2 * u); },
    update(t, dt) {
      if (cut > 0) { const was = cut; cut += dt / FADE; if (was < 0.5 && cut >= 0.5) arrive(); if (cut >= 1) cut = 0; }
      const v = V[at], k = 1 - Math.exp(-dt * 7); dy += (ty - dy) * k; dp += (tp - dp) * k; zoom += (tz - zoom) * k; let fov = v.fov;
      if (at === 'tour') { const s = SHOTS[shot]; ts += dt; if (ts > s.T - FADE / 2 && cut === 0 && name === 'tour') { nextShot = (shot + 1) % SHOTS.length; cut = 1e-6; } s.at(ease(clamp(ts / s.T, 0, 1)), P, L); fov = s.fov; }
      else { P.copy(v.pos); L.copy(typeof v.look === 'function' ? v.look() : v.look); }
      if (snapL) { Ls.copy(L); snapL = false; } else Ls.lerp(L, 1 - Math.exp(-dt * 3.2));
      const dx = Ls.x - P.x, dyy = Ls.y - P.y, dz = Ls.z - P.z; let yaw = Math.atan2(-dx, -dz), pitch = Math.atan2(dyy, Math.hypot(dx, dz));
      // a slow breath, so a still view is never quite still, and the boat's own lift and fall
      yaw += dy + 0.004 * Math.sin(t * 0.21); pitch += dp + 0.003 * Math.sin(t * 0.17 + 1.0);
      e.set(pitch, yaw, 0); camera.quaternion.setFromEuler(e); camera.position.copy(P); camera.position.y += 0.012 * Math.sin(t * 0.5);
      // on a squarer or tall screen, widen: the river keeps the width it has on a screen 16 by 10, as far as 84 degrees allows
      camera.fov = clamp(2 * Math.atan(Math.tan(fov * D / 2) * Math.max(1, 1.6 / camera.aspect)) / D, fov, 84) * zoom; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    } };

  // drag, pinch, wheel, tap
  const pts = new Map(); let pinch = 0, down = null;
  function look(v, dx, dyy) { const k = camera.fov * D / canvas.clientHeight * 1.1; ty = clamp(ty + dx * k, v.yawLim[0], v.yawLim[1]); tp = clamp(tp + dyy * k, v.pitchLim[0], v.pitchLim[1]); if (api.onDrag && Math.abs(dx) + Math.abs(dyy) > 1) api.onDrag(); }
  canvas.addEventListener('pointerdown', (ev) => { pts.set(ev.pointerId, [ev.clientX, ev.clientY]); try { canvas.setPointerCapture(ev.pointerId); } catch { /* synthetic pointers */ } canvas.classList.add('drag');
    if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); down = null; } else down = [ev.clientX, ev.clientY, ev.timeStamp]; });
  canvas.addEventListener('pointermove', (ev) => { const p = pts.get(ev.pointerId); if (!p) return; const dx = ev.clientX - p[0], dyy = ev.clientY - p[1]; p[0] = ev.clientX; p[1] = ev.clientY; const v = V[at];
    if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch > 0) tz = clamp(tz * pinch / d, 0.6, 1.1); pinch = d; look(v, dx / 2, dyy / 2); return; } look(v, dx, dyy); });
  const up = (ev) => { const was = pts.delete(ev.pointerId); if (was && down && ev.type === 'pointerup' && Math.hypot(ev.clientX - down[0], ev.clientY - down[1]) < 7 && ev.timeStamp - down[2] < 400) api.onTap?.(ev.clientX, ev.clientY); if (was) down = null; if (!pts.size) canvas.classList.remove('drag'); pinch = 0; };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('lostpointercapture', up);
  canvas.addEventListener('wheel', (ev) => { ev.preventDefault(); tz = clamp(tz * Math.exp(ev.deltaY * 0.0012), 0.6, 1.1); }, { passive: false });
  return api;
}
