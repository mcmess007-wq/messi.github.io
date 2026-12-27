// Ein Arm mit einer Hand, an der alles ein Stück zu lang ist. Haut als glatte Hülle um Knochen (Abstandsfeld, einmal beim Laden zu einem Netz gemacht), bewegt per Knochen auf der CPU.
// Ruhehaltung: Schulter im Ursprung, alles zeigt nach -y, Handfläche nach +z.
import * as THREE from '../lib/three.module.min.js';
const V = THREE.Vector3, clamp = (a, b, c) => Math.max(b, Math.min(c, a)), hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
const vn = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = x - i, g = y - j, h = z - k, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), w = h * h * (3 - 2 * h), l = (a, b, t) => a + (b - a) * t, H = (a, b, c) => hash(i + a, j + b, k + c); return l(l(l(H(0, 0, 0), H(1, 0, 0), u), l(H(0, 1, 0), H(1, 1, 0), u), v), l(l(H(0, 0, 1), H(1, 0, 1), u), l(H(0, 1, 1), H(1, 1, 1), u), v), w); };
export const OA = .54, UA = .50; // Oberarm, Unterarm
const HY = -(OA + UA); // Handgelenk
// Finger: Ansatz (x, y, z ab Handgelenk), Längen der drei Glieder, Dicke
const FI = [[-.036, -.098, 0, [.066, .050, .036], .0088], [-.012, -.106, 0, [.076, .058, .040], .0092], [.013, -.102, 0, [.072, .054, .039], .0088], [.036, -.090, 0, [.056, .042, .033], .0078], [.034, -.030, .008, [.052, .046, .034], .0098]];
const NB = 3 + 15; let NETZ = null;
// Knochen als Kapseln: [Knochen, a, b, ra, rb, weich]
function kapseln() {
  const K = [], c = (b, ax, ay, az, bx, by, bz, ra, rb, s = .010) => K.push([b, ax, ay, az, bx, by, bz, ra, rb, s]);
  c(0, 0, .02, 0, 0, -OA, 0, .027, .021, .02); c(0, 0, -OA + .02, 0, 0, -OA - .015, -.008, .025, .024, .02); // Ellbogen
  c(1, -.009, -OA, -.002, -.013, HY + .02, 0, .0175, .0125, .016); c(1, .011, -OA, .004, .014, HY + .02, .002, .0165, .0115, .016); c(1, 0, -OA - .05, .008, 0, -OA - .20, .004, .020, .012, .03); // Elle, Speiche, Muskel
  c(2, -.012, HY + .012, 0, .013, HY + .012, 0, .0165, .0155, .014); for (let i = 0; i < 4; i++) { const f = FI[i]; c(2, f[0] * .42, HY - .008, -.001, f[0], HY + f[1], f[2], .0130, .0108, .013); c(2, f[0] * .4, HY - .02, -.012, f[0], HY + f[1] + .004, -.0095, .0030, .0036, .007); } c(2, .020, HY - .022, .010, .034, HY - .050, .012, .016, .012, .014); c(2, -.022, HY - .03, .009, -.030, HY - .07, .008, .011, .010, .014);
  FI.forEach((f, i) => { const d = i === 4; let y = HY + f[1]; const r = f[4]; f[3].forEach((l, j) => { const a = r * [1, .88, .76][j], b = r * [.84, .72, .42][j]; c(3 + i * 3 + j, f[0], y, f[2], f[0], y - l, f[2], a, b, .006); c(3 + i * 3 + j, f[0], y, f[2] - .0015, f[0], y - .003, f[2] - .0015, a * 1.20, a * 1.16, .005); if (j === 2) c(3 + i * 3 + 2, f[0], y - l * .55, f[2] - r * .42, f[0], y - l * 1.34, f[2] - r * .05, r * .40, r * .12, .0022); y -= l; }); if (d) return; });
  return K;
}
function sdf(K, x, y, z, w) { // weiche Vereinigung, w bekommt die zwei stärksten Knochen
  let d = 1e9, b0 = 0, d0 = 1e9, b1 = 0, d1 = 1e9; for (const k of K) { const ax = x - k[1], ay = y - k[2], az = z - k[3], bx = k[4] - k[1], by = k[5] - k[2], bz = k[6] - k[3], h = clamp((ax * bx + ay * by + az * bz) / (bx * bx + by * by + bz * bz || 1e-9), 0, 1), q = Math.hypot(ax - bx * h, ay - by * h, az - bz * h) - (k[7] + (k[8] - k[7]) * h), s = k[9]; const m = clamp(.5 + .5 * (d - q) / s, 0, 1); d = d + (q - d) * m - s * m * (1 - m); if (w) { if (q < d0) { if (k[0] !== b0) { b1 = b0; d1 = d0; } b0 = k[0]; d0 = q; } else if (q < d1 && k[0] !== b0) { b1 = k[0]; d1 = q; } } }
  if (w) { w[0] = b0; w[1] = b1; const t = clamp(.5 - (d1 - d0) / .022, 0, .5); w[2] = 1 - t; } return d;
}
// Oberfläche aus dem Feld holen (Surface Nets), nur dort rechnen, wo sie verläuft
function netz(K, lo, hi, s, P, N, C, I, WB, WG) {
  const n = lo.map((a, i) => Math.ceil((hi[i] - a) / s) + 1), [nx, ny, nz] = n, F = new Float32Array(nx * ny * nz).fill(1), B = 6, id = (i, j, k) => i + nx * (j + ny * k), NAH = new Map(), roh = (Q, x, y, z) => { const f = sdf(Q, x, y, z); return f > .02 ? f : f - (vn(x * 210, y * 120, z * 210) - .5) * .0016 - (vn(x * 70, y * 24, z * 70) - .5) * .0032; };
  // je Block nur die Knochen, die dort überhaupt etwas ausmachen
  const D = K.map(() => 0), rad = s * B * .87; for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const x = lo[0] + (i + B / 2) * s, y = lo[1] + (j + B / 2) * s, z = lo[2] + (k + B / 2) * s; let m = 1e9; K.forEach((q, n) => { D[n] = sdf([q], x, y, z); m = Math.min(m, D[n]); }); if (m > rad + .034) continue; const Q = K.filter((q, n) => D[n] < m + 2 * rad + .045), d = sdf(Q, x, y, z), I1 = Math.min(nx, i + B), J1 = Math.min(ny, j + B), K1 = Math.min(nz, k + B); if (Math.abs(d) > rad + .006) { if (d < 0) for (let c = k; c < K1; c++) for (let b = j; b < J1; b++) for (let a = i; a < I1; a++) F[id(a, b, c)] = -1; continue; }
    NAH.set(id(i, j, k), Q); for (let c = k; c < K1; c++) for (let b = j; b < J1; b++) for (let a = i; a < I1; a++) F[id(a, b, c)] = roh(Q, lo[0] + a * s, lo[1] + b * s, lo[2] + c * s); }
  const M = new Map(), w = [0, 0, 0], e = .0012;
  const ecke = (i, j, k) => { const q = id(i, j, k), h = M.get(q); if (h !== undefined) return h; let x = 0, y = 0, z = 0, m = 0; const f = (a, b, c) => F[id(i + a, j + b, k + c)]; for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) { let u = f(0, a, b), v = f(1, a, b); if (u < 0 !== v < 0) { x += u / (u - v); y += a; z += b; m++; } u = f(a, 0, b); v = f(a, 1, b); if (u < 0 !== v < 0) { x += a; y += u / (u - v); z += b; m++; } u = f(a, b, 0); v = f(a, b, 1); if (u < 0 !== v < 0) { x += a; y += b; z += u / (u - v); m++; } } if (!m) m = 1;
    x = lo[0] + (i + x / m) * s; y = lo[1] + (j + y / m) * s; z = lo[2] + (k + z / m) * s; const L = NAH.get(id(i - i % B, j - j % B, k - k % B)) || K; let gx = roh(L, x + e, y, z) - roh(L, x - e, y, z), gy = roh(L, x, y + e, z) - roh(L, x, y - e, z), gz = roh(L, x, y, z + e) - roh(L, x, y, z - e); const l = Math.hypot(gx, gy, gz) || 1; const v = P.length / 3; P.push(x, y, z); N.push(gx / l, gy / l, gz / l); sdf(L, x, y, z, w); WB.push(w[0], w[1]); WG.push(w[2]);
    // Farbe: tote, fleckige Haut, Ruß zum Arm hin, dunkle Kuppen und Nägel
    const r = y - HY, fl = vn(x * 46, y * 30, z * 46), ad = vn(x * 160, y * 34, z * 160), ff = w[0] >= 3 ? (w[0] % 3) / 2 : 0; let h1 = (.62 + .55 * fl) * (.80 + .35 * ad); const ru = clamp(r / .5, 0, 1) * .55 + clamp(vn(x * 24 + 5, y * 13, z * 24) - .5, 0, 1) * .9 + ff * .42; h1 *= 1 - .72 * clamp(ru, 0, 1); C.push(.250 * h1, .196 * h1 * (1 - .10 * ad), .148 * h1 * (1 - .12 * ad), .62 + .2 * fl - .12 * ff); M.set(q, v); return v; };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const a = F[id(i, j, k)] < 0; const Q = (b, p, q, r, t) => { if (a === b < 0) return; const A = [ecke(...p), ecke(...q), ecke(...r), ecke(...t)]; if (a) I.push(A[0], A[1], A[2], A[0], A[2], A[3]); else I.push(A[0], A[2], A[1], A[0], A[3], A[2]); }; Q(F[id(i + 1, j, k)], [i, j - 1, k - 1], [i, j, k - 1], [i, j, k], [i, j - 1, k]); Q(F[id(i, j + 1, k)], [i - 1, j, k - 1], [i - 1, j, k], [i, j, k], [i, j, k - 1]); Q(F[id(i, j, k + 1)], [i - 1, j - 1, k], [i, j - 1, k], [i, j, k], [i - 1, j, k]); }
}
function bau() {
  const K = kapseln(), mach = (fn) => { const P = [], N = [], C = [], I = [], B = [], G = []; fn(P, N, C, I, B, G); return { P: new Float32Array(P), N: new Float32Array(N), C: new Float32Array(C), I, B: new Uint8Array(B), G: new Float32Array(G) }; };
  const hand = (...a) => netz(K, [-.075, HY - .32, -.05], [.075, HY + .045, .05], .0034, ...a), arm = (...a) => netz(K.filter((k) => k[0] < 3), [-.06, HY + .03, -.06], [.06, .035, .06], .0068, ...a);
  return { hand: mach(hand), alles: mach((...a) => { hand(...a); arm(...a); }) };
}
const L0 = [new V(0, 0, 0), new V(0, -OA, 0), new V(0, HY, 0)];
export class Klaue {
  // arm: ganzer Arm ab Schulter, sonst nur die Hand (Ursprung = Handgelenk)
  constructor(mat, arm = true) {
    NETZ ??= bau(); const Z = this.Z = arm ? NETZ.alles : NETZ.hand, g = this.geo = new THREE.BufferGeometry(); this.arm = arm; g.setAttribute('position', new THREE.BufferAttribute(Z.P.slice(), 3)); g.setAttribute('normal', new THREE.BufferAttribute(Z.N.slice(), 3)); g.setAttribute('color', new THREE.BufferAttribute(Z.C, 4)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(Z.P.length / 3 * 2), 2)); g.setIndex(Z.I);
    this.m = new THREE.Mesh(g, mat); this.m.frustumCulled = false; this.M = [...Array(NB)].map(() => new THREE.Matrix4()); this.R = [...Array(NB)].map(() => ({ x: 0, y: 0, z: 0 })); this.hoch = 0; this.grip(0, 0);
    this.L = [...L0]; FI.forEach((f) => { let y = HY + f[1]; for (const l of f[3]) { this.L.push(new V(f[0], y, f[2])); y -= l; } });
  }
  // k: 0 gestreckt, 1 gekrallt. un: Unruhe
  grip(k, t, un = 0, spreiz = 1) { for (let i = 0; i < 5; i++) { const d = i === 4, z = Math.sin(t * 2.7 + i * 1.7) * .05 + Math.sin(t * 9 + i * 2.3) * .09 * un, q = clamp(k + z, -.15, 1.2), [a, b, c] = [this.R[3 + i * 3], this.R[4 + i * 3], this.R[5 + i * 3]]; a.x = -(d ? .25 + .45 * q : .10 + .95 * q); a.z = d ? .72 - .35 * q : (1.5 - i) * -.15 * spreiz * (1 - q * .6); a.y = d ? -.7 : 0; b.x = -(d ? .20 + .5 * q : .22 + 1.20 * q); c.x = -(d ? .15 + .6 * q : .16 + .75 * q); } }
  // Gelenke zu Matrizen, dann jeden Punkt mit zwei Knochen mitnehmen. Was über dem Loch liegt (y > 0), verschwindet darin
  biege() {
    const M = this.M, R = this.R, L = this.L, T = _t, q = _q, e = _e, eins = _s; const J = (i, p) => { const r = R[i], l = L[i]; q.setFromEuler(e.set(r.x, r.y, r.z, 'YXZ')); T.compose(_p.set(l.x - (p >= 0 ? L[p].x : 0), l.y - (p >= 0 ? L[p].y : 0) + (i ? 0 : this.hoch), l.z - (p >= 0 ? L[p].z : 0)), q, eins); if (p >= 0) M[i].multiplyMatrices(M[p], T); else M[i].copy(T); };
    if (this.arm) { J(0, -1); J(1, 0); J(2, 1); } else { const r = R[2]; M[2].makeRotationFromEuler(e.set(r.x, r.y, r.z, 'YXZ')); M[0].copy(M[2]); M[1].copy(M[2]); } for (let i = 0; i < 5; i++) { J(3 + i * 3, 2); J(4 + i * 3, 3 + i * 3); J(5 + i * 3, 4 + i * 3); }
    const { P, N, B, G } = this.Z, p = this.geo.attributes.position.array, n = this.geo.attributes.normal.array, E = M.map((m) => m.elements); for (let v = 0, a = 0; v < G.length; v++, a += 3) { const g = G[v]; let X = 0, Y = 0, Z = 0, U = 0, W = 0, Q = 0; for (let k = 0; k < 2; k++) { const w = k ? 1 - g : g; if (w < .002) continue; const b = B[v * 2 + k], m = E[b], l = L[b < 3 && !this.arm ? 2 : b], x = P[a] - l.x, y = P[a + 1] - l.y, z = P[a + 2] - l.z, i = N[a], j = N[a + 1], o = N[a + 2]; X += w * (m[0] * x + m[4] * y + m[8] * z + m[12]); Y += w * (m[1] * x + m[5] * y + m[9] * z + m[13]); Z += w * (m[2] * x + m[6] * y + m[10] * z + m[14]); U += w * (m[0] * i + m[4] * j + m[8] * o); W += w * (m[1] * i + m[5] * j + m[9] * o); Q += w * (m[2] * i + m[6] * j + m[10] * o); } if (this.arm && Y > -.01) { Y = -.01; X *= .5; Z *= .5; } p[a] = X; p[a + 1] = Y; p[a + 2] = Z; n[a] = U; n[a + 1] = W; n[a + 2] = Q; }
    this.geo.attributes.position.needsUpdate = this.geo.attributes.normal.needsUpdate = true;
  }
  // Handgelenk zu (y, z) führen, Ellbogen nach hinten. welt: Neigung der Hand (0 = hängt senkrecht)
  greif(y, z, welt, wack = 0) { const d = clamp(Math.hypot(y, z), .12, OA + UA - .004), a = Math.atan2(z, -y), i = Math.acos(clamp((OA * OA + d * d - UA * UA) / (2 * OA * d), -1, 1)), j = Math.acos(clamp((OA * OA + UA * UA - d * d) / (2 * OA * UA), -1, 1)), o = -(a - i), u = -(Math.PI - j); this.R[0].x = o; this.R[0].z = wack; this.R[1].x = u; this.R[2].x = -welt - o - u; }
  dispose() { this.geo.dispose(); }
}
const _t = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new V(1, 1, 1), _p = new V();
