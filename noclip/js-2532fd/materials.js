// Alle Oberflächen-Shader der Welt. Jede Oberfläche nutzt dieselbe Beleuchtung aus glsl.js.
import * as THREE from '../lib/three.module.min.js';
import { COMMON, SHADE } from './glsl.js';

const V3 = THREE.Vector3, V4 = THREE.Vector4;
const px = (r, g, b, a = 255) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, a]), 1, 1); t.needsUpdate = true; return t; };
export const WHITE = px(255, 255, 255), FLATN = px(128, 128, 160), ORM = px(255, 160, 0);

// gemeinsame Uniforms, von allen Materialien geteilt
export function makeUniforms() {
  const v = (x) => ({ value: x });
  const U = { uS: v(100), uH: v(2.8), uSdf: v(null), uLights: v(null), uNL: v(28), uLHalf: v(new THREE.Vector2(.3, .6)), uHF: v(new V4()),
    uPanelL: v(7.5), uCam: v(new V3()), uLightTint: v(new V3(1, .97, .86)), uBounceTint: v(new V3(1, .82, .42)), uFogTint: v(new V3(1, .9, .6)), uFog: v(.012), uFogBase: v(0), uTime: v(0),
    uPL: v([...Array(6)].map(() => new V4())), uPLc: v([...Array(6)].map(() => new V3())),
    uFlPos: v(new V3()), uStrahl: v(1), uFlDir: v(new V3(0, 0, -1)), uFl: v(new V4(0, .95, .82, 1)),
    uBlob: v([...Array(4)].map(() => new V4())), uMacro: v(WHITE), uMold: v([...Array(4)].map(() => new V4())), uDecay: v(.5), uWrong: v(0),
    uPool: v(px(0, 0, 0)), uPoolN: v(0), uPoolD: v(0), uWaterY: v(-99), uLoch: v(new V4()), uHof: v(new V4(1, 1, 0, 0)), uRound: v(0), uWatAbs: v(new V3(.60, .105, .080)), uWatCol: v(new V3(.008, .150, .172)), uTileA: v(new V3(.80, .87, .85)), uRip: v([...Array(10)].map(() => new V4())) };
  for (let i = 0; i < 6; i++) U['uV' + i] = v(null);
  return U;
}

const VERT = `
precision highp float;
in vec3 position,normal; 
uniform mat4 modelMatrix,viewMatrix,projectionMatrix;
out vec3 vP,vN;
#ifdef UVS
in vec2 uv; out vec2 vUv;
#endif
#ifdef VCOL
in vec4 color; out vec4 vC;
#endif
#ifdef USE_INSTANCING
in mat4 instanceMatrix; uniform float uS; uniform vec3 uCam;
#endif
void main(){
  mat4 M=modelMatrix;
  #ifdef USE_INSTANCING
  M=modelMatrix*instanceMatrix;
  #endif
  vec4 w=M*vec4(position,1.); 
  #ifdef USE_INSTANCING
  w.xz+=uS*floor((uCam.xz-M[3].xz)/uS+.5);
  #endif
  vP=w.xyz; vN=mat3(M)*normal;
  #ifdef UVS
  vUv=uv;
  #endif
  #ifdef VCOL
  vC=color;
  #endif
  gl_Position=projectionMatrix*viewMatrix*w;
}`;

const HEAD = `
${COMMON}
${SHADE}
in vec3 vP,vN; out vec4 outC;
uniform sampler2D uMap,uNrm; uniform vec4 uMold[4]; uniform float uDecay,uWrong;
vec3 toLin(vec3 c){ return pow(c,vec3(2.2)); }
float mold(vec3 P, float n){
  float m=0.;
  for(int i=0;i<4;i++){ if(uMold[i].w<=0.) continue; vec3 d=P-uMold[i].xyz; d.xz-=uS*floor(d.xz/uS+.5); m=max(m,1.-length(d)/uMold[i].w); }
  return smoothstep(.0,.14,m*1.25-(1.-n)*.95+.12);
}
`;

