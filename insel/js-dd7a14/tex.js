// Bilder laden: Texturstapel (Boden, Bauteile) direkt Ebene für Ebene in die Grafikkarte
import * as THREE from '../lib/three.module.min.js';
import { image } from './util.js';

export const T_LAY = ['sand', 'jungle', 'gras', 'weg', 'fels', 'moos', 'kies'];
export const P_LAY = ['planken', 'grau', 'hell', 'siding', 'gruen', 'blau', 'rot', 'wellblech', 'wellblau', 'stroh', 'bambus', 'rinde', 'rinde2', 'palme', 'seil', 'putz', 'beton', 'rost', 'metall', 'stoff', 'leder', 'korb', 'stein', 'ende'];
export const LAY = Object.fromEntries(P_LAY.map((k, i) => [k, i]));

export async function stack(gfx, pre, names, kind, size, onStep) {
  const r = gfx.r, gl = gfx.gl, S = size === 'l' ? 1024 : 512, t = new THREE.DataArrayTexture(null, S, S, names.length); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.colorSpace = kind === 'c' ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.mipmaps = []; t.flipY = false; t.anisotropy = Math.min(gfx.q.aniso, r.capabilities.getMaxAnisotropy());
  const tex = gl.createTexture(); const im = await Promise.all(names.map((n) => image(`assets/tex/${pre}_${n}_${kind}_${size}.jpg`).then((i) => { onStep?.(); return i; })));
  r.state.activeTexture(gl.TEXTURE0); r.state.bindTexture(gl.TEXTURE_2D_ARRAY, tex); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.log2(S) + 1, kind === 'c' ? gl.SRGB8_ALPHA8 : gl.RGBA8, S, S, names.length); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  im.forEach((i, k) => gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, k, S, S, 1, gl.RGBA, gl.UNSIGNED_BYTE, i)); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); const e = gl.getExtension('EXT_texture_filter_anisotropic'); const P = (a, b) => gl.texParameteri(gl.TEXTURE_2D_ARRAY, a, b); P(gl.TEXTURE_WRAP_S, gl.REPEAT); P(gl.TEXTURE_WRAP_T, gl.REPEAT); P(gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); P(gl.TEXTURE_MAG_FILTER, gl.LINEAR); if (e) gl.texParameterf(gl.TEXTURE_2D_ARRAY, e.TEXTURE_MAX_ANISOTROPY_EXT, t.anisotropy);
  const pr = r.properties.get(t); pr.__webglTexture = tex; pr.__webglInit = true; pr.__version = t.version; r.state.bindTexture(gl.TEXTURE_2D_ARRAY, null); return t;
}
export async function flat(gfx, path, o = {}) { const i = await image(path), t = new THREE.Texture(i); t.flipY = false; t.colorSpace = o.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = o.rep ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.minFilter = o.nomip ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter; t.generateMipmaps = !o.nomip; t.anisotropy = Math.min(gfx.q.aniso, 8); t.needsUpdate = true; o.onStep?.(); return t; }
// Rauschen mit vier Kanälen, kachelbar (256)
export function noiseTex() {
  const S = 256, d = new Uint8Array(S * S * 4), f = (n, s) => { const a = new Float32Array(n * n); let x = s * 7919 + 13; for (let i = 0; i < n * n; i++) { x = (Math.imul(x, 1103515245) + 12345) >>> 0; a[i] = ((x >>> 8) & 65535) / 65535; } return a; };
  const oct = (st, k, s0, g) => { const L = []; for (let o = 0; o < k; o++) L.push([st << o, f(st << o, s0 + o), g ** o]); const tot = L.reduce((a, l) => a + l[2], 0); return (x, y) => { let v = 0; for (const [n, a, w] of L) { const X = x / S * n, Y = y / S * n, i = X | 0, j = Y | 0; let u = X - i, q = Y - j; u = u * u * (3 - 2 * u); q = q * q * (3 - 2 * q); const i1 = (i + 1) % n, j1 = (j + 1) % n; v += w * ((a[j * n + i] * (1 - u) + a[j * n + i1] * u) * (1 - q) + (a[j1 * n + i] * (1 - u) + a[j1 * n + i1] * u) * q); } return v / tot; }; };
  const F = [oct(4, 6, 1, .55), oct(8, 5, 21, .6), oct(16, 4, 41, .5), oct(64, 2, 61, .7)]; const v = F.map(() => new Float32Array(S * S)); F.forEach((g, k) => { let lo = 9, hi = -9; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const q = g(x, y); v[k][y * S + x] = q; if (q < lo) lo = q; if (q > hi) hi = q; } for (let i = 0; i < S * S; i++) d[i * 4 + k] = (v[k][i] - lo) / (hi - lo) * 255; });
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
