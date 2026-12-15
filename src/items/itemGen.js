// Item generation core (Brief #70, #73–#77, ARCHITECTURE §10, DESIGN §8). Pure JS, no DOM/three.
//
//   generate({ilvl, rarity?, slot?, type?, base?, cls?, magicFind?, rarityMult?, legendaryId?,
//             uniqueId?, rng}) → item
//   rollRarity({magicFind, rarityMult, rng}) → 'common'|'magic'|'rare'|'legendary'|'unique'
//   fromBase(baseId, opts) → item of that exact base (starting gear, quest rewards, dev panel)
//   rerollAffix(item, index, rng, {cls}) → NEW item with one affix rerolled (blacksmith)
//   gamble(slotOrType, ilvl, rng, {cls}) → item with gamble rarity odds
// Re-exported helpers: describe/compare (tooltip.js), itemStats/itemPower (itemStats.js),
// sellValue/buyValue/repairCost/salvage/rerollCost/gambleCost (economy.js).
//
// rng: any {next(): [0,1)} (pass the game's seeded Rng for determinism). Generated content is a
// pure function of (options, rng stream); only `uid` uses the clock so saved items never collide.

import {
  BASES, BASE_BY_ID, TYPES, SLOT_WEIGHTS, typesForSlot, basesForIlvl, ilvlCurve, WEAPON_TYPES,
  ONE_HANDED, TWO_HANDED,
} from '../data/items/bases.js';
import { AFFIXES, AFFIX_BY_ID, AFFIX_LIMITS, affixAllowed, tiersAt } from '../data/items/affixes.js';
import { LEGENDARIES, LEGENDARY_BY_ID, legendariesFor } from '../data/items/legendaries.js';
import { UNIQUES, UNIQUE_BY_ID } from '../data/items/uniques.js';
import { CLASSES } from '../data/classes.js';
import { GAMBLE_ODDS } from '../data/economy.js';
import { rareName } from './names.js';
import { toRng, pick, weightedPick } from './prng.js';
import { itemValue } from './economy.js';
import { PARTS, SETS, paletteDye } from '../data/hero/parts.js';

/** Warm ember tints for legendaries without an authored tint (multiplies the base mesh colours). */
const LEGENDARY_TINTS = ['#f0a070', '#e88a5c', '#f4b47a', '#d8785a', '#eaa088'];

export * from './itemStats.js';
export * from './economy.js';
export { describe, compare } from './tooltip.js';
export { makeRng } from './prng.js';

/** Rarity order and display data (colours per ARCHITECTURE §10). */
export const RARITIES = ['common', 'magic', 'rare', 'legendary', 'unique'];
export const RARITY = {
  common: { id: 'common', name: 'Common', color: '#d6d2c8', order: 0, beam: false },
  magic: { id: 'magic', name: 'Magic', color: '#6f8dff', order: 1, beam: false },
  rare: { id: 'rare', name: 'Rare', color: '#ffd54a', order: 2, beam: true },
  legendary: { id: 'legendary', name: 'Legendary', color: '#ff8a2a', order: 3, beam: true },
  unique: { id: 'unique', name: 'Unique', color: '#d9b46a', order: 4, beam: true },
};

/** Base rarity odds of a dropped item at MF 0 (DESIGN §8); the rest are common. */
export const BASE_RARITY_ODDS = { magic: 0.40, rare: 0.12, legendary: 0.01, unique: 0.003 };

/** Magic find with diminishing returns above 100 %. */
export function effectiveMagicFind(mf = 0) {
  mf = Math.max(0, mf);
  return mf <= 100 ? mf : 100 + (mf - 100) * 0.5;
}

/**
 * Rarity odds for a drop. rarityMult: rank multiplier (champion 2, elites 4) applied with MF to
 * rare/legendary/unique; magic keeps its share of what remains.
 */
