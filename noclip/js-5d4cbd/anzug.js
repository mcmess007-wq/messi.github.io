// Schutzanzug der Mitspieler: ein Netz mit 15 Knochen, Stoff mit Falten, Dreck und Gummi im Shader. Modell "Backrooms Hazmat" von ChickenJoshWhat (CC BY 4.0), gebaut mit werkzeuge/anzug/bau.py
import * as THREE from '../lib/three.module.min.js';
import { HEAD } from './materials.js';
import { hole } from './gfx.js';
const V = THREE.Vector3, NAMEN = ['becken', 'brust', 'kopf', 'oL', 'uL', 'hL', 'oR', 'uR', 'hR', 'bL', 'kL', 'fL', 'bR', 'kR', 'fR'];
const dec = (s, T) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new T(u.buffer); };
let G0 = null, laedt = null;
// Lädt erst, wenn wirklich ein Mitspieler da ist
export function anzugLaden() { return laedt || (laedt = hole('assets/mdl/anzug.json').then((J) => { const n = J.nv, b = J.bb, q = dec(J.p, Uint16Array), P = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) P[i] = b[i % 3] + q[i] / 65535 * (b[3 + i % 3] - b[i % 3]); const A = { position: new THREE.BufferAttribute(P, 3), normal: new THREE.BufferAttribute(dec(J.n, Int8Array), 3, true), aK: new THREE.BufferAttribute(dec(J.k, Uint8Array), 4), aW: new THREE.BufferAttribute(dec(J.w, Uint8Array), 4, true), aM: new THREE.BufferAttribute(dec(J.m, Uint8Array), 1), aF: new THREE.BufferAttribute(dec(J.a, Int8Array), 2, true) }; const geo = (i) => { const g = new THREE.BufferGeometry(); for (const k in A) g.setAttribute(k, A[k]); g.setIndex(new THREE.BufferAttribute(dec(i, Uint16Array), 1)); return g; }; const p = {}; for (const k in J.G) p[k] = new V(...J.G[k]); return G0 = { nah: geo(J.i), fern: geo(J.j), glas: geo(J.gi), glasF: geo(J.gj), p }; }).catch(() => { laedt = null; return null; })); }
export const anzugDa = () => G0;

