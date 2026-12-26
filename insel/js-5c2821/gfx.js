// Renderer: Qualitätsstufen, Schatten, Lichtstrahlen, Kantenglättung über die Zeit (TAA), Bloom und Endbild
import * as THREE from '../lib/three.module.min.js';
import { HEAD, SKY, SHADOW, LIGHT, NMAP, VPROJ, WIND, FOUT, NPL, NBEND } from './glsl.js';
import { clamp } from './util.js';

export const QUALITY = {
  low: { px: 864 * 486, sh: 768, shn: 2, vol: 0, gr: 12, gd: .38, veg: .6, far: .7, tex: 's', water: 0, aniso: 2, every: 3 },
  mid: { px: 1280 * 720, sh: 1024, shn: 3, vol: 6, vr: 4, gr: 16, gd: .6, veg: .85, far: .85, tex: 's', water: 1, aniso: 4, every: 3 },
  high: { px: 1600 * 900, sh: 1536, shn: 4, vol: 8, vr: 4, gr: 24, gd: .9, veg: 1, far: 1, tex: 'l', water: 2, aniso: 8, every: 2 },
  ultra: { px: 2048 * 1152, sh: 2048, shn: 6, vol: 12, vr: 4, gr: 28, gd: 1.1, veg: 1.1, far: 1.15, tex: 'l', water: 2, aniso: 16, every: 2 },
};
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), v4 = (x = 0, y = 0, z = 0, w = 0) => new THREE.Vector4(x, y, z, w);
export function makeUniforms() {
  const u = (value) => ({ value });
  return { uVF: u(1), uTime: u(0), uPass: u(0), uFrame: u(0), uView: u(0), uCam: u(v3()), uRes: u(new THREE.Vector2(1, 1)), uSunL: u(v3(.4, .5, .3).normalize()), uSunC: u(v3(3, 2.6, 2)), uAmbT: u(v3(.3, .4, .6)), uAmbH: u(v3(.4, .4, .4)), uAmbG: u(v3(.1, .1, .08)),
    uSkyZ: u(v3()), uSkyM: u(v3()), uSkyH: u(v3()), uSkyK: u(new THREE.Vector2(6, 2)), uGlowC: u(v3()), uGlowD: u(v3(0, .1, -1)), uFog: u(v4(.004, .08, 0, .0008)), uFogC: u(v3(1, 1, 1)),
    uShT: u(null), uShM0: u(new THREE.Matrix4()), uShM1: u(new THREE.Matrix4()), uShP: u(v4(.02, .08, 1 / 1024, 1)), uFlP: u(v4()), uFlC: u(v4(1, .93, .8, 1)), uFlK: u(v4(.94, .82, 0, 0)), uFlD: u(v3(0, 0, -1)),
    uWorld: u(null), uNoise: u(null), uMap: u(384), uPL: u(Array.from({ length: NPL }, () => v4())), uPC: u(Array.from({ length: NPL }, () => v3())), uBend: u(Array.from({ length: NBEND }, () => v4())), uWind: u(v3(.8, .6, .35)) };
}
const QV = `out vec2 vUv; void main(){ vUv = position.xy*.5 + .5; gl_Position = vec4(position.xy, 0., 1.); }`;
class Pass {
  constructor(fs, uniforms, defines = {}) { this.m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: QV, fragmentShader: `layout(location=0) out vec4 oC; in vec2 vUv;\n` + fs, uniforms, defines, depthTest: false, depthWrite: false }); this.u = uniforms; }
  go(r, target) { Pass.mesh.material = this.m; r.setRenderTarget(target); r.render(Pass.scene, Pass.cam); }
}
Pass.scene = new THREE.Scene(); Pass.scene.matrixWorldAutoUpdate = false; Pass.cam = new THREE.Camera(); { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); Pass.mesh = new THREE.Mesh(g); Pass.mesh.frustumCulled = false; Pass.scene.add(Pass.mesh); }
export { Pass };
const rt = (w, h, o = {}) => { const t = new THREE.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false, generateMipmaps: false, ...o }); t.texture.colorSpace = THREE.NoColorSpace; return t; };
export { rt };
const HALT = [[.5, .333], [.25, .667], [.75, .111], [.125, .444], [.625, .778], [.375, .222], [.875, .556], [.0625, .889]];

