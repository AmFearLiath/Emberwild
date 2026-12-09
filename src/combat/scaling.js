// Monster / hero damage scaling (Brief #90, #115; pass-2 contract "Scaling"). Pure JS (also runs in Node:
// tools/test/combat/ttk.mjs checks the time-to-kill targets against generated gear).
//
// Monster life follows the same curve as hero damage with the gear the hero can have (GEAR below: starter gear until the
// loot pass, then level-appropriate found gear), so "a ghoul dies to 1–2 Sunder hits" holds at level 1 and at level 30
// (verified by tools/test/combat/ttk.mjs). Monster damage follows the hero's effective life (life growth × armor).
import { G } from '../core/G.js';
import { ilvlCurve } from '../data/items/bases.js';
import { gearPower } from '../items/itemStats.js';
import { getDifficulty } from '../data/difficulty.js';
import { baseMonsterXp, RANK_XP } from '../data/progression.js';

/** Rank multipliers (contract): champion hp×4 dmg×1.5, rare hp×7 dmg×1.8, mini-boss hp×25 dmg×2. */
export const RANK = {
  normal: { hp: 1, dmg: 1 },
  champion: { hp: 4, dmg: 1.5 },
  rare: { hp: 7, dmg: 1.8 },
  miniboss: { hp: 25, dmg: 2 },
  boss: { hp: 80, dmg: 2.2 },
  guardian: { hp: 60, dmg: 2 },
};

/** Health-orb drop chance per rank on kill (DESIGN §8: 10 % normal) and orb count for big ranks. */
export const ORB_CHANCE = { normal: 0.10, champion: 0.3, rare: 0.5, miniboss: 1, boss: 1, guardian: 1 };
export const ORB_COUNT = { miniboss: [2, 3], boss: [3, 5], guardian: [2, 4] };

/** Life of a normal monster with hpMul 1 at level 1 (an Ash-ghoul; ≈ 1.3 reference Sunder hits). */
export const HP_BASE = 9;
/** Damage of a standard monster hit (dmgMul 1) at level 1, before the hero's armor/resist. */
export const DMG_BASE = 6;
/**
 * Suggested type multipliers for the monster table (guidance, the monster builder owns types.js):
 * hpMul ghoul 1 · knight 3.2 (+ armorMul 1) · archer 0.9 · imp 0.8 · shieldbearer 3 · bloater 1.6 · burrower 2.2 ·
 * mini-boss ≈ 1.3 (× rank 25 ≈ 40 Sunder hits); dmgMul ghoul 0.55 · knight 1.6 · archer 0.8 · imp 1 · bloater 2.5.
 */
export const REFERENCE = { sunderPct: 160 };

/**
 * Which gear the curves assume (Brief "GAME FEEL FIRST … big packs must explode under a single skill").
 *   'starter' — the gear a hero can actually have before the loot pass exists: the class starter weapon for the whole
 *               career, so monster life grows only with what LEVELS give the hero (class dmgPct growth, +3 %/level for
 *               the Ironclad) and "a ghoul dies to 1–2 Sunder hits" holds at every level on starter gear;
 *   'found'   — level-appropriate found magic / rare gear (weapon ilvl curve × affix tiers × a gear ramp from level 3);
 *               the loot pass switches to it (`setGearMode('found')`) once equipment really drops, re-checked by
 *               tools/test/combat/ttk.mjs --found.
 * Monster life/damage is fixed at spawn, so a switch applies to monsters spawned afterwards.
 */
export const GEAR = { mode: 'found' };   // pass 3: loot is live — the curves assume the gear a hero finds and equips
export function setGearMode(mode) { GEAR.mode = mode === 'found' ? 'found' : 'starter'; return GEAR.mode; }

/**
 * Expected equipped item power (items/itemStats.js gearPower: mean over 11 positions) of a hero at a level who equips
 * the upgrades that drop (tools/test/balance/sim.mjs, median of 16 seeds per class: L3 9 · L5 27 · L8 60 · L10 83 ·
 * L13 118): ≈ item level × 10 at rarity factor ~1 for item level = level − 1 (DESIGN §8.1 "item power").
 */
export function expectedPower(level) { return Math.max(0, 10 * (Math.max(1, level) - 1)); }

let _gpFrame = -1, _gpVal = 0;
/** Equipped item power of the active character (gearPower; cached per frame). undefined without a character. */
export function heroGearPower() {
  const c = G.character;
  if (!c || !c.equipment) return undefined;
  const f = G.time ? G.time.frame : -2;
  if (f !== _gpFrame || f === -2) { _gpFrame = f; _gpVal = gearPower(c.equipment); }
  return _gpVal;
}

/**
 * Extra life multiplier of champion / rare elites on top of RANK: a starter weapon plinks a rare knight (×7 life,
 * armoured) for ~2 % per Sunder hit, so a rare fight ran 26–63 s of no visible progress; × 0.6 keeps rares the toughest
 * thing in a pack (≈ 25 Sunder hits on a rare knight) without the slog.
 *   'starter' mode: always × 0.6.
 *   'found' mode (pass 3): the crutch only remains while the hero's equipped item power (`power`, gearPower) is below the
 *   expected curve for the elite's level: × (0.6 + 0.4 · power / expectedPower(level)), capped at × 1 — a hero who equips
 *   what drops fights full-strength elites from ~level 8 (median power ≥ 85 % of the curve), one who ignores loot keeps
 *   the safety net. Without power/level information (tests, Node TTK tables): × 1.
 */
