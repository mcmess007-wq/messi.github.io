// Räume für den Multiplayer, ohne eigenen Server.
// Gefunden wird man sich über öffentliche MQTT-Vermittler (verschlüsselt mit dem Raum-Code), gespielt wird danach direkt von Gerät zu Gerät (WebRTC).
// Klappt die direkte Verbindung nicht (strenges Netz), laufen die Daten weiter über den Vermittler, nur seltener.
// Netz.on(art, f(daten, von)), send(art, daten, an?) kommt sicher und in Reihenfolge an, flink(art, daten) darf verloren gehen (Bewegungen).
const E = new TextEncoder(), D = new TextDecoder();
export const ZEICHEN = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', LANG = 5, MAX = 2;
const VERMITTLER = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt', 'wss://mqtt.eclipseprojects.io:443/mqtt'];
const STUN = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
const wuerfel = (n, Z = ZEICHEN) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => Z[b % Z.length]).join('');
export const neuerCode = () => wuerfel(LANG), sauber = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/0/g, 'O').replace(/1/g, 'I').slice(0, LANG);
export const nameOk = (s) => String(s ?? '').replace(/[\p{C}<>]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14);

// ---------- Kleinster MQTT-Client (3.1.1, ohne Quittungen) ----------
class Mqtt {
  constructor(url, topic, auf, da) { this.url = url; this.topic = topic; this.auf = auf; this.da = da; this.ok = false; this.wait = 1000; this.go(); }
  go() {
    if (this.tot) return; let w; try { w = this.ws = new WebSocket(this.url, 'mqtt'); } catch (e) { return; } w.binaryType = 'arraybuffer'; this.rest = new Uint8Array(0); clearTimeout(this.lim); this.lim = setTimeout(() => { if (!this.ok) w.close(); }, 9000);
    w.onopen = () => { const id = this.str('nz' + wuerfel(14)); this.raus(0x10, [...this.str('MQTT'), 4, 2, 0, 50, ...id]); };
    w.onmessage = (e) => this.rein(new Uint8Array(e.data)); w.onclose = () => { this.ok = false; clearInterval(this.puls); if (this.tot || w !== this.ws) return; setTimeout(() => this.go(), this.wait); this.wait = Math.min(20000, this.wait * 1.8); }; w.onerror = () => 0;
  }
  str(s) { const b = E.encode(s); return [b.length >> 8, b.length & 255, ...b]; }
  raus(kopf, kern) { if (this.ws?.readyState !== 1) return; const L = []; let n = kern.length; do { let b = n & 127; n >>= 7; if (n) b |= 128; L.push(b); } while (n); const o = new Uint8Array(1 + L.length + kern.length); o[0] = kopf; o.set(L, 1); o.set(kern, 1 + L.length); this.ws.send(o); }
  rein(b) {
    const a = new Uint8Array(this.rest.length + b.length); a.set(this.rest); a.set(b, this.rest.length); let i = 0;
    while (i + 1 < a.length) { let n = 0, m = 1, j = i + 1, c; do { if (j >= a.length) { this.rest = a.slice(i); return; } c = a[j++]; n += (c & 127) * m; m *= 128; } while (c & 128); if (n > 300000) { this.ws.close(); return; } if (j + n > a.length) break; this.paket(a[i], a.subarray(j, j + n)); i = j + n; } this.rest = a.slice(i);
  }
  paket(k, p) {
    const t = k >> 4; if (t === 2) { if (p[1] !== 0) { this.ws.close(); return; } this.raus(0x82, [0, 1, ...this.str(this.topic), 0]); this.puls = setInterval(() => this.raus(0xC0, []), 25000); }
    else if (t === 9) { this.ok = true; this.wait = 1000; this.auf(this); } else if (t === 3) { const n = p[0] << 8 | p[1]; this.da(p.slice(2 + n)); }
  }
  pub(d) { if (!this.ok) return false; const h = this.str(this.topic), o = new Uint8Array(h.length + d.length); o.set(h); o.set(d, h.length); this.raus(0x30, o); return true; }
  zu() { this.tot = true; clearInterval(this.puls); clearTimeout(this.lim); try { this.raus(0xE0, []); this.ws.close(); } catch (e) { /* war schon zu */ } }
}

// Takt, der auch läuft, wenn der Tab im Hintergrund ist
export function takt(ms, f) { try { const w = new Worker(URL.createObjectURL(new Blob([`setInterval(()=>postMessage(0),${ms})`], { type: 'text/javascript' }))); w.onmessage = f; return () => w.terminate(); } catch (e) { const t = setInterval(f, ms); return () => clearInterval(t); } }

