// Gegenstände und Mechaniken in der Welt: Türen, Telefone, Spinde, Zettel, Fernseher, Fundsachen, Aufzug.
import * as THREE from '../lib/three.module.min.js';
import { P, canvasTex, SCREEN_F, VERT } from './props.js';
import { Kit, lin } from './kit.js';
import { W } from './world.js';
import { Sicht } from './sicht.js';
import { txt } from './text.js';
import { VERT as VERT_W } from './materials.js';
const V = THREE.Vector3;
const near2 = (a) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));

export class Ents {
  constructor(g) { this.g = g; this.group = new THREE.Group(); g.gfx.scene.add(this.group); this.sicht = new Sicht(); this.reset(); }
  reset() {
    for (const m of this.group.children.slice()) this.group.remove(m); for (const m of this.own || []) m.dispose?.(); this.own = [];
    this.things = []; this.acts = []; this.doors = []; this.phones = []; this.lockers = []; this.notes = []; this.tvs = []; this.fly = []; this.puffs = []; this.tick = []; this.pls = []; this.many = []; this.picks = []; this.ck = null; this.keypad = null; this.lift = null; this.inst = {};
    const m = this.g.gfx.mats, k = (o) => { const q = m.prop(o); this.own.push(q); return q; };
    this.M = { v: k({ vcol: true, rough: .5, spec: .7 }), vi: k({ vcol: true, rough: .5, spec: .7, inst: true }), hold: k({ vcol: true, rough: .5, spec: .7, aoK: 0 }), glass: k({ vcol: true, rough: .5, spec: 2.2, aoK: .3 }) };
  }
  canvas(w, h, f) { const t = canvasTex(w, h, f); this.own.push(t); return t; }
  mat(o) { const q = this.g.gfx.mats.prop(o); this.own.push(q); return q; }
  // Objekt in die Welt stellen; wird jeden Frame an die Kamera-Kachel gelegt
  add(geo, mat, x, y, z, ry = 0, o = {}) { const mesh = geo.isObject3D ? geo : new THREE.Mesh(geo, mat); mesh.position.set(x, y, z); mesh.rotation.set(o.rx || 0, ry, o.rz || 0, 'YXZ'); if (o.order) mesh.renderOrder = o.order; const e = { mesh, x, z, far: o.far || 40, show: true }; this.group.add(mesh); this.things.push(e); return e; }
  drop(e) { this.group.remove(e.mesh); const i = this.things.indexOf(e); if (i >= 0) this.things.splice(i, 1); }
  instanced(geo, mat, L) { if (!L.length) return null; const im = new THREE.InstancedMesh(geo, mat, L.length), q = new THREE.Object3D(); L.forEach((p, i) => { q.position.set(p.x, p.y || 0, p.z); q.rotation.set(p.rx || 0, p.ry || 0, p.rz || 0, 'YXZ'); q.scale.setScalar(p.s || 1); q.updateMatrix(); im.setMatrixAt(i, q.matrix); }); im.frustumCulled = false; im.renderOrder = 2; this.group.add(im); if (L.length > 3) { geo.computeBoundingSphere(); const b = geo.boundingSphere; this.many.push({ im, m: im.instanceMatrix.array.slice(), p: L.flatMap((p) => [p.x, p.z]), r: (b.center.length() + b.radius) * Math.max(...L.map((p) => p.s || 1)) + .6 }); } return im; }
  // Von den vielen gleichen Teilen nur die zeichnen, die im Blickfeld liegen
  cull(c) {
    const w = this.g.world, e = c.matrixWorld.elements, x = e[12], z = e[14], up = Math.abs(e[9]), l = Math.hypot(e[8], e[10]) || 1e-4, fx = -e[8] / l, fz = -e[10] / l, tv = Math.tan(c.fov * Math.PI / 360), q = l - tv * up, H = q < .05 ? Math.PI : Math.min(Math.PI, Math.atan2(tv * c.aspect, q) + .16), k = this.ck, s = this.verdeckt(c, x, z);
    if (k && k.c === c && k.v === s.v && Math.abs(k.H - H) < .04 && k.fx * fx + k.fz * fz > .9985 && Math.hypot(x - k.x, z - k.z) < .4) return; this.ck = { c, x, z, fx, fz, H, v: s.v }; const ch = Math.cos(H), sh = Math.sin(H), all = H > 3.1;
    for (const { im, m, p, r } of this.many) { const a = im.instanceMatrix.array; let n = 0; for (let i = 0; i < p.length; i += 2) { const dx = w.d(x, p[i]), dz = w.d(z, p[i + 1]); if (!all && Math.abs(dx * fz - dz * fx) * ch - (dx * fx + dz * fz) * sh > r) continue; if (!s.da(p[i], p[i + 1], r - .6)) continue; const o = i * 8, t = n * 16; for (let j = 0; j < 16; j++) a[t + j] = m[o + j]; n++; } im.count = n; if (n) { im.instanceMatrix.clearUpdateRanges(); im.instanceMatrix.addUpdateRange(0, n * 16); im.instanceMatrix.needsUpdate = true; } }
  }
  // Was ganz hinter Wänden liegt, gar nicht erst zeichnen: Wandstücke und einzelne Dinge. Im Innenhof (Fenster, offene Wände) bleibt alles an
  verdeckt(c, x, z) {
    const g = this.g, w = g.world, s = this.sicht; s.neu(w, g.field, x, c.matrixWorld.elements[13], z, g.gfx.theme?.wall.t === 4 || this.ohneV); for (const [k, m] of w.chunks) m.visible = s.stueck(k);
    for (const e of this.things) { const m = e.mesh; if (!m.visible || !m.isMesh || m.isSkinnedMesh || m.children.length || m.material.vertexShader !== VERT_W) continue; if (e.sv !== s.v || e.sx !== e.x || e.sz !== e.z) { if (e.sr === undefined || e.sg !== m.geometry) { const q = m.geometry; if (!q.boundingSphere) q.computeBoundingSphere(); const b = q.boundingSphere, k = Math.max(m.scale.x, m.scale.y, m.scale.z); e.sg = q; e.sr = (b.center.length() + b.radius) * k + .05; } e.sv = s.v; e.sx = e.x; e.sz = e.z; e.so = s.da(e.x, e.z, e.sr); } if (!e.so) m.visible = false; }
    return s;
  }
  act(o) { const a = Object.defineProperties({ r: .3, reach: 1.9, label: '', on: () => true }, Object.getOwnPropertyDescriptors(o)); // Beschriftungen mit get bleiben lebendig
    this.acts.push(a); return a; }
  unact(a) { const i = this.acts.indexOf(a); if (i >= 0) this.acts.splice(i, 1); }
  // Punktlicht (max. 6 gleichzeitig, das nächste gewinnt)
  light(x, y, z, r, c) { const l = { x, y, z, r, c, k: 1 }; this.pls.push(l); return l; }
  dark(x, z, n) { return n; }

