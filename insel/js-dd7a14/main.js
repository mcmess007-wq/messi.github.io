import { Game } from './game.js';
import { t } from './text.js';
const q = new URLSearchParams(location.search), g = new Game(document.getElementById('c'), { manual: q.has('manual'), schnell: q.has('schnell'), nosound: q.has('nosound'), ohneIntro: q.has('ohneintro'), q: q.get('q'), seed: +q.get('seed') || 0, lang: q.get('lang') }); window.G = g;
// Zum Testen: Bilder von Hand weiterschalten
window.frames_ = (n, dt = 1 / 30, sicht = 4) => { for (let i = 0; i < n; i++) { g.blind = i < n - sicht; g.tick(dt); } g.blind = false; };
g.boot().then(() => { window.READY = 1; }).catch((e) => { console.error(e); document.getElementById('lt').textContent = t('ladefehler', e.message); });
