// Fahrrinne fürs Boot: vom Bootshaus um die halbe Insel, links die Küste, rechts das Riff, am Ende das Tor in den Sonnenaufgang
import { clamp, mix, ss, noise1 } from './util.js';
const P = [[-134, 20], [-143, 23], [-147, 35], [-140, 50], [-127, 63], [-120, 76], [-115, 91], [-102, 106], [-84, 117], [-62, 127], [-40, 138], [-14, 148], [12, 152], [38, 149], [62, 140], [88, 129], [113, 118], [135, 104], [152, 86], [160, 66], [158, 46], [151, 28], [150, 8], [155, -14], [156, -36], [151, -58], [149, -80], [153, -101], [162, -120], [174, -139], [188, -161], [206, -190], [226, -222]];
const TOR = [162, -120], hyp = Math.hypot;
const cat = (i, f, j) => { const n = P.length, p = (k) => P[clamp(k, 0, n - 1)][j], a = p(i - 1), b = p(i), c = p(i + 1), d = p(i + 2); return .5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f * f * f); };
// Felsen in der Rinne: [Meter, quer (rechts +), Größe]
const HIND = [[104, -5.5, 1.5], [131, 5, 1.7], [158, -4.2, 1.5], [163, 8.5, 1.9], [190, 1, 1.6], [217, -7, 2], [219, 6.2, 1.5], [246, -1.5, 1.7], [272, 6.5, 2.1], [276, -7.5, 1.6], [303, 2.5, 1.7], [330, -4.5, 1.8], [334, 8.5, 1.5], [361, 0, 1.6], [388, -8, 2.1], [390, 5, 1.7], [417, -2.5, 1.8], [444, 7.5, 1.9], [447, -6.5, 1.6], [474, 1.5, 1.8], [500, -5.5, 1.7], [504, 7.5, 2]];
export class Kurs {
  constructor() {
    const X = this.X = [P[0][0]], Z = this.Z = [P[0][1]]; let rest = 1, lx = P[0][0], lz = P[0][1]; for (let i = 0; i < P.length - 1; i++) for (let k = 1; k <= 200; k++) { const x = cat(i, k / 200, 0), z = cat(i, k / 200, 1); rest -= hyp(x - lx, z - lz); lx = x; lz = z; if (rest <= 0) { X.push(x); Z.push(z); rest += 1; } } const n = this.n = X.length;
    this.D = X.map((_, i) => { const a = Math.max(0, i - 2), b = Math.min(n - 1, i + 2), dx = X[b] - X[a], dz = Z[b] - Z[a], l = hyp(dx, dz) || 1; return [dx / l, dz / l]; }); let bi = 0, bd = 1e9; for (let i = 0; i < n; i++) { const d = hyp(X[i] - TOR[0], Z[i] - TOR[1]); if (d < bd) { bd = d; bi = i; } } this.tor = bi;
    this.felsen = HIND.map(([s, l, g], i) => { const q = this.p(s, l); return { x: q[0], z: q[1], s: g, r: i * 2.4, v: i & 1, in: 1, m: s }; });
    // Riff: rechts neben der Rinne ab der Südküste, vor dem Tor quer, links zurück zur Küste. Altes Loch im Westen zu
    const R = this.riff = []; for (let s = 262; s < bi - 24; s += 1) { const w = 19.5 + noise1(s * .05, 7) * 3; R.push([...this.p(s, w), clamp((s - 262) / 40)]); } const [tx, tz] = this.D[bi], T = [X[bi], Z[bi]], nx = -tz, nz = tx, e = R[R.length - 1], a = [T[0] + nx * 11.5, T[1] + nz * 11.5], b = [T[0] - nx * 11.5, T[1] - nz * 11.5]; const lin = (p, q, k0 = 1, k1 = 1) => { const l = Math.ceil(hyp(q[0] - p[0], q[1] - p[1])); for (let i = 1; i <= l; i++) { const f = i / l; R.push([mix(p[0], q[0], f) + noise1(i * .11, 3) * 1.5, mix(p[1], q[1], f) + noise1(i * .11, 4) * 1.5, mix(k0, k1, f)]); } };
    lin(e, [a[0] + nx * 6 - tx * 5, a[1] + nz * 6 - tz * 5]); lin([a[0] + nx * 6 - tx * 5, a[1] + nz * 6 - tz * 5], a); lin(b, [b[0] - nx * 9 - tx * 2, b[1] - nz * 9 - tz * 2]); lin([b[0] - nx * 9 - tx * 2, b[1] - nz * 9 - tz * 2], [128, -143]); lin([128, -143], [104, -139], 1, 0); lin([-173, -24], [-172, -4], .4, 1); lin([-172, -4], [-168, 17], 1, .4);
    // Felsnadeln am Tor und Brocken auf dem Riff
    for (const s of [-1, 1]) { const q = [T[0] + nx * 15.5 * s, T[1] + nz * 15.5 * s]; this.felsen.push({ x: q[0], z: q[1], s: 4.6 + s * .5, r: s + 2, v: s > 0 ? 1 : 0, hoch: 1 }, { x: q[0] + nx * 5.5 * s - tx * 3, z: q[1] + nz * 5.5 * s - tz * 3, s: 3.1, r: s * 2.2, v: s > 0 ? 0 : 1, hoch: .4 }); } for (let i = 14; i < R.length; i += 23) { const q = R[i]; if (q[2] < .7 || hyp(q[0] - T[0], q[1] - T[1]) < 24) continue; this.felsen.push({ x: q[0] + noise1(i, 11) * 2.5, z: q[1] + noise1(i, 12) * 2.5, s: 1.5 + 1.5 * Math.abs(noise1(i * 1.7, 13)), r: i, v: i & 1 }); }
    this.torD = [tx, tz];
  }
  p(s, l = 0) { s = clamp(s, 0, this.n - 1.001); const i = s | 0, f = s - i, D = this.D[i], E = this.D[Math.min(this.n - 1, i + 1)], dx = mix(D[0], E[0], f), dz = mix(D[1], E[1], f); return [mix(this.X[i], this.X[i + 1], f) - dz * l, mix(this.Z[i], this.Z[i + 1], f) + dx * l]; }
  yaw(s) { const D = this.D[clamp(Math.round(s), 0, this.n - 1)]; return Math.atan2(D[0], D[1]); }
  nah(x, z, s0, r = 18) { let b = s0, bd = 1e9; const a = Math.max(0, Math.floor(s0 - r)), e = Math.min(this.n - 1, Math.ceil(s0 + r)); for (let i = a; i <= e; i++) { const d = (this.X[i] - x) ** 2 + (this.Z[i] - z) ** 2; if (d < bd) { bd = d; b = i; } } const D = this.D[b]; return clamp(b + (x - this.X[b]) * D[0] + (z - this.Z[b]) * D[1], 0, this.n - 1); }
  quer(x, z, s) { const i = clamp(Math.round(s), 0, this.n - 1), D = this.D[i]; return (x - this.X[i]) * -D[1] + (z - this.Z[i]) * D[0]; }
  // Meeresboden formen: Rinne freihalten, Riff aufschütten, Sockel unter Felsen
  forme(H, N, C, M) {
    const an = (pts, r, f) => { const A = new Map(), q = Math.ceil(r / C); for (const p of pts) { const ci = Math.round((p[0] + M / 2) / C), cj = Math.round((p[1] + M / 2) / C); for (let j = Math.max(0, cj - q); j <= Math.min(N - 1, cj + q); j++) for (let i = Math.max(0, ci - q); i <= Math.min(N - 1, ci + q); i++) { const x = i * C - M / 2, z = j * C - M / 2, d = hyp(x - p[0], z - p[1]); if (d > r) continue; const k = j * N + i, o = A.get(k); if (!o || d < o[0]) A.set(k, [d, p[2] ?? 1, x, z]); } } for (const [k, [d, w, x, z]] of A) H[k] = f(H[k], d, w, x, z); };
    an(this.riff, 14, (h, d, w, x, z) => { if (h > .4) return h; const n = noise1(x * .16 + z * .05, 21) * .6 + noise1(z * .33 - x * .12, 22) * .4; const top = mix(-3.4, -.32 + n * .85, ss(0, .6, w)) - .42 * Math.pow(Math.max(0, d - 1.4 - n), 1.22); return Math.max(h, top); });
    an(Array.from({ length: this.n }, (_, i) => [this.X[i], this.Z[i]]), 11, (h, d) => (h > -1.15 && h < 1.2 ? Math.min(h, mix(h, -1.15, 1 - ss(5.5, 11, d))) : h));
    for (const f of this.felsen) { const r = f.s * 1.75 + 1.2; an([[f.x, f.z]], r, (h, d) => (h > .3 ? h : Math.max(h, mix(h, -.42, 1 - ss(f.s * .75, r, d))))); }
  }
}