  // ---------- Wandplätze ----------
  // Seite s von Zelle (i,k): Punkt auf der Wandfläche, Blickrichtung in den Raum
  wall(i, k, s, along = 0, off = 0) { const w = this.g.world, C = w.C, t = w.T / 2, [cx, cz] = [(w.w(i) + .5) * C, (w.w(k) + .5) * C]; const n = [[-1, 0], [1, 0], [0, -1], [0, 1]][s], h = C / 2 - t - off; return { x: cx - n[0] * h + (s > 1 ? along : 0), z: cz - n[1] * h + (s < 2 ? along : 0), nx: n[0], nz: n[1], ry: Math.atan2(n[0], n[1]) }; }
  // Raumseite: Wandplatz Nummer p entlang der Seite
  roomWall(R, s, p, along = 0, off = 0) { const w = this.g.world; return this.wall(s === 0 ? R.i + R.a - 1 : s === 1 ? R.i : R.i + p, s === 2 ? R.k + R.b - 1 : s === 3 ? R.k : R.k + p, s, along, off); }

  // ---------- Türen ----------
  buildDoors(r, skip = () => false, pLeaf = .72, pOpen = .5) {
    const w = this.g.world, C = w.C, F = []; const mk = (i, k, d) => { const h = d === 3, x = h ? (i + .5) * C : i * C, z = h ? k * C : (k + .5) * C; if (skip(i, k, d)) return; const ry = h ? 0 : Math.PI / 2; F.push({ x, z, ry }); if (r.chance(pLeaf)) this.makeDoor({ x, z, ry, i, k, d, open: r.chance(pOpen) }); };
    for (let k = 0; k < w.N; k++) for (let i = 0; i < w.N; i++) { if (w.getH(i, k) === W.DOOR) mk(i, k, 3); if (w.getV(i, k) === W.DOOR) mk(i, k, 1); }
    this.instanced(P.doorFrame(), this.M.vi, F); return F.length;
  }
  makeDoor(o) {
    const w = this.g.world, s = Math.sin(o.ry), c = Math.cos(o.ry); const D = { ...o, nx: s, nz: c, a: 0, tgt: 0, dir: 1, locked: false, by: null, t: 0, bang: 0 };
    const hx = o.x - c * .445, hz = o.z + s * .445; D.hx = hx; D.hz = hz; D.e = this.add(o.geo || P.doorLeaf(), this.M.v, hx, 0, hz, o.ry, { far: 34 }); D.b = w.addBlocker({ x: o.x, z: o.z, hx: Math.abs(c) > .5 ? .5 : .035, hz: Math.abs(c) > .5 ? .035 : .5, on: !o.open });
    if (o.open) { D.dir = Math.random() < .5 ? 1 : -1; D.a = D.tgt = D.dir * (1.25 + Math.random() * .5); } D.e.mesh.rotation.y = o.ry + D.a;
    D.act = this.act({ x: o.x, y: 1.05, z: o.z, r: .5, tall: .8, reach: 2.1, get label() { return D.locked ? txt('Verschlossen') : D.open ? txt('Schließen') : txt('Öffnen'); }, use: () => this.toggleDoor(D) }); this.doors.push(D); return D;
  }
  sdfDoor(D) { const g = this.g; g.field.buildSdf(g.world.allRects(), { x: D.x, z: D.z, hx: .6, hz: .6 }); }
  openDoor(D, who, force) { if (D.open || D.locked) return; this.meld(D, 1, who, force); const w = this.g.world, sd = w.d(D.x, who.x) * D.nx + w.d(D.z, who.z) * D.nz; D.dir = sd > 0 ? 1 : -1; D.open = true; D.b.on = false; D.tgt = D.dir * (force ? 1.78 : 1.5); D.v = force ? 15 : 3.6; this.sdfDoor(D); this.g.audio.at(force ? 'slam' : D.heavy ? 'creak2' : 'door_open', D.x, 1.1, D.z, { vol: force ? 1.4 : .75, ref: force ? 3.5 : 1.8, rate: .94 + Math.random() * .12 }); if (force) this.g.dust?.(D.x, D.z); }
  closeDoor(D, by) { if (!D.open) return; this.meld(D, 0, null, false, by); D.open = false; D.closing = true; D.by = by; D.byT = this.g.t; D.tgt = 0; D.v = 5; this.g.audio.at(by === 'feder' ? 'creak2' : D.heavy ? 'heavy' : 'door_close', D.x, 1.1, D.z, { vol: D.heavy ? 1.2 : .75, ref: 1.8, rate: .94 + Math.random() * .12 }); }
  meld(D, o, q, f, b) { const mp = this.g.mp; if (!mp.an || mp.fern || (mp.lokal && !mp.halb)) return; mp.sende('tuer', { i: this.doors.indexOf(D), o, x: q?.x, z: q?.z, f: f ? 1 : 0, b, ...(b === 'house' ? { v: 14 } : {}) }); }
  toggleDoor(D) { const g = this.g, p = g.player; if (D.locked) { g.audio.at('door_locked', D.x, 1.05, D.z, { vol: .8 }); g.noise(D.x, D.z, 6, 'door'); g.hint(txt('Verschlossen.'), 1.6); return; } if (D.open) this.closeDoor(D, 'player'); else this.openDoor(D, p); g.noise(D.x, D.z, p.crouch ? 3 : 7, 'door'); }
  doorNear(x, z, r, tx, tz) { const w = this.g.world; let b = null, bd = r; for (const D of this.doors) { if (D.open) continue; const dx = w.d(x, D.x), dz = w.d(z, D.z), d = Math.hypot(dx, dz); if (d > bd) continue; if (tx !== undefined) { const a = -(dx * D.nx + dz * D.nz), e = w.d(D.x, tx) * D.nx + w.d(D.z, tz) * D.nz; if (a * e > 0) continue; } bd = d; b = D; } return b; }
  updDoors(dt) { const g = this.g, w = g.world, p = g.player; for (const D of this.doors) { if (Math.abs(D.a - D.tgt) > .001 || D.closing) {
        if (D.closing) { const block = (q) => q && w.dist(D.x, D.z, q.x, q.z) < .52; if (block(p) || (g.hunter.active && block(g.hunter))) { D.open = true; D.closing = false; D.tgt = D.dir * 1.5; continue; } }
        const k = 1 - Math.exp(-dt * D.v); D.a += (D.tgt - D.a) * k; if (D.v > 10 && !D.open) D.v = 5; if (D.closing && Math.abs(D.a) < .10) { D.closing = false; D.b.on = true; this.sdfDoor(D); if (D.by === 'feder') g.audio.at('heavy', D.x, 1.1, D.z, { vol: 1.2, ref: 2.5 }); }
        if (Math.abs(D.a - D.tgt) < .002) D.a = D.tgt; }
      let j = 0; if (D.bang > 0) { D.bang -= dt; j = Math.sin(g.t * 60) * .012 * Math.max(0, D.bang) * 4; } D.e.mesh.rotation.y = D.ry + D.a + j; } }

