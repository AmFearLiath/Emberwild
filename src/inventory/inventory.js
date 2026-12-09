// G.inventory (pass-3 contract): the active character's 10 × 6 bag (`character.inventory`, [{item, x, y}]) plus the gold
// purse. Thin wrapper around Grid with the contract API and `inventory:changed` events.
//   G.inventory.cols / rows / items / canPlace(item, x, y) / add(item) → bool / place(item, x, y) / remove(uid) → item
//   move(uid, x, y) / find(uid) → entry / freeCells() / sort() / hasRoomFor(item)
//   addGold(n) / spendGold(n) → bool (emit gold:changed)
import { G } from '../core/G.js';
import { Grid } from './grid.js';

export const BAG_COLS = 10;
export const BAG_ROWS = 6;

export class Inventory {
  constructor() {
    this.cols = BAG_COLS;
    this.rows = BAG_ROWS;
    this.grid = new Grid(BAG_COLS, BAG_ROWS, () => {
      const c = G.character;
      if (!c) return null;
      if (!Array.isArray(c.inventory)) c.inventory = [];
      return c.inventory;
    }, (g, why) => G.events.emit('inventory:changed', { reason: why }));
  }

  get items() { return this.grid.items; }
  canPlace(item, x, y) { return this.grid.canPlace(item, x, y); }
  /** Auto-place in the first free spot; false when the bag is full. */
  add(item) { return this.grid.add(item); }
  place(item, x, y) { return this.grid.place(item, x, y); }
  /** Remove by uid → the item (or null). */
  remove(uid) { const e = this.grid.remove(uid); return e ? e.item : null; }
  move(uid, x, y) { return this.grid.move(uid, x, y); }
  find(uid) { return this.grid.find(uid); }
  at(x, y) { return this.grid.at(x, y); }
  freeCells() { return this.grid.freeCells(); }
  hasRoomFor(item) { return this.grid.hasRoomFor(item); }
  sort() { return this.grid.sort(); }
  get count() { return this.grid.items.length; }

  // ------------------------------------------------------------------------------------------- gold purse
  get gold() { return G.character ? Math.max(0, Math.floor(G.character.gold || 0)) : 0; }

  /** Add (or with a negative n remove) gold; emits gold:changed. Returns the new total. */
  addGold(n, reason = 'add') {
    const c = G.character;
    if (!c || !Number.isFinite(n) || n === 0) return this.gold;
    const before = this.gold;
    c.gold = Math.max(0, Math.floor(before + n));
    G.events.emit('gold:changed', { gold: c.gold, delta: c.gold - before, reason });
    return c.gold;
  }

  /** Spend gold if there is enough (true) — merchant, blacksmith, gambling. */
  spendGold(n, reason = 'spend') {
    if (!(n > 0)) return true;
    if (this.gold < n) return false;
    this.addGold(-n, reason);
    return true;
  }
}
