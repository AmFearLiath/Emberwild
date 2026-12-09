// Item grid model (Brief #81, DESIGN §8): a cols × rows cell grid holding multi-cell items as entries {item, x, y}.
// The entries array is NOT owned here: `source()` returns the live array that lives in the save (character.inventory,
// save.stash.tabs[i]), so every mutation is persisted by the next save write without copying.
//
//   const g = new Grid(10, 6, () => G.character.inventory, onChange)
//   g.canPlace(item, x, y, ignoreUid?) / g.place(item, x, y) / g.add(item) (auto-place) / g.remove(uid) / g.move(uid, x, y)
//   g.find(uid) / g.at(x, y) / g.overlapping(item, x, y) / g.findSpot(item) / g.freeCells() / g.sort()
// Pure JS (no DOM, no three) — also used by the merchant / blacksmith grids of pass 6.
import { TYPES } from '../data/items/bases.js';

const EMPTY = Object.freeze([]);

/** Grid footprint of an item (w × h cells); falls back to the type table for items without sizes. */
export function itemSize(item) {
  if (!item) return { w: 1, h: 1 };
  const t = TYPES[item.type];
  const w = Math.max(1, Math.min(4, item.w | 0 || (t && t.w) || 1));
  const h = Math.max(1, Math.min(6, item.h | 0 || (t && t.h) || 1));
  return { w, h };
}

/** Sort order of slots when the bag is sorted (big gear first, jewellery last). */
const SLOT_ORDER = { weapon: 0, offhand: 1, chest: 2, helm: 3, shoulders: 4, gloves: 5, boots: 6, belt: 7, amulet: 8, ring: 9 };
const RARITY_ORDER = { unique: 0, legendary: 1, rare: 2, magic: 3, common: 4 };

export class Grid {
  /**
   * @param {number} cols
   * @param {number} rows
   * @param {() => Array<{item: object, x: number, y: number}>} source live entries array (or null → empty, read-only)
   * @param {(grid: Grid, why: string) => void} [onChange]
   */
  constructor(cols, rows, source, onChange) {
    this.cols = cols;
    this.rows = rows;
    this.source = source;
    this.onChange = onChange || null;
  }

  /** Live entries [{item, x, y}] (the array stored in the save). */
  get items() { return (this.source && this.source()) || EMPTY; }
  get writable() { return !!(this.source && this.source()); }

  /** Entry holding the item with this uid (or null). */
  find(uid) {
    for (const e of this.items) if (e.item && e.item.uid === uid) return e;
    return null;
  }

  has(uid) { return !!this.find(uid); }

  /** Entry covering cell (x, y). */
  at(x, y) {
    for (const e of this.items) {
      const s = itemSize(e.item);
      if (x >= e.x && x < e.x + s.w && y >= e.y && y < e.y + s.h) return e;
    }
    return null;
  }

  inBounds(item, x, y) {
    const s = itemSize(item);
    return Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x + s.w <= this.cols && y + s.h <= this.rows;
  }

  /** Entries an item placed at (x, y) would overlap (ignoring the entry with ignoreUid). */
  overlapping(item, x, y, ignoreUid = null) {
    const s = itemSize(item);
    const out = [];
    for (const e of this.items) {
      if (!e.item || e.item.uid === ignoreUid) continue;
      const o = itemSize(e.item);
      if (x < e.x + o.w && x + s.w > e.x && y < e.y + o.h && y + s.h > e.y) out.push(e);
    }
    return out;
  }

  /** True when the item fits at (x, y) on free cells. */
  canPlace(item, x, y, ignoreUid = null) {
    return !!item && this.inBounds(item, x, y) && this.overlapping(item, x, y, ignoreUid ?? item.uid).length === 0;
  }

  /** First free spot (column-major: fills the grid column by column from the top-left, like a real bag). */
  findSpot(item, ignoreUid = null) {
    const s = itemSize(item);
    const occ = this._occupancy(ignoreUid ?? item.uid);
    for (let x = 0; x + s.w <= this.cols; x++) {
      for (let y = 0; y + s.h <= this.rows; y++) {
        if (this._fits(occ, x, y, s.w, s.h)) return { x, y };
      }
    }
    return null;
  }

  /** Place an item at (x, y). Fails (false) when it does not fit or the item is already in this grid. */
  place(item, x, y) {
    if (!this.writable || !item || !item.uid || this.find(item.uid)) return false;
    if (!this.canPlace(item, x, y)) return false;
    this.items.push({ item, x, y });
    this._changed('place');
    return true;
  }

  /** Auto-place an item in the first free spot. */
  add(item) {
    if (!this.writable || !item || !item.uid || this.find(item.uid)) return false;
    const spot = this.findSpot(item);
    if (!spot) return false;
    this.items.push({ item, x: spot.x, y: spot.y });
    this._changed('add');
    return true;
  }

  /** Can the item be auto-placed? */
  hasRoomFor(item) { return !!this.findSpot(item); }

