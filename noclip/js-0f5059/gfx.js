// Renderer, Texturen, Qualitätsstufen, Zusammenspiel von Lichtfeld, Szene und Bandfilter.
import * as THREE from '../lib/three.module.min.js';
import { LightField } from './lighting.js';
import { Materials, makeUniforms } from './materials.js';
import { Post } from './post.js';

export const asset = (p) => (window.__ASSETS && window.__ASSETS[p]) || p;
// Holen mit Geduld: Bei wackeligem Handynetz bis zu vier Versuche, bevor etwas fehlt
const warte = (n) => new Promise((q) => setTimeout(q, n));
export async function hole(p, lies = (r) => r.json(), n = 4) { for (let i = 1; ; i++) try { const r = await fetch(asset(p)); if (!r.ok) throw new Error(p.split('/').pop() + ' ' + r.status); return await lies(r); } catch (e) { if (i >= n) throw e; await warte(700 * i); } }
export const bild = (p, ok, bad, n = 4, i = 1) => new THREE.TextureLoader().load(asset(p), ok, undefined, () => (i >= n ? bad() : warte(700 * i).then(() => bild(p, ok, bad, n, i + 1))));

export const QUALITY = {
  low: { px: 480 * 640, samples: 0, vol: 256, rad: 16, lowq: true, every: 2 },
  mid: { px: 960 * 540, samples: 2, vol: 384, rad: 22, every: 1 },
  high: { px: 1280 * 720, samples: 4, vol: 384, rad: 27, every: 1 },
  ultra: { px: 1920 * 1080, samples: 4, vol: 512, rad: 32, every: 1 },
};

