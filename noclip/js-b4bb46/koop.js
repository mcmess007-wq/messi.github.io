// Zusammen spielen: Jeder rechnet seine eigene Welt aus demselben Zufallswert, übertragen wird nur, was jemand tut.
// Das Wesen rechnet immer der, hinter dem es gerade her ist (wer), die anderen sehen es. In den großen Verfolgungen hat jeder sein eigenes.
import * as THREE from '../lib/three.module.min.js';
import { Netz, neuerCode, sauber, nameOk, takt } from './netz.js';
import { Freund } from './freund.js';
import { txt, levelName } from './text.js';
import { W } from './world.js';
const V = THREE.Vector3, r2 = (v) => Math.round(v * 100) / 100, zahl = (v, d = 0) => (Number.isFinite(v) ? v : d), dreh = (a) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));
export const VERSION = '12', WEB = 'https://mcmess007-wq.github.io/messi.github.io/noclip/';
const RUHIG = ['roam', 'alert', 'search'], RUHIGW = ['lurk', 'hunt', 'peek', 'crawl'], MERKEN = new Set(['adv', 'nimm', 'kasten', 'hebel', 'zu', 'dampf', 'rollo', 'fenster', 'ziel', 'sort', 'frei', 'tuer', 'neu', 'wand']), ALT = new Set(['kasten', 'hebel', 'zu', 'dampf', 'rollo', 'fenster', 'ziel']); // ALT: gilt nur bis zum nächsten 'neu' (alle tot, Level zurückgesetzt)
const wie = (o) => JSON.stringify([o.a, o.d, zahl(o.z)]);

export class Koop {
  constructor(g) {
    this.g = g; this.an = false; this.E = 0; this.F = new Map(); this.log = []; this.stau = []; this.da = new Map(); this.fern = false; const q = new URLSearchParams(location.search), lokal = /^(localhost|127\.)/.test(location.hostname);
    this.web = !window.claude && !/claude/.test(location.hostname); // auf der Claude-Seite sind Verbindungen gesperrt
    const N = this.n = new Netz('noclip', { version: VERSION, ...(lokal && q.has('mqtt') ? { vermittler: [q.get('mqtt')], ice: [], nurVermittler: q.has('relay') } : {}) });
    N.on('kommt', (p) => this.kommt(p)).on('geht', (p) => this.geht(p)).on('liste', () => this.liste()).on('host', () => this.liste()).on('wieder', () => { this.neuLaden = true; }).on('neu', (p) => { for (const T of this.g.ents?.phones || []) if (T.state === 'belegt' && T.vonW === p.id) this.frei(T); this.zeige(p.id); }).on('ab', (m, v) => this.abgleich(m, v))
      .on('los', (m, v) => this.los(m, v)).on('da', (m, v) => { this.da.set(v, zahl(m?.E)); }).on('w', (m, v) => this.rein(m, v)).on('p', (m, v) => this.pose(m, v)).on('m', (m, v) => this.monster(m, v)).on('mw', (m) => this.neuerWer(m));
    takt(200, () => { if (document.hidden && this.an) this.nebenher(); else this.nh = 0; }); // Tab im Hintergrund: Die Welt läuft für die anderen weiter
    this.dom = document.createElement('div'); this.dom.id = 'mp'; document.body.append(this.dom);
  }
  nebenher() { const g = this.g, n = performance.now(), s = Math.min(1, this.nh ? (n - this.nh) / 1000 : .2); this.nh = n; const k = g.skip; g.skip = true; try { for (let t = s; t > .01; t -= .05) g.tick(Math.min(.05, t)); } finally { g.skip = k; } g.last = performance.now(); }
  get host() { return this.n.isHost; }
  get platz() { return this.an ? Math.max(0, this.n.alle.findIndex((q) => q.ich)) : 0; }
  name(id) { return this.n.peers.get(id)?.name || '?'; }
  // Freunde in derselben Ebene
  get da0() { return [...this.F.values()].filter((f) => f.E === this.E && f.seit > .2); }
  get leben() { return this.da0.filter((f) => f.s === 0); }
  // Teil der Geschichte, in dem jeder für sich gejagt wird
  get lokal() { const L = this.g.level; return !L || typeof L.id !== 'number' || L.id === 1 || L.id === 188 || L.id === 999 || (L.id === 0 && L.stage >= 4); }
  // Garage und Innenhof: Jeder hat seine eigenen Gegner, Türen und Fundstücke gehören trotzdem allen
  get halb() { const i = this.g.level?.id; return i === 1 || i === 188; }