const WALL = `${HEAD}
void main(){
  vec3 Ng=normalize(vN); bool xf=abs(Ng.x)>.5;
  vec3 T=xf?vec3(0.,0.,1.):vec3(1.,0.,0.); float u=xf?vP.z:vP.x, pp=xf?vP.x:vP.z; float y=vP.y;
  if(abs(Ng.y)>.5){ // Unterseiten von Stürzen, Oberseiten von Brüstungen
    T=vec3(1.,0.,0.); u=vP.x; y=vP.z; }
  vec2 uv=vec2(u,y)/WSCALE;
  vec3 alb=texture(uMap,uv).rgb; vec3 nm=texture(uNrm,uv).xyz; float rough=nm.z; nm.xy=nm.xy*2.-1.;
  vec2 mv=vec2(u*9./uS+pp*5./uS,y*.085+pp*7./uS);
  vec4 m=texture(uMacro,mv); vec4 m2=texture(uMacro,vec2(u*34./uS,y*.05+pp*11./uS)); vec4 m3=texture(uMacro,vec2(u*60./uS,y*.55));
  float spec=.55, low=vP.y, top=uH-vP.y;
  alb*=.90+.20*m.r;
  #if THEME==0
  // Wasserflecken von der Decke, mit braunem Rand
  float s=m.g*.60+m2.b*.30+m3.b*.05, th=.655-.13*uDecay+.12*top;
  float st=smoothstep(th,th+.06,s), ring=smoothstep(th,th+.045,s)*(1.-smoothstep(th+.035,th+.12,s));
  alb*=mix(vec3(1.),vec3(.86,.77,.58),st*.62); alb*=mix(vec3(1.),vec3(.70,.54,.34),ring*.42);
  // Schmutz über der Leiste
  alb*=1.-.34*exp(-low*5.5)*(.35+m2.r);
  // Leiste
  if(low<.098&&abs(Ng.y)<.5){
    float e=low/.098; alb=vec3(.50,.40,.23)*(.9+.2*m3.r)*(1.-.30*smoothstep(.16,.0,e)); rough=.46; nm.xy=vec2(0.,e>.90?.75:(e>.80?.35:0.)); spec=.8;
    if(e>.955) alb*=.45;
  }
  // Abschlusswinkel oben
  if(top<.024&&abs(Ng.y)<.5){ alb=vec3(.72,.70,.60); rough=.4; nm.xy=vec2(0.); }
  #elif THEME==1
  // Beton: dunkles Band unten, Feuchtigkeit, abgeplatzte Farbe
  float band=smoothstep(1.02,1.0,low+(m3.b-.5)*.012); float chip=smoothstep(.52,.56,m2.g*.5+m3.g*.5);
  vec3 paint=uWallCol*(.85+.3*m.r); alb=mix(alb*vec3(1.02,1.,.96),paint*(.72+alb*.6),band*chip*.92); rough=mix(rough,.38,band*chip);
  float wet=smoothstep(.56,.66,m.g+.12*exp(-low*2.)); alb*=1.-.45*wet; rough=mix(rough,.22,wet*.8);
  alb*=1.-.35*exp(-low*4.);
  if(uRound>.5){ float k=smoothstep(.7,5.,length(uCam-vP)); nm.xy*=.75-.60*k; rough=min(1.,max(rough,.42)+.14*k); spec=mix(.30,.8,wet); float ed=smoothstep(.022,.010,abs(low-1.035)); alb=mix(alb,vec3(.50,.36,.07),ed*step(.42,m2.b+.2*m3.g)*.8); }
  #elif THEME==2
  // Fliesen: über dem Becken und unter Wasser
  float wp=max(poolAt(vP.xz+Ng.xz*.22),abs(Ng.y)>.5?1.:0.); if(wp>.5) low=vP.y+uPoolD; bool uw=vP.y<uWaterY;
  float gr=smoothstep(.55,.75,m.g+.10*exp(-abs(vP.y-uWaterY)*4.)*wp)*exp(-max(low,0.)*.8); alb*=mix(vec3(1.),vec3(.78,.84,.74),gr*.7); spec=1.4; rough=clamp(rough+gr*.15,.05,1.);
  if(vP.y<-.02&&vP.y>-.17&&abs(Ng.y)<.5&&wp>.5) alb*=vec3(.16,.42,.62)*1.25; // blaue Randreihe
  float cz=wp>.5?(uw?1.1:.55*exp(-(vP.y-uWaterY)*.75)):0.;
  #elif THEME==3
  // Putz / normale Welt
  alb=uWallCol*(.82+.30*alb.g); alb*=1.-.22*exp(-low*4.5); if(low<.10&&abs(Ng.y)<.5){ alb=vec3(.82,.80,.74); rough=.4; }
  #elif THEME==5
  // Krankenhaus: unten abwaschbarer Lack mit Streifen, oben Putz. Kratzer von Betten, Schlieren, abgeplatzte Stellen
  float bl=smoothstep(1.236,1.230,low), st5=smoothstep(.040,.034,abs(low-1.27)), chip5=smoothstep(.60,.64,m2.g*.5+m3.g*.5)*smoothstep(1.3,.2,low);
  vec3 putz=vec3(.66,.675,.62)*(.80+.34*alb.g*1.6)*(.86+.24*m.r), lack=vec3(.235,.375,.335)*(.86+.24*m.r);
  float kr=smoothstep(.60,.68,texture(uMacro,vec2(u*3./uS*4.,y*2.6)).b)*smoothstep(.16,.02,abs(low-.62));
  alb=mix(putz,lack,bl); alb=mix(alb,vec3(.10,.19,.17),st5); alb=mix(alb,vec3(.42,.41,.36)*(.5+alb.g),max(chip5*.85,kr*.55)); rough=mix(.72,.24+.22*m2.r,max(bl,st5)); rough=mix(rough,.8,chip5); nm.xy*=mix(.55,.22,bl); spec=mix(.4,.9,bl);
  float lauf=smoothstep(.60,.78,m2.b*.55+m.g*.45)*smoothstep(1.7,.1,top); alb*=mix(vec3(1.),vec3(.70,.60,.42),lauf*.55);
  if(low<.11&&abs(Ng.y)<.5){ alb=vec3(.045,.055,.055); rough=.35; if(low>.10) alb*=2.2; } alb*=1.-.28*exp(-low*5.);
  #elif THEME==4
  // Innenhof: glatte helle Platten mit dünnen Fugen, unter den Fenstern läuft Schmutz herunter. Strahler brennen helle Flecken auf die Wand
  vec3 heiss=vec3(0.);
  if(uLoch.w>1.5){ vec2 o=vP.xz-uLoch.xy; o-=uS*floor(o/uS+.5); if(max(abs(o.x),abs(o.y))<.74&&abs(vP.y-1.65)<.68*min(1.,uLoch.z)) discard; }
  { float fu=abs(fract(u/1.8)-.5)*1.8, st4=(low-.0)/3.35, fv=abs(fract(st4+.02)-.5)*3.35; float jt=max(smoothstep(.888,.894,fu),smoothstep(1.660,1.667,fv)); float pn=hash12(vec2(floor(u/1.8+.5*0.)+floor(pp*3.),floor(st4+.02)));
    alb=vec3(.735,.715,.675)*(.93+.10*pn)*(.90+.20*m.r); nm.xy*=.10; rough=.52+.2*m2.r; spec=.45;
    float un=smoothstep(.5,.95,texture(uMacro,vec2(u*1.7/uS*9.,y*.02)).b*.6+m2.b*.55); float lauf=un*smoothstep(3.2,.2,mod(low+.35,3.35)); alb*=mix(vec3(1.),vec3(.74,.66,.56),lauf*.42); alb*=mix(vec3(1.),vec3(.58,.48,.37),smoothstep(1.0,.0,low+(m3.b-.5)*1.0)*.46); alb*=1.-.62*jt; nm.xy+=vec2(0.,0.);
    float cu=u/8.4, ci=floor(cu), hh=hash12(vec2(ci,floor(pp*2.)+3.)); vec2 sp=vec2((fract(cu)-.3-.4*hh)*8.4,low-(3.4+hash12(vec2(ci+5.,pp))*10.5)); float fl=exp(-dot(sp*vec2(1.,.72),sp*vec2(1.,.72))*.32)*step(.34,hash12(vec2(ci+9.,pp+1.))); heiss=vec3(1.,.95,.90)*fl*1.9*uHof.x; }
  #endif
  float n=m.b*.45+m3.r*.35+m2.g*.2; float mo=mold(vP,n); alb=mix(alb,vec3(.012,.011,.010),mo); rough=mix(rough,.35,mo); spec=mix(spec,1.2,mo);
  vec3 N=normalize(T*nm.x*(1.-.5*mo)+(abs(Ng.y)>.5?vec3(0.,0.,1.):vec3(0.,1.,0.))*nm.y+Ng*sqrt(max(1.-dot(nm.xy,nm.xy),.05)));
  float ao=mix(.58,1.,smoothstep(0.,.36,low))*mix(.72,1.,smoothstep(0.,.30,top));
  #if THEME==2
  if(vP.y<0.) ao*=mix(.62,1.,smoothstep(-uPoolD,.1,vP.y));
  #endif
  float c=sdf(vP.xz+Ng.xz*.30); ao*=mix(.62,1.,smoothstep(.02,.29,c));
  if(abs(Ng.y)>.5) ao=.85;
  vec3 col=lit(vP,N,Ng,alb,rough,spec,ao,false);
  #if THEME==4
  col+=alb*heiss;
  #endif
  #if THEME==2
  if(cz>.02){ vec2 cq=abs(Ng.y)>.5?vP.xz:vec2(u,vP.y*.8+pp); col*=1.+cz*(caus(cq)*1.6-.30); }
  #endif
  outC=vec4(fog(col,vP),1.);
}`;

