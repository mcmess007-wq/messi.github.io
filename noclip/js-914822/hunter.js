// Verhalten der Bacteria: streift umher, folgt Geräuschen, schleicht, jagt, sucht, reißt Spinde auf.
import * as THREE from '../lib/three.module.min.js';
import { BacteriaBody } from './bacteria.js';
import { W } from './world.js';
const V = THREE.Vector3;
export class Hunter {
  constructor(g) { this.g = g; this.body = new BacteriaBody(g.gfx.mats); this.body.mesh.visible = false; g.gfx.scene.add(this.body.mesh); this.root = new V(); this.reset(); this.body.onStep = () => this.step(); }
  reset() { this.state = 'off'; this.x = this.z = 0; this.yaw = 0; this.sp = 0; this.path = null; this.pi = 0; this.t = 0; this.detect = 0; this.lost = 0; this.last = null; this.wait = 0; this.nextClick = 2; this.nextTalk = 20; this.near = 0; this.rage = 0; this.seen = 0; this.repath = 0; this.body.mesh.visible = false; this.h = 1; this.screamT = 0; this.cool = 0; this.loop?.stop(1); this.loop = null; this.active = false; this.pounce = 0; this.trail = null; this.tp = 0; }
  spawn(x, z, state = 'roam') { this.x = this.g.world.wrap(x); this.z = this.g.world.wrap(z); this.set(state); this.active = true; this.body.first = true; this.body.mesh.visible = true; this.detect = 0; this.path = null; this.yaw = Math.random() * 6.28; this.body.mat.uniforms.uFadeB.value = 1; if (!this.loop) this.loop = this.g.audio.at('growl1', x, 1.6, z, { vol: 0, loop: true, ref: 3.2, send: .7 }); }
  remove() { this.reset(); }
  set(s) { if (this.state === s) return; this.state = s; this.t = 0; if (s === 'chase') { this.lost = 0; this.seen++; this.g.onChase(true); } else if (this._ch) this.g.onChase(false); this._ch = s === 'chase' || s === 'scream'; }
  dist() { const p = this.g.player; return this.g.world.dist(this.x, this.z, p.x, p.z); }
  step() { const g = this.g, d = this.dist(), r = this.body.run; g.audio.at(g.audio.pick('mstep', 3), this.x, .1, this.z, { vol: (.45 + r * .75) * (this.state === 'script' ? .8 : 1), rate: .9 + Math.random() * .2 + r * .15, ref: 3, send: .7 }); if (r > .4 && d < 7) g.player.shake = Math.max(g.player.shake, (1 - d / 7) * .55); }
  hear(x, z, rad, kind, fern) {
    if (!this.active || ['off', 'chase', 'scream', 'kill', 'script', 'leave'].includes(this.state)) return; const g = this.g, w = g.world, d = w.dist(this.x, this.z, x, z), k = g.diff.hear * (this.rage > 1 ? 1.15 : 1); if (d > rad * k || g.level.sicher?.(x, z)) return;
    const los = g.field.clear2D(this.x, this.z, w.d(this.x, x), w.d(this.z, z), .05); if (!los && d > rad * k * .72) return;
    if (kind === 'step' && d < 3.4 && los && !g.player.hidden && !fern) { this.detect = 1; return; }
    this.last = { x, z }; if (kind === 'bottle' && d > 3) g.sticker('post'); this.goto(x, z); this.set('alert'); this.t = 0; this.wait = kind === 'ring' ? .2 : .55; if (Math.random() < .5) g.audio.at('growl2', this.x, 1.7, this.z, { vol: .55, ref: 2.5 });
  }
  goto(x, z) { this.path = this.g.world.path(this.x, this.z, x, z); this.pi = 0; this.repath = .8; return this.path; }
  lightAt(x, z) { let e = 0; const w = this.g.world; for (const l of w.lights) { if (l.I < .05) continue; const d = w.dist(x, z, l.x, l.z); if (d < 5) e += l.I * (1 - d / 5); } return e; }
  behindCover() { const p = this.g.player, w = this.g.world; if (!p.crouch || !w.low.length) return false; const dx = w.d(p.x, this.x), dz = w.d(p.z, this.z), L = Math.hypot(dx, dz) || 1; for (let t = .3; t < Math.min(1.9, L - .6); t += .12) { const x = p.x + dx / L * t, z = p.z + dz / L * t, [i, k] = w.cellAt(x, z); for (const r of w.grid[k * w.N + i]) if (r.h && r.h < 1.3 && r.h > .8 && !r.rot && Math.abs(w.d(r.x, x)) < r.hx + .03 && Math.abs(w.d(r.z, z)) < r.hz + .03) return true; } return false; }
  sees() { // 0..1 wie gut sichtbar
    const g = this.g, p = g.player, w = g.world; if (p.hidden || g.state !== 'play' || g.god || g.level.sicher?.(p.x, p.z)) return 0; const dx = w.d(this.x, p.x), dz = w.d(this.z, p.z), d = Math.hypot(dx, dz); if (d < 1.5) return 1; if (d > 26) return 0;
    let a = Math.atan2(dx, dz) - this.yaw; a -= Math.PI * 2 * Math.round(a / (Math.PI * 2)); const cone = this.state === 'chase' ? 2.6 : 1.25; if (Math.abs(a) > cone && d > 3) return 0; if (!g.field.clear2D(this.x, this.z, dx, dz, .06)) return 0; if (this.behindCover()) return 0;
    const L = Math.min(1, this.lightAt(p.x, p.z) * .8), vis = (.22 + .78 * Math.max(L, p.flash && p.bat > 0 ? .95 : 0)) * (p.crouch ? .62 : 1), R = 7 + 15 * vis; return d > R ? 0 : Math.min(1, (1 - d / R) * 1.3 + .12) * (.4 + .6 * vis); }
  steer(dt, sp, stopAt = .25) { // Pfad ablaufen; true wenn angekommen
    const w = this.g.world, f = this.g.field, P = this.path; if (!P || this.pi >= P.length) { this.sp += (0 - this.sp) * Math.min(1, dt * 6); return true; }
    let best = this.pi; for (let i = Math.min(P.length - 1, this.pi + 6); i > this.pi; i--) { const a = w.d(this.x, P[i][0]), b = w.d(this.z, P[i][1]); if (f.clear2D(this.x, this.z, a, b, .30) && w.clr(this.x, this.z, a, b)) { best = i; break; } } this.pi = best; const T = P[this.pi], dx = w.d(this.x, T[0]), dz = w.d(this.z, T[1]), d = Math.hypot(dx, dz); if (d < (this.pi === P.length - 1 ? stopAt : .45)) { this.pi++; return this.pi >= P.length; }
    const door = this.g.doorNear(this.x, this.z, 1.15);
    if (door && !door.locked) { const g = this.g, held = door.by === 'player' && g.t - door.byT < 30, ch = this.state === 'chase'; if (this.doorD !== door) { this.doorD = door; this.doorT = door.heavy ? (ch ? door.hold || g.diff.wind * 13 : 5) : ch ? (held ? 1.7 : .28) : held ? 2.2 : .9; this.bangT = .15; } this.doorT -= dt; this.sp *= Math.exp(-dt * 10); this.yaw += ((a) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2)))(Math.atan2(w.d(this.x, door.x), w.d(this.z, door.z)) - this.yaw) * Math.min(1, dt * 8);
      if ((held || door.heavy) && ch) { this.bangT -= dt; if (this.bangT <= 0) { this.bangT = .7 + Math.random() * .7; door.bang = .35; g.audio.at(door.heavy ? 'heavy' : 'slam', door.x, 1.2, door.z, { vol: door.heavy ? 1.6 : .9, ref: 3.5, rate: .85 + Math.random() * .25 }); g.player.shake = Math.max(g.player.shake, .7 * Math.max(0, 1 - this.dist() / 9)); } }
      if (this.doorT <= 0) { this.doorD = null; this.g.openDoor(door, this, ch); } return false; } else this.doorD = null;
    let ty = Math.atan2(dx, dz), da = ty - this.yaw; da -= Math.PI * 2 * Math.round(da / (Math.PI * 2)); this.yaw += da * Math.min(1, dt * (sp > 3 ? 8.5 : 4.5)); const al = Math.max(.12, Math.cos(da)); this.sp += (sp * al - this.sp) * Math.min(1, dt * (sp > 3 ? 4 : 3));
    const m = Math.min(d, this.sp * dt), p = { x: this.x + dx / d * m, z: this.z + dz / d * m }; w.collide(p, .24, 0, 2.2); const mv = w.dist(this.x, this.z, p.x, p.z); this.stuck = mv < m * .25 && this.sp > .4 ? (this.stuck || 0) + dt : 0; this.x = p.x; this.z = p.z; if (this.stuck > .7) { this.stuck = 0; this.pi++; if (this.pi >= P.length) { this.path = null; return true; } } return false; }
  // Finale: läuft der Spur nach, schneidet keine Ecken ab und bleibt dem Rennenden dicht auf den Fersen, ohne ihn unfair einzuholen
  mark() { const T = this.trail, p = this.g.player, q = T[T.length - 1]; if (!q || this.g.world.dist(q[0], q[1], p.x, p.z) > .7) T.push([p.x, p.z]); }
  hunt(dt) {
    const w = this.g.world, p = this.g.player, T = this.trail, c = this.g.diff.chase; this.lost = 0; this.last = { x: p.x, z: p.z }; if (this.path !== T) { this.path = T; let b = this.tp; for (let i = T.length - 1; i > b; i--) { const a = w.d(this.x, T[i][0]), c = w.d(this.z, T[i][1]); if (Math.hypot(a, c) < 8 && this.g.field.clear2D(this.x, this.z, a, c, .3) && w.clr(this.x, this.z, a, c)) { b = i; break; } } this.pi = b; } if (this.pi >= T.length) T.push([p.x, p.z]);
    let gap = w.dist(this.x, this.z, T[this.pi][0], T[this.pi][1]); for (let i = this.pi + 1; i < T.length; i++) gap += w.dist(T[i - 1][0], T[i - 1][1], T[i][0], T[i][1]); this.gap = gap; if (gap < 2.3 && this.gift > 0) { this.gift--; this.set('scream'); this.sp = 0; this.g.audio.at(this.g.audio.pick('scream', 3), this.x, 1.8, this.z, { vol: 1.5, ref: 5, send: 1 }); p.shake = 1; return 0; } // letzte Chance: Es bleibt kurz stehen und brüllt
    const hard = this.g.diff.perma, mc = Math.min(4, this.g.mercy || 0), L = (hard ? 8 : 10) + mc; // Rennt man, bleibt es knapp dahinter. Verläuft man sich kurz, holt es auf, aber langsamer: Es genießt das.
    const sp = gap > L + 5 ? c + 1.6 : gap > L ? c + .6 : p.speed > 3.2 ? Math.min(c, p.speed * (hard ? (gap < 4 ? .88 : .96) : gap < 4 ? .8 : gap < 8 ? .88 : .94)) : c * (hard ? .8 : Math.max(.4, .43 + .03 * gap - .04 * mc)); this.steer(dt, sp, .5); this.tp = this.pi; return sp;
  }
  randomTarget() { const g = this.g, w = g.world, p = g.player, lo = g.dir.leash[0], hi = g.dir.leash[1]; for (let i = 0; i < 24; i++) { const a = Math.random() * 6.283, r = lo + Math.random() * (hi - lo), x = w.wrap(p.x + Math.cos(a) * r), z = w.wrap(p.z + Math.sin(a) * r); if (g.field.sdfAt(x, z) < .5) continue; const P = this.goto(x, z), S = g.level.links; if (P && P.length < 90 && !(S && P.some((q, k) => g.level.sicher(q[0], q[1]) && (!k || !g.level.sicher(P[k - 1][0], P[k - 1][1])) && (k || !g.level.sicher(this.x, this.z))))) return true; } return false; }
  teleport(min = 20, max = 34) { const g = this.g, w = g.world, p = g.player; for (let i = 0; i < 60; i++) { const a = Math.random() * 6.283, r = min + Math.random() * (max - min), x = w.wrap(p.x + Math.cos(a) * r), z = w.wrap(p.z + Math.sin(a) * r); if (g.field.sdfAt(x, z) < .5 || g.level.sicher?.(x, z)) continue; if (g.field.clear2D(p.x, p.z, w.d(p.x, x), w.d(p.z, z), .05)) continue; const P = w.path(x, z, p.x, p.z); if (!P || P.length > 80) continue; this.x = x; this.z = z; this.body.first = true; this.path = null; return true; } return false; }
  update(dt) {
    const g = this.g, w = g.world, p = g.player, A = g.audio; if (!this.active) { this.near = 0; return; } this.t += dt; this.cool = Math.max(0, this.cool - dt); this.rage = g.dir.heat; const d = this.dist(), see = this.sees(), D = g.diff;
    if (this.trail) this.mark();
    if (g.level.links && !['off', 'kill', 'script', 'leave', 'stare'].includes(this.state)) { // Tipp des Anrufers: links ist gerade Ruhe
      if (this.state !== 'roam' && g.level.sicher(p.x, p.z)) { this.set('roam'); this.path = null; this.wait = 1.4; this.detect = 0; this.cool = 3; this.last = null; }
      if (this.state === 'roam' && g.level.sicher(this.x, this.z) && !g.field.clear2D(this.x, this.z, w.d(this.x, p.x), w.d(this.z, p.z), .05)) this.teleport(20, 36); }
    const mc = Math.min(3, g.mercy || 0); // wer mehrmals an derselben Stelle stirbt, bekommt etwas mehr Luft
    // Wahrnehmung
    if (!['chase', 'scream', 'kill', 'script', 'leave', 'stare'].includes(this.state)) { this.detect += see > 0 ? dt * see * D.see * (1 - .13 * mc) * (this.state === 'alert' || this.state === 'search' ? 1.7 : 1.05) : -dt * .28; this.detect = Math.max(0, Math.min(1, this.detect)); if (this.detect >= 1 && this.cool <= 0) { this.last = { x: p.x, z: p.z }; this.set('scream'); this.sp = 0; const s = A.pick('scream', 3); A.at(s, this.x, 1.9, this.z, { vol: 1.5, ref: 5, roll: .8, send: 1 }); A.play('sting2', { vol: .5 }); p.shake = Math.max(p.shake, .5); g.flickerBurst(1.6, this.x, this.z, 16); g.sanity(-5); } }
    let sp = 0, look = null, opt = {};
    switch (this.state) {
      case 'roam': { sp = 1.15 + .25 * this.rage; if (this.wait > 0) { this.wait -= dt; sp = 0; this.sp *= Math.exp(-dt * 5); } else if (!this.path || this.steer(dt, sp)) { this.wait = 1 + Math.random() * 3.5; if (!this.randomTarget()) this.teleport(); } if (d > 52 && this.t > 8) { this.teleport(22, 36); this.t = 0; } break; }
      case 'alert': { if (this.wait > 0) { this.wait -= dt; this.sp *= Math.exp(-dt * 6); look = this.last; } else if (this.steer(dt, 2.3 + .3 * this.rage, .8)) { this.set('search'); this.st = 0; } if (this.t > 26) this.set('search'); break; }
      case 'search': { this.st = (this.st || 0) - dt; if (this.t > D.search * (1 - .15 * mc)) { this.set('roam'); this.path = null; break; } if (this.wait > 0) { this.wait -= dt; this.sp *= Math.exp(-dt * 6); } else if (!this.path || this.steer(dt, 1.9, .5)) { const L = this.last || { x: this.x, z: this.z }; let ok = false; for (let i = 0; i < 12 && !ok; i++) { const a = Math.random() * 6.283, r = 2 + Math.random() * 7, x = w.wrap(L.x + Math.cos(a) * r), z = w.wrap(L.z + Math.sin(a) * r); if (g.field.sdfAt(x, z) > .45) { const P = this.goto(x, z); ok = P && P.length < 22; } } this.wait = .6 + Math.random() * 1.5; if (Math.random() < .3) A.at(A.pick('clicks', 3), this.x, 2, this.z, { vol: .8, ref: 2.5 }); }
        // Versteck wittern
        if (p.hidden && d < 3.4) { p.sniff = (p.sniff || 0) + dt * (p.holding ? .0 : .34) * D.see; if (p.sniff > 1) this.rip(); } break; }
      case 'scream': { this.sp = 0; look = p; opt.mouth = 1; opt.lean = -.1; if (this.t > (this.seen ? .75 : 1.35) * D.wind) { this.set('chase'); this.repath = 0; } break; }
      case 'chase': { const v = see > 0; if (v) { this.lost = 0; this.last = { x: p.x, z: p.z }; } else this.lost += dt; if (p.hidden) { const h = p.hidden; if (h.seen) { this.last = { x: p.x, z: p.z }; if (d < 1.9) { this.rip(); break; } } }
        if (this.trail && !p.hidden) sp = this.hunt(dt); else {
        this.repath -= dt; const T = this.last; if (!this.path || this.repath <= 0) { const direct = v && d < 9 && g.field.clear2D(this.x, this.z, w.d(this.x, p.x), w.d(this.z, p.z), .28) && w.clr(this.x, this.z, w.d(this.x, p.x), w.d(this.z, p.z), .24); if (direct) { this.path = [[p.x, p.z]]; this.pi = 0; this.repath = .12; } else { if (this.lost > 0 && this.lost < 1.6) { this.last = { x: p.x, z: p.z }; } this.goto(this.last.x, this.last.z); this.repath = .45; } }
        sp = D.chase + .22 * Math.min(2, this.rage) - .14 * mc; if (d > 13) sp += .5; const arr = this.steer(dt, sp, .5); if ((arr || !this.path) && this.lost > .8 || this.lost > 7) { if (this.lost > 2.0 || arr) { this.set('search'); this.wait = .8; this.cool = 1.2; A.at('growl0', this.x, 1.6, this.z, { vol: .9, ref: 3 }); } } }
        opt.run = true; opt.mouth = .55 + .35 * Math.sin(this.t * 9); look = v || d < 6 ? p : null; if (d < 1.08 && !p.hidden && (v || d < .7)) { g.kill('bacteria'); } if (Math.random() < dt * .22) A.at(A.pick('scream', 3), this.x, 1.5, this.z, { vol: .8, rate: 1.1, ref: 4 }); break; }
      case 'stare': { this.sp = 0; look = p; opt.twitch = 1.6; const cam = g.gfx.camera, dx = w.d(p.x, this.x), dz = w.d(p.z, this.z), l = Math.hypot(dx, dz), dot = (-Math.sin(p.yaw) * dx - Math.cos(p.yaw) * dz) / l; if (dot > .93) this.gaze = (this.gaze || 0) + dt; if (this.gaze > (this.stareT || 1.8) || d < 8 || this.t > 16) { this.gaze = 0; g.vanish(this); } break; }
      case 'script': { if (this.script) this.script(dt, opt); look = opt.look || look; sp = this.sp; break; }
      case 'kill': { opt = this.killOpt || {}; look = p; break; }
    }
    // Körper setzen
    const cx = g.cam.x, cz = g.cam.z; this.root.set(w.near(this.x, cx), 0, w.near(this.z, cz)); this.body.mesh.visible = d < 48;
    if (this.body.mesh.visible) {
      let ceil = 1; { const [i, k] = w.cellAt(this.x, this.z); for (let q = 0; q < 4; q++) { const e = w.edge(i, k, q); if (e === W.DOOR || e === W.OPEN) { const c = w.center(i, k), ex = Math.abs(w.d(c[0], this.x)), ez = Math.abs(w.d(c[1], this.z)); const o = q < 2 ? ex : ez; if (o > .05) ceil = Math.min(ceil, e === W.DOOR ? .74 : .82); } } } if (w.H < 2.5) ceil *= .85;
      if (!opt.run && this.state !== 'kill') { const R = [Math.cos(this.yaw), -Math.sin(this.yaw)], L = []; for (const s of [1, -1]) { const q = g.field.rayDist(this.x, this.z, R[0] * s, R[1] * s, 1.3); L.push(q < 1.12 ? new V(this.root.x + R[0] * s * (q - .02) + Math.sin(this.yaw) * .35, 1.35 + Math.sin(this.t * .7 + s) * .25, this.root.z + R[1] * s * (q - .02) + Math.cos(this.yaw) * .35) : null); } opt.wall = L; }
      const lk = look ? new V(w.near(look.x, cx), look === p ? g.cam.y : 1.2, w.near(look.z, cz)) : null; if (look && this.state !== 'kill') { let a = Math.atan2(w.d(this.x, look.x), w.d(this.z, look.z)) - this.yaw; a -= Math.PI * 2 * Math.round(a / (Math.PI * 2)); if (this.sp < .3) this.yaw += a * Math.min(1, dt * 3.5); }
      this.body.pose(dt, this.root, this.yaw, this.sp, { h: ceil, ...opt, look: lk });
    }
    // Geräusche
    this.near = Math.max(0, 1 - d / 17); this.nextClick -= dt; if (this.nextClick < 0 && d < 30) { this.nextClick = this.state === 'chase' ? 1.2 : 1.6 + Math.random() * 4.5; A.at(Math.random() < .72 ? A.pick('clicks', 3) : A.pick('crack', 6), this.x, 1.9, this.z, { vol: .75, rate: .85 + Math.random() * .3, ref: 2.2 }); }
    this.nextTalk -= dt; if (this.nextTalk < 0 && ['roam', 'search'].includes(this.state) && d < 26 && d > 6) { this.nextTalk = 22 + Math.random() * 30; const l = Math.floor(Math.random() * 5); g.mimic(l, this.x, this.z); }
    if (this.loop) this.loop.set({ x: this.x, z: this.z, vol: this.state === 'chase' ? .95 : this.state === 'stare' ? .16 : .62 });
  }
  // Nur zeigen: gerechnet wird es gerade bei einem Mitspieler (ziel)
  zeigen(dt, z, ziel) {
    const g = this.g, w = g.world, A = g.audio, d = this.dist(), cx = g.cam.x, cz = g.cam.z, jagd = z.s === 'chase' || z.s === 'scream', o = { run: z.s === 'chase', mouth: z.s === 'scream' || z.s === 'kill' ? 1 : z.s === 'chase' ? .55 + .35 * Math.sin(this.t * 9) : 0, h: w.H < 2.5 ? .85 : 1 }; if (z.s !== this.zs) { this.zs = z.s; if (z.s === 'scream') A.at(A.pick('scream', 3), this.x, 1.9, this.z, { vol: 1.5, ref: 5, roll: .8, send: 1 }); if (z.s === 'kill') A.at('kill', this.x, 1.5, this.z, { vol: .8, ref: 4 }); }
    this.root.set(w.near(this.x, cx), 0, w.near(this.z, cz)); this.body.mesh.visible = d < 48; if (d < 48) { if (ziel && jagd) o.look = new V(w.near(ziel.x, cx), 1.5, w.near(ziel.z, cz)); if (z.s === 'kill') { o.lean = .86; o.twitch = 2.2; } this.body.pose(dt, this.root, this.yaw, this.sp, o); }
    this.near = Math.max(0, 1 - d / 17); this.nextClick -= dt; if (this.nextClick < 0 && d < 30) { this.nextClick = jagd ? 1.2 : 1.6 + Math.random() * 4.5; A.at(Math.random() < .72 ? A.pick('clicks', 3) : A.pick('crack', 6), this.x, 1.9, this.z, { vol: .75, rate: .85 + Math.random() * .3, ref: 2.2 }); } if (this.loop) this.loop.set({ x: this.x, z: this.z, vol: jagd ? .95 : .62 });
  }
  rip() { const g = this.g; g.player.sniff = 0; g.ripLocker(); }
}