  // ---------- Spinde ----------
  locker(q) { // q: Wandplatz {x,z,nx,nz,ry} (Rückwand)
    const g = this.g, w = g.world, d = .30, x = w.wrap(q.x + q.nx * d), z = w.wrap(q.z + q.nz * d), s = Math.sin(q.ry), c = Math.cos(q.ry); const L = { x, z, ry: q.ry, nx: q.nx, nz: q.nz, a: 0, tgt: 0, body: this.add(P.locker(), this.M.v, x, 0, z, q.ry) };
    const lx = x - c * .303 + s * .288, lz = z + s * .303 + c * .288; L.door = this.add(P.lockerDoor(), this.M.v, lx, .05, lz, q.ry); const ax = Math.abs(q.nx) > .5; L.sol = w.addSolid({ x, z, hx: ax ? .29 : .31, hz: ax ? .31 : .29, h: 1.98 }); g.field.addContact(x, z, L.sol.hx, L.sol.hz, 0, .8, .2);
    L.act = this.act({ x: x + q.nx * .29, y: 1.25, z: z + q.nz * .29, r: .42, tall: .6, reach: 1.8, label: txt('Verstecken'), on: () => !g.player.hidden && !L.broken, use: () => g.hide(L) }); this.lockers.push(L); return L;
  }

