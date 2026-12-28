// Letzter Run in Ebene 0: Wegweiser unter der Decke und alles, was am Vorraum nur zu mehreren gilt.
// Tür, Alarm und Ablauf stehen in jeder Bewegungsnachricht (Lauf-Nummer und Bits). So hat nach einem Funkloch jeder sofort wieder denselben Stand
import * as THREE from '../lib/three.module.min.js';
import { Kit, lin } from './kit.js';
import { txt } from './text.js';
const DRIN = 1, HAELT = 2, ALARM = 4, ZU = 8, KLOPFT = 16, BRUCH = 32, RAUS = 64, VOLL = 128, SCHILDER = 14;
const GRUEN = [[.46, 1, .56], [.40, 1, .42]];
export class Vorraum {
  constructor(L) { this.L = L; this.g = L.g; this.n = 0; this.leer(); this.wegK = 0; }
  leer() { this.alarm = this.zu = this.bruch = this.raus = false; this.tode = 0; this.warteT = 0; this.erst = 0; this.stemm = 0; this.stemmBis = 0; this.haltBis = 0; this.klT = 0; this.sagT = 0; this.fallT = 0; this.frist = 0; this.kn = false; this.gruss = false; }
  // Neue Lauf-Nummer. voll = alle waren draußen, es geht ganz von vorn los. Sonst zählen die Tode weiter
  neu(n, voll) { const { tode, raus } = this; this.n = n; this.voll = voll; this.leer(); if (!voll) { this.tode = tode; this.raus = raus; if (raus) this.n0 = n; } this.sirene?.stop?.(.3); this.sirene = null; }

