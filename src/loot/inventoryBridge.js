// Bridge from ground loot to the bag and the purse. G.inventory / G.gold are built by the inventory system
// (docs/contracts/pass3.md); until they exist (or if they are absent) a guarded fallback stores items straight into
// character.inventory with the same grid rules (10 × 6 cells, item.w × item.h, first free spot column by column) and
// keeps character.gold, so pickups work and survive a reload either way.
import { G } from '../core/G.js';

export const BAG_COLS = 10;
export const BAG_ROWS = 6;

/** Put an item into the bag. Returns true when it fit. */
export function addToInventory(item) {
  const inv = G.inventory;
  if (inv && typeof inv.add === 'function') {
    try { return !!inv.add(item); } catch (e) { console.error('[loot] G.inventory.add failed', e); return false; }
  }
  return fallbackAdd(item);
}

/** Can the bag take this item right now (without adding it)? */
export function hasRoomFor(item) {
  const inv = G.inventory;
  if (inv && typeof inv.hasRoomFor === 'function') return !!inv.hasRoomFor(item);
  if (inv && typeof inv.canPlace === 'function') {
    const cols = inv.cols || BAG_COLS, rows = inv.rows || BAG_ROWS;
    for (let x = 0; x <= cols - (item.w || 1); x++) for (let y = 0; y <= rows - (item.h || 1); y++) if (inv.canPlace(item, x, y)) return true;
    return false;
  }
  if (inv && typeof inv.add === 'function') return true;   // unknown API: let add() decide
  const c = G.character;
  return !!(c && findSpot(c.inventory || [], item));
}

function occupancy(list) {
  const occ = new Uint8Array(BAG_COLS * BAG_ROWS);
  for (const e of list) {
    if (!e || !e.item) continue;
    const w = e.item.w || 1, h = e.item.h || 1;
    for (let dx = 0; dx < w; dx++) for (let dy = 0; dy < h; dy++) {
      const x = e.x + dx, y = e.y + dy;
      if (x >= 0 && y >= 0 && x < BAG_COLS && y < BAG_ROWS) occ[y * BAG_COLS + x] = 1;
    }
  }
  return occ;
}

/** First free top-left cell for an item (column by column, top to bottom), or null. */
export function findSpot(list, item) {
  const w = item.w || 1, h = item.h || 1;
  if (w > BAG_COLS || h > BAG_ROWS) return null;
  const occ = occupancy(list);
  for (let x = 0; x <= BAG_COLS - w; x++) {
    for (let y = 0; y <= BAG_ROWS - h; y++) {
      let free = true;
      for (let dx = 0; dx < w && free; dx++) for (let dy = 0; dy < h; dy++) if (occ[(y + dy) * BAG_COLS + x + dx]) { free = false; break; }
      if (free) return { x, y };
    }
  }
  return null;
}

/** Fallback: character.inventory = [{item, x, y}] with the contract grid rules. */
export function fallbackAdd(item) {
  const c = G.character;
  if (!c || !item) return false;
  if (!Array.isArray(c.inventory)) c.inventory = [];
  const spot = findSpot(c.inventory, item);
  if (!spot) return false;
  c.inventory.push({ item, x: spot.x, y: spot.y });
  G.events?.emit('inventory:changed', {});
  return true;
}

/** Current gold of the active character. */
export function goldOf() {
  const c = G.character;
  return c ? (c.gold || 0) : 0;
}

/** Add gold to the purse (G.inventory.addGold when present) and emit 'gold:changed'. */
export function addGold(n) {
  n = Math.max(0, Math.round(n || 0));
  if (!n) return 0;
  const inv = G.inventory;
  if (inv && typeof inv.addGold === 'function') {
    try { inv.addGold(n, 'loot'); return n; } catch (e) { console.error('[loot] G.inventory.addGold failed', e); }
  }
  const c = G.character;
  if (!c) return 0;
  c.gold = (c.gold || 0) + n;
  // G.gold may be an accessor installed by the inventory system (then it already reads character.gold)
  const d = Object.getOwnPropertyDescriptor(G, 'gold');
  if (!d || (!d.get && !d.set && d.writable !== false)) G.gold = c.gold;
  G.events?.emit('gold:changed', { gold: c.gold, delta: n });
  return n;
}
