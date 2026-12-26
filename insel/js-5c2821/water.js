// Meer: Wellen, Tiefe färbt das Wasser, Schaum am Ufer, Spiegelung vom Himmel. Dazu Becken und Bach.
import * as THREE from '../lib/three.module.min.js';
const clamp = (x) => Math.min(1, Math.max(0, x));

// Wellen: Richtung x/z, Wellenlänge, Höhe
export const WAVES = [[.86, .51, 31, .30], [.55, -.83, 19, .17], [-.32, .95, 11.5, .10], [.97, -.22, 6.4, .055]];
const W_GLSL = `const vec4 WV[4] = vec4[4](${WAVES.map((w) => `vec4(${w.map((x) => x.toFixed(3)).join(',')})`).join(',')});`;
export const WATER_V = /* glsl */`${W_GLSL} uniform float uSea;
vec3 wave(vec2 p, float t, float k, out vec3 n){ vec3 o = vec3(0.); vec2 g = vec2(0.); for(int i = 0; i < 4; i++){ float w = 6.2832/WV[i].z, a = WV[i].w*k*uSea, f = dot(WV[i].xy, p)*w - t*sqrt(9.8*w); float s = sin(f), c = cos(f); o += vec3(WV[i].x*c, 0., WV[i].y*c)*a*.75; o.y += a*s; g += WV[i].xy*a*w*c; } n = normalize(vec3(-g.x, 1., -g.y)); return o; }
`;
export class Water {
  constructor(gfx, ter) {
    this.g = gfx; this.t = ter; const u = (value) => ({ value }); this.U = { uLo: ter.U.uLo, uSea: u(1), uWk: u(new THREE.Vector4(0, 0, 0, 0)), uDeep: u(new THREE.Vector3(.004, .050, .085)), uShal: u(new THREE.Vector3(.030, .30, .29)), uFoam: u(1), uWakes: u(Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 0, 0))) };
    // kamerazentriertes Gitter: Ringe, nach außen gröber
    const pos = [], ix = []; const RN = 84, SN = 128; for (let i = 0; i <= RN; i++) { const f = i / RN, r = i === 0 ? 0 : .55 * i + 2400 * Math.pow(f, 5.2); for (let j = 0; j < SN; j++) { const a = (j + (i & 1) * .5) / SN * Math.PI * 2; pos.push(Math.cos(a) * r, Math.sin(a) * r); } } for (let i = 0; i < RN; i++) for (let j = 0; j < SN; j++) { const a = i * SN + j, b = i * SN + (j + 1) % SN, c = a + SN, d = b + SN; if (i & 1) ix.push(a, b, d, a, d, c); else ix.push(a, b, c, b, d, c); }
    const G = new THREE.BufferGeometry(); G.setAttribute('aG', new THREE.BufferAttribute(new Float32Array(pos), 2)); G.setIndex(ix);
    const F = /* glsl */`uniform sampler2D uLo; uniform vec4 uWk; uniform vec3 uDeep, uShal; uniform float uFoam; uniform vec4 uWakes[6]; 
      float hoe(vec2 p){ vec2 q = mapUv(p); if(any(lessThan(q, vec2(0.))) || any(greaterThan(q, vec2(1.)))) return -14.; vec4 e = texture(uLo, q); float b = e.b*12. - 6.; if(b < -5.) b = min(b, e.g*24. - 12.); return b < -11.4 ? -40. : b; }
      vec2 rip(vec2 p, float s, vec2 v){ vec2 q = p*s + v*uTime; float e = .012; float a = texture(uNoise, q).g, b = texture(uNoise, q + vec2(e, 0.)).g, c = texture(uNoise, q + vec2(0., e)).g; return vec2(a - b, a - c)/e; }`;
    this.m = gfx.mat({ u: this.U, blend: 'water', dw: true, side: THREE.DoubleSide, v: WATER_V + /* glsl */`in vec2 aG; out vec3 vP; out vec3 vN; out float vH; uniform sampler2D uLo;
      void main(){ vec2 c = floor(uCam.xz/2.)*2.; vec2 p = aG + c; vec2 q = mapUv(p); float h = -14.; if(all(greaterThan(q, vec2(0.))) && all(lessThan(q, vec2(1.)))) h = textureLod(uLo, q, 0.).b*12. - 6.; float d = -h; float k = clamp((d - .1)/5., .0, 1.); k = mix(k, 1., step(5.9, d)) * (1. - smoothstep(320., 900., length(aG))); vec3 n; vec3 w = wave(p, uTime, max(k, .06), n); vP = vec3(p.x, 0., p.y) + w; vN = n; vH = w.y; proj(vP); }`,
      f: F + /* glsl */`in vec3 vP; in vec3 vN; in float vH;
      void main(){ if(uPass > .5) discard; vec3 q = vP - uCam; float L = length(q); vec3 d = q/L; vec3 V = -d; float far = smoothstep(40., 380., L); vec2 p = vP.xz;
        vec2 r = rip(p, .031, vec2(.012, .008))*.055 + rip(p, .083, vec2(-.021, .017))*.040*(1.-far); 
        #if WQ > 0
        r += rip(p, .27, vec2(.05, -.031))*.018*(1.-smoothstep(12., 60., L));
        #endif
        vec3 n = normalize(vec3(vN.x + r.x*.55, vN.y, vN.z + r.y*.55)); n = normalize(mix(n, vec3(0., 1., 0.), far*.55)); bool under = uCam.y < vP.y - .02 && d.y > 0.; if(under) n = -n;
        float h = hoe(p); float dep = max(vP.y - h, 0.); float nv = max(dot(n, V), .02); float path = min(dep/max(abs(d.y), .16), 60.);
        vec3 ext = vec3(.42, .115, .085)*1.15; vec3 T = exp(-ext*min(path, 26.))*smoothstep(12.5, 6., dep); float Tm = dot(T, vec3(.25, .45, .3)); 
        float s = sunShadow(vP, vec3(0., 1., 0.), 1.); s = s < -.5 ? 1. : s < 0. ? s + 1. : s; vec3 li = uAmbT*.9 + uSunC*max(uSunL.y, .06)*.55*(.4 + .6*s); vec3 sc = mix(uShal, uDeep, 1.-exp(-dep*.30))*li*1.25; sc += uShal*uSunC*s*pow(sat(dot(d, uSunL)*.5 + .5), 6.)*smoothstep(-.1, .5, vH)*.30;
        vec3 body = sc*(1.-T); 
        vec3 R = reflect(d, n); R.y = abs(R.y); float F = .02 + .98*pow(1.-nv, 5.); F *= mix(1., .82, far); vec3 re = skyCol(normalize(R + vec3(0., .03, 0.))); 
        vec3 H = normalize(V + uSunL); float nh = sat(dot(n, H)); float sp = pow(nh, mix(520., 90., far))*mix(26., 3.2, far); re += uSunC*sp*s*.9; vec3 ref = re*F + uSunC*pow(nh, 60.)*.05*s;
        // Taschenlampe und Feuer spiegeln
        for(int i = 0; i < 8; i++){ float R0 = uPL[i].w; if(R0 <= 0.) continue; vec3 a = uPL[i].xyz - vP; float d2 = dot(a, a); if(d2 > R0*R0*2.) continue; vec3 hh = normalize(V + a/sqrt(d2)); ref += uPC[i]*pow(sat(dot(n, hh)), 120.)*3./(d2 + 1.); } ref += flash(vP, n, V, vec3(.0), vec3(.05), .12, 0.);
        // Schaum: Uferlinien, Wellenkämme, Kielwasser
        float fn = texture(uNoise, p*.21 + vec2(uTime*.02, 0.)).r*.55 + texture(uNoise, p*.71 - vec2(0., uTime*.03)).r*.45; float sh = 0.; if(dep < 2.6){ float ph = uTime*.55 + texture(uNoise, p*.012).r*7.; float b1 = fract(ph*.35), b2 = fract(ph*.35 + .5); float l1 = mix(2.1, .0, b1), l2 = mix(2.1, .0, b2); sh += smoothstep(.34, .0, abs(dep - l1))*sin(b1*3.1416)*1.1; sh += smoothstep(.34, .0, abs(dep - l2))*sin(b2*3.1416)*1.1; sh += smoothstep(.34, .02, dep)*.95; sh *= smoothstep(3.2, 1.2, dep); }
        float cr = smoothstep(.30, .62, vH*uFoam)*.8; float wk = 0.; for(int i = 0; i < 6; i++){ if(uWakes[i].w <= 0.) continue; vec2 e = p - uWakes[i].xy; float l = length(e); wk = max(wk, smoothstep(uWakes[i].z, uWakes[i].z*.35, l)*uWakes[i].w); }
        float fo = sat((sh + cr)*smoothstep(.36, .72, fn + sh*.12)*1.25 + wk*smoothstep(.25, .75, fn + wk*.4)); fo *= 1.-far*.6; 
        vec3 fc = (uAmbT*.85 + uAmbH*.4 + uSunC*max(uSunL.y, .12)*.34*s)*.80 + flash(vP, vec3(0., 1., 0.), V, vec3(.7), vec3(0.), .9, 0.); for(int i = 0; i < 8; i++){ float R0 = uPL[i].w; if(R0 <= 0.) continue; vec3 a = uPL[i].xyz - vP; float d2 = dot(a, a); if(d2 < R0*R0) fc += uPC[i]*.2/(d2 + .5)*(1.-d2/(R0*R0)); }
        float edge = smoothstep(.0, .05, dep); vec3 col = body + ref; float a = Tm*(1.-F); col = mix(col, fc, fo); a = mix(a, 0., fo*.92); if(under){ col = uShal*li*.5 + re*.05; a = .35; }
        float ft = fogT(d, L); col = col*ft + fogCol(d)*(1.-ft)*(1.-a*0.); a *= ft; col *= edge; a = mix(1., a, edge); oC = vec4(col, a); }` });
    this.mesh = new THREE.Mesh(G, this.m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 60; gfx.scene.add(this.mesh);
    this.F = F; this._bach(); this._fall();
  }
  // Becken unter dem Wasserfall und Bach zum Meer: Band entlang der Linie
  _bach() {
    const P = this.t.W.bach, pos = [], uv = [], ix = []; const n = P.length; let L = 0; for (let i = 0; i < n; i++) { const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)]; let dx = b[0] - a[0], dz = b[1] - a[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; if (i) L += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); const w = 3.4, y = this.t.bachY[i]; for (const s of [-1, -.4, .4, 1]) { pos.push(P[i][0] - dz * w * s, y, P[i][1] + dx * w * s); uv.push(s, L); } if (i) for (let k = 0; k < 3; k++) { const q = (i - 1) * 4 + k; ix.push(q, q + 1, q + 4, q + 1, q + 5, q + 4); } }
    const c0 = pos.length / 3; const cx = -54, cz = -46, R = 9.2; pos.push(cx, 6.42, cz); uv.push(0, -3); const K = 40; for (let i = 0; i <= K; i++) { const a = i / K * Math.PI * 2; pos.push(cx + Math.cos(a) * R, 6.42, cz + Math.sin(a) * R); uv.push(0, -3); if (i) ix.push(c0, c0 + i + 1, c0 + i); }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); G.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2)); G.setIndex(ix); G.computeBoundingSphere();
    const m = this.g.mat({ u: { ...this.U, uHt: this.t.U.uHt }, blend: 'water', dw: true, side: THREE.DoubleSide, v: /* glsl */`out vec3 vP; out vec2 vU; uniform sampler2D uHt; out float vD; void main(){ vP = position; vU = uv; vec2 g = (position.xz + uMap*.5)/.75; vD = 0.; proj(vP); }`,
      f: this.F + /* glsl */`in vec3 vP; in vec2 vU; in float vD; uniform sampler2D uHt; float gh(vec2 p){ vec2 g = (p + uMap*.5)/.75; ivec2 i = ivec2(floor(g)); vec2 f = fract(g); return mix(mix(texelFetch(uHt, i, 0).r, texelFetch(uHt, i + ivec2(1, 0), 0).r, f.x), mix(texelFetch(uHt, i + ivec2(0, 1), 0).r, texelFetch(uHt, i + ivec2(1, 1), 0).r, f.x), f.y); }
      void main(){ if(uPass > .5) discard; vec3 q = vP - uCam; float L = length(q); vec3 d = q/L, V = -d; float pool = step(vU.y, -2.5); if(pool < .5 && length(vP.xz - vec2(-54., -46.)) < 9.15) discard; /* im Becken nur eine Wasserfläche */ vec2 fl = pool > .5 ? vP.xz*.5 : vec2(vU.x*1.4, vU.y*.55 - uTime*.62); float e = .02; float a0 = texture(uNoise, fl*.12).g + .6*texture(uNoise, fl*.31 + .3).g; float a1 = texture(uNoise, (fl + vec2(e*4., 0.))*.12).g + .6*texture(uNoise, (fl + vec2(e*4., 0.))*.31 + .3).g; float a2 = texture(uNoise, (fl + vec2(0., e*4.))*.12).g + .6*texture(uNoise, (fl + vec2(0., e*4.))*.31 + .3).g; float t = uTime; if(pool > .5){ vec2 w = vP.xz - vec2(-54., -52.2); float l = length(w); a1 += sin(l*3.4 - t*7.)*.02*exp(-l*.16); }
        vec3 n = normalize(vec3((a0 - a1)*2.2, 1., (a0 - a2)*2.2)); float dep = max(vP.y - gh(vP.xz), 0.); float path = min(dep/max(abs(d.y), .25), 20.); vec3 T = exp(-vec3(.75, .34, .38)*path); float F = .02 + .98*pow(1.-max(dot(n, V), .02), 5.); vec4 w = texture(uWorld, mapUv(vP.xz)); vec3 li = uAmbT*(1.-w.r*.6) + uSunC*.12; vec3 R = reflect(d, n); R.y = abs(R.y); vec3 re = skyCol(R)*(1.-w.r*.55); float s = sunShadow(vP, vec3(0., 1., 0.), 1.); s = s < -.5 ? .4 : s < 0. ? .4 + (s + 1.)*.6 : s; vec3 H = normalize(V + uSunL); re += uSunC*pow(sat(dot(n, H)), 380.)*18.*s; vec3 c = vec3(.030, .095, .075)*li*(1.-T) + re*F + flash(vP, n, V, vec3(0.), vec3(.06), .1, 0.);
        vec3 gn = normalize(cross(dFdx(vP), dFdy(vP))); float gef = pool < .5 ? sat((1.-abs(gn.y))*30. - .25) : 0.; /* Gefälle: dort schäumt es */ float fo = smoothstep(.22, .05, dep)*smoothstep(.5, .8, a0*.6 + .15) + (pool < .5 ? smoothstep(1.02 - gef*.22, 1.32 - gef*.2, a0)*(.5 + gef*.4) : 0.); if(pool > .5){ float l = length(vP.xz - vec2(-54., -52.2)); fo += smoothstep(6., 1.2, l)*smoothstep(.55, 1.05, a0 + .5*exp(-l*.35)) + smoothstep(2.6, 1., l)*.7; } fo = sat(fo); c = mix(c, (uAmbT*.9 + uSunC*.25*s)*.8 + flash(vP, vec3(0., 1., 0.), V, vec3(.7), vec3(0.), .9, 0.), fo*.85); float a = dot(T, vec3(.3, .4, .3))*(1.-F)*(1.-fo*.85); float ed = smoothstep(0., .06, dep); float ft = fogT(d, L); c = c*ft + fogCol(d)*(1.-ft)*(1.-a); c *= ed; a = mix(1., a, ed); oC = vec4(c, a); }` });
    this.creek = new THREE.Mesh(G, m); this.creek.renderOrder = 28; /* vor Gischt und Rauch */ this.g.scene.add(this.creek);
  }
  // Wasserfall: Bahnen, die der Felswand folgen und über Mulden hinwegspringen. Vorne ein dünner zweiter Schleier. uv = quer, Weg in Metern, Bahn
  _fall() {
    const t = this.t, O = t.fallO, pos = [], uv = [], ix = [], NZ = 72, NX = 12, z0 = O.z0 - 2.1, z1 = -51.9; this.fuss = { x: O.x, y: 6.42, z: z1 - .5 };
    for (let l = 0; l < 2; l++) {
      const z = (i) => z0 + (z1 - z0) * i / NZ, mitte = (i) => O.x + Math.sin(z(i) * .55 + l * 2) * .28, breit = (i) => (1.5 + 1.15 * clamp((i / NZ - .3) / .7)) * (l ? .72 : 1), G = [];
      for (let i = 0; i <= NZ; i++) { const R = []; for (let k = 0; k <= NX; k++) { const x = mitte(i) + (k / NX * 2 - 1) * breit(i), zz = z(i); let y = zz < O.z1 ? O.y - Math.max(0, zz + 61) * .1 : Math.max(t.h(x, zz - .3) + .22, 6.38); R.push(y); } G.push(R); }
      for (let n = 0; n < 60; n++) for (let i = 2; i < NZ - 1; i++) for (let k = 0; k <= NX; k++) { if (z(i) < O.z1 - .6) continue; const m = (G[i - 1][k] + G[i + 1][k]) / 2 - .012; if (G[i][k] < m) G[i][k] = m; }
      for (let i = 0; i <= NZ; i++) { const R = [...G[i]]; for (let k = 1; k < NX; k++) G[i][k] = (R[k - 1] + R[k] * 2 + R[k + 1]) / 4; }
      const c0 = pos.length / 3; let L = 0; for (let i = 0; i <= NZ; i++) { if (i) L += Math.hypot(z(i) - z(i - 1), G[i][NX / 2] - G[i - 1][NX / 2]); for (let k = 0; k <= NX; k++) { const vor = l * (.10 + .35 * clamp((i / NZ - .3) / .4)) * (1 - clamp((i / NZ - .93) / .07)); pos.push(mitte(i) + (k / NX * 2 - 1) * breit(i), G[i][k] + vor * .4, z(i) + vor); uv.push(k / NX * 2 - 1, L, l); if (i && k) { const a = c0 + (i - 1) * (NX + 1) + k - 1, b = a + 1, c = a + NX + 1, d = c + 1; ix.push(a, c, b, b, c, d); } } }
      this.fallL = L;
    }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); G.setAttribute('aW', new THREE.BufferAttribute(new Float32Array(uv), 3)); G.setIndex(ix); G.computeVertexNormals(); G.computeBoundingSphere(); G.boundingSphere.radius += 2;
    const m = this.g.mat({ u: { uLang: { value: this.fallL } }, blend: 'water', side: THREE.DoubleSide, v: /* glsl */`uniform float uLang; in vec3 aW; out vec3 vP; out vec3 vW; out vec3 vN; void main(){ vP = position; vW = aW; vN = normal; float d = distance(uCam, position); /* das Gelände ist in der Ferne gröber: etwas davor bleiben */ vP += vec3(0., .5, .85)*clamp((d - 26.)*.014, 0., 1.7)*smoothstep(uLang, uLang - 3., aW.y); proj(vP); }`,
      f: /* glsl */`in vec3 vP; in vec3 vW; in vec3 vN; uniform float uLang;
      void main(){ if(uPass > .5) discard; vec3 q = vP - uCam; float L = length(q); vec3 d = q/L; float t = uTime, l = vW.z, u = vW.x*(l > .5 ? 1.3 : 1.), v = vW.y, st = smoothstep(3.2, 6.5, v); vec3 n = normalize(vN); if(dot(n, d) > 0.) n = -n;
        /* Strähnen: quer fein, längs gestreckt, nach unten schneller */ float vv = v*.045 - t*(.24 + .05*l), kr = texture(uNoise, vec2(u*.21 + l*.37, v*.09 - t*.30)).g - .5;
        float a = texture(uNoise, vec2(u*.34 + l*.41 + kr*.03, vv)).r, b = texture(uNoise, vec2(u*.93 + .3 + l*.2 + kr*.05, vv*1.9)).g, c = texture(uNoise, vec2(u*2.3 + .7, vv*3.1)).r; float s = a*.45 + b*.35 + c*.30;
        float rand = 1.-pow(abs(vW.x), 2.6), ein = l > .5 ? smoothstep(3.2, 7., v) : 1., fuss = smoothstep(uLang - 3.4, uLang - .3, v);
        float fo = smoothstep(.42, .72, s + rand*.20 - .10 + fuss*.22 - l*.12)*mix(.35, 1., st); float dk = sat((rand*.9 + s - .55)*2.2)*ein; fo *= dk; float du = dk*(l > .5 ? .0 : .42); /* klares Wasser zwischen den Strähnen */
        float sh = sunShadow(vP, n, 1.); sh = sh < -.5 ? .7 : sh < 0. ? .6 + (sh + 1.)*.4 : .55 + .45*sh; vec3 li = (uAmbT*.95 + uAmbH*.25 + uSunC*(.16 + .30*sat(dot(n, uSunL)))*sh)*(.62 + .5*c); li += flash(vP, n, -d, vec3(.75), vec3(.02), .7, 0.); for(int i = 0; i < 8; i++){ float R0 = uPL[i].w; if(R0 <= 0.) continue; vec3 e = uPL[i].xyz - vP; float d2 = dot(e, e); if(d2 < R0*R0) li += uPC[i]*.22/(d2 + .8)*(1.-d2/(R0*R0)); }
        vec3 R = reflect(d, normalize(n + vec3(kr*.6, 0., (b - .5)*.5))); R.y = abs(R.y); float F = .03 + .6*pow(1.-sat(dot(n, -d)), 4.); vec3 klar = uAmbT*vec3(.05, .12, .11) + skyCol(R)*F*.5;
        float ab = fo*.93, al = 1.-(1.-ab)*(1.-du); vec3 o = li*ab*.92 + klar*du*(1.-ab); float ft = fogT(d, L); o = o*ft + fogCol(d)*(1.-ft)*al; if(al < .01) discard; oC = vec4(o, 1.-al); }` });
    this.fall = new THREE.Mesh(G, m); this.fall.renderOrder = 29; this.g.scene.add(this.fall);
  }
  // Höhe der Wellen auf der CPU (für Boot und schwimmende Dinge)
  y(x, z, t, k = 1) { let y = 0; const s = this.U.uSea.value; for (const [a, b, l, h] of WAVES) { const w = 6.2832 / l; y += h * k * s * Math.sin((a * x + b * z) * w - t * Math.sqrt(9.8 * w)); } return y; }
  n(x, z, t, out, k = 1) { let gx = 0, gz = 0; const s = this.U.uSea.value; for (const [a, b, l, h] of WAVES) { const w = 6.2832 / l, c = h * k * s * w * Math.cos((a * x + b * z) * w - t * Math.sqrt(9.8 * w)); gx += a * c; gz += b * c; } return out.set(-gx, 1, -gz).normalize(); }
}
