// Affix table (Brief #74, DESIGN §8). Each affix:
//   { id, kind: 'prefix'|'suffix', stat, slots, cls, group, weight, step, tiers, template? }
//   tiers: [{ilvl, min, max, name}] ascending; a tier is available when item ilvl ≥ tier.ilvl.
//   slots: equipment slots and/or item types the affix may roll on ('weapon' = every weapon type).
//   cls:   null, or a class id for class-flavoured affixes (only rolled for that class when the
//          generator is given a class; always allowed when no class is given).
//   group: at most one affix per group per item (defaults to the affix id).
//   step:  value granularity (1 = integers, 0.5 / 0.1 = decimals).
// Values are stored on items as {id, value, tier}; the stat system consumes `stat` (see stats.js).
// Special case: `dmgFlat` rolls the minimum v and adds v → dmgFlatMin and ceil(v × 1.8) → dmgFlatMax.

import { ALL_SKILLS } from '../classes.js';

const WEAPON = 'weapon';
const ARMOR = ['helm', 'chest', 'legs', 'shoulders', 'gloves', 'boots', 'belt', 'offhand'];
const NON_WEAPON = ['offhand', 'helm', 'chest', 'legs', 'shoulders', 'gloves', 'boots', 'belt', 'ring', 'amulet'];
const JEWEL = ['ring', 'amulet'];
const MELEE = ['sword1h', 'axe1h', 'mace1h', 'dagger', 'sword2h', 'axe2h', 'maul2h', 'scythe'];
const CASTER = ['wand', 'staff', 'dagger', 'scythe'];

/** Compact affix constructor: tiers as [ilvl, min, max, name]. */
function A(id, kind, stat, slots, tiers, opts = {}) {
  return {
    id, kind, stat, slots,
    cls: opts.cls || null,
    group: opts.group || id,
    weight: opts.weight ?? 100,
    step: opts.step ?? 1,
    template: opts.template || null,
    tiers: tiers.map(([ilvl, min, max, name]) => ({ ilvl, min, max, name })),
  };
}

