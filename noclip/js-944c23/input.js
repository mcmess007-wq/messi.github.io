// Eingaben: Tastatur + Maus, Gamepad, Touch. Liefert einen einfachen Zustand für das Spiel.
export class Input {
  constructor(el) {
    this.el = el; this.k = {}; this.dx = this.dy = 0; this.hit = {}; this.locked = false; this.drag = false; this.touch = false; this.sens = 1; this.invert = false; this.wheel = 0; this.mv = { x: 0, y: 0 }; this.tRun = false; this.onLock = null; this.lockFailed = false; this.miss = 0; this.had = false; this.roh = true; this.frei = -1e9; this.fang = () => this.lock(); this.enabled = false;
    addEventListener('keydown', (e) => { if (!this.enabled) return; if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyF', 'Slash', 'Quote'].includes(e.code) && !e.ctrlKey && !e.metaKey) e.preventDefault(); if (!e.repeat) { this.k[e.code] = true; this.hit[e.code] = true; } });
    addEventListener('keyup', (e) => { this.k[e.code] = false; }); addEventListener('blur', () => { this.k = {}; });
    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === el; if (this.locked) { this.lockFailed = false; this.miss = 0; this.had = true; } else this.frei = performance.now(); this.onLock?.(this.locked); });
    addEventListener('mousemove', (e) => { if (!this.enabled || this.touch) return; if (this.locked || this.lockFailed && this.drag) { let mx = e.movementX || 0, my = e.movementY || 0; if (Math.abs(mx) > 400 || Math.abs(my) > 400) return; this.dx += mx; this.dy += my; } });
    el.addEventListener('mousedown', (e) => { if (!this.enabled) return; if (this.lockFailed) { this.drag = true; if (this.miss < 3) this.fang(); } else if (!this.locked && !this.touch) { this.fang(); return; } if (this.locked || this.lockFailed) { this.k['M' + e.button] = true; this.hit['M' + e.button] = true; } }); addEventListener('mouseup', (e) => { this.drag = false; this.k['M' + e.button] = false; });
    el.addEventListener('contextmenu', (e) => e.preventDefault()); addEventListener('wheel', (e) => { if (this.enabled && this.locked) this.wheel += Math.sign(e.deltaY); }, { passive: true });
    this._touch(el);
  }
  // Maus fangen. Antwort: ob sie gefangen ist. Nach Esc sperrt der Browser das gut eine Sekunde lang, dann klappt es mit demselben Klick noch. Wenige Versuche, zu viele in kurzer Zeit lehnt er ab
  lock() {
    return new Promise((ok) => {
      if (this.touch) { this.locked = true; ok(true); return; } const el = this.el, fertig = () => !this.enabled || this.locked, weg = () => { if (!fertig()) { this.lockFailed = true; this.miss++; } ok(this.locked); }; let n = 0;
      const go = () => {
        let p; try { p = this.roh ? el.requestPointerLock({ unadjustedMovement: true }) : el.requestPointerLock(); } catch (e) { p = Promise.reject(e); }
        if (!p?.then) { const t = setInterval(() => { if (fertig() || ++n > 18) { clearInterval(t); weg(); } }, 50); return; } // ältere Browser melden nichts zurück
        p.then(() => { this.lockFailed = false; ok(true); }, (e) => {
          if (this.roh && (e.name === 'NotSupportedError' || n > 1)) { this.roh = false; go(); return; } // ohne Mausbeschleunigung kann nicht jedes System
          if (fertig() || ++n > 5) weg(); else setTimeout(() => { if (fertig()) weg(); else go(); }, n > 1 ? 450 : Math.max(200, this.frei + 1350 - performance.now()));
        });
      };
      go();
    });
  }
  unlock() { if (document.pointerLockElement) document.exitPointerLock(); }
  // Chrome gibt die Maus auch beim Loslassen von Esc wieder her. Wer damit etwas zuklappt, fängt sie deshalb erst, wenn die Taste oben ist
  escLos() { return new Promise((ok) => { const t = setInterval(() => { if (!this.k.Escape) { clearInterval(t); ok(); } }, 30); }); }
  _touch(el) {
    const id = {}; const J = () => document.getElementById('joy'), S = () => document.getElementById('stick');
    el.addEventListener('touchstart', (e) => { if (!this.enabled) return; this.touch = true; for (const t of e.changedTouches) { this.tap = { x: t.clientX, y: t.clientY }; if (t.clientX < innerWidth * .42 && id.m === undefined) { id.m = t.identifier; id.mx = t.clientX; id.my = t.clientY; const j = J(); if (j) { j.style.display = 'block'; j.style.left = t.clientX + 'px'; j.style.top = t.clientY + 'px'; } } else if (id.l === undefined) { id.l = t.identifier; id.lx = t.clientX; id.ly = t.clientY; } } e.preventDefault(); }, { passive: false });
    el.addEventListener('touchmove', (e) => { for (const t of e.changedTouches) { if (t.identifier === id.m) { let x = (t.clientX - id.mx) / 55, y = (t.clientY - id.my) / 55; const l = Math.hypot(x, y); this.tRun = l > 1.35; if (l > 1) { x /= l; y /= l; } this.mv.x = x; this.mv.y = y; const s = S(); if (s) s.style.transform = `translate(${x * 34}px,${y * 34}px)`; } else if (t.identifier === id.l) { this.dx += (t.clientX - id.lx) * 2.6; this.dy += (t.clientY - id.ly) * 2.2; id.lx = t.clientX; id.ly = t.clientY; } } e.preventDefault(); }, { passive: false });
    const end = (e) => { for (const t of e.changedTouches) { if (t.identifier === id.m) { id.m = undefined; this.mv.x = this.mv.y = 0; this.tRun = false; const j = J(); if (j) j.style.display = 'none'; } if (t.identifier === id.l) id.l = undefined; } }; el.addEventListener('touchend', end); el.addEventListener('touchcancel', end);
  }
  pad(dt) { let g = null; try { for (const p of navigator.getGamepads?.() || []) if (p && p.connected && p.buttons.length > 9) { g = p; break; } } catch (e) { return null; } if (!g) return null; const dz = (v) => (Math.abs(v) < .16 ? 0 : (v - Math.sign(v) * .16) / .84); const o = { x: dz(g.axes[0]), y: dz(g.axes[1]) }; const lx = dz(g.axes[2]), ly = dz(g.axes[3]); this.dx += Math.sign(lx) * lx * lx * dt * 1500; this.dy += Math.sign(ly) * ly * ly * dt * 1050; const M = { 0: 'KeyE', 1: 'KeyC', 2: 'KeyF', 3: 'KeyQ', 4: 'Space', 5: 'KeyG', 7: 'KeyG', 8: 'Tab', 9: 'Escape', 10: 'ShiftLeft', 11: 'KeyV' }; this._pb = this._pb || {}; for (const b in M) { const d = g.buttons[b]?.pressed; if (d && !this._pb[b]) this.hit[M[b]] = true; if (d !== this._pb[b]) this.k['P' + M[b]] = d; this._pb[b] = d; } this.k.PZoom = g.buttons[6]?.value > .3; this.usedPad = this.usedPad || Math.abs(o.x) + Math.abs(o.y) + Math.abs(lx) > .3; return o; }
  down(c) { return !!(this.k[c] || this.k['P' + c]); }
  pressed(...c) { return c.some((x) => this.hit[x]); }
  move(dt) { let x = (this.k.KeyD || this.k.ArrowRight ? 1 : 0) - (this.k.KeyA || this.k.ArrowLeft ? 1 : 0) + this.mv.x, y = (this.k.KeyS || this.k.ArrowDown ? 1 : 0) - (this.k.KeyW || this.k.ArrowUp ? 1 : 0) + this.mv.y; const p = this.pad(dt); if (p) { x += p.x; y += p.y; } const l = Math.hypot(x, y); return l > 1 ? [x / l, y / l] : [x, y]; }
  end() { this.dx = this.dy = 0; this.hit = {}; this.wheel = 0; this.tap = null; }
}
