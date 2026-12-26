// Zusammen spielen: Jeder rechnet seine eigene Insel aus demselben Zufallswert, übertragen wird nur, was jemand tut.
// Tung Tung Tung Sahur rechnet immer der, hinter dem er gerade her ist (wer), die anderen sehen ihn. Im Boot rechnet, wer am Motor sitzt.
import * as THREE from '../lib/three.module.min.js';
import { Netz, neuerCode, nameOk, takt } from './netz.js';
import { Freund } from './freund.js';
import { Szene } from './szene.js';
import { t } from './text.js';
import { TRAGBAR } from './dinge.js';
import { clamp, damp, dampA, wrapA } from './util.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), hyp = Math.hypot, r2 = (v) => Math.round(v * 100) / 100, zahl = (v, d = 0) => (Number.isFinite(v) ? v : d), vek = (a) => V(zahl(a?.[0]), zahl(a?.[1]), zahl(a?.[2]));
export const VERSION = '4', WEB = 'https://mcmess007-wq.github.io/messi.github.io/insel/';
const RUHIG = ['wander', 'steht', 'weg', 'gehtweg', 'such', 'trommel', 'muede', 'gruss'], EIGEN = /^(patronen|verband)/, STIMMEN = new Set(['1', '2', '3', '4', '5', '6', '7', '8', '9', 'c', 'd', 'e', 'f']);

// Alle sehen den Absturz, dann wartet man am Strand aufeinander
class Treffen extends Szene {
  amb = { meer: .3, moewen: .1 };
  constructor(g) { super(g); this.spiel = 1; this.vorbei = 1; }
  vor() { this.g.ui.black(1); this.g.ui.balken(false); this.cam = () => true; }
  *buch() { const g = this.g, K = g.mp; K.fertig.add(K.n.id); K.n.send('da', { E: K.E }); while (K.an) { const L = [...K.F.values()].filter((f) => f.dabei && !K.fertig.has(f.id)); if (!L.length || this.t > 150) break; if (this.t > .8) g.ui.title('', ''), g.ui.toast(t('mp_warte', L.map((f) => K.name(f.id)).join(', ')), 2); yield .3; } }
  tick() { this.g.ui.black(1); }
}

export class Koop {
  constructor(g) {
    this.g = g; this.an = false; this.E = 0; this.F = new Map(); this.stau = []; this.fertig = new Set(); this.fern = false; this.skript = true; this.st = 0; this.mN = 0; this.hat = {}; this.hatVoll = 0; this.aus = new Set(); const q = new URLSearchParams(location.search), lokal = /^(localhost|127\.)/.test(location.hostname);
    this.web = !window.claude && !/claude/.test(location.hostname); // auf der Claude-Seite sind Verbindungen gesperrt
    const N = this.n = new Netz('insel', { version: VERSION, ...(lokal && q.has('mqtt') ? { vermittler: [q.get('mqtt')], ice: [], nurVermittler: q.has('relay') } : {}) });
    N.on('kommt', (p) => this.kommt(p)).on('geht', (p) => this.geht(p.id, this.name(p.id, p.name))).on('liste', () => this.liste()).on('host', () => this.liste())
      .on('los', (m) => this.beginn(m)).on('dabei', (m, v) => { const f = this.F.get(v); if (f) { f.dabei = m?.E === this.E && this.an; f.war = m?.E; } this.liste(); }).on('fort', (m, v) => this.geht(v, this.name(v), 1)).on('will', (m, v) => this.stand(v)).on('da', (m, v) => { if (m?.E === this.E) this.fertig.add(v); })
      .on('w', (m, v) => this.rein(m, v)).on('p', (m, v) => { if (m) this.F.get(v)?.neu(m); }).on('m', (m, v) => this.fremd(m, v)).on('mw', (m) => this.neuerWer(m)).on('b', (m, v) => { if (m?.E === this.E && v === this.fahrer_) { this.bs = m; this.bT = 0; } }).on('l', (m, v) => { const f = this.F.get(v); if (f && m) { f.lehn = clamp(zahl(m.m), -1, 1); f.dk = zahl(m.k); } });
    takt(200, () => { if (document.hidden && this.an) this.nebenher(); else this.nh = 0; }); // Tab im Hintergrund: Die Insel läuft für die anderen weiter
    this.dom = document.createElement('div'); this.dom.id = 'mp'; document.getElementById('ui').prepend(this.dom);
  }
  nebenher() { const g = this.g, n = performance.now(), s = Math.min(1, this.nh ? (n - this.nh) / 1000 : .2); this.nh = n; const k = g.blind; g.blind = true; try { for (let q = s; q > .01; q -= .05) g.tick(Math.min(.05, q)); } finally { g.blind = k; } g.last = performance.now(); }
  // Eigene Hänger an den Funktionen, die andere mitbekommen müssen
  bau() { const T = this.g.tung, m = T.mood.bind(T), p = T.play.bind(T); T.mood = (n) => { this.mood = n; m(n); }; T.play = (n, sp = 1) => { if (this.fuehrt) this.sende('tp', [n, sp]); return p(n, sp); }; }
  name(id, d = '?') { if (id === this.n.id) return this.n.name; return this.n.peers.get(id)?.name || d; }
  // hat: Was gerade ein Freund trägt (Art → wer). Eigenes steht in dinge.I
  get motor() { return this.hat.motor || null; }
  set motor(v) { this.hat.motor = v; }
  // Freunde, die in derselben Runde sind; leben = laufen gerade herum
  get da0() { return [...this.F.values()].filter((f) => f.da); }
  get leben() { return this.da0.filter((f) => f.s === 0); }
  get uebrig() { return this.da0.filter((f) => f.s !== 2 && !f.o); }
  get runde() { return this.n.alle.filter((p) => p.ich || this.F.get(p.id)?.dabei); }
  // Wer in dieser Runde am längsten dabei ist, entscheidet, wenn sonst niemand zuständig ist
  get leiter() { return this.runde[0]?.id; }
  get ich() { return this.n.id; }