export class Gfx {
  constructor(canvas, quality = 'high') {
    this.canvas = canvas;
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false, preserveDrawingBuffer: false });
    r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping; r.autoClear = false; r.setPixelRatio(1); r.info.autoReset = true;
    const gl = r.getContext(); this.ok = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float'); gl.getExtension('OES_texture_float_linear');
    this.maxDraw = gl.getParameter(gl.MAX_DRAW_BUFFERS);
    this.U = makeUniforms(); this.field = new LightField(r, this.U, this.maxDraw < 6); this.post = new Post(r); this.tex = {}; this.mats = new Materials(this.U, this.tex);
    this.scene = new THREE.Scene(); this.scene.matrixWorldAutoUpdate = true; this.camera = new THREE.PerspectiveCamera(74, 16 / 9, .04, 70); this.scene.add(this.camera);
    this.setQuality(quality); this.scale = 1; this.frame = 0;
  }
  setQuality(q) { this.qn = q; this.q = QUALITY[q] || QUALITY.high; this.mats.low = !!this.q.lowq; this.U.uStrahl.value = this.q.lowq ? 0 : 1; }
  async loadTextures(names, onStep) {
    const an = Math.min(8, this.r.capabilities.getMaxAnisotropy()); let n = 0;
    await Promise.all(names.map((k) => new Promise((ok, bad) => { const file = k === 'macro' ? 'macro.png' : k + '.jpg';
      bild('assets/tex/' + file, (t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = an; t.colorSpace = /_n$|macro/.test(k) ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.flipY = false; this.tex[k] = t; onStep?.(++n / names.length); ok(); }, () => bad(new Error('Textur ' + k))); })));
    this.U.uMacro.value = this.tex.macro;
  }
  setWorld(w, theme) {
    if (this.world) { this.scene.remove(this.world.group); this.world.group.traverse((o) => { if (o.isMesh && !o.userData.shared) o.geometry.dispose(); }); }
    this.world = w; const f = this.field;
    f.setup({ S: w.S, H: w.H, NL: w.NL, volRes: this.q.vol, lhalf: theme.lhalf || [.3, .6], flux: theme.flux ?? 5.6, amb: theme.amb ?? 0, rho: theme.rho || [.30, .52, .60], HF: theme.HF });
    w.buildRects(); w.buildGrid(); f.buildSdf(w.allRects());
    const U = this.U; const s3 = (u, a) => a && U[u].value.set(...a); s3('uLightTint', theme.light); s3('uBounceTint', theme.bounce); s3('uFogTint', theme.fogTint); U.uFog.value = theme.fog ?? .012; U.uFogBase.value = theme.fogBase ?? 0; U.uPanelL.value = theme.panelL ?? 7.5; U.uDecay.value = theme.decay ?? .5;
    for (const m of U.uMold.value) m.w = 0; for (const b of U.uBlob.value) b.z = 0; for (const p of U.uPL.value) p.w = 0;
    this.poolTex?.dispose(); this.poolTex = null; U.uRound.value = theme.panelKind === 2 ? 1 : 0; for (const q of U.uRip.value) q.w = 0;
    if (w.pool) { const t = this.poolTex = new THREE.DataTexture(w.pool, w.N, w.N, THREE.RedFormat, THREE.UnsignedByteType); t.needsUpdate = true; U.uPool.value = t; U.uPoolN.value = w.N; U.uPoolD.value = -w.y0; U.uWaterY.value = w.waterY; } else { U.uPoolN.value = 0; U.uWaterY.value = -99; }
    const M = this.mats.world(theme); w.buildMeshes(M); this.scene.add(w.group); this.theme = theme; this.post.fresh = true;
    const C = this.post.cam.mat.uniforms; C.uGrade.value.set(...(theme.grade || [1, 1, 1])); C.uSat.value = theme.sat ?? 1; this.baseExp = theme.exp ?? 1; this.gainMax = theme.gain ?? 7; C.uExp.value = this.baseExp; C.uGain.value = this.gainMax;
  }
  // Alles einmal vorab durch die Grafikkarte schicken (Shader bauen, Texturen und Modelle laden), damit im Spiel nichts stockt
  async warm(extra = []) {
    const r = this.r, S = this.scene, L = [], T = this.post.scene, v = T.viewport.clone(); for (const o of extra) S.add(o); try { await Promise.race([r.compileAsync(S, this.camera), new Promise((q) => setTimeout(q, 25000))]); } catch (e) { /* dann eben beim ersten Zeichnen */ }
    S.traverse((o) => { if (o === S || o === this.camera) return; L.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; }); T.viewport.set(0, 0, 16, 9);
    try { r.setRenderTarget(T); r.clear(true, true, false); r.render(S, this.camera); } finally { T.viewport.copy(v); r.setRenderTarget(null); for (const [o, a, b] of L) { o.visible = a; o.frustumCulled = b; } for (const o of extra) S.remove(o); } this.post.fresh = true; this.post.render(1 / 60, null); this.post.fresh = true;
  }
  resize(w, h) {
    this.cw = w; this.ch = h; const a = w / h; let px = this.q.px * this.scale; const max = w * h; px = Math.min(px, max); const ih = Math.sqrt(px / a), iw = ih * a;
    this.r.setSize(w, h, false); this.post.resize(iw, ih, this.smp ?? this.q.samples); this.camera.aspect = a; this.camera.updateProjectionMatrix();
  }
  render(dt, t) {
    const c = this.camera, U = this.U; c.updateMatrixWorld(); U.uCam.value.setFromMatrixPosition(c.matrixWorld); U.uTime.value = t; const C = this.post.cam.mat.uniforms; C.uTime.value = t;
    this.frame++; this.world.place(U.uCam.value); this.cull?.(c);
    if (this.frame % this.q.every === 0 || this.force) this.field.update(this.world.wrap(U.uCam.value.x), this.world.wrap(U.uCam.value.z), dt * this.q.every, this.q.rad, true, !this.q.lowq);
    this.r.setRenderTarget(this.post.scene); this.r.setClearColor(0x000000, 1); this.r.clear(true, true, false); this.r.render(this.scene, c);
    this.post.render(dt, null);
  }
}
