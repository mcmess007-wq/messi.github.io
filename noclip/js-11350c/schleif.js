// Seltener Tod (jedes fünfte Mal): Es packt dich am Fuß und schleift dich ins Dunkle. Licht aus, Stille, dann das Gesicht.
import * as THREE from '../lib/three.module.min.js';
import { Anzug, anzugDa, anzugLaden } from './anzug.js';
const V = THREE.Vector3, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, TAU = Math.PI * 2, kurz = (a) => a - TAU * Math.round(a / TAU);

// Weg durch die Gänge: möglichst lang, keine harten Kehren, Platz für das Wesen davor
function weg(g, x, z, rx, rz, soll = 12) {
  const w = g.world, F = g.field, P = [[x, z]]; let L = 0; for (let n = 0; n < 5 && L < soll; n++) { let b = null, bs = -1e9; for (let i = 0; i < 32; i++) { const a = i / 32 * TAU, s = Math.sin(a), c = Math.cos(a), k = s * rx + c * rz; if (k < (n ? -.25 : -2)) continue; const r = F.rayDist(x, z, s, c, 9) - 2.1; if (r < .8) continue; let q = Math.min(r, 6); while (q > .8 && !F.clear2D(x, z, s * q, c * q, .26)) q -= .6; if (q < .8) continue; const m = Math.min(q, 6) + k * (n ? 2.2 : 1.2) + Math.random() * .6; if (m > bs) { bs = m; b = [s, c, q]; } } if (!b) break; const q = Math.min(b[2], soll - L); x = w.wrap(x + b[0] * q); z = w.wrap(z + b[1] * q); [rx, rz] = b; L += q; P.push([x, z]); }
  return { P, L, rx, rz };
}

