// The controls are panes of thick glass lying on the picture. The glass itself (what it bends, its colour, its shadow) is drawn
// by the last step of the picture (post.js); here is where each pane lies, how it gives under a finger, the light that follows
// the pointer across it, and the amber lens that slides along the bar to the view you are in.
export function makeGlass({ post, canvas, bar, hint, buttons, still }) {
  const NG = buttons.length + 3;      // the bar, the hint, the buttons, and the lens (last, so it lies on the bar)
  const lens = document.createElement('i'); lens.className = 'lens pane'; lens.setAttribute('aria-hidden', 'true'); bar.prepend(lens);
  const U = post.last.uniforms, spring = (k, c, x = 0) => ({ x, v: 0, to: x, k, c }), move = (s, dt) => { s.v += ((s.to - s.x) * s.k - s.v * s.c) * dt; s.x += s.v * dt; };
  const pane = (el, give) => ({ el, give, press: spring(420, 19), glow: spring(90, 19), rose: spring(120, 22), at: [0, 0] });
  const panes = [pane(bar, 0.018), pane(hint, 0), ...buttons.map((b) => pane(b, 0.09)), pane(lens, 0)], L = panes[NG - 1], x = spring(210, 23), w = spring(260, 27), lift = spring(170, 22); let first = true, was = null;
  for (const p of panes) { if (p.el === hint || p.el === lens) continue; const e = p.el, at = (ev) => { p.at = [ev.clientX, ev.clientY]; };
    e.addEventListener('pointerenter', (ev) => { at(ev); p.glow.to = ev.pointerType === 'mouse' ? 0.6 : 0; }); e.addEventListener('pointermove', at);
    e.addEventListener('pointerdown', (ev) => { at(ev); p.press.to = 1; p.glow.to = 1; }); const off = (ev) => { p.press.to = 0; p.glow.to = ev.type === 'pointerup' && ev.pointerType === 'mouse' ? 0.6 : 0; }; for (const k of ['pointerup', 'pointercancel', 'pointerleave']) e.addEventListener(k, off); }
  addEventListener('blur', () => panes.forEach((p) => { p.press.to = 0; p.glow.to = 0; }));
  const api = { panes, lens, NG,
    // a pane answers when its key is pressed, or when the water itself was touched
    pulse(el) { const p = panes.find((q) => q.el === el); if (p && !still) p.press.v = Math.max(p.press.v, 11); },
    settle() { first = true; api.update(0); },
    update(dt) { const b = bar.querySelector('[aria-pressed="true"]'), k = canvas.width / Math.max(1, canvas.clientWidth), H = canvas.clientHeight; if (!b) return;
      x.to = b.offsetLeft + b.offsetWidth / 2; w.to = b.offsetWidth; lift.to = panes[0].press.to * 0.5; if (first || still) { x.x = x.to; w.x = w.to; x.v = w.v = 0; lift.x = 0; } else if (was && was !== b) lift.v += 9; was = b;
      for (const p of panes) p.rose.to = p === L || p.el.classList.contains('busy') ? 1 : 0; if (first || still) for (const p of panes) { p.rose.x = p.rose.to; p.rose.v = 0; } first = false;
      for (let left = Math.min(dt, 0.1); left > 1e-5; left -= 1 / 240) { const h = Math.min(left, 1 / 240); move(x, h); move(w, h); move(lift, h); for (const p of panes) { move(p.press, h); move(p.glow, h); move(p.rose, h); } }
      // the lens: drawn out along its way while it travels, and raised a little clear of the bar
      const run = Math.min(1, Math.abs(x.v) / 900), up = Math.max(0, Math.min(1, lift.x)), lw = w.x * (1 + 0.16 * run) + 8 * up, lh = b.offsetHeight * (1 - 0.06 * run) + 8 * up, s = `${lw.toFixed(2)},${lh.toFixed(2)},${x.x.toFixed(2)}`;
      if (s !== api.s) { api.s = s; lens.style.width = lw.toFixed(2) + 'px'; lens.style.height = lh.toFixed(2) + 'px'; lens.style.translate = `${(x.x - lw / 2).toFixed(2)}px ${(b.offsetTop + (b.offsetHeight - lh) / 2).toFixed(2)}px`; }
      for (const p of panes) if (p.give && !still) { const q = (1 + p.give * p.press.x).toFixed(4); if (q !== p.q) { p.q = q; p.el.style.scale = q === '1.0000' ? '' : q; } }
      U.uPane.value = k; panes.forEach((p, i) => { const r = p.el.getBoundingClientRect(), o = r.width < 3 ? 0 : p.el === hint ? +getComputedStyle(hint).opacity : 1; U.uGlass.value[i].set((r.left + r.width / 2) * k, (H - r.top - r.height / 2) * k, r.width / 2 * k, r.height / 2 * k);
        U.uGlassP.value[i].set(Math.min(r.width, r.height) / 2 * k, o, Math.max(0, Math.min(1, p.rose.x)), p === L ? Math.max(run, up) : Math.max(0, Math.min(1, p.press.x))); U.uGlassT.value[i].set(p.at[0] * k, (H - p.at[1]) * k, Math.max(0, p.glow.x)); }); } };
  return api;
}
