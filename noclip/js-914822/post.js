// Nachbearbeitung: Bloom, automatische Belichtung wie bei einem Camcorder, Bandkassetten-Look (YIQ).
import * as THREE from '../lib/three.module.min.js';
import { Pass } from './lighting.js';

const H = `precision highp float; precision highp sampler2D; in vec2 vUv; out vec4 o; uniform sampler2D uT; uniform vec2 uPx;`;
const DOWN = `${H} uniform float uFirst;
vec3 s(vec2 d){ return min(textureLod(uT,vUv+d*uPx,0.).rgb,vec3(60.)); }
vec3 k(vec3 c){ return c/(1.+dot(c,vec3(.33))); }
void main(){
  vec3 a=s(vec2(-2,-2)),b=s(vec2(0,-2)),c=s(vec2(2,-2)),d=s(vec2(-2,0)),e=s(vec2(0)),f=s(vec2(2,0)),g=s(vec2(-2,2)),h=s(vec2(0,2)),i=s(vec2(2,2));
  vec3 j=s(vec2(-1,-1)),l=s(vec2(1,-1)),m=s(vec2(-1,1)),n=s(vec2(1,1));
  vec3 r;
  if(uFirst>.5){ vec3 q0=k((j+l+m+n)*.25),q1=k((a+b+d+e)*.25),q2=k((b+c+e+f)*.25),q3=k((d+e+g+h)*.25),q4=k((e+f+h+i)*.25); r=q0*.5+(q1+q2+q3+q4)*.125; r=r/max(1.-dot(r,vec3(.33)),.05); }
  else r=(j+l+m+n)*.125+(a+c+g+i)*.03125+(b+d+f+h)*.0625+e*.125;
  o=vec4(r,1.);
}`;
const UP = `${H} uniform float uAmt;
void main(){ vec2 p=uPx; vec3 r=textureLod(uT,vUv,0.).rgb*4.;
  r+=(textureLod(uT,vUv+vec2(p.x,0.),0.).rgb+textureLod(uT,vUv-vec2(p.x,0.),0.).rgb+textureLod(uT,vUv+vec2(0.,p.y),0.).rgb+textureLod(uT,vUv-vec2(0.,p.y),0.).rgb)*2.;
  r+=textureLod(uT,vUv+p,0.).rgb+textureLod(uT,vUv-p,0.).rgb+textureLod(uT,vUv+vec2(p.x,-p.y),0.).rgb+textureLod(uT,vUv+vec2(-p.x,p.y),0.).rgb;
  o=vec4(r/16.*uAmt,1.); }`;
const LUM = `${H}
void main(){ float s=0.,w=0.; for(int y=0;y<5;y++) for(int x=0;x<7;x++){ vec2 q=(vec2(float(x),float(y))+.5)/vec2(7.,5.); vec2 c=q-.5; float k=exp(-dot(c,c)*3.5); vec3 t=textureLod(uT,q,0.).rgb; s+=log(max(dot(t,vec3(.3,.6,.1)),.0008))*k; w+=k; } o=vec4(exp(s/w),0.,0.,1.); }`;

