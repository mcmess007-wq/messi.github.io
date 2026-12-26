// "Bacteria": hohes Wesen aus verschlungenen schwarzen Strängen. Körper prozedural gebaut, Bewegung per IK, jagt nach Gehör und Sicht.
import * as THREE from '../lib/three.module.min.js';
import { HEAD } from './materials.js';
import { rng, W } from './world.js';
const V = THREE.Vector3, v = (x, y, z) => new V(x, y, z);

const B = { pelvis: 0, spine: 1, chest: 2, neck: 3, head: 4, jaw: 5, uaL: 6, faL: 7, haL: 8, uaR: 9, faR: 10, haR: 11, thL: 12, shL: 13, ftL: 14, thR: 15, shR: 16, ftR: 17, fL: 18, fR: 23, N: 28 };
const REST = { pelvis: v(0, 1.30, 0), spine: v(0, 1.55, -.01), chest: v(0, 1.86, .0), neck: v(0, 2.16, .05), head: v(0, 2.34, .12), top: v(0, 2.62, .17),
  sh: v(.19, 2.05, 0), el: v(.27, 1.27, -.06), wr: v(.31, .48, .04), hip: v(.09, 1.27, 0), kn: v(.12, .67, .05), an: v(.12, .09, -.03), toe: v(.13, .02, .16) };
const UA = REST.sh.distanceTo(REST.el), FA = REST.el.distanceTo(REST.wr), TH = REST.hip.distanceTo(REST.kn), SH = REST.kn.distanceTo(REST.an);

const frame = (out, p, dir, ref) => { const y = _y.copy(dir).normalize(), x = _x.crossVectors(y, ref); if (x.lengthSq() < 1e-6) x.crossVectors(y, _f.set(.3, .1, 1)); x.normalize(); const z = _z.crossVectors(x, y); out.set(x.x, y.x, z.x, p.x, x.y, y.y, z.y, p.y, x.z, y.z, z.z, p.z, 0, 0, 0, 1); return out; };
const _x = v(), _y = v(), _z = v(), _f = v();

