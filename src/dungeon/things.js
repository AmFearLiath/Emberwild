// Alles, was man in einen Dungeon stellen kann, als Daten: Name, Vorgaben und Einstellungen. Der Editor baut daraus Katalog
// und Einstellfeld, das Spiel (run.js) liest die Werte. Eine neue Art: hier eintragen und in run.js aufstellen.
//
// Feld: { k: Schlüssel, n: Name, t: Art, … }   t: text | long | num | range | pick | switch | color | signal | need | items | mix | floor | pair
//       d: Vorgabe   if(ding): nur dann zeigen   h: Hilfetext
// Signale verbinden Dinge: `emit` sendet, `need` wartet. „a, b“ = beide, „a | b“ = eines, „!a“ = solange nicht.
import { MONSTER_TYPES } from '../entities/monsters/types.js';
import { BOSS_DEFS } from '../bosses/index.js';
import { GUARDIANS } from '../bosses/guardians.js';
import { BOSS_BANNERS } from '../data/text/bossBanners.js';
import { NPCS } from '../data/text/dialogue.js';
import { NPC_RIGS } from '../npcs/index.js?v=84';
import { LAMPS } from './pieces.js';

const sig = (n = 'Sendet Signal', h = 'Andere Dinge und Türen können auf diesen Namen warten.') => ({ k: 'emit', n, t: 'signal', d: '', h });
const need = (n = 'Wartet auf Signal', h = 'Leer lassen: sofort bereit. Mehrere mit Komma = alle, mit | = eines davon.') => ({ k: 'need', n, t: 'need', d: '', h });
const level = { k: 'dl', n: 'Stufe', t: 'range', min: -5, max: 10, step: 1, d: 0, f: (v) => (v > 0 ? `+${v}` : String(v)), h: 'Aufschlag auf die Stufe des Dungeons.' };
const once = { k: 'again', n: 'Kommt wieder', t: 'pick', d: 'reset', o: { reset: 'Mit dem Dungeon', visit: 'Bei jedem Besuch', never: 'Nie (einmalig)' } };

/** Gegner: Kennung → Name. */
export const FOES = Object.fromEntries(Object.values(MONSTER_TYPES).filter((m) => !m.ally && !['skeletonLegion', 'skeletonMage', 'ashWarrior', 'skeleton', 'golem'].includes(m.id)).map((m) => [m.id, m.name]));
/** Bosse mit eigenem Ort (Ormrath braucht seinen Schlund) fehlen hier. */
export const BOSSES = { ...Object.fromEntries(Object.entries(BOSS_DEFS).filter(([, b]) => !b.Actor).map(([id, b]) => [id, BOSS_BANNERS[id]?.name || b.name || id])), ...Object.fromEntries(Object.entries(GUARDIANS).map(([id, b]) => ['g:' + id, BOSS_BANNERS[id]?.name || b.name || id])) };
export const FIGURES = Object.fromEntries(Object.keys(NPC_RIGS).filter((id) => !id.startsWith('dgn_')).map((id) => [id, NPCS[id]?.name || id[0].toUpperCase() + id.slice(1)]));
const RARITY = { '': 'Wie üblich', common: 'Gewöhnlich', magic: 'Magisch', rare: 'Selten', legendary: 'Legendär', unique: 'Einzigartig' };

export const EXIT_LOOKS = { treppe_ab: 'Treppe nach unten', treppe_auf: 'Treppe nach oben', portal: 'Portal', tor: 'Torbogen', schacht: 'Schacht', unsichtbar: 'Unsichtbar' };
export const TRAPS = { stacheln: 'Stacheln', feuer: 'Feuerstoß', gift: 'Giftwolke', blitz: 'Blitzschlag', frost: 'Frosthauch' };