  // ---------- Telefone ----------
  phone(q, kind, id) {
    const g = this.g, desk = kind === 'desk'; const s = Math.sin(q.ry), c = Math.cos(q.ry), T = { ...q, kind, id, state: 'idle', y: q.y ?? (desk ? .75 : 1.42), ringT: 0 }; T.x = g.world.wrap(q.x); T.z = g.world.wrap(q.z);
    T.body = this.add(desk ? P.phoneDesk() : P.phoneWall(), this.M.v, T.x, T.y, T.z, q.ry); const o = desk ? [0, .135, -.062] : [0, .078, .073]; T.ho = o; T.hs = this.add(P.handset(), this.M.v, T.x + s * o[2] + c * o[0], T.y + o[1], T.z + c * o[2] - s * o[0], q.ry, desk ? {} : { rx: Math.PI / 2 });
    const k = new Kit(), dc = lin('#23211f'); if (desk) k.coil([-.09, .02, .06], [-.10, .11, -.05], 16, .008, .0022, lin('#26231f'), .03); else k.coil([-.03, -.112, .035], [-.088, .068, .066], 26, .009, .0024, dc, .16); T.cord = this.add(k.build(), this.M.v, T.x, T.y, T.z, q.ry);
    T.light = this.light(T.x + s * .3, T.y + .1, T.z + c * .3, 2.6, [1.0, .16, .08]); T.light.k = 0;
    T.act = this.act({ x: T.x + q.nx * .06, y: T.y + (desk ? .08 : 0), z: T.z + q.nz * .06, r: .3, reach: 1.8, get label() { return T.state === 'talk' ? txt('Auflegen') : T.state === 'ring' ? txt('Abheben') : txt('Hörer abheben'); }, on: () => !T.mute && T.state !== 'belegt', use: () => g.usePhone(T) }); this.phones.push(T); return T;
  }
  ringO(T) { const n = this.g.level?.id === 'home'; T.rv = n ? .95 : 1.5; return { vol: T.rv * .5, ref: n ? 4 : 8, roll: .95, loop: true, max: 200, send: n ? .5 : .8 }; } // nah nicht ohrenbetäubend, weit weg gut zu orten
  ringPhone(T, on = true) { const g = this.g; if (on) { if (T.state === 'ring' || T.state === 'belegt') return; T.state = 'ring'; T.ringT = 0; T.loop = g.audio.at('ring', T.x, T.y, T.z, this.ringO(T)); } else { T.loop?.stop(.03); T.loop = null; T.light.k = 0; if (T.state === 'ring') T.state = 'idle'; } }
  updPhones(dt) { const g = this.g; for (const T of this.phones) { if (T.state === 'ring') { if (!T.loop?.live && g.audio.buf.ring && g.state !== 'dead') T.loop = g.audio.at('ring', T.x, T.y, T.z, this.ringO(T)); T.ringT += dt; T.loop?.set({ vol: T.rv * Math.min(1, .5 + T.loop.dist / 16) }); const on = (T.ringT % (g.audio.buf.ring?.duration || 4)) < 2; T.light.k = on ? .5 + .5 * Math.sin(T.ringT * 40) : 0; T.hs.mesh.position.y = T.y + T.ho[1] + (on ? Math.sin(T.ringT * 150) * .0015 : 0); T.nT = (T.nT || 0) - dt; if (T.nT < 0) { T.nT = 42; g.noise(T.x, T.z, 30, 'ring'); } } else T.light.k = 0; T.hs.show = T.cord.show = T.state !== 'talk' && T.state !== 'belegt'; } }