export class Gfx {
  constructor(canvas, quality = 'high') {
    this.canvas = canvas; const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false }); r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping; r.autoClear = false; r.setPixelRatio(1); r.sortObjects = true;
    const gl = this.gl = r.getContext(); this.ok = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float'); gl.getExtension('OES_texture_float_linear'); r.info.autoReset = false;
    this.U = makeUniforms(); this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(72, 16 / 9, .06, 2600); this.scene.add(this.camera); this.mats = []; this.scale = 1; this.frame = 0; this.fresh = 2; this.jit = true;
    this.lc = [0, 1].map((i) => { const c = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); c.layers.set(i + 1); c.matrixAutoUpdate = false; return c; }); this.L = { R0: 13, F0: 8, R1: 58, F1: 36 };
    this.look = { exp: 1, gain: v3(1, 1, 1), sat: 1, con: 1, vig: .32, grain: .035, bloom: .05, ab: 0, red: 0, fade: 0, blur: 0, lid: 0, rays: 0, vol: .02, flash: 0, tint: v3(1, 1, 1) };
    { const t = this.shN = new THREE.WebGLRenderTarget(4, 4, { format: THREE.RedFormat, depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); const d = t.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter; r.setRenderTarget(t); r.clear(true, true, false); r.setRenderTarget(null); }
    this.setQuality(quality); this._post();
  }
  setQuality(q) { this.qn = QUALITY[q] ? q : 'high'; this.q = QUALITY[this.qn]; const s = this.q.sh; this.sh?.depthTexture?.dispose(); this.sh?.dispose(); const t = this.sh = new THREE.WebGLRenderTarget(s * 2, s, { format: THREE.RedFormat, type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true, stencilBuffer: false }); const d = t.depthTexture = new THREE.DepthTexture(s * 2, s, THREE.UnsignedIntType); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter; t.scissorTest = true; this.U.uShT.value = d; this.U.uShP.value.z = 1 / s; for (const m of this.mats) { m.defines.SHN = this.q.shn; m.defines.WQ = this.q.water; m.needsUpdate = true; } this.lastFar = -99; }
  // Material mit gemeinsamem Licht. o: {v, f, u, side, blend, defs, wind}
  mat(o) {
    const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...this.U, ...(o.u || {}) }, defines: { SHN: this.q.shn, WQ: this.q.water, ...(o.d || {}) }, side: o.side ?? THREE.FrontSide,
      vertexShader: HEAD + VPROJ + NMAP.split('vec3 unoct')[1].replace(/^/, 'vec3 unoct') + (o.wind ? WIND : '') + o.v, fragmentShader: HEAD + SKY + SHADOW + LIGHT + NMAP + FOUT + o.f });
    if (o.blend) { m.transparent = true; m.depthWrite = false; m.blending = THREE.CustomBlending; m.blendEquation = THREE.AddEquation; [m.blendSrc, m.blendDst] = o.blend === 'add' ? [THREE.OneFactor, THREE.OneFactor] : [THREE.OneFactor, THREE.OneMinusSrcAlphaFactor]; if (o.blend === 'water') { m.blendSrc = THREE.OneFactor; m.blendDst = THREE.SrcAlphaFactor; } m.blendSrcAlpha = THREE.OneFactor; m.blendDstAlpha = THREE.OneFactor; }
    if (o.dw !== undefined) m.depthWrite = o.dw; if (o.dt !== undefined) m.depthTest = o.dt; this.mats.push(m); return m;
  }
  _post() {
    const U = this.U, u = (value) => ({ value }); this.iVP = new THREE.Matrix4(); this.pVP = new THREE.Matrix4(); this.VP = new THREE.Matrix4();
    // Lichtstrahlen in der Luft (Sonne/Mond durch die Bäume, Taschenlampe, Feuer)
    this.pVol = new Pass(HEAD + SKY + SHADOW.replace('SHN', '1').replace('SHN', '1') + LIGHT + /* glsl */`
      uniform sampler2D tD; uniform mat4 uInvVP; uniform vec4 uVol;
      float hg(float c, float g){ float q = 1. + g*g - 2.*g*c; return (1.-g*g)/(12.566*q*sqrt(q)); }
      float sh1(vec3 P){ vec3 s = (uShM0*vec4(P, 1.)).xyz; float t = 0.; if(any(greaterThan(abs(s.xy - .5), vec2(.49))) || s.z > 1.){ s = (uShM1*vec4(P, 1.)).xyz; t = 1.; if(any(greaterThan(abs(s.xy - .5), vec2(.49))) || s.z > 1.) return 1.; } return shTap(vec2((s.x + t)*.5, s.y), s.z); }
      void main(){ float z = texture(tD, vUv).r; vec4 p = uInvVP*vec4(vUv*2.-1., z*2.-1., 1.); vec3 q = p.xyz/p.w - uCam; float L = min(length(q), uVol.y); vec3 d = normalize(q); float j = ign(gl_FragCoord.xy + uFrame*5.588238); vec3 s = vec3(0.); float ph = hg(dot(d, uSunL), .62)*.8 + .03; float pt = 0.;
        for(int i = 0; i < VN; i++){ float f = (float(i) + j)/float(VN); float t = L*f*f; float dt = L*(2.*f)/float(VN); vec3 X = uCam + d*t; float n = texture(uNoise, X.xz*.021 + vec2(uTime*.006, X.y*.03)).r; float de = uVol.x*exp(-max(X.y - uFog.z, 0.)*uFog.y*.8)*(.35 + 1.3*n);
          vec3 e = uSunC*sh1(X)*ph; vec3 a = uFlP.xyz - X; float d2 = dot(a, a); if(uFlK.z > 0.){ float c = dot(-a/sqrt(d2), uFlD); float k = sat((c - uFlK.y)/(uFlK.x - uFlK.y)); e += uFlC.rgb*uFlK.z*k*k/(d2 + 2.5)*.075*uVol.z; }
          for(int k = 0; k < ${NPL}; k++){ float R = uPL[k].w; if(R <= 0.) continue; vec3 b = uPL[k].xyz - X; float r2 = dot(b, b); if(r2 < R*R){ float g = 1.-r2/(R*R); e += uPC[k]*g*g/(r2 + 1.2)*.05; } }
          s += e*de*dt; }
        oC = vec4(s, L); }`, { ...U, tD: u(null), uInvVP: u(this.iVP), uVol: u(v4(.02, 60, 1, 0)) }, { VN: Math.max(1, this.q.vol), SHN: 1 });
    // Lichtstrahlen glätten: Sie werden klein und mit Rauschmuster gerechnet. Ohne diesen Schritt sieht man das Muster als Netz im Bild, je kleiner das Bild, desto gröber
    this.pGl = new Pass(/* glsl */`uniform sampler2D tC; void main(){ ivec2 I = ivec2(gl_FragCoord.xy), S = textureSize(tC, 0) - 1; float L = texelFetch(tC, I, 0).a; vec3 s = vec3(0.); float w = 0.; for(int y = -2; y <= 2; y++) for(int x = -2; x <= 2; x++){ vec4 q = texelFetch(tC, clamp(I + ivec2(x, y), ivec2(0), S), 0); float k = 1./(.06 + abs(q.a - L)/max(L, .1)); s += q.rgb*k; w += k; } oC = vec4(s/w, L); }`, { tC: u(null) });
    // Zeitliche Kantenglättung
    this.pTaa = new Pass(/* glsl */`
      uniform sampler2D tC, tH, tD, tV; uniform mat4 uInvVP, uPrevVP; uniform vec2 uPx, uVpx; uniform vec4 uK; uniform float uFr, uVk; uniform mat4 uVM; uniform vec3 uCp;
      vec3 Y(vec3 c){ return vec3(dot(c, vec3(.25, .5, .25)), dot(c, vec3(.5, 0., -.5)), dot(c, vec3(-.25, .5, -.25))); }
      vec3 R(vec3 c){ float t = c.x - c.z; return vec3(t + c.y, c.x + c.z, t - c.y); }
      float ign(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(.06711056, .00583715)))); }
      vec3 hist(vec2 uv){ vec2 s = 1./uPx, p = uv*s, c = floor(p - .5) + .5, f = p - c; vec2 w0 = f*(-.5 + f*(1. - .5*f)), w1 = 1. + f*f*(-2.5 + 1.5*f), w2 = f*(.5 + f*(2. - 1.5*f)), w3 = f*f*(-.5 + .5*f), w12 = w1 + w2; vec2 a = (c - 1.)*uPx, b = (c + 2.)*uPx, m = (c + w2/w12)*uPx;
        vec4 r = vec4(texture(tH, vec2(m.x, a.y)).rgb, 1.)*(w12.x*w0.y) + vec4(texture(tH, vec2(a.x, m.y)).rgb, 1.)*(w0.x*w12.y) + vec4(texture(tH, m).rgb, 1.)*(w12.x*w12.y) + vec4(texture(tH, vec2(b.x, m.y)).rgb, 1.)*(w3.x*w12.y) + vec4(texture(tH, vec2(m.x, b.y)).rgb, 1.)*(w12.x*w3.y); return max(r.rgb/r.a, 0.); }
      void main(){ ivec2 I = ivec2(gl_FragCoord.xy), S = textureSize(tC, 0) - 1; vec4 c0 = texelFetch(tC, I, 0); vec3 vol = vec3(0.);
        if(uK.z > .5){ float z0 = texelFetch(tD, I, 0).r; vec4 w4 = uInvVP*vec4(vUv*2.-1., z0*2.-1., 1.); float L = min(length(w4.xyz/w4.w - uCp), uK.w); vec2 g = vUv/uVpx - .5; ivec2 b0 = ivec2(floor(g)), S2 = textureSize(tV, 0) - 1; vec2 f = fract(g); float sw = 0.; for(int i = 0; i < 4; i++){ ivec2 o = ivec2(i & 1, i >> 1); vec4 q = texelFetch(tV, clamp(b0 + o, ivec2(0), S2), 0); float w = (o.x == 1 ? f.x : 1.-f.x)*(o.y == 1 ? f.y : 1.-f.y)/(.02 + abs(q.a - L)/L) + 1e-5; vol += q.rgb*w; sw += w; } vol /= sw; }
        vec3 m1 = vec3(0.), m2 = m1; float z = 1.; ivec2 bi = I; float ws = 0., al = c0.a; vec3 cc = vec3(0.);
        for(int y = -1; y <= 1; y++) for(int x = -1; x <= 1; x++){ ivec2 J = clamp(I + ivec2(x, y), ivec2(0), S); vec4 c = texelFetch(tC, J, 0); al = max(al, c.a); vec3 q = c.rgb + vol; q = Y(q/(1. + dot(q, vec3(.3)))); float w = (x == 0 && y == 0) ? 1. : (x == 0 || y == 0) ? .20 : .05; cc += q*w; ws += w; m1 += q; m2 += q*q; float d = texelFetch(tD, J, 0).r; if(d < z){ z = d; bi = J; } }
        cc /= ws; m1 /= 9.; vec3 sg = sqrt(max(m2/9. - m1*m1, 0.)); vec2 uv = vUv; vec2 puv = uv;
        if(z > .02){ vec4 p = uInvVP*vec4(uv*2.-1., z*2.-1., 1.); p /= p.w; vec4 q = uPrevVP*vec4(p.xyz, 1.); puv = q.xy/q.w*.5 + .5; }
        else if(uVk > .5){ vec4 p = uInvVP*vec4(uv*2.-1., z*100.-1., 1.); p /= p.w; vec4 q = uPrevVP*(uVM*vec4(p.xyz, 1.)); puv = q.xy/q.w*.5 + .5; }
        float mv = length((puv - uv)/uPx); float k = uK.x; k = mix(k, .22, clamp(mv/14., 0., 1.)); k = mix(k, .34, clamp(al, 0., 1.)); 
        if(uK.y > .5 || any(lessThan(puv, vec2(0.))) || any(greaterThan(puv, vec2(1.)))) k = 1.;
        vec3 o = cc; if(k < 1.){ vec3 h = hist(puv); h = Y(h/(1. + dot(h, vec3(.3)))); vec3 g = sg*mix(1.25, .9, clamp(al, 0., 1.)) + .0015; vec3 dl = h - m1; vec3 t = abs(dl)/g; float mx = max(t.x, max(t.y, t.z)); if(mx > 1.) h = m1 + dl/mx; o = mix(h, cc, k); }
        o = R(o); o = max(o, 0.); oC = vec4(o/max(1. - dot(o, vec3(.3)), .004), 1.); }`, { tC: u(null), tH: u(null), tD: u(null), tV: u(null), uInvVP: u(this.iVP), uPrevVP: u(this.pVP), uPx: u(new THREE.Vector2()), uVpx: u(new THREE.Vector2()), uK: u(v4(.1, 1, 0, 60)), uFr: U.uFrame, uCp: U.uCam, uVk: u(0), uVM: u(new THREE.Matrix4()) });
    this.pDown = new Pass(/* glsl */`uniform sampler2D tC; uniform vec2 uPx; uniform float uKa; vec3 g(vec2 o){ vec3 c = min(texture(tC, vUv + o*uPx).rgb, 60.); return uKa > .5 ? c/(1. + dot(c, vec3(.2))) : c; } void main(){ vec3 c = g(vec2(0.))*4. + g(vec2(-1., -1.)) + g(vec2(1., -1.)) + g(vec2(-1., 1.)) + g(vec2(1., 1.)); c /= 8.; if(uKa > .5) c /= max(1. - dot(c, vec3(.2)), .02); oC = vec4(c, 1.); }`, { tC: u(null), uPx: u(new THREE.Vector2()), uKa: u(0) });
    this.pUp = new Pass(/* glsl */`uniform sampler2D tC, tB; uniform vec2 uPx; uniform float uW; void main(){ vec3 c = texture(tC, vUv + vec2(-1., 0.)*uPx*2.).rgb + texture(tC, vUv + vec2(1., 0.)*uPx*2.).rgb + texture(tC, vUv + vec2(0., 1.)*uPx*2.).rgb + texture(tC, vUv + vec2(0., -1.)*uPx*2.).rgb + 2.*(texture(tC, vUv + vec2(-1., 1.)*uPx).rgb + texture(tC, vUv + vec2(1., 1.)*uPx).rgb + texture(tC, vUv + vec2(1., -1.)*uPx).rgb + texture(tC, vUv + vec2(-1., -1.)*uPx).rgb); oC = vec4(c/12.*uW + texture(tB, vUv).rgb, 1.); }`, { tC: u(null), tB: u(null), uPx: u(new THREE.Vector2()), uW: u(.8) });
    this.pRay = new Pass(/* glsl */`uniform sampler2D tC, tD; uniform vec3 uS; uniform float uFr; float ign(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(.06711056, .00583715)))); } void main(){ vec2 d = (uS.xy - vUv)/22.*.85; vec2 p = vUv + d*ign(gl_FragCoord.xy + uFr*5.588); vec3 s = vec3(0.); float w = 1.; for(int i = 0; i < 22; i++){ float z = texture(tD, p).r; vec3 c = min(texture(tC, p).rgb, 12.); s += (z > .99999 ? c : vec3(0.))*w; w *= .945; p += d; } float f = smoothstep(1.15, .1, length((uS.xy - vUv)*vec2(1.5, 1.))); oC = vec4(s/22.*f*uS.z, 1.); }`, { tC: u(null), tD: u(null), uS: u(v3()), uFr: U.uFrame });
    this.pFin = new Pass(/* glsl */`
      uniform sampler2D tC, tB, tR; uniform vec2 uPx; uniform vec4 uA, uE, uF; uniform vec3 uGain, uTint; uniform float uT, uAsp, uLid; uniform vec2 uBl;
      vec3 aces(vec3 v){ v = mat3(.59719, .076, .0284, .35458, .90834, .13383, .04823, .01566, .83777)*v; vec3 a = v*(v + .0245786) - .000090537, b = v*(.983729*v + .432951) + .238081; v = a/b; return mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602)*v; }
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)))*43758.5453); }
      vec3 S(vec2 u){ return texture(tC, u).rgb; }
      // Scharf vergrößern (Catmull-Rom): Das Bild wird kleiner gerechnet als der Bildschirm ist
      vec3 G(vec2 uv){ vec2 p = uv/uPx, c = floor(p - .5) + .5, f = p - c; vec2 w0 = f*(-.5 + f*(1. - .5*f)), w1 = 1. + f*f*(-2.5 + 1.5*f), w2 = f*(.5 + f*(2. - 1.5*f)), w3 = f*f*(-.5 + .5*f), w12 = w1 + w2; vec2 a = (c - 1.)*uPx, b = (c + 2.)*uPx, m = (c + w2/w12)*uPx;
        vec4 r = vec4(S(vec2(m.x, a.y)), 1.)*(w12.x*w0.y) + vec4(S(vec2(a.x, m.y)), 1.)*(w0.x*w12.y) + vec4(S(m), 1.)*(w12.x*w12.y) + vec4(S(vec2(b.x, m.y)), 1.)*(w3.x*w12.y) + vec4(S(vec2(m.x, b.y)), 1.)*(w12.x*w3.y); return max(r.rgb/r.a, 0.); }
      void main(){ vec2 uv = vUv, q = uv - .5; float r2 = dot(q*vec2(uAsp, 1.), q*vec2(uAsp, 1.)); vec3 c;
        if(uBl.x > .002){ c = vec3(0.); for(int i = 0; i < 12; i++){ float a = float(i)*2.4, r = sqrt(float(i) + .5)*uBl.x*.012; c += S(uv + vec2(cos(a)/uAsp, sin(a))*r); } c /= 12.; }
        else { c = G(uv); vec3 n = S(uv + vec2(uPx.x, 0.)), s = S(uv - vec2(uPx.x, 0.)), e = S(uv + vec2(0., uPx.y)), w = S(uv - vec2(0., uPx.y)); vec3 lo = min(c, min(min(n, s), min(e, w))), hi = max(c, max(max(n, s), max(e, w))); c = clamp(c + (c*4. - n - s - e - w)*uF.w, lo*.85, hi*1.12); }
        float ab = uA.w*(.4 + r2*2.); if(ab > .0005){ c.r = S(uv + q*ab).r; c.b = S(uv - q*ab).b; }
        c += texture(tR, uv).rgb; vec3 b = texture(tB, uv).rgb; c = mix(c, b*uF.z, uA.x); c *= uE.x*uGain; c *= 1. - uA.y*smoothstep(.12, 1.05, r2*1.25); c = aces(c*1.65); c = clamp(c, 0., 1.);
        float l = dot(c, vec3(.2126, .7152, .0722)); c = mix(vec3(l), c, uE.y); c = pow(max(c, 0.), vec3(1./2.2)); c = mix(vec3(.5), c, uE.z); c *= uTint; 
        c = mix(c, vec3(.62, .02, .0)*(.4 + l), uE.w*smoothstep(.08, .8, r2)); c += (h(uv*vec2(913., 511.) + fract(uT)*7.) - .5)*uA.z*(1.15 - l); 
        float ly = abs(uv.y - .5)*2. + pow(abs(uv.x - .5)*2., 2.)*.22; c *= 1. - smoothstep(1.02 - uLid*1.3, 1.22 - uLid*1.3, ly)*step(.001, uLid); c = mix(c, vec3(1.), uF.y); c *= 1. - uF.x; oC = vec4(clamp(c, 0., 1.), 1.); }`,
      { tC: u(null), tB: u(null), tR: u(null), uPx: u(new THREE.Vector2()), uA: u(v4()), uE: u(v4()), uF: u(v4()), uGain: u(v3(1, 1, 1)), uTint: u(v3(1, 1, 1)), uT: u(0), uAsp: u(1.7), uLid: u(0), uBl: u(new THREE.Vector2()) });
    this.blk = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); this.blk.needsUpdate = true;
  }
  resize(w, h) {
    this.cw = w; this.ch = h; const a = w / h, px = Math.min(this.q.px * this.scale * (this.klein ??= matchMedia('(pointer: coarse)').matches ? .72 : 1) /* Handys: kleines Display, da reicht weniger */, w * h); const ih = Math.round(Math.sqrt(px / a)), iw = Math.round(ih * a); this.r.setSize(w, h, false); this.iw = iw; this.ih = ih; for (const t of [this.main, ...(this.H || []), ...(this.B || []), ...(this.BU || []), this.V, this.V2, this.RY]) { t?.depthTexture?.dispose(); t?.dispose(); }
    this.main = rt(iw, ih, { depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); const d = this.main.depthTexture = new THREE.DepthTexture(iw, ih, THREE.UnsignedIntType); d.minFilter = d.magFilter = THREE.NearestFilter;
    this.H = [rt(iw, ih), rt(iw, ih)]; this.B = []; this.BU = []; let x = iw, y = ih; for (let i = 0; i < 6 && Math.min(x, y) > 12; i++) { x = Math.ceil(x / 2); y = Math.ceil(y / 2); this.B.push(rt(x, y)); this.BU.push(rt(x, y)); } const vr = this.q.vr || 4; this.V = rt(iw / vr, ih / vr); this.V2 = rt(iw / vr, ih / vr); this.RY = rt(iw / 4, ih / 4); this.camera.aspect = a; this.camera.updateProjectionMatrix(); this.U.uRes.value.set(iw, ih); this.fresh = 2;
  }
  // Schattenkarte: Kaskade i um einen Punkt vor der Kamera
  _cascade(i, c) {
    const R = i ? this.L.R1 : this.L.R0, F = i ? this.L.F1 : this.L.F0, L = this.lc[i], s = this.q.sh, tx = 2 * R / s; const f = v3(0, 0, -1).applyQuaternion(c.quaternion); f.y *= .35; const o = this.U.uCam.value.clone().addScaledVector(f, F); const d = this.U.uSunL.value;
    const up = Math.abs(d.y) > .98 ? v3(1, 0, 0) : v3(0, 1, 0), z = d, x = v3().crossVectors(up, z).normalize(), y = v3().crossVectors(z, x); const a = Math.round(o.dot(x) / tx) * tx, b = Math.round(o.dot(y) / tx) * tx, e = o.dot(z); const D = i ? 190 : 90; const p = v3().addScaledVector(x, a).addScaledVector(y, b).addScaledVector(z, e + D * .5);
    L.matrix.makeBasis(x, y, z).setPosition(p); L.matrixWorld.copy(L.matrix); L.matrixWorldInverse.copy(L.matrix).invert(); L.left = -R; L.right = R; L.top = R; L.bottom = -R; L.near = 0; L.far = D; L.updateProjectionMatrix(); const M = (i ? this.U.uShM1 : this.U.uShM0).value; M.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5 - (i ? .0011 : .0009), 0, 0, 0, 1).multiply(L.projectionMatrix).multiply(L.matrixWorldInverse); if (i) this.U.uShP.value.y = tx * 1.6; else this.U.uShP.value.x = tx * 1.6; return o;
  }
  shadows() {
    const r = this.r, U = this.U, s = this.q.sh, c = this.camera, L = []; if (this.fresh || this.frame - this.lastFar >= this.q.every * 2) { L.push(1); this.lastFar = this.frame; } L.push(0); U.uPass.value = 1; U.uShT.value = this.shN.depthTexture;
    for (const i of L) { const o = this._cascade(i, c); this.onShadow?.(i, o, i ? this.L.R1 : this.L.R0); this.sh.viewport.set(i * s, 0, s, s); this.sh.scissor.set(i * s, 0, s, s); r.setRenderTarget(this.sh); r.clear(true, true, false); r.render(this.scene, this.lc[i]); this.scene.matrixWorldAutoUpdate = false; } U.uPass.value = 0; U.uShT.value = this.sh.depthTexture;
  }
  render(dt, t) {
    const r = this.r, U = this.U, c = this.camera, K = this.look, F = this.pFin.u; r.info.reset(); this.frame++; const fr = this.frame % 64; U.uFrame.value = fr; U.uTime.value = t; this.scene.matrixWorldAutoUpdate = true; c.updateMatrixWorld(true); U.uCam.value.setFromMatrixPosition(c.matrixWorld); this.before?.(dt, t); this.scene.updateMatrixWorld(true); this.scene.matrixWorldAutoUpdate = false; this.shadows();
    c.updateProjectionMatrix(); const P = c.projectionMatrix; this.VP.multiplyMatrices(P, c.matrixWorldInverse); this.iVP.copy(this.VP).invert(); if (this.fresh) this.pVP.copy(this.VP); const j = HALT[fr % 8]; if (this.jit) { P.elements[8] += (j[0] - .5) * 2 / this.iw; P.elements[9] += (j[1] - .5) * 2 / this.ih; } c.projectionMatrixInverse.copy(P).invert();
    r.setRenderTarget(this.main); r.setClearColor(0, 0); r.clear(true, true, false); r.render(this.scene, c); const D = this.main.depthTexture; const vol = this.q.vol && K.vol > 0;
    if (vol) { const V = this.pVol.u; V.tD.value = D; V.uVol.value.set(K.vol, K.volD ?? 60, K.volF ?? 1, 0); this.pVol.go(r, this.V); this.pGl.u.tC.value = this.V.texture; this.pGl.go(r, this.V2); }
    const T = this.pTaa.u; T.tC.value = this.main.texture; T.tH.value = this.H[0].texture; T.tD.value = D; T.tV.value = vol ? this.V2.texture : this.blk; T.uPx.value.set(1 / this.iw, 1 / this.ih); T.uVpx.value.set(1 / this.V.width, 1 / this.V.height); T.uK.value.set(clamp(.075 + dt * 1.6, .09, .2), this.fresh || !this.jit ? 1 : 0, vol ? 1 : 0, K.volD ?? 60); { const o = this.viewO; if (o) { const M = this._vm ??= new THREE.Matrix4(); if (!this.fresh && this.vAlt) { T.uVM.value.copy(o.matrixWorld).invert().premultiply(M); T.uVk.value = 1; } else T.uVk.value = 0; M.copy(o.matrixWorld); this.vAlt = 1; } else { T.uVk.value = 0; this.vAlt = 0; } } this.pTaa.go(r, this.H[1]); this.H.reverse(); this.pVP.copy(this.VP); if (this.fresh) this.fresh--; const out = this.H[0];
    // Bloom
    let src = out; this.B.forEach((b, i) => { const u = this.pDown.u; u.tC.value = src.texture; u.uPx.value.set(1 / src.width, 1 / src.height); u.uKa.value = i ? 0 : 1; this.pDown.go(r, b); src = b; }); let up = this.B[this.B.length - 1]; for (let i = this.B.length - 2; i >= 0; i--) { const u = this.pUp.u; u.tC.value = up.texture; u.tB.value = this.B[i].texture; u.uPx.value.set(1 / up.width, 1 / up.height); u.uW.value = .92; this.pUp.go(r, this.BU[i]); up = this.BU[i]; }
    // Strahlen um die Sonne
    let ray = 0; if (K.rays > .001) { const s = U.uGlowD.value, q = v4(s.x, s.y, s.z, 0).applyMatrix4(c.matrixWorldInverse); if (q.z < -.05) { q.w = 1; const w = v4(q.x, q.y, q.z, 0).applyMatrix4(P), x = w.x / w.w * .5 + .5, y = w.y / w.w * .5 + .5; ray = clamp(1.6 - Math.hypot(x - .5, y - .5) * 1.3) * clamp((-q.z - .05) * 4); if (ray > .01) { const u = this.pRay.u; u.tC.value = this.main.texture; u.tD.value = D; u.uS.value.set(x, y, K.rays * ray); this.pRay.go(r, this.RY); } else ray = 0; } }
    F.tC.value = out.texture; F.tB.value = up.texture; F.tR.value = ray ? this.RY.texture : this.blk; F.uPx.value.set(1 / this.iw, 1 / this.ih); F.uA.value.set(K.bloom, K.vig, K.grain, K.ab); F.uE.value.set(K.exp * (K.auge ?? 1), K.sat, K.con, K.red); { let q = 0; for (let i = 0; i < this.B.length; i++) q += .92 ** i; F.uF.value.set(K.fade, K.flash, 1 / q, .22); } F.uGain.value.copy(K.gain).multiplyScalar(1); F.uTint.value.copy(K.tint); F.uT.value = t; F.uAsp.value = this.cw / this.ch; F.uLid.value = K.lid; F.uBl.value.set(K.blur, 0); this.pFin.go(r, null); U.uVF.value = 1;
  }
  cut() { this.fresh = 2; this.lastFar = -99; }
}
