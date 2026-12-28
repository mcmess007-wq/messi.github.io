// Spielkern: Zustände, Hauptschleife, Mechaniken, Kamera- und Bandeffekte.
import * as THREE from '../lib/three.module.min.js';
import { Gfx, hole } from './gfx.js';
import { Audio } from './audio.js';
import { Input } from './input.js';
import { Player } from './player.js';
import { Hunter } from './hunter.js';
import { Ents } from './ents.js';
import { UI } from './ui.js';
import { Osd } from './osd.js';
import { canvasTex, P } from './props.js';
import { NOTES, HINTS, TODE, URSACHE, VERSUCH, STICKER, lang, setLang, levelName, txt } from './text.js';
import { REIHE, levelNr } from './reihe.js';
import { Luege } from './luege.js';
import { LEVELS } from './levels.js';
import { Models } from './models.js';
import { Tapes } from './tapes.js';
import { smileMesh } from './smiler.js';
import { Koop } from './koop.js';
import { schleif } from './schleif.js';
import { anzugLaden } from './anzug.js';
import { sauber } from './netz.js';
const V = THREE.Vector3, clamp = (a, b, c) => Math.max(b, Math.min(c, a)), sm = (t) => t * t * (3 - 2 * t);
export const DIFF = {
  explore: { get name() { return txt('Erkunden'); }, monster: false, hear: 0, see: 0, search: 0, wind: 1, chase: 0, drain: .6 },
  normal: { get name() { return txt('Normal'); }, monster: true, hear: 1, see: 1, search: 17, wind: 1, chase: 4.2, drain: 1 },
  hard: { get name() { return txt('Albtraum'); }, monster: true, hear: 1.3, see: 1.4, search: 26, wind: .7, chase: 4.75, drain: 1.5, perma: true },
};
const SET = { q: 'high', tape: 1, bright: 1, fov: 74, bob: 1, shake: 1, sens: 1, inv: false, vol: .9, music: .8, subs: true, flash: 1, osd: true, mb: true, lang: 'en' };
const KEY = 'noclip-v1';