export function rarityOdds({ magicFind = 0, rarityMult = 1 } = {}) {
  const m = Math.max(0, rarityMult) * (1 + effectiveMagicFind(magicFind) / 100);
  let unique = BASE_RARITY_ODDS.unique * m;
  let legendary = BASE_RARITY_ODDS.legendary * m;
  let rare = Math.min(0.6, BASE_RARITY_ODDS.rare * m);
  const top = unique + legendary + rare;
  if (top > 0.85) { const k = 0.85 / top; unique *= k; legendary *= k; rare *= k; }
  const magic = Math.min(BASE_RARITY_ODDS.magic, 1 - (unique + legendary + rare));
  return { common: Math.max(0, 1 - unique - legendary - rare - magic), magic, rare, legendary, unique };
}

/** Roll a rarity. */
export function rollRarity({ magicFind = 0, rarityMult = 1, rng } = {}) {
  return rarityFromOdds(rarityOdds({ magicFind, rarityMult }), toRng(rng));
}

function rarityFromOdds(odds, rng) {
  let r = rng.next();
  for (const k of ['unique', 'legendary', 'rare', 'magic']) {
    r -= odds[k] || 0;
    if (r < 0) return k;
  }
  return 'common';
}

// ── uid ────────────────────────────────────────────────────────────────────
let uidCounter = Math.floor(Math.random() * 1000);
/** New unique item id (clock + counter + cosmetic random; does NOT consume the item rng). */
export function newUid() {
  uidCounter = (uidCounter + 1) % 1679616;
  return 'i' + Date.now().toString(36) + uidCounter.toString(36).padStart(4, '0')
    + Math.floor(Math.random() * 1296).toString(36).padStart(2, '0');
}

/** Level requirement for an item level (DESIGN §8): min(30, ilvl − 1), at least 1. */
export function reqLevelFor(ilvl) {
  return Math.max(1, Math.min(30, ilvl - 1));
}

const clampIlvl = (v) => Math.max(1, Math.min(99, Math.round(Number(v) || 1)));

// ── type / base selection ─────────────────────────────────────────────────
function typeWeight(type, cls) {
  if (!cls || !CLASSES[cls]) return 1;
  return CLASSES[cls].weaponAffinity.includes(type) ? 4 : 1;
}

/** Pick an item type for a slot (weapon types weighted by class affinity). */
export function pickType(slot, rng, cls) {
  const types = typesForSlot(slot);
  if (types.length === 1) return types[0];
  return weightedPick(rng, types, (t) => typeWeight(t, cls));
}

/** Pick a slot by drop weights. */
export function pickSlot(rng) {
  return weightedPick(rng, Object.keys(SLOT_WEIGHTS), (s) => SLOT_WEIGHTS[s]);
}

/** Resolve a family id ('weapon1h' | 'weapon2h' | slot | type) to a concrete type. */
function resolveType({ type, slot, base }, rng, cls) {
  if (base && BASE_BY_ID[base]) return BASE_BY_ID[base].type;
  if (type === 'weapon1h') return weightedPick(rng, ONE_HANDED, (t) => typeWeight(t, cls));
  if (type === 'weapon2h') return weightedPick(rng, TWO_HANDED, (t) => typeWeight(t, cls));
  if (type && TYPES[type]) return type;
  if (type && !TYPES[type]) slot = type; // allow passing a slot as type
  if (slot === 'weapon1h' || slot === 'weapon2h') return resolveType({ type: slot }, rng, cls);
  if (slot && typesForSlot(slot).length) return pickType(slot, rng, cls);
  return pickType(pickSlot(rng), rng, cls);
}

function pickBase(type, ilvl, rng) {
  const cands = basesForIlvl(type, ilvl);
  const maxTier = Math.max(...cands.map((b) => b.tier));
  return weightedPick(rng, cands, (b) => (b.tier === maxTier ? 2 : 1));
}

// ── affix rolling ──────────────────────────────────────────────────────────
function quantize(rng, min, max, step) {
  if (max <= min) return Math.round(Math.min(min, max) * 100) / 100;
  const steps = Math.round((max - min) / step);
  const k = Math.min(steps, Math.floor(rng.next() * (steps + 1)));
  return Math.round((min + k * step) * 100) / 100;
}

