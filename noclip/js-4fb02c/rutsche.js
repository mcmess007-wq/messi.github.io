// Die Rutsche: ein nasses Kunststoffrohr. Sie beginnt hinter einem Fenster im Innenhof und endet in der Decke der Poolrooms.
import * as THREE from '../lib/three.module.min.js';
import { Kit, lin } from './kit.js';
const V = THREE.Vector3, clamp = (a, b, c) => Math.max(b, Math.min(c, a)), sm = (t) => t * t * (3 - 2 * t), UP = new V(0, 1, 0), DS = .3, R0 = .74;
const VS = `precision highp float; in vec3 position,normal; in vec2 uv; uniform mat4 modelViewMatrix,projectionMatrix; uniform mat3 normalMatrix; out vec2 vU; out vec3 vP,vN; void main(){ vU=uv; vec4 p=modelViewMatrix*vec4(position,1.); vP=p.xyz; vN=normalMatrix*normal; gl_Position=projectionMatrix*p; }`;
// vU.x = Meter auf der Rutsche, vU.y = Winkel (0 unten, ±.5 oben)
const FS = `precision highp float; in vec2 vU; in vec3 vP,vN; out vec4 outC; uniform float uT,uL,uV,uZ,uHell; 
float h1(float n){ return fract(sin(n*127.1)*43758.5453); } float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float kap(vec2 p,vec2 a,vec2 b,float r){ vec2 q=p-a,d=b-a; float t=clamp(dot(q,d)/dot(d,d),0.,1.); return length(q-d*t)-r; }
void main(){
  float s=vU.x,a=vU.y,q=abs(a)*2.,sec=floor(s/2.4),f=fract(s/2.4); vec3 N=normalize(vN),E=normalize(-vP);
  // Licht von draußen scheint durch das Plastik, in der Mitte fehlt es
  float dun=1.-smoothstep(.40,.47,s/uL)*(1.-smoothstep(.70,.77,s/uL)), lp=0.; for(int i=-1;i<=1;i++){ float n=floor(s/5.2)+float(i),c=(n+.5)*5.2,w=(h1(n+3.)-.5)*.7; float da=a-(.32+w*.3)*sign(h1(n)-.5),dd=(s-c); da-=floor(da+.5); lp+=exp(-dd*dd*.42-da*da*14.)*(.6+.7*h1(n+7.)); }
  vec3 pl=mix(vec3(.045,.30,.32),vec3(.07,.36,.27),h1(sec)); pl*=.75+.35*ns(vec2(s*1.1,a*7.)); 
  float schm=smoothstep(.45,.85,ns(vec2(s*.8,a*9.+4.)))*smoothstep(.1,.5,q); pl*=1.-.45*schm;
  vec3 li=vec3(1.,.93,.74)*lp*2.3+vec3(.35,.62,.66)*.30*(.35+.65*q); li*=uHell*(.035+.965*dun);
  // Jemand steht draußen an der Rutsche: Umriss gegen einen grellen Fleck
  float sF=uL*.585; float qa=(a<-.22?a+1.:a)*2.; vec2 g=vec2((s-sF),(qa-.02)*1.15); float Lf=0.; if(abs(s-sF)<3.2){ vec2 b=g; Lf=exp(-g.x*g.x*.55)*smoothstep(.02,.35,qa)*smoothstep(1.5,1.05,qa); float d=kap(b,vec2(0.,.05),vec2(0.,.62),.13); d=min(d,length((b-vec2(0.,.84))*vec2(1.,.8))-.115); d=min(d,kap(b,vec2(-.10,.62),vec2(-.62,.55),.045)); d=min(d,kap(b,vec2(-.62,.55),vec2(-.74,.86),.038)); d=min(d,kap(b,vec2(.10,.62),vec2(.55,.50),.045)); d=min(d,kap(b,vec2(.55,.50),vec2(.70,.82),.038)); for(int i=0;i<4;i++){ float k=float(i)*.07-.105; d=min(d,kap(b,vec2(-.74,.86),vec2(-.76+k*1.4,1.02-abs(k)*.5),.014)); d=min(d,kap(b,vec2(.70,.82),vec2(.72+k*1.4,.98-abs(k)*.5),.014)); } Lf*=smoothstep(-.03,.07,d); li+=vec3(1.,.90,.70)*Lf*2.6*uHell; }
  vec3 c=pl*li;
  // Stöße zwischen den Rohrteilen, mit Schrauben
  float na=smoothstep(.022,.010,abs(f-.5)); c*=1.-.72*na; c+=vec3(.25,.42,.42)*smoothstep(.032,.024,abs(f-.5))*(1.-na)*.10*li;
  // Wasser läuft unten mit, darüber einzelne Tropfen
  float bed=smoothstep(.34,.10,q+.05*ns(vec2(s*2.,uT))), str=ns(vec2(s*1.6-uT*9.,a*46.))*ns(vec2(s*4.6-uT*15.,a*90.+3.)); vec3 wa=vec3(.55,.85,.86)*(pow(str,1.6)*1.9+.05); c=mix(c,c*.8+wa*(.10+.9*(dun*.75+.06))*.55*uHell,bed); c+=vec3(.8,1.,1.)*smoothstep(.62,.8,str)*bed*.55*uHell*(.10+.9*dun);
  float tr=smoothstep(.84,.93,ns(vec2(s*34.,a*170.)))*smoothstep(.3,.6,q); c+=vec3(.6,.8,.8)*tr*.16*(lp+.1)*uHell*(.05+.95*dun);
  // nasser Glanz
  float fr=pow(1.-clamp(abs(dot(N,E)),0.,1.),4.); c+=(vec3(.42,.62,.60)*(lp*.5+.18)*dun+vec3(.02,.03,.03))*fr*uHell*(1.-.6*na);
  // Tiefe: weiter vorn Dunst, am Ende das Licht der Halle
  float z=length(vP); c=mix(c,vec3(.10,.22,.22)*uHell*(.05+.95*dun),1.-exp(-z*.035)); c+=vec3(.45,.95,.88)*uZ*exp(-(uL-s)*.55)*.8;
  outC=vec4(c*uV,1.);
}`;

