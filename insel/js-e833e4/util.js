// Kleine Helfer: Zufall mit Startwert, Mischen, Kurven, Laden
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const mix = (a, b, t) => a + (b - a) * t;
export const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const TAU = Math.PI * 2;
export const wrapA = (a) => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
export const dampA = (a, b, k, dt) => a + wrapA(b - a) * (1 - Math.exp(-k * dt));
export const easeOut = (t) => 1 - (1 - t) ** 3, easeIn = (t) => t * t * t, easeIO = (t) => (t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
export const backOut = (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;
export function RNG(seed) { let s = seed >>> 0 || 1; const f = () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; f.f = f; f.r = (a, b) => a + (b - a) * f(); f.i = (n) => Math.floor(f() * n); f.pick = (a) => a[f.i(a.length)]; f.sh = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = f.i(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }; return f; }
export const hash = (x, y = 0) => { let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
export const noise1 = (x, s = 0) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return mix(hash(i, s), hash(i + 1, s), u) * 2 - 1; };
export const b64 = (s, T) => { const b = atob(s), n = b.length, u = new Uint8Array(n); for (let i = 0; i < n; i++) u[i] = b.charCodeAt(i); return new T(u.buffer); };
export const asset = (p) => (window.__ASSETS && window.__ASSETS[p]) || p;
export const json = async (p) => { for (let i = 0; ; i++) { try { const r = await fetch(asset(p)); if (!r.ok) throw new Error(p + ' ' + r.status); return await r.json(); } catch (e) { if (i > 2) throw e; await new Promise((q) => setTimeout(q, 400 * (i + 1))); } } };
export const image = (p) => new Promise((ok, bad) => { let n = 0; const go = () => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => { if (n++ < 3) setTimeout(go, 400 * n); else bad(new Error('Bild ' + p)); }; i.src = asset(p); }; go(); });
export const pixels = (img, w = img.width, h = img.height) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, w, h); return g.getImageData(0, 0, w, h).data; };
