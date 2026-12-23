// Techartist loader control. The markup and CSS are in index.html, so this only drives it: progress(0..1), message(text), done().
const el = () => document.getElementById('ta-loader');
// the focus ring is for people on the keyboard: ready() focuses Enter, which would draw it for everyone
addEventListener('keydown', (ev) => { const e = el(); if (e && !ev.metaKey && !ev.ctrlKey && !ev.altKey) e.classList.add('ta-keys'); });
export const loader = {
  progress(p) { const e = el(); if (!e) return; const v = Math.max(0, Math.min(1, p)); e.classList.remove('ta-wait'); e.style.setProperty('--ta-p', v.toFixed(3)); const n = e.querySelector('.ta-pct'); if (n) n.textContent = Math.round(v * 100) + '%'; },
  message(text) { const m = document.getElementById('loadMsg'); if (m) m.textContent = text; },
  // fade out; the loader takes no clicks while fading (a fading loader that keeps pointer-events swallows the first click)
  done() { const e = el(); if (!e) return; e.style.setProperty('--ta-p', '1'); e.classList.add('ta-done'); setTimeout(() => e.remove(), 1200); },
  // Enter gate (demos with sound): show Enter + "Enter without sound"; the click is the gesture that unlocks audio.
  // onEnter(withSound) runs inside the click, then the loader fades. ?skip in the URL enters at once, muted (tests);
  // ?skip&sound enters with sound (offline audio captures, where no gesture is needed).
  ready(onEnter) {
    const e = el(); if (!e) { onEnter(false); return; }
    const go = (withSound) => { removeEventListener('keydown', key); try { onEnter(withSound); } finally { loader.done(); } };
    const key = (ev) => { if (ev.key === 'Enter' && !ev.target.closest?.('.ta-quiet')) {   /* on "without sound" the key presses that button (it used to turn sound on) */ ev.preventDefault(); go(true); } };
    if (/[?&]skip\b/.test(location.search) || !e.querySelector('.ta-enter')) { go(/[?&]sound\b/.test(location.search)); return; }
    e.style.setProperty('--ta-p', '1'); e.classList.remove('ta-wait'); e.classList.add('ta-ready');
    const b = e.querySelector('.ta-enter'); if (!b.querySelector('span')) { const w = document.createElement('span'); w.append(...b.childNodes); b.append(w); }   // a piece that writes the word in another language: the ball needs it in a span
    e.querySelector('.ta-enter').addEventListener('click', () => go(true), { once: true });
    e.querySelector('.ta-quiet').addEventListener('click', () => go(false), { once: true });
    // the ball rolls as the pointer goes down: the click itself starts the scene, which can hold the page for a second
    b.addEventListener('pointerdown', () => e.classList.add('ta-press'));
    for (const n of ['pointerleave', 'pointercancel']) b.addEventListener(n, () => e.classList.remove('ta-press'));
    addEventListener('keydown', key);
    e.querySelector('.ta-enter').focus({ preventScroll: true });
  },
};
