// Gemeinsame GLSL-Bausteine: 2D-Abstandsfeld der Wände, Lichtvolumen, Oberflächen-Beleuchtung.
// Grundidee: Alle Wände gehen vom Boden bis zur Decke. Schatten sind deshalb ein 2D-Problem und
// lassen sich in Echtzeit über ein Abstandsfeld berechnen. So kann jede Lampe live flackern und
// Wände können sich verschieben, ohne dass Licht vorberechnet werden muss.

export const FS_VERT = `
precision highp float;
in vec3 position; out vec2 vUv;
void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }`;

export const COMMON = `
precision highp float; precision highp int; precision highp sampler2D;
#define PI 3.14159265
uniform float uS, uH;
uniform sampler2D uSdf;
float sdf(vec2 p){ return textureLod(uSdf,p/uS,0.).r; }
vec2 sdfN(vec2 p){ vec2 e=vec2(.11,0.); vec2 g=vec2(sdf(p+e.xy)-sdf(p-e.xy),sdf(p+e.yx)-sdf(p-e.yx)); return g/max(length(g),1e-4); }
float hash12(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
vec2 hash22(vec2 p){ vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); p3+=dot(p3,p3.yzx+33.33); return fract((p3.xx+p3.yz)*p3.zy); }
float vis(vec2 a, vec2 b, float rad, int steps){
  vec2 d=b-a; float L=length(d); if(L<.08) return 1.; d/=L;
  float t=.07,res=1.;
  for(int i=0;i<steps;i++){
    float h=sdf(a+d*t);
    res=min(res,h*L/(rad*t));
    if(res<.02) return 0.;
    t+=max(h*.95,.05);
    if(t>=L) break;
  }
  res=clamp(res,0.,1.); return res*res*(3.-2.*res);
}`;

export const LIGHTGRID = `
uniform sampler2D uLights; uniform float uNL; uniform vec2 uLHalf;
ivec2 lwrap(ivec2 c){ int n=int(uNL); return ((c%n)+n)%n; }
`;

// ---------- Lichtvolumen: Direktlicht + Rücklicht ----------
// Sechs Ausgaben. Ältere Handys können nur vier auf einmal: Dort läuft der Shader zweimal und schreibt je drei (HALB 0 oder 1)
const SECHS = `
#ifdef HALB
layout(location=0) out vec4 a0; layout(location=1) out vec4 a1; layout(location=2) out vec4 a2; vec4 o0,o1,o2,o3,o4,o5;
#if HALB == 0
#define AUSGABE a0=o0; a1=o1; a2=o2;
#else
#define AUSGABE a0=o3; a1=o4; a2=o5;
#endif
#else
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
layout(location=3) out vec4 o3; layout(location=4) out vec4 o4; layout(location=5) out vec4 o5;
#define AUSGABE
#endif`;

export const DIRECT_FRAG = `
${COMMON}
${LIGHTGRID}
${SECHS}
in vec2 vUv;
uniform sampler2D uB0,uB1,uB2,uB3,uB4,uB5;
uniform vec4 uHF; uniform float uFlux,uAmb;
void main(){
  vec2 p=vUv*uS; float d=sdf(p);
  if(d<.1) p+=sdfN(p)*(.1-d);
  vec4 hs=uHF*uH, dy=uH-hs, X0=vec4(uAmb),X1=X0,Z0=X0,Z1=X0,U=X0;
  float sp=uS/uNL, R2=4.*sp*sp; ivec2 c=ivec2(floor(p/sp));
  for(int j=-2;j<=2;j++) for(int i=-2;i<=2;i++){
    ivec2 ci=c+ivec2(i,j);
    vec4 L=texelFetch(uLights,lwrap(ci),0); if(L.r<.003) continue;
    vec2 v=(vec2(ci)+.5+(L.ba-.5))*sp-p; float d2=dot(v,v); if(d2>R2) continue;
    float s=vis(p,p+v,.42,13); if(s<.004) continue;
    s*=1.-smoothstep(.6,1.,d2/R2);
    vec4 r2=d2+dy*dy, b=L.r*s*uFlux*dy/(r2*r2+.10);
    U+=b*dy; X0+=b*max(v.x,0.); X1+=b*max(-v.x,0.); Z0+=b*max(v.y,0.); Z1+=b*max(-v.y,0.);
  }
  o0=X0+texture(uB0,vUv); o1=X1+texture(uB1,vUv); o2=Z0+texture(uB2,vUv); o3=Z1+texture(uB3,vUv); o4=U+texture(uB4,vUv); o5=uAmb+texture(uB5,vUv); AUSGABE
}`;

