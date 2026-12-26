// Ronny, der Pilot: Skelett-Posen. Zu sehen nur im Cockpit und beim Absprung, danach sitzt er auf der Nachbarinsel und meldet sich am Funk
import * as THREE from '../lib/three.module.min.js';
import { json, image, clamp, damp, TAU } from './util.js';
import { Rig, skinGeo, skinMat } from './rig.js';
import { Kit } from './kit.js';
import { bauGeo, bauMat } from './bau.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
// Der Scan steht gedreht: F = Blickrichtung, L = seine linke Seite im Modellraum. Posen sind [links, hoch, vor]
const F = V(-.824, 0, .567), L = V(.567, 0, .824), hyp = Math.hypot;
const m = (p, out = V()) => out.set(-.01 + L.x * p[0] + F.x * p[2], p[1], L.z * p[0] + F.z * p[2]), dir = (p) => V(L.x * p[0] + F.x * p[2], p[1], L.z * p[0] + F.z * p[2]);
// h: Becken [links, hoch, vor], n: Oberkörper vor, L/R: Hände, el/er: Ellbogenrichtung, fl/fr: Füße, kn: Knierichtung, fk: Fußspitze runter
const P = {
  steh: { h: [0, 0, 0], n: 0, L: [.27, .86, .10], R: [-.27, .86, .08], el: [.5, -.3, -1], er: [-.5, -.3, -1], fl: [.12, .09, .05], fr: [-.12, .09, -.04], kn: [0, 0, 1], fk: 0 },
  sitz: { h: [0, -.50, 0], n: .05, L: [.26, .66, .36], R: [-.05, .74, .40], el: [1, -.4, -.3], er: [-1, -.4, -.3], fl: [.16, .09, .56], fr: [-.16, .09, .52], kn: [0, 1, .8], fk: .1 },
  haeng: { h: [0, 0, 0], n: .06, L: [.20, 1.76, .10], R: [-.20, 1.76, .10], el: [1, .1, .4], er: [-1, .1, .4], fl: [.13, .12, -.10], fr: [-.13, .17, .10], kn: [0, .1, 1], fk: .75 },
  wink: { h: [0, 0, 0], n: .06, L: [.20, 1.76, .10], R: [-.42, 1.80, .22], el: [1, .1, .4], er: [-1, -.2, .2], fl: [.13, .12, -.10], fr: [-.13, .17, .10], kn: [0, .1, 1], fk: .75 },
  hock: { h: [0, -.58, -.05], n: .55, L: [.16, 1.12, .20], R: [-.16, 1.12, .20], el: [1, -.2, .5], er: [-1, -.2, .5], fl: [.15, .09, .20], fr: [-.15, .09, .10], kn: [0, .7, 1], fk: 0 },
  boot: { h: [0, -.55, 0], n: .12, L: [.46, .72, .10], R: [-.46, .72, .10], el: [.8, .2, -1], er: [-.8, .2, -1], fl: [.18, .09, .46], fr: [-.18, .09, .42], kn: [0, 1, .5], fk: .1 },
  zeig: { h: [0, -.55, 0], n: .02, L: [.46, .72, .10], R: [-.30, 1.36, .48], el: [.8, .2, -1], er: [-.6, -1, .1], fl: [.18, .09, .46], fr: [-.18, .09, .42], kn: [0, 1, .5], fk: .1 },
  buch: { h: [0, 0, 0], n: .04, L: [.09, 1.10, .30], R: [-.09, 1.10, .30], el: [1, -.8, -.4], er: [-1, -.8, -.4], fl: [.11, .09, .04], fr: [-.11, .09, .02], kn: [0, 0, 1], fk: 0 },
  segen: { h: [0, 0, 0], n: -.04, L: [.46, 1.44, .30], R: [-.46, 1.44, .30], el: [1, -.8, -.4], er: [-1, -.8, -.4], fl: [.11, .09, .04], fr: [-.11, .09, .02], kn: [0, 0, 1], fk: 0 },
  grill: { h: [0, -.52, 0], n: .20, L: [.05, .80, .60], R: [-.03, .80, .36], el: [1, -.5, -.1], er: [-1, -.4, -.3], fl: [.17, .09, .44], fr: [-.17, .09, .40], kn: [0, 1, .8], fk: 0 },
  waerm: { h: [0, -.52, 0], n: .22, L: [.17, .84, .50], R: [-.17, .84, .50], el: [1, -.5, -.2], er: [-1, -.5, -.2], fl: [.17, .09, .44], fr: [-.17, .09, .40], kn: [0, 1, .8], fk: 0 },
  fall: { h: [0, 0, 0], n: -.15, L: [.50, 1.70, .10], R: [-.50, 1.62, .16], el: [.3, -1, -.3], er: [-.3, -1, -.3], fl: [.24, .20, -.22], fr: [-.24, .34, .24], kn: [0, .1, 1], fk: .6 },
  jubel: { h: [0, 0, 0], n: -.05, L: [.32, 1.82, .10], R: [-.32, 1.82, .10], el: [1, -.2, 0], er: [-1, -.2, 0], fl: [.15, .09, .04], fr: [-.15, .09, .02], kn: [0, 0, 1], fk: 0 },
};
export const POSEN = P;
const cp = (p) => JSON.parse(JSON.stringify(p));
export class Pilot {
  static async load(gfx, mdl) { const s = gfx.q.tex, [j, c, n] = await Promise.all([json('assets/mdl/pilot.json'), image(`assets/mdl/pilot_c_${s}.webp`), image(`assets/mdl/pilot_n_${s}.jpg`)]); const t = (i, g) => { const x = new THREE.Texture(i); x.flipY = false; x.colorSpace = g ? THREE.SRGBColorSpace : THREE.NoColorSpace; x.wrapS = x.wrapT = THREE.RepeatWrapping; x.minFilter = THREE.LinearMipmapLinearFilter; x.anisotropy = 4; x.needsUpdate = true; return x; }; return { j, c: t(c, 1), n: t(n, 0) }; }
  constructor(g, d) {
    this.g = g; this.tx = d; const rig = this.rig = new Rig(d.j.B); const M = this.body = new THREE.Mesh(d.geo ??= skinGeo(d.j), skinMat(g.gfx, rig, d, { rk: 1, dyn: .7 })); M.frustumCulled = false; M.layers.enable(1); this.o = new THREE.Group(); const I = this.in = new THREE.Group(); I.rotation.y = Math.atan2(-F.x, F.z); I.add(M); this.o.add(I); this.o.visible = false; g.gfx.scene.add(this.o); this.cur = cp(P.steh); this.zp = 'steh'; this.t = 0; this.mund = 0; this.kopf = [0, 0]; this.kz = [0, 0]; this.da = false; this.schirm();
  }
  // Sein Fallschirm, nur beim Absprung zu sehen
  schirm() {
    const g = this.g, k = new Kit('schirm', 31), N = 14, H = 7, R = 2.5; const pt = (a, h) => { const q = h / H, rr = Math.sin(q * 1.45) * R * (1 + .10 * Math.sin(a * 3 + 1) + .05 * Math.sin(a * 7 * (1 + .2 * q))), y = Math.cos(q * 1.45) * R * .55 - .30 * q * q * (1 + Math.sin(a * 2 + .7)) - .16 * Math.abs(Math.sin(a * N / 2)) * q; return [Math.cos(a) * rr, y, Math.sin(a) * rr]; };
    for (let i = 0; i < N; i++) { if (i === 4) continue; const c = i % 2 ? [2.5, .82, .22] : [1.9, 1.86, 1.72]; const id = []; for (let h = 0; h <= H; h++) for (let s = 0; s <= 3; s++) { const a = (i + s / 3) / N * TAU, p = pt(a, h), e = .02, p1 = pt(a + e, h), p2 = pt(a, Math.min(H, h + e) || e); const u = V(p1[0] - p[0], p1[1] - p[1], p1[2] - p[2]), v = V(p2[0] - p[0], p2[1] - p[1], p2[2] - p[2]); let n = V().crossVectors(v, u).normalize(); if (h === 0) n = V(0, 1, 0); if (n.y < 0 && h < H - 1) n.negate(); id.push(k.vert(p, [n.x, n.y, n.z], s * .3, h * .3, 'stoff', c.map((x) => x * (1 - .25 * (h / H) * (h / H))))); } for (let h = 0; h < H; h++) for (let s = 0; s < 3; s++) { const a = id[h * 4 + s], b = a + 1, c2 = a + 4, d = a + 5; k.I.push(a, b, c2, b, d, c2); } }
    const mat = bauMat(g.gfx, g.w.tex, { moos: 0, dyn: .3, two: 1 }); const C = this.kuppel = new THREE.Mesh(bauGeo(k.data()), mat); C.layers.enable(1); C.visible = false; g.gfx.scene.add(C);
  }
  pose(n) { this.zp = n; return this; }
  sofort(n) { this.zp = n; this.cur = cp(P[n]); return this; }
  verstecke() { this.o.removeFromParent(); this.g.gfx.scene.add(this.o); this.o.visible = false; this.da = false; this.rede = null; this.mund = 0; if (this.kuppel) this.kuppel.visible = false; }
  // Für Szenen irgendwo hinstellen
  szene(par, x, y, z, yaw, pose) { this.o.removeFromParent(); (par || this.g.gfx.scene).add(this.o); this.o.visible = true; this.da = true; this.o.position.set(x, y, z); this.o.rotation.set(0, yaw, 0); this.sofort(pose); return this; }
  get welt() { return this.o.getWorldPosition(this._w ??= V()); }
  update(dt) { if (!this.da) return; this.t += dt; this.mund = this.rede && !this.rede.fertig ? this.rede.mund() : 0; this.zeichne(dt); }
  schau(x, y, z) { this.o.updateMatrixWorld(true); const q = V(x, y, z); this.o.worldToLocal(q); const e = V(0, 1.6 + this.cur.h[1], 0); q.sub(e); this.kz = [clamp(Math.atan2(q.x, q.z), -1.15, 1.15), clamp(-Math.atan2(q.y, hyp(q.x, q.z)), -.7, .8)]; }
  zeichne(dt) {
    const c = this.cur, z = P[this.zp], k = 1 - Math.exp(-dt * 7), R = this.rig, t = this.t; for (const n in z) { if (Array.isArray(z[n])) for (let i = 0; i < 3; i++) c[n][i] += (z[n][i] - c[n][i]) * k; else c[n] += (z[n] - c[n]) * k; } for (let i = 0; i < 2; i++) this.kopf[i] = damp(this.kopf[i], this.kz[i], 5, dt);
    const at = Math.sin(t * 1.7) * .006, mu = this.mund, g = this.gang ? Math.sin(this.gang) : 0, ga = this.gang ? 1 : 0; const hp = m([c.h[0], .989 + c.h[1] + Math.abs(g) * .03, c.h[2]]), q0 = Q().setFromAxisAngle(L, c.n * .5); const H = V(-.01, .989, -.003); R.begin(); R.root.makeRotationFromQuaternion(q0); { const a = H.clone().applyQuaternion(q0); R.root.setPosition(hp.x - a.x, hp.y - a.y, hp.z - a.z); }
    R.rot('Hips', Q()); R.rot('Spine', Q().setFromAxisAngle(L, c.n * .3 + at)); R.rot('Spine1', Q().setFromAxisAngle(L, c.n * .3)); R.rot('Spine2', Q().setFromAxisAngle(V(0, 1, 0), this.kopf[0] * .22 + g * .1)); R.rot('Neck', Q().setFromAxisAngle(V(0, 1, 0), this.kopf[0] * .30).multiply(Q().setFromAxisAngle(L, this.kopf[1] * .4 - .17 - c.n * .4))); R.rot('Head', Q().setFromAxisAngle(V(0, 1, 0), this.kopf[0] * .42 + Math.sin(t * .9) * .03).multiply(Q().setFromAxisAngle(L, this.kopf[1] * .55 - .31 - c.n * .4 + mu * .10 + Math.sin(t * 5.2) * .035 * Math.min(1, mu * 3))));
    const red = Math.min(1, mu * 2), b = Math.sin(t * 6.1) * .035 * red; const hand = (s, a, e) => { const p = [...c[a]]; p[1] += b * (s > 0 ? 1 : -1) + at; p[2] += Math.sin(t * 4.3 + s) * .03 * red + g * s * .16 * ga; if (this.zp === 'wink' && s < 0) p[0] += Math.sin(t * 9) * .10; const n = s > 0 ? 'Left' : 'Right'; R.up(R.ix[n + 'Shoulder']); R.ik(n + 'Arm', n + 'ForeArm', n + 'Hand', m(p), dir(c[e])); }; hand(1, 'L', 'el'); hand(-1, 'R', 'er');
    const fuss = (s, a) => { const p = [...c[a]]; if (this.zp === 'haeng' || this.zp === 'wink') { p[2] += Math.sin(t * 1.9 + s * 1.3) * .09; p[1] += Math.cos(t * 1.9 + s) * .02; } if (ga) { p[2] = Math.sin(this.gang + (s > 0 ? 0 : Math.PI)) * (this.hub ?? .32); p[1] = .09 + Math.max(0, Math.cos(this.gang + (s > 0 ? 0 : Math.PI))) * .14; } const n = s > 0 ? 'Left' : 'Right'; R.ik(n + 'UpLeg', n + 'Leg', n + 'Foot', m(p), dir(c.kn), Q().setFromAxisAngle(L, c.fk)); }; fuss(1, 'fl'); fuss(-1, 'fr'); R.end();
  }
}
