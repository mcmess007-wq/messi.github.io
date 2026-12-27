// Das Hauptmenü ist ein echter Ort in Ebene 0: Der Titel steckt halb in der Wand, darunter hängt eine Hinweistafel.
// Die Tafel wird mitgezeichnet und bekommt so Licht und Bandfilter ab. Darüber liegen unsichtbare Knöpfe (ui.js), damit Maus, Finger und Tastatur ganz normal gehen.
import * as THREE from '../lib/three.module.min.js';
import { World, W, rng } from './world.js';
import { THEMES } from './themes.js';
import { Level0 } from './level0.js';
import { Kit, lin } from './kit.js';
import { P } from './props.js';
import { VERT, HEAD } from './materials.js';
import { ENDS, txt } from './text.js';

const clamp = (a, b, c) => Math.max(b, Math.min(c, a)), sm = (t) => t * t * (3 - 2 * t), DEG = Math.PI / 180;
const N = 42, C = 1.2, K = 24, E = 22, Z0 = K * C + .1, X1 = E * C + .1; // Titelwand: Oberfläche bei z = Z0, Blick nach +z, rechtes Ende bei x = X1
const LX = 19.5 * C; // hochkant: genau unter einer Lampe

// ---------- Raum ----------
function room(seed) {
  const w = new World({ N, C, H: 2.8, T: .2 }), r = rng(seed); w.seed = seed; w.feat = {}; w.zones = []; w.r = r;
  w.setH(4, K, E - 4); w.setV(4, K, 7); w.setH(4, K + 7, 32); // Titelwand, links, hinter der Kamera
  // Halle rechts: vier Felder breit, zwei Lampenreihen, tief nach hinten
  w.setV(E, 2, K - 2); w.setV(26, 12, 11); w.setV(26, 2, 7); w.setV(26, 23, 1, W.NONE); w.setV(36, 2, 29); w.setH(E, 2, 14);
  w.setV(26, 17, 2, W.OPEN); w.setH(26, 21, 10); w.setH(26, 12, 10); w.setH(26, 9, 4, W.WALL); w.setV(31, 13, 5); w.setH(E, 7, 4); w.setH(23, 7, 2, W.OPEN);
  w.pillars.push({ x: 25 * C, z: 15 * C, hx: .32, hz: .32 });
  for (let k = 0; k < w.NL; k++) for (let i = 0; i < w.NL; i++) w.lights.push({ i, k, idx: k * w.NL + i, x: (i * 3 + 1.5) * C, z: (k * 3 + 1.5) * C, rot: 1, base: r.range(.92, 1.05), mode: 'ok', I: 0, ph: r() * 100, on: 1 });
  return w;
}

