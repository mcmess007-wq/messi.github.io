// Generator für Ebene 3: Rohrtunnel. Labyrinth mit Dampfsperren, Schaltwarte, Fluchtstrecke, Vermittlung.
import { World, W, rng } from './world.js';
const Q = 6, M = 14, DV = [[1, 0], [-1, 0], [0, 1], [0, -1]]; // Kreuzungen alle 6 Zellen, Gänge 2 Zellen breit
export function genTunnel(seed) {
  for (let t = 0; ; t++) { const w = attempt(seed + t * 7919, seed); if (w) return w; }
}
function attempt(sd, seed) {
  const r = rng(sd), w = new World({ N: 84, C: 1.2, H: 2.75, T: .24, OH: 2.24 }), N = w.N, C = w.C; w.seed = seed; w.feat = {}; w.zones = [];
  // gezeichnet wird in einem festen Plan, danach gespiegelt, gedreht und verschoben
  const fx = r.chance(.5), fz = r.chance(.5), sw = r.chance(.5), sx = Q * r.int(0, M - 1), sz = Q * r.int(0, M - 1);
  const raw = (i, k) => { let a = fx ? 1 - i : i, b = fz ? 1 - k : k; if (sw) [a, b] = [b, a]; return [a + sx, b + sz]; }, T = (i, k) => { const p = raw(i, k); return [w.w(p[0]), w.w(p[1])]; };
  const TD = (d) => { let [x, z] = DV[d]; if (fx) x = -x; if (fz) z = -z; if (sw) [x, z] = [z, x]; return DV.findIndex((v) => v[0] === x && v[1] === z); };
  const pos = (x, z) => { let a = fx ? 2 - x : x, b = fz ? 2 - z : z; if (sw) [a, b] = [b, a]; return [w.wrap((a + sx) * C), w.wrap((b + sz) * C)]; };
  const TR = (i, k, a, b) => { const p = raw(i, k), q = raw(i + a - 1, k + b - 1), [x, z] = pos(i + a / 2, k + b / 2); return { i: w.w(Math.min(p[0], q[0])), k: w.w(Math.min(p[1], q[1])), a: sw ? b : a, b: sw ? a : b, x, z }; };
  const own = new Uint8Array(N * N), carve = (i, k, a, b, o) => { for (let v = 0; v < b; v++) for (let u = 0; u < a; u++) { const p = T(i + u, k + v); own[p[1] * N + p[0]] = o; } };
  const key = (a, b) => b * M + a, nodes = new Map(), links = []; const node = (a, b) => { const k = key(a, b); if (!nodes.has(k)) { const [x, z] = pos(a * Q + 1, b * Q + 1); nodes.set(k, { a, b, k, x, z, L: [], comp: 0, hall: 0 }); } return nodes.get(k); };
  const link = (A, B, o = {}) => { const d = B.a > A.a ? 0 : B.a < A.a ? 1 : B.b > A.b ? 2 : 3; const L = { A, B, d, ...o }; links.push(L); A.L.push(L); B.L.push(L); return L; };
  const mv = (n, d) => [n.a + DV[d][0], n.b + DV[d][1]];
  // ---------- Fluchtstrecke: zufälliger Weg ohne Kreuzung in der rechten Hälfte ----------
  const bq = 6, inR = (a, b) => a >= 7 && a <= 12 && b >= 0 && b <= 12; let route = null; const LEN = 25;
  for (let t = 0; t < 900 && !route; t++) {
    const P = [[7, bq]], used = new Set([key(7, bq)]); let d = 0, run = 0; while (P.length < LEN + 1) {
      const [a, b] = P[P.length - 1]; const c = [0, 1, 2, 3].filter((q) => { const x = a + DV[q][0], y = b + DV[q][1]; return inR(x, y) && !used.has(key(x, y)) && !(q === d && run >= 3); }); if (!c.length) break;
      const s = c.map((q) => { const x = a + DV[q][0], y = b + DV[q][1]; let f = 0; for (const v of DV) if (inR(x + v[0], y + v[1]) && !used.has(key(x + v[0], y + v[1]))) f++; return [q, (f === 0 ? -9 : -f * .55) + r() * 1.4 + (q === d ? .55 : 0)]; }).sort((u, v) => v[1] - u[1]); const q = s[0][0]; run = q === d ? run + 1 : 1; d = q; const n = [a + DV[q][0], b + DV[q][1]]; used.add(key(...n)); P.push(n);
    }
    if (P.length < LEN + 1) continue; const e = P[P.length - 1], p = P[P.length - 2], dl = DV.findIndex((v) => v[0] === e[0] - p[0] && v[1] === e[1] - p[1]), R = [e[0] + DV[dl][0], e[1] + DV[dl][1]]; if (used.has(key(...R)) || R[0] < 7 || R[0] > 12 || R[1] < 0 || R[1] > 12) continue;
    if (P[1][0] === 7 && r.chance(.6)) continue; route = { P, dl, R };
  }
  if (!route) return null;
  const RN = route.P.map(([a, b]) => node(a, b)); RN.forEach((n) => { n.comp = 9; }); for (let i = 1; i < RN.length; i++) link(RN[i - 1], RN[i], { route: i - 1 });
  // ---------- Labyrinth links: Baum, dann Dampfsperren auf dem einzigen Weg, dann Rundwege ----------
  const inM = (a, b) => a >= 0 && a <= 5 && b >= 2 && b <= 10, end = node(5, bq), stack = [end], seen = new Set([end.k]);
  while (stack.length) { const n = stack[stack.length - 1], c = [0, 1, 2, 3].map((d) => mv(n, d)).filter(([a, b]) => inM(a, b) && !seen.has(key(a, b))); if (!c.length) { stack.pop(); continue; } const m = node(...r.pick(c)); seen.add(m.k); link(n, m); stack.push(m); if (r.chance(.22)) stack.splice(0, 0, stack.pop()); }
  const maze = [...nodes.values()].filter((n) => n.comp !== 9); const other = (L, n) => (L.A === n ? L.B : L.A);
  const bfs = (s, ok = () => true) => { const D = new Map([[s.k, 0]]), F = new Map(), q = [s]; for (let h = 0; h < q.length; h++) for (const L of q[h].L) { const m = other(L, q[h]); if (m.comp === 9 || D.has(m.k) || !ok(L)) continue; D.set(m.k, D.get(q[h].k) + 1); F.set(m.k, L); q.push(m); } return { D, F }; };
  // Start: Sackgasse mit passendem Abstand
  const B0 = bfs(end), cand = maze.filter((n) => n.L.length === 1 && n !== end).map((n) => [n, Math.abs(B0.D.get(n.k) - 13)]).sort((a, b) => a[1] - b[1]); if (!cand.length || cand[0][1] > 5) return null; const start = cand[0][0], way = []; for (let n = start; n !== end;) { const L = B0.F.get(n.k); way.push([L, n]); n = other(L, n); }
  if (way.length < 8) return null; const g1 = Math.round(way.length * .30), g2 = Math.round(way.length * .68), gates = [way[g1][0], way[g2][0]]; gates.forEach((L, i) => { L.gate = i; });
  const comp = (s, c) => { const { D } = bfs(s, (L) => L.gate === undefined); for (const n of maze) if (D.has(n.k)) n.comp = c; return D; }; comp(start, 1); comp(way[g2][1], 2); comp(end, 3); if (maze.some((n) => !n.comp)) return null; const CN = [1, 2, 3].map((c) => maze.filter((n) => n.comp === c)); if (CN[0].length < 6 || CN[1].length < 9 || CN[2].length < 5) return null;
  let loops = 0; for (const n of r.shuffle(maze)) { if (loops > 8) break; for (const d of r.shuffle([0, 2])) { const [a, b] = mv(n, d); if (!inM(a, b)) continue; const m = node(a, b); if (m.comp !== n.comp || n.L.some((L) => other(L, n) === m) || n === start || m === start || n === end || m === end) continue; link(n, m); loops++; break; } }
  // ---------- Hallen: breite Kammern mit Kesseln ----------
  const near = (a, b) => Math.abs(a.a - b.a) + Math.abs(a.b - b.b); const halls = []; const okH = (n) => halls.every((h) => near(h, n) > 1); const gateN = gates.flatMap((L) => [L.A, L.B]);
  const hall = (n, k) => { n.hall = k; halls.push(n); }; hall(start, 1); for (const c of [1, 2, 2, 3]) { const L = r.shuffle(maze.filter((n) => n.comp === c && !n.hall && n !== end && !gateN.includes(n) && near(n, end) > 1 && okH(n))); L.sort((a, b) => b.L.length - a.L.length); if (L.length) hall(L[Math.min(L.length - 1, r.int(0, 2))], 2); }
  const str = (i) => i > 0 && i < RN.length - 1 && RN[i + 1].a - RN[i].a === RN[i].a - RN[i - 1].a && RN[i + 1].b - RN[i].b === RN[i].b - RN[i - 1].b; { let last = -6; for (let i = 5; i < RN.length - 3; i++) if (str(i) && i - last > 6 && okH(RN[i])) { hall(RN[i], 3); last = i; } }
  // ---------- schnitzen ----------
  const oid = (n) => n.comp === 9 ? 9 : n.comp; for (const n of nodes.values()) { if (n.hall) carve(n.a * Q - 2, n.b * Q - 2, 6, 6, oid(n)); else carve(n.a * Q, n.b * Q, 2, 2, oid(n)); }
  for (const L of links) { const { A, B, d } = L, a = Math.min(A.a, B.a) * Q, b = Math.min(A.b, B.b) * Q, hz = d < 2, first = (hz ? A.a < B.a : A.b < B.b) ? A : B, last = first === A ? B : A; for (let q = 2; q < 6; q++) { const o = q < 4 ? oid(first) : oid(last); if (hz) carve(a + q, b, 1, 2, o); else carve(a, b + q, 2, 1, o); } }
  // Schaltwarte zwischen Labyrinth und Strecke, Vermittlung am Ende
  carve(5 * Q + 2, bq * Q, 2, 2, 3); carve(5 * Q + 4, bq * Q - 2, 6, 6, 20); carve(5 * Q + 10, bq * Q, 2, 2, 9); const PH = w.feat.phone = TR(5 * Q + 4, bq * Q - 2, 6, 6);
  const E = RN[RN.length - 1], dl = route.dl, ex = E.a * Q, ez = E.b * Q; const loc = (u, v, a, b) => { // u entlang der Laufrichtung, v quer
    if (dl === 0) return [ex + u, ez + v, a, b]; if (dl === 1) return [ex + 2 - u - a, ez + v, a, b]; if (dl === 2) return [ex + v, ez + u, b, a]; return [ex + v, ez + 2 - u - a, b, a]; }; carve(...loc(2, 0, 2, 2), 9); carve(...loc(4, -3, 8, 8), 21); const SW = w.feat.room = TR(...loc(4, -3, 8, 8)); SW.d = TD(dl); // d: Richtung vom Gang in den Raum
  // ---------- Wände aus der Karte ----------
  for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) { const o = own[k * N + i]; if (own[k * N + w.w(i + 1)] !== o) w.setV(i + 1, k); if (own[w.w(k + 1) * N + i] !== o) w.setH(i, k + 1); w.res[k * N + i] = o === 0 ? 2 : o >= 9 ? 1 : 0; }
  // offene Übergänge an den Dampfsperren
  for (const L of gates) { const a = Math.min(L.A.a, L.B.a) * Q, b = Math.min(L.A.b, L.B.b) * Q, hz = L.d < 2, dd = TD(hz ? 0 : 2); for (let v = 0; v < 2; v++) { const p = hz ? T(a + 3, b + v) : T(a + v, b + 3); w.setEdge(p[0], p[1], dd, W.OPEN); } const [x, z] = hz ? pos(a + 4, b + 1) : pos(a + 1, b + 4); (w.feat.gates = w.feat.gates || [])[L.gate] = { x, z, d: dd, L, cells: hz ? [T(a + 3, b), T(a + 3, b + 1), T(a + 4, b), T(a + 4, b + 1)] : [T(a, b + 3), T(a + 1, b + 3), T(a, b + 4), T(a + 1, b + 4)] }; }
  // Türen: eine Hälfte Wand, eine Hälfte Tür
  const door = (i, k, d, t) => { const p = T(i, k); w.setEdge(p[0], p[1], TD(d), t); return p; }; const mid = (i, k, d) => pos(i + .5 + DV[d][0] * .5, k + .5 + DV[d][1] * .5);
  const v0 = r.int(0, 1), v1 = r.int(0, 1); door(5 * Q + 3, bq * Q + v0, 0, W.DOOR); door(5 * Q + 9, bq * Q + v1, 0, W.DOOR); { const a = mid(5 * Q + 3, bq * Q + v0, 0), b = mid(5 * Q + 9, bq * Q + v1, 0); PH.in = { x: a[0], z: a[1], d: TD(0) }; PH.out = { x: b[0], z: b[1], d: TD(0) }; }
  { const v = 0, c = loc(3, v, 1, 1); door(c[0], c[1], dl, W.DOOR); const m = mid(c[0], c[1], dl); SW.door = { x: m[0], z: m[1], d: TD(dl) }; }
  // Betonrippen
  for (const L of links) { if (L.gate !== undefined) continue; const { A, B } = L, a = Math.min(A.a, B.a) * Q, b = Math.min(A.b, B.b) * Q, hz = L.d < 2, dd = TD(hz ? 0 : 2); L.rib = []; for (const q of [2, 4]) { if (!r.chance(q === 4 ? .55 : .35)) continue; const n = hz ? (A.a < B.a ? A : B) : (A.b < B.b ? A : B); if (q === 2 && n.hall) continue; for (let v = 0; v < 2; v++) { const p = hz ? T(a + q - 1, b + v) : T(a + v, b + q - 1); w.setEdge(p[0], p[1], dd, W.OPEN); } L.rib.push(q); } }
  // Hindernisse der Flucht: Rohre zum Drunterrutschen, Dampfhebel, Türen
  { const R = links.filter((L) => L.route !== undefined), used = new Set(), dev = []; const pick = (i0) => { let b = null; for (let i = 1; i < R.length - 1; i++) { if (used.has(i) || used.has(i - 1) || used.has(i + 1) || R[i].A.hall || R[i].B.hall) continue; const v = Math.abs(i - i0); if (!b || v < b[1]) b = [i, v]; } if (!b) return null; used.add(b[0]); return b[0]; };
    for (const [ty, i0] of [['bar', 2], ['door', 5], ['lever', 8], ['bar', 11], ['door', 14], ['lever', 17], ['bar', 20], ['bar', 23]]) { const i = pick(i0); if (i === null) continue; const L = R[i], a = Math.min(L.A.a, L.B.a) * Q, b = Math.min(L.A.b, L.B.b) * Q, hz = L.d < 2, [x, z] = hz ? pos(a + 4, b + 1) : pos(a + 1, b + 4), D = { type: ty, i, x, z, d: TD(L.d) }; dev.push(D);
      for (const v of [0, 1]) { const p = hz ? T(a + 3, b + v) : T(a + v, b + 3), t = ty === 'door' ? W.WALL : W.NONE; w.setEdge(p[0], p[1], TD(hz ? 0 : 2), t); } if (ty === 'door') { const v = r.int(0, 1), p = hz ? T(a + 3, b + v) : T(a + v, b + 3); w.setEdge(p[0], p[1], TD(hz ? 0 : 2), W.DOOR); const m = hz ? pos(a + 4, b + v + .5) : pos(a + v + .5, b + 4); D.x = m[0]; D.z = m[1]; } } w.feat.dev = dev; }
  // ungenutzte Fläche füllen, damit dort nichts landet
  { const f = new Uint8Array(N * N); for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) { if (own[k * N + i] || f[k * N + i]) continue; let a = 1; while (i + a < N && !own[k * N + i + a] && !f[k * N + i + a]) a++; let b = 1; for (; k + b < N; b++) { let ok = true; for (let u = 0; u < a && ok; u++) ok = !own[(k + b) * N + i + u] && !f[(k + b) * N + i + u]; if (!ok) break; } for (let v = 0; v < b; v++) for (let u = 0; u < a; u++) f[(k + v) * N + i + u] = 1; w.pillars.push({ x: (i + a / 2) * C, z: (k + b / 2) * C, hx: a * C / 2, hz: b * C / 2, fill: true }); } }
  // ---------- Daten für die Ebene ----------
  const at = (n) => ({ x: n.x, z: n.z }); for (const n of nodes.values()) n.dirs = n.L.map((L) => TD(L.A === n ? L.d : L.d ^ 1)); w.stubs = [{ n: end, d: TD(0) }, { n: RN[0], d: TD(1) }, { n: E, d: TD(dl) }]; for (const s of w.stubs) s.n.dirs.push(s.d); for (const L of links) { L.wd = TD(L.d); L.x0 = L.A.x; L.z0 = L.A.z; L.x1 = L.B.x; L.z1 = L.B.z; } // Laufrichtung in der Welt
  w.nodes = [...nodes.values()]; w.links = links; Object.assign(w.feat, { start: { ...at(start), node: start }, end, halls, comps: CN }); w.route = RN; w.own = own; w.gates = gates;
  { const p = pos(5 * Q + 7, bq * Q + 1); PH.x = p[0]; PH.z = p[1]; }
  // Weg der Flucht als Punkte: Tür der Warte, Kreuzungen, Tür der Vermittlung
  w.feat.path = [[PH.x, PH.z], [PH.out.x, PH.out.z], ...RN.map((n) => [n.x, n.z]), [SW.door.x, SW.door.z], [SW.x, SW.z]];
  // ---------- Leuchten ----------
  const got = new Set(), lamp = (x, z, o) => { const s = 3 * C, i = Math.floor(x / s) % w.NL, k = Math.floor(z / s) % w.NL, idx = k * w.NL + i; if (got.has(idx)) return null; got.add(idx); const l = { i, k, idx, x, z, ox: x / s - Math.floor(x / s), oz: z / s - Math.floor(z / s), rot: 0, mode: 'ok', base: r.range(.85, 1.05), I: 0, ph: r() * 100, on: 1, ...o }; w.lights.push(l); return l; };
  const mode = () => { const p = r(); return p < .24 ? 'dead' : p < .37 ? 'flick' : p < .47 ? 'dim' : 'ok'; };
  for (const n of w.nodes) { const o = n.comp === 9 ? { zone: 'route', mode: 'dead', u: RN.indexOf(n) } : { zone: 'maze', mode: n === start || n === end ? 'ok' : mode() }; lamp(n.x, n.z, o); }
  for (const L of links) { const hz = L.d < 2, a = Math.min(L.A.a, L.B.a) * Q, b = Math.min(L.A.b, L.B.b) * Q, [x, z] = hz ? pos(a + 4, b + 1) : pos(a + 1, b + 4); const o = L.route !== undefined ? { zone: 'route', mode: 'dead', u: L.route + .5 } : { zone: 'maze', mode: L.gate !== undefined ? 'ok' : mode() }; lamp(x, z, o); }
  { const [x, z] = pos(5 * Q + 4 - .001 * 0, bq * Q + 1); lamp(PH.x, PH.z, { zone: 'phone', mode: 'ok' }); } for (const [u, v] of [[6, 1], [10, 1]]) { const c = loc(u, v, 0, 0), [x, z] = pos(c[0], c[1]); lamp(x, z, { zone: 'room', mode: 'dead', base: .9 }); }
  for (const l of w.lights) { l.m0 = l.mode; l.b0 = l.base; if (l.mode === 'dead') l.base = 0; if (l.mode === 'dim') l.base *= .4; }
  return w;
}
