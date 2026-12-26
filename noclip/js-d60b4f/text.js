// Sprache des Spiels. Kurze Texte: txt('Deutscher Satz', Werte…), Englisch steht in en.js.
// Tabellen (Zettel, Hinweise, Steuerung …) kommen aus text_de.js und text_en.js und wechseln mit setLang().
import * as DE from './text_de.js';
import * as EN from './text_en.js';
import { WORDS } from './en.js';
export const LANGS = [['en', 'English'], ['de', 'Deutsch']];
export let lang = 'en', NOTES, HINTS, CREDITS, ENDS, HOW, KEYS, KEYS_T, TODE, VERSUCH, STICKER;
export const missing = new Set();
export function setLang(l) { lang = l === 'de' ? 'de' : 'en'; ({ NOTES, HINTS, CREDITS, ENDS, HOW, KEYS, KEYS_T, TODE, VERSUCH, STICKER } = lang === 'de' ? DE : EN); if (typeof document !== 'undefined') document.documentElement.lang = lang; }
export function txt(s, ...v) { let r = s; if (lang === 'en') { r = WORDS[s]; if (r === undefined) { r = s; if (!missing.has(s)) { missing.add(s); console.warn('Übersetzung fehlt', s); } } } return v.length ? r.replace(/\{(\d)\}/g, (m, i) => v[i] ?? '') : r; }
// Name einer Ebene, auch für gespeicherte Spielstände
export const levelName = (id) => txt({ home: 'Zuhause', 0: 'Ebene 0', 1: 'Ebene 1, Garage', 2: 'Ebene 2, Poolrooms', 3: 'Ebene 3, Rohrtunnel', 188: 'Ebene 188, Innenhof', 999: 'Ebene !' }[id] || 'Ebene 0');
setLang('en');