  // ---------- Raum ----------
  kommt(p) { if (!this.F.has(p.id)) { this.F.set(p.id, new Freund(this.g, p.id, this)); this.g.audio.play('ding', { vol: .3, bus: 'ui' }); if (this.an) { this.sagAn(txt('{0} ist dazugekommen.', p.name)); if (this.host) this.stand(p.id); this.n.send('da', { E: this.da.get(this.n.id) ?? -1 }, p.id); this.zeige(p.id); } } this.liste(); }
  geht(p) { const f = this.F.get(p.id); if (f) { for (const T of this.g.ents?.phones || []) if (T.state === 'belegt' && T.vonW === p.id) this.frei(T); f.weg(); this.F.delete(p.id); } this.da.delete(p.id); if (this.an) this.sagAn(txt('{0} ist weg.', p.name)); if (this.an && this.wer === p.id && this.host) this.uebernehmen(); }
  // Nach einer Unterbrechung (Handy gesperrt, Funkloch): Jeder schickt, was er weiß, danach haben alle wieder dieselbe Welt
  zeige(id) { if (this.an) this.n.send('ab', { E: this.E, lvl: this.lv, seed: this.sd, da: this.da.get(this.n.id), log: this.log.slice(-400), wer: this.wer, mN: this.mN, fl: this.lief && [3, 999].includes(this.g.level?.id) ? Math.min(2, this.g.level.stage) : 0 }, id); }
  abgleich(m, v) {
    if (!m || !this.an) return; if (Number.isFinite(m.da)) this.da.set(v, m.da); if (m.E < this.E) { this.stand(v); return; } if (m.E !== this.E) return;
    if (m.seed !== this.sd || m.lvl !== this.lv) { if (this.host) this.stand(v, 1); return; } // getrennt weitergespielt: Es gilt die Welt des Gastgebers
    const hab = new Set(this.log.map(wie)), tuer = new Map(); for (const o of Array.isArray(m.log) ? m.log : []) {
      if (!o || !MERKEN.has(o.a)) continue; if (o.a === 'tuer') { if (o.d) tuer.set(o.d.i, o); continue; } if (!hab.has(wie(o))) this.nach(o, v, o.a !== 'hebel' && o.a !== 'neu');
    }
    for (const o of tuer.values()) { const e = this.g.ents?.doors?.[o.d.i]; if (o.d.o && !hab.has(wie(o)) && !(this.lief && e?.open)) this.nach(o, v, true); } // offen gewinnt, sonst tauschen beide nur
    if (m.fl >= 1 && this.lief && this.g.level.stage < 1) { if (this.g.level.id === 3) this.tu('schleuse', 1, v); if (this.g.level.id === 999) this.tu('alarm', 2, v); }
    if (!this.lokal) this.anspruch(zahl(m.mN), m.wer, null);
  }
  nach(o, v, still) { this.log.push({ a: o.a, d: o.d, z: o.z }); if (this.lief) this.tu(o.a, o.d, v, still, o.z); else this.stau.push({ a: o.a, d: o.d, z: o.z, E: this.E, v, still: still ? 1 : 0 }); }
  liste() { this.g.ui.raumListe?.(); }
  sagAn(t, s = 4) { if (this.g.state === 'menu' || this.g.state === 'load') return; this.g.hint(t, s); }
  async auf(name) { return this.rein0(neuerCode(), name, true); }
  async rein0(code, name, neu) { const r = await this.n.join(code, name, neu); if (r === 'ok') { this.g.save.name = nameOk(name); this.g.store(); history.replaceState(null, '', '#' + this.n.code); } return r; }
  raus() { if (this.n.an) history.replaceState(null, '', location.pathname + location.search); this.an = false; this.n.leave(); for (const f of this.F.values()) f.weg(); this.F.clear(); this.da.clear(); this.dom.textContent = ''; }
  get link() { return location.origin + location.pathname + '#' + this.n.code; }
  // Startet für alle (nur der Gastgeber). alt: gespeicherter gemeinsamer Stand
  start(diff, alt) { const E = Math.max(this.E, ...[...this.F.values()].map((f) => f.E)), s = alt && this.g.stand2(this.g.save.mrun), m = s ? { E: E + 1, lvl: s.level, seed: s.seed, diff: s.diff, stage: s.stage, x: s.x, dg: s.digits, inv: s.inv, playT: s.playT, neu: 1 } : { E: E + 1, lvl: 'home', seed: (Math.random() * 1e9) | 0, diff, stage: 0, neu: 1 }; this.n.send('los', m); this.los(m, this.n.id); }
  // Spielstand für jemanden, der später dazukommt
  stand(an, muss) { const g = this.g, L = g.level; if (!this.an || !L) return; if (!this.lief && !(this.next?.E > this.E)) { this.n.send('los', { E: this.E, lvl: this.lv, seed: this.sd, diff: g.diffId, stage: this.stg, x: this.x, dg: g.digits, inv: { tape: g.inv.tape }, playT: g.playT, neu: 1, spaet: 1, muss, log: this.log.slice(-400), wer: this.wer, mN: this.mN }, an); return; } /* lade selbst noch */ const zu = this.next?.E > this.E ? this.next : null, id = zu ? zu.lvl : L.id; this.n.send('los', zu || { E: this.E, lvl: id, seed: L.seed, diff: g.diffId, stage: id === 'home' ? 0 : Math.floor(L.id === 0 ? Math.min(4, L.stage) : L.id === 1 ? Math.min(2, L.stage || 0) : L.stage || 0), x: L.saveState?.() || null, dg: g.digits, inv: { tape: g.inv.tape }, playT: g.playT, neu: 1, spaet: 1, muss, log: this.log.slice(-400), wer: this.wer, mN: this.mN }, an); }
  los(m, von) {
    if (!m || !(m.lvl === 'home' || [0, 1, 188, 2, 3, 999].includes(m.lvl)) || !['normal', 'hard', 'explore'].includes(m.diff || 'normal')) return; const g = this.g; if (von !== this.n.id && von !== this.n.hostId && this.n.peers.size > 1 && !m.spaet) { /* der Gastgeber hat gerade gewechselt: gilt trotzdem */ }
    if (m.neu) { if (this.an && m.E <= this.E && !(m.muss && m.E === this.E && von === this.n.hostId && (m.seed !== this.sd || m.lvl !== this.lv))) return; this.beginn(m); return; } if (!this.an || m.E <= this.E) return; this.next = m; const ich = g.state === 'load' ? 0 : this.g.level?.id === 'home' ? 200 : 12; // wer die letzte Tür nicht mehr schafft, wird mitgenommen
    if (ich) setTimeout(() => { if (this.an && this.next === m && this.E < m.E && g.state !== 'load') { g.co = []; this.rueber(m); } }, ich * 1000);
  }
  beginn(m) {
    const g = this.g, p = g.player; this.an = true; this.next = null; this.da.clear(); g.save.stats.runs = (g.save.stats.runs || 0) + 1; g.diffId = m.diff; g.setDiff(m.diff); g.digits = Array.isArray(m.dg) ? m.dg.map(Number) : []; g.inv = { notes: [], tape: Array.isArray(m.inv?.tape) ? m.inv.tape.map(Number) : [], seen: [] }; g.playT = zahl(m.playT); g.tries = 1; g.flg = { sprung: 1 }; g.newSt = []; g.mercy = 0;
    const n = m.lvl === 'home' || (m.lvl === 0 && !m.stage) ? 0 : 1; Object.assign(p, { bat: 100, batts: n, water: n, bottles: n, sanity: 100, flash: false, zoom: 0, fuses: 0 }); this.setz(m); g.ui.raumZu?.(); g.enter(m.lvl, m.seed, true, zahl(m.stage));
  }
  setz(m) { this.E = m.E; this.st = 0; this.lv = m.lvl; this.sd = m.seed; this.stg = zahl(m.stage); if (this.next && this.next.E <= m.E) this.next = null; /* sonst lädt weiter() dieselbe Ebene noch einmal */ this.log = Array.isArray(m.log) ? m.log : []; this.stau = this.log.map((o) => ({ ...o, E: m.E, still: 1 })); this.x = m.x || null; this.spaet = !!m.spaet; this.wer = m.wer || null; this.mN = zahl(m.mN); this.snap = null; this.hier = null; this.wt = {}; this.auf1 = false; this.zu2 = 0; this.gelost = false; this.lief = false; }
  // nächste Ebene: Der Gastgeber würfelt sie, alle anderen warten auf seine Zahl
  async weiter(id) { const g = this.g, E = this.E; g.state = 'load'; g.digits = []; g.ui.black(1); const t0 = performance.now(); while (this.an && this.E === E) { if (this.host && !this.next) { const m = { E: E + 1, lvl: id, seed: (Math.random() * 1e9) | 0, diff: g.diffId, stage: 0 }; this.next = m; this.n.send('los', m); } if (this.next) { this.rueber(this.next); return; } if (performance.now() - t0 > 900) g.ui.title('', txt('Warte auf {0}', this.name(this.n.hostId))); await new Promise((r) => setTimeout(r, 80)); } }
  rueber(m) { this.setz(m); this.g.digits = []; this.g.enter(m.lvl, m.seed, false, zahl(m.stage)); }
  // Alle fertig geladen? Dann geht es für alle gleichzeitig los
  async bereit(id) {
    const E = this.E, sd = this.sd, g = this.g, me = this.n.id; this.da.set(me, E); this.n.send('da', { E }); if (this.spaet || id === 'home') return this.E === E; const t0 = performance.now(), max = id === 0 ? 240000 : 60000; for (;;) { if (!this.an) return true; if (this.E !== E || this.sd !== sd) return false; if (this.next?.E > E && this.next.neu) return false; const L = [...this.n.peers.values()].filter((p) => p.da && !((this.da.get(p.id) ?? -1) >= E) && !(this.da.get(p.id) === undefined && performance.now() - t0 > 20000)); if (!L.length || performance.now() - t0 > max) return true; if (performance.now() - t0 > 700) g.ui.title('', txt('Warte auf {0}', L.map((p) => p.name).join(', '))); await new Promise((r) => setTimeout(r, 80)); }
  }
  // Nach dem Start der Ebene: Plätze verteilen, Aufgestautes nachholen
  gestartet() {
    const g = this.g, L = g.level, p = g.player; this.lief = true; if (L.id === 'home') return; for (const q of this.stau.splice(0)) if (q.E === this.E) this.tu(q.a, q.d, q.v, q.still, q.z);
    if (this.spaet) { this.spaet = false; const T = this; g.run((function* () { for (let i = 0; i < 40 && !T.leben.length; i++) yield .1; if (!(T.lokal && !T.halb) && T.leben.length) T.beiFreund(); })()); return; }
    const i = this.n.alle.findIndex((q) => q.ich); if (i > 0) { const w = g.world, a = i * 2.4 + 1; for (const r of [.75, .55, .4]) { const q = { x: p.x + Math.sin(a) * r, z: p.z + Math.cos(a) * r }; w.collide(q, .3, 0, 1.65); if (g.field.clear2D(p.x, p.z, w.d(p.x, q.x), w.d(p.z, q.z), .1)) { p.x = w.wrap(q.x); p.z = w.wrap(q.z); break; } } }
  }

