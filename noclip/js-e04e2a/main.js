import { Game } from './game.js';
import { txt } from './text.js';
const q = new URLSearchParams(location.search), c = document.getElementById('c');
const g = new Game(c, { manual: q.has('manual'), warm: q.has('warm'), nosound: q.has('nosound'), q: q.get('q'), seed: +q.get('seed') || 0, lvl: q.has('lvl') ? (isNaN(+q.get('lvl')) ? q.get('lvl') : +q.get('lvl')) : undefined }); window.G = g;
g.boot().catch((e) => { console.error(e); document.getElementById('lt').textContent = txt('Das Band klemmt: {0}. Lade die Seite neu.', e.message); });