const GENERAL = [
  // ── prefixes: offence ──────────────────────────────────────────────────
  A('dmgPct', 'prefix', 'dmgPct', [WEAPON, 'ring', 'amulet', 'gloves'],
    [[1, 4, 7, 'Spiteful'], [12, 8, 12, 'Baleful'], [24, 13, 18, 'Ruinous'], [36, 19, 25, 'Doomwrought']]),
  A('dmgFlat', 'prefix', 'dmgFlatMin', [WEAPON, 'ring', 'gloves', 'amulet'],
    [[1, 1, 2, 'Notched'], [10, 3, 5, 'Barbed'], [20, 6, 9, 'Fanged'], [30, 10, 14, 'Rending'], [40, 15, 20, 'Butchering']],
    { template: '+{v}–{v2} Damage' }),
  A('physDmgPct', 'prefix', 'physDmgPct', [WEAPON, 'amulet', 'gloves', 'ring'],
    [[1, 5, 9, 'Whetted'], [12, 10, 15, 'Keen-forged'], [24, 16, 22, 'Bonebiting'], [36, 23, 30, 'Marrowsplitting']]),
  A('fireDmgPct', 'prefix', 'fireDmgPct', [WEAPON, 'amulet', 'ring', 'gloves', 'helm'],
    [[1, 5, 9, 'Kindled'], [12, 10, 15, 'Cindered'], [24, 16, 22, 'Pyreborn'], [36, 23, 30, 'Sunfallen']]),
  A('frostDmgPct', 'prefix', 'frostDmgPct', [WEAPON, 'amulet', 'ring', 'gloves', 'helm'],
    [[1, 5, 9, 'Rimed'], [12, 10, 15, 'Hoarfrost'], [24, 16, 22, 'Wintersworn'], [36, 23, 30, 'Deepwinter']]),
  A('lightningDmgPct', 'prefix', 'lightningDmgPct', [WEAPON, 'amulet', 'ring', 'gloves', 'helm'],
    [[1, 5, 9, 'Crackling'], [12, 10, 15, 'Stormlit'], [24, 16, 22, 'Thunderwrought'], [36, 23, 30, 'Skyrending']]),
  A('shadowDmgPct', 'prefix', 'shadowDmgPct', [WEAPON, 'amulet', 'ring', 'gloves', 'helm'],
    [[1, 5, 9, 'Dusk-touched'], [12, 10, 15, 'Gloaming'], [24, 16, 22, 'Nightbound'], [36, 23, 30, 'Voidsunk']]),
  A('critDmg', 'prefix', 'critDmg', [WEAPON, 'gloves', 'amulet', 'ring'],
    [[1, 8, 14, 'Gashing'], [12, 15, 24, 'Heartseeking'], [24, 25, 36, "Headsman's"], [36, 37, 50, 'Kingslaying']]),
  A('areaDmgPct', 'prefix', 'areaDmgPct', [WEAPON, 'shoulders', 'chest', 'amulet', 'gloves'],
    [[1, 5, 9, 'Sweeping'], [14, 10, 15, 'Ravaging'], [28, 16, 24, 'Desolating']]),
  A('minionDmgPct', 'prefix', 'minionDmgPct', [WEAPON, 'helm', 'amulet', 'offhand', 'chest'],
    [[1, 6, 10, 'Gravebidding'], [12, 11, 16, 'Marrowcalling'], [24, 17, 24, "Legionwright's"], [36, 25, 32, "Boneking's"]],
    { cls: 'gravecaller' }),
  A('dmgVsElites', 'prefix', 'dmgVsElites', [WEAPON, 'ring', 'amulet', 'shoulders', 'gloves'],
    [[8, 5, 10, 'Usurping'], [22, 11, 18, 'Crownbreaking'], [36, 19, 25, 'Throneslaying']], { weight: 70 }),
  A('lifeSteal', 'prefix', 'lifeSteal', [WEAPON, 'ring', 'amulet'],
    [[8, 1, 1.5, 'Thirsting'], [20, 1.6, 2.5, 'Bloodsupping'], [34, 2.6, 3.5, 'Heartdrinking']], { step: 0.1, weight: 60 }),
  // ── prefixes: defence ──────────────────────────────────────────────────
  A('armor', 'prefix', 'armor', [...ARMOR],
    [[1, 4, 8, 'Riveted'], [10, 9, 18, 'Banded'], [20, 19, 34, 'Bastioned'], [30, 35, 55, 'Rampart-forged'], [40, 56, 80, 'Unbreachable']]),
  A('armorPct', 'prefix', 'armorPct', [...ARMOR],
    [[1, 6, 10, 'Reinforced'], [12, 11, 18, 'Bolstered'], [24, 19, 28, 'Unyielding'], [36, 29, 38, 'Mountain-hewn']]),
  A('life', 'prefix', 'life', [WEAPON, ...NON_WEAPON],
    [[1, 8, 15, 'Hale'], [10, 16, 30, 'Hearty'], [20, 31, 55, 'Vigorous'], [30, 56, 85, 'Oak-hearted'], [40, 86, 120, 'Undying']]),
  A('lifePct', 'prefix', 'lifePct', ['chest', 'helm', 'belt', 'shoulders', 'offhand', 'amulet'],
    [[10, 3, 5, 'Thick-blooded'], [22, 6, 9, 'Iron-veined'], [34, 10, 13, 'Titan-blooded']], { weight: 70 }),
  A('thorns', 'prefix', 'thorns', ['chest', 'legs', 'shoulders', 'offhand', 'belt', 'helm', 'boots'],
    [[1, 2, 5, 'Thorned'], [10, 6, 14, 'Brambled'], [20, 15, 30, 'Spined'], [30, 31, 55, 'Impaling'], [40, 56, 90, "Martyr's"]], { weight: 70 }),
  A('resourceMax', 'prefix', 'resourceMax', ['helm', 'chest', 'amulet', 'offhand', 'belt'],
    [[1, 4, 8, 'Deep'], [15, 9, 14, 'Brimming'], [30, 15, 20, 'Overflowing']], { weight: 70 }),
  // ── suffixes ───────────────────────────────────────────────────────────
  A('critChance', 'suffix', 'critChance', [WEAPON, 'gloves', 'ring', 'amulet', 'helm'],
    [[1, 1, 2, 'of Seams'], [12, 2.5, 3.5, 'of Flaws'], [24, 4, 5, 'of Fatal Flaws'], [36, 5.5, 6.5, 'of the Mortal Seam']], { step: 0.5 }),
  A('atkSpeedPct', 'suffix', 'atkSpeedPct', [...MELEE, 'gloves', 'ring', 'amulet'],
    [[1, 3, 5, 'of Eagerness'], [12, 6, 8, 'of Fervor'], [24, 9, 11, 'of the Ceaseless Arm'], [36, 12, 14, 'of Unending Blows']]),
  A('castSpeedPct', 'suffix', 'castSpeedPct', [...CASTER, 'gloves', 'ring', 'amulet', 'helm'],
    [[1, 3, 5, 'of Murmurs'], [12, 6, 8, 'of Incantation'], [24, 9, 11, 'of the Quick Tongue'], [36, 12, 14, 'of the Unbroken Chant']]),
  A('lifeOnHit', 'suffix', 'lifeOnHit', [WEAPON, 'gloves', 'ring', 'amulet', 'offhand'],
    [[1, 1, 3, 'of Scabbing'], [10, 4, 8, 'of Red Harvest'], [20, 9, 16, 'of the Blood Tithe'], [30, 17, 28, 'of the Feast'], [40, 29, 42, 'of the Red Banquet']]),
  A('lifeOnKill', 'suffix', 'lifeOnKill', [WEAPON, 'ring', 'amulet', 'belt'],
    [[1, 2, 5, 'of Scraps'], [10, 6, 12, 'of Gorging'], [20, 13, 24, 'of the Carrion Feast'], [30, 25, 40, 'of the Glutton King'], [40, 41, 60, 'of Endless Gorging']]),
  A('resAll', 'suffix', 'resAll', [...NON_WEAPON],
    [[6, 2, 4, 'of the Hearth'], [18, 5, 7, 'of Warding Embers'], [30, 8, 10, 'of the Unburnt'], [40, 11, 13, 'of the Sevenfold Seal']], { weight: 70 }),
  A('resFire', 'suffix', 'resFire', [...NON_WEAPON],
    [[1, 4, 8, 'of Soot'], [12, 9, 15, 'of the Kiln'], [24, 16, 22, 'of the Furnace-Born'], [36, 23, 30, 'of the Pyre-Walker']]),
  A('resFrost', 'suffix', 'resFrost', [...NON_WEAPON],
    [[1, 4, 8, 'of Furs'], [12, 9, 15, 'of the Thaw'], [24, 16, 22, "of Midwinter's Bane"], [36, 23, 30, 'of the Unfreezing']]),
  A('resLightning', 'suffix', 'resLightning', [...NON_WEAPON],
    [[1, 4, 8, 'of Grounding'], [12, 9, 15, 'of Stillness'], [24, 16, 22, 'of the Storm-Eater'], [36, 23, 30, 'of Quiet Skies']]),
  A('resShadow', 'suffix', 'resShadow', [...NON_WEAPON],
    [[1, 4, 8, 'of Candlelight'], [12, 9, 15, 'of the Lit Window'], [24, 16, 22, 'of Dawnward'], [36, 23, 30, 'of the Undimmed']]),
  A('moveSpeedPct', 'suffix', 'moveSpeedPct', ['boots'],
    [[1, 4, 6, 'of the Road'], [12, 7, 10, 'of the Courier'], [24, 11, 14, 'of the Hunted'], [36, 15, 18, 'of the Grey Wind']], { weight: 160 }),
  A('cdrPct', 'suffix', 'cdrPct', [WEAPON, 'helm', 'gloves', 'shoulders', 'amulet', 'ring'],
    [[8, 2, 4, 'of Readiness'], [20, 5, 7, 'of Patience'], [32, 8, 10, 'of Turning Hours'], [42, 11, 12, 'of the Stopped Clock']], { weight: 70 }),
  A('resourceRegen', 'suffix', 'resourceRegen', [WEAPON, 'helm', 'ring', 'amulet', 'offhand', 'chest'],
    [[1, 0.4, 0.8, 'of Wellsprings'], [12, 0.9, 1.5, 'of Rekindling'], [24, 1.6, 2.4, 'of the Deep Well'], [36, 2.5, 3.4, 'of the Unending Spring']], { step: 0.1 }),
  A('lifeRegen', 'suffix', 'lifeRegen', ['chest', 'legs', 'helm', 'belt', 'ring', 'amulet', 'shoulders', 'boots'],
    [[1, 1, 2, 'of Scarring'], [10, 2.5, 4, 'of Knitting'], [20, 4.5, 8, 'of Mending'], [30, 8.5, 14, 'of Renewal'], [40, 14.5, 22, 'of the Unbleeding']], { step: 0.5 }),
  A('goldFind', 'suffix', 'goldFind', ['ring', 'amulet', 'gloves', 'boots', 'helm', 'belt'],
    [[1, 6, 12, 'of Pennies'], [15, 13, 22, 'of Hoarding'], [30, 23, 35, 'of Avarice']], { weight: 70 }),
  A('magicFind', 'suffix', 'magicFind', ['ring', 'amulet', 'helm', 'gloves', 'boots'],
    [[1, 4, 8, 'of Omens'], [15, 9, 15, 'of Portents'], [30, 16, 24, "of Fate's Favour"]], { weight: 70 }),
  A('xpPct', 'suffix', 'xpPct', ['helm', 'ring', 'amulet'],
    [[5, 3, 5, 'of Lessons'], [18, 6, 9, 'of Hard Lessons'], [32, 10, 14, 'of the Veteran']], { weight: 50 }),
  A('potionPct', 'suffix', 'potionPct', ['belt', 'amulet', 'chest'],
    [[1, 8, 15, 'of the Draught'], [15, 16, 25, 'of the Apothecary'], [30, 26, 40, 'of the Red Cup']], { weight: 80 }),
  A('blockChance', 'suffix', 'blockChance', ['offhand'],
    [[1, 2, 4, 'of the Wall'], [15, 5, 7, 'of the Gatehouse'], [30, 8, 10, 'of the Last Gate']], { weight: 140 }),
];

