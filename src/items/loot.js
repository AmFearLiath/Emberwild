// Drop rolls (Brief #49, #50, #69, #79, DESIGN §8). Pure JS: decides WHAT drops; the ground-loot
// system (G.loot) spawns the 3D objects, beams and sounds.
//
//   rollDrops({rank, level, difficulty, magicFind, goldFind, cls, rng}) → Drop[]
//   rollChest({kind: 'normal'|'ornate'|'cursed', level, …}) → Drop[]
//   rollDestructible({level, …}) → Drop[]      (barrels, urns, crates: low chance)
//   rollFirstHorde({level, cls, rng}) → Drop[]  (guaranteed magic + rare for the opening horde)
//   rollQuestReward({rarity, slot, type, level, …}) → Drop[]
// Drop = {kind:'item', item} | {kind:'gold', amount} | {kind:'potion'} | {kind:'orb'}
//
// rank: 'normal' | 'champion' | 'rare' | 'miniboss' | 'boss' | 'guardian' (rift guardian).
// level = monster/area level; item level = level + difficulty.ilvlBonus.

import { generate, RARITY } from './itemGen.js';
import { getDifficulty } from '../data/difficulty.js';
import { toRng, randInt, chance, randFloat, pick } from './prng.js';
import { CLASSES } from '../data/classes.js';

/**
 * Beute wächst mit dem Fortschritt: Anteil der seltenen/legendären Chancen nach Gegnerstufe.
 * Anfangs überwiegen gewöhnliche und magische Funde, ab Stufe 15 gilt die volle Chance.
 * Feste Belohnungen (Endgegner, Aufträge, erste Horde, Truhen mit Zusage) bleiben unberührt.
 */
export const PROGRESS_ODDS = [[1, 0.3], [4, 0.45], [8, 0.7], [12, 0.9], [15, 1]];
export function progressOdds(level) {
  const T = PROGRESS_ODDS;
  if (level <= T[0][0]) return T[0][1];
  for (let i = 1; i < T.length; i++) if (level <= T[i][0]) { const [a, x] = T[i - 1], [b, y] = T[i]; return x + (y - x) * (level - a) / (b - a); }
  return 1;
}

/**
 * Per-rank drop table. itemChance per roll; rarityMult multiplies rare+ odds (elites ×4,
 * champions ×2); guaranteed: rarities always dropped; gold: chance, multiplier, pile count.
 */
export const RANK_LOOT = {
  normal: { itemRolls: 1, itemChance: 0.12, rarityMult: 1, goldChance: 0.35, goldMult: 1, goldPiles: [1, 1], potion: 0.05, orb: 0.10, scroll: 0.05 },
  champion: { itemRolls: 2, itemChance: 0.5, rarityMult: 2,   // fix round: 0.35 → 0.5 (a blue pack paid ~0.5 items per champion)
              goldChance: 0.8, goldMult: 2.5, goldPiles: [1, 2], potion: 0.12, orb: 0.3, scroll: 0.15 },
  rare: { itemRolls: 3, itemChance: 0.5, rarityMult: 4, guaranteed: ['rare'], goldChance: 1, goldMult: 4, goldPiles: [2, 3], potion: 0.25, orb: 0.5, scroll: 0.35 },
  miniboss: { itemRolls: 4, itemChance: 0.75, rarityMult: 4, guaranteed: ['rare', 'rare'], legendaryChance: 0.2, goldChance: 1, goldMult: 10, goldPiles: [4, 6], potion: 1, orb: 1, orbs: [2, 3], scroll: 0.75, scrolls: [1, 2] },
  boss: {
    itemRolls: 0, itemChance: 0, rarityMult: 4,
    guaranteed: ['legendary'], uniqueChance: 0.25, extraLegendaryChance: 0.15,
    rares: [3, 6], magics: [4, 8],
    goldChance: 1, goldMult: 40, goldPiles: [8, 14], potion: 1, potions: [2, 3], orb: 1, orbs: [3, 5], scroll: 1, scrolls: [1, 2],
  },
  guardian: {
    itemRolls: 0, itemChance: 0, rarityMult: 4,
    guaranteed: ['legendary'], uniqueChance: 0.15,
    rares: [2, 4], magics: [3, 6],
    goldChance: 1, goldMult: 25, goldPiles: [6, 10], potion: 1, potions: [1, 2], orb: 1, orbs: [2, 4], scroll: 1, scrolls: [1, 2],
  },
};

