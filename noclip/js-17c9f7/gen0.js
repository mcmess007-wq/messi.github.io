// Generator für Level 0: gelbe Räume. Jede Runde anders (Startwert -> Zufall).
import { World, W, rng } from './world.js';

export function genLevel0(seed) {
  const r = rng(seed), w = new World({ N: 84, C: 1.2, H: 2.8, T: .2 }), N = w.N; w.seed = seed; w.feat = {};
  // ---------- Zonen: Torus rekursiv teilen ----------
  const zones = []; const split = (x, z, W_, D, dep) => {
    const mx = 26; if ((W_ > mx || D > mx || (r.chance(.62) && dep < 5)) && (W_ >= 18 || D >= 18)) {
      if ((W_ > D ? W_ >= 18 : D < 18) ) { const c = 9 + 3 * r.int(0, Math.floor((W_ - 18) / 3)); split(x, z, c, D, dep + 1); split(x + c, z, W_ - c, D, dep + 1); }
      else { const c = 9 + 3 * r.int(0, Math.floor((D - 18) / 3)); split(x, z, W_, c, dep + 1); split(x, z + c, W_, D - c, dep + 1); }
    } else zones.push({ x, z, w: W_, d: D });
  };
  const ox = 3 * r.int(0, 27), oz = 3 * r.int(0, 27); split(ox, oz, N, N, 0);
  const styles = r.shuffle(['hall', 'maze', 'rooms', 'corr', 'maze', 'half', 'rooms', 'maze', 'hall', 'corr', 'maze', 'rooms', 'cells', 'maze', 'hall', 'half', 'rooms', 'corr', 'maze', 'cells', 'maze', 'rooms', 'hall', 'corr', 'maze', 'rooms', 'maze', 'half', 'maze', 'corr']);
  zones.forEach((q, i) => { q.style = styles[i % styles.length]; q.dark = 0; });
  // Zonengrenzen: Wandstücke mit Durchgängen
  const border = (get) => { let left = r.int(2, 6), solid = r.chance(.7); return () => { if (left-- <= 0) { solid = !solid; left = solid ? r.int(3, 8) : r.int(1, 3); } return solid ? W.WALL : get(); }; };
  for (const q of zones) {
    const open = q.style === 'hall' ? .55 : .8; const f1 = border(() => (r.chance(open) ? W.NONE : W.OPEN)), f2 = border(() => (r.chance(open) ? W.NONE : W.OPEN));
    for (let i = 0; i < q.w; i++) w.setH(q.x + i, q.z, 1, f1()); for (let k = 0; k < q.d; k++) w.setV(q.x, q.z + k, 1, f2());
  }
  const pillar = (i, k, s = .34) => w.pillars.push({ x: w.wrap(i * w.C), z: w.wrap(k * w.C), hx: s, hz: s });
  for (const q of zones) {
    const { x, z, w: a, d: b } = q;
    if (q.style === 'maze') {
      const st = r.pick([2, 3, 3]); for (let k = st; k < b; k += st) for (let i = st; i < a; i += st) { if (!r.chance(.80)) continue; const d = r.int(0, 3), n = r.chance(.22) ? st * 2 : r.chance(.2) ? st - 1 : st; const t = r.chance(.06) ? W.OPEN : W.WALL;
        if (d === 0) w.setH(x + i, z + k, Math.min(n, a - i), t); else if (d === 1) w.setH(x + i - Math.min(n, i), z + k, Math.min(n, i), t); else if (d === 2) w.setV(x + i, z + k, Math.min(n, b - k), t); else w.setV(x + i, z + k - Math.min(n, k), Math.min(n, k), t); }
    } else if (q.style === 'hall') {
      const sx = r.pick([3, 6]), sz = r.pick([3, 6]), s = r.pick([.3, .36, .46]); for (let k = sz; k < b; k += sz) for (let i = sx; i < a; i += sx) if (r.chance(.93)) pillar(x + i, z + k, s);
      for (let n = 0; n < (a * b) / 60; n++) { const i = r.int(1, a - 3), k = r.int(1, b - 3); if (r.chance(.5)) w.setH(x + i, z + k, r.int(1, 3)); else w.setV(x + i, z + k, r.int(1, 3)); }
    } else if (q.style === 'rooms') {
      const sub = (x, z, a, b) => { if (a > 7 || b > 7 || ((a > 5 || b > 5) && r.chance(.6))) { if (a >= b) { const c = r.int(3, a - 3); w.setV(x + c, z, b); const n = r.int(1, 2); for (let q = 0; q < n; q++) w.setV(x + c, z + r.int(0, b - 1), 1, r.pick([W.DOOR, W.OPEN, W.NONE, W.OPEN])); sub(x, z, c, b); sub(x + c, z, a - c, b); }
        else { const c = r.int(3, b - 3); w.setH(x, z + c, a); const n = r.int(1, 2); for (let q = 0; q < n; q++) w.setH(x + r.int(0, a - 1), z + c, 1, r.pick([W.DOOR, W.OPEN, W.NONE, W.OPEN])); sub(x, z, a, c); sub(x, z + c, a, b - c); } } }; sub(x, z, a, b);
    } else if (q.style === 'corr') {
      const hor = a >= b; const L = hor ? a : b, B = hor ? b : a; let p = r.int(1, 2);
      while (p < B - 1) { const cw = r.pick([1, 2, 2]); for (const e of [p, Math.min(p + cw, B)]) { for (let i = 0; i < L; i++) { const t = r.chance(.13) ? r.pick([W.DOOR, W.OPEN, W.NONE]) : W.WALL; if (e > 0 && e < B) hor ? w.setH(x + i, z + e, 1, t) : w.setV(x + e, z + i, 1, t); } }
        const q0 = p + cw; const nx = q0 + r.int(3, 5); for (let i = r.int(3, 6); i < L; i += r.int(3, 6)) hor ? w.setV(x + i, z + q0, Math.min(nx, B) - q0) : w.setH(x + q0, z + i, Math.min(nx, B) - q0); p = nx; }
    } else if (q.style === 'half') { // Großraumbüro mit halbhohen Trennwänden
      for (let k = 2; k < b - 1; k += 3) for (let i = 2; i < a - 1; i += 3) { if (!r.chance(.85)) continue; const t = r.chance(.85) ? W.HALF : W.WALL; if (r.chance(.8)) w.setH(x + i, z + k, 2, t); if (r.chance(.75)) w.setV(x + i, z + k, r.int(1, 2), t); }
    } else if (q.style === 'cells') { // gleichförmige Zellen
      const s = 3; for (let k = 0; k < b; k += s) for (let i = 0; i < a; i += s) { if (k > 0) { w.setH(x + i, z + k, s); if (r.chance(.8)) w.setH(x + i + 1, z + k, 1, r.pick([W.DOOR, W.OPEN, W.NONE])); } if (i > 0) { w.setV(x + i, z + k, s); if (r.chance(.8)) w.setV(x + i, z + k + 1, 1, r.pick([W.DOOR, W.OPEN, W.NONE])); } }
    }
  }
  w.zones = zones; w.r = r;
  // ---------- feste Orte ----------
  const placed = []; const far = (i, k, m) => placed.every((p) => { let a = Math.abs(p[0] - w.w(i)), b = Math.abs(p[1] - w.w(k)); a = Math.min(a, N - a); b = Math.min(b, N - b); return Math.hypot(a, b) >= m; });
  const spot = (a, b, min) => { for (let m = min; m >= 0; m -= 3) for (let t = 0; t < 260; t++) { const i = r.int(0, N - 1), k = r.int(0, N - 1); if (w.isFree(i - 1, k - 1, a + 2, b + 2) && far(i + a / 2, k + b / 2, m)) return [i, k]; } return [r.int(0, N - 1), r.int(0, N - 1)]; };
  const room = (name, a, b, min, opts = {}) => { const [i, k] = spot(a, b, min); w.clearRect(i, k, a, b); w.pillars = w.pillars.filter((p) => { const u = w.w(Math.floor(p.x / w.C - i + .5)), v = w.w(Math.floor(p.z / w.C - k + .5)); return !(u <= a && v <= b); });
    if (opts.wall !== false) w.rect(i, k, a, b, W.WALL); w.reserve(i, k, a, b, opts.lock ? 2 : 1); if (!opts.noDist) placed.push([w.w(i + a / 2), w.w(k + b / 2)]); return w.feat[name] = { i, k, a, b, x: w.wrap((i + a / 2) * w.C), z: w.wrap((k + b / 2) * w.C) }; };
  const door = (R, side, pos, t) => { // 0:+x 1:-x 2:+z 3:-z
    if (side === 0) w.setV(R.i + R.a, R.k + pos, 1, t); else if (side === 1) w.setV(R.i, R.k + pos, 1, t); else if (side === 2) w.setH(R.i + pos, R.k + R.b, 1, t); else w.setH(R.i + pos, R.k, 1, t); };
  // Startraum: hell, zwei Ausgänge
  const S = room('start', 6, 5, 0); const s0 = r.int(0, 3), s1 = (s0 + r.int(1, 3)) % 4; for (const s of [s0, s1]) { const L = s < 2 ? S.b : S.a, p = r.int(1, L - 3); door(S, s, p, W.NONE); door(S, s, p + 1, W.NONE); } S.free = [0, 1, 2, 3].filter((s) => s !== s0 && s !== s1);
  // Aufzug: Kabine (3x3) und Vorraum (3x4) hinter einer schweren Tür
  const es = r.int(0, 3), LA = room('liftall', es < 2 ? 7 : 3, es < 2 ? 3 : 7, 30, { lock: 1 }); const sub = (o, n) => { const i = es === 0 ? LA.i + o : es === 1 ? LA.i + 7 - o - n : LA.i, k = es === 2 ? LA.k + o : es === 3 ? LA.k + 7 - o - n : LA.k, a = es < 2 ? n : 3, b = es < 2 ? 3 : n; return { i: w.w(i), k: w.w(k), a, b, side: es, x: w.wrap((i + a / 2) * w.C), z: w.wrap((k + b / 2) * w.C) }; };
  const E = w.feat.lift = sub(0, 3), VR = w.feat.vest = sub(3, 4); w.rect(E.i, E.k, E.a, E.b, W.WALL); door(E, es, 1, W.DOOR); door(VR, es, 1, W.DOOR); delete w.feat.liftall;
  // vier Telefone
  const P1 = room('phone1', 4, 4, 13); { const s = r.int(0, 3); door(P1, s, 1, W.NONE); door(P1, s, 2, W.NONE); P1.side = s ^ 1; door(P1, s === 0 || s === 1 ? 2 : 0, r.int(0, 3), W.OPEN); }
  const P2 = room('phone2', 11, 10, 24, { wall: false }); // Telefon auf Tisch in leerer Halle
  const P3 = room('phone3', 5, 5, 24); { const s = r.int(0, 3); door(P3, s, 2, W.DOOR); P3.side = s ^ 1; P3.dark = 1; }
  const P4 = room('phone4', 6, 4, 24); { const s = r.pick([2, 3]); door(P4, s, r.int(0, 5), W.DOOR); door(P4, r.pick([0, 1]), r.int(0, 3), W.OPEN); P4.side = s ^ 1; }
  const TV = room('tv', 5, 4, 14); door(TV, r.int(0, 3), 1, W.DOOR); TV.dark = 1;
  const XM = room('xmas', 5, 5, 16); XM.side = r.int(0, 3); door(XM, XM.side, 2, W.DOOR); XM.dark = 2;
  const SH = room('show', 8, 7, 14, { wall: false });
  const MQ = room('mann', 7, 6, 14); { const s = r.int(0, 3); door(MQ, s, 2, W.OPEN); door(MQ, s, 3, W.OPEN); door(MQ, s ^ 1, 2, W.NONE); MQ.dark = 1; }
  // Partyraum: nur wenn Platz ist, abseits vom Start und vom Aufzug
  for (let t = 0; t < 900 && !w.feat.party; t++) { const i = r.int(0, N - 1), k = r.int(0, N - 1); if (!w.isFree(i - 1, k - 1, 8, 8) || !far(i + 3, k + 3, t < 600 ? 15 : 11)) continue; w.clearRect(i, k, 6, 6); w.pillars = w.pillars.filter((p) => { const u = w.w(Math.floor(p.x / w.C - i + .5)), v = w.w(Math.floor(p.z / w.C - k + .5)); return !(u <= 6 && v <= 6); }); w.rect(i, k, 6, 6, W.WALL); w.reserve(i, k, 6, 6, 1); const R = w.feat.party = { i, k, a: 6, b: 6, x: w.wrap((i + 3) * w.C), z: w.wrap((k + 3) * w.C), side: r.int(0, 3), pos: r.int(2, 3) }; placed.push([w.w(i + 3), w.w(k + 3)]); door(R, R.side, R.pos, W.DOOR); }
  // Verbindungen sicherstellen
  w.connect(r, S.i + 2, S.k + 2);
  // zu lange Sichtachsen brechen (nach 50 m endet die Kachel)
  const sight = (get, set) => { for (let k = 0; k < N; k++) { let run = 0; for (let i = 0; i < N * 2; i++) { if (get(i, k) === W.WALL) run = 0; else if (++run > 30) { for (let o = 0; o < 6; o++) { const ii = i - r.int(4, 24); if (!w.res[w.id(ii, k)] && !w.res[w.id(ii - 1, k)] && !w.res[w.id(ii, k - 1)]) { set(ii, k); run = 0; break; } } if (run) run = 20; } } } };
  sight((i, k) => w.getV(i, k), (i, k) => w.setV(i, k, 1)); sight((k, i) => w.getH(i, k), (k, i) => w.setH(i, k, 1));
  w.connect(r, S.i + 2, S.k + 2);
  // ---------- Leuchten ----------
  const inR = (R, i, k, m = 0) => { const u = w.w(i - R.i + m), v = w.w(k - R.k + m); return u < R.a + 2 * m && v < R.b + 2 * m; };
  for (const q of zones) if (r.chance(.24) && !inR(S, Math.floor(q.x + q.w / 2), Math.floor(q.z + q.d / 2), 10)) q.dark = 1;
  const zoneAt = (i, k) => zones.find((q) => w.w(i - q.x) < q.w && w.w(k - q.z) < q.d);
  for (let k = 0; k < w.NL; k++) for (let i = 0; i < w.NL; i++) {
    const ci = i * 3 + 1, ck = k * 3 + 1, q = zoneAt(ci, ck); let mode = 'ok', I = r.range(.86, 1.06), p = r();
    if (q.dark) { mode = p < .80 ? 'dead' : p < .93 ? 'flick' : 'ok'; } else mode = p < .07 ? 'dead' : p < .125 ? 'flick' : p < .16 ? 'dim' : 'ok';
    if (inR(S, ci, ck, 1)) mode = 'ok'; if (inR(P1, ci, ck, 2)) mode = 'ok';
    if (inR(P2, ci, ck, 0)) mode = r.chance(.55) ? 'dead' : 'ok'; for (const D of [P3, TV, w.feat.party]) if (D && inR(D, ci, ck)) mode = 'dead'; if (inR(MQ, ci, ck)) mode = r.chance(.5) ? 'flick' : 'dead'; if (inR(XM, ci, ck, 0)) mode = 'dead'; if (inR(E, ci, ck) || inR(VR, ci, ck)) mode = 'ok';
    if (mode === 'none') continue;
    w.lights.push({ i, k, idx: k * w.NL + i, x: (i * 3 + 1.5) * w.C, z: (k * 3 + 1.5) * w.C, rot: q.style === 'corr' ? (q.w >= q.d ? 0 : 1) : ((q.x + q.z) & 1), base: mode === 'dead' ? 0 : mode === 'dim' ? .35 : I, mode, I: 0, ph: r() * 100, on: 1 });
  }
  return w;
}
