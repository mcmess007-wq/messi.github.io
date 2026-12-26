// Fenster im Innenhof: ein Bild je Fenster, der Raum dahinter wird im Shader gerechnet. Rollläden, Gestalten und das Spiegelfenster gehören dazu.
import * as THREE from '../lib/three.module.min.js';
import { Kit, lin } from './kit.js';
import { HOF } from './genhof.js';
export const FB = 1.62, FH = 1.44; // Breite und Höhe mit Rahmen
const VS = `precision highp float; in vec3 position; in vec4 aW; in float aR; in mat4 instanceMatrix; uniform mat4 viewMatrix,projectionMatrix; uniform vec3 uCam; uniform float uS; out vec3 vL,vC,vW; flat out vec4 vA; flat out float vR; flat out vec3 vNn;
void main(){ mat4 M=instanceMatrix; vec4 w=M*vec4(position,1.); vec3 o=M[3].xyz; vec2 s=uS*floor((uCam.xz-o.xz)/uS+.5); w.xz+=s; o.xz+=s; vec3 c=uCam-o; vC=vec3(dot(c,M[0].xyz),c.y,dot(c,M[2].xyz)); vL=position; vA=aW; vR=aR; vW=w.xyz; vNn=M[2].xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
// aW: Nummer, Art, Zufall, Stockwerk. Art 0 Vorhang, 1 Licht an, 2 Fernseher, 3 leeres dunkles Zimmer, 10 bis 16 Bilder hinter den Läden, 20 das richtige Fenster
const FS = `precision highp float; precision highp sampler2D; in vec3 vL,vC,vW; flat in vec4 vA; flat in float vR; flat in vec3 vNn; out vec4 outC; uniform float uTime,uS; uniform vec4 uHof,uFig[6],uFl; uniform vec3 uFlPos,uFlDir; uniform sampler2D uImg; uniform float uSpiegel,uAuf;
float h1(float n){ return fract(sin(n*127.1+3.7)*43758.5453); } float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float kap(vec2 p,vec2 a,vec2 b,float r){ vec2 q=p-a,d=b-a; float t=clamp(dot(q,d)/dot(d,d),0.,1.); return length(q-d*t)-r; }
float smin(float a,float b,float k){ float h=clamp(.5+.5*(b-a)/k,0.,1.); return mix(b,a,h)-k*h*(1.-h); }
// Zimmer: Strahl im Kasten, liefert Treffpunkt und welche Fläche (0 hinten, 1 Seite, 2 Boden, 3 Decke)
vec4 box(vec3 p,vec3 d,vec3 lo,vec3 hi){ vec3 t=(mix(lo,hi,step(0.,d))-p)/(d+vec3(1e-5)*(step(0.,d)*2.-1.)); float f=t.z,k=0.; if(t.x<f){ f=t.x; k=1.; } if(t.y<f){ f=t.y; k=d.y<0.?2.:3.; } return vec4(p+d*f,k); }
// Eine Gestalt dicht hinter der Scheibe: y=0 ist die Fensterbank. h: Hände an der Scheibe
float mensch(vec2 p,float h,float s){ p.x+=sin(uTime*.7+s*9.)*.012; vec2 q=p-vec2(0.,.80); q.x*=1.18; float d=length(q*vec2(1.,.80))-.108; d=smin(d,kap(p,vec2(0.,.70),vec2(0.,.56),.052),.03); d=smin(d,kap(p,vec2(-.15,.50),vec2(.15,.50),.075),.06); d=smin(d,kap(p,vec2(0.,.42),vec2(0.,-.3),.165),.07);
  vec2 la=mix(vec2(-.27,.12),vec2(-.40,.44),h),ra=mix(vec2(.27,.12),vec2(.40,.47),h),lh=mix(vec2(-.27,-.24),vec2(-.31,.80),h),rh=mix(vec2(.27,-.24),vec2(.32,.84),h); d=smin(d,kap(p,vec2(-.19,.50),la,.048),.03); d=min(d,kap(p,la,lh,.036)); d=smin(d,kap(p,vec2(.19,.50),ra,.048),.03); d=min(d,kap(p,ra,rh,.036));
  if(h>.5) for(int i=0;i<4;i++){ float k=float(i)-1.5; d=min(d,kap(p,lh,lh+vec2(k*.034,.12-abs(k)*.018),.011)); d=min(d,kap(p,rh,rh+vec2(k*.034,.12-abs(k)*.018),.011)); } return d; }