  /** Remove by uid → the removed entry {item, x, y} or null. */
  remove(uid) {
    const arr = this.items;
    const i = arr.findIndex((e) => e.item && e.item.uid === uid);
    if (i < 0) return null;
    const [e] = arr.splice(i, 1);
    this._changed('remove');
    return e;
  }

  /** Move an item already in this grid to (x, y) (free cells only). */
  move(uid, x, y) {
    const e = this.find(uid);
    if (!e || !this.canPlace(e.item, x, y, uid)) return false;
    e.x = x; e.y = y;
    this._changed('move');
    return true;
  }

  /** Number of free cells. */
  freeCells() {
    const occ = this._occupancy(null);
    let n = 0;
    for (let i = 0; i < occ.length; i++) if (!occ[i]) n++;
    return n;
  }

  /** Remove every entry (returns the removed items). */
  clear() {
    const arr = this.items;
    const out = arr.splice(0, arr.length).map((e) => e.item);
    if (out.length) this._changed('clear');
    return out;
  }

  /**
   * Sort + repack: large items first (column-major), then by slot, rarity and item level. Keeps the old layout when
   * the packing would not fit (never loses an item). Returns true when the layout changed.
   */
  sort() {
    const arr = this.items;
    if (!this.writable || arr.length < 2) return false;
    const list = arr.map((e) => e.item);
    const key = (it) => { const s = itemSize(it); return [-(s.h), -(s.w), SLOT_ORDER[it.slot] ?? 10, RARITY_ORDER[it.rarity] ?? 5, -(it.ilvl || 0), it.name || '']; };
    list.sort((a, b) => {
      const ka = key(a), kb = key(b);
      for (let i = 0; i < ka.length; i++) { if (ka[i] < kb[i]) return -1; if (ka[i] > kb[i]) return 1; }
      return 0;
    });
    for (const colMajor of [true, false]) {
      const packed = this._pack(list, colMajor);
      if (packed) {
        const before = JSON.stringify(arr.map((e) => [e.item.uid, e.x, e.y]));
        arr.splice(0, arr.length, ...packed);
        const changed = before !== JSON.stringify(arr.map((e) => [e.item.uid, e.x, e.y]));
        if (changed) this._changed('sort');
        return changed;
      }
    }
    return false;
  }

  /**
   * Repair a loaded grid: drops invalid entries, re-places overlapping / out-of-bounds ones in free cells.
   * Returns the items that could not be placed (the caller decides where they go).
   */
  sanitize() {
    const arr = this.items;
    if (!this.writable) return [];
    const bad = [];
    const keep = [];
    const seen = new Set();
    for (const e of arr) {
      if (!e || !e.item || !e.item.uid || seen.has(e.item.uid)) continue;
      seen.add(e.item.uid);
      keep.push(e);
    }
    arr.length = 0;
    for (const e of keep) {
      if (this.inBounds(e.item, e.x, e.y) && this.overlapping(e.item, e.x, e.y, e.item.uid).length === 0) arr.push(e);
      else bad.push(e.item);
    }
    const lost = [];
    for (const it of bad) if (!this.add(it)) lost.push(it);
    return lost;
  }

  // ---------------------------------------------------------------------------------------------- internals
  _occupancy(ignoreUid) {
    const occ = new Uint8Array(this.cols * this.rows);
    for (const e of this.items) {
      if (!e.item || e.item.uid === ignoreUid) continue;
      const s = itemSize(e.item);
      for (let y = e.y; y < e.y + s.h; y++) for (let x = e.x; x < e.x + s.w; x++) {
        if (x >= 0 && y >= 0 && x < this.cols && y < this.rows) occ[y * this.cols + x] = 1;
      }
    }
    return occ;
  }

  _fits(occ, x, y, w, h) {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) if (occ[yy * this.cols + xx]) return false;
    return true;
  }

  _pack(list, colMajor) {
    const occ = new Uint8Array(this.cols * this.rows);
    const out = [];
    for (const it of list) {
      const s = itemSize(it);
      let spot = null;
      if (colMajor) {
        for (let x = 0; x + s.w <= this.cols && !spot; x++) for (let y = 0; y + s.h <= this.rows; y++) if (this._fits(occ, x, y, s.w, s.h)) { spot = { x, y }; break; }
      } else {
        for (let y = 0; y + s.h <= this.rows && !spot; y++) for (let x = 0; x + s.w <= this.cols; x++) if (this._fits(occ, x, y, s.w, s.h)) { spot = { x, y }; break; }
      }
      if (!spot) return null;
      for (let yy = spot.y; yy < spot.y + s.h; yy++) for (let xx = spot.x; xx < spot.x + s.w; xx++) occ[yy * this.cols + xx] = 1;
      out.push({ item: it, x: spot.x, y: spot.y });
    }
    return out;
  }

  _changed(why) { if (this.onChange) this.onChange(this, why); }
}
