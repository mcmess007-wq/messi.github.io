// Die Level in der Reihenfolge, in der man sie spielt. Eine Zeile je Level: Alles, was zählt oder benennt, liest hier nach
// (Levelauswahl, "Level 4 von 7", Weiterspielen, Schilder, Beschreibung der Website). Neues Level: Zeile an der richtigen Stelle einfügen.
// id und st = Nummer und Stufe im Code, foto = Polaroid (assets/wand/foto<n>.webp), name = fester Name statt "Level <n>", de und en = für die Beschreibung
export const REIHE = [
  { id: 0, st: 0, foto: 1, de: 'gelbe Gänge', en: 'yellow halls' },
  { id: 1, st: 0, foto: 2, de: 'Garage', en: 'a dark garage' },
  { id: 188, st: 0, foto: 3, de: 'Innenhof', en: 'a courtyard full of windows' },
  { id: 2, st: 0, foto: 4, de: 'Schwimmbad', en: 'flooded pools' },
  { id: 3, st: 0, foto: 5, de: 'Rohrtunnel', en: 'steam tunnels' },
  { id: 999, st: 0, foto: 6, name: 'Level !', de: 'Level !', en: 'Level !' },
  { id: 999, st: 2, foto: 7, de: 'der letzte Raum', en: 'one last room' },
];
// Wievieltes Level ist das? 0 = zuhause, noch kein Level
export function levelNr(id, st = 0) { let n = 0; REIHE.forEach((q, i) => { if (q.id === id && q.st <= st) n = i + 1; }); return n; }
export const levelKurz = (id, st = 0) => { const n = levelNr(id, st); return n ? REIHE[n - 1].name || `Level ${n}` : ''; };
