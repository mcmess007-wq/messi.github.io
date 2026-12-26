// Tung Tung Tung Sahur: Holzkörper mit Knochen, Augen mit Lidern, Zähne, Schläger, alle Bewegungen
import * as THREE from '../lib/three.module.min.js';
import { json, image, mix, clamp, ss, damp, TAU, wrapA, RNG } from './util.js';
import { Rig, skinGeo, skinMat } from './rig.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), u = (value) => ({ value });

// Im Kegel der Taschenlampe bliebe helles Holz sonst blass: dort dunkler und brauner
const TL = '#define TL (vec3(.50, .37, .27) - 1.)\n';
const FS = TL + /* glsl */`in vec3 vP, vN, vO; in vec2 vU; in vec4 vX; uniform sampler2D tC, tN; uniform float uRk, uDyn, uGlut; uniform vec3 uTint; uniform vec2 uCut; uniform vec4 uHit[4];
float zack(vec3 o){ float a = atan(o.x, o.z); return uCut.x + (texture(uNoise, vec2(a*1.9, .3)).r - .5)*uCut.y + (texture(uNoise, vec2(a*7., .7)).r - .5)*uCut.y*.8; }
void main(){ bool k = vX.w > .5; 
#ifdef CUTTING
 if(k && vO.y > zack(vO)) discard;
#endif
 if(uPass > .5){ oC = vec4(1.); return; } vec3 c = texture(tC, vU).rgb*uTint, q = texture(tN, vU).rgb; vec3 N = normalize(vN); vec2 b = q.rg*2.-1.; float ro = q.b*uRk, gl = 0.;
#ifdef CUTTING
 if(!gl_FrontFacing){ N = -N; float s = texture(uNoise, vec2(atan(vO.x, vO.z)*6., vO.y*.5)).r; c = mix(vec3(.52, .33, .16), vec3(.24, .13, .05), s*.9)*smoothstep(1.0, 1.45, vO.y); ro = .85; b = vec2(0.); }
#endif
 if(k){ float l = dot(c, vec3(.3, .6, .1)); gl = smoothstep(.055, .012, l)*uGlut*(.55 + .45*sin(uTime*7. + vO.y*9. + texture(uNoise, vO.xy*2.).r*8.)); }
 for(int i = 0; i < 4; i++) if(uHit[i].w > 0.){ vec3 d = vO - uHit[i].xyz; d.y *= .62; float n = texture(uNoise, vO.xy*3.1 + vO.z).r, r = length(d) + (n - .5)*.10, a = smoothstep(uHit[i].w, uHit[i].w*.72, r), e = smoothstep(uHit[i].w*.55, uHit[i].w*.2, r); c = mix(c, mix(vec3(.62, .40, .20), vec3(.36, .20, .09), n), a); c *= 1. - e*.72; b = mix(b, vec2(texture(uNoise, vO.xy*vec2(9., 1.4)).r - .5, 0.)*2.4, a); ro = mix(ro, .9, a); }
 vec3 n = bump(N, vP, vU, b); vec3 o = lit(vP, n, c, clamp(ro, .2, 1.), 0., mix(1., vX.x, .85), .0, 1.4); o += flash(vP, n, normalize(uCam - vP), c, vec3(.04), clamp(ro, .2, 1.), 0.)*TL; o += vec3(1.6, .34, .04)*gl*1.6; o += vec3(1., .82, .35)*uTint.g*0.; oC = vec4(foggy(o, vP), uDyn); }`;
