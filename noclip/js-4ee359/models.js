// Fertige Möbelmodelle (Poly Haven, CC0): Geometrie aus JSON, Bilder als WebP.
import * as THREE from '../lib/three.module.min.js';
import { hole, bild } from './gfx.js';
const dec = (s, T) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new T(u.buffer); };
export class Models {
  constructor(gfx) { this.gfx = gfx; this.m = {}; this.t = {}; }
  async load(onStep) { this.J = await hole('assets/mdl/models.json'); onStep?.(.4); const F = new Set(); for (const k in this.J) for (const p of this.J[k].parts) for (const q of ['c', 'nm', 'orm']) if (p[q]) F.add(p[q]); let n = 0;
    await Promise.all([...F].map((f) => new Promise((ok) => bild('assets/mdl/' + f, (t) => { t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; this.t[f] = t; onStep?.(.4 + .6 * ++n / F.size); ok(); }, ok))));
    for (const k in this.J) for (const p of this.J[k].parts) if (p.c && this.t[p.c]) this.t[p.c].colorSpace = THREE.SRGBColorSpace; }
  // liefert [{geo, mat}] je Modell; Materialien werden wiederverwendet
  get(k, o = {}) {
    const id = k + (o.tint ? o.tint.join() : '') + (o.inst ? 'i' : ''); if (this.m[id]) return this.m[id]; const J = this.J[k], bb = J.bb;
    return this.m[id] = J.parts.map((p, n) => { let g = this.m['g' + k + n]; if (!g) { g = this.m['g' + k + n] = new THREE.BufferGeometry(); const q = dec(p.p, Uint16Array), P = new Float32Array(q.length), u = dec(p.u, Int16Array), U = new Float32Array(u.length), nn = dec(p.n, Int8Array), N = new Float32Array(nn.length); for (let i = 0; i < q.length; i++) { P[i] = bb[i % 3] + q[i] / 65535 * (bb[3 + i % 3] - bb[i % 3]); N[i] = nn[i] / 127; } for (let i = 0; i < u.length; i++) U[i] = u[i] / 32767 * p.um; g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setIndex(new THREE.BufferAttribute(dec(p.i, p.nv > 65535 ? Uint32Array : Uint16Array), 1)); g.computeBoundingSphere(); }
      const f = p.f || [1, 1, 1], t = o.tint || [1, 1, 1]; return { geo: g, mat: this.gfx.mats.prop({ map: this.t[p.c] || undefined, nrm: this.t[p.nm] || undefined, orm: this.t[p.orm] || undefined, tint: [f[0] * t[0], f[1] * t[1], f[2] * t[2]], rough: 1, spec: .5, alphaTest: !!p.a, side: p.a ? THREE.DoubleSide : THREE.FrontSide, inst: !!o.inst }) }; });
  }
  size(k) { const b = this.J[k].bb; return [b[3] - b[0], b[4] - b[1], b[5] - b[2]]; }
}
