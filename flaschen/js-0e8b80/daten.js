// Kämpfer und Angriffe. Alle Zeiten in Bildern (60 je Sekunde), Längen in Metern, Schaden von 1000 Leben.
// s: Anlauf, a: trifft, r: Erholung, d: Schaden, hs/bs: Betäubung bei Treffer/Block, kb: Rückstoß, b: Trefferfeld [x0, x1, y0, y1] vor dem Kämpfer
// lv: 'm' überall blockbar, 'l' nur geduckt, 'h' nur stehend. c: worein man abbrechen darf. kd: wirft um. la: schleudert hoch
export const B = { L: 1, R: 2, U: 4, D: 8, P: 16, K: 32, S: 64, T: 128, X: 256 };
export const HP = 1000, DRUCK = 100, WAND = 6.4, ZEIT = 75 * 60;
const N = {
  P1: { s: 4, a: 3, r: 8, d: 32, hs: 15, bs: 11, kb: .045, b: [.2, 1.12, .75, 1.35], c: ['P2', 'K1', 'sp'], snd: 0 },
  P2: { s: 5, a: 3, r: 10, d: 36, hs: 17, bs: 12, kb: .055, b: [.2, 1.18, .75, 1.4], c: ['P3', 'K1', 'sp'], mx: .02, snd: 0 },
  P3: { s: 8, a: 4, r: 17, d: 62, hs: 21, bs: 14, kb: .10, b: [.2, 1.32, .7, 1.6], c: ['sp'], mx: .035, snd: 1 },
  K1: { s: 8, a: 4, r: 15, d: 66, hs: 20, bs: 14, kb: .085, b: [.2, 1.5, .5, 1.25], c: ['sp'], mx: .012, snd: 1 },
  K2: { s: 19, a: 4, r: 17, d: 84, hs: 22, bs: 15, kb: .08, b: [.1, 1.3, .3, 1.7], lv: 'h', mx: .03, snd: 1 },
  cP: { s: 5, a: 3, r: 8, d: 28, hs: 14, bs: 10, kb: .045, b: [.2, 1.1, .3, .85], c: ['cK', 'sp'], cr: 1, snd: 0 },
  cK: { s: 8, a: 4, r: 20, d: 64, hs: 20, bs: 13, kb: .06, b: [.2, 1.5, 0, .45], lv: 'l', kd: 1, c: ['sp'], cr: 1, snd: 1 },
  jP: { s: 5, a: 10, r: 6, d: 52, hs: 18, bs: 12, kb: .055, b: [0, 1.0, .3, 1.2], lv: 'h', air: 1, snd: 0 },
  jK: { s: 7, a: 10, r: 8, d: 72, hs: 21, bs: 14, kb: .07, b: [.05, 1.2, -.05, .9], lv: 'h', air: 1, snd: 1 },
  T: { s: 5, a: 2, r: 22, d: 125, b: [.1, .95, .2, 1.5], grab: 1 },
  X: { s: 12, a: 66, r: 26, d: 26, hs: 24, bs: 9, kb: .02, b: [.5, 9, .62, 1.62], mul: 6, chip: .22, sup: 1, inv: [0, 14] },
};
const F = (o) => o; // Lesbarkeit
export const KERLE = [
  F({ id: 'kola', form: 'kontur', hp: 1040, v: 1.06, dm: 1.09, S0: { n: 0, s: 14, r: 21, proj: { x: .8, y: 1.05, vx: .105, w: .26, h: .24, d: 62, hs: 20, bs: 14, kb: .08, t: 90 } },
    S1: { s: 11, a: 12, r: 17, d: 88, hs: 22, bs: 13, kb: .13, b: [.1, 1.05, .4, 1.5], mv: [8, 23, .13], kd: 1 }, S2: { s: 4, a: 13, r: 27, d: 104, hs: 30, bs: 14, kb: .05, b: [.0, 1.0, .5, 2.2], inv: [0, 8], la: .175, up: .15, mx: .035 } }),
  F({ id: 'pepzi', form: 'pet', hp: 980, v: 1.16, dm: 1.02, S0: { s: 11, r: 19, proj: { x: .8, y: 1.05, vx: .15, w: .22, h: .2, d: 48, hs: 18, bs: 12, kb: .06, t: 70 } },
    S1: { s: 9, a: 21, r: 15, d: 36, hs: 19, bs: 12, kb: .06, b: [.1, 1.1, .4, 1.5], mv: [6, 28, .15], mul: 7, fin: { d: 44, kd: 1, kb: .12 } }, S2: { s: 5, a: 14, r: 26, d: 56, hs: 28, bs: 13, kb: .03, b: [0, .95, .5, 2.2], inv: [0, 7], la: .16, up: .16, mx: .04, mul: 7 } }),
  F({ id: 'spritz', form: 'gruen', hp: 940, v: .96, dm: .96, S0: { s: 16, r: 20, proj: { x: .8, y: 1.0, vx: .055, w: .36, h: .34, d: 58, hs: 22, bs: 16, kb: .09, t: 150, hit: 2 } },
    S1: { s: 13, a: 6, r: 22, d: 74, hs: 21, bs: 15, kb: .15, b: [.4, 3.3, .85, 1.35], strahl: 1 }, S2: { s: 6, a: 12, r: 26, d: 98, hs: 30, bs: 14, kb: .06, b: [-.1, 1.05, .4, 2.3], inv: [0, 9], la: .18, up: .13, mx: .02 } }),
  F({ id: 'fanta', form: 'rillen', hp: 1010, v: 1.06, dm: 1.06, S0: { s: 13, r: 20, proj: { x: .7, y: 1.35, vx: .085, vy: .06, g: .006, bo: .115, w: .28, h: .28, d: 60, hs: 21, bs: 14, kb: .08, t: 120 } },
    S1: { s: 10, a: 24, r: 14, d: 82, hs: 21, bs: 12, kb: .10, b: [-.2, .75, 0, 1.0], mv: [6, 32, .135], kd: 1, duck: 1, roll: 1 }, S2: { s: 5, a: 13, r: 27, d: 100, hs: 30, bs: 14, kb: .05, b: [0, 1.0, .5, 2.2], inv: [0, 8], la: .175, up: .15, mx: .03 } }),
  F({ id: 'bulle', form: 'dose', hp: 930, v: 1.22, dm: 1.02, dj: 1, S0: { s: 12, r: 20, proj: { x: .8, y: 1.1, vx: .12, w: .3, h: .3, d: 50, hs: 19, bs: 13, kb: .12, t: 60 } },
    S1: { s: 15, a: 16, r: 17, d: 98, hs: 23, bs: 14, kb: .15, b: [.1, 1.1, .5, 1.6], mv: [12, 31, .175], arm: 1, kd: 1 }, S2: { s: 4, a: 18, r: 24, d: 94, hs: 30, bs: 14, kb: .04, b: [-.1, 1.0, .4, 2.3], inv: [0, 8], la: .19, up: .205, mx: .03 } }),
  F({ id: 'monsta', form: 'gross', hp: 1060, v: .7, dm: .9, S0: { s: 18, r: 22, proj: { x: .8, y: .3, vx: .075, w: .34, h: .34, d: 78, hs: 22, bs: 15, kb: .10, t: 75, lv: 'l' } },
    S1: { s: 17, a: 10, r: 32, d: 150, b: [.1, 1.05, .2, 1.6], mv: [6, 26, .10], grab: 1, arm: 1 }, S2: { s: 9, a: 15, r: 25, d: 122, hs: 30, bs: 15, kb: .08, b: [-.9, 1.1, .6, 2.1], arm: 2, la: .15, up: .05, mx: .03, spin: 1 } }),
  F({ id: 'kapri', form: 'beutel', hp: 1000, v: 1.14, dm: 1.08, S0: { s: 11, a: 4, r: 19, d: 66, hs: 20, bs: 13, kb: .10, b: [.4, 2.9, .9, 1.35], halm: 1 },
    S1: { s: 12, a: 16, r: 15, d: 76, hs: 21, bs: 13, kb: .09, b: [-.1, .9, -.1, 1.1], mv: [6, 30, .12], hop: .125, lv: 'h', kd: 1 }, S2: { s: 7, a: 10, r: 24, d: 96, hs: 30, bs: 14, kb: .10, b: [-1.05, 1.05, 0, 2.1], inv: [0, 12], la: .15, blas: 1 } }),
  F({ id: 'alm', form: 'krug', hp: 1040, v: .94, dm: 1.03, S0: { s: 15, r: 21, proj: { x: .7, y: 1.1, vx: .095, w: .42, h: .55, d: 56, hs: 23, bs: 15, kb: .13, t: 42 } },
    S1: { s: 10, a: 28, r: 15, d: 34, hs: 20, bs: 13, kb: .05, b: [.0, 1.25, .1, 1.4], mv: [8, 38, .075], mul: 7, fin: { d: 50, kd: 1, kb: .13 } }, S2: { s: 6, a: 13, r: 27, d: 102, hs: 30, bs: 14, kb: .05, b: [0, 1.05, .5, 2.25], inv: [0, 8], la: .18, up: .14, mx: .03 } }),
];
for (const k of KERLE) { k.mv = {}; for (const n in N) k.mv[n] = { ...N[n], n }; for (const n of ['S0', 'S1', 'S2']) k.mv[n] = { a: 0, d: 0, ...k[n], n, chip: .15, sp: 1, snd: 2 }; k.w = k.form === 'gross' ? .46 : k.form === 'dose' ? .32 : k.form === 'beutel' ? .42 : .37; k.h = k.form === 'gross' ? 1.95 : k.form === 'beutel' ? 1.55 : 1.8; for (const n in k.mv) { const m = k.mv[n]; m.n1 = m.s + m.a; m.n2 = m.s + m.a + m.r; } }
export const FIN = [600, 640, 620]; // Länge der drei Finisher in Bildern
