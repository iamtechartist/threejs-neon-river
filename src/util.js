// Small shared helpers: a seeded random, value noise, canvas textures.
import * as THREE from 'three';

export function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// the kind of sheet the picture is drawn on: three numbers of light in 32 bits where the machine can draw on that, else four in 64
let kind = null; export function hdr(renderer) { if (kind) return kind; const gl = renderer.getContext(); let ok = !!gl.getExtension('EXT_color_buffer_float');
  if (ok) { const n = gl.getInternalformatParameter(gl.RENDERBUFFER, gl.R11F_G11F_B10F, gl.SAMPLES), t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R11F_G11F_B10F, 4, 4); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    ok = !!n && n.length > 0 && n[0] >= 4 && gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_2D, null); gl.deleteFramebuffer(f); gl.deleteTexture(t); renderer.resetState(); }
  if (new URLSearchParams(location.search).has('hdr64')) ok = false;
  return kind = ok ? { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat } : { type: THREE.HalfFloatType, format: THREE.RGBAFormat }; }

const hash3 = (x, y, z) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const sm = (t) => t * t * (3 - 2 * t);
export function noise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = sm(x - xi), yf = sm(y - yi), zf = sm(z - zi);
  const l = (a, b, t) => a + (b - a) * t;
  return l(l(l(hash3(xi, yi, zi), hash3(xi + 1, yi, zi), xf), l(hash3(xi, yi + 1, zi), hash3(xi + 1, yi + 1, zi), xf), yf),
    l(l(hash3(xi, yi, zi + 1), hash3(xi + 1, yi, zi + 1), xf), l(hash3(xi, yi + 1, zi + 1), hash3(xi + 1, yi + 1, zi + 1), xf), yf), zf);
}
export function fbm(x, y, z, oct = 4) { let a = 0.5, s = 0, n = 0; for (let i = 0; i < oct; i++) { s += a * noise3(x, y, z); n += a; x *= 2.03; y *= 2.03; z *= 2.03; a *= 0.5; } return s / n; }
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export function canvasTex(w, h, draw, opts = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = opts.linear ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  if (opts.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; } t.anisotropy = opts.aniso || 4; return t;
}

// a soft round glow, bright in the middle
export const glowTex = () => canvasTex(128, 128, (g, w) => { const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.1, 'rgba(255,255,255,0.8)'); r.addColorStop(0.28, 'rgba(255,255,255,0.36)'); r.addColorStop(0.6, 'rgba(255,255,255,0.09)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, w, w); });

// a ragged puff of mist
export const puffTex = (seed = 3) => canvasTex(256, 256, (g, w) => { const R = rng(seed); g.clearRect(0, 0, w, w);
  for (let i = 0; i < 46; i++) { const a = R() * 6.283, d = Math.pow(R(), 0.8) * w * 0.26, x = w / 2 + Math.cos(a) * d * 1.25, y = w / 2 + Math.sin(a) * d * 0.62, r = w * (0.1 + R() * 0.16);
    const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(255,255,255,0.16)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, w, w); } });

// rock face: long vertical flutes, fine grain and a few bedding lines (grey around 0.5, it multiplies the vertex colour)
export const rockTex = () => canvasTex(1024, 1024, (g, w, h) => {
  const img = g.createImageData(w, h), d = img.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = x / w, v = y / h, wrap = (f, s) => lerp(f(u, s), f(u - 1, s), smooth(0.8, 1, u));            // tile round the column
    const flutes = wrap((uu, s) => fbm(uu * 30 + s, v * 2.2, 1.7, 4), 0), fine = wrap((uu, s) => fbm(uu * 110 + s, v * 30, 5.1, 3), 3);
    const groove = Math.pow(1 - Math.abs(wrap((uu, s) => fbm(uu * 17 + s, v * 1.1, 2.2, 3), 7) - 0.5) * 2, 9);        // dark vertical fissures
    const ledge = Math.pow(Math.abs(Math.sin(v * 30 + fbm(u * 4, v * 3, 9.2, 2) * 7)), 22);                            // thin bedding lines
    let c = 0.55 + (flutes - 0.5) * 0.9 + (fine - 0.5) * 0.34 - groove * 0.3 - ledge * 0.03;
    c = clamp(c, 0.1, 1) * 255; const o = (y * w + x) * 4; d[o] = c; d[o + 1] = c; d[o + 2] = c; d[o + 3] = 255;
  }
  g.putImageData(img, 0, 0);
}, { repeat: true, aniso: 8 });