// Linie aus Stücken [Länge, Krümmung, Gefälle]: läuft vom Startpunkt in Blickrichtung hinunter
export function linie(o, st, back) { const P = []; let x = o.x, y = o.y, z = o.z, h = o.h, pi = st[0][2]; const add = (k) => P.push({ p: new V(x, y, z), k, h, pi }); add(st[0][1]); const sg = back ? -1 : 1; for (const [l, k, g] of st) for (let i = 0, n = Math.round(l / DS); i < n; i++) { pi += (g - pi) * .16; h += k * DS * sg; const c = Math.cos(pi); x += -Math.sin(h) * c * DS * sg; z += -Math.cos(h) * c * DS * sg; y -= Math.sin(pi) * DS * sg; add(k); } if (back) P.reverse(); P.forEach((q, i) => { const a = P[Math.max(0, i - 1)].p, b = P[Math.min(P.length - 1, i + 1)].p; q.t = b.clone().sub(a).normalize(); q.s = new V().crossVectors(q.t, UP).normalize(); q.u = new V().crossVectors(q.s, q.t); }); for (let n = 0; n < 6; n++) P.forEach((q, i) => { q.kk = ((P[i - 1] || q).k + q.k * 2 + (P[i + 1] || q).k) / 4; if (i === P.length - 1) P.forEach((e) => { e.k = e.kk; }); }); return P; }
function rohr(P, r, aussen, M = 30) { const n = P.length, pos = [], nor = [], uv = [], ix = []; P.forEach((q, i) => { for (let j = 0; j <= M; j++) { const a = j / M - .5, w = a * 6.2832, c = -Math.cos(w), s = Math.sin(w), nx = q.u.x * c + q.s.x * s, ny = q.u.y * c + q.s.y * s, nz = q.u.z * c + q.s.z * s, k = aussen ? 1 : -1; pos.push(q.p.x + nx * r, q.p.y + ny * r, q.p.z + nz * r); nor.push(nx * k, ny * k, nz * k); uv.push(i * DS, a); if (i < n - 1 && j < M) { const A = i * (M + 1) + j, B = A + M + 1; if (aussen) ix.push(A, B, A + 1, B, B + 1, A + 1); else ix.push(A, A + 1, B, B, A + 1, B + 1); } } }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); return g; }