/** group: Reiter im Editor */
export const THINGS = {
  start: {
    name: 'Ankunft', icon: 'start', group: 'wege', color: '#7fe0a0', r: 0.9, h: 0.3, single: true, about: 'Hier betritt der Held die Ebene.', fields: [],
  },
  exit: {
    name: 'Ausgang', icon: 'ausgang', group: 'wege', color: '#8fc8ff', r: 1.2, h: 2.4, about: 'Führt auf eine andere Ebene, in einen anderen Dungeon oder hinaus.',
    fields: [
      { k: 'to', n: 'Führt', t: 'floor', d: 'next' },
      { k: 'look', n: 'Aussehen', t: 'pick', o: EXIT_LOOKS, d: 'treppe_ab' },
      { k: 'name', n: 'Beschriftung', t: 'text', d: '', h: 'Leer: wird aus dem Ziel gebildet.' },
      { k: 'use', n: 'Auslösen', t: 'pick', o: { walk: 'Beim Betreten', click: 'Auf Klick' }, d: 'walk' },
      need('Offen nach Signal'),
      { k: 'hint', n: 'Hinweis, solange zu', t: 'text', d: '', if: (t) => t.need },
    ],
  },
  tele: {
    name: 'Teleporter', icon: 'teleporter', group: 'wege', color: '#c7a0ff', r: 1, h: 0.4, about: 'Zwei Teleporter mit demselben Namen gehören zusammen (gleiche Ebene).',
    fields: [{ k: 'pair', n: 'Name des Paars', t: 'pair', d: 'A' }, { k: 'one', n: 'Nur Ziel', t: 'switch', d: false, h: 'Kommt man hier nur an, führt nichts zurück.' }, need('Aktiv nach Signal')],
  },

  spawn: {
    name: 'Gegnergruppe', icon: 'gegner', group: 'leben', color: '#ff8a6a', r: 1.2, h: 1.6, about: 'Gegner, passend zum Setting oder selbst gewählt.',
    fields: [
      { k: 'who', n: 'Gegner', t: 'pick', d: 'thema', o: { thema: 'Gemischt (Setting)', swarm: 'Schwarm (Setting)', ranged: 'Schützen (Setting)', big: 'Schwere (Setting)', eigen: 'Selbst zusammengestellt' } },
      { k: 'mix', n: 'Zusammenstellung', t: 'mix', d: [], if: (t) => t.who === 'eigen' },
      { k: 'n', n: 'Anzahl', t: 'range', min: 1, max: 40, step: 1, d: 6, if: (t) => t.who !== 'eigen' },
      level,
      { k: 'elite', n: 'Anführer', t: 'pick', o: { '': 'Keiner', champion: 'Champion', rare: 'Seltener Elite' }, d: '' },
      { k: 'name', n: 'Name des Anführers', t: 'text', d: '', if: (t) => t.elite },
      { k: 'when', n: 'Erscheinen', t: 'pick', o: { start: 'Stehen von Anfang an da', near: 'Brechen hervor, wenn der Held naht', signal: 'Auf ein Signal' }, d: 'start' },
      { k: 'reach', n: 'Auslöse-Abstand', t: 'range', min: 3, max: 20, step: 1, d: 8, f: (v) => v + ' m', if: (t) => t.when === 'near' },
      { ...need('Signal'), if: (t) => t.when === 'signal' },
      { k: 'waves', n: 'Wellen', t: 'range', min: 1, max: 8, step: 1, d: 1 },
      { k: 'pause', n: 'Pause zwischen Wellen', t: 'range', min: 0, max: 20, step: 1, d: 2, f: (v) => v + ' s', if: (t) => t.waves > 1 },
      once,
      { k: 'back', n: 'Nachschub', t: 'range', min: 0, max: 30, step: 1, d: 0, f: (v) => (v ? `nach ${v} min` : 'aus'), h: 'Besiegte Gruppe kehrt nach dieser Zeit zurück, auch während man noch im Dungeon ist.' },
      sig('Signal, wenn besiegt'),
    ],
  },
  boss: {
    name: 'Boss', icon: 'boss', group: 'leben', color: '#ff5a4a', r: 1.8, h: 3, about: 'Boss oder Wächter mit Lebensbalken, Musik und Beute.',
    fields: [
      { k: 'who', n: 'Boss', t: 'pick', o: BOSSES, d: 'g:ninefoldMaw' },
      level,
      { k: 'reach', n: 'Kampf beginnt bei', t: 'range', min: 4, max: 24, step: 1, d: 10, f: (v) => v + ' m Abstand' },
      { k: 'arena', n: 'Kampfraum', t: 'range', min: 8, max: 24, step: 1, d: 14, f: (v) => v + ' m Umkreis' },
      { k: 'shut', n: 'Türen schließen', t: 'switch', d: true, h: 'Türen und Gitter des Raums bleiben während des Kampfs zu.' },
      need('Erscheint nach Signal'), { ...once, d: 'reset' }, sig('Signal, wenn besiegt'),
    ],
  },
  npc: {
    name: 'Figur', icon: 'figur', group: 'leben', color: '#ffd98a', r: 0.6, h: 1.9, about: 'Spricht mit dem Helden. Aussehen, Name und Text frei wählbar.',
    fields: [
      { k: 'who', n: 'Aussehen', t: 'pick', o: FIGURES, d: 'wanderer' },
      { k: 'name', n: 'Name', t: 'text', d: '' },
      { k: 'title', n: 'Beiname', t: 'text', d: '' },
      { k: 'lines', n: 'Text', t: 'long', d: '', h: 'Eine Leerzeile trennt die Seiten.' },
      { k: 'answer', n: 'Antwort, die etwas auslöst', t: 'text', d: '', h: 'Leer: Das Signal kommt, sobald alles gelesen ist.' },
      { k: 'after', n: 'Text danach', t: 'long', d: '', h: 'Was die Figur sagt, wenn ihr Signal schon gesendet ist.', if: (t) => t.emit },
      need('Erscheint nach Signal'), { k: 'off', n: 'Verschwindet nach Signal', t: 'need', d: '' }, sig(),
    ],
  },

  chest: {
    name: 'Truhe', icon: 'truhe', group: 'schatz', color: '#ffcf6a', r: 0.8, h: 1, about: 'Mit zufälligem oder festem Inhalt, auf Wunsch mit Hinterhalt.',
    fields: [
      { k: 'look', n: 'Art', t: 'pick', o: { normal: 'Verwittert', ornate: 'Verziert (bessere Beute)', cursed: 'Verflucht (Hinterhalt)' }, d: 'normal' },
      { k: 'name', n: 'Beschriftung', t: 'text', d: '' },
      { k: 'fill', n: 'Inhalt', t: 'pick', o: { zufall: 'Zufällig', fest: 'Selbst gewählt', beides: 'Beides' }, d: 'zufall' },
      { k: 'items', n: 'Gegenstände', t: 'items', d: [], if: (t) => t.fill !== 'zufall' },
      { k: 'gold', n: 'Gold', t: 'num', min: 0, max: 100000, d: 0, if: (t) => t.fill !== 'zufall' },
      { k: 'key', n: 'Braucht Schlüssel', t: 'text', d: '', h: 'Name des Schlüssels, den ein Fund gibt.' },
      need('Offen nach Signal'), once, sig('Signal beim Öffnen'),
    ],
  },
  item: {
    name: 'Fund', icon: 'fund', group: 'schatz', color: '#9fe0ff', r: 0.6, h: 0.9, about: 'Schlüssel, Questgegenstand, besonderer Fund oder Gold zum Aufheben.',
    fields: [
      { k: 'give', n: 'Gibt', t: 'pick', o: { key: 'Schlüssel für diesen Dungeon', item: 'Gegenstand', gold: 'Gold', quest: 'Questgegenstand', none: 'Nur das Signal' }, d: 'key' },
      { k: 'name', n: 'Name', t: 'text', d: 'Rostiger Schlüssel' },
      { k: 'text', n: 'Text beim Aufheben', t: 'long', d: '' },
      { k: 'items', n: 'Gegenstände', t: 'items', d: [], if: (t) => t.give === 'item' },
      { k: 'gold', n: 'Gold', t: 'num', min: 1, max: 100000, d: 100, if: (t) => t.give === 'gold' },
      { k: 'quest', n: 'Kennung im Questeditor', t: 'text', d: '', if: (t) => t.give === 'quest', h: 'Dieselbe Kennung wie beim Questziel „Sammeln“.' },
      { k: 'piece', n: 'Aussehen', t: 'piece', d: 'p:Key_Gold' },
      { k: 's', n: 'Größe', t: 'range', min: 0.3, max: 4, step: 0.1, d: 1.6 },
      { k: 'glow', n: 'Schimmert', t: 'switch', d: true },
      need('Erscheint nach Signal'), once, sig('Signal beim Aufheben'),
    ],
  },
  barrel: {
    name: 'Zerbrechliches', icon: 'fass', group: 'schatz', color: '#d8b080', r: 0.7, h: 1, about: 'Fässer, Kisten, Urnen, Knochenhaufen zum Zerschlagen.',
    fields: [
      { k: 'kind', n: 'Was', t: 'pick', o: { barrel: 'Fass', crate: 'Kiste', urn: 'Urne', bonePile: 'Knochenhaufen' }, d: 'barrel' },
      { k: 'n', n: 'Anzahl', t: 'range', min: 1, max: 12, step: 1, d: 3 },
      { k: 'spread', n: 'Verteilt auf', t: 'range', min: 0.5, max: 4, step: 0.25, d: 1.25, f: (v) => v + ' m', if: (t) => t.n > 1 },
    ],
  },
  shrine: {
    name: 'Schrein', icon: 'schrein', group: 'schatz', color: '#b0ffd8', r: 1.1, h: 2.2, about: 'Segen auf Zeit.',
    fields: [{ k: 'kind', n: 'Segen', t: 'pick', d: 'damage', o: { speed: 'Eile', damage: 'Zorn', gold: 'Reichtum', invulnerable: 'Unverwundbarkeit', kindling: 'Entfachen' } }],
  },
  rest: {
    name: 'Ruhefeuer', icon: 'feuer', group: 'schatz', color: '#ffb060', r: 1, h: 1, about: 'Heilt voll und wird zum Ort der Rückkehr nach dem Tod.',
    fields: [need('Brennt nach Signal'), sig('Signal beim Rasten')],
  },

  text: {
    name: 'Inschrift', icon: 'schrift', group: 'raetsel', color: '#e8d8b0', r: 0.8, h: 1.2, about: 'Ein Text zum Lesen: Tagebuch, Grabtafel, Hinweis.',
    fields: [
      { k: 'name', n: 'Überschrift', t: 'text', d: 'Verwitterte Inschrift' },
      { k: 'text', n: 'Text', t: 'long', d: '', h: 'Eine Leerzeile trennt die Seiten.' },
      { k: 'piece', n: 'Aussehen', t: 'piece', d: 'f:sockel' },
      { k: 's', n: 'Größe', t: 'range', min: 0.3, max: 3, step: 0.1, d: 1 },
      sig('Signal nach dem Lesen'),
    ],
  },
  lever: {
    name: 'Hebel', icon: 'hebel', group: 'raetsel', color: '#ffe08a', r: 0.7, h: 1.3, about: 'Hebel, Druckplatte oder Runenstein, der ein Signal sendet.',
    fields: [
      { k: 'look', n: 'Art', t: 'pick', o: { hebel: 'Hebel', platte: 'Druckplatte', rune: 'Runenstein' }, d: 'hebel' },
      { k: 'name', n: 'Beschriftung', t: 'text', d: '' },
      { k: 'mode', n: 'Verhalten', t: 'pick', o: { einmal: 'Bleibt an', wechsel: 'An und aus', zeit: 'Geht wieder aus' }, d: 'einmal' },
      { k: 'time', n: 'Bleibt an für', t: 'range', min: 2, max: 60, step: 1, d: 10, f: (v) => v + ' s', if: (t) => t.mode === 'zeit' },
      need('Bedienbar nach Signal'), { ...sig('Signal'), d: 'hebel' },
    ],
  },
  zone: {
    name: 'Auslöser', icon: 'zone', group: 'raetsel', color: '#a0b8ff', r: 0.6, h: 0.3, about: 'Unsichtbare Fläche: Wer sie betritt, sendet ein Signal oder sieht einen Text.',
    fields: [
      { k: 'reach', n: 'Umkreis', t: 'range', min: 1, max: 12, step: 0.5, d: 2.5, f: (v) => v + ' m' },
      { k: 'name', n: 'Einblendung', t: 'text', d: '', h: 'Zum Beispiel der Name einer Halle.' },
      { k: 'text', n: 'Untertitel', t: 'text', d: '', if: (t) => t.name },
      need('Erst nach Signal'), once, sig('Signal beim Betreten'),
    ],
  },
  trap: {
    name: 'Falle', icon: 'falle', group: 'raetsel', color: '#ff7a5a', r: 0.9, h: 0.3, about: 'Schlägt im Takt oder beim Betreten zu, kündigt sich am Boden an.',
    fields: [
      { k: 'kind', n: 'Art', t: 'pick', o: TRAPS, d: 'stacheln' },
      { k: 'reach', n: 'Umkreis', t: 'range', min: 0.8, max: 5, step: 0.2, d: 1.4, f: (v) => v + ' m' },
      { k: 'power', n: 'Schaden', t: 'range', min: 2, max: 80, step: 1, d: 18, f: (v) => v + ' % des Lebens' },
      { k: 'when', n: 'Auslösen', t: 'pick', o: { takt: 'Im Takt', tritt: 'Beim Betreten' }, d: 'takt' },
      { k: 'every', n: 'Takt', t: 'range', min: 1, max: 12, step: 0.5, d: 3, f: (v) => v + ' s', h: 'Beim Betreten: so lange lädt sie nach.' },
      { k: 'delay', n: 'Vorwarnung', t: 'range', min: 0.2, max: 2, step: 0.1, d: 0.8, f: (v) => v + ' s' },
      { k: 'phase', n: 'Versatz', t: 'range', min: 0, max: 12, step: 0.5, d: 0, f: (v) => v + ' s', if: (t) => t.when === 'takt', h: 'Für Fallen, die nacheinander zuschlagen.' },
      { k: 'foes', n: 'Trifft auch Gegner', t: 'switch', d: true },
      need('Scharf nach Signal'), { k: 'off', n: 'Entschärft nach Signal', t: 'need', d: '' },
    ],
  },

  light: {
    name: 'Licht', icon: 'licht', group: 'licht', color: '#ffdca0', r: 0.5, h: 1.4, about: 'Fackel, Kerzen, Laterne oder reines Licht.', stage: true,
    fields: [
      { k: 'look', n: 'Aussehen', t: 'pick', o: { '': 'Wie im Setting', ...Object.fromEntries(Object.entries(LAMPS).map(([k, l]) => [k, l.name])) }, d: '' },
      { k: 'color', n: 'Farbe', t: 'color', d: '' },
      { k: 'power', n: 'Helligkeit', t: 'range', min: 0.2, max: 3, step: 0.1, d: 1 },
      { k: 'reach', n: 'Reichweite', t: 'range', min: 3, max: 24, step: 1, d: 10, f: (v) => v + ' m' },
      { k: 'flicker', n: 'Flackern', t: 'range', min: 0, max: 0.6, step: 0.05, d: 0.22 },
    ],
  },
  deco: {
    name: 'Dekoration', icon: 'deko', group: 'deko', color: '#d0c8b8', r: 0.7, h: 1.2, about: '', stage: true,
    fields: [
      { k: 'piece', n: 'Teil', t: 'piece', d: '' },
      { k: 's', n: 'Größe', t: 'range', min: 0.3, max: 3, step: 0.05, d: 1 },
      { k: 'ghost', n: 'Kein Hindernis', t: 'switch', d: false },
    ],
  },
};
for (const k in THINGS) THINGS[k].id = k;