  // ---------- Was jemand tut ----------
  sende(a, d) { if (!this.an || this.fern || this.g.level?.id === 'home') return; const z = this.g.level.zn || 0; this.n.send('w', { E: this.E, a, d, z }); if (MERKEN.has(a)) this.log.push({ a, d, z }); }
  rein(m, v) { if (!this.an || !m || typeof m.a !== 'string' || m.E < this.E) return; if (MERKEN.has(m.a) && m.E === this.E) this.log.push({ a: m.a, d: m.d, z: m.z }); if (m.E > this.E || !this.lief) { if (this.stau.length < 800) this.stau.push({ ...m, v }); return; } this.tu(m.a, m.d, v, undefined, m.z); }
  tu(a, d, v, still, z) { const g = this.g, f = this['t_' + a]; if (!f || !g.level || typeof g.level.id !== 'number' || (ALT.has(a) && zahl(z) < (g.level.zn || 0))) return; const vor = this.fern; this.fern = true; try { f.call(this, d, v, still); } catch (e) { console.error('Koop', a, e); } finally { this.fern = vor; } }
  t_adv(n) { const g = this.g, L = g.level; if (L.id === 0) { const alt = L.stage; if (!(n > alt) || n > 4) return; for (let i = 0; i < n; i++) { g.digits[i] = L.code[i]; const T = L.ph[i]; T.done = true; g.ents.ringPhone(T, false); if (T.state === 'belegt') T.state = 'idle'; } L.advance(n); g.osd.show(txt('ZAHL {0}: {1}', n, L.code[n - 1]), 7); } else if (this.halb && n === 1) { const T = L.ph[0]; T.done = T.got = true; g.ents.ringPhone(T, false); if (T.state === 'belegt') T.state = 'idle'; L.adv(1); } }
  t_tel({ i, an }, v) { const g = this.g, T = g.ents.phones[i]; if (!T) return; if (an) { if (T.state === 'talk') return; g.ents.ringPhone(T, false); T.state = 'belegt'; T.vonW = v; g.audio.at('pickup', T.x, T.y, T.z, { vol: .9 }); } else this.frei(T); }
  frei(T) { if (T.state !== 'belegt') return; T.state = 'idle'; const L = this.g.level; this.g.audio.at('hangup', T.x, T.y, T.z, { vol: .7 }); if ((L.id < 2 || L.id === 188) && !T.done) L.onHangup(T); }
  t_sag({ id, x, y, z }) { const g = this.g; if (g.call || !g.lines[id] || g.world.dist(g.player.x, g.player.z, zahl(x), zahl(z)) > 13) return; g.say(id, { at: [x, y, z], vol: 1, ref: 2, occ: false }); }
  t_links(n) { const L = this.g.level; if (L.id === 0 && n === 2) L.linksAn(n); }
  t_nimm(i, v, still) { const g = this.g, X = g.ents.picks.find((q) => q.nr === i); if (!X || X.gone) return; g.ents.weg(X); g.take(X.kind, X, true); if (!still) { this.sagAn(txt('{0} hat etwas gefunden: {1}', this.name(v), X.act.label), 3.5); } }
  t_tuer({ i, o, x, z, f, b, v: ge }, w, still) { const e = this.g.ents, D = e.doors[i]; if (!D || (this.lokal && !this.halb)) return; if (o) { D.locked = false; e.openDoor(D, { x, z }, !!f); if (still) { D.a = D.tgt; } } else { e.closeDoor(D, b); if (ge) D.v = ge; } }
  t_laut({ x, z, r, k }) { const g = this.g; if (this.mein) { if (g.hunter.active) g.hunter.hear(x, z, zahl(r), k, true); g.level.diver?.noise(x, z, zahl(r), k); } }
  t_wurf({ p, d }) { this.g.ents.throwBottle({ x: zahl(p[0]), y: zahl(p[1], 1), z: zahl(p[2]) }, { x: zahl(d[0]), y: zahl(d[1]), z: zahl(d[2]) }).fremd = true; }
  t_spind({ i, a }) { const g = this.g, L = g.ents.lockers[i]; if (!L || g.player.hidden?.L === L) return; L.tgt = 1.7; L.v = 10; g.audio.at('locker_open', L.x, 1.2, L.z, { vol: .7 }); g.run((function* () { yield .6; L.tgt = 0; L.v = 8; g.audio.at('locker_close', L.x, 1.2, L.z, { vol: .6 }); })()); }
  t_code() { const g = this.g, L = g.level, K = L.kp; if (L.id !== 0 || !K || K.ok) return; if (L.stage < 4) this.t_adv(4); K.ok = true; K.draw(); g.audio.at('granted', K.x, K.y, K.z, { vol: .9 }); if (g.kp === K) g.closeKeypad(); g.run(L.leave()); }
  // Verschobene Wand: fortlaufend gezählt, damit nach einer Unterbrechung keine alte eine neue überschreibt
  t_wand(m, v, still) { const L = this.g.level, D = L.dir, w = this.g.world; if (L.id !== 0 || !D || !m || !(m.n > (D.wn || 0)) || !(m.i >= 0 && m.i < w.N && m.k >= 0 && m.k < w.N && m.q >= 0 && m.q < 4) || (m.t !== W.OPEN && m.t !== W.WALL)) return; D.wand(m.i, m.k, m.q, m.t, still, m.n); }
  t_kasten(n) { const L = this.g.level; if (L.id !== 1) return; while (L.box.n < Math.min(3, n)) { this.g.player.fuses = Math.max(1, this.g.player.fuses); L.useBox(); } }
  t_hebel(d, v, still) { const L = this.g.level; if (L.id !== 1 || still || L.stage >= 3) return; this.t_kasten(3); if (this.g.state !== 'dead') L.useBox(); }
  t_dreh({ n, k }) { const L = this.g.level, X = L.vl?.[n]; if (!X || X.done) return; X.k = Math.min(.999, X.k + Math.max(0, Math.min(.3, zahl(k)))); X.wh.mesh.rotation.z -= k * 11; this.g.audio.at('valve', X.x, X.y, X.z, { vol: .8, ref: 2.2, send: .8 })?.stop(.35); if (X.G) for (const J of X.G.jets) J.tgt = 1 - X.k * .6; }
  t_zu(n, v, still) { const L = this.g.level; if (L.id !== 2) return; if (L.stage < 1) L.adv2(1); L.shut(L.vl[n], still); }
  // Alle waren tot: Das Level fängt für alle gleich wieder an. Wer hier doch noch lebt, kommt mit an den Anfang, sonst stünde er hinter einer Sperre
  t_neu(n, v, still) { const g = this.g, L = g.level; if (!L.zurueck || !(n > (L.zn || 0))) return; L.zn = n; L.zurueck(); g.checkpoint(); if (still || !['play', 'pause', 'read'].includes(g.state)) return; if (g.call) g.hang(false); g.player.grab = false; g.endFlows(); L.respawn(true); if (g.state === 'play') g.run(g.wake(2.2)); }
  t_dampf(i, v, still) { const L = this.g.level; if (L.id === 3 && L.gates[i]) L.open(L.gates[i], still); }
  t_rutort(o) { const L = this.g.level; if (L.id === 2 && Array.isArray(o)) L.rutscheVon(o); }
  t_deckel() { const L = this.g.level; if (L.id === 2) L.deckel(true); }
  t_abfluss() { const L = this.g.level; if (L.id === 2) L.exit(true); }
  t_druck() { const L = this.g.level; if (L.id === 3) L.welle(); }
  // Einer rutscht, alle rutschen
  t_rutsche() { const L = this.g.level; if (L.id === 188 && !L.weg) { if (this.g.state === 'play') this.g.run(L.hinein()); } }
  t_schleuse(k) { const L = this.g.level; if (L.id === 3) L.mit(k); }
  t_alarm(k) { const L = this.g.level; if (L.id === 999) L.mit(k); }
  t_rollo([n, z], v, still) { const L = this.g.level; if (L.id === 188) L.rollo(n, !!z, still); }
  t_ziel(n) { const L = this.g.level; if (L.id === 188) L.neuZiel(n); }
  t_fenster(d, v, still) { const L = this.g.level; if (L.id === 188) L.gefunden(still); }
  t_vcr({ i, id }, v) { const g = this.g, T = g.ents.tvs[i], p = g.player; if (!g.inv.seen.includes(id)) g.inv.seen.push(id); if (!g.save.tapes.includes(id)) { g.save.tapes.push(id); g.store(); } if (T && !g.playing && [0, 1, 2, 3, 4, 5].includes(id) && g.world.dist(p.x, p.z, T.x, T.z) < 12) { g.playing = { T, id }; g.run(g.tapes.play(T, id)); } }
  t_sort(L0) { const F = this.g.level.fin; if (!F || !Array.isArray(L0)) return; for (const i of L0) if (F.slots[i]) { F.placed.add(i); F.slots[i].show = true; if (!this.g.inv.tape.includes(i)) this.g.inv.tape.push(i); } }
  t_frei() { const F = this.g.level.fin; if (F && !F.free) { F.free = true; this.g.run(F.unlock()); } }
  t_haupt() { const F = this.g.level.fin; if (F && !F.over) { F.free = true; F.main(); } }
  t_ende1() { const F = this.g.level.fin, g = this.g; if (!F || F.over) return; F.over = true; F.fernT = true; g.closeAll(); g.run(F.ending1()); }
  t_besuch() { const F = this.g.level.fin; if (F && !F.over && !F.visitOn) this.g.run(F.visit()); }
  t_tot(n, v) { this.sagAn(txt('{0} wurde erwischt.', this.name(v)), 4); const f = this.F.get(v), g = this.g, A = g.audio; if (!f) return; if (n !== 1) { A.at('kill', f.x, 1.4, f.z, { vol: .5, ref: 4, send: 1 }); return; } // weggeschleift: Schreie, die sich entfernen, dann abgerissen
    g.run((function* () { A.at('fallen', f.x, .3, f.z, { vol: .8, ref: 4, send: 1 }); yield 1.2; const z = A.at('schleif', f.x, .2, f.z, { vol: .8, ref: 4, send: 1 }); A.at('schrei', f.x, .6, f.z, { vol: 1.2, ref: 9, roll: .8, max: 90, send: 1 }); yield 2.2; const s = A.at('schrei2', f.x, .6, f.z, { vol: 1.1, ref: 9, roll: .8, max: 90, send: 1 }); yield 1.0; s?.stop?.(.05); z?.stop?.(.15); })()); }
  t_voll() { if (this.g.diff.perma) this.g.bandVoll(); }
  t_ruf(d, v) { const f = this.F.get(v); if (!f) return; f.ruft = 5; this.g.audio.at('pfiff', f.x, 1.6, f.z, { vol: 1.1, ref: 7, roll: .8, max: 90, send: 1 }); }
  rufen() { if (!this.an || (this.rfT || 0) > this.g.rt) return; this.rfT = this.g.rt + 1.6; const p = this.g.player; this.g.audio.play('pfiff', { vol: .5 }); this.g.noise(p.x, p.z, 12, 'key'); this.sende('ruf', 0); }