const FLOOR = `${HEAD}
void main(){
  if(uLoch.w>1.5){ vec2 o=vP.xz-uLoch.xy; o-=uS*floor(o/uS+.5); if(dot(o,uHof.zw)<-.05&&max(abs(o.x),abs(o.y))<16.) discard; } // hinter dem offenen Fenster liegt nur die Rutsche
  vec3 Ng=vec3(0.,1.,0.); vec2 q=vP.xz;
  vec4 m=texture(uMacro,q*8./uS), m2=texture(uMacro,q.yx*29./uS+.31), m3=texture(uMacro,q*110./uS);
  vec2 uv=q/FSCALE; vec2 sg=texture(uSdf,q/uS).rg; float d=sg.r; float rough,spec=.35; vec3 alb,nm;
  #if THEME==0
  float k=smoothstep(.42,.58,m2.r); vec2 uv2=uv.yx+vec2(.37,.61);
  alb=mix(texture(uMap,uv).rgb,texture(uMap,uv2).rgb,k); nm=mix(texture(uNrm,uv).xyz,texture(uNrm,uv2).yxz,k);
  rough=nm.z; nm.xy=(nm.xy*2.-1.)*.9;
  alb*=1.22+.52*m.r; alb*=mix(vec3(1.),vec3(.84,.78,.66),smoothstep(.5,.8,m2.g));
  float wet=smoothstep(.62-.10*uDecay,.76-.10*uDecay,m.g*.75+m2.b*.25);
  alb*=1.-.46*wet; rough=mix(rough,.58,wet); spec=mix(.26,.42,wet); nm.xy*=1.-.55*wet;
  alb*=mix(.78,1.,smoothstep(.0,.35,d));
  #elif THEME==1
  alb=texture(uMap,uv).rgb*(.72+.45*m.r); nm=texture(uNrm,uv).xyz; rough=nm.z; nm.xy=nm.xy*2.-1.;
  float oil=smoothstep(.62,.70,m2.g*.6+m.b*.4); alb*=1.-.55*oil;
  float wet=smoothstep(.53,.60,m.g*.8+m2.b*.2); alb*=1.-.50*wet; rough=mix(rough,.06,wet); spec=mix(.5,1.6,wet); nm.xy*=1.-.93*wet; 
  nm.xy+=wet*.012*sin(vec2(q.x*9.+uTime*.7,q.y*8.-uTime*.6));
  if(uFloorLines>.5){ // Parkbuchten, abgefahren; nicht in Räumen
    float k=1.; for(int i=0;i<8;i++){ if(uNoLine[i].z<=0.) continue; vec2 e=q-uNoLine[i].xy; e-=uS*floor(e/uS+.5); k*=1.-step(abs(e.x),uNoLine[i].z)*step(abs(e.y),uNoLine[i].w); }
    float zz=mod(q.y+4.8,14.4); float lx=abs(q.x-2.4*floor(q.x/2.4+.5)); float ln=smoothstep(.058,.046,lx)*step(zz,9.6); ln=max(ln,smoothstep(.058,.046,abs(zz-4.8))*0.); ln*=smoothstep(.30,.50,m2.b*.6+m3.r*.4)*k; alb=mix(alb,vec3(.60,.57,.42)*(.75+.4*m3.r),ln*.80); }
  #elif THEME==2
  #ifndef BOTTOM
  if(poolAt(q)>.5) discard;
  #endif
  vec2 uw=vec2(0.);
  #ifdef BOTTOM
  if(uLoch.w>.5){ vec2 o=vP.xz-uLoch.xy; o-=uS*floor(o/uS+.5); if(dot(o,o)<uLoch.z*uLoch.z) discard; }
  #endif
  #ifdef BOTTOM
  { float dw=max(uWaterY-vP.y,0.); vec3 V=normalize(uCam-vP); vec2 sf=vP.xz+V.xz/max(V.y,.12)*dw; uw=vec2(sin(sf.x*3.1+uTime*1.3)+sin(sf.y*5.3-uTime*1.1+sf.x*1.7),sin(sf.y*2.9-uTime*1.2)+sin(sf.x*4.7+uTime*1.5+sf.y*2.1))*.022*min(dw,1.); uv+=uw/FSCALE; }
  #endif
  alb=texture(uMap,uv).rgb*(.9+.2*m.r); nm=texture(uNrm,uv).xyz; rough=nm.z; nm.xy=nm.xy*2.-1.; spec=1.5;
  float dirt=smoothstep(.52,.74,m.g*.6+m2.b*.4); alb*=mix(vec3(1.),vec3(.80,.84,.76),dirt*.6);
  #ifdef BOTTOM
  { vec2 lq=(q+uw)/4.8; float ln=abs(lq.x-floor(lq.x+.5))*4.8; alb=mix(alb,alb*vec3(.10,.24,.42),smoothstep(.155,.145,ln)); alb*=mix(vec3(1.),vec3(.72,.80,.70),smoothstep(.5,.7,m.b)*.5); }
  #else
  { vec2 cf=q*uPoolN/uS, ff=fract(cf); ivec2 cc=ivec2(floor(cf)); float cs=uS/uPoolN, e=9.; if(poolC(cc+ivec2(1,0))>.5) e=min(e,(1.-ff.x)*cs); if(poolC(cc-ivec2(1,0))>.5) e=min(e,ff.x*cs); if(poolC(cc+ivec2(0,1))>.5) e=min(e,(1.-ff.y)*cs); if(poolC(cc-ivec2(0,1))>.5) e=min(e,ff.y*cs);
    float wet=smoothstep(.55,.30,e+(m2.r-.5)*.5); wet=max(wet,smoothstep(.60,.66,m.r*.6+m2.g*.4)); rough=mix(rough,.05,wet); nm.xy*=1.-.75*wet; alb*=1.-.13*wet; if(e<.30&&e>.15) alb*=vec3(.22,.48,.66)*1.2; }
  #endif
  #elif THEME==3
  alb=texture(uMap,uv).rgb*(.8+.35*m.r)*uFloorCol; nm=texture(uNrm,uv).xyz; rough=mix(nm.z,.5,.3); nm.xy=nm.xy*2.-1.; spec=.7;
  #elif THEME==5
  // Linoleum: gesprenkelt, Bahnen mit dunkler Naht, blank gelaufen und mit Schlieren von Rollen
  { vec2 g=q/.6, c=floor(g), f=abs(fract(g)-.5); float ch=mod(c.x+c.y,2.), sp=texture(uMacro,q*1.9).r*.6+texture(uMacro,q.yx*3.1+.4).g*.4; nm=vec3(0.,0.,.5); nm.xy=(texture(uNrm,uv).xy*2.-1.)*.10;
    alb=mix(vec3(.50,.53,.47),vec3(.40,.455,.415),ch)*(.80+.30*m.r)*(.86+.28*sp); alb*=mix(.55,1.,smoothstep(.497,.490,max(f.x,f.y)));
    float sm=smoothstep(.50,.72,m.g*.55+m2.b*.45); alb*=mix(vec3(1.),vec3(.62,.58,.47),sm*.8); float fl=smoothstep(.70,.78,m2.g*.6+m3.b*.4); alb*=1.-.45*fl; rough=.13+.30*m2.r+.25*sm+.2*fl; spec=1.1; alb*=mix(.72,1.,smoothstep(0.,.35,d)); }
  #elif THEME==4
  // Vier Rasenstücke, dazwischen Steinwege, in der Mitte ein brauner Kreis. Der Rasen ist aus Plastik
  { vec2 o=q-vec2(25.2,24.); o-=uS*floor(o/uS+.5); float rr=length(o), weg=min(abs(o.x),abs(o.y)), rand=min(12.-abs(o.x),16.8-abs(o.y)); if(o.x<-6.&&o.y>8.4) rand=-1.; rand=min(rand,max(max(-6.-o.x,o.y-8.4),0.)>0.?9.:length(vec2(max(o.x+6.,0.),max(8.4-o.y,0.)))); bool tun=o.y>16.7;
    float gr=smoothstep(1.14,1.18,weg)*smoothstep(3.55,3.60,rr)*smoothstep(1.95,2.0,rand); float kant=smoothstep(1.02,1.05,weg)*smoothstep(3.42,3.46,rr)*smoothstep(1.83,1.87,rand)*(1.-gr); if(tun){ gr=0.; kant=0.; }
    vec2 pl=o/vec2(.6,.6); vec2 pf=abs(fract(pl)-.5); float fug=smoothstep(.482,.490,max(pf.x,pf.y)), ph=hash12(floor(pl)+31.); vec3 stein=vec3(.52,.49,.44)*(.84+.24*ph)*(.72+.45*m.r)*(.8+.4*alb.g); stein*=1.-.5*fug; float br=smoothstep(.42,.75,m2.g*.55+m2.b*.45); stein=mix(stein,stein*vec3(.66,.48,.32),br*.75);
    float kr=smoothstep(2.62,2.58,rr)*(tun?0.:1.); float ra=abs(fract(rr/.42)-.5); vec3 rund=vec3(.23,.135,.082)*(.7+.6*m2.r)*(1.-.45*smoothstep(.45,.49,ra)); stein=mix(stein,rund,kr); stein=mix(stein,vec3(.62,.59,.54)*(.85+.2*ph),smoothstep(2.58,2.60,rr)*smoothstep(2.86,2.84,rr)*(tun?0.:1.));
    float g1=texture(uMacro,q*2.3).r, g2=texture(uMacro,q.yx*5.1+.3).g, bahn=step(.5,fract(o.x/1.9+.25)); vec3 gras=mix(vec3(.052,.140,.036),vec3(.115,.225,.062),g1*.65+g2*.45)*(.86+.18*bahn); gras=mix(gras,vec3(.15,.13,.055),smoothstep(.56,.80,m2.b*.5+m.g*.5)*.55);
    alb=mix(stein,gras,gr); alb=mix(alb,vec3(.44,.41,.36)*(.8+.3*m2.r),kant); if(tun) alb=texture(uMap,uv).rgb*(.5+.35*m.r); rough=mix(.62-.25*br,.92,gr); nm.xy*=mix(.8,1.7,gr); spec=mix(.6,.25,gr); }
  #endif
  float mo=mold(vP,m2.b*.5+m3.g*.5); alb=mix(alb,vec3(.012,.011,.010),mo); rough=mix(rough,.35,mo); spec=mix(spec,1.2,mo);
  vec3 N=normalize(vec3(nm.x,sqrt(max(1.-dot(nm.xy,nm.xy),.05)),-nm.y));
  float ao=mix(.50,1.,smoothstep(0.,.42,d))*(1.-sg.g)*blobs(vP);
  #if THEME==2
  #ifdef BOTTOM
  ao=mix(.55,1.,smoothstep(0.,.5,d)); { vec2 cf=q*uPoolN/uS, ff=fract(cf); ivec2 cc=ivec2(floor(cf)); float cs=uS/uPoolN,e=1.; if(poolC(cc+ivec2(1,0))<.5) e=min(e,(1.-ff.x)*cs); if(poolC(cc-ivec2(1,0))<.5) e=min(e,ff.x*cs); if(poolC(cc+ivec2(0,1))<.5) e=min(e,(1.-ff.y)*cs); if(poolC(cc-ivec2(0,1))<.5) e=min(e,ff.y*cs); ao*=mix(.55,1.,smoothstep(0.,.8,e))*(1.-sg.g); }
  vec3 col=lit(vP,N,Ng,alb,rough,spec*.4,ao,true); { float dw=clamp((uWaterY-vP.y)*1.2,0.,1.); col*=1.+dw*(caus(q+uw)*2.1-.42); }
  #else
  vec3 col=lit(vP,N,Ng,alb,rough,spec*.35,ao,true); { vec3 V=normalize(uCam-vP); float nv=max(dot(N,V),0.),F=(.035+.96*pow(1.-nv,5.))*(1.-smoothstep(.05,.42,rough)); if(F>.012){ vec3 R=reflect(-V,N); R.y=max(R.y,.02); col=mix(col,mirror(vP,R,rough),F); } }
  #endif
  #else
  vec3 col=lit(vP,N,Ng,alb,rough,spec,ao,true);
  #endif
  outC=vec4(fog(col,vP),1.);
}`;

