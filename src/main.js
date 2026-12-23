// Neon River: a boatman poles his skiff down a night river between trees veined with light, and a great ray keeps him company.
// The boat stays where it is and the river comes to it: everything on the banks knows its place along 220 m of river and is
// drawn where that place now is, so the river never ends.
import * as THREE from 'three';
import { loader } from './ta-loader.js';
import { U, L, RB, BANK, noiseTex, makeSky, bend, unbend } from './world.js';
import { makeWater } from './water.js';
import { makeTrees } from './trees.js';
import { makeBanks } from './banks.js';
import { makeBoat, makeLights } from './boat.js';
import { makeRay } from './ray.js';
import { makeLife } from './life.js';
import { makePost } from './post.js';
import { makeViews } from './views.js';
import { makeGlass } from './glass.js';
import { makeSound } from './sound.js';

const Q = new URLSearchParams(location.search), canvas = document.getElementById('scene'), D = Math.PI / 180;
const phone = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 520;
let framed = Q.has('framed'); try { framed = framed || !!window.frameElement?.classList.contains('ta-demo-frame'); } catch { /* cross-origin frame */ }
document.documentElement.classList.toggle('framed', framed);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: Q.has('keep') }); renderer.toneMapping = THREE.NoToneMapping; renderer.info.autoReset = false; renderer.setClearColor(new THREE.Color().copy(U.uFogC.value), 1);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 500); scene.fog = new THREE.FogExp2(U.uFogC.value, U.uFogD.value);
const stage = async (p) => { loader.progress(p); await new Promise((r) => setTimeout(r, 0)); };
await stage(0.03);
U.tNoise.value = noiseTex(); const sky = makeSky(scene), lights = makeLights(scene);
const water = makeWater({ renderer, scene, phone }), post = makePost(renderer, { phone, panes: 5 });
const trees = await makeTrees({ scene, phone, onProgress: (p) => loader.progress(0.05 + 0.4 * p) }); await stage(0.48);
const banks = makeBanks({ scene, phone });
const boat = await makeBoat({ scene, onProgress: (p) => loader.progress(0.5 + 0.25 * p) }); await stage(0.78);
const ray = await makeRay({ scene, boat, water }); await stage(0.88);
const life = await makeLife({ scene, boat, water, phone }); await stage(0.96);

const still = matchMedia('(prefers-reduced-motion: reduce)').matches, $ = (id) => document.getElementById(id);
const views = makeViews({ camera, canvas, world: { ray, life, boat } }), sound = makeSound(camera), glass = makeGlass({ post, canvas, bar: $('views'), hint: $('hint'), buttons: [$('mute'), $('call')], still });

let pxH = 900, ease = 1, room = false; function resize() { const w = Math.max(1, canvas.clientWidth), h = Math.max(1, canvas.clientHeight), pr = Math.min(devicePixelRatio || 1, phone ? 1.6 : 1.5, Math.max(1, Math.sqrt(2.1e6 / (w * h)))) * +(Q.get('px') || 1) * ease;
  renderer.setPixelRatio(pr); renderer.setSize(w, h, false); const W = renderer.domElement.width, H = renderer.domElement.height; post.setSize(W, H); water.setSize(W, H); camera.aspect = w / h; camera.updateProjectionMatrix(); pxH = h * pr; room = true; }
new ResizeObserver(resize).observe(canvas); resize();

