// Lichtfeld: Abstandsfeld (CPU -> Textur) und Lichtvolumen (GPU), beides kachelt endlos (Torus).
import * as THREE from '../lib/three.module.min.js';
import { FS_VERT, DIRECT_FRAG, BOUNCE_FRAG } from './glsl.js';

const triGeo = new THREE.BufferGeometry();
triGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1,-1,0, 3,-1,0, -1,3,0]), 3));
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

export class Pass {
  constructor(frag, uniforms, opts = {}) {
    this.mat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: FS_VERT, fragmentShader: frag,
      uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending, ...opts });
    this.mesh = new THREE.Mesh(triGeo, this.mat); this.mesh.frustumCulled = false;
    this.scene = new THREE.Scene(); this.scene.add(this.mesh);
  }
  render(r, target, rect) {
    r.setRenderTarget(target);
    if (rect) { r.setScissorTest(true); r.setScissor(rect[0], rect[1], rect[2], rect[3]); if (target) { target.scissorTest = true; target.scissor.set(rect[0], rect[1], rect[2], rect[3]); r.setRenderTarget(target); } }
    r.render(this.scene, cam);
    if (rect) { r.setScissorTest(false); if (target) target.scissorTest = false; }
  }
}

// Sechs Bilder in einem Rutsch, oder in zwei Hälften, wenn die Grafik keine sechs Ziele auf einmal schafft
class Sechs {
  constructor(n, zwei, o) { this.T = (zwei ? [3, 3] : [6]).map((count) => new THREE.WebGLRenderTarget(n, n, { count, ...o })); this.textures = this.T.flatMap((t) => t.textures); }
  dispose() { for (const t of this.T) t.dispose(); }
}
class Pass6 {
  constructor(frag, u, zwei, o = {}) { this.P = (zwei ? [{ HALB: 0 }, { HALB: 1 }] : [{}]).map((defines) => new Pass(frag, u, { ...o, defines })); this.u = u; }
  set blend(a) { for (const p of this.P) p.mat.blendAlpha = a; }
  render(r, ziel, rect) { this.P.forEach((p, i) => p.render(r, ziel.T[i], rect)); }
  dispose() { for (const p of this.P) p.mat.dispose(); }
}

export const MAXD = 2.4;

