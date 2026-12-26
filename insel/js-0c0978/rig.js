// Figuren mit Knochen: Matrizen im Ruheraum verketten, Zwei-Knochen-IK, ein Material für Arme, Pilot und Tung Tung Tung Sahur
import * as THREE from '../lib/three.module.min.js';
import { b64 } from './util.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const A = V(), B = V(), C = V(), D = V(), M1 = new THREE.Matrix4(), M2 = new THREE.Matrix4(), Q = new THREE.Quaternion();

export const SKIN_V = /* glsl */`in vec4 aJ, aWt; uniform vec4 uB[NB*3]; out vec3 vP, vN; out vec2 vU; out vec3 vO; out vec4 vX;
#ifdef FACE
in vec3 aM; in vec4 aX; uniform vec4 uMo;
#endif
void main(){ vec3 p = position, n = normal.xyz; vO = position; vX = vec4(1.);
#ifdef FACE
 p += aM*uMo.x; vX = aX; float bz = uMo.y*smoothstep(.55, 2.1, p.y); p.x += sin(bz)*(p.y - .55)*.5*step(.55, p.y)*aX.w; p.z += uMo.z*pow(max(p.y - .6, 0.), 2.)*.22*aX.w; { float sq = uMo.w*aX.w; p.y = mix(p.y, .6 + (p.y - .6)*(1. + sq), step(.6, p.y)); p.xz *= 1. - sq*.5*aX.w*step(.6, p.y); }
#endif
 vec4 r0 = vec4(0.), r1 = r0, r2 = r0; ivec4 j = ivec4(aJ + .5)*3; for(int i = 0; i < 4; i++){ float w = aWt[i]; if(w <= 0.) continue; r0 += uB[j[i]]*w; r1 += uB[j[i] + 1]*w; r2 += uB[j[i] + 2]*w; }
 vec4 q = vec4(p, 1.); vec4 w = modelMatrix*vec4(dot(r0, q), dot(r1, q), dot(r2, q), 1.); vP = w.xyz; vN = mat3(modelMatrix)*vec3(dot(r0.xyz, n), dot(r1.xyz, n), dot(r2.xyz, n)); vU = uv; proj(vP);
#ifdef VIEW
 nah();
#endif
}`;
const FS = /* glsl */`in vec3 vP, vN, vO; in vec2 vU; in vec4 vX; uniform sampler2D tC, tN; uniform float uRk, uDyn; uniform vec3 uTint; void main(){ if(uPass > .5){ oC = vec4(1.); return; } vec3 c = texture(tC, vU).rgb*uTint, q = texture(tN, vU).rgb; vec3 n = bump(normalize(vN), vP, vU, q.rg*2.-1.); vec3 o = lit(vP, n, c, clamp(q.b*uRk, .2, 1.), 0., 1., .04, 1.4);
#ifdef VIEW
 oC = vec4(o, 0.);
#else
 oC = vec4(foggy(o, vP), uDyn);
#endif
}`;
export class Rig {
  // B: [{n, p, w:[x,y,z]}] Ruhelage. Matrizen M[i] bilden Ruhepunkte auf die aktuelle Pose ab
  constructor(bones) { this.b = bones; this.n = bones.length; this.ix = Object.fromEntries(bones.map((b, i) => [b.n, i])); this.P = bones.map((b) => V(...b.w)); this.M = bones.map(() => new THREE.Matrix4()); this.R = bones.map(() => null); this.set = new Uint8Array(this.n); this.arr = new Float32Array(this.n * 12); this.root = new THREE.Matrix4(); }
  begin() { this.set.fill(0); }
  // Drehung eines Knochens um seinen Ruhepunkt (Achsen im Ruheraum), dazu Verschiebung
  rot(name, q, t) { const i = typeof name === 'number' ? name : this.ix[name]; const p = this.P[i], M = this.M[i], pa = this.b[i].p; M1.makeRotationFromQuaternion(q); A.copy(p).applyMatrix4(M1); M1.setPosition(p.x - A.x + (t?.x || 0), p.y - A.y + (t?.y || 0), p.z - A.z + (t?.z || 0)); M.multiplyMatrices(pa < 0 ? this.root : this.M[pa], M1); this.set[i] = 1; return this; }
  euler(name, x, y, z, t) { return this.rot(name, Q.setFromEuler(new THREE.Euler(x, y, z, 'YXZ')), t); }
  up(i) { const pa = this.b[i].p; if (pa >= 0 && !this.set[pa]) this.up(pa); if (!this.set[i]) { this.M[i].copy(pa < 0 ? this.root : this.M[pa]); this.set[i] = 1; } }
  pos(name, out) { const i = typeof name === 'number' ? name : this.ix[name]; this.up(i); return out.copy(this.P[i]).applyMatrix4(this.M[i]); }
  // a→b→c auf Ziel t (Modellraum), pole: Richtung des Knicks; rc: Drehung der Hand/des Fußes (Quaternion im Modellraum, relativ zur Ruhelage)
  ik(a, b, c, t, pole, rc, stretch = 1.02, sh = null) {
    const ia = this.ix[a], ib = this.ix[b], ic = this.ix[c], pa = this.P[ia], pb = this.P[ib], pc = this.P[ic]; const par = this.b[ia].p; if (par >= 0) this.up(par); const S = sh ? V().copy(sh) : V().copy(pa).applyMatrix4(par < 0 ? this.root : this.M[par]); const l1 = pa.distanceTo(pb), l2 = pb.distanceTo(pc); const d = V().subVectors(t, S); let L = d.length(); const mx = (l1 + l2) * .9995; let k = 1; if (L > mx) { k = Math.min(stretch, L / mx); L = Math.min(L, mx * k); } L = Math.max(L, Math.abs(l1 - l2) + .001); d.normalize(); const L1 = l1 * k, L2 = l2 * k; const ca = THREE.MathUtils.clamp((L1 * L1 + L * L - L2 * L2) / (2 * L1 * L), -1, 1); const po = V().copy(pole).addScaledVector(d, -pole.dot(d)).normalize(); const E = V().copy(S).addScaledVector(d, L1 * ca).addScaledVector(po, L1 * Math.sqrt(1 - ca * ca)); const T = V().copy(S).addScaledVector(d, L);
    // Ruhe-Basis: Knochenrichtung und Knickrichtung
    const r1 = V().subVectors(pb, pa).normalize(), r2 = V().subVectors(pc, pb).normalize(); const rd = V().subVectors(pc, pa).normalize(); const rp = V().subVectors(pb, pa); rp.addScaledVector(rd, -rp.dot(rd)); if (rp.lengthSq() < 1e-7) rp.copy(pole); rp.normalize(); const rn = V().crossVectors(rd, rp).normalize(), nn = V().crossVectors(d, po).normalize();
    const bas = (dir, nor, m) => { A.copy(dir).normalize(); C.copy(nor).addScaledVector(A, -nor.dot(A)).normalize(); B.crossVectors(C, A); return m.makeBasis(A, B, C); }; const mk = (i, r, n0, d1, p0, p1) => { bas(d1, nn, M1); bas(r, rn, M2); M2.transpose(); M1.multiply(M2); if (k > 1) M1.scale(D.set(1, 1, 1)); A.copy(p0).applyMatrix4(M1); M1.setPosition(p1.x - A.x, p1.y - A.y, p1.z - A.z); this.M[i].copy(M1); this.set[i] = 1; };
    mk(ia, r1, rn, V().subVectors(E, S), pa, S); mk(ib, r2, rn, V().subVectors(T, E), pb, E); const c1 = this.M[ic]; if (rc) c1.makeRotationFromQuaternion(rc); else c1.extractRotation(this.M[ib]); A.copy(pc).applyMatrix4(c1); c1.setPosition(T.x - A.x, T.y - A.y, T.z - A.z); this.set[ic] = 1; return E;
  }
  end() { const a = this.arr; for (let i = 0; i < this.n; i++) { this.up(i); const e = this.M[i].elements, k = i * 12; a[k] = e[0]; a[k + 1] = e[4]; a[k + 2] = e[8]; a[k + 3] = e[12]; a[k + 4] = e[1]; a[k + 5] = e[5]; a[k + 6] = e[9]; a[k + 7] = e[13]; a[k + 8] = e[2]; a[k + 9] = e[6]; a[k + 10] = e[10]; a[k + 11] = e[14]; } }
}
export function skinGeo(j) {
  const n = j.nv, G = new THREE.BufferGeometry(), p = b64(j.p, Uint16Array), q = b64(j.q, Int8Array), u = b64(j.u, Uint16Array), P = new Float32Array(n * 3), N = new Int8Array(n * 4), W = new Float32Array(n * 2); for (let i = 0; i < n; i++) { for (let c = 0; c < 3; c++) P[i * 3 + c] = j.lo[c] + p[i * 3 + c] / 65535 * (j.hi[c] - j.lo[c]); let x = q[i * 2] / 127, y = q[i * 2 + 1] / 127, z = 1 - Math.abs(x) - Math.abs(y); const t = Math.max(-z, 0); x += x >= 0 ? -t : t; y += y >= 0 ? -t : t; const l = Math.hypot(x, y, z); N[i * 4] = x / l * 127; N[i * 4 + 1] = y / l * 127; N[i * 4 + 2] = z / l * 127; for (let c = 0; c < 2; c++) W[i * 2 + c] = j.ul[c] + u[i * 2 + c] / 65535 * (j.uh[c] - j.ul[c]); }
  G.setAttribute('position', new THREE.BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); G.setAttribute('uv', new THREE.BufferAttribute(W, 2)); G.setAttribute('aJ', new THREE.BufferAttribute(b64(j.j, Uint8Array), 4, false)); G.setAttribute('aWt', new THREE.BufferAttribute(b64(j.w, Uint8Array), 4, true)); G.setIndex(new THREE.BufferAttribute(b64(j.i, j.iw === 2 ? Uint16Array : Uint32Array), 1)); return G;
}
export function skinMat(gfx, rig, tex, o = {}) { const u = (value) => ({ value }); return gfx.mat({ side: o.two ? THREE.DoubleSide : THREE.FrontSide, d: { NB: rig.n, ...(o.view ? { VIEW: 1 } : {}), ...(o.d || {}) }, u: { uB: u(rig.arr), tC: u(tex.c), tN: u(tex.n), uRk: u(o.rk ?? 1), uDyn: u(o.dyn ?? .6), uTint: u(V(...(o.tint || [1, 1, 1]))), ...(o.u || {}) }, v: SKIN_V, f: o.f || FS }); }
