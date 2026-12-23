// The picture's last steps. The scene is drawn into a sheet that holds light brighter than white, with 4 samples a pixel; then bloom over six sizes (the
// light of the veins, the lantern and the ray spreads into the air), a filmic curve that keeps colour in the bright lines,
// a vignette, and the panes of glass the buttons are made of.
import * as THREE from 'three';
import { hdr } from './util.js';
const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
export function makePost(renderer, { phone, panes = 5 }) {
  const NG = panes;      // panes of glass (glass.js places them)
  const o = { ...hdr(renderer), minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
  const rt = new THREE.WebGLRenderTarget(4, 4, { ...o, depthBuffer: true, samples: phone ? 2 : 4 }), NL = 6, down = Array.from({ length: NL }, () => new THREE.WebGLRenderTarget(4, 4, o)), up = Array.from({ length: NL - 1 }, () => new THREE.WebGLRenderTarget(4, 4, o));
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), qs = new THREE.Scene(); quad.frustumCulled = false; qs.add(quad);
  const mat = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: 'precision highp float; varying vec2 vUv;\n' + fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false });
  const V2 = () => ({ value: new THREE.Vector2(1, 1) });
  const first = mat(`uniform sampler2D tA; uniform vec2 uTexel; void main() { vec3 c = vec3(0.0); float w = 0.0; for (int y = -1; y <= 1; y += 2) for (int x = -1; x <= 1; x += 2) { vec3 s = min(textureLod(tA, vUv + vec2(x, y) * uTexel, 0.0).rgb, vec3(40.0)); if (!(s.r >= 0.0 && s.g >= 0.0 && s.b >= 0.0)) s = vec3(0.0); float k = 1.0 / (1.0 + max(s.r, max(s.g, s.b))); c += s * k; w += k; } c = c / w; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(0.55, 1.9, l), 1.0); }`, { tA: { value: rt.texture }, uTexel: V2() });
  const dn = mat(`uniform sampler2D tA; uniform vec2 uTexel; void main() { vec3 c = textureLod(tA, vUv, 0.0).rgb * 4.0; c += textureLod(tA, vUv + uTexel * vec2(1, 1), 0.0).rgb + textureLod(tA, vUv + uTexel * vec2(-1, 1), 0.0).rgb + textureLod(tA, vUv + uTexel * vec2(1, -1), 0.0).rgb + textureLod(tA, vUv - uTexel, 0.0).rgb; gl_FragColor = vec4(c / 8.0, 1.0); }`, { tA: { value: null }, uTexel: V2() });
  const upm = mat(`uniform sampler2D tA, tB; uniform vec2 uTexel; uniform float uK; void main() { vec3 c = vec3(0.0); c += (textureLod(tA, vUv + uTexel * vec2(1, 1), 0.0).rgb + textureLod(tA, vUv + uTexel * vec2(-1, 1), 0.0).rgb + textureLod(tA, vUv + uTexel * vec2(1, -1), 0.0).rgb + textureLod(tA, vUv - uTexel, 0.0).rgb) * 2.0; c += textureLod(tA, vUv + uTexel * vec2(2, 0), 0.0).rgb + textureLod(tA, vUv - uTexel * vec2(2, 0), 0.0).rgb + textureLod(tA, vUv + uTexel * vec2(0, 2), 0.0).rgb + textureLod(tA, vUv - uTexel * vec2(0, 2), 0.0).rgb; gl_FragColor = vec4(c / 12.0 * uK + textureLod(tB, vUv, 0.0).rgb, 1.0); }`, { tA: { value: null }, tB: { value: null }, uTexel: V2(), uK: { value: 0.9 } });
  const last = mat(`uniform sampler2D tA, tBloom; uniform vec2 uSize; uniform float uBloom, uExp, uSat, uVig, uVeil;
    vec3 film(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
    vec3 finish(vec3 c, vec2 uv) { vec2 q = uv - vec2(0.5, 0.5); q.x *= min(uSize.x / uSize.y, 1.9) * 0.62; c *= 1.0 - uVig * smoothstep(0.10, 0.62, dot(q, q) * 1.45); c = mix(c, vec3(0.008, 0.006, 0.03), uVeil);
      c = max(c, 0.0) * uExp; float l0 = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(vec3(l0), c, uSat); c = film(max(c, 0.0)); return clamp(c, 0.0, 1.0); }
    // ----- the buttons are panes of thick glass -----
    // uGlass: middle and half size (px). uGlassP: corner radius, how present, how rose, how raised. uGlassT: the pointer on it, its light. uPane: px of the picture per CSS px
    uniform vec4 uGlass[NG], uGlassP[NG]; uniform vec3 uGlassT[NG]; uniform float uPane, uSolid;
    float sdBox(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
    vec3 look(vec2 uv) { uv = clamp(uv, vec2(0.001), vec2(0.999)); vec3 c = textureLod(tA, uv, 0.0).rgb + textureLod(tBloom, uv, 0.0).rgb * uBloom; if (!(c.r >= 0.0 && c.g >= 0.0 && c.b >= 0.0)) c = vec3(0.0); return finish(c, uv); }
    vec3 glass(vec3 c) { for (int i = 0; i < NG; i++) { vec4 g = uGlass[i], q = uGlassP[i]; if (q.y < 0.004) continue; vec2 p = gl_FragCoord.xy - g.xy; if (abs(p.x) > g.z + 26.0 * uPane || abs(p.y) > g.w + 26.0 * uPane) continue;
        float r = min(q.x, min(g.z, g.w)), d = sdBox(p, g.zw, r); bool lens = i == NG - 1;
        if (d < 0.6) { vec2 e = vec2(1.0, 0.0), n = vec2(sdBox(p + e.xy, g.zw, r) - sdBox(p - e.xy, g.zw, r), sdBox(p + e.yx, g.zw, r) - sdBox(p - e.yx, g.zw, r)); n /= max(length(n), 1e-4);
          // the pane's edge is rounded over this band. Its slope there, and Snell's law for glass, say how far aside the picture is seen
          float band = min(r, 19.0 * uPane), k = 1.0 - clamp(-d / band, 0.0, 1.0), k4 = k * k * k * k, slope = k * k * k * pow(max(1.0 - k4, 0.004), -0.75), ai = atan(slope * 1.25), ar = asin(sin(ai) / 1.5), bend = tan(ai - ar);
          vec2 off = (-n * bend * (1.0 + pow(max(1.0 - k4, 0.0), 0.25)) * band * (1.65 + 0.5 * q.w) - p * (0.06 + 0.07 * q.w)) / uSize, tx = uPane / uSize; float rad = mix(lens ? 1.8 : 2.7, 0.7, min(1.0, bend * 1.6)); vec3 s = look(vUv + off); float w = 1.0;
          for (int j = 1; j < TAPS; j++) { float a = float(j) * 2.39996, t = sqrt(float(j) / float(TAPS)); s += look(vUv + off + vec2(cos(a), sin(a)) * t * rad * tx); w += 1.0; } s /= w;
          if (bend > 0.03) { float m = min(1.0, bend * 2.2) * 0.85; s.r = mix(s.r, look(vUv + off * 0.84).r, m); s.b = mix(s.b, look(vUv + off * 1.18).b, m); }          // the colours part a little at the rim
          float l = dot(s, vec3(0.2126, 0.7152, 0.0722)); vec3 clear = s * 1.12 + 0.02 * (1.0 - q.w);
          s = max(mix(vec3(l), s, 1.22), 0.0) * (0.165 / (l + 0.165)) * mix(1.0, 1.6, min(1.0, bend * 1.4)) + vec3(0.006, 0.006, 0.016);          // smoked: bright things behind are held down but keep their colour, so white words always read
          s = mix(s, vec3(0.014, 0.012, 0.034), uSolid * 0.9); s = mix(s, mix(clear, vec3(1.0, 0.70, 0.30), 0.60 - 0.47 * q.w * float(lens) + 0.3 * uSolid), q.z);
          vec3 t3 = uGlassT[i]; vec2 tp = (gl_FragCoord.xy - t3.xy) / (30.0 * uPane); s += vec3(1.0, 0.93, 0.85) * t3.z * exp(-dot(tp, tp)) * 0.055;
          float rim = smoothstep(-2.6 * uPane, -0.3 * uPane, d), hi = max(dot(n, vec2(-0.50, 0.86)), 0.0), lo = max(dot(n, vec2(0.50, -0.86)), 0.0); s += vec3(1.0, 0.96, 0.9) * (rim * (0.015 + 0.30 * hi * hi + 0.16 * lo * lo * lo) + 0.06 * min(1.0, bend) * hi);
          c = mix(c, s, q.y * smoothstep(0.6, -0.6, d)); }
        else { float sh = exp(-max(sdBox(p + vec2(0.0, 4.0 * uPane), g.zw, r), 0.0) / (8.0 * uPane)); c *= 1.0 - (lens ? 0.16 + 0.2 * q.w : 0.30) * q.y * sh; } }
      return c; }
    void main() { vec3 c = textureLod(tA, vUv, 0.0).rgb; if (!(c.r >= 0.0 && c.g >= 0.0 && c.b >= 0.0)) c = vec3(0.0);
      c += textureLod(tBloom, vUv, 0.0).rgb * uBloom; c = glass(finish(c, vUv)); c = mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453); gl_FragColor = vec4(c + (n - 0.5) / 255.0, 1.0); }`,
    { tA: { value: rt.texture }, tBloom: { value: up[0].texture }, uSize: V2(), uBloom: { value: 0.36 }, uExp: { value: 1.0 }, uSat: { value: 1.12 }, uVig: { value: 0.40 }, uVeil: { value: 0 },
      uPane: { value: 1 }, uSolid: { value: 0 }, uGlass: { value: Array.from({ length: NG }, () => new THREE.Vector4()) }, uGlassP: { value: Array.from({ length: NG }, () => new THREE.Vector4()) }, uGlassT: { value: Array.from({ length: NG }, () => new THREE.Vector3()) } }); last.defines = { NG, TAPS: phone ? 9 : 14 };
  { const m = matchMedia('(prefers-reduced-transparency: reduce)'), f = () => { last.uniforms.uSolid.value = m.matches ? 1 : 0; }; f(); m.addEventListener?.('change', f); }
  const pass = (m, t) => { quad.material = m; renderer.setRenderTarget(t); renderer.render(qs, cam); };
  return { rt, last, upm, first,
    setSize(w, h) { rt.setSize(w, h); last.uniforms.uSize.value.set(w, h); first.uniforms.uTexel.value.set(1 / w, 1 / h); let a = w, b = h; for (let i = 0; i < NL; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); down[i].setSize(a, b); if (i < NL - 1) up[i].setSize(a, b); } },
    render(scene, camera) { renderer.setRenderTarget(rt); renderer.render(scene, camera);
      pass(first, down[0]); for (let i = 1; i < NL; i++) { dn.uniforms.tA.value = down[i - 1].texture; dn.uniforms.uTexel.value.set(1 / down[i - 1].width, 1 / down[i - 1].height); pass(dn, down[i]); }
      for (let i = NL - 2; i >= 0; i--) { const s = i === NL - 2 ? down[NL - 1] : up[i + 1]; upm.uniforms.tA.value = s.texture; upm.uniforms.tB.value = down[i].texture; upm.uniforms.uTexel.value.set(0.5 / s.width, 0.5 / s.height); pass(upm, up[i]); } pass(last, null); } };
}