export class LightField {
  constructor(renderer, U, zwei) {
    this.r = renderer; this.U = U; this.zwei = zwei;
    this.nullTex = new THREE.DataTexture(new Uint8Array([0,0,0,255]), 1, 1); this.nullTex.needsUpdate = true;
    this.phase = 0;
  }
  setup({ S, H, NL, volRes = 384, sdfRes, HF = [0.07, 0.36, 0.67, 0.93], flux = 5.6, amb = 0.0, rho = [0.30, 0.52, 0.60], lhalf = [0.3, 0.6] }) {
    this.dispose();
    this.S = S; this.H = H; this.NL = NL; this.VR = volRes;
    const W = this.W = sdfRes || Math.round(S * 10);
    this.sdf = new Float32Array(W * W).fill(MAXD);
    this.ao = new Float32Array(W * W);             // Kontaktschatten statischer Objekte
    this.half = new Uint16Array(W * W * 2);
    this.sdfTex = new THREE.DataTexture(this.half, W, W, THREE.RGFormat, THREE.HalfFloatType);
    Object.assign(this.sdfTex, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
    this.lightData = new Float32Array(NL * NL * 4);
    this.lightTex = new THREE.DataTexture(this.lightData, NL, NL, THREE.RGBAFormat, THREE.FloatType);
    Object.assign(this.lightTex, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false });
    const mk = () => new Sechs(volRes, this.zwei, { type: THREE.HalfFloatType, format: THREE.RGBAFormat,
      minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, depthBuffer: false, generateMipmaps: false });
    this.total = mk(); this.bounce = mk();
    const U = this.U;
    U.uS.value = S; U.uH.value = H; U.uSdf.value = this.sdfTex; U.uLights.value = this.lightTex; U.uNL.value = NL;
    U.uHF.value.fromArray(HF); U.uLHalf.value.fromArray(lhalf);
    for (let i = 0; i < 6; i++) U['uV' + i].value = this.total.textures[i];
    const du = { uS: U.uS, uH: U.uH, uSdf: U.uSdf, uLights: U.uLights, uNL: U.uNL, uLHalf: U.uLHalf, uHF: U.uHF, uFlux: { value: flux }, uAmb: { value: amb } };
    const bu = { uS: U.uS, uH: U.uH, uSdf: U.uSdf, uHF: U.uHF, uPhase: { value: 0 }, uRho: { value: new THREE.Vector3(...rho) } };
    for (let i = 0; i < 6; i++) { du['uB' + i] = { value: this.bounce.textures[i] }; bu['uV' + i] = { value: this.total.textures[i] }; }
    this.direct = new Pass6(DIRECT_FRAG, du, this.zwei);
    this.bouncePass = new Pass6(BOUNCE_FRAG, bu, this.zwei, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.ConstantAlphaFactor, blendDst: THREE.OneMinusConstantAlphaFactor,
      blendSrcAlpha: THREE.ConstantAlphaFactor, blendDstAlpha: THREE.OneMinusConstantAlphaFactor, blendAlpha: .2 });
    this.clear();
  }
  clear() {
    const r = this.r, c = new THREE.Color(); r.getClearColor(c); const a = r.getClearAlpha();
    r.setClearColor(0, 0);
    for (const t of [...this.total.T, ...this.bounce.T]) { r.setRenderTarget(t); r.clear(true, false, false); }
    r.setClearColor(c, a); r.setRenderTarget(null);
  }
  dispose() { for (const k of ['total', 'bounce', 'sdfTex', 'lightTex']) if (this[k]) this[k].dispose(); if (this.direct) { this.direct.dispose(); this.bouncePass.dispose(); } }

  // rects: [{x,z,hx,hz}] in Weltkoordinaten. Region in Metern (optional) für Teil-Updates.
  buildSdf(rects, region) {
    const W = this.W, S = this.S, px = S / W, sdf = this.sdf;
    let rx0 = 0, rx1 = W, rz0 = 0, rz1 = W;
    if (region) {
      rx0 = Math.floor((region.x - region.hx - MAXD) / px); rx1 = Math.ceil((region.x + region.hx + MAXD) / px);
      rz0 = Math.floor((region.z - region.hz - MAXD) / px); rz1 = Math.ceil((region.z + region.hz + MAXD) / px);
      if (rx1 - rx0 >= W) { rx0 = 0; rx1 = W; } if (rz1 - rz0 >= W) { rz0 = 0; rz1 = W; }
    }
    const mod = (a) => ((a % W) + W) % W;
    for (let j = rz0; j < rz1; j++) { const o = mod(j) * W; for (let i = rx0; i < rx1; i++) sdf[o + mod(i)] = MAXD; }
    const shifts = region ? [-S, 0, S] : [0];
    for (const R of rects) for (const sx of shifts) for (const sz of shifts) {
      const cx = R.x + sx, cz = R.z + sz;
      const i0 = Math.max(Math.floor((cx - R.hx - MAXD) / px - .5), region ? rx0 : -1e9), i1 = Math.min(Math.ceil((cx + R.hx + MAXD) / px), region ? rx1 : 1e9);
      const j0 = Math.max(Math.floor((cz - R.hz - MAXD) / px - .5), region ? rz0 : -1e9), j1 = Math.min(Math.ceil((cz + R.hz + MAXD) / px), region ? rz1 : 1e9);
      if (i0 >= i1 || j0 >= j1) continue;
      for (let j = j0; j < j1; j++) {
        const dz = Math.abs((j + .5) * px - cz) - R.hz, o = mod(j) * W;
        for (let i = i0; i < i1; i++) {
          const dx = Math.abs((i + .5) * px - cx) - R.hx;
          const d = dx > 0 ? (dz > 0 ? Math.sqrt(dx * dx + dz * dz) : dx) : (dz > 0 ? dz : Math.max(dx, dz));
          const k = o + mod(i); if (d < sdf[k]) sdf[k] = d;
        }
      }
    }
    this.uploadSdf(region ? [rx0, rx1, rz0, rz1] : null);
  }
  // weicher Kontaktschatten unter Objekten
  addContact(x, z, hx, hz, rot = 0, str = .75, soft = .22) {
    const W = this.W, px = this.S / W, R = Math.hypot(hx, hz) + soft * 2, c = Math.cos(-rot), s = Math.sin(-rot);
    for (let j = Math.floor((z - R) / px); j <= (z + R) / px; j++) for (let i = Math.floor((x - R) / px); i <= (x + R) / px; i++) {
      const wx = (i + .5) * px - x, wz = (j + .5) * px - z, lx = Math.abs(wx * c + wz * s) - hx, lz = Math.abs(-wx * s + wz * c) - hz;
      const d = Math.hypot(Math.max(lx, 0), Math.max(lz, 0)) + Math.min(Math.max(lx, lz), 0);
      const a = str * Math.min(1, Math.max(0, 1 - d / soft)) ** 1.6; const k = (((j % W) + W) % W) * W + (((i % W) + W) % W);
      if (a > this.ao[k]) this.ao[k] = a;
    }
  }
  uploadSdf(reg) {
    const W = this.W, h = this.half, f = THREE.DataUtils.toHalfFloat, mod = (a) => ((a % W) + W) % W;
    if (!reg) {
      for (let i = 0; i < W * W; i++) { h[i * 2] = f(this.sdf[i]); h[i * 2 + 1] = f(this.ao[i]); }
      this.sdfTex.needsUpdate = true; return;
    }
    for (let j = reg[2]; j < reg[3]; j++) for (let i = reg[0]; i < reg[1]; i++) { const k = mod(j) * W + mod(i); h[k * 2] = f(this.sdf[k]); h[k * 2 + 1] = f(this.ao[k]); }
    const pr = this.r.properties.get(this.sdfTex), gl = this.r.getContext();
    if (!pr.__webglTexture) { this.sdfTex.needsUpdate = true; return; }
    // nur die geänderten Zeilen hochladen
    this.r.state.activeTexture(gl.TEXTURE0); this.r.state.bindTexture(gl.TEXTURE_2D, pr.__webglTexture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    for (let j = reg[2]; j < reg[3]; j++) { const y = mod(j); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, W, 1, gl.RG, gl.HALF_FLOAT, h, y * W * 2); }
  }
  sdfAt(x, z) { // bilinear, CPU
    const W = this.W, px = this.S / W; let u = x / px - .5, v = z / px - .5; const i = Math.floor(u), j = Math.floor(v); u -= i; v -= j;
    const m = (a) => ((a % W) + W) % W, i0 = m(i), i1 = m(i + 1), j0 = m(j) * W, j1 = m(j + 1) * W, s = this.sdf;
    return (s[j0 + i0] * (1 - u) + s[j0 + i1] * u) * (1 - v) + (s[j1 + i0] * (1 - u) + s[j1 + i1] * u) * v;
  }
  // freie Sicht zwischen zwei Punkten? (dx,dz bereits torus-kürzeste Richtung)
  clear2D(x, z, dx, dz, rad = .04) {
    const L = Math.hypot(dx, dz); if (L < .01) return true; dx /= L; dz /= L; let t = .02;
    for (let i = 0; i < 90 && t < L; i++) { const h = this.sdfAt(x + dx * t, z + dz * t); if (h < rad) return false; t += Math.max(h * .9, .05); }
    return true;
  }
  rayDist(x, z, dx, dz, max = 20) { let t = .02; for (let i = 0; i < 120 && t < max; i++) { const h = this.sdfAt(x + dx * t, z + dz * t); if (h < .03) return t; t += Math.max(h * .95, .04); } return max; }

  _rects(cx, cz, rad) {
    const V = this.VR, s = V / this.S; if (rad * 2 >= this.S * .95) return [[0, 0, V, V]];
    const w = Math.ceil(rad * 2 * s), x0 = ((Math.floor((cx - rad) * s) % V) + V) % V, z0 = ((Math.floor((cz - rad) * s) % V) + V) % V;
    const xs = x0 + w <= V ? [[x0, w]] : [[x0, V - x0], [0, x0 + w - V]], zs = z0 + w <= V ? [[z0, w]] : [[z0, V - z0], [0, z0 + w - V]];
    const o = []; for (const a of xs) for (const b of zs) o.push([a[0], b[0], a[1], b[1]]); return o;
  }
  // halb: Rückstrahllicht in zwei Hälften auf zwei Bilder verteilt (time slicing). Das direkte Licht bleibt in jedem Bild frisch, sonst sähe man es beim Flackern
  update(cx, cz, dt, rad = 26, bounce = true, halb = false) {
    this.lightTex.needsUpdate = true;
    const rc = this._rects(cx, cz, rad);
    if (bounce) {
      this.phase = (this.phase + .6180339) % 1; this.bouncePass.u.uPhase.value = this.phase;
      this.bouncePass.blend = Math.min(1, 1 - Math.exp(-dt * (halb ? 22 : 11))); const hz = this.hz = !this.hz;
      for (const q of rc) { const h = q[3] >> 1, t = !halb ? q : hz ? [q[0], q[1], q[2], h] : [q[0], q[1] + h, q[2], q[3] - h]; if (t[3] > 0) this.bouncePass.render(this.r, this.bounce, t); }
    }
    for (const q of rc) this.direct.render(this.r, this.total, q);
    this.r.setRenderTarget(null);
  }
  converge(n = 26) {
    this.lightTex.needsUpdate = true;
    for (let i = 0; i < n; i++) {
      this.direct.render(this.r, this.total);
      this.phase = (this.phase + .6180339) % 1; this.bouncePass.u.uPhase.value = this.phase; this.bouncePass.blend = Math.max(.14, 1 / (i * .5 + 1.2));
      this.bouncePass.render(this.r, this.bounce);
    }
    this.direct.render(this.r, this.total); this.r.setRenderTarget(null);
  }
}
