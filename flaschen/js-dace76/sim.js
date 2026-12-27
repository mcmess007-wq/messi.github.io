// Der Kampf als reine Rechnung: gleicher Anfang und gleiche Eingaben ergeben auf jedem Gerät dasselbe (Rollback-Netcode).
// Darum hier nur + - * / und Vergleiche, kein Math.sin, kein Math.random, keine Uhr.
import { B, HP, DRUCK, WAND, ZEIT, KERLE, FIN } from './daten.js';
const { abs, min, max, sign, floor } = Math;
const GRAV = .0095, SPR = .205, LAUF = .046, RUECK = .036;

const kerl = (ch, x, face) => ({ ch, x, y: 0, vx: 0, vy: 0, face, hp: HP, gr: HP, m: 0, st: 'steh', f: 0, mv: '', hit: 0, nh: 0, stun: 0, inv: 0, jug: 0, co: 0, cd: 0, arm: 0, lp: 0, lk: 0, bb: 0, bt: 0, dt: 0, dd: 0, dj: 0, kb: 0, w: 0, cr: 0, blk: 0, mb: 0, hs: [], tech: 0, dmg: 0, mc: 0, perf: 1, thr: 0 });
export function neu(a, b, o = {}) { return { n: 0, ph: 'intro', t: 0, zeit: ZEIT, rd: 1, stop: 0, slow: 0, A: [kerl(a, -1.7, 1), kerl(b, 1.7, -1)], pr: [], win: -1, fin: -1, fx: 0, ziel: o.ziel || 2, endlos: o.endlos ? 1 : 0, id: 1, sf: 0 }; }
export function kopie(s) { return { ...s, A: [{ ...s.A[0], hs: s.A[0].hs.slice() }, { ...s.A[1], hs: s.A[1].hs.slice() }], pr: s.pr.map((p) => ({ ...p })) }; }
export function summe(s) { let h = 7; const g = (v) => { h = (Math.imul(h, 31) + (v * 4096 | 0)) | 0; }; g(s.n); g(s.zeit); g(s.t); for (const k of s.A) { g(k.x); g(k.y); g(k.hp); g(k.m); g(k.f); g(k.stun); g(k.st.length); } g(s.pr.length); return h; }

const boden = (k) => k.y <= 0;
export const frei = (k) => k.st === 'steh' || k.st === 'geh' || k.st === 'duck';
export const move = (k) => (k.mv ? KERLE[k.ch].mv[k.mv] : null);
const setz = (k, st) => { k.st = st; k.f = 0; k.mv = ''; };
const start = (k, n, ev, i) => { k.st = 'mv'; k.mv = n; k.f = 0; k.hit = 0; k.nh = 0; k.bb = 0; k.bt = 0; const m = move(k); k.arm = m.arm || 0; if (!m.air) { k.vx = 0; } ev.push({ t: 'mv', i, n }); };

function koerper(k) { const K = KERLE[k.ch], d = k.st === 'duck' || k.cr || k.st === 'mv' && move(k).duck; return [k.x - K.w, k.x + K.w, k.y + (k.y > 0 ? .25 : 0), k.y + (d ? K.h * .62 : K.h)]; }
const feld = (k, b) => (k.face > 0 ? [k.x + b[0], k.x + b[1], k.y + b[2], k.y + b[3]] : [k.x - b[1], k.x - b[0], k.y + b[2], k.y + b[3]]);
const trifft = (a, b) => a[0] < b[1] && a[1] > b[0] && a[2] < b[3] && a[3] > b[2];