/**
 * Roll a value for an affix at an item level.
 * mode 'normal': best available tier 65 %, one lower 25 %, two lower 10 %.
 * mode 'best' (legendary): best 80 %, one lower 20 %. mode 'unique': best tier, upper half.
 */
export function rollAffix(affix, ilvl, rng, mode = 'normal') {
  let avail = tiersAt(affix, ilvl);
  if (!avail.length) avail = [affix.tiers[0]];
  const top = avail.length - 1;
  let ti = top;
  if (mode === 'normal') {
    const r = rng.next();
    ti = r < 0.65 ? top : r < 0.9 ? top - 1 : top - 2;
  } else if (mode === 'best') {
    ti = rng.next() < 0.8 ? top : top - 1;
  }
  ti = Math.max(0, ti);
  const t = affix.tiers[ti];
  let lo = t.min;
  if (mode === 'unique') lo = t.min + (t.max - t.min) / 2;
  const step = affix.step || 1;
  lo = Math.ceil(lo / step - 1e-9) * step;
  const value = quantize(rng, lo, t.max, step);
  return { id: affix.id, value, tier: ti };
}

/** Affixes that can still roll on `item` for a kind, honouring slot, class, ilvl and groups. */
export function affixCandidates(item, kind, cls, exclude = []) {
  const usedGroups = new Set(item.affixes.map((a) => AFFIX_BY_ID[a.id]?.group));
  return AFFIXES.filter((a) => a.kind === kind
    && !exclude.includes(a.id)
    && !usedGroups.has(a.group)
    && affixAllowed(a, item.slot, item.type, cls)
    && a.tiers[0].ilvl <= item.ilvl);
}

function countKinds(item) {
  let prefix = 0, suffix = 0;
  for (const a of item.affixes) {
    if (AFFIX_BY_ID[a.id]?.kind === 'prefix') prefix++; else suffix++;
  }
  return { prefix, suffix };
}

function addRandomAffixes(item, count, rng, cls, mode) {
  const lim = AFFIX_LIMITS[item.rarity];
  for (let i = 0; i < count; i++) {
    const c = countKinds(item);
    const kinds = [];
    if (c.prefix < lim.prefix) kinds.push('prefix');
    if (c.suffix < lim.suffix) kinds.push('suffix');
    if (!kinds.length) break;
    let kind = kinds.length === 2 ? (rng.next() < 0.5 ? 'prefix' : 'suffix') : kinds[0];
    let pool = affixCandidates(item, kind, cls);
    if (!pool.length && kinds.length === 2) {
      kind = kind === 'prefix' ? 'suffix' : 'prefix';
      pool = affixCandidates(item, kind, cls);
    }
    if (!pool.length) break;
    const def = weightedPick(rng, pool, (a) => a.weight);
    item.affixes.push(rollAffix(def, item.ilvl, rng, mode));
  }
  // prefixes first, then suffixes (stable display order)
  item.affixes.sort((a, b) => (AFFIX_BY_ID[a.id].kind === 'prefix' ? 0 : 1) - (AFFIX_BY_ID[b.id].kind === 'prefix' ? 0 : 1));
}

function magicName(item, baseName) {
  let pre = '', suf = '';
  for (const a of item.affixes) {
    const def = AFFIX_BY_ID[a.id];
    const n = def.tiers[a.tier]?.name || def.tiers[0].name;
    if (def.kind === 'prefix' && !pre) pre = n;
    if (def.kind === 'suffix' && !suf) suf = n;
  }
  return [pre, baseName, suf].filter(Boolean).join(' ');
}

