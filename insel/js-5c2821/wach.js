// Der erste Moment auf der Insel: Du blinzelst, er zerrt seinen Schläger aus dem Rotor, merkt, dass du wach bist, und beugt sich über dich: "Schlaf weiter." BONK.
// Danach ist er wirklich weg. Kostet kein Leben. Zu mehreren kommt einer nach dem anderen dran, bei allen in derselben Reihenfolge, damit jeder denselben Tung sieht
import { clamp, ss, damp, dampA } from './util.js';
import { POSE } from './tung.js';
import { t } from './text.js';
const hyp = Math.hypot;
Object.assign(POSE, {
  beug: { b: [.34, 0, .06, -.05], R: [.46, 1.20, .30, .12, .80, -.58], L: [.34, .74, .40, .0, -.3, .95], k: [1, .25] },
  ruck: { b: [-.12, 0, .10, -.06], R: [.20, .98, .56, .05, -.36, .93], L: [.24, .96, .52, .0, .2, 1], k: [1, .4] },
});
// L: alle, die da liegen, der Reihe nach, [{ x, z, ich, f }]. zu = Blick zum Wrack
export function* schlafWeiter(g, L, zu) {
  const p = g.player, S = g.sahur, T = g.tung, A = g.audio, B = g.gfx.look, w = g.w, ui = g.ui, inp = g.input, R = w.rotorG.position, HUD = document.getElementById('hud'), TO = document.getElementById('touch');
  const nx = R.x + 1.0, nz = R.z + .6; let sk = 0, weg = false, raus = false, blick = 0; const LID = [[1, .35], [.50, .8], [.92, .3], [.22, .9], [.7, .22], [0, .9]]; let li = 0, lk = 0, l0 = 1;
  g.wachAus = () => { g.wachAus = null; g.wach = false; HUD.hidden = false; TO.style.visibility = ''; ui.balken(false); ui.skip(false); g.skipHeld = false; ui.title(''); A.duck(20000, .3); T.gaze = null; T.stop(); T.mood('ruhig'); S.weg(); p.shake = 0; B.flash = 0; };
  g.wach = true; HUD.hidden = true; TO.style.visibility = 'hidden'; ui.balken(true); ui.black(0); B.lid = 1; B.blur = 1; p.hid = { x: p.x, y: p.y, z: p.z, a: zu, eye: .34, m: 3.2, pm: 1.25, blind: 1, still: 1, t: 9 }; p.eye = .34; p.tilt = .62; p.lookLock = true; p.yaw = p.cy = p.ly = zu; p.pitch = p.cp = .02;
  S.neu(nx, nz, Math.atan2(R.x - nx, R.z - nz)); S.st = 'szene'; T.mood('boese'); T.pose('runter', 60); A.play('atem', { vol: .5 })?.stop?.(2.6);
  // Läuft bei jedem Bild mit: Lider, Blick, Überspringen (nur allein, zu mehreren soll keiner den anderen davonlaufen)
  const bild = (dt) => {
    if (li < LID.length) { lk = Math.min(1, lk + dt / LID[li][1]); B.lid = l0 + (LID[li][0] - l0) * ss(0, 1, lk); if (lk >= 1) { l0 = LID[li][0]; li++; lk = 0; } } B.blur = Math.max(0, B.blur - dt * .30); if (weg) return;
    const kx = S.x - p.x, kz = S.z - p.z, d = hyp(kx, kz), h = S.y + (blick ? 1.52 : 1.0) - p.ey; p.yaw = dampA(p.yaw, blick ? Math.atan2(-kx, -kz) : zu, 3.2, dt); p.pitch = damp(p.pitch, clamp(Math.atan2(h, d), -.2, 1.15), 4, dt); p.tilt = damp(p.tilt, blick ? .20 : .55, 1.3, dt); if (blick) T.gaze = S.zu.set(p.x, p.y + p.eye, p.z);
    if (!g.mp.an) { const H = g.skipHeld || inp.down('Space') || inp.down('KeyE'); sk = clamp(sk + (H ? dt / .7 : -dt * 2)); ui.skip(li > 2, sk); if (sk >= 1) raus = true; }
  };
  const warte = function* (s, f) { let q = 0; while (q < s && !raus) { const dt = g._dt; q += dt; if (f?.(dt, q)) break; bild(dt); yield 0; } };
  const an = (n, o = {}) => A.at(n, R.x, R.y, R.z, { vol: 1, ref: 5, ...o });
  // 1 – Der Schläger steckt im Rotor fest
  yield* warte(1.55); T.pose('ruck', 16); an('knarz2'); yield* warte(.45); T.pose('runter', 9); yield* warte(.35); T.pose('ruck', 18); an('knarz1', { rate: 1.15 }); an('metall0', { vol: .7 }); yield* warte(.42); T.pose('runter', 9); yield* warte(.30);
  T.pose('hoch', 15); an('metall1'); an('scheppern', { vol: .7 }); if (!raus) w.fx.funken(R.x, R.y + .5, R.z, 18, 3); yield* warte(.75); T.pose('schulter'); yield* warte(.45);
  // 2 – Er merkt, dass du blinzelst
  blick = 1; T.mood('irre'); yield* warte(.8, (dt) => { S.dreh(dt, p.x, p.z, 5); }); A.play('stich0', { vol: .55 });
  // 3 – Einer nach dem anderen
  let n = 0; for (const V of L) {
    if (raus && !V.ich) continue; const wo = () => (V.ich ? [p.x, p.z] : V.f?.da ? [V.f.x, V.f.z] : null); let q = wo(); if (!q) continue; const k = n++; // k: der wievielte. Der erste bekommt den ganzen Satz, der zweite "Du auch.", ab dem dritten gibt es nur noch BONK
    { const dx = R.x - q[0], dz = R.z - q[1], d = hyp(dx, dz) || 1, r = 1.46, zx = q[0] + dx / d * r, zz = q[1] + dz / d * r; T.pose('schulter'); yield* warte(6, (dt) => S.lauf(dt, zx, zz, k ? 2.3 : 2.5, { halt: .12 })); }
    yield* warte(k ? .22 : .34, (dt) => { S.v = damp(S.v, 0, 10, dt); S.dreh(dt, q[0], q[1], 9); }); S.v = 0; if (!raus && k < 2) { T.pose('beug', 7); yield* warte(k ? .15 : .45); const h = S.sprich(k ? 'u1' : 'u0', { jetzt: 1, leise: 1, laut: 1.15, max: 60 }); yield* warte(k ? 1.6 : 3, (dt, s) => { S.dreh(dt, q[0], q[1], 6); return s > .5 && (!h || h.fertig); }); if (!k) yield* warte(.28); }
    if (!raus) { const sp = 1.15; T.pose('hoch', 9); yield* warte(.16); T.play('hieb', sp); A.play('schwung0', { vol: V.ich ? .9 : .6, delay: .22 }); yield* warte(.49 / sp); }
    if (!V.ich) { q = wo() || q; A.at('bonk', q[0], S.y + .4, q[1], { vol: 1.1, ref: 6 }); w.fx.staub(q[0], S.y + .2, q[1], 10); if (!weg) p.shake = Math.max(p.shake, .5); yield* warte(.55); continue; }
    // Du bist dran
    A.play('bonk', { vol: 1.2 }); A.play('taiko', { vol: .5, rate: .8 }); ui.title(t('bonk'), '', 'bonk'); ui.skip(false); weg = true; li = 99; raus = false; p.shake = 1.6; B.flash = .8 * g.set.flash; A.duck(700, .1); { let k = 0; while (k < 1) { const dt = g._dt; k = Math.min(1, k + dt / .20); B.flash = Math.max(0, B.flash - dt * 4); p.tilt = .20 + k * .5; ui.black(ss(0, 1, k)); yield 0; } } B.flash = 0; B.lid = 0; yield* warte(.75); ui.title('');
  }
  yield* warte(.6); g.wachAus?.();
}
