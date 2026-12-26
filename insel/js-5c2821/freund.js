// Ein Mitspieler: Pilotenanzug mit Helm und ein bunter Schwimmreifen, damit man sich auf der Insel nicht verwechselt. Darüber sein Name
import * as THREE from '../lib/three.module.min.js';
import { Pilot, POSEN } from './pilot.js';
import { skinMat } from './rig.js';
import { Kit } from './kit.js';
import { bauGeo } from './bau.js';
import { clamp, mix, damp, dampA, TAU } from './util.js';
import { Moewe } from './moewe.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), hyp = Math.hypot, zahl = (v, d = 0) => (Number.isFinite(v) ? v : d);
export const FARBEN = ['#e8482f', '#2b7fd6', '#f2b51d', '#2fa56b', '#d94fa3', '#7a55d8'];
const TON = [[2.5, .30, .18], [.22, .85, 2.4], [2.6, 1.55, .15], [.25, 1.7, .55], [2.5, .45, 1.5], [1.0, .5, 2.4]], ANZUG = [[1.5, .62, .52], [.50, .72, 1.25], [1.35, 1.05, .45], [.55, 1.05, .70], [1.35, .66, 1.05], [.85, .62, 1.3]], RING = [];
Object.assign(POSEN, {
  reif: { h: [0, 0, 0], n: .03, L: [.41, 1.02, .08], R: [-.41, 1.02, .08], el: [.6, -.1, -1], er: [-.6, -.1, -1], fl: [.12, .09, .05], fr: [-.12, .09, -.04], kn: [0, 0, 1], fk: 0 },
  licht: { h: [0, 0, 0], n: .04, L: [.41, 1.02, .08], R: [-.24, 1.22, .44], el: [.6, -.1, -1], er: [-1, -.6, -.3], fl: [.12, .09, .05], fr: [-.12, .09, -.04], kn: [0, 0, 1], fk: 0 },
  gewehr: { h: [0, 0, 0], n: .06, L: [.05, 1.27, .56], R: [-.14, 1.17, .27], el: [1, -.8, -.1], er: [-1, -.6, -.3], fl: [.14, .09, .10], fr: [-.14, .09, -.08], kn: [0, 0, 1], fk: 0 },
  schlepp: { h: [0, -.05, -.03], n: -.05, L: [.21, 1.06, .46], R: [-.21, 1.06, .46], el: [1, -.5, -.4], er: [-1, -.5, -.4], fl: [.15, .09, .06], fr: [-.15, .09, -.04], kn: [0, 0, 1], fk: 0 },
  duck: { h: [0, -.36, -.08], n: .62, L: [.34, .82, .34], R: [-.34, .82, .34], el: [1, -.2, -.5], er: [-1, -.2, -.5], fl: [.15, .09, .16], fr: [-.15, .09, -.12], kn: [0, .6, 1], fk: 0 },
  nass: { h: [0, 0, 0], n: .35, L: [.46, 1.22, .38], R: [-.46, 1.22, .38], el: [1, -.2, -.6], er: [-1, -.2, -.6], fl: [.13, .16, -.34], fr: [-.13, .22, -.20], kn: [0, .1, 1], fk: .8 },
  platt: { h: [0, 0, 0], n: -.05, L: [.62, 1.30, .02], R: [-.58, 1.46, .02], el: [.3, -1, -.3], er: [-.3, -1, -.3], fl: [.24, .10, .04], fr: [-.20, .14, .10], kn: [0, .1, 1], fk: .5 },
  steuer: { h: [0, -.55, 0], n: .06, L: [.46, .72, .10], R: [-.30, .80, -.34], el: [.8, .2, -1], er: [-.9, .3, -.6], fl: [.18, .09, .46], fr: [-.18, .09, .42], kn: [0, 1, .5], fk: .1 },
  bduck: { h: [0, -.60, -.04], n: 1.15, L: [.17, .86, .34], R: [-.17, .86, .34], el: [1, -.2, .3], er: [-1, -.2, .3], fl: [.18, .09, .46], fr: [-.18, .09, .42], kn: [0, 1, .5], fk: .1 },
});
// Schwimmreifen mit weißen Streifen, liegt um die Hüfte
function reifen(i) { return RING[i] ??= (() => { const k = new Kit('reif', 3), n = 36, P = (q) => [Math.sin(q / n * TAU) * .265, 1.02, Math.cos(q / n * TAU) * .235]; for (let s = 0; s < 12; s++) { const L = []; for (let j = 0; j <= 3; j++) L.push(P(s * 3 + j)); k.tube(L, .092, 10, 'stoff', { t: s % 2 ? [2.5, 2.4, 2.2] : TON[i], v: 0 }); } return bauGeo(k.data()); })(); }
export class Figur extends Pilot {
  constructor(g, d, i) {
    super(g, d); this.i = i; this.d = d; this.body.material = skinMat(g.gfx, this.rig, d, { rk: 1, dyn: .7, tint: ANZUG[i] }); this.ring = this.reif(g.w.mat2); this.ring.layers.enable(1); this.in.add(this.ring); this.hub = .32;
    const M = g.w.mdl, m = (n, s, f) => { const o = new THREE.Group(), q = n === 'schachtel' ? g.dinge.mache(n) : M.make(n, { dyn: .7 }); q.scale.setScalar(s); f(q); o.add(q); o.visible = false; this.o.add(o); return o; }; this.ding = { motor: m('motor', 1, (q) => { q.position.set(0, 1.12, .56); q.rotation.set(0, 0, 1.42); }), flinte: m('flinte', 1, (q) => { q.position.set(-.06, 1.24, .42); q.rotation.set(-.04, 0, 0); }), kokos: m('kokos', 1.1, (q) => { q.position.set(-.24, 1.26, .52); }), schachtel: m('schachtel', 1.5, (q) => { q.position.set(-.20, 1.24, .52); }) };
    { const k = new Kit('licht', 2); k.cyl([0, 0, -.09], [0, 0, .08], .019, .019, 10, 'metall', { t: [.15, .16, .18], v: 0, cap: 'metall' }); k.cyl([0, 0, .08], [0, 0, .13], .02, .034, 12, 'metall', { t: [.15, .16, .18], v: 0 }); k.cyl([0, 0, .127], [0, 0, .131], .031, .031, 12, 'stoff', { t: [3.4, 3.1, 2.4], e: 1, v: 0, cap: 'stoff' }); const o = this.ding.lampe = new THREE.Mesh(bauGeo(k.data()), g.w.mat2); o.position.set(-.24, 1.22, .50); o.visible = false; this.o.add(o); }
  }
  schirm() { this.kuppel = new THREE.Group(); }
  reif(mat) { const q = new THREE.Mesh(reifen(this.i), mat); q.matrixAutoUpdate = false; q.frustumCulled = false; return q; }
  // Zweites Netz für die Sicht aus dem Boot, teilt sich die Knochen
  innen(par) { if (!this.vi) { const g = this.g, G = this.vi = new THREE.Group(), I = new THREE.Group(), m = new THREE.Mesh(this.body.geometry, skinMat(g.gfx, this.rig, this.d, { rk: 1, view: 1, tint: ANZUG[this.i] })); this.ringV = this.reif(g.hands.bm); for (const q of [m, this.ringV]) { q.frustumCulled = false; q.renderOrder = -10; } I.rotation.copy(this.in.rotation); I.add(m, this.ringV); G.add(I); } par.add(this.vi); this.vi.visible = true; return this.vi; }
  zeichne(dt) { super.zeichne(dt); const M = this.rig.M[this.rig.ix.Hips]; for (const r of [this.ring, this.ringV]) if (r) { r.matrix.copy(M); r.matrixWorldNeedsUpdate = true; } }
  verstecke() { super.verstecke(); if (this.vi) this.vi.removeFromParent(); }
  weg() { this.o.removeFromParent(); this.vi?.removeFromParent(); this.kuppel.removeFromParent(); }
}
export class Freund {
  constructor(g, id, K) { this.g = g; this.id = id; this.K = K; this.x = this.z = this.y = this.w = this.n = 0; this.E = -1; this.s = 0; this.h = -1; this.c = 0; this.v = 0; this.zeit = 9; this.weg_ = 0; this.dabei = false; this.ko = 0; this.hand = ''; const T = this.tag = document.createElement('div'); T.className = 'nam'; K.dom.append(T); }
  get da() { return this.dabei && this.E === this.K.E && !!this.zi; }
  d(x, z) { return hyp(this.x - x, this.z - z); }
  bau() { const i = Math.max(0, this.K.n.alle.findIndex((p) => p.id === this.id)) % 6; this.fig = new Figur(this.g, this.g.pilotD, i); this.tag.style.setProperty('--f', FARBEN[i]); const g = this.g; this.li = { x: 0, y: -99, z: 0, c: [1, .93, .78], p: 1.5, r: 7, on: 0, k: 0, fl: 0 }; g.w.lamps.push(this.li); }
  neu(m) {
    const E = zahl(m.E, -1); if (E !== this.E) { this.E = E; this.neuDa = 1; } if (E !== this.K.E) return; this.zeit = 0; this.dabei = true; const x = zahl(m.x), z = zahl(m.z); if (this.neuDa || this.d(x, z) > 6) { this.x = x; this.z = z; this.y = zahl(m.y); this.w = zahl(m.w); this.neuDa = 0; }
    this.zi = { x, z, y: zahl(m.y), w: zahl(m.w), n: zahl(m.n), c: zahl(m.c) }; this.lauf = !!m.r; this.l = !!m.l; this.h = zahl(m.h, -1); this.s = zahl(m.s); this.hand = typeof m.g === 'string' ? m.g : ''; this.sw = !!m.sw; this.o = !!m.o; this.ko = clamp(zahl(m.ko), 0, 99);
  }
  // Wie es ihn erwischt hat, sehen auch die anderen: Er fliegt davon, verschwindet im Klo oder wird weggetragen
  sterbe(art) { if (!this.fig) return; this.todAus(); this.tod = { art, t: 0, x: this.x, y: this.y, z: this.z, w: this.w, M: [] }; if (art === 'moewen') for (let i = 0; i < 14; i++) { const m = new Moewe(this.g, i > 8); this.g.gfx.scene.add(m.o); this.tod.M.push(m); } if (art === 'homerun') { const g = this.g; g.audio.at('homer', this.x, this.y + 1.2, this.z, { vol: 1, ref: 12, max: 200 }); let b = 1e9; for (let i = 0; i < 32; i++) { const a = i / 32 * TAU; for (let r = 70; r < 330; r += 10) if (g.w.ter.h(this.x + Math.sin(a) * r, this.z + Math.cos(a) * r) < -2.6) { const q = Math.abs(r - 150); if (q < b) { b = q; this.tod.a = a; this.tod.r = r; } break; } } } }
  todAus() { if (!this.tod) return; for (const m of this.tod.M) m.o.removeFromParent(); this.tod = null; }
  todBild(dt) {
    const D = this.tod, F = this.fig, g = this.g, o = F.o; D.t += dt; if (this.s === 0 && D.t > 2.5 || D.t > 40) { this.todAus(); return; } const s = D.t - .25; if (s < 0) return; if (F.ding) for (const n in F.ding) F.ding[n].visible = false; F.gang = 0;
    if (D.art === 'homerun') { const k = s / 4.3; o.visible = F.da = k < 1; if (k >= 1) { if (!D.aus) { D.aus = 1; const x = D.x + Math.sin(D.a || 0) * (D.r || 150), z = D.z + Math.cos(D.a || 0) * (D.r || 150); g.w.fx.wasser(x, .2, z, 60, 8, 2); g.audio.at('platsch2', x, .5, z, { vol: 1.2, ref: 20, max: 300 }); } return; } const r = (D.r || 150) * k; F.pose('zappel'); o.position.set(D.x + Math.sin(D.a || 0) * r, D.y * (1 - k) + 4 * clamp((D.r || 150) * .3, 34, 62) * k * (1 - k) + .6, D.z + Math.cos(D.a || 0) * r); o.rotation.set(-s * 8, (D.a || 0) + Math.PI, s, 'YXZ'); }
    else if (D.art === 'klo') { const k = s / .35; o.visible = F.da = k < 1; o.scale.setScalar(Math.max(.01, 1 - k)); if (k >= 1 && !D.aus) { D.aus = 1; g.w.fx.staub(D.x, D.y + .4, D.z, 16); } if (D.t > 6 && !D.sp) { D.sp = 1; const K = g.w.O.mark.klo.p; g.audio.at('spuel', K[0], K[1] + .8, K[2], { vol: 1.2, ref: 9, max: 160 }); } }
    else { const h = Math.max(0, s - 1.4), y = h * h * .9, weg = h * 1.4; o.visible = F.da = h < 9; F.pose(h > 0 ? 'gezogen' : 'benebelt'); o.position.set(D.x + weg, D.y + y, D.z); o.rotation.set(0, D.w + Math.PI + Math.sin(s * 2) * .3, Math.sin(s * 3) * .12, 'YXZ'); if (!D.ruf) { D.ruf = 1; g.audio.at('moewe1', D.x, D.y + 3, D.z, { vol: 1.2, ref: 10, max: 140 }); } D.M.forEach((m, i) => { m.schlag(g.wt); const a = i * 2.4 + s * (i > 8 ? 1.4 : .3), k = clamp((s - i * .05) / 1.2), R = i > 8 ? 3.5 : mix(8, .42, k); m.o.visible = o.visible; m.o.position.set(o.position.x + Math.sin(a) * R, o.position.y + mix(7, .8 + (i % 5) * .28, i > 8 ? .5 : k), o.position.z + Math.cos(a) * R); m.o.rotation.set(0, a + (i > 8 ? Math.PI / 2 : Math.PI), 0); }); }
  }
  aus() { this.todAus(); this.fig?.verstecke(); if (this.li) this.li.on = 0; this.tag.style.display = 'none'; }
  weg() { this.aus(); this.fig?.weg(); this.tag.remove(); if (this.li) this.g.w.lamps = this.g.w.lamps.filter((l) => l !== this.li); }
  update(dt) {
    this.zeit += dt; const g = this.g, Z = this.zi; if (!this.da || this.K.szene) { if (!this.K.szene) this.aus(); else { this.tag.style.display = 'none'; if (this.li) this.li.on = 0; } return; } if (!this.fig) this.bau(); const F = this.fig, k = 1 - Math.exp(-dt * 11), ox = this.x, oz = this.z; this.x += (Z.x - this.x) * k; this.z += (Z.z - this.z) * k; this.y += (Z.y - this.y) * k; this.w = dampA(this.w, Z.w, 11, dt); this.n += (Z.n - this.n) * k; this.c += (Z.c - this.c) * k;
    const st = hyp(this.x - ox, this.z - oz); this.v = damp(this.v, st / Math.max(dt, .001), 9, dt); const c = g.gfx.camera.position, d = hyp(this.x - c.x, this.z - c.z), ko = this.s === 1, sicht = this.s < 2 && this.h < 0 && d < 110; if (F.o.parent !== g.gfx.scene) { F.o.removeFromParent(); g.gfx.scene.add(F.o); } F.o.visible = F.da = sicht;
    this.fall = damp(this.fall || 0, ko ? 1 : 0, 5, dt); if (sicht) {
      const geh = clamp(this.v / .7), H = this.hand; F.hub = this.lauf ? .52 : this.c > .5 ? .20 : .34; this.ph = (this.ph || 0) + st * (this.lauf ? 2.9 : this.c > .5 ? 6.2 : 4.3); F.gang = geh > .12 && !this.sw && !ko ? this.ph + .001 : 0; F.pose(ko ? 'platt' : this.sw ? 'nass' : H === 'motor' ? 'schlepp' : H === 'flinte' ? 'gewehr' : H === 'kokos' || H === 'schachtel' ? 'licht' : this.c > .5 ? 'duck' : this.l ? 'licht' : 'reif');
      F.o.position.set(this.x, this.y + (this.sw ? .40 : 0) + this.fall * .16, this.z); F.o.rotation.set(this.sw ? .22 : -this.fall * 1.5 + (this.lauf ? .10 * geh : 0), this.w + Math.PI, 0, 'YXZ'); F.kz = [0, clamp(-this.n, -.6, .7)]; for (const n in F.ding) F.ding[n].visible = !ko && !this.sw && (n === 'lampe' ? this.l && F.zp === 'licht' && H !== 'kokos' && H !== 'schachtel' : n === H); if (this.tod) this.todBild(dt); else if (F.o.scale.x !== 1) F.o.scale.setScalar(1); if (F.o.visible) F.update(dt);
    } else this.todAus();
    this.weg_ += st; const lg = this.lauf ? 1.42 : this.c > .5 ? .72 : 1.02; if (this.weg_ > lg) { this.weg_ = 0; if (sicht && d < 30 && !ko) { const A = g.audio, nass = this.sw || g.w.ter.h(this.x, this.z) < -.12, b = nass ? 'wasser' : g.w.boden(this.x, this.z, this.y + .3).a; A.at(A.pick('s_' + b, nass ? 5 : 4), this.x, this.y + .1, this.z, { vol: this.lauf ? .8 : this.c > .5 ? .2 : .5, ref: 2.4 }); if (nass) g.w.fx.wasser(this.x, 0, this.z, 3, 1.3, .6); } }
    { const L = this.li, sx = -Math.sin(this.w), sz = -Math.cos(this.w); L.x = this.x + sx * 1.9; L.z = this.z + sz * 1.9; L.y = Math.max(this.y, g.w.ter.h(L.x, L.z)) + 1.2; L.on = this.l && sicht && !ko && !this.sw && g.tag > .3 ? 1 : 0; }
    this.schild(d);
  }
  // Name über dem Kopf: durch Wände und Büsche nur blass. Wer gepfiffen hat, ist kurz von überall zu sehen
  schild(d) {
    const T = this.tag, g = this.g, c = g.gfx.camera; this.ruft = Math.max(0, (this.ruft || 0) - g._dt); const v = this._v ??= V(); v.set(this.x, this.y + (this.fall > .5 ? .8 : 2.12 - this.c * .5 + (this.sw ? .3 : 0)), this.z).project(c); const max = this.ruft ? 400 : 45; if (v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.1 || d > max || this.s > 1 || this.tod || g.state !== 'play' || g.hudAus || g.wach || (g.ui._bv || 0) > .5) { T.style.display = 'none'; return; } if (g.ui.hq > 0 && Math.abs(v.x) < .75 && v.y > .3 && v.y < .72) { T.style.display = 'none'; return; }
    const N = this.K.name(this.id) + (this.h >= 0 ? ' …' : ''); if (T.textContent !== N) T.textContent = N; if ((this.sT = (this.sT || 0) - 1) < 0) { this.sT = 9; this.frei = g.w.col.ray(c.position.x, c.position.y, c.position.z, this.x, this.y + 1.7, this.z) > .97; } T.style.display = 'block'; T.style.opacity = this.ruft ? 1 : this.frei ? clamp(1.25 - d / 45) : .35; T.style.transform = `translate(${((v.x * .5 + .5) * innerWidth).toFixed(1)}px,${((.5 - v.y * .5) * innerHeight).toFixed(1)}px) translate(-50%,-100%) scale(${clamp(5 / Math.max(d, 1), .7, 1.1).toFixed(2)})`;
  }
}