// ── item assembly ──────────────────────────────────────────────────────────
function makeBaseItem(base, ilvl, rarity, rng) {
  const curve = ilvlCurve(ilvl);
  const quality = 0.92 + 0.16 * rng.next(); // ±8 % base roll so two drops of one base differ
  const item = {
    uid: newUid(),
    base: base.id,
    slot: base.slot,
    type: base.type,
    hands: base.hands,
    rarity,
    name: base.name,
    baseName: base.name,
    ilvl,
    reqLevel: reqLevelFor(ilvl),
    w: base.w,
    h: base.h,
  };
  if (base.slot === 'weapon') {
    item.dmgMin = Math.max(1, Math.round(base.dmgMin * curve * quality));
    item.dmgMax = Math.max(item.dmgMin + 1, Math.round(base.dmgMax * curve * quality));
    item.aps = base.aps;
  }
  if (base.armor) item.armor = Math.max(1, Math.round(base.armor * curve * quality));
  if (base.blockChance) item.blockChance = base.blockChance;
  item.implicits = base.implicits.map((im) => ({ stat: im.stat, value: im.value }));
  item.affixes = [];
  item.legendary = null;
  item.durability = base.durability;
  item.maxDurability = base.durability;
  item.visual = { model: base.model, tint: pick(rng, base.tints) };
  // Helden-Teil: einen Farbklang seines Satzes würfeln (die Färbung trägt der Gegenstand selbst)
  const part = PARTS[base.model];
  if (part) {
    const n = SETS[part.set]?.palettes?.length || 0;
    const dye = n ? paletteDye(base.model, Math.floor(rng.next() * n)) : null;
    item.visual = dye ? { model: base.model, dye } : { model: base.model };
  }
  item.value = 0;
  return item;
}

function finish(item) {
  item.value = itemValue(item);
  return item;
}

function pickUnique(type, slot, ilvl, cls, rng) {
  let pool = UNIQUES.filter((u) => u.minLevel <= ilvl);
  if (type) pool = pool.filter((u) => BASE_BY_ID[u.base].type === type);
  else if (slot === 'weapon1h' || slot === 'weapon2h') {
    const hands = slot === 'weapon1h' ? 1 : 2;
    pool = pool.filter((u) => BASE_BY_ID[u.base].slot === 'weapon' && BASE_BY_ID[u.base].hands === hands);
  } else if (slot) pool = pool.filter((u) => BASE_BY_ID[u.base].slot === slot);
  if (cls) {
    const fit = pool.filter((u) => !u.cls || u.cls === cls);
    if (fit.length) pool = fit;
  }
  return pool.length ? pick(rng, pool) : null;
}

/** Build a unique item (affix values scale with ilvl). */
export function makeUnique(u, ilvl, rng) {
  rng = toRng(rng);
  ilvl = Math.max(clampIlvl(ilvl), u.minLevel);
  const base = BASE_BY_ID[u.base];
  const item = makeBaseItem(base, ilvl, 'unique', rng);
  for (const id of u.affixes) item.affixes.push(rollAffix(AFFIX_BY_ID[id], ilvl, rng, 'unique'));
  item.name = u.name;
  item.legendary = { id: u.id, mod: u.mod, name: u.name, lore: u.lore, describe: u.describe, cls: u.cls, unique: true };
  if (u.tint) item.visual.tint = u.tint;
  return finish(item);
}

/**
 * Generate an item.
 * @param {object} o
 * @param {number} o.ilvl item level (monster level + difficulty bonus)
 * @param {string} [o.rarity] force rarity; otherwise rolled with magicFind/rarityMult
 * @param {string} [o.slot] equipment slot, or 'weapon1h' / 'weapon2h'
 * @param {string} [o.type] item type (sword1h…amulet)
 * @param {string} [o.base] exact base id
 * @param {string} [o.cls] class for smart loot (weapon affinity, class affixes, legendaries)
 * @param {number} [o.magicFind] percent
 * @param {number} [o.rarityMult] rank multiplier (champion 2, rare/boss 4)
 * @param {string} [o.legendaryId] force a specific legendary
 * @param {string} [o.uniqueId] force a specific unique
 * @param {{next():number}} [o.rng]
 */
