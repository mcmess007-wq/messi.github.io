// Weltdaten: Raster mit dünnen Wänden auf den Zellkanten, endlos gekachelt (Torus).
import * as THREE from '../lib/three.module.min.js';

export const W = { NONE: 0, WALL: 1, DOOR: 2, OPEN: 3, HALF: 4 }; // Kantentypen
export const DOOR_H = 2.08, OPEN_H = 2.3, HALF_H = 1.06;

export function rng(seed) { let a = seed >>> 0; const f = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  f.int = (a, b) => a + Math.floor(f() * (b - a + 1)); f.pick = (l) => l[Math.floor(f() * l.length)]; f.range = (a, b) => a + (b - a) * f(); f.chance = (p) => f() < p; f.shuffle = (l) => { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(f() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; }; return f; }

export class World {
  constructor({ N = 84, C = 1.2, H = 2.8, T = .2, CH = 7, y0 = 0, OH = OPEN_H } = {}) {
    Object.assign(this, { N, C, H, T, CH, S: N * C, y0, OH }); // y0: Wandfuß (unter null im Schwimmbad), OH: Höhe offener Durchgänge
    this.hw = new Uint8Array(N * N); this.vw = new Uint8Array(N * N);   // hw: Wand auf z=k*C von x=i*C..(i+1)*C; vw: Wand auf x=i*C
    this.pillars = []; this.blockers = []; this.solids = []; this.res = new Uint8Array(N * N); // res: reservierte Zellen
    this.NL = N / 3; this.lights = []; this.group = new THREE.Group(); this.chunks = new Map();
  }
  w(i) { return ((i % this.N) + this.N) % this.N; }
  id(i, k) { return this.w(k) * this.N + this.w(i); }
  getH(i, k) { return this.hw[this.id(i, k)]; } getV(i, k) { return this.vw[this.id(i, k)]; }
  setH(i, k, n = 1, t = 1) { for (let a = 0; a < n; a++) this.hw[this.id(i + a, k)] = t; }
  setV(i, k, n = 1, t = 1) { for (let a = 0; a < n; a++) this.vw[this.id(i, k + a)] = t; }
  rect(i, k, w, d, t = 1) { this.setH(i, k, w, t); this.setH(i, k + d, w, t); this.setV(i, k, d, t); this.setV(i + w, k, d, t); }
  clearRect(i, k, w, d) { // innere Kanten löschen
    for (let b = 0; b < d; b++) for (let a = 0; a < w; a++) { if (b > 0) this.hw[this.id(i + a, k + b)] = 0; if (a > 0) this.vw[this.id(i + a, k + b)] = 0; }
  }
  reserve(i, k, w, d, v = 1) { for (let b = 0; b < d; b++) for (let a = 0; a < w; a++) this.res[this.id(i + a, k + b)] = v; }
  isFree(i, k, w, d) { for (let b = 0; b < d; b++) for (let a = 0; a < w; a++) if (this.res[this.id(i + a, k + b)]) return false; return true; }
  cellAt(x, z) { return [this.w(Math.floor(x / this.C)), this.w(Math.floor(z / this.C))]; }
  center(i, k) { return [(this.w(i) + .5) * this.C, (this.w(k) + .5) * this.C]; }
  // kürzester Versatz auf dem Torus
  d(a, b) { let v = b - a; const S = this.S; v -= S * Math.round(v / S); return v; }
  dist(x0, z0, x1, z1) { return Math.hypot(this.d(x0, x1), this.d(z0, z1)); }
  wrap(v) { return ((v % this.S) + this.S) % this.S; }
  near(v, c) { return v + this.S * Math.round((c - v) / this.S); }
  passable(t) { return t !== W.WALL && t !== W.HALF; }
  // Nachbarn: 0:+x 1:-x 2:+z 3:-z
  edge(i, k, d) { return d === 0 ? this.getV(i + 1, k) : d === 1 ? this.getV(i, k) : d === 2 ? this.getH(i, k + 1) : this.getH(i, k); }
  setEdge(i, k, d, t) { if (d === 0) this.setV(i + 1, k, 1, t); else if (d === 1) this.setV(i, k, 1, t); else if (d === 2) this.setH(i, k + 1, 1, t); else this.setH(i, k, 1, t); }

  flood(i0, k0) { const N = this.N, m = new Int32Array(N * N).fill(-1), q = [this.id(i0, k0)]; m[q[0]] = 0;
    for (let h = 0; h < q.length; h++) { const c = q[h], i = c % N, k = (c / N) | 0; for (let d = 0; d < 4; d++) { if (!this.passable(this.edge(i, k, d))) continue; const n = this.id(i + (d === 0) - (d === 1), k + (d === 2) - (d === 3)); if (m[n] < 0 && !(this.solidCell && this.solidCell[n])) { m[n] = m[c] + 1; q.push(n); } } } return m; }
  connect(r, i0, k0) { // alle Bereiche erreichbar machen
    const N = this.N;
    for (let g = 0; g < 4000; g++) {
      const m = this.flood(i0, k0); const cand = [];
      for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) { const a = m[k * N + i]; if (a >= 0 || (this.solidCell && this.solidCell[k * N + i])) continue; for (let d = 0; d < 4; d++) { const n = this.id(i + (d === 0) - (d === 1), k + (d === 2) - (d === 3)); if (m[n] >= 0 && this.res[k * N + i] !== 2 && this.res[n] !== 2) cand.push([i, k, d]); } }
      if (!cand.length) return; const [i, k, d] = r.pick(cand); this.setEdge(i, k, d, r.chance(.4) ? W.OPEN : W.NONE); (this.holes = this.holes || new Set()).add(this.id(i, k)).add(this.id(i + (d === 0) - (d === 1), k + (d === 2) - (d === 3)));
    }
  }

  // liegt am Rand dieses Felds ein Durchgang? (dort darf nichts Großes stehen)
  nearDoor(i, k, a, b) { for (let v = -1; v <= b; v++) for (let u = -1; u <= a; u++) { if (this.holes?.has(this.id(i + u, k + v))) return true; for (let s = 0; s < 4; s++) { const e = this.edge(i + u, k + v, s); if (e === W.DOOR || e === W.OPEN) return true; } } return false; }

  // Rechtecke für Abstandsfeld und Kollision (volle Höhe) + halbhohe Hindernisse
  buildRects() {
    const { N, C, T } = this, R = [], L = [], t = T / 2;
    const run = (get, horiz) => {
      for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) {
        const ty = get(i, k); if (ty !== W.WALL && ty !== W.HALF) continue; if (i > 0 && get(i - 1, k) === ty) continue;
        let n = 1; while (i + n < N && get(i + n, k) === ty) n++;
        const c = (i + n / 2) * C, h = n * C / 2 + t, r = horiz ? { x: c, z: k * C, hx: h, hz: t } : { x: k * C, z: c, hx: t, hz: h };
        if (ty === W.WALL) R.push(r); else { r.h = HALF_H; L.push(r); }
      }
    };
    run((i, k) => this.getH(i, k), true); run((i, k) => this.getV(k, i), false);
    // Pfosten an Türkanten
    for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) {
      const h = this.getH(i, k), v = this.getV(i, k), j = .07;
      if (h === W.DOOR) R.push({ x: i * C + j, z: k * C, hx: j + .02, hz: t }, { x: (i + 1) * C - j, z: k * C, hx: j + .02, hz: t });
      if (v === W.DOOR) R.push({ x: i * C, z: k * C + j, hx: t, hz: j + .02 }, { x: i * C, z: (k + 1) * C - j, hx: t, hz: j + .02 });
    }
    for (const p of this.pillars) R.push({ x: p.x, z: p.z, hx: p.hx, hz: p.hz });
    this.rects = R; this.low = L; return R;
  }
  allRects() { return this.rects.concat(this.blockers.filter((b) => b.on !== false)); }

  // Kollisionsraster
  buildGrid() {
    const N = this.N; this.grid = Array.from({ length: N * N }, () => []);
    const add = (r) => { const a = Math.floor((r.x - r.hx - .35) / this.C), b = Math.floor((r.x + r.hx + .35) / this.C), c = Math.floor((r.z - r.hz - .35) / this.C), d = Math.floor((r.z + r.hz + .35) / this.C); for (let k = c; k <= d; k++) for (let i = a; i <= b; i++) this.grid[this.id(i, k)].push(r); };
    for (const r of this.rects) add(r); for (const r of this.low) add(r); for (const r of this.blockers) add(r); for (const r of this.solids) add(r); this._add = add;
  }
  addSolid(r) { this.solids.push(r); if (this.grid) this._add(r); return r; }
  addBlocker(r) { this.blockers.push(r); if (this.grid) this._add(r); return r; }
  removeFrom(list, r) { const i = this[list].indexOf(r); if (i >= 0) this[list].splice(i, 1); if (this.grid) for (const g of this.grid) { const j = g.indexOf(r); if (j >= 0) g.splice(j, 1); } }
  // Kreis gegen Rechtecke schieben. pos {x,z}
  collide(pos, rad, y = 0, height = 1.7) {
    for (let it = 0; it < 3; it++) {
      const [i, k] = this.cellAt(pos.x, pos.z); let hit = false;
      for (const r of this.grid[k * this.N + i]) {
        if (r.on === false || (r.h && y > r.h) || (r.y0 && y + height < r.y0)) continue;
        let dx = -this.d(pos.x, r.x), dz = -this.d(pos.z, r.z);
        if (r.rot) { const c = Math.cos(r.rot), s = Math.sin(r.rot), a = dx * c - dz * s, b = dx * s + dz * c; dx = a; dz = b; }
        const qx = Math.max(-r.hx, Math.min(r.hx, dx)), qz = Math.max(-r.hz, Math.min(r.hz, dz)); let nx = dx - qx, nz = dz - qz; const d = Math.hypot(nx, nz);
        let px = 0, pz = 0;
        if (d > 1e-5) { if (d >= rad) continue; const p = rad - d; px = nx / d * p; pz = nz / d * p; }
        else { const ex = r.hx - Math.abs(dx), ez = r.hz - Math.abs(dz); if (ex < ez) px = Math.sign(dx || 1) * (ex + rad); else pz = Math.sign(dz || 1) * (ez + rad); }
        if (r.rot) { const c = Math.cos(r.rot), s = Math.sin(r.rot), a = px * c + pz * s, b = -px * s + pz * c; px = a; pz = b; }
        pos.x += px; pos.z += pz; hit = true;
      }
      if (!hit) break;
    }
    pos.x = this.wrap(pos.x); pos.z = this.wrap(pos.z); return pos;
  }

  // ---------- Geometrie ----------
  ext(t) { return t === W.WALL ? [this.y0, this.H] : t === W.DOOR ? [DOOR_H, this.H] : t === W.OPEN ? [this.OH, this.H] : t === W.HALF ? [this.y0, HALF_H] : null; }
  nodeExt(i, k) {
    const e = [this.getH(i, k), this.getH(i - 1, k), this.getV(i, k), this.getV(i, k - 1)]; let lo = 9, hi = -1, full = false, o = false, h = false;
    for (const t of e) { if (t === W.WALL || t === W.DOOR) full = true; if (t === W.OPEN) o = true; if (t === W.HALF) h = true; }
    if (full || (o && h)) return [this.y0, this.H]; if (o) return [this.OH, this.H]; if (h) return [this.y0, HALF_H]; return null;
  }
  buildChunk(ci, ck) {
    const { C, T, CH, N, H } = this, t = T / 2, P = [], NN = [], I = [];
    const quad = (a, b, c, d, n) => { const s = P.length / 3; P.push(...a, ...b, ...c, ...d); for (let q = 0; q < 4; q++) NN.push(...n); I.push(s, s + 1, s + 2, s, s + 2, s + 3); };
    const i0 = ci * CH, k0 = ck * CH;
    // Seitenflächen entlang einer Achse; ax=0: Wände entlang x (Normale ±z), ax=1: entlang z (Normale ±x)
    for (let ax = 0; ax < 2; ax++) for (let l = 0; l < CH; l++) for (const s of [1, -1]) {
      const line = (ax ? i0 : k0) + l; let cur = null;
      const E = ax ? (a) => this.getV(line, a) : (a) => this.getH(a, line);
      const cross = ax ? (a) => (s > 0 ? this.getH(line, a) : this.getH(line - 1, a)) : (a) => (s > 0 ? this.getV(a, line) : this.getV(a, line - 1));
      const node = ax ? (a) => this.nodeExt(line, a) : (a) => this.nodeExt(a, line);
      const flush = () => { if (!cur) return; const [u0, u1, lo, hi] = cur, w = line * C + s * t;
        if (ax === 0) { if (s > 0) quad([u0, lo, w], [u1, lo, w], [u1, hi, w], [u0, hi, w], [0, 0, 1]); else quad([u1, lo, w], [u0, lo, w], [u0, hi, w], [u1, hi, w], [0, 0, -1]); }
        else { if (s > 0) quad([w, lo, u1], [w, lo, u0], [w, hi, u0], [w, hi, u1], [1, 0, 0]); else quad([w, lo, u0], [w, lo, u1], [w, hi, u1], [w, hi, u0], [-1, 0, 0]); } cur = null; };
      const push = (u0, u1, e) => { if (!e) { flush(); return; } if (cur && Math.abs(cur[1] - u0) < 1e-6 && cur[2] === e[0] && cur[3] === e[1]) cur[1] = u1; else { flush(); cur = [u0, u1, e[0], e[1]]; } };
      const b0 = ax ? k0 : i0;
      for (let a = b0; a < b0 + CH; a++) {
        // Knoten
        const ne = node(a); if (ne) { const c = this.ext(cross(a)); let e = ne; if (c) { if (c[0] <= ne[0] && c[1] >= ne[1]) e = null; else if (c[0] > ne[0] && c[1] >= ne[1]) e = [ne[0], Math.min(c[0], ne[1])]; else if (c[0] <= ne[0]) e = [Math.max(c[1], ne[0]), ne[1]]; if (e && e[1] - e[0] < .001) e = null; } push(a * C - t, a * C + t, e); } else push(0, 0, null);
        push(a * C + t, (a + 1) * C - t, this.ext(E(a)));
      }
      flush();
    }
    // waagrechte Flächen: Sturz-Unterseiten, Brüstungs-Oberseiten
    const cap = (x0, x1, z0, z1, e) => { if (!e) return; if (e[0] > 0) quad([x0, e[0], z0], [x1, e[0], z0], [x1, e[0], z1], [x0, e[0], z1], [0, -1, 0]); if (e[1] < H - .01) quad([x0, e[1], z1], [x1, e[1], z1], [x1, e[1], z0], [x0, e[1], z0], [0, 1, 0]); };
    for (let k = k0; k < k0 + CH; k++) for (let i = i0; i < i0 + CH; i++) {
      cap(i * C - t, i * C + t, k * C - t, k * C + t, this.nodeExt(i, k)); cap(i * C + t, (i + 1) * C - t, k * C - t, k * C + t, this.ext(this.getH(i, k))); cap(i * C - t, i * C + t, k * C + t, (k + 1) * C - t, this.ext(this.getV(i, k)));
    }
    for (const p of this.pillars) { if (Math.floor(this.wrap(p.x) / C / CH) !== ci || Math.floor(this.wrap(p.z) / C / CH) !== ck) continue; const { x, z, hx, hz } = p, h = H, b = this.y0;
      quad([x - hx, b, z + hz], [x + hx, b, z + hz], [x + hx, h, z + hz], [x - hx, h, z + hz], [0, 0, 1]); quad([x + hx, b, z - hz], [x - hx, b, z - hz], [x - hx, h, z - hz], [x + hx, h, z - hz], [0, 0, -1]);
      quad([x + hx, b, z + hz], [x + hx, b, z - hz], [x + hx, h, z - hz], [x + hx, h, z + hz], [1, 0, 0]); quad([x - hx, b, z - hz], [x - hx, b, z + hz], [x - hx, h, z + hz], [x - hx, h, z - hz], [-1, 0, 0]); }
    this.extraQuads?.(quad, i0, k0);
    if (!P.length) return null;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(NN, 3)); g.setIndex(I); g.computeBoundingSphere(); return g;
  }
  buildMeshes(mats) {
    this.mats = mats; const n = this.N / this.CH;
    for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) this.rebuildChunk(i, k);
    const big = new THREE.PlaneGeometry(this.S * 1.02, this.S * 1.02, 72, 72); big.rotateX(-Math.PI / 2);
    this.floor = new THREE.Mesh(big, mats.floor); this.floor.renderOrder = 5; this.floor.frustumCulled = false; this.group.add(this.floor);
    const c = new THREE.PlaneGeometry(this.S * 1.02, this.S * 1.02, 72, 72); c.rotateX(Math.PI / 2); this.ceil = new THREE.Mesh(c, mats.ceil); this.ceil.position.y = this.H; this.ceil.renderOrder = 6; this.ceil.frustumCulled = false; this.group.add(this.ceil);
    if (mats.water) { const q = (m, y, o) => { const e = new THREE.Mesh(big, m); e.position.y = y; e.renderOrder = o; e.frustumCulled = false; e.userData.shared = o > 7; this.group.add(e); return e; }; this.bottom = q(mats.bottom, this.y0, 5.5); this.water = q(mats.water, 0, 20); }
    // Leuchten
    const pg = new THREE.InstancedBufferGeometry(); const q = new THREE.PlaneGeometry(1, 1); q.rotateX(Math.PI / 2); pg.index = q.index; pg.setAttribute('position', q.attributes.position); pg.setAttribute('uv', q.attributes.uv);
    const L = this.lights, a = new Float32Array(L.length * 4); L.forEach((l, i) => a.set([l.x, l.z, l.rot, l.idx], i * 4)); pg.setAttribute('aL', new THREE.InstancedBufferAttribute(a, 4)); pg.instanceCount = L.length;
    this.panels = new THREE.Mesh(pg, mats.panel); this.panels.frustumCulled = false; this.panels.renderOrder = 4; this.group.add(this.panels);
  }
  rebuildChunk(i, k) {
    const n = this.N / this.CH; i = ((i % n) + n) % n; k = ((k % n) + n) % n; const key = k * n + i, old = this.chunks.get(key); if (old) { this.group.remove(old); old.geometry.dispose(); this.chunks.delete(key); }
    const g = this.buildChunk(i, k); if (!g) return; const m = new THREE.Mesh(g, this.mats.wall); m.userData.c = g.boundingSphere.center.clone(); m.renderOrder = 1; this.chunks.set(key, m); this.group.add(m);
  }
  // Kante ändern (Wände verschieben sich)
  changeEdge(i, k, d, t, field) {
    this.setEdge(i, k, d, t); this.buildRects(); this.buildGrid();
    const [x, z] = this.center(i, k), n = this.CH * this.C; const set = new Set();
    for (const ox of [-1, 0, 1]) for (const oz of [-1, 0, 1]) set.add(Math.floor(this.wrap(x + ox * this.C) / n) + ',' + Math.floor(this.wrap(z + oz * this.C) / n));
    for (const s of set) { const [a, b] = s.split(',').map(Number); this.rebuildChunk(a, b); }
    field.buildSdf(this.allRects(), { x, z, hx: this.C, hz: this.C });
  }
  // darf ein Möbel diese Zelle versperren, ohne dass Nachbarn getrennt werden?
  canBlock(i, k) {
    const nb = []; for (let d = 0; d < 4; d++) if (this.passable(this.edge(i, k, d))) nb.push([i + (d === 0) - (d === 1), k + (d === 2) - (d === 3), d]); if (!nb.length) return false; for (const n of nb) if (this.edge(i, k, n[2]) !== W.NONE) return false; if (nb.length === 1) return true;
    const me = this.id(i, k), seen = new Set([this.id(nb[0][0], nb[0][1])]), q = [[nb[0][0], nb[0][1]]]; for (let h = 0; h < q.length && h < 60; h++) { const [a, b] = q[h]; for (let d = 0; d < 4; d++) { if (!this.passable(this.edge(a, b, d))) continue; const c = a + (d === 0) - (d === 1), e = b + (d === 2) - (d === 3), id = this.id(c, e); if (id === me || seen.has(id) || Math.abs(c - i) > 2 || Math.abs(e - k) > 2 || (this.navBlock && this.navBlock[id])) continue; seen.add(id); q.push([c, e]); } }
    return nb.every((n) => seen.has(this.id(n[0], n[1])));
  }
  block(i, k) { (this.navBlock = this.navBlock || new Uint8Array(this.N * this.N))[this.id(i, k)] = 1; }
  place(cam) { // Kacheln um die Kamera legen
    for (const m of this.chunks.values()) { const c = m.userData.c; m.position.set(this.near(c.x, cam.x) - c.x, 0, this.near(c.z, cam.z) - c.z); }
    if (this.floor) { this.floor.position.x = this.ceil.position.x = cam.x; this.floor.position.z = this.ceil.position.z = cam.z; } if (this.water) { for (const m of [this.water, this.bottom]) { m.position.x = cam.x; m.position.z = cam.z; } }
  }

  // ---------- Möbel im Weg ----------
  hits(x, z, R) { // steht hier etwas Festes? Türen zählen nicht, die gehen auf
    const [i, k] = this.cellAt(this.wrap(x), this.wrap(z)); for (const r of this.grid[k * this.N + i]) { if (r.on !== undefined || (r.h && r.h < .35) || r.y0 > 1.9) continue; let dx = this.d(r.x, x), dz = this.d(r.z, z); if (r.rot) { const c = Math.cos(r.rot), s = Math.sin(r.rot), a = dx * c - dz * s; dz = dx * s + dz * c; dx = a; } if (Math.hypot(Math.max(0, Math.abs(dx) - r.hx), Math.max(0, Math.abs(dz) - r.hz)) < R) return true; } return false;
  }
  clr(x, z, dx, dz, R = .26) { const n = Math.ceil(Math.hypot(dx, dz) / .22); for (let i = 1; i <= n; i++) if (this.hits(x + dx * i / n, z + dz * i / n, R)) return false; return true; }
  nav() { // je Zelle mit Möbeln der Punkt, an dem man vorbeikommt; null, wenn keiner frei ist
    const key = this.solids.length; if (this._nk === key) return this._np; this._nk = key; const P = this._np = new Map(), C = this.C, o = [0, .15, -.15, .3, -.3, .44, -.44];
    for (const s of this.solids) { const e = .34, hx = s.rot ? Math.hypot(s.hx, s.hz) : s.hx, hz = s.rot ? hx : s.hz; for (let k = Math.floor((s.z - hz - e) / C); k <= Math.floor((s.z + hz + e) / C); k++) for (let i = Math.floor((s.x - hx - e) / C); i <= Math.floor((s.x + hx + e) / C); i++) { const id = this.id(i, k); if (P.has(id)) continue; const [x, z] = this.center(this.w(i), this.w(k)); let b = null, bd = 9; for (const u of o) for (const v of o) { const d = Math.hypot(u, v); if (d < bd && !this.hits(x + u, z + v, .29)) { bd = d; b = [this.wrap(x + u), this.wrap(z + v)]; } } P.set(id, b); } } return P;
  }

  // ---------- Wegfindung (A* auf Zellen) ----------
  path(x0, z0, x1, z1, maxN = 5000) {
    const N = this.N, [a, b] = this.cellAt(x0, z0), [c, d] = this.cellAt(x1, z1), s = b * N + a, g = d * N + c; if (s === g) return [[x1, z1]];
    const NP = this.grid ? this.nav() : new Map(), pt = (i) => NP.get(i) || this.center(i % N, (i / N) | 0); const G = this._g || (this._g = new Float32Array(N * N)), F = this._f || (this._f = new Int32Array(N * N)); G.fill(1e9); G[s] = 0; F[s] = -1;
    const hd = (i, k) => { let u = Math.abs(i - c), v = Math.abs(k - d); u = Math.min(u, N - u); v = Math.min(v, N - v); return u + v - .6 * Math.min(u, v); };
    const heap = [[hd(a, b), s]]; let n = 0, found = false;
    const push = (e) => { heap.push(e); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { let m = i, q = 2 * i + 1; if (q < heap.length && heap[q][0] < heap[m][0]) m = q; if (q + 1 < heap.length && heap[q + 1][0] < heap[m][0]) m = q + 1; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return t; };
    const free = (i, k, q) => this.passable(this.edge(i, k, q)) && !(this.navBlock && this.navBlock[this.id(i + (q === 0) - (q === 1), k + (q === 2) - (q === 3))] && this.id(i + (q === 0) - (q === 1), k + (q === 2) - (q === 3)) !== g);
    while (heap.length && n++ < maxN) {
      const [, cur] = pop(); if (cur === g) { found = true; break; } const i = cur % N, k = (cur / N) | 0, gc = G[cur];
      const e0 = free(i, k, 0), e1 = free(i, k, 1), e2 = free(i, k, 2), e3 = free(i, k, 3);
      const go = (ii, kk, w) => { const q = this.id(ii, kk); if (this.navCost) w += this.navCost[q]; if (NP.has(q) || NP.has(cur)) { if (NP.get(q) === null) w += 9; else { const A = pt(cur), B = pt(q); if (!this.clr(A[0], A[1], this.d(A[0], B[0]), this.d(A[1], B[1]))) w += 5; } } if (gc + w < G[q] - 1e-6) { G[q] = gc + w; F[q] = cur; push([gc + w + hd(this.w(ii), this.w(kk)), q]); } };
      if (e0) go(i + 1, k, 1); if (e1) go(i - 1, k, 1); if (e2) go(i, k + 1, 1); if (e3) go(i, k - 1, 1);
      if (e0 && e2 && free(i + 1, k, 2) && free(i, k + 1, 0)) go(i + 1, k + 1, 1.41); if (e0 && e3 && free(i + 1, k, 3) && free(i, k - 1, 0)) go(i + 1, k - 1, 1.41);
      if (e1 && e2 && free(i - 1, k, 2) && free(i, k + 1, 1)) go(i - 1, k + 1, 1.41); if (e1 && e3 && free(i - 1, k, 3) && free(i, k - 1, 1)) go(i - 1, k - 1, 1.41);
    }
    if (!found) return null; const o = []; let q = g; while (q !== s && q >= 0) { o.push(pt(q)); q = F[q]; } o.reverse(); if (o.length) o[o.length - 1] = [x1, z1]; return o;
  }
}