// Kamera: Linse, Belichtung, Farbkurve -> Bild fürs Band
const CAM = `${H}
uniform sampler2D uBloom,uLum; uniform float uTime,uExp,uDist,uVig,uCA,uBloomK,uFade,uGain,uNight,uSat,uFlash; uniform vec3 uGrade; uniform vec2 uShake; uniform sampler2D uOsd; uniform float uOsdK; uniform vec3 uBew; uniform vec4 uHitze[4]; uniform float uAsp;
vec2 lens(vec2 u,float k){ vec2 c=u-.5; float r=dot(c,c); return .5+c*(1.+k*r)/(1.+k*.5); }
vec3 tone(vec3 x){ x=max(x,0.); vec3 a=x*(x*2.35+.05), b=x*(x*2.25+.62)+.12; return a/b; }
void main(){
  vec2 u=lens(vUv,uDist);
  // heat haze: heiße Luft um Dampfstrahlen bricht das Bild. xy = Mitte, z = Größe, w = Stärke
  { vec2 hz=vec2(0.); float hw=0., t=uTime*5.; for(int i=0;i<4;i++){ vec4 q=uHitze[i]; if(q.w<=0.) continue; vec2 p=(u-q.xy)*vec2(uAsp,1.)/q.z; float f=dot(p,p); if(f>2.6) continue; float k=q.w*exp(-f*2.2); p*=9.; hw+=k; hz+=k*q.z*vec2(sin(p.y*2.3-t*1.3+sin(p.x*1.7+t*.6)*1.3)+.5*sin(p.y*5.1-t*2.1),.6*sin(p.x*2.9+p.y*1.7-t*1.1)); } u+=hz/max(1.,hw)*.0042; }
  vec2 c=u-.5; float ca=uCA*dot(c,c);
  vec3 h; h.r=textureLod(uT,u+c*ca,0.).r; h.g=textureLod(uT,u,0.).g; h.b=textureLod(uT,u-c*ca,0.).b;
  // camera motion blur: entlang der Drehung (xy) und beim Rennen vom Rand zur Mitte (z)
  vec2 mv=uBew.xy+c*uBew.z*smoothstep(.02,.30,dot(c,c)); if(dot(mv,mv)>1.5e-6){ float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5; vec3 s=h; for(int i=-3;i<=3;i++){ if(i==0) continue; s+=textureLod(uT,u+mv*(float(i)+j)/6.5,0.).rgb; } h=s/7.; }
  vec3 b=textureLod(uBloom,u,0.).rgb;
  float L=textureLod(uLum,vec2(.5),0.).r;
  float e=uExp*clamp(.115/pow(max(L,.0009),.62),.35,uGain);
  h=(h+b*uBloomK)*e;
  float v=1.-uVig*smoothstep(.10,.62,dot(c,c)); h*=v;
  h*=uGrade;
  float y=dot(h,vec3(.3,.59,.11)); h=mix(vec3(y),h,uSat);
  if(uNight>0.){ float n=y*3.2; h=mix(h,vec3(.42,1.,.50)*n,uNight); }
  h=tone(h)*uFade+uFlash;
  if(u.x<0.||u.y<0.||u.x>1.||u.y>1.) h=vec3(0.);
  h=pow(clamp(h,0.,1.),vec3(1./2.2)); vec4 os=textureLod(uOsd,vUv,0.); h=mix(h,os.rgb,os.a*uOsdK);
  o=vec4(h,e);
}`;

