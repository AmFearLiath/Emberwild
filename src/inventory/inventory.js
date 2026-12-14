// G.inventory: das Gepäck des aktiven Helden (`character.inventory`, [{item}]) und seine Börse.
//   G.inventory.items / count / free / capacity / add(item) → bool / remove(uid) → item / find(uid) / hasRoomFor(item, n)
//   G.inventory.sort(mode) / addGold(n) / spendGold(n) → bool (gold:changed); jede Änderung meldet inventory:changed
import { G } from '../core/G.js';
import { itemPower } from '../items/itemStats.js';
import { Pack } from './pack.js';

export const BAG_SLOTS = 120;

export class Inventory {
  constructor() {
    this.pack = new Pack(BAG_SLOTS, () => {
      const c = G.character;
      if (!c) return null;
      if (!Array.isArray(c.inventory)) c.inventory = [];
      return c.inventory;
    }, (p, why) => G.events.emit('inventory:changed', { reason: why }));
  }

  get capacity() { return this.pack.capacity; }
  get items() { return this.pack.items; }
  get count() { return this.pack.count; }
  get free() { return this.pack.free; }
  /** In den ersten freien Platz legen; false, wenn alles belegt ist. Der Gegenstand gilt als neu, bis man ihn ansieht. */
  add(item, opts = { fresh: true }) { return this.pack.add(item, opts); }
  remove(uid) { const e = this.pack.remove(uid); return e ? e.item : null; }
  find(uid) { return this.pack.find(uid); }
  hasRoomFor(item, n = 1) { return this.pack.hasRoomFor(item, n); }
  sort(mode = 'rarity') { return this.pack.sort(mode, itemPower); }
  clear() { return this.pack.clear(); }

  // ------------------------------------------------------------------------------------------- Börse
  get gold() { return G.character ? Math.max(0, Math.floor(G.character.gold || 0)) : 0; }

  /** Gold hinzufügen (negativ: abziehen); meldet gold:changed. → neuer Stand */
  addGold(n, reason = 'add') {
    const c = G.character;
    if (!c || !Number.isFinite(n) || n === 0) return this.gold;
    const before = this.gold;
    c.gold = Math.max(0, Math.floor(before + n));
    G.events.emit('gold:changed', { gold: c.gold, delta: c.gold - before, reason });
    return c.gold;
  }

  /** Gold ausgeben, wenn genug da ist (true). */
  spendGold(n, reason = 'spend') {
    if (!(n > 0)) return true;
    if (this.gold < n) return false;
    this.addGold(-n, reason);
    return true;
  }
}
