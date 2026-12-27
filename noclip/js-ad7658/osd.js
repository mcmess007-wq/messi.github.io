// Einblendung des Camcorders. Wird ins Bild gemischt, bevor der Bandfilter darüberläuft.
import * as THREE from '../lib/three.module.min.js';
import { txt, lang } from './text.js';
const two = (n) => String(Math.floor(n)).padStart(2, '0');
export class Osd {
  constructor(g) { this.g = g; this.c = document.createElement('canvas'); this.c.width = 960; this.c.height = 540; this.x = this.c.getContext('2d'); this.tex = new THREE.CanvasTexture(this.c); this.tex.colorSpace = THREE.NoColorSpace; this.tex.generateMipmaps = false; this.tex.minFilter = THREE.LinearFilter; this.next = 0; this.lv = [0, 0]; this.msg = null; this.sq = []; }
  // Pegel links/rechts aus dem fertigen Ton
  meters() { const A = this.g.audio; if (!A.ctx) return; if (this.alp !== A.lp) { this.alp = A.lp; const s = A.ctx.createChannelSplitter(2); A.lp.connect(s); this.an = [0, 1].map((i) => { const a = A.ctx.createAnalyser(); a.fftSize = 1024; s.connect(a, i); return a; }); this.buf = new Float32Array(1024); } for (let i = 0; i < 2; i++) { this.an[i].getFloatTimeDomainData(this.buf); let s = 0; for (const v of this.buf) s += v * v; const q = Math.min(1, Math.max(0, (Math.log10(Math.sqrt(s / 1024) + 1e-5) + 2.5) / 2.1)); this.lv[i] = q > this.lv[i] ? q : this.lv[i] * .82 + q * .18; } }
  draw(t, force) {
    if (!force && t < this.next) return; this.next = t + 1 / 14; const g = this.g, X = this.x, a = Math.max(.6, Math.min(2.4, g.gfx.cw / g.gfx.ch)), H = 540, Wd = Math.round(H * a); if (this.c.width !== Wd) { this.c.width = Wd; this.tex.dispose(); }
    const W = Wd, k = W < 700 ? .72 : 1; X.clearRect(0, 0, W, H); if (g.hudOff || g.osdOff || g.state === 'menu') { this.tex.needsUpdate = true; return; } X.textBaseline = 'alphabetic'; X.fillStyle = '#f4efdd'; X.strokeStyle = '#f4efdd'; X.shadowColor = 'rgba(0,0,0,.9)'; X.shadowBlur = 3; X.shadowOffsetX = X.shadowOffsetY = 1.5; const F = (s) => { X.font = `${Math.round(s * k)}px VT323, monospace`; }; const mx = 44 * k, my = 40 * k; const lu = g.luege, p = lu ? lu.osd(g.player) : g.player, s = lu ? lu.zeit(g.playT || 0, t) : g.playT || 0, halt = g.state === 'pause';
    F(34); X.textAlign = 'left';
    if (halt) { X.fillRect(mx, my + 4 * k, 6 * k, 18 * k); X.fillRect(mx + 11 * k, my + 4 * k, 6 * k, 18 * k); X.fillText('PAUSE', mx + 26 * k, my + 22 * k); }
    else if (g.osdMode === 'play') { X.fillText('\u25B6 PLAY', mx, my + 22 * k); }
    else { if (Math.floor(t * 1.4) % 2) { X.fillStyle = '#ff3b28'; X.beginPath(); X.arc(mx + 9 * k, my + 12 * k, 8 * k, 0, 7); X.fill(); X.fillStyle = '#f4efdd'; } X.fillText('REC', mx + 26 * k, my + 22 * k); }
    F(30); X.textAlign = k < 1 ? 'left' : 'center'; X.fillText(`${Math.floor(s / 3600)}:${two(s / 60 % 60)}:${two(s % 60)}:${two(s * 25 % 25)}`, k < 1 ? mx + 4 * k : W / 2, my + (k < 1 ? 50 : 20) * k);
    // Taschenlampe. In der Pause sitzt dort der Vollbild-Knopf
    X.textAlign = 'right'; X.lineWidth = 2; if (!halt) { X.fillText(txt('LICHT'), W - mx - 74 * k, my + 21 * k); const bx = W - mx - 64 * k, by = my + 2 * k, low = p.bat < 20 && Math.floor(t * 3) % 2; X.strokeRect(bx, by, 56 * k, 20 * k); X.fillRect(bx + 57 * k, by + 6 * k, 5 * k, 8 * k); if (!low) for (let i = 0; i < 4; i++) if (p.bat > i * 25 + 1) X.fillRect(bx + (4 + i * 12.6) * k, by + 4 * k, 10 * k, 12 * k); }
    let y = my + 50 * k; const it = [[txt('BATT'), p.batts || 0], [txt('WASSER'), p.water], [txt('FLASCHE'), p.bottles], [txt('SICHERUNG'), p.fuses || 0]]; F(26); const tc = g.input.touch, hoch = W < 480, li = tc && !hoch; if (li) X.textAlign = 'left'; const frei = !(tc && hoch && g.kp); if (frei) for (const [n, c] of it) if (c > 0) { X.fillText(`${n} ${c}`, li ? mx : W - mx, y); y += 25 * k; }
    // Datum
    X.textAlign = 'left'; F(30); const yd = tc && hoch ? Math.min(H - my, H - 100 * H / innerHeight) : H - my, m = 23 * 60 + 41 + s / 60, h = Math.floor(m / 60 % 24), dd = m < 1440 ? 24 : 25, en = lang === 'en'; if (frei) X.fillText(en ? `${h < 12 ? 'AM' : 'PM'} ${h % 12 || 12}:${two(m % 60)}` : `${two(h)}:${two(m % 60)}`, mx, yd - 26 * k); const da = g.osdDate || (en ? `DEC ${dd} 1996` : `${dd}.12.1996`); if (frei) X.fillText(lu ? lu.datum(da) : da, mx, yd + 2 * k);
    // Pegel
    X.textAlign = 'left'; F(24); if (!g.input.touch) for (let c = 0; c < 2; c++) { const yy = H - my - (c ? 4 : 28) * k, x0 = W - mx - 178 * k; X.fillText(c ? 'R' : 'L', x0 - 18 * k, yy + 6 * k); for (let i = 0; i < 14; i++) { X.globalAlpha = this.lv[c] * 14 > i + .3 ? 1 : .22; X.fillStyle = i > 10 ? '#ff6a4a' : '#f4efdd'; X.fillRect(x0 + i * 13 * k, yy - 9 * k, 9 * k, 14 * k); } X.globalAlpha = 1; X.fillStyle = '#f4efdd'; }
    // Zoom
    if (p.zoom > .02 && !g.autoZoom) { const w = 190 * k, x0 = W / 2 - w / 2, yy = H - my - 60 * k; X.textAlign = 'center'; X.fillText('W', x0 - 16 * k, yy + 8 * k); X.fillText('T', x0 + w + 16 * k, yy + 8 * k); X.strokeRect(x0, yy, w, 5 * k); X.fillRect(x0 + (w - 10 * k) * p.zoom, yy - 7 * k, 10 * k, 19 * k); }
    // Sticker: gelbes Etikett, klebt schief im Bild
    if (!this.s0 && this.sq.length && (g.state === 'play' || g.state === 'cut')) { this.s0 = { n: this.sq.shift(), t, r: (Math.random() - .5) * .09 }; g.audio.play('paper0', { vol: .55, bus: 'ui', rate: 1.3 }); g.audio.play('ding', { vol: .2, bus: 'ui' }); }
    if (this.s0) { const a = t - this.s0.t, n = this.s0.n, q = Math.min(1, a / .22), e = (1.5 - .5 * q) * Math.min(1, Math.max(0, (5.2 - a) / .25)); if (a > 5.2) this.s0 = null; else { F(40); const wd = Math.max(230 * k, X.measureText(n).width + 56 * k), h = 74 * k; X.save(); X.translate(mx + wd / 2 + 4 * k, my + (hoch ? 288 : 188) * k); X.rotate(this.s0.r - .02); X.scale(e, e); X.globalAlpha = Math.min(1, q * 1.5); X.shadowColor = 'rgba(0,0,0,.55)'; X.shadowBlur = 10; X.shadowOffsetY = 4; X.fillStyle = '#ffdf3a'; X.beginPath(); X.roundRect(-wd / 2, -h / 2, wd, h, 7 * k); X.fill(); X.shadowColor = 'transparent'; X.fillStyle = '#c8261b'; X.fillRect(-wd / 2, -h / 2 + 9 * k, wd, 19 * k); X.fillStyle = '#fff6d8'; F(20); X.textAlign = 'center'; X.fillText('S T I C K E R', 0, -h / 2 + 24 * k); X.fillStyle = '#17130a'; F(40); X.fillText(n, 0, h / 2 - 13 * k); X.restore(); } }
    if (this.msg && t < this.msgT) { X.textAlign = 'center'; F(34); X.fillText(this.msg, W / 2, my + 62 * k); }
    this.tex.needsUpdate = true;
  }
  stick(n) { this.sq.push(n); }
  show(m, s = 4) { this.msg = m; this.msgT = this.g.t + s; }
}