  // ---------- Raum ----------
  kommt(p) { if (!this.F.has(p.id)) { this.F.set(p.id, new Freund(this.g, p.id, this)); this.g.audio.play('ui', { vol: .6, bus: 'ui' }); if (this.an) { this.n.send('dabei', { E: this.E }, p.id); if (this.leiter === this.ich) this.stand(p.id); } } this.liste(); }
  geht(id, name, nurRunde) { const f = this.F.get(id); if (!f) return; const war = f.dabei, bes = this.besitzer === id; if (this.an && war) { const A = Object.keys(this.hat).filter((a) => this.hat[a] === id); if (A.length) { for (const a of A) this.hat[a] = null; if (this.runde.find((p) => p.id !== id)?.id === this.ich) { const D = this.g.dinge, P = D.plaetze(f.x, f.y, f.z, A.length); A.forEach((a, i) => { if (a === 'motor') { this.ablegen(P[i]); this.sende('mab', P[i]); } }); const L = A.map((a, i) => [a, ...P[i], a === 'kanister' ? this.hatVoll : 0]).filter((q) => q[0] !== 'motor'); D.fallen(L); if (L.length) this.sende('fall', L); } } this.sagAn(t('mp_weg', name)); } f.dabei = false; f.war = -1; this.fertig.delete(id); if (nurRunde) f.aus(); else { f.weg(); this.F.delete(id); } if (this.an && war && bes && !this.skript && this.leiter === this.ich) this.uebernehmen(); this.liste(); }
  liste() { this.g.ui.raumListe?.(); }
  sagAn(s, d = 4) { if (['play', 'pause', 'karte'].includes(this.g.state)) this.g.ui.hint(s, d); }
  async auf(name) { return this.rein0(neuerCode(), name, true); }
  async rein0(code, name, neu) { const r = await this.n.join(code, name, neu); if (r === 'ok') { this.g.save.name = nameOk(name); this.g.store(); history.replaceState(null, '', '#' + this.n.code); } return r; }
  raus() { if (this.n.an) history.replaceState(null, '', location.pathname + location.search); this.an = false; this.n.leave(); for (const f of this.F.values()) f.weg(); this.F.clear(); this.stau = []; }
  // Nur die Runde verlassen, der Raum bleibt
  fort() { if (!this.an) return; this.an = false; this.szene = false; this.n.send('fort', 0); for (const f of this.F.values()) { f.aus(); f.dabei = false; } }
  get link() { return location.origin + location.pathname + '#' + this.n.code; }
  // Läuft im Raum gerade eine Runde ohne mich?
  get laeuft() { return !this.an && [...this.F.values()].some((f) => f.war > 0); }
  einsteigen() { const f = [...this.F.values()].find((q) => q.war > 0); if (f) this.n.send('will', 0, f.id); }
  // Startet für alle (nur der Gastgeber). alt: gespeicherter gemeinsamer Stand
  start(diff, alt, erneut) { const g = this.g, s = alt && g.save.mrun, E = Math.max(this.E, ...[...this.F.values()].map((f) => Math.max(f.E, f.war || 0))) + 1, m = s ? { E, diff: s.diff, seed: s.seed, gift: s.gift, x: s } : { E, diff, seed: g.opts.seed || g.andereOrte(), gift: g.pralinen(), giftW: g.gift1 ? 1 : 0, erneut: erneut ? 1 : 0 }; g.gift1 = false; this.n.send('los', m); this.beginn(m); }
  // Stand für jemanden, der später dazukommt
  stand(an) { const g = this.g; if (!this.an || g.state === 'ende' || g.state === 'tot') return; this.n.send('los', { E: this.E, diff: g.diffId, seed: g.seed, gift: g.gift, spaet: 1, x: this.skript ? null : this.sichern(1), wer: this.wer, mN: this.mN, hat: { ...this.hat, ...Object.fromEntries([...TRAGBAR, 'motor'].filter((a) => g.dinge.I[a]).map((a) => [a, this.ich])) }, hatVoll: g.dinge.I.kanister ? g.dinge.I.voll : this.hatVoll }, an); }
  // Zum Weiterspielen (nicht spaet) liegt alles, was gerade jemand trägt, am Lagerfeuer, an dem alle aufwachen
  sichern(spaet) { const g = this.g, D = g.dinge, s = D.stand(); if (!spaet) { const A = [...TRAGBAR, 'motor'].filter((a) => D.I[a] || this.hat[a]), P = A.length ? D.plaetze(g.cp.x, g.w.col.ground(g.cp.x, g.cp.z, 99, 0), g.cp.z, A.length) : []; A.forEach((a, i) => { if (a === 'motor') s.Z.mWo = P[i]; else s.Z.los[a] = [...P[i], a === 'kanister' ? (D.I.kanister ? D.I.voll : this.hatVoll) : a === 'flinte' && D.I.flinte ? [D.I.mag, D.I.patr] : 0]; }); } for (const k of [...TRAGBAR, 'motor', 'voll', 'mag', 'patr', 'kokos']) s.I[k] = 0; s.Z.weg = s.Z.weg.filter((id) => !EIGEN.test(id)); return { diff: g.diffId, seed: g.seed, gift: g.gift, time: Math.round(g.time), cp: g.cp, ding: s, gesagt: g.gesagt, gesehen: g.gesehen, tag: g.tag, schaden: g.sahur.schaden, feuer: D.feuer.map(Math.round) }; }
  beginn(m) {
    if (!m || !['normal', 'hard', 'explore'].includes(m.diff) || !Number.isFinite(m.seed) || !(m.E > 0) || (this.an && m.E <= this.E)) return; const g = this.g; if (g.state === 'boot') return; if (this.an) { this.an = false; for (const f of this.F.values()) { f.aus(); f.dabei = false; } } if (g.state !== 'menu') g.toMenu(); this.aus.clear(); this.an = true; this.E = m.E; this.fertig.clear(); this.stau = []; this.skript = true; this.st = 0; this.snap = null; this.snT = 0; this.wer = m.wer || null; this.mN = zahl(m.mN); this.hat = {}; this.hatVoll = 0; this.fahrer = null; this.boot = null; this.bs = null; this.kam = null; this.szene = false; this.wT = -99; this.klo = false; this.draus = false; this.samT = 0;
    for (const p of this.n.peers.values()) { const f = this.F.get(p.id); if (f && (!m.spaet || f.war === m.E)) f.dabei = true; } this.n.send('dabei', { E: m.E }); g.ui.raumZu(); g.koopNeu(m);
  }
  // Ab hier gehört die Insel allen: Aufgestautes nachholen
  bereit() { if (!this.an || !this.skript) return; this.skript = false; for (const q of this.stau.splice(0)) if (q.E === this.E) this.tu(q.a, q.d, q.v); }
  treffen() { this.g.start(new Treffen(this.g), () => this.g.anfang()); }
  // Mein Startplatz neben den anderen
  platz(x, z) { const i = this.runde.findIndex((p) => p.id === this.ich), g = this.g; if (!this.an || i < 1) return [x, z]; for (const r of [1.3, 1.8, 2.4, 3]) for (let k = 0; k < 6; k++) { const a = i * 1.257 + k * 1.05, X = x + Math.sin(a) * r, Z = z + Math.cos(a) * r; if (g.w.nav.free(X, Z) && Math.abs(g.w.ter.h(X, Z) - g.w.ter.h(x, z)) < .7) return [X, Z]; } return [x, z]; }

