// Ebene 188: der Innenhof. Du glaubst, du bist draußen, aber der Himmel ist eine Decke. In den Fenstern stehen Leute, und jedes Mal, wenn du wegschaust, stehen sie ein Stockwerk tiefer.
import { levelKurz } from './reihe.js';
import * as THREE from '../lib/three.module.min.js';
import { rng } from './world.js';
import { THEMES } from './themes.js';
import { Kit, lin } from './kit.js';
import { G1 } from './level1.js';
import { G4 } from './kit4.js';
import { Level0 } from './level0.js';
import { Director } from './director.js';
import { puppetGeo } from './puppets.js';
import { Fenster } from './fenster.js';
import { Rutsche, linie } from './rutsche.js';
import { genHof, HOF } from './genhof.js';
import { txt } from './text.js';
const V = THREE.Vector3, clamp = (a, b, c) => Math.max(b, Math.min(c, a)), sm = (t) => t * t * (3 - 2 * t), once = {};

export class LevelHof extends Level0 {
  constructor(g, seed) { super(g, seed); this.id = 188; this.name = levelKurz(188); this.theme = THEMES.hof; this.step = 'stepB'; this.stepV = .7; this.stepSend = .7; this.space = 'garage'; this.amb = [['wind', .20, .8], ['room', .22, .7]]; this.humV = 0; this.events = {}; this.next = 2; this.sky = 1; this.skyT = 1; }
  build() {
    const g = this.g, w = this.w = genHof(this.seed), r = this.r = rng(this.seed ^ 0x3d51a7c3); g.gfx.setWorld(w, this.theme); const e = g.ents; e.reset(); g.audio.world = w; this.used = new Set(); this.safe = []; this.ph = []; w.panels.visible = false;
    this.fe = new Fenster(g, w.feat.spalten, r); this.laeden(e, w); this.tunnel(e, w); this.garten(e, w, r); this.leute(e, w, r); this.spiegel(e, w);
    g.dir = this.dir = new Director(g, this); this.dir.cd = 1e9; g.field.buildSdf(w.allRects()); this.licht(1); const D = g.field.lightData; D.fill(0); for (const l of w.lights) { l.I = l.base; D[l.idx * 4] = l.I; D[l.idx * 4 + 2] = D[l.idx * 4 + 3] = .5; } g.field.converge(14);
  }
  licht(k) { const U = this.g.gfx.U; this.sky = k; U.uHof.value.x = k; const f = this.g.field.direct.u; f.uAmb.value = this.theme.amb * (.04 + .96 * k); for (const l of this.w.lights) l.on = k; }
  // ---------- Rollläden ----------
  laeden(e, w) {
    const T = this; for (const s of w.feat.spalten) { if (s.b) continue; s.zu = s.ziel = s.art ? 1 : 0; this.fe.rollo(s, s.zu); s.act = e.act({ x: s.x + s.nx * .06, y: 1.35, z: s.z + s.nz * .06, r: .85, reach: 2.7, get label() { return s === T.R && s.gef ? txt('Einsteigen') : s.ziel > .5 ? txt('Rollladen hoch') : txt('Rollladen runter'); }, on: () => T.stage > 0 && s.zu === s.ziel && !T.weg, use: () => { if (s === T.R && s.gef) T.einsteigen(); else T.rollo(s.n, s.ziel < .5); } }); }
    this.R = w.feat.ziel; this.wasser = null;
  }
  rollo(n, zu, still) {
    const s = this.w.feat.spalten[n], g = this.g, A = g.audio; if (!s || s.b || (s === this.R && s.gef)) return; if (!zu && !still && !g.mp.fern && this.zuFrueh(s)) this.verlegen(); g.mp.sende('rollo', [n, zu ? 1 : 0]); s.ziel = zu ? 1 : 0; if (still) { s.zu = s.ziel; this.fe.rollo(s, s.zu); if (!zu && s.art) s.gesehen = true; if (!zu && s === this.R) this.gefunden(true); return; }
    A.at('gate', s.x, 1.6, s.z, { vol: .85, ref: 3, rate: zu ? 1.7 : 1.45 })?.stop(zu ? .55 : .9); g.noise(s.x, s.z, 8, 'rollo'); if (zu) for (const F of this.fig) if (F.s === s && F.st === 'steht' && F.f === 0) this.hoch(F, true);
  }
  // Glückstreffer gibt es nicht: Wer noch kaum einen Laden offen hatte, findet hier nur ein leeres Zimmer, und der Weg hinaus liegt hinter einem anderen
  zuFrueh(s) { const D = this.g.diff, n = this.w.feat.laden.filter((o) => o.gesehen).length; return s === this.R && !s.gef && this.stage > 0 && n < (D.perma ? 8 : D.monster ? 7 : 4); }
  verlegen() {
    const g = this.g, p = g.player, w = this.w, L = w.feat.laden.filter((o) => o !== this.R && !o.gesehen && o.zu === 1 && o.ziel === 1 && w.dist(o.x, o.z, p.x, p.z) > 8 && this.fig.every((F) => F.s !== o)); if (!L.length) return; const s = L[Math.random() * L.length | 0]; g.mp.sende('ziel', s.n); this.neuZiel(s.n);
  }
  neuZiel(n) { const s = this.w.feat.spalten[n], a = this.R; if (!s || s.b || s === a || a.gef) return; a.art = s.art === 20 ? 3 : s.art; s.art = 20; this.fe.art(a, a.art); this.fe.art(s, 20); this.R = this.w.feat.ziel = s; this.dahinter(); }
  // Was hinter dem Laden liegt
  offen(s) {
    const g = this.g, A = g.audio, neu = !s.gesehen; s.gesehen = true; if (this.fig.some((F) => F.s === s && F.f === 0)) { s.gesehen = !neu; return; } if (!s.art) return; if (s === this.R) { this.gefunden(); return; } if (!neu) return; this.falsch = (this.falsch || 0) + 1;
    if (s.art === 13) { A.at('knock0', s.x, 1.5, s.z, { vol: 1.2, ref: 2.5 }); g.run((function* () { yield .5; for (let i = 0; i < 6; i++) { A.at(A.pick('knock', 2), s.x, 1.5, s.z, { vol: 1.1 + i * .1, ref: 2.5, rate: .9 + Math.random() * .3 }); yield .13; } A.play('sting1', { vol: .55 }); g.player.shake = Math.max(g.player.shake, .5); g.sanity(-8); })()); }
    else if (s.art === 12) { A.at('musicbox', s.x, 1.4, s.z, { vol: .5, ref: 2.5, rate: .8 })?.stop(7); g.sanity(4); } else if (s.art === 16) A.at('static', s.x, 1.4, s.z, { vol: .35, ref: 2, loop: true })?.stop(9); else if (s.art === 11) { g.sanity(-3); A.at('amb0', s.x, 1.4, s.z, { vol: .8, ref: 2.5, loop: true })?.stop(9); }
    const J = { 10: txt('Zugemauert.'), 11: txt('Da kommst du her.'), 12: txt('Das ist dein Wohnzimmer.'), 13: txt('Da wollte jemand raus.'), 14: txt('Nur Wasser. Hier kommst du nicht rein.'), 15: txt('Das ist nur ein Poster.'), 16: txt('Niemand da. Hoffentlich.') }; g.hint(J[s.art] || '', 3);
  }
  gefunden(still) {
    const s = this.R, g = this.g, A = g.audio; if (s.gef) return; s.gef = true; this.rauschen(); s.ziel = s.zu = 0; this.fe.rollo(s, 0); if (this.stage < 2) { this.stage = 2; this.obj(); } if (still) return; g.mp.sende('fenster', 0); A.play('sting0', { vol: .5 }); g.glitch = Math.max(g.glitch, .4); g.checkpoint(); const T = this; g.run((function* () { yield 2.2; if (T.weg) return; g.hint(g.objective, 5); })());
  }
  // ---------- Tunnel aus der Garage ----------
  tunnel(e, w) {
    const H = HOF, C = w.C, L = H.zt - H.z1, B = H.tx1 - H.tx0, mx = (H.tx0 + H.tx1) / 2, mz = H.z1 + L / 2, be = e.mat({ tri: 'concrete', triS: 2.4, tint: [.42, .43, .40], rough: .8, spec: .4 }), pl = (a, b, x, y, z, rx, ry) => { const q = new THREE.PlaneGeometry(a, b); q.rotateX(rx || 0); q.rotateY(ry || 0); e.add(q, be, x, y, z, 0, { far: 60 }); };
    pl(B, L, mx, 2.98, mz + .13, Math.PI / 2); pl(L, 3, H.tx0 + .125, 1.5, mz, 0, Math.PI / 2); pl(L, 3, H.tx1 - .125, 1.5, mz, 0, -Math.PI / 2); pl(B, 3, mx, 1.5, H.zt - .13, 0, Math.PI);
    const wd = 4 * C - .12, G = this.G = { x: mx, z: H.z1, y: 2.3, tgt: 2.3, sp: 0, e: e.add(G1.gate(wd), e.M.v, mx, 2.3, H.z1 + .1, Math.PI, { far: 60 }) }; for (const u of [-1, 1]) e.add(G1.gateRail(), e.M.v, mx + u * 2 * C, 0, H.z1, 0, { far: 60 }); G.b = w.addSolid({ x: mx, z: H.z1 + .1, hx: 2 * C, hz: .08, h: 3, y0: 0 }); G.b.on = false; const k = new Kit(); k.box(4 * C + .5, .74, .34, 0, 2.70, .0, lin('#5c6163'), .5, .01); e.add(k.build(), e.M.v, mx, 0, H.z1 + .1, 0, { far: 60 });
    this.sign(txt('EINFAHRT'), mx, 3.35, H.z1 - .13, Math.PI); { const l = this.tl = e.light(mx, 2.6, H.z1 + 3.4, 5.5, [.75, .9, 1]); l.k = .5; }
  }
  sign(t, x, y, z, ry) { const e = this.g.ents, tx = e.canvas(512, 128, (c) => { c.fillStyle = '#1b2c3c'; c.fillRect(0, 0, 512, 128); c.strokeStyle = '#dfe3df'; c.lineWidth = 5; c.strokeRect(9, 9, 494, 110); c.fillStyle = '#e9ebe6'; c.font = '700 72px "Arial Narrow",Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, 256, 68, 460); }); return e.add(new THREE.PlaneGeometry(1.5, .375), e.mat({ map: tx, rough: .5, spec: .5, aoK: 0 }), x, y, z, ry, { far: 60 }); }
  // ---------- Garten ----------
  garten(e, w, r) {
    const g = this.g, H = HOF, X = (o) => H.cx + o, Z = (o) => H.cz + o; // Säule mit Telefon in der Mitte
    { const k = new Kit(), c = lin('#3b4144'); k.box(.34, 1.95, .16, 0, .975, 0, c, .45, .015); k.box(.42, .05, .30, 0, 1.96, .03, lin('#23282a'), .5, .01); k.box(.5, .04, .34, 0, .02, 0, lin('#55585a'), .8, .006); k.box(.26, .10, .012, 0, 1.80, .082, lin('#c2a21d'), .4, .003); e.add(k.build(), e.M.v, X(0), 0, Z(0), 0, { far: 60 }); w.addSolid({ x: X(0), z: Z(0), hx: .2, hz: .13, h: 2 }); g.field.addContact(X(0), Z(0), .17, .1, 0, .8, .3); this.ph.push(e.phone({ x: X(0), z: Z(.082), nx: 0, nz: 1, ry: 0 }, 'wall', 0)); }
    const bank = () => once.b ||= (() => { const k = new Kit(), h = (x, y, z) => { const v = .7 + .3 * Math.sin(x * 23 + Math.sin(z * 40) * 1.4 + y * 9); return [.20 * v, .115 * v, .06 * v, .6]; }; for (const z of [-.14, 0, .14]) k.box(1.7, .04, .12, 0, .45, z, h, .6, .008); for (const y of [.66, .82]) k.box(1.7, .11, .03, 0, y, -.24, h, .6, .008); for (const x of [-.68, .68]) { k.box(.05, .45, .40, x, .22, 0, lin('#2c3133'), .5, .006); k.box(.05, .46, .05, x, .66, -.22, lin('#2c3133'), .5, .006); } return k.build(); })();
    const setz = (x, z, ry) => { e.add(bank(), e.M.v, x, 0, z, ry, { far: 60 }); const q = Math.abs(Math.sin(ry)) > .5; w.addSolid({ x, z, hx: q ? .25 : .85, hz: q ? .85 : .25, h: .9 }); g.field.addContact(x, z, q ? .22 : .8, q ? .8 : .22, 0, .7, .3); }; setz(X(4.2), Z(1.75), Math.PI); setz(X(-1.75), Z(-5.2), Math.PI / 2); setz(X(10.9), Z(-6.4), -Math.PI / 2);
    // Klimagerät und Rohre hinten rechts, wie auf dem Bild
    { const k = new Kit(), c = lin('#8b8f8c'); k.box(1.2, .95, .55, 0, .52, 0, c, .45, .02); for (let i = 0; i < 9; i++) k.box(.02, .7, .01, -.5 + i * .07, .52, .28, lin('#4d5150'), .5, .001); k.cyl(.27, .27, .02, .28, .52, .285, lin('#2b2f30'), .5, 26, Math.PI / 2); k.box(1.1, .05, .5, 0, .025, 0, lin('#3a3d3c'), .6, .004); k.tube([[-.5, .8, -.2], [-.75, .8, -.25], [-.8, 1.4, -.3], [-.8, 6, -.32], [-.8, 17.6, -.32]], .055, lin('#77756d'), .5, 40, 9); k.tube([[-.4, .7, -.2], [-.9, .7, -.25], [-.97, 1.4, -.3], [-.97, 6, -.32], [-.97, 17.6, -.32]], .035, lin('#8a5b3a'), .4, 40, 8); const x = H.x1 - .5, z = Z(-8.8); e.add(k.build(), e.M.v, x, 0, z, -Math.PI / 2, { far: 60 }); w.addSolid({ x, z, hx: .3, hz: .62, h: 1 }); this.klima = { x, z }; }
    for (const [x, z] of [[X(-3.0), Z(3.0)], [X(3.0), Z(-3.0)]]) { const k = once.p ||= (() => { const k = new Kit(); k.cyl(.36, .28, .46, 0, .23, 0, lin('#6f6a60'), .85, 22); k.cyl(.33, .33, .02, 0, .455, 0, lin('#20140c'), .95, 20); for (let i = 0; i < 26; i++) { const a = i * 2.4, l = .3 + (i % 5) * .09, q = .03 + (i % 7) * .035; k.tube([[Math.cos(a) * q, .45, Math.sin(a) * q], [Math.cos(a) * (q + l * .35), .45 + l * .9, Math.sin(a) * (q + l * .35)], [Math.cos(a) * (q + l * .95), .42 + l * .75, Math.sin(a) * (q + l * .95)]], .012, i % 3 ? lin('#4b4a22') : lin('#5c4a26'), .8, 7, 4); } return k.build(); })(); e.add(k, e.M.v, x, 0, z, r() * 6, { far: 60 }); w.addSolid({ x, z, hx: .3, hz: .3, h: 1 }); g.field.addContact(x, z, .28, .28, 0, .7, .3); }
    this.rasen(e, r); e.note({ x: X(-.0), z: Z(-.085), nx: 0, nz: -1, ry: Math.PI }, 1.45, 'i1'); e.pickup('water', X(4.6), .47, Z(1.7)); e.pickup('battery', X(-1.7), .47, Z(-5.6)); e.pickup('battery', X(10.8), .47, Z(-6.0)); e.pickup('beer', X(-9.8), 0, Z(-14.6)); e.pickup('beer', X(9.6), 0, Z(14.4)); e.pickup('water', X(-10.6), 0, Z(4.4));
  }
  // Kunstrasen: kurze Halme, nah dichter
  rasen(e, r) {
    const g = this.g, H = HOF, n = g.gfx.q.lowq ? 9000 : 26000, P = [], U = []; for (let i = 0; i < n; i++) { const x = (r() * 2 - 1) * 10.1, z = (r() * 2 - 1) * 14.9; if (Math.abs(x) < 1.2 || Math.abs(z) < 1.2 || Math.hypot(x, z) < 3.62 || (x < -4 && z > 6.4)) { i -= .6; continue; } const a = r() * 6.283, h = .035 + r() * .055, b = .006 + r() * .005, c = Math.cos(a) * b, s = Math.sin(a) * b, l = (r() - .5) * .05, m = (r() - .5) * .05, t = r(); P.push(x - c, 0, z - s, x + c, 0, z + s, x + l, h, z + m); U.push(t, 0, t, 0, t, 1); }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); const m = g.gfx.mats.raw(`precision highp float; in vec3 position; in vec2 uv; uniform mat4 viewMatrix,projectionMatrix; uniform vec3 uCam; uniform float uS; uniform vec4 uHof,uFl; uniform vec3 uFlPos,uFlDir; out vec2 vU; out float vF,vT; void main(){ vec3 o=vec3(25.2,0.,24.); o.xz+=uS*floor((uCam.xz-o.xz)/uS+.5); vec3 w=position+o; float d=length(uCam.xz-w.xz); w.y*=1.-smoothstep(9.,14.,d); vU=uv; vT=mix(.52,1.,smoothstep(-16.,13.,position.z)); vec3 f=w-uFlPos; float l=length(f); vF=uFl.x*smoothstep(.90,.985,dot(f/l,uFlDir))*2.4/(1.+l*l*.35); gl_Position=d>14.?vec4(9.,9.,9.,1.):projectionMatrix*viewMatrix*vec4(w,1.); }`, `precision highp float; in vec2 vU; in float vF,vT; out vec4 outC; uniform vec4 uHof; void main(){ vec3 c=mix(vec3(.040,.105,.030),vec3(.13,.21,.055),vU.x); c=mix(c,vec3(.22,.19,.08),step(.86,fract(vU.x*7.))); c*=.35+.85*vU.y; outC=vec4(c*(.012+.42*uHof.x*vT+vF*vec3(1.,.93,.8)),1.); }`, {}, {}, { side: THREE.DoubleSide }); g.ents.own.push(m); const M = new THREE.Mesh(q, m); M.frustumCulled = false; M.renderOrder = 7; g.ents.group.add(M);
  }
  // ---------- Die Leute in den Fenstern ----------
  leute(e, w, r) {
    const D = this.g.diff; this.fig = []; const n = 5, mat = this.fm = e.mat({ vcol: true, tint: [.16, .16, .17], rough: .9, spec: .25 }); for (let i = 0; i < n; i++) { const F = { i, st: 'weg', f: 4, s: null, t: 0, k: 0, x: 0, z: 0, e: e.add(puppetGeo('stand', true), mat, 0, 0, 0, 0, { far: 60 }) }; F.e.show = false; F.e.mesh.visible = false; this.fig.push(F); }
  }
  frei(s) { return !s.b && s !== this.R && s.art !== 10 && this.fig.every((F) => F.s !== s); }
  // In ein Fenster ganz oben stellen
  hoch(F, laden) {
    const g = this.g, w = this.w, p = g.player, A = g.audio; if (laden && F.s) { A.at(A.pick('knock', 2), F.s.x, 1.5, F.s.z, { vol: 1.3, ref: 3, rate: .8 }); this.geschafft = (this.geschafft || 0) + 1; if (this.geschafft === 1) g.hint(txt('Weg ist er. Oben fängt er wieder an.'), 3); if (this.geschafft === 3) g.sticker('hof'); }
    F.e.show = false; F.e.mesh.visible = false; F.sicht = false; F.st = 'steht'; F.f = this.aktiv ? 4 : 4 - F.i % 3; F.k = 0; F.blick = 0; F.kl = 0; const Q = w.feat.spalten.filter((s) => this.frei(s)); let b = null, bd = -1; for (const s of Q) { const d = Math.min(...this.fig.filter((o) => o !== F && o.s).map((o) => w.dist(s.x, s.z, o.s.x, o.s.z)), 14) + Math.random() * 6 - (this.blick(s.x, 15, s.z) ? 7 : 0) - w.dist(s.x, s.z, p.x, p.z) * .3; if (d > bd) { bd = d; b = s; } } F.s = b; F.t = this.takt * (.7 + Math.random() * .7) + (laden ? 1.5 : 0);
  }
  get takt() { const g = this.g; return (g.diff.perma ? 2.3 : 2.4) + Math.min(4, g.mercy || 0) * .5 + (g.mp.an ? .3 : 0); }
  // Sieht die Kamera diesen Punkt? Der ganze Hof ist frei, nur der Vorbau verdeckt etwas
  blick(x, y, z, m = 0) {
    const g = this.g, w = this.w, c = g.gfx.camera, P = c.position, dx = w.d(P.x, x), dy = y - P.y, dz = w.d(P.z, z), q = this._q = this._q || new V(), u = this._u = this._u || new THREE.Quaternion(); q.set(dx, dy, dz).applyQuaternion(u.copy(c.quaternion).invert()); if (q.z > -.2) return false; const tv = Math.tan(c.fov * Math.PI / 360); if (Math.abs(q.x) > -q.z * tv * c.aspect + m + .5 || Math.abs(q.y) > -q.z * tv + m + .6) return false; const l = Math.hypot(dx, dz) || 1, k = Math.max(0, l - .5); return g.field.clear2D(w.wrap(P.x), w.wrap(P.z), dx / l * k, dz / l * k, .03);
  }
  gestalten(dt) {
    const g = this.g, w = this.w, p = g.player, A = g.audio, D = g.diff, U = this.fe.u.uFig.value, an = this.aktiv && g.state === 'play', hart = D.perma; let nah = 0; this.fig.forEach((F, i) => {
      const u = U[i]; if (F.st === 'weg' || !F.s) { u.x = -1; u.y = 0; return; } const s = F.s, w0 = F.st === 'steht';
      if (w0) {
        F.k = Math.min(1, F.k + dt * 2.2); const y = HOF.y0 + F.f * HOF.stock, sicht = this.blick(s.x, y, s.z); u.set(s.F[F.f], F.k, F.f === 0 ? 1 : 0, 0); if (!an) return; if (F.f === 0) nah = Math.max(nah, .55);
        if (F.f > 0) { if (sicht) { F.t = Math.max(F.t, .5); return; } F.t -= dt; if (F.t > 0) return; if (F.f === 1 && !D.monster) { this.hoch(F); return; } /* nie alle zugleich unten */ if (F.f === 1 && this.fig.filter((o) => o !== F && (o.st === 'raus' || (o.s && o.f === 0))).length >= 2) { F.t = .8 + F.i * .3; return; } F.f--; F.k = 0; F.t = F.f === 0 ? (hart ? 5.3 : 5.6) + Math.min(3, g.mercy || 0) * .8 : this.takt * (.8 + Math.random() * .4); A.at('klopf', s.x, HOF.y0 + F.f * HOF.stock, s.z, { vol: F.f ? .8 : 1.3, ref: 6, roll: .7, occ: false, send: .8, rate: 1.15 - F.f * .07 }); if (F.f === 0) { F.kl = .8; F.auf = 1; g.tipOnce('laden', txt('Einer steht ganz unten! Mach den Rollladen zu, oder schau ihn an.'), 4); } return; }
        // ganz unten: Er klopft an die Scheibe. Laden zu, oder lange genug hinschauen
        if (F.auf > 0 && s.ziel > .5 && (F.auf -= dt) <= 0) this.rollo(s.n, false); /* er schiebt den Laden selbst hoch */ F.kl -= dt; if (F.kl < 0) { F.kl = Math.max(.55, F.t * .24); A.at(A.pick('knock', 2), s.x, 1.5, s.z, { vol: 1.2, ref: 5, occ: false, send: .6, rate: 1.05 + Math.random() * .1 }); } if (sicht && s.zu < .4) { F.blick += dt; if (F.blick > (hart ? 3.4 : 3)) { this.weg1(F); return; } F.t = Math.max(F.t, .9); } else { F.t -= dt; F.blick = Math.max(0, F.blick - dt * .5); }
        if (F.t <= 0) { F.st = 'raus'; F.blick = 0; F.x = w.wrap(s.x + s.nx * .55); F.z = w.wrap(s.z + s.nz * .55); F.schr = .2; F.warte = .6; u.x = -1; u.y = 0; A.at('glass0', s.x, 1.3, s.z, { vol: 1.3, ref: 6, occ: false, send: 1, rate: .8 }); A.at('growl1', s.x, 1.4, s.z, { vol: 1, ref: 6, occ: false, send: 1 }); p.shake = Math.max(p.shake, .35); g.tipOnce('raus', txt('Einer ist draußen! Schau ihn an, bis er weg ist.'), 4); this.neuT = 0; } return;
      }
      // draußen: bewegt sich nur, wenn du nicht hinschaust
      u.x = -1; u.y = 0; const dx = w.d(F.x, p.x), dz = w.d(F.z, p.z), d = Math.hypot(dx, dz) || 1; F.e.show = true; F.e.x = F.x; F.e.z = F.z; if (!an) return; nah = Math.max(nah, clamp(1.2 - d / 14, .4, 1)); const sicht = F.sicht = this.blick(F.x, 1.2, F.z); F.warte -= dt;
      if (sicht) { F.blick += dt * (d < 5 ? 1.25 : 1); F.e.mesh.position.x += (Math.random() - .5) * .012 * F.blick; if (F.blick > (hart ? 2.0 : 1.9)) { A.at('whisper1', F.x, 1.5, F.z, { vol: 1, ref: 4 }); this.weg1(F); } return; }
      F.blick = Math.max(0, F.blick - dt * .35); if (F.warte > 0) return; const v = ((hart ? 4.2 : 4.1) - Math.min(1, (g.mercy || 0) * .25)) * (this.fig.some((o) => o !== F && o.sicht) ? .55 : 1) /* starrst du einen an, schleicht der andere nur */, n = { x: F.x + dx / d * v * dt, z: F.z + dz / d * v * dt }; w.collide(n, .24, 0, 1.7); F.x = n.x; F.z = n.z; F.e.mesh.rotation.y = Math.atan2(dx, dz); F.schr -= dt; if (F.schr < 0) { F.schr = .27; A.at(A.pick('stepB', 3) || 'stepB0', F.x, .1, F.z, { vol: 1.1, ref: 3.4, occ: false, send: .6, rate: .82 }); } if (d < 9 && !F.warn) { F.warn = true; g.hint(txt('Hinter dir! Umdrehen und hinschauen.'), 1.8); A.at('breath_fast', F.x, 1.5, F.z, { vol: 1.1, ref: 3, occ: false })?.stop(2); } if (d > 12) F.warn = false; if (d < .8) { this.fang = F; g.kill('figur'); }
    }); this.near += (nah - this.near) * Math.min(1, dt * 2);
  }
  weg1(F) { const g = this.g, A = g.audio, x = F.st === 'raus' ? F.x : F.s.x, z = F.st === 'raus' ? F.z : F.s.z; A.at('klack', x, 1.4, z, { vol: .7, ref: 4, rate: 1.3 }); g.flickerBurst(.5, x, z, 9); this.zuck = .35; this.hoch(F); }
  // ---------- Das Spiegelfenster ----------
  spiegel(e, w) {
    const g = this.g; this.rt = new THREE.WebGLRenderTarget(384, 336, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true, samples: 2 }); this.kam = new THREE.PerspectiveCamera(50, 384 / 336, .05, 60); this.kam.rotation.order = 'YXZ'; this.ich = e.add(puppetGeo('stand', true), e.M.v, 0, 0, 0, 0, { far: 60 }); this.ich.show = false; this.ich.mesh.visible = false; this.fe.u.uImg.value = this.rt.texture; this.dahinter();
  }
  // Rutsche, Blende und Licht hinter das richtige Fenster stellen
  dahinter() {
    const g = this.g, e = g.ents, s = this.R; if (this.rut) { this.rut.dispose(); e.drop(this.blende); e.drop(this.blende2); }
    const h = Math.atan2(s.nx, s.nz), P = linie({ x: -s.nx * .30, y: 1.62, z: -s.nz * .30, h }, [[1.2, 0, .25], [3, .05, .62], [6, .22, .7], [4, .2, .6]]); this.rut = new Rutsche(g, s.x, s.z, P); this.rut.m.uniforms.uHell.value = .75; this.rut.weg(); { const q = new THREE.Shape(); q.moveTo(-1.1, -1.1); q.lineTo(1.1, -1.1); q.lineTo(1.1, 1.1); q.lineTo(-1.1, 1.1); const l = new THREE.Path(); l.absarc(0, -.05, .725, 0, Math.PI * 2, true); q.holes.push(l); this.blende = e.add(new THREE.ShapeGeometry(q, 40), e.mat({ tint: [.05, .10, .10], rough: .5, spec: .6, aoK: 0 }), s.x - s.nx * .16, 1.65, s.z - s.nz * .16, h, { far: 60 }); this.blende.show = false; const M = new THREE.RingGeometry(.75, 3, 48); this.blende2 = e.add(M, this.blende.mesh.material, s.x - s.nx * .62, 1.52, s.z - s.nz * .62, h, { far: 60 }); this.blende2.show = false; } this.kl ||= e.light(0, 1.4, 0, 4, [.35, .95, .9]); this.kl.x = this.w.wrap(s.x + s.nx * .7); this.kl.z = this.w.wrap(s.z + s.nz * .7); this.kl.k = 0;
  }
  // Bild fürs Spiegelfenster: von hinten oben auf dich, live. Läuft vor dem Hauptbild
  aufnahme() {
    const g = this.g, s = this.R, w = this.w, p = g.player, zu = !s.gef || g.skip || !['play', 'cut'].includes(g.state) || w.dist(p.x, p.z, s.x, s.z) > 17 || !this.blick(s.x, 1.6, s.z, 1) || this.weg > 1; this.fe.u.uSpiegel.value = s.gef ? 1 : 0; if (zu) return; const r = g.gfx.r, U = g.gfx.U, c = this.kam, M = this.ich, C = g.gfx.camera.position, px = w.near(p.x, C.x), pz = w.near(p.z, C.z), dx = Math.sin(p.yaw), dz = Math.cos(p.yaw); let d = Math.min(2.7, g.field.rayDist(p.x, p.z, dx, dz, 3) - .15); d = Math.max(.7, d);
    c.position.set(px + dx * d, 1.98, pz + dz * d); c.rotation.set(-.17, p.yaw, 0, 'YXZ'); c.updateMatrixWorld(); const cp = (this._cp = this._cp || new V()).copy(U.uCam.value); U.uCam.value.copy(c.position); M.x = p.x; M.z = p.z; M.show = true; M.mesh.rotation.set(0, p.yaw + Math.PI, 0, 'YXZ'); M.mesh.position.y = 0; w.place(c.position); g.ents.place(c.position); g.ents.cull(c); M.mesh.visible = true; this.fe.u.uImg.value = null; r.setRenderTarget(this.rt); r.setClearColor(0, 1); r.clear(true, true, false); r.render(g.gfx.scene, c); r.setRenderTarget(null); this.fe.u.uImg.value = this.rt.texture; U.uCam.value.copy(cp); M.show = false; M.mesh.visible = false; w.place(C); g.ents.place(C); g.ents.cull(g.gfx.camera);
  }
  // ---------- Ablauf ----------
  obj() { this.g.objective = this.stage === 0 ? txt('Geh zum Telefon in der Mitte.') : this.stage === 1 ? txt('Such das Fenster, in dem du dich selbst siehst. Mach die Rollläden auf.') : txt('Steig durch das Fenster, in dem du dich siehst.'); }
  start(fresh, stage) {
    const g = this.g, p = g.player, x = g.lauf?.x; this.stage = stage; g.fade = 0; g.blackV = 0; g.freshN = 5; this.obj(); if (x?.z !== undefined && stage > 0) this.neuZiel(x.z); if (x?.o && stage > 0) for (const n of x.o) this.rollo0(n); if (stage === 0) { const V = g.vorTor; g.vorTor = null; p.reset(HOF.tx0 + 2.4 + (V?.s || 0), HOF.z1 + (V?.d ?? 2.4), V?.yaw || 0); if (V) p.pitch = V.pitch; g.run(this.ankunft()); } else { this.G.y = this.G.tgt = 0; this.G.b.on = true; if (stage >= 2) this.gefunden(true); this.respawn(true); g.run(g.wake(2.2)); }
  }
  rollo0(n) { const s = this.w.feat.spalten[n]; if (!s || s.b) return; s.ziel = s.zu = 0; s.gesehen = true; this.fe.rollo(s, 0); }
  // Du stehst noch im Tunnel, das Tor ist zu. Der Hof ist längst geladen: Erst kommt das Licht wieder, dann geht das Tor auf, und du kannst einfach hinaus
  *ankunft() {
    const g = this.g, A = g.audio, p = g.player, G = this.G; G.y = G.tgt = G.e.mesh.position.y = 0; G.b.on = true; this.licht(.03); this.lampe = 0; g.state = 'play'; if (!g.input.locked && !g.input.touch && !g.input.lockFailed && !g.opts.manual) g.input.lock(); g.fade = 1; yield .5;
    for (const [k, t] of [[1, .06], [0, .22], [.8, .05], [.2, .12], [1, .1]]) { this.lampe = k; if (k > .5) A.at('switch', this.tl.x, 2.6, this.tl.z, { vol: .8 }); yield t; } yield .8; A.at('buzzer', G.x, 2.6, G.z, { vol: .8, ref: 5 }); yield .8; g.hint(txt('Das Tor geht auf. Da ist Tageslicht.'), 4); yield .9;
    const gs = A.at('gate', G.x, 1.6, G.z, { vol: 1.2, ref: 5, loop: true, occ: false, send: .9 }); G.tgt = 2.3; G.sp = .24; this.voegel(true); while (G.y < 2.3) { const k = G.y / 2.3; this.vg?.set({ vol: .1 + .45 * k }); this.licht(.03 + .97 * sm(clamp(k * 1.5, 0, 1))); if (k > .12) G.sp = .75; if (k > .74) G.b.on = false; yield; } gs?.stop(.15); A.at('clang1', G.x, 2.2, G.z, { vol: .9, ref: 4 }); this.licht(1);
    yield () => HOF.z1 - p.z > .4 && p.z > 10; g.osd.show(levelKurz(188).toUpperCase(), 5); g.sanity(12); yield 1.4; g.hint(txt('Endlich draußen.'), 3); g.ents.ringPhone(this.ph[0]); yield () => g.mp.bei('hof', HOF.z1 - p.z > 2.6 && p.z > 10); this.torZu(); yield 2.4; g.hint(g.objective, 5); yield 24; if (this.stage === 0 && !this.ph[0].got) g.hint(g.objective, 4);
  }
  torZu() { const g = this.g, A = g.audio, G = this.G; if (G.b.on) return; G.b.on = true; G.sp = 5.5; G.tgt = 0; A.at('gate', G.x, 1.5, G.z, { vol: 1.2, ref: 6, rate: 1.6 })?.stop(.5); g.run((function* () { yield .42; A.at('slam', G.x, .4, G.z, { vol: 1.7, ref: 7, send: 1 }); A.at('clang1', G.x, .8, G.z, { vol: 1, ref: 6, send: 1 }); g.player.shake = Math.max(g.player.shake, .5); })()); }
  voegel(an) { const A = this.g.audio; if (!an) { this.vg?.stop(.02); this.vg = null; return; } if (!this.vg || this.vg.dead) this.vg = A.at('vogel', HOF.x1 - 1, 15, HOF.z0 + 9, { vol: .55, ref: 14, roll: .5, loop: true, occ: false, send: .4 }); }
  // Himmel aus und wieder an: ein großer Schalter
  *aus(s) { const A = this.g.audio; this.voegel(false); A.play('klack', { vol: 1 }); this.skyT = 0; this.licht(0); yield s; A.play('klack', { vol: .8, rate: 1.15 }); for (const [k, t] of [[.5, .07], [.05, .10], [.7, .06], [.2, .12]]) { this.licht(k); yield t; } this.skyT = 1; this.licht(1); this.voegel(true); }
  *phoneCall(T) {
    const g = this.g, L = this, S = function* (id) { yield g.say(id) + .35; }; yield 1; yield* S('i0'); yield .3; yield* this.aus(1.5); yield .5; T.got = true; for (const F of this.fig) if (F.st === 'weg') this.hoch(F); yield* S('i1'); yield* S('i2'); yield* S('i3'); T.done = true; const c = g.call; if (c) { c.co = { dead: true }; g.hang(false); } this.adv(1);
  }
  adv(n) { if (this.stage >= n) return; this.stage = n; this.g.mp.sende('adv', n); this.obj(); this.g.checkpoint(); this.g.hint(this.g.objective, 6); if (n === 1) this.los(5); }
  // Ab jetzt zählt es
  los(warte = 4) { const T = this, g = this.g; if (!g.mp.an || !this.G.b.on) this.torZu(); this.voegel(true); for (const F of this.fig) if (F.st === 'weg') this.hoch(F); g.flow((function* () { yield warte; T.aktiv = true; })()); }
  // Hinter dem richtigen Laden rauscht Wasser: Wer hinhört, findet es
  rauschen() { const s = this.R; if (this.wasser && !this.wasser.dead) return; this.wasser = this.g.audio.at('rutsche', s.x, 1.2, s.z, { vol: .5, ref: 1.7, roll: 1.3, loop: true, occ: false, send: .3, rate: .8 }); }
  onHangup(T) { const L = this; if (T.got) { T.done = true; this.adv(1); return; } this.g.run((function* () { yield 6; if (L.stage === 0) L.g.ents.ringPhone(T); })()); }
  // Hinein: über die Fensterbank, dann geht es abwärts
  einsteigen() { const g = this.g, s = this.R; if (this.weg) return; if (!g.mp.sammeln(s.x, s.z, 8)) return; g.mp.sende('rutsche', 0); g.run(this.hinein()); }
  *hinein() {
    if (this.weg) return; this.weg = 1; const g = this.g, A = g.audio, w = this.w, p = g.player, s = this.R, R = this.rut; g.god = true; this.aktiv = false; g.state = 'cut'; p.tether = null; g.hint('', 0); this.voegel(false); this.wasser?.stop(.4); const c0 = g.gfx.camera, a = { x: c0.position.x, y: c0.position.y, z: c0.position.z, w: c0.rotation.y, p: c0.rotation.x }, zw = Math.atan2(s.nx, s.nz), dw = ((zw - a.w + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; R.fest = [w.near(s.x, a.x), w.near(s.z, a.z)]; R.ort(); const ton = A.play('rutsche', { vol: .1, loop: true, bus: 'sfx', send: .4 }); let t = 0, q = .15, v = 1, loch = false; const u = this.fe.u.uAuf; A.play('glitch0', { vol: .35 });
    g.camOv = (c, dt) => { t += dt; const k = sm(clamp(t / 1.5, 0, 1)); u.value = sm(clamp((t - .35) / .8, 0, 1)) * 1.02; if (t > .3) R.mesh.visible = true; if (t > .3 && !loch) { loch = true; this.blende.show = this.blende2.show = true; g.gfx.U.uLoch.value.set(s.x, s.z, 1, 2); g.gfx.U.uHof.value.z = s.nx; g.gfx.U.uHof.value.w = s.nz; } if (t > 1.5 && w.floor) w.floor.visible = false; const ex = R.fest[0] + s.nx * .52, ez = R.fest[1] + s.nz * .52; if (t < 1.5) { c.position.set(a.x + (ex - a.x) * k, a.y + (1.74 - a.y) * k + Math.sin(k * 3.14) * .10, a.z + (ez - a.z) * k); c.rotation.set(a.p * (1 - k) - .12 * k, a.w + dw * k, Math.sin(k * 3.14) * .05, 'YXZ'); return; } if (t < 2.1) { const j = sm((t - 1.5) / .6); R.kamera(c, q, 1, t, dt); c.position.x += (ex - c.position.x) * (1 - j); c.position.y += (1.74 - c.position.y) * (1 - j); c.position.z += (ez - c.position.z) * (1 - j); this.weg = 2; return; } v = Math.min(9, v + dt * 6.5); q += v * dt; R.kamera(c, q, v, t, dt); ton?.set({ vol: .4 + v * .05, rate: .7 + v * .045 }); g.fade = 1 - sm(clamp((q - R.L * .55) / (R.L * .42), 0, 1)); };
    yield 1.5; A.play('whoosh', { vol: .5, rate: .8 }); yield .6; A.play('whoosh', { vol: .8 }); p.shake = .5; yield () => q > R.L * .97; g.blackV = 1; g.save.hof = true; g.store(); ton?.stop(.5); g.gfx.U.uLoch.value.set(0, 0, 0, 0); yield .5; g.camOv = null; g.god = false; A.stopAll(.6); yield .3; g.nextLevel(this.next);
  }
  // Tot: alle Rollläden wieder zu, und der Weg hinaus liegt hinter einem anderen
  kostet() { return this.stage > 0 && !this.weg && this.w.feat.laden.some((s) => s.gesehen || s.gef); }
  zurueck() {
    const w = this.w, r = rng((this.seed ^ Math.imul(this.zn, 0x9e3779b1)) >>> 0), a = this.R; for (const s of w.feat.laden) { s.gesehen = s.gef = false; s.zu = s.ziel = 1; this.fe.rollo(s, 1); } this.wasser?.stop(.1); this.wasser = null; this.falsch = 0; this.stage = Math.min(this.stage, 1); const L = [...w.feat.laden].sort((p, q) => p.n - q.n).filter((s) => s !== a && w.dist(s.x, s.z, a.x, a.z) > 6 && w.dist(s.x, s.z, HOF.cx, HOF.cz) > 11.5); if (L.length) this.neuZiel(r.pick(L).n); this.nh = txt('Alle Rollläden sind wieder zu. Und das Fenster ist jetzt woanders.'); this.obj();
  }
  respawn(first) {
    const g = this.g, p = g.player; this.aktiv = false; this.fang = null; this.licht(1); for (const F of this.fig) { F.st = 'weg'; F.s = null; F.e.show = false; F.e.mesh.visible = false; F.warn = false; } if (this.stage === 0) { p.reset(HOF.tx0 + 2.4, HOF.z1 - 2.8, 0); this.torZu(); g.flow((function* (T) { yield 3; g.ents.ringPhone(T.ph[0]); g.hint(g.objective, 4); })(this)); } else { p.reset(HOF.cx + .5, HOF.cz + 1.3, Math.random() * 6.28); g.flow((function* (T) { yield 3.6; if (T.nh) { g.hint(T.nh, 4.5); T.nh = null; yield 4.6; } g.hint(g.objective, 4); T.los(3); })(this)); } p.sanity = Math.max(60, p.sanity); p.bat = Math.max(35, p.bat); const T0 = this.ph[0]; if (this.stage > 0) { T0.done = T0.got = true; T0.state = 'idle'; } else if (T0.state === 'talk') T0.state = 'idle'; this.obj(); this.voegel(true);
  }
  saveState() { return { zn: this.zn, z: this.R.n, o: this.w.feat.laden.filter((s) => s.gesehen && s !== this.R).map((s) => s.n) }; }
  why(kind) { return kind === 'figur' ? 'figur' : null; }
  // Du drehst dich um, und es ist zu spät. Danach stehst du selbst am Fenster, ganz oben, und unten geht jemand weg, der aussieht wie du
  *deathSeq() {
    const g = this.g, A = g.audio, p = g.player, w = this.w, F = this.fang || this.fig[0], T = this; this.aktiv = false; const x0 = p.x, z0 = p.z, dx = w.d(p.x, F.x), dz = w.d(p.z, F.z), y0 = p.yaw, ty = Math.atan2(-dx, -dz); let d = ty - y0; d -= Math.PI * 2 * Math.round(d / (Math.PI * 2)); let t = 0; F.x = w.wrap(p.x - Math.sin(ty) * .62); F.z = w.wrap(p.z - Math.cos(ty) * .62); F.e.x = F.x; F.e.z = F.z; F.e.show = true; F.e.mesh.rotation.y = ty; A.play('growl2', { vol: .8 }); A.play('sting2', { vol: .9 });
    g.camOv = (c, dt) => { t += dt; const e = sm(clamp(t / .16, 0, 1)); c.rotation.set(.0 + (Math.random() - .5) * .02, y0 + d * e, 0, 'YXZ'); g.gfx.camera.fov += (48 - g.gfx.camera.fov) * Math.min(1, dt * 9); g.gfx.camera.updateProjectionMatrix(); }; yield .85; g.blackV = 1; A.play('klack', { vol: 1 }); yield .7;
    // oben am Fenster
    const guete = (s) => { const a = w.d(s.x, x0), b = w.d(s.z, z0), l = Math.hypot(a, b) || 1; return (a * s.nx + b * s.nz) / l - Math.abs(l - 13) * .05; }, S = [...w.feat.spalten].sort((a, b) => guete(b) - guete(a))[0], hx = S.x - S.nx * .10, hz = S.z - S.nz * .10, hy = HOF.y0 + 4 * HOF.stock + .12, M = this.ich, vx = w.d(S.x, x0), vz = w.d(S.z, z0), wy = Math.atan2(-vx, -vz), wp = Math.atan2(-hy + 1, Math.hypot(vx, vz)); F.e.show = false; F.e.mesh.visible = false; M.show = true; g.gfx.camera.fov = 58; g.gfx.camera.updateProjectionMatrix(); let gx = x0, gz = z0; const tl = Math.atan2(w.d(x0, HOF.tx0 + 2.4), w.d(z0, HOF.z1)); t = 0; A.duck(650, .05); g.blackV = 0; const rah = this.rk ||= g.ents.add((() => { const k = new Kit(), c = lin('#060707'); for (const s of [-1, 1]) k.box(.5, 2.4, .05, s * .80, 0, 0, c, .6, .004); for (const s of [-1, 1]) k.box(2.2, .5, .05, 0, s * .72, 0, c, .6, .004); return k.build(); })(), g.ents.M.v, S.x, hy, S.z, S.ry, { far: 60 }); rah.x = S.x; rah.z = S.z; rah.show = true; rah.mesh.position.y = hy; rah.mesh.rotation.y = S.ry;
    g.camOv = (c, dt) => { t += dt; c.position.set(w.near(hx, c.position.x), hy, w.near(hz, c.position.z)); c.rotation.set(wp * .92 + Math.sin(t * .8) * .01, wy + Math.sin(t * .6) * .012, 0, 'YXZ'); const C = g.gfx.camera; C.fov = 58 - 36 * sm(clamp((t - .5) / 1.6, 0, 1)); C.updateProjectionMatrix(); const v = t > 1 ? 1.25 : 0; gx = w.wrap(gx + Math.sin(tl) * v * dt); gz = w.wrap(gz + Math.cos(tl) * v * dt); M.x = gx; M.z = gz; M.mesh.position.y = Math.abs(Math.sin(t * 5)) * .02 * (v ? 1 : 0); M.mesh.rotation.y = t > 1 ? tl : Math.atan2(w.d(gx, hx), w.d(gz, hz)); }; A.play('breath', { vol: .7 })?.stop(3.4); yield 1.6; for (let i = 0; i < 3; i++) { A.play('klopf', { vol: .9, rate: .8 }); p.shake = .12; yield .55; } yield .6; M.show = false; M.mesh.visible = false; rah.show = false; A.duck(20000, .2);
  }
  onNoise() {} onVanish() {} tryCode() { return false; } keep() { return true; } onTake() {} arrows() {} zone() {}
  dispose() { this.vg?.stop(.05); this.wasser?.stop(.05); this.rt?.dispose(); this.g.gfx.U.uHof.value.set(1, 1, 0, 0); this.g.gfx.U.uLoch.value.set(0, 0, 0, 0); }
  update(dt) {
    const g = this.g, p = g.player; this.gestalten(dt); if (this.zuck > 0) { this.zuck -= dt; this.licht(this.zuck > 0 ? (Math.random() < .5 ? .25 : .9) : this.skyT); } for (const s of this.w.feat.spalten) if (!s.b && s.zu !== s.ziel) { const k = dt / (s.ziel > s.zu ? .55 : .95); s.zu = s.ziel > s.zu ? Math.min(s.ziel, s.zu + k) : Math.max(s.ziel, s.zu - k); this.fe.rollo(s, s.zu); if (s.zu === s.ziel) { g.audio.at('door_close', s.x, s.zu ? .95 : 2.3, s.z, { vol: .6, ref: 2 }); if (!s.zu) this.offen(s); } }
    const G = this.G; if (G.y !== G.tgt) { const d = G.tgt - G.y, q = G.sp * dt; G.y = Math.abs(d) < q ? G.tgt : G.y + Math.sign(d) * q; G.e.mesh.position.y = G.y; } this.kl.k = this.R.gef ? .75 + .15 * Math.sin(g.t * 2.3) : 0; this.tl.k = .5 * (this.lampe ?? 1); this.aufnahme();
  }
}
