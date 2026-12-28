// Ebene !: Hinter der Stahltür ist es hell, sauber und still. Eine Durchsage heißt dich willkommen. Dann geht der Alarm los, und alles, was da ist, läuft dir nach.
import { levelKurz } from './reihe.js';
import * as THREE from '../lib/three.module.min.js';
import { rng } from './world.js';
import { THEMES } from './themes.js';
import { P } from './props.js';
import { G1 } from './level1.js';
import { G4 } from './kit4.js';
import { Level3, DV } from './level3.js';
import { Director } from './director.js';
import { Steam } from './steam.js';
import { Finale } from './finale.js';
import { BacteriaBody } from './bacteria.js';
import { smileMesh } from './smiler.js';
import { genRuf } from './genruf.js';
import { txt } from './text.js';
const V = THREE.Vector3, clamp = (a, b, c) => Math.max(b, Math.min(c, a)), sm = (t) => t * t * (3 - 2 * t);
const HINTEN = -3.3; // hier brechen sie durch die hintere Tür
const OBEN = 2.36, SPALT = 1.17; // Unterkante des Brandschutztors: offen und verklemmt

export class LevelRuf extends Level3 {
  constructor(g, seed) { super(g, seed); this.id = 999; this.name = levelKurz(999); this.theme = THEMES.klinik; this.step = 'stepB'; this.stepV = .75; this.stepSend = .5; this.space = 'garage'; this.amb = [['room', .34, 1.1], ['amb0', .10, 1.2]]; this.humV = .16; this.events = {}; this.wo = 0; }
  build() {
    const g = this.g, w = this.w = genRuf(this.seed), f = w.feat, r = this.r = rng(this.seed ^ 0x1b56c4e9); g.gfx.setWorld(w, this.theme); const e = g.ents; e.reset(); g.audio.world = w; this.used = new Set(); this.safe = []; this.steam = new Steam(g); this.vl = []; this.gates = []; this.ph = []; this.ledM = []; this.tint('klinik');
    this.paths(f); this.sperren(e, w, r, f); this.einrichten(e, w, r, f); this.bl = { k: 0 }; this.fin = new Finale(g, this); this.fin.build(e, w, r, f.room); this.meute(e);
    g.dir = this.dir = new Director(g, this); this.dir.cd = 1e9; g.field.buildSdf(w.allRects()); const D = g.field.lightData; D.fill(0); for (const l of w.lights) { l.I = l.base; const o = l.idx * 4; D[o] = l.I; D[o + 1] = l.rot; D[o + 2] = l.ox; D[o + 3] = l.oz; } g.field.converge(14);
  }
  zone() {}
  // ---------- Der Weg ----------
  paths(f) { const w = this.w; let [x, z] = f.path[0]; this.Q = [[x, z]]; this.L = [0]; for (let i = 1; i < f.path.length; i++) { x += w.d(x, f.path[i][0]); z += w.d(z, f.path[i][1]); const a = this.Q[i - 1]; this.Q.push([x, z]); this.L.push(this.L[i - 1] + Math.hypot(x - a[0], z - a[1])); } this.end = this.L[this.L.length - 2]; }
  at(s) { const L = this.L, Q = this.Q; if (s <= 0) { const a = Q[0], b = Q[1], l = L[1]; return [a[0] + (b[0] - a[0]) * s / l, a[1] + (b[1] - a[1]) * s / l]; } let i = 1; while (i < L.length - 1 && s > L[i]) i++; const u = clamp((s - L[i - 1]) / (L[i] - L[i - 1] || 1), 0, 1), a = Q[i - 1], b = Q[i]; return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; }
  proj(x, z, s0, back = 7, fwd = 10) { const w = this.w; let b = s0, bd = 1e9; for (let s = Math.max(-3.5, s0 - back); s < s0 + fwd; s += .3) { const p = this.at(s), d = Math.hypot(w.d(p[0], x), w.d(p[1], z)); if (d < bd) { bd = d; b = s; } } return b; }
  wegS(x, z) { return this.proj(x, z, this.end / 2, this.end, this.end); }
  dir2(s) { const a = this.at(s - .5), b = this.at(s + .5), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; }
  // ---------- Was im Weg ist ----------
  sperren(e, w, r, f) {
    const T = this, S = f.schleuse, tor = (q) => { const ry = q.d < 2 ? Math.PI / 2 : 0; e.add(P.steelFrame(), e.M.v, q.x, 0, q.z, ry); return e.makeDoor({ x: q.x, z: q.z, ry, geo: P.steelDoor(), heavy: true, open: false }); }; this.dS = tor(S.tuer); this.dS.locked = true; { const q = S.ein, n = DV[q.d]; const D = tor({ x: w.wrap(q.x + n[0] * .1), z: w.wrap(q.z + n[1] * .1), d: q.d }); D.locked = true; this.dVor = D; const sw = e.mat({ tint: [.002, .003, .003], rough: 1, spec: 0, aoK: 0 }); e.add(G4.dunkel(), sw, w.wrap(q.x + n[0] * .02), 0, w.wrap(q.z + n[1] * .02), Math.atan2(n[0], n[1])); }
    { const n = DV[S.d], q = S.tuer; this.plate('!', q.x - n[0] * .13, 2.42, q.z - n[1] * .13, Math.atan2(-n[0], -n[1]), '#8d1f16', .34, .26); }
    this.dev = f.dev.map((D) => { const v = DV[D.d], O = { ...D, v, s: this.wegS(D.x, D.z) }, ax = D.d < 2, rot = ax ? Math.PI / 2 : 0;
      if (D.type === 'bett') { O.ry = rot + (r.chance(.5) ? Math.PI : 0) + r.range(-.10, .10); O.quer = ax ? [0, D.s] : [D.s, 0]; // quer über den Gang
        if (D.art === 'stuhl') { const G = new THREE.Group(); for (const [x, y, z, a, b, c] of [[-.18, .30, .16, -1.5, .10, .05], [.24, .34, -.18, 1.62, 3.0, -.09]]) { const m = new THREE.Mesh(G4.stuhl(), e.M.v); m.position.set(x, y, z); m.rotation.set(a, b, c, 'YXZ'); G.add(m); } O.e = e.add(G, null, D.x, 0, D.z, O.ry); }
        else if (D.art === 'schrank') { O.ry = Math.atan2(-O.quer[1], O.quer[0]); O.e = e.add(G4.schrank(), e.M.v, D.x, 0, D.z, O.ry); } else O.e = e.add(G4.bett(), e.M.v, D.x, 0, D.z, O.ry);
        O.dyn = D.art === 'roll' || D.art === 'schrank'; O.sol = w.addSolid({ x: D.x, z: D.z, hx: ax ? .47 : 1.1, hz: ax ? 1.1 : .47, h: D.art === 'schrank' ? .5 : .78 }); T.stell(O, O.dyn ? 0 : 1); O.act = e.act({ x: D.x, y: .75, z: D.z, r: .8, reach: 2.6, label: txt('Drüberspringen'), on: () => !O.weg && O.k === 1 && T.vorne(O), use: () => T.huepf(O) }); }
      if (D.type === 'enge') { O.e = e.add(G4[D.art](), e.M.v, D.x, 0, D.z, ax ? (v[0] > 0 ? -1 : 1) * Math.PI / 2 : v[1] > 0 ? Math.PI : 0); O.sol = w.addSolid({ x: D.x, z: D.z, hx: ax ? .34 : .58, hz: ax ? .58 : .34, h: 2 }); if (D.art === 'automat') { const l = e.light(w.wrap(D.x - v[0] * .6), 1.2, w.wrap(D.z - v[1] * .6), 2.6, [.75, .95, 1]); l.k = .5; } }
      if (D.type === 'balken') { O.ry = rot + (r.chance(.5) ? Math.PI : 0); O.e = e.add(G4[D.art](), e.M.v, D.x, 0, D.z, O.ry); O.dyn = D.art === 'lampe'; e.add(G4.schutt(), e.M.v, D.x, 0, D.z, r() * 6, { far: 24 }); if (O.dyn) { O.l = e.light(D.x, 1.5, D.z, 4.2, [.85, .95, 1]); O.l.k = 0; } O.sol = w.addSolid({ x: D.x, z: D.z, hx: ax ? .24 : 1.2, hz: ax ? 1.2 : .24, y0: 1.15, h: 3 }); T.stell(O, O.dyn ? 0 : 1); }
      if (D.type === 'tor') { e.add(G4.torrahmen(), e.M.v, D.x, 0, D.z, rot); O.y = OBEN; O.e = e.add(G4.tor(), e.M.v, D.x, O.y, D.z, rot); O.sol = w.addSolid({ x: D.x, z: D.z, hx: ax ? .08 : 1.2, hz: ax ? 1.2 : .08, y0: OBEN, h: 3 }); O.l = e.light(w.wrap(D.x - v[0] * .7), 2.2, w.wrap(D.z - v[1] * .7), 3.4, [1, .5, .08]); O.l.k = 0; }
      if (D.type === 'tuer') { e.add(P.steelFrame(), e.M.v, D.x, 0, D.z, rot); const K = O.D = e.makeDoor({ x: D.x, z: D.z, ry: rot, geo: P.steelDoor(), heavy: true, open: false }); e.unact(K.act); O.act = e.act({ x: D.x, y: 1.05, z: D.z, r: .62, tall: .7, reach: 2.4, get label() { return K.open ? txt('Zuschlagen') : txt('Aufstoßen'); }, on: () => !O.gone, use: () => T.kick(O) }); }
      return O; });
  }
  // Was sich erst bewegt, wenn du kommst: Bett rollt aus der Reihe an der Wand quer, Schrank kippt, Leuchte kracht herunter. k = 0 (wartet) bis 1 (im Weg)
  stell(O, k) {
    const w = this.w, m = O.e.mesh; O.k = k; if (O.sol) O.sol.on = k > .6; const f = (x, z) => { O.e.x = w.wrap(x); O.e.z = w.wrap(z); };
    if (O.art === 'roll') { const u = sm(k), a = 1 - u; f(O.x - O.quer[0] * .62 * a, O.z - O.quer[1] * .62 * a); m.rotation.set(0, O.ry + 1.571 * a, Math.sin(k * 9) * .03 * a, 'YXZ'); m.position.y = 0; }
    else if (O.art === 'schrank') { const u = k * k; f(O.x - O.quer[0] * .62, O.z - O.quer[1] * .62); m.position.y = 0; m.rotation.set(0, O.ry, -Math.PI / 2 * u, 'YXZ'); }
    else if (O.art === 'lampe') { const u = k * k; m.position.y = 1.36 * (1 - u); m.rotation.set(0, O.ry, Math.sin(k * 3.1) * .12, 'YXZ'); }
  }
  bewegt(O, dt, d) {
    if (O.weg) return; const A = this.g.audio, p = this.g.player; if (!O.tr) { if (d > 9.5 || d < .5) return; O.tr = true; if (O.art === 'roll') { A.at('gate', O.x, .4, O.z, { vol: 1, ref: 3, rate: 1.7 })?.stop(.7); A.at(A.pick('clang', 3), O.x, .6, O.z, { vol: 1, ref: 3.5 }); } else if (O.art === 'schrank') A.at('creak2', O.x, 1.2, O.z, { vol: 1.2, ref: 3.5, rate: 1.3 }); else { A.at(A.pick('spark', 2), O.x, 2.4, O.z, { vol: 1.2, ref: 4 }); O.l.k = 1.5; } }
    if (O.k < 1) { this.stell(O, Math.min(1, O.k + dt / (O.art === 'schrank' ? .75 : O.art === 'roll' ? .6 : .4))); if (O.k === 1) { A.at(O.art === 'roll' ? 'clang1' : 'smash', O.x, .5, O.z, { vol: 1.2, ref: 4 }); p.shake = Math.max(p.shake, .35); } }
    if (O.l) O.l.k = O.k < 1 ? 1.5 : Math.random() < dt * 9 ? 1.2 : O.l.k * Math.exp(-dt * 9);
  }
  vorne(O) { const p = this.g.player, w = this.w; return -(w.d(O.x, p.x) * O.v[0] + w.d(O.z, p.z) * O.v[1]) > .3; }
  huepf(O) { const p = this.g.player, w = this.w, d = -(w.d(O.x, p.x) * O.v[0] + w.d(O.z, p.z) * O.v[1]); if (d < .2 || d > 2.9 || !p.sprung(O.v[0], O.v[1], Math.max(2.1, d + 1.15), .74)) return; this.g.audio.at(this.g.audio.pick('clang', 3), O.x, .6, O.z, { vol: .45, ref: 2 }); this.g.save.hupf = true; }
  kick(O) { const g = this.g, D = O.D, p = g.player; if (D.open) { if (Math.abs(D.a) < 1) return; g.ents.closeDoor(D, 'player'); D.v = 15; g.audio.at('slam', D.x, 1.1, D.z, { vol: 1.1, ref: 3 }); O.held = true; p.shake = Math.max(p.shake, .3); return; } O.held = false; g.ents.openDoor(D, p); D.v = 9; g.audio.at('slam', D.x, 1.1, D.z, { vol: .7, ref: 2.5, rate: 1.2 }); p.kick = .8; }
  // ---------- Türen, Geländer, Schilder, Wartehalle ----------
  einrichten(e, w, r, f) {
    const L0 = f.legs, C = w.C, wand = .9, fr = [], bl = [], gl = [], li = [], pa = []; this.tueren = []; const ry = (L, s) => Math.atan2(-L.quer[0] * s, -L.quer[1] * s), halle = (L, q) => L.n === 2 && q > 13.4 && q < 24.6;
    const tex = (pf) => e.canvas(512, 256, (c) => { c.fillStyle = '#0a5a38'; c.fillRect(0, 0, 512, 256); c.strokeStyle = '#d9f5e6'; c.lineWidth = 8; c.strokeRect(12, 12, 488, 232); c.fillStyle = '#e8fff2'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 74px "Arial Narrow",Arial'; c.fillText(txt('AUSGANG'), 256, 76); c.lineWidth = 26; c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = '#e8fff2'; c.save(); c.translate(256, 172); c.scale(pf, 1); c.beginPath(); c.moveTo(-120, 0); c.lineTo(110, 0); c.moveTo(62, -44); c.lineTo(112, 0); c.lineTo(62, 44); c.stroke(); c.restore(); }), M = [1, -1].map((k) => { const t = tex(k); return e.mat({ map: t, emap: t, emis: .9, emisCol: [1, 1, 1], rough: .4, spec: .6, aoK: 0 }); }), SG = new THREE.PlaneGeometry(.96, .48);
    for (const L of L0) {
      const D = this.dev.filter((o) => o.leg === L.n), frei = (q, m) => D.every((o) => Math.abs(o.q - q) > m) && !(L.n === 0 && q < 7.2), v = DV[L.d], tq = [];
      for (const s of [-1, 1]) for (let q = 3.4 + r.range(0, 1.6); q < L.len - 1.2; q += 3.6 + r.range(0, 1.6)) { if (!frei(q, 1.9) || halle(L, q)) continue; const [x, z] = L.q(q, s * wand), a = ry(L, s); fr.push({ x, z, ry: a }); tq.push([s, q]); this.tueren.push({ x, z, ry: a, L, q, s, nx: -L.quer[0] * s, nz: -L.quer[1] * s }); }
      for (const s of [-1, 1]) for (let q = 2.7; q < L.len - .4; q += 1) { if (halle(L, q) || (L.n === 0 && q < 6) || !frei(q, D.some((o) => o.type === 'tuer') ? .8 : .7) || tq.some(([a, b]) => a === s && Math.abs(b - q) < 1)) continue; const [x, z] = L.q(q, s * wand); gl.push({ x, z, ry: ry(L, s) }); }
      for (let q = L.n ? 1.35 : 5.6; q < L.len + 1.4; q += 1) { const [x, z] = L.q(q, .42); li.push({ x, z, ry: L.d < 2 ? Math.PI / 2 : 0 }); }
      for (let i = 0; i < L.len / 2.2; i++) { const [x, z] = L.q(r.range(L.n ? 2 : 7, L.len), r.range(-.8, .8)); pa.push({ x, y: .004 + i * .0004, z, ry: r() * 6.28 }); }
      const n = L0[L.n + 1]; if (n) { const [x, z] = L.q(L.len + 1 + wand), u = DV[n.d], re = u[0] * -v[1] + u[1] * v[0] > 0; e.add(SG, M[re ? 0 : 1], w.wrap(x - v[0] * .012), 1.86, w.wrap(z - v[1] * .012), Math.atan2(-v[0], -v[1]), { far: 60 }); }
      if (r.chance(.8) || L.n === 0) { const q = L.len - .6, s = n ? (DV[n.d][0] * L.quer[0] + DV[n.d][1] * L.quer[1] > 0 ? -1 : 1) : 1, [x, z] = L.q(q, s * .68); e.add(G4.tropf(), e.M.v, x, 0, z, r() * 6, { far: 30 }); }
    }
    // einige Türen fliegen auf, wenn du vorbeirennst: Dahinter ist es schwarz, und etwas lacht
    const K = r.shuffle(this.tueren.filter((t) => !(t.L.n === 0 && t.q < 16))), rein = []; for (const t of K) { t.weg = this.wegS(...t.L.q(t.q)); if (rein.length < 9 && rein.every((o) => Math.abs(o.weg - t.weg) > 12)) rein.push(t); } this.pops = rein.sort((a, b) => a.weg - b.weg); const sw = e.mat({ tint: [.002, .003, .003], rough: 1, spec: 0, aoK: 0 });
    for (const t of this.tueren) { const c = Math.cos(t.ry), s = Math.sin(t.ry), hx = t.x - c * .48 + t.nx * .035, hz = t.z + s * .48 + t.nz * .035; if (!rein.includes(t)) { bl.push({ x: hx, z: hz, ry: t.ry }); continue; } t.e = e.add(G4.blatt(), e.M.v, hx, 0, hz, t.ry); e.add(G4.dunkel(), sw, t.x + t.nx * .006, 0, t.z + t.nz * .006, t.ry); const S = smileMesh(this.g.gfx.mats); e.own.push(S.mat); t.u = S.mat.uniforms; t.u.uK.value = 0; t.u.uOpen.value = .8; t.sm = e.add(S.geo, S.mat, t.x + t.nx * .05, .05, t.z + t.nz * .05, t.ry, { order: 9 }); t.sm.mesh.scale.setScalar(.72); t.sm.mesh.visible = false; t.a = 0; }
    e.instanced(G4.rahmen(), e.M.vi, fr); e.instanced(G4.blatt(), e.M.vi, bl); e.instanced(G4.gelaender(), e.M.vi, gl); { const g = new THREE.BoxGeometry(.075, .004, C); e.instanced(g, e.mat({ tint: [.42, .03, .02], rough: .4, spec: .6, aoK: 0, inst: true }), li); } e.instanced(G4.zettel(), e.mat({ tint: [.62, .61, .55], rough: .9, spec: .2, aoK: 0, inst: true }), pa);
    // Wartehalle
    { const L = L0[2], st = [], solid = (x, z, a, b, h) => w.addSolid({ x: w.wrap(x), z: w.wrap(z), hx: L.d < 2 ? a : b, hz: L.d < 2 ? b : a, h }); for (const s of [-1, 1]) for (const q of [15.8, 17.6, 19.6, 21.4]) { if (r.chance(.15)) continue; const [x, z] = L.q(q, s * 2.6); st.push({ x, z, ry: ry(L, s) + r.range(-.06, .06) }); solid(x, z, .8, .3, .9); } e.instanced(G4.stuhl(), e.M.vi, st); for (const [q, v, a] of [[17.1, -1.65, .5], [20.6, 1.5, -.3]]) { const [x, z] = L.q(q, v); e.add(G4.bett(), e.M.v, x, 0, z, (L.d < 2 ? 0 : Math.PI / 2) + a); w.addSolid({ x, z, hx: 1.0, hz: .45, h: .78, rot: (L.d < 2 ? 0 : Math.PI / 2) + a }); } for (const [q, v] of [[16.3, 1.6], [22, -1.9]]) { const [x, z] = L.q(q, v); e.add(G4.tropf(), e.M.v, x, 0, z, r() * 6); } }
    // Drehleuchten für den Alarm
    this.rund = []; for (const L of L0) for (const q of L.len > 20 ? [L.len * .30, L.len * .66, L.len + 1] : [L.len * .5]) { if (L.n === 0 && q < 8) continue; const [x, z] = L.q(q, L.n === 6 ? .5 : 0), l = e.light(x, 2.2, z, 7.5, [1, .10, .04]); l.k = 0; e.add(G1.beacon(), e.M.glass, x, w.H - .02, z, 0, { far: 44 }); this.rund.push({ l, s: this.wegS(x, z) }); }
    const [mx, mz] = L0[0].q(1.6); this.dose = { x: mx, z: mz };
  }
  // Was hinter dir her ist: das Wesen, zwei weitere, und dazwischen lauter Zähne im Dunkeln
  meute(e) {
    const g = this.g, low = g.gfx.q.lowq; this.rudel = []; this.zaehne = []; if (!g.diff.monster) return; for (let i = 0; i < (low ? 1 : 2); i++) { const b = new BacteriaBody(g.gfx.mats); e.own.push(b.mat); b.mesh.visible = false; e.group.add(b.mesh); this.rudel.push({ b, lag: 2.3 + i * 1.9, lat: i ? -.52 : .55, yaw: 0, x: 0, z: 0, root: new V(), h: .82 + i * .1 }); }
    for (let i = 0; i < (low ? 3 : 6); i++) { const S = smileMesh(g.gfx.mats); e.own.push(S.mat); const t = e.add(S.geo, S.mat, 0, 0, 0, 0, { order: 9 }); t.mesh.visible = false; S.mat.uniforms.uK.value = 1.5; this.zaehne.push({ e: t, u: S.mat.uniforms, lag: 3.4 + i * 1.25, lat: [-.7, .6, -.15, .75, -.6, .2][i], ph: i * 1.7 }); }
  }
  // ---------- Ablauf ----------
  obj() { this.g.objective = this.stage === 0 ? txt('Warte, bis die Tür aufgeht.') : this.stage === 1 ? txt('Lauf. Dem roten Strich nach.') : this.fin.objective(); }
  start(fresh, stage) {
    const g = this.g, p = g.player; this.stage = stage; g.fade = 0; g.blackV = 0; g.freshN = 5; this.obj(); if (stage >= 2) { this.fin.resume(); return; } if (stage === 1) { this.respawn(true); g.run(g.wake(2.2)); return; }
    const a = this.at(-.6), d = this.dir2(1); p.reset(w0(this, a[0]), w0(this, a[1]), Math.atan2(-d[0], -d[1])); g.run(this.ankunft());
  }
  // Dunkle Schleuse, dann Licht, Musik und die Durchsage. Die Tür bleibt zu, bis sie da sind: Vorlaufen geht nicht
  *ankunft() {
    const g = this.g, A = g.audio, w = this.w, p = g.player, S = w.lights.find((l) => l.zone === 'schleuse'), D = this.dS; S.mode = 'dead'; S.on = 0; for (const l of w.lights) if (l.zone === 'flur') l.on = 0; this.dVor.on = false; g.state = 'play'; g.fade = 1; if (!g.input.locked && !g.input.touch && !g.input.lockFailed && !g.opts.manual) g.input.lock(); A.play('breath', { vol: .55 })?.stop(4); yield 2.6; A.at('switch', S.x, 2.5, S.z, { vol: 1.1 }); S.mode = 'ok'; S.on = 1; S.off = .06; yield .5; S.off = .08; yield 1.0; g.osd.show(levelKurz(999).toUpperCase(), 5); yield .6; if (this.stage !== 0) return; A.at('ding', D.x, 2.2, D.z, { vol: .8, rate: .8 }); this.musik(); yield 1.2; yield* this.empfang();
  }
  // Kaufhausmusik aus einem Deckenlautsprecher
  musik() { const A = this.g.audio; this.mus = A.at('musicbox', this.dose.x, 2.6, this.dose.z, { vol: .55, ref: 5, loop: true, occ: false, send: 1, rate: .92 }); }
  *empfang() {
    const g = this.g, A = g.audio, T = this; if (this.stage !== 0) return; if (!this.dran) { this.dran = 1; g.mp.sende('alarm', 1); } A.play('chime', { vol: .5, send: .9 }); yield 1.4; if (this.stage !== 0) return; const T0 = g.say('r0', { vol: 1, bus: 'sfx', send: .9 }); g.hint(g.objective, 4); yield T0 + .6; for (let i = 0; i < 26 && this.stage === 0; i++) { this.mus?.set({ rate: .92 - i * .022 }); yield .06; } if (this.stage === 0) yield* this.alarm();
  }
  mit(k) { if (k === 1) this.dran = this.dran || 1; if (k === 2 && this.stage === 0) { if (this.g.state === 'dead') return; if (this.g.state === 'play') this.g.run(this.alarm()); } }
  // Licht aus, ein Satz im Dunkeln, dann Rot
  *alarm(kurz) {
    if (this.fl) return; const g = this.g, A = g.audio, w = this.w, p = g.player, T = this, D = g.diff, dS = this.dS, F = this.fl = { ps: this.wo, hs: HINTEN, v: 0, wait: 0, t: 0, go: false }; this.stage = 1; this.obj(); if (!kurz) { g.mp.sende('alarm', 2); g.checkpoint(); } this.dran = 2; this.mus?.stop(.05); this.mus = null; A.play('powerdown', { vol: 1 }); for (const l of w.lights) { l.mode = 'dead'; l.on = 0; } g.hint('', 0); g.objective = ''; A.duck(20000, .1); const n = DV[w.feat.schleuse.d]; if (dS.open) { g.ents.closeDoor(dS, 'house'); dS.v = 14; } yield kurz ? .7 : 1.3; const dV = this.dVor;
    const knall = (v) => { dV.bang = .4; A.at('slam', dV.x, 1.2, dV.z, { vol: v, ref: 5, occ: false, rate: .8 + Math.random() * .2 }); A.at('heavy', dV.x, 1.2, dV.z, { vol: v, ref: 5, occ: false }); p.shake = Math.max(p.shake, .5); }; if (!kurz) { A.play('chime', { vol: .4, send: .9, rate: .82 }); yield 1.2; const T1 = g.say('r1', { vol: 1, bus: 'sfx', send: .9, rate: .96 }); if (D.monster) { yield T1 * .28; knall(1.0); yield T1 * .27; knall(1.3); yield T1 * .27; knall(1.5); yield T1 * .18; } else yield T1; } else if (D.monster) { knall(1.2); yield .6; }
    this.tint('red'); this.al = A.play('alarm', { vol: 0, loop: true, bus: 'sfx', send: .5 }); this.al?.set({ vol: .55 }); this.rot = true; const R = w.lights.filter((l) => l.zone === 'flur' || l.zone === 'schleuse').map((l) => { l.s ??= l.zone === 'schleuse' ? 0 : this.wegS(l.x, l.z); return l; }).sort((a, b) => Math.abs(a.s - F.ps) - Math.abs(b.s - F.ps)); g.run((function* () { let i = 0; for (const l of R) { if (T.fl !== F) return; l.mode = 'ok'; l.on = 1; l.off = 0; if (i++ < 12) { A.at('switch', l.x, 2.5, l.z, { vol: .9, ref: 4, send: 1 }); yield .07; } } })());
    dS.locked = false; g.ents.openDoor(dS, p); dS.v = 13; A.at('slam', dS.x, 1.1, dS.z, { vol: 1.2, ref: 4 }); // Tür auf, und fast im selben Moment brechen sie hinten durch
    F.ps = this.wo; F.wait = D.perma ? 1.5 : 2; F.go = true; this.obj(); g.hint(txt('LAUF! Dem roten Strich nach.'), 4); g.onChase(true); p.endless = true;
  }
  // ---------- Die Jagd ----------
  // Verfolger läuft auf der Strecke, hält Druck, bleibt aber fair
  chase(dt) {
    const g = this.g, F = this.fl, p = g.player, h = g.hunter, w = this.w, A = g.audio, D = g.diff, T = this; if (!F?.go || g.state !== 'play') return; F.t += dt; F.ps = this.wo = this.proj(p.x, p.z, F.ps); F.wait -= dt; const end = this.end, hart = D.perma, tch = g.input.touch;
    if (D.monster && !h.active && F.wait < .9) { const q = this.at(F.hs), d = this.dir2(1); const dV = this.dVor; dV.locked = false; h.spawn(q[0], q[1], 'script'); h.yaw = Math.atan2(d[0], d[1]); h.script = (dt, o) => { o.run = F.wait <= 0; o.mouth = F.wait > 0 ? 1 : .55 + .35 * Math.sin(h.t * 9); o.look = F.wait > 0 || F.ps - F.hs < 9 ? p : null; o.lean = F.wait > 0 ? -.05 : undefined; }; g.ents.openDoor(dV, h, true); p.shake = 1; A.at(A.pick('scream', 3), h.x, 1.8, h.z, { vol: 1.7, ref: 6, occ: false, send: 1 }); g.run((function* () { yield .35; A.at('scream2', h.x, 1.8, h.z, { vol: 1.1, ref: 6, occ: false, send: 1, rate: .8 }); yield .3; A.at(A.pick('laugh', 3), h.x, 1.8, h.z, { vol: 1.2, ref: 6, occ: false, send: 1 }); })()); }
    if (F.wait <= 0) {
      const gap = F.ps - F.hs, slow = p.speed < 2.4; F.slow = slow ? (F.slow || 0) + dt : 0; let v = (D.chase || 3.6) + .12; const mc = Math.min(4, g.mercy || 0), G0 = (hart ? 5 : 6.5) + mc - 1.3 * p.back;
      // Rennt man sauber, wächst der Vorsprung langsam. Bleibt man hängen, holt es auf, aber nicht mit vollem Tempo
      if (gap > G0) v += .55 + (gap - G0) * .34; else if (slow) v *= hart ? .85 : Math.max(.5, .60 + .035 * gap - .05 * mc); else v = Math.min(v, Math.max(hart ? 3.8 : 3.3, p.speed * (hart ? (gap < 4 ? .92 : .985) : gap < 4 ? .86 : gap < 6 ? .93 : .97))); if (F.slow > 1.6) v += .4; if (!D.monster) v = gap < 9 ? 0 : v;
      // letzte Chance: Ganz nah bleibt es kurz stehen und brüllt. Nach einem und zwei Dritteln der Strecke gibt es sie wieder
      const gm = hart || !mc ? 1 : 2, dr = Math.floor(F.ps / end * 3); if (F.dr !== dr) { F.dr = dr; F.gift = gm; } if (D.monster && gap < 2.4 && F.gift > 0 && !(F.halt > 0)) { F.gift--; F.halt = .85; A.at(A.pick('scream', 3), h.x, 1.8, h.z, { vol: 1.5, ref: 5, send: 1 }); p.shake = 1; } if (F.halt > 0) { F.halt -= dt; v = F.v = 0; }
      F.v += (v - F.v) * Math.min(1, dt * 3.2); let hs = F.hs + F.v * dt; if (D.monster) for (const O of this.dev) {
        if (F.hs >= O.s || hs <= O.s - 1.05) continue; if (O.type === 'bett' && !O.weg) this.schleudern(O, gap);
        if ((O.type === 'tuer' && !O.D.open && !O.D.closing) || (O.type === 'tor' && O.y < .6 && !O.auf)) { hs = O.s - .95; F.v = 0; const zu = O.type === 'tor' || O.held; O.w = (O.w ?? (O.type === 'tor' ? (hart ? 1.5 : 2.1) : zu ? 1.5 : .5)) - dt; if (zu && (O.bt = (O.bt || 0) - dt) < 0) { O.bt = .5; if (O.D) O.D.bang = .35; else O.wk = .3; A.at('heavy', O.x, 1.2, O.z, { vol: 1.5, ref: 4 }); A.at('slam', O.x, 1.2, O.z, { vol: .9, ref: 4, rate: .7 }); p.shake = Math.max(p.shake, .3); if (O.type === 'tor' && !O.hit) { O.hit = true; g.sticker('dampf'); g.hint(txt('Das Tor hält sie auf. Weiter!'), 2.6); } } if (O.w <= 0) { if (O.D) { g.ents.openDoor(O.D, h, true); O.gone = true; } else { O.auf = true; A.at('smash', O.x, 1.2, O.z, { vol: 1.3, ref: 5 }); } } }
      }
      F.hs = hs; if (h.active && D.monster) { const a = this.at(F.hs - .5), b = this.at(F.hs + .5), x = w.wrap((a[0] + b[0]) / 2), z = w.wrap((a[1] + b[1]) / 2), dx = w.d(h.x, x), dz = w.d(h.z, z); if (Math.hypot(b[0] - a[0], b[1] - a[1]) > .2) { let q = Math.atan2(b[0] - a[0], b[1] - a[1]) - h.yaw; q -= Math.PI * 2 * Math.round(q / (Math.PI * 2)); h.yaw += q * Math.min(1, dt * 9); } h.x = x; h.z = z; h.sp = Math.hypot(dx, dz) / Math.max(dt, .001); const d = h.dist(); if (d < 1.12 && gap < 2.2 && this.stage === 1 && !this.fin.shutting) { this.lose(); return; } if (Math.random() < dt * .5) A.at(Math.random() < .55 ? A.pick('scream', 3) : A.pick('laugh', 3), h.x, 1.6, h.z, { vol: 1, rate: .9 + Math.random() * .25, ref: 4, send: 1 }); }
    }
    for (const O of this.dev) { const d = O.s - F.ps;
      if (O.dyn) this.bewegt(O, dt, d); if (O.type === 'bett' && !O.weg && O.k === 1) { if (d > 0 && d < 8 && !O.tip) { O.tip = 1; g.tipOnce('bett', tch ? txt('NIMM: drüberspringen!') : txt('LEERTASTE oder E: drüberspringen!'), 3); } if (d > .2 && d < 2.5 && g.input.pressed('Space')) this.huepf(O); O.st = d > 0 && d < 1.35 && p.speed < 1.3 && !p.vault ? (O.st || 0) + dt : 0; if (O.st > (hart ? 1 : .75)) { O.st = 0; this.huepf(O); } } // wer nur dagegenrennt, kommt trotzdem drüber, nur langsamer
      if (O.type === 'balken' && O.k === 1) { if (d > 0 && d < 8 && !O.tip) { O.tip = 1; g.tipOnce('balken', tch ? txt('DUCK beim Rennen: drunter durchrutschen!') : txt('C beim Rennen: drunter durchrutschen!'), 3); } this.drunter(O, d, dt, hart); }
      if (O.type === 'tor') { if (d < 9.4 && !O.los) { O.los = true; O.l.k = 1; O.snd = A.at('gate', O.x, 2.2, O.z, { vol: 1.2, ref: 4, rate: 1.15 }); A.at('buzzer', O.x, 2.3, O.z, { vol: .8, ref: 4 }); g.hint(tch ? txt('Das Tor geht zu! DUCK!') : txt('Das Tor geht zu! Drück C!'), 2.4); } if (!O.zu && d < -.75) { O.zu = true; } this.drunter(O, d, dt, hart); }
      if (O.type === 'tuer') { O.st = d > 0 && d < 1.3 && p.speed < 1 && !O.D.open ? (O.st || 0) + dt : 0; if (O.st > .5 && !hart) { O.st = 0; this.kick(O); } } }
    for (const t of this.pops) if (!t.done && F.ps > t.weg - (t.weg % 2 > 1 ? 5 : 1.2)) { t.done = true; t.tgt = 1.9; if (D.monster) { t.sm.mesh.visible = true; A.at(A.pick('laugh', 3), t.x, 1.6, t.z, { vol: 1.3, ref: 3, send: .8, rate: .9 + Math.random() * .3 }); } A.at('slam', t.x, 1.2, t.z, { vol: 1.3, ref: 3.5 }); p.shake = Math.max(p.shake, .5); g.flickerBurst(.5, t.x, t.z, 7); }
    // Dunkelheit frisst den Flur hinter dir
    const dk = F.hs - (D.monster ? 7.5 : 2.4); for (const l of w.lights) if (l.s !== undefined && l.on) { if (D.monster && l.s > F.hs - 1.4 && l.s < F.hs + 3.4 && l.s < F.ps - 1.5) { if (!(l.off > 0) && Math.random() < dt * 14) l.off = .05 + Math.random() * .16; } else if (l.s < dk) { l.on = 0; l.mode = 'dead'; A.at(Math.random() < .5 ? 'switch' : A.pick('spark', 2), l.x, 2.5, l.z, { vol: .9, ref: 4, send: 1 }); } }
    const call = (id) => { if (F[id]) return; F[id] = true; g.say(id, { vol: .95, bus: 'sfx', send: .8 }); }; if (F.ps > end * .40) call('k1'); if (F.ps > end - 24) call('k2');
    if (F.ps > end - 9 && !F.near) { F.near = true; F.hs = Math.max(F.hs, F.ps - 11); this.fin.lampOn(); } if (this.fin.inside(p, .75) && this.stage === 1 && !this.fin.shutting) this.fin.arrive();
  }
  drunter(O, d, dt, hart) { const g = this.g, p = g.player, A = g.audio; if (hart || (O.type === 'tor' && O.y > 1.5)) return; O.st = d > 0 && d < 1.3 && p.speed < 1.3 && !(p.slide > 0) && !p.crouch ? (O.st || 0) + dt : 0; if (O.st > .75) { O.st = 0; p.dash(O.v[0], O.v[1]); A.at(A.pick('clang', 3), p.x, 1.6, p.z, { vol: .8, ref: 3 }); p.shake = Math.max(p.shake, .5); } }
  // Das Wesen räumt ein Bett aus dem Weg
  schleudern(O, gap) { const A = this.g.audio; O.weg = true; O.sol.on = false; O.ft = 0; const m = O.e.mesh; O.f0 = [O.e.x, O.e.z, m.position.y, m.rotation.x, m.rotation.y, m.rotation.z]; O.fw = Math.min(2.4, Math.max(.6, gap - 2)); O.fs = Math.random() < .5 ? 1 : -1; A.at('smash', O.x, .8, O.z, { vol: 1.3, ref: 4.5, send: 1 }); A.at(A.pick('clang', 3), O.x, .8, O.z, { vol: 1.2, ref: 4.5, send: 1 }); this.g.player.shake = Math.max(this.g.player.shake, .4); }
  // Bewegte Teile, läuft auch ohne Jagd weiter
  teile(dt) {
    const g = this.g, w = this.w, F = this.fl, A = g.audio; for (const O of this.dev) {
      if (O.type === 'bett' && O.weg && O.ft < 1.2) { O.ft = Math.min(1.2, O.ft + dt); const u = O.ft / 1.2, a = 1 - (1 - u) ** 2, m = O.e.mesh, q = O.f0; O.e.x = w.wrap(q[0] + O.v[0] * O.fw * a + O.v[1] * O.fs * .35 * a); O.e.z = w.wrap(q[1] + O.v[1] * O.fw * a - O.v[0] * O.fs * .35 * a); m.position.y = q[2] + Math.sin(Math.min(1, u * 1.25) * Math.PI) * .75 + .42 * a; m.rotation.set(q[3] + 1.45 * a * O.fs, q[4] + 1.3 * a, q[5] + .3 * Math.sin(u * 7) * (1 - u), 'YXZ'); if (u > .78 && !O.auf2) { O.auf2 = 1; A.at('clang2', O.e.x, .3, O.e.z, { vol: 1, ref: 4, send: 1 }); } }
      if (O.type === 'tor') { const y0 = O.y; if (O.auf) O.y += (1.5 - O.y) * Math.min(1, dt * 9); else if (O.zu) O.y = Math.max(0, O.y - dt * 4.2); else if (O.los) O.y = Math.max(SPALT, O.y - dt * .56); if (O.zu && y0 > .02 && O.y <= .02) { A.at('slam', O.x, .3, O.z, { vol: 1.6, ref: 4 }); g.player.shake = Math.max(g.player.shake, .5); O.l.k = .4; O.snd?.stop(.1); } if (O.los && !O.zu && O.y === SPALT && y0 !== SPALT) A.at('clang1', O.x, 1.4, O.z, { vol: 1, ref: 4 }); O.sol.y0 = O.auf ? 2.4 : O.y < .3 ? 0 : O.y - .03; O.wk = Math.max(0, (O.wk || 0) - dt); O.e.mesh.position.y = O.y; O.e.mesh.rotation.x = O.auf ? .35 : Math.sin(g.t * 60) * O.wk * .12; }
    }
    for (const t of this.pops) { if (t.tgt !== undefined && t.a < t.tgt) { t.a = Math.min(t.tgt, t.a + dt * 11); t.e.mesh.rotation.y = t.ry - t.a; } if (t.sm.mesh.visible) { const k = F && F.hs < t.weg - .5 ? 1.7 : 0; t.u.uK.value += (k - t.u.uK.value) * Math.min(1, dt * 7); t.u.uOpen.value = .6 + .4 * Math.sin(g.t * 11 + t.weg); if (!k && t.u.uK.value < .02) t.sm.mesh.visible = false; } }
    // Lichtwelle läuft voraus, Drehleuchten
    if (this.rot) { for (const l of w.lights) if (l.s !== undefined && l.on) l.base = l.b0 * (.46 + .46 * Math.sin(g.t * 5.2 - l.s * .30)); for (const R of this.rund) R.l.k = F && R.s < F.hs - 6 && g.diff.monster ? 0 : Math.max(0, Math.sin(g.t * 5.2 - R.s * .30)) ** 2 * 1.3; }
  }
  laufen(dt) { // die Meute hinter dem Wesen
    const g = this.g, F = this.fl, h = g.hunter, w = this.w, c = g.gfx.camera.position, an = F?.go && h.active && F.wait <= 0 && !this.ruhe && ['play', 'dead'].includes(g.state); for (const R of this.rudel) { const s = an ? F.hs - R.lag - .35 * Math.sin(g.t * 1.3 + R.lag) : -9; R.b.mesh.visible = s > 1; if (!R.b.mesh.visible) { R.b.first = true; continue; } const a = this.at(s), d = this.dir2(s), x = a[0] - d[1] * R.lat, z = a[1] + d[0] * R.lat, sp = Math.hypot(w.d(R.x, x), w.d(R.z, z)) / Math.max(dt, .001); let q = Math.atan2(d[0], d[1]) - R.yaw; q -= Math.PI * 2 * Math.round(q / (Math.PI * 2)); R.yaw += R.b.first ? q : q * Math.min(1, dt * 8); R.x = w.wrap(x); R.z = w.wrap(z); R.root.set(w.near(R.x, c.x), 0, w.near(R.z, c.z)); R.b.pose(dt, R.root, R.yaw, Math.min(6, sp), { run: true, mouth: .5 + .4 * Math.sin(g.t * 8 + R.lag), h: R.h, twitch: 1.6 }); }
    for (const Z of this.zaehne) { const s = an ? F.hs - Z.lag + .5 * Math.sin(g.t * 1.7 + Z.ph) : -9, m = Z.e.mesh; Z.e.show = m.visible = s > 1; if (s <= 1) continue; const a = this.at(s), d = this.dir2(s), dx = w.d(a[0], c.x), dz = w.d(a[1], c.z); Z.e.x = w.wrap(a[0] - d[1] * Z.lat); Z.e.z = w.wrap(a[1] + d[0] * Z.lat); m.position.y = -.15 + .3 * Math.abs(Math.sin(g.t * 5.5 + Z.ph)); m.rotation.y = Math.atan2(dx, dz); Z.u.uOpen.value = .5 + .5 * Math.sin(g.t * 9 + Z.ph); }
  }
  // Tür zu: Der Alarm ist nur noch dumpf dahinter zu hören, dann stirbt er ab
  dumpf() { this.al?.set({ vol: .16 }); for (const R of this.rudel) R.lag = Math.min(R.lag, 2.4); }
  still() { this.ruhe = true; this.rot = false; for (const R of this.rund) R.l.k = 0; const al = this.al, g = this.g; this.al = null; if (al) g.run((function* () { for (let i = 0; i < 24; i++) { al.set({ vol: .16 * (1 - i / 24), rate: 1 - i * .028 }); yield .05; } al.stop(.05); })()); }
  lose() { this.g.kill('bacteria'); }
  lastKill() { if (!this.last) return false; this.last = false; this.g.save.stats.deaths--; this.fin.done('falsch', [txt('Es kennt die Nummer. Es kennt deine Stimme.'), txt('Und am anderen Ende geht immer einer ran.')]); return true; }
  resetFlight() {
    const g = this.g, w = this.w; this.fl = null; this.rot = this.ruhe = false; this.al?.stop(.05); this.al = null; g.player.endless = false; g.slow = 1; this.tint('klinik'); for (const l of w.lights) { l.mode = l.m0; l.base = l.m0 === 'dead' ? 0 : l.b0; l.on = 1; l.off = 0; } for (const R of this.rund) R.l.k = 0; const shut = (D, lock) => { D.open = D.closing = false; D.a = D.tgt = 0; D.b.on = true; D.locked = lock; D.e.mesh.rotation.y = D.ry; }; shut(this.dS, true); shut(this.dVor, true);
    for (const O of this.dev) { O.gone = O.held = O.hit = O.weg = O.los = O.zu = O.auf = O.tr = false; O.w = undefined; O.auf2 = O.st = 0; if (O.sol) O.sol.on = true; if (O.l) O.l.k = 0; if (O.D) shut(O.D, false); if (O.type === 'tor') { O.y = OBEN; O.sol.y0 = OBEN; O.e.mesh.rotation.x = 0; O.e.mesh.position.y = OBEN; } if (O.type === 'bett') { O.e.x = O.x; O.e.z = O.z; O.e.mesh.position.y = 0; O.e.mesh.rotation.set(0, O.ry, 0, 'YXZ'); } if (O.type === 'bett' || O.type === 'balken') this.stell(O, O.dyn ? 0 : 1); }
    for (const t of this.pops) { t.done = false; t.tgt = undefined; t.a = 0; t.e.mesh.rotation.y = t.ry; t.sm.mesh.visible = false; t.u.uK.value = 0; } for (const J of [...this.steam.L]) if (J.life !== undefined) this.steam.drop(J); this.fin.reset(); g.field.buildSdf(w.allRects());
  }
  respawn() {
    const g = this.g, p = g.player, T = this; g.hunter.reset(); this.resetFlight(); this.wo = -.6; for (const l of this.w.lights) if (l.zone === 'flur') l.on = 0; const q = this.at(this.wo), d = this.dir2(1); p.reset(w0(this, q[0]), w0(this, q[1]), Math.atan2(-d[0], -d[1])); p.sanity = Math.max(60, p.sanity); p.bat = Math.max(35, p.bat); p.stam = 100; this.stage = 1; this.obj(); g.objective = txt('Gleich geht es wieder los.'); g.flow((function* () { yield 2.6; g.hint(txt('Gleich geht es wieder los. Mach dich bereit.'), 2.4); yield 1.2; yield* T.alarm(true); })());
  }
  saveState() { return null; }
  *phoneCall(T) { yield* this.fin.call(T); } darf() { return true; } onHangup(T) { this.fin.hungUp(T); } why() { return null; }
  *playTape(T, id) { yield* this.g.tapes.play(T, id); this.fin.tapeSeen(id); }
  dispose() { this.steam?.clear(); this.fin?.dispose(); this.al?.stop(.1); this.mus?.stop(.1); const p = this.g.player; p.endless = false; this.g.slow = 1; }
  update(dt) {
    const g = this.g, p = g.player; if (this.stage === 0) this.wo = this.proj(p.x, p.z, this.wo); this.steam.update(dt); this.teile(dt); this.chase(dt); this.laufen(dt); this.fin.update(dt);
    if (this.al && g.state === 'dead') this.al.set({ vol: .12 }); if (this.fl) this.dS.locked = this.dS.locked && !this.fl.go;
  }
}
const w0 = (L, v) => L.w.wrap(v);
