// Item economy: value, sell/buy prices, repair, salvage, reroll and gamble costs (Brief #84–#86).
// Numbers live in src/data/economy.js.

import { BASE_BY_ID, TYPES } from '../data/items/bases.js';
import {
  RARITY_VALUE, SELL_FRACTION, BUY_FRACTION, SALVAGE, REPAIR_RATE, REROLL, gamblePrice,
} from '../data/economy.js';

/** Dauerhafte Preisvorteile (core/unlocks.js): sellPct, salvagePct, rerollCostPct. Ohne Spiel (Tests) immer 0. */
let bonus = () => 0;
export function setEconomyBonus(fn) { bonus = fn; }

/** Base gold value of an item (stored on item.value at generation). */
export function itemValue(item) {
  const base = BASE_BY_ID[item.base];
  const mult = base ? base.valueMult : 1;
  const n = (item.affixes || []).length;
  return Math.max(1, Math.round((10 + item.ilvl * 4) * mult * (RARITY_VALUE[item.rarity] || 1) * (1 + 0.05 * n)));
}

function durabilityFactor(item) {
  if (!item.maxDurability) return 1;
  return 0.5 + 0.5 * Math.max(0, item.durability) / item.maxDurability;
}

/** Gold the merchant pays for an item. */
export function sellValue(item) {
  return Math.max(1, Math.floor((item.value ?? itemValue(item)) * SELL_FRACTION * durabilityFactor(item) * (1 + bonus('sellPct') / 100)));
}

/** Gold the merchant asks for an item (buy-back / stock). */
export function buyValue(item) {
  return Math.max(1, Math.ceil((item.value ?? itemValue(item)) * BUY_FRACTION));
}

/** Gold to fully repair an item (0 when undamaged or indestructible). */
export function repairCost(item) {
  if (!item || !item.maxDurability) return 0;
  const missing = item.maxDurability - Math.max(0, item.durability);
  if (missing <= 0) return 0;
  return Math.max(1, Math.ceil(missing / item.maxDurability * (item.value ?? itemValue(item)) * REPAIR_RATE));
}

/** Return a repaired copy of the item. */
export function repaired(item) {
  return item.maxDurability ? { ...item, durability: item.maxDurability } : { ...item };
}

/** Materials from salvaging an item: {scrap, dust, embers}. */
export function salvage(item) {
  const s = SALVAGE[item.rarity] || SALVAGE.common;
  const extra = (item.ilvl >= 20 ? 1 : 0) + (item.ilvl >= 35 ? 1 : 0);
  const mul = 1 + bonus('salvagePct') / 100;
  return {
    scrap: Math.round((s.scrap + extra) * mul),
    dust: s.dust > 0 ? Math.round((s.dust + extra) * mul) : 0,
    embers: Math.round(s.embers * mul),
  };
}

/** Blacksmith cost to reroll one affix: {gold, scrap, dust, embers} or null when not allowed. */
export function rerollCost(item) {
  const r = REROLL[item.rarity];
  if (!r || !(item.affixes || []).length) return null;
  return {
    gold: Math.round((r.goldBase + r.goldPerIlvl * item.ilvl) * (1 - bonus('rerollCostPct') / 100)),
    scrap: r.scrap, dust: r.dust, embers: r.embers,
  };
}

/** Gamble family for a slot/type/family id ('weapon1h', 'weapon2h', 'helm', 'sword2h', …). */
export function gambleFamily(slotOrType) {
  if (slotOrType === 'weapon1h' || slotOrType === 'weapon2h') return slotOrType;
  if (slotOrType === 'weapon') return 'weapon1h';
  const t = TYPES[slotOrType];
  if (t && t.slot === 'weapon') return t.hands === 2 ? 'weapon2h' : 'weapon1h';
  if (t) return t.slot;
  return slotOrType;
}

/** Gold price of one gamble. */
export function gambleCost(slotOrType, level) {
  return gamblePrice(gambleFamily(slotOrType), level);
}
