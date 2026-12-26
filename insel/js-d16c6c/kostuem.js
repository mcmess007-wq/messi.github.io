// Urlaubskostüm fürs Hauptmenü: Blumenkette, Sonnenbrille auf der Stirn, Kokosnuss mit Strohhalm und Schirmchen
import * as THREE from '../lib/three.module.min.js';
import { Kit } from './kit.js';
import { LAY } from './tex.js';
import { bauGeo } from './bau.js';
import { TAU } from './util.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const FARBEN = [[2.6, .55, 1.15], [2.6, 1.85, .28], [2.5, 2.4, 2.25], [2.6, .95, .22], [2.6, .32, .42]];

function kette(k) { // Blüten rund um den Stamm, vorn tiefer als hinten, dazwischen Blätter
  const n = 30; for (let i = 0; i < n; i++) {
    const q = i / n * TAU + (k.r.f() - .5) * .06, tief = Math.cos(q), nah = 1 + (k.r.f() - .5) * .05, y = 1.335 - .125 * tief + (k.r.f() - .5) * .03; const p = V(Math.sin(q) * .335 * nah, y, tief * .345 * nah), a = V(Math.sin(q), .35 + tief * .15, tief).normalize(), u = V(Math.cos(q), 0, -Math.sin(q)), o = V().crossVectors(a, u).normalize(), dreh = k.r.f() * TAU, f = FARBEN[(i * 2 + (i % 7 ? 0 : 1)) % 5], R = .052 + k.r.f() * .012;
    const at = (w, r, h) => { const c = Math.cos(w) * r, s = Math.sin(w) * r; return p.clone().addScaledVector(u, c).addScaledVector(o, s).addScaledVector(a, h).toArray(); }; const N = a.toArray();
    for (let b = 0; b < 5; b++) { const w = dreh + b / 5 * TAU, t = f.map((x) => x * (.86 + k.r.f() * .22)), i0 = k.vert(at(w, .006, .010), N, .5, .5, LAY.stoff, t.map((x) => x * .62)); const A = [[-.50, .72, .016], [-.30, 1.0, .010], [.30, 1.0, .010], [.50, .72, .016]].map(([dw, r, h]) => k.vert(at(w + dw * 1.15, R * r, h), N, .5 + dw * .2, r * .3, LAY.stoff, t)); for (let j = 0; j < 3; j++) k.I.push(i0, A[j], A[j + 1]); }
    { const c = k.vert(at(0, 0, .024), N, .5, .5, LAY.stoff, [2.5, 1.7, .25]), E = []; for (let b = 0; b < 6; b++) E.push(k.vert(at(b / 6 * TAU, .012, .014), N, .5, .5, LAY.stoff, [2.1, 1.2, .15])); for (let b = 0; b < 6; b++) k.I.push(c, E[b], E[(b + 1) % 6]); }
    if (i % 2 === 0) for (const s of [-1, 1]) { const w = Math.PI / 2 * s + .5, g = [.42, 1.05, .30].map((x) => x * (.8 + k.r.f() * .4)), a0 = k.vert(at(w, .02, -.004), N, 0, 0, LAY.stoff, g), a1 = k.vert(at(w - .28, .068, .0), N, .1, .1, LAY.stoff, g), a2 = k.vert(at(w, .105, -.010), N, .2, .2, LAY.stoff, g), a3 = k.vert(at(w + .28, .068, .0), N, .1, .2, LAY.stoff, g); k.I.push(a0, a1, a2, a0, a2, a3); }
  }
}
function brille(k) { // hochgeschoben auf der Stirn, leicht nach hinten gekippt
  const ro = [2.7, .42, .62]; const lage = (x, y, z) => { const c = Math.cos(-.55), s = Math.sin(-.55); return [x, 2.005 + y * c - z * s, .285 + y * s + z * c]; };
  for (const s of [-1, 1]) { const m = 26, P = [], herz = (q) => { const x = Math.sin(q) * .088 * (1 + .10 * Math.cos(q * 2)), y = Math.cos(q) * .066 - .012 * Math.cos(q * 2); return [x * 1.05 + s * .112, y]; }; for (let i = 0; i <= m; i++) { const [x, y] = herz(i / m * TAU); P.push(lage(x, y, .012 - (x * x) * .9)); }
    k.tube(P, .0105, 7, 'stoff', { t: ro, v: 0 }); const c = k.vert(lage(s * .112, 0, .018), lage(0, 0, 1).map((v, i) => v - lage(0, 0, 0)[i]), .5, .5, LAY.metall, [.10, .13, .20]); const R = P.map((p, i) => { const [x, y] = herz(i / m * TAU); const n = V((x - s * .112) * 4, y * 4, 1).normalize(), q = lage(n.x, n.y, n.z), z0 = lage(0, 0, 0); return k.vert(p, q.map((v, j) => v - z0[j]), x * 2, y * 2, LAY.metall, [.07, .10, .17]); }); for (let i = 0; i < m; i++) { k.I.push(c, R[i], R[i + 1]); k.I.push(c, R[i + 1], R[i]); }
    k.tube([lage(s * .205, .02, -.03), [s * .285, 2.03, .16], [s * .318, 2.04, .02], [s * .312, 2.03, -.12]], .010, 6, 'stoff', { t: ro, v: 0 }); }
  k.tube([lage(-.030, .012, .012), lage(0, .024, .020), lage(.030, .012, .012)], .0095, 6, 'stoff', { t: ro, v: 0 });
}
function drink(k) { // Strohhalm geringelt, Schirmchen, Orangenscheibe; Nullpunkt in der Mitte der Nuss
  const S = [V(.012, .055, .01), V(-.018, .16, .02), V(-.030, .195, .024), V(-.085, .225, .03)]; for (let i = 0; i < 9; i++) { const t0 = i / 9, t1 = (i + 1) / 9, P = (t) => { const u = t * 3, j = Math.min(2, Math.floor(u)); return S[j].clone().lerp(S[j + 1], u - j).toArray(); }; k.cyl(P(t0), P(t1), .0062, .0062, 7, 'stoff', { t: i % 2 ? [2.7, 2.7, 2.6] : [2.6, .30, .32], v: 0, cap: 'stoff', capT: .3 }); }
  const M = [.050, .175, .0], n = 12, a = V(.42, .86, .28).normalize(), u = V(1, 0, 0).addScaledVector(a, -a.x).normalize(), o = V().crossVectors(a, u); k.cyl([.022, .045, 0], V(...M).addScaledVector(a, .012).toArray(), .0022, .0022, 5, 'stoff', { t: [1.6, 1.1, .6], v: 0 });
  for (const h of [0, 1]) { const top = k.vert(V(...M).addScaledVector(a, .010 - h * .002).toArray(), a.clone().multiplyScalar(h ? -1 : 1).toArray(), .5, .5, LAY.stoff, [2.4, .5, .9]); for (let i = 0; i < n; i++) { const E = [i, i + 1].map((j) => { const q = j / n * TAU, d = u.clone().multiplyScalar(Math.cos(q)).addScaledVector(o, Math.sin(q)), p = V(...M).addScaledVector(d, .072).addScaledVector(a, -.026); return k.vert(p.toArray(), d.multiplyScalar(.6).add(a).normalize().multiplyScalar(h ? -1 : 1).toArray(), Math.cos(q), Math.sin(q), LAY.stoff, i % 2 ? [2.6, .42, .85] : [2.6, 2.1, .5]); }); h ? k.I.push(top, E[1], E[0]) : k.I.push(top, E[0], E[1]); } }
  k.cyl([0, .060, 0], [0, .068, 0], .046, .046, 18, 'stoff', { t: [2.5, 2.45, 2.3], v: 0, cap: 'stoff', capT: [2.6, 2.55, 2.4] });
}
export class Kostuem {
  constructor(w, tung, mdl) {
    this.T = tung; const G = this.o = new THREE.Group(); G.matrixAutoUpdate = false; const netz = (f, s) => { const k = new Kit('kost', s); f(k); const m = new THREE.Mesh(bauGeo(k.data()), w.mat2); m.frustumCulled = false; m.layers.enable(1); m.layers.enable(2); return m; };
    G.add(netz(kette, 5), netz(brille, 2)); const D = this.d = new THREE.Group(); D.matrixAutoUpdate = false; const nuss = mdl.make('kokos'); nuss.scale.setScalar(1.05); D.add(nuss, netz(drink, 3)); this.weg(); tung.o.add(G, D);
  }
  weg() { this.o.visible = this.d.visible = false; }
  zeig() { this.o.visible = this.d.visible = true; }
  // nach T.update: Kette und Brille am Rumpf, Drink in der linken Hand, immer fast senkrecht
  update() { const T = this.T, r = T.rig, M = r.M[0]; this.o.matrix.copy(M); this.o.matrixWorldNeedsUpdate = true; const i = r.ix.Lhand, H = T.hand.L, p = r.P[i].clone().addScaledVector(H.hd, .125).addScaledVector(H.hx, .085).applyMatrix4(r.M[i]); this.d.matrix.makeRotationFromEuler(new THREE.Euler(.05, -.4, .10)).setPosition(p.x, p.y + .02, p.z); this.d.matrixWorldNeedsUpdate = true; }
}
