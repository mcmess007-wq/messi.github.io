// Fliegende Möwen für die Szenen, in denen sie jemanden mitnehmen
import * as THREE from '../lib/three.module.min.js';
import { Kit } from './kit.js';
import { bauGeo } from './bau.js';
import { LAY } from './tex.js';
import { mix, TAU } from './util.js';
// ---------- Möwen: Körper aus dem Modell, Flügel aus zwei Teilen, die schlagen. Weit weg reicht ein einfacher Umriss
let FG = null;
function fluegel() {
  if (FG) return FG; const W = [2.35, 2.35, 2.3], G = [1.05, 1.10, 1.18], S = [.16, .16, .17];
  const blatt = (n, L, t0, t1, rund) => { const k = new Kit(n, 5), N = 7, M = 5, id = []; for (let i = 0; i <= N; i++) { const q = i / N, x = L * q, tief = mix(t0, t1, q) * (rund ? Math.sqrt(Math.max(.02, 1 - (q * .98) ** 3)) : 1), vor = -.05 - (rund ? q * q * .10 : -q * .035); for (let j = 0; j <= M; j++) { const v = j / M, z = vor + v * tief, y = Math.sin(v * Math.PI) * .018 * (1 - q * .5) - v * v * .012; const c = rund && q > .62 ? S : v < .16 ? W : v > .84 ? W : G; id.push(k.vert([x, y, z], [0, 1, .1], q, v, LAY.stoff, c)); } } for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; k.I.push(a, a + 1, b, b, a + 1, b + 1); k.I.push(a, b, a + 1, b, b + 1, a + 1); } return bauGeo(k.data()); };
  const spiegel = (g) => { const h = g.clone(), p = h.attributes.position; h.attributes.position = p.clone(); for (let i = 0; i < p.count; i++) h.attributes.position.setX(i, -p.getX(i)); return h; };
  const a = blatt('fl0', .36, .25, .23, 0), b = blatt('fl1', .52, .23, .17, 1);
  const k = new Kit('fern', 3); k.cyl([0, .02, -.26], [0, .02, .06], .03, .075, 7, 'stoff', { t: W, v: 0, cap: 'stoff' }); k.cyl([0, .02, .06], [0, .01, .32], .075, .02, 7, 'stoff', { t: W, v: 0 }); for (const s of [-1, 1]) { const P = [[.04, 0, -.10], [.42, .20, -.12], [.92, .10, .02], [.42, .20, .10], [.04, 0, .12]].map(([x, y, z]) => [x * s, y, z]); const T = [W, G, S, G, W], i0 = P.map((p, i) => k.vert(p, [0, 1, 0], 0, 0, LAY.stoff, T[i])); for (const [x, y, z] of [[0, 1, 4], [1, 3, 4], [1, 2, 3]]) k.I.push(i0[x], i0[y], i0[z], i0[x], i0[z], i0[y]); }
  return FG = { a: [a, spiegel(a)], b: [b, spiegel(b)], fern: bauGeo(k.data()) };
}
export class Moewe {
  constructor(g, fern) {
    this.o = new THREE.Group(); this.ph = Math.random() * TAU; this.tempo = 9 + Math.random() * 4; this.auf = 1; const w = g.w, F = fluegel(), mat = w.mat2; if (fern) { this.f = new THREE.Mesh(F.fern, mat); this.o.add(this.f); return; }
    if (!Moewe.mats) Moewe.mats = new Map(); let m = Moewe.mats.get(w); const q = w.mdl.make('moewe', { dyn: .5, ...(m ? { mats: m } : {}) }); if (!m) Moewe.mats.set(w, q.mats); this.k = new THREE.Group(); q.position.set(0, -.27, 0); this.k.add(q); this.o.add(this.k); this.fl = [0, 1].map((i) => { const s = i ? -1 : 1, A = new THREE.Group(), B = new THREE.Group(); A.position.set(s * .055, .015, .02); A.add(new THREE.Mesh(F.a[i], mat)); B.position.set(s * .36, 0, 0); B.add(new THREE.Mesh(F.b[i], mat)); A.add(B); this.o.add(A); return [A, B, s]; });
  }
  // zu = angelegte Flügel (sitzt)
  schlag(tt, zu = 0) { const p = tt * this.tempo + this.ph, s = Math.sin(p), c = Math.sin(p - .9); if (this.f) { this.f.scale.y = .2 + s * 1.5; return; } this.k.rotation.x = mix(.95, 0, zu); this.k.position.y = zu ? 0 : -s * .02; for (const [A, B, k] of this.fl) { A.visible = zu < .6; A.rotation.z = k * (.12 + s * .72); B.rotation.z = k * (-.22 + c * .50); A.rotation.x = -c * .16; } }
}