  // ---------- Aufbau ----------
  build() {
    const g = this.g, e = g.ents, L = this.L, D = L.vdoor, A = L.lift, w = L.w, T = this;
    // Wegweiser: ein fester Vorrat, der nur umgehängt wird (object pooling)
    const bild = (a) => { const t = e.canvas(384, 160, (c) => { c.fillStyle = '#0b6a35'; c.fillRect(0, 0, 384, 160); c.strokeStyle = '#d9ffe6'; c.lineWidth = 6; c.strokeRect(9, 9, 366, 142); c.fillStyle = '#f2fff6'; c.save(); c.translate(192, 80); c.rotate(a); c.beginPath(); c.moveTo(-104, -17); c.lineTo(28, -17); c.lineTo(28, -56); c.lineTo(108, 0); c.lineTo(28, 56); c.lineTo(28, 17); c.lineTo(-104, 17); c.closePath(); if (a) c.scale(.6, .6); c.fill(); c.restore(); }); return e.mat({ map: t, emap: t, emis: 2.1, rough: .3, aoK: 0 }); };
    this.mt = { '-1': bild(Math.PI), 0: bild(-Math.PI / 2), 1: bild(0) }; const k = new Kit(); k.box(.66, .30, .05, 0, 0, 0, lin('#cfd2cc'), .35, .006); for (const s of [-1, 1]) k.cyl(.006, .006, .44, s * .25, .36, 0, lin('#9a9da0'), .3, 8); const kasten = k.build(), pl = new THREE.PlaneGeometry(.624, .26);
    this.sch = Array.from({ length: SCHILDER }, () => { const o = { a: e.add(kasten, e.M.v, 0, 2.2, 0, 0, { far: 34 }), b: e.add(pl, this.mt[0], 0, 2.2, 0, 0, { far: 34 }) }; o.a.show = o.b.show = false; return o; });
    // Alarmknopf links neben dem Aufzug, rotes Drehlicht draußen über der Tür
    { const sx = Math.cos(A.ry), sz = -Math.sin(A.ry), x = w.wrap(A.x + A.nx * .1 - sx * .95), z = w.wrap(A.z + A.nz * .1 - sz * .95), q = new Kit(); q.box(.17, .17, .06, 0, 0, .03, lin('#e0b416'), .4, .008); q.cyl(.066, .066, .02, 0, 0, .066, lin('#1a1a1a'), .5, 24, Math.PI / 2); q.cyl(.050, .054, .04, 0, 0, .09, lin('#c4150f'), .3, 24, Math.PI / 2); this.kp = { x, z }; this.kE = e.add(q.build(), e.M.v, x, 1.32, z, A.ry); this.kS = { x: A.x + A.nx * .14 - sx * .95, z: A.z + A.nz * .14 - sz * .95 };
      const t = e.canvas(256, 80, (c) => { c.fillStyle = '#a8140e'; c.fillRect(0, 0, 256, 80); c.fillStyle = '#fff3ea'; c.font = '900 54px "Arial Narrow",Arial,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt('ALARM'), 128, 43); }); this.kT = e.add(new THREE.PlaneGeometry(.26, .081), e.mat({ map: t, emap: t, emis: .8, rough: .4, aoK: 0 }), x + A.nx * .006, 1.50, z + A.nz * .006, A.ry, { far: 20 });
      this.kL = e.light(x + A.nx * .3, 1.4, z + A.nz * .3, 1.8, [.5, .03, .02]); this.kL.k = 0; e.act({ x: x + A.nx * .08, y: 1.34, z: z + A.nz * .08, r: .34, reach: 1.9, label: txt('Alarm auslösen'), on: () => T.zwei && L.stage === 4 && !T.alarm, use: () => T.ausloesen(true) }); }
    { const q = new Kit(); q.cyl(.075, .08, .04, 0, 0, 0, lin('#222426'), .4, 20); this.bA = { x: D.x + A.nx * .24, z: D.z + A.nz * .24 }; e.add(q.build(), e.M.v, this.bA.x, 2.62, this.bA.z); this.bM = e.mat({ tint: [.5, .02, .015], emis: 0, emisCol: [1, .05, .03], rough: .25, spec: 1, aoK: 0 }); e.add(new THREE.CylinderGeometry(.05, .062, .11, 18), this.bM, this.bA.x, 2.545, this.bA.z); this.bL = e.light(this.bA.x + A.nx * .4, 2.3, this.bA.z + A.nz * .4, 8.5, [2.6, .10, .06]); this.bL.k = 0; }
    // Die schwere Tür: zu mehreren wird sie gehalten statt auf- und zugemacht
    const alt = D.act.use, lab = Object.getOwnPropertyDescriptor(D.act, 'label').get; Object.defineProperty(D.act, 'label', { configurable: true, enumerable: true, get: () => (!T.gilt ? lab() : T.drinnen() ? txt('halten: Tür aufhalten') : D.open ? txt('Lauf rein!') : txt('halten: Hämmern')) }); D.act.use = () => { if (!T.gilt) alt(); };
    const K = L.kp, auf = K.act.use; K.act.use = () => { if (T.codeOk()) auf(); else { g.audio.at('denied', K.x, K.y, K.z, { vol: .7 }); g.hint(txt('Der Code geht erst, wenn alle drin sind und die Tür zu ist.'), 4); } };
  }

  // ---------- Wer ist wo ----------
  get zwei() { return this.g.mp.an && this.g.mp.da0.length > 0; }
  // Hier gelten die Regeln für mehrere
  get gilt() { return this.L.stage === 4 && this.zwei && this.g.diff.monster; }
  drinnen(m = .1) { return !['dead', 'cut', 'load'].includes(this.g.state) && !this.g.mp.st && (this.L.inVest(m) || this.L.inLift(0)); }
  bit(f, b) { return !!(f.vr && f.vr[0] === this.n && f.vr[1] & b); }
  // Wer noch kommen muss: alle, die leben oder gleich wieder aufwachen
  fehlen() { return this.warteT > 120 ? [] : this.g.mp.da0.filter((f) => !this.bit(f, RAUS) && !(f.s === 0 && this.bit(f, DRIN))); }
  namen(F) { return F.map((f) => this.g.mp.name(f.id)).join(', '); }
  get E() { return this.g.input.touch ? txt('NIMM') : 'E'; }
  codeOk() { return !this.zwei || this.zu || (!this.g.diff.monster && !this.fehlen().length); }
  // Das Wesen bleibt knapp dahinter, solange schon jemand im Vorraum wartet, und lässt einem kurz Zeit an der verschlossenen Tür
  fair() { if (!this.gilt || !this.g.mp.da0.some((f) => this.bit(f, DRIN))) return 0; return this.kn && this.stemm < 6 ? 2 : 1; }
  stand() { const T = this, t = this.g.t; return this.L.stage < 4 ? undefined : [this.n, (this.drinnen() ? DRIN : 0) | (t < this.haltBis || t < this.stemmBis ? HAELT : 0) | (T.alarm ? ALARM : 0) | (T.zu ? ZU : 0) | (T.kn ? KLOPFT : 0) | (T.bruch ? BRUCH : 0) | (T.raus ? RAUS : 0) | (T.voll ? VOLL : 0)]; }

  // ---------- jeden Frame ----------
  update(dt) {
    const g = this.g, L = this.L, mp = g.mp, on = L.stage === 4; this.farbe(dt, on); this.kE.show = this.kT.show = mp.an; this.kL.k = mp.an && on && !this.alarm ? .55 + .45 * Math.sin(g.t * 4) : 0; this.licht(dt, on);
    if (this.fort) { this.fort = false; if (g.hunter.state === 'script') g.hunter.reset(); } if (!on) { this.kn = false; return; } if (!this.zwei) return;
    const F = mp.da0; for (const f of F) { if (!f.vr) continue; if (f.vr[0] > this.n) this.neu(f.vr[0], !!(f.vr[1] & VOLL)); if (this.bit(f, ALARM) && !this.alarm) this.ausloesen(false, f); }
    const ich = this.drinnen(), W = this.fehlen(), offenFuer = W.length > 0 || (!ich && !mp.st && !this.raus), D = L.vdoor, w = L.w, p = g.player, t = g.t, h = g.hunter, live = g.state === 'play' && !g.kp, nah = w.dist(p.x, p.z, D.x, D.z), taste = live && (g.input.down('KeyE') || g.input.down('M0')), jemand = ich || F.some((f) => this.bit(f, DRIN));
    if (jemand && W.length) this.warteT += dt; if (!g.diff.monster) { if (ich && !W.length && !this.zu) { this.zu = true; this.sagCode(); } if (ich && W.length) this.begruessen(W); return; }
    if (F.some((f) => this.bit(f, ZU)) && !this.zu) this.schliessen(); if (F.some((f) => this.bit(f, BRUCH)) && this.zu && !this.bruch) this.brechen();
    if (!this.zu) {
      if (jemand) this.erst += dt; if (ich && W.length) { this.begruessen(W); if (taste && nah < 2.4) { this.haltBis = t + .25; if (t > this.sagT) { this.sagT = t + 6; g.hint(txt('Du hältst die Tür auf. Es fehlt noch: {0}', this.namen(W)), 4); } } }
      this.hammer(dt, ich, taste, nah); const hal = t < this.haltBis || t < this.stemmBis || F.some((f) => this.bit(f, HAELT)), eng = offenFuer ? 1.05 : .7, quer = nah < eng && !g.mp.st || F.some((f) => f.s === 0 && w.dist(f.x, f.z, D.x, D.z) < eng);
      if (!offenFuer && nah < eng && D.open && t > this.sagT) { this.sagT = t + 3; g.hint(txt('Geh aus der Tür, sonst geht sie nicht zu!'), 3); }
      const offen = !jemand || quer || (offenFuer && (hal || this.erst < 3.5));
      if (offen) { if (!D.open) g.ents.openDoor(D, { x: D.x + L.lift.nx * 2, z: D.z + L.lift.nz * 2 }, false); } else if (D.open && t > this.fallT) { this.fallT = t + .8; g.ents.closeDoor(D, offenFuer ? 'feder' : 'player'); if (offenFuer) { D.v = 1.7; if (ich && t > this.sagT) { this.sagT = t + 5; g.hint(txt('Die Tür fällt zu! {0} halten hält sie auf.', this.E), 4); } } }
      if (ich && !W.length && !D.open && !D.closing) this.schliessen();
      if (ich && h.active) { if (W.length) { if (h.state !== 'script') this.abdrehen(W); } else if (h.state !== 'script') this.zurueck(); }
    } else { this.kn = false; if (this.bruch) { if (!D.open) g.ents.openDoor(D, h.active ? h : D, true); } else if (!L.kp.ok) { this.frist -= dt; if (this.frist < 10 && !this.eng) { this.eng = true; g.audio.at('creak', D.x, 1.4, D.z, { vol: 1.3, ref: 4 }); g.hint(txt('Die Tür hält nicht mehr lange!'), 4); } if (this.frist <= 0) this.brechen(); } }
    for (const f of F) if (this.bit(f, KLOPFT) && ich && !this.zu) this.klopfen(dt, f);
  }
  begruessen(W) { if (this.gruss) return; this.gruss = true; this.sagT = this.g.t + 5; this.g.hint(this.alarm ? txt('Es fehlt noch: {0}. Geh zur Tür: {1} halten hält sie auf.', this.namen(W), this.E) : txt('Es fehlt noch: {0}. Drück den roten Alarmknopf neben dem Aufzug!', this.namen(W)), 6); }

  // ---------- Tür ----------
  // Draußen vor der geschlossenen Tür: hämmern. Macht keiner auf, gibt sie nach ein paar Sekunden nach
  hammer(dt, ich, taste, nah) {
    const g = this.g, D = this.L.vdoor; this.kn = !ich && taste && nah < 1.9 && !D.open && g.state === 'play'; if (!this.kn) { this.stemm = Math.max(0, this.stemm - dt * .5); return; }
    if (!this.stemm) g.hint(txt('Weiter hämmern! Drinnen kann man dir aufmachen.'), 4); this.stemm += dt; if ((this.klT -= dt) <= 0) this.schlag(.55); if (this.stemm > 4) { this.stemm = 0; this.stemmBis = g.t + 2.6; }
  }
  schlag(t) { const g = this.g, D = this.L.vdoor; this.klT = t * (.8 + Math.random() * .4); D.bang = .3; g.audio.at('heavy', D.x, 1.2, D.z, { vol: 1.1, ref: 3.5, rate: 1.25 + Math.random() * .2 }); }
  klopfen(dt, f) { const g = this.g; if ((this.klT -= dt) <= 0) this.schlag(.55); if (g.t > this.sagT && g.t > this.haltBis) { this.sagT = g.t + 5; g.hint(txt('{0} hämmert an die Tür! {1} halten macht auf.', g.mp.name(f.id), this.E), 4); } }
  // Alle drin: Die Tür ist zu, das Wesen hämmert, die Zeit läuft
  schliessen() {
    const g = this.g, D = this.L.vdoor; if (this.zu) return; this.zu = true; this.eng = false; this.frist = g.diff.wind * 40 + 8 * Math.min(4, g.mercy || 0); if (D.open) g.ents.closeDoor(D, 'player'); this.sirene?.stop?.(.4); this.sirene = null; if (!this.drinnen()) return; this.sagCode(); if (g.state === 'play') this.pochen();
  }
  sagCode() { this.g.hint(txt('Alle drin! Schnell, der Code am Aufzug: {0}', this.L.code.join(' ')), 9); }
  aussen(d) { const D = this.L.vdoor, A = this.L.lift, w = this.L.w; return { x: w.wrap(D.x + A.nx * d), z: w.wrap(D.z + A.nz * d) }; }
  pochen() {
    const g = this.g, h = g.hunter, A = this.L.lift, D = this.L.vdoor, T = this, w = this.L.w; if (!h.active) { const q = this.aussen(1.5); h.spawn(q.x, q.z, 'script'); } h.set('script'); h.trail = null; h.path = null; g.onChase(true); let n = .3;
    h.script = (dt, o) => { const q = T.aussen(.95), dx = w.d(h.x, q.x), dz = w.d(h.z, q.z), d = Math.hypot(dx, dz), m = Math.min(d, 5 * dt); if (d > .01) { h.x = w.wrap(h.x + dx / d * m); h.z = w.wrap(h.z + dz / d * m); } h.sp = 0; h.yaw = Math.atan2(-A.nx, -A.nz); o.mouth = 1; o.lean = .35; o.twitch = 2; if ((n -= dt) > 0) return; n = .45 + Math.max(0, T.frist / 40) * .9 * (.6 + Math.random() * .8); D.bang = .4; g.audio.at('heavy', D.x, 1.3, D.z, { vol: 1.5, ref: 4, rate: .85 + Math.random() * .2 }); if (Math.random() < .22) g.audio.at(g.audio.pick('scream', 3), h.x, 1.6, h.z, { vol: .9, ref: 3.5 }); g.player.shake = Math.max(g.player.shake, .5 * Math.max(0, 1 - h.dist() / 7)); };
  }
  brechen() {
    const g = this.g, h = g.hunter, D = this.L.vdoor, p = g.player; if (this.bruch) return; this.bruch = true; g.ents.openDoor(D, this.aussen(1.5), true); p.shake = Math.max(p.shake, .9); if (!this.drinnen() || g.state !== 'play') { if (h.active && h.state === 'script') h.reset(); return; }
    if (!h.active) this.pochen(); h.script = null; h.trail = [[h.x, h.z], [p.x, p.z]]; h.tp = 0; h.path = null; h.gift = 1; h.set('chase'); g.audio.at('scream1', h.x, 1.7, h.z, { vol: 1.5, ref: 5 }); }
  // Alle sind drin, die Tür fällt: Es prallt zurück
  zurueck() { const g = this.g, h = g.hunter, w = this.L.w, A = this.L.lift; g.audio.at('scream1', h.x, 1.8, h.z, { vol: 1.2, ref: 4 }); h.set('script'); h.trail = null; h.path = null; h.script = (dt, o) => { const q = this.aussen(1.5), dx = w.d(h.x, q.x), dz = w.d(h.z, q.z), d = Math.hypot(dx, dz), m = Math.min(d, 6 * dt); if (d > .01) { h.x = w.wrap(h.x + dx / d * m); h.z = w.wrap(h.z + dz / d * m); } h.sp = 0; h.yaw = Math.atan2(-A.nx, -A.nz); o.mouth = 1; o.lean = -.1; }; }
  // Ich bin in Sicherheit, andere nicht: Es dreht um und jagt den Letzten
  abdrehen(W) {
    const g = this.g, h = g.hunter, T = this, f = W[0]; let t = 0; h.set('script'); h.trail = null; h.goto(f.x, f.z); g.audio.at('scream2', h.x, 1.8, h.z, { vol: 1.1, ref: 4 });
    h.script = (dt, o) => { t += dt; o.mouth = t < .6 ? 1 : .4; if (t < .6) { h.sp = 0; o.look = g.player; return; } o.run = true; if (h.steer(dt, 5, .6) || t > 6 || t > 1.5 && (h.dist() > 15 || !T.L.dir.seen(h.x, h.z))) T.fort = true; };
  }

  // ---------- Alarm ----------
  ausloesen(selbst, f) {
    const g = this.g, L = this.L, K = this.kp, ich = this.drinnen(); this.alarm = true; g.audio.at('breaker', K.x, 1.3, K.z, { vol: .9 }); if (ich || selbst) { if (selbst) g.hint(txt('Alarm an. Jetzt zur Tür: {0} halten, bis alle drin sind.', this.E), 6); this.sagT = g.t + 5; } else if (g.state === 'play') { g.hint(txt('{0} hat den Alarm ausgelöst. Lauf der Sirene nach!', g.mp.name(f.id)), 6); if (L.route) L.guide(true); }
  }
  licht(dt, on) {
    const g = this.g, D = this.L.vdoor, an = on && this.alarm && !this.zu, a = an ? Math.pow(.5 + .5 * Math.sin(g.t * 7), 2) : 0; this.bL.k = an ? .15 + .85 * a : 0; this.bM.uniforms.uMat.value.z = an ? 2 + 9 * a : 0; this.L.hell = an ? 1.4 : 1;
    if (an && g.state !== 'dead' && g.audio.buf.alarm) { if (!this.sirene?.live) this.sirene = g.audio.at('alarm', D.x, 2.4, D.z, { vol: 0, loop: true, ref: 12, max: 400, occ: false, send: .5 }); this.sirene?.set({ vol: this.drinnen() ? .16 : .8 }); } else if (this.sirene) { this.sirene.stop?.(.4); this.sirene = null; }
  }

  // ---------- Weg ----------
  // Im letzten Run brennt nur noch das Notlicht am Weg, und das ist grün. Im Vorraum ist es wieder normal
  farbe(dt, on) {
    const U = this.g.gfx.U, H = this.L.theme, z = on && !this.L.inVest(-.4) && !this.L.inLift(0) ? 1 : 0; if (this.wegK === z) return; this.wegK += Math.sign(z - this.wegK) * Math.min(Math.abs(z - this.wegK), dt * 1.6); const k = this.wegK; [['uLightTint', H.light, GRUEN[0]], ['uBounceTint', H.bounce, GRUEN[1]]].forEach(([n, a, b]) => U[n].value.set(...a.map((v, i) => v + (b[i] - v) * k)));
  }
  // Schilder an jede Abzweigung hängen, auf langen Geraden dazwischen eins. P = Weg ab hier
  schilder(P) {
    const w = this.L.w, d = (a, b) => { const x = w.d(a[0], b[0]), z = w.d(a[1], b[1]), l = Math.hypot(x, z) || 1; return [x / l, z / l]; }; let n = 0, last = -5;
    for (let k = 2; k < P.length - 4 && n < SCHILDER; k++) { const a = d(P[k - 2], P[k]), b = d(P[k], P[k + 2]), q = a[0] * b[0] + a[1] * b[1], r = -a[1] * b[0] + a[0] * b[1], nx = d(P[k - 1], P[k + 1]), q2 = nx[0] * a[0] + nx[1] * a[1], ecke = q < .6; if (!(ecke && k - last >= 3) && k - last < 7) continue; if (!ecke && q2 < .9) continue; last = k; const o = this.sch[n++], ry = Math.atan2(-a[0], -a[1]), s = ecke ? (r > 0 ? 1 : -1) : 0; for (const e of [o.a, o.b]) { const v = e === o.b ? .027 : 0; e.x = w.wrap(P[k][0] - a[0] * v); e.z = w.wrap(P[k][1] - a[1] * v); e.mesh.rotation.y = ry; e.show = true; } o.b.mesh.material = this.mt[s]; o.s = s; }
    for (; n < SCHILDER; n++) { const o = this.sch[n]; o.a.show = o.b.show = false; }
  }

  // ---------- Tod ----------
  // Zu mehreren: beim ersten Mal wacht man nah am Vorraum auf, beim zweiten schaut man zu, bis die anderen im nächsten Level sind
  tod() { this.n0 = this.n; this.kn = false; if (!this.zwei) return ''; this.tode++; if (this.tode < 2) return 'nah'; this.raus = true; return 'raus'; }
  nochWer() { return this.L.stage > 4 || (this.n === this.n0 && this.g.mp.da0.some((f) => !this.bit(f, RAUS))); }
  neustart() { if (this.n <= this.n0) this.neu(this.n0 + 1, true); }
  // Wer nah am Vorraum aufwacht und dort lebt keiner mehr: Die Tür steht wieder offen, alles gilt neu
  erwacht() { if (this.zu && !this.g.mp.da0.some((f) => f.s === 0 && this.bit(f, DRIN))) this.neu(this.n + 1, false); }
}