function buildGeo(seed = 5) {
  const r = rng(seed), P = [], N = [], AB = [], C = [], I = []; const R = REST, mir = (a, s) => v(a.x * s, a.y, a.z);
  const nz = (a, b) => Math.sin(a * 3.1 + b * 7.7) * .5 + Math.sin(a * 7.3 + b * 3.1) * .3 + Math.sin(a * 15.1 + b * 11.9) * .2;
  // Rohr durch Punkte; wf(i)->[boneA,boneB,w]; tf(u)->Dicke
  const tube = (pts, tf, wf, id, col, seg = 5) => { const n = pts.length, s0 = P.length / 3; let up = v(.31, .2, .93).normalize();
    for (let i = 0; i < n; i++) { const t = v().subVectors(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)]).normalize(); const a = v().crossVectors(t, up).normalize(), b = v().crossVectors(a, t).normalize(); up = b.clone().multiplyScalar(-1).cross(t).cross(t).length() ? b : b; const u = i / (n - 1), th = tf(u) * 1.16, w = wf(u, pts[i]);
      for (let q = 0; q < seg; q++) { const an = q / seg * Math.PI * 2, c = Math.cos(an), s = Math.sin(an), nx = a.x * c + b.x * s, ny = a.y * c + b.y * s, nz_ = a.z * c + b.z * s; const bump = 1 + .25 * nz(u * 9 + id, q * 1.3); P.push(pts[i].x + nx * th * bump, pts[i].y + ny * th * bump, pts[i].z + nz_ * th * bump); N.push(nx, ny, nz_); AB.push(w[0], w[1], w[2], id); const k = col ? col(u) : [.016, .014, .014, .33]; C.push(...k); }
      if (i) for (let q = 0; q < seg; q++) { const a0 = s0 + (i - 1) * seg + q, a1 = s0 + (i - 1) * seg + (q + 1) % seg, b0 = a0 + seg, b1 = a1 + seg; I.push(a0, a1, b0, a1, b1, b0); } } };
  // Kette mit weichen Gelenken: joints[], bones[], Radiusprofil
  const chain = (J, bones, n, prof, thick, opt = {}) => { const L = [0]; for (let i = 1; i < J.length; i++) L.push(L[i - 1] + J[i].distanceTo(J[i - 1])); const T = L[L.length - 1];
    const at = (s) => { let i = 1; while (i < J.length - 1 && s > L[i]) i++; const t = (s - L[i - 1]) / (L[i] - L[i - 1]); return [i - 1, t]; };
    for (let k = 0; k < n; k++) { const id = r() * 100, ph = r() * 6.28, tw = r.range(-1, 1) * (opt.twist ?? 2.2), rr = r.range(.35, 1.05), s0 = opt.full ? 0 : r.range(0, .12) * T, s1 = opt.full ? T : T * r.range(.86, 1.0), m = opt.m || 26, pts = [], th = thick * r.range(.55, 1.45);
      for (let i = 0; i <= m; i++) { const s = s0 + (s1 - s0) * i / m, [b, t] = at(s), c = v().lerpVectors(J[b], J[b + 1], t), u = s / T; const d = v().subVectors(J[b + 1], J[b]).normalize(), ax = v().crossVectors(d, v(0, 0, 1)); if (ax.lengthSq() < .01) ax.set(1, 0, 0); ax.normalize(); const bx = v().crossVectors(d, ax); const a = ph + tw * u + nz(u * 4, id) * .9, pr = prof(u), q = rr * (1 + .35 * nz(u * 6 + 3, id)); c.addScaledVector(ax, Math.cos(a) * pr[0] * q).addScaledVector(bx, Math.sin(a) * pr[1] * q); pts.push(c); }
      const wf = (u, p) => { const s = s0 + (s1 - s0) * u, [b, t] = at(s), len = L[b + 1] - L[b], z = Math.min(.09, len * .45); const dA = t * len, dB = (1 - t) * len; if (dB < z && b < bones.length - 1) return [bones[b], bones[b + 1], .5 * (1 - dB / z)]; if (dA < z && b > 0) return [bones[b], bones[b - 1], .5 * (1 - dA / z)]; return [bones[b], bones[b], 0]; };
      tube(pts, (u) => th * (opt.taper ? opt.taper(u) : (.55 + .45 * Math.sin(Math.PI * Math.min(1, u * 1.02)))), wf, id, opt.col, opt.seg || 5); } };
  // Rumpf
  chain([R.pelvis, R.spine, R.chest, R.neck], [B.pelvis, B.spine, B.chest], 30, (u) => { const w = u < .28 ? .10 - .14 * u : u < .75 ? .06 + (u - .28) * .29 : .196 - (u - .75) * .62; return [Math.max(.03, w), Math.max(.028, w * .62)]; }, .0125, { twist: 1.6, full: true, m: 30 });
  chain([R.pelvis, R.spine, R.chest, R.neck, R.head], [B.pelvis, B.spine, B.chest, B.neck], 6, () => [.018, .018], .021, { twist: 1, full: true, m: 34, seg: 6 });
  for (let k = 0; k < 9; k++) for (const s of [1, -1]) { const y = 1.62 + k * .053, w = .10 + .085 * Math.sin((k + 1) / 10 * Math.PI) + r() * .012, pts = []; for (let i = 0; i <= 14; i++) { const a = -.45 * Math.PI + i / 14 * Math.PI * (.86 + .1 * r()); pts.push(v(s * Math.cos(a) * w * 1.05, y - .07 * (i / 14) - .02 * r(), Math.sin(a) * w * .78 + .0)); } const b = y > 1.83 ? B.chest : B.spine; tube(pts, (u) => .0085 * (1.1 - .7 * u), () => [b, b, 0], k * 7 + s, (u) => [.030, .022, .018, .36]); }
  // Arme und Beine
  for (const s of [1, -1]) { const L = s > 0, m = (a) => mir(a, s);
    chain([m(v(.02, 1.96, -.03)), m(R.sh), m(R.el), m(R.wr)], [B.chest, L ? B.uaL : B.uaR, L ? B.faL : B.faR], 15, (u) => { const w = .016 + .030 * Math.pow(Math.sin(Math.min(1, u * 1.15) * Math.PI), .8) + (Math.abs(u - .55) < .05 ? .010 : 0); return [w, w]; }, .0088, { twist: 3.4, m: 34 });
    chain([m(v(.02, 1.42, 0)), m(R.hip), m(R.kn), m(R.an)], [B.pelvis, L ? B.thL : B.thR, L ? B.shL : B.shR], 15, (u) => { const w = .022 + .038 * Math.pow(Math.sin(Math.min(1, u * 1.1) * Math.PI), .9); return [w, w]; }, .0098, { twist: 2.6, m: 30 });
    for (let k = 0; k < 11; k++) { const a = (k - 5) * .17, pts = [], id = r() * 50; for (let i = 0; i <= 9; i++) { const u = i / 9; pts.push(v(s * R.an.x + Math.sin(a) * u * .20 + .01 * nz(u * 5, id), .09 * (1 - u) * (1 - u) + .008 + .02 * Math.sin(u * 3.1) * r(), R.an.z + Math.cos(a) * u * r.range(.19, .27))); } tube(pts, (u) => .010 * (1.15 - u), () => [L ? B.ftL : B.ftR, L ? B.ftL : B.ftR, 0], id); }
    // Hände: fünf lange Finger
    const h = m(R.wr), hb = L ? B.haL : B.haR, f0 = L ? B.fL : B.fR; for (let k = 0; k < 16; k++) { const id = r() * 60, f = k % 5, a = (f - 2) * .30, pts = []; for (let i = 0; i <= 5; i++) { const u = i / 5; pts.push(v(h.x + Math.sin(a) * u * .085 + .008 * nz(u * 4, id), h.y + .03 - u * .125, h.z + .012 * nz(u * 3, id + 4))); } tube(pts, () => .0075, () => [hb, hb, 0], id); }
    for (let f = 0; f < 5; f++) { const a = (f - 2) * .30, bx = h.x + Math.sin(a) * .085, by = h.y - .095, len = [.17, .27, .31, .28, .20][f]; for (let k = 0; k < 4; k++) { const id = r() * 60, pts = []; for (let i = 0; i <= 10; i++) { const u = i / 10; pts.push(v(bx + Math.sin(a) * u * len * .55 + .0065 * (1 - u) * nz(u * 4 + k, id), by - u * len * .92, h.z + .0065 * (1 - u) * nz(u * 5, id + 2) + u * u * .035)); } tube(pts, (u) => .0068 * (1.12 - u) * (Math.abs(u - .45) < .07 ? 1.35 : 1), () => [f0 + f, f0 + f, 0], id); } } }
  // Kopf: Käfig aus Strängen mit senkrechtem Schlund
  const H = R.head, hc = v(0, 2.47, .16); for (let k = 0; k < 34; k++) { const az = (k / 34) * 6.283 + r() * .12, id = r() * 80, pts = [], open = Math.abs(Math.sin(az / 2)) < .30; for (let i = 0; i <= 18; i++) { const u = i / 18, el = -1.45 + u * 2.95, q = 1 + .10 * nz(u * 5, id); let x = Math.sin(az) * Math.cos(el) * .112 * q, y = Math.sin(el) * .185 * q, z = Math.cos(az) * Math.cos(el) * .135 * q; if (z > .02) { const m = Math.max(0, 1 - Math.abs(y + .015) / .15); x += Math.sign(x || (k % 2 ? 1 : -1)) * m * .052 * Math.max(0, 1 - Math.abs(x) / .11); } y += .05 * Math.max(0, u - .8) * nz(id, 2); pts.push(v(hc.x + x, hc.y + y, hc.z + z - .03 * u)); }
    const s = Math.sin(az) > 0 ? 1 : -1; tube(pts, (u) => .0115 * (.7 + .5 * Math.sin(u * 3.1)), (u, p) => { const jaw = p.y < hc.y - .02 && p.z > hc.z; return jaw ? [B.jaw, B.head, .35] : [B.head, B.head, 0]; }, id, () => [.017, .014, .014, .28]); }
  for (let k = 0; k < 9; k++) { const id = r() * 90, a = r() * 6.28, pts = []; for (let i = 0; i <= 12; i++) { const u = i / 12; pts.push(v(hc.x + Math.cos(a + u * 5) * .09, hc.y + .12 + .05 * Math.sin(u * 6 + id) + u * .03, hc.z - .02 + Math.sin(a + u * 5) * .09)); } tube(pts, () => .007, () => [B.head, B.head, 0], id); }
  // Schlund: dunkles Fleisch und Nadelzähne
  { const pts = []; for (let i = 0; i <= 10; i++) pts.push(v(hc.x, hc.y - .15 + i * .029, hc.z + .015)); tube(pts, (u) => .066 * Math.sin(Math.PI * (.08 + u * .84)), () => [B.head, B.head, 0], 3, () => [.16, .018, .014, .14], 14); }
  { const pts = []; for (let i = 0; i <= 12; i++) pts.push(v(hc.x, hc.y - .185 + i * .0308, hc.z - .022)); tube(pts, (u) => .088 * Math.sin(Math.PI * (.05 + u * .90)), () => [B.head, B.head, 0], 3, () => [.030, .006, .006, .22], 14); }
  for (let k = 0; k < 64; k++) { const s = k % 2 ? 1 : -1, y = -.150 + (k / 64) * .285 + r() * .006, w = .050 * Math.max(.15, 1 - Math.abs(y + .015) / .15) + .004, l = r.range(.030, .082), a = v(hc.x + s * w, hc.y + y, hc.z + .108 - Math.abs(y) * .16), b = v(hc.x + s * (w - l * .82), hc.y + y - l * .30, hc.z + .118 - Math.abs(y) * .16 - l * .12), pts = [a, v().lerpVectors(a, b, .5).add(v(0, .003, .004)), b], jaw = y < -.02; tube(pts, (u) => .0046 * (1.02 - u), () => (jaw ? [B.jaw, B.head, .35] : [B.head, B.head, 0]), k, () => [.62, .55, .42, .16], 5); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aB', new THREE.Float32BufferAttribute(AB, 4)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); g.setIndex(I); return g;
}