// ---------- Buchstaben ----------
// Schwere Schrift aus geraden Stücken und Bögen. Höhe 1, Strichstärke S
const S = .235;
const F = {
  N: [.82, (p) => p([[0, 0], [S, 0], [S, .60], [.82 - S, 0], [.82, 0], [.82, 1], [.82 - S, 1], [.82 - S, .40], [S, 1], [0, 1]])],
  O: [.86, (p, rr) => rr(0, 0, .86, 1, .34, S)],
  C: [.80, (p, rr, c) => c()],
  L: [.62, (p) => p([[0, 0], [.62, 0], [.62, S * .92], [S, S * .92], [S, 1], [0, 1]])],
  I: [S, (p) => p([[0, 0], [S, 0], [S, 1], [0, 1]])],
  P: [.78, (p, rr, c, pp) => pp()],
};
function shape(ch) {
  const poly = (L) => { const s = new THREE.Shape(); L.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return s; };
  const ring = (T, x, y, w, h, r, back) => { const Q = Math.PI / 2; if (!back) { T.moveTo(x + r, y); T.lineTo(x + w - r, y); T.absarc(x + w - r, y + r, r, -Q, 0, false); T.lineTo(x + w, y + h - r); T.absarc(x + w - r, y + h - r, r, 0, Q, false); T.lineTo(x + r, y + h); T.absarc(x + r, y + h - r, r, Q, 2 * Q, false); T.lineTo(x, y + r); T.absarc(x + r, y + r, r, 2 * Q, 3 * Q, false); } else { T.moveTo(x + r, y); T.absarc(x + r, y + r, r, 3 * Q, 2 * Q, true); T.lineTo(x, y + h - r); T.absarc(x + r, y + h - r, r, 2 * Q, Q, true); T.lineTo(x + w - r, y + h); T.absarc(x + w - r, y + h - r, r, Q, 0, true); T.lineTo(x + w, y + r); T.absarc(x + w - r, y + r, r, 0, -Q, true); T.lineTo(x + r, y); } };
  const box = (x, y, w, h, r, t) => { const s = new THREE.Shape(); ring(s, x, y, w, h, r); const o = new THREE.Path(); ring(o, x + t, y + t, w - 2 * t, h - 2 * t, Math.max(.03, r - t), true); s.holes.push(o); return s; };
  const cee = () => { const s = new THREE.Shape(), w = .80, r = .34, q = Math.PI / 2, a = .33, i = r - S; s.moveTo(w, a); s.lineTo(w, r); s.absarc(w - r, r, r, 0, -q, true); s.lineTo(r, 0); s.absarc(r, r, r, -q, -2 * q, true); s.lineTo(0, 1 - r); s.absarc(r, 1 - r, r, 2 * q, q, true); s.lineTo(w - r, 1); s.absarc(w - r, 1 - r, r, q, 0, true); s.lineTo(w, 1 - a); s.lineTo(w - S, 1 - a); s.lineTo(w - S, 1 - r); s.absarc(w - r, 1 - r, i, 0, q, false); s.lineTo(r, 1 - S); s.absarc(r, 1 - r, i, q, 2 * q, false); s.lineTo(S, r); s.absarc(r, r, i, 2 * q, 3 * q, false); s.lineTo(w - r, S); s.absarc(w - r, r, i, -q, 0, false); s.lineTo(w - S, a); s.closePath(); return s; };
  const pee = () => { const s = new THREE.Shape(), w = .78, y = .36, r = .31, q = Math.PI / 2; s.moveTo(0, 0); s.lineTo(S, 0); s.lineTo(S, y); s.lineTo(w - r, y); s.absarc(w - r, y + r, r, -q, 0, false); s.lineTo(w, 1 - r); s.absarc(w - r, 1 - r, r, 0, q, false); s.lineTo(0, 1); s.closePath(); const o = new THREE.Path(), t = S * .9, ri = r - t; o.moveTo(S, y + t); o.lineTo(S, 1 - t); o.lineTo(w - r, 1 - t); o.absarc(w - r, 1 - t - ri, ri, q, 0, true); o.lineTo(w - t, y + t + ri); o.absarc(w - r, y + t + ri, ri, 0, -q, true); o.closePath(); s.holes.push(o); return s; };
  return F[ch][1](poly, box, cee, pee);
}
const FRONT = [.98, .95, .84], SEITE = lin('#33210f');
function letterGeo(ch) { // Mitte unten im Ursprung, Vorderseite bei z = 0, Körper nach hinten
  const g = new THREE.ExtrudeGeometry(shape(ch), { depth: .46, steps: 1, curveSegments: 9, bevelEnabled: true, bevelThickness: .018, bevelSize: .016, bevelOffset: -.016, bevelSegments: 2 }); g.translate(-F[ch][0] / 2, 0, -.46 - .018);
  const n = g.attributes.normal, c = new Float32Array(n.count * 4); for (let i = 0; i < n.count; i++) { const f = n.getZ(i) > .55 ? FRONT : SEITE; c.set([f[0], f[1], f[2], .42], i * 4); } g.setAttribute('color', new THREE.BufferAttribute(c, 4)); g.computeBoundingSphere(); return g;
}
// Wie weit jeder Buchstabe in der Wand steckt: vor = Vorderseite vor der Wand (in Buchstabenhöhen), dazu leicht verdreht. N steht frei, P ist fast weg
const STECKT = [['N', .36, 0, 0, 0], ['O', .33, .015, .10, -.02], ['C', .27, -.10, 0, .015], ['L', .22, .03, -.16, .03], ['I', .17, .10, .10, .035], ['P', .115, -.03, .17, -.085]];
const LUECKE = .115, BREITE = STECKT.reduce((s, [c]) => s + F[c][0], 0) + LUECKE * 5;

// Schatten und Ränder auf der Tapete: dunkelt nur ab
const SCHATTEN = `${HEAD}
in vec2 vUv; uniform float uK;
void main(){ float a=texture(uMap,vUv).r*uK; outC=vec4(vec3(1.-a),1.); }`;

