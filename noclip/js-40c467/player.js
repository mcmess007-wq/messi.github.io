// Spieler: Bewegung, Ausdauer, Kamera in der Hand, Taschenlampe, Lautstärke der eigenen Schritte.
import * as THREE from '../lib/three.module.min.js';
const V = THREE.Vector3;
export class Player {
  constructor(g) { this.g = g; this.reset(0, 0, 0); this.R = .27; this.bat = 100; this.water = 0; this.bottles = 0; this.sanity = 100; this.flash = false; this.zoom = 0; }
  reset(x, z, yaw) { this.x = x; this.z = z; this.yaw = yaw; this.pitch = 0; this.vx = this.vz = 0; this.eye = 1.62; this.cr = 0; this.crouch = false; this.stam = 100; this.tired = 0; this.bobT = 0; this.stepD = 0; this.noise = 0; this.hidden = null; this.roll = 0; this.sy = yaw; this.sp = 0; this.shake = 0; this.fwd = 0; this.kick = 0; this.speed = 0; this.floorY = 0; this.lyaw = yaw; this.lpitch = 0; this.moveLock = 0; this.breath = 100; this.climb = null; this.clT = 0; this.dive = false; this.air = 100; this.grab = false; this.slide = 0; this.endless = false; this.look = yaw; this.dk = 0; this.back = 0; this.bs = 1; this.ba = 0; }
  update(dt, inp) {
    const g = this.g, w = g.world; const sens = .0021 * inp.sens * (1 - .62 * this.zoom); if (!this.lookLock) { this.yaw -= inp.dx * sens; this.pitch -= inp.dy * sens * (inp.invert ? -1 : 1); this.pitch = Math.max(-1.48, Math.min(1.48, this.pitch)); }
    if (this.hidden) { this.updHidden(dt, inp); return; }
    let [mx, my] = this.moveLock > 0 ? [0, 0] : inp.move(dt); this.moveLock = Math.max(0, this.moveLock - dt);
    if (inp.pressed('KeyC') && !(this.slide > 0)) { const l = Math.hypot(this.vx, this.vz) || 1; if (this.run && this.speed > 3 && !g.level?.ledges) this.dash(this.vx / l, this.vz / l); else if (g.level?.fl?.go) this.dash(-Math.sin(this.yaw), -Math.cos(this.yaw)); else this.crouch = !this.crouch; } const wantRun = (inp.down('ShiftLeft') || inp.down('ShiftRight') || inp.tRun) && my < -.2; if (this.slide > 0) this.sliding(dt); else if (wantRun && !this.wr && this.crouch) this.crouch = false; this.wr = wantRun; // nur neu gedrücktes Rennen steht auf, sonst ginge Ducken bei gehaltener Taste nicht
    const run = this.run = wantRun && !this.crouch && this.tired <= 0 && this.stam > 0 && !this.noRun; if (run) { if (!this.endless) this.stam -= dt * (g.adren > 0 ? this.dk || 8.5 : 13.5); if (this.stam <= 0) { this.tired = 2.6; g.onTired?.(); } } else this.stam = Math.min(100, this.stam + dt * (this.speed < .3 ? 17 : 11)); this.tired = Math.max(0, this.tired - dt);
    const bk = (run || this.slide > 0) && this.speed > 2 && (inp.down('KeyV') || inp.down('M1')); this.back += ((bk ? 1 : 0) - this.back) * Math.min(1, dt * (bk ? 8.5 : 11)); this.shoulder(dt, bk);
    const wet = g.level?.water ? Math.max(0, g.level.water(this.x, this.z)) : 0; const sp = (run ? 4.35 : this.crouch ? 1.15 : 2.15) * (this.tired > 0 ? .78 : 1) * (this.dive ? 1.35 : 1 - Math.min(.5, wet * .55)) * (my > .1 ? .75 : 1);
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), sl = this.slide > 0 ? 3.7 + 1.5 * this.slide : 0, tx = sl ? this.sdx * sl + mx * c * .8 : (mx * c + my * s) * sp, tz = sl ? this.sdz * sl - mx * s * .8 : (-mx * s + my * c) * sp, a = 1 - Math.exp(-dt * (run ? 7 : 10)); this.vx += (tx - this.vx) * a; this.vz += (tz - this.vz) * a;
    if (this.climb) { this.climbing(dt); return; }
    const px = this.x, pz = this.z; const n = Math.max(1, Math.ceil(Math.hypot(this.vx, this.vz) * dt / .12)); for (let i = 0; i < n; i++) { const p = { x: this.x + this.vx * dt / n, z: this.z + this.vz * dt / n }; w.collide(p, this.R, this.floorY, this.crouch ? 1.0 : 1.65); this.x = p.x; this.z = p.z; }
    if (g.level?.ledges) this.ledge(dt, px, pz, tx, tz);
    const mvx = w.d(px, this.x), mvz = w.d(pz, this.z), real = Math.hypot(mvx, mvz) / Math.max(dt, 1e-4); this.speed += (real - this.speed) * Math.min(1, dt * 12); if (real < Math.hypot(this.vx, this.vz) * .5) { this.vx = mvx / dt; this.vz = mvz / dt; }
    // Schritte
    const stride = run ? 1.18 : this.crouch ? .62 : .78; this.stepD += real * dt; this.bobT += real * dt / stride; if (this.stepD > stride) { this.stepD -= stride; g.onStep(run ? 2 : this.crouch ? 0 : 1, wet); this.kick = this.slide > 0 ? 0 : run ? .7 : .35; }
    this.noise = Math.max(0, this.noise - dt * 20);
    this.cr += ((this.crouch ? 1 : 0) - this.cr) * Math.min(1, dt * 9); const fy = g.level?.floorAt ? g.level.floorAt(this.x, this.z) : 0; this.floorY += (fy - this.floorY) * Math.min(1, dt * 10); this.eye = 1.62 + ((g.level?.crouchEye?.(this) ?? (this.slide > 0 ? .62 : .90)) - 1.62) * this.cr;
    this.lean = (this.lean || 0) + (-mx * .012 * Math.min(1, this.speed) - this.lean || 0) * Math.min(1, dt * 6);
  }
  // Blick über die Schulter: gerade nach hinten, oder auf den Verfolger, wenn er zu sehen ist
  shoulder(dt, bk) {
    const g = this.g, w = g.world, h = g.hunter; let m = 2.98, a = 0; if (!bk && this.back < .02) { this.ba = 0; return; }
    if (h.active) { const dx = w.d(this.x, h.x), dz = w.d(this.z, h.z), d = Math.hypot(dx, dz); a = Math.atan2(-dx, -dz) - this.yaw; a -= Math.PI * 2 * Math.round(a / (Math.PI * 2)); if (d > 16 || Math.abs(a) < 1.8 || !g.field.clear2D(this.x, this.z, dx, dz, .02)) a = 0; }
    if (!this.ba) { this.bs = a && Math.abs(a) < 2.8 ? Math.sign(a) : -this.bs; this.ba = m; } if (a) m = Math.sign(a) === this.bs ? Math.abs(a) : Math.min(3.6, Math.PI * 2 - Math.abs(a)); this.ba += (m - this.ba) * Math.min(1, dt * 7);
  }
  // Rutschen: aus dem Rennen heraus ducken. Endet erst, wenn über dem Kopf Platz ist
  dash(dx, dz) { this.slide = .8; this.sdx = dx; this.sdz = dz; this.g.onSlide?.(); }
  sliding(dt) { const w = this.g.world; this.crouch = true; this.slide -= dt; if (this.slide > 0) return; const q = { x: this.x, z: this.z }; w.collide(q, this.R, this.floorY, 1.65); if (w.dist(q.x, q.z, this.x, this.z) > .015) { this.slide = .06; return; } this.slide = 0; this.crouch = false; }
  // Beckenrand: hohe Kanten blocken, wer weiter dagegen drückt, klettert hinauf
  ledge(dt, px, pz, tx, tz) {
    const L = this.g.level, w = this.g.world, m = .24, up = (x, z) => L.floorAt(x, z) > this.floorY + .46; let h = null; const dx = w.d(px, this.x), dz = w.d(pz, this.z), sx = Math.sign(tx), sz = Math.sign(tz); if (sx && up(this.x + sx * m, pz)) { h = [sx, 0]; if (Math.sign(dx) === sx) this.x = px; } if (sz && up(this.x, this.z + sz * m)) { if (!h || Math.abs(tz) > Math.abs(tx)) h = [0, sz]; if (Math.sign(dz) === sz) this.z = pz; }
    if (h && tx * h[0] + tz * h[1] > .5) { this.clT = (this.clT || 0) + dt; if (this.clT > .14) { this.clT = 0; const x1 = this.x + h[0] * (m + .40), z1 = this.z + h[1] * (m + .40), c = { x: x1, z: z1 }; w.collide(c, this.R, L.floorAt(x1, z1), 1.65); if (w.dist(c.x, c.z, x1, z1) < .22) { this.climb = { t: 0, x: this.x, z: this.z, dx: w.d(this.x, c.x), dz: w.d(this.z, c.z), y: this.floorY, y1: L.floorAt(c.x, c.z) }; this.g.audio.play('wade', { vol: .4 })?.stop(.7); this.g.audio.play(this.g.audio.pick('stepC', 3), { vol: .5, send: .5 }); L.rip?.(this.x, this.z, .06); } } } else this.clT = 0;
  }
  climbing(dt) { const c = this.climb, w = this.g.world; c.t += dt / .62; const u = Math.min(1, c.t), a = Math.min(1, u / .62), b = Math.max(0, (u - .38) / .62), s = (v) => v * v * (3 - 2 * v); this.floorY = c.y + (c.y1 - c.y) * s(a); this.x = w.wrap(c.x + c.dx * s(b)); this.z = w.wrap(c.z + c.dz * s(b)); this.vx = this.vz = 0; this.speed = .8; this.kick = Math.max(this.kick, .3 * (1 - u)); if (u >= 1) { this.climb = null; this.g.onStep(1, 0); } }
  updHidden(dt, inp) { const h = this.hidden, w = this.g.world; const k = Math.min(1, dt * 7); this.x = w.wrap(this.x + w.d(this.x, h.x) * k); this.z = w.wrap(this.z + w.d(this.z, h.z) * k); this.eye += (1.60 - this.eye) * k; this.speed = 0; this.vx = this.vz = 0; let d = this.yaw - h.yaw; d -= Math.PI * 2 * Math.round(d / (Math.PI * 2)); const m = .85; h.t = (h.t || 0) + dt; if (h.t < .8) { this.yaw -= d * Math.min(1, dt * 9); this.pitch *= 1 - Math.min(1, dt * 6); } else if (Math.abs(d) > m) this.yaw = h.yaw + Math.sign(d) * (m + (Math.abs(d) - m) * Math.exp(-dt * 9)); this.pitch = Math.max(-.5, Math.min(.5, this.pitch)); this.stam = Math.min(100, this.stam + dt * 14); this.noise = 0; this.cr = 0; this.crouch = false; }
  camera(cam, dt, t) {
    const g = this.g, run = this.run && this.speed > 2.6, b = this.bobT * Math.PI, sp = Math.min(1, this.speed / 2.2), amp = (run ? .052 : this.crouch ? .020 : .026) * sp * g.set.bob; this.kick *= Math.exp(-dt * 9);
    const n = (a, s) => Math.sin(t * a + s) * .6 + Math.sin(t * a * 2.17 + s * 3.1) * .3 + Math.sin(t * a * 4.3 + s * 1.7) * .12; const hand = (.0042 + .004 * sp + (this.tired > 0 ? .006 : 0) + (100 - this.sanity) * .00006) * g.set.bob, sh = this.shake * g.set.shake; this.shake *= Math.exp(-dt * 3.2);
    const f = 1 - Math.exp(-dt * 26); this.sy += (this.yaw - this.sy) * f; this.sp += (this.pitch - this.sp) * f; const dyaw = this.yaw - this.sy;
    const y = this.floorY + this.eye + Math.abs(Math.sin(b)) * amp * 1.5 - amp * .7 + n(.9, 1) * .004 * (this.hidden ? .5 : 1), side = Math.sin(b) * amp * .8, c = Math.cos(this.sy), s = Math.sin(this.sy);
    this.roll += (dyaw * .22 + Math.sin(b) * amp * .30 - this.roll) * Math.min(1, dt * 10); const jx = (Math.random() - .5) * sh * .06, jy = (Math.random() - .5) * sh * .06;
    cam.position.set(this.x + side * c, y - this.kick * .012 * g.set.bob, this.z - side * s); if (g.state !== 'play') this.back *= Math.exp(-dt * 10); const bt = this.back * this.back * (3 - 2 * this.back), by = bt * (this.ba || 2.98) * this.bs; cam.rotation.set(this.sp * (1 - bt) - .05 * bt + n(.7, 0) * hand + jx, this.sy + by + n(.55, 4) * hand * 1.2 + jy, this.roll * (1 - 2 * bt) + Math.sin(bt * Math.PI) * .13 * this.bs + n(.45, 9) * hand * .8 + (Math.random() - .5) * sh * .05 + (this.lean || 0), 'YXZ');
    this.look = this.sy + by; const fov = g.set.fov * (1 - .64 * this.zoom) + (run ? 4 : 0) * (1 - this.zoom); this.fov = (this.fov || fov) + (fov - (this.fov || fov)) * Math.min(1, dt * 8); if (Math.abs(cam.fov - this.fov) > .02) { cam.fov = this.fov; cam.updateProjectionMatrix(); }
    cam.updateMatrixWorld(); // Taschenlampe mit etwas Trägheit
    const lf = 1 - Math.exp(-dt * 13); this.lyaw += (this.yaw - this.lyaw) * lf; this.lpitch += (this.pitch - this.lpitch) * lf; const U = g.gfx.U, cp = Math.cos(this.lpitch + n(.8, 6) * .012), ly = this.lyaw + by + n(.6, 2) * .014; U.uFlDir.value.set(-Math.sin(ly) * cp, Math.sin(this.lpitch + n(.8, 6) * .012), -Math.cos(ly) * cp);
    U.uFlPos.value.set(cam.position.x + c * .20 - s * .05, cam.position.y - .20, cam.position.z - s * .20 - c * .05);
    let I = 0; if (this.flash && this.bat > 0) { I = 1.25 * g.flashK; if (this.bat < 18) { const q = Math.sin(t * 31) * Math.sin(t * 17.3) * Math.sin(t * 7.1); I *= q > .35 ? .25 : .55 + this.bat / 40; } if (g.flicker > 0) I *= Math.random() < g.flicker * .55 ? .12 : 1; } this.flI = (this.flI || 0) + (I - (this.flI || 0)) * Math.min(1, dt * 30); U.uFl.value.set(this.flI, Math.cos(.20), Math.cos(.62), 1);
  }
}
