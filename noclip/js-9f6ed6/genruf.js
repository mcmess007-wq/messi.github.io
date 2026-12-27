// Generator für Ebene !: ein einziger langer Krankenhausflur in Schlangenlinien. Schleuse, sieben Geraden mit Hindernissen, letzter Raum.
import { World, W, rng } from './world.js';
const DV = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export function genRuf(seed) {
  const r = rng(seed ^ 0x6b8b4567), w = new World({ N: 84, C: 1.2, H: 2.7, T: .24, OH: 2.24 }), N = w.N, C = w.C; w.seed = seed; w.feat = {}; w.zones = [];
  // gezeichnet wird in einem festen Plan, danach gespiegelt, gedreht und verschoben (wie im Rohrtunnel)
  const fx = r.chance(.5), fz = r.chance(.5), sw = r.chance(.5), sx = 6 * r.int(0, 13), sz = 6 * r.int(0, 13);
  const raw = (i, k) => { let a = fx ? 1 - i : i, b = fz ? 1 - k : k; if (sw) [a, b] = [b, a]; return [a + sx, b + sz]; }, T = (i, k) => { const p = raw(i, k); return [w.w(p[0]), w.w(p[1])]; };
  const TD = (d) => { let [x, z] = DV[d]; if (fx) x = -x; if (fz) z = -z; if (sw) [x, z] = [z, x]; return DV.findIndex((v) => v[0] === x && v[1] === z); };
  const pos = (x, z) => { let a = fx ? 2 - x : x, b = fz ? 2 - z : z; if (sw) [a, b] = [b, a]; return [w.wrap((a + sx) * C), w.wrap((b + sz) * C)]; };
  const TR = (i, k, a, b) => { const p = raw(i, k), q = raw(i + a - 1, k + b - 1), [x, z] = pos(i + a / 2, k + b / 2); return { i: w.w(Math.min(p[0], q[0])), k: w.w(Math.min(p[1], q[1])), a: sw ? b : a, b: sw ? a : b, x, z }; };
  const own = new Uint8Array(N * N), carve = (i, k, a, b, o) => { for (let v = 0; v < b; v++) for (let u = 0; u < a; u++) { const p = T(i + u, k + v); own[p[1] * N + p[0]] = o; } };
  // Geraden: Richtung im Plan und Länge in Zellen, von Eckfeld zu Eckfeld
  const j = (a, n = 2) => a + r.int(-n, n), LEN = [j(46), j(12, 1), j(40), j(14, 1), j(46), j(12, 1), j(26)], DIR = [0, 2, 1, 2, 0, 2, 1], legs = []; let a = 0, b = 0;
  LEN.forEach((l, n) => { const d = DIR[n], v = DV[d]; legs.push({ a, b, d, len: l }); const x = a + v[0] * l, z = b + v[1] * l; carve(Math.min(a, x), Math.min(b, z), Math.abs(x - a) + 2, Math.abs(z - b) + 2, 9); a = x; b = z; });
  // Punkt auf einer Geraden: q Zellen ab ihrem Eckfeld, v quer (-1 .. 1)
  const auf = (L, q, v = 0) => { const D = DV[L.d]; return D[0] ? pos(D[0] > 0 ? L.a + q : L.a + 2 - q, L.b + 1 + v) : pos(L.a + 1 + v, D[1] > 0 ? L.b + q : L.b + 2 - q); };
  // Zelle hinter der Grenze q, Spur s (0 oder 1), und die Kante davor
  const kante = (L, q, s, t) => { const D = DV[L.d], i = D[0] ? (D[0] > 0 ? L.a + q - 1 : L.a + 2 - q) : L.a + s, k = D[0] ? L.b + s : (D[1] > 0 ? L.b + q - 1 : L.b + 2 - q), p = T(i, k); w.setEdge(p[0], p[1], TD(L.d), t); };
  // Schleuse am Anfang, Wartehalle in der dritten Geraden, letzter Raum am Ende
  carve(0, 0, 5, 2, 22); w.feat.schleuse = { ...TR(0, 0, 5, 2), d: TD(0) };
  { const L = legs[2], q = 15; carve(L.a + 2 - q - 8, L.b - 2, 8, 6, 9); w.feat.halle = { ...TR(L.a + 2 - q - 8, L.b - 2, 8, 6), d: TD(L.d), q }; }
  const dl = DIR[6], loc = (u, v, c, e) => (dl === 1 ? [a + 2 - u - c, b + v, c, e] : [a + u, b + v, c, e]); carve(...loc(2, 0, 2, 2), 9); carve(...loc(4, -3, 8, 8), 21); const R = w.feat.room = TR(...loc(4, -3, 8, 8)); R.d = TD(dl);
  for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) { const o = own[k * N + i]; if (own[k * N + w.w(i + 1)] !== o) w.setV(i + 1, k); if (own[w.w(k + 1) * N + i] !== o) w.setH(i, k + 1); w.res[k * N + i] = o === 0 ? 2 : 1; }
  // Hindernisse: [Gerade, Zelle, Art]
  const dev = [], P = []; const v0 = r.int(0, 1), vy = v0 - .5; kante(legs[0], 5, v0, W.DOOR); { const m = auf(legs[0], 5, vy); w.feat.schleuse.tuer = { x: m[0], z: m[1], d: TD(0) }; r.int(0, 1); const m0 = pos(0, .5 + v0); /* hintere Tür in derselben Spur: Da kommen sie heraus */ w.feat.schleuse.ein = { x: m0[0], z: m0[1], d: TD(0) }; }
  const plan = [[], [], [], [], [], [], []]; // type = was man tun muss: bett (drüber), balken (drunter), enge (dran vorbei), tuer, tor. art = wie es aussieht. Feste Plätze, die Reihenfolge würfelt der Seed, nie dreimal dasselbe
  const ART = { bett: ['bett', 'roll', 'stuhl', 'schrank'], balken: ['kanal', 'rohre', 'lampe'], enge: ['wagen', 'automat'] }, topf = {}, zieh = (t) => { if (!topf[t]?.length) topf[t] = r.shuffle(ART[t].slice()); return topf[t].pop(); }; let l1 = '', l2 = '';
  const wahl = () => { const K = r.shuffle(['bett', 'bett', 'balken', 'balken', 'enge']).filter((t) => (t !== l1 || t !== l2) && !(t === 'enge' && l1 === 'enge')); return K[0]; };
  for (const [l, q, fest, fa] of [[0, 12, 'bett', 'bett'], [0, 18, 'balken', 'kanal'], [0, 24, 'enge'], [0, 30], [0, 36], [0, 42], [1, 6], [2, 5], [2, 11], [2, 27], [2, 33], [3, 8, 'tor'], [4, 6], [4, 12], [4, 19, 'tuer'], [4, 26], [4, 32], [4, 38], [5, 6], [6, 7, 'tor'], [6, 14], [6, 20]]) { const L = legs[l]; if (!fest && q > L.len - 3) continue; const type = fest || wahl(), art = fa || (ART[type] ? zieh(type) : type); l2 = l1; l1 = type; const q1 = Math.min(L.len - 3, q), [x, z] = auf(L, q1), D = { type, art, x, z, d: TD(L.d), leg: l, q: q1, s: r.chance(.5) ? 1 : -1 };
    if (type === 'enge') { const m = auf(L, q1, D.s * .5); D.x = m[0]; D.z = m[1]; D.v = -D.s * .5; }
    if (type === 'tuer') { const s = r.int(0, 1); kante(L, q1, 1 - s, W.WALL); kante(L, q1, s, W.DOOR); const m = auf(L, q1, s - .5); D.x = m[0]; D.z = m[1]; D.v = s - .5; } dev.push(D); plan[l].push(D); }
  w.feat.dev = dev; const E = legs[6];
  { const c = loc(3, 0, 1, 1), p = T(c[0], c[1]); w.setEdge(p[0], p[1], TD(dl), W.WALL); const p1 = T(c[0], c[1] + 1); w.setEdge(p1[0], p1[1], TD(dl), W.WALL); w.setEdge(p[0], p[1], TD(dl), W.DOOR); const m = auf(E, E.len + 4, -.5); R.door = { x: m[0], z: m[1], d: TD(dl) }; }
  // Weg als Punkte in der Welt
  P.push(auf(legs[0], 3, vy), auf(legs[0], 5, vy), auf(legs[0], 6, vy), auf(legs[0], 7.2)); legs.forEach((L, n) => { let mi = n === 2; const mitte = () => { mi = false; P.push(auf(L, 19)); }; /* nie mehr als die halbe Welt am Stück, sonst zeigt der kürzeste Weg andersherum */ for (const D of plan[n]) { if (mi && D.q > 19) mitte(); if (D.type === 'tuer' || D.type === 'enge') P.push(auf(L, D.q - 1.6), auf(L, D.q - .9, D.v), auf(L, D.q + .9, D.v), auf(L, D.q + 1.6)); } if (mi) mitte(); P.push(auf(L, L.len + 1)); }); P.pop(); P.push(auf(E, E.len + 1.6), auf(E, E.len + 2.9, -.5), auf(E, E.len + 4, -.5), auf(E, E.len + 6, -.5)); w.feat.path = P;
  // ungenutzte Fläche füllen
  { const f = new Uint8Array(N * N); for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) { if (own[k * N + i] || f[k * N + i]) continue; let c = 1; while (i + c < N && !own[k * N + i + c] && !f[k * N + i + c]) c++; let e = 1; for (; k + e < N; e++) { let ok = true; for (let u = 0; u < c && ok; u++) ok = !own[(k + e) * N + i + u] && !f[(k + e) * N + i + u]; if (!ok) break; } for (let v = 0; v < e; v++) for (let u = 0; u < c; u++) f[(k + v) * N + i + u] = 1; w.pillars.push({ x: (i + c / 2) * C, z: (k + e / 2) * C, hx: c * C / 2, hz: e * C / 2, fill: true }); } }
  w.own = own; w.feat.legs = legs.map((L, n) => ({ n, len: L.len, d: TD(L.d), q: (q, v = 0) => auf(L, q, v), quer: (() => { const o = auf(L, 1, 0), s = auf(L, 1, 1); return [Math.sign(Math.round(w.d(o[0], s[0]))), Math.sign(Math.round(w.d(o[1], s[1])))]; })() }));
  // ---------- Leuchten ----------
  const got = new Set(), lamp = (x, z, o) => { const s = 3 * C, i = Math.floor(x / s) % w.NL, k = Math.floor(z / s) % w.NL, idx = k * w.NL + i; if (got.has(idx)) return null; got.add(idx); const l = { i, k, idx, x, z, ox: x / s - Math.floor(x / s), oz: z / s - Math.floor(z / s), rot: 0, mode: 'ok', base: r.range(.9, 1.05), I: 0, ph: r() * 100, on: 1, ...o }; w.lights.push(l); return l; };
  lamp(w.feat.schleuse.x, w.feat.schleuse.z, { zone: 'schleuse', base: .55 }); for (const L of legs) for (let q = L === legs[0] ? 8 : 1; q <= L.len + 1; q += 4.6) { const p = auf(L, q); lamp(p[0], p[1], { zone: 'flur', rot: TD(L.d) < 2 ? 0 : 1 }); }
  for (const u of [6, 10]) { const c = loc(u, 1, 0, 0), p = pos(c[0], c[1]); lamp(p[0], p[1], { zone: 'room', mode: 'dead', base: .9 }); }
  for (const l of w.lights) { l.m0 = l.mode; l.b0 = l.base; if (l.mode === 'dead') l.base = 0; } return w;
}