// Viertelkreis nach vorn oder Drachenschlag in den letzten 18 Bildern
function geste(k, vor) {
  const h = k.hs, n = h.length, R = (v) => { const f = vor > 0 ? v & B.R : v & B.L, b = vor > 0 ? v & B.L : v & B.R; return (v & B.D ? 1 : 0) | (f ? 2 : 0) | (b ? 4 : 0); };
  let z = 0, y = 0; const Q = [1, 3, 2], D = [2, 1, 3]; for (let i = max(0, n - 18); i < n; i++) { const d = R(h[i]); if (z < 3 && d === Q[z]) z++; if (y < 3 && d === D[y]) y++; }
  return y === 3 ? 'S2' : z === 3 ? 'S0' : '';
}
function waehle(k, i, ein, neuT) { // welcher Angriff passt zur gemerkten Taste
  const t = k.bb, vor = k.face > 0 ? ein & B.R : ein & B.L, zur = k.face > 0 ? ein & B.L : ein & B.R, ab = ein & B.D;
  if (!boden(k)) return t & B.P ? 'jP' : t & B.K ? 'jK' : t & B.S ? 'jK' : '';
  if (t & B.X && k.m >= DRUCK) return 'X';
  if (t & B.T || (t & B.P && t & B.K)) return 'T';
  if (t & B.S) return ab ? 'S2' : vor || zur ? 'S1' : 'S0';
  if (t & B.P) { const g = geste(k, k.face); if (g) return g; return ab ? 'cP' : 'P1'; }
  if (t & B.K) return ab ? 'cK' : vor ? 'K2' : 'K1';
  return '';
}

function schaden(s, i, d, art, ev, chip) {
  const a = s.A[i], v = s.A[1 - i], K = KERLE[a.ch]; let x = d * K.dm * HP / KERLE[v.ch].hp; if (!chip) x *= max(.32, 1 - .09 * max(0, v.co - 1)); x = floor(x); if (s.endlos) { v.hp = max(1, v.hp - x); } else v.hp = max(chip && s.ph === 'kampf' ? 1 : 0, v.hp - x); v.cd += x; a.dmg += x; if (!chip) v.perf = 0; a.mc = max(a.mc, v.co); return x;
}
const mehr = (k, x) => { k.m = min(DRUCK, k.m + x); };

function blockt(v, ein, lv, x) { // hält er von x weg?
  if (!boden(v) || !(frei(v) || v.st === 'block')) return false; const weg = x > v.x ? ein & B.L : ein & B.R; if (!weg) return false; const ab = ein & B.D; if (lv === 'l' && !ab) return false; if (lv === 'h' && ab) return false; return true;
}
// m: Treffdaten, i: wer trifft, px: woher
function treffer(s, i, m, ein, ev, px, o = {}) {
  const a = s.A[i], v = s.A[1 - i], dir = px < v.x ? 1 : px > v.x ? -1 : a.face; const hx = o.hx ?? v.x - dir * .3, hy = o.hy ?? v.y + 1.05;
  if (blockt(v, ein, m.lv, px)) { v.cr = ein & B.D ? 1 : 0; v.st = 'block'; v.f = 0; v.mv = ''; v.stun = m.bs; v.vx = dir * m.kb * .9; v.kb = 1; if (m.chip || o.chip) schaden(s, i, m.d * (m.chip || .15), 0, ev, 1); mehr(a, m.sup ? 0 : m.d * .045); mehr(v, m.d * .05); if (!o.proj && abs(v.x) > WAND - .2) a.vx = -dir * m.kb * .9; s.stop = m.sup ? 1 : 5; ev.push({ t: 'block', i, x: hx, y: hy, d: m.d, sup: m.sup ? 1 : 0 }); return 'block'; }
  if (v.arm > 0 && !m.sup && v.st === 'mv') { v.arm--; const d = schaden(s, i, m.d * .5, 0, ev); v.hp = max(1, v.hp); s.stop = 7; ev.push({ t: 'panzer', i, x: hx, y: hy, d }); return 'arm'; }
  const gegen = v.st === 'mv' && v.f <= move(v).n1 && !m.sup; v.co = v.st === 'treff' || v.st === 'flug' ? v.co + 1 : 1; if (v.co === 1) v.cd = 0; const d = schaden(s, i, m.d * (gegen ? 1.2 : 1), 0, ev); mehr(a, m.sup ? 0 : m.d * .085); mehr(v, m.d * .07);
  const luft = !boden(v) || v.st === 'flug', tot = v.hp <= 0; v.mv = ''; v.arm = 0; v.kb = 1; v.cr = v.st === 'duck' || v.cr ? 1 : 0; v.face = -dir;
  if (m.la || m.kd || luft || tot) { v.st = 'flug'; v.cr = 0; v.jug += luft ? 1 : 0; v.vy = m.la || (tot ? .15 : m.kd && !luft ? (m.lv === 'l' ? .085 : .125) : .11); v.vx = dir * max(.03, m.kb * (m.la ? .55 : .75)); v.y = max(v.y, .01); v.stun = 0; }
  else { v.st = 'treff'; v.stun = m.hs + (gegen ? 5 : 0) - min(6, floor(v.co / 2)); v.vx = dir * m.kb; } v.f = 0;
  if (!o.proj && !m.sup && abs(v.x) > WAND - .25 && boden(a)) a.vx = -dir * m.kb * 1.1;
  s.stop = m.sup ? 2 : m.d > 80 ? 11 : m.d > 50 ? 8 : 6; ev.push({ t: 'treff', i, x: hx, y: hy, d, r: m.d, dir, co: v.co, cd: v.cd, gegen, tot, n: o.n || a.mv, sup: m.sup ? 1 : 0, kd: v.st === 'flug' ? 1 : 0 }); return 'treff';
}