const VS = `
precision highp float;
in vec3 position,normal; in vec4 aK,aW; in float aM; in vec2 aF; uniform mat4 uBn[15]; uniform mat4 viewMatrix,projectionMatrix; out vec3 vP,vN,vR,vQ; out vec2 vF; flat out float vM;
void main(){
  mat4 M=uBn[int(aK.x+.5)]*aW.x+uBn[int(aK.y+.5)]*aW.y+uBn[int(aK.z+.5)]*aW.z+uBn[int(aK.w+.5)]*aW.w;
  vP=(M*vec4(position,1.)).xyz; vN=mat3(M)*normal; vR=position; vQ=normal; vF=aF; vM=aM; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
}`;
const KOPF = `${HEAD}
in vec3 vR,vQ; in vec2 vF; flat in float vM; uniform vec3 uFarbe; uniform float uZivil;
float h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float n3(vec3 p){ vec3 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
float strich(vec2 p, vec2 a, vec2 b, float r){ vec2 q=p-a,d=b-a; return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.))-r; }
`;
const FS = `${KOPF}
#ifndef LOWQ
float falt(vec3 p){ vec3 q=p*vec3(1.,.55,1.); float a=n3(q*26.+n3(q*11.)*2.5), b=n3(q*61.+a*1.5); return abs(a-.5)*1.25+abs(b-.5)*.42; }
#else
float falt(vec3 p){ return abs(n3(p*vec3(26.,14.,26.))-.5)*1.25; }
#endif
void main(){
  vec3 Ng=normalize(vN); bool innen=!gl_FrontFacing; if(innen) Ng=-Ng; vec3 N=Ng, alb; float rough,spec,ao=1.; int m=int(vM+.5); vec3 R=vR;
  float weit=length(vP-uCam);
  bool ziv=uZivil>.5; if(ziv&&(m==3||R.y>1.52||(m!=2&&R.z<-.17&&R.y>.95))) discard;
  if(m==0||m==4){
    // Stoff: Knitter als Höhe, in der Bildebene abgeleitet
    float h=falt(R), k=1.-smoothstep(3.,9.,weit); vec3 dx=dFdx(vP),dy=dFdy(vP); float hx=dFdx(h),hy=dFdy(h); vec3 r1=cross(dy,Ng),r2=cross(Ng,dx); float det=dot(dx,r1); vec3 gr=sign(det)*(hx*r1+hy*r2); N=normalize(abs(det)*Ng-gr*.0062*k);
    float f1=vF.x, f2=vF.y, gross=n3(R*5.3+7.), fein=n3(R*42.);
    alb=vec3(.80,.635,.095)*(.86+.22*gross)*(.95+.10*fein); alb=mix(alb,vec3(.90,.77,.22),clamp(f1*.55+f2*.25,0.,.6)); alb*=1.-.30*clamp(-f1,0.,1.); alb*=1.-.22*clamp(-f2,0.,1.); ao=clamp(1.+min(f1,0.)*.30+min(f2,0.)*.30,.25,1.);
    rough=.47+.16*gross+.10*fein; spec=.85;
    if(m==4) alb*=vec3(.86,.72,.6);
    // Nähte: Mitte vorn, Schulter, Seiten
    float naht=smoothstep(.0045,.0015,abs(R.x-.004-.006*sin(R.y*9.)))*step(.0,R.z)*step(R.y,1.40)*step(.86,R.y); alb*=1.-.35*naht;
    // Dreck: unten viel, an den Falten hängt er
    float d=smoothstep(.62,.30,R.y)*.85+.16*smoothstep(1.1,.6,R.y)+.015; float s1=n3(R*vec3(17.,9.,17.)+3.), s2=n3(R*60.); float dr=smoothstep(.50,.74,s1*.72+s2*.28+d*.22-clamp(f1,-.5,.5)*.12)*clamp(d*1.5,0.,1.); alb=mix(alb,vec3(.055,.043,.022),dr*.88); rough=mix(rough,.92,dr); alb=mix(alb,alb*vec3(.72,.66,.50),smoothstep(.75,.28,R.y)*.55);
    alb*=1.-.13*smoothstep(.55,.8,n3(R*vec3(3.4,1.8,3.4)+19.));
    if(m==0){
      // in der Kapuze ist es dunkel
      if(R.y>1.40&&(innen||(R.z>-.075&&length((R.xy-vec2(.0015,1.661))/vec2(.1065,.150))<1.0))){ alb=vec3(.008); rough=.95; spec=.05; ao=.15; }
      // Schlitze am Oberschenkel, schwarzes Gummi
      if(R.z>.02){ float a=strich(R.xy,vec2(.095,.735),vec2(.178,.712),.0085); if(a<0.){ alb=vec3(.012); rough=.42; ao=.75; } else ao*=smoothstep(-.004,.010,a)*.5+.5; }
      // Klebeband in der Farbe des Spielers: beide Oberarme und quer über den Rucksack
      float sx=abs(R.x); vec2 q=vec2(sx,R.y)-vec2(.207,1.4536); vec2 dr2=normalize(vec2(.154,-.150)); float t=dot(q,dr2); bool arm=sx>.215&&t>.085&&t<.128&&R.y>1.22; bool ruck=R.z<-.19&&abs(R.y-1.205+.004*sin(R.x*40.))<.024; if(arm||ruck){ float kn=n3(R*90.); alb=uFarbe*(.80+.30*kn)*(1.-.45*clamp(-f1,0.,1.)); rough=.36+.2*kn; alb=mix(alb,vec3(.06,.05,.03),smoothstep(.60,.80,s1)*.5); }
    }
    // ohne Anzug: Jeans und dunkler Pulli
    if(ziv){ float w=.5+.5*sin((R.x+R.y)*900.); float j=smoothstep(.955,.945,R.y); if(R.y<1.25&&abs(R.x)>.24) j=0.; alb=mix(vec3(.035,.037,.045),vec3(.055,.085,.150)*(.85+.3*w*(1.-smoothstep(.6,2.,weit))),j)*(.75+.5*gross)*(1.-.30*clamp(-f1,0.,1.)); rough=.88; spec=.25; }
  } else if(m==1){ float f=n3(R*70.); alb=vec3(.016,.017,.018)*(.8+.6*f); rough=.40+.22*f; spec=.8; float s=smoothstep(.55,.8,n3(R*31.)); alb=mix(alb,vec3(.05,.042,.028),s*.5); if(ziv&&R.y<1.3&&abs(R.x)>.3){ alb=vec3(.46,.27,.19)*(.85+.25*f); rough=.6; } }
  else if(m==2){ float f=n3(R*vec3(40.,24.,40.)), g=n3(R*9.); alb=vec3(.68,.25,.035)*(.80+.30*g); rough=.36+.22*f; spec=.9; float d=smoothstep(.16,.0,R.y)*.9+.22; float s=smoothstep(.52,.78,n3(R*19.)*.7+f*.3+d*.30); alb=mix(alb,vec3(.050,.038,.022),s*.9); rough=mix(rough,.9,s); if(R.y<.020){ alb=vec3(.02); rough=.8; } if(ziv){ alb=(R.y<.035?vec3(.42):vec3(.03))*(.8+.4*f); rough=.7; } }
  else { float f=n3(R*80.); alb=vec3(.050,.052,.050)*(.8+.5*f); rough=.34+.15*f; spec=1.4; ao=.75; /* Brillengläser und Filter glänzen heller */ alb*=1.+1.6*smoothstep(.55,1.,vQ.z)*smoothstep(1.60,1.63,R.y); }
  vec3 c=lit(vP,N,Ng,alb,rough,spec,ao,false); if(m==3) c*=.95; outC=vec4(fog(c,vP),1.);
}`;
// Sichtscheibe: nur der Glanz kommt dazu, die Gasmaske dahinter bleibt zu sehen
const GS = `${KOPF}
void main(){ vec3 Ng=normalize(vN); float k=n3(vR*26.), z=n3(vR*vec3(140.,60.,140.)); vec3 N=normalize(Ng+(k-.5)*.05); vec3 c=lit(vP,N,Ng,vec3(.005,.0055,.005)*(.6+1.6*smoothstep(.55,.85,k)),.09+.10*z,1.7,1.,false); outC=vec4(c*exp(-length(vP-uCam)*uFog),1.); }`;

