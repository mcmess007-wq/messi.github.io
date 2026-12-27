// Ebene 3: Rohrtunnel. Über eine Leiter hinein, zwei Dampfsperren, Druck auf den Rohren, ein Anruf und eine Stahltür.
import { levelKurz } from './reihe.js';
import * as THREE from '../lib/three.module.min.js';
import { W, rng } from './world.js';
import { THEMES } from './themes.js';
import { Kit, lin } from './kit.js';
import { P, VERT } from './props.js';
import { G3 } from './kit3.js';
import { G1 } from './level1.js';
import { Level0 } from './level0.js';
import { Level2 } from './level2.js';
import { Director } from './director.js';
import { Steam } from './steam.js';
import { genTunnel } from './gen3.js';
import { Rohr } from './rohr.js';
import { txt } from './text.js';
const V = THREE.Vector3, clamp = (a, b, c) => Math.max(b, Math.min(c, a)), sm = (t) => t * t * (3 - 2 * t);
export const DV = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const TINT = {
  klinik: [[.93, 1, .97], [.78, .96, .88], [.72, .92, .86], [.94, 1, .98]],
  amber: [[1, .66, .33], [1, .55, .27], [.85, .56, .36], [1, .70, .38]], red: [[1, .115, .05], [1, .075, .03], [.95, .13, .07], [1, .14, .06]], room: [[1, .80, .56], [1, .64, .38], [.9, .72, .52], [1, .84, .62]], white: [[1, .97, .92], [1, .93, .86], [1, .98, .95], [1, .97, .93]],
};
const COLS = ['#8a1d14', '#b58a14'], CNAME = ['rot', 'gelb'];

const ENDE = .42; // so weit über der Unterkante des Schachts hört die Leiter auf
export class Level3 extends Level0 {
  constructor(g, seed) { super(g, seed); this.id = 3; this.name = levelKurz(3); this.theme = THEMES.tunnel; this.step = 'stepB'; this.stepV = .8; this.stepSend = .45; this.space = 'pipe'; this.amb = [['drone2', .32], ['room', .4, .7], ['wind', .16, .8]]; this.humV = .12; this.events = { shift: 0, slam: 0, crawl: 3.4, burst: 2.2, knock: 1, steps: 1.6, lamps: 1.8, flick: 1.2, vox: 1.4 }; this.opened = 0; }
  build() {
    const g = this.g, w = this.w = genTunnel(this.seed), f = w.feat, r = this.r = rng(this.seed ^ 0x2545f491); g.gfx.setWorld(w, this.theme); const e = g.ents; e.reset(); g.audio.world = w; this.used = new Set(); this.safe = []; this.steam = new Steam(g); this.vl = []; this.gates = []; this.tint('amber');
    this.pipes(e, w, r, f); this.halls(e, w, r, f); this.barriers(e, w, r, f); this.control(e, w, r, f); this.schleuse(e, w, f); this.leiter(e, w); this.loot(e, w, r, f); this.rohr = new Rohr(this);
    g.dir = this.dir = new Director(g, this); this.dir.cd = 26; this.dir.leash = [10, 24]; g.field.buildSdf(w.allRects()); const D = g.field.lightData; D.fill(0); for (const l of w.lights) { l.I = l.base; const o = l.idx * 4; D[o] = l.I; D[o + 1] = l.rot; D[o + 2] = l.ox; D[o + 3] = l.oz; } g.field.converge(14);
  }
  // Lichtfarbe der ganzen Ebene
  tint(k) { const T = TINT[k], U = this.g.gfx.U; this.tk = k; U.uLightTint.value.set(...T[0]); U.uBounceTint.value.set(...T[1]); U.uFogTint.value.set(...T[2]); this.w.mats.panel.uniforms.uPanelCol.value.set(...T[3]); }
  many(geo, mat, L) { return this.g.ents.instanced(geo, mat, L); }
  // Wand an einer Kreuzung in Richtung d, Mitte plus Versatz
  nodeWall(n, d, along = 0, off = 0) { const w = this.w, v = DV[d], h = (n.hall ? 3 : 1) * w.C - w.T / 2 - off, px = Math.abs(v[1]), pz = Math.abs(v[0]); return { x: w.wrap(n.x + v[0] * h + px * along), z: w.wrap(n.z + v[1] * h + pz * along), nx: -v[0], nz: -v[1], ry: Math.atan2(-v[0], -v[1]) }; }
  // Wand entlang eines Gangs: t in m ab Mitte, Seite s
  linkWall(L, t, s, off = 0) { const w = this.w, v = DV[L.wd], mx = L.x0 + w.d(L.x0, L.x1) / 2, mz = L.z0 + w.d(L.z0, L.z1) / 2, px = v[1] * s, pz = -v[0] * s, h = w.C - w.T / 2 - off; return { x: w.wrap(mx + v[0] * t + px * h), z: w.wrap(mz + v[1] * t + pz * h), nx: -px, nz: -pz, ry: Math.atan2(-px, -pz) }; }
  freeDirs(n) { return [0, 1, 2, 3].filter((d) => !n.dirs.includes(d) && !this.used.has(n.k + ':' + d)); }