const CEIL = `${HEAD}
uniform float uMissing;
void main(){
  if(uLoch.w>.5&&uLoch.w<1.5){ vec2 o=vP.xz-uLoch.xy; o-=uS*floor(o/uS+.5); if(dot(o,o)<uLoch.z*uLoch.z) discard; } // Schacht nach oben
  vec3 Ng=vec3(0.,-1.,0.); vec2 q=vP.xz; vec2 uv=q/CSCALE; float d=sdf(q);
  vec4 m=texture(uMacro,q*8./uS); vec3 alb=texture(uMap,uv).rgb, nm=texture(uNrm,uv).xyz; float rough=nm.z,spec=.35; nm.xy=nm.xy*2.-1.; float ao=1.;
  #if THEME==0 || THEME==3
  vec2 tc=floor(q/.6), tf=fract(q/.6)-.5; vec2 id=mod(tc,floor(uS/.6+.5)); vec2 h=hash22(id+7.); float h3=hash12(id+91.);
  bool bar=max(abs(tf.x),abs(tf.y))>.478;
  if(!bar){
    alb*=.93+.10*h.x; nm.xy+=(h-.5)*.05;
    // Wasserflecken je Platte
    float has=step(1.-.10*uDecay,h3); vec2 c=(hash22(id+33.)-.5)*.7; float r=length(tf-c)+(texture(uMacro,q*70./uS).r-.5)*.30; float R=.16+.30*h.y;
    float in_=smoothstep(R,R-.04,r), ring=in_*(1.-smoothstep(R-.03,R-.13,r));
    alb*=mix(vec3(1.),vec3(.80,.68,.46),has*in_*.75); alb*=mix(vec3(1.),vec3(.60,.42,.22),has*ring*.75);
    if(hash12(id+5.)<uMissing){ // fehlende Platte: dunkler Zwischenraum mit Tiefe
      vec3 V=normalize(vP-uCam); vec2 p=tf*.6; float dep=.55; vec2 tt=(sign(V.xz)*.287-p)/V.xz; float tw=min(tt.x,tt.y), tz=dep/max(V.y,.02);
      float t=min(tw,tz); vec3 hp=vec3(p,0.)+vec3(V.xz,V.y)*t; float depth=hp.z; float e=volE(vec3(vP.x,uH-.2,vP.z),vec3(0.,-1.,0.),vec2(0.));
      vec3 col=eCol(e)*(tw<tz?vec3(.30,.27,.20)*exp(-depth*9.):vec3(.02,.018,.014)); if(tw<tz&&depth<.018) col=eCol(e)*vec3(.24,.23,.19);
      outC=vec4(fog(col,vP),1.); return;
    }
  }
  alb*=.88+.24*m.r;
  #elif THEME==1
  alb*=.62+.3*m.r;
  #elif THEME==2
  spec=1.; alb*=.92+.1*m.r; float pc=poolSoft(q);
  #elif THEME==4
  // Der Himmel: gedruckte Wolken auf Leuchtplatten. Von unten echt, bis man die Fugen sieht
  { vec2 o=q-vec2(25.2,24.); o-=uS*floor(o/uS+.5); vec4 a1=texture(uMacro,o*.0145+.13),a2=texture(uMacro,o.yx*.036+.4),a3=texture(uMacro,o*.11); float c=a1.r*.52+a2.g*.32+a3.b*.16; float w1=smoothstep(.36,.62,c), w2=smoothstep(.52,.72,a1.g*.55+a2.r*.45);
    vec3 hi=mix(vec3(.47,.385,.485),vec3(.80,.625,.660),w1); hi=mix(hi,vec3(1.02,.90,.86),w2*w1*.85); hi*=.80+.34*a2.b; vec2 pp4=o/3.6; vec2 pz=abs(fract(pp4)-.5); float id4=hash12(floor(pp4)+17.); float fu=smoothstep(.4925,.4965,max(pz.x,pz.y)); hi*=1.+.07*(id4-.5); hi*=1.-.42*fu;
    float an=uHof.x; if(id4>.972) an*=.10+.25*step(.3,sin(uTime*17.)*sin(uTime*7.3)); float dkl=mix(.52,1.,smoothstep(-19.,12.,o.y)); vec3 aus=vec3(.012,.011,.013)*(1.-.7*fu);
    float kx=min(12.-abs(o.x),16.8-abs(o.y)); if(o.x<-6.&&o.y>8.4) kx=0.; else if(o.x<-6.) kx=min(kx,8.4-o.y); else if(o.y>8.4) kx=min(kx,o.x+6.); float strip=smoothstep(.74,.70,kx);
    vec3 col=mix(aus,hi*1.12*dkl,an); col=mix(col,vec3(.055,.05,.055)*(.05+.6*an),strip); outC=vec4(fog(col,vP),1.); return; }
  #endif
  float mo=mold(vP,m.b*.5+texture(uMacro,q*60./uS).g*.5); alb=mix(alb,vec3(.012,.011,.010),mo);
  vec3 N=normalize(vec3(nm.x,-sqrt(max(1.-dot(nm.xy,nm.xy),.05)),-nm.y));
  ao*=mix(.60,1.,smoothstep(0.,.40,d));
  vec3 col=lit(vP,N,Ng,alb,rough,spec,ao,false);
  #if THEME==2
  if(pc>.02&&uWaterY>-uPoolD+.1) col*=1.+pc*(caus(q*.6)*1.1-.22);
  #endif
  outC=vec4(fog(col,vP),1.);
}`;