const timer = new THREE.Timer(); timer.connect(document); let T = 0, running = false, frozen = Q.has('freeze'), acc = 0, turn = 0, steps = 0, lastPhase = 0, watch = 0;
// The fish keep beside the boat, close to it, and where they can be seen: for each view the water alongside, from the stern to a little ahead of the bow, is searched
// for the place where the three look largest, out of the lantern's own light on the water, near the hull, and none of them behind the buttons (or the line of help over
// them). In the view back from the bow two of them are on the other side of the boat, clear of the pole and of the camera, and the third leaps up from behind it. Their lanes lie so far apart that they can pass, and leap, without touching
const SHOALS = [[[0, 0], [0.8, -0.7], [1.6, 0.3]], [[0, 0], [0.8, 0.5], [1.6, -0.3]], [[0, 0], [0.8, -1.2], [1.6, -2.2]], [[0, 0], [0.8, 1.1], [1.6, 2.2]], [[0, 0], [0.8, -1.5], [1.6, -0.6]], [[0, 0], [0.8, 1.5], [1.6, 0.8]]], PAIRS = [-1.6, -1.2, -0.8, -0.4, 0.4, 0.8, 1.2, 1.6].map((d) => [[0, 0], [0.7, d]]), NEAR = [[1.3, 1.2], [2.1, 0.5], [2.9, 1.2]], FAR = [0.4, 0.9, 1.2, 0, -0.5, -1], FISH = 1.5;
const eyes = [0, 1, 2].map(() => new THREE.PerspectiveCamera()), fp = new THREE.Vector3(), fq = new THREE.Vector3(), seen = new Map(); let place = '';
function fishRoom(now) { const v = views.at, s = views.shot, tour = v === 'tour', side = v === 'boat' || s === 'boatman' ? -1 : 1, aft = side < 0 ? 0.3 : 1.2, W = canvas.clientWidth, H = canvas.clientHeight, bar = $('views').getBoundingClientRect(), help = $('hint').getBoundingClientRect(), h = help.height > 0, top = Math.min(bar.top, h ? help.top : bar.top) - 6, l = Math.min(bar.left, h ? help.left : bar.left) - 10, r = Math.max(bar.right, h ? help.right : 0) + 10;
  const es = tour ? eyes : eyes.slice(0, 1); es.forEach((e, i) => views.rest(e, i / 2)); fp.copy(boat.lampAt).setY(-boat.lampAt.y).project(es[0]); const gx = fp.x * W / 2, gy = fp.y * H / 2, gr = 0.1 * H; seen.clear();
  // how long a fish there is on the screen (counting for much less when part of it is out of the picture); below 0 = part of it is behind the buttons
  const look = (x, z) => { let least = 1e9; for (const e of es) { let out = 0; for (const b of [FISH + 0.3, -0.3, 1.1, 0.6, 0.1]) for (const a of [-0.24, 0.24]) { fp.set(x + a, -0.12, z + b).project(e); const X = (fp.x + 1) / 2 * W, Y = (1 - fp.y) / 2 * H; if (fp.z < 1 && Y > top && Y < H && X > l && X < r) return -1; if (fp.z > 1 || X < 6 || X > W - 6 || Y > H - 6) out++; } if (out > 6) { least = 0; continue; } fp.set(x, -0.12, z).project(e); fq.set(x, -0.12, z + FISH).project(e); let k = Math.hypot((fp.x - fq.x) * W, (fp.y - fq.y) * H) / 2;
      if (e === es[0]) { const ax = fq.x * W / 2 - gx, ay = fq.y * H / 2 - gy, bx = (fp.x - fq.x) * W / 2, by = (fp.y - fq.y) * H / 2, u = Math.min(1, Math.max(0, -(ax * bx + ay * by) / (bx * bx + by * by))), d = Math.hypot(ax + bx * u, ay + by * u) / gr; if (d < 1.5) k *= 0.12 + 0.88 * d / 1.5; } least = Math.min(least, k * (out ? 0.32 - 0.04 * out : 1)); }
    return least * Math.exp(-0.42 * (Math.abs(x) - 1.3) - 0.5 * Math.max(0, -2.2 - z)); };
  const size = (x, z) => { const k = Math.round(x * 10) * 1000 + Math.round(z * 10); let q = seen.get(k); if (q === undefined) seen.set(k, q = look(x, z)); return q; };
  let best = -1, at = null; for (const f of side < 0 ? PAIRS : SHOALS) for (let x = 1.3; x <= (side < 0 ? 2.21 : 2.41); x += 0.1) for (let z = aft; z >= -4.6; z -= 0.1) { let sum = 0, min = 1e9; for (const [a, b] of f) { const k = z + b > aft + 0.01 ? -1 : size(side * (x + a), z + b); if (k < 0) { min = -1; break; } sum += k; min = Math.min(min, k); } if (min >= 0 && sum + 2 * min > best) { best = sum + 2 * min; at = f.map(([a, b]) => [side * (x + a), z + b]); } }
  at ||= NEAR.slice(0, side < 0 ? 2 : 3).map(([x, z]) => [side * x, Math.min(z, aft)]); if (side < 0) at.push([1.4, FAR.find((z) => inSight({ nose: { x: 1.4, z } })) ?? 0.4]); life.place(at, now); }
