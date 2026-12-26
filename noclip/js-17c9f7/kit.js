// Kleiner Modell-Baukasten: Kästen mit Fasen, Zylinder, Rohre, Drehkörper -> eine Geometrie mit Farben.
import * as THREE from '../lib/three.module.min.js';
const V = THREE.Vector3;
export class Kit {
  constructor() { this.P = []; this.N = []; this.C = []; this.I = []; this.UV = []; this.m = new THREE.Matrix4(); this.st = []; }
  push(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) { this.st.push(this.m.clone()); this.m.multiply(new THREE.Matrix4().compose(new V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new V(s, s, s))); return this; }
  pop() { this.m = this.st.pop(); return this; }
  add(g, c = [1, 1, 1], r = .5) { // BufferGeometry einfügen; c Farbe (linear), r Rauheit
    const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, b = this.P.length / 3, nm = new THREE.Matrix3().getNormalMatrix(this.m), a = new V();
    for (let i = 0; i < p.count; i++) { a.fromBufferAttribute(p, i).applyMatrix4(this.m); this.P.push(a.x, a.y, a.z); a.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); this.N.push(a.x, a.y, a.z); const k = typeof c === 'function' ? c(p.getX(i), p.getY(i), p.getZ(i)) : c; this.C.push(k[0], k[1], k[2], k[3] ?? r); this.UV.push(u ? u.getX(i) : 0, u ? u.getY(i) : 0); }
    if (g.index) for (let i = 0; i < g.index.count; i++) this.I.push(b + g.index.getX(i)); else for (let i = 0; i < p.count; i++) this.I.push(b + i); g.dispose(); return this;
  }
  // Kasten mit abgeschrägten Kanten
  box(w, h, d, x, y, z, c, r = .5, bev = Math.min(w, h, d) * .08) {
    const g = new THREE.BufferGeometry(), P = [], N = [], I = [], hx = w / 2, hy = h / 2, hz = d / 2, b = Math.min(bev, hx * .9, hy * .9, hz * .9);
    const q = (pts) => { const s = P.length / 3; const e1 = new V().subVectors(pts[1], pts[0]), e2 = new V().subVectors(pts[pts.length - 1], pts[0]), n = e1.cross(e2).normalize(); const cc = new V(); pts.forEach((p) => cc.add(p)); if (n.dot(cc) < 0) { n.negate(); pts = [pts[0], ...pts.slice(1).reverse()]; } for (const p of pts) { P.push(p.x, p.y, p.z); N.push(n.x, n.y, n.z); } for (let i = 1; i < pts.length - 1; i++) I.push(s, s + i, s + i + 1); };
    const X = hx - b, Y = hy - b, Z = hz - b, v = (a, e, f) => new V(a, e, f);
    for (const s of [1, -1]) { q([v(s * hx, -Y, -Z), v(s * hx, Y, -Z), v(s * hx, Y, Z), v(s * hx, -Y, Z)]); q([v(-X, s * hy, -Z), v(X, s * hy, -Z), v(X, s * hy, Z), v(-X, s * hy, Z)]); q([v(-X, -Y, s * hz), v(X, -Y, s * hz), v(X, Y, s * hz), v(-X, Y, s * hz)]); }
    if (b > .0004) { for (const s of [1, -1]) for (const t of [1, -1]) { q([v(s * hx, t * Y, -Z), v(s * hx, t * Y, Z), v(s * X, t * hy, Z), v(s * X, t * hy, -Z)]); q([v(s * hx, -Y, t * Z), v(s * hx, Y, t * Z), v(s * X, Y, t * hz), v(s * X, -Y, t * hz)]); q([v(-X, s * hy, t * Z), v(X, s * hy, t * Z), v(X, s * Y, t * hz), v(-X, s * Y, t * hz)]); for (const u of [1, -1]) q([v(s * hx, t * Y, u * Z), v(s * X, t * hy, u * Z), v(s * X, t * Y, u * hz)]); } }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); this.push(x, y, z); this.add(g, c, r); return this.pop();
  }
  cyl(r1, r2, h, x, y, z, c, r = .5, seg = 18, rx = 0, rz = 0, open = false) { this.push(x, y, z, rx, 0, rz); this.add(new THREE.CylinderGeometry(r1, r2, h, seg, 1, open), c, r); return this.pop(); }
  sph(rad, x, y, z, c, r = .5, sx = 1, sy = 1, sz = 1, seg = 16) { const g = new THREE.SphereGeometry(rad, seg, Math.round(seg * .7)); g.scale(sx, sy, sz); g.computeVertexNormals(); this.push(x, y, z); this.add(g, c, r); return this.pop(); }
  lathe(pts, x, y, z, c, r = .5, seg = 24, rx = 0, rz = 0) { const g = new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), seg); this.push(x, y, z, rx, 0, rz); this.add(g, c, r); return this.pop(); }
  tube(pts, rad, c, r = .5, seg = 24, rs = 7, closed = false) { this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new V(...p)), closed), seg, rad, rs, closed), c, r); return this; }
  coil(a, b, turns, R, rad, c, sag = 0, r = .4) { // Spiralkabel
    const A = new V(...a), B = new V(...b), d = new V().subVectors(B, A), up = Math.abs(d.clone().normalize().y) > .9 ? new V(1, 0, 0) : new V(0, 1, 0), s = new V().crossVectors(d, up).normalize(), t = new V().crossVectors(s, d).normalize(), P = [], n = turns * 9; for (let i = 0; i <= n; i++) { const u = i / n, an = u * turns * Math.PI * 2, k = Math.min(1, Math.min(u, 1 - u) * 12); const p = A.clone().addScaledVector(d, u); p.y -= sag * 4 * u * (1 - u); p.addScaledVector(s, Math.cos(an) * R * k).addScaledVector(t, Math.sin(an) * R * k); P.push([p.x, p.y, p.z]); } return this.tube(P, rad, c, r, n, 5); }
  ring(R, rad, x, y, z, c, r = .4, rx = 0, ry = 0, seg = 28) { this.push(x, y, z, rx, ry); this.add(new THREE.TorusGeometry(R, rad, 9, seg), c, r); return this.pop(); }
  plane(w, h, x, y, z, c, r = .5, rx = 0, ry = 0, rz = 0) { this.push(x, y, z, rx, ry, rz); this.add(new THREE.PlaneGeometry(w, h), c, r); return this.pop(); }
  build() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 4)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.UV, 2)); g.setIndex(this.I); g.computeBoundingSphere(); return g; }
}
// Hilfsfarben (linear)
export const lin = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
