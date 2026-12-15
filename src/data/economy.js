// Economy data (Brief #84–#87, DESIGN §8): prices, salvage yields, blacksmith costs,
// gambling odds. The formulas live in src/items/itemGen.js; tune numbers here.

/** Item gold value: (10 + ilvl × 4) × slot/base multiplier × rarity multiplier × (1 + 5 % per affix). */
export const RARITY_VALUE = { common: 1, magic: 2, rare: 4, legendary: 10, unique: 12 };

/** Merchant pays this fraction of item value (scaled by remaining durability, min 50 %). */
export const SELL_FRACTION = 0.3;
/** Buy-back / merchant stock price = value × this. */
export const BUY_FRACTION = 1.5;

/** Health potion price at a character level. */
export function potionPrice(level) { return 25 + 3 * Math.max(1, level); }
/** Town portal scroll price. */
export function scrollPrice(level) { return 30 + 2 * Math.max(1, level); }
/** Max potions carried (belt). */
export const POTION_CAP = 8;

/** Salvage yields per rarity; +1 scrap (and +1 dust for magic+) when ilvl ≥ 20, again at ≥ 35. */
export const SALVAGE = {
  common: { scrap: 1, dust: 0, embers: 0 },
  magic: { scrap: 2, dust: 1, embers: 0 },
  rare: { scrap: 2, dust: 3, embers: 0 },
  legendary: { scrap: 3, dust: 5, embers: 2 },
  unique: { scrap: 2, dust: 5, embers: 3 },
};

/** Blacksmith repair: gold = missing durability fraction × item value × REPAIR_RATE (min 1). */
export const REPAIR_RATE = 0.25;

/** Blacksmith affix reroll ("temper") cost by rarity; gold part scales with item level. */
export const REROLL = {
  magic: { goldBase: 60, goldPerIlvl: 10, scrap: 2, dust: 1, embers: 0 },
  rare: { goldBase: 100, goldPerIlvl: 16, scrap: 3, dust: 2, embers: 0 },
  legendary: { goldBase: 200, goldPerIlvl: 30, scrap: 4, dust: 4, embers: 1 },
};

/** Gambling: rarity odds of a gambled item (better than drops: no commons, more rares+). */
export const GAMBLE_ODDS = { magic: 0.58, rare: 0.34, legendary: 0.06, unique: 0.02 };

/** Gamble price per slot family at a character level. */
export const GAMBLE_SLOT_MULT = {
  weapon1h: 1.0, weapon2h: 1.25, offhand: 1.0, helm: 0.9, chest: 1.1, legs: 0.95, shoulders: 0.9, gloves: 0.85,
  boots: 0.85, belt: 0.8, ring: 1.5, amulet: 1.75,
};
export function gamblePrice(family, level) {
  return Math.round((120 + 30 * Math.max(1, level)) * (GAMBLE_SLOT_MULT[family] ?? 1));
}
/** What the gamble window offers (labels for the UI; value = slot or type for itemGen.gamble). */
export const GAMBLE_OPTIONS = [
  { id: 'weapon1h', label: 'One-Handed Weapon' },
  { id: 'weapon2h', label: 'Two-Handed Weapon' },
  { id: 'offhand', label: 'Shield' },
  { id: 'helm', label: 'Helm' },
  { id: 'chest', label: 'Chest Armor' },
  { id: 'legs', label: 'Leg Armor' },
  { id: 'shoulders', label: 'Shoulders' },
  { id: 'gloves', label: 'Gloves' },
  { id: 'boots', label: 'Boots' },
  { id: 'belt', label: 'Belt' },
  { id: 'ring', label: 'Ring' },
  { id: 'amulet', label: 'Amulet' },
];

/** Healer: full heal is free; buying potions from her costs the same as the merchant. */
export const HEALER = { healCost: 0 };
