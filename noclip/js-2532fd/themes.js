// Aussehen der einzelnen Ebenen
export const THEMES = {
  home: { wall: { map: 'wallpaper', s: 1.2, t: 3 }, floor: { map: 'wood', s: 1.6, t: 3 }, ceil: { map: 'ceiling', s: 1.6, t: 2 }, wallCol: [.60, .52, .40], floorCol: [.78, .66, .50], lhalf: [.2, .2], panelKind: 2, panelDrop: .05,
    light: [1, .80, .55], bounce: [1, .70, .40], fogTint: [1, .8, .6], fog: .004, flux: 6.0, panelL: 5, panelCol: [1, .82, .58], rho: [.34, .52, .7], decay: 0, grade: [1.04, 1.0, .93], sat: 1.05, exp: 1.05, gain: 6 },
  garage: { wall: { map: 'concrete', s: 2.4, t: 1 }, floor: { map: 'concrete', s: 2.4, t: 1 }, ceil: { map: 'concrete', s: 2.4, t: 1 }, wallCol: [.42, .33, .085], lhalf: [.075, .6], panelKind: 1, panelDrop: .10, lines: 1,
    light: [.88, 1, .92], bounce: [.74, .82, .70], fogTint: [.60, .72, .64], fog: .015, flux: 6.2, panelL: 10, panelCol: [.88, 1, .93], rho: [.17, .32, .30], decay: .5, grade: [.97, 1.02, .97], sat: .88, exp: 1.34, gain: 6 },
  pool: { pool: 1, wall: { map: 'tile', s: 1.2, t: 2 }, floor: { map: 'tile', s: 1.2, t: 2 }, ceil: { map: 'tile', s: 1.2, t: 2 }, lhalf: [.52, .52], panelKind: 2, panelDrop: .03,
    light: [.94, 1, .985], bounce: [.60, .95, .93], fogTint: [.62, .95, .95], fog: .009, flux: 16, panelL: 6.5, panelCol: [.95, 1, 1], rho: [.55, .72, .72], decay: .5, grade: [.96, 1.01, 1.03], sat: 1.08, exp: 1.05, gain: 5 },
  tunnel: { wall: { map: 'concrete', s: 2.4, t: 1 }, floor: { map: 'concrete', s: 2.4, t: 1 }, ceil: { map: 'concrete', s: 2.4, t: 1 }, wallCol: [.27, .34, .28], lhalf: [.13, .13], panelKind: 2, panelDrop: .13,
    light: [1, .66, .33], bounce: [1, .55, .27], fogTint: [.85, .56, .36], fog: .026, flux: 7.2, panelL: 15, panelCol: [1, .70, .38], rho: [.22, .34, .30], decay: .85, grade: [1.03, 1.0, .93], sat: .98, exp: 1.32, gain: 6.5 },
  klinik: { wall: { map: 'concrete', s: 2.4, t: 5 }, floor: { map: 'concrete', s: 2.4, t: 5 }, ceil: { map: 'ceiling', s: 1.2, t: 0 }, lhalf: [.16, .6], panelKind: 0, missing: .03,
    light: [.93, 1, .97], bounce: [.78, .96, .88], fogTint: [.72, .92, .86], fog: .014, flux: 6.4, panelL: 8, panelCol: [.94, 1, .98], rho: [.42, .50, .66], decay: .55, grade: [.97, 1.02, .99], sat: .95, exp: 1.25, gain: 6 },
  hof: { wall: { map: 'concrete', s: 2.4, t: 4 }, floor: { map: 'concrete', s: 2.4, t: 4 }, ceil: { map: 'concrete', s: 2.4, t: 4 }, lhalf: [.6, .6], panelKind: 0,
    light: [1, .965, .945], bounce: [1, .93, .88], fogTint: [.80, .74, .74], fog: .0035, flux: 9.5, amb: .40, HF: [.05, .24, .50, .78], panelL: 1, panelCol: [1, .97, .95], rho: [.24, .62, .5], decay: .4, grade: [1.03, .985, .955], sat: 1.0, exp: 1.72, gain: 5 },
  level0: { wall: { map: 'wallpaper', s: 1.2, t: 0 }, floor: { map: 'carpet', s: 1.2, t: 0 }, ceil: { map: 'ceiling', s: 1.2, t: 0 }, lhalf: [.3, .6],
    light: [1, .955, .80], bounce: [1, .80, .40], fogTint: [.95, .86, .55], fog: .010, flux: 6.4, panelL: 6.6, panelCol: [1, .965, .85], rho: [.40, .66, .74], decay: .42, missing: .006, grade: [1.03, 1.0, .90], sat: 1.03, exp: 1.45, gain: 6 },
};
