// Spielregeln: Stellschrauben, die Betreiber in der Verwaltung ändern (Betrieb → Spielregeln). Jede wirkt wirklich:
// Das Spiel liest rules.<id> an einer einzigen Stelle (Spalte „wo“). Gespeichert im Browser.
//
// Neue Regel: hier einen Eintrag anlegen und an der Stelle, die sie steuert, rules.<id> lesen. Die Oberfläche entsteht von allein.
//   { id, group, label, help, min, max, step, def, unit, wo, apply?(wert) }     apply: sofort anwenden, sonst gilt es beim nächsten Lesen
import { G } from './G.js';

const KEY = 'emberwild.spielregeln';
export const RULES = [
  { id: 'erfahrung', group: 'Fortschritt', label: 'Erfahrung', help: 'Erfahrung aus Kämpfen. Der Lohn für Aufgaben bleibt, wie er in der Aufgabe steht.', min: 0.5, max: 5, step: 0.1, def: 1, unit: '×', wo: 'game/progression.js' },
  { id: 'beute', group: 'Fortschritt', label: 'Beute', help: 'Wie oft Gegner Gegenstände fallen lassen.', min: 0.5, max: 4, step: 0.1, def: 1, unit: '×', wo: 'loot/lootSystem.js' },
  { id: 'gold', group: 'Fortschritt', label: 'Goldfunde', help: 'Goldmenge aus Kämpfen und Truhen.', min: 0.5, max: 5, step: 0.1, def: 1, unit: '×', wo: 'loot/lootSystem.js' },
  { id: 'goldverlust', group: 'Fortschritt', label: 'Goldverlust beim Tod', help: 'Anteil des Goldes, der beim Tod verloren geht.', min: 0, max: 50, step: 1, def: 10, unit: '%', wo: 'combat/playerState.js' },
  { id: 'tagesabschnitt', group: 'Welt', label: 'Länge eines Tagesabschnitts', help: 'Ein Tag hat vier Abschnitte: Morgen, Mittag, Abend, Nacht.', min: 30, max: 900, step: 5, def: 95, unit: 's', wo: 'npcs/villagerAI.js',
    apply: (v) => { const c = G.clock || G.npcs?.clock; if (c) { c.phaseDuration = v; c.phaseTimer = Math.min(c.phaseTimer, v); } } },
  { id: 'abbau', group: 'Sammeln', label: 'Abbaukraft', help: 'Wie viel ein Schlag mit Axt oder Hacke ausrichtet.', min: 0.5, max: 5, step: 0.1, def: 1, unit: '×', wo: 'worldsys/gathering.js' },
  { id: 'nachwachsen', group: 'Sammeln', label: 'Zeit bis zum Nachwachsen', help: 'Wartezeit, bis abgebaute Vorkommen wieder da sind.', min: 0.1, max: 4, step: 0.1, def: 1, unit: '×', wo: 'worldsys/gathering.js' },
];

const clean = (r, v) => (Number.isFinite(+v) ? Math.min(r.max, Math.max(r.min, +v)) : r.def);
function load() {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { /* ohne Speicher gelten die Vorgaben */ }
  return Object.fromEntries(RULES.map((r) => [r.id, r.id in saved ? clean(r, saved[r.id]) : r.def]));
}

/** Aktuelle Werte; nur lesen, ändern über setRule(). */
export const rules = load();

/** Wert setzen (null = Vorgabe), speichern, sofort anwenden. */
export function setRule(id, value) {
  const r = RULES.find((x) => x.id === id);
  if (!r) return undefined;
  rules[id] = value == null ? r.def : clean(r, value);
  try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(RULES.filter((x) => rules[x.id] !== x.def).map((x) => [x.id, rules[x.id]])))); } catch (e) { /* bleibt bis zum Neuladen */ }
  r.apply?.(rules[id]);
  return rules[id];
}
export const changedRules = () => RULES.filter((r) => rules[r.id] !== r.def);

// Spiel und Verwaltung in zwei Fenstern: Änderungen gelten sofort im laufenden Spiel
if (typeof window !== 'undefined') window.addEventListener('storage', (e) => { if (e.key !== KEY) return; Object.assign(rules, load()); for (const r of RULES) r.apply?.(rules[r.id]); });