export function generate(o = {}) {
  const rng = toRng(o.rng);
  const ilvl = clampIlvl(o.ilvl ?? 1);
  const cls = o.cls && CLASSES[o.cls] ? o.cls : null;

  if (o.uniqueId && UNIQUE_BY_ID[o.uniqueId]) return makeUnique(UNIQUE_BY_ID[o.uniqueId], ilvl, rng);

  let rarity = o.legendaryId ? 'legendary'
    : (o.rarity && RARITY[o.rarity] ? o.rarity : rollRarity({ magicFind: o.magicFind, rarityMult: o.rarityMult, rng }));

  let type = null;
  if (rarity === 'unique') {
    const wantType = o.base ? BASE_BY_ID[o.base]?.type : (o.type && TYPES[o.type] ? o.type : null);
    const wantSlot = !wantType ? (o.slot || (o.type && !TYPES[o.type] ? o.type : null)) : null;
    const u = pickUnique(wantType, wantSlot, ilvl, cls, rng);
    if (u) return makeUnique(u, ilvl, rng);
    rarity = 'legendary'; // no unique fits this slot/level → legendary instead
  }

  let leg = null;
  if (rarity === 'legendary') {
    if (o.legendaryId && LEGENDARY_BY_ID[o.legendaryId]) {
      leg = LEGENDARY_BY_ID[o.legendaryId];
    } else if (!o.type && !o.slot && !o.base) {
      // free choice: pick the effect first (smart loot), then a type it can be
      const pool = cls ? LEGENDARIES.filter((l) => !l.cls || l.cls === cls) : LEGENDARIES;
      leg = pick(rng, pool);
    } else {
      type = resolveType(o, rng, cls);
      const pool = legendariesFor(type, cls);
      leg = pool.length ? pick(rng, pool) : pick(rng, LEGENDARIES);
    }
    if (!type || !leg.slots.includes(type)) type = pick(rng, leg.slots);
  }
  if (!type) type = resolveType(o, rng, cls);

  const base = o.base && BASE_BY_ID[o.base] && BASE_BY_ID[o.base].type === type ? BASE_BY_ID[o.base] : pickBase(type, ilvl, rng);
  const item = makeBaseItem(base, ilvl, rarity, rng);

  if (rarity === 'magic') {
    addRandomAffixes(item, rng.next() < 0.5 ? 1 : 2, rng, cls, 'normal');
    item.name = magicName(item, base.name);
  } else if (rarity === 'rare') {
    const r = rng.next();
    addRandomAffixes(item, r < 0.45 ? 3 : r < 0.8 ? 4 : 5, rng, cls, 'normal');
    item.name = rareName(type, rng);
  } else if (rarity === 'legendary') {
    addRandomAffixes(item, 4, rng, cls || leg.cls, 'best');
    item.name = leg.name;
    item.legendary = { id: leg.id, mod: leg.mod, name: leg.name, lore: leg.lore, describe: leg.describe, cls: leg.cls, unique: false };
    if (leg.tint) item.visual.tint = leg.tint;
    else {
      // fix round: every legendary gets its own warm ember tint (hashed from its id) so it does not wear the exact look of
      // a common of the same base (the worn piece also smoulders — playerModel emissive — and its icon glows)
      let h = 0;
      for (const ch of String(leg.id)) h = (Math.imul(h, 31) + ch.charCodeAt(0)) >>> 0;
      item.visual.tint = LEGENDARY_TINTS[h % LEGENDARY_TINTS.length];
    }
  }
  return finish(item);
}

/** Item of an exact base (e.g. class starting gear): fromBase('sword1h_rusted', {ilvl: 1}). */
export function fromBase(baseId, o = {}) {
  const base = BASE_BY_ID[baseId];
  if (!base) throw new Error(`[items] unknown base '${baseId}'`);
  return generate({ ilvl: o.ilvl ?? base.minLevel, rarity: o.rarity || 'common', ...o, base: baseId, type: base.type });
}

/** Starting gear for a class as equipment {slot: item}. */
export function startingGear(cls, rng) {
  const c = CLASSES[cls] || CLASSES.ironclad;
  const out = {};
  for (const g of c.startingGear) out[g.slot] = fromBase(g.base, { ilvl: 1, rarity: 'common', rng });
  return out;
}

