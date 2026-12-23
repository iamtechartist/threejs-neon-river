// The sound of the river at night, all made here: water along the hull, a slow warm chord under it, the pole's stroke, a
// small bell when a drop of light falls from a thread, the splash of a fish, and the ray's long call when it is called down.
// Nothing plays before the visitor's first click (the Enter button, or the sound button).
import * as THREE from 'three';

const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12), clamp = (x, a, b) => Math.min(b, Math.max(a, x));
// E minor, with the ninth and the sixth for colour. Four chords, each held a long while
const CHORDS = [[40, 52, 59, 66, 71, 79], [36, 48, 55, 64, 67, 76], [43, 50, 59, 62, 69, 78], [38, 50, 57, 64, 66, 73]];
const BELLS = [76, 79, 83, 86, 88, 91, 95];
export function makeSound(camera) {
  let ctx = null, master = null, wet = null, dry = null, padBus = null, wash = null, chord = 0, nextChord = 0, lastTing = 0, bell = 0;
  const v = new THREE.Vector3(), api = { on: false };
  const noise = (sec, colour) => { const b = ctx.createBuffer(1, Math.round(ctx.sampleRate * sec), ctx.sampleRate), d = b.getChannelData(0); let q = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; if (colour) { q = (q + 0.02 * w) / 1.02; d[i] = q * 3.2; } else d[i] = w; } const X = 2000; if (colour) for (let i = 0; i < X; i++) { const k = i / X; d[i] = d[i] * k + d[d.length - X + i] * (1 - k); } return b; };
  function begin() { ctx = new (window.AudioContext || window.webkitAudioContext)(); master = ctx.createGain(); master.gain.value = 0; const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; master.connect(comp).connect(ctx.destination);
    dry = ctx.createGain(); dry.gain.value = 0.8; dry.connect(master);
    // open air over water: a long soft tail
    const len = Math.round(ctx.sampleRate * 4.2), ir = ctx.createBuffer(2, len, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < len; i++) { const t = i / len, a = 0.1 + 0.6 * t; lp += ((Math.random() * 2 - 1) - lp) * (1 - a * 0.9); d[i] = lp * Math.pow(1 - t, 3.2) * (i < 600 ? i / 600 : 1); } }
    const conv = ctx.createConvolver(); conv.buffer = ir; wet = ctx.createGain(); wet.gain.value = 0.45; wet.connect(conv).connect(master);
    padBus = ctx.createBiquadFilter(); padBus.type = 'lowpass'; padBus.frequency.value = 900; padBus.Q.value = 0.5; const pg = ctx.createGain(); pg.gain.value = 0.5; padBus.connect(pg); pg.connect(dry); pg.connect(wet);
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 0.045; lg.gain.value = 320; lfo.connect(lg).connect(padBus.frequency); lfo.start();
    // water along the hull: low noise that swells with each stroke
    const nb = noise(3.4, true), src = ctx.createBufferSource(); src.buffer = nb; src.loop = true; src.loopEnd = nb.duration - 2000 / ctx.sampleRate; const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 520; f.Q.value = 0.35; wash = ctx.createGain(); wash.gain.value = 0.2; src.connect(f).connect(wash).connect(dry); wash.connect(wet); src.start();
    const hi = ctx.createBufferSource(); hi.buffer = nb; hi.loop = true; hi.loopEnd = src.loopEnd; hi.playbackRate.value = 1.7; const hf = ctx.createBiquadFilter(); hf.type = 'highpass'; hf.frequency.value = 2400; const hg = ctx.createGain(); hg.gain.value = 0.035; hi.connect(hf).connect(hg).connect(dry); hi.start();
    nextChord = ctx.currentTime + 0.1; }
  function hold() { const t = ctx.currentTime, notes = CHORDS[chord % CHORDS.length], LEN = 14.4; chord++; nextChord = t + LEN;
    notes.forEach((m, i) => { const g = ctx.createGain(), lvl = (i < 2 ? 0.07 : 0.03) * (i === 5 ? 0.55 : 1); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(lvl, t + 5); g.gain.setValueAtTime(lvl, t + LEN - 1); g.gain.linearRampToValueAtTime(0, t + LEN + 6); g.connect(padBus);
      for (const det of [-7, 7]) { const o = ctx.createOscillator(); o.type = i < 2 ? 'sine' : 'sawtooth'; o.frequency.value = NOTE(m); o.detune.value = det + (i % 2 ? 2 : -2); o.connect(g); o.start(t); o.stop(t + LEN + 6.2); } }); }
  // where a thing sits for the ear: how loud, and how far left or right
  function ear(x, y, z) { v.set(x, y, z).applyMatrix4(camera.matrixWorldInverse); const d = v.length(); return { g: 1 / (1 + d * d / 90), pan: clamp(v.x / (d + 1.5), -0.85, 0.85) }; }
  function ting(f, gain, pan, when = 0, decay = 1.8) { if (!api.on || !ctx || gain < 0.0015) return; const t = ctx.currentTime + when; if (!when) { if (t - lastTing < 0.03) return; lastTing = t; }
    const p = ctx.createStereoPanner(); p.pan.value = pan; p.connect(dry); const s = ctx.createGain(); s.gain.value = 1.0; p.connect(s); s.connect(wet);
    [[1, 1, 1], [2.0, 0.3, 0.6], [3.01, 0.16, 0.35], [5.2, 0.06, 0.2]].forEach(([r, a, dk]) => { if (f * r > 15000) return; const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f * r; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain * a, t + 0.005); g.gain.exponentialRampToValueAtTime(gain * a * 0.001, t + decay * dk + 0.05); o.connect(g).connect(p); o.start(t); o.stop(t + decay * dk + 0.1); }); }
  function hiss(gain, pan, type, freq, len, q = 0.7, attack = 0.01) { const t = ctx.currentTime, nb = noise(len), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] *= Math.pow(1 - i / d.length, 2.2);
    const s = ctx.createBufferSource(); s.buffer = nb; const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + attack); const p = ctx.createStereoPanner(); p.pan.value = pan; s.connect(f).connect(g).connect(p); p.connect(dry); p.connect(wet); s.start(t); return f; }
  Object.assign(api, {
    // on: starts the sound if it never started (inside the click that asks for it)
    setOn(on) { if (on && !ctx) { try { begin(); } catch { return; } } if (!ctx) return; api.on = on; if (on) ctx.resume(); master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setTargetAtTime(on ? 0.9 : 0, ctx.currentTime, on ? 0.5 : 0.08); },
    // speed: the boat's, as a share of its steady speed
    update(speed = 1) { if (!api.on || !ctx) return; if (ctx.currentTime > nextChord - 0.05) hold(); wash.gain.setTargetAtTime(0.2 * (0.7 + 3.2 * Math.max(0, speed - 0.9)), ctx.currentTime, 0.25); },
    // the pole goes through the water
    stroke(x, z) { if (!api.on || !ctx) return; const e = ear(x, 0, z), f = hiss(0.16 * e.g + 0.03, e.pan, 'bandpass', 700, 1.5, 0.8, 0.35); f.frequency.setValueAtTime(500, ctx.currentTime); f.frequency.linearRampToValueAtTime(1300, ctx.currentTime + 1.1); },
    // a drop of light falls into the river
    chime(x, z) { if (!api.on || !ctx) return; const e = ear(x, 0, z), n = BELLS[(bell = (bell + 2 + Math.floor(Math.random() * 3)) % BELLS.length)]; ting(NOTE(n), 0.2 * e.g + 0.012, e.pan, 0, 2.4); ting(NOTE(n + 7), 0.07 * e.g + 0.004, e.pan, 0.09, 1.6); },
    // a touch on the water
    drip(x, z, k = 1) { if (!api.on || !ctx) return; const e = ear(x, 0, z), t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(), p = ctx.createStereoPanner(); p.pan.value = e.pan; o.frequency.setValueAtTime(520, t); o.frequency.exponentialRampToValueAtTime(1250, t + 0.07); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime((0.3 * e.g + 0.03) * k, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.22); o.connect(g).connect(p); p.connect(dry); p.connect(wet); o.start(t); o.stop(t + 0.25); hiss((0.05 * e.g + 0.006) * k, e.pan, 'highpass', 3000, 0.18); },
    // a fish leaves the water, or comes back to it
    splash(x, z, k = 1) { if (!api.on || !ctx) return; const e = ear(x, 0, z); hiss((0.06 * e.g + 0.004) * k, e.pan, 'bandpass', 950, 0.38, 0.8, 0.03); api.drip(x, z, 0.14 * k); },      // kept low: a soft plip under the river's wash, not an event
    // the forest answers the ray: a chord of bells that climbs and spreads to both sides, under everything else
    surge() { if (!api.on || !ctx) return; [64, 71, 76, 79, 83, 88, 91].forEach((m, i) => ting(NOTE(m), 0.075 - 0.006 * i, (i % 2 ? 1 : -1) * (0.15 + 0.1 * i), 0.05 + i * 0.17, 4.2)); },
    // the ray's wingtip in the water
    skim(x, z) { if (!api.on || !ctx) return; const t = ctx.currentTime; if (t - (api.lastSkim || 0) < 0.09) return; api.lastSkim = t; const e = ear(x, 0, z); hiss(0.12 * e.g + 0.01, e.pan, 'highpass', 2200, 0.3, 0.7, 0.02); },
    // the ray's call: two voices a fifth apart that rise, hold and fall away, with a slow waver
    call() { if (!api.on || !ctx) return; const t = ctx.currentTime, p = ctx.createGain(); p.gain.value = 1; p.connect(dry); p.connect(wet); const s = ctx.createGain(); s.gain.value = 1.2; p.connect(s); s.connect(wet);
      [[52, 0.2], [59, 0.13], [64, 0.05]].forEach(([m, lvl], i) => { const o = ctx.createOscillator(), g = ctx.createGain(), f0 = NOTE(m); o.type = i ? 'sine' : 'triangle'; o.frequency.setValueAtTime(f0 * 0.84, t); o.frequency.exponentialRampToValueAtTime(f0 * 1.12, t + 1.5); o.frequency.exponentialRampToValueAtTime(f0, t + 2.6); o.frequency.exponentialRampToValueAtTime(f0 * 0.7, t + 5.6);
        const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = 4.2 + i; lg.gain.value = f0 * 0.012; l.connect(lg).connect(o.frequency); l.start(t); l.stop(t + 6);
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(lvl, t + 0.9); g.gain.setValueAtTime(lvl, t + 2.6); g.gain.exponentialRampToValueAtTime(0.0005, t + 5.8); o.connect(g).connect(p); o.start(t); o.stop(t + 6); });
      [83, 88, 90, 95].forEach((m, i) => ting(NOTE(m), 0.05, (i % 2 ? 0.4 : -0.4), 1.2 + i * 0.28, 2.6)); },
  });
  return api;
}