function rolleEin(s, k, i, ein, ev) { // Eingaben merken: Tasten 7 Bilder lang, Richtungen für Gesten
  const vor = k.hs.length ? k.hs[k.hs.length - 1] : 0, neuT = ein & ~vor; k.hs.push(ein); if (k.hs.length > 22) k.hs.shift(); const T = neuT & (B.P | B.K | B.S | B.T | B.X); if (T) { k.bb = k.bt > 5 ? k.bb | T : T; k.bt = 10; } else if (k.bt > 0 && --k.bt === 0) k.bb = 0;
  if (neuT & (B.L | B.R)) { const d = neuT & B.R ? 1 : -1; if (k.dd === d && k.dt > 0) { k.dt = 0; k.dash = d; } else { k.dd = d; k.dt = 13; k.dash = 0; } } else { k.dash = 0; if (k.dt > 0) k.dt--; } if (neuT & B.U) k.up = 7; else if (k.up > 0) k.up--; return neuT;
}

function bewege(s, i, ein, ev) {
  const k = s.A[i], g = s.A[1 - i], K = KERLE[k.ch], v = K.v, m = move(k); k.f++; if (k.inv > 0) k.inv--;
  if (k.st === 'steh' || k.st === 'geh' || k.st === 'duck') {
    k.co = 0; k.jug = 0; k.face = g.x === k.x ? k.face : sign(g.x - k.x); k.cr = 0; if (k.bb) { const n = waehle(k, i, ein); if (n) { if (n === 'X') { k.m = 0; s.sf = 38; ev.push({ t: 'super', i }); } start(k, n, ev, i); return; } }
    const l = ein & B.L, r = ein & B.R; if (k.dash) { const d = k.dash; k.dash = 0; setz(k, d === k.face ? 'dash' : 'rueck'); k.vx = d * (d === k.face ? .15 : .135) * (.5 + v * .5); if (d !== k.face) k.inv = 6; ev.push({ t: 'dash', i, d }); return; }
    if (ein & B.D) { if (k.st !== 'duck') setz(k, 'duck'); k.vx = 0; return; } if (ein & B.U && (k.up > 0 || k.f > 12 || k.st === 'geh')) { setz(k, 'ab'); k.vx = 0; k.dj = K.dj || 0; k.lp = l && !r ? -1 : r && !l ? 1 : 0; return; }
    if (l !== 0 !== (r !== 0)) { const d = r ? 1 : -1; if (k.st !== 'geh') setz(k, 'geh'); k.vx = d * (d === k.face ? LAUF : RUECK) * v; } else { if (k.st !== 'steh') setz(k, 'steh'); k.vx = 0; } return;
  }
  if (k.st === 'ab') { if (k.f >= 4) { const d = k.lp; setz(k, 'luft'); k.vy = SPR; k.vx = d * .068 * v; k.y = .01; ev.push({ t: 'sprung', i }); } return; }
  if (k.st === 'dash' || k.st === 'rueck') { k.vx *= .90; if (k.st === 'dash' && k.f > 5 && k.bb) { const n = waehle(k, i, ein); if (n) { if (n === 'X') { k.m = 0; s.sf = 38; ev.push({ t: 'super', i }); } const q = k.vx; start(k, n, ev, i); k.vx = q * .5; return; } } if (k.f > (k.st === 'dash' ? 16 : 20)) setz(k, 'steh'); return; }
  if (k.st === 'luft') { if (k.dj && k.up === 7) { k.dj = 0; k.up = 0; k.vy = SPR * .9; k.vx = (ein & B.R ? 1 : ein & B.L ? -1 : 0) * .075 * v; ev.push({ t: 'sprung', i, zwei: 1 }); } if (k.bb) { const n = waehle(k, i, ein); if (n) { k.face = g.x === k.x ? k.face : sign(g.x - k.x); const vx = k.vx; start(k, n, ev, i); k.vx = vx; } } return; }
  if (k.st === 'mv') {
    const f = k.f; if (m.mx && f > m.s - 4 && f <= m.s + 3) k.vx = k.face * m.mx * 2; else if (m.mv && f >= m.mv[0] && f <= m.mv[1]) k.vx = k.face * m.mv[2]; else if (!m.air && boden(k)) k.vx *= .72;
    if (m.up && f === m.s + 1) { k.vy = m.up; k.y = .01; k.vx = k.face * (m.mx || 0) * 1.6; } if (m.hop && f === m.mv[0]) { k.vy = m.hop; k.y = .01; }
    if (m.proj && f === m.s) { const p = m.proj; s.pr = s.pr.filter((q) => q.i !== i || q.tot); s.pr.push({ i, x: k.x + k.face * p.x, y: p.y, vx: k.face * p.vx, vy: p.vy || 0, t: p.t, f: 0, hit: p.hit || 1, cd: 0, ch: k.ch, id: s.id++, tot: 0 }); ev.push({ t: 'schuss', i }); }
    if (m.s === f && m.a) ev.push({ t: 'schlag', i, n: k.mv }); if (m.sup && f === m.s) ev.push({ t: 'strahl', i });
    // Abbrechen in den nächsten Angriff, wenn der erste saß
    if (k.hit && m.c && k.bb && f <= m.n1 + 9 && f >= m.s) { let n = waehle(k, i, ein); if (n === 'P1' || n === 'cP') n = m.c.includes('P2') ? 'P2' : m.c.includes('P3') ? 'P3' : ''; else if (n === 'K2') n = 'K1'; if (n && (m.c.includes(n) || (m.c.includes('sp') && (n[0] === 'S' || n === 'X')))) { if (n === 'X') { k.m = 0; s.sf = 38; ev.push({ t: 'super', i }); } start(k, n, ev, i); return; } }
    if (m.air) { if (boden(k) && f > 1) { setz(k, 'land'); return; } if (f >= m.n2 && !boden(k)) { setz(k, 'luft'); k.f = 9; k.dj = 0; } return; }
    if (f >= m.n2 && boden(k)) setz(k, m.cr && ein & B.D ? 'duck' : 'steh'); return;
  }
  if (k.st === 'land') { k.vx = 0; if (k.f > 4) setz(k, 'steh'); return; }
  if (k.st === 'treff' || k.st === 'block') { k.vx *= .86; if (--k.stun <= 0) { k.cr = 0; setz(k, ein & B.D ? 'duck' : 'steh'); } return; }
  if (k.st === 'liegt') { k.vx *= .85; if (k.hp <= 0) return; if (k.f > 26 || (k.f > 14 && ein & (B.U | B.P | B.K))) { setz(k, 'auf'); k.inv = 26; k.bb = 0; } return; }
  if (k.st === 'auf') { k.vx = 0; if (k.f > 20) { k.jug = 0; k.co = 0; setz(k, 'steh'); } return; }
  if (k.st === 'greift') { // hat ihn in der Hand
    k.vx = 0; const o = KERLE[k.ch].mv[k.lp ? 'S1' : 'T'], w = k.lp ? 40 : 26; if (k.f < 9 && !k.lp && g.bb & B.T) { setz(k, 'treff'); setz(g, 'treff'); k.stun = g.stun = 14; k.vx = -k.face * .11; g.vx = k.face * .11; g.y = 0; k.kb = g.kb = 1; ev.push({ t: 'befreit', i, x: (k.x + g.x) / 2, y: 1.1 }); return; }
    g.x = k.x + k.face * .62; g.y = k.lp ? min(1.1, k.f * .04) : min(.5, k.f * .03); if (k.f === w) { g.co = 1; g.cd = 0; const zur = k.face > 0 ? ein & B.L : ein & B.R, d = zur ? -k.face : k.face; const x = schaden(s, i, o.d, 0, ev); setz(g, 'flug'); g.vx = d * .085; g.vy = .12; g.jug = 9; g.face = -d; k.face = d; if (d !== sign(g.x - k.x)) g.x = max(-WAND, min(WAND, k.x + d * .5)); s.stop = 10; mehr(k, 12); mehr(g, 9); ev.push({ t: 'wurf', i, x: g.x, y: g.y + .9, d: x, r: o.d, dir: d, tot: g.hp <= 0, co: 1, cd: x }); }
    if (k.f > w + 20) setz(k, 'steh'); return;
  }
}