  // ---------- Fundsachen ----------
  pickup(kind, x, y, z, ry = Math.random() * 6.28) {
    const g = this.g, X = { kind, x: g.world.wrap(x), y, z: g.world.wrap(z) }, G = { battery: P.battery, water: P.bottle, beer: P.beer, tape: P.tape, fuse: P.fuse }[kind]; X.e = this.add(G(), kind === 'water' || kind === 'beer' ? this.M.glass : this.M.v, X.x, y, X.z, ry, { far: 16 }); if (y < .02) g.field.addContact(X.x, X.z, .04, .04, 0, .5, .08);
    X.act = this.act({ x: X.x, y: y + .06, z: X.z, r: .24, reach: 2.1, pick: true, label: { battery: txt('Batterien'), water: txt('Mandelwasser'), beer: txt('Leere Flasche'), tape: txt('Kassette'), fuse: txt('Sicherung') }[kind], use: () => { if (X.gone || g.take(kind, X) === false) return; this.weg(X); } }); X.nr = this.picks.push(X) - 1; return X;
  }
  weg(X) { if (X.gone) return; this.drop(X.e); this.unact(X.act); X.gone = true; }
  // Papier an der Wand oder am Boden
  note(q, y, id, o = {}) { const g = this.g; const t = g.noteTex(id), m = this.mat({ map: t, rough: .85, spec: .25, side: THREE.DoubleSide, aoK: .5 }); const w = o.w || .21, h = o.h || .297; const mesh = new THREE.PlaneGeometry(w, h); mesh.scale(1, 1, 1); const flat = o.flat, e = this.add(mesh, m, q.x + (q.nx || 0) * .006, y, q.z + (q.nz || 0) * .006, q.ry, flat ? { rx: -Math.PI / 2, far: 18 } : { rz: (Math.random() - .5) * .12, far: 20 }); const N = { id, e, x: q.x, z: q.z }; N.act = this.act({ x: q.x + (q.nx || 0) * .03, y, z: q.z + (q.nz || 0) * .03, r: .2, reach: 2.0, label: txt('Lesen'), use: () => g.readNote(id, N) }); this.notes.push(N); return N; }
  // Kreidepfeil an der Wand, zeigt in Richtung (dx,dz)
  arrow(q, dx, dz, y = 1.5, flach) { const t = this._ar || (this._ar = canvasTex(256, 128, (x) => { x.clearRect(0, 0, 256, 128); x.lineCap = 'round'; const L = (a, b, c, d, w) => { for (let i = 0; i < 46; i++) { const u = i / 46, v = (i + 1.6) / 46, j = () => (Math.random() - .5) * 5; if (Math.random() < .05) continue; x.strokeStyle = `rgba(${96 + Math.random() * 26},${12 + Math.random() * 12},10,1)`; x.lineWidth = w * (.75 + Math.random() * .5); x.beginPath(); x.moveTo(a + (c - a) * u + j(), b + (d - b) * u + j()); x.lineTo(a + (c - a) * v + j(), b + (d - b) * v + j()); x.stroke(); } }; L(22, 68, 226, 60, 11); L(228, 60, 172, 22, 10); L(228, 60, 178, 106, 10); })); const m = this.mat({ map: t, alphaTest: true, rough: .8, spec: .2, aoK: 0 }), s = dx * Math.cos(q.ry) - dz * Math.sin(q.ry); if (flach) return this.add(new THREE.PlaneGeometry(1.0, .5), m, q.x, y, q.z, Math.atan2(-dz, dx), { rx: -Math.PI / 2, far: 26 }); return this.add(new THREE.PlaneGeometry(.62, .31), m, q.x + q.nx * .004, y, q.z + q.nz * .004, q.ry, { rz: s >= 0 ? .04 : Math.PI + .04, far: 26 }); }
  // Fernseher mit Rekorder auf Rollwagen
  tv(x, z, ry) {
    const g = this.g, s = Math.sin(ry), c = Math.cos(ry), w = g.world; x = w.wrap(x); z = w.wrap(z); this.add(P.cart(), this.M.v, x, 0, z, ry); this.add(P.tv(), this.M.v, x, .79, z, ry); this.add(P.vcr(), this.M.v, x + s * .02, .46, z + c * .02, ry); w.addSolid({ x, z, hx: .38, hz: .27, rot: ry, h: 1.25 }); g.field.addContact(x, z, .36, .25, ry, .7, .2);
    const mat = g.gfx.mats.raw(VERT, SCREEN_F, { uMode: { value: 1 }, uBright: { value: 1.6 }, uImg: { value: null }, uTintS: { value: new V(.78, .92, 1.1) }, uFlip: { value: 1 }, uGain: { value: 1 } }, { UVS: 1 }); this.own.push(mat); const pl = new THREE.PlaneGeometry(.415, .315); this.add(pl, mat, x + s * .2225, .79 + .262, z + c * .2225, ry); const T = { x, z, ry, mat, mode: 1, l: this.light(x + s * .75, 1.1, z + c * .75, 5, [.62, .78, 1.0]) };
    T.loop = null; T.act = this.act({ x: x + s * .2, y: .52, z: z + c * .2, r: .34, reach: 1.9, get label() { return g.playing ? txt('Kassette läuft') : g.inv.tape.length > g.inv.seen.length ? txt('Kassette einlegen') : g.inv.tape.length ? txt('Kassette nochmal ansehen') : txt('Rekorder (keine Kassette)'); }, use: () => g.useVcr(T) }); this.tvs.push(T); return T;
  }