  // ---------- Was jemand tut ----------
  sende(a, d) { if (this.an && !this.fern) this.n.send('w', { E: this.E, a, d }); }
  // nur an den, der ihn gerade rechnet
  zu(a, d) { if (this.an && !this.fern) this.n.send('w', { E: this.E, a, d }, this.besitzer); }
  rein(m, v) { if (!this.an || !m || typeof m.a !== 'string' || !(m.E >= this.E)) return; if (m.E > this.E || this.skript) { if (this.stau.length < 600) this.stau.push({ ...m, v }); return; } this.tu(m.a, m.d, v); }
  tu(a, d, v) { const f = this['t_' + a]; if (!f || (this.szene && !/^b/.test(a))) return; const vor = this.fern; this.fern = true; try { f.call(this, d, v); } catch (e) { console.error('Koop', a, e); } finally { this.fern = vor; } }
  gefunden(v, art) { this.sagAn(t('mp_fund', this.name(v), t('i_' + art)), 4); }
  t_nimm({ id, art }, v) {
    const g = this.g, D = g.dinge, I = D.I, f = D.fund.find((q) => q.id === id); if (f) { D.weg(f); if (!f.lose) D.Z.weg.push(id); } if (TRAGBAR.includes(art)) { if (I[art] && !(v < this.ich)) return; /* beide gleichzeitig zugegriffen: einer behält es */ if (I[art]) { I[art] = 0; if (art === 'kanister') I.voll = 0; if (art === 'flinte') I.mag = I.patr = 0; if (D.sel === art) D.sel = 'leer'; } if (art === 'kanister') this.hatVoll = f?.ex ? 1 : 0; const alt = !!D.Z.los[art] || f?.lose; delete D.Z.los[art]; this.hat[art] = v; if (!alt && art !== 'flinte') g.funk({ tape: 'b5', kanister: 'b3', schluessel: 'g2', schachtel: 'p1' }[art]); } else if (art === 'motor') { if (I.motor && v < this.ich) { I.motor = 0; g.player.schwer = false; } D.Z.mWo = null; this.motor = v; g.funk('b2', { einmal: 1 }); } else if (art === 'mini') { I.mini++; g.audio.play('glitzer', { vol: .4, rate: 1.2 }); g.ui.hint(I.mini >= 8 ? t('h_minialle') : t('h_mini', I.mini), 3.5); return; } else return; this.gefunden(v, art); g.neuesZiel(); g.merken();
  }
  ablegen(p) { const D = this.g.dinge; D.fund.filter((f) => f.id === 'mlos').forEach((f) => D.weg(f)); D.Z.mWo = p.map((q) => zahl(q)); D.motorHin(...D.Z.mWo); }
  t_mab(p, v) { if (!Array.isArray(p)) return; this.motor = null; this.ablegen(p); this.g.merken(); }
  t_fall(L, v) { if (!Array.isArray(L)) return; const F = L.filter((q) => Array.isArray(q) && TRAGBAR.includes(q[0]) && [1, 2, 3].every((i) => Number.isFinite(q[i]))); for (const q of F) this.hat[q[0]] = null; this.g.dinge.fallen(F); if (F.length) this.sagAn(t('mp_fall', this.name(v), F.map((q) => t('i_' + q[0])).join(', ')), 5); this.g.neuesZiel(); this.g.merken(); }
  t_karte(d, v) { const g = this.g, D = g.dinge; if (D.I.karte) return; D.I.karte = 1; g.w.pr.karte?.forEach((o) => { o.visible = false; }); g.audio.play('karte', { vol: .7 }); this.sagAn(t('mp_karte', this.name(v)), 5); g.neuesZiel(); g.merken(); }
  t_teil(k, v) { const g = this.g, D = g.dinge, { I, Z } = D; if (!['loch', 'motor', 'tank'].includes(k) || Z[k]) return; Z[k] = 1; if (k === 'loch') this.hat.tape = null; if (k === 'tank') { this.hat.kanister = null; this.hatVoll = 0; } if (k === 'motor') { this.motor = null; Z.mWo = null; } D.fertigTeil(); this.sagAn(t('mp_teil', this.name(v), t({ loch: 'i_tape', motor: 'i_motor', tank: 'z_benzin' }[k]), 3 - D.fehlt().length), 5); }
  t_voll() { const g = this.g; this.hatVoll = 1; g.funk('b4'); g.neuesZiel(); }
  t_g1() { this.g.funk('g1', { einmal: 1 }); this.g.neuesZiel(); }
  t_schrank(d, v) { const g = this.g, D = g.dinge; this.hat.schluessel = null; if (D.Z.schrank) return; D.sperrAuf(); this.sagAn(t('mp_schrank', this.name(v)), 5); }
  t_gen() { const g = this.g; if (!g.dinge.Z.gen) { g.dinge.strom(1); g.ui.hint(t('h_licht'), 5); } }
  t_graben() { this.g.dinge.Z.graben = 1; }
  t_truhe() { const D = this.g.dinge; if (!D.Z.truhe) D.truheAuf(); }
  t_sicht(id) { const Z = this.g.dinge.Z; if (typeof id === 'string' && !Z.sicht.includes(id)) Z.sicht.push(id); }
  t_feuer(i) { const D = this.g.dinge; if (this.g.w.O.fires[i]) D.zuend(i); }
  t_trom(i) { const D = this.g.dinge; if (this.g.w.O.drums[i]) { D.kalt[i] = 0; D.trommeln(i, 1); } }
  t_wurf({ p, v, k }) { this.g.dinge.fliegt(vek(p), vek(v), String(k), true); }
  t_knall([x, y, z]) { const g = this.g; g.audio.at('schuss0', zahl(x), zahl(y), zahl(z), { vol: 1.2, ref: 14, max: 300, send: .8 }); g.w.flash(x, y, z, [1, .72, .38], 24 * g.set.flash, 14, .09); g.w.fx.blitz(x, y, z, .5); }
  t_ko(art, v) { const f = this.F.get(v); if (!f) return; this.sagAn(t({ hai: 'mp_kohai', homerun: 'mp_ko1', klo: 'mp_ko2', moewen: 'mp_ko3' }[art] || 'mp_ko', this.name(v)), 5); if (['homerun', 'klo', 'moewen'].includes(art)) f.sterbe(art); this.g.audio.at('bonk', f.x, f.y + 1.2, f.z, { vol: 1, ref: 8, max: 160 }); }
  // Den Klo-Song hört die ganze Insel, aus Richtung Klo
  t_lied(p) { if (Array.isArray(p)) this.g.sag('sk0', { x: zahl(p[0]), y: zahl(p[1]), z: zahl(p[2]), laut: 1.15, ref: 60, max: 900, jetzt: 1 }); }
  t_ruf_(d, v) { const f = this.F.get(v); if (f) { f.ruft = 5; this.g.audio.at('pfiff', f.x, f.y + 1.6, f.z, { vol: 1.2, ref: 12, max: 260, send: .6 }); } }
  // Pfeifen: die anderen sehen kurz deinen Namen
  rufen() { const g = this.g; if (!this.an || this.wT > g.rt) return; this.wT = g.rt + 1.6; g.audio.play('pfiff', { vol: .5 }); this.sende('ruf_', 0); g.sahur.horch(g.player.x, g.player.z, 26); }
  // Sein Gerede, seine Schläge
  t_spr({ id, l, m }) { const S = this.g.sahur; if (STIMMEN.has(String(id))) S.sprich(id, { jetzt: 1, laut: clamp(zahl(l, 1), .2, 1.5), max: clamp(zahl(m, 90), 20, 400) }); }
  t_rf(n) { if ([1, 2, 3].includes(n)) this.g.sahur.rufFern(n); }
  t_lt([n, o]) { if (typeof n === 'string') this.g.sahur.laut(n, o || {}); }
  t_tp([n, sp]) { try { this.g.tung.play(n, zahl(sp, 1)); } catch (e) { /* unbekannte Bewegung */ } }
  t_loch([p, r]) { this.g.tung.hit(vek(p), zahl(r, .08)); }
  // An den Besitzer: Lärm, Kokosnuss, Schuss
  t_ho([x, z, r, l]) { this.fern = false; if (this.mein) this.g.sahur.horch(zahl(x), zahl(z), zahl(r), l); }
  t_kk(p, v) { const S = this.g.sahur; if (!this.mein || !S.da) return; this.fern = false; S.kokos(vek(p)); this.gibAn(v, ['benommen']); }
  t_sc([n, k, p, d], v) { const S = this.g.sahur; if (!this.mein || !S.da) return; this.fern = false; S.schuss(clamp(zahl(n), 0, 2), !!k, vek(p), vek(d)); this.gibAn(v, ['treffer', 'knie']); }
  gibAn(v, L) { const f = this.F.get(v); if (f?.da && f.s === 0 && L.includes(this.g.sahur.st)) this.gib(v, this.monStand()); }
  // Ventil: Enden gelten für alle
  t_los(d, v) { this.g.losJetzt(v); }
  t_holz([p, d, a, s]) { this.g.holz(vek(p), vek(d), { von: vek(a), s }); }
  t_ehe([x, z, s]) { this.g.ehe({ x: zahl(x), z: zahl(z), s }); }
  t_bph([p, c]) { if (!this.boot) this.boot = {}; this.boot[p] = (this.boot[p] || 0) + 1; if (p === 'aus') { const S = this.g.szene; if (S?.gast) S.kentern(zahl(c, 10)); } }
  t_bzug() { this.g.szene?.zugFern?.(); }
  t_bev([n, k]) { const S = this.g.szene; if (S?.gast && ['auftritt', 'wurf', 'sprung'].includes(n)) { S.ei = Math.max(0, S.ei) + 1; S.los(n, zahl(k)); } }
  t_bw([x, z, T0]) { const S = this.g.szene, s = this.g.sahur; if (S?.gast) S.werfen(s.x, s.y + 2, s.z, zahl(x), zahl(z), zahl(T0, 1.4)); }
  t_btr([a, h]) { const S = this.g.szene; if (S?.gast) S.getroffen_(a, zahl(h)); }
  t_bhieb() { const S = this.g.szene; if (S && this.fahrer_ === this.ich && S.treffer) { this.fern = false; S.treffer('hieb'); } }