// Wasseroberfläche: Wellen, Ringe, echte Spiegelung der Umgebung
const WATER = `${HEAD}
uniform vec4 uRip[10];
void wv(vec2 p, float nx, float nz, float a, float sp, inout vec2 g){ vec2 k=vec2(nx,nz)*6.2831853/uS; g+=k*a*cos(dot(k,p)+uTime*sp); }
void main(){
  vec2 q=vP.xz; if(poolAt(q)<.5) discard; vec3 D=uCam-vP; float dist=length(D); vec3 V=D/dist; vec2 g=vec2(0.);
  wv(q,31.,17.,.0052,1.5,g); wv(q,-23.,41.,.0040,1.8,g); wv(q,53.,-37.,.0026,2.3,g); wv(q,-71.,-29.,.0019,2.7,g); wv(q,19.,-88.,.0015,3.1,g); wv(q,127.,64.,.0008,4.2,g);
  g*=.55+.9*texture(uMacro,q*6./uS+uTime*.004).r;
  for(int i=0;i<10;i++){ if(uRip[i].w<=0.) continue; vec2 e=q-uRip[i].xy; e-=uS*floor(e/uS+.5); float r=length(e), age=uTime-uRip[i].z; if(age<0.||age>5.) continue; float f=r-age*1.25-.08; float w=exp(-f*f*9.)*exp(-age*.85)*uRip[i].w/(1.+r*.8); g+=e/max(r,.05)*cos(f*15.)*w; }
  g*=mix(1.,.45,smoothstep(6.,24.,dist)); vec3 N=normalize(vec3(-g.x,1.,-g.y)); 
  if(uCam.y<vP.y){ // von unten: Fenster nach oben, am Rand Totalreflexion des Beckens
    vec3 n2=normalize(vec3(-g.x*2.4,1.,-g.y*2.4)), I=-V; float ci=clamp(dot(I,n2),0.,1.), s2=(1.-ci*ci)*1.77, F2=mix(.03,1.,smoothstep(.55,1.02,s2)); vec3 R2=reflect(I,-n2); R2.y=min(R2.y,-.04); float t=min((vP.y+uPoolD)/-R2.y,9.); vec3 Q=vP+R2*t; float e2=volE(vec3(Q.x,.12,Q.z),vec3(0.,1.,0.),vec2(0.)); vec3 c2=uTileA*eCol(e2)/PI*(.45+.8*caus(Q.xz)); vec3 T=exp(-uWatAbs*t); c2=c2*T+uWatCol*(eCol(e2)+.004)*(1.-T); outC=vec4(fog(c2,vP)*F2,F2); return; }
  float nv=max(dot(N,V),0.), F=.022+.978*pow(1.-nv,5.); vec3 R=reflect(-V,N); R.y=max(R.y,.012); R=normalize(R);
  vec3 c=mirror(vP,R,.045)*F; vec3 z=vec3(0.); c+=flashAt(vP,N,V,z,.10,1.6)+pointLights(vP,N,V,z,.10,1.6);
  float a=F; { float d=sdf(q); vec2 cf=q*uPoolN/uS, ff=fract(cf); ivec2 cc=ivec2(floor(cf)); float cs=uS/uPoolN,e=d; if(poolC(cc+ivec2(1,0))<.5) e=min(e,(1.-ff.x)*cs); if(poolC(cc-ivec2(1,0))<.5) e=min(e,ff.x*cs); if(poolC(cc+ivec2(0,1))<.5) e=min(e,(1.-ff.y)*cs); if(poolC(cc-ivec2(0,1))<.5) e=min(e,ff.y*cs); float k=smoothstep(.035,.0,e)*.28; c+=k*uTileA*eCol(volE(vP,vec3(0.,1.,0.),vec2(0.)))/PI; a=min(1.,a+k*.5); }
  c=fog(c/max(a,.01),vP)*a; outC=vec4(c,a);
}`;

