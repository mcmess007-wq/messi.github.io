// Insel: Höhenkarte, Bodenarten, Gelände in Stufen (nah fein, fern grob) mit weichem Übergang
import * as THREE from '../lib/three.module.min.js';
import { asset, image, pixels, json, clamp, b64 } from './util.js';
import { Kurs } from './kurs.js';

export class Terrain {
  constructor(gfx) { this.g = gfx; }
  async load(step) {
    const g = this.g, [W, h, w, s, n] = await Promise.all([json('assets/world/world.json'), image('assets/world/h.png'), image('assets/world/w.png'), image('assets/world/s.png'), image('assets/world/n.png')]); this.W = W; const N = this.N = W.n, M = this.M = W.m; this.C = W.c; const p = pixels(h), H = this.H = new Float32Array(N * N), path = this.path = new Uint8Array(N * N); for (let i = 0; i < N * N; i++) { H[i] = ((p[i * 4] << 8) | p[i * 4 + 1]) / 65535 * 96 - 24; path[i] = p[i * 4 + 2]; }
    this.kurs = new Kurs(); this.kurs.forme(H, N, this.C, this.M); this.bachbett(H);
    const q = pixels(w); this.kr = new Uint8Array(N * N); this.gr = new Uint8Array(N * N); this.hi = new Uint8Array(N * N); for (let i = 0; i < N * N; i++) { this.kr[i] = q[i * 4]; this.gr[i] = q[i * 4 + 1]; this.hi[i] = q[i * 4 + 2]; }
    const tx = (img, o = {}) => { const t = new THREE.Texture(img); t.flipY = false; t.generateMipmaps = !!o.mip; t.minFilter = o.mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.magFilter = THREE.LinearFilter; t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = o.rep ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.anisotropy = o.an || 1; t.needsUpdate = true; return t; };
    // Höhe als Kommazahl für den Vertex-Shader, r = Höhe, g = Weg
    const hf = new Float32Array(N * N); hf.set(H); const ht = this.ht = new THREE.DataTexture(hf, N, N, THREE.RedFormat, THREE.FloatType); ht.minFilter = ht.magFilter = THREE.NearestFilter; ht.needsUpdate = true;
    const hb = new Uint8Array(N * N * 4); for (let i = 0; i < N * N; i++) { hb[i * 4] = p[i * 4 + 2]; const d = clamp((H[i] + 12) / 24) * 65535 | 0; hb[i * 4 + 1] = d >> 8; hb[i * 4 + 2] = clamp((H[i] + 6) / 12) * 255; hb[i * 4 + 3] = 255; } const lo = this.lo = new THREE.DataTexture(hb, N, N); lo.minFilter = lo.magFilter = THREE.LinearFilter; lo.needsUpdate = true; // g/b: Höhe grob für Wasser (weich gefiltert)
    const U = g.U; U.uWorld.value = tx(w); U.uMap.value = M; this.U = { uHt: { value: ht }, uLo: { value: lo }, uSp: { value: tx(s) }, uNr: { value: tx(n, { an: 4 }) }, uTc: { value: null }, uTn: { value: null }, uWet: { value: 0 } };
  }
  // Bachbett unter die Wasserlinie graben: Der ebene Platz am Becken lag sonst höher als das Wasser, und der Bach verschwand im Kies.
  // Oben an der Felswand dazu eine Quelle mit Rinne, aus der der Wasserfall kommt. bachY = Wasserspiegel je Punkt des Bachs
  bachbett(H) {
    const N = this.N, C = this.C, M = this.M, B = this.W.bach, Y = this.bachY = B.map((p) => { const k = clamp((Math.hypot(p[0] + 54, p[1] + 46) - 10) / 11); return 6.42 + (Math.min(p[2] - .16, 6.42) - 6.42) * k * k * (3 - 2 * k); }), F = this.fallO = { x: -54, z0: -61.2, z1: -59.4, y: 22.3 };
    const um = (x0, z0, x1, z1, R, f) => { const a = Math.max(0, Math.floor((Math.min(x0, x1) - R + M / 2) / C)), b = Math.min(N - 1, Math.ceil((Math.max(x0, x1) + R + M / 2) / C)), c = Math.max(0, Math.floor((Math.min(z0, z1) - R + M / 2) / C)), d = Math.min(N - 1, Math.ceil((Math.max(z0, z1) + R + M / 2) / C)), ex = x1 - x0, ez = z1 - z0, l = ex * ex + ez * ez || 1; for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) { const x = i * C - M / 2, z = j * C - M / 2, t = clamp(((x - x0) * ex + (z - z0) * ez) / l), q = Math.hypot(x - x0 - ex * t, z - z0 - ez * t); if (q < R) { const k = j * N + i; H[k] = Math.min(H[k], f(q, t)); } } };
    const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
    for (let i = 1; i < B.length; i++) um(B[i - 1][0], B[i - 1][1], B[i][0], B[i][1], 6, (q, t) => Y[i - 1] + (Y[i] - Y[i - 1]) * t - .42 + ss(1.2, 3.4, q) * 1.0 + Math.max(0, q - 3.4) * .8);
    um(F.x, F.z0, F.x, F.z1, 4.5, (q, t) => F.y - .45 - t * .25 + ss(.9, 2.3, q) * .9 + Math.max(0, q - 2.3) * .9);
  }
  // Steht hier Wasser aus Bach oder Wasserfall? Dort wächst nichts
  nass(x, z, r = 1.9) { const F = this.fallO; if (Math.abs(x - F.x) < r + .5 && z > F.z0 - 2 && z < -51) return true; const B = this.W.bach; for (let i = 1; i < B.length; i++) { const [a, b] = B[i - 1], ex = B[i][0] - a, ez = B[i][1] - b, t = clamp(((x - a) * ex + (z - b) * ez) / (ex * ex + ez * ez)); if (Math.hypot(x - a - ex * t, z - b - ez * t) < r) return true; } return false; }
  // Höhe an einem Punkt (weich)
  h(x, z) { const N = this.N, a = clamp((x + this.M / 2) / this.C, 0, N - 1.001), b = clamp((z + this.M / 2) / this.C, 0, N - 1.001), i = a | 0, j = b | 0, u = a - i, v = b - j, H = this.H, k = j * N + i; return (H[k] * (1 - u) + H[k + 1] * u) * (1 - v) + (H[k + N] * (1 - u) + H[k + N + 1] * u) * v; }
  at(A, x, z) { const N = this.N, a = Math.round((x + this.M / 2) / this.C), b = Math.round((z + this.M / 2) / this.C); return a < 0 || b < 0 || a >= N || b >= N ? 0 : A[b * N + a] / 255; }
  slope(x, z, e = .8) { return Math.hypot(this.h(x + e, z) - this.h(x - e, z), this.h(x, z + e) - this.h(x, z - e)) / (2 * e); }
  nrm(x, z, out, e = .6) { return out.set(this.h(x - e, z) - this.h(x + e, z), 2 * e, this.h(x, z - e) - this.h(x, z + e)).normalize(); }
  build(tc, tn) {
    const g = this.g; this.U.uTc.value = tc; this.U.uTn.value = tn; const n = 32; const pos = new Float32Array((n + 1) * (n + 1) * 2); for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { pos[(j * (n + 1) + i) * 2] = i; pos[(j * (n + 1) + i) * 2 + 1] = j; }
    const ix = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; (i + j) & 1 ? ix.push(a, c, b, b, c, d) : ix.push(a, c, d, a, d, b); }
    const G = this.G = new THREE.InstancedBufferGeometry(); G.setAttribute('aG', new THREE.BufferAttribute(pos, 2)); G.setIndex(ix); this.cap = 420; this.inst = new THREE.InstancedBufferAttribute(new Float32Array(this.cap * 4), 4); this.inst.setUsage(THREE.DynamicDrawUsage); G.setAttribute('iA', this.inst); G.instanceCount = 0;
    this.m = g.mat({ u: this.U, v: /* glsl */`in vec2 aG; in vec4 iA; uniform sampler2D uHt; out vec3 vP;
      float H(vec2 g){ ivec2 i = clamp(ivec2(g), ivec2(0), ivec2(511)); return texelFetch(uHt, i, 0).r; }
      void main(){ vec2 g = aG; float st = iA.z; vec2 w = iA.xy + g*st; float d = distance(uCam.xz, w*.75 - uMap*.5); float k = smoothstep(.72, .96, d/iA.w); vec2 fr = fract(g*.5)*2.; vec2 g2 = g - fr*k; vec2 a = iA.xy + g2*st; vec2 f = fract(a), b = floor(a); float h = mix(mix(H(b), H(b + vec2(1., 0.)), f.x), mix(H(b + vec2(0., 1.)), H(b + vec2(1., 1.)), f.x), f.y); vP = vec3(a.x*.75 - uMap*.5, h, a.y*.75 - uMap*.5); proj(vP); }`,
      f: /* glsl */`in vec3 vP; uniform sampler2D uSp, uNr, uLo; uniform highp sampler2DArray uTc, uTn; uniform float uWet;
      vec2 dX, dY; vec3 A; vec3 NN; float HH; float Wt;
      // Ebene l mit Gewicht w einmischen: Höhe des Reliefs entscheidet, was oben liegt
      void lay(float l, float w, float sc, float ro, inout vec4 ac, inout vec3 an){ if(w < .012) return; vec2 u = vP.xz*sc; vec2 gx = dX*sc, gy = dY*sc; vec3 c = textureGrad(uTc, vec3(u, l), gx, gy).rgb; vec3 n = textureGrad(uTn, vec3(u, l), gx, gy).rgb; vec2 u2 = mat2(.82, -.57, .57, .82)*u*.27; vec3 c2 = textureGrad(uTc, vec3(u2, l), gx*.27, gy*.27).rgb; float q = w*(.30 + n.b) ; q = pow(q, 3.) + w*.004; c = mix(c, c2, .38); ac += vec4(c, ro - n.b*.12)*q; an += vec3(n.rg*2.-1., n.b)*q; Wt += q; }
      void main(){ if(uPass > .5){ oC = vec4(1.); return; }
        vec2 mu = mapUv(vP.xz); vec4 nr = texture(uNr, (vP.xz + uMap*.5)/uMap); vec3 N; N.xz = nr.rg*2.-1.; N.y = sqrt(max(1.-dot(N.xz, N.xz), .02)); vec4 sp = texture(uSp, mu), wd = texture(uWorld, mu); float pa = texture(uLo, mu).r; float ma = texture(uNoise, vP.xz*.013).r, mi = texture(uNoise, vP.xz*.11).r;
        dX = dFdx(vP.xz); dY = dFdy(vP.xz); float sl = 1.-N.y; float rock = smoothstep(.20, .36, sl + (mi - .5)*.16); float sand = smoothstep(.32, .62, sp.g + (mi - .5)*.35)*(1.-rock*.85); float path = smoothstep(.28, .62, pa + (mi - .5)*.5)*(1.-rock); float kies = smoothstep(.35, .7, sp.r + (mi - .5)*.4)*(1.-rock*.6); float gr = smoothstep(.22, .62, wd.g*1.1 + (ma - .5)*.7)*(1.-sand)*(1.-path)*(1.-kies)*(1.-rock);
        vec4 ac = vec4(0.); vec3 an = vec3(0.); Wt = 0.; float b = (1.-sand)*(1.-path)*(1.-kies)*(1.-rock);
        lay(0., sand*(1.-path*.5), .42, .93, ac, an); lay(1., b*(1.-gr), .36, .94, ac, an); lay(2., gr, .40, .93, ac, an); lay(3., path*(1.-sand*.7), .38, .92, ac, an); lay(6., kies, .55, .8, ac, an);
        if(rock > .012){ vec3 w3 = abs(N); w3 = pow(w3, vec3(4.)); w3 /= w3.x + w3.y + w3.z; vec3 P = vP*.17; vec3 dx = dFdx(P), dy = dFdy(P); vec3 c = vec3(0.), n = vec3(0.); vec3 rn = vec3(0.); 
          if(w3.x > .05){ vec3 t = textureGrad(uTn, vec3(P.zy*vec2(1., -1.), 4.), dx.zy*vec2(1., -1.), dy.zy*vec2(1., -1.)).rgb; c += textureGrad(uTc, vec3(P.zy*vec2(1., -1.), 4.), dx.zy*vec2(1., -1.), dy.zy*vec2(1., -1.)).rgb*w3.x; rn += vec3(0., t.g*2.-1., t.r*2.-1.)*w3.x; n.z += t.b*w3.x; }
          if(w3.z > .05){ vec3 t = textureGrad(uTn, vec3(P.xy*vec2(1., -1.), 4.), dx.xy*vec2(1., -1.), dy.xy*vec2(1., -1.)).rgb; c += textureGrad(uTc, vec3(P.xy*vec2(1., -1.), 4.), dx.xy*vec2(1., -1.), dy.xy*vec2(1., -1.)).rgb*w3.z; rn += vec3(t.r*2.-1., t.g*2.-1., 0.)*w3.z; n.z += t.b*w3.z; }
          if(w3.y > .05){ vec3 t = textureGrad(uTn, vec3(P.xz, 4.), dx.xz, dy.xz).rgb; c += textureGrad(uTc, vec3(P.xz, 4.), dx.xz, dy.xz).rgb*w3.y; rn += vec3(t.r*2.-1., 0., -(t.g*2.-1.))*w3.y; n.z += t.b*w3.y; }
          float q = pow(rock*(.42 + n.z), 3.) + .004*rock; float mo = smoothstep(.45, .75, sp.b*.6 + N.y*.55 + (mi - .5)*.4)*smoothstep(1.2, 4., vP.y); c = mix(c, c*vec3(.62, .82, .42)*1.15, mo*.75); ac += vec4(c, .86 - .2*n.z)*q; an += vec3(rn.x, -rn.z, n.z)*q; N = normalize(N + vec3(0., rn.y, 0.)*.5*rock*(q/(Wt + q))); Wt += q; }
        ac /= max(Wt, 1e-5); an /= max(Wt, 1e-5); vec3 al = ac.rgb*(.80 + .42*ma); float ro = ac.a; 
        // nasser Sand an der Wasserlinie
        float sw = .10 + .13*sin(uTime*.55 + vP.x*.05 + ma*5.); float wet = smoothstep(sw + .42, sw, vP.y - uWet)*(1.-rock*.4); al *= mix(1., .52, wet); ro = mix(ro, .22, wet*smoothstep(-.2, .1, vP.y)); vec3 n = normalize(N + vec3(an.x, 0., -an.y)*mix(1., .35, wet)*.95);
        float ao = nr.b*mix(1., .62 + .42*an.z, .8); vec3 c = lit(vP, n, al, ro, 0., ao, 0., 1.2); 
        if(vP.y < 0.){ float t = uTime*.7; float ca = texture(uNoise, vP.xz*.16 + vec2(t*.021, t*.013)).r + texture(uNoise, vP.xz*.21 - vec2(t*.017, -t*.019)).r; ca = pow(sat(1.-abs(ca - 1.)*4.6), 3.); c += al*uSunC*ca*.42*exp(vP.y*.55)*smoothstep(0., -.4, vP.y); }
        oC = vec4(foggy(c, vP), 0.); }` });
    this.mesh = new THREE.Mesh(G, this.m); this.mesh.frustumCulled = false; g.scene.add(this.mesh);
    // Für die Schatten eigene Kachellisten: nur was wirklich in die Schattenkarte fällt
    this.sh = [1, 2].map((l) => { const H = new THREE.InstancedBufferGeometry(); for (const k in G.attributes) if (G.attributes[k] !== this.inst) H.setAttribute(k, G.attributes[k]); H.setIndex(G.index); const inst = new THREE.InstancedBufferAttribute(new Float32Array(this.cap * 4), 4); inst.setUsage(THREE.DynamicDrawUsage); const nm = Object.keys(G.attributes).find((k) => G.attributes[k] === this.inst); H.setAttribute(nm, inst); const m = new THREE.Mesh(H, this.m); m.frustumCulled = false; m.layers.set(l); g.scene.add(m); return { H, inst }; }); this.fr = new THREE.Frustum(); this.bx = new THREE.Box3(); this.mm = this._mm();
  }
  // kleinste/größte Höhe je Kachel für das Aussortieren
  _mm() { const L = [], N = this.N; for (let l = 0; l < 4; l++) { const S = 32 << l, n = N / S, a = new Float32Array(n * n * 2); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let lo = 1e9, hi = -1e9; const st = 2; for (let j = y * S; j <= Math.min(N - 1, (y + 1) * S); j += st) for (let i = x * S; i <= Math.min(N - 1, (x + 1) * S); i += st) { const h = this.H[j * N + i]; if (h < lo) lo = h; if (h > hi) hi = h; } a[(y * n + x) * 2] = lo - .4; a[(y * n + x) * 2 + 1] = hi + .4; } L.push(a); } return L; }
  // Kacheln wählen: Quadtree nach Entfernung. w(B) sagt, ob eine Kachel gebraucht wird
  _wahl(cam, inst, G, far, w) {
    const A = inst.array; let c = 0; const R = [34 * far, 72 * far, 150 * far, 1e9], M = this.M / 2, C = this.C, B = this.bx, x0 = cam.x, z0 = cam.z;
    const rec = (l, x, y) => { const S = 32 << l, n = this.N / S, k = (y * n + x) * 2, a = this.mm[l], X = x * S * C - M, Z = y * S * C - M, W = S * C; if (a[k + 1] < -13) return; B.min.set(X, a[k], Z); B.max.set(X + W, a[k + 1], Z + W); if (!w(B)) return; const dx = Math.max(X - x0, 0, x0 - X - W), dz = Math.max(Z - z0, 0, z0 - Z - W), d = Math.sqrt(dx * dx + dz * dz); if (l > 0 && d < R[l - 1]) { for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) rec(l - 1, x * 2 + i, y * 2 + j); return; } if (c >= this.cap) return; A[c * 4] = x * S; A[c * 4 + 1] = y * S; A[c * 4 + 2] = S / 32; A[c * 4 + 3] = R[l]; c++; };
    for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) rec(3, x, y); G.instanceCount = c; inst.clearUpdateRanges(); inst.addUpdateRange(0, Math.max(4, c * 4)); inst.needsUpdate = true; return c;
  }
  update(cam, VP, far = 1) { this.fr.setFromProjectionMatrix(VP); this.count = this._wahl(cam, this.inst, this.G, far, (B) => this.fr.intersectsBox(B)); }
  // Kaskade i um o mit Radius R, d = Richtung zum Licht. Berge zwischen Licht und Kreis zählen mit
  schatten(i, o, R, d, cam, far = 1) { const q = this.sh[i], L = i ? 95 : 45, ex = d.x * L, ez = d.z * L, x0 = Math.min(o.x, o.x + ex) - R - 2, x1 = Math.max(o.x, o.x + ex) + R + 2, z0 = Math.min(o.z, o.z + ez) - R - 2, z1 = Math.max(o.z, o.z + ez) + R + 2, l = Math.hypot(d.x, d.z) || 1, nx = -d.z / l, nz = d.x / l; this._wahl(cam, q.inst, q.H, far, (B) => { if (B.max.x < x0 || B.min.x > x1 || B.max.z < z0 || B.min.z > z1) return false; const cx = (B.min.x + B.max.x) / 2 - o.x, cz = (B.min.z + B.max.z) / 2 - o.z, r = (B.max.x - B.min.x) * .71; return Math.abs(cx * nx + cz * nz) < R + r + 2; }); }
}