/** Einstellungen der Kanten (EDGES in doc.js). */
export const EDGE_FIELDS = {
  door: [
    { k: 'door', n: 'Türblatt', t: 'pick', d: '', o: { '': 'Wie im Setting', holz: 'Holz', eisen: 'Eisen', stein: 'Stein', eis: 'Eis', uldrun: 'Uldrun' } },
    { k: 'arch', n: 'Runder Bogen', t: 'switch', d: false },
    { k: 'lock', n: 'Verschlossen', t: 'pick', d: '', o: { '': 'Nein', key: 'Schlüssel', signal: 'Öffnet auf Signal' } },
    { k: 'key', n: 'Schlüssel', t: 'text', d: 'Rostiger Schlüssel', if: (e) => e.lock === 'key', h: 'Name des Schlüssels, den ein Fund gibt.' },
    { ...need('Signal'), if: (e) => e.lock === 'signal' },
    { k: 'hint', n: 'Hinweis, solange zu', t: 'text', d: '', if: (e) => e.lock },
    { k: 'ajar', n: 'Steht offen', t: 'switch', d: false, if: (e) => !e.lock },
    sig('Signal beim Öffnen'),
  ],
  gate: [need('Hebt sich nach Signal'), { k: 'hint', n: 'Hinweis', t: 'text', d: '' }, sig('Signal beim Öffnen')],
  seal: [need('Löst sich nach Signal'), { k: 'color', n: 'Farbe', t: 'color', d: '' }, { k: 'hint', n: 'Hinweis', t: 'text', d: '' }, sig('Signal beim Lösen')],
  secret: [need('Öffnet nach Signal', 'Leer lassen: Der Held findet sie durch Berühren.'), sig('Signal beim Finden')],
  cracked: [{ k: 'hp', n: 'Treffer bis zum Bruch', t: 'range', min: 1, max: 6, step: 1, d: 2 }, sig('Signal beim Bruch')],
  illusion: [sig('Signal beim Durchgehen')],
};

