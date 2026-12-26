// Ich-Hände: Arme mit Skelett, gehaltene Dinge mit angepasstem Griff, Bewegungen (heben, werfen, schießen, durchladen, ziehen)
import * as THREE from '../lib/three.module.min.js';
import { json, image, mix, clamp, ss, damp, TAU, easeIO, easeOut } from './util.js';
import { Rig, skinGeo, skinMat } from './rig.js';
import { Kit } from './kit.js';
import { bauMat, bauGeo } from './bau.js';
import { led } from './szene.js';
const q2 = new THREE.Quaternion(), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), OY = -.17, OZ = .02, RAD = Math.PI / 180;
const FINGER = ['point', 'middle', 'ring', 'pink', 'thumb'];
// Alle Angaben in Metern vor der Kamera: [rechts, hoch, vor]. K = als Kameraraum, L = zurück, M = im Raum der Arme (cm, um 180 Grad gedreht)
const K = (p) => V(p[0], p[1], -p[2]), L = (v) => [v.x, v.y, -v.z];
const M = (v) => V(-v.x * 100, (v.y - OY) * 100, (-v.z - OZ) * 100), Md = (v) => V(-v.x, v.y, -v.z);
const basis = (v, h) => { const z = K(v).normalize().negate(), x = V().crossVectors(K(h), z).normalize(), y = V().crossVectors(z, x); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); };

// Abstand zur Oberfläche der Dinge (Raum des Dings), damit sich die Finger wirklich anlegen
const kasten = (p, c, h, r = .006) => { const x = Math.abs(p.x - c[0]) - h[0] + r, y = Math.abs(p.y - c[1]) - h[1] + r, z = Math.abs(p.z - c[2]) - h[2] + r; return Math.hypot(Math.max(x, 0), Math.max(y, 0), Math.max(z, 0)) + Math.min(Math.max(x, y, z), 0) - r; };
const FORM = {
  lampe: (p) => { const f = -p.z, r = f < .072 ? .0168 : f < .098 ? mix(.018, .027, (f - .072) / .026) : .028; return Math.max(Math.hypot(p.x, p.y) - r, -f - .072, f - .128); },
  funk: (p) => Math.min(kasten(p, [0, -.041, .008], [.041, .078, .025], .01), kasten(p, [-.017, .08, .013], [.008, .04, .008], .006)),
  kokos: (p) => (Math.hypot(p.x / .073, p.y / .075, p.z / .085) - 1) * .074,
  dose: (p) => { const q = Math.hypot(p.x, p.z), a = Math.max(Math.abs(p.y) - .021, q - .060, .038 - q); return a - .002; },
  kanister: (p) => Math.min(kasten(p, [-.013, .446, 0], [.09, .013, .026], .011), kasten(p, [0, .19, 0], [.23, .204, .061], .02)),
  schachtel: (p) => { const q = Math.hypot(p.x / .112, (p.z + .004) / .102); return Math.max((q - 1) * .1, Math.abs(p.y - .001) - .022); },
  griffV: (p) => Math.max(Math.hypot(p.x / .0175, (p.y + .30 * p.z) / .036) * .026 - .026, Math.abs(p.z) - .09), // Schaft hinter dem Abzug
  schaftV: (p) => Math.max((Math.hypot(p.x / .0195, (p.y - .027) / .0245) - 1) * .021, Math.abs(p.z + .445) - .118),    // Vorderschaft
  motor: (p) => (Math.hypot(p.x / .168, (p.y - .26) / .318, (p.z + .01) / .27) - 1) * .19,
  stab: (p) => Math.max(Math.hypot(p.y, p.z) - .0135, Math.abs(p.x) - .056),
  zeug: (p) => kasten(p, [0, .005, 0], [.012, .034, .0065], .003),
};
// Halteposen. o = Lage des Dings vor der Kamera, v = seine Vorderseite, h = oben. Je Hand (im Raum des Dings): g = Punkt in der Mitte der Faust,
// a = Achse durch die Faust Richtung Daumen (oder f = Richtung der Finger), n = wohin die Handfläche zeigt, s = wie schräg die Achse in der Hand liegt (Grad),
// q = Abstand der Handfläche zum Griffpunkt (cm), x = feste Fingerwinkel; dazu Schulter sh und Ellbogen el (Kameraraum)
export const HALT = {
  leer: {},
  lampe: { o: [-.165, -.150, .47], v: [.10, .05, 1], h: [0, 1, 0], form: 'lampe', L: { g: [0, 0, -.022], a: [0, 0, 1], n: [.60, .80, 0], s: 48, q: 3.0, x: { thumb: [0, 0, 0, .3] } } },
  funk: { o: [.165, -.150, .43], v: [-.14, -.22, 1], h: [-.10, .95, .22], form: 'funk', R: { g: [0, -.045, 0], a: [.10, 1, 0], n: [-.62, 0, -.78], s: 24, q: 4.0 } },
  kokos: { o: [.175, -.150, .48], v: [0, 0, 1], h: [0, 1, 0], form: 'kokos', R: { g: [0, 0, 0], f: [-.55, .62, .55], n: [-.55, .30, .75], q: 9.2, x: { thumb: [0, .2, .2, 0] } } },
  dose: { o: [.175, -.165, .44], v: [-.3, .3, 1], h: [-.35, .55, -.75], form: 'dose', R: { g: [.05, 0, 0], a: [0, 0, 1], n: [-1, 0, 0], s: 20, q: 2.6 } },
  kanister: { o: [.21, -.095, .70], v: [.30, 0, -1], h: [-.03, 1, 0], om: [-.013, .446, 0], form: 'kanister', R: { g: [-.013, .446, 0], a: [1, 0, 0], n: [0, -1, 0], s: 10, q: 2.6 } },
  schachtel: { o: [0, -.150, .47], v: [0, .60, .80], h: [0, .80, -.60], form: 'schachtel', L: { g: [-.085, -.004, -.02], f: [.30, -.28, .9], n: [.8, .6, 0], q: 3.2 }, R: { g: [.085, -.004, -.02], f: [-.30, -.28, .9], n: [-.8, .6, 0], q: 3.2 } },
  motor: { o: [.02, -.745, .62], v: [.10, -.16, 1], h: [-.06, 1, .16], form: 'motor', R: { g: [.108, .515, -.07], f: [-.42, .30, .86], n: [-.62, -.78, 0], q: 2.4, sh: [.32, -.34, .16], el: [1, -.4, 0] }, L: { g: [-.108, .515, -.05], f: [.42, .30, .86], n: [.62, -.78, 0], q: 2.4, sh: [-.32, -.34, .16], el: [-1, -.4, 0] } },
  flinte: { o: [.180, -.180, .36], v: [-.26, .10, 1], h: [.24, 1, 0], R: { form: 'griffV', g: [0, -.004, .004], a: [0, .42, .9], n: [-.98, 0, .20], s: 26, q: 2.7, x: { point: [.42, .62, .42], thumb: [.40, .60, .65] }, sh: [.26, -.42, -.12], el: [.6, -1, -.1] }, L: { form: 'schaftV', g: [0, .026, .375], a: [0, 0, 1], n: [.42, .90, 0], s: 42, q: 3.2, sh: [-.22, -.42, .30], el: [-.2, -1, 0] } },
  griff: { o: [.13, -.17, .50], v: [0, 0, 1], h: [0, 1, 0], form: 'stab', R: { g: [0, 0, 0], a: [-1, 0, 0], n: [0, -.5, .86], s: 8, q: 2.6, x: { thumb: [.4, .5, .4, 0] } } },
  steuer: { R: { hand: { p: [.30, -.30, .20], T: [-.95, .10, .25], F: [.1, -.35, .9] }, k: 1, d: .9 } },
};
const SCHULTER = { L: [-.21, -.27, -.08], R: [.21, -.27, -.08] }, ELLB = { L: [-.75, -1, .1], R: [.75, -1, .1] };
const RUHE = { L: { p: [-.26, -.66, .16], T: [.2, .3, 1], F: [.2, -1, .3] }, R: { p: [.26, -.66, .16], T: [-.2, .3, 1], F: [-.2, -1, .3] } };
// Finger aus zwei Zahlen: k = wie weit zu, d = Daumen
const locker = (k, d) => ({ point: [k * 1.0, k * 1.3, k * .8], middle: [k * 1.1, k * 1.35, k * .8], ring: [k * 1.15, k * 1.35, k * .8], pink: [k * 1.15, k * 1.3, k * .8], thumb: [d * .35, d * .6, d * .8] });