  // ---------- Zusammenkommen ----------
  // Fürs Boot müssen alle da sein. Nach einer Minute geht es auch ohne, dann werden die anderen mitgenommen
  sammeln(x, z, r) { const g = this.g, L = this.da0.filter((f) => f.s !== 1 && f.s !== 2 && f.d(x, z) > r); if (!this.an || !L.length) return true; if (this.samT && g.time - this.samT > 60) return true; if (!this.samT) this.samT = g.time; g.ui.hint(t('mp_fehlt', L.map((f) => this.name(f.id)).join(', ')), 5); return false; }
  belegt(h) { const i = this.g.w.O.hides.indexOf(h); return this.an && this.da0.some((f) => f.h === i); }
  // Lagerfeuer zum Aufwachen: eins, das schon einmal gebrannt hat und möglichst nah an den anderen liegt
  feuerBei() { const g = this.g, L = this.uebrig; if (!this.an || !L.length) return g.cp; let b = g.cp.i, bs = 1e9; g.w.O.fires.forEach((F, i) => { if (i !== g.cp.i && !g.gesagt['cp' + i]) return; const s = Math.min(...L.map((f) => f.d(F.x, F.z))); if (s < bs) { bs = s; b = i; } }); return b === g.cp.i ? g.cp : (g.cp = g.lager(b)); }
  // Wer draußen ist, schaut den anderen über die Schulter, bis es alle erwischt hat (den letzten Film sieht man noch mit)
  *zuschauen() {
    const g = this.g, w = g.w, L = () => this.da0.filter((f) => f.s !== 2 && !this.aus.has(f.id)); let f = null, a = 0, n = 0; if (!this.uebrig.length) return; this.st = 2;
    this.kam = (c, dt) => { if (!f || !L().includes(f)) { f = this.uebrig[0] || L()[0]; if (f) a = f.w; } if (!f) return; a = dampA(a, f.w, 2.5, dt); const sx = Math.sin(a), sz = Math.cos(a), y = f.y + 2.05, k = w.col.ray(f.x, y, f.z, f.x + sx * 3, y + .3, f.z + sz * 3), d = Math.max(.5, 3 * k - .2); c.position.set(f.x + sx * d, Math.max(y + .1 * d, w.ter.h(f.x + sx * d, f.z + sz * d) + .4), f.z + sz * d); c.rotation.set(-.16, a, 0, 'YXZ'); c.updateMatrixWorld(); g.player.cy = a; g.gfx.U.uFlK.value.z = 0; };
    g.gfx.cut(); g.ui.black(0); g.gfx.look.blur = 0; while (L().length) { if ((n -= g._dt) < 0 && f) { n = 1; g.ui.hint(t('mp_schau', this.name(f.id)), 1.6); } yield 0; } g.ui.hint(''); g.ui.black(1); this.kam = null; this.st = 0;
  }
  // Alle erwischt: Sobald jeder seinen Film fertig hat, startet einer die neue Runde für alle, mit neuen Fundorten
  t_tot(d, v) { this.aus.add(v); }
  vorbei() {
    const g = this.g, E = this.E; let n = 0; this.st = 0; this.sende('tot', 0); clearInterval(this.neuT); this.neuT = setInterval(() => { if (!this.an || this.E !== E || g.state !== 'tot') { clearInterval(this.neuT); return; } n++; const alle = this.da0.every((f) => this.aus.has(f.id)); if (n < 6 || !alle && n < 30 || this.leiter !== this.ich) return; clearInterval(this.neuT); this.start(g.diffId, 0, 1); }, 1000);
  }