let gone = 0; function frame(dt) { T += dt; U.uT.value = T;
  boat.update(dt); const go = boat.speed * dt; U.uScroll.value = (U.uScroll.value + go) % L; water.travel(go); gone = (gone + go / RB) % (2 * Math.PI); U.uTurn.value.set(Math.cos(gone), Math.sin(gone), T - U.uSurge.value.y < 10 ? 1 : 0, 0);
  // while the ray is down at the water, he turns his head to follow it
  watch += ((ray.busy ? 1 : 0) - watch) * (1 - Math.exp(-dt * 1.5)); boat.watch(THREE.MathUtils.clamp(Math.atan2(-ray.pos.x, -(ray.pos.z - 1)), -0.7, 0.7), watch);
  ray.update(dt, camera); life.update(dt, camera); trees.update(dt); views.update(T, dt); water.aim(camera);
  { const p = views.at + views.shot; if (p !== place || room) { fishRoom(p !== place); place = p; room = false; } }
  // the pole's stroke is heard as the blade is drawn through the water
  const ph = boat.phase; if (dt > 0 && lastPhase < STROKE_AT && ph >= STROKE_AT) sound.stroke(boat.entry.x, boat.entry.z); lastPhase = ph;
  U.uPx.value = pxH / (2 * Math.tan(camera.fov * D / 2)); water.fov(camera); water.mat.uniforms.uLamp.value.set(boat.lampAt.x, boat.lampAt.y, boat.lampAt.z, 1);
  acc += dt; let n = 0; while (acc > 1 / 60 && n < 3) { boat.wake(water, steps++); water.waves(); acc -= 1 / 60; n++; } if (acc > 0.1) acc = 0;
  scene.updateMatrixWorld();
  // the picture in the water (a phone takes it every other frame)
  renderer.info.reset();
  turn++; if (!phone || turn % 2 === 1 || dt === 0) { trees.pass(true, camera, water.mcam); water.mesh.visible = false; banks.specks.visible = false; renderer.setRenderTarget(water.mirror); renderer.render(scene, water.mcam); water.draw();  water.mesh.visible = true; banks.specks.visible = true; }
  trees.pass(false, camera, camera); glass.update(dt); post.last.uniforms.uVeil.value = views.veil; post.render(scene, camera); sound.update(boat.speed / 1.15); if (running) hints(); }
const STROKE_AT = 0.42;
// if the pictures come too slowly (under about 54 a second, the three slowest aside), draw slightly fewer pixels; never below 62%
let pace = [], skip = 40, before = 0; document.addEventListener('visibilitychange', () => { pace = []; skip = 40; });
let rest = 0, gap = 15; function hold(dt) { if (rest > 0) { rest -= dt; return; } if (skip > 0) { skip--; return; } pace.push(dt); if (pace.length < 50) return; const q = pace.sort((a, b) => a - b).slice(0, 47), m = q.reduce((n, v) => n + v, 0) / 47; pace = []; if (before && m > before * 0.95) { ease = Math.min(1, ease / 0.8); before = 0; rest = gap; gap = Math.min(gap * 2, 240); resize(); return; }
  if (m > 0.0187 && m < 0.2 && ease > 0.65) { before = m; ease *= 0.8; skip = 20; resize(); } else before = 0; }