  // Ventil gemeinsam drehen: jeder schickt seinen Anteil
  drehen(X, k, dt) { if (!this.an) return; X.sk = (X.sk || 0) + k; if ((X.sT = (X.sT || 0) - dt) < 0) { X.sT = .3; this.sende('dreh', { n: X.n, k: X.sk }); X.sk = 0; } }

  // ---------- Aufeinander warten ----------
  // k: Name der Stelle, ok: bin ich dort? Wahr, sobald alle da sind, die noch leben. Nach zwei Minuten geht es ohne die anderen weiter, sie werden mitgenommen
  bei(k, ok = true) {
    if (!this.an) return ok; if (!ok) { if (this.hier === k) this.hier = null; return false; } this.hier = k; if (this.wt[k] === true) return true; const t = this.g.rt; this.wt[k] = this.wt[k] || { t, h: t + .8 }; const W = this.wt[k], L = this.da0.filter((f) => f.s < 2 && f.b !== k); if (!L.length || t - W.t > 120) { this.wt[k] = true; return true; } if (t > W.h) { W.h = t + 7; this.g.hint(txt('Warte auf {0}', L.map((f) => this.name(f.id)).join(', ')), 6.5); } return false;
  }
  // Wer steht noch nicht in der Nähe? Leer: alle da
  fehlt(x, z, r) { return this.an ? this.da0.filter((f) => f.s < 2 && this.g.world.dist(f.x, f.z, x, z) > r) : []; }
  sammeln(x, z, r) { const L = this.fehlt(x, z, r); if (!L.length) return true; this.g.hint(txt('Das geht nur zusammen. Es fehlt noch: {0}', L.map((f) => this.name(f.id)).join(', ')), 4); return false; }

