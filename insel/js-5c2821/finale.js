// Flucht mit dem Boot: Stapellauf, Motor anreißen, Fahrt durch die Lagune, er reitet auf dem Hai vor dir her, das Tor im Riff, Sonnenaufgang
import * as THREE from '../lib/three.module.min.js';
import { Szene, V, led } from './szene.js';
import { Pilot } from './pilot.js';
import { skinMat } from './rig.js';
import { Kit } from './kit.js';
import { bauGeo } from './bau.js';
import { TIMES } from './sky.js';
import { t } from './text.js';
import { clamp, mix, ss, damp, dampA, wrapA, TAU, noise1 } from './util.js';
const hyp = Math.hypot, u = (value) => ({ value });
export const MORGEN = { ...TIMES.dawn, az: 38, gaz: 38, el: 6.5 };

// Die eigene Figur für Bilder von außen: Mitflieger mit Helm und dunkler Jacke
export class Ich extends Pilot {
  constructor(g, d) { super(g, d); this.body.material = skinMat(g.gfx, this.rig, d, { rk: 1, dyn: .7, tint: [.38, .52, .86] }); }
  schirm() { this.kuppel = new THREE.Group(); }
}
// Das Boot von innen: eigene Netze vor allem anderen, damit kein Wasser durch den Boden schwappt
export class Kahn {
  constructor(g, pd) {
    this.g = g; const w = g.w, M = w.mdl, bm = g.hands.bm, B = this.v = new THREE.Group(); const k = new Kit('lampe', 4), D = { t: [.15, .16, .18], v: 0, s: .4 }, T = (q) => ({ t: [.60 * q, .62 * q, .66 * q], v: .02, s: .5 });
    k.cyl([.02, .705, 1.60], [.02, .73, 1.90], .021, .021, 12, 'metall', { ...D, cap: 'metall' }); k.cyl([.02, .73, 1.90], [.02, .735, 1.98], .024, .040, 14, 'metall', D); k.cyl([.02, .735, 1.975], [.02, .7352, 1.985], .036, .036, 14, 'stoff', { t: [3.2, 3, 2.4], e: 1, v: 0, cap: 'stoff' });
    for (const [z, a, q] of [[1.65, .10, 1], [1.72, -.12, 1.12], [1.80, .06, .92]]) { k.push(.02, .70 + (z - 1.6) * .083, z, 0, 0, a); k.cyl([0, 0, -.024], [0, 0, .024], .0245, .0245, 12, 'stoff', T(q)); k.box(.055, -.012, 0, .10, .004, .048, 'stoff', T(q)); k.box(-.055, -.012, 0, .10, .004, .048, 'stoff', T(q)); k.pop(); } const G = bauGeo(k.data());
    const view = (n) => M.make(n, { view: 1 }); this.rumpf = view('boot'); B.add(this.rumpf); const m = this.motor = view('motor'); m.position.set(0, .52, -2.44); B.add(m); const c = view('kanister3'); c.position.set(.24, .13, -1.55); c.rotation.y = .5; B.add(c); const nz = (g0) => { const q = new THREE.Mesh(g0, bm); q.frustumCulled = false; q.renderOrder = -10; B.add(q); return q; }; const f = nz(w.flick.geometry); f.position.copy(w.flick.position); f.quaternion.copy(w.flick.quaternion); nz(G);
    // Ronny ist nur am Funk dabei: Gerät mit Klebeband auf der vorderen Bank, innen und außen
    this.funk = [B, w.boot].map((P, i) => { const o = new THREE.Group(), m = M.make('funk', i ? { dyn: .5 } : { view: 1 }); o.add(m); o.position.set(...FUNK); o.rotation.set(-.32, Math.PI + .16, 0, 'YXZ'); o.scale.setScalar(1.75); P.add(o); o.visible = false; const q = o.led = led(i ? w.mat2 : bm); if (!i) { q.frustumCulled = false; q.renderOrder = -10; } o.add(q); return o; });
    // Ruder für den, der zu mehreren lenkt: liegt rechts über der Bordwand
    { const r = new Kit('ruder', 5), H = { t: [1.5, 1.05, .62], v: .05, s: .3 }; r.cyl([0, 0, -.62], [0, 0, 1.15], .021, .019, 10, 'planken', { ...H, cap: 'planken' }); r.box(0, 0, 1.38, .17, .022, .52, 'planken', { t: [2.2, .5, .32], v: .04 }); r.cyl([0, 0, -.05], [0, 0, .05], .034, .034, 10, 'metall', D); const Q = bauGeo(r.data()); this.ruder = [B, w.boot].map((P, i) => { const o = i ? new THREE.Mesh(Q, w.mat2) : nz(Q); o.visible = false; P.add(o); return o; }); }
    this.lampe = new THREE.Mesh(G, w.mat2); this.lampe.visible = false; w.boot.add(this.lampe); B.visible = false; g.gfx.scene.add(B); this.ich = new Ich(g, pd);
  }
  // Sicht von innen oder von außen
  sicht(innen) { const g = this.g; this.v.visible = !!innen; g.w.boot.visible = !innen; g.gfx.viewO = innen ? this.v : null; this.ich.o.visible = !innen; g.gfx.cut(); }
}
// Höhe seines Sprungs: kopfüber streift sein Kopf genau dort, wo dein Kopf ist, wenn du stehst
const SPH = 4.35;
const FUNK = [.02, .62, 1.05];
// Was wann kommt: [Meter, Art, Zahl der Schläger oder Seite des Sprungs]. Sprünge gleich nach den Felsen in der Mitte, damit beim Ducken nichts im Weg ist
const EV = [[84, 'auftritt', 1], [120, 'wurf', 1], [147, 'wurf', 1], [194, 'sprung', 1], [238, 'wurf', 2], [307, 'sprung', 0], [352, 'wurf', 2], [421, 'sprung', -1], [466, 'wurf', 3], [532, 'sprung', 1]];
const CP = [10, 118, 278, 432];
// Plätze: [quer, längs, Höhe], der erste ist am Motor
const PLATZ = [[0, -1.62, .02], [.30, .30, -.02], [-.30, .02, -.02], [.31, -.66, -.02], [-.31, -.84, -.02], [.0, 1.30, .06]];
const WEG = [[-86, 4], [-103, 11], [-113, 14.1], [-118.4, 14.1], [-132.2, 14.1]];

