// Der Aufzug schnappt zu: Die Hände des Wesens bleiben drin, fallen herunter und zucken aus. Kein Blut, nur schwarzer Staub.
// Sie gehören zur Ebene 0 und sind mit dem Laden der nächsten weg
import * as THREE from '../lib/three.module.min.js';
import { BacteriaBody, BONES as B } from './bacteria.js';
import { Kit } from './kit.js';
const V = THREE.Vector3, M4 = THREE.Matrix4, Q = THREE.Quaternion, KORN = 56, SEITE = [{ s: 1, fa: B.faL, ha: B.haL, f: B.fL }, { s: -1, fa: B.faR, ha: B.haR, f: B.fR }];
// Nur Hand, Finger und ein Stück Unterarm: dieselben Punkte wie beim ganzen Körper, eigene Dreiecksliste
function geo(S) {
  const G = BacteriaBody.G, a = G.attributes.aB, y = G.attributes.position, I = G.index, L = [], ok = (i) => { const b = Math.round(a.getX(i)); return b === S.ha || (b >= S.f && b < S.f + 5) || (b === S.fa && y.getY(i) < .70); };
  for (let i = 0; i < I.count; i += 3) { const q = [I.getX(i), I.getX(i + 1), I.getX(i + 2)]; if (q.every(ok)) L.push(...q); } const g = new THREE.BufferGeometry(); for (const k in G.attributes) g.setAttribute(k, G.attributes[k]); g.setIndex(L); return g;
}
const cache = [];
export function abgetrennt(g, L, body) {
  const e = g.ents, w = g.world, A = g.audio, ein = { x: -L.nx, z: -L.nz }, quer = { x: L.nz, z: -L.nx }, low = g.gfx.q.lowq, H = [];
  SEITE.forEach((S, i) => {
    const out = [...Array(B.N)].map(() => new M4()), mat = g.gfx.mats.raw(body.mat.vertexShader, body.mat.fragmentShader, { uBn: { value: out }, uWig: { value: 1 }, uSwell: { value: 0 }, uFadeB: { value: 1 }, uGlow: { value: 0 }, uMouth: { value: 0 } }, {}, { side: THREE.DoubleSide }); e.own.push(mat); const mesh = new THREE.Mesh(cache[i] ||= geo(S), mat); mesh.frustumCulled = false; mesh.renderOrder = 2; e.group.add(mesh);
    // Dort loslassen, wo die Hand gerade ist, aber sicher auf der Innenseite
    const c = new V(S.s * .31, .40, .04), X = body.out[S.ha], p = c.clone().applyMatrix4(X), q0 = new Q().setFromRotationMatrix(X), dx = w.d(L.x, w.wrap(p.x)), dz = w.d(L.z, w.wrap(p.z)), tief = Math.max(.30, Math.min(.6, dx * ein.x + dz * ein.z)), seit = Math.max(-.42, Math.min(.42, dx * quer.x + dz * quer.z)) || S.s * .1;
    const vor = i ? 1 : -1, a = .35 * vor + (Math.random() - .5) * .4, f = new V(ein.x * Math.cos(a) + quer.x * Math.sin(a), 0, ein.z * Math.cos(a) + quer.z * Math.sin(a)), Y = f.clone().negate(), Z = new V(0, -1, 0), qx = new V().crossVectors(Y, Z), q1 = new Q().setFromRotationMatrix(new M4().makeBasis(qx, Y, Z)); // Finger zeigen in die Kabine, Handfläche nach unten
    H.push({ S, out, mat, c, q0, q1, y: Math.max(.9, Math.min(1.6, p.y)), vy: .5 + i * .35, tief, seit, vt: .55 + i * .22, vs: ((seit < 0 ? -1 : 1) * .24 + (i ? .06 : -.02)), t: 0, liegt: 0, ph: Math.random() * 6, dreh: (i ? -1 : 1) * 6.283 });
  });
  // Staub: ein fester Vorrat Körner in einem Draw Call, auf Niedrig aus
  let staub = null; if (!low) { const k = new Kit(); k.box(.011, .011, .011, 0, 0, 0, [.008, .007, .007], .9, .002); const im = new THREE.InstancedMesh(k.build(), e.M.vi, KORN); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.frustumCulled = false; im.renderOrder = 2; im.count = 0; e.group.add(im); staub = { im, K: Array.from({ length: KORN }, () => ({ l: 0 })), i: 0, o: new THREE.Object3D() }; }
  const puste = (x, y, z, n, v) => { if (staub) for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, r = Math.random() * v; Object.assign(staub.K[staub.i++ % KORN], { l: 1, d: .5 + Math.random() * .6, x, y, z, vx: Math.cos(a) * r + ein.x * v * .5, vy: Math.random() * v, vz: Math.sin(a) * r + ein.z * v * .5, s: .5 + Math.random() * 1.3 }); } };
  const ort = (h) => [w.wrap(L.x + ein.x * h.tief + quer.x * h.seit), w.wrap(L.z + ein.z * h.tief + quer.z * h.seit)], x = new M4(), T0 = new M4(), R = new M4(), q = new Q(), q2 = new Q(), ax = new V(0, 1, 0), eins = new V(1, 1, 1); for (const h of H) { const [a, b] = ort(h); puste(a, h.y, b, 16, .9); }
  // Der Blick geht kurz mit nach unten, danach ist er wieder ganz frei
  const z = { H, staub }, P = g.player; let blick = 0; e.tick.push((dt) => {
    if ((blick += dt) > .15 && blick < 1.1 && P.pitch > -.60) P.pitch += (-.62 - P.pitch) * Math.min(1, dt * 4.5);
    for (const h of H) {
      h.t += dt; const [px, pz] = ort(h); if (!h.liegt) { h.vy -= 9.8 * dt; h.y += h.vy * dt; h.tief = Math.min(.70 + h.ph * .012, h.tief + h.vt * dt); h.seit += h.vs * dt; if (h.y < .055) { h.y = .055; if (h.vy < -1.6) { h.vy = -h.vy * .22; A.at('klopf', px, .1, pz, { vol: .9, ref: 2, rate: .8 }); puste(px, .08, pz, 10, .45); } else { h.liegt = 1e-3; } h.auf = 1; } } else h.liegt += dt;
      const u = h.auf ? 1 : Math.min(1, h.t / .55), e2 = u * u * (3 - 2 * u); q.slerpQuaternions(h.q0, h.q1, e2); if (!h.auf) q.multiply(q2.setFromAxisAngle(ax, h.dreh * e2));
      // Zucken: erst ein Krampf, dann immer seltener, zwei späte Nachzügler
      const l = h.liegt, k = Math.exp(-l / 2.1), spaet = Math.exp(-Math.pow((l - 5.2 - h.ph * .12) / .16, 2)) + .7 * Math.exp(-Math.pow((l - 7.6 + h.ph * .1) / .12, 2)), pul = l ? k * Math.pow(Math.max(0, Math.sin(l * 10.5 + h.ph)), 3) + .8 * spaet : .5; h.mat.uniforms.uWig.value = .15 + 1.1 * k;
      x.compose(new V(w.near(px, g.cam.x), h.y + pul * .05, w.near(pz, g.cam.z)), q, eins).multiply(T0.makeTranslation(-h.c.x, -h.c.y, -h.c.z)); h.out[h.S.ha].copy(x); h.out[h.S.fa].copy(x);
      for (let f = 0; f < 5; f++) { const a = (f - 2) * .30, bx = h.S.s * .31 + Math.sin(a) * .085, by = .385, cu = -(.16 + .85 * pul * (.6 + .4 * Math.sin(f * 2.3 + h.ph + l * 3)) + .22 * Math.min(1, l / 3)); h.out[h.S.f + f].copy(x).multiply(T0.makeTranslation(bx, by, .04)).multiply(R.makeRotationX(cu)).multiply(T0.makeTranslation(-bx, -by, -.04)); }
    }
    if (staub) { const o = staub.o; let n = 0; for (const s of staub.K) { if (s.l <= 0) continue; s.l -= dt / s.d * .7; s.vy -= 2.2 * dt; const b = Math.exp(-dt * 2.2); s.vx *= b; s.vz *= b; s.x += s.vx * dt; s.z += s.vz * dt; s.y = Math.max(.006, s.y + s.vy * dt); if (s.l <= 0) continue; o.position.set(s.x, s.y, s.z); o.rotation.set(s.l * 9, s.s * 5, 0); o.scale.setScalar(s.s * Math.min(1, s.l * 2.5)); o.updateMatrix(); staub.im.setMatrixAt(n++, o.matrix); } if (n || staub.im.count) { staub.im.count = n; staub.im.instanceMatrix.needsUpdate = true; } }
  }); return z;
}