export function* schleif(g) {
  const p = g.player, h = g.hunter, w = g.world, A = g.audio, cam = g.gfx.camera, blitz = g.set.flash; if (!anzugDa()) anzugLaden();
  let hx = w.d(p.x, h.x), hz = w.d(p.z, h.z), l = Math.hypot(hx, hz); if (l < .1) { hx = -Math.sin(p.yaw); hz = -Math.cos(p.yaw); l = 1; } hx /= l; hz /= l;
  const W = weg(g, p.x, p.z, hx, hz), Q = W.P, D = Q.length > 1 ? (() => { const d = [w.d(Q[0][0], Q[1][0]), w.d(Q[0][1], Q[1][1])], n = Math.hypot(...d); return [d[0] / n, d[1] / n]; })() : [hx, hz];
  // Zustand: Blick zum Wesen (gier), Weg s, Tempo
  let gier = Math.atan2(-D[0], -D[1]), t = 0, s = 0, v = 0, zug = 0, ph = 0, los = 0, ende = 0, licht = 1, wackel = 0, Li = null; const y0 = p.yaw, d0 = kurz(gier - y0), n0 = p.pitch, X = p.x, Z = p.z, ort = (s) => { let i = 1; for (; i < Q.length; i++) { const dx = w.d(Q[i - 1][0], Q[i][0]), dz = w.d(Q[i - 1][1], Q[i][1]), n = Math.hypot(dx, dz) || 1; if (s <= n || i === Q.length - 1) { const k = Math.min(1, s / n); return [w.wrap(Q[i - 1][0] + dx * k), w.wrap(Q[i - 1][1] + dz * k), dx / n, dz / n]; } s -= n; } return [X, Z, ...D]; };
  h.set('kill'); h.active = true; h.body.first = true; h.sp = 0; const o = h.killOpt = { mouth: .35, lean: 1.0, twitch: 1.3, reachAmt: 0, h: w.H < 2.5 ? .82 : .95, grip: .7 }, AB = 2.55; h.yaw = gier; h.x = w.wrap(p.x - Math.sin(gier) * AB); h.z = w.wrap(p.z - Math.cos(gier) * AB);
  // Dein Körper: allein in Jeans, mit Freunden im Schutzanzug. Er liegt auf dem Rücken, Füße zum Wesen
  let K = null; const koerper = () => { if (!anzugDa()) return; K = g.schleifK && g.schleifK.g === g && g.schleifK.zivil === !g.mp.an ? g.schleifK : (g.schleifK = new Anzug(g, [.02, .02, .02], !g.mp.an)); if (!K.wurzel.parent) g.gfx.scene.add(K.wurzel); K.wurzel.visible = true; K.ko.scale.setScalar(.001); }; koerper();
  const fuss = new V(), kopf = new V(), aus = () => { if (Li) Li.k = 0; if (K) { K.wurzel.visible = false; K.ko.scale.setScalar(1); } }; g.schleifAus = aus;
  const lichter = (r, T) => { let n = 0; for (const q of w.lights) if (!(q.off > 0) && w.dist(q.x, q.z, p.x, p.z) < r) { q.off = T; n++; } return n; };
  A.play('whoosh', { vol: 1, rate: .8 }); A.play('sting1', { vol: .55 }); p.shake = 1.6; p.flash = true; p.bat = Math.max(p.bat, 12); let boden = 0, traegt = 0;
  g.camOv = (c, dt) => {
    t += dt; const f = sm(.0, .40, t), auf = Math.max(0, Math.sin(clamp((t - .40) / .22, 0, 1) * Math.PI)) * .07, r = ende;
    if (zug) { v += (3.5 - v) * Math.min(1, dt * 3.2); ph += dt * 1.75; const ruck = .62 + .75 * Math.pow(Math.max(0, Math.sin(ph * TAU)), 2); s = Math.min(W.L, s + v * ruck * dt); wackel = ruck; if (s >= W.L) v = 0; }
    const [x, z, dx, dz] = ort(s); p.x = x; p.z = z; const soll = Math.atan2(-dx, -dz); gier += kurz(soll - gier) * Math.min(1, dt * 3.4); const sx = -Math.sin(gier), sz = -Math.cos(gier);
    if (!r) { const e = ort(Math.min(W.L, s) ), vor = AB + .10 * Math.sin(ph * TAU); h.x = w.wrap(e[0] + sx * vor); h.z = w.wrap(e[1] + sz * vor); h.yaw = gier; h.sp = zug ? 2.6 : 0; }
    const bx = w.near(x, c.position.x), bz = w.near(z, c.position.z), hoch = 1.62 * (1 - f) + (.64 + auf + (zug ? .035 * Math.sin(ph * TAU * 2) + (Math.random() - .5) * .018 : 0)) * f;
    // Fuß im Griff
    fuss.set(bx + sx * 1.62, .46 + .07 * Math.sin(ph * TAU) + .10 * traegt, bz + sz * 1.62); o.reach = fuss; o.reachAmt = sm(.02, .16, t);
    if (K && !r) { const R = K.wurzel; R.visible = f > .35; R.rotation.set(-Math.PI / 2 + .10, gier + Math.PI, Math.sin(ph * TAU) * .05); R.position.set(bx + sx * 1.66, .13, bz + sz * 1.66); K.hu.rotation.set(.12, 0, Math.sin(ph * TAU) * .06); K.be.rotation.set(0, 0, 0); const str = Math.sin(t * 9.5); K.b.forEach(([a, k, n], i) => { if (i) { a.rotation.set(-.26 - .05 * Math.sin(ph * TAU), 0, .02); k.rotation.x = .06; n.rotation.x = .5; } else { a.rotation.set(-.30 - .34 * Math.max(0, str) * traegt, 0, -.12); k.rotation.x = .55 + .45 * Math.max(0, -str) * traegt; n.rotation.x = .1; } }); K.a.forEach(([a, u, q], i) => { const S = i ? 1 : -1; a.rotation.set(-2.75 + .2 * Math.sin(t * 8 + i * 2), 0, S * .5); u.rotation.x = -.5; }); K.fertig(1); }
    if (r) { // das Gesicht, direkt vor dir
      const H = h.body.headPos, k = sm(0, .10, t - r), nah = .66 - .24 * sm(.28, .62, t - r); if (H) { kopf.copy(H); const F = { x: -Math.sin(h.yaw), y: -.10, z: -Math.cos(h.yaw) }; c.position.set(kopf.x + F.x * nah + (Math.random() - .5) * .03, kopf.y + F.y * nah - .03 + (Math.random() - .5) * .03, kopf.z + F.z * nah); const ax = kopf.x - c.position.x, ay = kopf.y + .04 - c.position.y, az = kopf.z - c.position.z; c.rotation.set(Math.atan2(ay, Math.hypot(ax, az)), Math.atan2(-ax, -az), Math.sin(t * 29) * .12 * k, 'YXZ'); } o.mouth = 1; o.twitch = 2.6; if (Li) { Li.x = w.wrap(c.position.x); Li.y = c.position.y + .12; Li.z = w.wrap(c.position.z); Li.k = 1.1 + Math.random() * .5; } p.yaw = p.sy = c.rotation.y; p.pitch = p.sp = c.rotation.x; return; }
    const nick = n0 * (1 - f) + (.10 + .05 * Math.sin(t * 2.3) - .10 * sm(.9, 1.5, t)) * f + (f < 1 ? Math.sin(f * Math.PI) * .5 : 0); c.position.set(bx, hoch, bz); p.yaw = p.sy = y0 + d0 * f + (f >= 1 ? kurz(gier - (y0 + d0)) : 0); c.rotation.set(nick + (zug ? (Math.random() - .5) * .022 : 0), p.yaw + Math.sin(ph * TAU) * .035 * zug, Math.sin(f * Math.PI) * .45 + Math.sin(ph * TAU + .8) * .055 * zug + .05, 'YXZ');
    if (f >= 1 && !boden) { boden = 1; A.play('fallen', { vol: 1 }); A.play('growl0', { vol: .9 }); p.shake = 1.8; g.glitch = .45; g.flashW = .12 * blitz; }
    // Taschenlampe flackert und stirbt
    if (licht && zug) { const q = los += dt; if (q > .5 && Math.random() < dt * (3 + q * 4)) { p.flash = !p.flash; } if (q > 2.35) { licht = 0; p.flash = false; A.play('clickoff', { vol: .8 }); A.play('powerdown', { vol: .35, rate: 1.3 }); } } else if (!licht) p.flash = false;
  };
  yield .40; if (!K) koerper(); A.play('breath_fast', { vol: .9 }); yield .62; A.play(A.pick('clicks', 3), { vol: .9 }); yield .28;
  // Jetzt zieht es
  zug = 1; traegt = 1; A.play('schrei', { vol: .95 }); const zieh = A.play('schleif', { vol: .9 }); A.play(A.pick('scream', 3), { vol: .5, rate: .72 }); p.shake = 1.5; let T = 0; const dauer = Math.max(2.6, Math.min(3.7, W.L / 2.9 + .4));
  while (T < dauer) { yield .30; T += .30; const n = lichter(2.5 + T * 4.2, 9); if (n) A.play(A.pick('tick', 2), { vol: .5, rate: .8 }); if (T > .8) A.play(A.pick('mstep', 3), { vol: .6 }); }
  // Dunkel und still
  p.flash = false; licht = 0; lichter(60, 12); g.blackV = 1; zug = 0; v = 0; zieh?.stop(.06); A.stopAll(.10); yield 1.25; A.play('breath', { vol: .22 })?.stop(1.0); yield .65; A.stopAll(.05); yield .22;
  aus(); h.body.first = true; h.sp = 0; o.reachAmt = 0; o.reach = null; o.mouth = 1; o.lean = .12; h.yaw = gier + Math.PI; { const [x, z] = ort(s); h.x = w.wrap(x + Math.sin(h.yaw) * 1.05); h.z = w.wrap(z + Math.cos(h.yaw) * 1.05); } ende = t + .001; Li = g.ents.light(p.x, 1.6, p.z, 4.2, [1, .93, .78]); Li.k = 0; p.flash = true; lichter(9, 0); yield .05; g.blackV = 0; g.flashW = .16 * blitz; A.play('kill', { vol: 1.15 }); A.play('scream0', { vol: 1.1 }); A.play('scream2', { vol: .7, rate: .8 }); A.play('sting0', { vol: .7 }); p.shake = 2.6; g.glitch = .55; yield .52; A.play(A.pick('crack', 6), { vol: 1.3 }); g.glitch = 1; yield .16;
}
