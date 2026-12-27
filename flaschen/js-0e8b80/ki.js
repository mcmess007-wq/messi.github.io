// Der Roboter-Gegner. Er sieht nur, was du auch siehst, und das um seine Reaktionszeit verzögert.
import { B, DRUCK, KERLE, WAND } from './daten.js';
import { frei, move } from './sim.js';
const STUFE = [ // re: Reaktion in Bildern, bl: blockt, ag: Angriffslust, ko: Kombos, ab: Luftabwehr, su: Super klug einsetzen
  { re: 26, bl: .22, ag: .30, ko: .15, ab: .15, tech: .05 }, { re: 18, bl: .50, ag: .50, ko: .50, ab: .45, tech: .25 }, { re: 13, bl: .74, ag: .66, ko: .82, ab: .75, tech: .5 }, { re: 9, bl: .90, ag: .80, ko: .97, ab: .92, tech: .8 }];
export class Ki {
  constructor(i, stufe, seed = 1) { this.i = i; this.q = STUFE[stufe]; this.st = stufe; this.H = []; this.plan = []; this.halt = 0; this.dir = 0; this.w = 0; this.s = seed >>> 0 || 1; this.kom = 0; this.bl = null; }
  r() { this.s = Math.imul(this.s ^ (this.s >>> 15), 0x2c1b3c6d) + 0x9e3779b9 >>> 0; let t = this.s; t = Math.imul(t ^ (t >>> 13), 0x85ebca6b); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; }
  tasten(...F) { this.plan = F.slice(); } // [[Bits, Bilder], …]
  denk(s) {
    const k = s.A[this.i], g = s.A[1 - this.i], q = this.q; this.H.push({ x: g.x, y: g.y, vx: g.vx, vy: g.vy, st: g.st, mv: g.mv, f: g.f, cr: g.st === 'duck' || move(g)?.cr, pr: s.pr.filter((p) => p.i !== this.i && !p.tot).map((p) => ({ x: p.x, y: p.y, vx: p.vx, id: p.id })) }); if (this.H.length > q.re) this.H.shift(); const G = this.H[0];
    const vor = k.face > 0 ? B.R : B.L, zur = k.face > 0 ? B.L : B.R, D = Math.abs(g.x - k.x), K = KERLE[k.ch];
    if (s.ph === 'letzte' && s.win === this.i) return s.t > 95 && s.t % 10 < 2 ? [B.P, B.K, B.S][Math.floor(this.finw ??= this.r() * 3)] : 0; this.finw = undefined;
    if (s.ph !== 'kampf') { this.plan = []; return 0; }
    if (k.st === 'gegriffen') return this.te ?? (this.te = this.r() < q.tech ? B.T : 0); this.te = undefined;
    // Geplantes abspielen
    if (this.plan.length) { const p = this.plan[0]; if (--p[1] <= 0) this.plan.shift(); if (frei(k) || k.st === 'mv' || k.st === 'dash' || k.st === 'luft' || k.st === 'ab') return p[0]; this.plan = []; }
    // Kombo: der eigene Schlag sitzt, also weiter
    const m = move(k); if (k.st === 'mv') { if (k.hit && !this.kom && g.st !== 'block') { this.kom = 1; if (this.r() < q.ko) { if (k.m >= DRUCK && this.r() < .7 && m.c) return B.X; if (k.mv === 'P1' || k.mv === 'P2') { this.kom = 0; return s.n % 3 ? 0 : B.P; } if (m.c?.includes('sp')) { const z = this.r(); return z < .5 ? B.S | vor : z < .8 ? B.S | B.D : B.S; } } } return k.hit && (k.mv === 'P1' || k.mv === 'P2') && this.r() < q.ko ? (s.n % 3 ? 0 : B.P) : 0; } this.kom = 0;
    if (!frei(k) && k.st !== 'block') return k.st === 'luft' && D < 1.3 && k.vy < 0 && this.r() < .3 ? B.K : 0;
    // Verteidigen: ein Angriff kommt an. Pro Angriff wird einmal gewürfelt
    const gm = G.mv ? KERLE[g.ch].mv[G.mv] : null, droht = gm && G.f < gm.n1 && D < (gm.sup ? 9 : Math.max(1.9, gm.b?.[1] + .5 || 0)) && !gm.grab, pr = G.pr.find((p) => (k.x - p.x) * p.vx > 0 && Math.abs(k.x - p.x) < Math.abs(p.vx) * 22 + .8);
    if (droht || pr) { const id = pr ? 'p' + pr.id : G.mv + (s.n - G.f - (this.blN ?? 0) > 12 ? s.n : ''); if (!this.bl || this.bl.id !== id && s.n - this.bl.n > 14) this.bl = { id, n: s.n, ja: this.r() < q.bl, sp: this.r(), tief: this.r() < .5 + q.bl * .5 }; this.bl.n = s.n; if (this.bl.ja) { if (pr && !droht && this.bl.sp < .3 && Math.abs(k.x - pr.x) < 1.9 && frei(k)) { this.tasten([B.U | vor, 5]); return B.U | vor; } const lv = gm?.lv || (pr && KERLE[g.ch].mv.S0.proj?.lv), tief = lv === 'l' ? this.bl.tief : lv === 'h' ? !this.bl.tief : this.bl.sp > .5; return zur | (tief ? B.D : 0); } }
    if (k.st === 'block') return zur | (this.bl?.sp > .5 ? B.D : 0);
    // Luftabwehr
    if (G.y > .5 && D < 1.7 && g.st === 'luft' && G.vy < .05 && !this.aa) { this.aa = 1; if (this.r() < q.ab) { this.tasten([B.D, 1], [B.D | B.S, 2]); return B.D; } } if (g.y <= 0) this.aa = 0;
    // Bestrafen: seine Erholung läuft
    if (gm && G.f > gm.n1 && D < 1.7 && this.r() < q.ko * .5) { if (k.m >= DRUCK && this.r() < .5) return B.X; this.tasten([B.P, 2], [0, 3]); return B.P; }
    // Sonst: entscheiden, wohin
    if (--this.w > 0) return this.halt; const z = this.r(), a = q.ag; this.w = 8 + this.r() * (26 - this.st * 5) | 0; const wurfK = K.id === 'monsta';
    if (g.st === 'liegt' || g.st === 'auf') { this.halt = D < 1.3 ? zur : D > 2 ? vor : 0; return this.halt; }
    if (D > 3.2) { if (z < .30 * a + .1 && K.mv.S0.proj) { this.tasten([B.S, 2]); return this.halt = 0; } if (z < .62) { if (this.r() < .4 * a) { this.tasten([vor, 2], [0, 2], [vor, 2]); this.halt = 0; return 0; } this.halt = vor; return vor; } if (z < .72 && this.st > 0) { this.halt = 0; this.tasten([B.U | vor, 5]); return 0; } if (k.m >= DRUCK && z < .82 && this.st > 1) return B.X; this.halt = z < .92 ? vor : 0; return this.halt; }
    if (D > 1.55) { if (z < .32 * a) { this.tasten([vor | B.S, 2]); return this.halt = 0; } if (z < .5) { this.halt = vor; return vor; } if (z < .5 + .22 * a) { this.halt = 0; this.tasten([B.U | vor, 5], [vor, 16], [this.r() < .6 ? B.K : B.P, 2]); return 0; } if (z < .82) { this.halt = zur; return zur; } if (K.id === 'kapri' || K.id === 'spritz') this.tasten([B.S, 2]); this.halt = 0; return 0; }
    if (z < a) { const y = this.r(); this.halt = 0; this.w = 14 - this.st * 2; if (y < .34) this.tasten([B.P, 2], [0, 3]); else if (y < .48) this.tasten([B.D | B.K, 2], [B.D, 6]); else if (y < .60) this.tasten([B.K, 2]); else if (y < .68) this.tasten([vor, 1], [vor | B.K, 2]); else if (y < .80 + (wurfK ? .1 : 0)) this.tasten([B.T, 2]); else if (y < .9) this.tasten([B.D | B.P, 2], [B.D, 3], [B.D | B.K, 2]); else this.tasten([vor | B.S, 2]); return 0; }
    this.halt = this.r() < .6 ? zur : zur | B.D; if (Math.abs(k.x) > WAND - .8 && this.r() < .5) { this.tasten([B.U | vor, 5]); this.halt = 0; } return this.halt;
  }
}
