// Material und Netze für den Baukasten; Schilder als gezeichnete Bilder
import * as THREE from '../lib/three.module.min.js';
const u = (value) => ({ value });
const VS = /* glsl */`in vec4 aA, aB; out vec3 vP, vN; out vec2 vU; flat out float vL; out vec3 vT; out vec3 vB; flat out float vF;
void main(){ vec3 p = position; vF = aB.y; vec4 w = modelMatrix*vec4(p, 1.); if(aB.y > .5 && aB.y < 1.5){ float t = uTime*1.7 + w.x*.8 + w.z*.7; w.xyz += normal.xyz*(sin(t) + .5*sin(t*2.3 + w.y*3.))*.035; } vP = w.xyz; vN = mat3(modelMatrix)*normal.xyz; vU = uv; vL = aA.x; vT = aA.yzw/127.; vB = vec3(aB.x/255., aB.z/255., 0.); proj(vP);
#ifdef VIEW
 nah();
#endif
}`;
const FS = /* glsl */`in vec3 vP, vN; in vec2 vU; flat in float vL; in vec3 vT, vB; flat in float vF; uniform highp sampler2DArray tPC, tPN; uniform float uMoos, uDyn; uniform vec4 uGlut2;
void main(){ if(uPass > .5){ oC = vec4(1.); return; } vec3 c = texture(tPC, vec3(vU, vL)).rgb*vT, q = texture(tPN, vec3(vU, vL)).rgb; vec3 N = normalize(vN); if(!gl_FrontFacing) N = -N; vec3 n = bump(N, vP, vU, (q.rg*2.-1.)); float ro = q.b, ao = vB.x; float m = (vL > 17.5 && vL < 18.5) ? smoothstep(.55, .2, ro)*.6 : 0.;
 float z = texture(uNoise, vP.xz*.11 + vP.y*.07).r; float mo = uMoos*smoothstep(.50, .80, z + n.y*.16)*smoothstep(-.25, .75, n.y)*(.45 + .55*step(.5, 1. - m))*smoothstep(.04, .22, max(vT.r, max(vT.g, vT.b))); c = mix(c, vec3(.085, .115, .030)*(.6 + z), mo*.75); ro = mix(ro, .95, mo); float st = texture(uNoise, vec2(vP.x + vP.z, vP.y*.12)*.7).g; c *= mix(1., .72 + .42*st, step(.5, abs(N.y - 1.))*.8*step(vF, .5));
 float tr = vF > 1.5 ? .22 : (vF > .5 ? .5 : 0.); vec3 o = lit(vP, n, c, clamp(ro, .08, 1.), m, ao, tr, 1.3); if(vB.y > 0.) o += c*vB.y*uGlut2.rgb; 
#ifdef VIEW
 oC = vec4(o, 0.);
#else
 oC = vec4(foggy(o, vP), vF > .5 && vF < 1.5 ? .3 : uDyn);
#endif
}`;
export function bauMat(gfx, tex, o = {}) { return gfx.mat({ v: VS, f: FS, side: o.two ? THREE.DoubleSide : THREE.FrontSide, d: { ...(o.view ? { VIEW: 1 } : {}) }, u: { tPC: u(tex.pc), tPN: u(tex.pn), uMoos: u(o.moos ?? .7), uDyn: u(o.dyn ?? 0), uGlut2: u(new THREE.Vector4(1, .6, .25, 1)) } }); }
export function bauGeo(d, ao) { const G = new THREE.BufferGeometry(), n = d.P.length / 3; if (ao && ao.length === n) for (let i = 0; i < n; i++) d.B[i * 4] = Math.round(d.B[i * 4] * ao[i] / 255); G.setAttribute('position', new THREE.BufferAttribute(d.P, 3)); G.setAttribute('normal', new THREE.BufferAttribute(d.N, 3, true)); G.setAttribute('uv', new THREE.BufferAttribute(d.U, 2)); G.setAttribute('aA', new THREE.BufferAttribute(d.A, 4, false)); G.setAttribute('aB', new THREE.BufferAttribute(d.B, 4, false)); G.setIndex(new THREE.BufferAttribute(d.I, 1)); G.computeBoundingSphere(); return G; }
export function bauMesh(kit, mat, ao) { const g = bauGeo(kit.data(), ao), m = new THREE.Mesh(g, mat); m.layers.enable(1); m.layers.enable(2); m.name = 'bau_' + kit.n; m.matrixAutoUpdate = false; m.updateMatrixWorld(true); return m; }
// Schilder: ein Bild 1024², je Eintrag eine Fläche; zeichne(id, ctx, w, h)
const SV = /* glsl */`out vec3 vP, vN; out vec2 vU; void main(){ vP = position; vN = normal; vU = uv; proj(vP); }`;
const SF = /* glsl */`in vec3 vP, vN; in vec2 vU; uniform sampler2D tC; void main(){ if(uPass > .5) discard; vec4 c = texture(tC, vU); float k = texture(uNoise, vP.xy*1.7 + vP.z).r; float a = c.a*smoothstep(.12, .36, k + .10); if(a < .35) discard; oC = vec4(foggy(lit(vP, normalize(vN), c.rgb/max(c.a, .01), .85, 0., 1., 0., 1.2), vP), 0.); }`;
export class Schilder {
  constructor(gfx, L) { this.L = L; const S = 1024, cv = this.cv = document.createElement('canvas'); cv.width = cv.height = S; this.x = cv.getContext('2d'); const t = this.t = new THREE.CanvasTexture(cv); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const ids = [...new Set(L.map((s) => s.id))]; this.R = {}; let x = 0, y = 0, h = 0; for (const id of ids) { const s = L.find((q) => q.id === id), W = Math.min(480, Math.round(s.w * 330)), H = Math.round(W * s.h / s.w); if (x + W + 8 > S) { x = 0; y += h + 8; h = 0; } this.R[id] = [x, y, W, H]; x += W + 8; h = Math.max(h, H); }
    const P = [], N = [], U = [], I = []; for (const s of L) { const m = s.m, ca = Math.cos(s.a), sa = Math.sin(s.a), d = (a, b, c) => [m[0] * a + m[1] * b + m[2] * c, m[3] * a + m[4] * b + m[5] * c, m[6] * a + m[7] * b + m[8] * c]; const X = d(ca, 0, -sa), Y = d(0, 1, 0), Z = d(sa, 0, ca), [rx, ry, rw, rh] = this.R[s.id], b = P.length / 3; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(s.x + X[0] * i * s.w / 2 + Y[0] * j * s.h / 2, s.y + X[1] * i * s.w / 2 + Y[1] * j * s.h / 2, s.z + X[2] * i * s.w / 2 + Y[2] * j * s.h / 2); N.push(...Z); U.push((rx + (i > 0 ? rw : 0)) / S, (ry + (j > 0 ? 0 : rh)) / S); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); G.setIndex(I); this.mesh = new THREE.Mesh(G, gfx.mat({ v: SV, f: SF, u: { tC: u(t) } })); this.mesh.frustumCulled = false; }
  draw(f) { const g = this.x; g.clearRect(0, 0, 1024, 1024); for (const [id, [x, y, w, h]] of Object.entries(this.R)) { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); f(id, g, w, h); g.restore(); } this.t.needsUpdate = true; }
}