// Weiche Helligkeit und Farbe des Bands, 18 Abtastungen: einmal in halber Breite, statt für jeden Bildpunkt des Bildschirms
const WEICH = `${H}
uniform float uAmt,uKlar; uniform vec2 uRes;
vec3 yiq(vec3 c){ return vec3(dot(c,vec3(.299,.587,.114)),dot(c,vec3(.596,-.274,-.322)),dot(c,vec3(.211,-.523,.312))); }
void main(){
  float A=uAmt, lines=mix(uRes.y,486.,step(.01,A)), cw=uRes.x/mix(760.,1300.,uKlar); vec2 dx=vec2(1./uRes.x,0.);
  float yb=0.,wb=0.; for(int i=-3;i<=3;i++){ float f=float(i); float w=exp(-f*f*.18); yb+=dot(textureLod(uT,vUv+dx*(f*2.1*cw-.6*cw),0.).rgb,vec3(.299,.587,.114))*w; wb+=w; }
  vec2 cc=vec2(0.); float wc=0.; for(int i=-5;i<=5;i++){ float f=float(i); float w=exp(-f*f*.085); cc+=yiq(textureLod(uT,vUv+dx*((f*1.75-2.2)*cw)*mix(.12,1.,A)+vec2(0.,-1.2/lines)*A,0.).rgb).yz*w; wc+=w; }
  o=vec4(yb/wb,cc/wc,1.);
}`;
const TAPE = `${H}
uniform float uTime,uAmt,uNoise,uTrack,uGlitch,uAspect,uKlar; // uKlar 1: Hauptmenü, gleiches Band, aber scharf genug zum Lesen
 uniform vec2 uRes; uniform vec3 uSide; uniform sampler2D uWeich;
float h1(float n){ return fract(sin(n*127.1)*43758.5453); }
float h2(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
float n1(float x){ float i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(h1(i),h1(i+1.),f); }
vec3 yiq(vec3 c){ return vec3(dot(c,vec3(.299,.587,.114)),dot(c,vec3(.596,-.274,-.322)),dot(c,vec3(.211,-.523,.312))); }
vec3 rgb(vec3 c){ return vec3(c.x+.956*c.y+.621*c.z,c.x-.272*c.y-.647*c.z,c.x-1.106*c.y+1.703*c.z); }
void main(){
  vec2 u=vUv; float A=uAmt; float fr=floor(uTime*30.);
  float lines=mix(uRes.y,486.,step(.01,A)); float ln=floor(u.y*lines);
  // Zeilenzittern + Bandfehler
  float jit=((n1(ln*.35+fr*17.)-.5)*.0011*A+(n1(u.y*5.+uTime*1.7)-.5)*.0022*A)*mix(1.,.3,uKlar);
  float roll=fract(uTime*.071+.2); float band=exp(-pow((u.y-roll*1.4+.2)/.035,2.))*A; jit+=band*(h2(vec2(ln,fr))-.5)*.006*uTrack;
  float g=uGlitch; if(g>.001){ float by=floor(u.y*(6.+18.*h1(fr))); float r=h2(vec2(by,fr)); jit+=step(1.-g*.75,r)*(h2(vec2(by,fr+3.))-.5)*.22*g; jit+=(n1(u.y*40.+fr*3.)-.5)*.02*g; u.y=fract(u.y+step(.92,h1(fr*.37))*g*g*(h1(fr)-.5)*.35); }
  // Störung am Rand, wo etwas steht, das nicht im Bild ist: links, rechts, unten
  float sd=0.; if(uSide.x+uSide.y+uSide.z>.004){ float wb=.75+.5*n1(u.y*9.+uTime*5.); sd=uSide.x*smoothstep(.27*wb,.0,vUv.x)+uSide.y*smoothstep(1.-.27*wb,1.,vUv.x)+uSide.z*(.8*smoothstep(.17*wb,.0,min(vUv.x,1.-vUv.x))+smoothstep(.24,.0,vUv.y)); sd=min(sd,1.); float sl=floor(ln/3.); jit+=(h2(vec2(sl,fr*1.7))-.5)*.11*sd*sd; }
  // Kopfumschaltung unten
  float hs=smoothstep(.022,.0,vUv.y)*A; jit+=hs*(.03+.05*h2(vec2(ln,fr)));
  u.x+=jit;
  vec2 dx=vec2(1./uRes.x,0.); float lw=mix(.35,uRes.x/mix(760.,1700.,uKlar),A);
  // Helligkeit: schmalbandig + Nachschärfung wie im Camcorder
  vec2 d1=dx*lw*.62*1.2207; float y0=(yiq(textureLod(uT,u,0.).rgb).x+(yiq(textureLod(uT,u+d1,0.).rgb).x+yiq(textureLod(uT,u-d1,0.).rgb).x)*.866)/2.732;
  vec3 so=textureLod(uWeich,u,0.).xyz; float y=y0+(y0-so.x)*(.62*A+.10); vec2 cc=so.yz;
  float e=textureLod(uT,vec2(.5),0.).a; float gain=clamp(e*.075,.18,1.25);
  // Rauschen
  vec2 np=vec2(floor(vUv.x*uRes.x/max(1.,uRes.x/640.)),ln);
  float n=h2(np+vec2(fr*13.7,fr*7.3))-.5, nn=h2(np*vec2(.5,1.)+fr*3.1)-.5; 
  y+=(n*.65+nn*.6)*(.050+.13*gain)*uNoise*(1.-.55*y);
  vec2 cn=vec2(h2(floor(np/vec2(9.,3.))+fr*1.7),h2(floor(np/vec2(9.,3.))+fr*2.9+50.))-.5; cc+=cn*(.018+.055*gain)*uNoise;
  // Aussetzer
  float dl=step(.99965-.0018*band*uTrack-.004*g,h2(vec2(ln,fr*1.3))); float dxs=h2(vec2(ln+3.,fr)); float drop=dl*step(dxs,vUv.x)*step(vUv.x,dxs+.02+.12*h2(vec2(fr,ln)))*A; y=mix(y,.95,drop*.85);
  y+=band*.030*(h2(np+fr)-.35)*uTrack; y+=hs*(h2(np+fr*2.)-.4)*.5;
  if(sd>.003){ float st=h2(vec2(floor(vUv.x*uRes.x/uRes.y*70.+h2(vec2(ln,fr))*40.),floor(ln*.5)+fr*7.)), br=h2(vec2(floor(ln/5.),fr*2.3)); float sn=sd*step(.30,br); y=mix(y,.05+.72*st*st,sn*.78); cc*=1.-sn*.8; }
  // Schwarzwert des Bandes, Zeilenstruktur
  y=mix(y,y*.945+.026,A); float sl=.5+.5*cos(vUv.y*lines*PI2); y*=1.-.045*A*sl;
  vec3 c=rgb(vec3(y,cc*mix(1.,1.06,A)));
  o=vec4(clamp(c,0.,1.),1.);
}`.replace(/PI2/g, '6.2831853');