const EYE_V = /* glsl */`out vec3 vP, vN, vO; out vec2 vU; void main(){ vec4 w = modelMatrix*vec4(position, 1.); vP = w.xyz; vN = mat3(modelMatrix)*normal; vO = position; vU = uv; proj(vP); }`;
const EYE_F = /* glsl */`in vec3 vP, vN, vO; in vec2 vU; uniform vec4 uEye; uniform float uGlut; 
float heart(vec2 p){ p *= vec2(1.05, 1.); p.y += .30; p.x = abs(p.x); if(p.y + p.x > 1.) return sqrt(dot(p - vec2(.25, .75), p - vec2(.25, .75))) - .35355; vec2 a = p - vec2(0., 1.), b = p - .5*max(p.x + p.y, 0.); return sqrt(min(dot(a, a), dot(b, b)))*sign(p.x - p.y); }
void main(){ if(uPass > .5){ oC = vec4(1.); return; } vec3 d = normalize(vO), N = normalize(vN); float a = acos(clamp(d.z, -1., 1.)); float an = atan(d.y, d.x); float pu = uEye.x, ir = .62;
 float ve = texture(uNoise, vec2(an*2.2, a*.5)).r; vec3 w = mix(vec3(.86, .83, .74), vec3(.74, .60, .46), smoothstep(.75, 1.5, a)); float ader = smoothstep(.035, .0, abs(texture(uNoise, vec2(an*1.1 + a*.22, a*.35)).r - .5))*smoothstep(.62, 1.35, a); w = mix(w, vec3(.62, .10, .07), ader*(.35 + uEye.w*.6));
 float st = texture(uNoise, vec2(an*3., a*.9)).r; vec3 i = mix(vec3(.16, .066, .022), vec3(.34, .155, .05), st)*mix(1.35, .5, smoothstep(.35, .62, a)); i = mix(i, vec3(.95, .16, .02), uGlut*.75*smoothstep(pu, pu + .22, a));
 vec3 c = mix(i, w, smoothstep(ir - .02, ir + .02, a)); c = mix(vec3(.004), c, smoothstep(pu - .02, pu + .02, a)); c *= mix(.45, 1., smoothstep(0., .07, abs(a - ir) + .02));
 float em = 0.; if(uEye.y > 0.){ vec2 h = d.xy/.62*(1.05 - .12*sin(uTime*7.)); float s = heart(h); vec3 r = mix(vec3(.95, .05, .14), vec3(1., .45, .55), smoothstep(-.10, -.32, s)*.35); vec3 cw = w; c = mix(c, mix(cw, r, smoothstep(.02, -.02, s)), uEye.y); em = .22*uEye.y*smoothstep(.02, -.02, s); }
 vec3 o = lit(vP, N, c, .12, 0., mix(.45, 1., smoothstep(1.5, .9, a)), .10, 1.2); vec3 v = normalize(uCam - vP); float gl = uEye.z*pow(max(dot(N, v), 0.), 2.)*smoothstep(.62, .2, a); o += vec3(1., .42, .10)*gl + c*em + vec3(1.4, .30, .04)*uGlut*.55*smoothstep(ir + .02, ir - .05, a)*smoothstep(pu, pu + .1, a); vec3 r = reflect(-v, N); o += vec3(.9, .95, 1.)*smoothstep(.965, .985, dot(r, normalize(vec3(.35, .75, .55)*1. + v*.6)))*.35*(uAmbT.b*4. + .12); oC = vec4(foggy(o, vP), .9); }`;
const LID_F = TL + /* glsl */`in vec3 vP, vN, vO; in vec2 vU; uniform sampler2D tC; uniform vec3 uTint; uniform float uSoft; void main(){ if(uPass > .5){ oC = vec4(1.); return; } vec3 c = texture(tC, vec2(vU.x*.16 + .02, .77 + vU.y*.06)).rgb*.80*uTint; float e = vU.y; c *= mix(.42, 1., smoothstep(.0, .22, e)); c *= .82 + .3*smoothstep(.35, .55, abs(fract(e*3.2 + texture(uNoise, vU*vec2(.7, .2)).r*.35) - .5)*2.); vec3 N = normalize(vN); if(!gl_FrontFacing) N = -N; vec3 o = lit(vP, N, c, .62, 0., .9, .0, 1.2); o += flash(vP, N, normalize(uCam - vP), c, vec3(.04), .62, 0.)*TL; oC = vec4(foggy(o, vP), .9); }`;
const ZAHN_F = /* glsl */`in vec3 vP, vN, vO; in vec2 vU; in vec4 vX; uniform float uDyn; uniform vec2 uCut; void main(){ 
#ifdef CUTTING
 if(vO.y > uCut.x) discard;
#endif
 if(uPass > .5){ oC = vec4(1.); return; } vec3 c = mix(vec3(.80, .72, .52), vec3(.50, .36, .20), smoothstep(.55, 1., vU.y)*.8 + .3*texture(uNoise, vO.xy*4.).r); c *= mix(1., .35, smoothstep(.0, .012, abs(vU.x) - .985)); vec3 o = lit(vP, normalize(vN), c, .28, 0., vX.x, .12, 1.2); oC = vec4(foggy(o, vP), uDyn); }`;