export class Netz {
  constructor(spiel, o = {}) { this.spiel = spiel; this.o = o; this.H = {}; this.peers = new Map(); this.id = wuerfel(8); this.an = false; }
  on(t, f) { (this.H[t] = this.H[t] || []).push(f); return this; }
  ruf(t, d, von) { for (const f of this.H[t] || []) try { f(d, von); } catch (e) { console.error('Netz', t, e); } }
  // Wer zuerst da war, führt den Raum. Geht er, übernimmt der Nächste
  get hostId() { let b = this.t0, i = this.id; for (const p of this.peers.values()) if (p.t0 < b || (p.t0 === b && p.id < i)) { b = p.t0; i = p.id; } return i; }
  get isHost() { return this.an && this.hostId === this.id; }
  get alle() { return [{ id: this.id, name: this.name, t0: this.t0, ich: true, info: this.info }, ...this.peers.values()].sort((a, b) => a.t0 - b.t0 || (a.id < b.id ? -1 : 1)); }

  // Raum betreten. neu: Raum eröffnen. Antwort: 'ok' | 'leer' (niemand da) | 'voll' | 'netz' (kein Vermittler erreichbar) | 'alt' (andere Fassung)
  async join(code, name, neu, info = {}) {
    this.leave(); this.code = sauber(code); this.name = nameOk(name) || '?'; this.info = info; this.t0 = neu ? 0 : Date.now(); this.an = true; this.ab = null; this.seen = new Set(); this.nr = 0; this.uhr = performance.now(); const lauf = this.lauf = {};
    const roh = E.encode(this.spiel + '/' + this.code), basis = await crypto.subtle.importKey('raw', roh, 'PBKDF2', false, ['deriveBits']), bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: E.encode('raum-v1'), iterations: 60000 }, basis, 384));
    if (this.lauf !== lauf) return 'weg'; this.key = await crypto.subtle.importKey('raw', bits.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']); if (this.lauf !== lauf) return 'weg'; const topic = 'nz1/' + [...bits.slice(32)].map((b) => b.toString(16).padStart(2, '0')).join('');
    this.V = (this.o.vermittler || VERMITTLER).map((u) => new Mqtt(u, topic, () => { this.hallo(); }, (b) => this.vomVermittler(b))); this.stop = takt(100, () => this.tick()); if (!this.zuH) { this.zuH = 1; addEventListener('pagehide', () => this.leave()); addEventListener('pageshow', (e) => { if (e.persisted) location.reload(); }); } // Tab zu: gleich Bescheid sagen
    const t = performance.now(), warte = (ms) => new Promise((r) => setTimeout(r, ms)); while (this.lauf === lauf) { const z = performance.now() - t, ok = this.V.some((v) => v.ok); if (this.ab) { const a = this.ab; this.leave(); return a; } if (neu && ok) return 'ok'; if (!neu && this.peers.size && [...this.peers.values()].some((p) => p.da)) return 'ok'; if (!ok && z > 14000) { this.leave(); return 'netz'; } if (ok) { this.okT = this.okT || z; if (!neu && z - this.okT > 9000) { this.leave(); return 'leer'; } } await warte(80); } return 'weg';
  }
  leave() { if (!this.an) return; if (this.V?.length && this.key) this.funk({ k: 'ade' }); const V = this.V || []; setTimeout(() => V.forEach((v) => v.zu()), 400); this.stop?.(); for (const p of this.peers.values()) { this.roh(p, { k: 'ade' }); this.pcZu(p); } this.peers.clear(); this.an = false; this.V = []; this.okT = 0; this.lauf = null; }

  // ---------- Vermittler ----------
  async funk(o, an) { const m = { ...o, f: this.id, n: ++this.nr, ...(an ? { z: an } : {}) }, iv = crypto.getRandomValues(new Uint8Array(12)), V = this.V; let c; try { c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.key, E.encode(JSON.stringify(m)))); } catch (e) { return; } const b = new Uint8Array(12 + c.length); b.set(iv); b.set(c, 12); for (const v of V) v.pub(b); }
  async vomVermittler(b) {
    let m; try { m = JSON.parse(D.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, this.key, b.slice(12)))); } catch (e) { return; } if (!this.an || !m || typeof m.f !== 'string' || m.f === this.id || (m.z && m.z !== this.id)) return; const k = m.f + m.n; if (this.seen.has(k)) return; this.seen.add(k); if (this.seen.size > 4000) this.seen = new Set([...this.seen].slice(-1500));
    if (m.k === 'hi') this.hi(m); else if (m.k === 'nein') { if (!this.peers.size || m.w === 'alt') this.ab = m.w === 'alt' ? 'alt' : 'voll'; } else { const p = this.peers.get(m.f); if (p) this.paket(p, m); }
  }
  hallo() { this.hiT = 0; }
  hi(m) {
    let p = this.peers.get(m.f); if (!p) { if (m.v !== this.o.version) { if (this.isHost) this.funk({ k: 'nein', w: 'alt' }, m.f); return; } if (this.peers.size + 1 >= MAX) { if (this.isHost) this.funk({ k: 'nein', w: 'voll' }, m.f); return; } p = { id: String(m.f).slice(0, 12), name: nameOk(m.a) || '?', t0: +m.t0 || 0, info: m.i || {}, last: performance.now(), raus: [], rn: 0, ack: 0, spaet: new Map(), rtt: 0, sid: this.sitzNr(), q: 0 }; this.peers.set(m.f, p); this.hiT = 0; }
    p.last = performance.now(); if (p.t0 !== +m.t0) p.t0 = +m.t0 || 0; const n = nameOk(m.a); if (n && n !== p.name) p.name = n; const j = JSON.stringify(m.i || {}); if (p.ij !== j) { p.ij = j; p.info = m.i || {}; this.ruf('liste'); }
    const S = m.s?.[this.id]; if (Array.isArray(S)) this.sitzung(p, S[0]);
    // Beide haben sich gesehen: Verbindung aufbauen
    if (Array.isArray(m.p) && m.p.includes(this.id)) this.gesehen(p);
  }
  gesehen(p) { if (p.da) return; p.da = true; this.ruf('kommt', p, p.id); this.ruf('liste'); if (this.id < p.id) this.anruf(p); }

  // Jede Seite zählt ihre Nachrichten je Sitzung. War ein Gerät kurz weg (Handy gesperrt, andere App, Funkloch), hat die Gegenseite es vergessen
  // und fängt bei 1 an. Ohne Sitzungsnummer würden beide danach für immer aneinander vorbeireden.
  // sid = meine Nummer für ihn, q = seine Nummer für mich, r = welche von meinen er kennt. Neuere Nummern sind größer
  sitzNr() { return this.sidL = Math.max(Date.now(), (this.sidL || 0) + 1); }
  sitzung(p, q) {
    q = +q || 0; if (!q || q < p.q) return false; if (q > p.q) { const alt = p.q; p.q = q; if (alt) { p.ack = 0; p.spaet.clear(); if (p.raus.length < p.rn) { /* er hat schon Gelesenes vergessen: auch meine Zählung neu */ p.sid = this.sitzNr(); p.rn = 0; p.raus = []; p.vers = 0; p.neu = 0; this.pcZu(p); this.hiT = 0; if (p.da) { if (this.H.neu) this.ruf('neu', p, p.id); else { this.ruf('geht', p, p.id); this.ruf('kommt', p, p.id); } this.ruf('liste'); if (this.id < p.id) this.anruf(p); } } } } return true;
  }

  // ---------- Direkte Verbindung ----------
  pc(p) {
    this.pcZu(p); const c = p.pc = new RTCPeerConnection({ iceServers: this.o.ice || STUN }); p.offen = false; const kan = (d) => { d.binaryType = 'arraybuffer'; p[d.label] = d; d.onopen = () => { if (p.r?.readyState === 'open' && p.u?.readyState === 'open') { p.offen = true; this.ruf('liste'); } }; d.onclose = () => { if (p.pc === c) p.offen = false; }; d.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch (x) { return; } if (m && typeof m === 'object') this.paket(p, m); }; };
    c.ondatachannel = (e) => kan(e.channel); c.onconnectionstatechange = () => { if (p.pc === c && ['failed', 'closed'].includes(c.connectionState)) { p.offen = false; p.neu = performance.now() + 6000; } }; return { c, kan };
  }
  pcZu(p) { const c = p.pc; p.pc = p.r = p.u = null; p.offen = false; try { c?.close(); } catch (e) { /* schon zu */ } }
  sammeln(c) { return new Promise((r) => { if (c.iceGatheringState === 'complete') return r(); const t = setTimeout(r, 1800); c.onicegatheringstatechange = () => { if (c.iceGatheringState === 'complete') { clearTimeout(t); r(); } }; }); }
  async anruf(p) { if (this.o.nurVermittler) return; p.rufZ = performance.now(); try { const { c, kan } = this.pc(p); p.vers = (p.vers || 0) + 1; kan(c.createDataChannel('r')); kan(c.createDataChannel('u', { ordered: false, maxRetransmits: 0 })); await c.setLocalDescription(await c.createOffer()); await this.sammeln(c); if (p.pc === c) this.send('_o', c.localDescription.sdp, p.id); } catch (e) { console.warn('Direkte Verbindung', e.message); } }
  async signal(t, d, p) { if (this.o.nurVermittler || typeof d !== 'string') return; try { if (t === '_o') { const { c } = this.pc(p); await c.setRemoteDescription({ type: 'offer', sdp: d }); await c.setLocalDescription(await c.createAnswer()); await this.sammeln(c); if (p.pc === c) this.send('_a', c.localDescription.sdp, p.id); } else if (p.pc?.signalingState === 'have-local-offer') await p.pc.setRemoteDescription({ type: 'answer', sdp: d }); } catch (e) { console.warn('Direkte Verbindung', e.message); } }

  // ---------- Senden und Empfangen ----------
  roh(p, m, flink) { if (m.k === 'e' || m.k === 'ok') m = { ...m, q: p.sid, r: p.q }; const d = flink ? p.u : p.r; if (p.offen && d?.readyState === 'open') { if (flink && d.bufferedAmount > 400) return; /* staut es sich, bringt die nächste Nachricht ohnehin alles Neue mit */ try { d.send(JSON.stringify(m)); return; } catch (e) { /* gerade zugegangen */ } } if (this.an) this.funk(m, p.id); }
  send(t, d, an) { if (!this.an) return; for (const p of an ? [this.peers.get(an)] : [...this.peers.values()]) { if (!p?.da) continue; const m = { k: 'e', s: ++p.rn, t, d }; p.raus.push({ m, z: performance.now() }); this.roh(p, m); } }
  // doppelt: hakt die direkte Leitung, geht dieselbe Nachricht auch über den Vermittler
  flink(t, d, doppelt) { if (!this.an) return; const now = performance.now(); let zahl = false; for (const p of this.peers.values()) { if (!p.da) continue; if (p.offen) this.roh(p, { k: 'u', t, d }, true); if (!p.offen || doppelt) zahl = true; } const F = this.flT ??= {}; /* je Art eigener Takt, sonst verdrängt die eine die andere und kommt nie an */ if (zahl && now - (F[t] || 0) > (this.o.takt || 180)) { F[t] = now; this.funk({ k: 'u', t, d }); } }
  paket(p, m) {
    p.last = performance.now(); if ((m.k === 'e' || m.k === 'ok') && (!this.sitzung(p, m.q) || m.r && m.r !== p.sid)) return; if (m.k === 'e') { this.gesehen(p); const s = +m.s; if (s > p.ack && p.spaet.size < 600) p.spaet.set(s, m); while (p.spaet.has(p.ack + 1)) { const q = p.spaet.get(++p.ack); p.spaet.delete(p.ack); if (q.t === '_o' || q.t === '_a') this.signal(q.t, q.d, p); else if (typeof q.t === 'string') this.ruf(q.t, q.d, p.id); } p.quit = true; }
    else if (m.k === 'ok') { p.raus = p.raus.filter((q) => q.m.s > m.s); if (m.h) p.rtt = performance.now() - m.h; } else if (m.k === 'u') { if (typeof m.t === 'string') this.ruf(m.t, m.d, p.id); } else if (m.k === 'ade') this.weg(p);
  }
  weg(p) { if (this.peers.get(p.id) !== p) return; const h = this.hostId; this.pcZu(p); this.peers.delete(p.id); if (p.da) this.ruf('geht', p, p.id); this.ruf('liste'); if (h === p.id) this.ruf('host', this.hostId); }
  tick() {
    const n = performance.now(), l = n - this.uhr; this.uhr = n; if (!this.an) return;
    if (l > 11000 && this.peers.size) { this.t0 = Date.now(); for (const p of this.peers.values()) p.last = n; this.hiT = 0; this.ruf('wieder', l); } // Gerät hat geschlafen: hinten anstellen, der Stand der anderen gilt
    if (n > (this.hiT || 0)) { this.hiT = n + (this.peers.size && [...this.peers.values()].every((p) => p.da) ? 3000 : 900); this.funk({ k: 'hi', a: this.name, t0: this.t0, i: this.info, v: this.o.version, p: [...this.peers.keys()], s: Object.fromEntries([...this.peers.values()].map((p) => [p.id, [p.sid, p.q]])) }); }
    for (const p of [...this.peers.values()]) { if (n - p.last > 13000) { this.weg(p); continue; } if (p.quit) { p.quit = false; this.roh(p, { k: 'ok', s: p.ack }); } for (const q of p.raus) if (n - q.z > 1500) { q.z = n; this.roh(p, q.m); if (p.offen) this.funk({ ...q.m, q: p.sid, r: p.q }, p.id); } if (this.id < p.id && p.da && (p.neu ? n > p.neu : !p.offen && p.vers < 5 && n - (p.rufZ || n) > 9000 * p.vers)) { p.neu = 0; this.anruf(p); } }
  }
  setInfo(i) { this.info = { ...this.info, ...i }; this.hiT = 0; this.ruf('liste'); }
}