/** Vorgaben einer Art einsetzen, ohne Vorhandenes zu überschreiben. */
export function withDefaults(fields, o) { for (const f of fields || []) if (o[f.k] === undefined && f.d !== undefined) o[f.k] = Array.isArray(f.d) ? f.d.slice() : f.d; return o; }
export const makeThing = (t, o = {}) => withDefaults(THINGS[t].fields, { id: Math.random().toString(36).slice(2, 8), t, x: 0, z: 0, y: 0, rot: 0, ...o });
/** Nur speichern, was von der Vorgabe abweicht (kleine Dateien). */
export function slim(fields, o) { const r = { ...o }; for (const f of fields || []) if (JSON.stringify(r[f.k]) === JSON.stringify(f.d)) delete r[f.k]; return r; }
/** Alle Signale eines Dungeons (zum Auswählen). */
export function signals(doc) {
  const s = new Set(), add = (v) => String(v || '').split(/[,|]/).forEach((x) => { const q = x.trim().replace(/^!/, ''); if (q) s.add(q); });
  for (const f of doc.floors) { for (const t of f.things) { add(t.emit); add(t.need); add(t.off); } for (const e of f.edges.values()) { add(e.emit); add(e.need); } }
  return [...s].sort();
}
export const RARITIES = RARITY;