  // ---------- Tod ----------
  // Aufwachen bei einem Freund, die Geschichte läuft weiter. In den Verfolgungen fängt jeder für sich noch einmal an
  hilfe() { return this.an && !this.lokal && this.leben.length > 0 || (this.an && this.halb && this.g.level.stage < 3 && this.leben.length > 0) || this.durch.length > 0; }
  // Garage: Freunde, die schon hinter dem Tor sind. Wer davor stirbt, wacht bei ihnen im Tunnel auf und muss nicht allein noch einmal von vorn
  get durch() { const L = this.g.level; return this.an && L?.id === 1 && L.stage === 3 ? this.leben.filter((f) => f.b === 'tor' || f.b === 'raus') : []; }
  beiFreund() {
    const g = this.g, w = g.world, p = g.player, L = g.level, h = this.mon; if (this.durch.length) { L.insTor(); return true; } const F = this.leben.sort(() => Math.random() - .5); for (const f of F) for (const [a, b] of [[4, 10], [2, 14]]) for (let i = 0; i < 90; i++) { const q = Math.random() * 6.283, r = a + Math.random() * (b - a), x = w.wrap(f.x + Math.cos(q) * r), z = w.wrap(f.z + Math.sin(q) * r); if (g.field.sdfAt(x, z) < .5 || (L.isPool?.(x, z) && i < 70)) continue; if (h?.active !== false && this.monDa && w.dist(x, z, h.x, h.z) < 9) continue; const P = w.path(x, z, f.x, f.z); if (!P || P.length > 40) continue; const c = { x, z }; w.collide(c, .3, 0, 1.65); p.reset(w.wrap(c.x), w.wrap(c.z), Math.atan2(-w.d(c.x, f.x), -w.d(c.z, f.z))); p.floorY = L.floorAt ? L.floorAt(p.x, p.z) : 0; return true; } return false;
  }
  // Zuschauen, bis man wieder aufwacht (Albtraum)
  *zuschauen(s, noch = () => this.leben.length > 0 || (this.g.level.id === 0 && this.g.level.stage > 4)) { const g = this.g, p = g.player, w = g.world; this.st = 2; g.state = 'cut'; g.blackV = 0; g.fade = 1; g.freshN = 4; let f = null, t = 0, yaw = 0; g.camOv = (c, dt) => { if (!f || !this.leben.includes(f)) f = this.leben[0]; if (!f) return; p.x = f.x; p.z = f.z; p.floorY = f.y; yaw += dreh(f.w - yaw) * Math.min(1, dt * 3); const sx = Math.sin(yaw), sz = Math.cos(yaw), d = Math.min(2.1, Math.max(.3, g.field.rayDist(f.x, f.z, sx, sz, 2.4) - .25)); c.position.set(p.x + sx * d, f.y + 1.95, p.z + sz * d); c.rotation.set(-.16, yaw, 0, 'YXZ'); }; let n = 0; while (t < s || (g.level.id === 0 && g.level.stage > 4)) { const dt = (yield) || .016; t += dt; if (!noch()) { this.st = 1; g.camOv = null; return false; } if ((n -= dt) < 0) { n = 3; const wen = f || this.leben[0]; if (!wen) continue; if (s > 1e6 || t > s) g.hint(txt('Du schaust {0} zu. Im nächsten Level bist du wieder dabei.', this.name(wen.id)), 3.5); else g.hint(txt('Du schaust {0} zu. In {1} s wachst du wieder auf.', this.name(wen.id), Math.ceil(s - t)), 3.5); } } g.camOv = null; this.st = 0; return true; }

