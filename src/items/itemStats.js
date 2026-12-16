// Item → stat totals, weapon damage, item power. Pure JS.
// The stats system (src/game/stats.js) should build gear bonuses with equipmentStats(equipment)
// and read the equipped weapon's base damage with weaponDamage(item).

import { AFFIX_BY_ID } from '../data/items/affixes.js';

/** Broken items (durability 0) give no stats; a broken weapon deals half base damage. */
export function isBroken(item) {
  return !!item && item.maxDurability != null && item.maxDurability > 0 && item.durability <= 0;
}

/** Max value of the flat-damage pair for a rolled minimum v. */
export function flatDmgMax(v) {
  return Math.ceil(v * 1.8);
}

function add(out, key, v) {
  out[key] = Math.round(((out[key] || 0) + v) * 100) / 100;
}

/**
 * Additive stat totals of one item (stat-key vocabulary, src/data/items/stats.js):
 * base armor → armor, base block → blockChance, implicits, affixes (dmgFlat → dmgFlatMin/Max).
 * Weapon base damage is NOT included (see weaponDamage). Broken items → {}.
 */
export function itemStats(item) {
  const out = {};
  if (!item || isBroken(item)) return out;
  const temperMul = 1 + Math.max(0, Math.min(10, item.temper || 0)) * 0.05;
  if (item.armor) add(out, 'armor', Math.round(item.armor * temperMul));
  if (item.blockChance) add(out, 'blockChance', item.blockChance);
  for (const im of item.implicits || []) add(out, im.stat, im.value * temperMul);
  for (const a of item.affixes || []) {
    const def = AFFIX_BY_ID[a.id];
    if (!def) continue;
    const val = a.value * temperMul;
    if (a.id === 'dmgFlat') {
      add(out, 'dmgFlatMin', val);
      add(out, 'dmgFlatMax', flatDmgMax(val));
    } else {
      add(out, def.stat, val);
    }
  }
  return out;
}

/** Sum of itemStats over every equipped item ({slot: item} or an array). */
export function equipmentStats(equipment) {
  const out = {};
  const items = Array.isArray(equipment) ? equipment : Object.values(equipment || {});
  for (const it of items) {
    if (!it) continue;
    const s = itemStats(it);
    for (const k in s) add(out, k, s[k]);
  }
  return out;
}

/** Base weapon damage {min, max, aps, dps} (no affixes). Non-weapons → null. */
export function weaponDamage(item) {
  if (!item || item.dmgMin == null) return null;
  const f = isBroken(item) ? 0.5 : 1;
  const temperMul = 1 + Math.max(0, Math.min(10, item.temper || 0)) * 0.06;
  const min = item.dmgMin * f * temperMul, max = item.dmgMax * f * temperMul, aps = item.aps;
  return { min, max, aps, dps: (min + max) / 2 * aps };
}

/**
 * Tooltip DPS of a weapon with its OWN affixes applied (flat damage, attack speed, +% damage,
 * physical damage %). Used for display and comparison only.
 */
export function tooltipDps(item) {
  const w = weaponDamage(item);
  if (!w) return 0;
  const s = itemStats(item);
  const min = w.min + (s.dmgFlatMin || 0);
  const max = w.max + (s.dmgFlatMax || 0);
  const speed = w.aps * (1 + (s.atkSpeedPct || 0) / 100);
  const mult = 1 + ((s.dmgPct || 0) + (s.physDmgPct || 0)) / 100;
  return Math.round((min + max) / 2 * speed * mult * 10) / 10;
}

/** The tier range an affix value was rolled in → {min, max} (falls back to the matching tier). */
export function affixRange(affixEntry) {
  const def = AFFIX_BY_ID[affixEntry.id];
  if (!def) return null;
  let t = def.tiers[affixEntry.tier];
  if (!t) t = def.tiers.find((x) => affixEntry.value >= x.min && affixEntry.value <= x.max) || def.tiers[0];
  return { min: t.min, max: t.max };
}

const POWER_RARITY = { common: 0.55, magic: 0.75, rare: 0.95, legendary: 1.15, unique: 1.2 };

/**
 * Item power score (≈ ilvl × 10 × rarity factor × roll quality). Used for the difficulty
 * recommendation (difficulty.recommendedPower), loot comparisons and the paper doll.
 */
export function itemPower(item) {
  if (!item) return 0;
  const affixes = item.affixes || [];
  let q = 0.5;
  if (affixes.length) {
    let sum = 0;
    for (const a of affixes) {
      const def = AFFIX_BY_ID[a.id];
      const r = affixRange(a);
      if (!def || !r) continue;
      const within = r.max > r.min ? (a.value - r.min) / (r.max - r.min) : 0.5;
      const tierPos = def.tiers.length > 1 ? (a.tier ?? 0) / (def.tiers.length - 1) : 1;
      sum += 0.5 * within + 0.5 * tierPos;
    }
    q = sum / affixes.length;
  }
  const rm = (POWER_RARITY[item.rarity] ?? 0.5) + 0.03 * affixes.length + (item.legendary ? 0.05 : 0);
  const temperK = 1 + Math.max(0, Math.min(10, item.temper || 0)) * 0.05;
  return Math.round((item.ilvl || 1) * 10 * rm * (0.92 + 0.16 * q) * temperK);
}

/** Number of equipment positions counted by gearPower (two ring slots). */
export const GEAR_POSITIONS = 11;

/**
 * Average item power of equipped gear over 11 positions (empty = 0). A two-handed weapon with an
 * empty offhand counts twice.
 */
export function gearPower(equipment) {
  const items = Object.values(equipment || {}).filter(Boolean);
  let sum = 0;
  let hasOffhand = false;
  let twoHander = null;
  for (const it of items) {
    sum += itemPower(it);
    if (it.slot === 'offhand') hasOffhand = true;
    if (it.slot === 'weapon' && it.hands === 2) twoHander = it;
  }
  if (twoHander && !hasOffhand) sum += itemPower(twoHander);
  return Math.round(sum / GEAR_POSITIONS);
}