  // ---------- Rohre, Kabel, Lampenkörbe ----------
  pipes(e, w, r, f) {
    const C = w.C, run = [], piece = [], col = [], low = [], ris = [], cab = [], cage = [], gr = []; const Y = (d) => (d < 2 ? 2.575 : 2.30);
    const St = w.feat.start.node, vor = (d, ry) => { const v = DV[d]; for (const q of [1.5, 2.5]) piece.push({ x: w.wrap(St.x + v[0] * q * C), y: Y(d), z: w.wrap(St.z + v[1] * q * C), ry }); col.push({ x: w.wrap(St.x + v[0] * C), y: Y(d), z: w.wrap(St.z + v[1] * C), ry }); }; // Am Start enden die Rohre vor dem Schacht
    const flip = (d, x, z) => { const h = Math.sin((d < 2 ? z : x) * 12.9898 + this.seed % 97) * 43758.5453; return (h - Math.floor(h)) < .5 ? 0 : Math.PI; }, RY = (d, x, z) => (d < 2 ? Math.PI / 2 : 0) + flip(d, x, z);
    for (const l of w.lights) cage.push({ x: l.x, y: w.H, z: l.z, ry: l.ph });
    for (const L of w.links) { const d = L.wd, v = DV[d], mx = L.x0 + w.d(L.x0, L.x1) / 2, mz = L.z0 + w.d(L.z0, L.z1) / 2, ry = RY(d, L.x0, L.z0); for (const s of [-1.8, 1.8]) { const n = L.A === St ? L.A : L.B === St ? L.B : null; if (n && Math.hypot(w.d(mx + v[0] * s, n.x), w.d(mz + v[1] * s, n.z)) < 2.4) vor(w.d(n.x, mx) * v[0] + w.d(n.z, mz) * v[1] > 0 ? d : d ^ 1, ry); else run.push({ x: w.wrap(mx + v[0] * s), y: Y(d), z: w.wrap(mz + v[1] * s), ry }); }
      const hall = L.A.hall || L.B.hall; if (hall || L.gate !== undefined) continue; const lo = r.pick([1, -1]); if (r.chance(.42)) { const q = this.linkWall(L, 0, lo); low.push({ x: q.x, y: 0, z: q.z, ry: q.ry }); L.low = lo; } else if (r.chance(.5)) { const q = this.linkWall(L, r.range(-1.3, 1.3), lo); ris.push({ x: q.x, z: q.z, ry: q.ry }); L.ris = lo; } if (r.chance(.6)) { const q = this.linkWall(L, 0, -lo); cab.push({ x: q.x, y: 1.93, z: q.z, ry: q.ry }); L.cab = -lo; } }
    // Rohre bis in die Wand verlängern
    for (const n of w.nodes) for (let d = 0; d < 4; d++) { if (n.dirs.includes(d) || !n.dirs.includes(d ^ 1)) continue; const v = DV[d], ry = RY(d, n.x, n.z), c = n.hall ? 3 : 1; if (n === St) vor(d, ry); else for (let q = 0; q < c; q++) piece.push({ x: w.wrap(n.x + v[0] * (q + .5) * C), y: Y(d), z: w.wrap(n.z + v[1] * (q + .5) * C), ry }); const h = c * C - w.T / 2; col.push({ x: w.wrap(n.x + v[0] * h), y: Y(d), z: w.wrap(n.z + v[1] * h), ry }); if (!n.hall && r.chance(.4)) { const q = this.nodeWall(n, d, r.range(-.5, .5)); ris.push({ x: q.x, z: q.z, ry: q.ry }); this.used.add(n.k + ':' + d); } }
    for (const s of w.stubs) { const v = DV[s.d]; if (s.n.dirs.includes(s.d ^ 1)) run.push({ x: w.wrap(s.n.x + v[0] * 1.8), y: Y(s.d), z: w.wrap(s.n.z + v[1] * 1.8), ry: RY(s.d, s.n.x, s.n.z) }); }
    for (const n of w.nodes) if (!n.hall && r.chance(.4)) gr.push({ x: n.x, z: n.z, ry: r.chance(.5) ? 0 : Math.PI / 2 });
    const M = e.M.vi; this.many(G3.run(), M, run); this.many(G3.piece(), M, piece); this.many(G3.collar(), M, col); this.many(G3.low(), M, low); this.many(G3.riser(), M, ris); this.many(G3.cable(), M, cab); this.many(G3.cage(), M, cage); this.many(G3.grate(), M, gr);
  }
  // ---------- Kesselräume ----------
  halls(e, w, r, f) {
    const g = this.g, tk = [], pu = [], cb = [], ba = [], C = w.C; this.drips = []; const solid = (x, z, a, b, blk) => { x = w.wrap(x); z = w.wrap(z); w.addSolid({ x, z, hx: a, hz: b, h: 2.3 }); if (blk) w.addBlocker({ x, z, hx: blk, hz: blk }); g.field.addContact(x, z, a, b, 0, .8, .3); for (const s of [-.6, .6]) for (const t of [-.6, .6]) w.block(...w.cellAt(w.wrap(x + s), w.wrap(z + t))); };
    for (const n of f.halls) { const T = n.hall === 1 ? ['tank', 'barrel', 'pump', ''] : n.hall === 3 ? ['tank', 'tank', 'tank', 'tank'] : ['tank', r.pick(['tank', 'pump']), r.pick(['pump', 'cab', 'barrel']), r.pick(['tank', 'barrel', 'cab'])]; r.shuffle([[1, 1], [1, -1], [-1, 1], [-1, -1]]).forEach(([a, b], q) => { const t = T[q], x = n.x + a * 2.42, z = n.z + b * 2.42, ry = Math.atan2(-a, -b); if (t === 'tank') { tk.push({ x, z, ry: ry + r.range(-.3, .3) }); solid(x, z, .62, .62, .46); } else if (t === 'pump') { const hz = r.chance(.5); pu.push({ x, z, ry: hz ? (a > 0 ? Math.PI / 2 : -Math.PI / 2) : (b > 0 ? Math.PI : 0) }); solid(x, z, .62, .62); } else if (t === 'cab') { const hz = r.chance(.5), X = hz ? n.x + a * (3 * C - w.T / 2) : x, Q = hz ? z : n.z + b * (3 * C - w.T / 2); cb.push({ x: w.wrap(X), z: w.wrap(Q), ry: hz ? (a > 0 ? -Math.PI / 2 : Math.PI / 2) : (b > 0 ? Math.PI : 0) }); solid(X - (hz ? a * .22 : 0), Q - (hz ? 0 : b * .22), hz ? .22 : .46, hz ? .46 : .22); } else if (t === 'barrel') { for (const [u, v] of [[.5, .5], [-.15, .55], [.55, -.12]]) ba.push({ x: w.wrap(x + a * u), z: w.wrap(z + b * v), ry: r() * 6 }); solid(x + a * .3, z + b * .3, .62, .62); } });
      if (n.hall === 1) { this.S = n; e.add(G3.outlet(), e.M.v, n.x, w.H, n.z, 0); const l = e.light(n.x, 2.2, n.z, 3.4, [.35, .55, .5]); l.k = .5; this.drips.push([n.x, n.z]); } }
    const M = e.M.vi; this.many(G3.tank(), M, tk); this.many(G3.pump(), M, pu); this.many(G3.cabinet(), M, cb); this.many(G1.barrel(), M, ba);
  }
  // ---------- Dampfsperren mit Ventil am farbigen Rohr ----------
  barriers(e, w, r, f) {
    const g = this.g, T = this; const other = (L, n) => (L.A === n ? L.B : L.A); f.gates.forEach((q, i) => {
      const L = q.L, A = L.A.comp === i + 1 ? L.A : L.B, v = DV[q.d], p = [v[1], v[0]], G = { ...q, i, A, B: other(L, A), on: true, jets: [] }; const J = (o) => G.jets.push(this.steam.add({ sp: 1.15, a: .62, far: 30, ...o })); for (const s of [-1, 1]) for (const y of [.45, 1.25]) J({ x: q.x + p[0] * s * 1.02, y, z: q.z + p[1] * s * 1.02, d: [-p[0] * s, .10, -p[1] * s], len: 2.1, w: .85, rise: .55, loop: y < 1 && s > 0 ? .95 : 0 }); J({ x: q.x, y: 2.5, z: q.z, d: [0, -1, 0], len: 2.0, w: 1.0, rise: 0 });
      G.sol = w.addSolid({ x: q.x, z: q.z, hx: q.d < 2 ? .22 : 1.2, hz: q.d < 2 ? 1.2 : .22, h: 4 }); for (const c of q.cells) w.block(...c); G.l = e.light(q.x, 1.5, q.z, 4.5, i ? [1, .62, .12] : [1, .16, .06]); G.l.k = .8;
      const k = new Kit(); for (const s of [-1, 1]) for (const y of [.45, 1.25]) { k.push(p[0] * s * 1.05, y, p[1] * s * 1.05, 0, Math.atan2(p[0], p[1])); k.cyl(.05, .05, .10, 0, 0, 0, lin('#6b3a20'), .5, 12, Math.PI / 2); k.cyl(.075, .075, .03, 0, 0, s * .03, lin('#6f7779'), .45, 14, Math.PI / 2); k.pop(); } e.add(k.build(), e.M.v, q.x, 0, q.z, 0);
      // Ventil: ein paar Gänge entfernt, am liebsten in einer Sackgasse
      const D = new Map([[A.k, 0]]), F = new Map(), Q = [A]; for (let h = 0; h < Q.length; h++) for (const l of Q[h].L) { const m = other(l, Q[h]); if (l.gate !== undefined || D.has(m.k) || m.comp !== A.comp) continue; D.set(m.k, D.get(Q[h].k) + 1); F.set(m.k, Q[h]); Q.push(m); } const c = Q.filter((n) => n !== this.S && n !== f.end && this.freeDirs(n).length && !n.hall && D.get(n.k) > 0).map((n) => [n, (n.L.length === 1 ? 0 : 2.6) + Math.abs(D.get(n.k) - 4) * 1.1 + r()]).sort((a, b) => a[1] - b[1]); const N = c.length ? c[0][0] : A, pre = F.get(N.k); const path = [N]; for (let n = N; n !== A;) { n = F.get(n.k); path.unshift(n); }
      let d = this.freeDirs(N)[0] ?? 0; if (pre) { const o = N.dirs.find((q) => { const u = DV[q]; return Math.abs(w.d(N.x + u[0] * 7.2, pre.x)) + Math.abs(w.d(N.z + u[1] * 7.2, pre.z)) < 1; }); if (o !== undefined && this.freeDirs(N).includes(o ^ 1)) d = o ^ 1; } this.used.add(N.k + ':' + d); const s = this.nodeWall(N, d);
      e.add(G3.stand(COLS[i]), e.M.v, s.x, 0, s.z, s.ry, { far: 50 }); const wh = e.add(P.valve(), e.M.v, s.x + s.nx * .49, 1.08, s.z + s.nz * .49, s.ry, { far: 40 }); wh.mesh.scale.setScalar(1.4); w.addSolid({ x: w.wrap(s.x + s.nx * .15), z: w.wrap(s.z + s.nz * .15), hx: .13, hz: .13, h: 4 });
      const X = { ...s, n: i, G, y: 1.08, wh, k: 0, done: false, l: e.light(s.x + s.nx * .8, 1.6, s.z + s.nz * .8, 3.6, i ? [1, .62, .12] : [1, .16, .06]) }; X.act = e.act({ x: s.x + s.nx * .52, y: 1.08, z: s.z + s.nz * .52, r: .5, reach: 2.2, get label() { return X.k > 0 ? txt('Weiterdrehen  {0} %', Math.round(X.k * 100)) : g.input.touch ? txt('NIMM halten: Dampf abdrehen') : txt('halten: Dampf abdrehen'); }, on: () => !X.done, use: () => { T.turn = X; } }); this.vl.push(X); G.X = X; this.plate(txt('DAMPFSPERRE {0}', i + 1), s.x + s.nx * .02 + Math.cos(s.ry) * .62, 1.72, s.z + s.nz * .02 - Math.sin(s.ry) * .62, s.ry, COLS[i], .62, .20);
      this.lead(e, w, G, path, s, i); G.v = N;
      for (const u of [1, -1]) { const t = (Math.abs(w.d(q.x + v[0] * 3.6, A.x)) + Math.abs(w.d(q.z + v[1] * 3.6, A.z)) < 1 ? 1 : -1) * 1.75, x = q.x + v[0] * t + p[0] * u * 1.08, z = q.z + v[1] * t + p[1] * u * 1.08; this.plate(i ? txt('DAMPF! GELBEM\nROHR ZUM VENTIL FOLGEN') : txt('DAMPF! ROTEM\nROHR ZUM VENTIL FOLGEN'), w.wrap(x - p[0] * u * .01), 1.55, w.wrap(z - p[1] * u * .01), Math.atan2(-p[0] * u, -p[1] * u), COLS[i], .98, .34); } this.gates.push(G); });
  }
  // farbiges Rohr vom Hindernis bis zum Ventil
  lead(e, w, G, path, s, i) {
    const R = .046, y = 2.05 - i * .13, off = .92, c = lin(COLS[i]), k = new Kit(); let P0 = [[0, 0]], X = G.x, Z = G.z, u = 0, v = 0; for (const n of path) { u += w.d(X, n.x); v += w.d(Z, n.z); X = n.x; Z = n.z; P0.push([u, v]); } P0 = P0.filter((p, j) => { if (!j || j === P0.length - 1) return true; const a = P0[j - 1], b = P0[j + 1]; return Math.abs((p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0])) > .01; });
    const D = []; for (let j = 1; j < P0.length; j++) { const a = P0[j - 1], b = P0[j], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; D.push([(b[0] - a[0]) / l, (b[1] - a[1]) / l]); } const N = D.map(([a, b]) => [b * off, -a * off]); const Q = P0.map((p, j) => { const a = N[Math.max(0, j - 1)], b = N[Math.min(N.length - 1, j)]; const same = !a || !b || (Math.abs(a[0] - b[0]) < .01 && Math.abs(a[1] - b[1]) < .01) || j === 0 || j === P0.length - 1; return same ? [p[0] + (j ? a : b)[0], p[1] + (j ? a : b)[1]] : [p[0] + a[0] + b[0], p[1] + a[1] + b[1]]; });
    const L = Q[Q.length - 1], S = [u + w.d(X, s.x + s.nx * .15), v + w.d(Z, s.z + s.nz * .15)], dl = D[D.length - 1], t = (S[0] - L[0]) * dl[0] + (S[1] - L[1]) * dl[1]; if (Math.abs(t) > .05) Q.push([L[0] + dl[0] * t, L[1] + dl[1] * t]); Q.push(S); const paint = (x, yy, z) => { const n = .75 + .35 * Math.abs(Math.sin(yy * 3.1 + x * 40) * Math.sin(yy * .77)); return [c[0] * n, c[1] * n, c[2] * n, .34]; };
    for (let j = 1; j < Q.length; j++) { const a = Q[j - 1], b = Q[j], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < .02) continue; k.push((a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2, 0, Math.atan2(b[0] - a[0], b[1] - a[1])); k.push(0, 0, 0, Math.PI / 2); k.add(new THREE.CylinderGeometry(R, R, l, 10, Math.max(1, Math.round(l / .5)), true), paint, .36); k.pop(); for (let q = 1.2; q < l - .5; q += 2.4) { k.cyl(R + .02, R + .02, .05, 0, 0, q - l / 2, lin('#6f7779'), .45, 12, Math.PI / 2); k.cyl(.006, .006, w.H - y, 0, (w.H - y) / 2, q - l / 2, lin('#6f7779'), .45, 5); } k.pop(); k.sph(R + .018, b[0], y, b[1], c, .36, 1, 1, 1, 12); }
    e.add(k.build(), e.M.v, G.x, 0, G.z, 0, { far: 60 }); G.lead = Q.map((q) => [w.wrap(G.x + q[0]), w.wrap(G.z + q[1])]);
  }
  // ---------- Schaltwarte: hier klingelt es ----------
  control(e, w, r, f) {
    const g = this.g, R = f.phone, s0 = R.in.d, a = s0 < 2 ? 2 : 0, wd = (s, p, al = 0, off = 0) => e.roomWall(R, s, p, al, off); this.R = R; const door = (q, o) => { const ry = q.d < 2 ? Math.PI / 2 : 0; e.add(P.steelFrame(), e.M.v, q.x, 0, q.z, ry); return e.makeDoor({ x: q.x, z: q.z, ry, geo: P.steelDoor(), heavy: true, open: false, ...o }); };
    this.dIn = door(R.in, { heavy: false }); this.dOut = door(R.out); this.dOut.locked = true; const n = DV[R.out.d]; this.plate(txt('SCHALTWARTE'), R.in.x - n[0] * .13, 2.36, R.in.z - n[1] * .13, Math.atan2(-n[0], -n[1]), '#26343c', .9, .22); this.plate(txt('TUNNEL 4\nZUR VERMITTLUNG'), R.out.x - n[0] * .13, 2.36, R.out.z - n[1] * .13, Math.atan2(-n[0], -n[1]), '#26343c', .9, .30);
    { const q = R.out, x = q.x - n[0] * .3 + n[1] * .85, z = q.z - n[1] * .3 + n[0] * .85; this.bx = { x, z }; e.add(G1.beacon(), e.M.glass, x, 2.5, z, 0); this.bl = e.light(q.x - n[0] * .9, 2.2, q.z - n[1] * .9, 7, [1, .10, .04]); this.bl.k = 0; }
    const q = wd(a, 2, .6); const tx = Math.cos(q.ry), tz = -Math.sin(q.ry); e.add(P.table(), e.M.v, q.x + q.nx * .34, 0, q.z + q.nz * .34, q.ry); const ax = Math.abs(q.nx) > .5; w.addSolid({ x: w.wrap(q.x + q.nx * .34), z: w.wrap(q.z + q.nz * .34), hx: ax ? .32 : .62, hz: ax ? .62 : .32, h: .76 }); g.field.addContact(q.x + q.nx * .34, q.z + q.nz * .34, ax ? .28 : .6, ax ? .6 : .28, 0, .6, .2); this.ph = [e.phone({ x: q.x + q.nx * .30, z: q.z + q.nz * .30, nx: q.nx, nz: q.nz, ry: q.ry + .12 }, 'desk', 0)];
    { const X = q.x + q.nx * 1.0 + tx * .3, Z = q.z + q.nz * 1.0 + tz * .3; e.add(P.chairOffice(), e.M.v, X, 0, Z, q.ry + 2.2); w.addSolid({ x: w.wrap(X), z: w.wrap(Z), hx: .22, hz: .22, h: .9 }); }
    const cb = []; for (const [p, al] of [[0, .15], [1, -.1], [4, .1], [5, -.15]]) { const c = wd(a, p, al); cb.push({ x: c.x, z: c.z, ry: c.ry }); w.addSolid({ x: w.wrap(c.x + c.nx * .21), z: w.wrap(c.z + c.nz * .21), hx: ax ? .22 : .46, hz: ax ? .46 : .22, h: 1.95 }); g.field.addContact(c.x + c.nx * .2, c.z + c.nz * .2, ax ? .2 : .44, ax ? .44 : .2, 0, .7, .25); } e.instanced(G3.cabinet(), e.M.vi, cb); this.leds(cb, .43, 1.42, .72, .05, 6, 1);
    const b = a ^ 1; e.locker(wd(b, 1)); e.note(wd(b, 3, -.2), 1.5, 't1'); const sh = wd(b, 4, .2, .27); e.add(G1.shelf(), e.M.v, sh.x, 0, sh.z, sh.ry); w.addSolid({ x: w.wrap(sh.x), z: w.wrap(sh.z), hx: ax ? .25 : .76, hz: ax ? .76 : .25, h: 1.95 }); g.field.addContact(sh.x, sh.z, ax ? .2 : .7, ax ? .7 : .2, 0, .7, .25); e.pickup('battery', sh.x + tx * .4, .735, sh.z + tz * .4); e.pickup('water', sh.x - tx * .35, .735, sh.z - tz * .35);
    const l = this.w.lights.find((o) => o.zone === 'phone'); this.pl = l;
  }
  // blinkende Lämpchen auf Schränken: je Schrank eine kleine Fläche
  leds(L, off, y, wd, ht, nx, ny) {
    const F = `precision highp float; in vec2 vUv; in vec3 vP; out vec4 outC; uniform vec2 uGrid; uniform float uTime,uOn; float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); } void main(){ vec2 g=vUv*uGrid, i=floor(g), f=fract(g)-.5; f.x*=${(wd / nx / (ht / ny)).toFixed(3)}; float r=length(f); if(r>.24) discard; float s=h(i+floor(vP.xz*2.7)*3.1), b=step(.5,fract(uTime*(.3+s*1.9)+s*7.)); b=mix(b,1.,step(.72,s))*uOn; vec3 c=s<.35?vec3(1.,.10,.03):s<.62?vec3(1.,.55,.08):vec3(.12,1.,.25); outC=vec4(c*(.03+b*2.6)*(1.-smoothstep(.12,.24,r)*.6),1.); }`;
    const m = this.g.gfx.mats.raw(VERT, F, { uGrid: { value: new THREE.Vector2(nx, ny) }, uOn: { value: 1 } }, { UVS: 1, USE_INSTANCING: 1 }); this.g.ents.own.push(m); (this.ledM = this.ledM || []).push(m); return this.g.ents.instanced(new THREE.PlaneGeometry(wd, ht), m, L.map((q) => ({ x: q.x + Math.sin(q.ry) * off, y, z: q.z + Math.cos(q.ry) * off, ry: q.ry })));
  }
  // ---------- Fundsachen ----------
  loot(e, w, r, f) {
    const g = this.g, P0 = []; const maze = w.nodes, put = (kd, n, C, m = 7) => { for (let q = 0; q < n; q++) for (let t = 0; t < 60; t++) { const L = C ? f.comps[C - 1] : maze, o = r.pick(L), x = w.wrap(o.x + r.range(-.7, .7)), z = w.wrap(o.z + r.range(-.7, .7)); if (o === this.S && kd !== 'battery' || P0.some((p) => w.dist(p[0], p[1], x, z) < m) || g.field.sdfAt(x, z) < .22 || w.grid[w.id(...w.cellAt(x, z))].some((s) => s.h && Math.abs(w.d(s.x, x)) < s.hx + .1 && Math.abs(w.d(s.z, z)) < s.hz + .1)) continue; P0.push([x, z]); e.pickup(kd, x, 0, z); break; } }; put('battery', 1, 1, 3); put('battery', 2, 2); put('battery', 1, 3); put('water', 1, 1); put('water', 2, 2); put('beer', 2, 1); put('beer', 4, 2, 5); put('beer', 2, 3, 5);
    // Spinde und Zettel in den Gängen
    const lk = [], spot = (c, min) => { const L = r.shuffle(w.links.filter((q) => q.gate === undefined && q.A.comp === c && !q.A.hall && !q.B.hall && !q.lk && !(q.low && q.cab))); for (const q of L) { const s = q.low ? -q.low : q.ris ? -q.ris : q.cab ? -q.cab : r.pick([1, -1]); if (q.cab === s) continue; const t = this.linkWall(q, r.pick([-1.35, 1.35]), s); if (lk.some((o) => w.dist(o.x, o.z, t.x, t.z) < min) || this.gates.some((G) => G.lead.some((p, j) => j && this.segD(G.lead[j - 1], p, t) < .7))) continue; lk.push(t); q.lk = true; return t; } return null; };
    for (const [c, n] of [[1, 1], [2, 3], [3, 1]]) for (let i = 0; i < n; i++) { const t = spot(c, 9); if (t) e.locker(t); } for (const [c, id] of [[1, 't2'], [2, 't3'], [3, 't4']]) { const t = spot(c, 5); if (t) e.note(t, 1.5, id); }
  }
  segD(a, b, p) { const w = this.w, dx = w.d(a[0], b[0]), dz = w.d(a[1], b[1]), x = w.d(a[0], p.x), z = w.d(a[1], p.z), l = dx * dx + dz * dz || 1, t = clamp((x * dx + z * dz) / l, 0, 1); return Math.hypot(x - dx * t, z - dz * t); }
  plate(...a) { return Level2.prototype.plate.apply(this, a); }

  // ---------- Ablauf ----------
  obj() { const g = this.g; g.objective = this.stage === 0 ? (this.opened < 2 ? txt('Irgendwo klingelt es. Dampf versperrt den Weg ({0} von 2 Ventilen zu).', this.opened) : txt('Der Weg zur Schaltwarte ist frei. Geh ans Telefon.')) : this.offen ? txt('Geh durch die Stahltür.') : txt('Hör dir an, was die Stimme sagt.'); }
  start(fresh, stage) {
    const g = this.g, p = g.player, S = this.S; g.gfx.U.uLoch.value.set(S.x, S.z, .585, 1); /* die Decke ist am Schacht offen */ this.stage = stage; g.fade = 0; g.blackV = 0; g.freshN = 5; const n = Math.min(2, g.lauf?.x?.g || 0); if (stage > 0 || (fresh && n)) for (let i = 0; i < (stage > 0 ? 2 : n); i++) this.open(this.gates[i], true); this.obj();
    if (stage === 0 && !this.opened) { p.reset(S.x, S.z, this.faceOut(S)); g.run(this.intro3()); } else { this.respawn(true); g.run(g.wake(2.2)); }
  }
  faceOut(n) { const v = DV[n.dirs[0]]; return Math.atan2(-v[0], -v[1]); }
  // Die Leiter hinunter. Die letzte Sprosse hält nicht
  *intro3() {
    const g = this.g, A = g.audio, p = g.player, T = this, S = this.S, H = this.w.H, L = this.le, v = L.v, by = p.yaw, ly = Math.atan2(-v[0], -v[1]), Y0 = H + 4.4, Y1 = H + ENDE + 1.25, n = Math.round((Y0 - Y1) / .3), TS = .31, FALL = .74, AUF = 2.1; g.state = 'cut'; g.blackV = 0; A.play('breath', { vol: .5 })?.stop(5); let t = 0, st = -1, fall = -1, dreh = 0;
    let d = by - ly; d -= Math.PI * 2 * Math.round(d / (Math.PI * 2)); const an = v[0] * -.14, bn = v[1] * -.14; this.le.licht.k = 1; g.camOv = (c, dt) => {
      t += dt; g.fade = Math.min(1, t / .5); const u = clamp(t / TS, 0, n), k = Math.floor(u), f = sm(clamp((u - k) * 1.5, 0, 1)); if (fall < 0) {
        if (k !== st && k < n) { st = k; A.at(k % 2 ? 'knock0' : 'knock1', S.x, Y0 - k * .3 - .9, S.z, { vol: .5, ref: 1.6, rate: 1.25 + (k % 3) * .1, occ: false, send: 1 }); }
        const y = Y0 - (k + f) * .3, sw = Math.sin((k + f) * Math.PI) * .035; c.position.set(S.x + an + v[1] * sw, y, S.z + bn - v[0] * sw); const runter = clamp((Y1 + .9 - y) / .8, 0, 1); c.rotation.set(-.10 - .42 * runter + .05 * Math.sin((k + f) * Math.PI), ly + sw * 1.6, sw * .9, 'YXZ'); if (u >= n) { fall = 0; T.le.bricht(); A.at('crack0', S.x, H, S.z, { vol: 1, occ: false }); A.at('clang0', S.x, H, S.z, { vol: 1.1, occ: false }); A.play('whoosh', { vol: .7, rate: 1.1 }); p.shake = 1; }
      } else { fall += dt; const e = clamp(fall / FALL, 0, 1), s = fall - FALL, y = s < 0 ? Y1 - (Y1 - .67) * e * e : .67 + .95 * sm(clamp((s - .5) / 1.2, 0, 1)); if (e >= 1 && !T.unten) { T.unten = true; A.play('fallen', { vol: .8 }); A.at('splash0', S.x, .1, S.z, { vol: .8 }); p.shake = 1.4; T.steam.burst({ x: S.x, y: .1, z: S.z, d: [0, 1, 0], len: 1.2, w: 1.6, a: .3, vol: 0 }, .5); } dreh = sm(clamp((s - .4) / 1.3, 0, 1)); const q = 1 - sm(clamp((s - 1.2) / .6, 0, 1)); c.position.set(S.x + an * q, y, S.z + bn * q); c.rotation.set((-.55 - .35 * Math.min(1, fall * 4)) * (1 - dreh), ly + d * dreh, .16 * Math.sin(clamp(fall / 1.7, 0, 1) * Math.PI), 'YXZ'); }
    }; yield n * TS + FALL + AUF; g.camOv = null; g.fade = 1; g.state = 'play'; if (!g.input.locked && !g.input.touch && !g.input.lockFailed && !g.opts.manual) g.input.lock(); g.osd.show(levelKurz(3).toUpperCase(), 5); yield 1.2; g.ents.ringPhone(this.ph[0]); this.obj(); g.hint(txt('Irgendwo in den Rohren klingelt ein Telefon.'), 5); yield 9; if (!g.player.flash) g.tip('light', 5);
  }
  // Schacht mit Leiter über der Ankunft
  leiter(e, w) {
    const S = this.S, H = w.H, f = this.faceOut(S), v = [Math.sin(f), Math.cos(f)], T = this, ry = Math.atan2(v[0], v[1]); e.add(G3.schacht(6), e.M.v, S.x, H, S.z, 0, { far: 30 }); const u = H + ENDE; e.add(G3.leiter(17), e.M.v, S.x + v[0] * .46, u, S.z + v[1] * .46, ry, { far: 40 }); const sp = e.add(G3.sprosse(), e.M.v, S.x + v[0] * .46, u, S.z + v[1] * .46, ry, { far: 30 });
    const m = e.mat({ tint: [.01, .02, .02], emis: 1.6, emisCol: [.35, .9, .85], aoK: 0 }), d = new THREE.CircleGeometry(.5, 32); d.rotateX(Math.PI / 2); e.add(d, m, S.x, H + 5.95, S.z, 0, { far: 30 }); const l = e.light(S.x, H + 3.4, S.z, 4.2, [.35, .85, .8]); l.k = 0; this.le = { v, licht: l, bricht() { sp.mesh.rotation.z = -1.15; sp.mesh.position.x -= v[1] * .02; } }; if (this.stage || this.opened) this.le.bricht();
  }
  // Ventil zu: Dampf weg, Weg frei
  open(G, quiet) {
    if (!G.on) return; this.g.mp.sende('dampf', G.i); G.on = false; const g = this.g, w = this.w, A = g.audio; G.X.done = true; G.X.k = 1; G.X.l.c = [.1, 1, .25]; G.X.l.k = .4; this.opened++; g.mercy = 0; w.removeFrom('solids', G.sol); for (const c of G.cells) w.navBlock[w.id(...c)] = 0; for (const J of G.jets) J.tgt = 0; G.l.k = 0; this.obj(); if (quiet) { for (const J of G.jets) J.k = 0; return; }
    g.run((function* (L) { A.at('heavy', G.X.x, 1, G.X.z, { vol: 1 }); A.at(A.pick('clang', 3), G.X.x, 1, G.X.z, { vol: .7 }); g.player.shake = Math.max(g.player.shake, .35); yield .6; for (let i = 0; i < 7; i++) { const q = G.lead[Math.max(0, G.lead.length - 1 - i)]; if (q) A.at(A.pick('knock', 2), q[0], 2.1, q[1], { vol: .9, ref: 3, send: .9 }); yield .16; } A.at('steam', G.x, 1, G.z, { vol: .8, ref: 5 })?.stop(1.2); g.hint(L.opened < 2 ? txt('Der Dampf ist weg. Weiter, dem Klingeln nach.') : txt('Der letzte Dampf ist weg. Das Klingeln ist jetzt nah.'), 5); g.checkpoint(); if (L.dw) L.dw.t = Math.max(L.dw.t, 5); })(this));
  }
  // ---------- Druck auf den Rohren ----------
  // Sobald man sich umgesehen hat (30 s oder erstes Ventil), entlädt sich alle paar Sekunden heißer Dampf unter der Decke. Erst rast das Klopfen durch die Rohre heran, dann zischt es.
  // Geduckt oder im Spind passiert nichts. Wer steht, ist nach 0,1 s verbrüht (sein Wunsch). Nur die allererste Welle warnt bloß
  druck(dt) {
    const g = this.g, D = g.diff, p = g.player, w = this.w; if (this.stage !== 0) return; if (g.state === 'play' && !g.call) this.da = (this.da || 0) + dt; if (!this.wach) return; const W = this.dw ??= { t: this.dwn ? 9 : 6, n: this.dwn || 0, ph: 0, up: 0, bt: 0 };
    if (W.ph === 0) { if (g.mp.chef && !g.call && (g.mp.an || g.state === 'play') && (W.t -= dt) <= 0) { g.mp.sende('druck', 0); this.welle(); } return; }
    if (W.ph !== 2 || g.state !== 'play' || !D.monster) return; const o = w.own[w.id(...w.cellAt(p.x, p.z))], frei = o === 20 || p.hidden || g.call || p.floorY + p.eye < 1.22; W.s += dt; if (frei || W.s < .2 || W.s > 2.6) return;
    W.up += dt; if ((W.bt -= dt) <= 0) { W.bt = .5; const A = g.audio; A.play('steam_burst', { vol: .6, rate: 1.1 }); if (W.up < .1) A.play('breath_fast', { vol: .7 })?.stop(1.6); g.flashW = Math.max(g.flashW, .14 * g.set.flash); g.glitch = Math.max(g.glitch, .3); p.shake = 1; g.sanity(-6); g.hint(g.input.touch ? txt('RUNTER! Tipp auf DUCK!') : txt('RUNTER! Drück C!'), 1.6); }
    if (W.n > 1 && W.up > .1) g.kill('dampf');
  }
  welle() {
    const W = this.dw ??= { t: 0, n: this.dwn || 0, ph: 0, up: 0, bt: 0 }; if (W.ph) return; const g = this.g, w = this.w, p = g.player, A = g.audio, D = g.diff, T = this, hart = D.perma; W.ph = 1; W.n++; this.dwn = W.n; W.up = 0; W.bt = 0; W.s = 0; const dauer = hart ? 1.6 : W.n < 3 ? 2.7 : 2.1;
    this.wco = g.run((function* () {
      let v = [1, 0], bd = 1e9; for (const L of w.links) for (const n of [L.A, L.B]) { const d = w.dist(n.x, n.z, p.x, p.z); if (d < bd) { bd = d; v = DV[L.wd]; } } const s = Math.random() < .5 ? 1 : -1, N = Math.round(dauer / .13); A.play('rise', { vol: .45, rate: 2.2 / dauer });
      for (let i = 0; i < N; i++) { const u = i / (N - 1), d = (1 - u) * 17 * s; A.at(i % 3 === 2 ? A.pick('clang', 3) : A.pick('knock', 2), p.x + v[0] * d, 2.4, p.z + v[1] * d, { vol: .5 + u * .9, ref: 2.4, occ: false, send: .8, rate: .95 + u * .35 }); if (i === 2 && W.n < 4) g.hint(g.input.touch ? txt('Druck auf den Rohren! Tipp auf DUCK.') : txt('Druck auf den Rohren! Drück C zum Ducken.'), dauer); if (u > .55) { p.shake = Math.max(p.shake, .15 + u * .3); if (i % 3 === 0) g.flickerBurst(.35, p.x, p.z, 11); } yield dauer / N; }
      if (T.stage !== 0) { W.ph = 0; return; } W.ph = 2; T.decke(3.0); A.play('steam_burst', { vol: .9, rate: .8 }); A.play('rumble', { vol: .35 })?.stop(3); p.shake = Math.max(p.shake, .7); yield 2.9; W.ph = 0; W.t = (hart ? 5.5 : 7) + Math.random() * (hart ? 3.5 : 5); if (W.n === 1 && W.up < .1 && g.state === 'play') g.hint(txt('Vorbei. Das kommt wieder. Horch auf das Klopfen.'), 4);
    })());
  }
  // Dampf aus allen Deckenrohren in der Nähe, er reicht bis auf Brusthöhe
  decke(T) {
    const w = this.w, p = this.g.player, P0 = []; const add = (x, z) => { const d = w.dist(x, z, p.x, p.z); if (d < 13) P0.push([w.wrap(x), w.wrap(z), d]); }; for (const n of w.nodes) { add(n.x, n.z); if (n.hall) for (const [a, b] of DV) add(n.x + a * 2.2, n.z + b * 2.2); } for (const L of w.links) { const v = DV[L.wd], mx = L.x0 + w.d(L.x0, L.x1) / 2, mz = L.z0 + w.d(L.z0, L.z1) / 2; for (const t of [-1.8, 0, 1.8]) add(mx + v[0] * t, mz + v[1] * t); }
    P0.sort((a, b) => a[2] - b[2]); P0.slice(0, this.g.gfx.q.lowq ? 9 : 16).forEach(([x, z], i) => { this.steam.burst({ x, y: 2.62, z, d: [.1 * Math.sin(i * 2.4), -1, .1 * Math.cos(i * 2.4)], len: 1.05, w: 1.75, sp: 1.5, a: .62, rise: -.05, vol: i < 4 ? .8 : 0, far: 30 }, T - .5 + (i % 3) * .1); });
  }
  why(kind) { return kind === 'dampf' || kind === 'rohr' ? kind : null; }
  *deathSeq(kind) { // verbrüht: alles weiß, dann der Boden
    if (kind === 'rohr') { yield* this.rohr.tod(); return; } const g = this.g, A = g.audio, p = g.player; A.play('steam_burst', { vol: 1.1, rate: .75 }); A.play('breath_fast', { vol: 1 })?.stop(1.1); g.flashW = .3 * g.set.flash; p.shake = 1.6; this.steam.burst({ x: p.x, y: 2.3, z: p.z, d: [0, -1, 0], len: 1.7, w: 1.9, sp: 2, a: .9, rise: 0, vol: 0 }, 2.4); let t = 0; const s = Math.random() < .5 ? 1 : -1; g.camOv = (c, dt) => { t += dt; const e = clamp((t - .35) / .75, 0, 1), k = e * e; c.position.y = Math.max(.17, c.position.y * (1 - k) + .17 * k); c.rotation.z += s * 1.2 * k; c.rotation.x += -.5 * Math.sin(Math.min(1, t * 1.6) * 1.57) * (1 - k); g.fade = 1 - clamp((t - 1.2) / 1.1, 0, 1); }; yield 1.05; A.play('fallen', { vol: .9 }); yield 1.5;
  }
  // ---------- Schaltwarte: Der Anruf öffnet die Stahltür ----------
  *phoneCall(T) {
    const g = this.g, A = g.audio, p = g.player, S = function* (id) { yield g.say(id) + .3; }; g.mp.sende('schleuse', 1); g.hunter.reset(); this.stage = 1; this.obj(); g.checkpoint(); yield .9; A.play(A.pick('glitch', 3), { vol: .3, bus: 'ui' }); g.flickerBurst(3.2, p.x, p.z, 14); yield* S('k0'); T.done = true; const c = g.call; if (c) { c.co = { dead: true }; g.hang(false); } g.run(this.auf());
  }
  // Mit Freunden: Abheben geht erst, wenn alle da sind
  darf(T) { return this.stage !== 0 || this.g.mp.sammeln(T.x, T.z, 9); }
  mit(k) { const g = this.g, T = this.ph[0]; if (this.stage === 0) { g.hunter.reset(); this.stage = 1; this.turn = null; g.ents.ringPhone(T, false); T.done = true; for (const G of this.gates) this.open(G, true); this.obj(); g.flickerBurst(3.2, g.player.x, g.player.z, 14); } if (k === 2 && !this.offen) g.run(this.auf()); }
  onHangup(T) { const g = this.g; if (this.stage === 1 && !this.offen) { T.done = true; g.run(this.auf()); } }
  // Summer, die Stahltür geht auf. Hinter dir gehen im Tunnel die Lampen aus, eine nach der anderen, und dann klopft es an der Tür, durch die du gekommen bist
  *auf(gleich) {
    if (this.offen) return; this.offen = true; const g = this.g, w = this.w, A = g.audio, p = g.player, T = this, R = this.R, dO = this.dOut, dI = this.dIn, SL = w.feat.schleuse; if (!gleich) g.mp.sende('schleuse', 2); this.obj(); this.ph[0].state = 'idle'; this.ph[0].mute = true;
    this.bl.k = 1.2; A.at('buzzer', dO.x, 2.2, dO.z, { vol: .9, ref: 4 }); yield 1.1; dO.locked = false; g.ents.openDoor(dO, { x: R.x, z: R.z }); dO.v = 3; A.at('heavy', dO.x, 1.1, dO.z, { vol: 1.1, ref: 3 }); g.hint(g.objective, 5); g.run(this.zu3()); yield 2.6;
    if (dI.open) { g.ents.closeDoor(dI, 'house'); dI.v = 13; A.at('slam', dI.x, 1.1, dI.z, { vol: 1.3, ref: 4 }); p.shake = Math.max(p.shake, .5); } dI.locked = true; const L = w.lights.filter((l) => l.zone === 'maze' && l.on && l.mode !== 'dead').map((l) => [l, w.dist(l.x, l.z, dI.x, dI.z)]).sort((a, b) => b[1] - a[1]).slice(-11); A.play('powerdown', { vol: .5 }); for (const [l, d] of L) { l.mode = 'dead'; l.on = 0; A.at('switch', l.x, 2.5, l.z, { vol: 1.1, ref: 5, occ: false, send: 1 }); yield .16 + Math.min(.4, d * .012); } for (const l of w.lights) if (l.zone === 'maze') { l.mode = 'dead'; l.on = 0; }
    yield 1.6; const n = DV[R.in.d], x = dI.x - n[0] * .3, z = dI.z - n[1] * .3; for (let i = 0; i < 40 && !this.zu; i++) { for (let k = 0; k < 3 && !this.zu; k++) { A.at(A.pick('knock', 2), x, 1.35, z, { vol: 1.3, ref: 3, occ: false, rate: .8 }); if (i > 1) dI.bang = .12 + Math.min(.3, i * .03); yield .46; } if (i === 3) { this.pl.mode = 'flick'; g.hint(g.objective, 4); } yield 4 + Math.random() * 3; }
  }
  // In der Schleuse: Tür fällt zu, es wird still, das Licht geht aus
  *zu3() {
    const g = this.g, w = this.w, A = g.audio, p = g.player, SL = w.feat.schleuse, v = DV[SL.d], dO = this.dOut, drin = () => { const u = w.d(SL.x, p.x) * v[0] + w.d(SL.z, p.z) * v[1], q = Math.abs(w.d(SL.x, p.x) * v[1] - w.d(SL.z, p.z) * v[0]); return u > -1.7 && u < 3.2 && q < 1.3; };
    yield () => g.mp.bei('schleuse', drin() && g.state === 'play'); if (this.zu) return; this.zu = true; g.god = true; g.ents.closeDoor(dO, 'player'); dO.v = 15; dO.locked = true; A.at('slam', dO.x, 1.1, dO.z, { vol: 1.6, ref: 4 }); p.shake = .9; this.bl.k = 0; g.hint('', 0); g.objective = ''; yield .5; A.at('heavy', dO.x, 1.1, dO.z, { vol: .9 }); A.stopAll(1.6); yield 2.6; const l = w.lights.find((o) => o.zone === 'schleuse'); l.off = .07; A.at('flick', l.x, 2.5, l.z, { vol: .9 }); yield .5; l.off = .12; A.at('flick', l.x, 2.5, l.z, { vol: .9 }); yield .8; A.at('switch', l.x, 2.5, l.z, { vol: 1.2 }); l.mode = 'dead'; l.on = 0; yield .5; g.state = 'cut'; g.blackV = 1; g.save.tunnel = true; g.store(); yield .5; g.god = false; g.nextLevel(999);
  }
  // Geschlossene Tür am Ende der Schleuse, sie führt in Ebene !
  schleuse(e, w, f) {
    const q = f.schleuse.ende, n = DV[q.d], ry = q.d < 2 ? Math.PI / 2 : 0, x = w.wrap(q.x - n[0] * .1), z = w.wrap(q.z - n[1] * .1), T = this; e.add(P.steelFrame(), e.M.v, x, 0, z, ry); const D = this.dEnd = e.makeDoor({ x, z, ry, geo: P.steelDoor(), heavy: true, open: false }); D.locked = true; const l = e.light(w.wrap(q.x - n[0] * .7), 2.35, w.wrap(q.z - n[1] * .7), 2.6, [1, .16, .06]); l.k = .55; this.plate('!', q.x - n[0] * .135, 2.42, q.z - n[1] * .135, Math.atan2(-n[0], -n[1]), '#8d1f16', .34, .26);
  }
  // Tot: Der Dampf kommt zurück, beide Ventile sind wieder auf, und es geht unten an der Leiter los
  kostet() { return this.id === 3 && this.stage === 0 && this.gates.some((G) => G.X.k > 0); }
  zurueck() {
    const w = this.w; this.turn = null; this.dw = null; this.rohr.aus(); this.wco && (this.wco.dead = true); for (const G of this.gates) { const X = G.X, c = G.i ? [1, .62, .12] : [1, .16, .06]; X.done = false; X.k = 0; X.l.c = c; X.l.k = 1; for (const J of G.jets) J.tgt = J.k = 1; if (G.on) continue; G.on = true; w.addSolid(G.sol); for (const q of G.cells) w.block(...q); G.l.k = .8; } if (this.opened) this.nh = txt('Der Dampf ist wieder da. Beide Ventile sind offen.'); this.opened = 0; this.obj();
  }
  respawn(first) {
    const g = this.g, w = this.w, p = g.player; this.turn = null; g.hunter.reset(); this.dw = null; this.rohr.aus(); this.wco && (this.wco.dead = true); for (const J of [...this.steam.L]) if (J.life !== undefined) this.steam.drop(J); const L = this;
    if (this.stage >= 1) { const R = this.R, v = DV[R.out.d]; p.reset(w.wrap(R.x - v[0] * 1.2), w.wrap(R.z - v[1] * 1.2), Math.atan2(-v[0], -v[1])); this.ph[0].state = 'idle'; g.flow((function* () { yield 3.2; if (!L.offen) g.run(L.auf()); })()); }
    else { let n = this.S; if (this.opened) n = this.gates[this.opened - 1].B; p.reset(n.x, n.z, this.opened ? Math.random() * 6.28 : this.faceOut(n)); g.flow((function* () { yield 4; if (L.nh) { g.hint(L.nh, 4); L.nh = null; yield 4.2; } g.hint(g.objective, 4); g.ents.ringPhone(L.ph[0]); })()); }
    p.sanity = Math.max(60, p.sanity); p.bat = Math.max(35, p.bat); p.stam = 100; this.obj();
  }
  saveState() { return { g: this.opened, zn: this.zn }; }
  onVanish() {} tryCode() { return false; } keep() { return true; } onTake() {} arrows() {} onNoise() {}
  dispose() { this.g.gfx.U.uLoch.value.set(0, 0, 0, 0); this.steam?.clear(); this.g.slow = 1; this.vs?.stop(.1); }
  // ---------- eigene Schreckmomente ----------
  // etwas krabbelt durch das Rohr über dir
  // Wände am Ende eines Gangs, vor denen nichts hängt (luege.js)
  freieWand() { return this.fw ??= this.w.nodes.filter((n) => !n.hall && n !== this.S).flatMap((n) => this.freeDirs(n).map((d) => this.nodeWall(n, d))); }
  // Ab hier leben die Rohre: Dampf und Kratzen
  get wach() { return this.opened > 0 || (this.da || 0) > 30; }
  // Klopfen heißt hier nur: ducken. Falsches Klopfen gibt es dann nicht mehr
  knock() { return this.wach ? false : Director.prototype.knock.call(this.dir); }
  crawl() { if (this.wach) return false; const g = this.g, w = this.w, p = g.player, A = g.audio; let n = null, bd = 9; for (const q of w.nodes) { const d = w.dist(q.x, q.z, p.x, p.z); if (d < bd && q.comp === (this.comp() || q.comp)) { bd = d; n = q; } } if (!n || !n.L.length) return false; const L = n.L[Math.floor(Math.random() * n.L.length)], v = DV[L.wd], a = L.A === n ? -1 : 1, T = this; g.run((function* () { for (let i = -7; i <= 9; i++) { const x = w.wrap(p.x + v[0] * i * 1.1 * a), z = w.wrap(p.z + v[1] * i * 1.1 * a), k = 1 - Math.abs(i) / 11; A.at(Math.random() < .3 ? A.pick('clang', 3) : A.pick('knock', 2), x, 2.5, z, { vol: .4 + k * .9, ref: 1.8, occ: false, send: .9, rate: 1.1 + Math.random() * .3 }); if (Math.abs(i) < 2) { p.shake = Math.max(p.shake, .35); if (i === 0) T.steam.burst({ x: p.x, y: 2.5, z: p.z, d: [0, -1, 0], len: 1.1, w: .7, a: .25, vol: 0, rise: 0 }, .8); } yield .13 + Math.random() * .08; } })()); g.sanity(-2); return true; }
  burst() { const g = this.g, w = this.w, p = g.player, fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw); for (let i = 0; i < 12; i++) { const a = p.yaw + (Math.random() - .5) * 1.6, sx = -Math.sin(a), sz = -Math.cos(a), d = g.field.rayDist(p.x, p.z, sx, sz, 5); if (d < 1.2 || d > 4.2) continue; const x = w.wrap(p.x + sx * d), z = w.wrap(p.z + sz * d); this.steam.burst({ x, y: 1.1 + Math.random(), z, d: [-sx, .2, -sz], len: 1.5, w: .55, sp: 1.5, a: .5, vol: 1.2 }, 1.5); p.shake = Math.max(p.shake, .3); return true; } return false; }
  comp() { const p = this.g.player, w = this.w, o = w.own[w.id(...w.cellAt(p.x, p.z))]; return o >= 1 && o <= 3 ? o : 0; }

  update(dt) {
    const g = this.g, w = this.w, p = g.player, A = g.audio, I = g.input; if (this.stage === 0) this.dir.update(dt);
    // Ventil drehen: gedrückt halten
    if (this.turn) { const X = this.turn, ok = (I.down('KeyE') || I.down('M0')) && g.focusA === X.act && g.state === 'play'; if (!ok) { this.turn = null; this.vs?.stop(.15); this.vs = null; } else { if (!this.vs) this.vs = A.at('valve', X.x, X.y, X.z, { vol: 1, ref: 2.2, send: .8, loop: true }); X.k += dt / 3.0; g.mp.drehen(X, dt / 3, dt); X.wh.mesh.rotation.z -= dt * 3.6; for (const J of X.G.jets) J.tgt = 1 - X.k * .6; X.nt = (X.nt || 0) - dt; if (X.nt < 0) { X.nt = .8; g.noise(X.x, X.z, 16, 'valve'); } if (X.k >= 1) { this.vs?.stop(.1); this.vs = null; this.turn = null; this.open(X.G); } } }
    for (const X of this.vl) if (!X.done) X.l.k = .55 + .45 * Math.sin(g.t * 3 + X.n);
    // Dampf verbrennt
    this.bt = Math.max(0, (this.bt || 0) - dt); for (const G of this.gates) { if (!G.on || this.bt > 0 || g.state !== 'play') continue; const v = DV[G.d], dx = w.d(G.x, p.x), dz = w.d(G.z, p.z), u = dx * v[0] + dz * v[1], q = Math.abs(dx * v[1] - dz * v[0]); if (Math.abs(u) < .82 && q < 1.3) this.burn(v, Math.sign(u) || 1); }
    this.steam.update(dt); this.druck(dt); this.rohr.update(dt);
    // Tropfen
    this.dr = (this.dr ?? 4) - dt; if (this.dr < 0) { this.dr = 2 + Math.random() * 7; const a = Math.random() * 6.28, d = 2 + Math.random() * 8; A.at(A.pick('drip', 2), p.x + Math.cos(a) * d, .1, p.z + Math.sin(a) * d, { vol: .7, ref: 2, send: 1 }); }
  }
  burn(v, s) { const g = this.g, p = g.player, w = this.w, A = g.audio; this.bt = 1.1; A.play('steam_burst', { vol: .8 }); g.flashW = Math.max(g.flashW, .16 * g.set.flash); p.shake = 1; g.glitch = Math.max(g.glitch, .25); g.sanity(-7); A.play('breath_fast', { vol: .6 })?.stop(1.4); p.moveLock = .34; g.hint(txt('Zu heiß. Erst muss das Ventil zu.'), 3); g.run((function* () { for (let t = 0; t < .3;) { const dt = yield; t += dt || .016; const q = { x: p.x + v[0] * s * 3.4 * (dt || .016), z: p.z + v[1] * s * 3.4 * (dt || .016) }; w.collide(q, .27, 0, 1.6); p.x = q.x; p.z = q.z; p.vx = p.vz = 0; } })()); }
}