// Leuchten: instanzierte Tafeln, Helligkeit kommt aus der Lichttextur
const PANEL_V = `
precision highp float; precision highp sampler2D;
in vec3 position; in vec2 uv; in vec4 aL; // xz Mitte, Ausrichtung, Index
uniform mat4 viewMatrix,projectionMatrix; uniform float uS,uH,uNL; uniform vec3 uCam; uniform vec2 uLHalf; uniform sampler2D uLights; uniform float uDrop;
out vec2 vUv; out vec3 vP; flat out float vI; flat out float vId; flat out float vG;
void main(){
  ivec2 c=ivec2(int(aL.w)%int(uNL),int(aL.w)/int(uNL)); vec4 tl=texelFetch(uLights,c,0); vI=tl.r; vG=step(.1,fract(tl.g)); vId=aL.w;
  vec2 hf=aL.z>.5?uLHalf.xy:uLHalf.yx; vec2 o=position.xz*2.*hf; vec2 w=aL.xy; w+=uS*floor((uCam.xz-w)/uS+.5);
  vP=vec3(w.x+o.x,uH-uDrop,w.y+o.y); vUv=(aL.z>.5?position.xz:position.zx)*2.; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
}`;
const PANEL_F = `
${COMMON}
${SHADE}
in vec2 vUv; in vec3 vP; flat in float vI; flat in float vId; flat in float vG; out vec4 outC;
uniform float uKind; uniform vec3 uPanelCol;
void main(){
  vec3 pc=mix(uPanelCol,vec3(.10,1.05,.34),vG); vec3 V=normalize(uCam-vP); vec2 p=vUv; float I=vI;
  float e=volE(vP-vec3(0.,.1,0.),vec3(0.,-1.,0.),vec2(0.)); vec3 col;
  if(uKind<.5){ // Prismenscheibe mit zwei Röhren dahinter
    float frame=step(.90,abs(p.x))+step(.955,abs(p.y));
    vec2 par=vec2(dot(V.xz,vec2(1.)),0.)*.0; float x=p.x+par.x;
    float t1=exp(-pow((x-.42)/.20,2.)),t2=exp(-pow((x+.42)/.20,2.));
    float h=hash12(vec2(vId,3.)); float ends=smoothstep(1.02,.80,abs(p.y));
    float weak=step(.86,h); // eine Röhre schwach
    float g=(.62+.62*t1+.62*t2*(1.-.75*weak))*mix(.55,1.,ends);
    vec2 pr=fract(vec2(p.x*16.,p.y*32.))-.5; float d=abs(pr.x)+abs(pr.y); g*=.88+.24*smoothstep(.7,.1,d);
    col=pc*g*I*uPanelL; col+=eCol(e)*.35*(.8+.2*smoothstep(.7,.1,d));
    // glimmende Röhrenenden bei schwachem Strom
    float low=smoothstep(.30,.02,I)*step(.004,I); col+=vec3(1.,.42,.12)*low*(t1+t2)*smoothstep(.55,.95,abs(p.y))*1.2;
    if(frame>.5) col=eCol(e)*.22+pc*I*.35;
  } else if(uKind<1.5){ // nackte Röhre in Wanne
    float t=exp(-pow(p.x/.30,2.)); float ends=smoothstep(1.,.93,abs(p.y)); col=uPanelCol*(t*1.6+.18)*ends*I*uPanelL+eCol(e)*.18;
  } else { // rundes Oberlicht
    float r=length(p); if(r>1.) discard; col=uPanelCol*I*uPanelL*(.75+.25*smoothstep(1.,.2,r))+eCol(e)*.2; if(r>.94) col*=.25;
  }
  outC=vec4(fog(col,vP),1.);
}`;