export const BOUNCE_FRAG = `
${COMMON}
${SECHS}
in vec2 vUv;
uniform sampler2D uV0,uV1,uV2,uV3,uV4,uV5;
uniform vec4 uHF; uniform float uPhase; uniform vec3 uRho; // Boden, Wand, Decke
#define K 8
vec4 T(sampler2D s, vec2 p){ return textureLod(s,p/uS,0.); }
void main(){
  vec2 p=vUv*uS; float d=sdf(p);
  if(d<.1) p+=sdfN(p)*(.1-d);
  vec4 hs=uHF*uH, X0=vec4(0.),X1=X0,Z0=X0,Z1=X0,U=X0,D=X0;
  for(int k=0;k<K;k++){
    float a=(float(k)+uPhase)*(2.*PI/float(K)); vec2 w=vec2(cos(a),sin(a));
    float t=.09,h;
    for(int i=0;i<9;i++){ h=sdf(p+w*t); if(h<.03||t>10.) break; t+=max(h,.07); }
    float R=clamp(t,.1,10.); vec2 q=p+w*max(R-.14,0.);
    float Ew=dot((w.x>0.?T(uV1,q):T(uV0,q))*w.x*w.x+(w.y>0.?T(uV3,q):T(uV2,q))*w.y*w.y,vec4(.22,.28,.28,.22));
    vec2 q1=p+w*R*.28,q2=p+w*R*.72;
    float Ef=(T(uV4,q1).x+T(uV4,q2).x)*.5, Ec=(T(uV5,q1).w+T(uV5,q2).w)*.5;
    vec4 tb=atan(hs/R),tt=atan((uH-hs)/R);
    vec4 Fb=tb*.5+sin(2.*tb)*.25, Ft=tt*.5+sin(2.*tt)*.25;
    vec4 side=uRho.x*Ef*(PI*.25-Fb)+uRho.y*Ew*(Ft+Fb)+uRho.z*Ec*(PI*.25-Ft);
    X0+=side*max(w.x,0.); X1+=side*max(-w.x,0.); Z0+=side*max(w.y,0.); Z1+=side*max(-w.y,0.);
    vec4 st=sin(tt); st*=st; vec4 sb=sin(tb); sb*=sb;
    U+=.5*(uRho.y*Ew*st+uRho.z*Ec*(1.-st)); D+=.5*(uRho.y*Ew*sb+uRho.x*Ef*(1.-sb));
  }
  float s=2./float(K);
  o0=X0*s;o1=X1*s;o2=Z0*s;o3=Z1*s;o4=U*s;o5=D*s; AUSGABE
}`;

