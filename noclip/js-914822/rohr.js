// Etwas wohnt in den Rohren (Level3). Man sieht nie mehr als eine Hand.
// Kratzen = weiterlaufen: Es läuft über dir im Rohr mit. Bleibst du stehen, kommt die Hand heraus. (Klopfen = ducken, das ist der Dampf, level3.js druck)
// Wer steht: nach einem Wimpernschlag kommt die Hand, eine halbe Sekunde später hat sie dich. Beim ersten Mal ist es nur eine Warnung. Es kommt nie gleichzeitig mit dem Dampf. Jeder Spieler hat sein eigenes Kratzen.
import * as THREE from '../lib/three.module.min.js';
import { Kit } from './kit.js';
import { rng } from './world.js';
import { DV } from './level3.js';
import { Klaue } from './klaue.js';
import { txt } from './text.js';
const clamp = (a, b, c) => Math.max(b, Math.min(c, a)), sm = (t) => t * t * (3 - 2 * t), PA = -.60; // PA: Querlage des dicken Rohrs im Rohrpaket (kit3.js X.a)
const SCHWARZ = [.002, .002, .002, .95], EISEN = [.075, .08, .08, .5];

export class Rohr {
  constructor(L) {
    this.L = L; this.g = L.g; const g = this.g, e = g.ents, w = L.w, T = this; this.n = 0; this.t = 5; this.ph = 0; this.still = 0; this.gt = 6;
    this.mat = e.mat({ vcol: true, rough: .6, spec: .7, aoK: 0 });
    // Arm aus dem Deckenrohr: dunkles Loch mit Flansch, der Arm wächst daraus hervor
    const k = new Kit(); k.cyl(.125, .125, .05, 0, .0, 0, EISEN, .5, 18); k.cyl(.105, .105, .004, 0, -.028, 0, SCHWARZ, .95, 18); for (let i = 0; i < 6; i++) k.cyl(.009, .009, .014, Math.cos(i * 1.047) * .113, -.03, Math.sin(i * 1.047) * .113, EISEN, .4, 6);
    const arm = this.arm = new THREE.Group(), loch = new THREE.Mesh(k.build(), e.M.v), H = this.hand = new Klaue(this.mat); loch.frustumCulled = false; arm.add(loch, H.m);
    this.ae = e.add(arm, null, 0, 0, 0, 0, { far: 14 }); this.ae.show = false; e.own.push(H);
    this.gitter(e, w);
  }
  // Lüftungsgitter an den Wänden. Nur Schmuck, bis Finger darin hängen. Eigener Zufall, damit alles andere bleibt, wo es ist
  gitter(e, w) {
    const L = this.L, r = rng(L.seed ^ 0x51ab7), G = this.G = [], k = new Kit(); for (const s of [-1, 1]) { k.box(.64, .035, .05, 0, s * .20, .02, EISEN, .5, .004); k.box(.035, .43, .05, s * .305, 0, .02, EISEN, .5, .004); } for (let i = 0; i < 5; i++) k.box(.58, .014, .016, 0, -.13 + i * .065, .036, EISEN, .45, .002);
    for (const l of r.shuffle(w.links)) { if (G.length >= 16) break; if (l.gate !== undefined || l.A.hall || l.B.hall || l.lk) continue; const s = [1, -1].find((s) => l.low !== s && l.ris !== s && l.cab !== s); if (!s) continue; const q = L.linkWall(l, r.range(-.9, .9), s); if (G.some((o) => w.dist(o.x, o.z, q.x, q.z) < 6) || L.gates.some((o) => o.lead.some((p, j) => j && L.segD(o.lead[j - 1], p, q) < .7))) continue; G.push({ ...q, y: 1.56 }); }
    const O = G.map((q) => ({ x: q.x, y: q.y, z: q.z, ry: q.ry })); L.many(k.build(), e.M.vi, O); const loch = new THREE.PlaneGeometry(.60, .40); loch.translate(0, 0, .009); L.many(loch, e.mat({ tint: [.0015, .0015, .0015], rough: 1, spec: 0, inst: true }), O);
    // Finger, die von innen um die Stäbe greifen: ein Satz, der von Gitter zu Gitter wandert
    const g = this.fg = new THREE.Group(), H = this.fh = [new Klaue(this.mat, false), new Klaue(this.mat, false)]; H.forEach((h, i) => { h.m.rotation.set(-Math.PI / 2, Math.PI, 0); h.m.position.set(i ? .135 : -.13, .058, -.3); if (i) h.m.scale.x = -1; g.add(h.m); }); this.fe = e.add(g, null, 0, 0, 0, 0, { far: 16 }); this.fe.show = false; this.fk = 0; this.fz = 0; e.own.push(...H);
  }
  // Stelle am dicken Deckenrohr, die (x,z) am nächsten liegt; vor = so weit voraus
  am(x, z, vx = 0, vz = 0) {
    const w = this.L.w; let b = null, bd = 1e9; for (const l of w.links) { const v = DV[l.wd], mx = l.x0 + w.d(l.x0, l.x1) / 2, mz = l.z0 + w.d(l.z0, l.z1) / 2, dx = w.d(mx, x + vx), dz = w.d(mz, z + vz), t = clamp(dx * v[0] + dz * v[1], -2.6, 2.6), d = Math.hypot(dx - v[0] * t, dz - v[1] * t); if (d < bd) { bd = d; b = { l, v, x: mx + v[0] * t, z: mz + v[1] * t }; } }
    const d = b.l.wd, h = Math.sin((d < 2 ? b.l.z0 : b.l.x0) * 12.9898 + this.L.seed % 97) * 43758.5453, ry = (d < 2 ? Math.PI / 2 : 0) + ((h - Math.floor(h)) < .5 ? 0 : Math.PI); return { x: w.wrap(b.x + Math.cos(ry) * PA), z: w.wrap(b.z - Math.sin(ry) * PA), y: (d < 2 ? 2.575 : 2.30) - .13, v: b.v, d: bd };
  }
  ruhig() { const L = this.L, g = this.g, p = g.player, w = L.w; return g.state === 'play' && !g.call && !g.playing && !p.hidden && !L.turn && !(L.dw?.ph) && w.own[w.id(...w.cellAt(p.x, p.z))] !== 20; }
  frei() { const L = this.L, g = this.g; return L.stage === 0 && L.wach && g.diff.monster && this.ruhig() && (L.dw?.t ?? 0) > 2.5; }
  // Aus, sofort (Tod, Dampf, Telefon)
  aus(t = .4) { this.tot = false; this.ph = 0; this.still = 0; this.s?.stop(t); this.s2?.stop(t); this.s = this.s2 = null; this.weg = true; this.t = Math.max(this.t, 4); }
  los() { // Es fängt an
    const g = this.g, p = g.player, a = Math.random() < .5 ? 1 : -1; this.ph = 1; this.n++; this.pt = 0; this.still = 0; this.weg = false; this.hk = 0; this.gewarnt = false; const q = this.am(p.x, p.z); this.sx = this.L.w.wrap(q.x + q.v[0] * 8 * a); this.sz = this.L.w.wrap(q.z + q.v[1] * 8 * a); this.s = g.audio.at('kratz', this.sx, 2.4, this.sz, { vol: .8, loop: true, ref: 3.2, occ: false, send: .9, rate: .92, max: 60 }); this.s2 = g.audio.at('kratz', this.sx, 2.4, this.sz, { vol: .5, loop: true, ref: 3.2, occ: false, send: .6, rate: .58, max: 60 }); /* tief darunter: etwas Schweres schleift mit */ g.audio.at('kratz_ab', this.sx, 2.4, this.sz, { vol: 1.3, ref: 4, occ: false, send: 1, rate: .7 }); g.audio.at('growl2', this.sx, 2.4, this.sz, { vol: .9, ref: 4, occ: false, send: 1, rate: .8 })?.stop(2.4);
    if (this.n < 4) g.hint(txt('Kratzen im Rohr! Nicht stehen bleiben.'), 3.2); this.px = p.x; this.pz = p.z; this.vm = 1.5; this.dauer = 4.2 + Math.random() * 2.2;
  }
  update(dt) {
    const g = this.g, L = this.L, w = L.w, p = g.player, A = g.audio, hart = g.diff.perma; this.finger(dt);
    if (this.tot) return; if (this.ph === 0) { this.armUpd(dt, 0); if (this.frei() && (this.t -= dt) <= 0) this.los(); return; }
    if (g.state === 'dead') return; if (L.stage !== 0 || L.dw?.ph || p.hidden || g.call || !g.diff.monster || w.own[w.id(...w.cellAt(p.x, p.z))] === 20) { this.aus(); return; }
    if (L.dw) L.dw.t = Math.max(L.dw.t, 3); // der Dampf wartet so lange (zu mehreren zählt der Gastgeber, dann bricht das Kratzen ab)
    if (g.state !== 'play') { this.px = p.x; this.pz = p.z; return; } this.pt += dt;
    // Tempo aus dem echten Weg: Gegen eine Wand laufen zählt nicht
    const v = Math.min(8, w.dist(this.px, this.pz, p.x, p.z) / Math.max(dt, .001)); this.px = p.x; this.pz = p.z; this.vm += (v - this.vm) * Math.min(1, dt * 5); const steht = this.vm < .5, an = this.pt > 1.3, RA = hart ? .28 : .42; // RA: so lange darf man stehen, dann kommt die Hand
    if (an && this.ph < 3) this.still = clamp(this.still + dt * (steht ? 1 : -2.4), 0, 9); const max = RA + .5, u = this.still / max;
    // Das Geräusch läuft im Rohr hinterher und holt auf, wenn man steht
    const f = this.am(p.x, p.z), lag = this.ph === 3 ? 14 : an ? 1.9 * (1 - clamp(u * 1.6, 0, 1)) : 1.9; let dx = w.d(this.sx, f.x), dz = w.d(this.sz, f.z), d = Math.hypot(dx, dz) || 1e-4; if (this.ph < 3 && d > lag) { const s = Math.min(d - lag, dt * (an ? Math.max(5.2, v + 1.2) : 4.6)) / d; this.sx = w.wrap(this.sx + dx * s); this.sz = w.wrap(this.sz + dz * s); } else if (this.ph === 3) { this.sx = w.wrap(this.sx + this.ab[0] * dt * 6); this.sz = w.wrap(this.sz + this.ab[1] * dt * 6); }
    this.s?.set({ x: this.sx, y: 2.4, z: this.sz, vol: this.ph === 3 ? .8 * clamp(1 - (this.pt - this.t3) / 1.8, 0, 1) : .85 + .7 * clamp(this.pt / 1.3, 0, 1) + u * .5, rate: .92 + clamp(v / 9, 0, .3) + u * .25 });
    if (this.ph < 3) { if ((this.kt = (this.kt || 0) - dt) < 0) { this.kt = .28 + Math.random() * .4; p.shake = Math.max(p.shake, .26 + u * .5); g.flickerBurst(.3, this.sx, this.sz, 8); if (Math.random() < .5) A.at('kratz_ab', this.sx, 2.4, this.sz, { vol: .7 + Math.random() * .5, ref: 3, occ: false, send: .8, rate: .75 + Math.random() * .5 }); if (Math.random() < .35) g.glitch = Math.max(g.glitch, .18); } g.near = Math.max(g.near || 0, .5 + u * .5); } this.s2?.set({ x: this.sx, y: 2.4, z: this.sz, vol: this.ph === 3 ? .5 * clamp(1 - (this.pt - this.t3) / 1.8, 0, 1) : .55 + .5 * u });
    // Hand: vom Loch bis zu dir eine halbe Sekunde (sein Wunsch)
    const raus = this.ph < 3 && this.still > RA; if (raus && !this.gewarnt) { this.gewarnt = true; A.at('kratz_ab', f.x, 2.3, f.z, { vol: 1.1, ref: 2.4, occ: false, send: .6 }); g.hint(txt('LAUF WEITER!'), 1.6); p.shake = Math.max(p.shake, .7); g.sanity(-5); this.setz(); } else if (!raus && this.gewarnt && this.still < .2) this.gewarnt = false;
    this.armUpd(dt, raus ? clamp((this.still - RA) / (max - RA), .12, 1) : 0);
    if (this.still >= max) { if (this.n < 2 || g.god) { this.still = 0; A.play(A.pick('sting', 4) || 'sting0', { vol: .5 }); g.flashW = Math.max(g.flashW, .12 * g.set.flash); g.glitch = Math.max(g.glitch, .4); p.shake = 1.3; g.sanity(-14); this.gehen(); g.hint(txt('Das war knapp. Kratzt es, lauf weiter.'), 4); } else { this.s?.stop(.3); this.s2?.stop(.3); this.s = this.s2 = null; this.ph = 0; g.kill('rohr'); return; } }
    if (this.ph < 3 && this.pt > this.dauer && u < .3) this.gehen();
    if (this.ph === 3 && this.pt - this.t3 > 2) { this.aus(.2); this.t = (hart ? 4 : 5) + Math.random() * (hart ? 3 : 4); if (this.n === 1) g.hint(txt('Es ist weitergezogen. Kratzen: laufen. Klopfen: ducken.'), 5); }
  }
  gehen() { const p = this.g.player, f = this.am(p.x, p.z), s = -Math.sin(p.yaw) * f.v[0] - Math.cos(p.yaw) * f.v[1] > 0 ? 1 : -1; this.ph = 3; this.t3 = this.pt; this.ab = [f.v[0] * s, f.v[1] * s]; }
  // Loch im Rohr, ein Stück vor dem Gesicht
  setz() { const p = this.g.player, q = this.am(p.x, p.z, -Math.sin(p.yaw) * .95, -Math.cos(p.yaw) * .95), e = this.ae; e.x = q.x; e.z = q.z; e.mesh.position.set(q.x, q.y, q.z); e.mesh.rotation.y = p.yaw; this.hk = 0; }
  armUpd(dt, z) {
    const e = this.ae; if (z > 0) this.gz = z; this.hk = (this.hk || 0) + ((z > 0 ? 1 : 0) - (this.hk || 0)) * Math.min(1, dt * (z > 0 ? 13 : 9)); if (this.hk < .02 && !(z > 0)) { e.show = false; return; } e.show = true; const g = this.g, p = g.player, w = this.L.w, t = g.t, k = this.hk, n = this.gz || 0, dx = w.d(e.x, p.x), dz = w.d(e.z, p.z), a = Math.atan2(dx, dz); e.mesh.rotation.y = a;
    // Erst rutscht der Arm gerade aus dem Loch, dann sucht die Hand das Gesicht
    const H = this.hand, zu = sm(n), D = Math.hypot(dx, dz), ey = p.floorY + p.eye - e.mesh.position.y, wo = clamp(D - .30, .1, .85) * (.25 + .75 * zu), hy = -.92 + (clamp(ey + .16, -.95, -.2) + .92) * zu; H.hoch = (1 - k) * 1.36; H.greif(hy + Math.sin(t * 2.3) * .015, wo * k + Math.sin(t * 1.7) * .02, (.15 + .75 * zu) * k, Math.sin(t * 1.3) * .05 * k); H.R[2].z = Math.sin(t * 1.9) * .12; H.grip(this.griff ?? .55 - .60 * zu, t, 1); H.biege();
  }
  // Harmlos: Finger an einem Gitter weiter vorn. Kommt man näher, sind sie weg
  finger(dt) {
    const g = this.g, L = this.L, w = L.w, p = g.player, e = this.fe, q = this.fq; if (this.fk > .01 || this.fz) { this.fk += (this.fz - this.fk) * Math.min(1, dt * (this.fz ? 3 : 12)); e.show = this.fk > .03; this.fpose(g.t); if (this.fz && q) { this.fl -= dt; const d = w.dist(q.x, q.z, p.x, p.z); if (d < 1.8 || this.fl < 0 || d > 13) { this.fz = 0; g.audio.at('kratz_ab', q.x, q.y, q.z, { vol: d < 2.2 ? .9 : .4, ref: 1.8, send: .6, rate: 1.1 }); if (d < 2.2) { p.shake = Math.max(p.shake, .4); g.sanity(-2); } } } return; } e.show = false;
    if (!L.wach || L.stage !== 0 || g.state !== 'play' || !g.diff.monster || (this.gt -= dt) > 0) return; this.gt = .6; const S = this.G.filter((q) => { const dx = w.d(p.x, q.x), dz = w.d(p.z, q.z), d = Math.hypot(dx, dz); return d > 3.6 && d < 8 && dx * q.nx + dz * q.nz < -.2 && (-Math.sin(p.yaw) * dx - Math.cos(p.yaw) * dz) / d > .55 && g.field.clear2D(p.x, p.z, w.d(p.x, q.x + q.nx * .25), w.d(p.z, q.z + q.nz * .25), .02); }); if (!S.length) return;
    this.zeig(S[Math.floor(Math.random() * S.length)]); this.gt = 25 + Math.random() * 30;
  }
  fpose(t) { this.fh.forEach((h, i) => { h.m.position.z = -.34 + .305 * this.fk; h.grip(.10 + .62 * this.fk + Math.sin(t * 1.3 + i * 2) * .06, t + i * 5, .4, .5); h.biege(); }); }
  zeig(q) { const e = this.fe; this.fq = q; e.x = q.x + q.nx * .03; e.z = q.z + q.nz * .03; e.mesh.position.set(e.x, q.y, e.z); e.mesh.rotation.y = q.ry; this.fz = 1; this.fl = 9; this.g.audio.at('kratz', q.x, q.y, q.z, { vol: .5, ref: 1.8, rate: 1.1, send: .6 })?.stop(1.6); }
  // Tod: Sie packt den Kopf von oben, der Blick reißt zum Loch hoch, dann Schwarz
  *tod() {
    const g = this.g, A = g.audio, p = g.player, w = this.L.w, e = this.ae, T = this; this.tot = true; if (!e.show) this.setz(); e.show = true; this.hk = 1; A.play('kratz_ab', { vol: 1.1 }); A.play('sting0', { vol: .7 }); A.play(A.pick('scream', 3), { vol: .5, rate: .7 }); p.shake = 2; g.glitch = .5; const y0 = p.yaw, dx = w.d(p.x, e.x), dz = w.d(p.z, e.z), ty = Math.atan2(-dx, -dz); let d = ty - y0; d -= Math.PI * 2 * Math.round(d / (Math.PI * 2)); let t = 0;
    g.camOv = (c, dt) => { t += dt; T.griff = -.1 + 1.2 * clamp((t - .35) / .25, 0, 1); T.armUpd(dt, 1); const u = sm(clamp(t / .22, 0, 1)), z = sm(clamp((t - .55) / .75, 0, 1)), x0 = c.position.x, y = c.position.y, z0 = c.position.z; c.rotation.set((.62 + .75 * z) * u + (Math.random() - .5) * .05, y0 + d * u, Math.sin(t * 21) * .08 * (1 - z), 'YXZ'); c.position.set(x0 + dx * .9 * z, y + (2.05 - y) * z, z0 + dz * .9 * z); g.fade = 1 - clamp((t - .74) / .28, 0, 1); };
    yield .5; A.play(A.pick('crack', 6), { vol: 1.2 }); yield .45; A.play(A.pick('crack', 6), { vol: 1.2, rate: .8 }); g.glitch = 1; yield .55; e.show = false; this.hk = 0; this.griff = undefined; this.tot = false;
  }
}
