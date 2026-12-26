// Menüs, Anzeigen im Spiel, Untertitel, Knöpfe fürs Handy. Reines DOM über dem Spielbild
import { t, X, lang, LANGS, ENDS, KEYS, KEYS_T } from './text.js';
import { asset } from './util.js';
import { sauber, nameOk, LANG, MAX } from './netz.js';
import { FARBEN } from './freund.js';
import { WEB } from './koop.js';
const $ = (s) => document.querySelector(s);
export const el = (tag, a = {}, ...c) => { const e = document.createElement(tag); for (const k in a) k === 'on' ? Object.entries(a.on).forEach(([n, f]) => e.addEventListener(n, f)) : k === 'text' ? (e.textContent = a[k]) : a[k] === false || a[k] == null ? 0 : e.setAttribute(k, a[k] === true ? '' : a[k]); e.append(...c); return e; };
export const IC = { kokos: 0, flinte: 1, schachtel: 2, tape: 3, kanister: 4, motor: 5, schluessel: 6, patronen: 7, verband: 8, mini: 9, kopf0: 10, kopf1: 11 };
const ic = (n) => el('i', { class: 'ic', style: `--i:${IC[n]}` });
const PFLASTER = '<svg viewBox="0 0 40 24"><rect x="1" y="4" width="38" height="16" rx="8" fill="#e8b48c" stroke="#7c4a28" stroke-width="1.5"/><rect x="13" y="4.8" width="14" height="14.4" fill="#f6dcc0"/><g fill="#a9683f"><circle cx="17" cy="9.5" r="1"/><circle cx="23" cy="9.5" r="1"/><circle cx="17" cy="14.5" r="1"/><circle cx="23" cy="14.5" r="1"/><circle cx="7" cy="12" r="1"/><circle cx="33" cy="12" r="1"/></g></svg>';
const svg = (k, v, h) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', v); s.setAttribute('aria-hidden', 'true'); if (k) s.setAttribute('class', k); s.innerHTML = h; return s; };
const kreuzchen = () => svg('', '0 0 20 20', '<path d="M4 4l12 12M16 4L4 16"/>');
const STERN = 'M9 0l2.6 5.900 6.400.700-4.800 4.300 1.400 6.300L9 14l-5.600 3.200 1.400-6.300L0 6.600l6.400-.700Z';
const sterne = (n) => svg('', '0 0 100 18', [0, 1, 2, 3, 4].map((i) => `<path d="${STERN}" transform="translate(${i * 20.4} 0)" fill="${i < n ? '#f2a516' : 'rgba(27,51,80,.18)'}"/>`).join(''));
// Poststempel über einer gefundenen Marke
let sn = 0; const stempel = (oben, mitte) => { const id = 'st' + ++sn; return svg('stempel', '0 0 150 100', `<circle cx="50" cy="50" r="45"/><circle cx="50" cy="50" r="28"/><path d="M97 32c9-6 14 6 23 0s14 6 23 0M99 44c9-6 14 6 23 0s14 6 23 0M99 56c9-6 14 6 23 0s14 6 23 0M97 68c9-6 14 6 23 0s14 6 23 0"/><path id="${id}" d="M50 50m-32.500 0a32.500 32.500 0 1 1 65 0a32.500 32.500 0 1 1 -65 0" style="stroke:none"/><text><textPath href="#${id}" textLength="196">${oben}</textPath></text><text x="50" y="55" text-anchor="middle">${mitte}</text>`); };
const bildMarke = (n) => asset(`assets/ui/${n}.webp`);
export class UI {
  constructor(g) { this.cues = [null, null];
    this.g = g; this.hud = $('#hud'); this.sub = $('#sub'); this.hintE = $('#hint'); this.pr = $('#pr'); this.dot = $('#dot'); this.card = $('#card'); this.blk = $('#blk'); this.ring = $('#ring'); this.luft = $('#luft'); this.rufe = $('#rufe'); this.beul = $('#beulen'); this.ortE = $('#ort'); this.aufE = $('#auf'); this.tasch = $('#tasche'); this.skipE = $('#skip'); this.hq = 0; this.zq = 0; this.bq = 0; this.gezeigt = new Set();
    this.touchUi(); this.relabel(); const dn = (e) => { e.preventDefault(); g.skipHeld = true; }, up = () => { g.skipHeld = false; }; this.skipE.addEventListener('pointerdown', dn); for (const n of ['pointerup', 'pointerleave', 'pointercancel']) this.skipE.addEventListener(n, up);
  }
  titel() { const q = (h) => asset(`assets/ui/titel_${lang}${h}.webp`); return [q('_h'), q('')]; }
  relabel() { const [h, b] = this.titel(); $('#load source').srcset = h; $('#load img').src = b; if ($('#load').classList.contains('on')) $('#lt').textContent = t('ladetext'); for (const [e, k] of this.tb) e.textContent = k === 'II' ? 'II' : t(k); this._tk = null; }
  show(id, on) { if (id === 'pan' && !on) { $('#bild').classList.remove('v'); $('#bild').replaceChildren(); $('#pan').classList.remove('ende', 'mitbild'); } $('#' + id).classList.toggle('on', on); }
  progress(p, s) { $('#bar').style.setProperty('--p', p.toFixed(3)); if (s) $('#lt').textContent = s; }
  // ---------- Hauptmenü: Ansichtskarte. Flugticket = Spiel starten, Briefmarken = der Rest
  menu(on) {
    const g = this.g, M = $('#menu'); this.show('menu', on); if (!on) return; M.textContent = ''; const K = (f) => ({ click: () => { g.click(); f(); } }), [h, b] = this.titel(), R = g.save.run;
    const L = el('picture', { class: 'titel' }, el('source', { media: '(orientation:portrait)', srcset: h }), el('img', { src: b, alt: t('gruss') + ' Tung Tung Tung ' + t('insellogo'), width: 1240, height: 419 })); L.addEventListener('click', () => g.geheim?.('logo'));
    const Z = (k, w) => el('span', {}, el('small', { text: t(k) }), document.createTextNode(w)), neu = () => this.schwer();
    const haupt = el('button', { class: 'haupt', on: K(R ? () => g.weiter() : neu) }, el('span', { class: 'linie' }, el('i'), document.createTextNode('Ronny Air'), el('small', { text: t('fl_spruch') })), el('span', { class: 'gross' + (t(R ? 'weiter' : 'neu').length > 11 ? ' lang' : ''), text: t(R ? 'weiter' : 'neu') }), el('span', { class: 'weg' }, ...(R ? [Z('schwer2', t('d_' + R.diff)), Z('fl_zeit', zeit(R.time || 0))] : [Z('fl_von', t('fl_haus')), Z('fl_nach', 'Tung Tung Tung ' + t('fl_insel')), Z('fl_rueck', t('fl_nie'))])));
    const abriss = R ? el('button', { class: 'abriss k', on: K(neu) }, el('span', { class: 'neu2', text: t('neu') })) : el('button', { class: 'abriss', tabindex: -1, 'aria-hidden': 'true', on: K(neu) }, el('span', { class: 'strich' }));
    const marke = (n, s, f, i) => el('button', { class: 'marke', on: K(f) }, el('span', { class: 'papier' }, el('span', { class: 'zack' }, el('img', { src: bildMarke(n), alt: '', width: 320, height: 210 }), el('em', { text: i + ' TUNG' }), el('span', { class: 'mn', 'aria-hidden': 'true', text: s }))), el('span', { class: 'mn vorn', text: s }));
    const eck = el('div', { class: 'eck' }, el('div', { role: 'group', 'aria-label': t('sprache') }, ...LANGS.map(([k, n]) => el('button', { text: n, lang: k, 'aria-pressed': String(k === lang), on: K(() => { if (k !== lang) g.language(k); }) }))));
    eck.append(...this.vollbild());
    M.append(el('div', { class: 'rahmen' }), L, el('div', { class: 'flug' }, el('div', {}, haupt, abriss)), el('div', { class: 'marken' }, marke('m_steuer', t('steuer'), () => this.steuerung(), 1), marke('m_einst', t('einst'), () => this.settings(), 2), marke('m_enden', t('enden'), () => this.archiv(), 3), marke('m_multi', 'Multiplayer', () => this.raum(), 4)), eck, el('div', { class: 'fusz' }, el('span', { text: t(g.input.touch ? 'footT' : 'foot') }), el('button', { text: t('credits'), on: K(() => this.archiv('credits')) })));
    if (!g.input.touch) haupt.focus({ preventScroll: true, focusVisible: false });
  }
  // Knopf für Vollbild, im Hauptmenü und in der Pause rechts oben. Fehlt da, wo der Browser es nicht kann (iPhone)
  vollbild() { if (!document.fullscreenEnabled) return []; const f = el('button', { class: 'fs', on: { click: () => { this.g.click(); this.g.full(); } } }); this.vollText(f); return [f]; }
  vollText(f) { const an = !!document.fullscreenElement, s = t(an ? 'vollaus' : 'voll'); f.replaceChildren(svg('', '0 0 20 20', `<path d="${an ? 'M7 2v5H2M18 7h-5V2M13 18v-5h5M2 13h5v5' : 'M2 7V2h5M13 2h5v5M18 13v5h-5M7 18H2v-5'}"/>`), el('span', { text: s })); f.setAttribute('aria-label', s); }
  onFull() { document.querySelectorAll('.eck .fs').forEach((f) => this.vollText(f)); }
  // Luftpostbrief: Überschrift, eventuell Reiter, rundes Kreuz zum Schließen
  panel(title, ...c) { const p = $('#pan .pan'); p.className = 'pan'; delete p.dataset.raum; p.textContent = ''; $('#pan .eck')?.remove(); p.append(el('div', { class: 'kopf' }, el('h2', { text: title })), ...c); this.show('pan', true); p.scrollTop = 0; return p; }
  // ---------- Multiplayer: Raum aufmachen oder mit Link oder Code rein, dann warten alle, bis der Gastgeber startet
  raum(code) {
    const g = this.g, mp = g.mp; this.back = null; this.rN = null; if (g.state !== 'menu') return; if (!mp.web) { this.zu(this.panel('Multiplayer', el('p', { text: t('mp_nurweb') }), el('p', { class: 'lnk' }, el('a', { href: WEB, target: '_blank', rel: 'noopener', text: WEB.replace('https://', '') })))); return; }
    if (mp.n.an) { this.warteraum(); return; } const name = el('input', { class: 'ein', type: 'text', maxlength: '14', value: g.save.name || '', placeholder: t('mp_name'), 'aria-label': t('mp_name'), autocomplete: 'nickname', spellcheck: 'false', enterkeyhint: 'done' }), cod = el('input', { class: 'ein cod', type: 'text', maxlength: '5', value: code || '', placeholder: '_____', 'aria-label': t('mp_code'), autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', enterkeyhint: 'go' }), info = el('p', { class: 'inf', role: 'status' }); let zu = false; cod.addEventListener('input', () => { cod.value = sauber(cod.value); });
    const tu = async (neu) => { if (zu) return; if (!nameOk(name.value)) { info.textContent = t('mp_ohnename'); name.focus(); return; } if (!neu && sauber(cod.value).length < LANG) { info.textContent = t('mp_codek'); cod.focus(); return; } zu = true; g.audio.start?.(); info.textContent = t('mp_verb'); const r = neu ? await mp.auf(name.value) : await mp.rein0(sauber(cod.value), name.value, false); zu = false; if (r === 'ok') { if (g.state === 'menu' && this.raumAn()) this.warteraum(); return; } info.textContent = ['leer', 'voll', 'alt', 'netz'].includes(r) ? t('mp_f_' + r, MAX) : ''; };
    for (const q of [name, cod]) q.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); if (q === cod || code) tu(false); else tu(true); } }); const F = el('label', { class: 'feld' }, el('span', { text: t('mp_name') }), name), C = el('label', { class: 'feld' }, el('span', { text: t('mp_code') }), cod); let p;
    if (code) p = this.panel(t('mp_einl'), el('p', { text: t('mp_einl_t') }), el('div', { class: 'felder' }, F, C), info, this.btns([t('mp_mit'), () => tu(false), 1], [t('mp_ohne'), () => { history.replaceState(null, '', location.pathname + location.search); this.close(); }]));
    else p = this.zu(this.panel('Multiplayer', el('p', { text: t('mp_text', MAX) }), el('div', { class: 'felder' }, F), this.btns([t('mp_auf'), () => tu(true), 1]), el('h3', { text: t('mp_odercode') }), el('div', { class: 'felder' }, C, el('button', { class: 'b', text: t('mp_mit'), on: { click: () => { g.click(); tu(false); } } })), info)); p.dataset.raum = '1'; if (!g.input.touch) name.focus({ preventScroll: true });
  }
  raumAn() { return $('#pan').classList.contains('on') && !!$('#pan .pan').dataset.raum; }
  warteraum() {
    const g = this.g, mp = g.mp, N = mp.n; if (!N.an) { this.raum(); return; } const teil = !!navigator.share && g.input.touch, txt = t(teil ? 'mp_schick' : 'mp_kop'), kop = el('button', { class: 'b p', text: txt, on: { click: async () => { g.click(); const L = mp.link; try { if (teil) { await navigator.share({ title: document.title, text: t('mp_komm'), url: L }); return; } await navigator.clipboard.writeText(L); kop.textContent = t('mp_kopiert'); } catch (e) { if (e.name === 'AbortError') return; const q = $('#pan .lnk'); if (q) { q.hidden = false; getSelection().selectAllChildren(q); } } setTimeout(() => { kop.textContent = txt; }, 2500); } } });
    this.lis = el('ul', { class: 'leute' }); this.st0 = el('div', {}); const p = this.zu(this.panel(t('mp_raum', N.code), el('div', { class: 'zwei' }, el('div', {}, el('p', { text: t('mp_link_t') }), el('p', { class: 'lnk', hidden: true, text: mp.link }), el('div', { class: 'btns eng' }, kop), el('h3', { text: t('mp_wer') }), this.lis), this.st0))); p.dataset.raum = '2'; p.classList.add('w'); this.mpM ||= 'normal'; this.rN = null; this.raumListe(); if (!g.input.touch) kop.focus({ preventScroll: true });
  }
  // Liste und Startknöpfe auffrischen, wenn jemand kommt oder geht
  raumListe() {
    const g = this.g, mp = g.mp, N = mp.n, p = $('#pan .pan'); if (!this.lis || !this.raumAn() || p.dataset.raum !== '2') return; if (!N.an) { this.raum(); return; } const A = N.alle; this.lis.replaceChildren(...A.map((q, i) => el('li', { style: `--f:${FARBEN[i % 6]}` }, el('b', { text: q.name }), el('span', { text: [q.id === N.hostId ? t('mp_host') : '', q.ich ? t('mp_du') : ''].filter(Boolean).join(', ') })))); const l = mp.laeuft, s = g.save.mrun, k = [N.isHost, A.length, !!s, l].join(); if (k === this.rN) return; this.rN = k; const D = this.st0, raus = [t('mp_raus'), () => { mp.raus(); this.raum(); }]; D.textContent = '';
    if (l) { D.append(el('p', { text: t('mp_laeuft') }), this.btns([t('mp_ein'), () => mp.einsteigen(), 1], raus)); return; } if (!N.isHost) { D.append(el('p', { class: 'inf', text: t('mp_gleich', mp.name(N.hostId)) }), this.btns(raus)); return; }
    const m = el('p', { class: 'sm', text: t('mp_m_' + this.mpM) }); D.append(el('h3', { text: t('schwer') }), this.seg(this.mpM, ['explore', 'normal', 'hard'].map((q) => [q, t('d_' + q)]), (v) => { this.mpM = v; m.textContent = t('mp_m_' + v); }), m, this.btns([t(A.length > 1 ? 'mp_start' : 'mp_starta'), () => mp.start(this.mpM), 1], ...(s ? [[t('mp_weiter', zeit(s.time || 0)), () => mp.start(0, true)]] : []), raus)); if (A.length < 2) D.append(el('p', { class: 'sm', text: t('mp_spaeter') }));
  }
  raumZu() { delete $('#pan .pan').dataset.raum; this.back = null; this.show('pan', false); }
  zu(p, f = () => this.close()) { p.firstChild.append(el('button', { class: 'zu', 'aria-label': t('zurueck'), on: { click: () => { this.g.click(); f(); } } }, kreuzchen())); return p; }
  reiter(p, L, an, f) { p.firstChild.append(el('div', { class: 'reiter', role: 'tablist' }, ...L.map(([k, s]) => el('button', { role: 'tab', text: s, 'aria-selected': String(k === an), on: { click: () => { this.g.click(); f(k); } } })))); }
  close() { this.show('pan', false); const b = this.back; this.back = null; b?.(); }
  btns(...l) { return el('div', { class: 'btns' }, ...l.map(([s, f, p]) => el('button', { class: 'b' + (p ? ' p' : ''), text: s, on: { click: () => { this.g.click(); f(); } } }))); }
  // Drei Ansichtskarten, darunter die Bewertung früherer Gäste
  schwer() { const g = this.g, mk = (id, n) => el('button', { class: 'mutk', on: { click: () => { g.click(); this.show('pan', false); g.neu(id); } } }, el('img', { src: bildMarke('k_' + id), alt: '', width: 600, height: 340 }), el('b', { text: t('d_' + id) }), sterne(n), el('span', { text: t('d_' + id + '_t') })); this.zu(this.panel(t('schwer'), el('div', { class: 'mut' }, mk('explore', 5), mk('normal', 3), mk('hard', 1)))).classList.add('w'); }
  steuerung() { const mpZ = el('p', { class: 'sm', text: t(this.g.input.touch ? 'mp_tasteT' : 'mp_taste') });
    const g = this.g; let p; if (g.input.touch) {
      const L = [[17, 66, t('kt_lauf'), t('kt_laufr'), 18], [58, 40, t('kt_schau'), t('k_schau'), 18], [91.5, 57, t('b_e'), t('k_e'), 14, 1], [77, 62, t('b_wurf'), t('k_wurf'), 12], [92, 85, t('b_duck'), t('k_duck'), 11], [81, 88, t('b_licht'), t('k_lampe'), 10], [92, 31, t('b_hinten'), t('k_hinten'), 11], [86, 11, t('b_karte'), t('k_karte'), 9]];
      p = this.panel(t('steuer'), el('div', { class: 'handy' }, el('div', { class: 'tel' }, ...L.map(([x, y, , , w, G], i) => el('i', { class: G ? 'g' : '', style: `left:${x}%;top:${y}%;--w:${w}%`, text: String(i + 1) }))), el('ol', {}, ...L.map(([, , a, b], i) => el('li', {}, el('i', { text: String(i + 1) }), el('span', {}, el('b', { text: a }), document.createTextNode(' ' + b)))))), el('p', { class: 'sm', text: t('ktlr') }), mpZ);
    } else p = this.panel(t('steuer'), el('div', { class: 'sich' }, ...KEYS().map(([a, b]) => el('div', {}, el('span', {}, ...(a === 'W A S D' ? a.split(' ') : [a]).map((x) => el('kbd', { text: x }))), el('span', { text: b })))), el('p', { class: 'sm', text: t('ktlr') }), mpZ);
    this.zu(p).classList.add('w');
  }
  seg(cur, opts, f) { const d = el('div', { class: 'wahl', role: 'group' }); for (const [v, s] of opts) d.append(el('button', { text: s, 'aria-pressed': String(v === cur), on: { click: (e) => { for (const b of d.children) b.setAttribute('aria-pressed', 'false'); e.currentTarget.setAttribute('aria-pressed', 'true'); this.g.click(); f(v); } } })); return d; }
  settings(tab) {
    const g = this.g, s = g.set; this.tab = tab = tab || this.tab || 'ton'; const R = (k, c) => el('div', { class: 'zeile' }, el('span', { text: t(k) }), c), pz = (v) => Math.round(v * 100) + ' %', sp = el('p', { class: 'sm', text: '' });
    const sl = (k, lab, a, b, st, fm = pz) => { const o = el('output', { text: fm(s[k]) }), i = el('input', { type: 'range', min: a, max: b, step: st, value: s[k], 'aria-label': t(lab), on: { input: (e) => { s[k] = +e.target.value; i.style.setProperty('--p', (s[k] - a) / (b - a)); o.textContent = fm(s[k]); g.applySettings(); g.store(); } } }); i.style.setProperty('--p', (s[k] - a) / (b - a)); return R(lab, el('div', { class: 'regler' }, i, o)); };
    const I = { bild: () => [R('qual', this.seg(s.q, ['low', 'mid', 'high', 'ultra'].map((q) => [q, t('q_' + q)]), (v) => { s.q = v; s.qFix = 1; g.setQuality(v); g.store(); sp.textContent = t('qneu'); })), sl('hell', 'hell', .6, 1.8, .05), sl('fov', 'fov', 50, 85, 1, (v) => Math.round(v) + '°'), R('blitz', this.seg(s.flash, [[1, t('volle')], [.3, t('wenig')]], (v) => { s.flash = v; g.store(); })), sp],
      ton: () => [sl('vol', 'laut', 0, 1, .02), sl('music', 'musik', 0, 1, .02), R('subs', this.seg(s.subs, [[true, t('an')], [false, t('aus')]], (v) => { s.subs = v; g.store(); }))],
      blick: () => [sl('sens', 'sens', .2, 3, .05), sl('bob', 'bob', 0, 1.5, .05), R('inv', this.seg(s.inv, [[false, t('nein')], [true, t('ja')]], (v) => { s.inv = v; g.applySettings(); g.store(); }))] };
    const p = this.panel(t('einst'), ...I[tab]()); this.reiter(p, [['ton', t('r_ton')], ['bild', t('r_bild')], ['blick', t('r_blick')]], tab, (k) => this.settings(k)); this.zu(p);
  }
  endListe() { const E = this.g.save.ends; return el('ul', { class: 'enden' }, ...ENDS.map((k, i) => { const ok = E.includes(k), z = el('div', { class: 'zack' }, ok ? el('img', { src: bildMarke('e_' + k), alt: '', width: 420, height: 280 }) : el('div', { class: 'leer', text: String(i + 1) })); return el('li', { class: ok ? 'ok' : '' }, el('div', { class: 'm' }, z, ...(ok ? [stempel('TUNG TUNG TUNG ' + t('insellogo') + ' •', '4:00')] : [])), el('b', { text: ok ? t('e_' + k) : t('offen') }), el('span', { class: 'w', text: t('e_' + k + '_w') })); })); }
  archiv(tab = 'enden') {
    const g = this.g, C = g.credits || []; const p = tab === 'enden' ? this.panel(t('enden'), this.endListe(), ...(g.save.best ? [el('p', { class: 'stat', text: t('best', zeit(g.save.best)) })] : [])) : this.panel(t('credits'), el('p', { text: t('cr1') }), el('p', { text: t('cr2') }), el('p', { text: t('cr3') }), el('ul', { class: 'cred' }, ...C.map(([n, by, u]) => el('li', {}, el('a', { href: u, target: '_blank', rel: 'noopener noreferrer', text: n }), document.createTextNode(', ' + by)))));
    this.reiter(p, [['enden', t('enden')], ['credits', t('credits')]], tab, (k) => this.archiv(k)); p.querySelector('h2').remove(); this.zu(p).classList.add('w');
  }
  // Zettel mit dem, was zu tun ist
  zettel(L) { return el('div', { class: 'zettel' }, el('h3', { text: t('zutun') }), el('ul', {}, ...L.map(([s, ok]) => el('li', { class: ok ? 'ok' : '', text: s })))); }
  pause(on) {
    const g = this.g; if (!on) { this.show('pan', false); return; } const again = (f) => () => { this.back = () => this.pause(true); f(); };
    const B = [[t('resume'), () => g.resume(), 1], [t('steuer'), again(() => this.steuerung())], [t('einst'), again(() => this.settings())], [t(g.mp.an ? 'mp_rundeaus' : 'zummenue'), () => g.toMenu()]];
    this.panel(t('pause'), el('div', { class: 'paus' }, this.zettel((g.aufgaben?.()[0] || []).map((s) => [s, 0])), el('div', { class: 'm2' }, ...B.map(([s, f, p]) => el('button', { class: 'b' + (p ? ' p' : ''), text: s, on: { click: () => { g.click(); f(); } } })))), el('p', { class: 'sm', text: t(g.mp.an ? 'mp_lauft' : 'gespeichert') }));
    const v = this.vollbild(); if (v.length) $('#pan').append(el('div', { class: 'eck' }, ...v));
  }
  // ---------- Anzeige im Spiel
  prompt(a, k = 0) { const P = this.pr; this.dot.classList.toggle('a', !!a && !a.no); const s = a ? a.label : ''; if (this._pl !== s) { this._pl = s; P.style.display = s ? 'block' : 'none'; if (s) { P.lastChild.textContent = s; P.classList.toggle('no', !!a.no); } } const h = k > 0; if (h !== this._rh) { this._rh = h; this.ring.style.display = h ? 'block' : 'none'; } if (h) this.ring.lastElementChild.setAttribute('stroke-dasharray', `${(k * 100).toFixed(1)} 100`); }
  hint(s, d = 5) { if (!s) { this.hintE.classList.remove('v'); this.hq = 0; return; } this.hintE.replaceChildren(...s.split(/(\[[^\]]+\])/).filter(Boolean).map((q) => (q[0] === '[' ? el('kbd', { text: q.slice(1, -1) }) : document.createTextNode(q)))); this.hintE.classList.add('v'); this.hq = d; }
  // Hinweis nur beim ersten Mal; Texte mit T gelten am Handy
  tipp(id, d = 6) { if (this.gezeigt.has(id)) return false; this.gezeigt.add(id); this.hint(t(this.g.input.touch && X[id + 'T'] ? id + 'T' : id), d); return true; }
  toast(s, d = 5) { const T = $('#toast'); T.textContent = s; T.classList.add('v'); clearTimeout(this._to); this._to = setTimeout(() => T.classList.remove('v'), d * 1000); }
  // Name eines Orts beim ersten Betreten
  ort(s, d = 3.5) { this.ortE.textContent = s; this.ortE.classList.toggle('v', !!s); this.zq = d; }
  // Aufgabe oben rechts, immer zu sehen: Erledigtes wird durchgestrichen, Neues kommt kurz kräftiger herein. eil = Gefahr, verdrängt alles andere
  aufgabe(L, eil = '') {
    const A = this.aufE, k = L.join('|') + '#' + eil; if (k === this._ak) return; this._ak = k; const alt = new Map(); for (const e of [...A.children]) { if (e.dataset.e) e.remove(); else if (!e.classList.contains('weg')) alt.set(e.textContent, e); }
    let warte = 0; for (const [s, e] of alt) if (!L.includes(s)) { if (e.hidden || eil) e.remove(); else { e.className = 'weg'; warte = 1; setTimeout(() => e.remove(), 1300); } }
    for (const s of L) { let e = alt.get(s); if (!e) { e = el('p', { class: 'neu' }, el('span', { text: s })); if (warte) { e.style.animationDelay = '1.1s'; e.style.animationFillMode = 'backwards'; } } e.hidden = !!eil; A.append(e); } if (eil) A.prepend(el('p', { class: 'eil neu', 'data-e': '1' }, el('span', { text: eil })));
  }
  ruf(n, an, alarm) { const r = this.rufe; r.classList.toggle('v', !!an); r.classList.toggle('alarm', !!alarm); if (this._rn !== n) { this._rn = n; [...r.children].forEach((e, i) => e.classList.toggle('an', i < n)); } }
  pflaster(max, n) { return Array.from({ length: max }, (_, i) => PFLASTER.replace('<svg', i < n ? '<svg class="an"' : '<svg')).join(''); }
  beulen(n, max, s = 5) { if (this._bm !== max) { this._bm = max; this.beul.innerHTML = PFLASTER.repeat(max < 9 ? max : 0); } [...this.beul.children].forEach((e, i) => e.classList.toggle('an', i < n)); this.beul.classList.add('v'); this.bq = n > 0 && s ? 1e9 : s; if (!n) this.bq = s; }
  tasche(L, an, teile) { const k = JSON.stringify([L, an, teile]); if (k === this._tk) return; this._tk = k; const T = this.tasch; T.textContent = ''; if (L.length < 2 && !teile.length) return; L.forEach(([n, c], i) => { const b = el('button', { class: (n === an ? 'an' : '') + (n === 'leer' ? ' frei' : ''), 'aria-label': n === 'leer' ? t('frei') : t('i_' + n) }, ...(n === 'leer' ? [] : [ic(n)]), ...(c != null ? [el('b', { text: String(c) })] : [])); const f = (e) => { e.preventDefault(); e.stopPropagation(); this.g.dinge.waehle(n); }; b.addEventListener('pointerdown', f); T.append(b); }); if (teile.length) { T.append(el('div', { class: 'trenn' })); for (const n of teile) T.append(el('button', { class: 'teil', tabindex: -1 }, ic(n))); } }
  ausdauer(v, leer) { const s = v < .985; if (s !== this._as) { this._as = s; this.luft.classList.toggle('v', s); } if (s) this.luft.firstChild.style.transform = `scaleX(${v.toFixed(3)})`; if (leer !== this._al) { this._al = leer; this.luft.classList.toggle('w', !!leer); } }
  kreuz(an, s = 14) { const k = $('#kreuz'); if (an !== this._ka) { this._ka = an; k.style.display = an ? 'block' : 'none'; this.dot.classList.toggle('aim', an); } if (an) k.style.setProperty('--s', s.toFixed(1) + 'px'); }
  // Untertitel Wort für Wort: klein, ohne Satzzeichen, jedes Wort erscheint, wenn es gesprochen wird
  // v = Zeile aus voices.json: x Wörter, w Beginn jedes Worts in der Aufnahme, p erste Wörter der Satzteile, d Ende. h = laufender Klang, seine Uhr zählt
  // Zwei Spuren: reden Ronny und Sahur gleichzeitig, steht Sahur eine Zeile darüber
  say(v, h, rate = 1, spur = 0) { this.hush(spur); if (v && this.g.set.subs) { const o = el('div', { class: spur ? 'er' : null }); spur ? this.sub.prepend(o) : this.sub.append(o); this.cues[spur] = { v, h, rate, o, t: 0, i: 0, a: 0, E: [] }; } }
  hush(spur) { for (const k of spur === undefined ? [0, 1] : [spur]) { this.cues[k]?.o.remove(); this.cues[k] = null; } }
  part(C) { const { x, p } = C.v, n = p.find((k) => k > C.i) ?? x.length; C.a = C.i; C.E = x.slice(C.i, n).map((w, k) => el('span', { text: (k ? ' ' : '') + w })); C.o.replaceChildren(...C.E); }
  cueUpdate(dt) { for (const k of [0, 1]) { const C = this.cues[k]; if (!C) continue; const v = C.v; C.t += dt; const s = C.h?.pos ? C.h.pos() : C.t * C.rate; if (C.h?.cut) { this.hush(k); continue; } while (C.i < v.x.length && s >= v.w[C.i] - .025) { if (v.p.includes(C.i)) this.part(C); C.E[C.i - C.a].classList.add('v'); C.i++; } if (s > v.d + .6) this.hush(k); } }
  title(big, small, cls = '') { this.card.textContent = ''; this.card.className = cls; this.card.style.display = big ? 'flex' : 'none'; if (big) { this.card.append(el('div', { text: big })); if (small) this.card.append(el('small', { text: small })); } }
  black(v) { if (v !== this._bv) { this._bv = v; this.blk.style.opacity = v; } }
  rotRand(v) { v = Math.round(v * 40) / 40; if (v !== this._rv) { this._rv = v; $('#rot').style.opacity = v; } }
  balken(an) { $('#balken').classList.toggle('v', an); }
  skip(an, k = 0) { if (an !== this._sk) { this._sk = an; this.skipE.classList.toggle('v', an); if (an) this.skipE.firstChild.textContent = t('halten') + (this.g.input.touch ? '' : ' (' + t('leer') + ')'); } if (an) this.skipE.lastChild.style.width = (k * 100).toFixed(0) + '%'; }
  // ---------- K. o. und Ende
  tot(titel, text, B) { this.panel(titel, el('p', { text }), this.btns(...B)); }
  ende(id, S) { const g = this.g, i = ENDS.indexOf(id), B = $('#bild'), C = $('#pan').classList; C.add('ende'); if (g.endBild) { B.replaceChildren(g.endBild); B.classList.add('v'); C.add('mitbild'); g.endBild = null; } const P = this.panel(t('e_' + id), el('p', { text: t('t_' + id) }), this.endListe(), el('p', { class: 'stat', text: t('stat', zeit(S.zeit), S.ko, S.mini, t('d_' + g.diffId)) }), this.btns(g.mp.an ? [t('mp_zurueck'), () => { this.show('pan', false); g.zumRaum(); }, 1] : [t('nochmal'), () => { this.show('pan', false); g.neu(g.diffId); }, 1], [t('hmenue'), () => { this.show('pan', false); g.toMenu(); }])); P.querySelector('.kopf').append(el('p', { class: 'endn', text: t('ende', i + 1) })); }
  // ---------- Karte
  karte(on, d) { const K = $('#karte'); this.show('karte', on); if (!on) { K.textContent = ''; return; } const g = this.g; K.textContent = ''; const B = el('div', { class: 'blatt' }, d.canvas, ...d.orte.map((o) => el('button', { class: 'ort', 'aria-label': o.name, style: `left:${(o.u * 100).toFixed(2)}%;top:${(o.v * 100).toFixed(2)}%`, on: { click: (e) => { e.stopPropagation(); g.karteZiel(o.id); } } }))); const L = this.zettel(d.liste.map(([, s, ok]) => [s, ok])); L.append(el('p', { text: d.ziel }), this.btns([t('zumachen'), () => g.karteZu(), 1])); K.append(B, L); }
  update(dt) { if (this.hq > 0) { this.hq -= dt; if (this.hq <= 0) this.hintE.classList.remove('v'); } if (this.zq > 0) { this.zq -= dt; if (this.zq <= 0) this.ortE.classList.remove('v'); } if (this.bq > 0) { this.bq -= dt; if (this.bq <= 0) this.beul.classList.remove('v'); } this.cueUpdate(dt); }
  // ---------- Touch
  touchUi() {
    const T = this.T = $('#touch'), I = () => this.g.input; this.tb = [];
    for (const [k, c, code] of [['b_e', 'be', 'KeyE'], ['b_licht', 'bf', 'KeyF'], ['b_duck', 'bc', 'KeyC'], ['b_wurf', 'bg', 'M0'], ['b_ab', 'bq', 'KeyQ'], ['b_karte', 'bt', 'Tab'], ['II', 'bp', 'Escape'], ['b_hinten', 'bv', 'KeyV'], ['b_pfiff', 'bw', 'KeyT']]) {
      const e = el('button', { class: c, tabindex: -1 }), dn = (v) => { v.preventDefault(); v.stopPropagation(); I().k[code] = true; I().hit[code] = true; if (c === 'be' || c === 'bg') this.zieh = { id: v.changedTouches[0].identifier, x: v.changedTouches[0].clientX, y: v.changedTouches[0].clientY }; }, up = (v) => { v.preventDefault(); I().k[code] = false; this.zieh = null; };
      // Finger auf dem großen Knopf darf gleichzeitig umschauen
      const mv = (v) => { const z = this.zieh; if (!z) return; for (const q of v.changedTouches) if (q.identifier === z.id) { I().dx += (q.clientX - z.x) * 2.2 * I().aimK; I().dy += (q.clientY - z.y) * 1.9 * I().aimK; z.x = q.clientX; z.y = q.clientY; } v.preventDefault(); };
      e.addEventListener('touchstart', dn, { passive: false }); e.addEventListener('touchmove', mv, { passive: false }); e.addEventListener('touchend', up); e.addEventListener('touchcancel', up); this.tb.push([e, k]); T.append(e); this['B_' + c] = e;
    }
  }
  touchState(S) { this.tsS = S; const s = S ? 'on ' + S + (this.g.mp?.an ? ' mp' : '') : ''; if (s !== this._ts) this.T.className = this._ts = s; }
  touchText(c, k) { const e = this['B_' + c], s = t(k); if (e.textContent !== s) e.textContent = s; }
}
export const zeit = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
