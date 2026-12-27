// Geheimer Raum auf Ebene 0: Hier wird gefeiert. Freiwillig und ohne Tod, dafür mit Gästen.
import * as THREE from '../lib/three.module.min.js';
import { Kit, lin } from './kit.js';
import { puppetGeo } from './puppets.js';
import { txt } from './text.js';
const FARBE = ['#b41d18', '#d9a313', '#1d56a6', '#2c8a3a', '#c0426f', '#d9d3c1'], memo = {};
const once = (k, f) => memo[k] || (memo[k] = f());
const SCHRIFT = '"Segoe Print","Ink Free","Bradley Hand","Marker Felt","Comic Sans MS",cursive';

// Ballon mit Knoten und Schnur, manche mit Gesicht
const ballon = (c, face) => once('b' + c + (face ? 'f' : ''), () => {
  const k = new Kit(), f = lin(c), R = .15; k.lathe([[.001, -.215], [.02, -.205], [.05, -.175], [.098, -.11], [.138, -.03], [.151, .045], [.136, .115], [.092, .168], [.045, .189], [.001, .195]], 0, 0, 0, f, .12, 26); k.cyl(.006, .019, .026, 0, -.226, 0, f, .3, 10);
  k.tube([[0, -.235, 0], [.012, -.5, .006], [-.014, -.8, .010], [.006, -1.12, -.012]], .0022, lin('#b9b3a4'), .8, 14, 4);
  if (face) { for (const s of [-1, 1]) k.sph(.012, s * .043, .075, R * .905, lin('#0c0a07'), .3, .85, 2.3, .5, 10); const M = []; for (let i = 0; i <= 12; i++) { const x = (i / 12 * 2 - 1) * .075, y = .012 - .046 * (1 - (x / .075) ** 2); M.push([x, y, Math.sqrt(Math.max(0, 1 - (x / .151) ** 2)) * (.149 - Math.max(0, .02 - y) * .22) + .002]); } k.tube(M, .0055, lin('#0c0a07'), .3, 24, 6); }
  return k.build();
});
// Tisch mit Decke, Tellern, Bechern und Torte; lokale Achsen: +x rechts, +z zur Tür
const tafel = () => once('tafel', () => {
  const k = new Kit(), rot = lin('#8f1a17'), weiss = lin('#d8d2c2'), W2 = 1.27, T2 = .49; k.box(W2 * 2, .022, T2 * 2, 0, .75, 0, rot, .75, .006);
  for (const s of [-1, 1]) { k.box(W2 * 2, .27, .012, 0, .62, s * (T2 - .004), rot, .8, .003); k.box(.012, .27, T2 * 2, s * (W2 - .004), .62, 0, rot, .8, .003); k.box(W2 * 2 + .004, .028, .014, 0, .50, s * (T2 - .004), weiss, .8, .003); k.box(.014, .028, T2 * 2 + .004, s * (W2 - .004), .50, 0, weiss, .8, .003); for (const q of [-1, 1]) k.box(.05, .74, .05, s * (W2 - .12), .37, q * (T2 - .1), lin('#6b5a44'), .6, .004); }
  for (const [x, z] of [[-1.0, .27], [-.56, .30], [.50, .30], [-1.0, -.27], [-.45, -.30], [.45, -.30]]) { k.cyl(.105, .085, .012, x, .768, z, weiss, .55, 24); k.cyl(.036, .027, .095, x + .15, .81, z - .04 * Math.sign(z), lin('#a51d1a'), .35, 16, 0, 0, true); k.cyl(.0365, .036, .006, x + .15, .858, z - .04 * Math.sign(z), weiss, .4, 16, 0, 0, true); }
  // Torte
  k.cyl(.25, .25, .012, 0, .767, 0, lin('#c9c6bd'), .3, 34); k.cyl(.20, .205, .105, 0, .826, 0, lin('#5a331c'), .85, 34); k.cyl(.204, .204, .03, 0, .876, 0, lin('#d9b3ba'), .35, 34); k.cyl(.125, .128, .075, 0, .926, 0, lin('#5a331c'), .85, 28); k.cyl(.130, .130, .024, 0, .962, 0, lin('#ded8cb'), .35, 28);
  for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283; k.sph(.0165, Math.cos(a) * .196, .893, Math.sin(a) * .196, lin('#d9b3ba'), .35, 1, .8, 1, 9); k.sph(.012, Math.cos(a) * .204, .862 - (i * 7 % 5) * .006, Math.sin(a) * .204, lin('#d9b3ba'), .35, 1, 1.9, 1, 8); }
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + .2; k.sph(.013, Math.cos(a) * .118, .977, Math.sin(a) * .118, lin('#a01b1f'), .2, 1, 1, 1, 9); }
  KERZEN.forEach(([x, z], i) => { k.cyl(.0065, .0065, .075, x, 1.010, z, lin(FARBE[i % 4]), .5, 9); k.cyl(.0012, .0012, .012, x, 1.053, z, lin('#1a1612'), .9, 5); });
  return k.build();
});
const KERZEN = [[0, 0], [.062, .036], [-.062, .036], [.040, -.056], [-.040, -.056]];
const flamme = () => once('fl', () => { const k = new Kit(); k.lathe([[.0001, 0], [.0062, .006], [.0078, .013], [.0055, .022], [.0022, .032], [.0001, .040]], 0, 0, 0, [1, 1, 1], 1, 10); return k.build(); });
const konfetti = (n, R, seed) => once('k' + seed, () => { const k = new Kit(); let s = seed; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; for (let i = 0; i < n; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * R; k.plane(.016 + r() * .012, .016 + r() * .012, Math.cos(a) * d, .004 + r() * .006, Math.sin(a) * d, lin(FARBE[Math.floor(r() * 6)]), .5, -1.571 + (r() - .5) * .5, (r() - .5) * .4, r() * 3); } return k.build(); });
const kiste = () => once('kiste', () => { const k = new Kit(), g = lin('#d6a916'), b = lin('#a01b18'); k.box(.27, .20, .27, 0, .10, 0, g, .4, .004); k.box(.274, .202, .035, 0, .10, 0, b, .3, .001); k.box(.035, .202, .274, 0, .10, 0, b, .3, .001); return k.build(); });
const deckel = () => once('deckel', () => { const k = new Kit(), g = lin('#d6a916'), b = lin('#a01b18'); k.box(.29, .045, .29, 0, .022, 0, g, .4, .004); k.box(.293, .047, .036, 0, .0225, 0, b, .3, .001); k.box(.036, .047, .293, 0, .0225, 0, b, .3, .001); for (const s of [-1, 1]) { k.push(s * .045, .062, 0, 0, 0, s * .55); k.box(.095, .012, .036, 0, 0, 0, b, .3, .004); k.pop(); } k.sph(.018, 0, .055, 0, b, .3, 1, .8, 1, 10); return k.build(); });
const fetzen = (c) => once('f' + c, () => { const k = new Kit(); k.sph(.05, 0, .006, 0, lin(c), .3, 1.2, .10, .7, 9); k.sph(.03, .06, .005, .03, lin(c), .3, 1.3, .12, .6, 8); return k.build(); });

