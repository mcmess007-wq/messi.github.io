// Smiler: Augen und Zähne im Dunkeln. Licht macht sie wütend, Hinschauen hält sie fest, Rennen lockt sie an.
// Fair bleiben: Keiner packt zu, der nicht im Bild war oder sich vorher gemeldet hat (warn).
import * as THREE from '../lib/three.module.min.js';
import { HEAD } from './materials.js';
import { txt } from './text.js';
const VS = `
precision highp float; in vec3 position; in vec2 uv; uniform mat4 modelMatrix,viewMatrix,projectionMatrix; out vec3 vP; out vec2 vU; 
void main(){ vU=uv; vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
const FS = `${HEAD.replace('in vec3 vP,vN;', 'in vec3 vP; in vec2 vU;')}
uniform float uK,uOpen,uAng,uSeed,uBody,uTw;
float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash12(i),hash12(i+vec2(1,0)),f.x),mix(hash12(i+vec2(0,1)),hash12(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 p){ return ns(p)*.5+ns(p*2.1+7.)*.3+ns(p*4.3+3.)*.2; }
void main(){
  vec2 q=vec2((vU.x-.5)*2.4,vU.y*2.7); float t=uTime; // Meter
  // Körper: schwarzer Rauch, frisst Licht
  float n0=fb(vec2(q.x*2.1+uSeed,q.y*1.6-t*.45)), n1=fb(vec2(q.x*5.+uSeed*2.,q.y*3.2-t*1.1)); float cx=.12*sin(q.y*1.7+t*.6+uSeed)*smoothstep(1.7,.6,q.y); float w=mix(.62,.40,smoothstep(0.,1.2,q.y)); w=mix(w,.30,smoothstep(1.35,1.65,q.y)); w*=1.-.92*smoothstep(1.75,2.25,q.y); w+=(n0-.5)*.42+(n1-.5)*.20;
  float body=smoothstep(w+.16,w-.22,abs(q.x-cx))*smoothstep(2.35,1.95,q.y+.4*(n1-.4))*smoothstep(-.05,.55,q.y+(n1-.5)*.5); body*=.55+.75*n1; float a=clamp(body*1.35,0.,1.)*uBody;
  // Gesicht
  vec2 f=(q-vec2(0.,1.72))/.40; float js=uTw*(hash12(vec2(floor(t*24.),uSeed))-.5), ro=js*.5+.06*sin(t*.8+uSeed); f.x+=js*.35; f=mat2(cos(ro),-sin(ro),sin(ro),cos(ro))*f; f.y+=.03*sin(t*1.1+uSeed);
  vec3 col=vec3(0.); float face=0.;
  for(int s=-1;s<=1;s+=2){ float z=float(s); vec2 e=f-vec2(z*.40+.02*sin(uSeed*3.),.42+.035*z*cos(uSeed)); e.x*=z; e=mat2(.96,.28,-.28,.96)*e; float sz=.108+.020*z*sin(uSeed*1.7); vec2 k=e/vec2(sz*1.12,sz*mix(1.,.55,uAng)); float r=length(k)*(1.+.035*sin(atan(k.y,k.x)*3.+uSeed)); float d=smoothstep(1.,.80,r), pr=length(e+vec2(.012*sin(t*.9),.01))/sz, pu=smoothstep(.24,.14,pr);
    vec3 ec=mix(vec3(1.,.96,.84),vec3(.70,.66,.56),smoothstep(.35,1.,r)); col+=ec*d*(1.-pu)*(.80+.2*sin(atan(k.y,k.x)*17.+uSeed)*smoothstep(.3,.9,r)); col+=vec3(.50,.55,.60)*.085*exp(-max(r-1.,0.)*1.7); face=max(face,d); }
  float x=f.x, ax=abs(x), ex=1.02+.08*uAng; float u=clamp(1.-pow(ax/ex,2.6),0.,1.); float mid=-.44+.60*x*x-.05*x*sin(uSeed); float op=(.150+.24*uOpen+.05*uAng)*pow(u,.50); float yy=f.y-mid; 
  if(ax<ex&&abs(yy)<op+.12){
    float side=yy>0.?1.:-1.; float xs=x*(1.+.20*ax)+(yy>0.?0.:.05)+uSeed*.013; xs+=.018*sin(xs*13.+uSeed)+.012*sin(xs*29.+side); float n=yy>0.?8.6:9.4; float ti=floor(xs*n), tf=fract(xs*n)-.5; float h=hash12(vec2(ti,side*3.+floor(uSeed))),h2=hash12(vec2(ti+9.,side*7.+floor(uSeed))); float ex1=1.2+2.6*h2; float pt=1.-pow(abs(tf+(h-.5)*.3)*2.,ex1);
    float gap=(.006+.20*uOpen)*u, ay=abs(yy); float tip=gap+max(1.-pt,0.)*(.05+.10*h)*u*(1.+.9*uOpen)+(h2-.5)*.035*u-.018*u*step(.72,h); float wd=.47-.05*h2; float tooth=smoothstep(tip-.006,tip+.010,ay)*smoothstep(op*(.96+.08*h),op*(.86+.08*h),ay)*smoothstep(wd,wd-.05,abs(tf)); if(h>.94) tooth*=.12;
    float v=(ay-tip)/max(op-tip,.01); vec3 tc=mix(vec3(.96,.90,.74),vec3(.52,.36,.18),smoothstep(.35,1.,v)); tc*=(.62+.45*h)*(1.-.55*pow(abs(tf)*2.05,3.))*(.86+.14*sin(yy*160.+h*9.)); tc=mix(tc,vec3(.30,.10,.06),smoothstep(.82,1.02,v)*.8);
    vec3 gum=vec3(.085,.012,.010)*(1.+.8*sin(xs*n*6.283))*smoothstep(op+.03,op-.03,ay)*smoothstep(op*.55,op,ay); col=mix(col+gum,tc,tooth); face=max(face,smoothstep(op+.05,op-.01,ay)*step(ax,ex)); }
  float glow=exp(-max(length(vec2(f.x*.85,(f.y+.05)*1.1))-.55,0.)*3.2); col+=vec3(.50,.56,.60)*.016*glow;
  a=max(a,face*uBody*.96); float I=uK*(.86+.14*sin(t*17.+uSeed)*sin(t*7.1)); float d=length(vP-uCam); col*=I*mix(1.,.55,smoothstep(8.,26.,d));
  if(a+dot(col,vec3(1.))<.004) discard; outC=vec4(col,a*clamp(uK*4.,0.,1.));
}`;
let G0 = null;
const geo = () => { if (G0) return G0; const g = new THREE.PlaneGeometry(2.4, 2.7, 20, 14); g.translate(0, 1.35, 0); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i) - 1.72; p.setZ(i, -.42 * x * x - .14 * y * y); } g.computeBoundingSphere(); return G0 = g; };
export function smileMesh(mats) { const m = mats.raw(VS, FS, { uK: { value: 1.6 }, uOpen: { value: .1 }, uAng: { value: 0 }, uSeed: { value: Math.random() * 20 }, uBody: { value: 1 }, uTw: { value: .2 } }, {}, { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }); return { geo: geo(), mat: m }; }

export class Smilers {
  constructor(g, o = {}) { this.g = g; this.L = []; this.max = 1; this.cd = 8; this.on = true; this.near = 0; this.o = o; this.darkT = 0; this.side = [0, 0, 0]; this.tipN = 0; }
  spawn(x, z, o = {}) { const g = this.g, M = smileMesh(g.gfx.mats); g.ents.own.push(M.mat); const e = g.ents.add(M.geo, M.mat, x, 0, z, 0, { far: 50, order: 9 }); const S = { x: g.world.wrap(x), z: g.world.wrap(z), e, u: M.mat.uniforms, st: 'lurk', ang: 0, k: 0, tk: 1, gaze: 0, t: 0, un: 0, sp: 0, ...o }; S.snd = g.audio.at('teeth', x, 1.6, z, { vol: 0, loop: true, ref: 1.8, send: .7 }); this.L.push(S); return S; }
  kill(S, burn) { const g = this.g; S.st = 'gone'; S.tk = 0; S.snd?.stop(.4); if (burn) g.audio.at(Math.random() < .5 ? 'whisper0' : 'whisper2', S.x, 1.6, S.z, { vol: .8, ref: 2.5 }); }
  clear() { for (const S of this.L) { S.snd?.stop(.1); this.g.ents.drop(S.e); } this.L = []; this.near = 0; this.side = [0, 0, 0]; this.tipN = 0; this.mute = false; }
  light(x, z) { let l = this.g.hunter.lightAt.call({ g: this.g }, x, z); for (const f of this.g.level.safe || []) { const d = this.g.world.dist(x, z, f.x, f.z); if (d < f.r) l += f.k * (1 - d / f.r); } return l + (this.g.level.lit?.(x, z) || 0); }
  // Im Bild? a = Winkel zur Blickrichtung, links ist positiv. Der Blick über die Schulter zählt mit
  seen(S) { const g = this.g, w = g.world, p = g.player, c = g.gfx.camera, dx = w.d(p.x, S.x), dz = w.d(p.z, S.z); let a = Math.atan2(-dx, -dz) - p.look; S.a = a -= 6.2832 * Math.round(a / 6.2832); return S.k > .3 && Math.abs(a) < Math.atan(Math.tan(c.fov * .008727) * c.aspect) * .94 && g.field.clear2D(p.x, p.z, dx, dz, .02); }
  // Einer steht dicht dran, aber nicht im Bild: Er bleibt kurz stehen, kichert oder flüstert, am passenden Bildrand rauscht das Band (side)
  warn(S, sec) {
    const g = this.g, A = g.audio, back = Math.abs(S.a) > 2; S.wt = sec; S.fz = .5; S.wn = (S.wn || 0) + 1; S.warnT = g.t;
    if (back && S.st === 'lurk' && !g.call && !g.playing && !g.ui.cue && g.t - (this.wispT ?? -9) > 7) { this.wispT = g.t; g.say(Math.random() < .5 ? 's0' : 's1', { at: [S.x, 1.65, S.z], vol: 1.5, ref: 2.4, occ: false, send: .35 }); } else A.at(Math.random() < .6 ? 'giggle' : A.pick('laugh', 3), S.x, 1.65, S.z, { vol: 1.2, ref: 2.6, occ: false, send: .5 });
    if (this.tipN < 2 && !this.mute && g.diff.monster) { this.tipN++; g.hint(back ? txt('Hinter dir! Umdrehen und hinschauen.') : S.a > 0 ? txt('Links von dir! Hinschauen.') : txt('Rechts von dir! Hinschauen.'), 2.6); }
  }
  gazed(S) { const g = this.g, w = g.world, p = g.player, dx = w.d(p.x, S.x), dz = w.d(p.z, S.z), d = Math.hypot(dx, dz) || 1; if (p.hidden) return false; const dot = (-Math.sin(p.look) * dx - Math.cos(p.look) * dz) / d; return dot > (d < 5 ? .80 : .90) && g.field.clear2D(p.x, p.z, dx, dz, .02); }
  // dunkler Platz mit freier Sicht. yaw = Hauptrichtung statt der Blickrichtung, ok(x, z) = zusätzliche Bedingung
  spot(a = 9, b = 15, arc = 1.1, back = false, yaw = null, ok = null) { const g = this.g, w = g.world, p = g.player; for (let t = 0; t < 70; t++) { const q = (yaw ?? p.yaw) + (back ? Math.PI : 0) + (Math.random() - .5) * 2 * arc, d = a + Math.random() * (b - a), x = p.x - Math.sin(q) * d, z = p.z - Math.cos(q) * d; if (g.field.sdfAt(x, z) < .5 || (ok && !ok(x, z))) continue; if (this.light(w.wrap(x), w.wrap(z)) > .13) continue; if (!g.field.clear2D(p.x, p.z, x - p.x, z - p.z, .12)) continue; if (this.L.some((S) => w.dist(S.x, S.z, x, z) < 4)) continue; return { x: w.wrap(x), z: w.wrap(z) }; } return null; }
  noise(x, z, rad, kind) { if (kind !== 'bottle') return; const w = this.g.world; let b = null; for (const S of this.L) { const d = w.dist(S.x, S.z, x, z); if (S.st !== 'gone' && d < 22 && (!b || d < b.d)) b = { S, d }; } if (b) { this.g.sticker('post'); b.S.st = 'lure'; b.S.lx = x; b.S.lz = z; b.S.t = 0; b.S.ang = 0; this.g.audio.at('giggle', b.S.x, 1.6, b.S.z, { vol: .7 }); } }
  update(dt) {
    const g = this.g, w = g.world, p = g.player, A = g.audio, D = g.diff, play = g.state === 'play'; const pl = this.light(p.x, p.z), dark = pl < .30; this.darkT = dark ? this.darkT + dt : 0; let nr = 0; const sd = [0, 0, 0], hard = D.see > 1; this.cd -= dt * (dark ? 1 : this.o.hell || .25);
    const leer = this.leer = play && this.on && !g.call && !this.L.length ? (this.leer || 0) + dt : this.L.length ? 0 : this.leer || 0, faellig = this.o.pause && leer > this.o.pause; if (faellig) this.cd = Math.min(this.cd, .5); // zu lange Ruhe: der nächste kommt, auch wenn man im Licht steht
    if (this.on && play && !g.call && this.cd < 0 && (this.darkT > 2.5 || faellig) && this.L.filter((S) => S.st !== 'gone').length < this.max) { const back = this.n > 1 && Math.random() < .3, q = this.spot(9, 15, back ? .9 : .75, back); if (q) { this.n = (this.n || 0) + 1; const S = this.spawn(q.x, q.z); this.cd = (this.o.cd || 15) + Math.random() * (this.o.streu || 9); if (back) A.at(Math.random() < .5 ? 'giggle' : A.pick('laugh', 3), q.x, 1.7, q.z, { vol: .9, ref: 3, send: 1 }); else A.at('whisper1', q.x, 1.7, q.z, { vol: .7, ref: 3 }); if (this.n === 1) g.tipOnce('smile', txt('Zähne im Dunkeln. Licht aus, anschauen, langsam rückwärts.'), 6); } else this.cd = 1.5; }
    for (const S of [...this.L]) {
      S.t += dt; const dx = w.d(S.x, p.x), dz = w.d(S.z, p.z), d = Math.hypot(dx, dz) || .01; if (S.st === 'gone') { S.k = Math.max(0, S.k - dt * 3.2); this.show(S, dt, dx, dz, d); if (S.k <= 0) { g.ents.drop(S.e); this.L.splice(this.L.indexOf(S), 1); } continue; }
      const los = g.field.clear2D(S.x, S.z, dx, dz, .05), gz = play && this.gazed(S), fl = p.flash && p.bat > 0, here = this.light(S.x, S.z); S.k += (S.tk - S.k) * Math.min(1, dt * 2.2); nr = Math.max(nr, 1 - d / 13);
      let fc = 0; if (fl && los && d < 17) { const dot = (Math.sin(p.yaw) * dx + Math.cos(p.yaw) * dz) / d; fc = dot > .86 ? 1 : d < 9 ? .3 : 0; }
      if (here > .36 && S.t > .4 && S.st !== 'dive') { this.kill(S, true); continue; } if (d > 30) { this.kill(S); continue; }
      if (S.st === 'lure') { const lx = w.d(S.x, S.lx), lz = w.d(S.z, S.lz), l = Math.hypot(lx, lz); if (l > .6) { S.x = w.wrap(S.x + lx / l * Math.min(l, 5 * dt)); S.z = w.wrap(S.z + lz / l * Math.min(l, 5 * dt)); } if (S.t > 8) this.kill(S, true); this.show(S, dt, dx, dz, d); continue; }
      // Nicht im Bild und dicht dran: erst warnen. Gesehen heißt: mindestens .3 s im Bild, das hält gut zwei Sekunden an
      const sn = this.seen(S); S.vis = sn ? Math.min(1, (S.vis || 0) + dt) : Math.max(0, (S.vis || 0) - dt * .35); if (S.vis > .3 || (S.wt === 0 && d > 5.5)) S.wt = null; else if (play && !p.hidden && los && S.wt == null && S.k > .3 && d < 3.7) this.warn(S, hard ? 1.1 : 1.5); if (S.wt > 0) { S.wt = Math.max(0, S.wt - dt); S.fz -= dt; } const fair = S.vis > .3 || S.wt === 0;
      if (play && !p.hidden && los && !sn && S.wt != null) { const k = S.k * Math.max(.35, Math.min(1, 1.45 - d / 6)); sd[0] = Math.max(sd[0], k * Math.sin(S.a)); sd[1] = Math.max(sd[1], -k * Math.sin(S.a)); sd[2] = Math.max(sd[2], -k * Math.cos(S.a)); }
      // Wut: Licht und Rennen; Hinschauen ohne Licht beruhigt
      if (play && !p.hidden) { S.ang += dt * (fc * (fc > .5 ? .62 : .5) * D.wind ** -.5 + (los && p.run && p.speed > 3 && d < 15 ? .75 : 0)); if (!fl && gz && !(p.run && p.speed > 3)) S.ang -= dt * .55; else if (!fc) S.ang -= dt * .05; S.ang = Math.max(0, Math.min(1, S.ang)); }
      if (S.st === 'lurk') {
        if (gz && !fl) { S.gaze += dt; if (S.gaze > (this.o.hold || 4.2)) { this.kill(S, true); g.sanity(3); this.calmed = (this.calmed || 0) + 1; if (this.calmed > 2) g.sticker('zaehne'); continue; } } else S.gaze = Math.max(0, S.gaze - dt * .5);
        S.un = gz ? 0 : S.un + dt; if (S.un > .55 && play && !p.hidden && los && !(S.wt > 0 && S.fz > 0) && d > 1.15) { const v = (this.o.creep || 1.25) * D.see * Math.min(1, S.un), n = { x: w.wrap(S.x + dx / d * v * dt), z: w.wrap(S.z + dz / d * v * dt) }; if (g.field.sdfAt(n.x, n.z) > .3 && this.light(n.x, n.z) < .34) { S.x = n.x; S.z = n.z; } } if (S.ang >= 1 && play) { S.st = 'lunge'; S.t = 0; S.hold = 0; S.wu = 0; if (!fair) { S.wu = hard ? .6 : 1; this.warn(S, S.wu + .3); } A.at(A.pick('laugh', 3), S.x, 1.7, S.z, { vol: 1.3, ref: 4 }); A.play('sting1', { vol: .5 }); p.shake = Math.max(p.shake, .5); }
        if (!los && S.t > 9) { S.hid = (S.hid || 0) + dt; if (S.hid > 5) this.kill(S); } else S.hid = 0;
      } else if (S.st === 'lunge') {
        S.ang = 1; const v = 6.4 * (D.see > 1 ? 1.12 : 1); if (gz && !fl && p.speed < 2.6) { S.hold += dt; if (S.hold > .5 && d > 1.7) { S.st = 'lurk'; S.ang = .35; S.gaze = 1; A.at('whisper0', S.x, 1.6, S.z, { vol: .9 }); } } else S.hold = 0;
        if (S.wu > 0) S.wu -= dt; else if (fair || d > 1.3) { const n = { x: S.x + dx / d * v * dt, z: S.z + dz / d * v * dt }; w.collide(n, .22, 0, 2); S.x = n.x; S.z = n.z; } if (!los) { S.hid = (S.hid || 0) + dt; if (S.hid > 1.6) this.kill(S); }
      }
      if (play && !p.hidden && d < (gz ? .95 : 1.25) && los && fair && !g.god) { if (D.monster) { this.face = S; g.kill('smiler'); return; } this.kill(S, true); g.sanity(-8); g.glitch = .4; A.play('sting1', { vol: .4 }); continue; }
      this.show(S, dt, dx, dz, d);
    }
    this.near += (Math.max(0, nr) - this.near) * Math.min(1, dt * 3); this.side = sd;
  }
  show(S, dt, dx, dz, d) { const U = S.u; S.e.x = S.x; S.e.z = S.z; S.e.mesh.rotation.y = Math.atan2(dx, dz); const lit = this.g.player.flash ? 1 : 0; U.uK.value = 1.55 * S.k * (S.st === 'gone' ? S.k : 1); U.uBody.value = S.k; U.uAng.value += (S.ang - U.uAng.value) * Math.min(1, dt * 6); const op = S.st === 'lunge' ? .9 : .06 + S.ang * .35; U.uOpen.value += (op - U.uOpen.value) * Math.min(1, dt * 7); U.uTw.value = .12 + S.ang * .9; S.snd?.set({ x: S.x, z: S.z, vol: S.k * (.10 + S.ang * .9) * Math.min(1, 9 / (d + 2)) }); }
  // Tod: das Gesicht füllt das Bild
  *death() {
    const g = this.g, A = g.audio, p = g.player, w = g.world; const S = this.face || this.spawn(p.x, p.z); for (const q of this.L) if (q !== S) this.kill(q); S.snd?.stop(.05); p.flash = false; for (const l of w.lights) if (w.dist(l.x, l.z, p.x, p.z) < 14) l.off = 4; const dx = w.d(p.x, S.x), dz = w.d(p.z, S.z), l = Math.hypot(dx, dz) || 1, ty = Math.atan2(-dx / l, -dz / l), y0 = p.yaw; let dy = ty - y0; dy -= 6.2832 * Math.round(dy / 6.2832); let t = 0, D = Math.max(1.2, Math.min(3, l)); S.u.uAng.value = 1; S.k = 1; A.play('smile_hit', { vol: 1.1 }); A.play(A.pick('laugh', 3), { vol: 1 }); g.glitch = .3; p.shake = 1.2;
    g.camOv = (c, dt) => { t += dt; const e = Math.min(1, t / .18), k = e * e * (3 - 2 * e); p.yaw = y0 + dy * k; c.rotation.set(.04 + (Math.random() - .5) * .03, y0 + dy * k + (Math.random() - .5) * .03, Math.sin(t * 31) * .06, 'YXZ'); D += ((t < .75 ? .95 : .30) - D) * Math.min(1, dt * (t < .75 ? 9 : 7)); S.x = w.wrap(p.x - Math.sin(p.yaw) * D); S.z = w.wrap(p.z - Math.cos(p.yaw) * D); S.e.x = S.x; S.e.z = S.z; S.e.mesh.position.y = c.position.y - 1.66; S.e.mesh.rotation.y = p.yaw; S.u.uK.value = 2.1; S.u.uBody.value = 1; S.u.uOpen.value = t < .6 ? .25 : Math.min(1.6, .25 + (t - .6) * 5); S.u.uTw.value = 1.2; S.u.uAng.value = 1; };
    yield .7; A.play('kill', { vol: 1 }); A.play(A.pick('scream', 3), { vol: .5, rate: 1.4 }); p.shake = 2.4; yield .42; A.play(A.pick('crack', 6), { vol: 1.2 }); g.glitch = 1; yield .12; this.clear(); this.face = null;
  }
}
