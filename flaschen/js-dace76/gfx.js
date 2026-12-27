// Renderer, Güte-Stufen, Spiegelung im Boden (planar reflection) und Nachbearbeitung:
// HDR-Bild mit MSAA, bloom in zwei Größen, shockwave refraction, heat haze, radial motion blur, chromatic aberration, color grading, vignette
import * as THREE from '../lib/three.module.min.js';
import { clamp, damp } from './util.js';
export const GUETE = {
  low: { px: 1, post: false, schatten: 0, spiegel: 0, fell: 0, fx: .45, msaa: 0, volu: false },
  mid: { px: 1.5, post: true, schatten: 1024, spiegel: .35, fell: 8, fx: .8, msaa: 2, volu: true },
  high: { px: 2, post: true, schatten: 2048, spiegel: .55, fell: 18, fx: 1, msaa: 4, volu: true },
};
// Leistungs-Leiter: [Auflösung, Sparstufe]. Sparstufe 1 und 2 schalten Teures ab, ohne Shader neu zu übersetzen, 3 rechnet wie "low"
const LEITER = [[1, 0], [.85, 0], [.72, 0], [.72, 1], [.62, 1], [.62, 2], [.52, 2], [.8, 3], [.62, 3], [.48, 3], [.36, 3]], KLEINSTE = 6, LS = 'pfandkampf_leistung';
const spar = (q, n) => (n === 0 ? q : n === 1 ? { ...q, spiegel: Math.min(q.spiegel, .3), msaa: Math.min(q.msaa, 2), fell: Math.min(q.fell, 8) } : n === 2 ? { ...q, spiegel: 0, msaa: 0, fell: Math.min(q.fell, 5), volu: false, halbS: true } : { ...GUETE.low, px: q.px });
const QV = 'varying vec2 vU; void main(){ vU = uv; gl_Position = vec4(position.xy, 0., 1.); }';
export class Gfx {
  constructor(cv, q) {
    this.cv = cv; this.r = new THREE.WebGLRenderer({ canvas: cv, antialias: q === 'low', powerPreference: 'high-performance', alpha: false }); this.r.toneMapping = THREE.ACESFilmicToneMapping; this.r.toneMappingExposure = 1; this.r.shadowMap.type = THREE.PCFSoftShadowMap; this.r.info.autoReset = false;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(32, 1, .1, 120); this.shake = new THREE.Vector3(); this.wellen = [0, 1, 2].map(() => new THREE.Vector4(0, 0, 9, 0)); this.wi = 0; this.rad = 0; this.radC = new THREE.Vector2(.5, .5); this.ca = 0; this.sat = 1; this.dunkel = 0; this.blitz = 0; this.blitzF = new THREE.Color(1, 1, 1); this.hitze = 0; this.skal = 1; this.zeit = 0; this.fps = 60; this.langs = 0;
    this.q2 = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null); this.q2.frustumCulled = false; this.qs = new THREE.Scene(); this.qs.add(this.q2); this.qc = new THREE.Camera();
    const u = (v) => ({ value: v }); this.mHell = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: u(null), p: u(new THREE.Vector2()), k: u(1) }, vertexShader: QV, fragmentShader: `varying vec2 vU; uniform sampler2D t; uniform vec2 p; uniform float k; void main(){ vec3 c = vec3(0.); for(int i = 0; i < 4; i++){ vec2 o = vec2(i & 1, i >> 1)*2. - 1.; vec3 s = min(texture2D(t, vU + o*p).rgb, vec3(12.)); c += s; } c *= .25; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(k > .5 ? c*smoothstep(.95, 2.2, l) : c, 1.); }` });
    this.mBlur = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: u(null), d: u(new THREE.Vector2()) }, vertexShader: QV, fragmentShader: 'varying vec2 vU; uniform sampler2D t; uniform vec2 d; void main(){ vec3 c = texture2D(t, vU).rgb*.227; c += (texture2D(t, vU + d*1.385).rgb + texture2D(t, vU - d*1.385).rgb)*.316; c += (texture2D(t, vU + d*3.23).rgb + texture2D(t, vU - d*3.23).rgb)*.0703; gl_FragColor = vec4(c, 1.); }' });
    this.mEnd = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: u(null), b1: u(null), b2: u(null), asp: u(1), W: u(this.wellen), rad: u(0), radC: u(this.radC), ca: u(0), sat: u(1), dk: u(0), bz: u(0), bf: u(this.blitzF), T: u(0), hz: u(0), ton: u(new THREE.Vector3(1, 1, 1)), schw: u(new THREE.Vector3(0, 0, 0)) }, vertexShader: QV, fragmentShader: `varying vec2 vU; uniform sampler2D t, b1, b2; uniform float asp, rad, ca, sat, dk, bz, T, hz; uniform vec2 radC; uniform vec4 W[3]; uniform vec3 bf, ton, schw;
float h(vec2 p){ return fract(sin(dot(p, vec2(12.99, 78.23)))*43758.5); }
vec3 aces(vec3 x){ x *= .62; return clamp((x*(2.51*x + .03))/(x*(2.43*x + .59) + .14), 0., 1.); }
void main(){ vec2 uv = vU;
 for(int i = 0; i < 3; i++) if(W[i].w > .001){ vec2 d = (uv - W[i].xy)*vec2(asp, 1.); float r = length(d), k = (r - W[i].z)/.055; uv -= d/max(r, .001)*exp(-k*k)*W[i].w*vec2(1./asp, 1.); }
 if(hz > .001) uv += hz*vec2(sin(uv.y*60. + T*7.)*.0016, cos(uv.x*48. - T*6.)*.0012)*smoothstep(.75, .2, uv.y);
 vec3 c; vec2 dr = uv - radC; if(rad > .001){ c = vec3(0.); float j = h(vU*917. + T); for(int i = 0; i < 9; i++){ float f = (float(i) + j)/9.; c += texture2D(t, uv - dr*rad*f*smoothstep(.05, .5, length(dr))).rgb; } c /= 9.; } else c = texture2D(t, uv).rgb;
 if(ca > .0005){ vec2 o = (uv - .5)*ca; c.r = mix(c.r, texture2D(t, uv + o).r, .85); c.b = mix(c.b, texture2D(t, uv - o).b, .85); }
 c += texture2D(b1, uv).rgb*.42 + texture2D(b2, uv).rgb*.34; c *= ton; c = mix(c, bf*3., bz);
 vec2 v = (vU - .5)*vec2(min(asp, 1.6)*.72, 1.); c *= 1. - smoothstep(.30, .95, length(v))*(.55 + dk*.4); c *= 1. - dk*.55;
 c = aces(c); float l = dot(c, vec3(.3, .59, .11)); c = mix(vec3(l), c, sat); c = c + schw*(1. - l)*(1. - l); c = pow(clamp(c, 0., 1.), vec3(1./2.2)); c += (h(vU*T + 3.1) - .5)*.018; gl_FragColor = vec4(c, 1.); }` });
    // Eingebaute Laptop-Grafik: weniger MSAA und kleiner anfangen, regel() geht hoch, wenn Luft ist
    const gl = this.r.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info'), n = String(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); this.klein = /Intel|Radeon\(TM\) Graphics|Vega \d+ Graphics/i.test(n) && !/Arc\(TM\) [AB]\d/i.test(n);
    this.weich = /SwiftShader|llvmpipe|Basic Render|Software/i.test(n); this.voll = new URLSearchParams(location.search).has('voll'); this.guete(q); addEventListener('resize', () => this.mass()); this.mass();
  }
  guete(n) { this.name = n; this.basis = { ...GUETE[n] }; if (this.klein) Object.assign(this.basis, { msaa: Math.min(this.basis.msaa, 2), spiegel: Math.min(this.basis.spiegel, .35), fell: Math.min(this.basis.fell, 10) }); this.oben = n === 'low' ? 7 : 0; let i = this.weich ? 9 : this.klein ? 2 : 0; try { const g = JSON.parse(localStorage.getItem(LS) || 'null'); if (g && g.q === n && LEITER[g.i | 0]) i = g.i | 0; } catch (e) { /* neu */ } if (this.voll) i = 0; this.deckel = 0; this.F = []; this.gut = 0; this.reihe = null; this.fest = false; this.q = null; this.sprosse(Math.max(this.oben, i)); }
  // Eine Sprosse der Leiter einstellen. Nur der Wechsel von und zu Stufe 3 übersetzt Shader neu
  sprosse(i) {
    this.li = i; const [k, n] = LEITER[i], alt = this.q; this.q = spar(this.basis, n); this.skal = this.name === 'low' && i === 7 ? 1 : k; this.r.shadowMap.enabled = !!this.q.schatten; this.r.shadowMap.autoUpdate = !this.q.halbS; this.r.shadowMap.needsUpdate = true; this.r.toneMapping = this.q.post ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping;
    if (!alt || !!alt.post !== !!this.q.post) this.scene.traverse((o) => { if (o.material) for (const m of [].concat(o.material)) m.needsUpdate = true; }); this.F.length = 0; this.warte = 12; this.mass();
  }
  mass() {
    const w = innerWidth, h = innerHeight, p0 = Math.min(devicePixelRatio || 1, this.q.px), p = Math.min(p0, Math.sqrt((this.klein ? 2.1e6 : 3.7e6) / (w * h))) * this.skal; /* 4K-Schirme: Deckel für die Bildpunkte */ this.w = w; this.h = h; this.r.setPixelRatio(p); this.r.setSize(w, h, false); const W = this.W = Math.max(2, Math.round(w * p)), H = this.H = Math.max(2, Math.round(h * p)); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); for (const t of ['tA', 'b1', 'b1b', 'b2', 'b2b']) { this[t]?.dispose(); this[t] = null; }
    if (this.q.post) { const o = { type: THREE.HalfFloatType, depthBuffer: false }; this.tA = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: this.q.msaa }); const k = (d) => new THREE.WebGLRenderTarget(Math.max(2, W / d | 0), Math.max(2, H / d | 0), o); this.b1 = k(4); this.b1b = k(4); this.b2 = k(16); this.b2b = k(16); } this.onMass?.();
  }
  welle(p, st = .02) { const v = p.clone().project(this.cam), w = this.wellen[this.wi++ % 3]; w.set(v.x * .5 + .5, v.y * .5 + .5, .02, st); }
  schirm(p, o = new THREE.Vector2()) { const v = p.clone().project(this.cam); return o.set(v.x * .5 + .5, v.y * .5 + .5); }
  pass(m, z) { this.q2.material = m; this.r.setRenderTarget(z); this.r.render(this.qs, this.qc); }
  // Läuft es zu langsam, geht es eine Sprosse hinunter, bei viel Luft wieder hinauf. Gemessen wird der Schnitt ohne die schlimmsten Ausreißer, ein einzelner Hänger ändert nichts. ruhig: gerade kein Schlagabtausch
  regel(dt, ruhig) {
    if (this.fest || this.voll || dt > .25 || dt <= 0) return; if (this.warte > 0) { this.warte--; return; } const F = this.F; F.push(dt * 1000); this.su = (this.su || 0) + dt; if (F.length < 24 || (this.su < .8 && F.length < 200)) return;
    F.sort((a, b) => a - b); const n = Math.ceil(F.length * .9); let ms = 0; for (let i = 0; i < n; i++) ms += F[i]; ms /= n; F.length = 0; this.su = 0; this.fps = 1000 / ms;
    if (ms > 20.8) {
      this.gut = 0; if (this.probe > 0) { this.deckel = this.li + 1; this.probe = 0; } const R = this.reihe ||= { i: this.li, ms };
      // Sparmodus: Browser begrenzt auf 30 Bilder. Dann bringt weniger Grafik nichts, also zurück zur schönen Fassung
      if (this.li >= KLEINSTE && this.li < 7 && R.i < this.li - 2 && R.ms > 31 && R.ms < 35.5 && ms > 31) { this.sprosse(R.i); this.fest = true; this.onHinweis?.('spar'); return; }
      let z = this.li + (ms > 30 && !(R.ms > 31 && R.ms < 35.5) ? 2 : 1); if (z >= 7 && this.li < 7) { if (this.li < KLEINSTE) z = KLEINSTE; else if (!ruhig && ms < 30) return; else z = 7; } z = Math.min(z, LEITER.length - 1); if (z !== this.li) { this.sprosse(z); this.merke(); }
    } else { this.reihe = null; if (this.probe > 0) this.probe--; this.gut = ms < 17.6 ? this.gut + 1 : 0; if (this.gut > 16 && ruhig && this.li > Math.max(this.oben, this.deckel)) { this.gut = 0; this.sprosse(this.li - 1); this.probe = 6; this.merke(); } }
  }
  merke() { try { localStorage.setItem(LS, JSON.stringify({ q: this.name, i: this.li })); } catch (e) { /* voll */ } }
  bild(dt) {
    const r = this.r; this.zeit += dt; r.info.reset(); for (const w of this.wellen) { w.z += dt * 1.35; w.w *= Math.exp(-dt * 6); } this.rad = damp(this.rad, 0, 7, dt); this.ca = damp(this.ca, 0, 8, dt); this.blitz = damp(this.blitz, 0, 16, dt); if (this.q.halbS) r.shadowMap.needsUpdate = (this.nb = (this.nb | 0) + 1) % 2 === 0; this.vorher?.(r);
    if (!this.q.post) { r.setRenderTarget(null); r.render(this.scene, this.cam); return; }
    r.setRenderTarget(this.tA); r.render(this.scene, this.cam); const h = this.mHell.uniforms, b = this.mBlur.uniforms; h.t.value = this.tA.texture; h.p.value.set(1 / this.W, 1 / this.H); h.k.value = 1; this.pass(this.mHell, this.b1); const bl = (a, z, s) => { b.t.value = a.texture; b.d.value.set(s / a.width, 0); this.pass(this.mBlur, z); b.t.value = z.texture; b.d.value.set(0, s / a.height); this.pass(this.mBlur, a); }; bl(this.b1, this.b1b, 1); h.t.value = this.b1.texture; h.p.value.set(1 / this.b1.width, 1 / this.b1.height); h.k.value = 0; this.pass(this.mHell, this.b2); bl(this.b2, this.b2b, 1); bl(this.b2, this.b2b, 1.7);
    const e = this.mEnd.uniforms; e.t.value = this.tA.texture; e.b1.value = this.b1.texture; e.b2.value = this.b2.texture; e.asp.value = this.w / this.h; e.rad.value = this.rad; e.ca.value = this.ca; e.sat.value = this.sat; e.dk.value = this.dunkel; e.bz.value = clamp(this.blitz); e.T.value = this.zeit % 100; e.hz.value = this.hitze; this.pass(this.mEnd, null);
  }
}
// Spiegelnder Boden: Szene von unten rendern, je nach Rauheit verwischt
export class Spiegel {
  constructor(gfx, mat, y = 0) { this.g = gfx; this.y = y; this.cam = new THREE.PerspectiveCamera(); this.M = new THREE.Matrix4(); this.u = { uSp: { value: null }, uSpM: { value: this.M }, uSpK: { value: 0 } }; this.mat = mat; const alt = mat.onBeforeCompile; mat.onBeforeCompile = (s, r) => { alt?.(s, r); Object.assign(s.uniforms, this.u); s.vertexShader = 'uniform mat4 uSpM; varying vec4 vSp;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vSp = uSpM*modelMatrix*vec4(transformed, 1.);'); s.fragmentShader = 'uniform sampler2D uSp; uniform float uSpK; varying vec4 vSp;\n' + s.fragmentShader.replace('#include <opaque_fragment>', `if(uSpK > 0.){ vec2 q = vSp.xy/vSp.w; vec3 sc = vec3(0.); float rr = .003 + roughnessFactor*.012; vec2 o = normal.xy*.012; for(int i = 0; i < 6; i++){ float a = float(i)*2.4; sc += texture2D(uSp, q + o + vec2(cos(a), sin(a))*rr*(.3 + float(i)*.16)).rgb; } float fr = pow(1. - clamp(dot(normalize(vViewPosition), normal), 0., 1.), 3.); outgoingLight += sc/6.*uSpK*mix(.35, 1., fr)*(1. - roughnessFactor*.75); }\n#include <opaque_fragment>`); }; }
  rendere(r) {
    const k = this.g.q.spiegel; this.u.uSpK.value = 0; if (!k) return; const W = Math.max(2, this.g.W * k | 0), H = Math.max(2, this.g.H * k | 0); if (!this.t || this.t.width !== W || this.t.height !== H) { this.t?.dispose(); this.t = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType }); this.u.uSp.value = this.t.texture; }
    const c = this.g.cam, v = this.cam; c.updateMatrixWorld(); const p = new THREE.Vector3().setFromMatrixPosition(c.matrixWorld), d = new THREE.Vector3(0, 0, -1).transformDirection(c.matrixWorld), up = new THREE.Vector3(0, 1, 0).transformDirection(c.matrixWorld); p.y = 2 * this.y - p.y; d.y *= -1; up.y *= -1; v.position.copy(p); v.up.copy(up); v.lookAt(p.clone().add(d)); v.fov = c.fov; v.aspect = c.aspect; v.near = c.near; v.far = c.far; v.updateProjectionMatrix(); v.updateMatrixWorld();
    this.M.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse); const n = this.nicht || []; for (const o of n) { o._v = o.visible; o.visible = false; } const sh = r.shadowMap.autoUpdate, nu = r.shadowMap.needsUpdate; r.shadowMap.autoUpdate = r.shadowMap.needsUpdate = false; r.setRenderTarget(this.t); r.clear(); r.render(this.g.scene, v); r.shadowMap.autoUpdate = sh; r.shadowMap.needsUpdate = nu; for (const o of n) o.visible = o._v; this.u.uSpK.value = this.st ?? 1;
  }
  weg() { this.t?.dispose(); }
}
