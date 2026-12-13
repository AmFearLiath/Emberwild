// Was gespielt wird und wo: mitgelieferte Songs (data/music), die Projektdatei (data/music/studio.json) und darüber die
// Änderungen aus dem Audio-Studio (Browserspeicher). Das Spiel, auch in einem anderen Fenster, übernimmt sie sofort.
import { DEFS, PLACES } from '../../data/music/index.js';
import { build, tidy } from './song.js';

export const KEY = 'emberwild.klangstudio';
const PARTS = ['songs', 'places', 'sounds', 'ambience', 'mix', 'rooms'];
const blank = () => Object.fromEntries(PARTS.map((k) => [k, {}]));
const copy = (x) => JSON.parse(JSON.stringify(x));
const CLOSE = (a, b) => JSON.stringify(a) === JSON.stringify(b);

class Library {
  constructor() {
    this.file = blank(); this.own = blank(); this.built = new Map(); this.fns = new Set();
    this._read();
    if (typeof window !== 'undefined') {
      window.addEventListener('storage', (e) => { if (e.key === KEY) { this._read(); this._tell({ kind: 'all' }); } });
      this.ready = fetch(new URL('../../data/music/studio.json', import.meta.url)).then((r) => (r.ok ? r.json() : {})).then((j) => { this.file = { ...blank(), ...j }; if (Object.values(this.file).some((v) => v && Object.keys(v).length)) this._tell({ kind: 'all' }); }).catch(() => { /* ohne Projektdatei gelten die Vorgaben */ });
    } else this.ready = Promise.resolve();
  }
  _read() { try { this.own = { ...blank(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch (e) { this.own = blank(); } }
  _write(what) {
    const used = PARTS.some((k) => Object.keys(this.own[k]).length);
    try { if (used) localStorage.setItem(KEY, JSON.stringify(this.own)); else localStorage.removeItem(KEY); } catch (e) { throw new Error('Der Speicher des Browsers ist voll. Sichere eigene Songs als Datei und lösche nicht mehr gebrauchte.'); }
    this._tell(what);
  }
  /** Bei Änderungen rufen: fn({ kind: 'song'|'place'|'sound'|'ambience'|'mix'|'all', id }). Liefert das Abmelden. */
  on(fn) { this.fns.add(fn); return () => this.fns.delete(fn); }
  _tell(w) { for (const f of this.fns) try { f(w); } catch (e) { console.error('[musik]', e); } }

  // ------------------------------------------------------------------------------------------------ Songs
  ids() { return [...new Set([...DEFS.map((d) => d.id), ...Object.keys(this.file.songs), ...Object.keys(this.own.songs)])].filter((id) => this.own.songs[id] !== null && !(this.file.songs[id] === null && !this.own.songs[id])); }
  /** Song lesen (nicht verändern: zum Bearbeiten edit() benutzen). */
  song(id) {
    const raw = this.own.songs[id] ?? this.file.songs[id];
    const c = this.built.get(id); if (c && c.raw === raw) return c.song;
    let s = null;
    try { const d = DEFS.find((x) => x.id === id); s = raw ? tidy(raw) : d ? build(d) : null; } catch (e) { console.error(`[musik] Song „${id}“ ist nicht lesbar`, e); }
    this.built.set(id, { raw, song: s }); return s;
  }
  edit(id) { const s = this.song(id); return s && copy(s); }
  /** shipped: unverändert mitgeliefert · changed: mitgeliefert, hier geändert · own: selbst erstellt */
  state(id) { const b = DEFS.some((d) => d.id === id) || !!this.file.songs[id]; return !b ? 'own' : this.own.songs[id] ? 'changed' : 'shipped'; }
  save(song) { const s = copy(song); delete s.builtin; for (const t of s.tracks) t.solo = false; const old = this.own.songs[s.id]; this.own.songs[s.id] = s; try { this._write({ kind: 'song', id: s.id }); } catch (e) { if (old) this.own.songs[s.id] = old; else delete this.own.songs[s.id]; throw e; } }
  /** Eigene löschen, Mitgelieferte auf die Vorgabe zurück. */
  drop(id) { delete this.own.songs[id]; this._write({ kind: 'song', id }); }

  // ------------------------------------------------------------------------------------------------ Orte
  place(id) { const d = PLACES.find((p) => p.id === id); return d ? { pause: 25, songs: [], night: [], fight: null, ...d, ...this.file.places[id], ...this.own.places[id] } : null; }
  placeDefault(id) { return { pause: 25, songs: [], night: [], fight: null, ...PLACES.find((p) => p.id === id), ...this.file.places[id] }; }
  setPlace(id, over) {
    const { songs, night, fight, pause } = { ...this.place(id), ...over }, d = this.placeDefault(id), v = { songs, night, fight, pause };
    if (CLOSE(v, { songs: d.songs, night: d.night, fight: d.fight, pause: d.pause })) delete this.own.places[id]; else this.own.places[id] = v;
    this._write({ kind: 'place', id });
  }
  resetPlace(id) { delete this.own.places[id]; this._write({ kind: 'place', id }); }
  placeChanged(id) { return !!this.own.places[id]; }
  /** Wo kommt der Song vor? */
  usedIn(song) { return PLACES.map((p) => this.place(p.id)).filter((p) => p.songs.includes(song) || p.night.includes(song) || p.fight === song); }

  // ------------------------------------------------------------------------------------------------ Klänge, Atmosphäre, Pult, Räume
  over(part, id) { const f = this.file[part][id], o = this.own[part][id]; return f || o ? { ...f, ...o } : null; }
  setOver(part, id, v) { const clean = v && Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined)); if (clean && Object.keys(clean).length) this.own[part][id] = clean; else delete this.own[part][id]; this._write({ kind: part, id }); }
  changed(part) { return Object.keys(this.own[part]); }

  // ------------------------------------------------------------------------------------------------ Dateien
  /** Alles, was vom mitgelieferten Stand abweicht (für data/music/studio.json). */
  exportAll() { const o = { emberwild: 'klang', v: 1 }; for (const k of PARTS) o[k] = { ...this.file[k], ...this.own[k] }; return o; }
  importAll(j) { if (j?.emberwild !== 'klang') throw new Error('Das ist keine Klangdatei von Emberwild.'); for (const [id, s] of Object.entries(j.songs || {})) if (s) tidy(s); for (const k of PARTS) Object.assign(this.own[k], j[k] || {}); this.built.clear(); this._write({ kind: 'all' }); }
  resetAll() { this.own = blank(); this.built.clear(); this._write({ kind: 'all' }); }
}
export const library = new Library();
export { PLACES };