function tick(ts) { if (!running) return; requestAnimationFrame(tick); timer.update(ts); if (canvas.clientWidth < 2) return; const dt = timer.getDelta(); if (!frozen) hold(dt); frame(frozen ? 0 : Math.min(dt, 0.05)); }
// let the river run a while before it is seen: the boat's V is on the water, the lantern has settled, the trails are drawn
views.go('river', true); for (let i = 0; i < (Q.has('cold') ? 2 : 420); i++) { const dt = 1 / 30; T += dt; U.uT.value = T; boat.update(dt); const go = boat.speed * dt; U.uScroll.value = (U.uScroll.value + go) % L; ray.update(dt, camera); life.update(dt, camera); for (let k = 0; k < 2; k++) { water.travel(go / 2); boat.wake(water, steps++); water.waves(); } }
frame(0); frame(0);

// the buttons
const vb = [...document.querySelectorAll('#views button')], mute = $('mute'), callB = $('call'), hint = $('hint'), done = new Set();
const setView = (name) => { views.go(name); vb.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === name))); if (name === 'tour') done.add('tour'); };
vb.forEach((b) => b.addEventListener('click', () => setView(b.dataset.view)));
const setSound = (on) => { sound.setOn(on); mute.setAttribute('aria-pressed', String(!sound.on)); mute.setAttribute('aria-label', sound.on ? 'Sound on' : 'Sound off'); };
mute.addEventListener('click', () => setSound(!sound.on));
const callRay = () => { const ok = ray.call(); if (ok) { glass.pulse(callB); done.add('ray'); } return ok; };
callB.addEventListener('click', callRay);
addEventListener('keydown', (ev) => { if (ev.repeat || ev.metaKey || ev.ctrlKey || ev.altKey) return; const k = ev.key.toLowerCase(); if (k === 'm') setSound(!sound.on); else if (k === 'r') callRay(); const i = '123456'.indexOf(ev.key); if (i >= 0 && vb[i]) setView(vb[i].dataset.view); });
// a touch on the water: where the line of sight meets it, a ring runs out. A mouse moving over it leaves a faint wake.
const dir = new THREE.Vector3(), hit = new THREE.Vector3(); let wake = null;
function onWater(sx, sy) { const b = canvas.getBoundingClientRect(); dir.set((sx - b.left) / b.width * 2 - 1, 1 - (sy - b.top) / b.height * 2, 0.5).unproject(camera).sub(camera.position).normalize(); if (dir.y > -0.02) return null; const t = -camera.position.y / dir.y; if (t > 40) return null;
  hit.copy(camera.position).addScaledVector(dir, t); const B = water.BOX, s = unbend(dir.copy(hit)); return Math.abs(s.x) < BANK - 1.2 && s.z > B.z0 + 1 && s.z < B.z0 + B.d - 1 ? hit : null; }