export class Foyer extends Level0 {
  constructor(g, seed) { super(g, seed); this.id = 'menu'; this.name = ''; this.theme = { ...THEMES.level0, exp: 1.62, missing: .004, decay: .5 }; this.humV = .30; this.L = []; this.hov = 0; this.pan = 0; this.panTo = 0; this.kw = 0; this.sink = 0; this.licht = 1; }
  build() {
    const g = this.g, w = this.w = room(this.seed), e = g.ents; g.gfx.setWorld(w, this.theme); e.reset(); g.audio.world = w; g.dir = { heat: 0, leash: [14, 30], cd: 1e9, update() {}, seen: () => false };
    this.letters(e); this.tel = e.phone({ x: X1 - .8, z: Z0, nx: 0, nz: 1, ry: 0, y: 1.12 }, 'wall', 9); this.nah = w.lights.filter((l) => w.dist(l.x, l.z, X1 - 2.6, Z0 + 1.7) < 3.4);
    e.instanced(P.outlet(), e.M.vi, [{ x: X1 - 5.9, y: .32, z: Z0, ry: 0 }, { x: X1 - 9.7, y: .32, z: Z0, ry: 0 }]);
    { const x = X1 + 2.7, z = Z0 - 5.3; e.add(P.chairOffice(), e.M.v, x, 0, z, 2.5); g.field.addContact(x, z, .2, .2, 0, .55, .2); }
    g.field.buildSdf(w.allRects()); for (const l of w.lights) l.I = l.mode === 'dead' ? 0 : l.base; const D = g.field.lightData; for (const l of w.lights) { const o = l.idx * 4; D[o] = l.I; D[o + 1] = l.rot; D[o + 2] = D[o + 3] = .5; } g.field.converge(14);
  }
  solvable() { return true; }
  letters(e) {
    this.B = STECKT.map(([ch, vor, rx, ry, rz], i) => { const q = letterGeo(ch), t = e.add(q, e.M.hold, 0, 0, 0); e.own.push(q); return { t, ch, vor, rx, ry, rz, i, w: F[ch][0] }; });
    this.shM = this.dunkel(null); this.sh = e.add(new THREE.PlaneGeometry(1, 1), this.shM, 0, 0, 0, 0, { order: 3 });
  }
  dunkel(map) { const m = this.g.gfx.mats.raw(VERT, SCHATTEN, { uMap: { value: map }, uNrm: { value: null }, uK: { value: 1 } }, { UVS: 1 }, { transparent: true, depthWrite: false, blending: THREE.MultiplyBlending }); this.g.ents.own.push(m); return m; }
  // Schattenbild: jeder Buchstabe wirft nach unten, je weiter er vorsteht, desto weiter und weicher
  shadow(th) {
    const px = 150, bw = BREITE + .9, bh = 1.9, c = document.createElement('canvas'); c.width = Math.round(bw * px); c.height = Math.round(bh * px); const X = c.getContext('2d'); X.fillStyle = '#000'; X.fillRect(0, 0, c.width, c.height); let x = .45;
    for (const b of this.B) { const path = new Path2D(), L = shape(b.ch).extractPoints(8), add = (P) => { P.forEach((q, i) => (i ? path.lineTo(q.x, q.y) : path.moveTo(q.x, q.y))); path.closePath(); }; add(L.shape); L.holes.forEach(add); const cast = (dy, blur, a, s = 1) => { X.save(); X.shadowColor = `rgba(255,255,255,${a})`; X.shadowBlur = blur * px; X.shadowOffsetX = 9000; X.shadowOffsetY = dy * px; X.translate((x + b.w / 2) * px - 9000, (.35 + 1) * px); X.rotate(-b.rz); X.scale(px * s, -px * s); X.translate(-b.w / 2, 0); X.fillStyle = '#fff'; X.fill(path, 'evenodd'); X.restore(); };
      cast(.02, .10, .55, 1); cast(b.vor * .30, .05 + b.vor * .25, .75); cast(b.vor * .75, .12 + b.vor * .6, .50); x += b.w + LUECKE; }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; this.g.ents.own.push(t); this.shM.uniforms.uMap.value?.dispose(); this.shM.uniforms.uMap.value = t; this.shG = { bw, bh };
  }

