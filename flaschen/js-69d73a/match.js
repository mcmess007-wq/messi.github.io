// Kampf-Uhr: lokal Schritt für Schritt, online mit Rollback (Eingaben des Freundes werden geraten und bei Irrtum nachgerechnet)
import { neu, kopie, summe, schritt } from './sim.js';
export class Lokal {
  constructor(a, b, quellen, o = {}) { this.s = neu(a, b, o); this.vor = kopie(this.s); this.q = quellen; this.neuA = [a, b, o]; }
  tick(melde) { this.vor = kopie(this.s); const e = [this.q[0](this.s, 0), this.q[1](this.s, 1)], ev = []; schritt(this.s, e, ev); for (const x of ev) melde(x, this.s); this.e = e; return 1; }
}
const WICHTIG = new Set(['runde', 'los', 'ko', 'zeit', 'letzte', 'finisher', 'ende', 'umgefallen']), WEIT = 13;
export class Online {
  // netz: verbundener Raum, ich: 0 oder 1, lies(): meine Tasten jetzt
  constructor(netz, ich, lies) { this.z = netz; this.ich = ich; this.lies = lies; this.zahl = { zurueck: 0, tief: 0, schief: 0, warte: 0 }; }
  // Neuer gemeinsamer Stand: ab Bild F, ep = laufende Nummer. Alte Nachrichten zählen danach nicht mehr
  setz(ep, F, s, meine) { this.ep = ep; this.n = F; this.s = kopie(s); this.vor = kopie(s); this.F0 = F; this.M = new Map(meine || []); this.E = new Map(); this.da = F - 1; this.ack = F - 1; this.G = new Map(); this.S = new Map([[F, kopie(s)]]); this.sum = new Map(); this.ev = new Map(); this.zeig = []; this.wf = F; this.falsch = -1; this.rn = F; this.rd = 0; this.wart = 0; this.bis = F - 1; for (const k of this.M.keys()) this.bis = Math.max(this.bis, k); this.tz = 0; this.skip = 0; this.fern = null; }
  stand() { const F = Math.min(this.da + 1, this.n); return { F, s: this.S.get(F) || this.s, m: [...this.M].filter(([k]) => k >= F) }; }
  get verzug() { const p = [...this.z.peers.values()][0], r = p?.rtt ?? 80; return Math.max(2, Math.min(7, Math.round(r / 2 / 16.7) - 2)); }
  get offen() { return [...this.z.peers.values()][0]?.offen; }
  get zu() { return (this.s.ph === 'fin' || this.s.ph === 'ende') && this.da >= this.finAb(); }
  finAb() { return this.finF ?? 1e9; }
  mein(n) { return this.M.get(n) ?? 0; }
  sein(n) { return this.E.get(n) ?? this.E.get(this.da) ?? 0; }
  // Nachricht des anderen: b[i] gehört zu Bild f + i
  rein(m) {
    if (m.e !== this.ep) return; if (this.ack < m.a) this.ack = m.a; if (m.n > this.rn) { this.rn = m.n; this.rd = m.d; this.rnZ = this.n; } let f = m.f; if (f > this.da + 1) return; for (const b of m.b) { if (f > this.da) { this.E.set(f, b); this.da = f; if (f < this.n && this.G.get(f) !== b && (this.falsch < 0 || f < this.falsch)) this.falsch = f; } f++; }
    if (m.c) this.fern = m.c; for (const k of this.M.keys()) if (k <= this.ack && k < this.n - 40) this.M.delete(k); for (const k of this.E.keys()) if (k < this.da - 60) this.E.delete(k);
  }
  rechne(n) { const b = this.sein(n); this.G.set(n, b); const e = this.ich ? [b, this.mein(n)] : [this.mein(n), b], ev = []; schritt(this.s, e, ev); this.ev.set(n, ev); this.S.set(n + 1, kopie(this.s)); if (ev.some((x) => x.t === 'finisher' || x.t === 'ende')) this.finF = n; }
  tick(melde) {
    const e = this.lies(this.s); if (this.falsch >= 0) { const f = this.falsch, z = this.n; this.falsch = -1; this.zahl.zurueck++; this.zahl.tief = Math.max(this.zahl.tief, z - f); this.finF = this.finF >= f ? undefined : this.finF; this.s = kopie(this.S.get(f)); for (let i = f; i < z; i++) { if (i === z - 1) this.vor = kopie(this.s); this.rechne(i); } this.vor = kopie(this.S.get(z - 1) || this.s); }
    const L = this.n - this.rn, D = this.rn > this.F0 ? (L - this.rd) / 2 : 0; let geh = 1; if (this.n - this.da > WEIT && !this.zu) { geh = 0; this.wart++; this.zahl.warte++; } else { this.wart = 0; if (D > 1.2 && ++this.skip > (D > 4 ? 3 : 9)) { this.skip = 0; geh = 0; } }
    if (geh) { const v = this.verzug; while (this.bis < this.n + v) this.M.set(++this.bis, e); if (this.bis > this.n + v + 1 === false && e & 496) { /* neue Taste kommt mit dem nächsten Bild */ } this.vor = kopie(this.s); this.rechne(this.n); this.n++; }
    this.melden(melde); if (++this.tz % 2 === 0 || !geh) this.schick(); for (const k of this.S.keys()) if (k < this.n - 40 && k < this.da) this.S.delete(k); for (const k of this.G.keys()) if (k < this.n - 60) { this.G.delete(k); }
    this.pruef(); return geh;
  }
  // Effekte sofort zeigen, wichtige Ansagen erst, wenn beide Eingaben sicher sind
  melden(melde) {
    for (const [f, L] of this.ev) for (const x of L) if (!x.ok && !WICHTIG.has(x.t)) { x.ok = 1; if (this.zeig.some((q) => q.t === x.t && q.i === x.i && q.co === x.co && q.n === x.n && Math.abs(q.f - f) < 7 && !(q.f === f && q.x !== x.x && x.t === 'weg'))) continue; this.zeig.push({ t: x.t, i: x.i, co: x.co, n: x.n, x: x.x, f }); melde(x, this.s); } while (this.zeig.length && this.zeig[0].f < this.n - 40) this.zeig.shift();
    const sicher = Math.min(this.zu ? 1e9 : this.da, this.n - 1); while (this.wf <= sicher && this.falsch < 0) { for (const x of this.ev.get(this.wf) || []) if (WICHTIG.has(x.t)) melde(x, this.s); this.ev.delete(this.wf); this.wf++; }
  }
  schick() { const f = Math.max(this.F0, this.ack + 1), b = []; for (let i = f; i <= this.bis && b.length < 40; i++) b.push(this.mein(i)); const c = [...this.sum].pop(); this.z.flink('i', { e: this.ep, f, b, a: this.da, n: this.n, d: this.n - this.rn, c }); }
  pruef() { // Prüfsumme sicherer Bilder vergleichen
    const g = Math.floor(Math.min(this.da + 1, this.n) / 30) * 30; if (g > this.F0 && !this.sum.has(g) && this.S.has(g) && this.falsch < 0) { this.sum.set(g, summe(this.S.get(g))); if (this.sum.size > 12) this.sum.delete(this.sum.keys().next().value); } const c = this.fern; if (c && this.sum.has(c[0])) { this.fern = null; if (this.sum.get(c[0]) !== c[1]) { this.zahl.schief++; this.schief?.(c[0]); } }
  }
}