  // ---------- Bild für Bild ----------
  update(dt) {
    if (!this.an) return; const g = this.g, p = g.player, D = g.dinge; this.bT = (this.bT || 0) + dt; for (const f of this.F.values()) f.update(dt); if (this.szL && !this.g.szene?.still) this.figurenTick(dt); this.klo = this.da0.some((f) => f.h >= 0 && g.w.O.hides[f.h]?.art === 'klo');
    const im = ['play', 'pause', 'karte', 'cut'].includes(g.state); this.pT = (this.pT || 0) - dt; if (this.pT > 0 || !im) return; this.pT = 1 / 14; if (this.szene) { const S = g.szene; if (S?.funkBoot) S.funkBoot(this.n, this.E); return; }
    if (g.szene?.intro || g.szene instanceof Treffen) return; const s = this.st || (p.hid?.still ? 1 : g.state === 'cut' && !g.hinter ? 3 : 0); this.n.flink('p', { E: this.E, x: r2(p.x), y: r2(p.y), z: r2(p.z), w: r2(wrapA(p.yaw)), n: r2(p.pitch), c: r2(p.cr), r: p.run && p.speed > 4 ? 1 : 0, l: p.lamp && !p.lampAus ? 1 : 0, h: p.hid?.art ? g.w.O.hides.findIndex((h) => h.art === p.hid.art && hyp(h.x - p.hid.x, h.z - p.hid.z) < .1) : -1, s, o: this.draus ? 1 : 0, g: D.I.motor ? 'motor' : D.sel === 'leer' ? '' : D.sel, sw: p.swim ? 1 : 0 });
    if (this.skript) return; if (this.mein) this.n.flink('m', this.monStand()); this.uT = (this.uT || 0) + 1 / 14; if (this.uT > .4) { this.uT = 0; if (this.mein) this.weitergeben(s); else if (this.snT > 4 && this.runde.find((q) => q.ich || (this.F.get(q.id)?.zeit ?? 9) < 4)?.ich && (this.F.get(this.besitzer)?.zeit ?? 9) > 4) this.uebernehmen(); } if (g.input.pressed('KeyT') && g.state === 'play') this.rufen();
  }

