// Durability wear (DESIGN §8 economy, pass-3 lead): mild and only on death — every equipped item loses DEATH_WEAR of its
// maximum durability (the genre's death tax next to the 10 % gold loss). Until the blacksmith exists (pass 6: repair) wear
// never takes an item below WEAR_FLOOR, so nothing breaks (a broken item would give no stats with no way to fix it); the
// low-durability tint, the tooltip line and the lower sell value already show it. Pass 6 drops the floor to 0.
import { G } from '../core/G.js';

export const DEATH_WEAR = 0.10;       // fraction of max durability lost per death
export const WEAR_FLOOR = 0;          // pass 5: the blacksmith repairs (G.economy.repair) → worn gear can break (no stats until repaired)

/** Apply death wear to the active character's equipment. → {items: n worn, pct} */
export function applyDeathWear(c = G.character, frac = DEATH_WEAR) {
  if (!c || !c.equipment) return { items: 0, pct: 0 };
  let n = 0;
  for (const it of Object.values(c.equipment)) {
    if (!it || !(it.maxDurability > 0)) continue;
    const before = it.durability ?? it.maxDurability;
    const after = Math.max(Math.min(before, WEAR_FLOOR), Math.floor(before - it.maxDurability * frac));
    if (after < before) { it.durability = after; n++; }
  }
  if (n) G.events?.emit('inventory:changed', { reason: 'wear' });
  return { items: n, pct: Math.round(frac * 100) };
}
