// Generator für Ebene 3: Rohrtunnel. Labyrinth mit Dampfsperren, Schaltwarte, dahinter die Schleuse zu Ebene !.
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
  const bq = 6;
  // ---------- Labyrinth links: Baum, dann Dampfsperren auf dem einzigen Weg, dann Rundwege ----------
  const inM = (a, b) => a >= 0 && a <= 5 && b >= 2 && b <= 10, end = node(5, bq), stack = [end], seen = new Set([end.k]);
  while (stack.length) { const n = stack[stack.length - 1], c = [0, 1, 2, 3].map((d) => mv(n, d)).filter(([a, b]) => inM(a, b) && !seen.has(key(a, b))); if (!c.length) { stack.pop(); continue; } const m = node(...r.pick(c)); seen.add(m.k); link(n, m); stack.push(m); if (r.chance(.22)) stack.splice(0, 0, stack.pop()); }
  const maze = [...nodes.values()]; const other = (L, n) => (L.A === n ? L.B : L.A);
  const bfs = (s, ok = () => true) => { const D = new Map([[s.k, 0]]), F = new Map(), q = [s]; for (let h = 0; h < q.length; h++) for (const L of q[h].L) { const m = other(L, q[h]); if (D.has(m.k) || !ok(L)) continue; D.set(m.k, D.get(q[h].k) + 1); F.set(m.k, L); q.push(m); } return { D, F }; };
  // Start: Sackgasse mit passendem Abstand
  const B0 = bfs(end), cand = maze.filter((n) => n.L.length === 1 && n !== end).map((n) => [n, Math.abs(B0.D.get(n.k) - 13)]).sort((a, b) => a[1] - b[1]); if (!cand.length || cand[0][1] > 5) return null; const start = cand[0][0], way = []; for (let n = start; n !== end;) { const L = B0.F.get(n.k); way.push([L, n]); n = other(L, n); }
  if (way.length < 8) return null; const g1 = Math.round(way.length * .30), g2 = Math.round(way.length * .68), gates = [way[g1][0], way[g2][0]]; gates.forEach((L, i) => { L.gate = i; });
  const comp = (s, c) => { const { D } = bfs(s, (L) => L.gate === undefined); for (const n of maze) if (D.has(n.k)) n.comp = c; return D; }; comp(start, 1); comp(way[g2][1], 2); comp(end, 3); if (maze.some((n) => !n.comp)) return null; const CN = [1, 2, 3].map((c) => maze.filter((n) => n.comp === c)); if (CN[0].length < 6 || CN[1].length < 9 || CN[2].length < 5) return null;
  let loops = 0; for (const n of r.shuffle(maze)) { if (loops > 8) break; for (const d of r.shuffle([0, 2])) { const [a, b] = mv(n, d); if (!inM(a, b)) continue; const m = node(a, b); if (m.comp !== n.comp || n.L.some((L) => other(L, n) === m) || n === start || m === start || n === end || m === end) continue; link(n, m); loops++; break; } }
  // ---------- Hallen: breite Kammern mit Kesseln ----------
  const near = (a, b) => Math.abs(a.a - b.a) + Math.abs(a.b - b.b); const halls = []; const okH = (n) => halls.every((h) => near(h, n) > 1); const gateN = gates.flatMap((L) => [L.A, L.B]);
  const hall = (n, k) => { n.hall = k; halls.push(n); }; hall(start, 1); for (const c of [1, 2, 2, 3]) { const L = r.shuffle(maze.filter((n) => n.comp === c && !n.hall && n !== end && !gateN.includes(n) && near(n, end) > 1 && okH(n))); L.sort((a, b) => b.L.length - a.L.length); if (L.length) hall(L[Math.min(L.length - 1, r.int(0, 2))], 2); }
  // ---------- schnitzen ----------
  const oid = (n) => n.comp; for (const n of nodes.values()) { if (n.hall) carve(n.a * Q - 2, n.b * Q - 2, 6, 6, oid(n)); else carve(n.a * Q, n.b * Q, 2, 2, oid(n)); }
  for (const L of links) { const { A, B, d } = L, a = Math.min(A.a, B.a) * Q, b = Math.min(A.b, B.b) * Q, hz = d < 2, first = (hz ? A.a < B.a : A.b < B.b) ? A : B, last = first === A ? B : A; for (let q = 2; q < 6; q++) { const o = q < 4 ? oid(first) : oid(last); if (hz) carve(a + q, b, 1, 2, o); else carve(a, b + q, 2, 1, o); } }
  // Schaltwarte am Ende des Labyrinths, dahinter die Schleuse
  carve(5 * Q + 2, bq * Q, 2, 2, 3); carve(5 * Q + 4, bq * Q - 2, 6, 6, 20); carve(5 * Q + 10, bq * Q, 5, 2, 22); const PH = w.feat.phone = TR(5 * Q + 4, bq * Q - 2, 6, 6), SL = w.feat.schleuse = TR(5 * Q + 10, bq * Q, 5, 2); SL.d = TD(0);
  // ---------- Wände aus der Karte ----------
  for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) { const o = own[k * N + i]; if (own[k * N + w.w(i + 1)] !== o) w.setV(i + 1, k); if (own[w.w(k + 1) * N + i] !== o) w.setH(i, k + 1); w.res[k * N + i] = o === 0 ? 2 : o >= 9 ? 1 : 0; }
  // offene Übergänge an den Dampfsperren
  for (const L of gates) { const a = Math.min(L.A.a, L.B.a) * Q, b = Math.min(L.A.b, L.B.b) * Q, hz = L.d < 2, dd = TD(hz ? 0 : 2); for (let v = 0; v < 2; v++) { const p = hz ? T(a + 3, b + v) : T(a + v, b + 3); w.setEdge(p[0], p[1], dd, W.OPEN); } const [x, z] = hz ? pos(a + 4, b + 1) : pos(a + 1, b + 4); (w.feat.gates = w.feat.gates || [])[L.gate] = { x, z, d: dd, L, cells: hz ? [T(a + 3, b), T(a + 3, b + 1), T(a + 4, b), T(a + 4, b + 1)] : [T(a, b + 3), T(a + 1, b + 3), T(a, b + 4), T(a + 1, b + 4)] }; }
  // Türen: eine Hälfte Wand, eine Hälfte Tür
  const door = (i, k, d, t) => { const p = T(i, k); w.setEdge(p[0], p[1], TD(d), t); return p; }; const mid = (i, k, d) => pos(i + .5 + DV[d][0] * .5, k + .5 + DV[d][1] * .5);
  const v0 = r.int(0, 1), v1 = r.int(0, 1); door(5 * Q + 3, bq * Q + v0, 0, W.DOOR); door(5 * Q + 9, bq * Q + v1, 0, W.DOOR); { const a = mid(5 * Q + 3, bq * Q + v0, 0), b = mid(5 * Q + 9, bq * Q + v1, 0); PH.in = { x: a[0], z: a[1], d: TD(0) }; PH.out = { x: b[0], z: b[1], d: TD(0) }; }
  { const v = r.int(0, 1), m = mid(5 * Q + 14, bq * Q + v, 0); SL.ende = { x: m[0], z: m[1], d: TD(0) }; }
  // Betonrippen
  for (const L of links) { if (L.gate !== undefined) continue; const { A, B } = L, a = Math.min(A.a, B.a) * Q, b = Math.min(A.b, B.b) * Q, hz = L.d < 2, dd = TD(hz ? 0 : 2); L.rib = []; for (const q of [2, 4]) { if (!r.chance(q === 4 ? .55 : .35)) continue; const n = hz ? (A.a < B.a ? A : B) : (A.b < B.b ? A : B); if (q === 2 && n.hall) continue; for (let v = 0; v < 2; v++) { const p = hz ? T(a + q - 1, b + v) : T(a + v, b + q - 1); w.setEdge(p[0], p[1], dd, W.OPEN); } L.rib.push(q); } }
  // ungenutzte Fläche füllen, damit dort nichts landet
  { const f = new Uint8Array(N * N); for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) { if (own[k * N + i] || f[k * N + i]) continue; let a = 1; while (i + a < N && !own[k * N + i + a] && !f[k * N + i + a]) a++; let b = 1; for (; k + b < N; b++) { let ok = true; for (let u = 0; u < a && ok; u++) ok = !own[(k + b) * N + i + u] && !f[(k + b) * N + i + u]; if (!ok) break; } for (let v = 0; v < b; v++) for (let u = 0; u < a; u++) f[(k + v) * N + i + u] = 1; w.pillars.push({ x: (i + a / 2) * C, z: (k + b / 2) * C, hx: a * C / 2, hz: b * C / 2, fill: true }); } }
  // ---------- Daten für die Ebene ----------
  const at = (n) => ({ x: n.x, z: n.z }); for (const n of nodes.values()) n.dirs = n.L.map((L) => TD(L.A === n ? L.d : L.d ^ 1)); w.stubs = [{ n: end, d: TD(0) }]; for (const s of w.stubs) s.n.dirs.push(s.d); for (const L of links) { L.wd = TD(L.d); L.x0 = L.A.x; L.z0 = L.A.z; L.x1 = L.B.x; L.z1 = L.B.z; } // Laufrichtung in der Welt
  w.nodes = [...nodes.values()]; w.links = links; Object.assign(w.feat, { start: { ...at(start), node: start }, end, halls, comps: CN }); w.own = own; w.gates = gates;
  { const p = pos(5 * Q + 7, bq * Q + 1); PH.x = p[0]; PH.z = p[1]; }
  // ---------- Leuchten ----------
  const got = new Set(), lamp = (x, z, o) => { const s = 3 * C, i = Math.floor(x / s) % w.NL, k = Math.floor(z / s) % w.NL, idx = k * w.NL + i; if (got.has(idx)) return null; got.add(idx); const l = { i, k, idx, x, z, ox: x / s - Math.floor(x / s), oz: z / s - Math.floor(z / s), rot: 0, mode: 'ok', base: r.range(.85, 1.05), I: 0, ph: r() * 100, on: 1, ...o }; w.lights.push(l); return l; };
  const mode = () => { const p = r(); return p < .24 ? 'dead' : p < .37 ? 'flick' : p < .47 ? 'dim' : 'ok'; };
  for (const n of w.nodes) { const o = n === start ? 1.35 : 0; /* am Start ist in der Mitte der Schacht */ lamp(w.wrap(n.x + o), w.wrap(n.z + o), { zone: 'maze', mode: n === start || n === end ? 'ok' : mode() }); }
  for (const L of links) { const hz = L.d < 2, a = Math.min(L.A.a, L.B.a) * Q, b = Math.min(L.A.b, L.B.b) * Q, [x, z] = hz ? pos(a + 4, b + 1) : pos(a + 1, b + 4); lamp(x, z, { zone: 'maze', mode: L.gate !== undefined ? 'ok' : mode() }); }
  lamp(PH.x, PH.z, { zone: 'phone', mode: 'ok' }); lamp(SL.x, SL.z, { zone: 'schleuse', mode: 'ok', base: .55 });
  for (const l of w.lights) { l.m0 = l.mode; l.b0 = l.base; if (l.mode === 'dead') l.base = 0; if (l.mode === 'dim') l.base *= .4; }
  return w;
}
