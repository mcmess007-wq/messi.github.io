// Kleine Helfer: Mischen, Kurven, Zufall, Rauschen
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const mix = (a, b, t) => a + (b - a) * t;
export const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const TAU = Math.PI * 2;
export const outC = (t) => 1 - (1 - t) ** 3, inC = (t) => t * t * t, io = (t) => (t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
export const backOut = (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;
export const teil = (t, a, b) => clamp((t - a) / (b - a));
export function RNG(seed) { let s = seed >>> 0 || 1; const f = () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; f.r = (a, b) => a + (b - a) * f(); f.pick = (a) => a[Math.floor(f() * a.length)]; return f; }
export const rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
export class Feder { // gedämpfte Feder für Nachschwingen
  constructor(k = 160, d = 12, x = 0) { this.k = k; this.d = d; this.x = x; this.v = 0; }
  zu(z, dt) { const n = Math.max(1, Math.ceil(dt / .012)), h = dt / n; for (let i = 0; i < n; i++) { this.v += ((z - this.x) * this.k - this.v * this.d) * h; this.x += this.v * h; } return this.x; }
}