const PROP = `${HEAD}
uniform sampler2D uOrm; uniform vec3 uTint; uniform vec4 uMat; // rough, spec, emis, triplanar-Maßstab
uniform vec3 uEmisCol; uniform sampler2D uEmisMap; uniform float uAoK;
#ifdef UVS
in vec2 vUv;
#endif
#ifdef VCOL
in vec4 vC;
#endif
void main(){
  vec3 Ng=normalize(vN); if(!gl_FrontFacing) Ng=-Ng; vec3 alb=uTint; float rough=uMat.x, spec=uMat.y, ao=1.; vec3 N=Ng;
  #ifdef MAPS
    vec4 t=texture(uMap,vUv); 
    #ifdef ALPHATEST
    if(t.a<.45) discard;
    #endif
    alb*=t.rgb; vec3 orm=texture(uOrm,vUv).rgb; rough*=orm.g; ao=orm.r; spec*=mix(1.,3.,orm.b);
    vec3 nt=texture(uNrm,vUv).xyz*2.-1.; vec3 dp1=dFdx(vP),dp2=dFdy(vP); vec2 du1=dFdx(vUv),du2=dFdy(vUv);
    vec3 dp2p=cross(dp2,Ng),dp1p=cross(Ng,dp1); vec3 T=dp2p*du1.x+dp1p*du2.x,B=dp2p*du1.y+dp1p*du2.y; float im=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-12));
    N=normalize(T*im*nt.x-B*im*nt.y+Ng*max(nt.z,.2));
  #elif defined(TRI)
    vec3 an=abs(Ng); vec2 q=an.y>.6?vP.xz:(an.x>an.z?vP.zy:vP.xy); q*=uMat.w; vec3 t=texture(uMap,q).rgb; alb*=t; vec3 nm=texture(uNrm,q).xyz; rough=clamp(rough*nm.z*2.,.04,1.); nm.xy=nm.xy*2.-1.;
    vec3 T=an.y>.6?vec3(1.,0.,0.):(an.x>an.z?vec3(0.,0.,1.):vec3(1.,0.,0.)), B=an.y>.6?vec3(0.,0.,1.):vec3(0.,1.,0.); N=normalize(Ng+T*nm.x*.8+B*nm.y*.8);
  #endif
  #ifdef VCOL
    alb*=vC.rgb; rough*=vC.a*2.;
  #endif
  ao*=mix(1.,mix(.55,1.,smoothstep(0.,.35,vP.y)),uAoK);
  vec3 col=lit(vP,N,Ng,alb,rough,spec,ao,false);
  #ifdef EMAP
    col+=texture(uEmisMap,vUv).rgb*uEmisCol*uMat.z;
  #else
    col+=uEmisCol*uMat.z;
  #endif
  outC=vec4(fog(col,vP),1.);
}`;

