// Nerven, die lügen: Sind sie fast leer, stimmt die Anzeige nicht mehr, ein Telefon klingelt, das es nicht gibt, und eine Wand sieht aus wie der Ausgang.
// Nichts davon tötet. Ein Schluck Mandelwasser, und alles ist sofort weg. Jeder Spieler hat seine eigenen Lügen.
import { P } from './props.js';
import { W } from './world.js';
import { txt } from './text.js';
const R = Math.random;
export class Luege {
  constructor(g) { this.g = g; this.neu(null); }
  neu(L) { this.L = L; this.an = 0; this.z = null; this.zt = 6; this.rt = 14; this.tt = 20; this.r = null; this.T = null; this.tuer = null; }
  // Darf hier gerade gelogen werden? Nie auf der Flucht, am Telefon oder im Finale
  darf() { const g = this.g, h = g.hunter, L = this.L; return g.state === 'play' && L.id !== 'home' && L.id !== 999 && L.id !== 'menu' && !g.call && !g.kp && !g.playing && !L.fl?.go && !L.last && !(L.id === 0 && L.stage >= 4) && !g.player.hidden && !(h.active && (h.state === 'chase' || h.near > .4)); }
  aus() { this.z = null; this.zt = 5; this.klingelAus(); this.tuerAus(true); this.g.osd.next = 0; }
  update(dt) {
    const g = this.g, p = g.player; if (g.level !== this.L) { this.r?.stop?.(.1); this.neu(g.level); } const s = p.sanity; if (this.z && (this.z.t -= dt) <= 0) { this.z = null; g.osd.next = 0; } if (this.r) this.klingeln(dt); if (this.tuer) this.steht(dt);
    if (s > 45) { if (this.z || this.r || this.tuer) this.aus(); return; } if (!this.darf()) { this.klingelAus(); this.tuerAus(); return; } const k = 1 + (45 - s) / 30;
    if ((this.zt -= dt * k) <= 0) { this.zt = 7 + R() * 9; this.anzeige(); }
    if (s > 35) return; if (!this.r && (this.rt -= dt * k) <= 0) this.rt = this.klingelt() ? 38 + R() * 30 : 4; if (!this.tuer && (this.tt -= dt * k) <= 0) this.tt = this.ausgang() ? 48 + R() * 40 : 1.2;
  }
  // ---------- Anzeige ----------
  anzeige() { const p = this.g.player, D = 1.6 + R() * 3.2, u = (v) => { let n; do n = Math.floor(R() * 5); while (n === v); return n; }; this.z = { t: D, bat: p.bat > 45 ? 3 + R() * 14 : 100, batts: u(p.batts || 0), bottles: u(p.bottles), fuses: R() < .4 ? 1 + Math.floor(R() * 6) : p.fuses, s: R() < .5 ? -1 : R() < .5 ? 35999 : 0, w: Math.floor(R() * 3) }; this.g.osd.next = 0; this.g.glitch = Math.max(this.g.glitch, .12); this.g.audio.play(this.g.audio.pick('tick', 2), { vol: .25, bus: 'ui' }); }
  // Was die Anzeige statt der Wahrheit zeigt. Das Wasser stimmt immer, das ist der Ausweg
  osd(p) { const z = this.z; return z ? { bat: z.bat, batts: z.batts, bottles: z.bottles, fuses: z.fuses, water: p.water, zoom: p.zoom } : p; }
  zeit(s, t) { const z = this.z; return !z ? s : z.s < 0 ? Math.max(0, s - (t * 25) % 600) : z.s || 0; }
  datum(d) { const z = this.z; return !z ? d : [txt('NICHT HEUTE'), '00.00.0000', txt('SCHAU NICHT HIN')][z.w]; }
  // ---------- Klingeln ----------
  klingelt() { const g = this.g, q = g.dir?.near ? g.dir.near(12, 19) : null; if (!q) return false; const s = g.audio.at('ring', q.x, 1.3, q.z, { vol: .9, ref: 8, roll: .95, loop: true, max: 200, send: .8 }); this.r = { ...q, s, t: 9 + R() * 5 }; return true; }
  klingelAus() { this.r?.s?.stop(.05); this.r = null; }
  klingeln(dt) { const g = this.g, r = this.r, p = g.player, d = g.world.dist(p.x, p.z, r.x, r.z); if ((r.t -= dt) > 0 && d > 4.2) return; this.klingelAus(); if (d <= 4.2) { g.audio.at(g.audio.pick('whisper', 3), r.x, 1.5, r.z, { vol: 1, ref: 2.4, occ: false }); g.glitch = Math.max(g.glitch, .3); this.sag(txt('Hier ist kein Telefon.')); } }
  // ---------- Ausgang ----------
  platz() {
    const g = this.g, L = this.L, w = g.world, p = g.player, e = g.ents, fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), ok = (q) => { const x = q.x + q.nx * .5, z = q.z + q.nz * .5, dx = w.d(p.x, x), dz = w.d(p.z, z), d = Math.hypot(dx, dz); return d > 4.6 && d < (L.id === 1 ? 19 : 12) && (dx * fx + dz * fz) / d > .80 && -(dx * q.nx + dz * q.nz) / d > .3 && g.field.clear2D(p.x, p.z, dx, dz, .1) && !e.things.some((o) => o !== this.T?.a && Math.abs(w.d(o.x, q.x)) < 1 && Math.abs(w.d(o.z, q.z)) < 1); };
    if (L.freieWand) { const F = L.freieWand().filter(ok); return F[Math.floor(R() * F.length)]; } if (L.id !== 0 && L.id !== 1) return null;
    for (let n = 0; n < 90; n++) { const a = (R() - .5) * 1.1, d = 5 + R() * (L.id === 1 ? 14 : 7), x = p.x + (fx * Math.cos(a) - fz * Math.sin(a)) * d, z = p.z + (fz * Math.cos(a) + fx * Math.sin(a)) * d, [i, k] = w.cellAt(w.wrap(x), w.wrap(z)); if (L.id === 0 && w.res[w.id(i, k)]) continue; for (let s = 0; s < 4; s++) { if (w.edge(i, k, s) !== W.WALL) continue; const q = e.wall(i, k, s); if (ok(q)) return q; } } return null;
  }
  ausgang() {
    const q = this.platz(); if (!q) return false; const g = this.g, e = g.ents; if (!this.T) this.bau(); const T = this.T, c = Math.cos(q.ry), s = Math.sin(q.ry), put = (o, x, y, z) => { o.x = g.world.wrap(q.x + c * x + s * z); o.z = g.world.wrap(q.z - s * x + c * z); o.mesh.position.set(o.x, y, o.z); o.mesh.rotation.y = q.ry; o.show = true; }; put(T.a, 0, 0, -.045); put(T.b, -.445, 0, .02); put(T.c, 0, 2.34, .035); put(T.d, 0, 2.34, .062); T.l.x = q.x + s * .3; T.l.y = 2.25; T.l.z = q.z + c * .3; T.l.k = .75;
    this.tuer = { ...q, t: 11 + R() * 5, w: 0 }; g.flickerBurst(.5, q.x, q.z, 8, 1); g.audio.at('switch', q.x, 2.3, q.z, { vol: .7, ref: 4, send: 1 }); return true;
  }
  bau() { const e = this.g.ents, n = e.things.length, m = e.pls.length; this.L.sign(txt('AUSGANG'), 0, 2.34, 0, 0); const [c, d] = e.things.slice(n), l = e.pls[m]; const a = e.add(P.steelFrame(), e.M.v, 0, 0, 0, 0), b = e.add(P.steelDoor(), e.M.v, 0, 0, 0, 0); for (const o of [a, b, c, d]) o.show = false; l.k = 0; this.T = { a, b, c, d, l }; }
  steht(dt) { const g = this.g, w = g.world, p = g.player, q = this.tuer, dx = w.d(p.x, q.x), dz = w.d(p.z, q.z), d = Math.hypot(dx, dz), v = (-Math.sin(p.yaw) * dx - Math.cos(p.yaw) * dz) / (d || 1); q.t -= dt; q.w = v < .35 ? q.w + dt : 0; if (d > 3.1 && q.t > 0 && q.w < .35) return; const nah = d <= 3.4; this.tuerAus(); if (!nah) return; g.glitch = Math.max(g.glitch, .45); g.player.shake = Math.max(g.player.shake, .4); g.audio.play(g.audio.pick('glitch', 3), { vol: .35 }); g.audio.at(g.audio.pick('whisper', 3), q.x, 1.6, q.z, { vol: .9, ref: 2, occ: false }); this.sag(txt('Da war nie eine Tür.')); }
  tuerAus(still) { const q = this.tuer; if (!q) return; this.tuer = null; for (const k of 'abcd') this.T[k].show = false; this.T.l.k = 0; if (!still) this.g.flickerBurst(.7, q.x, q.z, 10, 1); }
  sag(t) { const g = this.g; g.hint(t + (g.player.water > 0 ? ' ' + (g.input.touch ? txt('Mandelwasser hilft.') : txt('Mandelwasser hilft (Q).')) : ''), 4); }
}