/** Hand-written magic-item suffix names for the +x to <skill> affixes. */
const SKILL_SUFFIX = {
  sunder: 'of Sundering', bulwarkRush: 'of the Rampart', ironCyclone: 'of the Iron Gale',
  skyfall: 'of the Falling Sky', warCry: 'of the Roar', earthsplitter: 'of Fault Lines',
  chainHook: 'of the Gaoler', anvilDrop: 'of the Anvil', wrathOfIron: 'of Iron Wrath',
  cinderBolt: 'of Cinders', rimeBurst: 'of the Rime', arcLash: 'of the Lash',
  veilStep: 'of the Veil', pyreLine: 'of the Pyre', emberComet: 'of Falling Stars',
  iceSpear: 'of the Ice Spear', threadWard: 'of the Ward', lightningStitch: 'of the Stitch',
  shardstorm: 'of Splinters', stormcall: 'of the Stormcaller', heavensBreak: 'of Broken Heavens',
  boneShards: 'of Shards', bonewake: 'of the Wakened', carrionBlast: 'of Carrion',
  marrowLance: 'of the Lance', wiltingCurse: 'of Wilting', ossuaryShell: 'of the Ossuary',
  barrowGolem: 'of the Barrow', dreadWail: 'of the Wail', paleLegion: 'of the Pale Host',
};

