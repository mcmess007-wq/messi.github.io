// Weniger Arbeit für die Grafikkarte: Steine von weitem gröber, Häuser aus der Ferne ohne Kleinteile, Kleinkram nur in der Nähe
import * as THREE from '../lib/three.module.min.js';
// Netz vergröbern: Punkte je Würfelzelle zusammenlegen (n Zellen auf der längsten Seite)
export function grob(g, n) {
  const P = g.attributes.position, N = g.attributes.normal, I = g.index, b = new THREE.Box3().setFromBufferAttribute(P), s = b.getSize(new THREE.Vector3()), z = Math.max(s.x, s.y, s.z) / n, K = new Map(), A = [], id = new Uint32Array(P.count);
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), q = P.getZ(i), k = Math.floor((x - b.min.x) / z) + 97 * (Math.floor((y - b.min.y) / z) + 97 * Math.floor((q - b.min.z) / z)); let e = K.get(k); if (e === undefined) { K.set(k, e = A.length); A.push([0, 0, 0, 0, 0, 0, 0]); } id[i] = e; const a = A[e]; a[0] += x; a[1] += y; a[2] += q; a[3] += N.getX(i); a[4] += N.getY(i); a[5] += N.getZ(i); a[6]++; }
  const p = new Float32Array(A.length * 3), m = new Float32Array(A.length * 3); A.forEach((a, i) => { const l = Math.hypot(a[3], a[4], a[5]) || 1; for (let k = 0; k < 3; k++) { p[i * 3 + k] = a[k] / a[6]; m[i * 3 + k] = a[3 + k] / l; } });
  const J = [], da = new Set(); for (let i = 0; i < I.count; i += 3) { const a = id[I.getX(i)], c = id[I.getX(i + 1)], d = id[I.getX(i + 2)]; if (a === c || c === d || a === d) continue; const k = [a, c, d].sort((u, v) => u - v).join(); if (da.has(k)) continue; da.add(k); J.push(a, c, d); }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.BufferAttribute(p, 3)); o.setAttribute('normal', new THREE.BufferAttribute(m, 3)); o.setIndex(J); o.boundingSphere = g.boundingSphere; return o;
}
// Flächen nach Größe sortieren, große zuerst. Gibt eine Funktion zurück: wie viele Indizes gehören zu Flächen ab dieser Größe (Meter)
export function nachGroesse(g) {
  const I = g.index, P = g.attributes.position, F = new Int32Array(P.count).map((_, i) => i), find = (a) => { while (F[a] !== a) a = F[a] = F[F[a]]; return a; };
  const X = I.array; for (let i = 0; i < X.length; i += 3) { const a = find(X[i]); F[find(X[i + 1])] = a; F[find(X[i + 2])] = a; }
  const A = new Float32Array(P.count), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); for (let i = 0; i < X.length; i += 3) { a.fromBufferAttribute(P, X[i]); b.fromBufferAttribute(P, X[i + 1]).sub(a); c.fromBufferAttribute(P, X[i + 2]).sub(a); A[find(X[i])] += b.cross(c).length() / 2; }
  const T = Array.from({ length: X.length / 3 }, (_, i) => [Math.sqrt(A[find(X[i * 3])]), i]).sort((u, v) => v[0] - u[0] || u[1] - v[1]); const Y = new X.constructor(X.length); T.forEach(([, i], k) => { Y[k * 3] = X[i * 3]; Y[k * 3 + 1] = X[i * 3 + 1]; Y[k * 3 + 2] = X[i * 3 + 2]; }); X.set(Y);
  return (m) => { let l = 0, r = T.length; while (l < r) { const q = (l + r) >> 1; if (T[q][0] >= m) l = q + 1; else r = q; } return l * 3; };
}
// Großes Netz in Kacheln zerlegen (gemeinsame Punkte, eigene Dreieckslisten), damit nur die sichtbaren gezeichnet werden
export function kacheln(m, z) {
  const g = m.geometry, P = g.attributes.position, X = g.index.array, K = new Map(); for (let i = 0; i < X.length; i += 3) { const k = Math.floor(P.getX(X[i]) / z) + 1000 * Math.floor(P.getZ(X[i]) / z); let l = K.get(k); if (!l) K.set(k, l = []); l.push(X[i], X[i + 1], X[i + 2]); }
  return [...K.values()].map((l) => { const h = new THREE.BufferGeometry(); for (const k in g.attributes) h.setAttribute(k, g.attributes[k]); h.setIndex(new THREE.BufferAttribute(new X.constructor(l), 1)); const b = new THREE.Box3(), v = new THREE.Vector3(); for (const i of l) b.expandByPoint(v.fromBufferAttribute(P, i)); h.boundingSphere = b.getBoundingSphere(new THREE.Sphere()); const q = new THREE.Mesh(h, m.material); q.layers.mask = m.layers.mask; q.name = m.name; q.matrixAutoUpdate = false; q.updateMatrixWorld(true); return q; });
}
// Haus: aus der Ferne und im Schatten nur Flächen ab einer gewissen Größe zeichnen
export function haus(m, U) {
  const g = m.geometry, f = nachGroesse(g), alle = g.index.count, S = g.boundingSphere, [a, b, c, d] = [.2, .3, .5, .7].map(f);
  m.onBeforeRender = (r, sc, cam) => { const C = U.uCam.value, w = Math.hypot(C.x - S.center.x, C.y - S.center.y, C.z - S.center.z) - S.radius * .8, z = cam.projectionMatrix.elements[5] || 1; let n = alle; if (U.uPass.value > .5) n = cam.layers.mask & 4 ? c : a; else { const k = w * 1.66 / z; if (k > 100) n = d; else if (k > 62) n = c; else if (k > 32) n = b; } g.setDrawRange(0, n); };
}
// Kleinkram: je nach Abstand und Größe weglassen, auch im Schatten. Läuft reihum, ein paar Teile je Bild
export class Kleinkram {
  constructor(sc) { this.L = []; this.i = 0; const v = new THREE.Vector3(); sc.traverse((m) => { if (!m.isMesh || m.isSkinnedMesh || m.geometry.isInstancedBufferGeometry || !m.frustumCulled || m.layers.mask !== 7 || m.name.startsWith('bau_')) return; const g = m.geometry, n = (g.index ? g.index.count : g.attributes.position.count) / 3; if (n < 250) return; if (!g.boundingSphere) g.computeBoundingSphere(); m.updateWorldMatrix(true, false); this.L.push({ m, r: g.boundingSphere.radius * m.getWorldScale(v).x, n }); }); }
  update(C, zoom, far) { const L = this.L, v = this.v ??= new THREE.Vector3(), N = Math.min(L.length, 14); for (let k = 0; k < N; k++) { const q = L[this.i = (this.i + 1) % L.length], m = q.m; v.copy(m.geometry.boundingSphere.center).applyMatrix4(m.matrixWorld); const d = v.distanceTo(C) - q.r, r = q.r; m.layers.mask = (d < Math.max(24, r * 170) * far * zoom || r > 3 ? 1 : 0) | (d < 26 ? 2 : 0) | (r > .7 && d < 85 ? 4 : 0); } }
}
