// Start, Menü-Hintergrund, Kampfablauf, Räume
import * as THREE from '../lib/three.module.min.js';
import { Gfx } from './gfx.js'; import { Ton } from './audio.js'; import { Ui } from './ui.js'; import { Eingabe, Touch } from './input.js'; import { Szene } from './szene.js'; import { Finisher } from './finish.js'; import { Arena } from './arena.js'; import { Vogel } from './vogel.js'; import { Flasche, POSE } from './flasche.js'; import { Ki } from './ki.js'; import { Lokal, Online } from './match.js'; import { neu } from './sim.js'; import { Netz, neuerCode, sauber, nameOk, takt } from './netz.js'; import { AUSSEHEN, REIHE } from './aussehen.js'; import { damp, clamp } from './util.js';
const VERSION = 2, U = new URLSearchParams(location.search), $ = (i) => document.getElementById(i), LS = 'pfandkampf';
const grob = matchMedia('(pointer:coarse)').matches, set = { lang: 'en', q: grob ? 'mid' : 'high', musik: .6, sfx: .85, beben: 1, ch: 0, geg: 1, stufe: 1, arena: 'kiosk', name: '' }; try { if (localStorage.getItem('claudegames_sprache') === 'de') set.lang = 'de'; Object.assign(set, JSON.parse(localStorage.getItem(LS) || '{}')); } catch (e) { /* neu */ } if (U.get('q')) set.q = U.get('q');

class Schau { // Kulisse hinter Menü und Auswahl
  constructor(g, ton) { this.g = g; this.ton = ton; g.scene.clear(); this.ar = new Arena(g, 'kiosk'); this.v = new Vogel(g); this.F = [null, null]; this.t = 0; this.ch = [-2, -2]; this.neuT = [0, 0]; g.dunkel = 0; g.sat = this.ar.sat; g.r.shadowMap.needsUpdate = true; }
  setze(i, ch, bot) { if (this.ch[i] === ch && this.F[i]?.botK === bot) return; this.ch[i] = ch; this.F[i]?.weg(); this.F[i] = null; if (ch < 0) return; const f = this.F[i] = new Flasche(ch, { bot, zwei: i && ch === this.ch[0] }); f.botK = bot; f.face = i ? -1 : 1; this.g.scene.add(f.g); this.neuT[i] = this.t; }
  zu(art) { this.art = art; }
  bild(dt) {
    this.t += dt; const T = this.t, c = this.g.cam, as = c.aspect, hoch = as < 1, m = this.art === 'menue'; this.F.forEach((f, i) => { if (!f) return; const q = T - this.neuT[i], s = i ? 1 : -1; const x = m ? (hoch ? s * 1.0 : 2.0 + s * 1.05) : s * (hoch ? 1.05 : as > 2 ? 3.3 : 3.0); f.x = x; f.y = Math.max(0, .9 * (1 - q * 3.4)); f.mimik(q < 1.3 ? 'fies' : 'ruhig'); const tr = m && Math.floor(T / 2.4 + i * .5) % 5; f.bild(q < .3 ? POSE.auf_ : q < 1.4 ? (i ? POSE.sieg2 : POSE.sieg) : tr === 2 ? POSE.zeig : POSE.steh, dt, 12); });
    const v = this.v; v.ziel.set(m ? (hoch ? 0 : 2.0) : 0, m ? 3.0 : hoch ? 3.1 : 3.0 + Math.sin(T) * .05, -1.2); v.schau = Math.sin(T * .5) * .8; v.mundZ = this.ton.mund(); v.bild(dt); this.ar.bild(dt, 0); const z = m ? (hoch ? 11 : 7.8) : hoch ? 10.5 : 8.6, y = m ? (hoch ? .4 : 1.65) : hoch ? .2 : 1.5; this.p ??= new THREE.Vector3(0, 1.6, z); this.p.set(damp(this.p.x, Math.sin(T * .2) * .25, 3, dt), damp(this.p.y, hoch ? 1.6 : 1.7, 3, dt), damp(this.p.z, z, 3, dt)); c.position.copy(this.p); c.lookAt(0, damp(this.ly ?? y, y, 3, dt), 0); this.ly = damp(this.ly ?? y, y, 3, dt); this.g.bild(dt);
  }
  weg() { this.F.forEach((f) => f?.weg()); this.ar.weg(); this.g.scene.traverse((o) => { o.geometry?.dispose(); if (o.material) for (const q of [].concat(o.material)) q.dispose(); }); this.g.scene.clear(); }
}