const R_ = (y) => { const Y = [.70, .9, 1.2, 1.5, 1.8, 2.05, 2.24], W = [.262, .272, .283, .292, .296, .292, .284]; for (let i = 1; i < 7; i++) if (y <= Y[i]) return mix(W[i - 1], W[i], clamp((y - Y[i - 1]) / (Y[i] - Y[i - 1]), 0, 1)); return W[6]; };
function teeth() { // zwei Reihen, untere hängt am Kiefer
  const P = [], N = [], U = [], M = [], X = [], I = [], YM = 1.415; const W = [.0205, .0185, .0180, .0165, .0150];
  for (const top of [1, 0]) for (const s of [-1, 1]) { let x = 0; W.forEach((w0, k) => { const w = w0 * (top ? 1 : .88), xc = s * (x + w); x += w * 2 + .0012; const sm = .052 * (Math.min(Math.abs(xc), .23) / .165) ** 2, ww = Math.sqrt(Math.max(0, 1 - (xc / .182) ** 2)); const y0 = YM + sm + (top ? .020 : -.020), h = (top ? -.052 : .046) * (k === 2 ? 1.1 : 1) * (.94 + .1 * ((k * 7 + (s > 0) * 3) % 5) / 5), th = xc / .29, r = R_(YM) - .024 - (top ? 0 : .010), dy = top ? .034 * ww : -.150 * ww; const b = P.length / 3; const nu = 6, nv = 7; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const a = i / nu * 2 - 1, v = j / nv; const rx = w * (1 - .16 * v * v) * (a), rnd = Math.sqrt(Math.max(0, 1 - Math.abs(a) ** 3.2)), end = v > .8 ? Math.sqrt(Math.max(0, 1 - ((v - .8) / .2) ** 2.2)) : 1; const dz = .013 * rnd * end - .013; const px = xc + rx, t2 = px / .29; P.push(Math.sin(t2) * (r + dz), y0 + h * v * (1 - .06 * a * a * (v > .7)), Math.cos(t2) * (r + dz)); const nx = a * Math.abs(a) * 1.1, ny = (top ? -1 : 1) * Math.max(0, v - .72) * 3; const c = Math.cos(t2), sn = Math.sin(t2), l = Math.hypot(nx, ny, 1); N.push((nx * c + sn) / l, ny / l, (-nx * sn + c) / l); U.push(a, 1 - v); M.push(0, dy, 0); X.push(mix(.35, .95, v), 0, 0, 1); }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const p = b + j * (nu + 1) + i, q = p + nu + 1; if (top) I.push(p, q, p + 1, p + 1, q, q + 1); else I.push(p, p + 1, q, p + 1, q + 1, q); } }); }
  const G = new THREE.BufferGeometry(), n = P.length / 3; G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); G.setAttribute('aM', new THREE.Float32BufferAttribute(M, 3)); G.setAttribute('aX', new THREE.Float32BufferAttribute(X, 4)); G.setAttribute('aJ', new THREE.BufferAttribute(new Uint8Array(n * 4), 4)); const w = new Uint8Array(n * 4); for (let i = 0; i < n; i++) w[i * 4] = 255; G.setAttribute('aWt', new THREE.BufferAttribute(w, 4, true)); G.setIndex(I); return G;
}
function lid() { // Halbschale mit dicker Kante; Kante in der Ebene y=0, Schale oben
  const P = [], N = [], U = [], I = [], nu = 18, nv = 9, r0 = .0835, r1 = .0925; const row = (r, a, n, v) => { for (let i = 0; i <= nu; i++) { const t = (i / nu - .5) * Math.PI * 1.08, q = [Math.sin(t) * Math.cos(a), Math.sin(a), Math.cos(t) * Math.cos(a)]; P.push(q[0] * r, q[1] * r + (r === r0 || v === 0 ? 0 : 0), q[2] * r); if (n) N.push(...n); else N.push(...q); U.push(i / nu, v); } }; row(r0, 0, [0, -1, .2], 0); row(r1 - .002, -.012, [0, -.8, .6], .02); for (let j = 0; j <= nv; j++) row(r1, .03 + j / nv * 1.5, null, .05 + j / nv * .95); for (let j = 0; j < nv + 2; j++) for (let i = 0; i < nu; i++) { const p = j * (nu + 1) + i, q = p + nu + 1; I.push(p, p + 1, q, p + 1, q + 1, q); }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); G.setIndex(I); return G;
}
// Posen: Arme nach außen positiv (rechts gespiegelt). R/L: [Hand x,y,z, Daumenrichtung x,y,z], k: Fingerkrümmung [rechts, links], b: [vorbeugen, neigen, drehen, Höhe], m: Mund, lid: [oben, unten, Schräge]
export const POSE = {
  steh: { b: [0, 0, 0, 0], R: [.55, .78, .17, .04, -.50, .86], L: [.58, .74, .08, -.05, .12, 1], k: [1, .25] },
  schulter: { b: [0, 0, .10, 0], R: [.42, 1.16, .36, .10, .78, -.62], L: [.58, .74, .08, -.05, .12, 1], k: [1, .25] },
  droh: { b: [.10, 0, -.15, -.03], R: [.55, 1.42, .16, .05, .92, -.25], L: [.50, 1.12, .42, .1, .75, .5], k: [1, .15] },
  jagd: { b: [.20, 0, 0, -.04], R: [.44, 1.70, .06, -.05, .72, -.66], L: [.48, 1.16, .44, .1, .7, .4], k: [1, .12] },
  trab: { b: [.10, 0, 0, -.02], R: [.52, 1.02, .30, .0, .55, .60], L: [.52, .98, .22, -.05, .3, 1], k: [1, .5] },
  schleich: { b: [.30, 0, .05, -.10], R: [.50, .92, .34, .0, .45, .85], L: [.44, 1.05, .46, .15, .8, .3], k: [1, .2] },
  hoch: { b: [-.20, 0, -.10, .02], R: [.36, 1.93, -.10, -.05, .50, -.86], L: [.52, 1.20, .38, .1, .7, .4], k: [1, .1] },
  runter: { b: [.44, 0, .16, -.10], R: [.16, 1.00, .62, .05, -.42, .92], L: [.55, .92, -.18, .0, .2, 1], k: [1, .4] },
  aus: { b: [.02, .06, -.75, 0], R: [.66, 1.46, -.22, .25, .55, -.78], L: [.36, 1.26, .46, .1, .8, .4], k: [1, .2] },
  quer: { b: [.16, -.04, .55, -.05], R: [.02, 1.20, .62, -.72, .02, .70], L: [.60, 1.02, -.20, .0, .3, 1], k: [1, .4] },
  durch: { b: [.12, -.08, .95, -.03], R: [-.26, 1.16, .48, -.95, .18, -.12], L: [.62, .96, -.25, .0, .3, 1], k: [1, .4] },
  wurfA: { b: [-.24, .04, -.80, .02], R: [.52, 1.84, -.28, .05, .55, -.84], L: [.34, 1.34, .52, .1, .85, .2], k: [1, .1] },
  wurfB: { b: [.26, -.02, .45, 0], R: [.28, 1.72, .52, -.05, .35, .94], L: [.55, 1.02, -.12, .0, .2, 1], k: [.25, .4] },
  wurfC: { b: [.46, -.04, .70, -.08], R: [-.02, .92, .56, -.3, -.7, .6], L: [.60, .96, -.30, .0, .2, 1], k: [.15, .4] },
  trommelA: { b: [-.06, 0, 0, 0], R: [.56, 1.20, .46, -.25, .62, .74], L: [.46, 1.02, .34, -.2, .9, .3], k: [1, .3] },
  trommelB: { b: [.08, 0, .06, -.015], R: [.50, .96, .50, -.86, .04, -.16], L: [.46, 1.00, .34, -.2, .9, .3], k: [1, .3] },
  ruf: { b: [-.16, 0, 0, .02], R: [.60, 1.18, .24, .10, .85, .50], L: [.60, 1.22, .24, .1, .9, .3], k: [1, .05] },
  wank: { b: [-.34, .12, .30, -.04], R: [.70, 1.32, -.10, .3, .7, -.2], L: [.66, 1.42, .18, .2, .9, -.1], k: [1, 0] },
  zeig: { b: [.05, 0, .10, 0], R: [.10, 1.36, .66, .05, .55, .83], L: [.58, .78, .06, -.05, .12, 1], k: [1, .3] },
  nehm: { b: [.16, 0, 0, -.02], R: [.10, 1.04, .56, .2, .97, .0], L: [.10, 1.04, .56, .2, .97, .0], k: [.45, .45] },
  hand: { b: [.06, 0, 0, 0], R: [.20, 1.10, .60, .1, .95, .1], L: [.58, .74, .08, -.05, .12, 1], k: [.3, .3] },
  verliebt: { b: [-.06, .10, 0, 0], R: [.10, 1.18, .42, .55, .80, .1], L: [.10, 1.20, .40, .55, .80, .1], k: [.5, .5] },
  jubel: { b: [-.10, 0, 0, .02], R: [.58, 1.88, .06, .0, .5, .85], L: [.58, 1.88, .06, .0, .5, .85], k: [1, .1] },
  urlaub: { b: [-.03, 0, .06, 0], R: [.42, 1.16, .36, .10, .78, -.62], L: [.50, 1.13, .44, .25, .55, .80], k: [1, .62] },
  schluck: { b: [.05, 0, .06, 0], R: [.42, 1.16, .36, .10, .78, -.62], L: [.17, 1.17, .50, .25, .55, .80], k: [1, .62] },
  sitz: { b: [-.05, 0, 0, 0], R: [.40, .98, .42, .0, .75, .60], L: [.36, .92, .40, -.2, .8, .4], k: [1, .6] },
  stamm: { b: [0, 0, 0, 0], R: [.31, .86, -.26, .0, .4, -.9], L: [.31, .86, -.26, .0, .4, -.9], k: [1, .6] },
  tot: { b: [-.1, .05, 0, 0], R: [.62, .92, -.05, .3, .1, .9], L: [.62, .92, -.05, .3, .1, .9], k: [.3, .2] },
};
// Abläufe: [Zeit, Pose, Schärfe(0 weich … 1 ruckartig)]
export const ABLAUF = {
  hieb: { d: 1.05, k: [[0, 0], [.34, 'hoch'], [.42, 'hoch'], [.53, 'runter', 1], [.78, 'runter'], [1.05, 0]], hit: .50 },
  schwung: { d: 1.10, k: [[0, 0], [.36, 'aus'], [.44, 'aus'], [.53, 'quer', 1], [.61, 'durch'], [.80, 'durch'], [1.10, 0]], hit: .52 },
  wurf: { d: 1.5, k: [[0, 0], [.55, 'wurfA'], [.72, 'wurfA'], [.84, 'wurfB', 1], [.98, 'wurfC'], [1.2, 'wurfC'], [1.5, 0]], hit: .83 },
  tung3: { d: 2.35, k: [[0, 0], [.22, 'trommelA'], [.33, 'trommelB', 1], [.52, 'trommelA'], [.70, 'trommelB', 1], [.90, 'trommelA'], [1.07, 'trommelB', 1], [1.30, 'ruf'], [2.0, 'ruf'], [2.35, 0]], schlag: [.33, .70, 1.07] },
  tung2: { d: 1.7, k: [[0, 0], [.22, 'trommelA'], [.33, 'trommelB', 1], [.54, 'trommelA'], [.74, 'trommelB', 1], [.95, 'trommelB'], [1.7, 0]], schlag: [.33, .74] },
  tung1: { d: .85, k: [[0, 0], [.22, 'trommelA'], [.33, 'trommelB', 1], [.50, 'trommelB'], [.85, 0]], schlag: [.33] },
  schrei: { d: 1.6, k: [[0, 0], [.22, 'ruf'], [1.25, 'ruf'], [1.6, 0]] },
  treffer: { d: .9, k: [[0, 0], [.09, 'wank', 1], [.38, 'wank'], [.9, 0]] },
  suchen: { d: 2.6, k: [[0, 0], [.5, 'schleich'], [2.1, 'schleich'], [2.6, 0]] },
};
const FELD = ['b', 'R', 'L', 'k']; const kopie = (p) => ({ b: [...p.b], R: [...p.R], L: [...p.L], k: [...p.k] });
const misch = (o, a, b, t) => { for (const f of FELD) for (let i = 0; i < o[f].length; i++) o[f][i] = a[f][i] + (b[f][i] - a[f][i]) * t; return o; };