export class Post {
  constructor(renderer) {
    this.r = renderer; const v = (x) => ({ value: x }), v2 = () => ({ value: new THREE.Vector2() });
    this.down = new Pass(DOWN, { uT: v(null), uPx: v2(), uFirst: v(0) });
    this.up = new Pass(UP, { uT: v(null), uPx: v2(), uAmt: v(1) }, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
    this.lum = new Pass(LUM, { uT: v(null), uPx: v2() }, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.ConstantAlphaFactor, blendDst: THREE.OneMinusConstantAlphaFactor, blendAlpha: .1 });
    this.cam = new Pass(CAM, { uT: v(null), uPx: v2(), uBloom: v(null), uLum: v(null), uTime: v(0), uExp: v(1), uDist: v(.16), uVig: v(.55), uCA: v(.010), uBloomK: v(.055), uFade: v(1), uGain: v(9), uNight: v(0), uSat: v(1), uFlash: v(0), uGrade: v(new THREE.Vector3(1, 1, 1)), uShake: v2(), uOsd: v(null), uOsdK: v(0), uBew: v(new THREE.Vector3()), uHitze: v([...Array(4)].map(() => new THREE.Vector4())), uAsp: v(1.78) });
    this.weich = new Pass(WEICH, { uT: v(null), uPx: v2(), uAmt: v(1), uKlar: v(0), uRes: v2() });
    this.tape = new Pass(TAPE, { uT: v(null), uPx: v2(), uWeich: v(null), uTime: v(0), uAmt: v(1), uNoise: v(1), uTrack: v(1), uGlitch: v(0), uAspect: v(1), uRes: v2(), uSide: v(new THREE.Vector3()), uKlar: v(0) });
    this.lumRT = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.samples = 0; this.w = this.h = 0;
  }
  resize(w, h, samples) {
    w = Math.max(64, Math.round(w)); h = Math.max(64, Math.round(h)); if (w === this.w && h === this.h && samples === this.samples) return;
    this.w = w; this.h = h; this.samples = samples; for (const t of [this.scene, this.camRT, this.weichRT, ...(this.mips || [])]) t?.dispose();
    const hdr = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    this.scene = new THREE.WebGLRenderTarget(w, h, { ...hdr, samples, depthBuffer: true });
    this.camRT = new THREE.WebGLRenderTarget(w, h, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, type: THREE.HalfFloatType });
    this.weichRT = new THREE.WebGLRenderTarget(Math.ceil(w / 2), h, { ...hdr, depthBuffer: false });
    this.mips = []; let a = w, b = h; for (let i = 0; i < 6; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.mips.push(new THREE.WebGLRenderTarget(a, b, { ...hdr, depthBuffer: false })); }
    this.fresh = true;
  }
  render(dt, target = null) {
    const r = this.r, m = this.mips, D = this.down.mat.uniforms, Up = this.up.mat.uniforms;
    let src = this.scene; for (let i = 0; i < m.length; i++) { D.uT.value = src.texture; D.uPx.value.set(1 / src.width, 1 / src.height); D.uFirst.value = i ? 0 : 1; this.down.render(r, m[i]); src = m[i]; }
    this.lum.mat.uniforms.uT.value = m[3].texture; this.lum.mat.blendAlpha = this.fresh ? 1 : 1 - Math.exp(-dt * 2.6); this.fresh = false; this.lum.render(r, this.lumRT);
    for (let i = m.length - 1; i > 0; i--) { Up.uT.value = m[i].texture; Up.uPx.value.set(1 / m[i].width, 1 / m[i].height); Up.uAmt.value = [0, .9, 1.0, 1.05, 1.1, 1.0][i]; this.up.render(r, m[i - 1]); }
    const C = this.cam.mat.uniforms; C.uT.value = this.scene.texture; C.uBloom.value = m[0].texture; C.uLum.value = this.lumRT.texture; this.cam.render(r, this.camRT);
    const T = this.tape.mat.uniforms; const W = this.weich.mat.uniforms; T.uRes.value.set(this.w, this.h); W.uT.value = this.camRT.texture; W.uRes.value.copy(T.uRes.value); W.uAmt.value = T.uAmt.value; W.uKlar.value = T.uKlar.value; this.weich.render(r, this.weichRT); T.uT.value = this.camRT.texture; T.uWeich.value = this.weichRT.texture; T.uTime.value = C.uTime.value; this.tape.render(r, target);
  }
}