  // Wer am Motor sitzt
  get fahrer_() { return this.fahrer && (this.fahrer === this.ich || this.F.get(this.fahrer)?.dabei) ? this.fahrer : this.leiter; }
  // ---------- Er gehört allen ----------
  get besitzer() { return this.wer && (this.wer === this.ich || this.F.get(this.wer)?.dabei) ? this.wer : this.leiter; }
  get mein() { return !this.an || this.skript || this.besitzer === this.ich; }
  // Rechne ich ihn gerade für die anderen?
  get fuehrt() { return this.an && !this.fern && !this.skript && !this.szene && this.g.sahur?.da && this.mein; }
  get mehr() { return this.an ? 1 + .4 * (this.runde.length - 1) : 1; }
  monStand() { const S = this.g.sahur, T = this.g.tung; return { E: this.E, n: this.mN, da: S.da ? 1 : 0, s: S.st, x: r2(S.x), z: r2(S.z), w: r2(wrapA(S.yaw)), v: r2(S.v), h: S.hatz ? 1 : 0, wa: S.warum, hz: r2(S.hzT || 0), hm: r2(S.hzMax || 0), ru: r2(S.ruhe), rf: S.rufe, rt: r2(S.rufT), sd: r2(S.schaden), ko: S.kontakte || 0, t: r2(S.t), b: r2(S.bT || S.tT || 0), kT: r2(S.kT || 0), tx: r2(S.tx || S.lx || S.x), tz: r2(S.tz || S.lz || S.z), p: [T.poseN, T.poseK], mo: this.mood, f: [r2(T.sink), r2(T.dance), r2(T.herz), r2(T.nod), r2(T.turn || 0)], g: T.gaze ? 1 : 0 }; }
  fremd(m, v) { if (!m || m.E !== this.E || v !== this.besitzer || m.n < this.mN || v === this.ich) return; this.mN = m.n; this.snap = m; this.snT = 0; }
  // Er wechselt nur in ruhigen Momenten zum Nächsten. Mitten in der Jagd nur, wenn ihm jemand anders direkt vor die Nase läuft
  weitergeben(ichS) {
    const S = this.g.sahur, L = this.leben; if (!S.da || !L.length || S.st === 'szene' || S.st === 'schlag' && S.t < 1.1) return; let b = null, bd = 1e9; for (const f of L) { const d = f.d(S.x, S.z) + (f.h >= 0 ? 8 : 0); if (d < bd) { bd = d; b = f; } } const z = this.monStand();
    if (ichS) { this.gib(b.id, { ...z, s: 'weg', h: 0, rf: 0, ru: Math.max(S.ruhe, S.D.pause + 5) }); return; } const nah = L.find((f) => f.hand === 'schachtel' && f.d(S.x, S.z) < 16); if (nah && !['liebe', 'knie', 'tot', 'schlag'].includes(S.st) && this.g.held !== 'schachtel') { this.gib(nah.id, { ...z, h: 0, s: 'steht' }); return; } const d = S.dist() + (this.g.player.hid ? 8 : 0);
    if (RUHIG.includes(S.st) && !S.hatz) { if (bd < d - 4) this.gib(b.id, z); } else if (S.st === 'jagd' && S.hatz && !(S.vs > 0) && this.g.rt - (this.gabT || -9) > 5 && b.h < 0 && bd < 8 && bd < d * .55 && !this.g.dinge.brennt(b.x, b.z, 7)) this.gib(b.id, z);
  }
  gib(id, z) { const S = this.g.sahur, h = S.hatz; this.wer = id; z.n = ++this.mN; this.gabT = this.g.rt; this.snap = z; this.snT = 0; this.n.send('mw', { E: this.E, n: this.mN, wer: id, z }); if (h) { S.hatz = 0; this.g.onJagd(0); } S.T.gaze = null; S.sz = S.wz = null; }
  neuerWer(m) { if (!m || m.E !== this.E || !(m.n > this.mN)) return; const S = this.g.sahur, h = S.hatz; this.mN = m.n; this.wer = m.wer; this.snap = m.z; this.snT = 0; if (this.skript) return; if (m.wer === this.ich) this.annehmen(m.z); else if (h) { S.hatz = 0; this.g.onJagd(0); } }
  uebernehmen() { const z = this.snap; this.wer = this.ich; this.mN++; this.n.send('mw', { E: this.E, n: this.mN, wer: this.ich, z }); this.annehmen(z); }
  annehmen(z) {
    const g = this.g, S = g.sahur, T = g.tung; if (this.skript || this.szene) return; this.gabT = g.rt; if (!z?.da) { g.kommt(35, 60, 14); return; } if (!S.da) S.neu(z.x, z.z, zahl(z.w)); S.fern = 0; T.sink = 0; T.gaze = null; S.wz = S.sz = S.pfad = null; S.merk = 0; S.jagt = 0; S.ruhe = zahl(z.ru); S.rufe = zahl(z.rf); S.rufT = zahl(z.rt, 20); S.schaden = zahl(z.sd); S.kontakte = zahl(z.ko); S.hzT = zahl(z.hz); S.hzMax = zahl(z.hm) || S.D.hatz; S.hatz = 0; S.vs = 0; g.rufAn = g.kontaktAn = true; const s = z.s, t0 = zahl(z.t);
    if (s === 'knie') { S.geh('knie', { kT: zahl(z.kT), kG: 1 }); return; } if (s === 'benommen' || s === 'treffer') { S.hatz = z.h; S.warum = z.wa; S.geh(s, { t: 0, bT: zahl(z.b, 1), tT: zahl(z.b, .8), war: z.h }); S.t = t0; if (z.h) g.onJagd(1, 'freund'); return; }
    if (z.h) { S.hatz = 1; S.vs = .8; S.vsA = 0; S.geh('jagd', { warum: z.wa, weit: 0, angesagt: 0, gesehen: g.time, frueh: 1 }); S.spur(); T.mood('jagd'); g.onJagd(1, 'freund'); return; } if (s === 'such' || s === 'trommel') { S.geh('such', { sN: 0, sMax: 8, lx: zahl(z.tx, S.x), lz: zahl(z.tz, S.z) }); return; } S.geh(['wander', 'weg'].includes(s) ? s : 'steht', { sT: 1.5 });
  }
  // Fremde Bewegungen nachzeichnen
  zeig(dt) {
    const g = this.g, S = g.sahur, T = S.T, z = this.snap; this.snT += dt; const jagt = !!(z?.da && z.h); S.rot = damp(S.rot, jagt ? (z.wa !== 'kontakt' ? 1 : .35) : 0, jagt ? 1.1 : .5, dt); S.jagt = jagt ? this.besitzer : 0; if (!z?.da) { if (S.da) S.weg(); S.rufe = 0; return; }
    if (!S.da || hyp(z.x - S.x, z.z - S.z) > 9) { const v = !S.da; S.da = true; T.o.visible = true; S.x = z.x; S.z = z.z; S.yaw = zahl(z.w); S.y = g.w.col.ground(S.x, S.z, 99, 0); if (v) { T.stop(); T.sit = 0; } } const e = Math.min(.25, this.snT), k = 1 - Math.exp(-dt * 9), v = zahl(z.v), w = zahl(z.w); S.x += (z.x + Math.sin(w) * v * e - S.x) * k; S.z += (z.z + Math.cos(w) * v * e - S.z) * k; S.yaw = dampA(S.yaw, w, 9, dt); S.v = damp(S.v, v, 8, dt); S.t += dt; if (S.st !== z.s) { S.st = z.s; S.t = 0; } S.hatz = 0; S.rufe = zahl(z.rf); S.schaden = zahl(z.sd);
    if (T.poseN !== z.p?.[0] && Array.isArray(z.p)) T.pose(z.p[0], zahl(z.p[1], 7)); if (this.mood !== z.mo && z.mo) T.mood(z.mo); const f = Array.isArray(z.f) ? z.f : []; T.sink = damp(T.sink, zahl(f[0]), 9, dt); T.dance = damp(T.dance, zahl(f[1]), 6, dt); T.herz = damp(T.herz, zahl(f[2]), 5, dt); T.nod = damp(T.nod, zahl(f[3]), 8, dt); T.turn = zahl(f[4]); const F = this.F.get(this.besitzer); T.gaze = z.g && F?.da ? (this._gz ??= V()).set(F.x, F.y + 1.55, F.z) : null; if (S.st === 'liebe' && Math.random() < dt * 2.2) g.w.fx.herzen(S.x, S.y + 2.1, S.z, 1);
    S.y = damp(S.y, g.w.col.ground(S.x, S.z, S.y + (Math.abs(g.w.ter.h(S.x, S.z) - S.y) > 3 ? 99 : 0), .8), 12, dt); S.zeig(dt, S.dist());
  }