export const STARTER_ELITE_HP = 0.6;
export function eliteHpMul(rank, mode = GEAR.mode, power, level) {
  if (rank !== 'rare' && rank !== 'champion') return 1;
  if (mode !== 'found') return STARTER_ELITE_HP;
  const exp = expectedPower(level);
  if (!Number.isFinite(power) || !(exp > 0)) return 1;
  return STARTER_ELITE_HP + (1 - STARTER_ELITE_HP) * Math.max(0, Math.min(1, power / exp));
}

/** Expected hero damage growth relative to level 1 (see GEAR). */
export function hpCurve(level, mode = GEAR.mode) {
  const l = Math.max(1, level) - 1;
  if (mode !== 'found') return 1 + 0.03 * l;
  // found gear arrives over the first levels (the opening horde's magic weapon + rare armour at ~level 2): ramp to
  // × 2.1 by level 5 (pass 3: tools/test/balance/sim.mjs + the browser bot tools/test/balance/bot.mjs, a hero who wears the
  // ▲ upgrades — weapons by DPS, the rest by item power — lands at ghoul 1.1–1.3 / knight 5–6 Sunder hits; a level-2/3 hero
  // still mostly wears its starter weapon; gear power reaches the expected curve around level 6)
  const gearRamp = 1 + 1.1 * Math.min(1, l / 4);
  return ilvlCurve(level) * (1 + 0.032 * l) * (1 + 0.024 * l) * gearRamp;
}

/**
 * Growth of monster damage: tracks the hero's effective life (life growth × gear life × armor vs the attacker level).
 * Starter gear: life +26/level but a fixed starter armour that mitigates less against higher-level attackers → ≈ +13 %
 * per level keeps "standard hits survived" at ~30 → 24 from level 1 to 30.
 */
export function dmgCurve(level, mode = GEAR.mode) {
  const l = Math.max(1, level) - 1;
  if (mode !== 'found') return 1 + 0.13 * l;
  return 1 + 0.15 * l + 0.0016 * l * l;
}

function diffOf(difficulty) {
  if (difficulty === undefined || difficulty === null) difficulty = G.character?.difficulty || 'normal';
  return getDifficulty(difficulty);
}

/** Monster max life. Includes the difficulty multiplier (default: the current character's difficulty). */
export function monsterHp(level, hpMul = 1, difficulty, mode) {
  // 0.1 precision: starter-gear life values are small (a level-10 ghoul has ~11 HP), whole numbers would skew the
  // difficulty / rank ratios by up to 5 %
  return Math.max(1, Math.round(HP_BASE * hpCurve(level, mode) * hpMul * diffOf(difficulty).hpMult * 10) / 10);
}

/** Monster damage per standard hit. Includes the difficulty multiplier. */
export function monsterDmg(level, dmgMul = 1, difficulty, mode) {
  return Math.max(1, Math.round(DMG_BASE * dmgCurve(level, mode) * dmgMul * diffOf(difficulty).dmgMult * 10) / 10);
}

/** Monster armor (dr vs a same-level hero = mul / (mul + 5): knight mul 1 → 17 %). */
export function monsterArmor(level, armorMul = 0) {
  return Math.round(10 * Math.max(1, level) * armorMul);
}

/** Base XP of a kill (no difficulty / level difference — progression applies those). */
export function monsterXp(level, rank = 'normal') {
  return Math.max(1, Math.round(baseMonsterXp(level) * (RANK_XP[rank] ?? 1)));
}

/** Armor damage reduction against an attacker level (contract formula). */
export function armorDR(armor, attackerLevel) {
  if (!(armor > 0)) return 0;
  return armor / (armor + 50 * Math.max(1, attackerLevel || 1));
}

/**
 * One weapon hit of a hero-side caster in BASE damage (before % modifiers; combat.damage applies them).
 * pct 100 = one plain weapon hit. Uses caster.stats.dmgMin/dmgMax (weapon + flat damage).
 */
export function weaponHit(caster, pct = 100, rnd = Math.random) {
  const s = caster && caster.stats;
  let min, max;
  if (s && s.dmgMax > 0) { min = s.dmgMin; max = s.dmgMax; }
  else if (caster && caster.dmg > 0) { min = caster.dmg * 0.85; max = caster.dmg * 1.15; }
  else { min = 2; max = 3; }
  return (min + rnd() * (max - min)) * pct / 100;
}

/** Average weapon hit (same units as weaponHit). */
export function weaponAvg(caster, pct = 100) {
  const s = caster && caster.stats;
  if (s && s.dmgMax > 0) return (s.dmgMin + s.dmgMax) / 2 * pct / 100;
  if (caster && caster.dmg > 0) return caster.dmg * pct / 100;
  return 2.5 * pct / 100;
}

/**
 * Expected FINAL damage of a hit against an unarmoured normal target (what damage() would deal on average):
 * base × dmgPct × element % × crit expectation. Used by tests, tooltips and the dev panel.
 */
export function expectedHit(stats, pct = 100, element = 'physical', opts = {}) {
  const base = (stats.dmgMin + stats.dmgMax) / 2 * pct / 100;
  const mult = (1 + (stats.dmgPct || 0) / 100) * (1 + ((stats.elementPct && stats.elementPct[element]) || 0) / 100)
    * (opts.area ? 1 + (stats.areaDmg || 0) / 100 : 1);
  const cc = Math.min(0.75, (stats.critChance || 0) / 100), cd = (stats.critDmg || 50) / 100;
  return base * mult * (1 + cc * cd);
}
