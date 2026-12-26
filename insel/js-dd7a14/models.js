// Fertige Modelle laden (JSON + zwei Bilder je Material) und ihr Material
import * as THREE from '../lib/three.module.min.js';
import { json, image, b64 } from './util.js';

export function geo(g) { // ein Teil auspacken
  const G = new THREE.BufferGeometry(), p = b64(g.p, Uint16Array), n = g.nv, P = new Float32Array(n * 3), q = b64(g.q, Int8Array), N = new Int8Array(n * 4), u = b64(g.u, Uint16Array), W = new Float32Array(n * 2); for (let i = 0; i < n; i++) { for (let c = 0; c < 3; c++) P[i * 3 + c] = g.lo[c] + p[i * 3 + c] / 65535 * (g.hi[c] - g.lo[c]); let x = q[i * 2] / 127, y = q[i * 2 + 1] / 127, z = 1 - Math.abs(x) - Math.abs(y); const t = Math.max(-z, 0); x += x >= 0 ? -t : t; y += y >= 0 ? -t : t; const l = Math.hypot(x, y, z); N[i * 4] = x / l * 127; N[i * 4 + 1] = y / l * 127; N[i * 4 + 2] = z / l * 127; for (let c = 0; c < 2; c++) W[i * 2 + c] = g.ul[c] + u[i * 2 + c] / 65535 * (g.uh[c] - g.ul[c]); }
  G.setAttribute('position', new THREE.BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); G.setAttribute('uv', new THREE.BufferAttribute(W, 2)); G.setIndex(new THREE.BufferAttribute(b64(g.i, g.w === 2 ? Uint16Array : Uint32Array), 1)); G.lods = g.l; G.setDrawRange(...g.l[0]); G.computeBoundingSphere(); G.computeBoundingBox(); return G;
}
const VS = /* glsl */`out vec3 vP, vN; out vec2 vU; out vec3 vO; void main(){ vec4 w = modelMatrix*vec4(position, 1.); vP = w.xyz; vN = mat3(modelMatrix)*normal.xyz; vU = uv; vO = position; proj(vP);
#ifdef VIEW
 nah();
#endif
}`;
const FS = /* glsl */`in vec3 vP, vN; in vec2 vU; in vec3 vO; uniform sampler2D tC, tN; uniform float uMet, uDyn, uRk; uniform vec3 uTint, uEmi; uniform vec4 uFx;
void main(){ vec4 c = texture(tC, vU);
#ifdef CUT
 if(c.a < .5) discard;
#endif
 if(uPass > .5){ oC = vec4(1.); return; } vec3 q = texture(tN, vU).rgb; vec3 N = normalize(vN); if(!gl_FrontFacing) N = -N; vec3 n = bump(N, vP, vU, q.rg*2.-1.); float m = uMet;
#ifdef MMAP
 m = sat((1.-c.a)*2.05);
#endif
 vec3 a = c.rgb*uTint; float ro = clamp(q.b*uRk, .06, 1.); 
 if(uFx.x > 0.){ float so = texture(uNoise, vO.xz*.11 + vO.y*.13).r*.62 + texture(uNoise, vO.zy*.47 + vO.x*.3).r*.38; so = smoothstep(.80 - uFx.x*.55, 1.12 - uFx.x*.35, so + smoothstep(2.6, .2, distance(vO*vec3(1., 1.2, .8), vec3(0., 3.4, -.4)))*.55*uFx.x)*.95; a = mix(a, vec3(.018, .016, .015), so); ro = mix(ro, .95, so); m *= 1.-so; }
 vec3 o = lit(vP, n, a, ro, m, 1., 0., 1.4) + uEmi*c.rgb; o += vec3(1., .82, .35)*uFx.y*pow(1.-abs(dot(n, normalize(uCam - vP))), 2.2);
#ifdef VIEW
 oC = vec4(o, 0.);
#else
 oC = vec4(foggy(o, vP), uDyn);
#endif
}`;
export class Models {
  constructor(gfx) { this.g = gfx; this.c = {}; }
  async load(names, onStep) { const L = names.filter((n) => !this.c[n]); await Promise.all(L.map(async (n) => { const s = this.g.q.tex, j = await json(`assets/mdl/${n}.json`); const M = await Promise.all(j.m.map(async (m) => { const [c, r] = await Promise.all([image(`assets/mdl/${m.f}_c_${s}.webp`), image(`assets/mdl/${m.f}_n_${s}.jpg`)]); const t = (i, g) => { const x = new THREE.Texture(i); x.flipY = false; x.colorSpace = g ? THREE.SRGBColorSpace : THREE.NoColorSpace; x.wrapS = x.wrapT = THREE.RepeatWrapping; x.minFilter = THREE.LinearMipmapLinearFilter; x.anisotropy = Math.min(this.g.q.aniso, 4); x.needsUpdate = true; return x; }; return { c: t(c, 1), n: t(r, 0), metal: m.metal, two: m.two }; })); this.c[n] = { j, G: j.g.map(geo), M, d: j.d }; onStep?.(); })); return this; }
  // Material zu einem Modell; o.view = in der Hand (vor allem anderen)
  mat(n, i = 0, o = {}) { const q = this.c[n], m = q.M[i], u = (value) => ({ value }); const M = this.g.mat({ side: m.two || o.two ? THREE.DoubleSide : THREE.FrontSide, d: { ...(o.view ? { VIEW: 1 } : {}), ...(q.j.mm ? { MMAP: 1 } : {}), ...(q.j.al ? { CUT: 1 } : {}) }, u: { tC: u(m.c), tN: u(m.n), uMet: u(o.metal ?? m.metal), uRk: u(o.rk ?? 1), uDyn: u(o.dyn ?? 0), uTint: u(new THREE.Vector3(...(o.tint || [1, 1, 1]))), uEmi: u(new THREE.Vector3(...(o.emi || [0, 0, 0]))), uFx: u(new THREE.Vector4(o.soot || 0, 0, 0, 0)) }, v: VS, f: FS }); return M; }
  // Modell in die Szene: Gruppe mit einem Netz je Teil. cast: Schatten
  make(n, o = {}) { const q = this.c[n]; if (!q) throw new Error('Modell fehlt: ' + n); const G = new THREE.Group(); G.name = n; G.parts = {}; const mats = (o.mats ??= q.M.map((_, i) => this.mat(n, i, o))); q.G.forEach((g, i) => { const m = new THREE.Mesh(g, mats[q.j.g[i].m]); m.name = q.j.g[i].n; if (o.cast !== false && !o.view) { m.layers.enable(1); if (o.far !== false) m.layers.enable(2); } if (o.view) { m.frustumCulled = false; m.renderOrder = -10; } G.add(m); (G.parts[m.name] ??= []).push(m); }); G.mats = mats; G.dim = q.d; return G; }
}