export class Hands {
  static async load(gfx, mdl, tex) { const s = gfx.q.tex, [j, c, n] = await Promise.all([json('assets/mdl/arme.json'), image(`assets/mdl/arme_c_${s}.webp`), image(`assets/mdl/arme_n_${s}.jpg`), mdl.load(['flinte', 'funk', 'tape1', 'kanister3', 'motor', 'kokos', 'schachtel', 'patrone', 'fernglas', 'verband'].filter((q) => q !== 'schachtel'))]); const t = (i, g) => { const x = new THREE.Texture(i); x.flipY = false; x.colorSpace = g ? THREE.SRGBColorSpace : THREE.NoColorSpace; x.wrapS = x.wrapT = THREE.RepeatWrapping; x.minFilter = THREE.LinearMipmapLinearFilter; x.needsUpdate = true; return x; }; return new Hands(gfx, mdl, j, { c: t(c, 1), n: t(n, 0) }, tex); }
  constructor(gfx, mdl, j, tex, btex) {
    this.g = gfx; this.mdl = mdl; this.o = new THREE.Group(); const rig = this.rig = new Rig(j.B); const m = this.body = new THREE.Mesh(skinGeo(j), skinMat(gfx, rig, tex, { view: 1, rk: 1 })); m.frustumCulled = false; m.renderOrder = -11;
    this.arm = new THREE.Group(); this.arm.scale.setScalar(.01); this.arm.rotation.y = Math.PI; this.arm.position.set(0, OY, -OZ); this.arm.add(m); this.arm.updateMatrix(); this.o.add(this.arm);
    // Achsen der Hände in Ruhe: F = Richtung der Finger, T = Richtung Daumen, N = aus der Handfläche heraus
    const P = rig.P, ix = rig.ix; this.H = {};
    for (const s of ['L', 'R']) {
      const w = P[ix[s + '_wrist']], g = (n) => P[ix[s + '_' + n]]; const F = V().subVectors(g('middle1'), w).normalize(), T = V().subVectors(g('point1'), g('pink1')); T.addScaledVector(F, -T.dot(F)).normalize(); const N = s === 'L' ? V().crossVectors(F, T) : V().crossVectors(T, F);
      const kette = (f, n) => [1, 2, 3].map((k) => { const d = V().subVectors(g(f + (k + 1)), g(f + k)).normalize(); return { i: ix[s + '_' + f + k], ax: V().crossVectors(d, n).normalize() }; });
      const fing = {}; for (const f of FINGER) fing[f] = kette(f, f === 'thumb' ? N.clone().addScaledVector(T, -.7).normalize() : N); { const D = fing.thumb, d = V().subVectors(g('thumb2'), g('thumb1')).normalize(); D[0].quer = V().crossVectors(d, D[0].ax).normalize(); } const X = V().crossVectors(T, F);
      const R = RUHE[s]; this.H[s] = { F, T, N, X, inv: new THREE.Matrix4().makeBasis(T, F, X).transpose(), fing, w, seite: s, grip: w.clone().addScaledVector(F, 8.2).addScaledVector(N, 2.6), cur: { p: [...R.p], T: [...R.T], F: [...R.F], fi: locker(.35, .3), sh: [...SCHULTER[s]], el: [...ELLB[s]] } };
    }
    // Gebaute Dinge: Taschenlampe, Pralinenschachtel, Feuerzeug, Griff des Anwerfseils
    const bm = this.bm = bauMat(gfx, btex, { moos: 0, view: 1 }); const mk = (f) => { const k = new Kit('hand', 3); f(k); const q = new THREE.Mesh(bauGeo(k.data()), bm); q.frustumCulled = false; q.renderOrder = -10; const G = new THREE.Group(); G.add(q); G.visible = false; this.o.add(G); return G; };
    this.it = {}; const I = this.it;
    I.lampe = mk((k) => { const B = { t: [.16, .17, .19], v: 0, cap: 'metall', capT: .15, s: .4 }; k.cyl([0, 0, .07], [0, 0, -.075], .0165, .0165, 14, 'metall', { ...B, seg: 8, prof: (t) => 1 + .05 * (Math.floor(t * 16) % 2) }); k.cyl([0, 0, -.072], [0, 0, -.098], .018, .027, 16, 'metall', { ...B, cap: 0 }); k.cyl([0, 0, -.098], [0, 0, -.128], .028, .028, 16, 'metall', { ...B, cap: 0 }); k.cyl([0, 0, -.124], [0, 0, -.1241], .0262, .0262, 16, 'stoff', { t: [2, 1.9, 1.6], v: 0, e: 1, cap: 0 }); k.vert([0, 0, 0], [0, 0, -1], 0, 0, 19, 1); const a = []; for (let i = 0; i <= 16; i++) { const q = i / 16 * TAU; a.push(k.vert([Math.cos(q) * .0262, Math.sin(q) * .0262, -.1262], [0, 0, -1], .5, .5, 19, 1.9, 1, 0, 1)); } const c = k.vert([0, 0, -.122], [0, 0, -1], .5, .5, 19, 2, 1, 0, 1); for (let i = 0; i < 16; i++) k.I.push(c, a[i + 1], a[i]); k.box(0, .0175, -.03, .009, .005, .018, 'stoff', { t: [1.3, .25, .15], v: 0 }); });
    I.schachtel = mk((k) => this.schachtel(k)); I.schluessel = mk((k) => { const o = { t: [1.7, 1.35, .6], v: 0, s: .4 }; k.tube(Array.from({ length: 17 }, (_, i) => [Math.cos(i / 16 * TAU) * .014, Math.sin(i / 16 * TAU) * .014, 0]), .0032, 6, 'metall', o); k.cyl([0, 0, -.0], [0, 0, 0], .001, .001, 3, 'metall', o); k.cyl([0, .013, 0], [0, .068, 0], .0035, .003, 7, 'metall', o); k.box(.007, .062, 0, .012, .005, .003, 'metall', o); k.box(.006, .052, 0, .010, .005, .003, 'metall', o); }); I.feuerzeug = mk((k) => { k.box(0, 0, 0, .022, .055, .011, 'stoff', { t: [1.6, .25, .16], v: 0, b: .003 }); k.box(0, .034, 0, .021, .014, .0105, 'metall', { t: 1.4, v: 0, b: .002 }); }); I.griff = mk((k) => { k.cyl([-.055, 0, 0], [.055, 0, 0], .013, .013, 10, 'stoff', { t: [.12, .12, .13], v: 0, cap: 'stoff', capT: .1 }); k.tube([[0, 0, 0], [0, .005, -.3], [0, .02, -.7]], .003, 5, 'seil'); });
    I.lampe.add(this.klebeband(bm));
    const MD = (n, o = {}) => { const q = mdl.make(n, { view: 1, ...o }), G = new THREE.Group(); G.add(q); G.visible = false; G.m = q; this.o.add(G); return G; };
    for (const [k, n] of [['funk', 'funk'], ['dose', 'tape1'], ['kanister', 'kanister3'], ['motor', 'motor'], ['kokos', 'kokos'], ['patrone', 'patrone'], ['fernglas', 'fernglas']]) I[k] = MD(n); I.patrone.scale.setScalar(.55); { const q = I.funk.led = led(bm); q.frustumCulled = false; q.renderOrder = -10; I.funk.m.add(q); }
    // Flinte: Das Modell liegt schief. Lauf genau nach vorn, Schaft senkrecht darunter, Nullpunkt am Griff hinter dem Abzug
    { const G = I.flinte = MD('flinte', { metal: undefined }), al = 31.88 * RAD, u = V(0, Math.cos(al), -Math.sin(al)), q = V(0, Math.sin(al), Math.cos(al)); const a = V(1, 0, 0).addScaledVector(u, .123).addScaledVector(q, .061).normalize(), h = u.clone().addScaledVector(a, -u.dot(a)).normalize(), r = V().crossVectors(a, h); const B = new THREE.Matrix4().makeBasis(r, h, a.clone().negate()).transpose(); G.m.quaternion.setFromRotationMatrix(B); G.m.position.copy(V(-.24, 0, 0).addScaledVector(u, -.015).addScaledVector(q, -.017)).applyMatrix4(B).negate(); G.lauf = V(0, .0735, -.75); }
    this.want = 'leer'; this.now = 'leer'; this.up = 1; this.lamp = 0; this.lampW = 0; this.sway = V(); this.t = 0; this.act = null; this.aw = 0; this.recoil = 0; this.pump = 0; this.bob = 0; this.bobA = 0; this.low = 0; this.visible = true; this.aim = 0; this.eng = 1; this.lauf_ = 0; this.dt = .016; this.muend = V(.11, -.1, -1);
    this.griffe();
  }
  klebeband(bm) { const k = new Kit('hand', 5); const o = { t: [.62, .64, .68], v: .02, s: .5 }; for (const z of [-.045, .035]) for (let i = 0; i < 20; i++) { const p = (q) => { const w = q / 20 * TAU, c = Math.cos(w), s = Math.sin(w); return [c > 0 ? .034 + c * .0165 : c * .0195, s * (c > 0 ? .0165 : .0195) + Math.max(0, c) * .013]; }; const [x0, y0] = p(i), [x1, y1] = p(i + 1), n = [Math.cos((i + .5) / 20 * TAU), Math.sin((i + .5) / 20 * TAU), 0]; const a = k.vert([x0, y0, z - .011], n, 0, i * .1, 19, o.t), b = k.vert([x0, y0, z + .011], n, .3, i * .1, 19, o.t), c = k.vert([x1, y1, z - .011], n, 0, i * .1 + .1, 19, o.t), d = k.vert([x1, y1, z + .011], n, .3, i * .1 + .1, 19, o.t); k.I.push(a, c, b, c, d, b, a, b, c, c, b, d); } const G = new THREE.Group(), m = new THREE.Mesh(bauGeo(k.data()), bm); m.frustumCulled = false; m.renderOrder = -10; G.add(m); this.band = G; G.visible = false; return G; }
  schachtel(k) { // herzförmige Pralinenschachtel mit Schleife
    const n = 40, H = (q) => { const x = 16 * Math.sin(q) ** 3, y = 13 * Math.cos(q) - 5 * Math.cos(2 * q) - 2 * Math.cos(3 * q) - Math.cos(4 * q); return [x / 17 * .115, (y + 2.5) / 17 * .115]; }; const ring = (s, h, nn, t, lay = 'leder') => { const r = []; for (let i = 0; i <= n; i++) { const [x, y] = H(i / n * TAU); r.push([x * s, h, -y * s]); } return r; }; const T = [2.6, .30, .42]; const seite = (s0, h0, s1, h1, t) => { const A = ring(s0, h0), B = ring(s1, h1), a = [], b = []; for (let i = 0; i <= n; i++) { const p = A[Math.max(0, i - 1)], q = A[Math.min(n, i + 1)]; let nx = q[2] - p[2], nz = -(q[0] - p[0]); const l = Math.hypot(nx, nz) || 1; nx /= -l; nz /= -l; const N = [nx * -1, h1 === h0 ? 1 : 0, nz * -1]; a.push(k.vert(A[i], N, i / n * 4, 0, 20, t)); b.push(k.vert(B[i], N, i / n * 4, .1, 20, t)); } for (let i = 0; i < n; i++) k.I.push(a[i], b[i], a[i + 1], a[i + 1], b[i], b[i + 1], a[i], a[i + 1], b[i], a[i + 1], b[i + 1], b[i]); }; const deck = (s, h, t, up = 1) => { const A = ring(s, h), c = k.vert([0, h + (up > 0 ? .004 : 0), 0], [0, up, 0], .5, .5, 20, t), a = A.map((p) => k.vert(p, [p[0] * 1.5, up, p[2] * 1.5], p[0] * 4, p[2] * 4, 20, t)); for (let i = 0; i < n; i++) up > 0 ? k.I.push(c, a[i + 1], a[i]) : k.I.push(c, a[i], a[i + 1]); }; seite(.96, -.022, .96, .004, [2.0, .22, .32]); deck(.96, -.022, [2, .22, .32], -1); seite(1.02, .002, 1.02, .020, T); seite(1.02, .020, .97, .024, T); deck(.97, .024, T); const g = { t: [2.0, 1.55, .55], v: 0 }; k.box(0, .0150, .012, .016, .034, .205, 'stoff', g); k.box(0, .0152, -.018, .222, .034, .016, 'stoff', g); for (const s of [-1, 1]) k.tube([[0, .030, -.018], [s * .022, .050, -.030], [s * .045, .044, -.022], [s * .034, .030, -.012], [0, .030, -.018]], .0055, 6, 'stoff', g); for (const s of [-1, 1]) k.tube([[0, .030, -.018], [s * .018, .030, .006], [s * .030, .028, .028]], .0045, 5, 'stoff', g);
  }
  // ---------- Griffe berechnen: Lage der Hand am Ding, dann schließen sich die Finger bis zur Oberfläche
  griffe() {
    this.G = {}; for (const n in HALT) { const h = HALT[n], G = this.G[n] = { h }; if (h.o) { G.p = K(h.o); G.q = basis(h.v, h.h); if (h.om) G.p.sub(K(h.om).applyQuaternion(G.q)); } for (const s of ['L', 'R']) if (h[s]) G[s] = this.griff(s, h[s], h.form); }
  }
  griff(s, d, form) {
    const H = this.H[s]; if (d.hand) return { p: K(d.hand.p), T: K(d.hand.T), F: K(d.hand.F), fi: locker(d.k, d.d), sh: d.sh, el: d.el };
    const n = K(d.n).normalize(); let T, F; if (d.f) { F = K(d.f).normalize(); n.addScaledVector(F, -n.dot(F)).normalize(); T = s === 'L' ? V().crossVectors(n, F) : V().crossVectors(F, n); } else { const a = K(d.a).normalize(); n.addScaledVector(a, -n.dot(a)).normalize(); const f = s === 'L' ? V().crossVectors(a, n) : V().crossVectors(n, a), w = (d.s || 0) * RAD; F = f.clone().multiplyScalar(Math.cos(w)).addScaledVector(a, Math.sin(w)); T = a.clone().multiplyScalar(Math.cos(w)).addScaledVector(f, -Math.sin(w)); }
    const p = K(d.g).addScaledVector(F, -.082).addScaledVector(n, -(d.q ?? 2.6) / 100); const G = { p, T, F, sh: d.sh, el: d.el }; G.fi = this.schliess(s, G, FORM[d.form || form], d.x || {}, d); return G;
  }
  // Ruhepunkt der Hand → Raum des Dings
  handZuDing(s, G) { const H = this.H[s], T = Md(G.T), F = Md(G.F), X = V().crossVectors(T, F), m = new THREE.Matrix4().makeBasis(T, F, X).multiply(H.inv), w = M(G.p); return (q) => { const v = q.clone().sub(H.w).applyMatrix4(m).add(w); return V(-v.x / 100, v.y / 100 + OY, -(v.z / 100 + OZ)); }; }
  schliess(s, G, sdf, fest, d) {
    const H = this.H[s], P = this.rig.P, zu = this.handZuDing(s, G), out = {}, Q = new THREE.Quaternion(); for (const f of FINGER) {
      if (fest[f]) { out[f] = fest[f]; continue; } if (f === 'thumb' && sdf) { out[f] = this.daumen(H, zu, sdf, d); continue; } const C = H.fing[f], th = f === 'thumb', p = [P[C[0].i], P[C[1].i], P[C[2].i], P[C[2].i + 1]], rad = (th ? [1.0, .92, .80] : f === 'pink' ? [.80, .70, .62] : [.92, .82, .70]).map((x) => x * .01 * (d.dick ?? 1)), rate = th ? [.45, .8, 1] : [1, 1.25, .8], lim = th ? [.75, 1.0, 1.25] : [1.6, 1.85, 1.2], a = [0, 0, 0], v = V(), z = V(); if (!sdf) { out[f] = [0, 0, 0]; continue; }
      // Glied i in der Haltung a: Punkte entlang des Knochens, kleinster Abstand zum Ding
      const lage = (q, i) => { v.copy(q); for (let k = i; k >= 0; k--) v.sub(p[k]).applyQuaternion(Q.setFromAxisAngle(C[k].ax, a[k])).add(p[k]); return v; };
      const ab = (i) => { let m = 1; for (let k = 1; k <= 5; k++) m = Math.min(m, sdf(zu(lage(z.lerpVectors(p[i], p[i + 1], k / 5), i).clone())) - rad[i]); return m; };
      let frei = 0; for (let n = 0; n < 140 && frei < 3; n++) { for (let i = 2; i >= frei; i--) if (ab(i) < 0) { frei = i + 1; break; } if (frei > 2) break; let fertig = 1; for (let i = frei; i < 3; i++) if (a[i] < lim[i]) { a[i] = Math.min(lim[i], a[i] + .022 * rate[i]); fertig = 0; } if (fertig) break; }
      out[f] = a;
    }
    return out;
  }
  // Der Daumen legt sich seitlich an: Neben dem Beugen schwenkt er an der Wurzel (4. Zahl). Gesucht ist die Haltung, in der seine vorderen zwei Glieder
  // außen auf dem Ding liegen und er dabei möglichst gestreckt bleibt. Nur beugen reicht nicht, dann greift er vorbei und rollt sich ein
  daumen(H, zu, sdf, d) {
    const P = this.rig.P, C = H.fing.thumb, p = [P[C[0].i], P[C[1].i], P[C[2].i], P[C[2].i + 1]], rad = [1.0, .92, .80].map((x) => x * .01 * (d.dick ?? 1)), Q = new THREE.Quaternion(), v = V(), z = V(), a = [0, 0, 0, 0];
    const kost = () => {
      let k = .10 * a[3] ** 2 + .06 * a[0] ** 2 + .05 * (a[1] - .15) ** 2 + .05 * (a[2] - .15) ** 2; for (let i = 0; i < 3; i++) for (let n = 1; n <= 4; n++) {
        v.copy(z.lerpVectors(p[i], p[i + 1], n / 4)); for (let j = i; j >= 0; j--) { v.sub(p[j]).applyQuaternion(Q.setFromAxisAngle(C[j].ax, a[j])); if (!j) v.applyQuaternion(Q.setFromAxisAngle(C[0].quer, a[3])); v.add(p[j]); }
        const g = (sdf(zu(v.clone())) - rad[i]) * 100; k += g < 0 ? g * g * (i ? 1.2 : .25) : i === 2 ? Math.min(g, 3) * .05 : i === 1 ? Math.min(g, 3) * .02 : 0;
      } return k;
    };
    let b = null, bk = 1e9; const probe = (q) => { for (let i = 0; i < 4; i++) a[i] = clamp(q[i], [-.35, -.1, -.1, -.8][i], [.7, .75, .8, .8][i]); const k = kost(); if (k < bk) { bk = k; b = [...a]; } };
    for (let s = -.8; s <= .81; s += .2) for (let i = -.3; i <= .61; i += .15) for (let j = 0; j <= .61; j += .2) probe([i, j, j * .8, s]);
    for (const w of [.1, .05, .025]) for (let n = 0; n < 3; n++) for (let i = 0; i < 4; i++) for (const e of [-w, w]) { const q = [...b]; q[i] += e; probe(q); } return b;
  }
  hold(n) { if (this.want !== n) this.want = n; }
  // kurze Bewegungen: name, Dauer
  play(n, d, o = {}) { this.act = { n, d, t: 0, ...o }; }
  // Griff im Raum des Dings + Lage des Dings → Haltung der Hand vor der Kamera
  an(G, p, q, u) { return { p: L(G.p.clone().applyQuaternion(q).add(p)), T: L(G.T.clone().applyQuaternion(q)), F: L(G.F.clone().applyQuaternion(q)), fi: G.fi, sh: G.sh, el: G.el, ...u }; }
  setz(s, t, k) { const c = this.H[s].cur, d = this.dt, S = t.sh || SCHULTER[s], E = t.el || ELLB[s], q = k < 0 ? (a, b) => b : (a, b) => damp(a, b, k, d); for (let i = 0; i < 3; i++) { c.p[i] = q(c.p[i], t.p[i]); c.T[i] = q(c.T[i], t.T[i]); c.F[i] = q(c.F[i], t.F[i]); c.sh[i] = q(c.sh[i], S[i]); c.el[i] = q(c.el[i], E[i]); } const kf = k < 0 ? 22 : k; for (const f of FINGER) for (let i = 0; i < (f === 'thumb' ? 4 : 3); i++) c.fi[f][i] = damp(c.fi[f][i] || 0, t.fi[f][i] || 0, kf, d); }
  loese(s) {
    const H = this.H[s], c = H.cur, rig = this.rig, T = Md(K(c.T)).normalize(), F = Md(K(c.F)); F.addScaledVector(T, -F.dot(T)).normalize(); const X = V().crossVectors(T, F), m = new THREE.Matrix4().makeBasis(T, F, X).multiply(H.inv), q = new THREE.Quaternion().setFromRotationMatrix(m), p = M(K(c.p)), E = rig.ik(s + '_arm', s + '_elbow', s + '_wrist', p, Md(K(c.el)), q, 1.3, M(K(c.sh)));
    // Unterarm mit der Hand mitdrehen (Elle und Speiche), sonst verdreht sich der Ärmel am Handgelenk
    const ib = rig.ix[s + '_elbow'], B = rig.M[ib], a = V().subVectors(p, E).normalize(), t0 = H.T.clone().transformDirection(B), t1 = T.clone(); t0.addScaledVector(a, -t0.dot(a)); t1.addScaledVector(a, -t1.dot(a)); if (t0.lengthSq() > 1e-4 && t1.lengthSq() > 1e-4) { t0.normalize(); t1.normalize(); const w = Math.atan2(V().crossVectors(t0, t1).dot(a), t0.dot(t1)) * .9; B.premultiply(new THREE.Matrix4().makeTranslation(E.x, E.y, E.z).multiply(new THREE.Matrix4().makeRotationAxis(a, w)).multiply(new THREE.Matrix4().makeTranslation(-E.x, -E.y, -E.z))); }
    for (const f of FINGER) H.fing[f].forEach((j, i) => { q.setFromAxisAngle(j.ax, c.fi[f][i]); if (j.quer && c.fi[f][3]) q.premultiply(q2.setFromAxisAngle(j.quer, c.fi[f][3])); rig.rot(j.i, q); });
  }
  // Ding fest an der Hand: Lage des Dings aus der wirklichen Haltung der Hand (nach dem Strecken des Arms)
  haeng(s, O, G) { const H = this.H[s], c = H.cur, T = K(c.T).normalize(), F = K(c.F); F.addScaledVector(T, -F.dot(T)).normalize(); const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(T, F, V().crossVectors(T, F)).multiply(new THREE.Matrix4().makeBasis(G.T, G.F, V().crossVectors(G.T, G.F)).transpose())); const w = H.w.clone().applyMatrix4(this.rig.M[this.rig.ix[s + '_wrist']]); O.quaternion.copy(q); O.position.set(-w.x / 100, w.y / 100 + OY, -(w.z / 100 + OZ)).sub(G.p.clone().applyQuaternion(q)); }
  // kleine Dinge zwischen den Fingern: Versatz entlang T, F, N der Hand (Meter)
  klemm(s, O, off, rot) { const H = this.H[s], W = this.rig.M[this.rig.ix[s + '_wrist']], p = H.grip.clone().addScaledVector(H.T, off[0] * 100).addScaledVector(H.F, off[1] * 100).addScaledVector(H.N, off[2] * 100).applyMatrix4(W), b = new THREE.Matrix4().makeBasis(H.N, H.T, V().crossVectors(H.N, H.T)), m = new THREE.Matrix4().extractRotation(W).multiply(b); O.position.copy(p).applyMatrix4(this.arm.matrix); O.quaternion.copy(this.arm.quaternion).multiply(new THREE.Quaternion().setFromRotationMatrix(m)); if (rot) O.quaternion.multiply(rot); }
  // Mündung der Flinte in der Welt, dort wo man sie im Bild sieht
  muendung(out) { const f = this.vf || 1, c = this.g.camera; return out.set(this.muend.x * f, this.muend.y * f, this.muend.z).applyQuaternion(c.quaternion).add(c.position); }
  update(dt, S = {}) { // S: {move, run, dx, dy, aim}
    this.dt = dt; const zeit = this.t += dt, I = this.it, cam = this.g.camera, hoch = cam.aspect < 1; this.o.visible = this.visible; if (!this.visible) return;
    // eigener Blickwinkel für die Hände; im Hochformat rücken die Dinge zur Mitte
    this.vf = this.g.U.uVF.value = Math.tan(cam.fov * RAD / 2) / Math.tan((hoch ? 72 : 50) * RAD / 2); const eng = this.eng = hoch ? .66 : 1;
    this.bobA = damp(this.bobA, S.move || 0, 8, dt); this.bob += dt * (S.run ? 11.5 : 7.6) * (S.move > .1 ? 1 : 0); this.lauf_ = damp(this.lauf_, S.run ? 1 : 0, 9, dt);
    // Wechsel: senken, tauschen, heben
    if (this.now !== this.want) { this.up -= dt * 4.6; if (this.up <= 0) { this.up = 0; this.now = this.want; } } else this.up = Math.min(1, this.up + dt * 3.6); const e = easeIO(this.up), dn = (1 - e) * -.34, N = this.now, W = this.G[N], h = W?.h || {}; this.lampW = damp(this.lampW, this.lamp && !h.L && N !== 'steuer' ? 1 : 0, 9, dt);
    const b = this.bobA, r = this.lauf_, bs = Math.sin(this.bob * .5); this.sway.x = damp(this.sway.x, clamp(-(S.dx || 0) * .0011, -.05, .05), 9, dt); this.sway.y = damp(this.sway.y, clamp((S.dy || 0) * .0010, -.04, .04), 9, dt); this.recoil = damp(this.recoil, 0, 9, dt);
    this.o.position.set(this.sway.x + bs * .012 * b * (1 + r), this.sway.y - Math.abs(bs) * .014 * b * (1 + r * 1.3) + Math.sin(zeit * 1.5) * .0025 - r * .015 + this.low, 0); this.o.rotation.set(this.sway.y * .6, this.sway.x * .9, bs * .01 * b, 'YXZ');
    const A = this.act; let at = 0; if (A) { A.t += dt; at = clamp(A.t / A.d); if (A.t >= A.d) { this.act = null; A.end?.(); if (A.n === 'wurf' && this.now === 'kokos') this.up = 0; } }
    // Ziel für jede Hand: Ruhe unter dem Bild, sonst Griff am Ding
    let tl = { ...RUHE.L, fi: this.ruheF ??= locker(.35, .3) }, tr = { ...RUHE.R, fi: this.ruheF }, fest = 0; const weg = (g) => ({ p: V(g.p.x * eng, g.p.y + dn, g.p.z), q: g.q.clone() });
    if (this.lampW > .01) { const g = this.G.lampe, l = g.p.clone(); l.x *= eng; l.y -= .34 * (1 - easeIO(this.lampW)); tl = this.an(g.L, l, g.q); }
    let P = null; if (W?.p) { P = weg(W);
      if (N === 'flinte') { // Waffe: Lage zuerst, beide Hände daran
        const rc = this.recoil, ai = this.aim = damp(this.aim, S.aim ? 1 : 0, 11, dt), lauf = r * (1 - ai) * (A?.n === 'laden' ? 0 : 1), la = A?.n === 'laden' ? ss(0, .12, at) * (1 - ss(.88, 1, at)) : 0, D = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ'));
        P.p.lerp(V(0, -.0985 + dn, -.055), ai); P.q.slerp(new THREE.Quaternion(), ai); P.p.add(V(-.045 * la * eng, .035 * la - .02 * lauf - rc * .012, rc * .075 - .02 * lauf)); P.q.multiply(D(rc * .16 + dn * 1.4 + la * .16 - lauf * .10, lauf * .62 + la * .10, -la * .75 + lauf * .22 + rc * .03)); fest = 1;
        tr = this.an(W.R, P.p, P.q, ai > .3 ? { sh: [.26, -.42, -.22], el: [1, -.8, 0] } : null); if (this.trig) tr = { ...tr, fi: { ...tr.fi, point: [.55, .85, .5] } }; const pu = this.pump, L_ = { ...W.L, p: W.L.p.clone().add(V(0, 0, pu * .085)) }; tl = this.an(L_, P.p, P.q, ai > .3 ? { sh: [-.26, -.36, .10] } : null); I.flinte.m.parts.pumpe?.forEach((m) => { m.position.x = -pu * .085; });
        this.muend.copy(I.flinte.lauf).applyQuaternion(P.q).add(P.p);
      } else {
        if (N === 'kanister') this.dreh(P, W, new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.sin(this.bob * .5) * .10 * b, 0, Math.sin(this.bob * .5 + .6) * .07 * b)));
        if (W.L && W.R) { fest = 1; tl = this.an(W.L, P.p, P.q); tr = this.an(W.R, P.p, P.q); } else if (W.R) tr = this.an(W.R, P.p, P.q); else tl = this.an(W.L, P.p, P.q); } } else if (W?.R) tr = { p: [W.R.p.x, W.R.p.y + dn, -W.R.p.z], T: L(W.R.T), F: L(W.R.F), fi: W.R.fi };
    if (N !== 'flinte') this.aim = 0;
    if (A) [tl, tr, fest] = this.bewegung(A, at, tl, tr, fest, P, W, eng);
    const k = A ? 26 : 16; for (const [s, t] of [['L', tl], ['R', tr]]) this.setz(s, t, fest && !(A && A.uebergang > at) ? -1 : k);
    const rig = this.rig; rig.begin(); rig.root.identity(); this.loese('L'); this.loese('R'); rig.end();
    // Dinge anhängen
    for (const n in I) I[n].visible = false; const vis = this.up > .02; this.band.visible = false;
    if (this.lampW > .03 && !h.L) { I.lampe.visible = true; this.haeng('L', I.lampe, this.G.lampe.L); }
    if (vis && P && I[N]) { const O = I[N]; O.visible = !(A?.n === 'wurf' && at > .36); if (fest) { O.position.copy(P.p); O.quaternion.copy(P.q); } else this.haeng(W.R ? 'R' : 'L', O, W.R || W.L); if (N === 'flinte' && this.lamp) { I.lampe.visible = this.band.visible = true; I.lampe.quaternion.copy(P.q); I.lampe.position.copy(V(-.034, .060, -.645).applyQuaternion(P.q)).add(P.p); } }
    if (A?.n === 'feuer' && at > .1 && at < .95) { I.feuerzeug.visible = true; this.klemm('R', I.feuerzeug, [.035, -.01, .004]); }
    if (A?.n === 'laden' && this.huel) { I.patrone.visible = true; this.klemm('L', I.patrone, [.045, .060, .012], this.qP ??= new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 1.2, 0))); }
  }
  // Ding um den Punkt drehen, an dem es hängt (Achsen des Kameraraums)
  dreh(P, W, d) { const o = K(W.h.om), a = o.clone().applyQuaternion(P.q).add(P.p); P.q.premultiply(d); P.p.copy(a).sub(o.applyQuaternion(P.q)); }
  // ---------- Bewegungen: ändern die Ziele der Hände
  bewegung(A, q, tl, tr, fest, P, W, eng) {
    const x = (v) => v * eng; switch (A.n) {
      case 'wurf': { const w = q < .38 ? ss(0, .38, q) : 1, f = q < .38 ? 0 : easeOut(clamp((q - .38) / .3)); tr = { p: [x(mix(mix(.17, .22, w), .08, f)), mix(mix(-.24, .06, w), -.14, f), mix(mix(.40, .20, w), .62, f)], T: [-.75, .60, .2 - w * .5 + f * .6], F: [-.15, .75 - f * 1.0, .45 + f * .7], fi: locker(mix(.42, .12, f), mix(.35, .1, f)) }; fest = 0; break; }
      case 'nimm': { const f = Math.sin(q * Math.PI); tr = { p: [x(mix(.22, .09, f)), mix(-.42, -.15, f), mix(.24, .55, f)], T: [-.72, .66, -.05], F: [-.22, .10, 1], fi: locker(mix(.15, .95, ss(.35, .62, q)), .45) }; fest = 0; break; }
      case 'schlag': { const f = q < .4 ? -ss(0, .4, q) : mix(-1, 1, easeOut(clamp((q - .4) / .18))) * (1 - ss(.7, 1, q)); tr = { p: [x(.13), -.14 + (f < 0 ? -f * .10 : -f * .03), .40 + f * .16], T: [-.72, .66, .1], F: [-.25, .12, 1], fi: locker(1.15, .9) }; fest = 0; break; }
      case 'zieh': { const f = q < .3 ? 0 : q < .5 ? easeOut((q - .3) / .2) : 1 - ss(.5, 1, q); if (P) { const p = P.p.clone().add(V(f * .10 * eng, f * .06, f * .20)); tr = this.an(W.R, p, P.q); } break; }
      case 'kleb': { const w = q * TAU * 2.5, c = Math.cos(w), s = Math.sin(w); if (P) tr = this.an(W.R, P.p.clone().add(V((c * .06 - .07) * eng, s * .055 + .03, -.06)), P.q.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(s * .25, 0, c * .3)))); tl = { p: [x(-.125), -.185, .46], T: [.30, .85, .10], F: [.50, .05, .86], fi: locker(.45, .4) }; break; }
      case 'giess': { if (P && this.now === 'kanister') { const w = ss(0, .18, q) * (1 - ss(.9, 1, q)); P.p.add(V(-.07 * w * eng, .15 * w, -.12 * w)); this.dreh(P, W, new THREE.Quaternion().setFromEuler(new THREE.Euler(.18 * w, 0, (1.05 + Math.sin(this.t * 5) * .04) * w))); tr = this.an(W.R, P.p, P.q); } break; }
      case 'schau': { const f = Math.sin(clamp(q * 1.2) * Math.PI), g = Math.sin(this.t * 9) * .02 * f; tr = { p: [x(mix(.2, .085, f)), mix(-.46, -.125, f) + g * 1.6, .40 + g], T: [-.45, .80, .3], F: [-.40, -.45, .85], fi: locker(.55, .3) }; tl = { p: [x(mix(-.2, -.085, f)), mix(-.46, -.135, f) - g * 1.6, .40 - g], T: [.45, .80, .3], F: [.40, -.45, .85], fi: locker(.55, .3) }; fest = 0; break; }
      case 'feuer': { const f = ss(0, .25, q) * (1 - ss(.85, 1, q)); tr = { p: [x(mix(.22, .11, f)), mix(-.42, -.19, f), mix(.24, .46, f)], T: [-.30, .92, .1], F: [-.62, .12, .78], fi: { ...locker(1.1, .4), thumb: [.15, .35, .25] } }; fest = 0; break; }
      case 'laden': { // Patronen einzeln von unten einschieben
        const n = A.k || 1, u = clamp((q * A.d - .15) / .48, 0, n) % 1, aktiv = q * A.d > .12 && q * A.d < .15 + n * .48, w = u < .30 ? 1 - ss(0, .28, u) : ss(.30, .66, u), s = ss(.66, .84, u) * (1 - ss(.88, 1, u)); this.huel = aktiv && u > .30 && u < .84; if (!P || !aktiv) break;
        const G = this.ladeG ??= (() => { const F = V(.30, .42, -.86).normalize(), n0 = V(.10, .90, .42); n0.addScaledVector(F, -n0.dot(F)).normalize(); return { T: V().crossVectors(n0, F), F, p: V(0, 0, 0), fi: { point: [.70, .75, .35], middle: [.95, .90, .45], ring: [1.25, 1.25, .7], pink: [1.35, 1.25, .7], thumb: [.35, .30, .25] } }; })();
        G.p.set(-.045, -.115 - (1 - w) * .20, -.035 - s * .045 + (1 - w) * .06); tl = { ...this.an(G, P.p, P.q), sh: [-.19, -.34, .05], el: [-.7, -.9, 0] }; break; }
    }
    return [tl, tr, fest];
  }
}