  // ---------- Bewegungen ----------
  pose(m, v) {
    const f = this.F.get(v); if (!f || !m) return; f.neu(m); if (!this.host || m.E !== this.E || !Number.isFinite(m.k) || m.k === this.sd) { f.fremd = 0; return; }
    const n = performance.now(); if (!f.fremd) f.fremd = n; else if (n - f.fremd > 3000) { f.fremd = n + 12000; this.stand(v, 1); } // gleiche Nummer, aber andere Welt: Er kommt in die des Gastgebers
  }
  update(dt) {
    if (!this.an) return; const g = this.g, L = g.level, p = g.player; if (!L || L.id === 'home') { for (const f of this.F.values()) f.aus(); return; }
    this.pT = (this.pT || 0) - dt; if (this.pT <= 0 && this.lief) { this.pT = 1 / 14; const s = g.state === 'dead' ? 1 : this.st || 0, h = g.hunter; const O = L.ort /* noch in der Rutsche oder im Fall */, q = O && !O.weg ? O : null; this.n.flink('p', { E: this.E, k: this.sd, x: r2(q ? q.x : p.x), z: r2(q ? q.z : p.z), y: r2(q ? q.y : p.floorY), w: r2(dreh(p.yaw)), n: r2(p.pitch), c: r2(p.cr), r: p.run && p.speed > 2.6 ? 1 : 0, l: p.flash ? 1 : 0, h: O?.weg ? 99 : p.hidden ? g.ents.lockers.indexOf(p.hidden.L) : -1, s, v: L.vr?.stand(), b: this.hier, t: g.call ? 1 : 0, ...(this.lokal && h.active && h.state !== 'stare' ? { m: [r2(h.x), r2(h.z), r2(dreh(h.yaw)), r2(h.sp), h.state === 'kill' ? 2 : 1] } : {}) }); if (this.mein && !this.lokal && this.lief) this.n.flink('m', this.monStand()); }
    if (!this.lokal && this.mein) { this.uT = (this.uT || 0) - dt; if (this.uT <= 0) { this.uT = .5; this.weitergeben(); } } for (const f of this.F.values()) f.update(dt, f.E === this.E); if (g.state === 'play' && g.input.pressed('KeyT')) this.rufen();
  }

