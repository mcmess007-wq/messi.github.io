// Verdeckung (occlusion culling): Strahlen von der Kamera durch den Grundriss. Zellen, die kein Strahl erreicht, liegen hinter Wänden, und was darin steht, wird nicht gezeichnet.
// Gerechnet wird nur mit Wänden vom Boden bis zur Decke, plus eine Zelle Rand. Im Zweifel wird also eher zu viel gezeichnet. Höchstens ein haarfeiner Spalt auf eine sehr weite Wand kann fehlen.
// 540 Strahlen rundum, dazwischen je drei weitere, wo zwei Nachbarn nicht dieselbe Fläche treffen (Türspalt, Ecke, weite Sicht)
const N_ST = 2160, FEIN = 4, WEIT = 70, CS = new Float32Array(N_ST * 2), TR = new Float32Array(N_ST);
for (let i = 0; i < N_ST; i++) { CS[i * 2] = Math.cos(i / N_ST * Math.PI * 2); CS[i * 2 + 1] = Math.sin(i / N_ST * Math.PI * 2); }

export class Sicht {
  constructor() { this.w = null; this.r = null; this.v = 0; this.alles = true; this.x = this.z = 1e9; }
  // Grundriss als Raster, nur neu, wenn sich Wände ändern
  karte(w, f) {
    if (this.w === w && this.r === w.rects && this.f === f.sdf) return; this.w = w; this.r = w.rects; this.f = f.sdf; this.x = 1e9; const W = this.W = f.W, px = this.px = w.S / W, B = this.B = new Uint8Array(W * W), m = (a) => ((a % W) + W) % W;
    for (const q of w.rects) for (let j = Math.ceil((q.z - q.hz + .015) / px - .5), j1 = (q.z + q.hz - .015) / px - .5; j <= j1; j++) for (let i = Math.ceil((q.x - q.hx + .015) / px - .5), i1 = (q.x + q.hx - .015) / px - .5; i <= i1; i++) B[m(j) * W + m(i)] = 1;
    this.Z = new Uint8Array(w.N * w.N); this.Za = new Uint8Array(w.N * w.N); this.nk = w.N / w.CH; this.K = new Uint8Array(this.nk * this.nk);
  }
  neu(w, f, x, y, z, aus) {
    this.karte(w, f); if (aus || y < w.y0 || y > w.H) { if (!this.alles) { this.alles = true; this.v++; } this.x = 1e9; return; }
    if (Math.abs(x - this.x) < .08 && Math.abs(z - this.z) < .08) return; this.x = x; this.z = z;
    const { B, W, px } = this, S = w.S, N = w.N, C = w.C, sdf = f.sdf, max = Math.min(WEIT, S * .72); x = w.wrap(x); z = w.wrap(z);
    if (B[Math.min(W - 1, (z / px) | 0) * W + Math.min(W - 1, (x / px) | 0)]) { if (!this.alles) { this.alles = true; this.v++; } return; } // Kamera steckt in einer Wand
    [this.Z, this.Za] = [this.Za, this.Z]; const Z = this.Z; Z.fill(0);
    // Alles in Rasterpunkten; am Rand der Welt geht es auf der anderen Seite weiter
    const c1 = px / C, x0 = x / px, z0 = z / px, tE = max / px, hin = 1.1 / px;
    const mark = (a, b) => { const i = Math.min(N - 1, a * c1 | 0), k = Math.min(N - 1, b * c1 | 0), c = k * N + i; if (Z[c] === 2) return; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const o = ((k + v + N) % N) * N + (i + u + N) % N; if (!Z[o]) Z[o] = 1; } Z[c] = 2; };
    mark(x0, z0);
    const strahl = (n) => {
      const dx = CS[n * 2], dz = CS[n * 2 + 1]; let t = .05 / px, a = x0 + dx * t, b = z0 + dz * t;
      for (;;) {
        if (a < 0) a += W; else if (a >= W) a -= W; if (b < 0) b += W; else if (b >= W) b -= W;
        const o = (b | 0) * W + (a | 0); mark(a, b); if (B[o] === 1 || t >= tE) break;
        const h = sdf[o]; let s = h > .17 ? (h - .1) / px : .07 / px; t += s;
        for (; s > hin; s -= hin) { a += dx * hin; b += dz * hin; if (a < 0) a += W; else if (a >= W) a -= W; if (b < 0) b += W; else if (b >= W) b -= W; mark(a, b); }
        a += dx * s; b += dz * s;
      }
      return TR[n] = Math.min(t, tE) * px;
    };
    for (let n = 0; n < N_ST; n += FEIN) strahl(n);
    // Eine glatte Wand ist in 1/Abstand fast gerade. Knickt es dort, oder ist die Wand weit weg, wird nachgelegt
    for (let n = 0; n < N_ST; n += FEIN) { const p = TR[(n + N_ST - FEIN) % N_ST], a = TR[n], b = TR[(n + FEIN) % N_ST], c = TR[(n + FEIN * 2) % N_ST], q = Math.min(a, b); if (q > 9 || Math.abs(1 / p - 2 / a + 1 / b) > .12 / q / q + .004 || Math.abs(1 / a - 2 / b + 1 / c) > .12 / q / q + .004) for (let i = 1; i < FEIN; i++) strahl(n + i); }
    let anders = this.alles; this.alles = false; const A = this.Za; if (!anders) for (let i = 0; i < Z.length; i++) if (!Z[i] !== !A[i]) { anders = true; break; }
    if (!anders) return; this.v++; const K = this.K, nk = this.nk, CH = w.CH; K.fill(0); for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) if (Z[k * N + i]) K[((k / CH) | 0) * nk + ((i / CH) | 0)] = 1;
  }
  // Ist von einem Kreis um (x, z) irgendetwas zu sehen?
  da(x, z, r) { if (this.alles) return true; const { Z } = this, { N, C } = this.w, i1 = Math.floor((x + r) / C), k1 = Math.floor((z + r) / C); for (let k = Math.floor((z - r) / C); k <= k1; k++) for (let i = Math.floor((x - r) / C); i <= i1; i++) if (Z[((k % N) + N) % N * N + ((i % N) + N) % N]) return true; return false; }
  stueck(k) { return this.alles || this.K[k] === 1; }
}