class Spiel {
  constructor() { this.set = set; this.g = new Gfx($('bild'), set.q); this.ton = new Ton(set); this.ein = new Eingabe(); this.ui = new Ui(this); this.touch = new Touch($('touch'), this.ein); this.acc = 0; this.ton.untertitel = (id, d) => this.ui.untertitel(id, d); this.fin = 0; }
  setze(k, v) { set[k] = v; try { localStorage.setItem(LS, JSON.stringify(set)); } catch (e) { /* voll */ } if (k === 'musik' || k === 'sfx') this.ton.laut(); if (k === 'lang') { document.documentElement.lang = v; this.ton.sprache(v).catch(() => 0); if (this.szene) this.ui.knoepfe(); } if (k === 'q') this.g.guete(v); if (k === 'q' || k === 'lang') { if (this.schau) { const a = this.schau.art, F = this.schau.F.map((f, i) => [this.schau.ch[i], f?.botK]); this.schau.weg(); this.schau = null; this.schauZu(a); F.forEach((x, i) => this.schau.setze(i, x[0], x[1])); } } }
  schauZu(art) { if (this.szene) { this.szene.weg(); this.szene = null; this.ui.h.hidden = true; $('touch').hidden = true; this.ui.a.replaceChildren(); } this.ton.still(); this.ton.dumpf(false); this.ein.an = false; this.m = null; this.halt = false; if (!this.schau) { this.schau = new Schau(this.g, this.ton); if (art === 'menue') { this.schau.setze(0, set.ch, false); this.schau.setze(1, set.geg === set.ch ? (set.ch + 1) % 8 : set.geg, true); } } if (art === 'menue' && this.schau.ch[1] < 0) this.schau.setze(1, set.geg, true); this.schau.zu(art); this.ton.musik('menu'); }
  async vollbild() { try { if (document.fullscreenElement) await document.exitFullscreen(); else { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); screen.orientation?.lock?.('landscape').catch(() => 0); } } catch (e) { /* nicht erlaubt */ } }
  meine(i) { return this.art === 'online' ? i === this.ich : this.art === 'zwei' || i === 0; }
  bot(i) { return this.art !== 'online' && this.art !== 'zwei' && i === 1; }
  finTaste(i, b) { this.finB = [i, b]; }
  lies(i) { let b = this.ein.lies(i); if (this.finB && this.finB[0] === i) { b |= this.finB[1]; this.finB = null; } return b; }

  // ---------- Kampf aufbauen ----------
  async baue(a, b, arena, namen, o = {}) {
    const ui = this.ui; ui.lade.classList.remove('weg'); ui.ladeStand(.3, name(a) + '  ×  ' + name(b)); this.ton.still(); await neuesBild(); this.schau?.weg(); this.schau = null; this.szene?.weg(); this.szene = null; this.ch = [a, b]; this.g.cam.fov = 32; this.g.cam.updateProjectionMatrix(); const sz = new Szene(this.g, this.ton, { a, b, arena, bot: o.bot || [], ui, beben: set.beben }); ui.ladeStand(.6); await neuesBild(); this.warm(sz); this.szene = sz; ui.leer(); ui.a.replaceChildren(); ui.hud([a, b], namen, o); this.ein.leer(); this.ein.an = true; this.finB = null; this.ton.dumpf(false); this.ton.musik(arena); this.acc = 0; this.gut = 0; this.touchAn(); ui.ladeStand(1);
  }
  // Finisher-Materialien vorab übersetzen, sonst ruckelt es genau im besten Moment
  warm(sz) { const S = neu(...this.ch); sz.warm = []; for (const n of [0, 1, 2]) { const f = new Finisher(sz, n, 0, S); f.o.forEach((x) => { x.visible = true; x.traverse((q) => { q.visible = true; q.frustumCulled = false; }); }); sz.warm.push(f); } for (const s of sz.str) s.m.visible = true; sz.fx.treffer(0, -3, '#fff', '#fff', .1, 1); sz.fx.bild(.016); this.g.cam.position.set(0, 1.6, 9); this.g.cam.lookAt(0, 1.4, 0); this.g.bild(.016); sz.warm.forEach((f) => f.o.forEach((x) => x.removeFromParent())); sz.fx.leeren?.(); for (const s of sz.str) s.m.visible = false; const w = sz.weg.bind(sz); sz.weg = () => { sz.warm.forEach((f) => f.o.forEach((x) => x.traverse((q) => { q.geometry?.dispose(); q.material?.map?.dispose(); q.material?.dispose(); }))); w(); }; }
  touchAn() { $('touch').hidden = !(this.ein.art === 'touch' && this.szene && !this.halt && this.m && ['intro', 'kampf', 'ko'].includes(this.m.s.ph)); }
  async kampf(art, a, b, o = {}) {
    this.art = art; this.ich = 0; this.ein.zwei = art === 'zwei'; if (art === 'turm' && !o.stand) { const R = [0, 1, 2, 3, 4, 5, 6, 7].filter((i) => i !== a).sort(() => Math.random() - .5); R.push(a); this.turm = { R, n: 0 }; } if (art === 'turm') b = this.turm.R[this.turm.n]; const arena = art === 'turm' ? ['strand', 'kiosk', 'kuehl'][this.turm.n % 3] : set.arena, T = this.ui.t; let st = art === 'turm' ? clamp(set.stufe - 1 + Math.floor(this.turm.n / 3), 0, 3) : set.stufe; const bot = art !== 'zwei', endlos = art === 'training';
    const ki = bot && !endlos ? new Ki(1, st, (Math.random() * 1e9) | 0) : null, namen = art === 'zwei' ? [T.sp1 + ' ' + name(a), T.sp2 + ' ' + name(b)] : [name(a), name(b)]; await this.baue(a, b, arena, namen, { bot: [false, bot], endlos }); this.m = new Lokal(a, b, [() => this.lies(0), (s) => (ki ? ki.denk(s) : bot ? 0 : this.lies(1))], { endlos }); this.start0 = performance.now(); if (art === 'turm' && this.turm.n) this.ton.sag('turm', 2.6); this.touchAn(); await neuesBild(); this.ui.lade.classList.add('weg');
  }
  melde(x, s) { this.szene.ereignis(x, s); if (x.t === 'treff' || x.t === 'wurf') { const o = 1 - x.i, k = clamp((x.d || 40) / 110, .25, 1); if (this.meine(o)) this.ein.ruettel(o, k, 90 + k * 160); if (this.meine(x.i)) this.ein.ruettel(x.i, k * .4, 60); } else if (x.t === 'block' && this.meine(1 - x.i)) this.ein.ruettel(1 - x.i, .18, 50); if (x.t === 'ende') { const w = this.fin; setTimeout(() => { if (this.szene && this.m) this.ergebnis(x.i, s); }, s.fin >= 0 ? 500 : 1300); } if (x.t === 'finisher') this.ton.dumpf(false); if (['los', 'letzte', 'ko', 'finisher'].includes(x.t)) this.touchAn(); if (x.t === 'los') { this.ui.leer(); this.ton.musik(this.szene.o.arena); } }
  ergebnis(w, s) {
    const t = this.ui.t, on = this.art === 'online', zwei = this.art === 'zwei', ich = this.ich, i = zwei ? Math.max(0, w) : ich, k = s.A[i], erg = w < 0 ? 2 : zwei ? -1 : w === ich ? 0 : 1, z = t.bonZ, sek = Math.round(s.n / 60); this.ton.musik(erg === 1 ? 'menu' : 'sieg'); const L = [[z.sieger, w < 0 ? '-' : on ? this.namen[w] : name(this.ch[w])], [z.schaden, Math.round(k.dmg)], [z.kombo, k.mc], [z.wuerfe, k.thr], [z.zeit, Math.floor(sek / 60) + ':' + String(sek % 60).padStart(2, '0')], [z.fin, s.fin >= 0 ? t.fin[s.fin] : t.kein]]; const men = () => { if (on) this.raumZu(); this.ui.menue(); }; let K, satz; const [a, b] = this.ch;
    if (this.art === 'turm') { L.push([z.turm, (this.turm.n + (erg === 0 ? 1 : 0)) + ' / 8']); if (erg === 0 && this.turm.n < 7) K = [[t.naechster, () => { this.turm.n++; this.kampf('turm', a, 0, { stand: 1 }); }, 1], [t.menue, men]]; else { if (erg === 0) { satz = t.champ; this.ton.sag('champ', 1.2); } else satz = t.turmAus + ' ' + (this.turm.n + 1) + ' / 8.'; K = [[t.nochmal, () => this.kampf('turm', a, 0, erg === 0 ? {} : { stand: 1 }), 1], [t.menue, men]]; } }
    else if (on) K = [[t.nochmal, () => this.zurLobby(), 1], [t.menue, men]]; else K = [[t.nochmal, () => this.kampf(this.art, a, b), 1], [t.andere, () => this.ui.wahl(this.art)], [t.menue, men]]; this.ton.sag(erg === 2 ? 'remis' : erg === -1 ? 'gewinnt' : erg ? 'lose' : 'du', .3); this.ein.an = false; this.ui.bon({ erg, sieger: w >= 0 ? L[0][1] : '', zeilen: L, satz, knoepfe: K });
  }
  pause() { if (!this.szene || !this.m || this.halt || this.ui.u.querySelector('.bonblatt')) return; const on = this.art === 'online'; this.halt = true; $('touch').hidden = true; this.ton.dumpf(true); this.ein.leer(); this.ein.an = false; this.ui.pauseB({ weiter: () => { this.halt = false; this.ein.leer(); this.ein.an = true; this.ton.dumpf(false); this.ui.leer(); if (this.m?.s.ph === 'letzte') this.ui.finisherWahl(this.m.s.win); this.touchAn(); }, auf: () => { this.halt = false; if (on) this.raumZu(); this.ui.menue(); } }); }

  // ---------- Räume ----------
  async raum(code, neuR) {
    this.raumZu(); const n = nameOk(set.name) || this.ui.t.namen[Math.floor(Math.random() * 4)], o = { version: VERSION, takt: 66 }; if (U.get('mqtt')) o.vermittler = [U.get('mqtt')]; if (U.get('relay')) o.nurVermittler = true; if (U.get('mqtt')) o.ice = []; const z = this.z = new Netz('pfandkampf', o); this.ui.verbinde(); z.on('i', (m) => { if (this.m?.rein && m && Array.isArray(m.b)) this.m.rein(m); }); z.on('stand', (d) => this.stand(d)); z.on('hilf', () => { if (z.isHost) this.gibStand(); }); z.on('liste', () => this.liste()); z.on('neu', () => this.wiederda()); z.on('kommt', () => this.wiederda()); z.on('geht', (p) => this.geht(p)); z.on('host', () => this.liste());
    code = neuR ? neuerCode() : sauber(code); const r = await z.join(code, n, neuR, { ch: set.ch, ok: false, ar: set.arena }); if (this.z !== z) return; if (r !== 'ok') { if (r === 'weg') return; this.z = null; this.ui.freunde('', r); return; } history.replaceState(null, '', '#' + z.code); this.link = location.origin + location.pathname + '#' + z.code; this.raumDa = true; this.liste();
  }
  raumZu() { const z = this.z; this.z = null; this.raumDa = false; this.set_ = null; this.ui.lob = null; if (z) z.leave(); if (location.hash) history.replaceState(null, '', location.pathname + location.search); }
  lobbyInfo(i) { this.z?.setInfo(i); }
  zurLobby() { this.set_ = null; this.m = null; this.lobbyInfo({ ok: false }); this.schauZu('wahl'); this.ui.lob = null; this.liste(); }
  liste() {
    const z = this.z; if (!z || !this.raumDa || this.set_) return; const A = z.alle; if (A.length < 2 || ![...z.peers.values()][0].da) { this.ui.lob = null; if (!this.ui.u.querySelector('.riesig')) { this.schauZu('menue'); this.ui.warteRaum(z.code, this.link); } return; }
    const I = (p) => ({ ch: clamp(p.info?.ch | 0, 0, 7), ok: !!p.info?.ok, ar: ['kiosk', 'kuehl', 'strand'].includes(p.info?.ar) ? p.info.ar : 'kiosk' }), o = { ich: A.findIndex((p) => p.ich), host: z.isHost, namen: A.map((p) => p.name), info: A.map(I) }; if (this.ui.lob && this.ui.lob.o.host === o.host && this.ui.lob.o.ich === o.ich) this.ui.lob.neu(o); else { if (!this.ui.lob) { this.ton.spiel('wahl', { v: .8 }); this.ton.sag('turm'); } this.ui.lobby(o); }
    if (z.isHost && o.info.every((i) => i.ok)) this.gibStart(A, o);
  }
  gibStart(A, o) { const d = { p: A.map((p) => p.id), n: o.namen, ch: o.info.map((i) => i.ch), ar: o.info[o.ich].ar, ep: Date.now(), F: 0, s: null }; this.z.send('stand', d); this.stand(d); }
  gibStand() { // Wiedereinstieg oder Prüfsumme ungleich: der Gastgeber gibt seinen Stand vor
    const z = this.z, m = this.m, S = this.set_; if (!z || !m?.stand || !S) return; const g = [...z.peers.keys()][0]; if (!g) return; const i = this.ich; S.p[1 - i] = g; S.p[i] = z.id; const { F, s, m: M } = m.stand(), ep = Date.now(); z.send('stand', { ...S, ep, F, s }); m.setz(ep, F, s, M); m.finF = s.ph === 'fin' || s.ph === 'ende' ? F : undefined; }
  async stand(d) { this.uhr = undefined;
    const z = this.z; if (!z || !d || !Array.isArray(d.p) || !Array.isArray(d.ch)) return; const ich = d.p.indexOf(z.id); if (ich < 0) return; d.ch = d.ch.map((c) => clamp(c | 0, 0, 7)); d.n = d.n.map((n) => nameOk(n) || '?'); if (!['kiosk', 'kuehl', 'strand'].includes(d.ar)) d.ar = 'kiosk'; const laeuft = this.set_ && this.szene && this.art === 'online' && this.ch[0] === d.ch[0] && this.ch[1] === d.ch[1] && d.s; this.set_ = d; this.ich = ich; this.art = 'online'; this.ein.zwei = false; this.namen = d.n; this.ui.lob = null; const s = d.s || neu(...d.ch), m = new Online(z, ich, () => (this.halt ? 0 : this.lies(0))); m.setz(d.ep, d.F, s); m.schief = () => { if (z.isHost) this.gibStand(); else z.send('hilf', 1); };
    if (laeuft) { const alt = this.m.s.ph; this.m = m; if (s.ph !== 'letzte' && alt === 'letzte') this.ui.leer(); return; } this.m = null; this.mWart = m; await this.baue(...d.ch, d.ar, d.n, {}); if (this.set_ !== d || this.z !== z) return; this.m = m; this.touchAn(); if (s.ph === 'letzte') this.ui.finisherWahl(s.win); this.ui.lade.classList.add('weg');
  }
  wiederda() { if (this.set_ && this.m && this.z?.isHost && this.m.s.ph !== 'ende') this.gibStand(); else this.liste(); }
  geht(p) { if (this.set_ && this.m && this.m.s.ph !== 'ende') this.wegN = p.name; else if (!this.set_) this.liste(); }

  // ---------- Bildschleife ----------
  schleife(jetzt) {
    requestAnimationFrame((t) => this.schleife(t)); const dt0 = Math.min(.1, (jetzt - (this.jetzt ?? jetzt)) / 1000); this.jetzt = jetzt; if (window.HALT) return; this.schritt(dt0);
  }
  // Online läuft der Kampf nach der echten Uhr weiter, auch wenn dieses Gerät langsam malt oder das Fenster verdeckt ist. Sonst bremst einer den anderen aus
  rechne(E) {
    const m = this.m, t = performance.now(); if (!m?.setz) return; this.acc = Math.min(this.acc + (t - (this.uhr ?? t)) / 1000, .6); this.uhr = t; if (!this.nebenbei) this.nebenbei = takt(30, () => { if (this.m?.setz && this.szene && performance.now() - this.uhr > 70) this.rechne((x, s) => this.melde(x, s)); });
    while (this.acc >= 1 / 60) { this.acc -= 1 / 60; m.tick(E); if (m.rn - m.n > 6 && m.da > m.n + 2) m.tick(E); }
  }
  schritt(dt) {
    this.g.regel(dt); if (this.szene) {
      const m = this.m, on = this.art === 'online'; if (this.ein.an && this.ein.pause()) this.pause(); if (m && (!this.halt || on)) {
        const E = (x, s) => this.melde(x, s); if (on) this.rechne(E); else { this.acc = Math.min(this.acc + dt, .1); while (this.acc >= 1 / 60) { this.acc -= 1 / 60; m.tick(E); } } if (on) { const p = [...(this.z?.peers.values() || [])][0]; if (p) this.wegN = null; this.ui.warte(this.wegN ? this.ui.t.weg(this.wegN) : m.wart > 50 ? this.ui.t.warteA(p?.name || '…') : ''); }
        this.szene.glatt = m.gl; this.szene.bild(dt, m.s, m.vor, this.acc * 60); this.ui.hudBild(m.s, dt); if (this.phA !== m.s.ph) { this.phA = m.s.ph; if (m.s.ph !== 'letzte' && this.ui.fw) { this.ui.fw = null; if (this.ui.u.querySelector('.finwahl')) this.ui.leer(); } this.touchAn(); } } else if (m) { /* Pause: Bild steht */ }
    } else this.schau?.bild(dt);
  }
}
const name = (i) => AUSSEHEN[REIHE[i]].name, neuesBild = () => new Promise((r) => { let f = 0; const w = () => { if (!f) { f = 1; r(); } }; requestAnimationFrame(() => setTimeout(w, 0)); setTimeout(w, 120); });
const S = window.S = new Spiel(); document.documentElement.lang = set.lang;
S.ein.artNeu = () => { S.touchAn(); if (S.szene && S.m?.s.ph === 'letzte' && S.ui.fw) S.ui.finisherWahl(S.m.s.win); }; S.ein.padNeu = (da) => { S.ui.hinweis(da ? S.ui.t.padDa : S.ui.t.padWeg); if (!da && S.szene && S.art !== 'online') S.pause(); }; S.ein.taste = (e) => { if ((e.code === 'Escape' || e.code === 'KeyP') && S.szene && !S.ui.u.querySelector('.blatt')) { S.pause(); e.stopImmediatePropagation(); } };
document.addEventListener('visibilitychange', () => { S.ton.ruhe(document.hidden); if (document.hidden && S.szene && S.art !== 'online') S.pause(); S.ein.leer(); });
for (const n of ['pointerdown', 'keydown', 'touchend']) addEventListener(n, () => S.ton.start(), { capture: true });
addEventListener('hashchange', () => { const c = sauber(location.hash.slice(1)); if (c.length === 5 && c !== S.z?.code) { S.raumZu(); S.schauZu('menue'); S.ui.freunde(c); } });
(async () => {
  const ui = S.ui; ui.ladeStand(.1, ui.t.ladt); const F = ['400 40px dela', '600 20px sofia', '900 20px sofia', '20px bon', ...['kola', 'pepzi', 'spritz', 'fanta', 'bulle', 'monsta', 'kapri', 'alm'].map((k) => '40px l_' + k)];
  for (const k of ['kola', 'pepzi', 'spritz', 'fanta', 'bulle', 'monsta', 'kapri', 'alm']) document.fonts.add(new FontFace('l_' + k, `url(assets-5d23fd/font/l_${k}.woff2)`)); await Promise.all([Promise.all(F.map((f) => document.fonts.load(f, 'Aa€').catch(() => 0))).then(() => ui.ladeStand(.4)), S.ton.laden(set.lang).then(() => ui.ladeStand(.7)).catch((e) => console.warn('Ton', e.message))]);
  const c = sauber(location.hash.slice(1)); S.schauZu('menue'); if (c.length === 5) ui.freunde(c); else ui.menue(); ui.ladeStand(1); requestAnimationFrame((t) => S.schleife(t)); await neuesBild(); ui.lade.classList.add('weg'); window.BEREIT = 1;
})();