export class Party {
  constructor(g, L, R) {
    this.g = g; this.L = L; this.R = R; this.st = 0; this.t = 0; const w = g.world, e = g.ents, s = R.side, n = this.n = [[1, 0], [-1, 0], [0, 1], [0, -1]][s], ry = this.ry = Math.atan2(n[0], n[1]); this.r = [n[1], -n[0]];
    const [cx, cz] = [R.x, R.z], M = e.M, H = w.H, T = this; const P = (u, v) => this.at(u, v); this.du = (s < 2 ? (R.pos + .5) * w.C - 3.6 : (R.pos + .5) * w.C - 3.6) * (s === 0 || s === 3 ? -1 : 1);
    // Tür des Raums, mit Einladung drauf
    { const [x, z] = P(this.du, -3.6); let b = null; for (const D of e.doors) { const d = w.dist(D.x, D.z, x, z); if (d < .7 && (!b || d < b.d)) b = { d, D }; } if (!b) { b = { D: e.makeDoor({ x, z, ry, open: false }) }; } const D = this.D = b.D; if (D.open) { D.open = false; D.a = D.tgt = 0; D.b.on = true; D.e.mesh.rotation.y = D.ry; }
      const tx = e.canvas(300, 400, (c) => { c.fillStyle = '#e9dfbd'; c.fillRect(0, 0, 300, 400); c.textAlign = 'center'; c.fillStyle = '#a81c16'; c.font = `900 74px ${SCHRIFT}`; c.save(); c.translate(150, 96); c.rotate(-.05); c.fillText(txt('PARTY'), 0, 0, 270); c.restore(); c.fillStyle = '#1c1812'; c.font = `900 120px "Arial Narrow",Arial,sans-serif`; c.save(); c.translate(150, 236); c.rotate(.04); c.fillText('=)', 0, 0); c.restore(); c.font = `700 34px ${SCHRIFT}`; c.fillText(txt('heute. immer.'), 150, 312, 260); c.fillText(txt('komm rein'), 150, 358, 260); c.fillStyle = 'rgba(120,90,30,.18)'; c.fillRect(0, 0, 300, 22); }); const m = e.mat({ map: tx, rough: .8, spec: .3 }); for (const q of [-1, 1]) { const f = new THREE.Mesh(new THREE.PlaneGeometry(.36, .48), m); f.position.set(.445, 1.47, q * .0345); f.rotation.set(0, q > 0 ? 0 : Math.PI, .03 * q); D.e.mesh.add(f); } }
    // Tafel
    { const [x, z] = P(0, .5); e.add(tafel(), M.v, x, 0, z, ry); const ax = s < 2; w.addSolid({ x, z, hx: ax ? .49 : 1.27, hz: ax ? 1.27 : .49, h: .78 }); g.field.addContact(x, z, 1.1, .4, -ry, .5, .3); for (const [u, v] of [[-.6, .5], [.6, .5], [-.6, .9], [.6, .9], [-.6, .1], [.6, .1]]) { const [a, b] = P(u, v); w.block(...w.cellAt(a, b)); }
      this.cake = { x, z, y: .97 }; this.fm = e.mat({ emis: 9, emisCol: [1, .58, .20], aoK: 0 }); this.fl = KERZEN.map(([a, b]) => { const [fx, fz] = P(a, .5 - b); return e.add(flamme(), this.fm, fx, 1.056, fz, 0, { far: 20 }); }); this.cl = e.light(x, 1.28, z, 3.4, [1, .55, .22]);
      e.act({ x, y: .98, z, r: .34, reach: 2.0, get label() { return T.st < 1 ? txt('Kerzen auspusten') : txt('Torte probieren'); }, on: () => (T.st < 1 && !T.busy()) || (T.st > 1 && !T.ate), use: () => (T.st < 1 ? g.run(T.blow()) : T.eat()) }); }
    // Geschenk
    { const [x, z] = P(.98, .5); this.bx = e.add(kiste(), M.v, x, .762, z, ry + .35); this.lid = e.add(deckel(), M.v, x, .762 + .195, z, ry + .35); this.gift = { x, z }; e.act({ x, y: .92, z, r: .28, reach: 2.0, label: txt('Geschenk öffnen'), on: () => T.st === 2, use: () => g.run(T.open()) }); }
    // Spruchband
    { const mk = (t) => e.canvas(1400, 190, (c) => { c.fillStyle = '#ddd3b2'; c.fillRect(0, 0, 1400, 190); c.fillStyle = 'rgba(110,84,30,.16)'; for (let i = 0; i < 14; i++) c.fillRect(i * 100 + 96, 0, 6, 190); c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `900 104px ${SCHRIFT}`; const wd = [...t].map((q) => c.measureText(q).width), tot = wd.reduce((a, b) => a + b, 0), k = Math.min(1, 1290 / tot); let x = 700 - tot * k / 2; [...t].forEach((q, i) => { c.save(); c.translate(x + wd[i] * k / 2, 98 + Math.sin(i * 2.3) * 9); c.rotate(Math.sin(i * 4.1) * .07); c.scale(k, 1); c.fillStyle = ['#8f0f0a', '#0f2f6b', '#0f4a1c', '#7a3c00'][i % 4]; c.fillText(q, 0, 0); c.restore(); x += wd[i] * k; }); });
      const [x, z] = P(0, 3.478); this.bn = [mk(txt('SCHÖN, DASS DU DA BIST =)')), mk(txt('DU BLEIBST DOCH NOCH =)')), mk(txt('BIS GLEICH =)'))]; this.bm = e.mat({ map: this.bn[0], rough: .85, spec: .25, tint: [1.7, 1.7, 1.7], aoK: .3 }); e.add(new THREE.PlaneGeometry(3.7, .50, 12, 1), this.bm, x, 2.12, z, ry); }
    // Lichterkette rundum
    { const k = new Kit(), B = [[], [], [], []]; let q = 0; const yy = H - .16, cab = lin('#1d2a1c'); for (let a = 0; a < 4; a++) { const S = [[-3.46, -3.46, 1, 0], [3.46, -3.46, 0, 1], [3.46, 3.46, -1, 0], [-3.46, 3.46, 0, -1]][a]; for (let j = 0; j < 4; j++) { const pts = []; for (let i = 0; i <= 8; i++) { const u = (j + i / 8) * 1.73, y = yy - .15 * Math.sin(i / 8 * Math.PI); pts.push([S[0] + S[2] * u, y, -(S[1] + S[3] * u)]); if (i % 2 === 1 && !(a === 0 && Math.abs(S[0] + u - this.du) < .1 && y < 2.1)) B[q++ % 4].push([S[0] + S[2] * u, y - .022, S[1] + S[3] * u]); } k.tube(pts, .005, cab, .7, 14, 4); } } e.add(k.build(), M.v, cx, 0, cz, ry);
      const bulb = once('bulb', () => { const b = new Kit(); b.sph(.017, 0, 0, 0, [1, 1, 1], .4, 1, 1.35, 1, 9); return b.build(); }), C = [[1, .20, .08], [1, .62, .14], [.20, .85, .28], [.22, .48, 1]]; this.bulbs = C.map((c, i) => { const m = e.mat({ emis: 5, emisCol: c, aoK: 0, inst: true }); e.instanced(bulb, m, B[i].map(([u, y, v]) => { const [x, z] = P(u, v); return { x, y, z }; })); return m; });
      this.pl = [[-2.1, 1.6, [1, .42, .16]], [2.2, 1.2, [.42, .52, 1]], [.2, -1.9, [1, .56, .26]], [0, 2.9, [1, .34, .20]]].map(([u, v, c]) => { const [x, z] = P(u, v), l = e.light(x, 2.2, z, 4.6, c); l.c0 = c; return l; }); }
    // Konfetti drinnen und vor der Tür
    e.add(konfetti(260, 3.2, 77), M.v, cx, 0, cz, ry, { far: 26 }); { const [x, z] = P(this.du, -4.2); e.add(konfetti(46, .95, 31), M.v, x, 0, z, ry, { far: 26 }); }
    // Ballons
    this.bal = []; const rn = (i) => { const v = Math.sin(i * 127.1 + 31.7) * 43758.5453; return v - Math.floor(v); }; const setB = (u, v, y, i, face) => { const [x, z] = P(u, v), c = FARBE[i % 5], E = e.add(ballon(c, face), M.glass, x, y, z, ry + (rn(i) - .5) * (face ? .9 : 6), { far: 30 }); this.bal.push({ E, x, z, y, c, ph: rn(i + 50) * 6.28, u, v }); };
    const top = H - .205, spots = [[-3.1, 3.1], [-2.7, 2.85], [-3.0, 2.6], [3.1, 3.05], [2.75, 2.75], [3.15, 2.55], [-3.1, -3.0], [-2.75, -3.1], [3.1, -3.05], [2.8, -2.7], [-1.0, 1.7], [1.35, 1.9], [-2.2, .2], [2.3, -.4], [.7, -1.4], [-1.2, -1.7]]; spots.forEach(([u, v], i) => setB(u, v, top - (i % 3) * .035, i, i % 3 === 1)); setB(-1.24, .06, 1.92, 21, true); setB(-1.14, .95, 2.06, 22); setB(1.24, .06, 2.02, 23); for (const [q, y, i] of [[-.66, 1.78, 26], [.67, 1.88, 28], [.80, 1.62, 25]]) setB(this.du + q, -3.92, y, i, i === 26);
    // Gäste
    const gast = (u, v, tu, tv, pose) => { const [x, z] = P(u, v), [a, b] = P(tu, tv), yaw = Math.atan2(w.d(x, a), w.d(z, b)); const E = e.add(puppetGeo(pose, false, true), M.v, x, 0, z, yaw, { far: 30 }); return { E, x, z, yaw, t: 1 + rn(u * 7 + v) * 2, x0: x, z0: z }; };
    this.G = [gast(0, 1.75, 0, -3, 'reach'), gast(-1.25, 1.85, -.4, -3, 'wave'), gast(1.3, 1.95, .5, -3, 'wave'), gast(-2.75, -.5, 0, .4, 'stand'), gast(2.95, 2.95, 4, 4, 'stand')]; e.tick.push((dt) => this.tick(dt));
  }
  at(u, v) { const w = this.g.world, n = this.n, r = this.r; return [w.wrap(this.R.x + r[0] * u - n[0] * v), w.wrap(this.R.z + r[1] * u - n[1] * v)]; }
  uv(x, z) { const w = this.g.world, dx = w.d(this.R.x, x), dz = w.d(this.R.z, z), n = this.n, r = this.r; return [dx * r[0] + dz * r[1], -(dx * n[0] + dz * n[1])]; }
  busy() { const h = this.g.hunter; return h.active && ['chase', 'scream'].includes(h.state); }
  // Licht im Raum: 0 aus, 1 bunt, 2 rot
  lamps(m) { this.lm = m; if (m === 2) { this.cl.c = [1, .30, .12]; this.cl.r = 3; } for (const l of this.pl) { l.c = m === 2 ? [1, .12, .05] : l.c0; } }
  tick(dt = .016) {
    const g = this.g, p = g.player, w = g.world, d = w.dist(p.x, p.z, this.R.x, this.R.z), t = g.rt; if (d > 32) { if (this.mus) { this.mus.stop(.5); this.mus = null; } return; }
    const m = this.lm ?? 1; this.k = (this.k ?? 1) + ((m ? 1 : 0) - (this.k ?? 1)) * Math.min(1, dt * (m ? 12 : 26)); const jit = m === 2 ? (Math.sin(t * 31) * Math.sin(t * 13.7) > .55 ? .35 : 1) : 1; this.pl.forEach((l, i) => { l.k = this.k * jit * (m === 2 ? 1.25 : .55 + .35 * Math.sin(t * 1.3 + i * 1.9)); }); this.bulbs.forEach((b, i) => { const v = .5 + .5 * Math.sin(t * 1.3 + i * 1.57); b.uniforms.uMat.value.z = this.k * (m === 2 ? (i ? .02 : 7) : 1.4 + 5 * v * v); });
    const F = this.fl.filter((f) => f.show).length; if (F) { const q = .82 + .12 * Math.sin(t * 11) * Math.sin(t * 7.3) + .06 * Math.sin(t * 23); this.cl.k = q * F / 5 * 1.1; for (const [i, f] of this.fl.entries()) { f.mesh.scale.set(1, .9 + .22 * Math.sin(t * 13 + i * 2.1), 1); f.mesh.rotation.z = .10 * Math.sin(t * 5 + i); } } else this.cl.k = m === 2 ? this.k * jit : 0;
    if (d < 14) for (const b of this.bal) if (b.E) { b.E.mesh.position.y = b.y + .012 * Math.sin(t * .8 + b.ph); b.E.mesh.rotation.z = .035 * Math.sin(t * .6 + b.ph); }
    if (g.state === 'menu') return;
    if (!this.mus?.live && this.st < 1 && d < 26) this.mus = g.audio.at('bday', this.cake.x, 1.2, this.cake.z, { vol: .62, loop: true, ref: 1.7, send: .7, rate: .93 });
    if (g.state !== 'play') return; const [u, v] = this.uv(p.x, p.z), in_ = Math.abs(u) < 3.5 && Math.abs(v) < 3.5; if (in_ && !this.seen) { this.seen = true; const T = this; g.run((function* () { yield 1.6; if (T.st === 0) g.audio.at('giggle', T.G[4].x, 1.6, T.G[4].z, { vol: .5, ref: 2 }); })()); }
    if (this.st === 2) { this.lid.mesh.rotation.z = Math.sin(t * 2.1) > .8 ? Math.sin(t * 46) * .03 : 0; } if (this.st === 2 || this.st === 3) this.follow(dt, in_); if (this.st === 3 && !in_ && (v < -4.6 || d > 6.5)) { this.st = 4; g.run(this.end()); }
  }
  // Wer nicht angeschaut wird, rückt nach. Wer berührt wird, weicht aus.
  follow(dt, in_) {
    const g = this.g, w = g.world, p = g.player; for (const q of this.G) {
      const dx = w.d(q.x, p.x), dz = w.d(q.z, p.z), d = Math.hypot(dx, dz) || .01; if (d < .52) { const s = .54 - d; this.put(q, q.x - dx / d * s, q.z - dz / d * s, Math.atan2(dx, dz)); continue; }
      const dot = (Math.sin(p.yaw) * dx + Math.cos(p.yaw) * dz) / d; if (dot > .42 || !in_) { q.t = Math.max(q.t, .5); continue; } q.t -= dt; if (q.t > 0 || d < 1.05) continue; q.t = .5 + Math.random() * 1.1; const s = Math.min(d - .95, .5 + Math.random() * .5); if (this.G.some((o) => o !== q && w.dist(o.x, o.z, w.wrap(q.x + dx / d * s), w.wrap(q.z + dz / d * s)) < .58)) continue; this.put(q, q.x + dx / d * s, q.z + dz / d * s, Math.atan2(dx, dz)); g.audio.at('rub' + Math.floor(Math.random() * 3), q.x, 1.2, q.z, { vol: .5, ref: 1.2, rate: .85 + Math.random() * .3 });
    }
  }
  put(q, x, z, yaw) { let [u, v] = this.uv(x, z); u = Math.max(-3.2, Math.min(3.2, u)); v = Math.max(-3.2, Math.min(3.2, v)); if (Math.abs(u) < 1.5 && v > -.2 && v < 1.2) v = v < .5 ? -.2 : 1.2; [q.x, q.z] = this.at(u, v); q.yaw = yaw; q.E.x = q.x; q.E.z = q.z; q.E.mesh.rotation.y = yaw; }
  // Kerzen aus, Licht aus. Wenn es wieder angeht, stehen sie um dich herum
  *blow() {
    const g = this.g, A = g.audio, p = g.player, w = g.world, h = g.hunter, c = this.cake, D = this.D, T = this; this.st = 1; g.god = true; if (h.active && h.dist() < 24) h.teleport(26, 38); A.play('breath', { vol: .55, rate: 1.2 })?.stop(.8); yield .7; A.at('blow', c.x, 1, c.z, { vol: 1.2 }); yield .06; for (const i of [2, 0, 4, 1, 3]) { this.fl[i].show = false; yield .07; }
    this.mus?.set({ rate: .3, vol: .25, t: .35 }); yield .75; this.lamps(0); this.mus?.stop(.15); this.mus = null; A.play('clickoff', { vol: .7 }); p.flash = false; p.pitch = p.sp = -.02; g.flickerBurst(4.5, this.R.x, this.R.z, 7, 1); // jetzt ist es ganz dunkel
    const G = this.G, f = [-Math.sin(p.yaw), -Math.cos(p.yaw)], [pu, pv] = this.uv(p.x, p.z), geo = (q, k) => { q.E.mesh.geometry = puppetGeo(k, false, true); }; const at = (q, u, v, k) => { const [x, z] = this.at(u, v); geo(q, k); this.put(q, x, z, 0); q.yaw = Math.atan2(w.d(q.x, p.x), w.d(q.z, p.z)); q.E.mesh.rotation.y = q.yaw; q.t = 2.5; };
    const S = [[0, 'reach'], [1.72, 'stand'], [-1.72, 'wave'], [2.65, 'reach'], [-2.65, 'stand']], a0 = Math.atan2(-(f[0] * this.n[0] + f[1] * this.n[1]), f[0] * this.r[0] + f[1] * this.r[1]); S.forEach(([a, k], i) => { const R = i ? 1.02 : 1.35, u = pu + Math.cos(a0 + a) * R, v = pv + Math.sin(a0 + a) * R; at(G[i], u, v, k); });
    yield .8; D.locked = false; if (D.open) g.ents.closeDoor(D, 'party'); A.at('slam', D.x, 1.2, D.z, { vol: 1.1, ref: 3 }); D.locked = true; yield .55; for (let i = 0; i < 4; i++) { const a = Math.random() * 6.283; A.at('rub' + (i % 3), p.x + Math.cos(a) * 1.3, 1.3, p.z + Math.sin(a) * 1.3, { vol: .9, ref: 1.2, occ: false, rate: .8 + Math.random() * .4 }); yield .34; } A.at('giggle', G[3].x, 1.6, G[3].z, { vol: .9, occ: false, ref: 1.4 }); yield 1.15;
    this.bm.uniforms.uMap.value = this.bn[1]; this.lamps(2); G.forEach((q, i) => A.at('horn', q.x, 1.7, q.z, { vol: .85, ref: 2, occ: false, rate: [.8, .95, 1.07, .72, 1.18][i], delay: i * .035 })); A.play('sting1', { vol: .55 }); g.glitch = .55; g.sanity(-12); p.shake = 1.5; g.adren = 10; g.osdDate = '=) =) =) =)'; this.mus = A.at('bday', c.x, 1.2, c.z, { vol: .75, loop: true, ref: 1.9, send: .9, rate: .58 });
    yield 2.1; A.at('sadhorn', G[1].x, 1.7, G[1].z, { vol: .9, ref: 1.8, occ: false }); yield 2.2; this.st = 2; g.hint(txt('Auf dem Tisch liegt ein Geschenk. Für dich.'), 5); let q = 0; while (this.st === 2 && q < 45) { yield .5; q += .5; } if (this.st === 2) { this.st = 3; this.free(); }
  }
  free() { const g = this.g, D = this.D; D.locked = false; g.god = false; const [x, z] = this.at(this.du, -2.4); g.ents.openDoor(D, { x, z }, false); g.audio.at('creak', D.x, 1.1, D.z, { vol: .8 }); }
  *open() {
    const g = this.g, A = g.audio, p = g.player, b = this.gift, L = this.lid.mesh, y0 = L.position.y; this.st = 2.5; A.at('paper0', b.x, .95, b.z, { vol: 1 }); for (let t = 0; t < 1; t += .045) { const e = t * t * (3 - 2 * t); L.position.y = y0 + .26 * Math.sin(e * 2.6); L.rotation.z = -.9 * e; this.lid.x = g.world.wrap(b.x + this.r[0] * .30 * e); this.lid.z = g.world.wrap(b.z + this.r[1] * .30 * e); yield .016; } A.at('paper1', b.x, .9, b.z, { vol: .8 });
    p.batts = (p.batts || 0) + 2; p.water++; A.play('battery', { vol: .6 }); g.osd.next = 0; yield .5; A.play('bottle', { vol: .6 }); g.hint(txt('Zwei Batterien und Mandelwasser. Nett von ihnen.'), 5); g.sticker('party'); yield 1.2; this.st = 3; this.free();
  }
  eat() { const g = this.g; this.ate = true; g.audio.play('gulp', { vol: .7, rate: .8 }); g.hint(txt('Schmeckt nach nassem Teppich.'), 3.5); g.sanity(-6); g.glitch = Math.max(g.glitch, .25); }
  // Du gehst, die Party ist vorbei
  *end() {
    const g = this.g, A = g.audio; g.osdDate = null; yield .35; let n = 0; for (const b of [...this.bal].sort(() => Math.random() - .5)) { if (!b.E) continue; g.ents.drop(b.E); b.E = null; const E = g.ents.add(fetzen(b.c), g.ents.M.v, b.x, 0, b.z, n * 1.7, { far: 20 }); this.rest = [...(this.rest || []), E]; A.at('pop' + (n % 3), b.x, Math.min(2.4, b.y), b.z, { vol: 1.2, ref: 3, occ: false, rate: .85 + Math.random() * .35 }); if (n === 3) { this.lamps(0); this.mus?.stop(.05); this.mus = null; this.bm.uniforms.uMap.value = this.bn[2]; for (const q of this.G) g.ents.drop(q.E); this.G = []; g.flickerBurst(1.4, this.R.x, this.R.z, 9); } n++; yield n < 4 ? .22 : .045 + Math.random() * .07; }
    yield 1.4; A.at('sadhorn', this.cake.x, 1.4, this.cake.z, { vol: .6, ref: 2, rate: .7 });
  }
  reset() { if (this.st > 0 && this.st < 4) { this.D.locked = false; this.g.god = false; this.g.osdDate = null; } }
  dispose() { this.mus?.stop(.1); this.mus = null; this.reset(); }
}