views.onTap = (x, y) => { const h = onWater(x, y); if (!h) return; water.drop(h.x, h.z, 0.3, 0.075); sound.drip(h.x, h.z); done.add('ripple'); };
views.onDrag = () => done.add('look');
canvas.addEventListener('pointermove', (ev) => { if (ev.pointerType !== 'mouse' || ev.buttons || !running) return; const h = onWater(ev.clientX, ev.clientY); if (!h) { wake = null; return; } if (wake && Math.hypot(h.x - wake[0], h.z - wake[1]) < 0.22) return; if (wake) water.drop(h.x, h.z, 0.14, 0.012); wake = [h.x, h.z]; });
canvas.addEventListener('pointerleave', () => { wake = null; });
// what touches the water, and what it sounds like
trees.onDrip = (x, z) => { water.drop(x, z, 0.16, 0.05); sound.chime(x, z); };
life.onSplash = (x, z, k) => sound.splash(x, z, k);      // heard leaving (softer) and coming back, once each
// a fish leaps only where its arc and the place it comes down are in plain sight: not behind the buttons, nor just past the edge of the picture
const lp = new THREE.Vector3(); const inSight = life.mayLeap = (q) => { const W = canvas.clientWidth, H = canvas.clientHeight, b = $('views').getBoundingClientRect(), at = (y, dz) => { lp.set(q.nose.x, y, q.nose.z + dz).project(camera); const X = (lp.x + 1) / 2 * W, Y = (1 - lp.y) / 2 * H; return lp.z > 1 || X < 0 || X > W || Y < 0 || Y > H ? 0 : X > b.left - 20 && X < b.right + 20 && Y > b.top - 14 ? -1 : 1; }; const here = at(-0.1, 0.4), arc = [at(0.7, -1.4), at(0.35, -1.9), at(0, -2.0), at(0, -2.5)]; return !arc.includes(-1) && (here < 1 || !arc.includes(0)); };
ray.onDust = (x, z) => water.drop(x, z, 0.07, 0.006);      // a mote from the tail reaches the river
let lastSurge = -99; const sv = new THREE.Vector3();
ray.onSkim = (x, z) => { water.drop(x, z, 0.13, 0.02); sound.skim(x, z); if (T - lastSurge > 9) { lastSurge = T; U.uSurge.value.set(unbend(sv.set(x, 0, z)).z, T, 1, 0); sound.surge(); } };      // the forest answers the first touch of each dive
ray.onCall = () => sound.call();
// a line of help at a time, each until it has been tried or has had its time
const HELP = [['ray', 'Call the ray down to the water'], ['ripple', phone ? 'Tap the water to send ripples' : 'Click the water to send ripples'], ['look', 'Drag to look around'], ['tour', 'Tour goes down the river for you']];
let began = 0, help = -1, helpEnd = 0, pause = 0, shown = '';
function hints() { const now = performance.now() / 1000; if (!began) { began = now; pause = now + 2.5; }
  if (help < HELP.length) { const cur = HELP[help]; if (cur && (now > helpEnd || done.has(cur[0])) && !hint.classList.contains('gone')) { hint.classList.add('gone'); pause = now + 1.0; }
    if (hint.classList.contains('gone') && now > pause) { do help++; while (help < HELP.length && (done.has(HELP[help][0]) || (HELP[help][0] === 'ray' && ray.busy))); if (help < HELP.length) { hint.textContent = HELP[help][1]; hint.classList.remove('gone'); helpEnd = now + 9; } } }
  const out = ray.busy, st = String(out); if (st !== shown) { shown = st; callB.classList.toggle('busy', out); callB.setAttribute('aria-disabled', st); } }

await stage(1);
loader.ready((withSound) => { running = true; requestAnimationFrame(tick); setSound(withSound); const vw = Q.get('view'); if (vw && views.V[vw]) { views.go(vw, true); vb.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === vw))); } if (Q.has('shot')) { views.toShot(+Q.get('shot')); vb.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === 'tour'))); } glass.settle(); });

// for checks: step the world by hand, read where things are
window.__nr = { THREE, scene, camera, renderer, water, post, trees, banks, boat, ray, life, views, sound, glass, lights, sky, U, bend, unbend, setView, onWater, callRay, step(dt = 1 / 60, n = 1) { for (let i = 0; i < n; i++) frame(dt); return T; }, get t() { return T; }, freeze(v = true) { frozen = v; }, get ease() { return ease; }, get help() { return [help, hint.textContent]; },
  look(x, y, z, lx, ly, lz, fv) { const v = views.V.river; v.pos.set(x, y, z); v.look.set(lx, ly, lz); if (fv) v.fov = fv; views.go('river', true); } };
