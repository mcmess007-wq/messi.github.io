// Menüs an der Wand: Einstellungen und Pause stehen mit der Hand auf einer Wand. Im Hauptmenü ist das die echte Wand (foyer.js schwenkt hin),
// im Spiel ein Foto einer Wand aus der Ebene, in der man steckt. Davor und danach rauscht es kurz wie eine alte Kassette.
import { asset } from './gfx.js';
import { txt } from './text.js';
// Ebene -> [Bild in assets/wand, Schreibzeug (CSS-Klasse), Gekritzel am Rand]
const ORTE = {
  home: ['home', 'stift', 'hier wohnt keiner mehr'], 0: ['level0', 'stift', 'ich war schon mal hier'], 1: ['garage', 'kreide', 'sie lächeln'], 2: ['pool', 'edding', 'das Wasser schaut zurück'], 3: ['tunnel', 'kratz', 'immer weiter nach unten'], 188: ['hof', 'stift', 'zähl nicht die Fenster'], 999: ['klinik', 'edding', 'nicht stehen bleiben'],
};
export const ort = (id) => ORTE[id] || ORTE[0];
export class Wand {
  constructor(g, pan) {
    this.g = g; this.pan = pan; const mk = (t, c, p) => { const e = document.createElement(t); e.className = c; p.append(e); return e; };
    this.E = document.createElement('div'); this.E.id = 'wand'; this.E.setAttribute('aria-hidden', 'true'); pan.prepend(this.E); this.bild = mk('i', 'bild', this.E); mk('i', 'korn', this.E); mk('i', 'kante', this.E);
    this.R = document.createElement('canvas'); this.R.id = 'rausch'; this.R.width = 256; this.R.height = 144; this.R.setAttribute('aria-hidden', 'true'); pan.after(this.R); this.koernung();
  }
  // Körnung vom Band und Abrieb der Schrift, einmal gemalt
  koernung() {
    const n = 192, mal = (f) => { const c = document.createElement('canvas'); c.width = c.height = n; const X = c.getContext('2d'), D = X.createImageData(n, n); f(D.data); X.putImageData(D, 0, 0); return `url(${c.toDataURL()})`; }, S = document.documentElement.style;
    S.setProperty('--bandkorn', mal((d) => { for (let i = 0; i < d.length; i += 4) { const v = Math.random() < .5 ? 0 : 255; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = Math.random() * 44; } }));
    for (const [k, a, p] of [['--abrieb', .74, .05], ['--kreidekorn', .50, .22]]) S.setProperty(k, mal((d) => { for (let i = 0; i < d.length; i += 4) d[i + 3] = 255 * (Math.random() < p ? a : a + (1 - a) * Math.sqrt(Math.random())); }));
  }
  vor(id) { const u = asset(`assets/wand/${ort(id)[0]}.webp`); if (this.u !== u) { this.u = u; this.im = new Image(); this.im.src = u; } return u; }
  // Vor jedem Aufschlagen: Wand, Schreibzeug, und ob daneben das Spiel weiterläuft
  an() {
    const g = this.g, menu = g.state === 'menu', id = menu ? 0 : g.level?.id, neu = !this.offen(), C = this.pan.classList; this.los(); C.remove('stift', 'kreide', 'edding', 'kratz', 'nacht'); C.add('wand', ort(id)[1]); C.toggle('spiel', !menu); C.toggle('neben', g.state === 'pause' && !!g.mp.an);
    if (!menu) { this.bild.style.backgroundImage = `url("${this.vor(id)}")`; this.regler(); if (neu) this.rausch(); } return neu;
  }
  nacht() { const C = this.pan.classList; C.remove('stift', 'edding', 'kratz'); C.add('kreide', 'nacht'); }
  // Die Schrift klebt an der echten Wand: Solange die Kamera schwenkt, wandert sie mit ihr ins Bild und wieder hinaus. H bildet den Platz in Ruhe auf den Platz jetzt ab (3x3, zeilenweise)
  haft(H) {
    const P = this.pan; if (!H) { if (this.hm) { this.hm = false; P.style.transform = ''; P.style.willChange = ''; } return; }
    this.hm = true; const k = 1 / H[8]; P.style.willChange = 'transform'; P.style.transform = `matrix3d(${[H[0], H[3], 0, H[6], H[1], H[4], 0, H[7], 0, 0, 1 / k, 0, H[2], H[5], 0, H[8]].map((v) => (v * k).toFixed(9)).join()})`;
  }
  // Beim Schließen bleibt sie stehen, bis die Kamera weg ist
  bleib() { const g = this.g, C = this.pan.classList; if (g.state !== 'menu' || !C.contains('on') || C.contains('spiel') || g.level?.still || !g.level?.pan) return; C.add('weg'); this.pan.inert = true; }
  los() { const P = this.pan; if (this.hm) this.haft(null); P.classList.remove('weg'); P.inert = false; this.hm = false; P.style.transform = ''; }
  offen() { return this.pan.classList.contains('on') && this.pan.classList.contains('wand'); }
  gekritzel() { return txt(ort(this.g.state === 'menu' ? 0 : this.g.level?.id)[2]); }
  // Helligkeit und Bandfilter wirken auch auf das Foto, damit man beim Einstellen etwas sieht
  regler() { const s = this.g.set; this.bild.style.filter = s.bright === 1 ? '' : `brightness(${s.bright})`; this.E.style.setProperty('--band', Math.min(1, s.tape / 1.5).toFixed(2)); }
  rausch() {
    const g = this.g, c = this.R, X = c.getContext('2d'), W = c.width, H = c.height, ruhig = g.set.flash < 1 || matchMedia('(prefers-reduced-motion:reduce)').matches, T = ruhig ? 260 : 380; g.audio.play('static', { vol: .22, bus: 'ui' })?.stop?.(.3); g.audio.play('glitch0', { vol: .35, bus: 'ui' });
    if (g.opts.manual && !g.opts.rausch) return; const nr = this.nr = (this.nr || 0) + 1, t0 = performance.now(); let last = -99; c.style.display = 'block';
    const D = X.createImageData(W, H), d = new Uint32Array(D.data.buffer), bild = () => { const y0 = Math.random() * H, h = 14 + Math.random() * 26; for (let y = 0; y < H; y++) { const b = ((y - y0 + H) % H) < h, z = Math.random() < .06; let v = 0; for (let x = 0; x < W; x++) { if (z || Math.random() < .55) v = b ? 120 + Math.random() * 135 : 18 + Math.random() * 130; d[y * W + x] = 0xff000000 | (v * .86) << 16 | (v * .97) << 8 | v; } } X.putImageData(D, 0, 0); };
    if (ruhig) { X.fillStyle = '#1b1a14'; X.fillRect(0, 0, W, H); } const f = (t) => { if (this.nr !== nr) return; const k = (t - t0) / T; if (k >= 1) { c.style.display = 'none'; return; } if (!ruhig && t - last > 38) { last = t; bild(); } c.style.opacity = k < .45 ? 1 : 1 - (k - .45) / .55; requestAnimationFrame(f); }; if (!ruhig) bild(); c.style.opacity = 1; requestAnimationFrame(f);
  }
}