export class Anzug {
  constructor(g, farbe, zivil = false) {
    const p = G0.p, mats = g.gfx.mats; this.g = g; this.zivil = zivil; this.wurzel = new THREE.Group(); this.wurzel.rotation.order = 'YXZ'; const R = this.wurzel, B = this.B = [], inv = this.inv = [], J = (par, name, vater, richt) => { const o = new THREE.Object3D(); o.rotation.order = 'YXZ'; par.add(o); B[NAMEN.indexOf(name)] = o; return o; };
    const unten = new V(0, -1, 0), bind = (name, pos, dir) => { const q = new THREE.Quaternion(); if (dir) q.setFromUnitVectors(unten, dir.clone().normalize()); inv[NAMEN.indexOf(name)] = new THREE.Matrix4().compose(pos, q, new V(1, 1, 1)).invert(); };
    this.be = J(R, 'becken'); this.be.position.copy(p.becken); bind('becken', p.becken); this.hu = J(R, 'brust'); this.hu.position.copy(p.becken); bind('brust', p.becken); this.ko = J(this.hu, 'kopf'); this.ko.position.subVectors(p.hals, p.becken); bind('kopf', p.hals);
    const d = (a, b) => new V().subVectors(p[b], p[a]); this.a = ['L', 'R'].map((s) => { const o = J(this.hu, 'o' + s), u = J(o, 'u' + s), h = J(u, 'h' + s); o.position.subVectors(p['s' + s], p.becken); bind('o' + s, p['s' + s], d('s' + s, 'e' + s)); u.position.y = -d('s' + s, 'e' + s).length(); bind('u' + s, p['e' + s], d('e' + s, 'h' + s)); h.position.y = -d('e' + s, 'h' + s).length(); bind('h' + s, p['h' + s], d('e' + s, 'h' + s)); return [o, u, h]; });
    this.hy = (p.bL.y + p.bR.y) / 2; this.fy = (p.fL.y + p.fR.y) / 2; this.b = ['L', 'R'].map((s) => { const o = J(R, 'b' + s), k = J(o, 'k' + s), f = J(k, 'f' + s), l1 = d('b' + s, 'k' + s).length(), l2 = d('k' + s, 'f' + s).length(); o.position.copy(p['b' + s]); bind('b' + s, p['b' + s], d('b' + s, 'k' + s)); k.position.y = -l1; bind('k' + s, p['k' + s], d('k' + s, 'f' + s)); f.position.y = -l2; bind('f' + s, p['f' + s]); return [o, k, f, l1, l2]; });
    this.out = NAMEN.map(() => new THREE.Matrix4()); const U = () => ({ uBn: { value: this.out }, uFarbe: { value: new V(...farbe) }, uZivil: { value: zivil ? 1 : 0 } }); this.mesh = new THREE.Mesh(G0.nah, mats.raw(VS, FS, U(), {}, { side: THREE.DoubleSide })); this.glas = new THREE.Mesh(G0.glas, mats.raw(VS, GS, U(), {}, { side: THREE.FrontSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); for (const m of [this.mesh, this.glas]) { m.frustumCulled = false; R.add(m); } this.mesh.renderOrder = 2; this.glas.renderOrder = 6; if (zivil) this.glas.visible = false;
  }
  // nach jeder Haltung: Knochen ausrechnen, weit weg reicht das kleine Netz
  fertig(d) { const R = this.wurzel; R.updateMatrixWorld(true); for (let i = 0; i < 15; i++) this.out[i].multiplyMatrices(this.B[i].matrixWorld, this.inv[i]); const f = d > (this.g.gfx.q.lowq ? 3 : 9); this.mesh.geometry = f ? G0.fern : G0.nah; this.glas.geometry = f ? G0.glasF : G0.glas; }
}
