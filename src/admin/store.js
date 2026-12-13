// Sicherungen der Verwaltung: Abbilder der Spieldaten dieses Browsers in einer eigenen Datenbank (IndexedDB), getrennt vom Spiel.
import { SAVE_KEY, SETTINGS_KEY } from '../core/storageKeys.js';
import { idbStorage } from '../core/idbStorage.js';
import { IDB_SAVE_KEY } from '../core/save.js';
import { G } from '../core/G.js';

/** Was gesichert wird: Schlüssel im Browserspeicher → Name. */
export const PARTS = {
  [SAVE_KEY]: 'Helden, Truhe und Siedlung', [SETTINGS_KEY]: 'Einstellungen', 'emberwild.spielregeln': 'Spielregeln', emberwild_custom_quests_v1: 'Geänderte Grundquests', emberwild_deleted_quests_v1: 'Entfernte Grundquests', emberwild_custom_npcs_v1: 'Geänderte Figuren', ew_item_catalogue_custom_v1: 'Geänderte Gegenstände',
  'emberwild.klangstudio': 'Musik und Klänge (Audio-Studio)', 'emberwild.dungeons': 'Eigene Dungeons und Settings', emberwild_custom_dungeons_v1: 'Dungeon-Entwürfe aus dem früheren Baukasten', 'emberwild.custom_blueprints': 'Eigene Baupläne', emberwild_custom_wall_templates: 'Eigene Mauervorlagen', emberwild_ui_layout_v1: 'Anordnung der Anzeigen', vaelith_admin_todos: 'Aufgaben', 'emberwild.verwaltung.entwurf': 'Questentwurf',
};
const open = () => new Promise((res, rej) => { const r = indexedDB.open('emberwild_verwaltung', 1); r.onupgradeneeded = () => r.result.createObjectStore('sicherungen', { keyPath: 'id' }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const tx = async (mode, f) => { const db = await open(); try { return await new Promise((res, rej) => { const t = db.transaction('sicherungen', mode), q = f(t.objectStore('sicherungen')); t.oncomplete = () => res(q?.result); t.onerror = t.onabort = () => rej(t.error); }); } finally { db.close(); } };

export function snapshot(name, auto = false) {
  const data = {};
  for (const k of Object.keys(PARTS)) { const v = localStorage.getItem(k); if (v != null) data[k] = v; }
  if (G.save?.data?.characters?.length) data[SAVE_KEY] = JSON.stringify(G.save.data);      // im Spiel zählt der laufende Stand
  let heroes = []; try { heroes = (JSON.parse(data[SAVE_KEY] || '{}').characters || []).map((c) => ({ name: c.name, cls: c.cls, level: c.level })); } catch (e) { /* unlesbarer Stand wird trotzdem gesichert */ }
  const t = Date.now();
  return { id: `s${t}${Math.random().toString(36).slice(2, 5)}`, t, name, auto, heroes, size: Object.values(data).reduce((a, v) => a + v.length, 0), parts: Object.keys(PARTS), data };
}
export const list = async () => ((await tx('readonly', (s) => s.getAll())) || []).sort((a, b) => b.t - a.t);
export const keep = async (snap) => { await tx('readwrite', (s) => s.put(snap)); return snap; };
export const drop = (id) => tx('readwrite', (s) => s.delete(id));

/** Prüft eine eingelesene Datei: unsere Sicherung, oder ein einzelner Spielstand. */
export function readFile(name, text) {
  const o = JSON.parse(text);
  if (o?.data && typeof o.data === 'object' && Object.keys(o.data).some((k) => k in PARTS)) return { ...snapshot(o.name || name), ...o, id: `s${Date.now()}`, parts: Array.isArray(o.parts) ? o.parts : [], data: Object.fromEntries(Object.entries(o.data).filter(([k, v]) => k in PARTS && typeof v === 'string')) };
  if (o?.version === 1 && Array.isArray(o.characters)) return { id: `s${Date.now()}`, t: Date.now(), name, auto: false, heroes: o.characters.map((c) => ({ name: c.name, cls: c.cls, level: c.level })), size: text.length, data: { [SAVE_KEY]: JSON.stringify(o) } };
  throw new Error('Die Datei ist weder eine Sicherung noch ein Spielstand von Emberwild.');
}

/** Zurückholen: sichert erst den jetzigen Stand, schreibt dann zurück. Danach muss die Seite neu geladen werden. */
export async function restore(snap) {
  await keep(snapshot(`Vor dem Zurückholen von „${snap.name}“`, true));
  for (const k of Object.keys(PARTS)) if (snap.data[k] != null) localStorage.setItem(k, snap.data[k]); else if (snap.parts?.includes(k)) localStorage.removeItem(k);
  // Das Spiel spiegelt seinen Stand in IndexedDB und nimmt beim Laden den neueren: beide angleichen
  if (snap.data[SAVE_KEY]) { const o = JSON.parse(snap.data[SAVE_KEY]), now = Date.now(); for (const c of o.characters || []) c.updated = now; localStorage.setItem(SAVE_KEY, JSON.stringify(o)); await idbStorage.setItem(IDB_SAVE_KEY, o); }
}