export class Rutsche {
  // P: Punkte relativ zu (x, z)
  constructor(g, x, z, P) { this.g = g; this.x = x; this.z = z; this.P = P; this.L = (P.length - 1) * DS; this.m = g.gfx.mats.raw(VS, FS, { uT: { value: 0 }, uL: { value: this.L }, uV: { value: 1 }, uZ: { value: 0 }, uHell: { value: 1 } }, {}, { side: THREE.DoubleSide }); g.ents.own.push(this.m); this.mesh = new THREE.Mesh(rohr(P, R0), this.m); this.mesh.frustumCulled = false; g.ents.group.add(this.mesh); }
  ort() { const w = this.g.world, c = this.g.gfx.camera.position; this.mesh.position.set(this.fest ? this.fest[0] : w.near(this.x, c.x), 0, this.fest ? this.fest[1] : w.near(this.z, c.z)); }
  at(s) { const P = this.P, u = clamp(s / DS, 0, P.length - 1.001), i = Math.floor(u), f = u - i, a = P[i], b = P[i + 1]; const l = (k) => a[k].clone().lerp(b[k], f); const T = l('t').normalize(); return { p: l('p').addScaledVector(T, Math.max(0, s - this.L)), t: T, s: l('s').normalize(), u: l('u').normalize(), k: a.k + (b.k - a.k) * f }; }
  // Kamera im Rohr: in Kurven trägt es dich die Wand hoch
  kamera(c, s, v, t, dt) { const q = this.at(s), n = this.at(s + 2.6); const b = clamp(Math.atan(q.k * v * v / 9.8), -1.15, 1.15); this.b = (this.b || 0) + (b - (this.b || 0)) * Math.min(1, dt * 5); const sb = Math.sin(this.b), cb = Math.cos(this.b), U = q.u.clone().multiplyScalar(cb).addScaledVector(q.s, sb * -1); const o = q.p.clone().addScaledVector(U, -.30); c.position.set(this.mesh.position.x + o.x, o.y, this.mesh.position.z + o.z); const e = n.p.clone().addScaledVector(U, -.16).sub(o).normalize(); const j = .012 * v / 9; c.up.copy(U); c.lookAt(c.position.x + e.x + Math.sin(t * 31) * j, c.position.y + e.y + Math.sin(t * 37 + 1) * j, c.position.z + e.z + Math.sin(t * 29 + 2) * j); c.up.set(0, 1, 0); this.m.uniforms.uT.value = t; }
  weg() { this.mesh.visible = false; }
  dispose() { this.g.ents.group.remove(this.mesh); this.mesh.geometry.dispose(); this.m.dispose(); }
}

// Weg über der Decke der Poolrooms: eine lange Schraube, dann eine Gegenkurve, dann das Loch
export const poolWeg = (h) => linie({ x: 0, y: 3.15, z: 0, h }, [[3.4, 0, .62], [9, .20, .42], [13, .235, .26], [3, 0, .24], [11, -.23, .30], [12, .21, .24], [5, 0, .30], [4, 0, .5]], true);
// Das Stück, das aus der Decke schaut
export function stutzen(P, H) {
  const k = new Kit(), n = P.length, S = P.slice(n - 11), F = (x, y, z) => { const v = .74 + .26 * Math.sin(x * 9 + Math.sin(z * 7 + y * 3) * 2) * Math.sin(y * 11 + z * 5); return [.03 * v, .22 * v, .24 * v, .22]; }; k.add(rohr(S, R0 + .055, true, 34), F, .22); k.add(rohr(S, R0 + .03, false, 34), (x, y, z) => { const v = clamp((3.9 - y) * .9, .02, 1); return [.03 * v, .17 * v, .18 * v, .2]; }, .2); const e = P[n - 1], T = (q, r, d, c, ro) => { const g = new THREE.TorusGeometry(r, d, 10, 40), m = new THREE.Matrix4().makeBasis(q.s, q.u, q.t.clone().negate()); m.setPosition(q.p); g.applyMatrix4(m); k.add(g, c, ro); }; T(e, R0 + .045, .035, lin('#c9a21c'), .3); T(P[n - 6], R0 + .07, .03, lin('#1d5b5e'), .35); const C = P[n - 11], cg = new THREE.CircleGeometry(R0 + .04, 30), m = new THREE.Matrix4().makeBasis(C.s, C.u, C.t.clone().negate()); m.setPosition(C.p); cg.applyMatrix4(m); k.add(cg.clone(), [.002, .004, .004], .9); const cg2 = cg.clone(); cg2.applyMatrix4(new THREE.Matrix4().makeTranslation(C.t.x * .01, C.t.y * .01, C.t.z * .01)); k.add(cg2, [.002, .004, .004], .9); let i = n - 1; while (i > 0 && P[i].p.y < H - .02) i--; const fl = new THREE.RingGeometry(.2, 1.12, 40, 1); fl.scale(1, 1.22, 1); fl.rotateX(Math.PI / 2); fl.rotateY(P[i].h); fl.translate(P[i].p.x, H - .012, P[i].p.z); k.add(fl, lin('#39595a'), .4); return k.build();
}