export class Materials {
  constructor(U, tex) { this.U = U; this.tex = tex; this.low = false; }
  _raw(vs, fs, extra, defs = {}, opts = {}) {
    if (this.low) defs = { ...defs, LOWQ: 1 };
    return new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vs, fragmentShader: fs, uniforms: { ...this.U, ...extra }, defines: defs, ...opts });
  }
  world(theme) { // {wall:{map,nrm,scale,theme}, floor, ceil}
    const t = this.tex, v = (x) => ({ value: x }), o = {}, f = (n) => Number(n).toFixed(4);
    const wc = v(new V3(...(theme.wallCol || [1, 1, 1]))), fc = v(new V3(...(theme.floorCol || [1, 1, 1])));
    const nl = v([...Array(8)].map(() => new V4())); this.noLine = nl.value; const dec = 'uniform vec4 uLoch,uHof; uniform vec3 uWallCol,uFloorCol; uniform float uFloorLines; uniform vec4 uNoLine[8];\n';
    const ins = (s) => s.replace('void main(){', dec + 'void main(){');
    const ex = (k) => ({ uMap: v(t[theme[k].map]), uNrm: v(t[theme[k].map + '_n']), uWallCol: wc, uFloorCol: fc, uFloorLines: v(theme.lines ? 1 : 0), uNoLine: nl, uMissing: v(theme.missing || 0) });
    o.wall = this._raw(VERT, ins(WALL), ex('wall'), { THEME: theme.wall.t, WSCALE: f(theme.wall.s) });
    o.floor = this._raw(VERT, ins(FLOOR), ex('floor'), { THEME: theme.floor.t, FSCALE: f(theme.floor.s) });
    if (theme.pool) { o.bottom = this._raw(VERT, ins(FLOOR), ex('floor'), { THEME: 2, FSCALE: f(theme.floor.s), BOTTOM: 1 }); o.water = this._raw(VERT, WATER, { uMap: v(WHITE), uNrm: v(FLATN) }, {}, { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }); }
    o.ceil = this._raw(VERT, ins(CEIL), ex('ceil'), { THEME: theme.ceil.t, CSCALE: f(theme.ceil.s) });
    o.panel = this._raw(PANEL_V, PANEL_F, { uKind: v(theme.panelKind || 0), uPanelCol: v(new V3(...(theme.panelCol || [1, .97, .86]))), uDrop: v(theme.panelDrop ?? .006) }, {}, { side: THREE.DoubleSide });
    return o;
  }
  // einfache Requisite: tri = Textur ohne UV ('metal','wood','concrete',…)
  prop({ tint = [1, 1, 1], rough = .5, spec = .6, emis = 0, emisCol = [1, 1, 1], tri, triS = 1, map, nrm, orm, emap, vcol = false, alphaTest = false, side, transparent = false, aoK = 1, inst = false } = {}) {
    const v = (x) => ({ value: x }), t = this.tex, d = {};
    if (map) { d.MAPS = 1; d.UVS = 1; } if (emap) { d.EMAP = 1; d.UVS = 1; } if (tri) d.TRI = 1; if (vcol) d.VCOL = 1; if (alphaTest) d.ALPHATEST = 1; if (inst) d.USE_INSTANCING = 1;
    return this._raw(VERT, PROP, { uMap: v(map || (tri ? t[tri] : WHITE)), uNrm: v(nrm || (tri ? t[tri + '_n'] : FLATN)), uOrm: v(orm || ORM), uTint: v(new V3(...tint)), uMat: v(new V4(rough, spec, emis, triS)),
      uEmisCol: v(new V3(...emisCol)), uEmisMap: v(emap || WHITE), uAoK: v(aoK) }, d, { side: side ?? THREE.FrontSide, transparent });
  }
  raw(vs, fs, extra, defs, opts) { return this._raw(vs, fs, extra, defs, opts); }
}
export { HEAD, VERT };
