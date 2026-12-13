// Alle Dungeons: mitgelieferte (data/dungeon/index.js) und darüber die eigenen aus dem Editor (Browserspeicher). Auch eigene
// Settings liegen hier. Eine Änderung in einem Fenster gilt sofort in allen anderen.
import { G } from '../core/G.js';
import { open, pack, newDoc, newId } from './doc.js';
import { setOwnThemes } from './themes/index.js';
import { SHIPPED, SHIPPED_THEMES } from '../data/dungeon/index.js';

export const KEY = 'emberwild.dungeons', OLD = 'emberwild_custom_dungeons_v1';
const blank = () => ({ docs: {}, themes: {} });
const copy = (x) => JSON.parse(JSON.stringify(x));

class Library {
  constructor() {
    this.own = blank(); this.fns = new Set(); this._open = new Map(); this._read();
    if (typeof window !== 'undefined') window.addEventListener('storage', (e) => { if (e.key === KEY) { this._read(); this._tell('all'); } });
  }
  _read() { try { this.own = { ...blank(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch (e) { this.own = blank(); } this._open.clear(); this._themes(); }
  _themes() { const m = new Map(SHIPPED_THEMES.map((t) => [t.id, t])); for (const t of Object.values(this.own.themes)) m.set(t.id, t); setOwnThemes([...m.values()]); }
  _write(what) {
    try { localStorage.setItem(KEY, JSON.stringify(this.own)); } catch (e) { throw new Error('Der Speicher des Browsers ist voll. Lade den Dungeon als Datei herunter und lösche alte Entwürfe.'); }
    this._tell(what);
  }
  /** fn(was) bei jeder Änderung; liefert das Abmelden. */
  on(fn) { this.fns.add(fn); return () => this.fns.delete(fn); }
  _tell(w) { for (const f of [...this.fns]) try { f(w); } catch (e) { console.error('[dungeon]', e); } }

  ids() { return [...new Set([...SHIPPED.map((d) => d.id), ...Object.keys(this.own.docs)])].filter((id) => this.raw(id)); }
  raw(id) { return this.own.docs[id] ?? SHIPPED.find((d) => d.id === id) ?? null; }
  /** Geöffnetes Dokument zum Lesen (geteilt, nicht verändern). */
  doc(id) { const raw = this.raw(id); if (!raw) return null; const c = this._open.get(id); if (c && c.raw === raw) return c.doc; const doc = open(raw); this._open.set(id, { raw, doc }); return doc; }
  /** Eigene Arbeitskopie zum Bearbeiten. */
  edit(id) { const raw = this.raw(id); return raw ? open(raw) : null; }
  state(id) { const s = SHIPPED.some((d) => d.id === id); return !s ? 'own' : this.own.docs[id] ? 'changed' : 'shipped'; }
  save(doc) {
    const old = this.own.docs[doc.id]; doc.changed = Date.now(); this.own.docs[doc.id] = pack(doc);
    try { this._write(doc.id); } catch (e) { if (old) this.own.docs[doc.id] = old; else delete this.own.docs[doc.id]; throw e; }
  }
  /** Eigene löschen; mitgelieferte auf den Auslieferungsstand zurück. */
  drop(id) { delete this.own.docs[id]; this._write(id); }
  create(name, theme) { const d = newDoc(name, theme); this.save(d); return d; }
  duplicate(id) { const d = this.edit(id); if (!d) return null; d.id = 'd' + newId(); d.name += ' (Kopie)'; d.live = false; d.ways = []; d.made = Date.now(); this.save(d); return d; }

  saveTheme(t) { this.own.themes[t.id] = copy(t); this._themes(); this._write('theme:' + t.id); }
  dropTheme(id) { delete this.own.themes[id]; this._themes(); this._write('theme:' + id); }
  ownThemes() { return Object.values(this.own.themes); }

  /** Datei mit einem Dungeon und den eigenen Settings, die er benutzt. */
  export(id) {
    const d = copy(this.raw(id)), used = new Set(d.floors.map((f) => f.theme)), themes = [...SHIPPED_THEMES, ...this.ownThemes()].filter((t) => used.has(t.id));
    return { emberwild: 'dungeon', v: 1, dungeon: d, themes };
  }
  import(j) {
    if (j?.emberwild !== 'dungeon') throw new Error('Das ist keine Dungeon-Datei von Emberwild.');
    const d = open(j.dungeon); if (this.raw(d.id)) { d.id = 'd' + newId(); d.name += ' (Import)'; d.live = false; }
    for (const t of j.themes || []) if (t?.id && !this.own.themes[t.id]) this.own.themes[t.id] = t;
    this._themes(); this.save(d); return d;
  }
  /** Entwürfe aus dem früheren Dungeon-Baukasten (bleiben unangetastet im Speicher). */
  oldDrafts() { try { const j = JSON.parse(localStorage.getItem(OLD) || 'null'); return j ? (Array.isArray(j) ? j : Object.values(j)) : []; } catch (e) { return []; } }
}
export const library = new Library();

export const areaId = (id) => 'dgn:' + id;
export const docIdOf = (area) => (typeof area === 'string' && area.startsWith('dgn:') ? area.slice(4) : null);
/** Gebiete beim Spiel anmelden (Start, und wenn ein neuer Dungeon dazukommt). Ebene n des Dungeons = Gebietsstufe n. */
export function registerAreas() {
  for (const id of [...G.world.registry.keys()]) { const d = docIdOf(id); if (d && d !== 'editor' && !library.raw(d)) G.world.registry.delete(id); }
  for (const id of library.ids()) G.world.register(areaId(id), () => import('./area.js').then((m) => ({ default: m.areaModule(id) })), { name: library.doc(id).name, level: 1 });
}