export class Tung {
  static async load(gfx, mdl) { const s = gfx.q.tex, [j, c, n] = await Promise.all([json('assets/mdl/tung.json'), image(`assets/mdl/tung_c_${s}.webp`), image(`assets/mdl/tung_n_${s}.jpg`), mdl.load(['schlaeger'])]); const t = (i, g) => { const x = new THREE.Texture(i); x.flipY = false; x.colorSpace = g ? THREE.SRGBColorSpace : THREE.NoColorSpace; x.wrapS = THREE.RepeatWrapping; x.wrapT = THREE.ClampToEdgeWrapping; x.minFilter = THREE.LinearMipmapLinearFilter; x.anisotropy = Math.min(4, gfx.q.aniso); x.needsUpdate = true; return x; }; return new Tung(gfx, mdl, j, { c: t(c, 1), n: t(n, 0) }); }
  constructor(gfx, mdl, j, tex) {
    this.g = gfx; this.j = j; this.tex = tex; this.o = new THREE.Group(); this.o.name = 'tung'; const rig = this.rig = new Rig(j.B); this.U = { uMo: u(new THREE.Vector4(0, 0, 0, 0)), uGlut: u(0), uCut: u(new THREE.Vector2(9, .12)), uHit: u([0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, 0))), uTint: u(V(1, 1, 1)) };
    const geo = this.geo = skinGeo(j); const n = j.nv; { const d = new Int16Array(Uint8Array.from(atob(j.d), (c) => c.charCodeAt(0)).buffer), F = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) F[i] = d[i] / 32767 * j.dm; geo.setAttribute('aM', new THREE.BufferAttribute(F, 3)); geo.setAttribute('aX', new THREE.BufferAttribute(Uint8Array.from(atob(j.x), (c) => c.charCodeAt(0)), 4, true)); } geo.setDrawRange(...j.l[0]);
    const mk = (cut) => skinMat(gfx, rig, tex, { f: FS, d: { FACE: 1, ...(cut ? { CUTTING: 1 } : {}) }, two: cut, dyn: .7, u: this.U }), zk = (cut) => skinMat(gfx, rig, tex, { f: ZAHN_F, d: { FACE: 1, ...(cut ? { CUTTING: 1 } : {}) }, two: 1, dyn: .7, u: this.U }); this.mk = mk; this.zk = zk; this.mat = mk(0);
    const sh = (m) => { m.frustumCulled = false; m.layers.enable(1); m.layers.enable(2); return m; }; this.body = sh(new THREE.Mesh(geo, this.mat)); this.zahn = new THREE.Mesh(teeth(), zk(0)); this.zahn.frustumCulled = false; this.o.add(this.body, this.zahn);
    this.eyeU = u(new THREE.Vector4(.27, 0, 0, 0)); const eg = new THREE.SphereGeometry(.0820, 28, 20), lg = lid(); const em = gfx.mat({ v: EYE_V, f: EYE_F, u: { uEye: this.eyeU, uGlut: this.U.uGlut } }), lm = gfx.mat({ v: EYE_V, f: LID_F, side: THREE.DoubleSide, u: { tC: u(tex.c), uTint: this.U.uTint, uSoft: u(0) } }); this.eyes = [1, -1].map((s) => { const g = new THREE.Group(), ball = new THREE.Mesh(eg, em), up = new THREE.Mesh(lg, lm), lo = new THREE.Mesh(lg, lm); g.add(ball, up, lo); g.matrixAutoUpdate = false; g.s = s; g.ball = ball; g.up_ = up; g.lo_ = lo; this.o.add(g); return g; });
    // Schläger: Griff am Ende +x des Modells
    this.batG = new THREE.Group(); this.batG.matrixAutoUpdate = false; const bat = this.bat = mdl.make('schlaeger', { dyn: .8 }); bat.scale.setScalar(.92); bat.rotation.y = Math.PI / 2; bat.position.z = .39; this.batG.add(bat); this.o.add(this.batG);
    const I = this.inv = { L: V(1, 1, 1), R: V(-1, 1, 1) }; this.hand = {}; for (const s of ['L', 'R']) { const hd = V(...j.hd).multiply(I[s]), hz = V(...j.hz).multiply(I[s]), hx = V().crossVectors(hz, hd); this.hand[s] = { hd, hz, hx, inv: new THREE.Matrix4().makeBasis(hz, hd, hx).transpose() }; }
    this.cur = kopie(POSE.steh); this.base = kopie(POSE.steh); this.tmp = kopie(POSE.steh); this.from = kopie(POSE.steh); this.poseN = 'steh'; this.poseK = 7; this.clip = null; this.ct = 0; this.ph = 0; this.v = 0; this.side = 0; this.turn = 0; this.mouth = 0; this.mouthT = 0; this.lid = [.55, -.52, 0]; this.lidT = [.55, -.52, 0]; this.pup = .27; this.pupT = .27; this.blink = 2; this.gaze = null; this.gx = 0; this.gy = 0; this.sway = V(); this.swv = V(); this.glut = 0; this.glutT = 0; this.herz = 0; this.shine = 0; this.t = 0; this.sink = 0; this.sit = 0; this.dance = 0; this.y0 = 0; this.feet = [V(), V()]; this.rnd = new RNG(5); this.onStep = null; this.fy = null; this.hits = 0; this.nod = 0; this.squash = 0; this.lodD = 24; this.free = null; this.q1 = new THREE.Quaternion(); this.headless = 0;
  }
  // Pose als Grundhaltung, p = Name; Ablauf darüber
  pose(n, k = 7) { this.poseN = n; this.poseK = k; } 
  play(n, sp = 1) { const c = ABLAUF[n]; this.clip = c; this.clipN = n; this.ct = 0; this.csp = sp; this.from = kopie(this.cur); return c.d / sp; }
  stop() { this.clip = null; }
  hit(p, r = .085) { const h = this.U.uHit.value[this.hits++ % 4]; h.set(p.x, p.y, p.z, r); }
  heal() { this.hits = 0; this.U.uHit.value.forEach((h) => h.set(0, 0, 0, 0)); this.U.uCut.value.set(9, .12); if (this.headless) { this.headless = 0; this.body.material = this.mat; this.zahn.visible = true; this.eyes.forEach((e) => { e.visible = true; }); } }
  behead(y = 1.50) { this.headless = 1; this.U.uCut.value.set(y, .20); this.body.material = this.matC ??= this.mk(1); this.zahn.visible = false; this.eyes.forEach((e) => { e.visible = false; }); }
  // Rumpfbiegung wie im Shader
  def(p) { const m = this.U.uMo.value, bz = m.y * ss(.55, 2.1, p.y); if (p.y > .55) p.x += Math.sin(bz) * (p.y - .55) * .5; p.z += m.z * Math.max(p.y - .6, 0) ** 2 * .22; if (p.y > .6) { p.y = .6 + (p.y - .6) * (1 + m.w); p.x *= 1 - m.w * .5; p.z *= 1 - m.w * .5; } return p; }
  toRest(w, out) { return out.copy(w).applyMatrix4(this.m4 ??= new THREE.Matrix4().multiplyMatrices(this.o.matrixWorld, this.rig.M[0]).invert()); }
  kopfPos(out) { return this.world(out.set(0, 1.80, .02), out); }
  world(p, out) { return this.def(out.copy(p)).applyMatrix4(this.rig.M[0]).applyMatrix4(this.o.matrixWorld); }
  update(dt, cam) {
    const T = this.t += dt, rig = this.rig, c = this.cur; this.m4 = null; const v = this.v, av = Math.abs(v); const d = cam ? this.o.position.distanceTo(cam) : 0; this.geo.setDrawRange(...this.j.l[d > this.lodD ? 1 : 0]);
    // Grundhaltung nachführen, Ablauf mischen
    const B = POSE[this.poseN], k = 1 - Math.exp(-dt * this.poseK); misch(this.base, this.base, B, k); const run = ss(2.2, 5., av), walk = ss(.05, .8, av);
    if (this.clip) { this.ct += dt * (this.csp || 1); const K = this.clip.k, t = this.ct; if (t >= this.clip.d) this.clip = null; else { let i = 1; while (i < K.length - 1 && K[i][0] < t) i++; const a = K[i - 1], b = K[i], q = clamp((t - a[0]) / (b[0] - a[0]), 0, 1), e = b[2] ? q * q * (1.6 - .6 * q) : q * q * (3 - 2 * q); const pa = i === 1 ? this.from : POSE[a[1]] || this.base, pb = POSE[b[1]] || this.base; misch(c, pa, pb, e); } } 
    if (!this.clip) misch(c, c, this.base, 1 - Math.exp(-dt * Math.max(this.poseK, 9)));
    // Schritte
    const S = mix(.20, .36, run) * walk, duty = mix(.62, .34, run), Tc = av > .05 ? Math.max(2 * S / av / duty, .30) : 1; const ph0 = this.ph; this.ph = (this.ph + (av > .05 ? dt / Tc * Math.sign(v) : 0) + 1) % 1; const ph = this.ph; const bob = (run > .2 ? -Math.cos(ph * TAU * 2 + .9) * .045 * run : 0) + Math.cos(ph * TAU * 2) * -.018 * walk * (1 - run); const dn = this.dance; const br = Math.sin(T * 1.7) * .006 * (1 - walk);
    // Nachschwingen des Körpers
    const ax = (this.turn || 0) * -.05 * clamp(av / 5, 0, 1), sp = this.swv, sw = this.sway; sp.x += (ax - sw.x) * 60 * dt - sp.x * 7 * dt; sp.z += (-sw.z) * 60 * dt - sp.z * 6 * dt; sw.addScaledVector(sp, dt); 
    const lean = c.b[0] + run * .06 + sw.z + this.nod, roll = c.b[1] + Math.sin(ph * TAU) * mix(.05, .085, run) * walk + sw.x + dn * Math.sin(T * 5.6) * .16, twist = c.b[2] * (1 - walk * .35) + Math.sin(ph * TAU + .5) * mix(.10, .17, run) * walk + dn * Math.sin(T * 2.8) * .3; const by = c.b[3] - .022 - .03 * run - this.sit * .36 + bob + br - this.sink + dn * Math.abs(Math.sin(T * 5.6)) * .10;
    rig.begin(); rig.root.identity(); this.q1.setFromEuler(new THREE.Euler(lean, twist, roll, 'YXZ')); rig.rot(0, this.q1, { x: dn * Math.sin(T * 5.6) * .06, y: by, z: lean * -.05 });
    const mo = this.U.uMo.value; this.mouth = damp(this.mouth, this.mouthT, 26, dt); mo.set(this.mouth, sw.x * -1.2 + Math.sin(T * .9) * .012, lean * .12 + sw.z * .5, this.squash - this.mouth * .0);
    // Beine
    const foot = (i, off) => { const p = (ph + off) % 1, f = this.feet[i], s = i ? -1 : 1; let z, y = 0, pit = 0; if (p < duty) { const q = p / duty; z = mix(S, -S, q); pit = q < .18 ? -(1 - q / .18) * .28 * walk : q > .7 ? (q - .7) / .3 * .55 * walk : 0; y = pit > 0 ? pit * .10 : 0; } else { const q = (p - duty) / (1 - duty); z = mix(-S, S, q * q * (3 - 2 * q)); y = Math.sin(q * Math.PI) ** .8 * mix(.09, .26, run) * walk; pit = mix(.75, -.28, ss(.05, .9, q)) * walk; } const w = mix(.150, .125, run); f.set(s * w + dn * Math.sin(T * 5.6) * .02, .095 + y - this.sink, z + .01); if (dn) { const q = Math.sin(T * 5.6 + i * Math.PI); f.y += Math.max(0, q) * .20 * dn; f.z += Math.max(0, q) * .16 * dn; pit += Math.max(0, q) * -.5 * dn; } if (this.sit) { f.set(s * .17, .095 + this.sit * .02 + (1 - this.sit) * y, .42 * this.sit + z * (1 - this.sit)); pit = -.15 * this.sit; } if (this.fy) f.y += this.fy(i, f); this.q1.setFromEuler(new THREE.Euler(pit, s * .12, 0, 'YXZ')); rig.ik((i ? 'R' : 'L') + 'bein', (i ? 'R' : 'L') + 'knie', (i ? 'R' : 'L') + 'fuss', f, V(s * .18, 0, 1), this.q1, 1.0); if (this.onStep && av > .3) { const st = off === 0 ? 0 : 1 - off; const a = (ph0 - st + 1) % 1, b = (ph - st + 1) % 1; if (b < a - .5) this.onStep(i, av); } }; foot(0, 0); foot(1, .5);
    // Arme: Ziel im Raum des Rumpfs, Schwung beim Gehen
    const M0 = rig.M[0]; for (const s of ['R', 'L']) { const p = c[s], H = this.hand[s], q = this.inv[s], sg = s === 'R' ? 1 : -1, sch = Math.sin(ph * TAU) * sg; const T_ = V(p[0], p[1] + br * 2, p[2]).multiply(q), bd = V(p[3], p[4], p[5]).multiply(q).normalize(); const am = walk * (this.clip ? .15 : 1) * mix(.13, .20, run) * (s === 'R' && this.poseN === 'jagd' ? .35 : 1); T_.z += sch * am; T_.y += (Math.abs(sch) * .3 - bob * .6) * am; if (dn) { T_.y += Math.sin(T * 5.6 + (s === 'R' ? 0 : Math.PI)) * .22 * dn; T_.z += .1 * dn; } this.def(T_); T_.applyMatrix4(M0); bd.transformDirection(M0); if (this.reach?.[s]) { T_.lerp(this.reach[s].p, this.reach[s].w); if (this.reach[s].d) bd.lerp(this.reach[s].d, this.reach[s].w).normalize(); }
      const pole = V(q.x * .75, -.55, -.65).transformDirection(M0); const nm = s + 'arm', ne = s + 'elle', nh = s + 'hand'; const E = rig.ik(nm, ne, nh, T_, pole, this.q1.identity(), 1.06); const W = rig.pos(nh, V()); const fw = W.clone().sub(E).normalize(); fw.addScaledVector(bd, -fw.dot(bd)); if (fw.lengthSq() < .02) fw.set(0, -1, 0).addScaledVector(bd, bd.y); fw.normalize(); const X = V().crossVectors(bd, fw); const m = new THREE.Matrix4().makeBasis(bd, fw, X).multiply(H.inv); const hm = rig.M[rig.ix[nh]], P0 = rig.P[rig.ix[nh]]; const w = P0.clone().applyMatrix4(m); m.setPosition(W.x - w.x, W.y - w.y, W.z - w.z); hm.copy(m);
      const cu = c.k[s === 'R' ? 0 : 1], ax1 = H.hz; const zit = s === 'L' ? Math.sin(T * 3.1) * .05 : 0; const sgn = s === 'R' ? 1 : -1; rig.rot(s + 'f1', this.q1.setFromAxisAngle(ax1, sgn * (cu * 1.22 + zit) * -1)); rig.rot(s + 'f2', this.q1.setFromAxisAngle(ax1, sgn * cu * 1.25 * -1)); rig.rot(s + 'daum', this.q1.setFromAxisAngle(H.hd, sgn * cu * .85)); }
    // Schläger liegt in der Handfläche
    { const H = this.hand.R, m = rig.M[rig.ix.Rhand], P0 = rig.P[rig.ix.Rhand]; const p = P0.clone().addScaledVector(H.hd, .098).addScaledVector(H.hx, -.036); this.grip = p; const b = new THREE.Matrix4().makeBasis(V().crossVectors(H.hd, H.hz).normalize(), H.hd, H.hz); b.setPosition(p); this.batG.matrix.multiplyMatrices(m, b); this.batG.matrixWorldNeedsUpdate = true; }
    rig.end(); this.face(dt);
  }
  face(dt) {
    const M0 = this.rig.M[0], T = this.t; this.pup = damp(this.pup, this.pupT, 9, dt); this.glut = damp(this.glut, this.glutT, 3, dt); this.U.uGlut.value = this.glut; this.eyeU.value.set(this.pup, this.herz, this.shine, this.glut); this.blink -= dt; if (this.blink < -.16) this.blink = this.rnd.r(1.6, 5.5); const bl = this.blink < 0 ? Math.sin(clamp(-this.blink / .16, 0, 1) * Math.PI) : 0; for (let i = 0; i < 3; i++) this.lid[i] = damp(this.lid[i], this.lidT[i], 12, dt);
    // Blick: Ziel in Weltkoordinaten
    let gx = Math.sin(T * .7) * .10 + Math.sin(T * 2.3) * .03, gy = Math.sin(T * .53) * .05; if (this.gaze) { const g = this.toRest(this.gaze, V()); const dx = g.x, dy = g.y - 1.8, dz = g.z; gx = clamp(Math.atan2(dx, dz), -.75, .75); gy = clamp(Math.atan2(dy, Math.hypot(dx, dz)), -.5, .45); } this.gx = damp(this.gx, gx, 14, dt); this.gy = damp(this.gy, gy, 14, dt);
    for (const e of this.eyes) { const th = e.s * .417, r = .2235, cc = V(Math.sin(th) * r, 1.80, Math.cos(th) * r), a = this.def(cc.clone()), up = this.def(cc.clone().add(V(0, .05, 0))).sub(a).normalize(), fw = V(Math.sin(th * .55), 0, Math.cos(th * .55)); fw.addScaledVector(up, -fw.dot(up)).normalize(); const X = V().crossVectors(up, fw); e.matrix.makeBasis(X, up, fw).setPosition(a).premultiply(M0); e.matrixWorldNeedsUpdate = true; e.ball.rotation.set(-this.gy, this.gx - e.s * .05 * 0 - th * .55, 0, 'YXZ'); const o = mix(this.lid[0], -.06, bl), l = mix(this.lid[1], -.10, bl); e.up_.rotation.set(-o - this.gy * .5, 0, e.s * this.lid[2], 'ZXY'); e.lo_.rotation.set(l + this.gy * .25, 0, Math.PI - e.s * this.lid[2] * .4, 'ZXY'); }
  }
  // Mienen
  mood(n) { const L = { ruhig: [.55, -.62, 0, .27, 0], boese: [.34, -.50, -.32, .17, 0], jagd: [.62, -.66, -.22, .13, 1], irre: [.92, -.90, 0, .11, .25], verliebt: [.40, -.40, .16, .38, 0], traurig: [.30, -.55, .30, .34, 0], schreck: [.98, -.95, .08, .09, 0], muede: [.12, -.42, 0, .30, 0], zu: [-.05, -.10, 0, .3, 0] }[n]; this.moodN = n; this.lidT = [L[0], L[1], L[2]]; this.pupT = L[3]; this.glutT = L[4]; }
}