// ---------- Beleuchtung einer Oberfläche ----------
export const SHADE = `
${LIGHTGRID}
uniform sampler2D uV0,uV1,uV2,uV3,uV4,uV5;
uniform vec4 uHF; uniform float uPanelL;
uniform vec3 uCam, uLightTint, uBounceTint, uFogTint; uniform float uFog, uTime, uFogBase;
#define NPL 6
#ifdef LOWQ
#define MSTEP 9
#else
#define MSTEP 18
#endif
uniform vec4 uPL[NPL]; uniform vec3 uPLc[NPL];
uniform vec3 uFlPos,uFlDir; uniform vec4 uFl; // Stärke, cos innen, cos außen, Flackern
uniform vec4 uBlob[4]; uniform float uStrahl;
uniform sampler2D uMacro;
// Schwimmbad: Beckenmaske je Zelle, Wasserspiegel, Beckentiefe
uniform sampler2D uPool; uniform float uPoolN,uPoolD,uWaterY,uRound; uniform vec3 uWatAbs,uWatCol,uTileA;
float poolC(ivec2 c){ int n=int(uPoolN); return texelFetch(uPool,((c%n)+n)%n,0).r; }
float poolAt(vec2 p){ if(uPoolN<1.) return 0.; return poolC(ivec2(floor(p*uPoolN/uS))); }
float poolSoft(vec2 p){ if(uPoolN<1.) return 0.; vec2 q=p*uPoolN/uS-.5, f=fract(q); ivec2 c=ivec2(floor(q)); f=f*f*(3.-2.*f); return mix(mix(poolC(c),poolC(c+ivec2(1,0)),f.x),mix(poolC(c+ivec2(0,1)),poolC(c+ivec2(1,1)),f.x),f.y); }
float caus(vec2 q){ // Lichtnetz, kachelt mit der Welt
  vec2 p=mod(q*32./uS*6.2831853,6.2831853)-250., i=p; float t=uTime*.62+23., c=1.;
  for(int n=0;n<4;n++){ float u=t*(1.-3.5/float(n+1)); i=p+vec2(cos(u-i.x)+sin(u+i.y),sin(u-i.y)+cos(u+i.x)); c+=1./length(vec2(p.x/(sin(i.x+u)/.0055),p.y/(cos(i.y+u)/.0055))); }
  c=1.17-pow(c/4.,1.4); return min(pow(abs(c),8.),2.2);
}

vec4 hWeights(float y){
  float f=y/uH; vec4 h=uHF;
  if(f<h.y){ float t=clamp((f-h.x)/(h.y-h.x),0.,1.); return vec4(1.-t,t,0.,0.); }
  if(f<h.z){ float t=(f-h.y)/(h.z-h.y); return vec4(0.,1.-t,t,0.); }
  float t=clamp((f-h.z)/(h.w-h.z),0.,1.); return vec4(0.,0.,1.-t,t);
}
float volE(vec3 P, vec3 N, vec2 off){
  vec2 q=(P.xz+off)/uS; vec4 w=hWeights(P.y); vec3 n2=N*N; float e;
  e =n2.x*dot(N.x>0.?textureLod(uV0,q,0.):textureLod(uV1,q,0.),w);
  e+=n2.z*dot(N.z>0.?textureLod(uV2,q,0.):textureLod(uV3,q,0.),w);
  e+=n2.y*dot(N.y>0.?textureLod(uV4,q,0.):textureLod(uV5,q,0.),w);
  return e;
}
vec3 eCol(float e){ float f=e/(e+.28); return e*mix(uBounceTint,uLightTint,f); }
float panelSpec(vec3 P, vec3 R, float rough, bool occ){
  if(R.y<.03) return 0.;
  float t=(uH-P.y)/R.y; float f=1.-smoothstep(9.,16.,t); if(f<=0.) return 0.;
  vec2 q=P.xz+R.xz*t; float b=max(.03,t*rough*rough*.9+.01*t);
  float sp=uS/uNL; vec2 c=floor(q/sp-.5); float s=0.;
  for(int j=0;j<2;j++) for(int i=0;i<2;i++){
    ivec2 ci=ivec2(c)+ivec2(i,j); vec4 L=texelFetch(uLights,lwrap(ci),0);
    if(L.r<.003) continue;
    vec2 dd=q-(vec2(ci)+.5+(L.ba-.5))*sp; if(L.g>.5) {}
    vec2 hf=L.g>.5?uLHalf.xy:uLHalf.yx;
    if(uRound>.5){ s+=L.r*min(1.,hf.x*hf.x/(.3*(hf.x+b)*(hf.x+b)))*(1.-smoothstep(max(hf.x-b,0.),hf.x+b,length(dd))); continue; }
    vec2 e=clamp((min(dd+b,hf)-max(dd-b,-hf))/(2.*b),0.,1.); s+=L.r*e.x*e.y;
  }
  if(s<.001) return 0.;
  if(occ){ float l=length(R.xz)*t; s*=vis(P.xz,q,max(.12,b),7); }
  return s*f*uPanelL;
}
float ggx(float nh,float a){ float a2=a*a; float d=nh*nh*(a2-1.)+1.; return a2/(PI*d*d); }
vec3 flashAt(vec3 P, vec3 N, vec3 V, vec3 alb, float rough, float spec){
  if(uFl.x<.001) return vec3(0.);
  vec3 L=uFlPos-P; float d=length(L); L/=d; float c=dot(-L,uFlDir);
  if(c<uFl.z) return vec3(0.);
  float a=acos(clamp(c,-1.,1.)), ao=acos(uFl.z); float x=a/ao;
  float cone=smoothstep(1.,.35,x)*.34+exp(-x*x*11.)*1.0+.045*smoothstep(.05,.0,abs(x-.50))+.02*smoothstep(.06,0.,abs(x-.72));
  float nl=dot(N,L); if(nl<=0.) return vec3(0.);
  float sh=vis(P.xz+N.xz*.02,uFlPos.xz,.03,12);
  float at=uFl.x*cone/(.35+d*d*.32);
  vec3 H=normalize(L+V); float nh=max(dot(N,H),0.);
  float sp=ggx(nh,max(rough*rough,.02))*spec*.25;
  return vec3(1.,.955,.86)*at*nl*sh*(alb/PI+sp);
}
vec3 pointLights(vec3 P, vec3 N, vec3 V, vec3 alb, float rough, float spec){
  vec3 o=vec3(0.);
  for(int i=0;i<NPL;i++){
    float r=uPL[i].w; if(r<=0.) continue;
    vec3 L=uPL[i].xyz-P; L.xz-=uS*floor(L.xz/uS+.5); float d2=dot(L,L); if(d2>r*r) continue;
    float d=sqrt(d2); L/=d; float nl=max(dot(N,L),0.)*.85+.15*max(0.,.5+.5*dot(N,L));
    float f=1.-d2/(r*r); f*=f; f*=nl/(d2+.12);
    if(f<.0006) continue;
    #ifndef LOWQ
    f*=vis(P.xz+N.xz*.03,P.xz+L.xz*d,.12,9);
    #endif
    vec3 H=normalize(L+V); float sp=ggx(max(dot(N,H),0.),max(rough*rough,.03))*spec*.25;
    o+=uPLc[i]*f*(alb/PI+sp);
  }
  return o;
}
vec3 lit(vec3 P, vec3 N, vec3 Ng, vec3 alb, float rough, float spec, float ao, bool floorRefl){
  vec3 V=normalize(uCam-P);
  float e=volE(P,N,Ng.xz*.17);
  vec3 c=eCol(e*ao)*alb/PI;
  // Glanz der Deckenlampen
  float nv=max(dot(N,V),0.); float F=.04+.96*pow(1.-nv,5.)*(1.-rough*.75);
  float ps=0.;
  if(spec>.01){ vec3 R=reflect(-V,N); ps=panelSpec(P+vec3(Ng.x,0.,Ng.z)*.1,R,rough,floorRefl); }
  c+=uLightTint*ps*F*spec*mix(1.,ao,.6);
  // grober Umgebungsglanz aus dem Volumen
  if(spec>.01){ vec3 R=reflect(-V,N); float er=volE(P,R,Ng.xz*.17); c+=eCol(er)*F*spec*ao*.30; }
  c+=pointLights(P,N,V,alb,rough,spec)*mix(1.,ao,.5);
  c+=flashAt(P,N,V,alb,rough,spec)*mix(1.,ao,.35);
  return c;
}
vec3 fog(vec3 c, vec3 P){
  if(uWaterY>-50.){ float a=uCam.y-uWaterY,b=P.y-uWaterY,L=length(P-uCam),w=0.; if(b<0.) w=a>0.?L*(-b)/(a-b):L; else if(a<0.) w=L*(-a)/(b-a);
    if(w>0.){ vec3 T=exp(-uWatAbs*w); vec2 q=P.xz/uS; float e=dot(textureLod(uV4,q,0.),vec4(.6,.4,0.,0.)); c=c*T+uWatCol*(eCol(e)+.004)*(1.-T); } }
  float d=length(P-uCam); float a=1.-exp(-d*uFog);
  vec2 q=mix(uCam.xz,P.xz,.72)/uS; vec4 w=vec4(0.,.5,.5,0.);
  float e=.5*(dot(textureLod(uV4,q,0.),w)+dot(textureLod(uV5,q,0.),w));
  c=mix(c,eCol(e)*uFogTint+uFogTint*uFogBase,a);
  // volumetric light: Staub im Kegel der Taschenlampe, vier Schritte entlang des Blicks. Auf Niedrig aus
  if(uStrahl>.5&&uFl.x>.001){ vec3 R=(P-uCam)/max(d,.01); float M=min(d,8.), j=hash12(P.xz*91.7+P.y*37.3+fract(uTime)*17.), s=0., ao=acos(uFl.z);
    for(int i=0;i<4;i++){ float u=(float(i)+j)*.25, t=M*u*u; vec3 X=uCam+R*t, l=X-uFlPos; float q=length(l); float x=acos(clamp(dot(l/max(q,.01),uFlDir),-1.,1.))/ao; if(x>1.) continue; float w=textureLod(uMacro,X.xz*.11+vec2(uTime*.013,X.y*.17-uTime*.021),0.).r; s+=(exp(-x*x*7.)+.22*smoothstep(1.,.3,x))/(.8+q*q*.32)*u*(.35+1.3*w); }
    c+=vec3(1.,.955,.86)*uFl.x*s*M*.5*(.010+uFog*.55); }
  return c;
}
// Spiegelbild von Wänden, Decke und Lampen: Strahl durch das Abstandsfeld
vec3 mirror(vec3 P, vec3 R, float rough){
  float l=max(length(R.xz),1e-3); vec2 d=R.xz/l; float tc=R.y>.002?(uH-P.y)/R.y*l:99., t=.06; bool hit=false;
  for(int i=0;i<MSTEP;i++){ float h=sdf(P.xz+d*t); if(h<.025){ hit=true; break; } t+=max(h*.96,.05); if(t>tc||t>22.) break; }
  if(hit&&t<tc){ vec3 Q=P+R*(t/l); vec2 n=sdfN(Q.xz-d*.10); float g=smoothstep(.0,.012,abs(fract(Q.y/.15)-.5)-.0)*.0+1.; return uTileA*.92*g*eCol(volE(vec3(Q.xz+n*.16,Q.y),vec3(n.x,0.,n.y),vec2(0.)))/PI*mix(.6,1.,smoothstep(0.,.3,Q.y)); }
  vec3 Q=P+R*(min(tc,22.)/l); vec3 c=uTileA*.85*eCol(volE(vec3(Q.x,uH-.15,Q.z),vec3(0.,-1.,0.),vec2(0.)))/PI; return c+uLightTint*panelSpec(P,R,rough,false);
}
float blobs(vec3 P){
  float o=1.;
  for(int i=0;i<4;i++){ if(uBlob[i].z<=0.) continue; vec2 d=P.xz-uBlob[i].xy; d-=uS*floor(d/uS+.5); float x=length(d)/uBlob[i].z; o*=1.-uBlob[i].w*exp(-x*x*2.2); }
  return o;
}
`;