  // ---------- Codefeld und Aufzug ----------
  makeLift(i, k, d, o) { // Türkante des Aufzugs; d zeigt aus dem Aufzug hinaus
    const g = this.g, w = g.world, C = w.C; const h = d > 1, x = h ? (i + .5) * C : (d === 0 ? i + 1 : i) * C, z = h ? (d === 2 ? k + 1 : k) * C : (k + .5) * C, n = [[1, 0], [-1, 0], [0, 1], [0, -1]][d], ry = Math.atan2(n[0], n[1]), s = Math.sin(ry), c = Math.cos(ry);
    const L = { x: w.wrap(x), z: w.wrap(z), nx: n[0], nz: n[1], ry, k: 0, tgt: 0, i, kk: k, d, open: false }; this.add(P.liftFrame(), this.M.v, L.x, 0, L.z, ry); L.L = this.add(P.liftDoor(), this.M.v, L.x, 0, L.z, ry); L.R = this.add(P.liftDoor(), this.M.v, L.x, 0, L.z, ry); L.b = w.addBlocker({ x: L.x, z: L.z, hx: h ? .55 : .05, hz: h ? .05 : .55, on: true });
    L.c = c; L.s = s; L.set = (k) => { L.k = k; for (const [e, q] of [[L.L, -1], [L.R, 1]]) { const o = q * (.25 + .47 * k); e.x = w.wrap(L.x + c * o); e.z = w.wrap(L.z - s * o); } }; L.set(0); this.lift = L; return L;
  }
  makeKeypad(q, y = 1.32) {
    const g = this.g; const K = { ...q, y, code: '', msg: txt('CODE'), ok: false, bad: 0 }; this.add(P.keypad(), this.M.v, q.x, y, q.z, q.ry); const s = Math.sin(q.ry), c = Math.cos(q.ry);
    const t = canvasTex(256, 384, (x) => { x.clearRect(0, 0, 256, 384); x.fillStyle = '#1a1c1d'; x.font = 'bold 40px "Arial Narrow", Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; '123456789*0#'.split('').forEach((n, i) => { const cx = 128 + ((i % 3) - 1) * .0285 / .115 * 256, cy = 192 - (.022 - Math.floor(i / 3) * .0255) / .175 * 384; x.fillText(n, cx, cy + 2); }); }); const lm = this.mat({ map: t, rough: .4, spec: .5, alphaTest: true, aoK: 0 }); this.own.push(t); this.add(new THREE.PlaneGeometry(.115, .175), lm, q.x + s * .0352, y, q.z + c * .0352, q.ry, { far: 9 });
    K.cv = document.createElement('canvas'); K.cv.width = 256; K.cv.height = 96; K.tex = new THREE.CanvasTexture(K.cv); K.tex.colorSpace = THREE.NoColorSpace; const sm = this.mat({ map: null, emap: K.tex, emis: 2.4, tint: [.01, .02, .012], rough: .2, spec: 1, aoK: 0 }); this.own.push(K.tex); this.add(new THREE.PlaneGeometry(.082, .029), sm, q.x + s * .0316 , y + .058, q.z + c * .0316, q.ry, { far: 30 }); K.l = this.light(q.x + s * .2, y + .06, q.z + c * .2, 1.0, [.02, .10, .035]); K.l.k = .5;
    K.draw = () => { const x = K.cv.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 256, 96); const col = K.bad > 0 ? '#ff3a22' : '#46ff7a'; x.fillStyle = col; x.font = '64px VT323, monospace'; x.textAlign = 'center'; x.textBaseline = 'middle'; const s = K.ok ? txt('OFFEN') : K.bad > 0 ? txt('FALSCH') : (K.code + '____').slice(0, 4).split('').join(' '); x.fillText(s, 128, 52); K.tex.needsUpdate = true; K.l.c = K.bad > 0 ? [.2, .02, .012] : [.02, .10, .035]; }; K.draw();
    K.act = this.act({ x: q.x, y, z: q.z, r: .33, reach: 1.7, label: txt('Code eingeben'), on: () => !K.ok && g.state === 'play' && !g.kp, use: () => g.openKeypad(K) }); this.keypad = K; return K;
  }

  // Wurfgeschosse
  throwBottle(p, dir, v = 11.5) { const g = this.g, e = this.add(P.beer(), this.M.glass, p.x, p.y, p.z, 0, { far: 60 }); this.fly.push({ e, x: g.world.wrap(p.x), y: p.y, z: g.world.wrap(p.z), vx: dir.x * v, vy: dir.y * v + 1.6, vz: dir.z * v, t: 0 }); return this.fly[this.fly.length - 1]; }
  updFly(dt) { const g = this.g, w = g.world; for (const f of [...this.fly]) { let hit = null; for (let q = 0; q < 3 && !hit; q++) { const h = dt / 3; f.vy -= 9.8 * h; const nx = f.x + f.vx * h, ny = f.y + f.vy * h, nz = f.z + f.vz * h; f.t += h; if (g.level.bottle) { if (ny < .04 && g.level.bottle({ x: w.wrap(nx), y: ny, z: w.wrap(nz) })) { hit = 'water'; } else if (ny < .04 + g.level.floorAt(nx, nz)) hit = 'floor'; } else if (ny < .04) hit = 'floor'; else if (ny > w.H - .05) { f.vy = -Math.abs(f.vy) * .3; } else if (g.field.sdfAt(nx, nz) < .05) hit = 'wall'; if (!hit) { f.x = w.wrap(nx); f.y = ny; f.z = w.wrap(nz); } } f.e.x = f.x; f.e.z = f.z; f.e.mesh.position.y = f.y; f.e.mesh.rotation.set(f.t * 9, 0, f.t * 6);
      if (hit || f.t > 6) { this.drop(f.e); this.fly.splice(this.fly.indexOf(f), 1); if (hit === 'water') continue; g.audio.at(g.audio.pick('glass', 2), f.x, f.y, f.z, { vol: 1.3, ref: 3.2, send: .9 }); if (!f.fremd) g.noise(f.x, f.z, 19, 'bottle'); this.shards(f.x, hit === 'floor' ? (g.level.floorAt?.(f.x, f.z) || 0) : Math.max(.02, f.y), f.z); g.onBottle?.(f.x, f.z); } } }
  shards(x, y, z) { const k = new Kit(); for (let i = 0; i < 14; i++) { const a = Math.random() * 6.28, r = Math.random() * .4; k.push(Math.cos(a) * r, .004 + Math.random() * .01, Math.sin(a) * r, Math.random() * 3, Math.random() * 6, 0).box(.01 + Math.random() * .03, .003, .01 + Math.random() * .02, 0, 0, 0, lin('#4a2408'), .06, .0002).pop(); } const e = this.add(k.build(), this.M.glass, x, y < 0 ? y : 0, z, 0, { far: 14 }); if (this.puffs.push(e) > 8) this.drop(this.puffs.shift()); }

  // ---------- jeden Frame ----------
  update(dt) {
    const g = this.g, w = g.world, c = g.gfx.camera.position; this.updDoors(dt); this.updPhones(dt); this.updFly(dt);
    for (const L of this.lockers) if (Math.abs(L.a - L.tgt) > .001) { L.a += (L.tgt - L.a) * Math.min(1, dt * (L.v || 9)); L.door.mesh.rotation.y = L.ry - L.a; }
    if (this.lift && this.lift.k !== this.lift.tgt) { const L = this.lift, d = L.tgt - L.k, s = dt * (L.sp || .55); L.set(Math.abs(d) < s ? L.tgt : L.k + Math.sign(d) * s); }
    if (this.keypad?.bad > 0) { this.keypad.bad -= dt; if (this.keypad.bad <= 0) this.keypad.draw(); }
    for (const T of this.tvs) { const fl = T.mode === 1 ? .7 + .5 * Math.random() : .8 + .2 * Math.random(); T.l.k = T.mode ? fl * (T.bright || .8) : 0; }
    for (const f of this.tick) f(dt);
    this.place(c);
  }
  // Kacheln: alles an die Kopie neben der Kamera legen
  place(c) {
    const g = this.g, w = g.world; for (const e of this.things) { const x = w.near(e.x, c.x), z = w.near(e.z, c.z), d = Math.max(Math.abs(x - c.x), Math.abs(z - c.z)); const v = e.show && d < e.far; e.mesh.visible = v; if (v) { e.mesh.position.x = x; e.mesh.position.z = z; } }
    // Punktlichter: die 6 stärksten in der Nähe
    const L = []; for (const l of this.pls) { if (l.k <= .003) continue; const d = w.dist(c.x, c.z, l.x, l.z); if (d < 28) L.push([d / l.r, l]); } L.sort((a, b) => a[0] - b[0]); const U = g.gfx.U; for (let i = 0; i < 6; i++) { const q = L[i]?.[1]; if (q) { U.uPL.value[i].set(q.x, q.y, q.z, q.r); U.uPLc.value[i].set(q.c[0] * q.k, q.c[1] * q.k, q.c[2] * q.k); } else U.uPL.value[i].w = 0; }
  }
  // was wird gerade angeschaut?
  focus(cam, fwd) { const g = this.g, w = g.world; let best = null, bs = 1e9; for (const a of this.acts) { const dx = w.d(cam.x, a.x), dz = w.d(cam.z, a.z); const m = Math.max(2.6, a.reach + .35); if (Math.abs(dx) > m || Math.abs(dz) > m) continue; let y = a.y; if (a.tall) y = Math.max(y - a.tall, Math.min(y + a.tall, cam.y + fwd.y / (Math.hypot(fwd.x, fwd.z) || 1e-3) * Math.hypot(dx, dz))); /* Türen und Spinde sind hoch, nicht nur ein Punkt */ const dy = y - cam.y, d = Math.hypot(dx, dy, dz); if (d > a.reach + .35) continue; const t = dx * fwd.x + dy * fwd.y + dz * fwd.z; if (t < .05) continue; const px = dx - fwd.x * t, py = dy - fwd.y * t, pz = dz - fwd.z * t, off = Math.hypot(px, py, pz); const r = a.r * (a.pick ? 1.25 : 1); if (off > r) continue; if (!a.on()) continue; const h = Math.hypot(dx, dz); if (h > .4 && !g.field.clear2D(cam.x, cam.z, dx * (h - .22) / h, dz * (h - .22) / h, .01)) continue; const s = off / r + d * .22; if (s < bs) { bs = s; best = a; } } return best; }
}
export { near2 };