export class BootFinale extends Szene {
  // Zusammen: Einer sitzt am Motor (Anreißen, Gas, Bremse), der Nächste lenkt mit dem Ruder, weitere lehnen sich mit. Allein macht man alles selbst.
  // Bis der Motor läuft, gibt der am Motor den Takt vor, während der Fahrt rechnet der am Ruder: Lenken muss sofort reagieren, Gas darf einen Moment später ankommen
  get amMotor() { return !this.g.mp.an || this.g.mp.fahrer_ === this.g.mp.ich; }
  get amRuder() { return !this.g.mp.an || this.g.mp.lenker_ === this.g.mp.ich; }
  get gast() { return !(['fahrt', 'aus', 'tor'].includes(this.ph) ? this.amRuder : this.amMotor); }
  hinweis(d = 7) { const g = this.g, K = g.mp, T = g.input.touch ? 'T' : ''; const s = this.amMotor && this.amRuder ? t('h_steuer' + T) : this.amMotor ? t('mp_gas' + T, K.name(K.lenker_)) : this.amRuder ? t('mp_ruder' + T, K.name(K.fahrer_)) : t('mp_lehn' + T, K.name(K.lenker_)); g.ui.hint(s, d); this.rolleN = this.rolle_; }
  get rolle_() { return (this.amMotor ? 1 : 0) + (this.amRuder ? 2 : 0); }
  // Alle an ihre Plätze: Figuren für außen und noch einmal für die Sicht von innen
  crew() {
    const g = this.g, K = g.mp, B = g.w.boot, L = K.an ? K.runde : [], F = K.fahrer_; this.leute = []; this.sitz = PLATZ[0]; if (!K.an) return; const R = K.lenker_, O = [...L.filter((p) => p.id === F), ...L.filter((p) => p.id === R && R !== F), ...L.filter((p) => p.id !== F && p.id !== R)]; O.slice(0, 6).forEach((p, i) => { const P = PLATZ[i], pose = i ? 'grill' : 'boot'; if (p.id === K.ich) { this.sitz = P; if (i) { g.kahn.ich.szene(B, P[0], P[2], P[1], 0, pose); } return; } const f = K.F.get(p.id); if (!f) return; if (!f.fig) f.bau(); const q = f.fig; for (const n in q.ding) q.ding[n].visible = false; q.gang = 0; q.szene(B, P[0], P[2], P[1], 0, pose); q.kz = [0, 0]; const v = q.innen(g.kahn.v); v.position.set(P[0], P[2], P[1]); v.rotation.set(0, 0, 0); f.lehn = f.dk = 0; this.leute.push({ f, q, v, P, pose, m: 0, id: p.id }); });
  }
  rudern(dt) { const K = this.g.mp, an = K.an && K.lenker_ !== K.fahrer_ && this.innen !== 0, f = K.F.get(K.lenker_); this.rd = damp(this.rd || 0, this.amRuder ? this.mxs || 0 : f?.lehn || 0, 8, dt); for (const o of this.g.kahn.ruder) { o.visible = !!an; o.position.set(-.66, .60, .98); o.rotation.set(.30 + Math.abs(this.rd) * .06, -.95 - this.rd * .55, 0, 'YXZ'); } }
  crewTick(dt) { this.rudern(dt); for (const L of this.leute) { const q = L.q, d = L.f.dk > .4 && this.ph !== 'aus' && this.innen !== 0; L.m = damp(L.m, clamp(L.f.lehn || 0, -1, 1), 7, dt); if (!this.jubelt) q.pose(d ? 'bduck' : L.pose); q.o.rotation.z = L.v.rotation.z = L.m * -.2; q.kz = [0, this.ev?.n === 'sprung' ? -.3 : 0]; const da = this.g.mp.runde.some((p) => p.id === L.id); q.o.visible = L.v.visible = da; if (da) q.update(dt); } }
  // Was die anderen wissen müssen
  funkBoot(n, E) { const b = this.b, m = this.frei ? this.mxs || 0 : 0; n.flink('l', { m: Math.round(m * 100) / 100, k: this.dk > .4 ? 1 : 0, g: this.frei ? Math.round((this.gas_ ?? 1) * 100) / 100 : 1 }); if (!this.gast && this.ph === 'fahrt') { const r = (v) => Math.round(v * 1000) / 1000; n.flink('b', { E, x: r(b.x), z: r(b.z), a: r(wrapA(b.a)), d: r(wrapA(b.d)), v: r(b.v), w: r(b.w), n: this.runde_ || 0, ph: this.ph }); } }
  // Mitfahrer folgen dem Boot des Fahrers, zwischen zwei Meldungen rechnen sie weiter
  folgen(dt) { const K = this.g.mp, s = K.bs, b = this.b; if (!s || K.bT > .7 || (s.n || 0) !== (this.runde_ || 0) || s.ph !== 'fahrt' || ![s.x, s.z, s.a, s.d, s.v, s.w].every(Number.isFinite)) return false; const e = K.bT * (this.g.slow || 1), k = 1 - Math.exp(-(this._rdt || dt) * 10), x = s.x + Math.sin(s.d) * s.v * e, z = s.z + Math.cos(s.d) * s.v * e; if (hyp(x - b.x, z - b.z) > 14) { b.x = x; b.z = z; b.a = s.a; } b.x += Math.sin(b.d) * b.v * dt; b.z += Math.cos(b.d) * b.v * dt; b.x += (x - b.x) * k; b.z += (z - b.z) * k; b.a = dampA(b.a + b.w * dt, s.a + s.w * e, 9, dt); b.d = dampA(b.d, s.d, 9, dt); b.v = damp(b.v, s.v, 8, dt); b.w = damp(b.w, s.w, 9, dt); b.s = this.K.nah(b.x, b.z, b.s); b.l = this.K.quer(b.x, b.z, b.s); return true; }
  zugFern() { const A = this.g.audio; if (this.ph !== 'warten') return; A.play('zieh', { vol: .9 }); this.stoss(.25); const q = this.ton('bootleer', { vol: .5, rate: .85 }); q?.stop?.(.42); this.rauch(3); }
  kentern(c) { if (this.ph !== 'fahrt' && this.ph !== 'los' && this.ph !== 'warten') return; this.cp = CP.includes(c) ? c : this.cp; this.hits = this.max; this.g.ui.beulen(this.hits, this.max, 5); this.stoss(2); this.g.audio.play('bonk', { vol: 1.1 }); if (this.ph === 'fahrt') this.ph = 'aus'; }
  // Treffer, den der Fahrer gemeldet hat
  getroffen_(art, h) { const g = this.g, L = g.gfx.look; if (this.ph !== 'fahrt') return; this.heil = 2.4; this.stoss(2); g.audio.play(art === 'fels' ? 'split' : 'bonk', { vol: 1.1 }); L.red = .5; g.nach(.12, () => { L.red = .25; }); g.nach(.3, () => { L.red = 0; }); if (this.max > 9) return; this.hits = h; g.ui.beulen(h, this.max, 5); }
  vor() {
    const g = this.g, w = g.w, S = g.sahur, T = g.tung, B = w.boot, I = g.kahn; this.K = w.ter.kurs; this.spiel = 1; this.vorbei = 1; this.bp = [B.position.clone(), B.rotation.clone()]; this.b = { x: 0, z: 0, a: -Math.PI / 2, d: -Math.PI / 2, v: 0, w: 0, y: 0, p: 0, r: 0, s: 0, l: 0 }; this.h = { da: 0, x: 0, z: 0, y: -2, a: 0, yaw: 0, ty: 0, vx: 0, vz: 0, zq: 0, zv: -11, nick: 0, roll: 0, dreh: 0, modus: 'weg', vor: 10.6, bz: 0 }; for (const f of this.K.felsen) if (f.m !== undefined) f.l = this.K.quer(f.x, f.z, f.m); this.hits = 0; this.max = g.diffId === 'explore' ? 99 : g.diff.ko + (g.mp.an && g.mp.runde[1] ? 1 : 0); this.heil = this.schon = 0; this.dk = 0; this.ly = this.lp = this.lz = 0; this.blickV = [0, 0]; this.lookT = 9; this.zeit = 0; this.flieg = []; this.ei = 0; this.cp = 0; this.fok = 0; this.fy = 0; this.fp = 0; this.spr = 0; this.tief = 0; this.wk = []; this.wkT = 0; this.ph = ''; this.phT = 0;
    S.weg(); S.hatz = 0; g.hai.weg(); g.hands.hold('leer'); g.player.lamp = false; g.player.lampAus = false; w.bMotor.visible = w.bKan.visible = w.flick.visible = I.lampe.visible = true; T.o.rotation.order = 'YXZ'; T.mood('jagd');
    g.pilot.verstecke(); for (const o of I.funk) o.visible = true; I.ich.szene(B, 0, .02, -1.62, 0, 'boot'); I.ich.kz = [0, 0]; this.crew();
    this.pool = Array.from({ length: 5 }, () => { const o = w.mdl.make('schlaeger', { dyn: .9 }); o.visible = false; this.dazu(o); const m = g.gfx.mat({ blend: 'add', side: THREE.DoubleSide, u: { uK: u(0) }, v: 'out vec2 vU; void main(){ vU = position.xy; vec4 w = modelMatrix*vec4(position, 1.); proj(w.xyz); gl_Position.z -= .004*gl_Position.w; }', f: 'in vec2 vU; uniform float uK; void main(){ if(uPass > .5) discard; float r = length(vU), z = mix(1., .30, uK); float a = smoothstep(.07, .0, abs(r - z))*.9 + smoothstep(.045, .0, abs(r - .94))*.45 + smoothstep(.30, .0, r)*.5*uK; float s = .5 + .5*sin(atan(vU.y, vU.x)*8. + uTime*6.); a *= .75 + .25*s; if(r > 1.) a = 0.; vec3 c = mix(vec3(2.6, .75, .12), vec3(3.4, .16, .05), uK)*a*smoothstep(0., .12, uK); oC = vec4(c, 0.); }' }); const r = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); r.rotation.x = -Math.PI / 2; r.scale.setScalar(1.95); r.visible = false; r.renderOrder = 70; this.dazu(r); return { o, r, m }; });
    this.bug = this.licht(0, -99, 0, [1, .86, .62], 0, 7); w.setTime('hunt'); g.musik('spannung', .7, .5);
  }
  // ---------- Boot stellen
  tiefe(x, z) { const h = this.g.w.ter.h(x, z); return h < -5.9 ? 1 : Math.max(.06, clamp((-h - .1) / 5)); }
  wy(x, z) { return this.g.w.water.y(x, z, this.g.wt, this.tiefe(x, z)); }
  stell(dt, hart) {
    const b = this.b, s = Math.sin(b.a), c = Math.cos(b.a), P = (f, l) => this.wy(b.x + s * f + c * l, b.z + c * f - s * l), v = P(1.8, 0), h = P(-1.8, 0), L = P(0, .7), R = P(0, -.7), k = hart ? 99 : 9; b.y = damp(b.y, (v + h + L + R) / 4, k, dt); b.p = damp(b.p, Math.atan2(v - h, 3.6) * .8 + clamp(b.v / 11) * .055, hart ? 99 : 6, dt); b.r = damp(b.r, Math.atan2(L - R, 1.4) * .5 - b.w * .13, hart ? 99 : 6, dt); this.setzB(b.x, b.y - .02 + (b.hub || 0), b.z, b.a, b.p, b.r);
  }
  setzB(x, y, z, a, p, r) { for (const G of [this.g.w.boot, this.g.kahn.v]) { G.position.set(x, y, z); G.rotation.set(-p, a, r, 'YXZ'); G.updateMatrixWorld(true); } }
  lokal(x, y, z, out = V()) { return this.g.w.boot.localToWorld(out.set(x, y, z)); }
  // ---------- Blick vom Platz am Motor
  auge() {
    const c = this.g.gfx.camera, b = this.b, d = this.dk, q = this.lokal(this.ex ?? .06, (this.ey ?? 1.20) - d * .50, this.ez ?? -1.50); c.position.copy(q); c.rotation.set(this.lp + b.p * .45 - d * .10 * (1 - this.fok) + (this.zp || 0), b.a + Math.PI + this.ly, b.r * -.45 * Math.cos(this.ly), 'YXZ'); return true;
  }
  sehen(dt) {
    const g = this.g, inp = g.input, sens = .0021 * inp.sens; const m = Math.abs(inp.dx) + Math.abs(inp.dy); if (m > .5) this.lookT = 0; else this.lookT += dt; this.blickV[0] -= inp.dx * sens; this.blickV[1] = clamp(this.blickV[1] - inp.dy * sens * (inp.invert ? -1 : 1), -1.0, .8); this.blickV[0] = clamp(this.blickV[0], -2.9, 2.9); const zur = this.lookT > 1.3 ? 1 - Math.exp(-dt * 2.6) : 0; this.blickV[0] *= 1 - zur; this.blickV[1] *= 1 - zur; const hin = inp.down('KeyV') || inp.down('KeyQ') ? 1 : 0; this.hin = damp(this.hin || 0, hin, 9, dt); const zy = (this.vy ?? 0) + this.blickV[0] + this.hin * Math.PI * .96, zp = (this.vp ?? -.07) + this.blickV[1] + this.hin * .02; this.ly = damp(this.ly, zy, this.vk || 16, dt); this.lp = damp(this.lp, zp, this.vk || 16, dt);
  }
  // Kamera geht mit, wenn er springt: Blick folgt ihm, solange er vor dir ist, danach weich zurück nach vorn
  folge(dt, k, x, y, z) { const c = this.g.gfx.camera.position, b = this.b; if (k) { const a = wrapA(Math.atan2(x - c.x, z - c.z) - b.a), p = Math.atan2(y - c.y, hyp(x - c.x, z - c.z)); this.fy = damp(this.fy, clamp(a * .85, -.6, .6), 8, dt); this.fp = damp(this.fp, clamp(p * .72, -.12, .56), 8, dt); } this.fok = damp(this.fok, k ? 1 : 0, k ? 6 : 4.5, dt); this.vy = this.fy * this.fok; this.vp = mix(-.075, this.fp, this.fok); }
  hud(an, touch) { const H = document.getElementById('hud'); H.hidden = !an; H.classList.toggle('fahrt', !!an); this.g.ui.touchState(this.g.input.touch ? (an ? touch || 'fahr' : 'cut') : ''); if (touch === 'reiss') this.g.ui.touchText('be', 'b_zieh'); this.g.ui.balken(!an); if (!an) this.g.ui.hint(''); }
  // ---------- Ablauf
  *buch() {
    const g = this.g, A = g.audio, w = g.w, S = g.sahur, T = g.tung, m = w.O.mark.slip;
    this.MEER = this.ton('meer', { vol: .34, loop: true, fade: .6 }); this.WIND = this.ton('wind', { vol: .05, loop: true, fade: .6 });
    // 1 – Stapellauf
    this.ph = 'slip'; this.rut = 0; this.sl = m; g.kahn.sicht(0); this.schnitt((dt, s) => { const q = this.lokal(0, .6, .4); this.P.set(-136.2, 1.05 + s * .1, 24.6 - s * .5); this.Q.set(q.x, q.y + .1, q.z); }, 44); this.ton('scheppern', { vol: .7, rate: .7 }); this.ton('zieh', { vol: .8 }); yield () => this.rut >= 1; yield .75;
    // 2 – Er hat es gehört
    S.neu(WEG[0][0], WEG[0][1], Math.atan2(WEG[1][0] - WEG[0][0], WEG[1][1] - WEG[0][1])); S.st = 'szene'; S.y = w.ter.h(S.x, S.z); T.pose('steh', 60); T.glutT = 1; { const dx = -.93, dz = .37; this.schnitt((dt, s) => { const r = mix(5.2, 3.5, ss(0, 2.4, s)); this.P.set(S.x + dx * r + .8, S.y + .75, S.z + dz * r + 1.2); this.Q.set(S.x, S.y + mix(1.25, 1.55, ss(0, 2, s)), S.z); }, 42); S.yaw = Math.atan2(dx, dz); }
    { const r = S.sprich(3, { jetzt: 1, laut: 1.4, max: 400 }), W = r?.v?.w || [0, .5, 1], sp = clamp(.74 / Math.max(.2, W[2] - W[0]), .45, 1.5); g.nach(Math.max(0, W[0] - .33 / sp), () => T.play('tung3', sp)); for (let i = 0; i < 3; i++) g.nach(W[i] + .02, () => { A.play('tung' + i, { vol: 1.1, send: .9 }); A.play('taiko', { vol: .5, rate: .9 + i * .08 }); this.stoss(.5); }); yield () => !r || r.fertig; }
    // 3 – Anreißen
    yield* this.anreissen(); yield* this.fahrt(); yield* this.schluss();
  }
  *anreissen() {
    const g = this.g, A = g.audio, w = g.w, S = g.sahur, T = g.tung, b = this.b, inp = g.input, H = g.hands; const L = [0]; for (let i = 1; i < WEG.length; i++) L.push(L[i - 1] + hyp(WEG[i][0] - WEG[i - 1][0], WEG[i][1] - WEG[i - 1][1])); const GES = L[L.length - 1];
    for (; ;) {
      this.ph = 'warten'; b.x = -135.6; b.z = 20; b.a = b.d = -Math.PI / 2; b.v = b.w = 0; g.kahn.sicht(1); this.fov = 64; this.vy = Math.PI + .25; this.vp = -.16; this.ly = this.vy; this.lp = this.vp; this.platzAuge(-.72, 1.16); this.vk = 9; this.schnitt(() => this.auge(), 64); const gast = this.gast; this.hud(1, gast ? 'fahr' : 'reiss'); H.o.visible = H.visible = !gast; H.hold(gast ? 'leer' : 'griff'); this.hand = gast ? 0 : 1; const bonk = g.mp.boot?.bonk || 0; g.musik('jagd', .62, .3); g.ui.hint(gast ? t('mp_reiss', g.mp.name(g.mp.fahrer_)) : t(inp.touch ? 'h_reissT' : 'h_reiss'), 30); S.st = 'szene'; T.stop(); T.pose('jagd'); T.mood('jagd'); let s = 0, n = 0, frei = 0, an = 0, zeit = 0; if (!this.f1) { this.f1 = 1; P_(this, g.sag('f1')); }
      S.y = w.ter.h(WEG[0][0], WEG[0][1]);
      for (; ;) {
        if (this.gast !== gast) break; const dt = this.dt; zeit += dt; frei -= dt; if (gast) { if (g.mp.boot?.los) { s = Math.max(s, GES - 10.5); an = 1; } else s = Math.min(s, GES - .6); if ((g.mp.boot?.bonk || 0) > bonk) s = GES; } const v = gast && s > GES - 1 ? 0 : s > GES - 14 && n < 3 ? 2.9 : 4.7; s = Math.min(GES + .1, s + v * dt); S.v = v; let i = 1; while (i < L.length - 1 && s > L[i]) i++; const f = clamp((s - L[i - 1]) / (L[i] - L[i - 1])); S.x = mix(WEG[i - 1][0], WEG[i][0], f); S.z = mix(WEG[i - 1][1], WEG[i][1], f); S.yaw = dampA(S.yaw, Math.atan2(WEG[i][0] - WEG[i - 1][0], WEG[i][1] - WEG[i - 1][1]), 9, dt); const gr = S.x < -117.9 ? w.O.mark.slip.y0 - w.O.mark.slip.y0 + .87 : w.ter.h(S.x, S.z); S.y = damp(S.y, Math.max(gr, w.ter.h(S.x, S.z)), 14, dt); this.schritt(dt, S);
        if (an) break; if (!gast && (inp.pressed('KeyE', 'Space', 'M0') || g.skipHeld) && frei <= 0) { g.mp.sende('bzug'); n++; frei = .62; H.play('zieh', .60); A.play('zieh', { vol: 1, rate: .95 + n * .02 }); this.stoss(.25); if (n >= 5 && s > GES - 10.5) { an = 1; g.mp.sende('bph', ['los']); break; } const q = this.ton('bootleer', { vol: .55, rate: .8 + n * .05 }); q?.stop?.(.42); this.rauch(3); g.nach(.35, () => A.play('klick', { vol: .5, rate: .6 })); }
        if (s >= GES) break; yield 0;
      }
      if (an) break; if (this.gast !== gast) continue; if (!gast) g.mp.sende('bph', ['bonk']);
      // Zu langsam: er springt ins Boot
      T.play('hieb', 1.6); A.play('schwung2', { vol: 1 }); yield .30; A.play('bonk', { vol: 1.2 }); this.stoss(2); g.ui.title('BONK'); this.hud(0); let k = 0; while (k < 1) { k = Math.min(1, k + this.dt / .7); g.ui.black(k); yield 0; } yield .5; g.ui.title(''); g.ui.black(0);
    }
    // Läuft
    g.ui.hint(''); this.MO = this.ton('boot', { vol: .62, loop: true, fade: .12 }); this.MO?.set?.({ rate: .8 }); this.rauch(14); this.stoss(.8); b.v = 1; this.ph = 'los'; this.tempo = 9.5; let k = 0; const S0 = { x: S.x, y: S.y, z: S.z }; while (S.x > -132.0) { const dt = this.dt; S.x = Math.max(-132.05, S.x - 5.4 * dt); S.z = 14.1; S.yaw = dampA(S.yaw, -Math.PI / 2, 9, dt); S.y = damp(S.y, .87, 14, dt); this.schritt(dt, S); yield 0; }
    // Sprung ins Leere
    Object.assign(S0, { x: S.x, y: S.y, z: S.z }); T.pose('hoch'); T.mood('irre'); A.at('schwung3', S.x, 2, S.z, { vol: 1, ref: 8 }); g.slow = .38; k = 0; S.v = 0; const zx = b.x + 3.6 - 3.0, zz = b.z - .6; while (k < 1) { k = Math.min(1, k + this.dt / .92); S.x = mix(S0.x, zx - 2.6, k); S.z = mix(S0.z, zz, k); S.y = mix(S0.y, -.9, k) + Math.sin(k * Math.PI) * 1.9; S.yaw = Math.atan2(zx - 2.6 - S0.x, zz - S0.z); if (k > .55) g.slow = damp(g.slow, 1, 5, this._rdt || this.dt); if (k > .7 && T.poseN !== 'runter') T.pose('runter', 16); yield 0; } g.slow = 1; w.fx.wasser(S.x, 0, S.z, 90, 8, 1.7); A.at('platsch1', S.x, 0, S.z, { vol: 1.3, ref: 8 }); this.stoss(.5); T.pose('wank', 9); T.mood('schreck'); this.treib = { x: S.x, z: S.z }; g.nach(.5, () => { this.treib && T.mood('traurig'); T.pose('ruf'); }); yield 1.25; if (this.amMotor) H.hold('steuer');
  }
  platzAuge(z, y, x) { const P = this.sitz; if (!this.amMotor) { this.ez = P[1] + .1; this.ey = 1.20; this.ex = P[0]; } else { const k = this.leute.length; /* über die Köpfe der Mitfahrer schauen */ this.ez = z; this.ey = y + (z < -1 ? [0, .10, .16, .26][Math.min(3, k)] : 0); if (x !== undefined) this.ex = x; } }
  schritt(dt, S) { { const c = this.g.gfx.camera.position, a = Math.atan2(S.x - c.x, S.z - c.z), m = Math.PI + .10; this.vy = m + clamp(wrapA(a - this.b.a - m) - .30, -.35, 1.05); this.vp = -.16 + clamp((S.y - .9) * .10, 0, .2); } this.stT = (this.stT ?? 0) - dt * S.v; if (this.stT < 0) { this.stT = 1.55; const A = this.g.audio; A.at(A.pick('stampf', 4), S.x, S.y, S.z, { vol: .8, ref: 6 }); if (S.x < -117.9) A.at(A.pick('s_holz', 4), S.x, S.y, S.z, { vol: .9, ref: 5 }); } }
  rauch(n) { const q = this.lokal(0, .75, -2.5); this.g.w.fx.staub(q.x, q.y, q.z, n, [.28, .28, .30], .55); }
  *fahrt() {
    const g = this.g, ui = g.ui, b = this.b, T = g.tung; this.vy = 0; this.vp = -.075; this.vk = 5; this.platzAuge(-1.50, 1.34, -.12); this.fov = 70; this.frei = 1; this.ph = 'fahrt'; this.hud(1, 'fahr'); ui.beulen(this.hits, this.max, 4); this.hinweis(); b.s = this.K.nah(b.x, b.z, 3); g.nach(1.4, () => { this.treib = null; if (!this.h.da) g.sahur.weg(); this.vk = 16; });
    for (; ;) {
      while (this.ph === 'fahrt') { if (this.amMotor && !this.hand && g.mp.an) { this.hand = 1; g.hands.o.visible = g.hands.visible = true; g.hands.hold('steuer'); } if (this.rolleN !== this.rolle_) this.hinweis(6); /* jemand ist ausgestiegen, die Rollen haben gewechselt */ yield 0; } if (this.ph === 'tor') return;
      // Gekentert: zurück zur letzten Marke, alles geklebt
      this.frei = 0; let k = 0; const y = b.hub || 0; ui.title('BONK'); while (k < 1) { k = Math.min(1, k + this.dt / .9); ui.black(ss(.2, 1, k)); b.hub = y - k * .5; yield 0; } yield .55; ui.title(''); b.hub = 0; this.hits = 0; ui.beulen(0, this.max, .01); this.runde_ = (this.runde_ || 0) + 1; this.evQ = null; const c = this.cp; const q = this.K.p(c); Object.assign(b, { x: q[0], z: q[1], a: this.K.yaw(c), d: this.K.yaw(c), v: 7, w: 0, s: c }); this.raeumen(); this.ei = EV.findIndex((e) => e[0] > c + 22); this.heil = 3; this.fok = 0; if (c > 100) { this.h.da = 1; const z = this.K.p(c + 10.6); Object.assign(this.h, { x: z[0], z: z[1], a: b.a, yaw: this.K.yaw(c + 10.6), ty: b.a + Math.PI, zq: 0, y: -.3, nick: 0, roll: 0, sprung: null, hop: undefined, voll: 0, modus: 'vorn', bz: 0, tief: null, vx: Math.sin(b.a) * 7, vz: Math.cos(b.a) * 7 }); T.batG.visible = true; T.stop(); T.pose('jagd', 60); T.mood('jagd'); } this.stell(1, 1); this.frei = 1; this.ph = 'fahrt'; g.gfx.cut(); k = 0; while (k < 1) { k = Math.min(1, k + this.dt / .5); ui.black(1 - k); yield 0; }
    }
  }
  raeumen() { for (const q of this.flieg) { q.p.o.visible = q.p.r.visible = false; q.p.an = 0; } this.flieg = []; this.ev = null; this.warn(0); this.g.slow = 1; }
  // ---------- je Bild
  tick(dt) {
    const g = this.g, w = g.w, b = this.b, inp = g.input, S = g.sahur, T = g.tung, U = g.gfx.U; this._rdt = dt / (g.slow || 1); this.phT += dt; this.heil -= dt; this.schon -= dt; if (g.kahn.ich.o.visible) g.kahn.ich.update(dt); this.crewTick(dt); { const m = this.rede && !this.rede.fertig ? this.rede.mund() : 0, k = this.fkW = damp(this.fkW || 0, m, 18, dt); for (const o of g.kahn.funk) { o.position.y = FUNK[1] + k * .022 * Math.abs(Math.sin(this.t * 31)); o.rotation.z = k * .10 * Math.sin(this.t * 27); o.led.visible = k > .08; } }
    if (this.ph === 'slip') { const m = this.sl; this.rut = Math.min(1.6, this.rut + dt / 1.75 * (.35 + Math.min(1, this.rut * 2.4))); const k = Math.min(1, this.rut), x = mix(m.a[0], m.b[0] - 4.2, k), yl = mix(m.a[1] + .12, m.b[1] + .12, clamp((m.a[0] - x) / (m.a[0] - m.b[0]))), ys = this.wy(x, 20) - .02, n = Math.max(yl, ys), p = yl > ys + .05 ? -.166 : 0; b.p = damp(b.p, p, p ? 20 : 4, dt); b.x = x; b.z = 20; b.y = n; if (this.rut < 1.0 || !this.nass) this.setzB(x, n, 20, b.a, b.p, 0); if (yl <= ys + .3 && !this.nass) { this.nass = 1; w.fx.wasser(x - 1.6, 0, 20, 60, 6, 1.5); g.audio.play('platsch1', { vol: 1 }); this.stoss(.7); } if (this.rut >= 1) { b.v = 1.2; this.ph = 'warten0'; } }
    if (this.ph === 'warten0' || this.ph === 'warten') { b.x -= b.v * dt; b.v = damp(b.v, 0, 1.2, dt); this.stell(dt); }
    if (this.ph === 'los') { b.v = damp(b.v, this.tempo, .55, dt); b.x -= b.v * dt; this.stell(dt); }
    if (this.ph === 'fahrt' || this.ph === 'tor') this.fahre(dt);
    if (this.innen !== 0) this.sehen(dt); const duck = this.frei && inp.down('KeyC'); if (duck && this.dkT <= 0 && !this.dkH) this.dkT = .95; this.dkH = duck; { const e = this.ev; if (e && e.n === 'sprung' && this.dkT > 0 && e.i < 5 && (e.i > 1 || e.t > .3 && g.diffId !== 'hard')) this.dkT = Math.max(this.dkT, .35); /* einmal geduckt, bleibt man unten, bis er drüber ist */ } this.dkT = Math.max(0, (this.dkT || 0) - dt); this.dk = damp(this.dk, this.dkT > 0 || duck ? 1 : 0, 15, dt);
    if (this.hand) g.hands.update(dt, { move: 0, run: 0, dx: inp.dx, dy: inp.dy, t: this.t });
    this.bug.p = 0; this.feind(dt); this.schlaeger(dt); if (S.da) S.zeig(dt, 20); if (this.treib && S.da) { S.y = this.wy(S.x, S.z) - .95 + Math.sin(this.t * 2) * .05; T.o.rotation.x = .1 * Math.sin(this.t * 1.7); }
    // Licht vorn, Kielwasser, Gischt, Motor
    { const q = this.lokal(.02, .74, 2.0), f = this.lokal(.02, .55, 6); f.sub(q).normalize(); U.uFlP.value.set(q.x, q.y, q.z, 0); U.uFlD.value.copy(f); const tag = clamp(1 - (this.tagK || 0) * 1.25); U.uFlK.value.set(Math.cos(.24), Math.cos(.70), 60 * tag, 0); }
    this.wkT -= dt; if (this.wkT < 0 && b.v > 2) { this.wkT = .26; const q = this.lokal(0, 0, -2.6); this.wk.unshift([q.x, q.z, 0]); if (this.wk.length > 4) this.wk.pop(); } for (let i = 0; i < 6; i++) { const W = w.water.U.uWakes.value[i], q = i < 4 ? this.wk[i] : i === 4 && this.h.da && (this.h.y > -.9 || this.h.modus === 'tauch') ? [this.h.x, this.h.z, .25] : null; if (!q) { W.set(0, 0, 0, 0); continue; } if (i < 4) q[2] += dt; W.set(q[0], q[1], 1.1 + q[2] * 1.5, clamp(1.05 - q[2] * .75) * .95 * clamp(b.v / 9 - .15)); }
    if (b.v > 4 && this.ph !== 'slip') { this.gi = (this.gi || 0) + dt * b.v * 2.0; while (this.gi > 1) { this.gi -= 1; const l = Math.random() < .5 ? -1 : 1, q = this.lokal(l * .62, .02, 1.35), s = Math.sin(b.a), c = Math.cos(b.a), o = 1.4 + Math.random() * 1.6; w.fx.p(9, q.x, q.y + .02, q.z, { vx: s * b.v * .55 + c * l * o, vy: 1.2 + Math.random() * 1.3 + Math.abs(b.w) * .6, vz: c * b.v * .55 - s * l * o, g: 9.5, l: .5 + Math.random() * .4, s0: .06, s1: .20 + Math.random() * .2, a: .55, c: [.9, .97, 1], fo: .6, fi: .02 }); } }
    this.MO?.set?.({ rate: .72 + clamp(b.v / 11) * .34 + noise1(this.t * 2, 4) * .02, vol: .46, t: .1 }); this.WIND?.set?.({ vol: .05 + clamp(b.v / 11) * .22, t: .3 });
  }
  // ---------- Fahren
  fahre(dt) {
    const g = this.g, w = g.w, b = this.b, K = this.K, inp = g.input, ter = w.ter; let [mx, my] = this.frei ? inp.move(dt) : [0, 0]; this.mxs = mx; { const T = g.input.touch && this.amRuder; this.gas_ = !this.frei ? 1 : my < -.3 ? 1 : my > .35 ? -1 : T ? 1 : 0; } /* am Handy allein bleibt das Gas von selbst an, der Daumen lenkt */ const gas = this.ph !== 'fahrt' || !this.frei ? 1 : this.amMotor ? this.gas_ : g.mp.gas; this.gasV = gas; if (this.amMotor && this.frei && this.ph === 'fahrt') { this.ohneT = gas === 0 ? (this.ohneT || 0) + dt : 0; if (this.ohneT > 3.5 && !this.ev) { this.ohneT = -5; g.ui.hint(t(g.input.touch ? 'h_gasT' : 'h_gas'), 3); } } const mit = this.gast && this.ph === 'fahrt' && this.folgen(dt); if (this.gast) mx = my = 0; else for (const L of this.leute) if (L.id !== g.mp.fahrer_) mx += clamp(L.f.lehn || 0, -1, 1) * .28; const st = clamp(mx * 1.15, -1, 1); let l = b.l; if (!mit) { b.s = K.nah(b.x, b.z, b.s); l = b.l = K.quer(b.x, b.z, b.s); const dY = wrapA(K.yaw(b.s + 7) - b.a); let z = -st * 1.10; const sp = this.ev?.n === 'sprung', hilf = (1 - Math.abs(st) * (sp ? .75 : 1)) * (this.frei ? (sp ? .9 : .62) : 1.5); z += clamp(dY * 1.5 + l * (sp ? .09 : .035), -1, 1) * hilf; if (Math.abs(l) > 9.5) z += Math.sign(l) * (Math.abs(l) - 9.5) * .28; if (Math.abs(dY) > 1.15) z = Math.sign(dY) * 1.3; b.w = damp(b.w, clamp(z, -1.5, 1.5), 4.6, dt); b.a += b.w * dt; this.brems = Math.max(0, (this.brems || 0) - dt); const vz = (this.tempo || 10) * (gas > 0 ? 1.06 : gas < 0 ? .42 : .60) * (this.brems > 0 ? .45 : 1); b.v = damp(b.v, vz, this.brems > 0 ? 3 : 1.4, dt); b.d = dampA(b.d, b.a, 3.4, dt); b.x += (Math.sin(b.d) * b.v + (this.sx || 0)) * dt; b.z += (Math.cos(b.d) * b.v + (this.sz || 0)) * dt; this.sx = damp(this.sx || 0, 0, 3, dt); this.sz = damp(this.sz || 0, 0, 3, dt); }
    if (!mit) {
    if (Math.abs(l) > 12) { const q = K.p(b.s, Math.sign(l) * 12), e = 1 - Math.exp(-dt * 3); b.x += (q[0] - b.x) * e; b.z += (q[1] - b.z) * e; }
    // Sandbank: abgleiten statt stranden
    const s = Math.sin(b.a), c = Math.cos(b.a); for (const f of [1.7, -1.2]) { const x = b.x + s * f, y = b.z + c * f, h = ter.h(x, y); if (h > -.38) { const gx = ter.h(x + .8, y) - ter.h(x - .8, y), gz = ter.h(x, y + .8) - ter.h(x, y - .8), n = hyp(gx, gz) || 1; b.x -= gx / n * dt * 6; b.z -= gz / n * dt * 6; b.v *= 1 - dt * .8; if ((this.krT = (this.krT || 0) - dt) < 0) { this.krT = .5; g.audio.play('grab' + (Math.random() * 3 | 0), { vol: .4, rate: .7 }); this.stoss(.3); } } }
    // Felsen
    for (const f of K.felsen) { if (Math.abs(f.x - b.x) > 9 || Math.abs(f.z - b.z) > 9) continue; for (const q of [1.55, -1.1]) { const x = b.x + s * q, y = b.z + c * q, dx = x - f.x, dz = y - f.z, d = hyp(dx, dz) || 1, r = f.s * .74 + .48; if (d < r) { b.x += dx / d * (r - d + .05); b.z += dz / d * (r - d + .05); if (this.heil < 0 || b.v > 6) { this.sx = dx / d * 5; this.sz = dz / d * 5; b.v *= .4; this.brems = .7; b.w += Math.sign(wrapA(Math.atan2(dx, dz) - b.a)) * .9; g.audio.play('scheppern', { vol: .8, rate: .8 }); w.fx.wasser(x, 0, y, 26, 4, 1); w.fx.splitter(x, .4, y, 8, { v: 3 }); this.treffer('fels'); } } } }
    }
    this.stell(dt); g.player.x = b.x; g.player.z = b.z;
    // Himmel: die Nacht geht, die Sonne kommt
    { const k = this.tagK = ss(.42, 1.0, b.s / K.tor); if (b.s < 40 && !this.rotAus) w.setTime('hunt', 'night', ss(8, 38, b.s)); else { this.rotAus = 1; w.setTime('night', MORGEN, k); } } for (const c0 of CP) if (b.s > c0 && c0 > this.cp) this.cp = c0;
    if (this.ph === 'fahrt') {
      if (!this.ev && this.evQ) { const q = this.evQ; this.evQ = null; this.los(...q); } if (!this.ev && !this.gast) { const e = EV[this.ei]; if (e && b.s > e[0]) { const sp = e[1] === 'sprung'; if (e[1] === 'auftritt') { this.ei++; this.los(e[1], e[2]); } else if (b.s > K.tor - (sp ? 40 : 66) || !sp && EV[this.ei + 1] && b.s > EV[this.ei + 1][0] - 4) this.ei++; else if (this.h.bz > (sp ? .5 : .25) && (sp || this.wurfOk(e[2]))) { const k = sp ? this.bahn(e[2], b.s > e[0] + 36) : e[2]; if (k !== null) { this.ei++; this.los(e[1], k); } } } }
      if (b.s > K.tor - 92 && !this.f3) { this.f3 = 1; P_(this, g.sag('f3')); } if (b.s > K.tor + 1) { this.ph = 'tor'; this.frei = 0; }
    }
    if (!this.ev && this.fok > .002) this.folge(dt, 0);
  }
  // Sprung nur, wenn beim Ducken kein Felsen im Weg ist und er sauber ab- und eintauchen kann. Liefert die Seite, null = noch warten
  bahn(k, egal) {
    const K = this.K, b = this.b, v = Math.max(6, b.v), a = b.s + v * 1.35, F = K.felsen.filter((f) => f.m !== undefined && f.m > b.s - 6 && f.m < a + 32); if (egal) return k;
    if (F.some((f) => f.m > b.s + 3 && f.m < a + v * 1.45 + 7 && Math.abs(f.l - b.l) < f.s + 1.7)) return null; for (const q of [k, -k || 1, k ? 0 : -1]) if (!F.some((f) => [[a + 9, b.l + q * 2], [a + v * 1.45 - 9, b.l - q * 2]].some(([m, l]) => hyp(f.m - m, f.l - l) < f.s + 1.5))) return q; return null;
  }
  // Knopf zum Ducken pulsiert
  // Wo Schläger landen, darf nicht gleich danach ein Felsen mitten im Weg stehen: erst ausweichen, dann in Ruhe um den Felsen
  wurfOk(k) { const s = this.b.s, x = k === 1 ? 35 : k === 2 ? 44 : 50; return !this.K.felsen.some((f) => f.m > s + 11 && f.m < s + x && Math.abs(f.l) < 3.6); }
  warn(an) { document.getElementById('touch').classList.toggle('warn', !!an); }
  treffer(art) {
    if (this.heil > 0 || this.ph !== 'fahrt' || art === 'fels' && this.schon > 0) return false; if (this.gast) { if (art === 'hieb') this.g.mp.sende('bhieb'); return false; } this.letzter = art; const g = this.g, L = g.gfx.look; this.heil = 2.4; this.stoss(2); g.audio.play(art === 'fels' ? 'split' : 'bonk', { vol: 1.1 }); L.red = .5; g.nach(.12, () => { L.red = .25; }); g.nach(.3, () => { L.red = 0; }); if (this.max > 9) { g.mp.sende('btr', [art, 0]); return true; } this.hits++; g.mp.sende('btr', [art, this.hits]); g.ui.beulen(this.hits, this.max, 5); if (this.hits >= this.max) { this.ph = 'aus'; g.mp.sende('bph', ['aus', this.cp]); } else if (art !== 'fels') { this.sx += Math.random() - .5; } return true;
  }
  // ---------- Er und der Hai: immer vor dem Boot und mit dem Gesicht zu dir. Angegriffen wird nur von vorn, nach einem Sprung taucht er wieder nach vorn
  los(n, k) {
    const g = this.g, h = this.h, b = this.b, T = g.tung, A = g.audio, S = g.sahur; if (this.gast && this.ev) { this.evQ = [n, k]; return; } if (!this.gast) g.mp.sende('bev', [n, k]); this.ev = { n, k, t: 0, i: 0 };
    if (n === 'auftritt') { g.musik('jagd', .72, .3); const r = S.sprich(2, { jetzt: 1, laut: 1.4, max: 400 }); A.play('blasen', { vol: .8 }); const W = r?.v?.w || [0, .4]; for (let i = 0; i < 2; i++) g.nach(W[i] || 0, () => { A.play('tung' + i, { vol: 1.1, send: .9 }); this.stoss(.4); }); }
    // Vorwarnung: ein lautes Tung, dann dreht der Hai unter ihm um
    if (n === 'sprung') { S.sprich(1, { jetzt: 1, laut: 1.5, max: 400 }); A.play('tung0', { vol: 1, send: .8 }); A.play('taiko', { vol: .7 }); A.play('blasen', { vol: .7 }); T.pose('hoch', 9); T.mood('irre'); this.stoss(.35); this.warn(1); [h.la0, h.vo0] = this.quer_(h); h.modus = 'lauer'; h.hop = undefined; const o = h.vo0; h.y0 = h.y; if (this.spr < 2 || this.letzter === 'hieb') { const s = t(g.input.touch ? 'h_duckbT' : 'h_duckb'); g.ui.hint(s, 1.8); this.letzter = ''; } this.spr++; this.ev.vo = o; }
  }
  // Seite und Abstand im Boot gesehen: rechts +, vorn +
  quer_(p) { const b = this.b, a = this.h.a, dx = p.x - b.x, dz = p.z - b.z, s = Math.sin(a), c = Math.cos(a); return [-dx * c + dz * s, dx * s + dz * c]; }
  // Spur vor dem Boot: Schlangenlinie nah an deiner Bahn, Felsen werden umfahren
  spur(dt) {
    const K = this.K, b = this.b, h = this.h, s = b.s + h.vor, ruhig = this.ev ? .45 : 1; let q = clamp(b.l * .7 + (Math.sin(this.t * .62) * 2.1 + Math.sin(this.t * 1.37 + 1) * .6) * ruhig, -6.5, 6.5);
    for (const f of K.felsen) { if (f.m === undefined || f.m < s - 4 || f.m > s + 10) continue; const r = f.s * .9 + 2.0, d = q - f.l; if (h.fk !== f && Math.abs(h.zq - f.l) < r + 1) { h.fk = f; h.fsd = f.l + r > 8 ? -1 : f.l - r < -8 ? 1 : Math.sign(h.zq - f.l) || 1; } if (Math.abs(d) < r || h.fk === f && d * h.fsd < r) q = f.l + (h.fk === f ? h.fsd : Math.sign(d) || 1) * r; }
    return h.zq = damp(h.zq, q, 2.4, dt);
  }
  schwimm(dt, an) {
    const g = this.g, w = g.w, K = this.K, b = this.b, h = this.h, m = h.modus; let Z, va = b.d, tief = h.tief ?? .40, mx = h.eil || 7;
    if (m === 'vorn') { const s = b.s + h.vor; Z = K.p(s, this.spur(dt)); va = K.yaw(s); }
    else if (m === 'tauch') { h.tv = Math.min(h.vor, h.tv + dt * 12.6); Z = K.p(b.s + h.tv, h.tq); va = K.yaw(b.s + h.tv); tief = -2.6; mx = 17; }
    else Z = an(h.zq, h.zv);
    const v0x = Math.sin(va) * b.v, v0z = Math.cos(va) * b.v; let ux = (Z[0] - h.x) * 2.6, uz = (Z[1] - h.z) * 2.6; const l = hyp(ux, uz), ab = l / 2.6; if (l > mx) { ux *= mx / l; uz *= mx / l; } h.vx = damp(h.vx, v0x + ux, 5, dt); h.vz = damp(h.vz, v0z + uz, 5, dt); h.x += h.vx * dt; h.z += h.vz * dt; h.yaw = dampA(h.yaw, Math.atan2(h.vx, h.vz), 6, dt);
    for (const f of K.felsen) if (Math.abs(f.x - h.x) < 7 && Math.abs(f.z - h.z) < 7 && hyp(f.x - h.x - h.vx * .25, f.z - h.z - h.vz * .25) < f.s * .9 + 1.1) tief = -2.6;
    if (m === 'tauch') { if (Math.random() < dt * 34) w.fx.wasser(h.x + (Math.random() - .5) * .8, 0, h.z + (Math.random() - .5) * .8, 2, 1.5, .55); if (h.tv > h.vor - .5 && ab < 3.5 && h.t2 > 1.4) { h.modus = 'vorn'; h.hop = 0; h.zq = this.K.quer(h.x, h.z, b.s + h.vor); h.y = -.9; h.bz = 0; w.fx.wasser(h.x, 0, h.z, 60, 6, 1.4); g.audio.at('platsch0', h.x, 0, h.z, { vol: 1, ref: 9 }); g.tung.pose('jagd'); g.tung.mood('jagd'); } h.t2 += dt; }
    if (h.hop !== undefined) { h.hop += dt / .95; const q = Math.min(1, h.hop); h.y = -.5 + 4 * q * (1 - q) * 1.75; h.nick = mix(-.55, .5, q); if (q >= 1) { h.hop = undefined; h.hz = 5 + Math.random() * 4; w.fx.wasser(h.x, 0, h.z, 46, 5, 1.2); g.audio.at('platsch1', h.x, 0, h.z, { vol: .7, ref: 8 }); } }
    else { h.y = damp(h.y, tief, tief < -1 ? 7 : 4, dt); h.nick = damp(h.nick, -.05, 5, dt); if (m === 'vorn' && !this.ev && (h.hz = (h.hz ?? 4) - dt) < 0 && tief > -1 && !(EV[this.ei] && EV[this.ei][0] - b.s < 21) && !K.felsen.some((f) => hyp(f.x - h.x, f.z - h.z) < f.s + 9)) { h.hop = 0; w.fx.wasser(h.x, 0, h.z, 30, 5, 1.1); g.audio.at('platsch0', h.x, 0, h.z, { vol: .6, ref: 8 }); } }
    h.roll = damp(h.roll, 0, 5, dt); h.bz = m === 'vorn' && h.hop === undefined && ab < 3 ? h.bz + dt : 0;
    if (h.y > -1 && h.hop === undefined && Math.random() < dt * 26) w.fx.wasser(h.x + Math.sin(h.yaw) * 1.4, 0, h.z + Math.cos(h.yaw) * 1.4, 2, 2.4, .8);
  }
  feind(dt) {
    const g = this.g, b = this.b, h = this.h, S = g.sahur, T = g.tung, H = g.hai.o, e = this.ev; if (!h.da && !e) { if (H.visible) H.visible = false; return; } h.a = dampA(h.a, b.a, 2.4, dt); const fx = Math.sin(h.a), fz = Math.cos(h.a), rx = -fz, rz = fx, an = (q, v) => [b.x + fx * v + rx * q, b.z + fz * v + rz * q];
    if (e) this.tun(dt, e, an); if (!h.da) return; if (!h.sprung && h.modus !== 'lauer') this.schwimm(dt, an);
    const y = h.y + this.wy(h.x, h.z) * (h.sprung ? 0 : .8), c = g.gfx.camera.position; const quer = h.modus === 'vorn' && !h.sprung; h.dr = damp(h.dr || 0, quer ? .66 * Math.sign(Math.sin(this.t * .55)) : 0, quer ? 2.4 : 8, dt); /* driftet wie ein Jetski, damit man den Hai von der Seite sieht */ H.visible = true; H.position.set(h.x, y, h.z); H.rotation.set(h.nick, h.yaw + h.dr + Math.sin(this.t * 7) * .07 * (h.sprung ? .4 : 1), h.roll - h.dr * .22, 'YXZ'); S.da = true; S.st = 'szene'; S.v = 0; const q = H.localToWorld(V(0, h.ruecken ?? .07, h.sitzZ ?? -.48)); S.x = q.x; S.y = q.y; S.z = q.z;
    // Er schaut dich an, egal wohin der Hai schwimmt
    const schau = h.modus === 'vorn' || h.modus === 'lauer'; h.ty = h.sprung ? h.yaw + h.dreh : schau ? dampA(h.ty, Math.atan2(c.x - S.x, c.z - S.z), 9, dt) : dampA(h.ty, h.yaw, 7, dt); S.yaw = h.ty; const rel = wrapA(h.ty - h.yaw), cr = Math.cos(rel), sr = Math.sin(rel); if (h.voll) { S.yaw = H.rotation.y; T.o.rotation.x = h.nick; T.o.rotation.z = h.roll; } else { T.o.rotation.x = h.nick * .55 * cr + .05 * Math.sin(this.t * 3.1); T.o.rotation.z = h.roll * .6 * cr + h.nick * .5 * sr + .07 * Math.sin(this.t * 2.3); } T.gaze = schau || h.voll ? (this.gz ??= V()).copy(c) : null;
    if (!e && T.poseN !== 'jagd' && !T.clip) T.pose('jagd');
  }
  tun(dt, e, an) {
    const g = this.g, w = g.w, h = this.h, b = this.b, T = g.tung, S = g.sahur, A = g.audio, K = this.K; e.t += dt; const mild = this.max > 9, hart = g.diffId === 'hard';
    // Sein großer Auftritt: quer vor dem Bug vorbei, in Zeitlupe
    if (e.n === 'auftritt') {
      const t0 = 1.25, D = 1.35, k = e.k; if (!e.i) { e.i = 1; T.pose('aus'); T.mood('irre'); } if (e.t < t0) { const q = an(k * mix(8.5, 5.6, e.t / t0), 5.5); if (Math.random() < dt * 40) w.fx.wasser(q[0], 0, q[1], 3, 2.5, .9); this.folge(dt, 1, q[0], .8, q[1]); return; }
      const u1 = clamp((e.t - t0) / D); if (e.i === 1) { e.i = 2; h.da = 1; h.sprung = 1; const q = an(k * 5.6, 5.4); w.fx.wasser(q[0], 0, q[1], 70, 7, 1.5); A.at('platsch0', q[0], 0, q[1], { vol: 1.2, ref: 9 }); A.play('schwimm0', { vol: .7 }); T.pose('jubel', 9); P_(this, null); }
      g.slow = u1 > .16 && u1 < .74 ? .34 : damp(g.slow, 1, 8, this._rdt); const q = an(mix(k * 5.6, -k * 5.8, u1), 5.2 + u1 * 1.6), h1 = 4 * u1 * (1 - u1); h.x = q[0]; h.z = q[1]; h.y = -.6 + h1 * 2.7; h.yaw = b.a + k * mix(1.15, 1.30, u1); h.nick = mix(-.62, .75, u1); h.roll = Math.sin(u1 * TAU) * .12; h.dreh = mix(0, k * 1.1, ss(0, .45, u1)); this.folge(dt, u1 < .9, S.x, S.y + .9, S.z);
      if (u1 >= 1) { h.sprung = null; w.fx.wasser(h.x, 0, h.z, 80, 7, 1.6); A.at('platsch2', h.x, 0, h.z, { vol: 1.2, ref: 9 }); h.vx = Math.sin(b.a) * b.v * 1.1; h.vz = Math.cos(b.a) * b.v * 1.1; h.zq = K.quer(h.x, h.z, b.s + h.vor); h.modus = 'vorn'; h.bz = 0; h.dreh = 0; g.slow = 1; this.ev = null; P_(this, g.sag('f2')); } return;
    }
    // Schläger von vorn: Ringe zeigen, wo sie landen
    if (e.n === 'wurf') {
      if (e.t < .3) return; if (!e.i) e.i = 1; const sp = 1.15, Tf = 1.4, lat = { 1: [0], 2: [-2.7, 2.7], 3: [-3.4, 0, 3.4] }[e.k], ab = e.k === 3 ? .62 : .42, n = e.i - 1; if (n < lat.length && e.t > .3 + n * ab && !e['p' + n]) { e['p' + n] = 1; if (n === 0 || e.k === 3) T.play('wurf', sp * (n ? 1.4 : 1)); g.nach(.83 / (sp * (n ? 1.4 : 1)), () => { if (this.ph !== 'fahrt' || !h.da) return; if (this.gast) { A.at(A.pick('schwung', 4), S.x, S.y + 1.8, S.z, { vol: 1.2, ref: 8 }); return; } const vor = b.v * (Tf + .32), a = b.a + b.w * .35; let q = lat[n]; if (mild && !q) q = (Math.random() < .5 ? -1 : 1) * 3.4; const x = b.x + Math.sin(a) * vor - Math.cos(a) * q, z = b.z + Math.cos(a) * vor + Math.sin(a) * q; this.werfen(S.x, S.y + 2.0, S.z, x, z, Tf); g.mp.sende('bw', [x, z, Tf]); A.at(A.pick('schwung', 4), S.x, S.y + 1.8, S.z, { vol: 1.2, ref: 8 }); }); e.i++; }
      if (e.t > .3 + lat.length * ab + 1.9) this.ev = null; return;
    }
    // Sprung über das Boot: von vorn, mit einer Schraube. Kopfüber zischt er in Zeitlupe über dich weg, wer steht, bekommt ihn ab
    if (e.n === 'sprung') {
      const t0 = hart ? 1.1 : 1.35, D = 1.45, k = e.k, dr = k || (this.spr & 1 ? 1 : -1);
      if (e.t < t0) { const q = e.t / t0, P = an(mix(h.la0, k * 2.0, ss(0, .95, q)), mix(h.vo0, 9.4, ss(.05, 1, q))); h.x = P[0]; h.z = P[1]; h.y = mix(h.y0, -1.15, ss(.1, .8, q)); h.yaw = dampA(h.yaw, b.a + Math.PI * (.999 * ss(.12, .72, q)) * dr, 11, dt); h.nick = damp(h.nick, .12, 4, dt); h.roll = damp(h.roll, dr * .35 * Math.sin(q * Math.PI), 6, dt); if (Math.random() < dt * 60) { const a = Math.random() * TAU; w.fx.wasser(h.x + Math.sin(a) * 1.6, 0, h.z + Math.cos(a) * 1.6, 3, 2.6, .9); } this.folge(dt, q > .35, S.x, S.y + 1.1, S.z); return; }
      const u1 = clamp((e.t - t0) / D);
      if (!e.i) { e.i = 1; h.sprung = 1; h.voll = 1; h.dreh = 0; [e.la, e.vo] = this.quer_(h); e.y0 = h.y; this.schon = D + 1; w.fx.wasser(h.x, 0, h.z, 90, 8, 1.7); A.at('platsch0', h.x, 0, h.z, { vol: 1.4, ref: 9 }); A.play('schwimm0', { vol: .7 }); this.stoss(.4); }
      g.slow = u1 > .16 && u1 < .70 ? (hart ? .55 : .40) : damp(g.slow, 1, 8, this._rdt); const P = an(e.la * (1 - 2 * u1), mix(e.vo, -9.4, u1)); h.x = P[0]; h.z = P[1]; h.y = mix(e.y0, -.9, u1) + 4 * u1 * (1 - u1) * SPH; h.yaw = b.a + Math.PI - Math.atan2(2 * e.la, 18) * .8; h.nick = mix(-.62, .72, u1); h.roll = dr * TAU * ss(.10, .90, u1);
      if (e.i === 1 && u1 > .22) { e.i = 2; T.play('schwung', 1.15); A.play('schwung1', { vol: .8, rate: .8 }); }
      if (u1 > .26 && u1 < .70 && Math.random() < dt * 70) w.fx.p(9, h.x + (Math.random() - .5) * 1.4, h.y - .6, h.z + (Math.random() - .5) * 2, { vx: 0, vy: -.6, vz: 0, g: 9.5, l: .6, s0: .035, s1: .05, a: .7, c: [.9, .97, 1], fo: .5, fi: .02 });
      { const k = ss(.12, .30, u1) * (1 - ss(.56, .72, u1)), c = g.gfx.camera.position; this.bug.p = k * 2.6; Object.assign(this.bug, { x: mix(c.x, S.x, .55), y: mix(c.y, S.y, .35) + .2, z: mix(c.z, S.z, .55) }); }
      this.folge(dt, u1 < .60, S.x, mix(S.y + 1, h.y - .9, ss(.15, .4, u1)), S.z);
      if (e.i === 2 && u1 > .53) { e.i = 3; if (this.dk < .45) { this.dkT = Math.max(this.dkT, .8); if (!mild || Math.random() < .5) this.treffer('hieb'); } else { A.play('schwung3', { vol: 1, rate: .75 }); this.stoss(.5); } }
      if (e.i === 3 && u1 > .72) { e.i = 5; this.warn(0); }
      if (u1 >= 1) { h.sprung = null; h.voll = 0; T.o.rotation.set(0, S.yaw, 0, 'YXZ'); w.fx.wasser(h.x, 0, h.z, 90, 8, 1.7); A.at('platsch2', h.x, 0, h.z, { vol: 1.3, ref: 9 }); this.stoss(.7); this.sx += Math.sin(b.d) * 2.2; this.sz += Math.cos(b.d) * 2.2; g.slow = 1; h.roll = 0; h.vx = Math.sin(b.a) * 2; h.vz = Math.cos(b.a) * 2; h.y = -1.4; this.ev = null; T.pose('jagd'); if (b.s > K.tor - 74) { h.modus = 'hinten'; h.zq = .4; h.zv = -10.5; h.eil = 7; } else { h.modus = 'tauch'; h.tv = -9.4; h.t2 = 0; h.tq = clamp(b.l - (Math.sign(e.la) || dr) * 4.2, -8, 8); } }
    }
  }
  // ---------- Fliegende Schläger
  werfen(x, y, z, tx, tz, T0) { const p = this.pool.find((q) => !q.an); if (!p) return; p.an = 1; this.flieg.push({ p, x, y, z, tx, tz, T: T0, t: 0 }); p.o.visible = p.r.visible = true; const B = this.g.tung.batG; B.visible = false; this.g.nach(.55, () => { B.visible = true; }); }
  schlaeger(dt) {
    const g = this.g, w = g.w, b = this.b; for (const q of this.flieg) { q.t += dt; const k = clamp(q.t / q.T), o = q.p.o, r = q.p.r; if (q.nass) { let d = 1e9; for (const f of [1.6, 0, -1.6]) d = Math.min(d, hyp(b.x + Math.sin(b.a) * f - q.tx, b.z + Math.cos(b.a) * f - q.tz)); o.position.y = this.wy(q.tx, q.tz) - .1; if (Math.random() < dt * 30) w.fx.wasser(q.tx, 0, q.tz, 3, 4, .9); if (d < 1.4) { q.weg = 1; w.fx.splitter(q.tx, .5, q.tz, 14, { v: 5 }); this.treffer('wurf'); } else if (q.t > q.T + .6) { q.weg = 1; if (d < 4.5) this.stoss(.4); } if (q.weg) { q.p.an = 0; o.visible = r.visible = false; } continue; } o.position.set(mix(q.x, q.tx, k), mix(q.y, 0, k) + 4 * k * (1 - k) * 3.6, mix(q.z, q.tz, k)); o.rotation.set(q.t * 13, Math.atan2(q.tx - q.x, q.tz - q.z), 0, 'YXZ'); r.position.set(q.tx, this.wy(q.tx, q.tz) + .16, q.tz); q.p.m.uniforms.uK.value = k; if (k >= 1) { q.nass = 1; r.visible = false; o.rotation.set(.9, o.rotation.y, .3, 'YXZ'); w.fx.wasser(q.tx, 0, q.tz, 46, 6.5, 1.35); g.audio.at('platsch' + (Math.random() * 3 | 0), q.tx, 0, q.tz, { vol: 1, ref: 7 });} } this.flieg = this.flieg.filter((q) => !q.weg);
  }
  // ---------- Das Tor und der Morgen
  *schluss() {
    const g = this.g, A = g.audio, w = g.w, K = this.K, S = g.sahur, T = g.tung, b = this.b, h = this.h, I = g.kahn, P = I.ich; g.slow = 1; this.raeumen(); this.hand = 0; g.hands.o.visible = false; this.hud(0); this.innen = 0; const [tx, tz] = K.torD, nx = -tz, nz = tx, T0 = K.p(K.tor); this.tempo = 10.5; I.sicht(0); h.da = 1; h.sprung = null; h.voll = 0; h.hop = undefined; h.modus = 'hinten'; h.roll = 0; h.ty = h.yaw; h.zq = .4; h.zv = -8.5; h.eil = 14; h.tief = -.3; const q0 = K.p(Math.max(0, b.s - 8.5)); if (hyp(h.x - q0[0], h.z - q0[1]) > 9) { h.x = q0[0]; h.z = q0[1]; } T.batG.visible = true; T.pose('jagd'); T.mood('jagd'); g.musik(null);
    // Kamera an der grünen Boje, das Boot rast vorbei, der Hai bremst
    this.schnitt((dt, s) => { const p = K.p(K.tor + 17, 4.6); this.P.set(p[0], 1.25 + this.wy(p[0], p[1]) * .4, p[1]); const q = s < .75 ? this.lokal(0, .8, 0) : V(h.x, 1.5, h.z); this.Q.lerp(q, s < .05 ? 1 : 1 - Math.exp(-dt * 9)); }, 50); this.Q.copy(this.lokal(0, .8, 0)); yield () => K.nah(h.x, h.z, K.tor, 30) > K.tor + 1.5 || this.s > 1.6;
    A.play('stoff0', { vol: 1, rate: .7 }); A.play('scheppern', { vol: .5, rate: 1.4 }); this.halt = 1; h.sprung = 1; w.fx.wasser(h.x + tx, 0, h.z + tz, 90, 7, 1.6); A.at('platsch0', h.x, 0, h.z, { vol: 1.2, ref: 9 }); const hs = { x: h.x, z: h.z, y: h.y }; this.fl0 = { x: S.x, y: S.y, z: S.z, t: 0 }; this.ab = 1; T.pose('wank', 14); T.mood('schreck'); const zi = K.p(K.tor + 12.5, -.4); let k = 0; g.slow = .5; const halt = (dt) => { h.nick = damp(h.nick, .34, 6, dt); h.y = damp(h.y, -.55, 3, dt); };
    this.ev = null; const alt = this.feind.bind(this); this.feind = (dt) => { halt(dt); const H = g.hai.o; H.visible = true; H.position.set(h.x, h.y + this.wy(h.x, h.z) * .8, h.z); H.rotation.set(h.nick, h.yaw + Math.sin(this.t * 3) * .05, 0, 'YXZ'); }; const r = S.sprich(3, { jetzt: 1, laut: 1.3, max: 400 }); while (k < 1) { k = Math.min(1, k + this.dt / 1.35); S.x = mix(hs.x, zi[0], k); S.z = mix(hs.z, zi[1], k); S.y = mix(this.fl0.y, -.8, k) + Math.sin(k * Math.PI) * 3.4; S.yaw = h.yaw; T.o.rotation.x = k * 7.2; this.Q.set(S.x, S.y + .9, S.z); yield 0; } g.slow = 1; w.fx.wasser(S.x, 0, S.z, 120, 9, 1.9); A.at('platsch1', S.x, 0, S.z, { vol: 1.4, ref: 10 }); this.stoss(.8); S.da = false; T.o.visible = false; yield .7;
    // Der Morgen: Boot vor der Sonne
    g.musik('uke2', .75, .4); this.MO?.stop?.(1.2); this.MO = this.ton('boot', { vol: .3, loop: true, rate: .8, fade: .8 }); this.tempo = 5.2; this.feind = () => { g.hai.o.visible = false; }; this.jubelt = 1; P.pose('jubel'); const py = this.sitz[2]; P.o.position.y = .08 + py; P.o.rotation.y = 0; for (const L of this.leute) { L.q.pose('jubel'); L.q.o.position.y = .08 + L.P[2]; } this.schnitt((dt, s) => { const e = ss(0, 9, s), p = this.lokal(mix(-1.9, 1.5, e), mix(.75, 1.7, e), mix(-6.4, -8.8, e)); this.P.set(p.x, Math.max(p.y, this.wy(p.x, p.z) + .55), p.z); const q = this.lokal(0, 1.15, 9); this.Q.copy(q); }, 42); this.ruck = .5; yield 1.0; let f = P_(this, g.sag('f4')); yield 1.6; this.jubelt = 0; P.pose(this.gast ? 'grill' : 'boot'); P.o.position.y = py; for (const L of this.leute) L.q.o.position.y = L.P[2]; yield () => f.fertig; this.bild(); yield .8;
    // Noch einmal nach hinten: da treibt etwas am Seil
    const L = this.schlepp(); this.schnitt((dt, s) => { const p = this.lokal(.55, 1.05, mix(-1.7, -2.3, ss(0, 4, s))); this.P.copy(p); const q = this.lokal(.05, mix(.10, .42, ss(.4, 3, s)), -6.2); this.Q.copy(q); this.fov = mix(46, 21, ss(.6, 3.4, s)); }, 46); this.ruck = .5; yield 2.6; T.mood('irre'); T.glutT = .4; A.play('knarz2', { vol: 1 }); yield .75; g.musik(null); S.sprich(1, { jetzt: 1, laut: 1.4 }); A.play('tung2', { vol: 1.2, send: .9 }); A.play('trommel0', { vol: .8, rate: .8 }); this.stoss(1); yield .62; g.ui.black(1); yield .9;
  }
  // Er hängt hinten am Seil und schwimmt: Holz geht nicht unter
  schlepp() {
    const g = this.g, w = g.w, S = g.sahur, T = g.tung; S.da = true; S.st = 'szene'; T.o.visible = true; T.stop(); T.pose('tot', 60); T.mood('zu'); T.batG.visible = false; const k = new Kit('seil', 3); k.tube([[0, 0, 0], [0, -.16, .25], [0, -.22, .55], [0, -.12, .85], [0, 0, 1]], .016, 6, 'seil', { t: [1.3, 1.2, 1] }); const M = new THREE.Mesh(bauGeo(k.data()), w.mat2); M.frustumCulled = false; this.dazu(M); const kr = new Kit('schlinge', 4); for (const [y, a] of [[1.40, 0], [1.44, .03], [1.375, -.02]]) kr.tube(Array.from({ length: 25 }, (_, i) => [Math.sin(i / 24 * TAU) * .292, y + a * Math.sin(i / 24 * TAU), Math.cos(i / 24 * TAU) * .292]), .015, 6, 'seil', { t: [1.3, 1.2, 1] }); const rg = new THREE.Group(); rg.matrixAutoUpdate = false; rg.add(new THREE.Mesh(bauGeo(kr.data()), w.mat2)); T.o.add(rg); this.O.push(rg); this.feind = (dt) => { g.hai.o.visible = false; const q = this.lokal(.05, 0, -6.4), y = this.wy(q.x, q.z); S.x = q.x; S.z = q.z; S.y = y - 1.30 + Math.sin(this.t * 1.7) * .035; S.yaw = this.b.a + Math.sin(this.t * .7) * .10; T.o.rotation.x = -.24 + Math.sin(this.t * 1.3) * .05; T.o.rotation.z = Math.sin(this.t * .9) * .09; rg.matrix.copy(T.rig.M[0]); rg.matrixWorldNeedsUpdate = true; const a = this.lokal(.05, .56, -2.2), o = T.o.localToWorld(V(0, 1.40, .30)), d = o.clone().sub(a), l = d.length(); M.position.copy(a); M.rotation.set(Math.asin(clamp(-d.y / l, -1, 1)), Math.atan2(d.x, d.z), 0, 'YXZ'); M.scale.set(1, 1, l); if (Math.random() < this.dt * 8) { const v = this.lokal(.05, 0, -6.05); w.fx.wasser(v.x, y, v.z, 2, 1.1, .45); } }; return M;
  }
  nach() {
    const g = this.g, w = g.w, T = g.tung, I = g.kahn, H = document.getElementById('hud'); H.classList.remove('fahrt'); g.gfx.viewO = null; I.v.visible = false; w.boot.visible = true; I.lampe.visible = false; for (const o of I.ruder) o.visible = false; I.ich.verstecke(); for (const L of this.leute) L.q.verstecke(); this.warn(0); for (const o of I.funk) o.visible = false; T.gaze = null; w.boot.position.copy(this.bp[0]); w.boot.rotation.copy(this.bp[1]); T.o.rotation.set(0, T.o.rotation.y, 0, 'YXZ'); T.batG.visible = true; T.stop(); T.glutT = 0; g.hai.weg(); g.sahur.weg(); g.hands.o.visible = false; g.hands.hold('leer'); for (const W of w.water.U.uWakes.value) W.set(0, 0, 0, 0); g.gfx.U.uFlK.value.z = 0; g.musik(null);
  }
}
const P_ = (S, h) => { if (h) S.rede = h; return h; };
