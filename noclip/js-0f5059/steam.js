// Dampfstrahlen: beleuchtete Partikel, die aus Rohren zischen. Werden vom Lichtvolumen, Punktlichtern und der Lampe angestrahlt.
import * as THREE from '../lib/three.module.min.js';
import { COMMON, SHADE } from './glsl.js';
const V = THREE.Vector3;
const VS = `${COMMON}
${SHADE}
in vec3 position; in vec4 aR; in vec2 aQ; uniform mat4 viewMatrix,projectionMatrix;
uniform vec3 uO,uD; uniform float uK,uLen,uW,uSp,uRise,uA; out vec2 vQ; out vec4 vC; out float vT;
void main(){
  float a=fract(uTime*uSp*(.75+.5*aR.y)+aR.x), t=pow(a,.62); vec3 T=normalize(abs(uD.y)>.8?cross(uD,vec3(1.,0.,0.)):cross(uD,vec3(0.,1.,0.))), B=cross(uD,T);
  float an=aR.z*6.2832+a*2.3*(aR.w-.5), sp=uW*(.10+t*(.55+.45*aR.w)); vec3 P=uO+uD*uLen*t+(T*cos(an)+B*sin(an))*sp*(.25+.75*aR.y)+vec3(0.,uRise*a*a,0.);
  P+=vec3(sin(uTime*1.7+aR.x*40.),cos(uTime*1.3+aR.z*50.)*.5,cos(uTime*1.9+aR.y*30.))*.07*a; P.y=clamp(P.y,.02,uH-.03);
  float sz=mix(.05,.62,t)*uW*(.75+.5*aR.w); vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),U=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
  float ro=aR.z*6.28+a*(aR.x-.5)*2.6, c=cos(ro), s=sin(ro); vec2 q=vec2(aQ.x*c-aQ.y*s,aQ.x*s+aQ.y*c); vec3 W=P+(R*q.x+U*q.y)*sz;
  float e=(volE(P,vec3(0.,1.,0.),vec2(0.))+volE(P,vec3(0.,-1.,0.),vec2(0.)))*.5; vec3 L=eCol(e)*.44;
  for(int i=0;i<NPL;i++){ float r=uPL[i].w; if(r<=0.) continue; vec3 l=uPL[i].xyz-P; l.xz-=uS*floor(l.xz/uS+.5); float d2=dot(l,l); if(d2>r*r) continue; float f=1.-d2/(r*r); L+=uPLc[i]*f*f/(d2+.35)*.26; }
  if(uFl.x>.001){ vec3 l=uFlPos-P; float d=length(l), k=dot(-l/d,uFlDir), x=acos(clamp(k,-1.,1.))/acos(uFl.z); L+=vec3(1.,.955,.86)*uFl.x*(exp(-x*x*7.)+.25*smoothstep(1.,.35,x))/(.6+d*d*.34)*.34; }
  float D=length(W-uCam); float al=smoothstep(0.,.07,a)*(1.-smoothstep(.45,1.,a))*uK*uA*smoothstep(.12,.95,D)*mix(1.5,.75,t);
  vQ=aQ; vC=vec4(L,al); vT=aR.x*17.+a*.5; gl_Position=projectionMatrix*viewMatrix*vec4(W,1.); if(uK<.004) gl_Position=vec4(2.,2.,2.,1.);
}`;
const FS = `precision highp float; precision highp sampler2D; in vec2 vQ; in vec4 vC; in float vT; out vec4 outC; uniform sampler2D uMacro;
void main(){ float r=dot(vQ,vQ); if(r>1.) discard; vec3 n=texture(uMacro,vQ*.11+vec2(vT*.37,vT*.61)).rgb; float a=(1.-r)*(1.-r)*smoothstep(.26,.80,n.r*.6+n.b*.55); a=clamp(a*vC.a,0.,.9); float sh=.42+.95*smoothstep(.25,.75,n.g*.55+n.b*.45)*(.72+.4*vQ.y); outC=vec4(vC.rgb*a*sh,a*.80); }`;
let GEO = null; const geo = () => { if (GEO) return GEO; const n = 46, G = new THREE.InstancedBufferGeometry(), q = new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), r = new Float32Array(n * 4); let s = 7; const R = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; for (let i = 0; i < n; i++) { r[i * 4] = (i + R() * .6) / n; r[i * 4 + 1] = R(); r[i * 4 + 2] = R(); r[i * 4 + 3] = R(); } G.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3)); G.setAttribute('aQ', new THREE.BufferAttribute(q, 2)); G.setAttribute('aR', new THREE.InstancedBufferAttribute(r, 4)); G.setIndex([0, 1, 2, 0, 2, 3]); G.instanceCount = n; return GEO = G; };
export class Steam {
  constructor(g) { this.g = g; this.L = []; this.free = []; }
  // {x,y,z, d:[dx,dy,dz], len, w, k (Ziel 0..1), sp, rise, a, vol, snd}
  add(o) {
    const g = this.g, alt = this.free.pop(), m = alt?.m || this.mk(); const d = new V(...o.d).normalize(), U = m.uniforms; U.uO.value.set(o.x, o.y, o.z); U.uD.value.copy(d); U.uLen.value = o.len || 1.6; U.uW.value = o.w || .5; U.uSp.value = o.sp || .8; U.uRise.value = o.rise ?? .4; U.uA.value = o.a ?? .42; const J = { ...o, m, k: 0, tgt: o.k ?? 1, sp0: o.sp || .8, far: o.far || 26 };
    U.uK.value = 0; J.o = alt?.o || new THREE.Mesh(geo(), m); J.o.frustumCulled = false; J.o.renderOrder = 22; J.o.visible = false; g.ents.group.add(J.o); this.L.push(J); return J;
  }
  mk() { const m = this.g.gfx.mats.raw(VS, FS, { uO: { value: new V() }, uD: { value: new V() }, uK: { value: 0 }, uLen: { value: 1 }, uW: { value: .5 }, uSp: { value: 1 }, uRise: { value: 0 }, uA: { value: .4 } }, {}, { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }); this.g.ents.own.push(m); return m; }
  // kurzer Stoß, danach verschwindet der Strahl
  burst(o, t = 2) { const J = this.add(o); J.life = t; if (o.vol !== 0) this.g.audio.at('steam_burst', o.x, o.y, o.z, { vol: o.vol ?? 1.1, ref: 2.6, send: .8, rate: .92 + Math.random() * .16 }); return J; }
  drop(J) { J.snd?.stop(.2); this.g.ents.group.remove(J.o); const i = this.L.indexOf(J); if (i >= 0) { this.L.splice(i, 1); this.free.push({ o: J.o, m: J.m }); } }
  clear() { for (const J of [...this.L]) this.drop(J); }
  // Flimmernde Luft: bis zu vier nahe Strahlen im Blick als Kreise auf dem Bild. Nur wenn keine Wand dazwischen ist
  hitze(H, c) {
    const g = this.g, w = g.world, v = this._v ||= new V(), p = c.position, x = w.wrap(p.x), z = w.wrap(p.z), tv = Math.tan(c.fov * Math.PI / 360) * 2; let n = 0;
    for (const J of this.L) { if (n > 3) break; if (!J.o.visible || J.k < .05) continue; const U = J.m.uniforms, l = U.uLen.value * .5; v.copy(U.uO.value).addScaledVector(U.uD.value, l); const dx = v.x - p.x, dz = v.z - p.z, d = v.distanceTo(p); if (d > 11 || d < .5) continue; v.y += .15; v.project(c); if (v.z > 1 || Math.abs(v.x) > 1.5 || Math.abs(v.y) > 1.5 || !g.field.clear2D(x, z, dx * .92, dz * .92, .02)) continue; H[n++].set(v.x * .5 + .5, v.y * .5 + .5, (l + U.uW.value * .8) / (d * tv), J.k * Math.min(1, (11 - d) / 4)); }
    for (; n < 4; n++) H[n].w = 0;
  }
  update(dt) {
    const g = this.g, w = g.world, c = g.gfx.camera.position; for (const J of [...this.L]) { if (J.life !== undefined) { J.life -= dt; if (J.life <= 0) J.tgt = 0; if (J.life <= 0 && J.k < .01) { this.drop(J); continue; } } J.k += (J.tgt - J.k) * Math.min(1, dt * (J.tgt > J.k ? 7 : 2.2)); const d = w.dist(c.x, c.z, J.x, J.z); J.o.visible = J.k > .004 && d < J.far; const U = J.m.uniforms; U.uK.value = J.k; U.uO.value.x = w.near(J.x, c.x); U.uO.value.z = w.near(J.z, c.z);
      if (J.loop) { if (!J.snd?.live && g.state !== 'dead' && d < 20 && J.tgt > .02 && g.audio.ctx) J.snd = g.audio.at('steam', J.x, J.y, J.z, { vol: 0, loop: true, ref: 1.8, send: .5 }); J.snd?.set({ vol: J.k * J.loop }); if (J.snd && (d > 26 || J.k < .01)) { J.snd.stop(.3); J.snd = null; } } }
  }
}
