// 3D-Ton: HRTF-Panner, Verdeckung durch Wände (Tiefpass), Hall passend zum Raum.
import { hole } from './gfx.js';
const LOOPED = new Set(['amb0', 'lamp', 'flick', 'drone1', 'drone2', 'wind', 'pool', 'under', 'static', 'room', 'line', 'steam', 'strings', 'vocal', 'breath', 'breath_fast', 'lift_run', 'gen', 'teeth', 'relay', 'wade']); // Dateien mit .35 s Überlappung

// Pegelabgleich: besonders laute Aufnahmen beim Dekodieren leiser stellen, damit Schreckmomente knallen, aber nicht übersteuern
const TRIM = { ring: .63, scream0: .72, scream1: .76, scream2: .74, kill: .76, smile_hit: .78, steam_burst: .72, heavy: .74, breaker: .8, buzzer: .76, smash: .8, drain: .85, whoosh: .82, horn: .82, sting2: .85, slam: .8, caralarm: .8, clang0: .85, clang1: .85, lift_door: .85, fallen: .85, tape_in: .85, ding: .78, splash0: .85, splash1: .85 };
// Dumpfe Aufnahmen (oberhalb von 10 kHz ist nichts) liegen in halber Abtastrate im Speicher, dazu alle Stimmen. Spart rund 100 MB
const DUMPF = new Set('alarm busy chase chase2 chime clang2 ding door_locked drip0 drip1 drone1 drone2 drown drums fallen gen giggle glitch1 granted growl2 heart key0 key1 key2 key3 key4 key5 key6 key7 key8 key9 knock1 lamp line pfiff powerdown rise rumble seamon0 seamon1 seamon2 smile_hit stepA1 stepA2 stepA3 stepA4 stepA5 stepA6 stepA7 sting0 sting1 sting3 suspense teeth tick1 under uwmon0 uwmon1 vocal vogel vox whisper2 wind'.split(' ')), HZ = 24000, VOLL = 26, SPAR = 14;
export class Audio {
  constructor() { this.buf = {}; this.raw = {}; this.dq = new WeakMap(); this.wart = {}; this.ready = false; this.vol = { master: .9, music: .8 }; this.voices = new Set(); this.talk = new Set(); this.world = null; this.field = null; this.muted = false; }
  // Rohdaten in der Reihenfolge holen, in der man sie braucht: zuerst Paket 0 (Hauptmenü und Vorspiel) und die Stimmen (da0), nach `dann` der Rest (da).
  // Dekodiert wird ab dem ersten Klick (start), vorher erlaubt es kein Browser. Was später ankommt, dekodiert sich beim Auspacken
  fetchAll(V, onStep, dann) {
    let g0 = 0, g1 = 0, a0 = 1, a1 = 1; const st = () => onStep?.(Math.min(1, g0 / a0), Math.min(1, (g0 + g1) / a1)), u0 = (n) => { g0 += n; st(); }, u1 = (n) => { g1 += n; st(); };
    const ix = hole('assets/pack/index.json'), hol = (q, i, up) => { const S = {}; for (const k in q.s) if (q.s[k][0] === i) S[k] = [q.s[k][1], q.s[k][2]]; return this.unpack(q.files[i], S, up); }, ach = (e) => console.warn('Töne', e.message);
    this.da0 = ix.then((q) => { a1 = q.total + V.n; a0 = V.n; for (const k in q.s) if (!q.s[k][0]) a0 += q.s[k][2]; return Promise.all([hol(q, 0, u0), this.vno ? 0 : this.unpack(V.f, this.vset(V), u0, () => !this.vno)]); }).catch(ach); // vno: Sprache wurde schon umgestellt, dann holt voicePack die Stimmen
    this.da = this.da0.then(() => dann?.()).catch(() => 0).then(() => ix).then((q) => Promise.all(q.files.slice(1).map((f, i) => hol(q, i + 1, u1)))).catch(ach);
  }
  // Ein Paket holen und in einzelne Sounds schneiden: S = { name: [Anfang, Länge] }
  async unpack(f, S, up, gilt) {
    let P = [], n = 0; try { await hole('assets/pack/' + f, async (r) => { up?.(-n); P = []; n = 0; const da = (v) => { P.push(v); n += v.length; up?.(v.length); }; if (r.body?.getReader) { const rd = r.body.getReader(); for (;;) { const { done, value } = await rd.read(); if (done) break; da(value); } } else da(new Uint8Array(await r.arrayBuffer())); }); } catch (e) { console.warn('Sound fehlt', f, e.message); return; }
    if (gilt && !gilt()) return; const all = new Uint8Array(n); let o = 0, end = 0; for (const v of P) { all.set(v, o); o += v.length; } for (const k in S) end = Math.max(end, S[k][0] + S[k][1]); const off = Math.max(0, n - end); /* manche Ablagen setzen Metadaten davor */ for (const k in S) this.raw[k] = all.slice(off + S[k][0], off + S[k][0] + S[k][1]).buffer; if (this.ctx) this.decode(Object.keys(S));
  }
  vset(V) { this.vl = V.l; const S = {}; for (const k in V.l) S['v_' + k] = V.l[k].o; return S; }
  // Andere Sprache: Stimmen austauschen
  voicePack(V) { const S = this.vset(V), no = this.vno = (this.vno || 0) + 1; for (const v of [...this.talk]) v.stop(.05); for (const o of [this.buf, this.raw]) for (const k in o) if (k.startsWith('v_')) delete o[k]; return this.vjob = this.unpack(V.f, S, null, () => no === this.vno).then(() => this.ctx && no === this.vno ? this.decode(Object.keys(S)) : 0).finally(() => { if (no === this.vno) this.vjob = null; }); }
  // Dekodiert gleich auf halbe Abtastrate herunter
  klein() { if (this.kl === undefined) try { this.kl = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 1, HZ); } catch (e) { this.kl = null; } return this.kl; }
  decode(K) { const C = this.ctx; return Promise.all(K.map((k) => { const R = this.raw[k]; if (!R) return 0; let p = this.dq.get(R); if (p) return p; p = (DUMPF.has(k) || k.startsWith('v_') ? this.klein() || C : C).decodeAudioData(R.slice(0)).then((b) => { if (this.raw[k] !== R) return; const q = TRIM[k] || 0; if (q) for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] *= q; } const sp = this.vl?.[k.slice(2)]; if (sp && k.startsWith('v_')) b.vs = this.versatz(b, sp.c); this.buf[k] = b; const w = this.wart[k]; if (w) { delete this.wart[k]; for (const f of w) f(); } }).catch(() => console.warn('Dekodieren', k)); this.dq.set(R, p); return p; })); }
  // Jeder Browser schneidet den Anfang einer mp3 etwas anders. Der Schwerpunkt der Energie (soll = c aus voices.json) zeigt, um wie viel die Aufnahme verrutscht ist
  versatz(b, soll) { if (!soll) return 0; const d = b.getChannelData(0); let e = 0, m = 0; for (let i = 0; i < d.length; i += 2) { const q = d[i] * d[i]; e += q; m += q * i; } const x = e ? m / e / b.sampleRate - soll : 0; return Math.abs(x) < .15 ? x : 0; }
  async start() {
    if (this.ctx) { if (this.ctx.state !== 'running') this.sleep(false); return; }
    // 60 ms Puffer statt 10: Braucht ein anderes Programm kurz den ganzen Prozessor, reißt der Ton nicht ab. Die Untertitel rechnen die Verzögerung ein (lag)
    const C = this.ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: .06 });
    const g = (v, to) => { const n = C.createGain(); n.gain.value = v; if (to) n.connect(to); return n; };
    this.limit = C.createDynamicsCompressor(); this.limit.threshold.value = -8; this.limit.knee.value = 6; this.limit.ratio.value = 12; this.limit.attack.value = .002; this.limit.release.value = .18; const sc = C.createWaveShaper(), cu = new Float32Array(2049); for (let i = 0; i < 2049; i++) { const x = i / 1024 - 1, a = Math.abs(x); cu[i] = Math.sign(x) * (a < .7 ? a : .7 + .27 * Math.tanh((a - .7) / .27)); } sc.curve = cu; this.limit.connect(sc); sc.connect(C.destination); this.sc = sc; this.ohr = C.createAnalyser(); this.ohr.fftSize = 256; sc.connect(this.ohr); this.ohrB = new Float32Array(256);
    this.master = g(this.vol.master, this.limit); this.lp = C.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 20000; this.lp.Q.value = .3; this.lp.connect(this.master);
    this.sfx = g(1, this.lp); this.amb = g(1, this.lp); this.music = g(this.vol.music, this.master); this.ui = g(.9, this.master);
    // zwei Hallräume, überblendbar
    this.send = g(1); this.revA = C.createConvolver(); this.revB = C.createConvolver(); this.gA = g(.5, this.sfx); this.gB = g(0, this.sfx); this.send.connect(this.revA); this.send.connect(this.revB); this.revA.connect(this.gA); this.revB.connect(this.gB);
    this.setSpace(this.want || 'carpet'); if (C.state === 'suspended') await C.resume().catch(() => {});
    if (C.listener.positionX) C.listener.positionX.value = 0;
    // Dekodieren im Hintergrund: dec0 = Menü und Vorspiel sind bereit, decoding = alles
    const alles = () => this.decode(Object.keys(this.raw)); this.dec0 = alles().then(() => this.da0).then(alles); this.decoding = this.dec0.then(() => this.da).then(alles).then(() => { this.ready = true; this.wart = {}; });
    return this.decoding;
  }
  // Wächter, einmal je Sekunde: Kommt der Ton-Thread nicht mehr nach, läuft seine Uhr langsamer als die echte. Dann wird gespart: weniger Stimmen, einfacher Raumklang, nur ein Hall.
  // Bleibt die Uhr stehen, wird neu angestoßen. Steckt ein kaputter Wert (NaN) im Filter, bliebe es für immer still, dann werden die Filter ersetzt
  wache() {
    const C = this.ctx, n = performance.now(), W = this.wa ??= { n, t: C.currentTime, lahm: 0, gut: 0, steht: 0 }, dn = (n - W.n) / 1000; if (dn < 1) return; const k = (C.currentTime - W.t) / dn; W.n = n; W.t = C.currentTime; if (dn > 1.6 || C.state !== 'running' || document.hidden) { W.steht = 0; return; } // Hänger im Bild oder Pause: zählt nicht
    this.ohr.getFloatTimeDomainData(this.ohrB); if (!Number.isFinite(this.ohrB[0] + this.ohrB[255])) { this.heil(); return; }
    if (k < .05) { if (++W.steht === 2 || W.steht % 8 === 0) C.suspend().then(() => C.resume()).catch(() => 0); return; } W.steht = 0;
    if (k < .96) { W.gut = 0; if (++W.lahm >= 2) this.sparen(true); } else { W.lahm = 0; if (this.spar && ++W.gut > 45) this.sparen(false); }
  }
  sparen(on) { if (this.spar === on || !this.spar && !on) return; this.spar = on; this.cheap = on; if (this.wa) this.wa.gut = this.wa.lahm = 0; try { if (on) this.send.disconnect(this.revB); else this.send.connect(this.revB); } catch (e) {} if (on) for (const v of this.voices) { v.p.panningModel = 'equalpower'; } this.platz(SPAR); }
  heil() { const C = this.ctx, L = this.limit, l = C.createDynamicsCompressor(), f = C.createBiquadFilter(), a = C.createConvolver(), b = C.createConvolver(); for (const k of ['threshold', 'knee', 'ratio', 'attack', 'release']) l[k].value = L[k].value; f.type = 'lowpass'; f.frequency.value = 20000; f.Q.value = .3; a.buffer = this.revA.buffer; b.buffer = this.revB.buffer;
    for (const n of [L, this.lp, this.revA, this.revB, this.master, this.send, this.sfx, this.amb]) n.disconnect(); this.limit = l; this.lp = f; this.revA = a; this.revB = b; l.connect(this.sc); this.master.connect(l); f.connect(this.master); this.sfx.connect(f); this.amb.connect(f); this.send.connect(a); if (!this.spar) this.send.connect(b); a.connect(this.gA); b.connect(this.gB); this.geheilt = (this.geheilt || 0) + 1; }
  // Platz schaffen: Zu viele Geräusche auf einmal hört man nicht mehr einzeln, sie kosten nur Rechenzeit. Das leiseste geht zuerst, Gesprochenes und Dauerklänge bleiben
  laut(v) { return v.vol / Math.max(1, v.dist / v.ref); }
  platz(max, q = 1e9) { let n = this.voices.size; while (n >= max) { let m = null, l = q; for (const v of this.voices) if (v.live && !v.s.loop && !v.len) { const o = this.laut(v); if (o < l) { l = o; m = v; } } if (!m) return q > 1.1 && n < max + 8; m.stop(.03); this.voices.delete(m); n--; } return true; }
  ir(t, lo, hi, dens = 1, early = 0) { const C = this.ctx, n = Math.floor(C.sampleRate * t), b = C.createBuffer(2, n, C.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let l = 0, h = 0; for (let i = 0; i < n; i++) { const e = Math.exp(-6.9 * i / n), k = lo + (hi - lo) * Math.exp(-3 * i / n); const w = Math.random() < dens ? (Math.random() * 2 - 1) : 0; l += (w - l) * k; h += (l - h) * .02; d[i] = (l - h) * e; } for (let q = 0; q < early; q++) { const p = Math.floor(C.sampleRate * (.006 + Math.random() * .06)); d[p] += (Math.random() * 2 - 1) * .5; } } return b; }
  setSpace(k) { this.want = k; if (!this.ctx || this.space === k) return; this.space = k; const P = { carpet: [[.45, .10, .35, 1, 6], [1.3, .08, .30, 1, 4], .34, .26], garage: [[1.6, .10, .5, 1, 5], [3.6, .06, .4, 1, 3], .5, .45], pool: [[2.4, .25, .85, 1, 5], [4.8, .15, .7, 1, 2], .75, .7], pipe: [[1.1, .15, .6, 1, 8], [2.4, .1, .45, 1, 3], .55, .5] }[k]; if (!this.ctx) return;
    this.revA.buffer = this.ir(...P[0]); this.revB.buffer = this.ir(...P[1]); this.wet = [P[2], P[3]]; this.room(0.3); }
  room(size) { if (!this.ctx) return; const t = this.ctx.currentTime; this.gA.gain.setTargetAtTime(this.wet[0] * (1 - size * .5), t, .4); this.gB.gain.setTargetAtTime(this.wet[1] * size, t, .4); }
  setVol(k, v) { this.vol[k] = v; if (!this.ctx) return; const n = k === 'master' ? this.master : this.music; n.gain.setTargetAtTime(v, this.ctx.currentTime, .05); }
  duck(freq, tc = .2) { if (this.ctx) this.lp.frequency.setTargetAtTime(freq, this.ctx.currentTime, tc); }
  listener(p, yaw, pitch) { this.lpos = p; const L = this.ctx?.listener; if (!L) return; const fx = -Math.sin(yaw) * Math.cos(pitch), fy = Math.sin(pitch), fz = -Math.cos(yaw) * Math.cos(pitch);
    if (L.forwardX) { L.forwardX.value = fx; L.forwardY.value = fy; L.forwardZ.value = fz; } else L.setOrientation(fx, fy, fz, 0, 1, 0); }

  // flacher Ton
  play(name, { vol = 1, rate = 1, loop = false, bus = 'sfx', delay = 0, send = 0, fade = 0, offset } = {}) {
    if (!this.ctx) return null; const b = this.buf[name]; if (!b) { if (loop && !this.ready) { /* noch unterwegs: fängt an, sobald er da ist */ const h = { stop() { h.dead = true; }, set(o) { vol = o.vol ?? vol; rate = o.rate ?? rate; }, dead: false }; (this.wart[name] = this.wart[name] || []).push(() => { if (!h.dead) { const v = this.play(name, { vol, rate, loop, bus, send, fade }); if (v) Object.assign(h, { stop: (t) => { h.dead = true; v.stop(t); }, set: (o) => v.set(o), v }); } }); return h; } return null; }
    const C = this.ctx, s = C.createBufferSource(), g = C.createGain(), t = C.currentTime + delay; s.buffer = b; s.playbackRate.value = rate; s.connect(g); g.connect(this[bus]); if (send) { const q = C.createGain(); q.gain.value = send; g.connect(q); q.connect(this.send); }
    if (loop) { s.loop = true; if (LOOPED.has(name)) { s.loopStart = .2; s.loopEnd = b.duration - .5; } }
    if (fade) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + fade); } else g.gain.value = vol;
    s.start(t, offset ?? (loop && LOOPED.has(name) ? .2 + Math.random() * Math.max(.01, b.duration - .8) : 0));
    const v = { s, g, stop: (f = .05) => { if (v.dead) return; v.dead = v.cut = true; const n = C.currentTime; g.gain.cancelScheduledValues(n); g.gain.setTargetAtTime(0, n, Math.max(.005, f / 3)); try { v.s.stop(n + f * 1.6 + .02); } catch (e) {} v.end?.(); }, set: (o) => { if (o.vol !== undefined) g.gain.setTargetAtTime(o.vol, C.currentTime, o.t ?? .12); if (o.rate !== undefined) v.s.playbackRate.setTargetAtTime(o.rate, C.currentTime, o.t ?? .12); } };
    s.onended = () => { v.dead = true; }; if (name.startsWith('v_')) this.clock(v, b, t, rate, vol, () => { v.dead = true; }); return v;
  }
  // Ton im Raum. x,z Weltkoordinaten (Torus)
  at(name, x, y, z, { vol = 1, rate = 1, loop = false, ref = 1.6, roll = 1.25, max = 45, occ = true, send = .5, fade = 0, delay = 0 } = {}) {
    if (!this.ctx || !this.buf[name] || !this.lpos) return null; const C = this.ctx, w = this.world, dx = w.d(this.lpos.x, x), dz = w.d(this.lpos.z, z), dist = Math.hypot(dx, dz); if (!loop && dist > max) return null;
    if (!loop && !name.startsWith('v_') && !this.platz(this.spar ? SPAR : VOLL, vol / Math.max(1, dist / ref))) return null;
    const s = C.createBufferSource(), g = C.createGain(), f = C.createBiquadFilter(), p = C.createPanner(), q = C.createGain(); s.buffer = this.buf[name]; s.playbackRate.value = rate; f.type = 'lowpass'; f.Q.value = .3; p.panningModel = this.cheap ? 'equalpower' : 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = ref; p.rolloffFactor = roll; p.maxDistance = 200;
    s.connect(g); g.connect(f); f.connect(p); p.connect(this.sfx); f.connect(q); q.connect(this.send); g.gain.value = vol;
    const v = { x, y, z, vol, s, g, f, p, q, occ, send, max, ref, dist, live: true };
    v.stop = (t = .05) => { if (!v.live) return; v.live = false; v.cut = true; const n = C.currentTime; g.gain.cancelScheduledValues(n); g.gain.setTargetAtTime(0, n, Math.max(.004, t / 3)); try { v.s.stop(n + t * 1.7 + .02); } catch (e) {} v.end?.(); };
    v.set = (o) => { if (o.vol !== undefined) { v.vol = o.vol; g.gain.setTargetAtTime(o.vol, C.currentTime, o.t ?? .1); } if (o.rate !== undefined) v.s.playbackRate.setTargetAtTime(o.rate, C.currentTime, o.t ?? .1); if (o.x !== undefined) { v.x = o.x; v.z = o.z; if (o.y !== undefined) v.y = o.y; } };
    if (loop) { s.loop = true; if (LOOPED.has(name)) { s.loopStart = .2; s.loopEnd = s.buffer.duration - .5; } } if (fade) { g.gain.setValueAtTime(.0001, C.currentTime); g.gain.linearRampToValueAtTime(vol, C.currentTime + fade); }
    this._spat(v, true); s.start(C.currentTime + delay, loop && LOOPED.has(name) ? .2 + Math.random() * Math.max(.01, s.buffer.duration - .8) : 0); const aus = s.onended = () => { v.live = false; this.voices.delete(v); try { p.disconnect(); q.disconnect(); } catch (e) {} }; this.voices.add(v); if (name.startsWith('v_')) this.clock(v, s.buffer, C.currentTime + delay, rate, vol, aus); return v;
  }
  // Gesprochenes: pos() sagt, welche Stelle der Aufnahme gerade zu hören ist (mit Verzögerung der Ausgabe). hold()/go() halten an und sprechen dort weiter
  clock(v, b, t0, rate, vol, aus) {
    const C = this.ctx; v.len = b.duration; v.t0 = t0; v.rate = rate; this.talk.add(v); const fin = v.end = () => { this.talk.delete(v); }; const run = (s) => { s.onended = () => { if (v.held !== undefined || v.s !== s) return; fin(); aus(); }; }; run(v.s);
    v.raw = () => (C.currentTime - v.t0) * v.rate; v.pos = () => (v.held ?? v.raw()) - this.lag() * v.rate - (b.vs || 0);
    v.hold = () => { if (v.held !== undefined || v.cut) return; v.held = Math.max(0, v.raw()); const n = C.currentTime; v.g.gain.cancelScheduledValues(n); v.g.gain.setTargetAtTime(0, n, .012); try { v.s.stop(n + .06); } catch (e) {} };
    v.go = () => { if (v.held === undefined || v.cut) return; const n = C.currentTime, at = Math.max(0, v.held - .04 * v.rate); if (at >= v.len) { v.held = undefined; fin(); aus(); return; } const s = C.createBufferSource(); s.buffer = b; s.playbackRate.value = v.rate; s.connect(v.g); v.g.gain.cancelScheduledValues(n); v.g.gain.setValueAtTime(0, n); v.g.gain.linearRampToValueAtTime(vol, n + .04); s.start(n, at); v.s = s; v.t0 = n - at / v.rate; v.held = undefined; run(s); };
  }
  lag() { const C = this.ctx; return Math.min(.35, C.outputLatency || C.baseLatency || 0); }
  hold(on) { for (const v of [...this.talk]) on ? v.hold() : v.go(); }
  // Seite im Hintergrund: alles anhalten, damit Ton und Untertitel zusammenbleiben
  sleep(on) { const C = this.ctx; if (!C || C.state === 'closed') return; if (on) C.suspend().catch(() => 0); else C.resume().catch(() => 0); }
  _spat(v, now) {
    const w = this.world, L = this.lpos; if (!w || !L) return; const dx = w.d(L.x, v.x), dz = w.d(L.z, v.z), dy = v.y - L.y, d = v.dist = Math.hypot(dx, dz);
    // Werte direkt setzen und selbst glätten: Mit setTargetAtTime rechnet der Browser jede Quelle Abtastwert für Abtastwert, das kostet dreimal so viel (gemessen, tonlast.mjs)
    const P = v.p, k = now ? 1 : .3; v.dx = now || Math.abs(dx - v.dx) > 6 ? dx : v.dx + (dx - v.dx) * k; v.dz = now || Math.abs(dz - v.dz) > 6 ? dz : v.dz + (dz - v.dz) * k; if (P.positionX) { P.positionX.value = v.dx; P.positionY.value = dy; P.positionZ.value = v.dz; } else P.setPosition(v.dx, dy, v.dz);
    if (now || ((v.n = (v.n || 0) + 1) % 3) === 0) { let o = 0; if (v.occ && this.field && d > .6) o = this.field.clear2D(L.x, L.z, dx, dz, .02) ? 0 : 1; v.o = now ? o : v.o + (o - v.o) * .35; }
    const air = 19000 * Math.exp(-d * .030) + 700, fz = Math.max(260, air * (1 - v.o) + Math.min(air, 1100 * Math.exp(-d * .028) + 260) * v.o), qz = v.send * (.35 + Math.min(1, d / 14) * .8) / Math.max(1, d * .16) * (1 - .25 * v.o);
    v.fk = now ? fz : v.fk + (fz - v.fk) * .13; v.qk = now ? qz : v.qk + (qz - v.qk) * .13; if (now || Math.abs(v.fk / v.fg - 1) > .004) v.f.frequency.value = v.fg = v.fk; if (now || Math.abs(v.qk - v.qg) > .002) v.q.gain.value = v.qg = v.qk;
  }
  update() { if (!this.ctx) return; for (const v of this.voices) this._spat(v, false); this.wache(); }
  stopAll(f = .3) { for (const v of [...this.voices, ...this.talk]) v.stop(f); }
  pick(base, n) { let k; do k = Math.floor(Math.random() * n); while (n > 1 && this['_l' + base] === k); this['_l' + base] = k; return base + k; }
}
