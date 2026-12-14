// Stat-key vocabulary shared by items, affixes, talents and the stats system (src/game/stats.js).
// Every key is ADDITIVE across sources (gear, talents, buffs). Units:
//   fmt 'pct'  → whole percent points (12 = +12 %), applied by the consumer as (1 + sum/100)
//   fmt 'flat' → absolute number (life, armor, damage, per-second regen)
//   fmt 'dec'  → absolute number with one decimal shown (e.g. life steal 1.5 %, regen 2.5/s)
//   fmt 'rank' → skill ranks (+1 to Sunder)
// `apply` documents the intended meaning for whoever implements the consumer.

export const STATS = {
  // ── offence ───────────────────────────────────────────────────────────────
  dmgPct:          { label: 'Damage', fmt: 'pct', apply: 'multiplies all damage dealt by the hero (skills, attacks, DoTs)' },
  dmgFlatMin:      { label: 'Minimum Damage', fmt: 'flat', apply: 'added to weapon minimum damage before % modifiers' },
  dmgFlatMax:      { label: 'Maximum Damage', fmt: 'flat', apply: 'added to weapon maximum damage before % modifiers' },
  physDmgPct:      { label: 'Physical Damage', fmt: 'pct', apply: 'multiplies physical-element damage' },
  fireDmgPct:      { label: 'Fire Damage', fmt: 'pct', apply: 'multiplies fire-element damage (incl. burn)' },
  frostDmgPct:     { label: 'Frost Damage', fmt: 'pct', apply: 'multiplies frost-element damage' },
  lightningDmgPct: { label: 'Lightning Damage', fmt: 'pct', apply: 'multiplies lightning-element damage' },
  shadowDmgPct:    { label: 'Shadow Damage', fmt: 'pct', apply: 'multiplies shadow-element damage' },
  critChance:      { label: 'Critical Hit Chance', fmt: 'pct', apply: 'percent points added to crit chance' },
  critDmg:         { label: 'Critical Hit Damage', fmt: 'pct', apply: 'percent points added to the crit damage bonus' },
  areaDmgPct:      { label: 'Area Damage', fmt: 'pct', apply: 'multiplies damage of area skills (aoe/telegraph/nova/cone)' },
  atkSpeedPct:     { label: 'Attack Speed', fmt: 'pct', apply: 'faster weapon attacks & melee skill animations' },
  castSpeedPct:    { label: 'Cast Speed', fmt: 'pct', apply: 'faster spell cast times' },
  cdrPct:          { label: 'Cooldown Reduction', fmt: 'pct', apply: 'reduces skill cooldowns (cap 40 %)' },
  lifeOnHit:       { label: 'Life per Hit', fmt: 'flat', apply: 'heal per enemy hit (max 5 targets per cast)' },
  lifeOnKill:      { label: 'Life per Kill', fmt: 'flat', apply: 'heal per enemy killed' },
  lifeSteal:       { label: 'Life Steal', fmt: 'dec', apply: 'percent of damage dealt returned as life (cap 1.5 % max life per hit)' },
  minionDmgPct:    { label: 'Minion Damage', fmt: 'pct', apply: 'multiplies damage of allied minions (skeletons, golems)' },
  minionLifePct:   { label: 'Minion Life', fmt: 'pct', apply: 'multiplies max life of allied minions' },
  dmgVsElites:     { label: 'Damage to Elites & Bosses', fmt: 'pct', apply: 'multiplies damage against champions, rares, mini-bosses and bosses' },
  // ── defence ───────────────────────────────────────────────────────────────
  life:            { label: 'Life', fmt: 'flat', apply: 'added to max life' },
  lifePct:         { label: 'Maximum Life', fmt: 'pct', apply: 'multiplies max life' },
  lifeRegen:       { label: 'Life per Second', fmt: 'dec', apply: 'life regenerated per second' },
  armor:           { label: 'Armor', fmt: 'flat', apply: 'added to total armor (item base armor is included here)' },
  armorPct:        { label: 'Armor', fmt: 'pct', apply: 'multiplies total armor' },
  blockChance:     { label: 'Block Chance', fmt: 'pct', apply: 'chance to block a hit (blocked hits deal 30 %); cap 50 %' },
  resAll:          { label: 'All Resistances', fmt: 'pct', apply: 'added to every element resistance (fraction = sum/100, cap 75 %)' },
  resPhysical:     { label: 'Physical Resistance', fmt: 'pct', apply: 'added to physical resistance' },
  resFire:         { label: 'Fire Resistance', fmt: 'pct', apply: 'added to fire resistance' },
  resFrost:        { label: 'Frost Resistance', fmt: 'pct', apply: 'added to frost resistance' },
  resLightning:    { label: 'Lightning Resistance', fmt: 'pct', apply: 'added to lightning resistance' },
  resShadow:       { label: 'Shadow Resistance', fmt: 'pct', apply: 'added to shadow resistance' },
  dmgReductionPct: { label: 'Damage Reduction', fmt: 'pct', apply: 'reduces all damage taken (multiplicative after armor, cap 50 %)' },
  thorns:          { label: 'Thorns', fmt: 'flat', apply: 'physical damage dealt back to melee attackers when they hit you' },
  // ── utility ───────────────────────────────────────────────────────────────
  moveSpeedPct:    { label: 'Movement Speed', fmt: 'pct', apply: 'multiplies run speed (cap 40 %)' },
  resourceMax:     { label: 'Maximum Resource', fmt: 'flat', apply: 'added to max Rage / Mana / Essence' },
  resourceRegen:   { label: 'Resource per Second', fmt: 'dec', apply: 'Rage/Mana/Essence regenerated per second (Rage: also while decaying)' },
  resourceGenPct:  { label: 'Resource Generation', fmt: 'pct', apply: 'multiplies Rage gained, Mana regenerated and Essence gained' },
  goldFind:        { label: 'Gold Find', fmt: 'pct', apply: 'multiplies gold dropped by monsters/chests (passed to loot.rollDrops goldFind)' },
  magicFind:       { label: 'Magic Find', fmt: 'pct', apply: 'raises rarity odds (passed to loot.rollDrops magicFind)' },
  xpPct:           { label: 'Experience', fmt: 'pct', apply: 'multiplies experience gained' },
  potionPct:       { label: 'Potion Healing', fmt: 'pct', apply: 'multiplies health potion and health orb healing' },
};