  // ---------- Hinweistafel ----------
  // L: Einträge { t: Text, r: was rechts steht }. Gezeichnet wird, sobald die Maße feststehen
  setBoard(L) { this.L = L; this.hov = 0; this.lay = null; this.arrowY = null; }
  drawBoard(q) {
    const g = this.g, e = g.ents, { bw, rh, hd, n } = q, bh = hd + n * rh + .035, ppm = Math.min(620, 1500 / bw), cw = Math.round(bw * ppm), ch = Math.round(bh * ppm); if (this.bo) for (const o of this.bo) e.drop(o); this.bt?.dispose(); this.bo = [];
    const c = document.createElement('canvas'); c.width = cw; c.height = ch; this.bc = c; this.bt = new THREE.CanvasTexture(c); this.bt.colorSpace = THREE.SRGBColorSpace; this.bt.anisotropy = 8; e.own.push(this.bt); q.ppm = ppm; q.bh = bh; this.q = q; this.paint();
    const m = e.mat({ map: this.bt, emap: this.bt, emis: .30, rough: .92, spec: .12, aoK: 0 }), x = q.x + bw / 2, y = q.y + bh / 2, z = Z0 + .028; this.bo.push(e.add(new THREE.PlaneGeometry(bw, bh), m, x, y, z));
    const k = new Kit(), al = lin('#c3bda6'), t = .034, d = .05; k.box(bw + 2 * t, t, d, 0, bh / 2 + t / 2, d / 2, al, .30, .006); k.box(bw + 2 * t, t, d, 0, -bh / 2 - t / 2, d / 2, al, .30, .006); for (const s of [-1, 1]) k.box(t, bh, d, s * (bw / 2 + t / 2), 0, d / 2, al, .30, .006); k.box(bw, bh, .02, 0, 0, .012, lin('#1a1613'), .9, .001); k.cyl(.009, .009, .006, bw / 2 + t / 2, 0, d + .002, lin('#6d6a5e'), .3, 16, Math.PI / 2);
    this.bo.push(e.add(k.build(), e.M.hold, x, y, Z0)); const sh = this.softBox(bw + .5, bh + .5, .25); this.bo.push(e.add(sh.geo, sh.mat, x + .015, y - .06, Z0 + .003, 0, { order: 3 }));
    // Pfeil aus Kunststoff, springt zum gewählten Eintrag
    const s = new THREE.Shape(), a = rh * .20; s.moveTo(-a * .8, -a); s.lineTo(a * .9, 0); s.lineTo(-a * .8, a); s.closePath(); const ag = new THREE.ExtrudeGeometry(s, { depth: .010, bevelEnabled: true, bevelSize: .003, bevelThickness: .003, bevelSegments: 1 }), ac = new Float32Array(ag.attributes.position.count * 4), Y = lin('#ffd21f'); for (let i = 0; i < ac.length; i += 4) ac.set([...Y, .3], i); ag.setAttribute('color', new THREE.BufferAttribute(ac, 4)); this.ar = e.add(ag, this.arM = this.arM || e.mat({ vcol: true, rough: .35, spec: .8, aoK: 0, emis: .35, emisCol: [1, .62, .02] }), q.x + rh * .36, 0, Z0 + .034); this.bo.push(this.ar);
  }
  softBox(w, h, r) { const t = this.g.ents.canvas(128, 128, (X) => { X.fillStyle = '#000'; X.fillRect(0, 0, 128, 128); X.shadowColor = 'rgba(255,255,255,.8)'; X.shadowBlur = 128 * r / Math.max(w, h) * .9; X.shadowOffsetX = 900; X.fillStyle = '#fff'; const a = 128 * r / w, b = 128 * r / h; X.fillRect(a - 900, b, 128 - 2 * a, 128 - 2 * b); }); t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; return { geo: new THREE.PlaneGeometry(w, h), mat: this.dunkel(t) }; }
  paint() {
    const { bw, rh, hd, ppm } = this.q, c = this.bc, X = c.getContext('2d'), W = c.width, H = c.height, r = rng(4711), u = (m) => m * ppm; X.setTransform(1, 0, 0, 1, 0, 0); X.fillStyle = '#191512'; X.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 7) { X.fillStyle = 'rgba(0,0,0,.42)'; X.fillRect(0, y, W, 2); X.fillStyle = 'rgba(255,240,210,.045)'; X.fillRect(0, y + 3, W, 1); } // Rillen im Filz
    for (let i = 0; i < 900; i++) { X.fillStyle = `rgba(230,215,180,${.02 + r() * .05})`; X.fillRect(r() * W, r() * H, 1 + r() * 2, 1); }
    // Steckbuchstaben: jeder sitzt ein bisschen anders
    const word = (t, x, y, s, col, o = {}) => { X.font = `${o.w || 600} ${s}px "Archivo Narrow","Arial Narrow",Arial,sans-serif`; X.textBaseline = 'alphabetic'; X.textAlign = 'left'; const sp = s * (o.sp ?? .055), W0 = (z) => [...z].reduce((a, q) => a + X.measureText(q).width + sp, 0) - sp; let k = 1; const l = W0(t); if (o.max && l > o.max) k = o.max / l; if (o.right) x -= l * k; [...t].forEach((q, i) => { const m = X.measureText(q).width; X.save(); X.translate(x + m * k / 2, y + (r() - .5) * s * .035); X.rotate((r() - .5) * .022 + (o.tilt === i ? .12 : 0)); X.scale(k, 1); X.fillStyle = 'rgba(0,0,0,.75)'; X.fillText(q, -m / 2 + s * .03, s * .05); X.fillStyle = col; X.fillText(q, -m / 2, 0); X.restore(); x += (m + sp) * k; }); return l * k; };
    const pad = u(rh * .30), x0 = u(rh * .78), top = u(hd); word(txt('Wegweiser').toUpperCase(), pad, top * .70, top * .46, 'rgba(240,230,202,.9)', { sp: .12 }); word('LEVEL', W - pad, top * .70, top * .46, 'rgba(240,230,202,.9)', { sp: .12, right: 1 }); X.fillStyle = 'rgba(236,226,198,.55)'; X.fillRect(pad, top * .90, W - 2 * pad, Math.max(2, u(.004)));
    this.L.forEach((o, i) => { const y = top + u(rh) * (i + .5), s = u(rh) * .60, on = i === this.hov; r(); if (on) { const G = X.createLinearGradient(0, 0, W, 0); G.addColorStop(0, 'rgba(255,222,120,.30)'); G.addColorStop(1, 'rgba(255,222,120,.07)'); X.fillStyle = G; X.fillRect(u(.012), y - u(rh) * .47, W - u(.024), u(rh) * .94); } word(o.t.toUpperCase(), x0, y + s * .36, s, on ? '#fffdf0' : '#e9dfc0', { max: W - x0 - pad - u(rh) * 1.05, tilt: o.tilt }); if (o.r) word(o.r, W - pad, y + s * .36, s, on ? '#fffdf0' : 'rgba(233,223,192,.75)', { right: 1 }); });
    this.bt.needsUpdate = true;
  }
  hover(i) { if (i === this.hov || !this.L[i]) return; this.hov = i; if (this.q) this.paint(); this.zuck = .16; this.g.audio.play('tick0', { vol: .3, bus: 'ui' }); }

  // ---------- Anordnung: Kamera, Titel und Tafel passend zum Bildschirm ----------
  layout() {
    const [w, h] = this.mass || [innerWidth, innerHeight], key = w + 'x' + h + ':' + this.L.length + this.L.map((o) => o.t).join(); if (this.lay === key) return; this.lay = key; this.quer = false; const a = w / h, n = Math.max(1, this.L.length), hoch = a < 1.12, q = { n }; let ppm, th;
    if (hoch) { // Handy hochkant: Titel und Tafel füllen die Breite
      const vf = 60, Fw = 2.36, T = Math.tan(vf / 2 * DEG) * a, d = Fw / 2 / T; ppm = w / Fw; const bw = Fw * .87; th = bw / BREITE; q.bw = bw; q.hd = 34 / ppm; q.rh = Math.min(clamp(h * .057, 46, 64) / ppm, (2.74 - th - .16 - .30 - q.hd - .04) / n); q.x = LX - bw / 2; q.y = .30; const bt = q.y + q.hd + n * q.rh + .035; const m = Math.min(1.46 + d * Math.tan(5 * DEG), q.y + (h / 2 - 150) / ppm); this.cam0 = { x: LX, y: Math.min(1.46, m), z: Z0 + d, yaw: 0, p: Math.max(0, Math.atan((m - 1.46) / d)), fov: vf, d }; this.tit = { x: q.x, y: Math.min(bt + .12, 2.72 - th), h: th };
    } else { // quer: links Titel und Tafel, rechts geht es in die Tiefe
      const vf = 54, Fh = 2.50 + .72 * clamp((h - 390) / 370, 0, 1), d = Fh / 2 / Math.tan(vf / 2 * DEG), T = Math.tan(vf / 2 * DEG) * a, yaw = 7 * DEG, ed = Math.min(.26, .26 * a / 1.6); ppm = h / Fh; const at = (X) => d * Math.tan(-yaw + Math.atan(X * T)); // Bildstelle (-1 bis 1) -> Meter auf der Wand
      const cx = X1 - at(ed), xl = cx + at(-.84), breit = X1 - .40 - xl; const oben = Math.min(2.66, 1.42 + (h / 2 - 14) / ppm), unten = Math.max(.16, 1.42 - (h / 2 - (h > 520 ? 84 : 12)) / ppm), platz = oben - unten - .15; th = Math.min(breit / BREITE, .66); q.rh = Math.min(clamp((h < 520 ? 41 : clamp(h * .062, 44, 64)) / ppm, .12, .30), (platz - .035 - Math.min(th, .34)) / (n + .66)); q.hd = q.rh * .66; this.quer = true; this.weit = .92 * d * T - at(-1) + .1; /* so weit nach links, dass von der Schrift vorher noch nichts im Bild ist */ q.bw = Math.min(breit * .74, q.rh * 9.6); const bh = q.hd + n * q.rh + .035; th = Math.min(th, platz - bh); q.x = xl; const ges = th + .15 + bh; q.y = clamp(1.42 - ges / 2, unten, oben - ges); this.cam0 = { x: cx, y: 1.42, z: Z0 + d, yaw, p: 0, fov: vf, d }; this.tit = { x: xl + .33 * th * (cx - xl) / d, y: q.y + bh + .15, h: th };
    }
    if (!this.shG) this.shadow(); this.drawBoard(q); { const { x, y, h } = this.tit, G = this.shG; this.sh.mesh.scale.set(G.bw * h, G.bh * h, 1); this.sh.x = x + (G.bw / 2 - .45) * h; this.sh.mesh.position.y = y + (G.bh / 2 - .55) * h; this.sh.z = Z0 + .004; let xx = x; for (const b of this.B) { b.x = xx + b.w * h / 2; b.y = y; xx += (b.w + LUECKE) * h; } }
    this.scribble(hoch ? null : { x0: q.x + q.bw + .10, x1: X1 - .12, y1: this.tit.y - .13 });
    // Blick auf ein leeres Stück Wand: Dort hängen die Zettel
    this.cam1 = { ...this.cam0, x: this.cam0.x - (hoch ? 2.9 : this.weit), yaw: 0, y: 1.40, ...(hoch ? { z: Z0 + 2.05, p: 0 } : {}) };
  }

  // Mit dickem Stift auf die Tapete geschrieben, darunter das Telefon
  // ganz: der vollständige Satz. Seine Länge bestimmt die Größe, damit die Schrift nie hinter das Telefon läuft und beim Mitschreiben nicht springt
  scribble(o, text, ganz = text) {
    const e = this.g.ents, T = this.tel, zeig = !!o && o.x1 - o.x0 > .55; this.krO = zeig ? o : null; if (this.kr) { e.drop(this.kr); this.kr.mesh.geometry.dispose(); this.krT.dispose(); this.kr = null; } if (!zeig) { for (const p of [T.body, T.hs, T.cord]) p.x = 6; T.x = 6; return; }
    const bw = o.x1 - o.x0, px = 520, W = Math.round(bw * px), H = Math.round(.62 * px), r = rng(99), hoch = Math.min(.60, o.y1 - (text === undefined ? .75 : T.y) - .21) * px; let unten = 0; const t = e.canvas(W, H, (X) => { X.fillStyle = '#000'; X.fillRect(0, 0, W, H); X.fillStyle = X.strokeStyle = 'rgba(255,255,255,.88)'; X.textBaseline = 'alphabetic'; const L = (ganz ?? txt('Du bist durch den Boden gefallen. Irgendwo hier unten klingelt ein Telefon.')).split(' '), nw = text === undefined ? 1e9 : text ? text.split(' ').length : 0; let s = (text === undefined ? .135 : .19) * px, Z; for (;;) { X.font = `400 ${s}px "Covered By Your Grace",cursive`; Z = ['']; for (const w of L) { const k = Z[Z.length - 1], n = k ? k + ' ' + w : w; if (X.measureText(n).width > W * .95 && k) Z.push(w); else Z[Z.length - 1] = n; } if ((Z.length <= 4 && s * (.25 + Z.length * 1.02) < hoch) || s < 16) break; s *= .94; } { let n = 0; Z = Z.map((z) => z.split(' ').filter(() => n++ < nw).join(' ')); } Z.forEach((z, i) => { X.save(); X.translate(W * .02 + r() * W * .03, s * (.95 + i * 1.02)); X.rotate(-.022 + (r() - .5) * .02); X.fillText(z, 0, 0); X.restore(); }); unten = s * (1 + Z.length * 1.02) / px; });
    t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; this.krT = t; this.krM = this.krM || this.dunkel(null); this.krM.uniforms.uMap.value = t; this.kr = e.add(new THREE.PlaneGeometry(bw, .62), this.krM, (o.x0 + o.x1) / 2, o.y1 - .31, Z0 + .0025, 0, { order: 3 });
    if (text !== undefined) return; const x = o.x0 + bw * .52, y = Math.max(.75, o.y1 - unten - .20), dx = x - T.x, dy = y - T.y; for (const p of [T.body, T.hs, T.cord]) { p.x += dx; p.mesh.position.y += dy; } T.x = x; T.y = y; T.light.x += dx; T.light.y += dy;
  }

  // ---------- Bewegung ----------
  menu() { this.still = matchMedia('(prefers-reduced-motion:reduce)').matches; }
  panel(on) { this.panTo = on ? 1 : 0; if (on && this.pose) this.schrift(this.pose); } // gleich an den richtigen Platz, sonst blitzt sie ein Bild lang vor dem Menü auf
  schau(x, y) { if (this.zx === undefined) this.mx = this.my = 0; this.zx = clamp(x, -1, 1); this.zy = clamp(y, -1, 1); }
  menuPose(t, dt = 0) {
    this.layout(); const A = this.cam0, B = this.cam1; this.pan += clamp(this.panTo - this.pan, -dt * 1.5, dt * 1.5); const k = sm(clamp(this.pan, 0, 1)), L = (n) => A[n] + (B[n] - A[n]) * k, o = { x: L('x'), y: L('y'), z: L('z'), yaw: L('yaw'), p: L('p'), fov: A.fov, sway: (1 - .8 * k) * (this.still ? 0 : 1) }; this.licht = 1 + .55 * k; if (this.still) this.pan = this.panTo;
    if (this.zx !== undefined && !this.still) { // mit der Maus ein Stück um den Titel herumgehen, die Wand bleibt dabei stehen
      const u = Math.min(1, dt * 2.4), f = (1 - k) * (this.out ? Math.max(0, 1 - this.out.t * 3) : 1); this.mx += (this.zx - this.mx) * u; this.my += (this.zy - this.my) * u; const ax = this.mx * (this.quer ? .18 : .05) * f, ay = -this.my * (this.quer ? .08 : .04) * f; o.x += ax; o.y += ay; o.yaw += Math.atan(ax / A.d); o.p -= Math.atan(ay / A.d); }
    this.moveLetters(t, dt); if (this.ar) { const y = this.q.y + this.q.bh - this.q.hd - (this.hov + .5) * this.q.rh; this.arrowY = this.arrowY === null || this.arrowY === undefined ? y : this.arrowY + (y - this.arrowY) * Math.min(1, dt * 18); this.ar.mesh.position.y = this.arrowY; }
    if (this.krO && !this.seq && !this.out && !k) { this.klT = (this.klT ?? 14) - dt; if (this.klT < 0) { const T = this.tel, an = T.state !== 'ring'; this.g.ents.ringPhone(T, an); this.klT = an ? 5.6 : 50 + Math.random() * 50; } } else if (this.tel.state === 'ring') this.g.ents.ringPhone(this.tel, false);
    if (this.zuck > 0) { this.zuck -= dt; const v = this.zuck > 0 && Math.floor(this.zuck * 26) % 2 ? 1 - .5 * this.g.set.flash : 1; for (const l of this.nah) l.on = v; }
    if (this.seq && (this.seqT -= dt) <= 0) { const s = this.seq.next(); if (s.done) this.seq = null; else this.seqT = s.value; }
    if (this.out) { // erst durch die Wand, dahinter durch den Boden
      const O = this.out; O.t += dt; const e = Math.min(1, O.t / .85), v = e * e * e, w = 1 - (1 - e) * (1 - e), f = Math.max(0, O.t - .85); o.z += (Z0 - .5 - o.z) * v - f * 1.6; o.yaw *= 1 - w; o.p *= 1 - w; o.fov = A.fov + 24 * v; o.sway = 1 - e; o.y -= f * f * 9; o.p -= f * .7; o.r = f * .5; if (o.z < Z0 + .2) this.g.ui.wand.los(); if (!O.durch && o.z < Z0 + .05) { O.durch = true; this.g.glitch = .75; } this.g.blackV = o.y < .25 ? 1 : 0; if (o.y < -.4) { const q = O.fertig; O.fertig = null; q?.(); } }
    this.schrift(o); return o;
  }
  // Wo die Schrift an der zweiten Wand gerade im Bild steht (Zentralprojektion der Wand, einmal in Ruhe und einmal jetzt)
  schrift(o) {
    const W = this.g.ui.wand; this.pose = o; if (this.pan <= 0 && this.panTo <= 0) { W.los(); return; } if (this.pan >= 1 && !this.out) { W.haft(null); return; }
    const w = innerWidth, h = innerHeight, M = (c) => { const f = h / 2 / Math.tan(c.fov / 2 * DEG), cy = Math.cos(c.yaw), sy = Math.sin(c.yaw), cp = Math.cos(c.p), sp = Math.sin(c.p), R = [[cy, 0, -sy], [sy * sp, cp, cy * sp], [sy * cp, -sp, cy * cp]].map((v) => [v[0], v[1], v[2] * (Z0 - c.z) - v[0] * c.x - v[1] * c.y]), [X, Y, Z] = R; return new THREE.Matrix3().set(...X.map((v, i) => f * v - w / 2 * Z[i]), ...Y.map((v, i) => -f * v - h / 2 * Z[i]), ...Z.map((v) => -v)); };
    const e = M(o).multiply(M(this.cam1).invert()).elements; W.haft([e[0], e[3], e[6], e[1], e[4], e[7], e[2], e[5], e[8]]);
  }
  // Losgehen: Die Kamera läuft in die Wand und fällt hindurch
  exit() { this.ruhe(); if (this.still) return Promise.resolve(); const A = this.g.audio; A.play('whoosh', { vol: .8, rate: .62 }); A.play('glitch1', { vol: .45, delay: .75 }); A.play('fallen', { vol: .8, delay: .95 }); return new Promise((ok) => { this.out = { t: 0, fertig: ok }; setTimeout(ok, 2600); }); }
  // Was gerade läuft, sauber beenden
  ruhe() { const s = this.seq, h = this.hoert; this.seq = this.hoert = null; s?.return(); if (h) this.scribble(this.krO); }
  // Ein Eintrag der Tafel führt nirgendwo hin
  noExit(i) {
    if (this.hoert) this.ruhe(); if (this.seq || this.out) return; const g = this.g, T = this, A = g.audio, h = g.hunter, w = this.w; this.seqT = 0; this.seq = (function* () {
      A.play('powerdown', { vol: .55 }); for (const l of w.lights) l.off = 1.9; yield .9; if (!h.active && T.quer) T.spook(h, 8.2, 2.6); A.at('growl1', X1 + 1.6, 1.7, Z0 - 6, { vol: .8, ref: 3 }); yield .75; T.L[i].t = txt('KEIN AUSGANG'); T.L[i].r = ''; if (T.q) T.paint(); T.zuck = .5; yield 3.4; })();
  }
  // Wer abhebt, hört jemanden. Seine Worte stehen im selben Moment an der Wand
  telQuad() { const T = this.tel; if (!this.krO) return null; const a = .13, b = .19; return [[T.x - a, T.y - b, Z0 + .05], [T.x + a, T.y - b, Z0 + .05], [T.x + a, T.y + b, Z0 + .05], [T.x - a, T.y + b, Z0 + .05]]; }
  anruf() {
    if (this.hoert) { const l = this.tel.state === 'talk'; this.ruhe(); if (l) return; } if (this.seq || this.out || !this.krO) return; const g = this.g, A = g.audio, D = this, T = this.tel, L = [...this.weiss(), 'm4', 'f2', 'h0', 's0', 'm1'], id = L[this.anN = ((this.anN ?? -1) + 1) % L.length], v = g.lines[id]; if (T.state === 'ring') g.ents.ringPhone(T, false); this.seqT = 0; this.hoert = true; this.seq = (function* () {
      let st, wer; try {
        T.state = 'talk'; A.play('pickup', { vol: .7 }); D.scribble(D.krO, ''); st = A.play('line', { vol: .10, loop: true }); yield 1; for (let i = 0; i < 120 && A.ctx && !A.buf['v_' + id]; i++) yield .1; /* beim ersten Klick werden die Stimmen noch ausgepackt */ wer = A.play('v_' + id, { vol: 1, bus: 'ui' }); const t0 = g.rt, pos = () => (wer?.pos ? wer.pos() : g.rt - t0); for (let i = 0; i < v.x.length; i++) { while (pos() < v.w[i] && g.rt - t0 < v.d + 2) yield .01; D.scribble(D.krO, v.x.slice(0, i + 1).join(' '), v.x.join(' ')); } if (id === 's0' && D.quer && !g.hunter.active) { D.zuck = .35; D.spook(g.hunter, 7.6, 2.8); } /* hinter dir: und da steht es */ yield Math.max(.3, v.d - pos()) + .5;
      } finally { st?.stop(.1); wer?.stop(.05); A.play('hangup', { vol: .7 }); D.zuck = .6; T.state = 'idle'; }
      yield 2.4; D.hoert = null; D.scribble(D.krO); })();
  }
  // Der Anrufer weiß, wie es steht: Tode, offenes Band, Enden, siebte Kassette
  weiss() {
    const s = this.g.save, st = s.stats, tot = st.deaths | 0, L = []; if (!st.runs && !tot && !s.run && !s.ends.length) L.push('mt0'); if (!s.t7 && [0, 1, 2, 3, 4, 5].every((i) => s.tapes.includes(i))) L.push('mt4');
    if (tot) L.push(tot > 20 ? 'mnx' : 'mn' + tot); if (s.run) L.push('mt1'); if (s.ends.length) L.push(Object.keys(ENDS).every((k) => s.ends.includes(k)) ? 'mt3' : 'mt2'); return L.filter((id) => this.g.lines[id]);
  }
  // Für die siebte Kassette: gerade so weit neben der Wand, dass man ihn ganz sieht
  steht7(d) { const c = this.cam0; return X1 + Math.max(0, X1 - c.x) * d / (c.z - Z0) + .42; }
  // Hinten in der Halle steht kurz jemand
  spook(h, d = 9 + Math.random() * 3.5, s = 3.2) { const c = this.cam0, frei = X1 + Math.max(0, X1 - c.x) * d / (c.z - Z0); /* ab hier verdeckt ihn die Wand nicht mehr */ h.reset(); h.spawn(Math.min(X1 + 4.1, frei + .30 + Math.random() * 1.1), Z0 - d, 'stare'); h.stareT = s; h.gaze = 0; }
  moveLetters(t) { const h = this.tit.h, weg = this.out ? clamp(this.out.t / .5, 0, 1) : 0; let da = 0; for (const b of this.B) { const a = this.still ? 1 : clamp((t - .25 - b.i * .11) / .6, 0, 1), k = a >= 1 ? 1 : 1 + 2.4 * Math.pow(a - 1, 3) + 1.4 * Math.pow(a - 1, 2), m = b.t.mesh, dr = this.still ? 0 : Math.sin(t * .23 + b.i * 1.7) * .012 * (1 + b.i * .35), v = (-.5 + (b.vor + dr + .5) * k * (1 - weg * weg)) * h; da += a / 6; m.scale.setScalar(h); b.t.x = b.x; b.t.z = Z0 + v; m.position.y = b.y; m.rotation.set(b.rx, b.ry, b.rz, 'YXZ'); } this.shM.uniforms.uK.value = da * (1 - weg); }
  // Knopfflächen: Ecken einer Zeile auf dem Bildschirm
  rows() { const q = this.q; if (!q) return []; return this.L.map((o, i) => { const y1 = q.y + q.bh - q.hd - i * q.rh, y0 = y1 - q.rh; return [[q.x, y0], [q.x + q.bw, y0], [q.x + q.bw, y1], [q.x, y1]].map(([x, y]) => [x, y, Z0 + .03]); }); }
}