export class Game {
  constructor(canvas, opts = {}) {
    this.canvas = canvas; this.opts = opts; this.loadStore(); setLang(this.set.lang); if (opts.q) this.set.q = opts.q; this.state = 'boot'; this.t = 0; this.rt = 0; this.playT = 0; this.fade = 1; this.glitch = 0; this.flicker = 0; this.flashK = 1; this.adren = 0; this.flashW = 0; this.bursts = []; this.co = []; this.digits = []; this.inv = { notes: [], tape: [], seen: [] }; this.objective = ''; this.cam = { x: 0, y: 1.6, z: 0 }; this.near = 0; this.slow = 1; this.osdMode = 'rec'; this.scale = 1; this.ft = 16; this.tries = 1; this.diff = DIFF.normal; this.dir = { leash: [14, 30], heat: 0 };
    this.input = new Input(canvas); this.gfx = new Gfx(canvas, this.set.q); this.audio = new Audio(); this.ui = new UI(this); this.luege = new Luege(this); this.osd = new Osd(this); this.player = new Player(this); this.gfx.post.cam.mat.uniforms.uOsd.value = this.osd.tex;
    this.mp = new Koop(this); this.input.fang = () => this.fang(); this.input.onLock = (l) => { if (!l && this.state === 'play' && !this.softUnlock && !this.umbau && !this.input.lockFailed) this.pause(); }; addEventListener('resize', () => this.resize()); document.addEventListener('visibilitychange', () => { if (document.hidden && this.state === 'play') this.pause(); this.audio.sleep(document.hidden); });
    if (matchMedia('(pointer:coarse)').matches && !matchMedia('(any-pointer:fine)').matches) { this.input.touch = true; document.body.classList.add('tch'); }
    addEventListener('touchstart', () => { if (!document.body.classList.contains('tch')) { document.body.classList.add('tch'); this.input.touch = true; } }, { once: true, passive: true }); document.addEventListener('fullscreenchange', () => { this.ui.onFull(); this.resize(); if (!document.fullscreenElement && this.state === 'play' && this.input.lockFailed && !this.input.touch) this.pause(); });
    if (this.input.touch && !this.setQ && !opts.q) { this.set.q = this.gfx.maxDraw < 6 ? 'low' : 'mid'; this.gfx.setQuality(this.set.q); }
  }
  // Zusammen spielen: Pause und Lesen halten die Welt nicht an. Was die Handlung in der Zeit am Zustand ändert, gilt danach
  get state() { return this._s; }
  set state(v) { if (this.mp?.an && (this._s === 'pause' || this._s === 'read')) { if (v === 'play' || v === 'cut') { this._nach = v; return; } this.closeAll(); } this._nach = null; this._s = v; }
  frei() { const n = this._nach || 'play'; this._nach = null; this._s = n; }
  closeAll() { if (this._s === 'pause' || this._s === 'read') { this.ui.ausBuch = null; this.ui.show('note', false); this.ui.show('book', false); this.ui.show('pan', false); this.frei(); this.softUnlock = false; this.input.enabled = true; } if (this.call) this.hang(false); }
  get lauf() { return this.mp.an ? { x: this.mp.x } : this.diffId === 'hard' ? null : this.save.run; } // Spielstand, von dem aus eine Ebene startet
  get world() { return this.gfx.world; } get field() { return this.gfx.field; }
  // ---------- Speichern ----------
  loadStore() { let d = {}; try { d = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { /* kein Speicher verfügbar */ } this.set = { ...SET, ...(d.set || {}) }; this.setQ = !!d.set?.q; this.save = { run: null, notes: [], tapes: [], ends: [], stats: { deaths: 0, best: 0 }, ...(d.save || {}) }; if (this.save.stats.best < 300) this.save.stats.best = 0; /* unter fünf Minuten schafft es niemand von vorne: alte Fehlmessung */ }
  store() { try { localStorage.setItem(KEY, JSON.stringify({ set: this.setQ ? this.set : { ...this.set, q: undefined }, save: this.save })); /* nur eine selbst gewählte Qualität merken */ } catch (e) { /* kein Speicher verfügbar */ } }
  checkpoint() { const p = this.player, L = this.level; if (this.mp.an) { if (this.mp.host && L.id !== 'home') { this.save.mrun = { v: 2, level: L.id, seed: L.seed, diff: this.diffId, stage: Math.floor(L.stage || 0), x: L.saveState?.() || null, digits: this.digits, inv: { tape: this.inv.tape }, playT: this.playT }; this.store(); } return; } if (this.diffId === 'hard') return; /* Albtraum speichert nicht, der normale Stand bleibt liegen */ this.save.run = { v: 2, level: L.id, name: L.name, seed: L.seed, diff: this.diffId, digits: this.digits, stage: L.stage || 0, inv: this.inv, playT: this.playT, tries: this.tries, flg: this.flg, p: { bat: p.bat, batts: p.batts, water: p.water, bottles: p.bottles, sanity: p.sanity, fuses: p.fuses }, x: L.saveState?.() || null }; this.store(); }

  // ---------- Laden ----------
  async boot() {
    const ui = this.ui, A = this.opts.nosound ? null : this.audio; ui.progress(.1, txt('Band wird eingelegt'), true); this.models = new Models(this.gfx); if (!this.gfx.ok) { ui.progress(0, txt('Dein Browser kann die Grafik nicht darstellen (WebGL2 mit Float-Texturen fehlt).')); return false; }
    const v = this.VJ = await hole('assets/voices.json'), T = (L) => L.flatMap((n) => [n, n + '_n']), q = this.ld = { vor: A ? 0 : 1, ton: A ? 0 : 1, mob: 0, wand: 0 }; this.lines = v[lang].l;
    // Zuerst nur, was das Hauptmenü zeigt: So steht es auch bei langsamer Leitung schnell. Danach im Hintergrund, in der Reihenfolge, in der man es braucht:
    // Stimmen und Töne fürs Vorspiel, dann Möbel und die übrigen Wände, zuletzt die restlichen Töne. enter() wartet mit Ladebalken, falls jemand schneller ist
    await Promise.all([this.gfx.loadTextures([...T(['wallpaper', 'carpet', 'ceiling']), 'macro'], (p) => ui.progress(.1 + .9 * p, null, true)), ...['30px VT323', '600 30px "Archivo Narrow"', '30px "Covered By Your Grace"'].map((f) => document.fonts.load(f).catch(() => 0))]);
    let mob; const moebel = () => mob = mob || Promise.all([this.gfx.loadTextures(T(['wood', 'metal', 'concrete', 'tile']), (p) => { q.wand = p; }), this.models.load((p) => { q.mob = p; })]); A?.fetchAll(v[lang], (x, y) => { q.vor = x; q.ton = y; }, moebel);
    q.zuhause = Promise.resolve(A?.da0).then(moebel).then(() => { q.ok0 = true; }); q.alles = Promise.all([q.zuhause, A?.da]).then(() => { q.ok1 = true; }); for (const p of [q.zuhause, q.alles]) p.catch(() => 0); if (this.opts.manual) await q.alles;
    ui.progress(1, txt('Bild wird scharf gestellt')); await new Promise((r) => setTimeout(r, 30)); this.ents = new Ents(this); this.gfx.cull = (c) => this.ents.cull(c); this.hunter = new Hunter(this); this.tapes = new Tapes(this); this.resize(); this.applySettings(); this.kpD = new THREE.Mesh(new THREE.CircleGeometry(.0022, 16), new THREE.MeshBasicMaterial({ color: 0xffe135, transparent: true, opacity: .9, depthTest: false })); this.kpD.renderOrder = 50; this.kpD.visible = false; this.gfx.scene.add(this.kpD); addEventListener('pointermove', (e) => { if (this.state === 'menu' && e.pointerType === 'mouse') this.level.schau?.(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1); }, { passive: true }); for (const n of ['pointerdown', 'touchend', 'keydown']) addEventListener(n, () => { if (this.state === 'menu') this.audio.start(); }, { capture: true, passive: true }); /* das Summen im Menü beginnt mit der ersten Berührung, früher erlaubt es kein Browser */ this.toMenu(true); await this.warm(); ui.show('load', false); this.last = performance.now(); if (!this.opts.manual) requestAnimationFrame((n) => this.frame(n)); const ein = () => { const c = sauber(location.hash.slice(1)); if (c.length === 5 && this.state === 'menu' && this.mp.n.code !== c) { if (this.mp.n.an) this.mp.raus(); ui.raum(c); } }; ein(); addEventListener('hashchange', ein); return true;
  }
  // Vollbild an oder aus, keep merkt sich den Wunsch. Auf dem Handy gleich quer. Antwort: ob es geklappt hat
  async full(on = !document.fullscreenElement, keep = true) {
    if (keep) { this.set.fs = on; this.store(); } if (!document.fullscreenEnabled) return false; if (on === !!document.fullscreenElement) return true;
    try { await (on ? document.documentElement.requestFullscreen({ navigationUI: 'hide' }) : document.exitFullscreen()); } catch (e) { return false; }
    if (on && this.input.touch) screen.orientation?.lock?.('landscape').catch(() => 0); return true;
  }
  // Im Vollbild spielen? Handys von sich aus, sonst nach Wunsch
  get voll() { return this.set.fs ?? this.input.touch; }
  // Maus fangen und, falls gewünscht, zurück ins Vollbild (Esc verlässt im Browser immer beides), alles mit einem Klick. Vollbild verbraucht den Klick und löst die Maus.
  // Darum fangen, selbst loslassen, Vollbild, wieder fangen: Wer selbst losgelassen hat, darf das ohne neuen Klick
  async fang() {
    const I = this.input; if (this.umbau) return; if (I.k.Escape) { await I.escLos(); if (!I.enabled || this.softUnlock || I.locked) return; } const da = await I.lock(); if (this.softUnlock) { I.unlock(); return; } /* inzwischen Pause oder Notizbuch */ if (!this.voll || !I.enabled || !document.fullscreenEnabled || document.fullscreenElement) return; if (!da || I.touch) { await this.full(true, false); return; }
    this.umbau = true; const ms = (t) => new Promise((r) => setTimeout(r, t)), um = new Promise((r) => document.addEventListener('fullscreenchange', r, { once: true })); I.unlock(); if (await Promise.race([this.full(true, false), ms(2500)])) { await Promise.race([um, ms(1200)]); await ms(100); }
    const ok = !I.enabled || await I.lock(); this.umbau = false; if (this.softUnlock) I.unlock(); else if (!ok && this.state === 'play') this.pause();
  }
  resize() { // echte Bildschirmpunkte (bis 1080 Zeilen)
    let w = innerWidth, h = innerHeight; if (w < 2 || h < 2) return; const d = this.input.touch || this.set.q === 'low' ? 1 : clamp(devicePixelRatio || 1, 1, Math.max(1, 1080 / Math.min(w, h))); w = Math.round(w * d) & ~1; h = Math.round(h * d) & ~1; const M = this.state === 'menu'; this.gfx.scale = M ? this.menuPx() / this.gfx.q.px : this.scale; this.gfx.smp = M && !this.input.touch ? 4 : null; this.gfx.resize(w, h); this.osd.next = 0;
  }
  // Sprache wechseln (im Hauptmenü): Texte, Schilder im Hintergrund und Stimmen
  language(l) { if (l === lang || this.state !== 'menu') return; this.set.lang = l; setLang(l); this.store(); this.lines = this.VJ[l].l; for (const k in this._nt) this._nt[k].dispose(); this._nt = null; this.ui.relabel(); if (!this.opts.nosound) this.audio.voicePack(this.VJ[l]).catch((e) => console.warn('Stimmen', e.message)); this.toMenu(); }
  // Das Hauptmenü ist zum Lesen da und fast unbewegt: volle Schärfe, egal welche Stufe, und erst weniger, wenn es unter 26 Bilder fällt
  menuPx() { return (this.input.touch ? this.gfx.q.px * 1.5 : 1920 * 1080) * (this.mb ??= 1); }
  setQuality(q) { this.gfx.setQuality(q); this.scale = 1; this.resize(); }
  applySettings() { const s = this.set, i = this.input; i.sens = s.sens; i.invert = s.inv; this.audio.setVol('master', s.vol); this.audio.setVol('music', s.music); this.osdOff = !s.osd; }
  click() { this.audio.start(); this.audio.play('click', { vol: .35, bus: 'ui' }); }

  // ---------- Zustände ----------
  async load(id, seed) { // Ebene aufbauen
    this.co = []; this.flows = []; this.canSkip = false; this.hunter.reset(); this.audio.stopAll(.2); this.stopMusic(.3); this.kp = null; this.call = null; this.slow = 1; this.hiding = false; this.god = false; this.playing = null; this.camOv = null; this.focusA = null; this.bursts = []; this.near = 0; this.map = null; this.glitch = 0; this.fade = 1; { const p = this.player; p.tether = null; p.moveLock = 0; p.grab = false; this.hudBlock = false; this.audio.duck(20000, .1); this.ui.lungs(false); this.ui.answer(null); if (this.hsM) { this.hsOn = false; this.hsT = 0; this.hsM.visible = false; } if (this.kpD) this.kpD.visible = false; } /* wer mitten im Anruf oder im Griff ins Menü geht, nimmt sonst etwas davon mit */ this.tapes?.stop(); this.level?.dispose?.(); const L = this.level = new LEVELS[id](this, seed); this.audio.world = null; L.build(); for (let t = 1; t < 5 && L.id < 2 && !L.solvable(); t++) { L.dispose?.(); L.seed = seed + t * 1009; L.build(); } this.audio.world = this.world; this.audio.field = this.field; this.audio.setSpace(L.space || 'carpet'); this.space = 0; this.input.k = {}; return L;
  }
  // Grafik vorwärmen; dauert das länger, steht es auf dem schwarzen Bild
  async warm() { if (this.skip || (this.opts.manual && !this.opts.warm)) return; const t = setTimeout(() => this.ui.title('', txt('Band wird eingelegt')), 900); if (!this.sM) { const M = smileMesh(this.gfx.mats); this.sM = new THREE.Mesh(M.geo, M.mat); } try { await this.gfx.warm([this.sM]); } catch (e) { console.warn('Vorwärmen', e.message); } clearTimeout(t); this.ui.title('', '', false); this.last = performance.now(); }
  setDiff(d) { this.diff = DIFF[d] || DIFF.normal; }
  toMenu(first) { this.state = 'menu'; for (const f of this.mp.F.values()) f.aus(); this.hudShow(false); this.ui.pause(false); this.ui.title('', '', false); this.ui.hush(); this.input.enabled = false; this.softUnlock = true; this.input.unlock(); this.osdMode = 'play'; this.blackV = 0; this.ui.black(0); this.load('menu', this.opts.seed || (Math.random() * 1e9 | 0)); this.level.menu?.(); this.mt = 0; this.mN = 15 + Math.random() * 12; this.freshN = 4; this.ui.menu(true); this.mTon = !!this.audio.decoding; this.ambience(); }
  newRun(diff, lvl = this.opts.lvl ?? 'home', stage = 0, sprung = false) { if (this.mp.n.an) this.mp.raus(); this.save.stats.runs = (this.save.stats.runs || 0) + 1; this.diffId = diff; this.diff = DIFF[diff]; this.digits = []; this.inv = { notes: [], tape: [], seen: [] }; this.playT = 0; this.tries = 1; this.flg = sprung ? { sprung: 1 } : {}; this.newSt = []; const p = this.player, n = sprung && lvl > 0 ? 1 : 0; Object.assign(p, { bat: 100, batts: n, water: n, bottles: n, sanity: 100, flash: false, zoom: 0, fuses: 0 }); this.enter(lvl, this.opts.seed || (Math.random() * 1e9 | 0), true, stage); }
  // Stände von vor dem Umbau: Die Flucht gehörte noch zum Rohrtunnel, jetzt ist sie eine eigene Ebene
  stand2(r) { return r && !r.v && r.level === 3 && r.stage >= 1 ? { ...r, v: 2, level: 999, x: null } : r; }
  continueRun() { const r = this.stand2(this.save.run); if (!r) return; if (this.mp.n.an) this.mp.raus(); this.diffId = r.diff; this.diff = DIFF[r.diff]; this.digits = [...r.digits]; this.inv = JSON.parse(JSON.stringify(r.inv)); this.playT = r.playT; this.tries = r.tries; this.flg = { ...(r.flg || { lampe: 1, jagd: 1 }) }; this.newSt = []; Object.assign(this.player, r.p, { flash: false, zoom: 0 }); this.enter(r.level, r.seed, true, r.stage); }
  // Ist noch nicht alles da, was diese Ebene braucht (langsame Leitung): Ladebalken, bis es reicht
  async geladen(id) {
    const q = this.ld, z = id === 'home', ui = this.ui; if (z ? q.ok0 : q.ok1) return; const bar = () => ui.progress(z ? .45 * q.vor + .33 * q.mob + .22 * q.wand : .72 * q.ton + .17 * q.mob + .11 * q.wand); ui.progress(0, txt('Band wird eingelegt')); bar(); document.getElementById('load').classList.add('sw'); ui.show('load', true); const t = setInterval(bar, 120);
    try { await (z ? q.zuhause : q.alles); } catch (e) { console.error(e); ui.progress(0, txt('Das Band klemmt: {0}. Lade die Seite neu.', e.message)); await new Promise(() => {}); } finally { clearInterval(t); } ui.show('load', false);
  }
  async enter(id, seed, fromMenu, stage = 0) { // Aus einem Klick heraus aufgerufen (Ton + Maus)
    const nr = this.lnr = (this.lnr || 0) + 1, alt = () => this.mp.an && nr !== this.lnr; // zu mehreren kann beim Laden schon die nächste Ebene kommen: Dann gilt nur die neueste
    let fang; if (fromMenu) { this.audio.start(); this.softUnlock = false; this.input.enabled = true; fang = Promise.race([this.fang(), new Promise((r) => setTimeout(r, 1500))]); this.canvas.focus({ preventScroll: true }); }
    if (fromMenu && this.state === 'menu') this.foto7(); this.ui.menu(false); this.ui.show('pan', false); if (fromMenu && this.state === 'menu' && !this.opts.manual) await this.level.exit?.(); this.state = 'load'; this.ui.black(1); this.osdMode = 'rec'; await new Promise((r) => setTimeout(r, 60)); await fang; /* erst Maus und Vollbild, dann die schwere Arbeit */ await this.geladen(id); const vor = this.lq; let fertig; this.lq = new Promise((q) => { fertig = q; }); let L; try { await vor; if (alt()) return; L = await this.load(id, seed); await this.warm(); } finally { fertig(); } if (alt()) return; if (this.mp.an) this.mp.lief = false; { const A = this.audio, W = [A.ready ? null : id === 'home' ? A.dec0 : A.decoding, A.vjob]; if (W.some(Boolean)) await Promise.race([Promise.all(W), new Promise((r) => setTimeout(r, 9000))]); } if (this.mp.an) { if (!await this.mp.bereit(id) || alt()) return; this.ui.title('', '', false); this.last = performance.now(); if (this.state !== 'load') return; } L.stage = stage; { const r = this.save.run, x = this.mp.an ? this.mp.x : fromMenu && r?.level === id ? r.x : null; L.zn = x?.zn || 0; } this.hudShow(true); this.ambience(); this.state = 'cut'; this.blackV = 0; this.hint(''); L.start(fromMenu, stage); if (this.mp.an) this.mp.gestartet(); if (id !== 'home') this.checkpoint(); this.osd.next = 0; this.mercy = 0;
  }
  // Sammelsticker: einmal je Spieler, klebt kurz im Bild
  // Zählt dieser Durchgang? Wer allein mittendrin startet (Levelauswahl), sammelt nichts: keine Sticker, Enden, Kassetten, Zettel, Bestzeit. Weiterspielen behält den Vermerk (flg). Zu mehreren beginnt jede Runde vorne
  get zaehlt() { return this.mp.an || !this.flg?.sprung; }
  sticker(id) { const s = this.save; s.st = s.st || []; if (!this.zaehlt || !STICKER[id] || s.st.includes(id)) return; s.st.push(id); this.store(); (this.newSt = this.newSt || []).push(id); if (this.osdOff) this.hint(txt('Sticker: {0}', STICKER[id][0]), 4); else this.osd.stick(STICKER[id][0]); }
  // nächste Ebene, ohne neuen Klick
  nextLevel(id) { const g = this; if (this.mp.an && LEVELS[id]) { this.mp.weiter(id); return; } if (this.level?.id === 0 && id === 1 && this.diff.monster) { if (!this.flg?.jagd) this.sticker('leise'); if (!this.flg?.lampe) this.sticker('dunkel'); } if (!LEVELS[id]) { if (this.diffId !== 'hard') this.save.run = null; this.store(); this.finish(txt('Fortsetzung folgt'), [txt('Du bist durch, in {0}.', this.fmt(this.playT)), txt('Der Tunnel riecht nach Chlor.')]); return; } this.state = 'load'; this.digits = []; setTimeout(() => g.enter(id, (Math.random() * 1e9) | 0, false, 0), 30); }
  hudShow(on) { this.ui.hud.hidden = !on; this.gfx.post.cam.mat.uniforms.uOsdK.value = 1; }
  pause() { if (this.state !== 'play') return; this.state = 'pause'; this.input.enabled = false; this.softUnlock = true; this.input.unlock(); if (this.mp.an) { this.input.k = {}; this.ui.pause(true); return; } this.audio.hold(true); this.audio.duck(700); this.audio.master?.gain.setTargetAtTime(this.set.vol * .35, this.audio.ctx.currentTime, .1); this.ui.pause(true); }
  // Weiter nach der Pause. Die Zeit steht, bis Maus und Vollbild wieder da sind, sonst erwischt dich beim Umschalten etwas, das du nicht sehen konntest. Dauert es zu lange, geht es trotzdem los
  async resume() {
    const I = this.input; if (this.state !== 'pause' || I.enabled) return; this.ui.pause(false); I.enabled = true; I.k = {}; this.softUnlock = false; this.canvas.focus({ preventScroll: true });
    const da = this.fang(), warte = !this.opts.manual && (I.had || !I.lockFailed); if (warte) await Promise.race([da, new Promise((r) => setTimeout(r, 3000))]); if (this.state !== 'pause') return;
    this.frei(); if (!this.mp.an) this.audio.duck(20000); this.audio.hold(false); this.audio.setVol('master', this.set.vol); if (warte && (document.hidden || I.had && !I.touch && !I.lockFailed && !document.pointerLockElement)) this.pause(); // währenddessen weggeschaltet oder Esc gedrückt
  }
  // Schon einmal ein Ende gesehen? Dann ist manches ein bisschen anders
  get wieder() { return this.save.ends.length > 0; }
  // Die siebte Kassette liegt da, wenn man die anderen sechs kennt und das Hauptmenü fotografiert ist
  tape7ok() { return !!this.t7 && [0, 1, 2, 3, 4, 5].every((i) => this.save.tapes.includes(i)) && !this.inv.tape.includes(6); }
  // Fotos vom echten Hauptmenü, erst leer, dann steht jemand darin
  foto7() {
    const L = this.level, h = this.hunter; if (this.t7 || this.skip || !L?.spook || ![0, 1, 2, 3, 4, 5].every((i) => this.save.tapes.includes(i))) return; try {
      const F = [], pan = [L.pan, L.panTo], fuer = [L.mass, this.gfx.smp]; L.pan = L.panTo = 0; L.mass = [960, 720]; this.gfx.resize(960, 720); const knips = (z = 1) => { this.freshN = 3; for (let i = 0; i < 24; i++) this.menuCam(1 / 30); for (let i = 0; i < 3; i++) { this.menuCam(1 / 60); this.gfx.post.fresh = true; this.gfx.render(1 / 60, this.rt); } const s = this.gfx.r.domElement, c = document.createElement('canvas'); c.width = 480; c.height = 360; c.getContext('2d').drawImage(s, s.width * .665 * (1 - 1 / z), s.height * .47 * (1 - 1 / z), s.width / z, s.height / z, 0, 0, 480, 360); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; F.push(t); };
      h.reset(); knips(); for (const d of [9.5, 5.2]) { L.spook(h, d, 9); h.x = this.world.wrap(L.steht7(d)); knips(d < 6 ? 2.7 : 1.35); } h.reset(); [L.pan, L.panTo] = pan; L.mass = fuer[0]; this.resize(); this.t7 = F;
    } catch (e) { console.warn('Menüfoto', e); L.mass = null; this.resize(); }
  }
  readNote(id, N) { this.audio.play(this.audio.pick('paper', 2), { vol: .7 }); this.state = 'read'; this.ui.note(id); if (!this.inv.notes.includes(id)) this.inv.notes.push(id); if (this.zaehlt && !this.save.notes.includes(id)) { this.save.notes.push(id); this.store(); } if (this.save.notes.length >= 15) this.sticker('lesen'); this.rdT = 0; }
  readMap(c) { this.audio.play(this.audio.pick('paper', 2), { vol: .6 }); this.state = 'read'; this.rdT = 0; this.ui.sheet(c); }
  closeRead() { if (this.state === 'menu' || !['read'].includes(this.state)) { this.ui.show('note', false); return; } this.audio.play('paper1', { vol: .4 }); if (this.ui.ausBuch) { this.rdT = 0; this.ui.zumBuch(); return; } this.ui.show('note', false); this.ui.book(false); this.frei(); if (!this.input.locked) this.fang(); this.softUnlock = false; }
  openBook() { this.state = 'read'; this.rdT = 0; this.softUnlock = true; this.input.unlock(); this.audio.play('paper0', { vol: .5 }); this.ui.book(true); }

  // ---------- Abläufe (Coroutinen) ----------
  run(gen) { const c = { g: gen, w: 0, c: null, dead: false }; this.co.push(c); this._co(c, 0); return c; }
  // Handlung einer Ebene: endet beim Sterben, der nächste Versuch startet sie neu (sonst liefe sie danach doppelt)
  flow(gen) { const c = this.run(gen); this.flows.push(c); return c; }
  endFlows() { for (const c of this.flows) c.dead = true; this.flows = []; }
  _co(c, dt) { if (c.dead) return; if (c.w > 0) { c.w -= dt; if (c.w > 0) return; } if (c.c) { if (!c.c()) return; c.c = null; } const r = c.g.next(dt); if (r.done) { c.dead = true; return; } if (typeof r.value === 'number') c.w = r.value; else if (typeof r.value === 'function') c.c = r.value; }
  hint(t, s) { this.ui.hint(t, s); } tip(k, s = 7) { if (this.tips?.has(k)) return; (this.tips = this.tips || new Set()).add(k); const h = HINTS[k]; this.hint(this.input.touch && h[1] ? h[1] : h[0], s); }
  // Sprachzeile: Ton starten, Untertitel laufen an seiner Uhr. at = [x, y, z] für Stimmen im Raum. Liefert die Dauer
  say(id, { at, ...o } = {}) { const v = this.lines[id]; if (!v) { console.warn('Zeile fehlt', id); return 1; } const A = this.audio, h = at ? A.at('v_' + id, ...at, o) : A.play('v_' + id, { vol: 1, bus: 'ui', ...o }), r = o.rate || 1; if (this.call && !at) { this.voice = h; const T = this.call.T; if (T) this.mp.sende('sag', { id, x: T.x, y: T.y, z: T.z }); } this.ui.say(v, h, r); return v.d / r; }

  // ---------- Hauptschleife ----------
  frame(now) { requestAnimationFrame((n) => this.frame(n)); const raw = Math.max(0, now - this.last); this.last = now; if (document.hidden) return; const dt = Math.min(.05, raw / 1000); this.tick(dt); this.autoscale(raw); }
  autoscale(raw) { if (raw > 250) { this.lahm = (this.lahm || 0) + 1; if (this.lahm < 6) return; raw = 250; } else this.lahm = 0; /* ein Hänger zählt nicht, Dauerruckeln schon */ this.ft += (raw - this.ft) * .05; this.asT = (this.asT || 0) + raw; if (this.asT < 1400) return; this.asT = 0; if (this.state === 'menu') { if (this.ft > 39 && this.menuPx() > (this.input.touch ? this.gfx.q.px * .6 : 1152 * 648)) { this.mb *= .75; this.resize(); this.asT = -600; } return; } const min = this.set.q === 'low' ? .5 : .28, takt = this.takt || 16.7;
    if (!this.takt && this.scale < (min > .4 ? .55 : .4) && this.ft > 31.8 && this.ft < 35) { this.takt = 33.4; this.scale = 1; this.resize(); this.asT = -600; return; } // selbst mit einem Drittel der Bildpunkte genau 30 Bilder: Das Gerät bremst mit Absicht (Stromsparmodus), dann lieber scharf
    if (this.ft > takt * 1.29 && this.scale > min) { this.scale = Math.max(min, this.scale * (this.ft > takt * 1.9 ? .72 : .86)); this.upOk = (this.upOk || 0) + 1; this.resize(); this.asT = -600; } else if (this.ft > takt * 1.8 && this.scale <= min && this.set.q !== 'low' && !this.setQ) { this.set.q = 'low'; this.setQuality('low'); this.asT = -2500; /* kleiner geht nicht mehr: eine Stufe runter, solange niemand selbst gewählt hat */ } else if (this.ft < takt * 1.036 && this.scale < 1 && (this.upOk || 0) < 4) { this.scale = Math.min(1, this.scale * 1.08); this.resize(); } }
  tick(dt) {
    this.rt += dt; const I = this.input, S = this.state; if (this.slow < 1 && S !== 'menu') dt *= this.slow; this.ui.black(this.blackV || 0);
    if (S === 'menu') { this.t += dt; this.menuCam(dt); if (!this.mTon && this.audio.decoding) { this.mTon = true; this.ambience(); } }
    else if (S === 'play' || S === 'cut' || S === 'dead') { this.t += dt; if (S === 'play' || (this.mp.an && this.playT)) this.playT += dt; this.play(dt); this.ui.update(dt); }
    if (this.mp.an && (S === 'read' || S === 'pause')) { this.t += dt; this.playT += dt; this.play(dt); this.ui.update(dt); }
    if (S === 'read' && this.state === 'read') { this.rdT += dt; if (this.ui.cue && !this.mp.an) this.ui.cueUpdate(dt); if (this.rdT > .25 && I.pressed('KeyE', 'M0', 'Escape', 'Tab', 'Space')) this.closeRead(); }
    if (S !== 'boot' && S !== 'load') this.draw(dt); if (I.touch) this.ui.touchState(); I.end();
  }
  draw(dt) {
    if (this.freshN > 0) { this.freshN--; this.gfx.post.fresh = true; } this.fx(dt); this.osd.meters(); this.osd.draw(this.rt); const p = this.gfx.camera.position, A = this.audio; this.cam.x = p.x; this.cam.y = p.y; this.cam.z = p.z; if (this.world) { A.listener({ x: this.world.wrap(p.x), y: p.y, z: this.world.wrap(p.z) }, this.gfx.camera.rotation.y, this.gfx.camera.rotation.x); A.update(); } this.tapes.render(dt); if (!this.skip) this.gfx.render(Math.max(dt, 1 / 240), this.rt);
  }
  menuCam(dt) { this.mt += dt; const c = this.gfx.camera, L = this.level, t = this.mt; this.updLights(dt); const q = L.menuPose(t, dt), s = q.sway; c.position.set(q.x + Math.sin(t * .41) * .012 * s, q.y + Math.sin(t * .9) * .008 * s, q.z); c.rotation.set(q.p + Math.sin(t * .37) * .006 * s, q.yaw + Math.sin(t * .23) * .011 * s, Math.sin(t * .31) * .006 * s + (q.r || 0), 'YXZ'); if (c.fov !== q.fov) { c.fov = q.fov; c.updateProjectionMatrix(); } this.gfx.U.uFl.value.x = 0; c.updateMatrixWorld(); this.ui.place(L.rows(), L.telQuad()); { const h = this.hunter, p = this.player; p.yaw = q.yaw; p.x = q.x; p.z = q.z; if (!h.active && t > (this.mN ?? 16)) { this.mN = t + 34 + Math.random() * 25; if (L.quer && !L.panTo && !L.seq) L.spook(h); } if (h.active) h.update(dt); } this.ents.update(dt); this.fade = Math.min(1, t / .9); this.ambUpd(dt); }

  play(dt) {
    const I = this.input, p = this.player, w = this.world, live = this.state === 'play', c = this.gfx.camera;
    if (live && !this.kp) { if (I.pressed('Escape')) { this.pause(); return; } if (I.pressed('Tab')) { this.openBook(); return; } if (I.pressed('KeyF')) this.toggleFlash(); if (I.pressed('KeyG')) this.throwB(); if (I.pressed('KeyQ')) this.drink(); if (I.pressed('KeyR')) this.reload(); }
    if (I.pressed('KeyH')) { this.hudOff = !this.hudOff; this.ui.hud.style.opacity = this.hudOff ? 0 : 1; this.osd.next = 0; }
    if (!I.lockFailed) this._lf = false; else if (live && !this._lf) { this._lf = true; this.hint(I.had ? txt('Klick ins Bild, um dich umzusehen.') : txt('Halte die linke Maustaste gedrückt, um dich umzusehen.'), 7); } p.lookLock = !live || !!this.kp; if (!live) { p.vx = p.vz = 0; p.speed *= .9; } else if (this.kp) this.updKeypad(dt); else p.update(dt, I);
    const zu = live && !this.kp && (I.down('M2') || I.down('KeyX') || I.k.PZoom), za = live && !zu && !!this.playing && this.tvLook(this.playing.T); if (zu) this.autoZoom = false; else if (za) this.autoZoom = true; this.ui.sub.classList.toggle('low', za); const z = zu ? 1 : za ? .6 : 0; p.zoom += (z - p.zoom) * Math.min(1, dt * 5.5); 
    if (p.tether) { const d = w.dist(p.x, p.z, p.tether.x, p.tether.z); if (d > p.tether.r) { const k = p.tether.r / d, dx = w.d(p.tether.x, p.x), dz = w.d(p.tether.z, p.z); p.x = w.wrap(p.tether.x + dx * k); p.z = w.wrap(p.tether.z + dz * k); } }
    if (live) { this.updHide(dt); this.updBody(dt); }
    for (const k of [...this.co]) this._co(k, dt); this.co = this.co.filter((k) => !k.dead); if (!this.level || this.state === 'load' || this.state === 'menu') return;
    this.mp.update(dt); this.level.update(dt); if (this.mp.mein) this.hunter.update(dt); else if (!this.level.diver) this.mp.zeig(dt); if (!this.level || this.state === 'load' || this.state === 'menu') return;
    p.camera(c, dt, this.t); this.camOv?.(c, dt); if (p.zoom > .01 || this.camOv) { /* FOV wird vom Spieler gesetzt */ } c.updateMatrixWorld(); this.view(dt); this.ents.update(dt); this.updLights(dt); this.ambUpd(dt);
    // Blick auf Benutzbares
    const f = this._f = this._f || new V(); c.getWorldDirection(f); const a = live && !this.kp && !this.hudBlock ? this.call ? this.call.T.act : p.hidden ? null : this.ents.focus(c.position, f) : null; this.focusA = a;
    let mark = null; if (live && !this.kp && !p.hidden) { let bd = 4.2; const v = this._v = this._v || new V(); for (const q of this.ents.acts) { if (!q.pick || !q.on()) continue; const x = w.near(q.x, c.position.x), zz = w.near(q.z, c.position.z), d = Math.hypot(x - c.position.x, zz - c.position.z); if (d > bd) continue; v.set(x, q.y, zz).project(c); if (v.z > 1 || Math.abs(v.x) > .5 || Math.abs(v.y) > .62) continue; if (!this.field.clear2D(w.wrap(c.position.x), w.wrap(c.position.z), x - c.position.x, zz - c.position.z, .01)) continue; bd = d; mark = [(v.x * .5 + .5) * innerWidth, (.5 - v.y * .5) * innerHeight, clamp(120 / d, 24, 64) * (1 + 1.6 * p.zoom)]; } }
    this.callT = this.call ? (this.callT || 0) + dt : 0; const lab = p.hidden && live ? (this.hiding ? null : { label: txt('Rausgehen') }) : this.callT > (this.level.fin ? 0 : 4) ? null : a; this.ui.answer(live && this.call ? this.level.fin?.line : null); this.ui.prompt(lab, ...(mark || [0, 0, 0]), !!mark); if (live && !this.kp && I.pressed('KeyE', 'M0')) { if (p.hidden) this.unhide(); else if (!this.level.useFirst?.() && a) a.use(); }
  }
  tvLook(T) { const w = this.world, p = this.player, dx = w.d(p.x, T.x), dz = w.d(p.z, T.z), d = Math.hypot(dx, dz) || 1; return d < 3.4 && (-Math.sin(p.yaw) * dx - Math.cos(p.yaw) * dz) / d > .86; }
  // Körper: Licht, Nerven, Herz, Atem
  updBody(dt) {
    this.luege.update(dt);    const p = this.player, D = this.diff; if (p.flash) { p.bat = Math.max(0, p.bat - dt * .34 * D.drain); if (p.bat <= 0) { p.flash = false; this.audio.play('clickoff', { vol: .5 }); if (p.batts > 0) this.hint(this.input.touch ? txt('Die Batterien sind leer. Tippe auf LICHT.') : txt('Die Batterien sind leer. R wechselt sie.'), 4); else this.hint(txt('Die Lampe ist leer. Such Batterien.'), 4); } }
    this.adren = Math.max(0, this.adren - dt); const L = this.lum = this.hunter.lightAt.call({ g: this }, p.x, p.z); const dark = L < .18 && !p.flash; const s = (dark ? -.55 : L > .5 ? .25 : 0) - this.near * 1.1; p.sanity = clamp(p.sanity + dt * (p.sanity > 62 && s > 0 ? 0 : s) * (D.monster ? 1 : .3), 0, 100);
    const lo = this.lowS = clamp(1 - p.sanity / 55, 0, 1); if (lo > 0) { this.whT = (this.whT ?? 6) - dt * (.4 + lo); if (this.whT < 0) { this.whT = 7 + Math.random() * 12; const a = Math.random() * 6.28; this.audio.at(this.audio.pick('whisper', 3), p.x + Math.cos(a) * 1.4, 1.6, p.z + Math.sin(a) * 1.4, { vol: .25 + lo * .6, occ: false, ref: 1 }); } if (p.sanity < 45 && p.water > 0) this.tipOnce('water', this.input.touch ? txt('Du hörst Dinge. Trink Mandelwasser.') : txt('Du hörst Dinge. Q trinkt Mandelwasser.')); }
    const ex = p.tired > 0 || p.stam < 28; if (ex && !this.br) this.br = this.audio.play('breath_fast', { vol: .0, loop: true, fade: .3 }); if (this.br) { const v = p.tired > 0 ? .5 : clamp((40 - p.stam) / 40, 0, 1) * .38; this.br.set({ vol: v }); if (p.stam > 55) { this.br.stop(.8); this.br = null; } }
    const h = clamp(this.near * 1.2 + (this.adren > 0 ? .5 : 0) + lo * .35, 0, 1); this.hbT = (this.hbT || 0) - dt; if (h > .12 && this.hbT < 0) { this.hbT = .95 - h * .5; this.audio.play('heart', { vol: .22 + h * .5, rate: .95 + h * .15 }); }
  }
  tipOnce(k, t, s = 5) { this.tips = this.tips || new Set(); if (this.tips.has(k)) return; this.tips.add(k); this.hint(t, s); }
  sanity(d) { this.player.sanity = clamp(this.player.sanity + d, 0, 100); }

  // ---------- Aktionen ----------
  toggleFlash() { const p = this.player; if (p.flash) { p.flash = false; this.audio.play('clickoff', { vol: .55 }); return; } if (p.bat <= 0) { if (p.batts > 0) { this.reload(); return; } this.audio.play('click', { vol: .4 }); this.hint(txt('Die Lampe ist leer. Such Batterien.'), 3); return; } p.flash = true; if (this.level.id === 0 && this.flg) this.flg.lampe = 1; this.audio.play('click', { vol: .55 }); this.level.onFlash?.(true); }
  reload() { const p = this.player; if (!(p.batts > 0)) return; if (p.bat > 85) { this.hint(txt('Die Lampe ist noch fast voll.'), 2); return; } p.batts--; p.bat = 100; p.flash = true; if (this.level.id === 0 && this.flg) this.flg.lampe = 1; this.audio.play('battery', { vol: .8 }); this.osd.next = 0; }
  drink() { const p = this.player; if (!(p.water > 0)) return; p.water--; p.sanity = Math.min(100, p.sanity + 60); p.stam = 100; p.tired = 0; this.audio.play('gulp', { vol: .8 }); this.luege.aus(); this.hint(txt('Es wird still in deinem Kopf.'), 2.5); }
  throwB() { const p = this.player; if (!(p.bottles > 0) || p.hidden || this.call) return; p.bottles--; const f = new V(); this.gfx.camera.getWorldDirection(f); const c = this.gfx.camera.position; this.ents.throwBottle({ x: c.x + f.x * .35, y: c.y - .05, z: c.z + f.z * .35 }, f); this.mp.sende('wurf', { p: [c.x + f.x * .35, c.y - .05, c.z + f.z * .35], d: [f.x, f.y, f.z] }); this.audio.play('whoosh', { vol: .4, rate: 1.3 }); this.osd.next = 0; }
  take(kind, X, fern) {
    const p = this.player, A = this.audio; A.play(kind === 'battery' ? 'battery' : kind === 'tape' ? 'tape_in' : 'bottle', { vol: .65 });
    if (kind === 'battery') { p.batts = (p.batts || 0) + 1; this.tipOnce('bat', this.input.touch ? txt('Batterien. LICHT wechselt sie, wenn die Lampe leer ist.') : txt('Batterien. R setzt sie ein.')); } else if (kind === 'water') { p.water++; this.tipOnce('wat', this.input.touch ? txt('Mandelwasser. Beruhigt den Kopf.') : txt('Mandelwasser. Q trinkt es und beruhigt den Kopf.')); } else if (kind === 'beer') { p.bottles++; this.tip('throw'); } else if (kind === 'fuse') { p.fuses = (p.fuses || 0) + 1; this.level.onFuse?.(p.fuses); } else if (kind === 'tape') { this.inv.tape.push(X.tape ?? this.inv.tape.length); this.hint(txt('Eine Kassette. Irgendwo steht ein Rekorder.'), 4); }
    this.osd.next = 0; if (!fern) this.mp.sende('nimm', X.nr); this.level.onTake?.(kind, X, fern);
  }
  noise(x, z, rad, kind) { if (this.mp.an && !this.mp.mein) { const h = this.mp.mon; if (this.world.dist(h.x, h.z, x, z) < rad * 1.6 && !this.mp.fern) this.mp.sende('laut', { x, z, r: rad, k: kind }); if (!this.level.diver) this.level.onNoise?.(x, z, rad, kind); return; } if (this.hunter.active) this.hunter.hear(x, z, rad, kind); this.level.onNoise?.(x, z, rad, kind); }
  onStep(k, wet) { const p = this.player, A = this.audio, b = wet > .05 ? 'stepC' : this.level.step || 'stepA', n = { stepA: 8, stepB: 6, stepC: 3 }[b]; A.play(A.pick(b, n), { vol: [.16, .34, .62][k] * (this.level.stepV || 1), rate: .94 + Math.random() * .12, send: this.level.stepSend ?? .12 }); this.noise(p.x, p.z, [1.2, 5, 13][k] * (wet > .05 ? 1.4 : 1), 'step'); }
  onSlide() { const p = this.player; this.audio.play('whoosh', { vol: .45, rate: .75 }); this.audio.play(this.audio.pick('stepB', 6), { vol: .7, rate: .7 }); this.noise(p.x, p.z, 13, 'step'); p.shake = Math.max(p.shake, .35); if (!this.save.slid) { this.save.slid = true; this.store(); } }
  onTired() {} // Das Wesen ruft mit fremder Stimme
  mimic(l, x, z) { this.say('m' + l, { at: [x, 1.8, z], vol: 1.1, ref: 3.2, send: .9 }); }

  // Türen, von der Kreatur benutzt
  doorNear(x, z, r) { const P = this.hunter.path, T = P && P[Math.min(this.hunter.pi, P.length - 1)]; return T ? this.ents.doorNear(x, z, r, T[0], T[1]) : null; }
  openDoor(D, who, force) { this.ents.openDoor(D, who, force); if (who === this.hunter && force) this.player.shake = Math.max(this.player.shake, .5 * clamp(1 - this.hunter.dist() / 9, 0, 1)); }

  // ---------- Verstecken ----------
  hide(L) {
    const g = this, p = this.player, h = this.hunter; if (p.hidden || this.hiding) return; const nr = this.ents.lockers.indexOf(L); if (this.mp.da0.some((f) => f.h === nr)) { this.hint(txt('Da ist schon jemand drin.'), 2.5); return; } this.mp.sende('spind', { i: nr, a: 1 }); this.hiding = true; const saw = h.active && (h.state === 'chase' || h.state === 'scream') && h.dist() < 11 && h.sees() > 0; L.tgt = 1.7; L.v = 10; this.audio.at('locker_open', L.x, 1.2, L.z, { vol: .7 }); this.noise(L.x, L.z, p.crouch ? 3 : 5, 'door');
    this.run((function* () { yield .22; p.hidden = { x: L.x + L.nx * .02, z: L.z + L.nz * .02, yaw: Math.atan2(-L.nx, -L.nz), L, seen: saw, t: 0 }; p.breath = 100; p.sniff = 0; p.flashWas = p.flash; p.flash = false; yield .42; L.tgt = 0; L.v = 8; g.audio.at('locker_close', L.x, 1.2, L.z, { vol: .6 }); yield .3; g.hiding = false; g.tip('hide', 6); })());
  }
  unhide() { const g = this, p = this.player; if (this.hiding || !p.hidden) return; this.hiding = true; const L = p.hidden.L, w = this.world; this.mp.sende('spind', { i: this.ents.lockers.indexOf(L), a: 0 }); if (p.hidden.nah > 1.2 && !(this.hunter.active && this.hunter.dist() < 5)) this.sticker('atem'); L.tgt = 1.8; L.v = 9; this.audio.at('locker_open', L.x, 1.2, L.z, { vol: .55 }); this.noise(L.x, L.z, 4, 'door'); this.run((function* () { yield .25; p.hidden = null; const x0 = p.x, z0 = p.z; for (let t = 0; t < 1; t += .09) { p.x = w.wrap(x0 + L.nx * .82 * t); p.z = w.wrap(z0 + L.nz * .82 * t); yield .016; } yield .15; L.tgt = 0; L.v = 6; g.audio.at('locker_close', L.x, 1.2, L.z, { vol: .35 }); g.hiding = false; })()); }
  updHide(dt) {
    const p = this.player, h = this.hunter, I = this.input; if (!p.hidden) { if (!p.grab && !p.dive) this.ui.lungs(false); p.holding = false; return; } const near = h.active && h.dist() < 7 && ['search', 'alert', 'roam', 'chase'].includes(h.state); if (near && h.dist() < 2.9) p.hidden.nah = (p.hidden.nah || 0) + dt; const hold = I.down('Space') && !p.gasp; if (hold) { if (!p.holding) { p.holding = true; this.audio.play('breath', { vol: .22, rate: 1.4 })?.stop(.5); } p.breath -= dt * 12.5; if (p.breath <= 0) { p.gasp = 2.2; p.holding = false; this.audio.play('breath_fast', { vol: .8 })?.stop(1.8); this.noise(p.x, p.z, 8, 'gasp'); if (h.active && h.dist() < 5) p.sniff = (p.sniff || 0) + .5; } } else { p.holding = false; p.breath = Math.min(100, p.breath + dt * 24); }
    if (p.gasp) { p.gasp -= dt; if (p.gasp <= 0) p.gasp = 0; } this.ui.lungs(near || p.holding || p.breath < 99, p.breath, p.breath < 30); if (!near) p.sniff = Math.max(0, (p.sniff || 0) - dt * .3);
  }
  ripLocker() { const L = this.player.hidden?.L; if (!L || this.state !== 'play') return; L.tgt = 2.2; L.v = 26; L.broken = true; this.audio.at('slam', L.x, 1.2, L.z, { vol: 1.6, ref: 3 }); this.audio.at('locker_rattle', L.x, 1.2, L.z, { vol: 1.2 }); this.kill('locker'); }

  // ---------- Telefon ----------
  usePhone(T) {
    if (this.call) { this.hang(true); return; } const g = this, p = this.player, A = this.audio; if (T.state === 'ring' && this.level.darf?.(T) === false) return; if (T.state !== 'ring') { A.at('pickup', T.x, T.y, T.z, { vol: .6 }); this.audio.play('line', { vol: .6 })?.stop(1.4); this.hint(T.done ? txt('Nur noch Freizeichen.') : txt('Freizeichen. Es muss von selbst klingeln.'), 2.5); return; }
    this.ents.ringPhone(T, false); T.state = 'talk'; this.mp.sende('tel', { i: this.ents.phones.indexOf(T), an: 1 }); A.at('pickup', T.x, T.y, T.z, { vol: .9 }); p.tether = { x: T.x + T.nx * .5, z: T.z + T.nz * .5, r: 1.0 }; this.handset(true); this.call = { T, st: this.audio.play('line', { vol: .3, loop: true, bus: 'ui' }) }; this.call.co = this.run(this.level.phoneCall(T)); A.duck(2600, .3);
  }
  smileMesh() { return smileMesh(this.gfx.mats); }
  handset(on) { if (!this.hsM) { this.hsM = new THREE.Mesh(P.handset(), this.gfx.mats.prop({ vcol: true, rough: .5, spec: .7, aoK: 0 })); this.hsM.frustumCulled = false; this.hsM.renderOrder = 3; this.gfx.scene.add(this.hsM); } this.hsOn = on; this.hsT = this.hsT || 0; }
  hang(byUser) { const C = this.call; if (!C) return; this.call = null; C.co.dead = true; C.st?.stop(.1); this.voice?.stop?.(.05); this.ui.hush(); this.player.tether = null; this.handset(false); this.audio.duck(20000, .4); this.audio.at('hangup', C.T.x, C.T.y, C.T.z, { vol: .8 }); C.T.state = 'idle'; this.mp.sende('tel', { i: this.ents.phones.indexOf(C.T), an: 0 }); if (byUser) this.level.onHangup?.(C.T); }

  // ---------- Codefeld ----------
  openKeypad(K) { this.kp = K; K.code = ''; K.draw(); this.kpT = 0; this.kc = { x: 0, y: -.02 }; const p = this.player; p.vx = p.vz = 0; this.tipOnce('kp', this.input.touch ? txt('Zahlen antippen.') : txt('Mit der Maus zielen und klicken, oder Zahlentasten drücken. S geht zurück.'), 5); this.level.onKeypad?.(K);
    this.camOv = (c) => { const q = this.kp; this.kpT = clamp(this.kpT + (q ? .05 : -.07), 0, 1); const e = sm(this.kpT), w = this.world, x = w.near(K.x, c.position.x) + K.nx * .30, z = w.near(K.z, c.position.z) + K.nz * .30; if (!q && this.kpT <= 0) { this.camOv = null; this.kpD.visible = false; return; } const yaw = Math.atan2(-K.nx, -K.nz) * -1, ty = Math.atan2(K.nx, K.nz); let dy = ty - c.rotation.y; dy -= Math.PI * 2 * Math.round(dy / (Math.PI * 2)); c.position.set(c.position.x + (x - c.position.x) * e, c.position.y + (K.y - c.position.y) * e, c.position.z + (z - c.position.z) * e); c.rotation.set(c.rotation.x * (1 - e), c.rotation.y + dy * e, c.rotation.z * (1 - e), 'YXZ'); const f = c.fov; c.fov = f + (34 - f) * e; c.updateProjectionMatrix(); this.player.fov = c.fov; const s = Math.sin(K.ry), k = Math.cos(K.ry); this.kpD.visible = !!q; this.kpD.position.set(w.near(K.x, c.position.x) + s * .037 + k * this.kc.x, K.y + this.kc.y, w.near(K.z, c.position.z) + k * .037 - s * this.kc.x); this.kpD.rotation.y = K.ry; };
  }
  updKeypad(dt) {
    const I = this.input, K = this.kp, c = this.kc; c.x = clamp(c.x + I.dx * .00016 * I.sens, -.055, .055); c.y = clamp(c.y - I.dy * .00016 * I.sens, -.085, .085); const [mx, my] = [I.down('KeyS') || I.down('ArrowDown'), 0]; if (I.pressed('Escape', 'KeyS', 'M2', 'KeyC') || mx) { this.closeKeypad(); return; }
    if (I.tap && this.kpT > .8) { const cam = this.gfx.camera, w = this.world, n = [Math.sin(K.ry), Math.cos(K.ry)], o = cam.position, d = new V(I.tap.x / innerWidth * 2 - 1, 1 - I.tap.y / innerHeight * 2, .5).unproject(cam).sub(o), qx = w.near(K.x, o.x) + n[0] * .037, qz = w.near(K.z, o.z) + n[1] * .037, t = ((qx - o.x) * n[0] + (qz - o.z) * n[1]) / (d.x * n[0] + d.z * n[1]); c.x = clamp((o.x + d.x * t - qx) * n[1] - (o.z + d.z * t - qz) * n[0], -.055, .055); c.y = clamp(o.y + d.y * t - K.y, -.085, .085); I.hit.M0 = true; }
    let hit = null; for (let i = 0; i <= 9; i++) if (I.pressed('Digit' + i, 'Numpad' + i)) hit = String(i); if (I.pressed('Backspace')) hit = '*'; if (I.pressed('M0', 'KeyE') && this.kpT > .5) { for (let r = 0; r < 4; r++) for (let q = 0; q < 3; q++) if (Math.abs(c.x - (q - 1) * .0285) < .0142 && Math.abs(c.y - (.022 - r * .0255)) < .0127) hit = '123456789*0#'[r * 3 + q]; } if (hit) this.keyHit(hit); if (this.hunter.active && this.hunter.state === 'chase' && this.hunter.dist() < 2) this.closeKeypad();
  }
  closeKeypad() { this.kp = null; this.input.k = {}; }
  keyHit(h) { const K = this.kp, A = this.audio; if (!K || K.bad > 0 || K.ok) return; if (h === '*') { K.code = ''; K.draw(); A.at('key9', K.x, K.y, K.z, { vol: .5 }); return; } if (h === '#') return; A.at('key' + h, K.x, K.y, K.z, { vol: .8 }); K.code += h; K.draw(); this.noise(K.x, K.z, 4, 'key'); if (K.code.length === 4) { const ok = this.level.tryCode(K.code); if (ok) { this.mp.sende('code', 0); K.ok = true; K.draw(); A.at('granted', K.x, K.y, K.z, { vol: .9 }); this.run((function* (g) { yield .5; g.closeKeypad(); })(this)); } else { K.bad = 1.1; K.code = ''; K.draw(); A.at('denied', K.x, K.y, K.z, { vol: .9 }); this.noise(K.x, K.z, 11, 'key'); } } }

  // ---------- Videorekorder ----------
  useVcr(T) { if (this.playing) return; const I = this.inv; if (!I.tape.length) { this.hint(txt('Du brauchst eine Kassette.'), 2.5); return; } const id = I.tape.find((t) => !I.seen.includes(t)) ?? I.tape[(this.vi = ((this.vi ?? -1) + 1)) % I.tape.length]; this.playing = { T, id }; if (id < 6) this.mp.sende('vcr', { i: this.ents.tvs.indexOf(T), id }); this.run(this.level.playTape ? this.level.playTape(T, id) : this.tapes.play(T, id)); if (!I.seen.includes(id)) I.seen.push(id); if (id === 6) { this.save.t7 = true; this.store(); } else if (this.zaehlt && !this.save.tapes.includes(id)) { this.save.tapes.push(id); this.store(); } if (this.save.tapes.length >= 6) this.sticker('kino'); }

  // ---------- Tod ----------
  // Der Tod wirft zurück: Ventile wieder offen, Rollläden zu, eine Sicherung weg
  verlust() { const L = this.level; if (!L.kostet?.()) return; this.mp.sende('neu', L.zn + 1); L.zn++; L.zurueck(); this.checkpoint(); }
  kill(kind) {
    if (this.state !== 'play' || this.god) return; this.zn0 = this.level.zn; const p = this.player, n = this.level.lightNear?.(p.x, p.z) ?? this.hunter.lightAt(p.x, p.z);
    this.why = kind === 'locker' ? (p.hidden?.seen ? 'gesehen' : 'atem') : kind !== 'bacteria' ? this.level.why?.(kind) || kind : this.level.fl ? 'tunnel' : this.level.id === 0 && this.level.stage === 4 ? 'aufzug' : p.tired > 0 || p.stam < 12 ? 'luft' : p.flash && n < .3 ? 'licht' : 'jagd';
    if (p.back > .3) { p.yaw = p.sy = this.gfx.camera.rotation.y; } p.back = 0; if (this.call) this.hang(false); this.closeKeypad(); this.camOv = null; if (this.kpD) this.kpD.visible = false; this.state = 'dead'; this.save.stats.deaths++; this.store(); this.stopMusic(.15); this.ui.lungs(false); this.ui.prompt(null); this.ui.hint('', 0); this.zerrt = kind === 'bacteria' && !this.level.last && (this.immerZerren || Math.random() < .2); this.mp.sende('tot', this.zerrt ? 1 : 0); this.run(this.deathSeq(kind)); }
  *deathSeq(kind) {
    const g = this, p = this.player, h = this.hunter, w = this.world, A = this.audio; p.tether = null; if (this.zerrt) yield* schleif(this);
    else if (kind === 'bacteria' || kind === 'locker') {
      let dx = w.d(p.x, h.x), dz = w.d(p.z, h.z), l = Math.hypot(dx, dz); if (kind === 'locker') { dx = p.hidden.L.nx; dz = p.hidden.L.nz; l = 1; } if (l < .1) { dx = -Math.sin(p.yaw); dz = -Math.cos(p.yaw); l = 1; } dx /= l; dz /= l; h.set('kill'); h.active = true; const R = kind === 'locker' ? 1.46 : 1.42; h.x = w.wrap(p.x + dx * R); h.z = w.wrap(p.z + dz * R); h.yaw = Math.atan2(-dx, -dz); h.body.first = true; h.killOpt = { mouth: 1, lean: .86, twitch: 2.2, reachAmt: .0, h: 1 };
      const ty = Math.atan2(-dx, -dz), y0 = p.yaw; let d = ty - y0; d -= Math.PI * 2 * Math.round(d / (Math.PI * 2)); A.play('kill', { vol: .95 }); A.play(A.pick('scream', 3), { vol: .85, rate: 1.05 }); A.play('sting0', { vol: .55 }); this.flashW = .35 * this.set.flash; p.shake = 2.2; this.glitch = .5; let t = 0; const cam = this.gfx.camera, hp = new V();
      this.camOv = (c, dt) => { t += dt; const e = sm(clamp(t / .16, 0, 1)); p.yaw = y0 + d * e; if (h.body.headPos) hp.lerp(h.body.headPos, t < .05 ? 1 : .4); else hp.set(p.x + dx, 1.9, p.z + dz); const grab = sm(clamp((t - .55) / .55, 0, 1)); const bx = c.position.x, by = c.position.y, bz = c.position.z; const vx = hp.x - bx, vy = hp.y - by, vz = hp.z - bz; const pit = Math.atan2(vy, Math.hypot(vx, vz)); c.rotation.set(pit * e + (Math.random() - .5) * .05, y0 + d * e + (Math.random() - .5) * .05, Math.sin(t * 23) * .10 * e + grab * .25, 'YXZ'); c.position.set(bx + vx * .52 * grab, by + vy * .55 * grab, bz + vz * .52 * grab); h.killOpt.reachAmt = Math.min(1, t * 5); h.killOpt.reach = new V(bx - dx * .05, by - .28 + grab * .1, bz - dz * .05); };
      yield .62; A.play(A.pick('crack', 6), { vol: 1.2 }); p.shake = 2; yield .28; A.play(A.pick('crack', 6), { vol: 1.3, rate: .8 }); this.glitch = 1; yield .22;
    } else if (this.level.deathSeq) yield* this.level.deathSeq(kind);
    this.glitch = 1; this.blackV = 1; A.stopAll(.08); A.play('static', { vol: .5 })?.stop(.7); yield .75; this.camOv = null; this.schleifAus?.(); h.killOpt = null; const mp = this.mp, koop = mp.an && mp.hilfe(); if (mp.an && !mp.lokal && mp.mein) { if (!mp.weitergeben(true)) h.reset(); } else if (!mp.an || mp.mein) h.reset(); p.hidden = null; for (const L of this.ents.lockers) { L.tgt = 0; } this.hiding = false; this.glitch = 0; this.slow = 1;
    if (this.level.lastKill?.()) return;
    if (mp.an) { yield* this.koopTod(koop); return; }
    if (this.level.id === 0) this.flg = { ...this.flg, tode0: (this.flg?.tode0 || 0) + 1 }; // der Anrufer in Ebene 0 zählt mit
    if (this.diff.perma) { yield .5; this.bandVoll(); return; }
    this.tries++; this.mercy = (this.mercy || 0) + 1; this.osdMode = 'play'; const W = this.whys = this.whys || new Set(), neu = TODE[this.why] && !W.has(this.why); W.add(this.why); this.ui.title(txt('Versuch {0}', this.tries), neu ? TODE[this.why] : VERSUCH[(this.tries - 2) % VERSUCH.length]); A.play('rewind', { vol: .7 }); this.endFlows(); this.verlust(); yield neu ? 3.4 : 2.3; this.ui.title('', '', false); this.osdMode = 'rec'; this.endFlows(); this.level.respawn(); this.ambience(); this.state = 'cut'; this.run(this.wake(2.6)); this.checkpoint();
  }
  // Gestorben, während Freunde weiterspielen: kurz schwarz, dann wach bei ihnen. Albtraum: zuschauen, und erst wenn es alle erwischt, ist das Band voll
  *koopTod(koop) {
    const g = this, p = this.player, mp = this.mp, A = this.audio; if (mp.fehltE) return; const LV = this.level, VR = LV.id === 0 && LV.stage >= 4 ? LV.vr : null, art = VR?.tod(); if (this.level.id === 0) this.flg = { ...this.flg, tode0: (this.flg?.tode0 || 0) + 1 }; this.level.diver?.los?.(); p.grab = false; this.hudBlock = false;
    if (this.diff.perma) { mp.st = 1; yield .6; if (!mp.leben.length) { mp.sende('voll', 0); this.bandVoll(); return; } if (!(yield* mp.zuschauen(art === 'raus' ? 1e9 : 25))) { if (this.state === 'end') return; mp.sende('voll', 0); this.bandVoll(); return; } this.blackV = 1; yield .2; }
    else if (art === 'raus') { mp.st = 2; yield .4; if (yield* mp.zuschauen(1e9, () => VR.nochWer())) return; VR.neustart(); this.blackV = 1; } // alle draußen: Der letzte Run fängt für alle neu an
    this.tries++; this.mercy = (this.mercy || 0) + 1; const W = this.whys = this.whys || new Set(), neu = TODE[this.why] && !W.has(this.why); W.add(this.why); this.osdMode = 'play'; this.ui.title(txt('Versuch {0}', this.tries), neu ? TODE[this.why] : VERSUCH[(this.tries - 2) % VERSUCH.length]); A.play('rewind', { vol: .7 }); yield neu ? 3.2 : 2; this.ui.title('', '', false); this.osdMode = 'rec'; mp.st = 0;
    const gleich = this.level.zn === this.zn0; /* sonst haben die anderen das Level schon zurückgesetzt */ if (!(koop && gleich && mp.hilfe() && mp.beiFreund())) { this.endFlows(); if (gleich && !mp.leben.length) this.verlust(); this.level.respawn(false, art === 'nah'); } else { p.sanity = Math.max(60, p.sanity); p.bat = Math.max(35, p.bat); this.god = true; this.run((function* () { yield 6.5; if (!g.level.fin?.shut || g.level.stage > 1) g.god = false; })()); if (this.level.sm) this.level.sm.clear(); }
    this.ambience(); this.state = 'cut'; this.run(this.wake(2.6));
  }
  bandVoll() { if (this.state === 'end') return; this.co = []; this.camOv = null; this.mp.st = 0; if (this.mp.host) { this.save.mrun = null; this.store(); } this.blackV = 1;
    const n = levelNr(this.level.id, this.level.stage), s = this.save, alt = s.alb, neu = !alt || n > alt.n; if (this.zaehlt && (neu || (n === alt.n && this.playT > alt.t))) s.alb = { n, t: Math.round(this.playT) }; this.store();
    this.finish(txt('Level {0} von {1}', n, REIHE.length), [txt('Zeit: {0}', this.fmt(this.playT)), URSACHE[this.why] || txt('Es hat euch alle erwischt.'), ...(!this.zaehlt ? [] : [neu && alt ? txt('So weit warst du noch nie.') : txt('Dein weitester Versuch: Level {0}', s.alb.n)])], [], true); }
  // Aufwachen am Boden
  *wake(T = 4, first) { const g = this, p = this.player; let t = 0; this.freshN = 4; this.state = 'cut'; p.pitch = 0; p.sp = 0; this.fade = 0; this.blackV = 0; this.audio.play('breath', { vol: .5 })?.stop(T); this.camOv = (c, dt) => { t += dt; const u = clamp(t / T, 0, 1), e = sm(clamp((u - .28) / .72, 0, 1)); g.fade = clamp(t / (T * .4), 0, 1); c.position.y = .16 + (c.position.y - .16) * e; c.rotation.z += (1 - e) * 1.18 + Math.sin(u * 6) * .05 * (1 - u); c.rotation.x += (1 - e) * .10 - Math.sin(u * 3.14) * .28; c.rotation.y += Math.sin(u * 5) * .12 * (1 - u); }; yield T; this.camOv = null; this.fade = 1; this.state = 'play'; if (!this.input.locked && !this.input.touch && !this.input.lockFailed && !this.opts.manual) this.input.lock(); }
  fmt(s) { return txt('{0} Minuten', `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`); }
  finish(title, lines, more = [], nacht) { this.state = 'end'; this.softUnlock = true; this.input.unlock(); this.input.enabled = false; this.hudShow(false); this.ui.end(title, lines, this.mp.an ? [[txt('Zurück in den Raum'), () => this.zumRaum(), true]] : [...more, [txt('Neues Band'), () => { this.ui.show('pan', false); this.newRun(this.diffId); }, true], [txt('Hauptmenü'), () => { this.blackV = 0; this.toMenu(); }]], nacht); }
  zumRaum() { this.mp.an = false; this.mp.st = 0; this.blackV = 0; this.toMenu(); this.ui.raum(); }
  // Ende gefunden: merken, Bestzeit, Übersicht
  saveEnd(id) { const s = this.save; if (this.diff.perma && this.zaehlt) s.alb = { n: REIHE.length, t: Math.round(this.playT) }; if (this.zaehlt && !s.ends.includes(id)) s.ends.push(id); if (!this.flg?.sprung && (!s.stats.best || this.playT < s.stats.best)) s.stats.best = this.playT; if (this.mp.an) { if (this.mp.host) s.mrun = null; } else if (this.diffId !== 'hard') s.run = null; this.store(); }
  ending(id, lines) { this.saveEnd(id); if (this.diff.monster && !this.flg?.sprung) { if (this.tries < 2) this.sticker('heil'); if (this.playT < 1800) this.sticker('flink'); if (this.diff.perma) this.sticker('alb'); } if (['ruf', 'still', 'falsch'].every((k) => this.save.ends.includes(k))) this.sticker('drei'); this.state = 'end'; this.softUnlock = true; this.input.unlock(); this.input.enabled = false; this.hudShow(false); this.blackV = 1; this.ui.ending(id, lines, { zeit: this.fmt(this.playT), tries: this.tries, notes: this.inv.notes.length, tapes: this.save.tapes.length, diff: this.diff.name, zaehlt: this.zaehlt, st: (this.newSt || []).map((k) => STICKER[k][0]) }); }
  vanish(h) { this.flickerBurst(.55, h.x, h.z, 14, 1); this.audio.play('sting3', { vol: .4 }); this.audio.at('whoosh', h.x, 1.5, h.z, { vol: .8, rate: .6, ref: 4 }); this.glitch = Math.max(this.glitch, .35); h.remove(); this.level.onVanish?.(); }

  // ---------- Licht ----------
  flickerBurst(t, x, z, r, off = 0) { this.bursts.push({ t, x, z, r, off }); }
  updLights(dt) {
    const w = this.world, D = this.field.lightData, c = this.cam, h = this.hunter, t = this.t; for (const b of this.bursts) b.t -= dt; this.bursts = this.bursts.filter((b) => b.t > 0); let nf = null, nfd = 14, nl = null, nld = 9; const amt = this.set.flash; const hot = h.active && h.state !== 'off';
    for (const l of w.lights) {
      const o = l.idx * 4, d = w.dist(c.x, c.z, l.x, l.z); if (d > 36) { const I = l.base * l.on * (l.mode === 'dead' ? 0 : 1); if (D[o] !== I) { D[o] = I; D[o + 1] = l.rot; D[o + 2] = l.ox ?? .5; D[o + 3] = l.oz ?? .5; l.I = I; } continue; }
      let I = l.base * l.on; const n = Math.sin(t * 13.1 + l.ph) * Math.sin(t * 7.3 + l.ph * 2.1) * Math.sin(t * 23.7 + l.ph * 3.3);
      if (l.mode === 'flick') { const s = Math.sin(t * .43 + l.ph) + Math.sin(t * .71 + l.ph * 1.7); const q = s > .3 ? (n > .12 ? .12 : 1) : s < -1.35 ? .04 : (n > .42 ? .35 : 1); I *= 1 - (1 - q) * amt; if (d < nfd && I > 0) { nfd = d; nf = l; } } else if (l.mode === 'dim') I *= .85 + .15 * Math.sin(t * 2.1 + l.ph);
      if (l.run !== undefined) I *= this.level.hell || 1;
      else if (l.irr) { const z = Math.sin(Math.floor((t + l.ph * 3) / 2.4) * 12.9898 + l.ph * 78.2) * 43758.5, f = z - Math.floor(z); I *= f < .3 ? 0 : f < .6 ? 1 : 1 - (n > .05 ? .92 : 0) * amt; } // Irrlicht im letzten Run: mal aus, mal an, mal flackernd
      if (l.off > 0) { l.off -= dt; I = 0; } if (l.warm > 0) { l.warm -= dt; I *= n > 0 ? .15 : .8; }
      if (hot && I > 0) { const q = 1 - w.dist(h.x, h.z, l.x, l.z) / 8.5; if (q > 0) { const r = Math.sin(Math.floor(t * 22) * 12.9898 + l.ph * 78.2) * 43758.5; const f = r - Math.floor(r); if (f < q * .8) I *= 1 - (1 - f * .4) * amt * (l.run === undefined ? 1 : .4); } }
      for (const b of this.bursts) { const q = 1 - w.dist(b.x, b.z, l.x, l.z) / b.r; if (q > 0) { const r = Math.sin(Math.floor(t * 26) * 12.9898 + l.ph * 78.2) * 43758.5, f = r - Math.floor(r); if (b.off || f < .62) I *= b.off ? 0 : 1 - (1 - f * .3) * amt; } }
      l.I += (I - l.I) * Math.min(1, dt * (I < l.I ? 45 : 60)); D[o] = l.I; D[o + 1] = l.rot; D[o + 2] = l.ox ?? .5; D[o + 3] = l.oz ?? .5; if (l.I > .3 && d < nld) { nld = d; nl = l; }
    }
    const A = this.audio, Y = w.H - .1; if (nl !== this._nl) { this._nl = nl; } if (nl) { if (!this.hum || !this.hum.live) this.hum = A.at('lamp', nl.x, Y, nl.z, { vol: .0, loop: true, ref: 1.2, occ: false, send: .15 }); this.hum?.set({ x: nl.x, z: nl.z, vol: (this.level.humV ?? .34) * nl.I, t: .25 }); } else this.hum?.set({ vol: 0, t: .3 });
    if (nf) { if (!this.buzz || !this.buzz.live) this.buzz = A.at('flick', nf.x, Y, nf.z, { vol: 0, loop: true, ref: 1.6, occ: true, send: .2 }); this.buzz?.set({ x: nf.x, z: nf.z, vol: .6, t: .2 }); } else this.buzz?.set({ vol: 0, t: .3 });
  }

  // ---------- Bildeffekte ----------
  fx(dt) {
    if ((this.state === 'menu') !== this._mk) { this._mk = this.state === 'menu'; if (!this._mk && this.ft > 21) { const e = this.gfx.post.w * this.gfx.post.h * 16.7 / this.ft / this.gfx.q.px; if (e < this.scale) this.scale = Math.max(this.set.q === 'low' ? .55 : .4, e); } this.resize(); } // im Menü gemessen, wie viel das Gerät schafft
    const T = this.gfx.post.tape.mat.uniforms, C = this.gfx.post.cam.mat.uniforms, h = this.hunter, s = this.set, k = s.tape; this.near += ((h.near || 0) * (h.active ? 1 : 0) + (this.level?.near || 0) - this.near) * Math.min(1, dt * 4); const n = clamp(this.near, 0, 1); this.glitch = Math.max(0, this.glitch - dt * .9); const spur = n > .35 && Math.random() < dt * n * 3 ? .25 + .4 * n : 0; if (spur) this.gl2 = spur; this.gl2 = Math.max(0, (this.gl2 || 0) - dt * 2.5);
    const lo = this.lowS || 0; T.uAmt.value = Math.min(1.25, k); T.uKlar.value = this.state === 'menu' ? 1 : 0; T.uNoise.value = k * (1 + n * .9 + lo * .6); T.uTrack.value = k * (this.state === 'menu' ? .18 : 1 + n * 2 + lo) + (this.osdMode === 'play' && this.state !== 'menu' ? 3 : 0); T.uGlitch.value = clamp((this.glitch + (this.gl2 || 0)) * (.35 + .65 * Math.min(1, k + .3)), 0, 1);
    C.uExp.value = this.gfx.baseExp * s.bright * (this.expK ?? 1) * (this.state === 'menu' ? this.level.licht : 1); C.uFade.value = this.fade; this.flashW = Math.max(0, this.flashW - dt * 2); C.uFlash.value = this.flashW; C.uSat.value = (this.level?.theme.sat ?? 1) * (1 - lo * .35); C.uCA.value = .010 + n * .02 + lo * .012; C.uDist.value = .16 * Math.min(1, .3 + k * .7) * (this.state === 'menu' && this.gfx.cw < this.gfx.ch ? .4 : 1);
    { const q = this.level?.sm?.side, U = T.uSide.value, e = Math.min(1, dt * 8), a = q && this.state === 'play' ? q : [0, 0, 0]; U.x += (a[0] - U.x) * e; U.y += (a[1] - U.y) * e; U.z += (a[2] - U.z) * e; } // Rauschen am Bildrand: Da steht einer
    this.flicker = h.active ? n : 0; this.linse(dt, C);
  }
  // Bewegungsunschärfe aus der Drehung seit dem letzten Bild und flimmernde Hitze am Dampf. Auf Niedrig beides aus
  linse(dt, C) {
    const c = this.gfx.camera, r = c.rotation, a = this._bw ||= { y: r.y, x: r.x }, low = this.gfx.q.lowq, live = this.state === 'play' || this.state === 'cut'; let dy = r.y - a.y; dy -= Math.PI * 2 * Math.round(dy / (Math.PI * 2)); const dx = r.x - a.x; a.y = r.y; a.x = r.x; const B = C.uBew.value; C.uAsp.value = c.aspect;
    if (low || !this.set.mb || !live || this.gfx.post.fresh || Math.abs(dy) > .6 || Math.abs(dx) > .6) B.set(0, 0, 0); else { const tv = 2 * Math.tan(c.fov * Math.PI / 360), k = .0085 / Math.max(dt, .004), m = (v) => clamp(v, -.035, .035); B.set(m(dy * k / (tv * c.aspect)), m(-dx * k / tv), this.player.run ? .030 * clamp((this.player.speed - 2.6) / 1.8, 0, 1) : 0); }
    const H = C.uHitze.value, s = this.level?.steam; if (s && !low && live) s.hitze(H, c); else for (const q of H) q.w = 0;
  }
  view(dt) { // Hörer in der Hand
    const m = this.hsM; if (!m) return; this.hsT = clamp(this.hsT + (this.hsOn ? dt * 3 : -dt * 4), 0, 1); m.visible = this.hsT > 0; if (!m.visible) return; const c = this.gfx.camera, e = sm(this.hsT), q = this._q = this._q || new THREE.Object3D(); m.quaternion.copy(c.quaternion); const v = new V(-.165 - (1 - e) * .1, -.085 - (1 - e) * .25 + Math.sin(this.t * 1.1) * .002, -.205).applyQuaternion(c.quaternion); m.position.copy(c.position).add(v); m.rotateZ(1.32); m.rotateY(.55); m.rotateX(-.4); m.scale.setScalar(1.0);
  }

  // ---------- Ton-Kulisse ----------
  ambience() { const A = this.audio, L = this.level; if (!A.ctx) return; this.amb?.forEach((v) => v?.stop(1)); this.amb = (L.amb || [['amb0', .42]]).map(([n, v, r]) => A.play(n, { vol: v, loop: true, bus: 'amb', fade: 1.5, rate: r || 1 })); this.st = A.play('static', { vol: 0, loop: true, bus: 'sfx' }); this.amb.push(this.st); this.ten = A.play('drone1', { vol: 0, loop: true, bus: 'music' }); this.amb.push(this.ten); }
  ambUpd(dt) { const A = this.audio; if (!A.ctx) return; const n = clamp(this.near, 0, 1); this.st?.set({ vol: n * n * .20 + (this.gl2 || 0) * .3 + this.glitch * .25, t: .08 }); this.ten?.set({ vol: this.state === 'menu' ? .10 : clamp(.05 + this.dir.heat * .10 + n * .35 + (this.lowS || 0) * .2, 0, .6), t: .8 }); this.rmT = (this.rmT || 0) - dt; if (this.rmT < 0) { this.rmT = .5; const p = this.cam, f = this.field; let s = 0; for (let i = 0; i < 8; i++) s += f.rayDist(this.world.wrap(p.x), this.world.wrap(p.z), Math.cos(i * .785), Math.sin(i * .785), 14); A.room(clamp((s / 8 - 1.5) / 7, 0, 1)); } }
  onChase(on) { if (on) { if (this.level.id === 0 && !(this.level.stage > 3) && this.flg) this.flg.jagd = 1; this.adren = 14; const g = this; if (!this.tips?.has('back')) this.run((function* () { yield 2.6; if (g.state === 'play' && g.player.run && ['chase', 'script'].includes(g.hunter.state)) g.tipOnce('back', g.input.touch ? txt('HINTEN: beim Rennen über die Schulter schauen.') : txt('V halten: beim Rennen über die Schulter schauen.'), 5); })()); if (!this.chM) { this.chM = [this.audio.play('chase', { vol: .55, loop: true, bus: 'music', fade: .25 }), this.audio.play('drums', { vol: .6, loop: true, bus: 'music', fade: .8 })]; } } else this.stopMusic(2.4); }
  stopMusic(f) { this.chM?.forEach((v) => v?.stop(f)); this.chM = null; }
  noteTex(id) { this._nt = this._nt || {}; if (this._nt[id]) return this._nt[id]; const n = NOTES[id]; return this._nt[id] = canvasTex(256, 362, (x, W, H) => { x.fillStyle = '#e6dcb9'; x.fillRect(0, 0, W, H); for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(${110 + Math.random() * 60},${80 + Math.random() * 40},40,${Math.random() * .07})`; x.fillRect(Math.random() * W, Math.random() * H, Math.random() * 40, Math.random() * 12); } x.fillStyle = '#2a2620'; let fs = 21; do x.font = n.hand ? `400 ${fs + 8}px "Covered By Your Grace","Segoe Print",cursive` : `bold ${fs}px "Segoe Print","Ink Free","Bradley Hand",cursive`; while (x.measureText(n.t).width > W - 38 && --fs > 13); x.fillText(n.t, 20, 42); x.font = n.hand ? '400 23px "Covered By Your Grace","Segoe Print",cursive' : '14px "Segoe Print","Ink Free","Bradley Hand",cursive'; let y = 74; for (const l of n.b.split('\n')) { let s = ''; for (const q of l.split(' ')) { if (x.measureText(s + q).width > W - 42) { x.fillText(s, 20, y); y += 21; s = ''; } s += q + ' '; } x.fillText(s, 20, y); y += 21; if (y > H - 14) break; } }); }
}
