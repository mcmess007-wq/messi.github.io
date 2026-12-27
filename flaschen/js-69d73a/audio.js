// Töne aus einem Paket, Musik ohne Lücke geschleift, Ansagen des Schiris mit Lautstärke für seinen Schnabel
const A = 'assets-5d23fd/snd/';
export class Ton {
  constructor(set) { this.set = set; this.roh = {}; this.b = {}; this.vol = { m: 1, s: 1 }; this.letzt = {}; this.warteS = []; this.mus = null; this.wunsch = ''; }
  async paket(n) { const [ix, d] = await Promise.all([this.ix ??= fetch(A + 'pack.json').then((r) => r.json()), fetch(A + n + '.bin').then((r) => { if (!r.ok) throw new Error(n); return r.arrayBuffer(); })]); const o = {}; for (const k in ix[n]) o[k] = d.slice(ix[n][k][0], ix[n][k][0] + ix[n][k][1]); return o; }
  async laden(spr) { const [f, v] = await Promise.all([this.paket('fx'), this.paket('v_' + spr)]); Object.assign(this.roh, f); this.stimmen(v, spr); if (this.C) this.deko(); }
  stimmen(v, spr) { this.spr = spr; for (const k in v) { this.roh['v_' + k] = v[k]; delete this.b['v_' + k]; } }
  async sprache(spr) { if (this.spr === spr) return; this.stimmen(await this.paket('v_' + spr), spr); if (this.C) this.deko(); }
  start() { // nach dem ersten Tippen
    if (this.C) { if (this.C.state !== 'running') this.C.resume(); return; } const C = this.C = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' }), g = (z) => { const x = C.createGain(); x.connect(z); return x; };
    const k = C.createDynamicsCompressor(); k.threshold.value = -12; k.ratio.value = 5; k.attack.value = .003; k.release.value = .16; k.connect(C.destination); this.alles = g(k); this.gS = g(this.alles); this.gV = g(this.alles); this.gM = g(this.alles); this.mf = C.createBiquadFilter(); this.mf.type = 'lowpass'; this.mf.frequency.value = 20000; this.mf.connect(this.gM); this.ana = C.createAnalyser(); this.ana.fftSize = 256; this.ana.connect(this.gV); this.pu = new Uint8Array(256); this.laut(); this.deko(); if (this.wunsch) { const w = this.wunsch; this.wunsch = ''; this.musik(w); } C.resume();
  }
  laut() { if (!this.C) return; const s = this.set, t = this.C.currentTime; this.gS.gain.setTargetAtTime(s.sfx ** 1.5, t, .03); this.gV.gain.setTargetAtTime(s.sfx ** 1.5 * 1.25, t, .03); this.gM.gain.setTargetAtTime(s.musik ** 1.5 * .75, t, .05); this.alles.gain.setTargetAtTime(this.stumm ? 0 : 1, t, .05); }
  ruhe(an) { this.stumm = an; this.laut(); }
  deko() { for (const k in this.roh) if (!this.b[k]) { const r = this.roh[k]; this.b[k] = 1; this.C.decodeAudioData(r.slice(0)).then((b) => { if (this.roh[k] === r) this.b[k] = b; }).catch(() => { this.b[k] = null; }); } }
  spiel(n, o = {}) {
    const C = this.C, b = this.b[n]; if (!C || !b?.duration || C.state !== 'running') return null; const t = C.currentTime; if (t - (this.letzt[n] || -1) < .035) return null; this.letzt[n] = t; const s = C.createBufferSource(), g = C.createGain(); s.buffer = b; s.playbackRate.value = o.r || 1; g.gain.value = o.v ?? .7; s.connect(g); let z = g; if (o.p && C.createStereoPanner) { const p = C.createStereoPanner(); p.pan.value = o.p; g.connect(p); z = p; } z.connect(o.ziel || this.gS); s.start(t + (o.t || 0)); return { s, g };
  }
  schlag(st, p, mat) { const r = .92 + Math.random() * .16; this.spiel(st > .85 ? 'hit3' : st > .55 ? 'hit2' : st > .35 ? 'hit1' : 'hit0', { v: .55 + st * .4, p, r }); this.spiel(mat === 'glas' ? (st > .6 ? 'glas1' : 'glas0') : 'dose0', { v: .16 + st * .2, p, r: r * 1.1 }); }
  wisch(k, p) { this.spiel('wisch' + k, { v: .34, p, r: .9 + Math.random() * .2 }); }
  publikum(k) { const t = performance.now(); if (t - (this.puT || 0) < 2600 && k < .9) return; this.puT = t; this.spiel('jubel', { v: .12 + k * .3, r: .95 + Math.random() * .1 }); }
  // Ansage: nach vz Sekunden. Eine neue schneidet die alte weich ab, ein negativer Wert heißt gar nicht
  sag(id, vz = 0) { if (vz < 0) return; if (vz) { const o = { id }; o.h = setTimeout(() => { this.warteS = this.warteS.filter((q) => q !== o); this.sag(id); }, vz * 1000); this.warteS.push(o); return; } if (this.red) { try { this.red.g.gain.setTargetAtTime(0, this.C.currentTime, .03); this.red.s.stop(this.C.currentTime + .15); } catch (e) { /* schon aus */ } } this.red = this.spiel('v_' + id, { v: 1, ziel: this.ana }); this.untertitel?.(id, this.red?.s.buffer.duration || 1.6); if (this.red && this.gM) { const t = this.C.currentTime, d = this.red.s.buffer.duration, z = this.set.musik ** 1.5 * .75; this.gM.gain.setTargetAtTime(z * .55, t, .06); this.gM.gain.setTargetAtTime(z, t + d, .25); } }
  still() { this.warteS.forEach((o) => clearTimeout(o.h)); this.warteS = []; if (this.red) { try { this.red.s.stop(); } catch (e) { /* schon aus */ } this.red = null; } }
  mund() { if (!this.red || !this.ana) return 0; this.ana.getByteTimeDomainData(this.pu); let m = 0; for (const v of this.pu) m = Math.max(m, Math.abs(v - 128)); return Math.min(1, m / 70); }
  async musik(n, o = {}) {
    if (this.wunsch === n) return; this.wunsch = n; if (!this.C) return; const C = this.C, alt = this.mus; this.mus = null; if (alt) { alt.g.gain.setTargetAtTime(0, C.currentTime, n === 'finish' ? .08 : .35); alt.s.stop(C.currentTime + 2); } if (!n) return;
    try { this.du ??= await fetch(A + 'musik.json').then((r) => r.json()); const b = this.mb?.[n] || await fetch(A + 'm_' + n + '.mp3').then((r) => r.arrayBuffer()).then((d) => C.decodeAudioData(d)); this.mb = { ...(n === 'finish' || n === 'sieg' ? this.mb : { finish: this.mb?.finish, sieg: this.mb?.sieg }), [n]: b }; if (this.wunsch !== n || this.mus) return; const s = C.createBufferSource(), g = C.createGain(); s.buffer = b; s.loop = true; s.loopStart = .25; s.loopEnd = .25 + this.du[n]; g.gain.value = 0; g.gain.setTargetAtTime(1, C.currentTime, .1); s.connect(g); g.connect(this.mf); s.start(0, .5); this.mus = { s, g }; } catch (e) { console.warn('Musik', n, e.message); }
  }
  dumpf(an) { if (this.C) this.mf.frequency.setTargetAtTime(an ? 700 : 20000, this.C.currentTime, .15); }
}
