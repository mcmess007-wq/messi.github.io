// Tastatur (ein oder zwei Spieler), Gamepads und Handy-Knöpfe → Eingabe-Bits für den Kampf
import { B } from './daten.js';
export const TASTEN = {
  solo: { KeyA: 'L', KeyD: 'R', KeyW: 'U', KeyS: 'D', Space: 'U', ArrowLeft: 'L', ArrowRight: 'R', ArrowUp: 'U', ArrowDown: 'D', KeyJ: 'P', KeyK: 'K', KeyL: 'S', KeyU: 'T', KeyI: 'X' },
  p1: { KeyA: 'L', KeyD: 'R', KeyW: 'U', KeyS: 'D', KeyF: 'P', KeyG: 'K', KeyH: 'S', KeyR: 'T', KeyT: 'X' },
  p2: { ArrowLeft: 'L', ArrowRight: 'R', ArrowUp: 'U', ArrowDown: 'D', KeyJ: 'P', KeyK: 'K', KeyL: 'S', KeyI: 'T', KeyO: 'X', Numpad1: 'P', Numpad2: 'K', Numpad3: 'S', Numpad4: 'T', Numpad5: 'X' },
};
// Knöpfe nach Lage (Standard-Belegung): 0 unten, 1 rechts, 2 links, 3 oben, 4 bis 7 Schultertasten, 9 Start
const PADK = { P: 2, K: 0, S: 3, T: 4, X: 5 }, NAMEN = { xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB'], ps: ['✕', '○', '□', '△', 'L1', 'R1'], nin: ['B', 'A', 'Y', 'X', 'L', 'R'] };
export class Eingabe {
  constructor() {
    this.k = new Set(); this.kurz = new Map(); this.t = 0; this.tk = 0; this.zwei = false; this.art = matchMedia('(pointer:coarse)').matches ? 'touch' : 'tasten'; this.an = false; this.aktiv = 0; addEventListener('gamepadconnected', () => this.padNeu?.(true)); addEventListener('gamepaddisconnected', () => { if (!this.pads.length) { if (this.art === 'pad') this.setArt('tasten'); this.padNeu?.(false); } });
    addEventListener('keydown', (e) => { if (e.target?.matches?.('input[type=text]')) return; if (this.an && !e.metaKey && !e.ctrlKey && (e.code.startsWith('Arrow') || e.code === 'Space')) e.preventDefault(); if (!e.repeat) { this.k.add(e.code); this.kurz.set(e.code, 1); this.setArt('tasten'); this.taste?.(e); } });
    addEventListener('keyup', (e) => this.k.delete(e.code)); addEventListener('blur', () => { this.k.clear(); this.t = 0; }); addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') this.setArt('touch'); }, true);
  }
  setArt(a) { if (this.art !== a) { this.art = a; this.artNeu?.(a); } }
  karte(m) { let b = 0; for (const c of this.k) if (m[c]) b |= B[m[c]]; for (const c of this.kurz.keys()) if (m[c]) b |= B[m[c]]; return b; }
  get pads() { return [...(navigator.getGamepads?.() || [])].filter((p) => p && p.connected !== false && p.buttons.length > 3); }
  // Alleine zählt der Controller, der zuletzt gedrückt wurde. Zu zweit hat jeder seinen, gibt es nur einen, gehört er Spieler 2 und Spieler 1 nimmt die Tastatur
  pad(i) {
    const P = this.pads; let p; if (this.zwei) p = P.length < 2 ? (i ? P[0] : null) : P[i]; else { const n = P.findIndex((q) => q.buttons.some((b) => b.pressed) || Math.abs(q.axes[0]) > .6 || Math.abs(q.axes[1]) > .6); if (n >= 0) this.aktiv = n; p = P[this.aktiv] || P[0]; } if (!p) return 0; let x = p.axes[0] || 0, y = p.axes[1] || 0; if (p.mapping !== 'standard' && p.axes.length > 9 && p.axes[9] >= -1 && p.axes[9] <= 1.01) { const w = Math.round((p.axes[9] + 1) * 3.5) * Math.PI / 4; x = Math.sin(w); y = -Math.cos(w); } /* Steuerkreuz ohne Standard-Belegung */ const h = (n) => p.buttons[n]?.pressed || p.buttons[n]?.value > .4; let b = 0; if (x < -.45 || h(14)) b |= B.L; if (x > .45 || h(15)) b |= B.R; if (y < -.55 || h(12)) b |= B.U; if (y > .5 || h(13)) b |= B.D; if (h(2)) b |= B.P; if (h(0)) b |= B.K; if (h(3) || h(1)) b |= B.S; if (h(4) || h(6)) b |= B.T; if (h(5) || h(7)) b |= B.X; if (b) this.setArt('pad'); return b;
  }
  get startAn() { return this.pads.some((q) => q.buttons[9]?.pressed); }
  pause() { const p = this.startAn, n = p && !this.pa; this.pa = p; return n; }
  // Beschriftung passend zum Controller in der Hand. t: P K S T X, ok, zur
  knopf(t) { const p = this.pads[this.aktiv] || this.pads[0], id = p?.id || '', N = NAMEN[/054c|playstation|dualsense|dualshock|^wireless controller/i.test(id) ? 'ps' : /057e|nintendo|switch|joy-con/i.test(id) ? 'nin' : 'xbox']; return N[t === 'ok' ? 0 : t === 'zur' ? 1 : PADK[t]]; }
  ruettel(i, k, ms) { if (this.art !== 'pad') return; const P = this.pads, p = this.zwei ? (P.length < 2 ? (i ? P[0] : null) : P[i]) : P[this.aktiv]; try { p?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, k), weakMagnitude: Math.min(1, k * .7) })?.catch?.(() => 0); } catch (e) { /* kann nicht rütteln */ } }
  // Eingaben für dieses Bild. Kurze Antipper gehen nicht verloren
  lies(i) { const b = this.zwei ? this.karte(i ? TASTEN.p2 : TASTEN.p1) | this.pad(i) | (i ? 0 : this.t | this.tk) : this.karte(TASTEN.solo) | this.pad(0) | this.t | this.tk; if (!this.zwei || i) { this.kurz.clear(); this.tk = 0; } return b; }
  leer() { this.k.clear(); this.kurz.clear(); this.t = this.tk = 0; }
}
// Handy: links ein Stick, der dort erscheint, wo der Daumen aufsetzt, rechts fünf Knöpfe
export class Touch {
  constructor(el, ein) {
    this.e = ein; this.el = el; const feld = el.querySelector('.stickfeld'), st = el.querySelector('.stick'), kn = st.querySelector('i'); let id = null, x0 = 0, y0 = 0; const aus = () => { id = null; ein.t &= ~15; st.classList.remove('an'); st.style.transform = ''; kn.style.transform = ''; };
    const zieh = (e) => { let dx = e.clientX - x0, dy = e.clientY - y0; const r = 46, L = Math.hypot(dx, dy); if (L > r * 1.5) { x0 += dx * (1 - r * 1.5 / L); y0 += dy * (1 - r * 1.5 / L); dx = e.clientX - x0; dy = e.clientY - y0; } const q = Math.min(1, r / (L || 1)); kn.style.transform = `translate(${dx * q}px,${dy * q}px)`; let b = 0; if (L > 13) { const w = Math.atan2(-dy, dx) / Math.PI * 180, a = Math.abs(w); if (a < 62) b |= B.R; if (a > 118) b |= B.L; if (w > 32 && w < 148) b |= B.U; if (w < -34 && w > -146) b |= B.D; } if (b & B.U && dy > -22) b &= ~B.U; if (b & ~(ein.t & 15)) ein.tk |= b & 15; ein.t = (ein.t & ~15) | b; };
    feld.addEventListener('pointerdown', (e) => { if (id !== null) return; id = e.pointerId; feld.setPointerCapture?.(id); const r = feld.getBoundingClientRect(); x0 = e.clientX; y0 = e.clientY; const b = st.offsetWidth / 2; st.style.left = Math.max(b + 6, x0 - r.left) + 'px'; st.style.top = Math.min(r.height - b - 6, y0 - r.top) + 'px'; st.classList.add('an'); zieh(e); e.preventDefault(); });
    feld.addEventListener('pointermove', (e) => { if (e.pointerId === id) zieh(e); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) feld.addEventListener(n, (e) => { if (e.pointerId === id) aus(); });
    for (const b of el.querySelectorAll('[data-b]')) { const m = B[b.dataset.b]; b.addEventListener('pointerdown', (e) => { ein.t |= m; ein.tk |= m; b.classList.add('an'); try { b.setPointerCapture(e.pointerId); } catch (x) { /* egal */ } navigator.vibrate?.(8); e.preventDefault(); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, () => { ein.t &= ~m; b.classList.remove('an'); }); }
    el.addEventListener('contextmenu', (e) => e.preventDefault()); el.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
  }
}