/** Chest kinds (Brief #20). `ambush` describes the cursed-chest ambush for the world system. */
export const CHESTS = {
  normal: { items: [1, 2], itemChanceExtra: 0.5, rarityMult: 1.5, goldPiles: [1, 2], goldMult: 1.5, potion: 0.3, scroll: 0.25 },
  ornate: { items: [2, 4], itemChanceExtra: 1, rarityMult: 3, guaranteed: ['rare'], goldPiles: [2, 4], goldMult: 3, potion: 0.5, scroll: 0.5 },
  cursed: {
    items: [3, 5], itemChanceExtra: 1, rarityMult: 4, guaranteed: ['rare', 'magic'], legendaryChance: 0.08,
    goldPiles: [3, 5], goldMult: 4, potion: 0.6, scroll: 0.75,
    ambush: { waves: 2, perWave: [10, 16], champions: 1, delay: 1.2, text: 'The chest was a lure. Something wakes.' },
  },
};

/** Destructible props: small chance of something. */
export const DESTRUCTIBLE = { goldChance: 0.12, goldMult: 0.5, itemChance: 0.03, rarityMult: 0.8, potion: 0.02, orb: 0.03, scroll: 0.025 };

/** Gold for one pile. */
export function goldAmount(level, mult, rng, goldFind = 0, difficulty = 'normal') {
  const d = getDifficulty(difficulty);
  const base = (4 + Math.max(1, level) * 1.6) * randFloat(rng, 0.7, 1.3);
  return Math.max(1, Math.round(base * mult * d.goldMult * Math.max(0.1, 1 + goldFind / 100)));
}

function ctxFrom(o) {
  const rng = toRng(o.rng);
  const d = getDifficulty(o.difficulty);
  const level = Math.max(1, Math.round(o.level || 1));
  const smart = o.smartLoot ?? 0.75;
  const cls = o.cls && CLASSES[o.cls] ? o.cls : null;
  return {
    rng, d, level, progress: d.index > 0 ? 1 : progressOdds(level),
    ilvl: Math.min(99, level + d.ilvlBonus + (o.ilvlBonus || 0)),
    mf: Math.max(0, (o.magicFind || 0) + d.mf),
    goldFind: o.goldFind || 0,
    // smart loot: most drops are rolled for the player's class
    clsFor: () => (cls && rng.next() < smart ? cls : null),
  };
}

function itemDrop(c, spec) {
  if (spec.rarityMult) spec = { ...spec, rarityMult: spec.rarityMult * c.progress };
  return { kind: 'item', item: generate({ ilvl: c.ilvl, magicFind: c.mf, cls: c.clsFor(), rng: c.rng, ...spec }) };
}

function goldDrops(c, piles, mult, out) {
  const n = Array.isArray(piles) ? randInt(c.rng, piles[0], piles[1]) : piles;
  for (let i = 0; i < n; i++) out.push({ kind: 'gold', amount: goldAmount(c.level, mult / Math.max(1, n) * (n > 1 ? 1.6 : 1), c.rng, c.goldFind, c.d) });
}

function count(c, v) {
  return Array.isArray(v) ? randInt(c.rng, v[0], v[1]) : (v || 0);
}

/**
 * Roll the drops of a killed monster.
 * @param {object} o
 * @param {'normal'|'champion'|'rare'|'miniboss'|'boss'|'guardian'} [o.rank]
 * @param {number} o.level monster level
 * @param {string|number} [o.difficulty]
 * @param {number} [o.magicFind] player MF %
 * @param {number} [o.goldFind] player gold find %
 * @param {string} [o.cls] player class (smart loot)
 * @param {number} [o.itemChanceMult] multiplies the rank's item chance (first-minute horde)
 * @param {{next():number}} [o.rng]
 */
export function rollDrops(o = {}) {
  const c = ctxFrom(o);
  const t = RANK_LOOT[o.rank] || RANK_LOOT.normal;
  const out = [];
  const rng = c.rng;

  // ein benannter Elite-Gegner lässt immer etwas Gutes fallen; unter Stufe 8 ist das öfter ein magischer Fund
  for (const r of t.guaranteed || []) out.push(itemDrop(c, { rarity: r === 'rare' && o.rank === 'rare' && !chance(rng, c.progress) ? 'magic' : r }));
  if (t.uniqueChance && chance(rng, t.uniqueChance)) out.push(itemDrop(c, { rarity: 'unique' }));
  if (t.extraLegendaryChance && chance(rng, t.extraLegendaryChance)) out.push(itemDrop(c, { rarity: 'legendary' }));
  if (t.legendaryChance && chance(rng, t.legendaryChance * c.progress)) out.push(itemDrop(c, { rarity: 'legendary' }));
  for (let i = count(c, t.rares); i > 0; i--) out.push(itemDrop(c, { rarity: 'rare' }));
  for (let i = count(c, t.magics); i > 0; i--) out.push(itemDrop(c, { rarity: 'magic' }));
  // o.itemChanceMult (pass 3): the loot system raises the item chance of special kills (the first-minute horde)
  const ic = Math.min(1, t.itemChance * (o.itemChanceMult > 0 ? o.itemChanceMult : 1));
  for (let i = 0; i < t.itemRolls; i++) {
    if (chance(rng, ic)) out.push(itemDrop(c, { rarityMult: t.rarityMult }));
  }
  if (chance(rng, t.goldChance)) goldDrops(c, t.goldPiles, t.goldMult, out);
  if (chance(rng, t.potion)) for (let i = Math.max(1, count(c, t.potions)); i > 0; i--) out.push({ kind: 'potion' });
  if (chance(rng, t.orb)) for (let i = Math.max(1, count(c, t.orbs)); i > 0; i--) out.push({ kind: 'orb' });
  if (chance(rng, t.scroll)) for (let i = Math.max(1, count(c, t.scrolls)); i > 0; i--) out.push({ kind: 'scroll' });
  return out;
}