function schwung(s, i, ev) { // Luft, Boden, Wände
  const k = s.A[i]; if (k.st === 'gegriffen') return; k.x += k.vx; if (k.y > 0 || k.vy > 0) { const m = move(k); k.y += k.vy; k.vy -= GRAV * (k.st === 'flug' ? .92 : 1); if (k.y <= 0) { k.y = 0; k.vy = 0; if (k.st === 'flug') { if (k.f > 6) { setz(k, 'liegt'); k.vx *= .5; ev.push({ t: 'aufprall', i, x: k.x }); } else k.y = .001; } else if (k.st === 'luft') { setz(k, 'land'); ev.push({ t: 'landung', i }); } else if (k.st === 'mv' && m.air) { setz(k, 'land'); ev.push({ t: 'landung', i }); } else if (k.st === 'mv') ev.push({ t: 'landung', i }); } }
  if (k.x < -WAND) { if (k.st === 'flug' && k.vx < -.06) ev.push({ t: 'wand', i, x: -WAND, y: k.y + .9 }); k.x = -WAND; if (k.st === 'flug') k.vx = -k.vx * .35; } if (k.x > WAND) { if (k.st === 'flug' && k.vx > .06) ev.push({ t: 'wand', i, x: WAND, y: k.y + .9 }); k.x = WAND; if (k.st === 'flug') k.vx = -k.vx * .35; }
}

