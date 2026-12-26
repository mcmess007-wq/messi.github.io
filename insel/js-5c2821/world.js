// Die Insel zusammensetzen: Gelände, Pflanzen, Orte, Dinge, Kollision, Licht, Feuer
import * as THREE from '../lib/three.module.min.js';
import { Sky } from './sky.js';
import { Terrain } from './terrain.js';
import { Water } from './water.js';
import { Plants } from './plants.js';
import { stack, flat, noiseTex, T_LAY, P_LAY } from './tex.js';
import { Models } from './models.js';
import { Orte } from './orte.js';
import { bauMat, bauMesh, bauGeo, Schilder } from './bau.js';
import { Kit } from './kit.js';
import { Collide, Nav } from './collide.js';
import { FX } from './fx.js';
import { haus, kacheln, Kleinkram } from './leicht.js';
import { json, b64, clamp, ss, damp, noise1, TAU } from './util.js';
export const WMODELS = ['felsA', 'felsB', 'heli', 'klo', 'truhe', 'boot', 'motor', 'kanister3', 'tape1', 'munkiste', 'verband', 'kokos', 'krabbe', 'moewe', 'hai', 'schuh2', 'flinte', 'schlaeger', 'patrone', 'muschel', 'schaedel', 'helm', 'laterne', 'funkgeraet', 'tiki', 'ring', 'werkbank', 'anker', 'stuhl', 'fernglas', 'teleskop', 'generator', 'lampe'];
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export class World {
  constructor(g) { this.g = g; const x = this.x = g.gfx; x.U.uNoise.value = noiseTex(); this.sky = new Sky(x); this.ter = new Terrain(x); this.mdl = new Models(x); this.VP = new THREE.Matrix4(); this.dyn = []; this.bend = []; this.t = 0; this.tk = { a: 'dusk', b: 'dusk', t: 0 }; }
  async load(step) {
    const x = this.x, s = x.q.tex, t = this.ter, p = (q) => q.then((v) => { step(); return v; }); const [, tc, tn, pc, pn, laubC, laubN, grasC, grasN] = await Promise.all([p(t.load()), p(stack(x, 't', T_LAY, 'c', s)), p(stack(x, 't', T_LAY, 'n', s)), p(stack(x, 'p', P_LAY, 'c', s)), p(stack(x, 'p', P_LAY, 'n', s)), p(flat(x, `assets/tex/laub_c_${s}.jpg`, { srgb: 1 })), p(flat(x, `assets/tex/laub_n_${s}.jpg`)), p(flat(x, 'assets/tex/gras_c.jpg', { srgb: 1 })), p(flat(x, 'assets/tex/gras_n.jpg')), this.mdl.load(WMODELS, step), 0]);
    this.tex = { tc, tn, pc, pn, laubC, laubN, grasC, grasN };
  }
  async build(pause) {
    const x = this.x, S = x.scene, t = this.ter, O = this.O = new Orte(t).build(), M = this.mdl; await pause(); t.build(this.tex.tc, this.tex.tn); this.water = new Water(x, t); await pause(); const pl = this.pl = new Plants(x, t); pl.build(this.tex, [M.c.felsA.G[0], M.c.felsB.G[0]]); await pause();
    const mat = this.mat = bauMat(x, this.tex); this.matD = bauMat(x, this.tex, { moos: 0, dyn: .7 }); for (const k of O.kits) { const q = bauMesh(k, mat, 0); if (k.n === 'wege') S.add(...kacheln(q, 45)); else { haus(q, x.U); S.add(q); } } await pause();
    this.pr = {}; const L = {}; for (const p of O.props) { const own = ['truhe', 'generator', 'lampe'].includes(p.m), m = M.make(p.m, own ? {} : { mats: (L[p.m] ??= M.make(p.m, p.m === 'laterne' ? { emi: [.9, .50, .18] } : {}).mats) }); m.position.set(p.x, p.y, p.z); m.rotation.set(0, p.a, p.rz || 0, 'YXZ'); m.scale.setScalar(p.s); m.p = p; S.add(m); (this.pr[p.id || p.m] ??= []).push(m); }
    this.sch = new Schilder(x, O.signs); S.add(this.sch.mesh); this.besondere(); this.fx = new FX(x, t); { const f = this.water.fuss; this.fx.gischt(f.x, f.y, f.z, 1.9); } await pause();
    // Kollision und Wege
    const C = this.col = new Collide(t); for (const k of O.kits) { for (const s of k.solids) if (s.t !== 'b' || s.hx > .02 && s.hz > .02) C.solid(s); for (const f of k.floors) { f.ort = k.n; C.floor(f); } } for (const q of pl.trees) C.solid({ t: 'c', x: q.x, z: q.z, r: q.r, y0: q.y - 1, y1: q.y + 7, baum: 1, dn: q.r < .12 }); for (const q of pl.L) if (q.ty === 8 && q.s > .5) C.solid({ t: 'c', x: q.x, z: q.z, r: .82 * q.s, y0: q.y - 1, y1: q.y + 1.05 * q.s, fels: 1 });
    { const h = O.mark.heli, c = Math.cos(h.a), s = Math.sin(h.a), q = (u, v, r, y1 = 3) => C.solid({ t: 'c', x: h.x + u * c + v * s, z: h.z - u * s + v * c, r, y0: h.y - 1, y1: h.y + y1, heli: 1 }); q(0, 2.6, 1.15); q(0, 1.2, 1.3); q(0, -.2, 1.25); q(0, -1.6, .8); q(0, -3, .45, 2.4); q(0, -4.4, .4, 2.4); } this.kloTuer = C.solid({ t: 'b', ...this.kloD, hx: .5, hz: .05, y0: O.mark.klo.p[1] - .3, y1: O.mark.klo.p[1] + 2.2 }); await pause(); this.nav = new Nav(C, t); await pause();
    for (const l of O.lights) { l.k = 0; if (l.fackel) l.src = this.fx.feuer(l.x, l.y - .02, l.z, .36, { m: .75, rauch: .5, f: .5, max: 52, on: l.on }); if (l.feuer) l.src = this.fx.feuer(l.x, l.y - .62, l.z, 1.15, { m: 1.5, rauch: 2.6, max: 90, on: 0 }); }
    { const k = O.mark.kamin; this.fx.feuer(k[0], k[1] + .02, k[2], .62, { rauch: 0, max: 26 }); }
    x.onShadow = (i, o, R) => { pl.shadow(i, o, R); t.schatten(i, o, R, x.U.uSunL.value, x.U.uCam.value); }; x.before = (dt) => this.vorBild(dt); this.klein = new Kleinkram(S); this.lamps = O.lights.slice(); this.setTime('dusk');
  }
  // Große Einzelstücke: Wrack, Klo, Boot, Truhe
  besondere() {
    const M = this.mdl, S = this.x.scene, O = this.O, m = O.mark; const H = this.heli = M.make('heli', { soot: .75 }), h = m.heli; H.position.set(h.x, h.y - .55, h.z); H.rotation.set(.07, h.a, .22, 'YXZ'); S.add(H); const R = H.parts.rotor[0]; R.visible = false; // Rotor abgebrochen
    { const B = this.rotor = M.make('heli', { soot: .5 }); for (const n of ['rumpf', 'heck', 'glas']) B.parts[n]?.forEach((q) => { q.visible = false; }); const r = B.parts.rotor[0], G = new THREE.Group(); r.position.set(0, -3.33, -1.07); G.add(B); B.position.set(0, 0, 0); G.position.set(h.x + 3.6, h.y + 1.35, h.z - 5.4); G.rotation.set(.42, 1.2, .30, 'YXZ'); S.add(G); this.rotorG = G; }
    const K = this.klo = M.make('klo', { two: 1 }), kp = m.klo; K.position.set(kp.p[0], kp.p[1], kp.p[2]); K.rotation.y = kp.a - Math.PI / 2; S.add(K); { const T = K.parts.tuer[0], P = new THREE.Group(); P.position.set(.44, 0, -.46); T.position.set(-.44, 0, .46); K.remove(T); P.add(T); K.add(P); this.kloP = P; { const k = new Kit('kloIn', 9), W = { t: [1.05, 1.08, 1.1], v: .04 }; k.box(0, .045, 0, 1.05, .05, 1.0, 'beton', { t: .55 }); k.box(-.36, .27, 0, .44, .42, .98, 'putz', W); k.cyl([-.34, .48, 0], [-.34, .505, 0], .235, .225, 20, 'putz', { ...W, cap: 'putz' }); k.cyl([-.34, .50, 0], [-.34, .508, 0], .15, .15, 18, 'stoff', { t: .03, v: 0, cap: 'stoff', capT: .02 }); k.cyl([-.545, .52, 0], [-.575, .92, 0], .21, .21, 18, 'putz', { ...W, cap: 'putz' }); k.cyl([-.05, .86, -.50], [-.05, .86, -.40], .055, .055, 14, 'putz', { ...W, cap: 'putz' }); k.box(-.05, .74, -.452, .09, .16, .004, 'putz', W); K.add(new THREE.Mesh(bauGeo(k.data()), this.matD)); } const c = Math.cos(kp.a), s = Math.sin(kp.a); this.kloD = { x: kp.p[0] + s * .62, z: kp.p[2] + c * .62, a: kp.a }; }
    const T = this.truhe = this.pr.truhe[0]; { const D = T.parts.deckel[0], P = new THREE.Group(); P.position.set(0, .255, -.268); D.position.set(0, -.255, .268); T.remove(D); P.add(D); T.add(P); this.truheD = P; const k = new Kit('truheIn', 3); k.box(0, .055, 0, .86, .03, .46, 'planken', { t: [.42, .30, .20] }); const I = new THREE.Mesh(bauGeo(k.data()), this.matD); T.add(I); }
    // Boot auf der Rampe
    const b = m.boot, B = this.boot = new THREE.Group(); const hull = this.hull = M.make('boot', { dyn: .5 }); B.add(hull); B.position.set(b.p[0], b.p[1] + .12, b.p[2]); B.rotation.set(0, b.a, 0, 'YXZ'); S.add(B); { const k = new Kit('loch', 5); const o = { t: [.03, .02, .015], v: 0 }, P = []; for (let i = 0; i < 11; i++) { const a = i / 11 * TAU, r = .15 + .06 * Math.sin(i * 2.7) + .03 * Math.sin(i * 5.1); P.push([Math.cos(a) * r, Math.sin(a) * r * .8, 0]); } const c = k.vert([0, 0, 0], [0, 0, 1], .5, .5, 'stoff', o.t), a = P.map((p) => k.vert(p, [0, 0, 1], p[0], p[1], 'stoff', o.t)); for (let i = 0; i < 11; i++) k.I.push(c, a[i], a[(i + 1) % 11]); const G = this.loch = new THREE.Mesh(bauGeo(k.data()), this.mat2 = bauMat(this.x, this.tex, { moos: 0, dyn: .5, two: 1 })); G.position.set(.625, .34, .55); G.rotation.set(-.36, 1.52, 0, 'YXZ'); B.add(G); }
    { const k = new Kit('flick', 6); const o = { t: [.62, .64, .67], v: .04, s: .5 }; [[.128, .07, .44], [.066, -.05, .50], [.004, .03, .53], [-.06, -.08, .50], [-.124, .06, .42], [.07, 1.42, .36], [-.10, 1.68, .38]].forEach(([y, r, w], i) => { k.push(i > 4 ? y : 0, i > 4 ? 0 : y, .006 + i * .0022, 0, 0, r); k.box(0, 0, 0, w, .074, .003, 'stoff', { ...o, t: [.55, .58, .62].map((v) => v * (1 + (i % 3 - 1) * .13)) }); k.pop(); }); const G = this.flick = new THREE.Mesh(bauGeo(k.data()), this.mat2); G.position.copy(this.loch.position); G.quaternion.copy(this.loch.quaternion); G.translateZ(.012); G.visible = false; B.add(G); }
    { const q = this.bMotor = M.make('motor', { dyn: .5 }); q.position.set(0, .52, -2.44); q.visible = false; B.add(q); const c = this.bKan = M.make('kanister3', { dyn: .5 }); c.position.set(.24, .13, -1.55); c.rotation.y = .5; c.visible = false; B.add(c); }
    // Stangen mit Lampen an der Fahrrinne: links rot, rechts grün
    { const k = new Kit('stangen', 77), K = this.ter.kurs; this.stangen = []; for (let s = 30; s < K.tor - 14; s += 41) for (const q of [-1, 1]) { const [x, z] = K.p(s + (q > 0 ? 6 : 0), q * 13.2), h = this.ter.h(x, z); if (h > -.25) continue; const r = k.r, a = r.r(-.12, .12), b = r.r(-.12, .12), y = r.r(1.9, 2.3), f = q < 0 ? [2.4, .30, .18] : [.35, 2.0, .55]; k.cyl([x, Math.max(h, -7) - .4, z], [x + a, y, z + b], .055, .042, 7, 'bambus', { t: .9, seg: 4 }); k.cyl([x + a, y - .02, z + b], [x + a, y + .05, z + b], .11, .11, 8, 'metall', { t: .4, cap: 'metall' }); k.cyl([x + a, y + .05, z + b], [x + a, y + .27, z + b], .075, .075, 9, 'stoff', { t: f, e: 1, v: 0, cap: 'stoff' }); k.cyl([x + a, y + .27, z + b], [x + a, y + .36, z + b], .12, .02, 8, 'metall', { t: .4 }); k.wrap?.([x + a * .8, y - .35, z + b * .8], .05, .14, 5, .012); this.stangen.push({ x: x + a, y: y + .16, z: z + b, q, s }); } const m = new THREE.Mesh(bauGeo(k.data()), this.mat); S.add(m); }
    // Bojen am Riff
    this.bojen = [-1, 1].map((s) => { const k = new Kit('boje', 4); const T = { t: s < 0 ? [1.5, .22, .14] : [.2, 1.1, .3], v: .04, s: .6 }; k.cyl([0, -.5, 0], [0, .35, 0], .55, .55, 16, 'metall', { ...T, cap: 'metall', capT: .5 }); k.cyl([0, .35, 0], [0, 1.9, 0], .34, .07, 10, 'metall', T); k.cyl([0, 1.9, 0], [0, 2.12, 0], .09, .09, 10, 'stoff', { t: s < 0 ? [2.2, .3, .2] : [.4, 2, .5], e: 1, v: 0, cap: 'stoff' }); const o = new THREE.Mesh(bauGeo(k.data()), this.matD); o.scale.setScalar(1.75); const T0 = m.tor; o.position.set(T0.x + s * T0.nx * T0.w, 0, T0.z + s * T0.nz * T0.w); S.add(o); return o; });
  }
  // ---------- Zeit und Himmel
  setTime(a, b = a, t = 0) { this.tk = { a, b, t }; this.sky.set(a, b, t); }
  // ---------- Licht: die 8 wichtigsten Punktlichter weich auswählen
  licht(cam, dt) {
    const U = this.x.U, A = this._la ??= []; A.length = 0; for (const l of this.lamps) { const on = l.on ? 1 : 0; l.k = damp(l.k ?? on, on, 5, dt); if (l.k < .01) continue; const d = Math.hypot(l.x - cam.x, l.y - cam.y, l.z - cam.z); if (d > l.r + 75) continue; l.q = Math.max(0, d - l.r * .6) + d * .12; A.push(l); } for (const l of this.dyn) { if (l.p <= 0) continue; l.k = 1; l.q = -5; A.push(l); }
    A.sort((a, b) => a.q - b.q); const q8 = A[8]?.q ?? 1e9; for (let i = 0; i < 8; i++) { const l = A[i], P = U.uPL.value[i], C = U.uPC.value[i]; if (!l) { P.set(0, -99, 0, 0); C.set(0, 0, 0); continue; } const f = 1 - (l.fl || 0) * (.5 + .5 * noise1(this.t * 9 + l.x, 3)) - (l.fl || 0) * .4 * Math.max(0, noise1(this.t * 23 + l.z, 5)); const w = l.k * f * l.p * clamp((q8 - l.q) / 6); const j = l.fl > .2 ? .05 : 0; P.set(l.x + noise1(this.t * 7, l.x | 0) * j, l.y + noise1(this.t * 8, l.z | 0) * j, l.z, l.r); C.set(l.c[0] * w, l.c[1] * w, l.c[2] * w); }
  }
  // Licht für kurze Zeit: Mündungsfeuer, Blitz
  flash(x, y, z, c, p, r, d = .08) { const l = { x, y, z, c, p, r, p0: p, d, t: 0, tmp: 1 }; this.dyn.push(l); return l; }
  vorBild(dt) { const x = this.x, c = x.camera, U = x.U; this.sky.update(dt); this.VP.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); this.ter.update(U.uCam.value, this.VP); this.pl.update(U.uCam.value, this.VP); this.klein?.update(U.uCam.value, c.projectionMatrix.elements[5] / 1.66, x.q.far); this.licht(U.uCam.value, dt); }
  update(dt, t, cam) {
    this.t = t; for (const l of this.dyn) if (l.tmp) { l.t += dt; l.p = l.p0 * Math.max(0, 1 - l.t / l.d); } this.dyn = this.dyn.filter((l) => !l.tmp || l.t < l.d); this.fx.update(dt, cam); for (const b of this.bojen) { b.position.y = this.water.y(b.position.x, b.position.z, t); b.rotation.set(Math.sin(t * 1.1 + b.position.z) * .08, 0, Math.sin(t * .9) * .09); }
    const B = this.x.U.uBend.value; for (let i = 0; i < B.length; i++) { const b = this.bend[i]; if (b) B[i].set(b.x, b.y, b.z, b.r); else B[i].set(0, -99, 0, .01); }
  }
  lit(l, on) { l.on = on ? 1 : 0; if (l.src) l.src.on = on ? 1 : 0; }
  // Boden: Art für Schrittgeräusche
  boden(x, z, y) { const c = this.col, h = c.ground(x, z, y); const F = c.last; if (F) return { y: h, a: F.t === 's' ? 'metall' : F.ort === 'boot' || F.ort === 'dorf' ? 'holz' : F.ort === 'flugzeug' ? 'metall' : F.ort === 'leucht' ? (F.t === 'k' ? 'metall' : 'stein') : 'holz' }; if (h < -.05) return { y: h, a: 'wasser' }; const t = this.ter; if (h < 2.2) return { y: h, a: 'sand' }; if (t.at(t.path, x, z) > .4) return { y: h, a: 'erde' }; return { y: h, a: t.at(t.hi, x, z) > .5 ? 'laub' : 'gras' }; }
}
