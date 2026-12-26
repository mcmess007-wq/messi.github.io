// Eingaben: Tastatur + Maus, Gamepad, Touch. Liefert einen einfachen Zustand für das Spiel
export class Input {
  constructor(el) {
    this.el = el; this.k = {}; this.dx = this.dy = 0; this.hit = {}; this.locked = false; this.drag = false; this.touch = false; this.sens = 1; this.invert = false; this.wheel = 0; this.mv = { x: 0, y: 0 }; this.tRun = false; this.onLock = null; this.lockFailed = false; this.offen = false; this.will = false; this.esc = false; this.nr = 0; this.rest = 3; this.roh = true; this.onFail = null; this.enabled = false; this.aimK = 1;
    try { if (matchMedia('(pointer:coarse)').matches && !matchMedia('(any-pointer:fine)').matches) this.touch = true; } catch (e) { /* egal */ }
    addEventListener('keydown', (e) => { if (e.code === 'Escape') this.halt(); if (!this.enabled) return; if (this.offen && !this.locked && e.code !== 'Escape') this.lock(); if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyF', 'Slash', 'Quote'].includes(e.code) && !e.ctrlKey && !e.metaKey) e.preventDefault(); if (!e.repeat) { this.k[e.code] = true; this.hit[e.code] = true; } });
    addEventListener('keyup', (e) => { this.k[e.code] = false; if (e.code === 'Escape') this.frei(); }); addEventListener('blur', () => { this.k = {}; });
    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === el; if (this.locked && !this.will) { document.exitPointerLock(); return; } if (this.locked) this.lockFailed = this.offen = false; this.onLock?.(this.locked); });
    addEventListener('mousemove', (e) => { if (!this.enabled || this.touch && !this.locked) return; if (this.locked || this.lockFailed && this.drag) { const mx = e.movementX || 0, my = e.movementY || 0; if (Math.abs(mx) > 400 || Math.abs(my) > 400) return; this.dx += mx; this.dy += my; } });
    el.addEventListener('mousedown', (e) => { if (!this.enabled) return; if (this.lockFailed) { this.drag = true; if (this.rest-- > 0) this.lock(); } else if (!this.locked && !this.touch) { this.lock(); return; } if (this.locked || this.lockFailed) { this.k['M' + e.button] = true; this.hit['M' + e.button] = true; } }); addEventListener('mouseup', (e) => { this.drag = false; this.k['M' + e.button] = false; });
    el.addEventListener('contextmenu', (e) => e.preventDefault()); addEventListener('wheel', (e) => { if (this.enabled && this.locked) this.wheel += Math.sign(e.deltaY); }, { passive: true }); this._touch(el);
  }
  // Maus festhalten. Kurz nach Escape lehnt der Browser das ab, dann wird es wiederholt. Fehlt ihm ein Klick oder Tastendruck, wartet es auf den nächsten (offen). Geht es gar nicht, schaut man mit gedrückter Taste um (lockFailed)
  lock() {
    if (this.touch) { this.locked = true; return; } if (this.esc) { this.nr++; this.will = this.offen = true; return; } const el = this.el, nr = ++this.nr, gilt = () => this.nr === nr && this.enabled && !this.locked; let n = 0; this.will = true; this.offen = false;
    const go = (raw) => {
      let p; try { p = raw ? el.requestPointerLock({ unadjustedMovement: true }) : el.requestPointerLock(); } catch (e) { p = Promise.reject(e); }
      if (!p?.then) { setTimeout(() => { if (gilt()) { this.lockFailed = true; this.onFail?.(); } }, 900); return; }
      p.then(() => { this.lockFailed = false; }).catch((e) => { const N = e?.name; if (raw && N !== 'NotAllowedError' && N !== 'SecurityError') this.roh = false; if (!gilt()) return; if (raw && !this.roh) go(false); else if (N === 'NotAllowedError') this.offen = true; else if (n++ < 4) setTimeout(() => { if (gilt()) go(this.roh); }, 450); else { this.lockFailed = true; this.onFail?.(); } });
    };
    go(this.roh);
  }
  // Der Browser gibt Maus und Vollbild auch beim Loslassen von Escape wieder her. Solange die Taste unten ist, wartet das Festhalten
  halt(ms = 1200) { this.esc = true; clearTimeout(this.escU); this.escU = setTimeout(() => this.frei(), ms); }
  frei() { if (!this.esc) return; this.esc = false; clearTimeout(this.escU); if (this.offen && this.enabled && !this.locked) this.lock(); }
  unlock() { this.nr++; this.will = this.offen = false; this.rest = 3; if (document.pointerLockElement) document.exitPointerLock(); }
  _touch(el) {
    const id = {}; const J = () => document.getElementById('joy'), S = () => document.getElementById('stick');
    el.addEventListener('touchstart', (e) => { if (!this.enabled) return; this.touch = true; for (const t of e.changedTouches) { this.tap = { x: t.clientX, y: t.clientY }; if (t.clientX < innerWidth * .42 && id.m === undefined) { id.m = t.identifier; id.mx = t.clientX; id.my = t.clientY; const j = J(); if (j) { j.style.display = 'block'; j.style.left = t.clientX + 'px'; j.style.top = t.clientY + 'px'; } } else if (id.l === undefined) { id.l = t.identifier; id.lx = t.clientX; id.ly = t.clientY; } } e.preventDefault(); }, { passive: false });
    el.addEventListener('touchmove', (e) => { for (const t of e.changedTouches) { if (t.identifier === id.m) { let x = (t.clientX - id.mx) / 52, y = (t.clientY - id.my) / 52; const l = Math.hypot(x, y); this.tRun = l > 1.25 && y < -.4 * l; if (l > 1) { x /= l; y /= l; } this.mv.x = x; this.mv.y = y; const s = S(); if (s) { s.style.transform = `translate(${x * 34}px,${y * 34}px)`; s.className = this.tRun ? 'r' : ''; } } else if (t.identifier === id.l) { this.dx += (t.clientX - id.lx) * 2.5 * this.aimK; this.dy += (t.clientY - id.ly) * 2.1 * this.aimK; id.lx = t.clientX; id.ly = t.clientY; } } e.preventDefault(); }, { passive: false });
    const end = (e) => { for (const t of e.changedTouches) { if (t.identifier === id.m) { id.m = undefined; this.mv.x = this.mv.y = 0; this.tRun = false; const j = J(); if (j) j.style.display = 'none'; } if (t.identifier === id.l) id.l = undefined; } }; el.addEventListener('touchend', end); el.addEventListener('touchcancel', end); this.freeTouch = () => { id.m = id.l = undefined; this.mv.x = this.mv.y = 0; this.tRun = false; const j = J(); if (j) j.style.display = 'none'; };
  }
  pad(dt) { let g = null; try { for (const p of navigator.getGamepads?.() || []) if (p && p.connected && p.buttons.length > 9) { g = p; break; } } catch (e) { return null; } if (!g) return null; const dz = (v) => (Math.abs(v) < .16 ? 0 : (v - Math.sign(v) * .16) / .84); const o = { x: dz(g.axes[0]), y: dz(g.axes[1]) }; const lx = dz(g.axes[2]), ly = dz(g.axes[3]); this.dx += Math.sign(lx) * lx * lx * dt * 1500 * this.aimK; this.dy += Math.sign(ly) * ly * ly * dt * 1050 * this.aimK; const M = { 0: 'KeyE', 1: 'KeyC', 2: 'KeyF', 3: 'KeyQ', 4: 'KeyV', 5: 'KeyG', 7: 'M0', 8: 'Tab', 9: 'Escape', 10: 'ShiftLeft', 11: 'KeyV', 12: 'KeyQ' }; this._pb = this._pb || {}; for (const b in M) { const d = g.buttons[b]?.pressed; if (d && !this._pb[b]) this.hit[M[b]] = true; if (d !== this._pb[b]) this.k['P' + M[b]] = d; this._pb[b] = d; } this.k.PM2 = g.buttons[6]?.value > .3; this.usedPad = this.usedPad || Math.abs(o.x) + Math.abs(o.y) + Math.abs(lx) > .3; return o; }
  down(c) { return !!(this.k[c] || this.k['P' + c]); }
  pressed(...c) { return c.some((x) => this.hit[x]); }
  move(dt) { let x = (this.k.KeyD || this.k.ArrowRight ? 1 : 0) - (this.k.KeyA || this.k.ArrowLeft ? 1 : 0) + this.mv.x, y = (this.k.KeyS || this.k.ArrowDown ? 1 : 0) - (this.k.KeyW || this.k.ArrowUp ? 1 : 0) + this.mv.y; const p = this.pad(dt); if (p) { x += p.x; y += p.y; } const l = Math.hypot(x, y); return l > 1 ? [x / l, y / l] : [x, y]; }
  end() { this.dx = this.dy = 0; this.hit = {}; this.wheel = 0; this.tap = null; }
}