// ── blacksmith ─────────────────────────────────────────────────────────────
/** Can the blacksmith reroll this affix? (magic/rare/legendary with affixes; uniques are fixed) */
export function canReroll(item, index = 0) {
  return !!item && ['magic', 'rare', 'legendary'].includes(item.rarity)
    && Array.isArray(item.affixes) && index >= 0 && index < item.affixes.length;
}

/**
 * Reroll affix `index` into a different affix of the same kind (prefix ↔ prefix), rolled at the
 * item's ilvl. Returns a NEW item (same uid, other affixes untouched) or null if not allowed.
 * Magic items are renamed to match their new affix.
 */
export function rerollAffix(item, index, rng, o = {}) {
  if (!canReroll(item, index)) return null;
  rng = toRng(rng);
  const next = JSON.parse(JSON.stringify(item));
  const old = next.affixes[index];
  const def = AFFIX_BY_ID[old.id];
  const others = { ...next, affixes: next.affixes.filter((_, i) => i !== index) };
  const cls = o.cls || (item.legendary && item.legendary.cls) || null;
  let pool = affixCandidates(others, def.kind, cls, [old.id]);
  if (!pool.length) pool = affixCandidates(others, def.kind, cls);
  if (!pool.length) pool = [def];
  const nd = weightedPick(rng, pool, (a) => a.weight);
  next.affixes[index] = rollAffix(nd, next.ilvl, rng, item.rarity === 'legendary' ? 'best' : 'normal');
  if (next.rarity === 'magic') next.name = magicName(next, next.baseName || BASE_BY_ID[next.base]?.name || next.name);
  next.value = itemValue(next);
  return next;
}

// ── gambling ───────────────────────────────────────────────────────────────
/**
 * Gamble an unknown item of a slot/type family ('weapon1h', 'weapon2h', 'helm', 'ring', …)
 * at item level `ilvl`. Odds: GAMBLE_ODDS (no commons, 6 % legendary, 2 % unique).
 */
export function gamble(slotOrType, ilvl, rng, o = {}) {
  rng = toRng(rng);
  const rarity = rarityFromOdds({ magic: GAMBLE_ODDS.magic, rare: GAMBLE_ODDS.rare, legendary: GAMBLE_ODDS.legendary, unique: GAMBLE_ODDS.unique }, rng);
  const fam = slotOrType || 'weapon1h';
  const spec = TYPES[fam] ? { type: fam } : { slot: fam };
  return generate({ ...spec, ilvl, rarity: rarity === 'common' ? 'magic' : rarity, cls: o.cls, rng });
}

// ── misc helpers used by tests / UI ───────────────────────────────────────
/** Every base, affix, legendary and unique id (dev panel lists). */
export const CATALOG = {
  bases: BASES.map((b) => b.id),
  affixes: AFFIXES.map((a) => a.id),
  legendaries: LEGENDARIES.map((l) => l.id),
  uniques: UNIQUES.map((u) => u.id),
  weaponTypes: WEAPON_TYPES,
};

/** Display label of an item's type ("Two-Handed Sword"). */
export function typeLabel(item) {
  return TYPES[item.type]?.label || item.type;
}

/** Validate an item object's shape (used by tests and save migration). Returns [] if valid. */
export function validateItem(item) {
  const errs = [];
  const req = ['uid', 'base', 'slot', 'type', 'rarity', 'name', 'ilvl', 'reqLevel', 'w', 'h', 'affixes', 'visual', 'value'];
  for (const k of req) if (item[k] === undefined || item[k] === null) errs.push(`missing ${k}`);
  if (!BASE_BY_ID[item.base]) errs.push(`unknown base ${item.base}`);
  if (!RARITY[item.rarity]) errs.push(`bad rarity ${item.rarity}`);
  for (const a of item.affixes || []) if (!AFFIX_BY_ID[a.id]) errs.push(`unknown affix ${a.id}`);
  if ((item.rarity === 'legendary' || item.rarity === 'unique') && !item.legendary) errs.push('legendary info missing');
  return errs;
}