  // ---------- Das gemeinsame Wesen ----------
  get mon() { const L = this.g.level; return L?.diver || this.g.hunter; }
  get monDa() { const h = this.mon; return h === this.g.hunter ? h.active : h.vis; }
  get mein() { if (!this.an || this.lokal) return true; const w = this.wer && (this.wer === this.n.id || this.n.peers.has(this.wer)) ? this.wer : this.n.hostId; return w === this.n.id; }
  get besitzer() { return this.wer && this.n.peers.has(this.wer) ? this.wer : this.n.hostId; }
  // Darf ich hier das Wesen losschicken? Nur einer, sonst wären es mehrere
  get chef() { return !this.an || (this.lokal ? true : this.mein); }
  monStand() { const h = this.mon, D = h !== this.g.hunter, s = D ? h.st : h.state === 'stare' ? 'off' : h.state; return { E: this.E, n: this.mN, s, an: D ? (h.on ? 1 : 0) : h.active && s !== 'off' ? 1 : 0, x: r2(h.x), z: r2(h.z), y: r2(h.y || 0), w: r2(dreh(h.yaw)), v: r2(h.sp), l: h.last ? [r2(h.last.x), r2(h.last.z)] : null, ra: h.rage || 0 }; }
  monster(m, v) { if (!m || m.E !== this.E || this.lokal) return; this.anspruch(zahl(m.n), v, m); if (this.mein || v !== this.besitzer || m.n < this.mN) return; this.snap = m; this.snT = 0; }
  weitergeben(muss) {
    const h = this.mon, D = h !== this.g.hunter, s = D ? h.st : h.state, w = this.g.world; if (!muss && (D ? !h.on || !RUHIGW.includes(s) : !h.active || !RUHIG.includes(s))) return false; const ich = this.g.state === 'dead' || this.st ? 1e9 : h.dist() + (this.g.player.hidden ? 1 : 0); let b = null; for (const f of this.leben) { const d = w.dist(h.x, h.z, f.x, f.z); if (!b || d < b.d) b = { d, f }; } if (!b || (!muss && b.d > ich - (s === 'crawl' ? 5 : 3))) return false; this.gib(b.f.id, muss ? { ...this.monStand(), s: D ? 'lurk' : 'search' } : this.monStand()); return true;
  }
  gib(id, z) { this.wer = id; this.mN++; this.snap = z; this.snT = 0; const m = { E: this.E, n: this.mN, wer: id, z }; this.n.send('mw', m); this.g.onChase(false); }
  neuerWer(m) { if (m && m.E === this.E) this.anspruch(zahl(m.n), m.wer, m.z); }
  // Waren zwei getrennt, hat jeder sein eigenes Wesen: Die höhere Nummer gewinnt, bei gleicher die kleinere Kennung. So einigen sich alle ohne Rückfrage
  anspruch(n, wer, z) {
    if (typeof wer !== 'string' || !(n > this.mN || (n === this.mN && this.wer && wer < this.wer))) return; const war = this.mein; this.mN = n; this.wer = wer; if (z) { this.snap = z; this.snT = 0; }
    if (this.lokal) return; if (wer === this.n.id) { if (!war) this.annehmen(z || this.snap); } else if (war) this.g.onChase(false);
  }
  uebernehmen() { const z = this.snap; this.wer = this.n.id; this.mN++; this.n.send('mw', { E: this.E, n: this.mN, wer: this.n.id, z }); this.annehmen(z); }
  annehmen(z) {
    if (!z || this.lokal || !this.lief) return; const g = this.g, h = this.mon; if (h === g.hunter) { if (!z.an) { h.reset(); return; } const s = RUHIG.includes(z.s) ? z.s : 'search', y = h.body.mesh.visible; h.spawn(z.x, z.z, s); h.body.first = !y; h.yaw = zahl(z.w); h.sp = zahl(z.v); h.last = z.l ? { x: z.l[0], z: z.l[1] } : { x: z.x, z: z.z }; h.t = 0; h.wait = 0; if (s === 'alert') h.goto(h.last.x, h.last.z); }
    else { h.on = !!z.an || h.on; h.x = z.x; h.z = z.z; h.y = zahl(z.y); h.yaw = zahl(z.w); h.sp = 0; h.path = null; h.wait = .3; h.rage = zahl(z.ra); h.safe = 2; h.fr = h.fr || 0; const s = RUHIGW.includes(z.s) ? z.s : z.s === 'dry' ? 'dry' : 'lurk'; h.st = 'x'; h.peekT = 6 + Math.random() * 8; h.set(h.wet ? s : s === 'crawl' ? 'crawl' : 'dry'); if (h.st === 'dry') g.run((function* () { yield 4; if (h.st === 'dry') h.strand(); })()); }
  }
  // Fremdes Wesen zeigen
  zeig(dt) {
    const g = this.g, h = this.mon, z = this.snap, w = g.world, D = h !== g.hunter; this.snT += dt; if (!z || !z.an || this.snT > 4 || ['off'].includes(z.s)) { if (D) { h.near = 0; h.vis = h.body.mesh.visible = false; h.wade?.set({ vol: 0 }); h.st = 'off'; } else if (h.active && h.state !== 'stare') h.reset(); else if (h.active) h.update(dt); return; }
    if (D) { const d0 = w.dist(h.x, h.z, z.x, z.z); if (!h.vis && d0 > 2 || d0 > 6) { h.x = z.x; h.z = z.z; h.y = z.y; h.yaw = z.w; h.body.first = true; } } else { if (h.state === 'stare') h.reset(); if (!h.active || w.dist(h.x, h.z, z.x, z.z) > 7) { h.active = true; h.x = z.x; h.z = z.z; h.yaw = z.w; h.body.first = true; h.body.mat.uniforms.uFadeB.value = 1; if (!h.loop) h.loop = g.audio.at('growl1', h.x, 1.6, h.z, { vol: 0, loop: true, ref: 3.2, send: .7 }); } h.state = z.s; }
    const vx = Math.sin(z.w) * z.v, vz = Math.cos(z.w) * z.v, e = Math.min(.25, this.snT), tx = w.wrap(z.x + vx * e), tz = w.wrap(z.z + vz * e), k = Math.min(1, dt * 9); h.x = w.wrap(h.x + w.d(h.x, tx) * k); h.z = w.wrap(h.z + w.d(h.z, tz) * k); h.yaw += dreh(z.w - h.yaw) * Math.min(1, dt * 9); h.sp += (z.v - h.sp) * Math.min(1, dt * 7); h.t += dt; const F = this.F.get(this.besitzer), ziel = F && F.E === this.E ? F : null; if (D) h.zeigen(dt, z, ziel); else h.zeigen(dt, z, ziel);
  }
}
export { sauber, nameOk, levelName };