/** Roll the contents of a chest. Cursed chests: spawn CHESTS.cursed.ambush first, then drop. */
export function rollChest(o = {}) {
  const c = ctxFrom(o);
  const t = CHESTS[o.kind] || CHESTS.normal;
  const out = [];
  for (const r of t.guaranteed || []) out.push(itemDrop(c, { rarity: r }));
  if (t.legendaryChance && chance(c.rng, t.legendaryChance * c.progress)) out.push(itemDrop(c, { rarity: 'legendary' }));
  const n = count(c, t.items);
  for (let i = 0; i < n; i++) {
    if (i === 0 || chance(c.rng, t.itemChanceExtra)) out.push(itemDrop(c, { rarityMult: t.rarityMult }));
  }
  goldDrops(c, t.goldPiles, t.goldMult, out);
  if (chance(c.rng, t.potion)) out.push({ kind: 'potion' });
  if (chance(c.rng, t.scroll)) out.push({ kind: 'scroll' });
  return out;
}

/** Roll what a broken barrel / crate / urn / bone pile drops (usually nothing). */
export function rollDestructible(o = {}) {
  const c = ctxFrom(o);
  const t = DESTRUCTIBLE;
  const out = [];
  if (chance(c.rng, t.goldChance)) out.push({ kind: 'gold', amount: goldAmount(c.level, t.goldMult, c.rng, c.goldFind, c.d) });
  if (chance(c.rng, t.itemChance)) out.push(itemDrop(c, { rarityMult: t.rarityMult }));
  if (chance(c.rng, t.potion)) out.push({ kind: 'potion' });
  if (chance(c.rng, t.orb)) out.push({ kind: 'orb' });
  if (chance(c.rng, t.scroll)) out.push({ kind: 'scroll' });
  return out;
}

/**
 * The opening horde's guaranteed reward (DESIGN §14): a magic weapon the class can use and a rare
 * armour piece, plus a fat gold pile. Call once when the first horde is cleared.
 */
export function rollFirstHorde(o = {}) {
  const c = ctxFrom({ ...o, smartLoot: 1 });
  const level = Math.max(2, c.level);
  const cls = o.cls && CLASSES[o.cls] ? o.cls : 'ironclad';
  const affinity = CLASSES[cls].weaponAffinity.filter((t) => t !== 'shield');
  const out = [
    { kind: 'item', item: generate({ ilvl: level, rarity: 'magic', type: pick(c.rng, affinity), cls, rng: c.rng }) },
    { kind: 'item', item: generate({ ilvl: level, rarity: 'rare', slot: pick(c.rng, ['chest', 'legs', 'helm', 'gloves', 'boots', 'shoulders']), cls, rng: c.rng }) },
    { kind: 'gold', amount: goldAmount(level, 6, c.rng, c.goldFind, c.d) },
    { kind: 'potion' },
    { kind: 'scroll' },
  ];
  return out;
}

/** Quest reward drop(s): spec = {rarity, slot?, type?} from src/data/text/quests.js rewards.item. */
export function rollQuestReward(o = {}) {
  const c = ctxFrom({ ...o, smartLoot: 1 });
  const spec = { rarity: o.rarity || 'rare' };
  if (o.slot) spec.slot = o.slot;
  if (o.type) spec.type = o.type;
  return [{ kind: 'item', item: generate({ ilvl: c.ilvl, cls: o.cls, rng: c.rng, ...spec }) }];
}

/** True if any drop in the list is legendary or unique (triggers stinger + slow-mo). */
export function hasLegendary(drops) {
  return drops.some((d) => d.kind === 'item' && (d.item.rarity === 'legendary' || d.item.rarity === 'unique'));
}

/** Best rarity among drops ('common' if none) — handy for choosing the drop sound. */
export function bestRarity(drops) {
  let best = 'common';
  for (const d of drops) {
    if (d.kind === 'item' && RARITY[d.item.rarity].order > RARITY[best].order) best = d.item.rarity;
  }
  return best;
}