const SK_V = `
precision highp float;
in vec3 position,normal; in vec4 aB,color; uniform mat4 uBn[28]; uniform mat4 viewMatrix,projectionMatrix; uniform float uTime,uWig,uSwell,uMouth; out vec3 vP,vN; out vec4 vC; out vec3 vL;
void main(){
  mat4 M=uBn[int(aB.x+.5)]*(1.-aB.z)+uBn[int(aB.y+.5)]*aB.z; vec3 p=position+normal*uSwell*.004;
  if(p.y>2.22&&p.z>.17&&abs(aB.w-3.)>.01){ float m=uMouth*max(0.,1.-abs(p.y-2.45)/.185)*smoothstep(.17,.24,p.z); p.x+=(p.x>=0.?1.:-1.)*m*.062; p.z-=m*.022; }
  vP=(M*vec4(p,1.)).xyz; vN=mat3(M)*normal; float t=floor(uTime*24.)/24.;
  vP+=normalize(vN)*sin(t*11.+aB.w*13.+position.y*24.)*.0035*uWig+vec3(sin(t*37.+aB.w*5.),sin(t*41.+aB.w*3.),sin(t*43.+aB.w*7.))*.0022*uWig;
  vC=color; vL=position; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
}`;
const SK_F = `${HEAD}
in vec4 vC; in vec3 vL; uniform float uFadeB,uGlow;
void main(){
  if(hash12(gl_FragCoord.xy+fract(uTime)*61.)>uFadeB) discard;
  vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N; vec3 q=vL*70.; vec3 b=vec3(sin(q.y+sin(q.x*1.7)),sin(q.z*1.3+q.x),sin(q.x*1.1+q.y*.7)); N=normalize(N+b*.10);
  vec3 col=lit(vP,N,N,vC.rgb,.30+vC.a*.6,vC.r>.2?.5:.16,.85,false); float nv=max(dot(N,normalize(uCam-vP)),0.); col+=eCol(volE(vP,-normalize(uCam-vP)*vec3(1.,.2,1.),vec2(0.)))*pow(1.-nv,3.)*.012; col+=vC.rgb*uGlow;
  outC=vec4(fog(col,vP),1.);
}`;