  // ---------- Gemeinsame Szenen ----------
  // Alles abbrechen, was mich gerade festhält, damit die Szene für alle gleichzeitig läuft
  vorSzene() { const g = this.g, p = g.player, L = g.gfx.look; if (!this.an) return; this.szene = true; g.hinterZu?.(); if (g.szene) { const S = g.szene; g.szene = null; g.szF = null; S.ende?.(); } g.leerlauf(); g.kot = false; this.kam = null; this.st = 0; g.dinge.I.motor = 0; g.dinge.kloZu = 0; p.hid = null; p.sperre = 0; p.lookLock = false; p.tilt = 0; p.schwer = false; L.lid = L.blur = L.red = L.flash = 0; g.ui.title(''); g.ui.black(0); g.ui.rotRand(0); g.ui.hint(''); g.ui.prompt(null); g.sahur.hatz = 0; g.sahur.jagt = 0; for (const f of this.F.values()) f.aus(); }
  // Freunde an feste Plätze einer Filmszene stellen: [x, y, z, Blickrichtung, Haltung, Gegenstand]. hops = im Takt hüpfen
  figurenBei(L, hops = 0) { const R = this.an ? this.runde.filter((p) => !p.ich).map((p) => this.F.get(p.id)).filter(Boolean) : []; this.szL = []; L.forEach(([x, y, z, a, pose, o], i) => { const f = R[i]; if (o) o.visible = !!f; if (!f) return; if (!f.fig) f.bau(); const q = f.fig; for (const n in q.ding) q.ding[n].visible = false; q.gang = 0; q.szene(null, x, y, z, a, pose); q.kz = [0, pose === 'grill' ? .25 : 0]; this.szL.push({ q, y, hops, i }); }); }
  figurenAus() { for (const { q } of this.szL || []) q.verstecke(); this.szL = null; }
  figurenTick(dt) { const n = this.g.szene?.t || 0; for (const { q, y, hops, i } of this.szL) { if (hops) q.o.position.y = y + Math.abs(Math.sin(n * hops + i * 1.3)) * .11; q.update(dt); } }
}