/**
 * Skill rank stats: `skill_<skillId>` (fmt 'rank'), e.g. skill_sunder: 2 → +2 ranks of Sunder.
 * The skill system adds these to the skill's rank (ctx.rank).
 */
export const SKILL_STAT_PREFIX = 'skill_';

/** Human label / format lookup that also understands skill_<id> keys. */
export function statMeta(key, skillNameLookup) {
  if (STATS[key]) return STATS[key];
  if (key.startsWith(SKILL_STAT_PREFIX)) {
    const id = key.slice(SKILL_STAT_PREFIX.length);
    const name = (skillNameLookup && skillNameLookup(id)) || id;
    return { label: name, fmt: 'rank', apply: `adds ranks to ${name}` };
  }
  return { label: key, fmt: 'flat', apply: 'unknown stat' };
}

/** Round a stat value for display according to its format ('pct' keeps one decimal for 2.5 %). */
export function roundStat(fmt, v) {
  if (fmt === 'dec' || fmt === 'pct') return Math.round(v * 10) / 10;
  return Math.round(v);
}

/** Number → "12" or "2.5" (one decimal only when needed; `fixed` forces one decimal). */
export function fmtNum(v, fixed = false) {
  const r = Math.round(v * 10) / 10;
  return fixed || !Number.isInteger(r) ? r.toFixed(1) : String(r);
}

/** Format "+12% Fire Damage", "+2 to Sunder", "+35 Life" etc. */
export function formatStat(key, value, skillNameLookup) {
  const m = statMeta(key, skillNameLookup);
  const v = roundStat(m.fmt, value);
  const sign = v < 0 ? '−' : '+';
  const abs = Math.abs(v);
  const label = (typeof G !== 'undefined' && G.t?.(`stats.${key}`)) || m.label;
  switch (m.fmt) {
    case 'pct': return `${sign}${fmtNum(abs)}% ${label}`;
    case 'dec': return key === 'lifeSteal' ? `${sign}${fmtNum(abs, true)}% ${label}` : `${sign}${fmtNum(abs, true)} ${label}`;
    case 'rank': return `${sign}${abs} ${(typeof G !== 'undefined' && G.t?.('stats.to_skill')) || 'to'} ${label}`;
    default: return `${sign}${abs} ${label}`;
  }
}
