// Vorspiel: Rundflug mit Ronny, das Tung-Tung, der Wurf von der Klippe, der Absturz
import * as THREE from '../lib/three.module.min.js';
import { Szene, V, kurve } from './szene.js';
import { NABE } from './flug.js';
import { Kit } from './kit.js';
import { bauGeo } from './bau.js';
import { clamp, mix, ss, damp, TAU, RNG } from './util.js';
const B = V(150, 45, -118), RI = V(.913, 0, -.407), YAW = Math.atan2(-.913, .407);
const FALL = [[150, 45, -118], [131, 49, -92], [106, 51, -58], [84, 47, -20], [66, 41, 18], [49, 33, 52], [31, 21, 82], [17, 8.5, 103], [9, 2.4, 115]];
export class Intro extends Szene {
  vor() {
    const g = this.g, w = g.w, F = this.F = g.flug, S = g.sahur, T = g.tung; F.neu(); F.zeig(1); F.drin(0); w.heli.visible = false; w.rotorG.visible = false; w.setTime('sunset'); this.d = 520; this.tempo = 30; this.ph = 'flug'; this.k = 0; this.kv = 0; this.dreh = 0; this.ym = YAW; this.bl = [-.9, -.02]; this.bz = [-.9, -.02]; this.bk = 3; this.hp = V(); this.ruck = .5;
    // Platz an der Kante mit freier Sicht: wenig Pflanzen, dahinter der Leuchtturm
    { let b = null, bs = 1e9; for (let a = -1.1; a <= 1.1; a += .04) for (let r = 7; r < 24; r += .5) { const dx = RI.x * Math.cos(a) - RI.z * Math.sin(a), dz = RI.z * Math.cos(a) + RI.x * Math.sin(a), x = 98 + dx * r, z = -94 + dz * r, h = w.ter.h(x, z); if (h < 18.5 || w.ter.h(x + RI.x * 2.2, z + RI.z * 2.2) > h - 2.2) continue; let s = Math.abs(a) * 1.5 + (21 - h) * .8; for (const p of w.pl.L) { const u = p.x - x, v = p.z - z, d = Math.hypot(u, v); if (d > 9) continue; const vor = u * RI.x + v * RI.z, q = Math.abs(-u * RI.z + v * RI.x); if (p.ty === 8) s += d < 1.6 ? 6 : 0; else if (d < 3.4) s += 4; else if (vor > -1 && q < 3.4) s += 3; else if (vor < 0 && q < 3) s += .5; } if (s < bs) { bs = s; b = [x, z, h]; } } this.K = b ? V(b[0], b[2], b[1]) : V(111, w.ter.h(111, -100), -100); this.kb = bs; } S.neu(this.K.x, this.K.z, Math.atan2(RI.x, RI.z)); S.y = this.K.y; S.st = 'szene'; T.pose('steh', 60); T.mood('ruhig'); T.gaze = null; this.bat = w.mdl.make('schlaeger', { dyn: .9 }); this.bat.scale.setScalar(.95); this.bat.visible = false; this.dazu(this.bat);
    g.pilot.szene(F.innen, -.42, -.02, -.30, 0, 'sitz'); g.pilot.kz = [0, 0]; this.fuell = this.licht(0, -99, 0, [1, .62, .36], 0, 9); this.rotL = this.licht(0, -99, 0, [1, .10, .04], 0, 2.6); this.pos(0);
  }
  // Hubschrauber setzen
  pos(dt) {
    const F = this.F, t = this.t, p = this.hp; if (this.ph === 'flug') { this.d -= this.tempo * dt; p.copy(B).addScaledVector(RI, this.d); p.y += this.d * .030 + Math.sin(t * .9) * .35; const j = Math.sin(t * .7) * .02; F.stell(p, YAW + Math.sin(t * .43) * .015, .075 + Math.sin(t * .8) * .010, j); }
    else { this.k = Math.min(1, this.k + this.kv * dt); kurve(this.FA, this.k, p); this.dreh = damp(this.dreh, this.dz ?? 2.4, 1.2, dt); this.ym += this.dreh * dt; const w = this.wild ?? 1; F.stell(p, this.ym, .16 * Math.sin(t * 2.1) * w + (this.nase || 0), (.30 * Math.sin(t * 1.63 + 1) + .10 * Math.sin(t * 5.1)) * w); }
  }
  tick(dt) {
    const g = this.g, F = this.F, S = g.sahur, w = g.w; this.pos(dt); F.update(dt); g.pilot.update(dt); g.pilot.kuppel.visible = !!this.schirm; if (this.schirm && this.rs0 !== undefined) this.schweb(dt); if (this.rq) { const q = F.lokal(NABE[0], NABE[1] - .3, NABE[2] - .4); this.rq.x = q.x; this.rq.y = q.y; this.rq.z = q.z; }
    if (S.da) S.zeig(dt, 20); const an = F.al ? F.an : 0; if (F.innen.visible) { const q = F.innen.localToWorld(V(0, 1.42, .30)); Object.assign(this.rotL, { x: q.x, y: q.y, z: q.z, p: an * .85 }); } else this.rotL.p = 0; if (this.fl) this.fl(dt); if (this.stuecke) this.trudeln(dt); if (this.gegen) this.gegen(dt);
    g.pilot.mund; if (this.laut) for (const h of this.laut) if (h[1] !== h[3]) { h[3] = h[1]; h[0]?.set?.({ vol: h[1], rate: h[2] ?? 1, t: .15 }); }
  }
  // Klänge drinnen und draußen
  klang2(drin) { this.HI?.set?.({ vol: drin ? .62 * (this.lh ?? 1) : 0, t: .06 }); this.HA?.set?.({ vol: drin ? .05 : .8 * (this.lh ?? 1), t: .06 }); this.MU?.set?.({ vol: drin ? .42 * (this.lm ?? 1) : .30 * (this.lm ?? 1), t: .1 }); }
  drin(ya, pi, fov = 58) { this.F.drin(1); this.bl = [ya, pi]; this.bz = [ya, pi]; this.ax = [.42, 1.17, -.24]; this.schnitt(this.sitz, fov); this.klang2(1); }
  raus_(f, fov) { this.F.drin(0); this.schnitt(f, fov); this.klang2(0); }
  blick(ya, pi, k = 3) { this.bz = [ya, pi]; this.bk = k; }
  sitz(dt) { const b = this.bl, k = 1 - Math.exp(-dt * this.bk), t = this.t; b[0] += (this.bz[0] - b[0]) * k; b[1] += (this.bz[1] - b[1]) * k; const v = .0007 * (1 + this.F.al * 3); this.F.auge(this.g.gfx.camera, this.ax[0] + Math.sin(t * 43) * v * .5, this.ax[1] + Math.sin(t * 51) * v, this.ax[2], b[0], b[1], 0); return true; }
  red(id) { const h = this.sag(id); this.g.pilot.rede = h; return h; }
  tung(n, laut) { const g = this.g, A = g.audio; const h = g.sag('t' + n); const W = h?.v?.w || [0, .4, .8]; for (let i = 0; i < n; i++) { A.play('tung' + i % 3, { vol: 1.15 * laut, delay: W[i] || 0, send: .9 }); A.play('trommel' + i % 2, { vol: .6 * laut, delay: W[i] || 0, rate: .8, send: .9 }); } const F = this.F; this.wum = [...W.slice(0, n)].map((q) => q + this.t); this.fl = () => { while (this.wum.length && this.t >= this.wum[0]) { this.wum.shift(); F.stoss(.75 * laut); this.stoss(.8 * laut); } }; return h; }
  // Lokale Kamera um den Hubschrauber
  umflug(a, b, d) { return (dt, s) => { const k = ss(0, 1, s / d), F = this.F; const p = [0, 1, 2].map((i) => mix(a[i], b[i], k)); F.lokal(p[0], p[1], p[2], this.P); F.lokal(mix(a[3], b[3], k), mix(a[4], b[4], k), mix(a[5], b[5], k), this.Q); }; }
  *buch() {
    const g = this.g, A = g.audio, F = this.F, P = g.pilot, S = g.sahur, T = g.tung, K = this.K, w = g.w; let h;
    // 1 – Luftaufnahme: Meer, Abendsonne, die Insel
    this.HA = this.ton('heliaus', { vol: .8, loop: true, fade: .8 }); this.HI = this.ton('heliin', { vol: .01, loop: true, fade: .2 }); this.MU = this.ton('uke2', { vol: .30, bus: 'music', loop: true, fade: .6 }); this.ton('wind', { vol: .12, loop: true, fade: 1 }); this.raus_(this.umflug([-10, 1.4, 13, 0, 2.2, 0], [-6.5, 3.9, -15.5, .5, 2.4, 18], 7.4), 44); this.ruck = .35; yield 4.7; h = this.red('i1'); yield 1.55;
    // 2 – Cockpit: Ronny erzählt
    this.d = 330; this.tempo = 17; this.drin(-1.16, -.03); this.guck = 1; P.pose('sitz'); this.gegen = () => { if (this.guck) { const c = g.gfx.camera.position; P.schau(c.x, c.y, c.z); } else P.kz = this.pk || [0, 0]; }; yield () => h.fertig; yield .25; this.guck = 0; yield .3; this.blick(.02, -.10, 2.4); yield .5; h = this.red('i2'); P.pose('sitz'); yield 1.6; this.blick(-.30, -.14, 1.6); yield () => h.fertig; yield .7;
    // 3 – Tung
    this.tung(1, .8); this.MU?.set?.({ vol: .0, t: .25 }); A.play('funkrausch', { vol: .35 })?.stop?.(.9); this.lm = 0; yield .85; this.pk = [.5, .1]; this.blick(-1.05, -.04, 5); this.guck = 1; h = this.red('i3'); yield () => h.fertig; yield .55; h = this.tung(2, 1.2); yield .35; F.becherWeg(); this.blick(.05, -.06, 6); this.guck = 0; this.pk = [0, .35]; yield () => h.fertig; yield .15; h = this.red('i4'); yield .5; this.blick(-.95, -.10, 4); yield 1.6; this.pk = [-.1, -.05]; yield () => h.fertig; yield .1;
    // Er steht da
    this.blick(this.zielW(), this.zielH(), 5); this.zoom = (dt) => { const a = this.ax; a[0] = damp(a[0], .47, 3, dt); a[1] = damp(a[1], 1.36, 3, dt); a[2] = damp(a[2], .62, 3, dt); this.bz = [this.zielW(), this.zielH()]; this.fov = damp(this.fov, 7.5, 1.9, dt); this.ruck = damp(this.ruck, .10, 3, dt); }; const g0 = this.gegen; this.gegen = (dt) => { g0(dt); this.zoom(dt); }; this.bk = 7; h = this.red('i5'); g.stich(0, .5); yield () => h.fertig; yield .15; this.gegen = null;
    // 4 – Die Klippe
    const v0 = V(RI.x, 0, RI.z), q = V(-RI.z, 0, RI.x); const kopf = K.y + 1.55; this.ruck = .5; Object.assign(this.fuell, { x: K.x + v0.x * 2.6 + q.x * 1.6, y: kopf + .5, z: K.z + v0.z * 2.6 + q.z * 1.6, p: 1.9 }); S.v = 0; T.gaze = null; this.d = 118; this.tempo = 4.2; T.mood('irre'); T.glutT = 1;
    this.raus_((dt, s) => { const e = ss(0, 3.4, s), r = mix(4.6, 2.5, e); this.P.set(K.x + v0.x * r + q.x * mix(-1.5, -.55, e), K.y + mix(.30, 1.05, e), K.z + v0.z * r + q.z * mix(-1.5, -.55, e)); this.Q.set(K.x, K.y + mix(1.35, 1.62, e), K.z); }, 40); this.HA?.set?.({ vol: .18, t: .1 }); yield .35;
    { const r = S.sprich(3, { jetzt: 1, laut: 1.5, max: 400 }), W = r?.v?.w || [0, .5, 1]; const sp = clamp(.74 / Math.max(.2, W[2] - W[0]), .45, 1.5); const vor = Math.max(0, W[0] - .33 / sp); g.nach(vor, () => T.play('tung3', sp)); for (let i = 0; i < 3; i++) g.nach(W[i] + .02, () => { A.play('tung' + i, { vol: 1.2, send: .9 }); A.play('taiko', { vol: .5, rate: .9 + i * .08 }); this.stoss(.5); }); yield () => !r || r.fertig; } yield .2;
    // 5 – Über seine Schulter: ausholen
    this.d = 62; this.tempo = 6; this.fuell.p = .6; Object.assign(this.fuell, { x: K.x - v0.x * 2.4 + q.x * 1.8, z: K.z - v0.z * 2.4 + q.z * 1.8 }); T.gaze = this.gz = V(); this.gegen = () => { this.gz.copy(this.hp).y += 2; }; this.raus_((dt, s) => { const r = mix(3.9, 3.3, ss(0, 3, s)); this.P.set(K.x - v0.x * r + q.x * 1.05, K.y + 1.75, K.z - v0.z * r + q.z * 1.05); this.Q.copy(this.hp); this.Q.y = mix(K.y + 4, this.hp.y, .42); }, 44); this.HA?.set?.({ vol: .42, t: .3 }); h = this.red('i6'); this.ton('riser', { vol: .75 }); const W6 = h?.v?.w || [0], wt = W6[Math.max(0, W6.length - 3)] || 1; const SP = .78, los = .83 / SP; yield Math.max(.05, wt - los + .28); T.play('wurf', SP); A.play('schwung2', { vol: .9, delay: los - .22, rate: .8 }); yield .46;
    // 6 – Von vorn: der Wurf in Zeitlupe
    const rest = los - .46; Object.assign(this.fuell, { x: K.x + v0.x * 3 - q.x * 1.6, y: kopf + .3, z: K.z + v0.z * 3 - q.z * 1.6, p: 2.2 }); this.schnitt((dt, s) => { this.P.set(K.x + v0.x * 3.7 + q.x * .75, K.y + .72, K.z + v0.z * 3.7 + q.z * .75); this.Q.set(K.x, K.y + 1.72, K.z); }, 46); g.slow = .42; yield rest; g.slow = .22; this.wirf(); T.batG.visible = false; yield .13; g.slow = 1;
    // 7 – Mit dem Schläger mit
    this.flugzeit = 0; this.fd = 1.75; this.d = 30; this.tempo = 7; T.glutT = .3; this.gegen = (dt) => this.batFlug(dt); this.raus_((dt) => { const b = this.bat.position, r = this.bd; this.P.copy(b).addScaledVector(r, -2.1).add(V(.0, .42, 0)).addScaledVector(q, .55); this.Q.copy(b).addScaledVector(r, 9); this.Q.y += .2; }, 60); this.ruck = 1.2; this.wh = this.ton('schwung1', { vol: .9, rate: .7 }); yield () => this.flugzeit > .80; g.slow = .25; yield () => this.flugzeit >= 1; g.slow = 1;
    // Einschlag
    this.einschlag(); yield 1.05;
    // 8 – Trudeln im Cockpit
    this.lh = .8; this.wild = .8; this.dz = 2.6; F.al = 1; F.null_(); F.risse(.9); this.drin(-.25, -.05, 62); this.AL = this.ton('alarm', { vol: .5, loop: true }); this.WI = this.ton('wind', { vol: .4, loop: true, fade: .2 }); this.stoss(1.6); this.ruck = 1.6; this.gegen = () => { P.kz = [Math.sin(this.t * 5) * .5, .1]; F.stoss(.035); }; this.kv = .058; this.HI?.set?.({ vol: .6, rate: .78, t: .5 }); yield .55; h = this.red('i7'); yield .8; this.blick(-1.0, -.02, 5); this.gegen = () => { const c = g.gfx.camera.position; P.schau(c.x, c.y, c.z); F.stoss(.035); }; yield 1.3; this.blick(.0, -.12, 5); yield () => h.fertig; yield .1;
    // 9 – Von außen: Rauch über dem Dschungel
    this.k = .26; this.kv = .066; this.wild = 1; const a0 = this.ym; this.raus_((dt, s) => { const p = this.hp; this.P.set(p.x + 17 + s * 1.2, p.y + 3.2 + s * 1.3, p.z + 15 - s * 3.4); this.Q.set(p.x + 1.8, p.y + .9, p.z - 2.4); }, 48); this.AL?.set?.({ vol: .06, t: .05 }); this.WI?.set?.({ vol: .2, t: .05 }); this.ruck = 1; A.play('rotor', { vol: .55, rate: .8 }); yield 2.9;
    // 10 – Nur ein Fallschirm
    this.k = .50; this.kv = .040; this.dz = .55; this.wild = .55; this.drin(-1.2, -.03, 60); this.AL?.set?.({ vol: .26, t: .1 }); this.WI?.set?.({ vol: .4, t: .1 }); this.ruck = 1.1; P.pose('sitz'); yield .35; h = this.red('i8'); yield () => h.fertig; yield .12; this.absprung(); yield 1.5; this.blick(-.55, -.06, 2.6); yield .55;
    // 11 – Alles kommt näher
    this.blick(-.03, -.10, 5); this.kv = .155; this.dz = .35; this.nz = 1; this.gegen = (dt) => { this.nase = damp(this.nase || 0, .30, .9, dt); F.stoss(.06); this.stoss(.35 + this.k * .5); }; this.tiefer = 1; this.HI?.set?.({ vol: .7, rate: .62, t: 1 }); this.WI?.set?.({ vol: .8, t: 1 }); A.play('riser', { vol: .5, rate: 1.3 }); yield () => this.k > .78; this.wipfel(); yield () => this.k > .985; this.aufprall(); yield 1.7;
  }
  // Richtung zur Klippe, vom Sitz aus gesehen
  zielW() { const p = this.F.innen.worldToLocal(V(this.K.x, this.K.y + 1.3, this.K.z)); return Math.atan2(p.x - this.ax[0], p.z - this.ax[2]); }
  zielH() { const p = this.F.innen.worldToLocal(V(this.K.x, this.K.y + 1.3, this.K.z)), a = this.ax; return Math.atan2(p.y - a[1], Math.hypot(p.x - a[0], p.z - a[2])); }
  wirf() { const T = this.g.tung, b = this.bat; T.batG.updateWorldMatrix(true, true); T.bat.getWorldPosition(b.position); this.b0 = b.position.clone(); b.visible = true; this.bw = 0; this.bd = this.hp.clone().add(V(0, 3, 0)).sub(this.b0).normalize(); this.flugzeit = 0; this.fd = 9; this.gegen = (dt) => this.batFlug(dt); }
  batFlug(dt) {
    this.flugzeit += dt / this.fd; const k = Math.min(1, this.flugzeit), b = this.bat, z = this.F.lokal(NABE[0], NABE[1] + .05, NABE[2], this._z ??= V()); const p = V().lerpVectors(this.b0, z, k); p.y += Math.sin(k * Math.PI) * 2.2; const v = p.clone().sub(b.position); if (v.lengthSq() > 1e-6) this.bd.lerp(v.normalize(), .5).normalize(); b.position.copy(p); this.bw += dt * 19; const s = V().crossVectors(V(0, 1, 0), this.bd).normalize(), u = V().crossVectors(this.bd, s); const X = u.clone().multiplyScalar(Math.cos(this.bw)).addScaledVector(this.bd, Math.sin(this.bw)), Y = V().crossVectors(s, X); b.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, s));
  }
  einschlag() {
    const g = this.g, F = this.F, A = g.audio, n = F.lokal(...NABE), fx = g.w.fx, r = new RNG(3); this.gegen = null; this.bat.visible = false; F.kaputt = 1; F.v = .5; A.play('crash', { vol: 1.1 }); A.play('metall1', { vol: 1 }); A.play('split', { vol: 1 }); A.play('rotor', { vol: 1 }); A.play('stich1', { vol: .6 }); g.gfx.look.flash = .75 * g.set.flash; fx.funken(n.x, n.y, n.z, 60, 9); fx.splitter(n.x, n.y, n.z, 46, { v: 11, s: 2 }); fx.explosion?.(n.x, n.y + .2, n.z, .55); g.w.flash(n.x, n.y + .5, n.z, [1, .7, .35], 60, 30, .3); this.ph = 'fall'; this.FA = [[this.hp.x, this.hp.y, this.hp.z], ...FALL.slice(1)]; this.k = 0; this.kv = .045; this.wild = .25; this.dz = 1.6; this.rq = g.w.fx.feuer(n.x, n.y, n.z, 1.25, { m: .9, fern: 1, rauch: 21, rs: 2.0, ra: .55, rc: [.07, .064, .06], rf: .03, r0: 1.2, max: 500 });
    // Rotorblätter fliegen weg
    const G = this.blattG ??= (() => { const k = new Kit('blatt', 3); k.box(1.95, 0, 0, 3.7, .035, .34, 'metall', { t: [.30, .30, .32], b: .01 }); k.box(3.62, 0, 0, .34, .037, .345, 'putz', { t: [2.0, .7, .2], b: 0 }); return bauGeo(k.data()); })(); this.stuecke = [0, 1, 2, 3].map((i) => { const m = new THREE.Mesh(G, g.w.matD); m.position.copy(n); m.rotation.set(r.r(-.3, .3), i * 1.57 + .4, 0); const a = i * 1.57 + r.r(0, .6); m.v = V(Math.cos(a) * r.r(9, 17), r.r(3, 11), Math.sin(a) * r.r(9, 17)); m.w = V(r.r(-9, 9), r.r(-9, 9), r.r(-6, 6)); return this.dazu(m); });
    const c0 = F.lokal(-5.2, 2.3, 11.8, V()), c1 = F.lokal(-6.6, 1.5, 9.5, V()); this.schnitt((dt, s) => { this.P.lerpVectors(c0, c1, ss(0, 1.4, s)); F.lokal(0, 2.7, .6, this.Q); g.gfx.look.flash = Math.max(0, g.gfx.look.flash - dt * 6); }, 50); this.stoss(2.2); g.slow = .55; g.nach(.32, () => { g.slow = 1; });
  }
  trudeln(dt) { for (const m of this.stuecke) { m.v.y -= 9.8 * dt; m.position.addScaledVector(m.v, dt); m.rotation.x += m.w.x * dt; m.rotation.y += m.w.y * dt; m.rotation.z += m.w.z * dt; } }
  // Ronny springt: Tür auf, raus, Schirm auf
  absprung() {
    const g = this.g, F = this.F, P = g.pilot, A = g.audio; F.tuerA = 1; A.play('tuer0', { vol: 1 }); this.WI?.set?.({ vol: .85, t: .1 }); this.stoss(.7); F.stoss(.8); P.pose('fall'); this.rs = 0; this.gegen = (dt) => { this.rs += dt; const s = this.rs, o = P.o; if (!this.schirm) o.position.set(-.42 - ss(.05, .55, s) * 1.25 - Math.max(0, s - .45) * 5.5, -.02 + ss(0, .3, s) * .22 - Math.max(0, s - .45) ** 2 * 7.5, -.30 + ss(0, .5, s) * .25 - Math.max(0, s - .5) * 3), o.rotation.set(0, -s * 1.1, Math.max(0, s - .35) * 1.1); F.stoss(.035); if (s > .30 && !this.pg) { this.pg = 1; A.play('stoff0', { vol: 1 }); } if (s > 1.02 && !this.schirm) { this.schirm = 1; A.play('stoff1', { vol: .8, rate: .6 }); F.drin(1); this.rs0 = s; this.schweb(0); P.szene(null, 0, -50, 0, 0, 'wink'); P.body.material = F.mPa; P.body.renderOrder = 0; } };
  }
  schweb(dt) { const g = this.g, P = g.pilot, F = this.F, s = this.rs - this.rs0, a = Math.sin(this.t * 1.7) * .20; const q = F.innen.localToWorld(V(-8.6 - s * 1.3, -2.1 + s * 1.0, 3.2 - s * 1.2)); P.o.position.copy(q); P.o.rotation.set(0, this.ym + 1.5, a); const K = P.kuppel; K.visible = true; K.position.set(q.x - Math.sin(a) * 3.1, q.y + 4.0, q.z); K.rotation.set(0, .4, a, 'YXZ'); const c = g.gfx.camera.position; P.schau(c.x, c.y, c.z); }
  // Durch die Baumkronen
  wipfel() { const g = this.g, A = g.audio, F = this.F, c = g.gfx.camera.position; A.play('baum0', { vol: .9, rate: 1.3 }); A.play('knack', { vol: 1 }); A.play('split', { vol: .7, delay: .22 }); A.play('scheppern', { vol: .8, delay: .1 }); this.stoss(2.4); F.stoss(1.4); F.risse(1); for (let i = 0; i < 16; i++) g.nach(i * .045, () => { const q = F.innen.localToWorld(V((Math.random() - .5) * 2.4, .6 + Math.random() * 1.3, 2.6)); const v = F.innen.localToWorld(V(0, 1, -3)).sub(q).normalize().multiplyScalar(9); g.w.fx.p(5, q.x, q.y, q.z, { vx: v.x, vy: v.y + 1, vz: v.z, l: .5, s0: .12, s1: .22, a: .95, c: [.10, .20, .04], add: false }); }); }
  aufprall() { const g = this.g, A = g.audio; g.ui.black(1); for (const h of [this.HI, this.HA, this.AL, this.WI]) h?.stop?.(.05); A.play('crash', { vol: 1.25 }); A.play('explo', { vol: .8 }); A.play('scheppern', { vol: 1, delay: .25 }); A.play('metall0', { vol: .8, delay: .75 }); A.play('split', { vol: .7, delay: .1 }); this.gegen = null; this.vorbei = 1; g.ui.skip(false); }
  nach() {
    const g = this.g, w = g.w, F = this.F, P = g.pilot, T = g.tung; F.drin(0); F.zeig(0); w.heli.visible = true; w.rotorG.visible = true; T.batG.visible = true; T.gaze = null; T.glutT = 0; T.stop(); g.sahur.weg(); if (this.rq) w.fx.weg(this.rq); P.o.rotation.set(0, 0, 0); P.verstecke(); g.ui.black(1); w.fx.ruhe?.(); g.gfx.cut();
  }
}
