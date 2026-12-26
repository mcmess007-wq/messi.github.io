// Generator für Ebene 188: ein Innenhof mit fünf Stockwerken Fenster ringsum. Der Hof ist immer derselbe, nur was hinter den Fenstern liegt, wechselt.
import { World, W, rng } from './world.js';
// Maße in Metern: Hof, Vorbau links am Eingang, Tunnel aus der Garage
export const HOF = { x0: 13.2, x1: 37.2, z0: 7.2, z1: 40.8, cx: 25.2, cz: 24, vx: 19.2, vz: 32.4, tx0: 24, tx1: 28.8, zt: 50.4, H: 18, stock: 3.35, y0: 1.65 };
export function genHof(seed) {
  const r = rng(seed ^ 0x2f6e2b1), w = new World({ N: 70, C: 1.2, H: HOF.H, T: .24, OH: 3.0 }), N = w.N, C = w.C, own = new Uint8Array(N * N); w.seed = seed; w.feat = {}; w.zones = [];
  const carve = (i, k, a, b, o) => { for (let v = 0; v < b; v++) for (let u = 0; u < a; u++) own[(k + v) * N + i + u] = o; }; carve(11, 6, 20, 28, 1); carve(11, 27, 5, 7, 0); carve(20, 34, 4, 8, 2);
  for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) { const o = own[k * N + i]; if (own[k * N + w.w(i + 1)] !== o) w.setV(i + 1, k); if (own[w.w(k + 1) * N + i] !== o) w.setH(i, k + 1); w.res[k * N + i] = o === 0 ? 2 : 1; } for (let i = 20; i < 24; i++) w.setH(i, 34, 1, W.OPEN);
  { const f = new Uint8Array(N * N); for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) { if (own[k * N + i] || f[k * N + i]) continue; let c = 1; while (i + c < N && !own[k * N + i + c] && !f[k * N + i + c]) c++; let e = 1; for (; k + e < N; e++) { let ok = true; for (let u = 0; u < c && ok; u++) ok = !own[(k + e) * N + i + u] && !f[(k + e) * N + i + u]; if (!ok) break; } for (let v = 0; v < e; v++) for (let u = 0; u < c; u++) f[(k + v) * N + i + u] = 1; w.pillars.push({ x: (i + c / 2) * C, z: (k + e / 2) * C, hx: c * C / 2, hz: e * C / 2, fill: true }); } }
  w.own = own;
  // Fensterspalten: Mitte auf der Wand, Blick in den Hof. b: über dem Tunnel gibt es unten kein Fenster
  const S = [], t = w.T / 2, reihe = (n, von, bis, f) => { for (let i = 0; i < n; i++) { const q = (von + bis) / 2 + (i - (n - 1) / 2) * 3.6; S.push({ n: S.length, ...f(q) }); } }, H = HOF;
  reihe(6, H.x0, H.x1, (q) => ({ x: q, z: H.z0 + t, nx: 0, nz: 1 })); reihe(7, H.z0, H.vz, (q) => ({ x: H.x0 + t, z: q, nx: 1, nz: 0 })); reihe(1, H.x0, H.vx, (q) => ({ x: q, z: H.vz - t, nx: 0, nz: -1 })); reihe(2, H.vz, H.z1, (q) => ({ x: H.vx + t, z: q, nx: 1, nz: 0 })); reihe(5, H.vx, H.x1, (q) => ({ x: q, z: H.z1 - t, nx: 0, nz: -1, b: q > H.tx0 - .9 && q < H.tx1 + .9 })); reihe(9, H.z0, H.z1, (q) => ({ x: H.x1 - t, z: q, nx: -1, nz: 0 }));
  for (const s of S) s.ry = Math.atan2(s.nx, s.nz); w.feat.spalten = S;
  // Acht geschlossene Rollläden, einer davon ist der richtige: nie einer der nächsten am Eingang
  { const U = r.shuffle(S.filter((s) => !s.b && !(s.nz === -1 && s.x > H.vx))), L = []; for (const m of [6.5, 5, 3.4]) for (const s of U) if (L.length < 8 && !L.includes(s) && L.every((o) => w.dist(o.x, o.z, s.x, s.z) > m)) L.push(s); const weit = L.filter((s) => s.z < 27); const R = r.pick(weit.length ? weit : L), K = r.shuffle([10, 11, 12, 13, 14, 15, 16]); let n = 0; for (const s of L) s.art = s === R ? 20 : K[n++ % 7]; w.feat.laden = L; w.feat.ziel = R; }
  // Licht: gleichmäßig unter der Himmelsdecke, nach hinten dunkler
  for (let k = 0; k < w.NL; k++) for (let i = 0; i < w.NL; i++) { const x = (i + .5) * 3 * C, z = (k + .5) * 3 * C, [a, b] = w.cellAt(x, z); if (own[b * N + a] !== 1) continue; const h = Math.min(1, Math.max(0, (z - H.z0) / (H.z1 - H.z0))); w.lights.push({ i, k, idx: k * w.NL + i, x, z, ox: .5, oz: .5, rot: 0, mode: 'ok', base: .28 + .72 * h, I: 0, ph: r() * 100, on: 1, zone: 'hof' }); }
  for (const l of w.lights) { l.m0 = l.mode; l.b0 = l.base; } return w;
}
