// Behälter für Gegenstände (Inventar, Truhenfächer, Händlerauslage): ein Gegenstand belegt genau einen Platz.
// Die Liste der Einträge [{item, fresh?}] gehört dem Spielstand; `source()` liefert sie jedes Mal neu, damit jede
// Änderung ohne Kopieren beim nächsten Speichern mitgeht. Alte Einträge mit x/y werden in sanitize() bereinigt.
//
//   const p = new Pack(120, () => G.character.inventory, onChange)
//   p.add(item, {at, fresh}) → bool / p.remove(uid) → Eintrag / p.swap(uid, item) / p.find(uid) / p.indexOf(uid)
//   p.hasRoomFor(item?, n = 1) / p.free / p.count / p.sort(mode) / p.clear() / p.sanitize() → Überzählige
// Reines JS (kein DOM, kein three).

const EMPTY = Object.freeze([]);

export const RARITY_RANK = { unique: 0, legendary: 1, rare: 2, magic: 3, common: 4 };
const SLOT_RANK = { weapon: 0, offhand: 1, helm: 2, shoulders: 3, chest: 4, legs: 5, gloves: 6, belt: 7, boots: 8, amulet: 9, ring: 10 };

export class Pack {
  /**
   * @param {number} capacity
   * @param {() => Array<{item: object}>|null} source lebende Einträge (null → leer, schreibgeschützt)
   * @param {(pack: Pack, why: string) => void} [onChange]
   */
  constructor(capacity, source, onChange = null) {
    this.capacity = capacity;
    this.source = source;
    this.onChange = onChange;
  }

  get items() { return (this.source && this.source()) || EMPTY; }
  get writable() { return !!(this.source && this.source()); }
  get count() { return this.items.length; }
  get free() { return Math.max(0, this.capacity - this.items.length); }

  indexOf(uid) { return this.items.findIndex((e) => e.item && e.item.uid === uid); }
  find(uid) { return this.items[this.indexOf(uid)] || null; }
  has(uid) { return this.indexOf(uid) >= 0; }
  hasRoomFor(item, n = 1) { return this.writable && this.free >= n; }

  add(item, { at = -1, fresh = false } = {}) {
    if (!item || !this.hasRoomFor(item)) return false;
    const list = this.items, e = fresh ? { item, fresh: 1 } : { item };
    if (at >= 0 && at < list.length) list.splice(at, 0, e); else list.push(e);
    this._changed('add');
    return true;
  }

  remove(uid) {
    const i = this.indexOf(uid);
    if (i < 0) return null;
    const [e] = this.items.splice(i, 1);
    this._changed('remove');
    return e;
  }

  clear() { const out = this.items.slice(); if (out.length) { this.items.length = 0; this._changed('clear'); } return out; }

  /** Reihenfolge im Spielstand neu ordnen (mode wie bei ordered()). */
  sort(mode = 'rarity', power) {
    if (!this.writable || this.count < 2) return false;
    const sorted = ordered(this.items, mode, power);
    this.items.splice(0, this.items.length, ...sorted);
    this._changed('sort');
    return true;
  }

  /** Kaputte und doppelte Einträge entfernen, alte Felder abstreifen. → Gegenstände, die nicht mehr hineinpassen */
  sanitize() {
    const list = this.items, seen = new Set(), keep = [], lost = [];
    for (const e of list) {
      const it = e && e.item;
      if (!it || !it.uid || seen.has(it.uid)) continue;
      seen.add(it.uid);
      if (keep.length < this.capacity) keep.push(e.fresh ? { item: it, fresh: 1 } : { item: it }); else lost.push(it);
    }
    if (this.writable) list.splice(0, list.length, ...keep);
    return lost;
  }

  _changed(why) { if (this.onChange) this.onChange(this, why); }
}

/** Einträge sortiert, ohne die Liste zu ändern. mode: 'new' | 'rarity' | 'type' | 'power' (power(item) → Zahl). */
export function ordered(entries, mode = 'new', power = (it) => it.ilvl || 0) {
  const list = Array.from(entries);
  if (mode === 'new') return list.reverse();
  const rar = (a, b) => (RARITY_RANK[a.item.rarity] ?? 5) - (RARITY_RANK[b.item.rarity] ?? 5);
  const typ = (a, b) => (SLOT_RANK[a.item.slot] ?? 10) - (SLOT_RANK[b.item.slot] ?? 10) || String(a.item.type).localeCompare(String(b.item.type));
  const pow = (a, b) => power(b.item) - power(a.item);
  const by = { rarity: [rar, typ, pow], type: [typ, rar, pow], power: [pow, rar, typ] }[mode] || [rar, typ, pow];
  return list.sort((a, b) => { for (const f of by) { const d = f(a, b); if (d) return d; } return 0; });
}