void main(){
  vec2 p=vL.xy; vec3 V=normalize(vL-vC); float id=vA.x,art=vA.y,z=vA.z,st=vA.w,sky=uHof.x; vec2 a=abs(p); float tief=mix(.42,1.,clamp((mod(vW.z,uS)-7.)/30.,0.,1.));
  vec2 g=a-vec2(${(FB / 2 - .07).toFixed(3)},${(FH / 2 - .07).toFixed(3)}); float rah=max(g.x,g.y); float mitte=h1(z*7.)<.72?abs(p.x)-.028:abs(p.x+.30)-.024; if(art>9.5) mitte=9.; if(uAuf>.01&&art>19.5) mitte=9.;
  float dist=length(vL-vC); vec3 c;
  float fig=0.,hand=0.,fs=0.; for(int i=0;i<6;i++) if(abs(uFig[i].x-id)<.5&&uFig[i].y>.001){ fig=uFig[i].y; hand=uFig[i].z; fs=float(i)+1.; }
  if(fig>.01&&art>9.5&&art<19.5) art=3.; // steht einer da, sieht man nur noch ihn
  // Leibung: Das Glas sitzt zehn Zentimeter tief
  vec3 P=vL+V*(.10/max(-V.z,.05)); vec2 gl=abs(P.xy)-vec2(${(FB / 2 - .07).toFixed(3)},${(FH / 2 - .07).toFixed(3)});
  if(rah>0.||mitte<0.&&rah<=0.){ c=vec3(.010,.011,.012)+vec3(.030,.028,.028)*sky*tief*(p.y>0.?.6:1.); }
  else if(max(gl.x,gl.y)>0.&&art<19.5){ c=vec3(.014,.015,.015)+vec3(.05,.047,.046)*sky*tief*(gl.y>gl.x&&P.y<0.?1.6:.5); }
  else {
    vec3 d=V; float y0=-${(FH / 2 + .95).toFixed(3)}; vec3 lo=vec3(-1.5,y0,-3.1),hi=vec3(1.5,y0+2.65,0.); vec3 o=vec3(P.xy,-.10); float tag=sky*tief;
    if(art>9.5&&art<10.5){ vec2 b=(P.xy+d.xy*(.16/max(-d.z,.1)))/vec2(.25,.083); b.x+=.5*mod(floor(b.y),2.); vec2 f=abs(fract(b)-.5); float m=max(smoothstep(.46,.49,f.x),smoothstep(.38,.45,f.y)); c=mix(vec3(.21,.072,.045)*(.55+.7*h2(floor(b))),vec3(.24,.22,.19),m)*(.10+.75*tag)*(.7+.5*ns(P.xy*9.)); }
    else if(art>10.5&&art<11.5){ vec4 h=box(o,d,vec3(-1.1,y0,-17.),vec3(1.1,y0+2.5,0.)); float l=0.; for(int i=0;i<5;i++){ float zz=-1.8-float(i)*3.4; l+=.62/(1.+dot(h.xyz-vec3(0.,y0+2.45,zz),h.xyz-vec3(0.,y0+2.45,zz))*.55); } vec3 al=h.w<1.5?vec3(.63,.50,.17)*(.86+.14*step(.5,fract((h.w<.5?h.x:h.z)*3.4)))*(h.y<y0+.1?.6:1.):h.w<2.5?vec3(.36,.29,.13):vec3(.62,.57,.42); c=al*l*1.35; if(h.w>2.5){ float zz=mod(-h.z-1.8+1.7,3.4)-1.7; if(abs(zz)<.3&&abs(h.x)<.32) c=vec3(1.7,1.6,1.2); } c=mix(c,vec3(.16,.13,.05),smoothstep(6.,17.,-h.z)*.8); }
    else if(art>11.5&&art<12.5){ vec4 h=box(o,d,vec3(-1.9,y0,-3.8),vec3(1.9,y0+2.5,0.)); vec3 al=h.w<.5?vec3(.42,.20,.13):h.w<1.5?vec3(.40,.22,.14):h.w<2.5?vec3(.17,.085,.045):vec3(.42,.36,.29); vec3 lp=vec3(1.1,y0+1.5,-2.9); float l=1.5/(1.+dot(h.xyz-lp,h.xyz-lp)*.9)+.10; c=al*vec3(1.,.72,.42)*l; float t=(-2.5-o.z)/d.z; vec2 q=(o+d*t).xy-vec2(-.65,y0); float yy=q.y/1.75, br=.52*(1.-yy)*(.72+.28*fract(yy*5.)); float baum=step(abs(q.x),br+.02*sin(q.y*60.+q.x*31.))*step(.12,yy)*step(yy,1.); if(baum>.5){ c=vec3(.018,.050,.020)*(.6+.8*ns(q*22.)); vec2 li=q/vec2(.125,.14); vec2 ci=floor(li); float tw=.55+.45*sin(uTime*(1.2+2.*h2(ci))+h2(ci+4.)*6.); float ld=length(fract(li)-.5+(vec2(h2(ci),h2(ci+9.))-.5)*.5); vec3 lc=h2(ci+2.)<.33?vec3(1.,.18,.06):h2(ci+2.)<.66?vec3(1.,.62,.12):vec3(.14,.45,1.); c+=lc*exp(-ld*ld*70.)*2.2*tw*step(.35,h2(ci+7.)); } float sr=length(q-vec2(0.,1.80)); c+=vec3(1.,.75,.25)*exp(-sr*sr*160.)*2.; }
    else if(art>12.5&&art<13.5){ c=vec3(.010,.012,.012)*(.4+tag); vec2 q=P.xy; for(int i=0;i<16;i++){ float k=float(i); vec2 hp=(vec2(h1(k+1.),h1(k+21.))-.5)*vec2(1.3,1.1); float w=(h1(k+41.)-.5)*1.1, cs=cos(w),sn=sin(w); vec2 e=mat2(cs,-sn,sn,cs)*(q-hp); float dd=length(e*vec2(1.,.85))-.042; for(int f=0;f<4;f++){ float n=float(f)-1.5; dd=min(dd,kap(e,vec2(n*.022,.03),vec2(n*.034,.115-abs(n)*.014),.0095)); } dd=min(dd,kap(e,vec2(-.04,-.01),vec2(-.082,.035),.011)); c+=vec3(.42,.44,.40)*smoothstep(.007,-.004,dd)*(.35+.65*ns(e*70.))*(.10+.30*tag+uFl.x*.12); } }
    else if(art>13.5&&art<14.5){ vec4 h=box(o,d,vec3(-1.6,y0,-6.),vec3(1.6,y0+2.9,0.)); vec2 q=h.w<.5?h.xy:h.w<1.5?h.zy:h.xz; vec2 f=abs(fract(q/.15)-.5); float gg=smoothstep(.455,.485,max(f.x,f.y)); float ka=pow(ns(q*3.+uTime*.35)*ns(q*4.7-uTime*.4)*2.1,2.); c=mix(vec3(.55,.70,.68),vec3(.20,.30,.30),gg)*vec3(.55,1.,.95)*(.26+.85*ka)*(h.w>1.5&&h.w<2.5?1.3:1.); if(h.w>1.5&&h.w<2.5) c=mix(c,vec3(.02,.42,.42),.65)*(.7+.8*ka); }
    else if(art>14.5&&art<15.5){ vec2 q=(P.xy+d.xy*(.30/max(-d.z,.1)))/vec2(.75,.66); float hu=-.12+.20*sin(q.x*1.9+.7)+.05*sin(q.x*4.2); vec3 bl=mix(vec3(.42,.66,.98),vec3(.10,.30,.80),smoothstep(-.1,1.,q.y)); bl=mix(bl,vec3(1.),smoothstep(.52,.78,ns(q*vec2(2.1,4.2)+3.)*.65+ns(q*vec2(5.,9.))*.35)*smoothstep(-.05,.4,q.y)); vec3 gr=mix(vec3(.14,.42,.05),vec3(.36,.62,.10),smoothstep(-1.,hu,q.y))*(.85+.25*ns(q*vec2(30.,60.))); c=mix(gr,bl,smoothstep(hu-.01,hu+.01,q.y))*.95; vec2 e=abs(q); c*=.72+.28*step(max(e.x,e.y),.985); c*=.93+.07*sin(q.y*260.); if(q.x+q.y>1.55) c=vec3(.52,.50,.45)*(1.2-(q.x+q.y-1.55)*2.); }
    else if(art>15.5&&art<16.5||art>1.5&&art<2.5){ float gross=art>15.?1.:0.; vec4 h=box(o,d,lo,hi); vec3 tv=vec3(.35,y0+.75,-2.6); float fl=.6+.4*ns(vec2(uTime*9.,z)); vec3 e=h.xyz-tv; vec3 al=h.w<.5?vec3(.30,.29,.26):h.w<1.5?vec3(.26,.27,.26):h.w<2.5?vec3(.10,.09,.08):vec3(.3); c=al*vec3(.42,.62,1.)*(.95/(1.+dot(e,e)*1.6))*fl; float t=(-2.55-o.z)/d.z; vec2 q=(o+d*t).xy-tv.xy; if(gross>.5){ vec2 b=abs(q)-vec2(.36,.28); if(max(b.x,b.y)<.05){ c=vec3(.02); if(max(b.x,b.y)<0.) c=vec3(.55,.70,.95)*(.25+1.25*h2(floor(q*130.)+floor(uTime*24.))); } float t2=(-1.7-o.z)/d.z; vec2 s=(o+d*t2).xy-vec2(.10,y0); float so=min(length(max(abs(s-vec2(0.,.55))-vec2(.24,.34),0.))-.05,kap(s,vec2(0.,1.0),vec2(0.,1.12),.10)); if(so<0.) c=vec3(.004); } }
    else if(art>19.5){ // hier siehst du dich selbst, von hinten
      vec2 q=P.xy/vec2(${(FB / 2 - .07).toFixed(3)},${(FH / 2 - .07).toFixed(3)}); if(uSpiegel>.5){ vec2 uv=q*.5+.5; uv+=vec2(ns(vec2(q.y*7.-uTime*1.8,q.x*2.))-.5,ns(vec2(q.x*9.,q.y*3.-uTime*2.4))-.5)*.022; vec3 b=texture(uImg,uv).rgb; c=b*1.02*vec3(.86,1.,.98)+vec3(.0,.012,.012); float r=ns(vec2(q.x*26.,q.y*2.2+uTime*4.5))*ns(vec2(q.x*61.,q.y*3.+uTime*7.)); c+=vec3(.35,.60,.60)*smoothstep(.42,.75,r)*.35; c=mix(c,vec3(.20,.42,.42),smoothstep(-.72,-1.,q.y)*.55); } else c=vec3(.01,.03,.03);
      if(uAuf>.01) { if(abs(q.x)<uAuf) discard; } }
    else { // gewöhnliche Zimmer
      vec4 h=box(o,d,lo,hi); float an=art>.5&&art<1.5?1.:0.; vec3 lp=vec3((h1(z*3.)-.5)*1.4,y0+2.4,-1.7); vec3 e=h.xyz-lp; float l=1.35/(1.+dot(e,e)*.75); vec3 al=h.w<.5?mix(vec3(.42,.37,.28),vec3(.34,.40,.36),h1(z*11.)):h.w<1.5?vec3(.36,.33,.27):h.w<2.5?vec3(.13,.09,.06):vec3(.46,.44,.40); vec3 warm=mix(vec3(1.,.66,.32),vec3(1.,.84,.58),h1(z*5.)); vec3 dun=al*(.030*tag/(1.+h.z*h.z*.8));
      c=dun+al*warm*l*an*1.15; if(fig>0.){ float x=.62+.38*step(.12,ns(vec2(uTime*11.,id))); c=mix(c,al*vec3(.86,.92,.66)*l*2.1*x+vec3(.05,.055,.035),fig); }
      float vz=art<.5?1.:h1(z*13.)<.5?.0:.42; vec2 vp=P.xy+d.xy*(.16/max(-d.z,.1)); float vor=(fig>.5)?step(.60,abs(vp.x)):art<.5?1.:step(.74-vz,abs(vp.x+.1*(h1(z)-.5))); if(vor>.5){ float fa=.5+.5*sin(vp.x*34.+sin(vp.x*11.+z*9.)*2.+z*40.); vec3 st2=mix(vec3(.020,.034,.029),vec3(.050,.046,.036),h1(z*17.)); c=st2*(.35+.65*fa)*(.35+1.5*tag)+warm*vec3(.16,.13,.08)*an*(.4+.6*fa)*(art<.5?0.:1.); if(fig>.01) c+=vec3(.030,.033,.022)*fig*fa; }
      if(fig>0.){ vec2 fp=P.xy+d.xy*(.13/max(-d.z,.1))-vec2(0.,-${(FH / 2 - .07).toFixed(3)}); float m=mensch(fp,hand,z); float in2=smoothstep(.010,-.010,m)*fig; c=mix(c,vec3(.0035,.004,.0035),in2); }
    }
    // Scheibe: spiegelt den Himmel, wird vom Staub hell
    float nv=abs(V.z),F=.035+.965*pow(1.-nv,5.); vec3 R=vec3(V.xy,-V.z); vec3 hi2=R.y>0.?mix(vec3(.36,.34,.36),vec3(.72,.60,.64),ns(R.xy*4.+z)):vec3(.16,.16,.13); if(art<19.5||uAuf<.01) c=mix(c,hi2*sky*tief,F*.85+.018); c+=vec3(.05,.047,.045)*sky*tief*smoothstep(.55,1.,ns(P.xy*vec2(3.,7.)+z*50.))*.35;
    vec3 fv=vW-uFlPos; fv.xz-=uS*floor(fv.xz/uS+.5); float fd=length(fv); if(uFl.x>0.&&art<19.5) c+=vec3(1.,.93,.8)*uFl.x*smoothstep(.90,.985,dot(fv/fd,uFlDir))/(1.+fd*fd)*.05;
  }
  // Rollladen: Lamellen von oben, unten eine Leiste
  float zu=vR; if(zu>.002&&g.x<.012&&rah<.02){ float unt=mix(${(FH / 2 - .06).toFixed(3)},${(-FH / 2 + .06).toFixed(3)},zu); if(p.y>unt){ float s=(p.y-unt)/.062, f=fract(s); vec3 b=mix(vec3(.30,.29,.265),vec3(.24,.25,.235),h1(z*23.))*(.72+.42*sin(f*3.14159))*(1.-.55*smoothstep(.90,.97,f)); b*=.82+.28*ns(vec2(p.x*3.,floor(s)*1.7+z*9.)); if(p.y-unt<.05) b=vec3(.10,.10,.095); float ro=smoothstep(.62,.8,ns(p*vec2(6.,2.)+z*30.)); b=mix(b,vec3(.17,.085,.04),ro*.6); c=b*(.018+.60*sky*tief); vec3 fv=vW-uFlPos; fv.xz-=uS*floor(fv.xz/uS+.5); float fd=length(fv); c+=b*vec3(1.,.93,.8)*uFl.x*smoothstep(.90,.985,dot(fv/fd,uFlDir))*2.2/(1.+fd*fd*.35); } else if(p.y>unt-.05&&zu<.98) c*=.45; }
  outC=vec4(c,1.);
}`;

export class Fenster {
  constructor(g, S, r) {
    this.g = g; this.S = S; const L = this.L = []; for (const s of S) for (let f = 0; f < 5; f++) { if (!f && s.b) continue; const u = r(); const art = !f && s.art ? s.art : u < .60 ? 0 : u < .66 && f ? 1 : u < .69 && f ? 2 : 3; L.push({ n: L.length, s, f, art, z: r(), x: s.x, y: HOF.y0 + f * HOF.stock, zpos: s.z }); (s.F = s.F || [])[f] = L.length - 1; }
    const q = new THREE.PlaneGeometry(FB, FH), G = this.geo = new THREE.InstancedBufferGeometry(); G.index = q.index; G.setAttribute('position', q.attributes.position); const a = new Float32Array(L.length * 4); L.forEach((l, i) => a.set([i, l.art, l.z, l.f], i * 4)); this.aW = new THREE.InstancedBufferAttribute(a, 4); G.setAttribute('aW', this.aW); this.aR = new THREE.InstancedBufferAttribute(new Float32Array(L.length), 1); this.aR.setUsage(THREE.DynamicDrawUsage); G.setAttribute('aR', this.aR);
    this.u = { uFig: { value: [...Array(6)].map(() => new THREE.Vector4(-1, 0, 0, 0)) }, uImg: { value: null }, uSpiegel: { value: 0 }, uAuf: { value: 0 } }; const m = this.mat = g.gfx.mats.raw(VS, FS, this.u); g.ents.own.push(m);
    const im = this.im = new THREE.InstancedMesh(G, m, L.length), o = new THREE.Object3D(); L.forEach((l, i) => { o.position.set(l.s.x + l.s.nx * .012, l.y, l.s.z + l.s.nz * .012); o.rotation.set(0, l.s.ry, 0); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); im.frustumCulled = false; im.renderOrder = 2; g.ents.group.add(im);
    // Rahmen und Fensterbänke stehen ein Stück vor, unten sitzt darüber der Kasten für den Rollladen
    g.ents.instanced(rahmen(), g.ents.M.vi, L.map((l) => ({ x: l.s.x, y: l.y, z: l.s.z, ry: l.s.ry }))); g.ents.instanced(kasten(), g.ents.M.vi, L.filter((l) => !l.f).map((l) => ({ x: l.s.x, y: l.y, z: l.s.z, ry: l.s.ry })));
  }
  rollo(s, k) { if (s.b) return; const i = s.F[0]; if (this.aR.array[i] !== k) { this.aR.array[i] = k; this.aR.needsUpdate = true; } }
  art(s, k) { this.aW.array[s.F[0] * 4 + 1] = k; this.aW.needsUpdate = true; }
}
const memo = {};
const rahmen = () => memo.r ||= (() => { const k = new Kit(), c = lin('#101213'); for (const s of [-1, 1]) { k.box(.075, FH + .02, .07, s * (FB / 2 - .012), 0, .015, c, .4, .004); } k.box(FB + .05, .075, .07, 0, FH / 2 - .012, .015, c, .4, .004); k.box(FB + .16, .05, .17, 0, -FH / 2 - .01, .06, lin('#8d8a82'), .6, .006); return k.build(); })();
const kasten = () => memo.k ||= (() => { const k = new Kit(), c = lin('#77756d'); k.box(FB + .12, .20, .16, 0, FH / 2 + .11, .08, c, .5, .008); for (const s of [-1, 1]) k.box(.05, FH, .055, s * (FB / 2 + .035), 0, .028, c, .5, .003); return k.build(); })();