function runde(s) { const [a, b] = s.A, n = (o, x, f) => { const q = kerl(o.ch, x, f); q.w = o.w; q.m = o.m; q.dmg = o.dmg; q.mc = o.mc; q.thr = o.thr; q.pf = o.pf || 0; return q; }; s.A = [n(a, -1.7, 1), n(b, 1.7, -1)]; s.pr = []; s.zeit = ZEIT; s.ph = 'intro'; s.t = 0; s.stop = 0; s.slow = 0; s.win = -1; s.sf = 0; }

// Ein Bild weiter. e = [Eingabe links, Eingabe rechts]. Was passiert ist, landet in ev
export function schritt(s, e, ev) {
  s.n++; const [a, b] = s.A;
  if (s.ph === 'intro') { s.t++; const L = s.rd === 1 ? 210 : 130; if (s.t === 1) ev.push({ t: 'intro', rd: s.rd }); if (s.t === L - 100) ev.push({ t: 'runde', rd: s.rd, letzte: a.w === s.ziel - 1 && b.w === s.ziel - 1 }); if (s.t >= L) { s.ph = 'kampf'; s.t = 0; ev.push({ t: 'los' }); } for (const i of [0, 1]) rolleEin(s, s.A[i], i, e[i], ev); a.bb = b.bb = 0; return s; }
  if (s.ph === 'fin') { s.t++; if (s.t >= FIN[s.fin]) { s.ph = 'ende'; s.t = 0; ev.push({ t: 'ende', i: s.win }); } return s; }
  if (s.ph === 'ende') { s.t++; return s; }
  for (const i of [0, 1]) rolleEin(s, s.A[i], i, e[i], ev);
  if (s.sf > 0) { s.sf--; return s; } if (s.stop > 0) { s.stop--; return s; } if (s.ph === 'ko') { s.t++; if (s.t < 54 && s.t % 3) return s; }
  if (s.ph === 'letzte') { // Finisher wählen: Sieger drückt Schlag, Tritt oder Spezial
    s.t++; const w = s.A[s.win], v = s.A[1 - s.win], ein = e[s.win]; const T = w.bb; if (v.st !== 'wackel') setz(v, 'wackel'); v.f++; v.vx = 0; v.y = 0; const n = s.t > 30 ? T & B.P ? 0 : T & B.K ? 1 : T & (B.S | B.X) ? 2 : -1 : -1;
    if (n >= 0) { s.ph = 'fin'; s.fin = n; s.t = 0; const m = max(-3.2, min(3.2, (w.x + v.x) / 2)), d = v.x >= w.x ? 1 : -1; w.x = m - d * .9; v.x = m + d * .9; w.face = d; v.face = -d; w.y = v.y = 0; setz(w, 'steh'); setz(v, 'wackel'); s.pr = []; ev.push({ t: 'finisher', i: s.win, n }); return s; }
    w.bb = 0; if (s.t > 420) { s.ph = 'ende'; s.t = 0; setz(v, 'liegt'); setz(w, 'sieg'); ev.push({ t: 'umgefallen', i: 1 - s.win }); ev.push({ t: 'ende', i: s.win }); return s; } if (frei(w)) { w.f++; const l = ein & B.L, r = ein & B.R; w.vx = l && !r ? -LAUF : r && !l ? LAUF : 0; const st = w.vx ? 'geh' : 'steh'; if (w.st !== st) setz(w, st); w.x = max(-WAND, min(WAND, w.x + w.vx)); const D = v.x - w.x; if (abs(D) < .8) { w.x = v.x - (D >= 0 ? .8 : -.8); if (abs(w.x) > WAND) { w.x = sign(w.x) * WAND; v.x = w.x - sign(w.x) * .8; } } w.face = v.x >= w.x ? 1 : -1; } else { bewege(s, s.win, 0, ev); schwung(s, s.win, ev); } return s;
  }
  const kampf = s.ph === 'kampf'; if (kampf && !s.endlos && s.zeit > 0) s.zeit--; const E = kampf ? e : [0, 0]; if (!kampf) a.bb = b.bb = 0;
  for (const i of [0, 1]) bewege(s, i, E[i], ev); for (const i of [0, 1]) schwung(s, i, ev);
  // Körper schieben sich weg, wenn beide auf etwa gleicher Höhe sind
  { const Ka = KERLE[a.ch], Kb = KERLE[b.ch], w = Ka.w + Kb.w - .04, D = b.x - a.x, st = (k) => k.st === 'gegriffen' || k.st === 'greift' || k.st === 'liegt' || k.st === 'flug'; if (abs(D) < w && abs(a.y - b.y) < 1.35 && !st(a) && !st(b)) { const p = (w - abs(D)) / 2, d = D === 0 ? (a.face > 0 ? 1 : -1) : sign(D); a.x -= d * p; b.x += d * p; if (a.x < -WAND) { b.x += -WAND - a.x; a.x = -WAND; } if (a.x > WAND) { b.x -= a.x - WAND; a.x = WAND; } if (b.x < -WAND) { a.x += -WAND - b.x; b.x = -WAND; } if (b.x > WAND) { a.x -= b.x - WAND; b.x = WAND; } } }
  { const D = b.x - a.x; if (abs(D) > 8.2) { const z = (abs(D) - 8.2) / 2 * sign(D); a.x += z; b.x -= z; } for (const k of s.A) k.x = max(-WAND, min(WAND, k.x)); } // nie aus dem Bild laufen
  for (const i of [0, 1]) if (s.A[i].st === 'greift') { const k = s.A[i]; s.A[1 - i].x = max(-WAND, min(WAND, k.x + k.face * .62)); }
  // Treffer: erst beide prüfen, dann anwenden, damit gleichzeitige Schläge beide zählen
  const L = []; for (const i of [0, 1]) { const k = s.A[i], g = s.A[1 - i], m = move(k); if (k.st !== 'mv' || !m.a) continue; const f = k.f - m.s; if (f < 0 || f >= m.a) continue; if (m.mul ? f % m.mul !== 0 && !(m.fin && f === m.a - 1) : k.hit) continue; if (g.inv > 0 || g.st === 'liegt' || g.st === 'auf' || g.st === 'gegriffen' || g.st === 'greift' || (g.st === 'flug' && (g.jug >= (m.sup ? 99 : 3) || m.grab))) continue; const gi = move(g); if (gi && gi.inv && g.f >= gi.inv[0] && g.f <= gi.inv[1]) continue; let H = feld(k, m.b); if (trifft(H, koerper(g))) L.push([i, m, f]); }
  for (const [i, m, f] of L) { const k = s.A[i], g = s.A[1 - i];
    if (m.grab) { if (!boden(g) || g.st === 'treff' || g.st === 'block' || g.st === 'ab' || k.st !== 'mv') continue; if (L.length > 1 && s.A[1 - i].mv === 'T' && k.mv === 'T') { setz(k, 'treff'); setz(g, 'treff'); k.stun = g.stun = 14; k.vx = -k.face * .1; g.vx = k.face * .1; ev.push({ t: 'befreit', i, x: (k.x + g.x) / 2, y: 1.1 }); break; } const gr = k.mv === 'S1' ? 1 : 0; setz(k, 'greift'); k.lp = gr; k.thr++; g.arm = 0; setz(g, 'gegriffen'); g.bb = 0; g.bt = 0; g.vx = g.vy = 0; g.face = -k.face; ev.push({ t: 'griff', i }); continue; }
    if (k.st !== 'mv' && L.length < 2) continue; const q = m.fin && f === m.a - 1 ? { ...m, ...m.fin } : m; const H = feld(k, m.b); k.hit = 1; k.nh++; const hx = m.sup || m.strahl || m.halm ? g.x - k.face * .25 : max(min(k.x, g.x), min(max(k.x, g.x), (max(H[0], g.x - .35) + min(H[1], g.x + .35)) / 2)); treffer(s, i, q, E[1 - i], ev, k.x, { hx, hy: max(g.y + .35, min(g.y + 1.5, (H[2] + H[3]) / 2)), n: m.n });
  }
  // Geschosse
  for (const p of s.pr) { if (p.tot) { p.tot++; continue; } const q = KERLE[p.ch].mv.S0.proj; p.f++; if (p.cd > 0) p.cd--; p.x += p.vx; if (q.g) { p.vy -= q.g; p.y += p.vy; if (p.y < q.h) { p.y = q.h; p.vy = q.bo; ev.push({ t: 'huepf', x: p.x, y: p.y, ch: p.ch }); } } if (p.f > p.t || abs(p.x) > WAND + 1.4) { p.tot = 1; ev.push({ t: 'weg', x: p.x, y: p.y, ch: p.ch }); continue; }
    const g = s.A[1 - p.i], gm = move(g); if (p.cd > 0 || g.inv > 0 || g.st === 'liegt' || g.st === 'auf' || g.st === 'gegriffen' || (g.st === 'flug' && g.jug >= 3) || (gm && gm.inv && g.f <= gm.inv[1])) continue; if (trifft([p.x - q.w, p.x + q.w, p.y - q.h, p.y + q.h], koerper(g))) { treffer(s, p.i, { ...q, chip: .15 }, E[1 - p.i], ev, p.x - p.vx * 6, { hx: p.x, hy: p.y, proj: 1, n: 'S0' }); if (--p.hit <= 0) p.tot = 1; else { p.cd = 14; p.vx *= .8; } } }
  for (const p of s.pr) for (const r of s.pr) if (!p.tot && !r.tot && p.i < r.i && abs(p.x - r.x) < .5 && abs(p.y - r.y) < .7) { p.hit--; r.hit--; if (p.hit <= 0) p.tot = 1; else p.cd = 8; if (r.hit <= 0) r.tot = 1; else r.cd = 8; ev.push({ t: 'weg', x: (p.x + r.x) / 2, y: p.y, ch: p.ch }, { t: 'weg', x: (p.x + r.x) / 2, y: r.y, ch: r.ch }); }
  // Wird der Werfer mitten im Griff getroffen, kommt der andere frei
  for (const i of [0, 1]) { const k = s.A[i]; if (k.st === 'gegriffen' && s.A[1 - i].st !== 'greift') { setz(k, k.y > 0 ? 'luft' : 'steh'); k.vx = k.vy = 0; k.bb = 0; } }
  // Strahl schluckt Geschosse
  for (const i of [0, 1]) { const k = s.A[i], m = move(k); if (m && m.sup && k.f > m.s && k.f < m.n1) for (const p of s.pr) if (p.i !== i && !p.tot && (p.x - k.x) * k.face > 0) { p.tot = 1; ev.push({ t: 'weg', x: p.x, y: p.y, ch: p.ch }); } }
  s.pr = s.pr.filter((p) => p.tot < 2);
  for (const k of s.A) { if (k.st !== 'treff' && k.st !== 'flug') { if (k.gr > k.hp) k.gr = max(k.hp, k.gr - 7); } if (s.endlos) { if (frei(k) && k.f > 50) k.hp = min(HP, k.hp + 20); k.m = min(DRUCK, k.m + .4); } }
  if (kampf) { const ka = a.hp <= 0, kb = b.hp <= 0; if (ka || kb) { s.ph = 'ko'; s.t = 0; s.win = ka && kb ? -1 : ka ? 1 : 0; ev.push({ t: 'ko', i: s.win, perf: s.win >= 0 && s.A[s.win].perf }); } else if (!s.endlos && s.zeit <= 0) { s.ph = 'ko'; s.t = 60; s.win = a.hp === b.hp ? -1 : a.hp > b.hp ? 0 : 1; ev.push({ t: 'zeit', i: s.win }); } if (s.ph === 'ko' && s.win >= 0) { s.A[s.win].w++; if (s.A[s.win].perf) s.A[s.win].pf = (s.A[s.win].pf || 0) + 1; } }
  if (s.ph === 'ko' && s.t >= 170) { const letzt = s.win >= 0 && s.A[s.win].w >= s.ziel; if (letzt) { const v = s.A[1 - s.win], w = s.A[s.win]; if (v.hp <= 0) { s.ph = 'letzte'; s.t = 0; setz(v, 'wackel'); setz(w, 'steh'); w.bb = 0; w.y = v.y = 0; ev.push({ t: 'letzte', i: s.win }); } else { s.ph = 'ende'; s.t = 0; ev.push({ t: 'ende', i: s.win }); } } else { if (s.win < 0) { /* unentschieden: Runde noch einmal */ } s.rd++; runde(s); } }
  else if (s.ph === 'ko' && s.t > 70 && s.win >= 0 && frei(s.A[s.win])) setz(s.A[s.win], 'sieg');
  return s;
}
