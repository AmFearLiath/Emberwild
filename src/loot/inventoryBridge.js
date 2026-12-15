// Verbindung von Beute am Boden zu Gepäck und Börse (G.inventory, src/inventory/).
import { G } from '../core/G.js';

/** Put an item into the bag. Returns true when it fit. */
export function addToInventory(item) {
  try { return !!(G.inventory?.hasRoomFor(item) ? G.inventory.add(item) : G.animals?.takeOverflow?.(item)); } catch (e) { console.error('[loot] G.inventory.add failed', e); return false; }
}

/** Can the bag take this item right now (without adding it)? */
export function hasRoomFor(item) { return !!(G.inventory?.hasRoomFor(item) || G.animals?.overflowRoom?.()); }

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