export class BacteriaBody {
  constructor(mats) {
    this.bones = [...Array(B.N)].map(() => new THREE.Matrix4()); this.inv = [...Array(B.N)].map(() => new THREE.Matrix4()); this.out = [...Array(B.N)].map(() => new THREE.Matrix4()); this.tw = 0;
    this.mat = mats.raw(SK_V, SK_F, { uBn: { value: this.out }, uWig: { value: 1 }, uSwell: { value: 0 }, uFadeB: { value: 1 }, uGlow: { value: 0 }, uMouth: { value: 0 } }, {}, { side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(BacteriaBody.G || (BacteriaBody.G = buildGeo()), this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 2;
    this.j = {}; this.setRest(); for (let i = 0; i < B.N; i++) this.inv[i].copy(this.bones[i]).invert();
    this.feet = [0, 1].map(() => ({ p: v(), from: v(), sw: false })); this.hands = [0, 1].map(() => ({ p: v(), from: v(), t: 1, tgt: v() })); this.phase = 0; this.yaw = 0; this.h = 1; this.lean = .12; this.mouth = 0; this.look = v(0, 1.6, 5); this.lookAmt = 0; this.first = true; this.run = 0; this.tq = v(); this.tqT = 0; this.reach = 0; this.reachP = v(); this.onStep = null;
  }
  limb(a, b, c, i0, i1, ref) { frame(this.bones[i0], a, _f.subVectors(b, a).clone(), ref); frame(this.bones[i1], b, _f.subVectors(c, b).clone(), ref); }
  setRest() { const R = REST, f = v(0, 0, 1), b = this.bones; frame(b[B.pelvis], R.pelvis, v().subVectors(R.spine, R.pelvis), f); frame(b[B.spine], R.spine, v().subVectors(R.chest, R.spine), f); frame(b[B.chest], R.chest, v().subVectors(R.neck, R.chest), f); frame(b[B.neck], R.neck, v().subVectors(R.head, R.neck), f); frame(b[B.head], R.head, v().subVectors(R.top, R.head), f); b[B.jaw].copy(b[B.head]);
    for (const s of [1, -1]) { const m = (a) => v(a.x * s, a.y, a.z), L = s > 0; this.limb(m(R.sh), m(R.el), m(R.wr), L ? B.uaL : B.uaR, L ? B.faL : B.faR, f); const hb = L ? B.haL : B.haR; frame(b[hb], m(R.wr), v(0, -1, 0), f); for (let k = 0; k < 5; k++) { const a = (k - 2) * .30, w = m(R.wr); frame(b[(L ? B.fL : B.fR) + k], v(w.x + Math.sin(a) * .085, w.y - .095, w.z), v(Math.sin(a) * .55, -.92, 0), f); } this.limb(m(R.hip), m(R.kn), m(R.an), L ? B.thL : B.thR, L ? B.shL : B.shR, f); frame(b[L ? B.ftL : B.ftR], m(R.an), v(0, 0, 1), v(0, 1, 0)); } }
  ik(a, t, l0, l1, pole, out) { const d = v().subVectors(t, a); let L = d.length(); const mx = (l0 + l1) * .995; if (L > mx) { d.multiplyScalar(mx / L); t.copy(a).add(d); L = mx; } L = Math.max(L, Math.abs(l0 - l1) + .02); d.normalize(); const c = (l0 * l0 + L * L - l1 * l1) / (2 * l0 * L), q = Math.acos(Math.max(-1, Math.min(1, c))); const n = v().copy(pole).addScaledVector(d, -pole.dot(d)).normalize(); return out.copy(a).addScaledVector(d, Math.cos(q) * l0).addScaledVector(n, Math.sin(q) * l0); }
  // root: Weltposition (bereits nahe der Kamera), speed m/s
  pose(dt, root, yaw, speed, o = {}) {
    this.t = (this.t || 0) + dt; const t = this.t, run = this.run += ((o.run ? 1 : 0) - this.run) * Math.min(1, dt * 5); this.h += ((o.h ?? 1) - this.h) * Math.min(1, dt * 7); const h = this.h; this.mouth += ((o.mouth ?? 0) - this.mouth) * Math.min(1, dt * 9);
    const F = v(Math.sin(yaw), 0, Math.cos(yaw)), Rr = v(Math.cos(yaw), 0, -Math.sin(yaw)), up = v(0, 1, 0), b = this.bones; const stride = .95 + run * 1.1 + speed * .16; this.phase += speed * dt / stride; const ph = this.phase;
    // zuckende Kopf- und Körperbewegung
    this.tqT -= dt; if (this.tqT < 0) { const k = Math.random(); this.tqT = k < .35 ? .05 + Math.random() * .12 : .4 + Math.random() * 2.2; if (k < .35) this.tq.set((Math.random() - .5) * 1.1, (Math.random() - .5) * 1.3, (Math.random() - .5) * 1.2); else this.tq.set((Math.random() - .5) * .22, (Math.random() - .5) * .35, (Math.random() - .5) * .3); this.tq.multiplyScalar(o.twitch ?? 1); }
    this._tq = (this._tq || v()).lerp(this.tq, Math.min(1, dt * 26));
    const bob = Math.sin(ph * Math.PI * 4) * (.025 + run * .05) * Math.min(1, speed), sway = Math.sin(ph * Math.PI * 2) * (.05 + .03 * run) * Math.min(1, speed + .2), lean = this.lean += ((o.lean ?? (.20 + run * .78)) - this.lean) * Math.min(1, dt * 5), idle = Math.sin(t * 1.3) * .012;
    const py = (1.30 - run * .42) * h + bob + idle, pel = v().copy(root).addScaledVector(Rr, sway).addScaledVector(F, -.08 - run * .26); pel.y = py;
    const dirT = (a) => v().copy(up).multiplyScalar(Math.cos(a)).addScaledVector(F, Math.sin(a)).addScaledVector(Rr, sway * .8 + this._tq.z * .06).normalize(); const d1 = dirT(lean * .7), d2 = dirT(lean * 1.05), d3 = dirT(lean * 1.45 + .10), sh = .62 + .38 * h;
    const spn = v().copy(pel).addScaledVector(d1, .25 * sh), che = v().copy(spn).addScaledVector(d2, .31 * sh), nek = v().copy(che).addScaledVector(d3, .30 * sh); frame(b[B.pelvis], pel, d1, F); frame(b[B.spine], spn, d2, F); frame(b[B.chest], che, d3, F);
    // Kopf: Blick zum Ziel
    const fw = v().copy(F).multiplyScalar(.9).addScaledVector(up, -.05); this.lookAmt += ((o.look ? 1 : 0) - this.lookAmt) * Math.min(1, dt * 6); if (o.look) this.look.lerp(o.look, this.first ? 1 : Math.min(1, dt * 9)); const ld = v().subVectors(this.look, nek).normalize(); fw.lerp(ld, this.lookAmt).normalize(); fw.addScaledVector(Rr, this._tq.y * .55).addScaledVector(up, this._tq.x * .4).normalize();
    if (Math.abs(root.x - (this.lrx ?? root.x)) > 30 || Math.abs(root.z - (this.lrz ?? root.z)) > 30) this.first = true; this.lrx = root.x; this.lrz = root.z; const nd = v().copy(d3).lerp(fw, .35).normalize(), hed = v().copy(nek).addScaledVector(nd, .185), hu = v().copy(up).addScaledVector(fw, -up.dot(fw)).addScaledVector(Rr, this._tq.z * .9 + Math.sin(t * .7) * .10).normalize(); frame(b[B.neck], nek, nd, F);
    frame(b[B.head], hed, hu, fw); const jd = v().copy(hu).applyAxisAngle(v().crossVectors(hu, fw).normalize(), -this.mouth * .75); frame(b[B.jaw], v().copy(hed).addScaledVector(hu, -this.mouth * .06), jd, v().copy(fw).applyAxisAngle(v().crossVectors(hu, fw).normalize(), -this.mouth * .75));
    this.headPos = hed; this.headFwd = fw;
    // Beine
    for (let i = 0; i < 2; i++) { const s = i ? -1 : 1, f = this.feet[i], hip = v().copy(pel).addScaledVector(Rr, s * .10); hip.y -= .03; const q = (ph + i * .5) % 1, st = .58 - run * .16, home = v().copy(root).addScaledVector(Rr, s * (.14 + run * .06)).addScaledVector(F, -run * .22); home.y = 0; if (this.first) f.p.copy(home); let foot = v(), lift = 0;
      if (speed < .05) { f.p.lerp(home, Math.min(1, dt * 3)); foot.copy(f.p); }
      else if (q < st) { if (f.sw) { f.sw = false; f.p.copy(home).addScaledVector(F, stride * .5 * st); this.onStep?.(f.p, i); } foot.copy(f.p); if (foot.distanceTo(home) > stride * .95) f.p.copy(home); }
      else { if (!f.sw) { f.sw = true; f.from.copy(f.p); } const u = (q - st) / (1 - st), tg = v().copy(home).addScaledVector(F, stride * .5 * st); foot.lerpVectors(f.from, tg, u * u * (3 - 2 * u)); lift = Math.sin(u * Math.PI) * (.13 + run * .16); if (foot.distanceTo(home) > stride) f.from.copy(home); }
      const an = v().copy(foot).addScaledVector(F, -.03); an.y = .09 + lift; const kn = this.ik(hip, an, TH, SH, v().copy(F).addScaledVector(Rr, s * .28), v()); const L = !i; this.limb(hip, kn, an, L ? B.thL : B.thR, L ? B.shL : B.shR, F); const fd = v().copy(F).addScaledVector(up, -lift * 1.6).addScaledVector(Rr, s * .12).normalize(); frame(b[L ? B.ftL : B.ftR], an, fd, up); }
    // Arme: gehen schleifend, tasten an Wänden, rennen auf allen vieren, greifen
    for (let i = 0; i < 2; i++) { const s = i ? -1 : 1, H = this.hands[i], sho = v().copy(che).addScaledVector(d3, .19 * sh).addScaledVector(Rr, s * .19); const q = (ph + .25 + (1 - i) * .5) % 1; let hand = v(), pole, dn = v(0, -1, 0);
      const w = v().copy(root).addScaledVector(Rr, s * .34).addScaledVector(F, Math.sin((ph + (i ? 0 : .5)) * 6.283) * .30 * Math.min(1, speed) + .06); w.y = .46 * h + .10 + .04 * Math.sin(t * 1.7 + i * 2);
      const wall = o.wall && o.wall[i]; if (wall && run < .3) { H.t += dt * 2.4; if (H.t > 1 && H.tgt.distanceTo(sho) > 1.25 || !H.on) { H.on = true; H.t = 0; H.from.copy(this.first ? w : H.p); H.tgt.copy(wall); } const u = Math.min(1, H.t), e = u * u * (3 - 2 * u); w.lerpVectors(H.from, H.tgt, e); w.addScaledVector(Rr, -s * Math.sin(u * 3.14) * .12); dn = v().copy(Rr).multiplyScalar(s * .75).addScaledVector(up, .65).normalize(); } else H.on = false;
      const st = .5, hm = v().copy(root).addScaledVector(Rr, s * .36).addScaledVector(F, .62); let g = v(); if (q < st) { g.copy(hm).addScaledVector(F, (.5 - q / st) * stride * .55); g.y = .13; } else { const u = (q - st) / (1 - st); g.copy(hm).addScaledVector(F, (-.5 + u) * stride * .55); g.y = .13 + Math.sin(u * 3.14) * .34; }
      hand.lerpVectors(w, g, run); if (o.reach) { const tg = v().copy(o.reach).addScaledVector(Rr, s * .10); hand.lerp(tg, o.reachAmt ?? 1); dn = v().subVectors(tg, sho).normalize(); } if (!this.first && run < .9 && !o.reach) { hand.lerpVectors(H.p, hand, Math.min(1, dt * 14)); } H.p.copy(hand);
      pole = v().copy(F).multiplyScalar(-1 + run * .4).addScaledVector(Rr, s * (.5 + run * 1.1)).addScaledVector(up, run * 1.1); const el = this.ik(sho, hand, UA, FA, pole, v()); const L = !i; this.limb(sho, el, hand, L ? B.uaL : B.uaR, L ? B.faL : B.faR, F);
      if (run > .5 && !o.reach) dn = v().copy(F).addScaledVector(up, -.55).normalize(); const pn = v().crossVectors(dn, Rr).normalize(); frame(b[L ? B.haL : B.haR], hand, dn, pn.lengthSq() ? pn : F); const hr = b[L ? B.haL : B.haR].elements, hx = v(hr[0], hr[1], hr[2]), hy = v(hr[4], hr[5], hr[6]), hz = v(hr[8], hr[9], hr[10]);
      for (let k = 0; k < 5; k++) { const a = (k - 2) * .30 * (1 + (o.reach ? .6 : 0)), cu = .25 + .22 * Math.sin(t * (2.1 + k * .37) + i * 3 + k) + (o.grip ?? 0); const p0 = v().copy(hand).addScaledVector(hx, Math.sin(a) * .085).addScaledVector(hy, .095), fd = v().copy(hx).multiplyScalar(Math.sin(a) * .6).addScaledVector(hy, Math.cos(cu) * .92).addScaledVector(hz, Math.sin(cu) * .9).normalize(); frame(b[(L ? B.fL : B.fR) + k], p0, fd, hz); } }
    for (let i = 0; i < B.N; i++) this.out[i].multiplyMatrices(b[i], this.inv[i]); this.first = false; this.mat.uniforms.uMouth.value = this.mouth;
  }
}
export { B as BONES };
