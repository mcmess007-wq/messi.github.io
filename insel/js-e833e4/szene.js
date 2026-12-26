// Grundgerüst für Filmszenen: Drehbuch als Ablauf, eine Kamera je Einstellung, Klänge und Lichter, die am Ende verschwinden
import * as THREE from '../lib/three.module.min.js';
import { Kit } from './kit.js';
import { bauGeo } from './bau.js';
import { clamp, mix, ss, noise1 } from './util.js';
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const u = (value) => ({ value });
// Rotes Lämpchen am Funkgerät: leuchtet, solange Ronny spricht
export const led = (mat) => { const k = new Kit('led', 1); k.cyl([.0265, .0275, .024], [.0265, .0275, .0372], .0044, .0038, 12, 'stoff', { t: [3.6, .25, .18], e: 1, v: 0, cap: 'stoff' }); const m = new THREE.Mesh(bauGeo(k.data()), mat); m.visible = false; return m; };
export class Szene {
  constructor(g) { this.g = g; this.t = 0; this.s = 0; this.aus = false; this.P = V(); this.Q = V(); this.fov = 50; this.rol = 0; this.ruck = .4; this.sch = 0; this.S = []; this.L = []; this.O = []; this.q = null; this.warte = 0; }
  *buch() { /* Drehbuch der jeweiligen Szene */ }
  start() { const g = this.g; g.ui.balken(true); g.ui.black(0); this.f0 = g.gfx.camera.fov; this.vor?.(); this.q = this.buch(); }
  skip() { this.aus = true; }
  // Klang, der spätestens mit der Szene endet
  ton(n, o = {}) { const h = this.g.audio.play(n, o); if (h) this.S.push([h, o.aus ?? .25]); return h; }
  tonAt(n, x, y, z, o = {}) { const h = this.g.audio.at(n, x, y, z, { occ: false, ...o }); if (h) this.S.push([h, o.aus ?? .25]); return h; }
  licht(x, y, z, c, p, r, fl = 0) { const l = { x, y, z, c, p, r, on: 1, k: 1, fl }; this.L.push(l); this.g.w.lamps.push(l); return l; }
  dazu(o) { this.O.push(o); this.g.gfx.scene.add(o); return o; }
  sag(id, o) { return this.g.sag(id, o); }
  schnitt(f, fov) { this.cam = f; this.s = 0; if (fov) this.fov = fov; this.rol = 0; this.g.gfx.cut(); }
  // Gras in einem Kreis wegnehmen (zwei Plätze), damit Nahaufnahmen frei bleiben
  leer(i, x, z, r) { this.g.w.pl.gU.uLeer.value[i].set(x, z, Math.max(.001, r)); }
  // Kameraplatz mit freier Sicht auf M, möglichst nah am Wunschwinkel (wie atan2(x, z)). weg: weitere Punkte der Fahrt als [Winkel, Abstand]
  frei(M, R, hoch, wunsch, { n = 9, st = .22, weg = [], my = 0 } = {}) {
    const w = this.g.w, L = w.pl.L.filter((p) => Math.abs(p.x - M.x) < R + 4 && Math.abs(p.z - M.z) < R + 4); let best = wunsch, bs = -1e9;
    for (let i = 0; i < n * 2 - 1; i++) { const da = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * st; let s = -Math.abs(da) * .8; for (const [q, r] of [[0, R], ...weg]) { const a = wunsch + da + q, x = M.x + Math.sin(a) * r, z = M.z + Math.cos(a) * r, y = Math.max(M.y + hoch, w.ter.h(x, z) + .25); s -= (1 - w.col.ray(M.x, M.y + my, M.z, x, y, z)) * 14 + Math.max(0, y - M.y - hoch) * 1.5; for (const p of L) { const dx = x - M.x, dz = z - M.z, k = clamp(((p.x - M.x) * dx + (p.z - M.z) * dz) / (r * r), .12, 1), d = Math.hypot(p.x - M.x - dx * k, p.z - M.z - dz * k); if (d < 1.1) s -= (1.1 - d) * 5; } } if (s > bs) { bs = s; best = wunsch + da; } } return best;
  }
  stoss(k) { this.sch = Math.max(this.sch, k); }
  update(dt) {
    const g = this.g, c = g.gfx.camera; this.t += dt; this.s += dt; this.dt = dt;
    if (this.q && !this.aus) { this.warte -= dt; for (let i = 0; i < 40; i++) { if (typeof this.w8 === 'function') { if (!this.w8()) break; this.w8 = null; this.warte = 0; } else if (this.warte > 0) break; const r = this.q.next(); if (r.done) { this.q = null; this.aus = true; break; } if (typeof r.value === 'function') this.w8 = r.value; else this.warte += r.value || 0; if (!(r.value > 0) && !this.w8) break; } }
    if (this.aus) return true; this.tick?.(dt); this.sch *= Math.exp(-dt * 3.2);
    if (this.cam && !this.cam(dt, this.s)) { c.position.copy(this.P); c.up.set(0, 1, 0); c.lookAt(this.Q); }
    { const k = this.ruck * .006, t = this.t, n = (a, s) => noise1(t * a, s), b = this.sch * .035; c.rotateX(n(.6, 1) * k + n(17, 2) * b); c.rotateY(n(.5, 3) * k + n(19, 4) * b); c.rotateZ(this.rol + n(.4, 5) * k * .6 + n(15, 6) * b); }
    { const f = c.aspect < 1.55 ? 2 * Math.atan(Math.tan(this.fov * Math.PI / 360) * (1.55 / c.aspect) ** .68) * 180 / Math.PI : this.fov; if (Math.abs(c.fov - f) > .01) { c.fov = f; c.updateProjectionMatrix(); } } c.updateMatrixWorld(); { const d = c.getWorldDirection(this._d ??= V()); g.audio.listener(c.position, Math.atan2(-d.x, -d.z), Math.asin(clamp(d.y, -1, 1))); } g.w.update(dt, g.wt, c.position); return false;
  }
  // Dieses Bild für die Tafel am Schluss aufheben
  bild() { this.g.knips = 1; }
  ende() { const g = this.g, w = g.w; for (const [h, f] of this.S) h.stop?.(f); this.S = []; w.lamps = w.lamps.filter((l) => !this.L.includes(l)); for (const o of this.O) o.removeFromParent(); this.O = []; g.slow = 1; g.ui.balken(false); g.ui.hush(); g.ui.title(''); const L = g.gfx.look; L.blur = L.flash = L.red = L.ab = 0; this.leer(0, 0, 0, 0); this.leer(1, 0, 0, 0); this.nach?.(); const c = g.gfx.camera; c.rotation.order = 'YXZ'; }
}
// Bild auf einer Fläche. o: view (Cockpit), blend, zweite Textur für Leuchten: Rot dauernd, Grün Alarm
export function bildMat(gfx, c, e, o = {}) {
  const m = gfx.mat({ side: THREE.DoubleSide, blend: o.blend, d: { ...(o.view ? { VIEW: 1 } : {}), ...(e ? { LEUCHT: 1 } : {}), ...(o.blend ? { BL: 1 } : {}) }, u: { tC: u(c), tE: u(e || c), uE: u(new THREE.Vector4(1, 0, 1, 1)) },
    v: `out vec3 vP, vN; out vec2 vU; void main(){ vec4 w = modelMatrix*vec4(position, 1.); vP = w.xyz; vN = mat3(modelMatrix)*normal; vU = uv; proj(vP);\n#ifdef VIEW\n gl_Position.z = mix(-gl_Position.w, gl_Position.z, .02);\n#endif\n}`,
    f: `in vec3 vP, vN; in vec2 vU; uniform sampler2D tC, tE; uniform vec4 uE; void main(){ if(uPass > .5) discard; vec4 c = texture(tC, vU);\n#ifdef BL\n c.a *= uE.w; if(c.a < .004) discard;\n#else\n if(c.a < .4) discard;\n#endif\n vec3 n = normalize(vN); if(!gl_FrontFacing) n = -n; vec3 o = lit(vP, n, c.rgb, .55, 0., uE.z, 0., 1.2);\n#ifdef LEUCHT\n vec4 e = texture(tE, vU); o += c.rgb*e.r*uE.x + vec3(3.2, .28, .10)*e.g*uE.y;\n#endif\n#ifndef VIEW\n o = foggy(o, vP);\n#endif\n#ifdef BL\n oC = vec4(o*c.a, c.a);\n#else\n oC = vec4(o, 0.);\n#endif\n }` });
  return m;
}
export function leinwand(w, h, f, srgb = 1) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), t = new THREE.CanvasTexture(c); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 4; t.neu = (g = f) => { x.save(); x.clearRect(0, 0, w, h); g(x, w, h); x.restore(); t.needsUpdate = true; }; t.neu(); return t; }
// Fläche aus vier Ecken (links unten, rechts unten, rechts oben, links oben)
export function flaeche(a, b, c, d, mat) { const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...d], 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); G.setIndex([0, 1, 2, 0, 2, 3]); G.computeVertexNormals(); const m = new THREE.Mesh(G, mat); m.frustumCulled = false; return m; }
// Kurve durch Punkte (Catmull-Rom), k 0..1
export function kurve(P, k, out) { const n = P.length - 1, x = clamp(k) * n, i = Math.min(n - 1, Math.floor(x)), f = x - i, p = (j) => P[clamp(j, 0, n)], a = p(i - 1), b = p(i), c = p(i + 1), d = p(i + 2); const q = (j) => .5 * (2 * b[j] + (c[j] - a[j]) * f + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * f * f + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * f * f * f); return out.set(q(0), q(1), q(2)); }
export { clamp, mix, ss };