/** +x to <skill> — one affix per skill (27), class-flavoured, max one per item (group 'skill'). */
const SKILL_AFFIXES = ALL_SKILLS.map((s) => A(`skill_${s.id}`, 'suffix', `skill_${s.id}`,
  [WEAPON, 'offhand', 'helm', 'amulet', 'gloves'],
  [[1, 1, 1, SKILL_SUFFIX[s.id]], [18, 1, 2, SKILL_SUFFIX[s.id]], [34, 2, 3, SKILL_SUFFIX[s.id]]],
  { cls: s.cls, group: 'skill', weight: 12, template: `+{v} to ${s.name}` }));

/** Every affix. */
export const AFFIXES = [...GENERAL, ...SKILL_AFFIXES];

/** Lookup by id. */
export const AFFIX_BY_ID = Object.fromEntries(AFFIXES.map((a) => [a.id, a]));

/** Max affixes of each kind per rarity (DESIGN §8). */
export const AFFIX_LIMITS = {
  common: { min: 0, max: 0, prefix: 0, suffix: 0 },
  magic: { min: 1, max: 2, prefix: 1, suffix: 1 },
  rare: { min: 3, max: 5, prefix: 3, suffix: 3 },
  legendary: { min: 4, max: 4, prefix: 3, suffix: 3 },
  unique: { min: 0, max: 6, prefix: 6, suffix: 6 },
};

/** True when `affix` may roll on an item of this slot/type (and class, if given). */
export function affixAllowed(affix, slot, type, cls) {
  if (affix.cls && cls && affix.cls !== cls) return false;
  const s = affix.slots;
  return s.includes(slot) || s.includes(type);
}

/** Tiers available at an item level (ascending). Empty when the affix's first tier is higher. */
export function tiersAt(affix, ilvl) {
  return affix.tiers.filter((t) => t.ilvl <= ilvl);
}
