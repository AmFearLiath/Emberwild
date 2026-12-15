// Base item table (Brief #73, DESIGN §8). Every item type has ≥ 3 tiers (4 for most types):
//   T1 rusted/crude (ilvl 1–14) → T2 iron (10–26) → T3 ashsteel (20–40) → T4 cinderforged (32+).
// Visual model ids follow the equipment GLB contract (ARCHITECTURE §12):
//   'wpn_<type>_<a|b|c>', 'shield_a'…'shield_d', 'helm_a'…'helm_f', 'chest_a'…'chest_e',
//   'shoulder_<a…e>' (runtime appends _L/_R), ground-only 'drop_gloves|boots|belt|ring|amulet'.
// Hero parts (src/data/hero/parts.js, e.g. 'glw_chest') are worn on the body and dyed per channel; their ids work as
// model ids too.
//
// Base stats listed here are the values at item level 1. The generator multiplies weapon damage
// and armor by ilvlCurve(ilvl) (below), so an ilvl-30 Ashsteel Sabre hits ~6.6× harder than an
// ilvl-1 one would. Block chance, attack speed and implicits do not scale with ilvl.

/** Item-level power curve: 1.00 at ilvl 1, ≈2.3 at 10, ≈4.2 at 20, ≈6.6 at 30, ≈12 at 48. */
export function ilvlCurve(ilvl) {
  const l = Math.max(1, ilvl) - 1;
  return 1 + 0.12 * l + 0.0025 * l * l;
}

/** Equipment slots (ring has two equip slots in the paper doll; both accept slot 'ring'). */
export const SLOTS = ['weapon', 'offhand', 'helm', 'chest', 'legs', 'shoulders', 'gloves', 'boots', 'belt', 'ring', 'amulet'];

/** Relative drop weight per slot when no slot/type is requested. */
export const SLOT_WEIGHTS = {
  weapon: 20, offhand: 6, helm: 9, chest: 9, legs: 8, shoulders: 8, gloves: 8, boots: 8, belt: 7, ring: 9, amulet: 6,
};

/** Item types → slot, handedness, grid size, display label, and type-level properties. */
export const TYPES = {
  sword1h: { slot: 'weapon', hands: 1, w: 1, h: 3, label: 'One-Handed Sword', dmg: [3, 6], aps: 1.35 },
  axe1h:   { slot: 'weapon', hands: 1, w: 1, h: 3, label: 'One-Handed Axe', dmg: [2, 7], aps: 1.3 },
  mace1h:  { slot: 'weapon', hands: 1, w: 1, h: 3, label: 'Mace', dmg: [4, 7], aps: 1.2, implicit: { stat: 'critDmg', byTier: [6, 8, 10, 12] } },
  dagger:  { slot: 'weapon', hands: 1, w: 1, h: 2, label: 'Dagger', dmg: [2, 4], aps: 1.6, implicit: { stat: 'critChance', byTier: [2, 2.5, 3, 3.5] } },
  wand:    { slot: 'weapon', hands: 1, w: 1, h: 2, label: 'Wand', dmg: [3, 5], aps: 1.4, implicit: { stat: 'castSpeedPct', byTier: [4, 5, 6, 8] } },
  sword2h: { slot: 'weapon', hands: 2, w: 2, h: 4, label: 'Two-Handed Sword', dmg: [7, 12], aps: 1.1 },
  axe2h:   { slot: 'weapon', hands: 2, w: 2, h: 4, label: 'Two-Handed Axe', dmg: [6, 14], aps: 1.05 },
  maul2h:  { slot: 'weapon', hands: 2, w: 2, h: 4, label: 'Maul', dmg: [9, 15], aps: 0.9, implicit: { stat: 'areaDmgPct', byTier: [5, 7, 9, 11] } },
  scythe:  { slot: 'weapon', hands: 2, w: 2, h: 4, label: 'Scythe', dmg: [6, 11], aps: 1.15, implicit: { stat: 'minionDmgPct', byTier: [6, 8, 10, 12] } },
  staff:   { slot: 'weapon', hands: 2, w: 2, h: 4, label: 'Staff', dmg: [6, 10], aps: 1.1, implicit: { stat: 'areaDmgPct', byTier: [6, 8, 10, 12] } },
  shield:    { slot: 'offhand', w: 2, h: 3, label: 'Shield', armor: 9, block: [12, 14, 16, 18] },
  helm:      { slot: 'helm', w: 2, h: 2, label: 'Helm', armor: 5 },
  chest:     { slot: 'chest', w: 2, h: 3, label: 'Chest Armor', armor: 10 },
  legs:      { slot: 'legs', w: 2, h: 3, label: 'Leg Armor', armor: 6 },
  shoulders: { slot: 'shoulders', w: 2, h: 2, label: 'Shoulders', armor: 4 },
  gloves:    { slot: 'gloves', w: 2, h: 2, label: 'Gloves', armor: 3 },
  boots:     { slot: 'boots', w: 2, h: 2, label: 'Boots', armor: 3 },
  belt:      { slot: 'belt', w: 2, h: 1, label: 'Belt', armor: 2 },
  ring:      { slot: 'ring', w: 1, h: 1, label: 'Ring' },
  amulet:    { slot: 'amulet', w: 1, h: 1, label: 'Amulet', implicit: { stat: 'resAll', byTier: [2, 3, 4, 5] } },
};

export const WEAPON_TYPES = Object.keys(TYPES).filter((t) => TYPES[t].slot === 'weapon');
export const ONE_HANDED = WEAPON_TYPES.filter((t) => TYPES[t].hands === 1);
export const TWO_HANDED = WEAPON_TYPES.filter((t) => TYPES[t].hands === 2);

/** Types that belong to a slot. */
export function typesForSlot(slot) {
  return Object.keys(TYPES).filter((t) => TYPES[t].slot === slot);
}

/** Tier properties: level band, stat multiplier, durability per category, gold value factor. */
export const TIERS = [
  { tier: 1, minLevel: 1, maxLevel: 14, mult: 1.0, dur: { weapon: 40, armor: 30, shield: 45 }, label: 'Crude' },
  { tier: 2, minLevel: 10, maxLevel: 26, mult: 1.1, dur: { weapon: 50, armor: 38, shield: 55 }, label: 'Iron' },
  { tier: 3, minLevel: 20, maxLevel: 40, mult: 1.22, dur: { weapon: 60, armor: 46, shield: 65 }, label: 'Ashsteel' },
  { tier: 4, minLevel: 32, maxLevel: 99, mult: 1.35, dur: { weapon: 70, armor: 54, shield: 75 }, label: 'Cinderforged' },
];

// Shared tint palettes (multiplied onto the equipment mesh colour; keep them light).
const T = {
  rust: ['#b8957a', '#a88468', '#c4a080'],
  wood: ['#c9a77f', '#b89470', '#d8b88e'],
  bone: ['#e8dcc0', '#d8ccb0', '#f0e6d0'],
  leather: ['#a88a6a', '#9a7c5e', '#b89a78'],
  iron: ['#d0d2d6', '#c4c8cc', '#dcdcd8'],
  bronze: ['#d8a878', '#c99868', '#e0b488'],
  ashsteel: ['#9aa3b0', '#8e97a6', '#a8aeb8'],
  gloomwood: ['#8f8aa0', '#9a94aa', '#848096'],
  cinder: ['#ffc29a', '#ffb48a', '#ffd0a8'],
  emberglass: ['#ffb08a', '#ff9f7a', '#ffc0a0'],
  copper: ['#d9925c', '#c9844e', '#e0a070'],
  silver: ['#dfe3ea', '#d0d6e0', '#eceef2'],
  ashgold: ['#e6c27a', '#d8b46a', '#f0d08a'],
  emberstone: ['#ff9a6a', '#ff8a5a', '#ffae80'],
};

// Base definitions: [id, type, tier, name, model, tints, extra?]
const DEFS = [
  // ── one-handed weapons ──
  ['sword1h_rusted', 'sword1h', 1, 'Rust-Bitten Shortsword', 'wpn_sword1h_a', T.rust],
  ['sword1h_iron', 'sword1h', 2, 'Iron Arming Sword', 'wpn_sword1h_b', T.iron],
  ['sword1h_ashsteel', 'sword1h', 3, 'Ashsteel Sabre', 'wpn_sword1h_c', T.ashsteel],
  ['sword1h_cinder', 'sword1h', 4, 'Cinderforged Blade', 'wpn_sword1h_c', T.cinder],
  ['axe1h_notched', 'axe1h', 1, 'Notched Hatchet', 'wpn_axe1h_a', T.rust],
  ['axe1h_iron', 'axe1h', 2, 'Iron War Axe', 'wpn_axe1h_b', T.iron],
  ['axe1h_ashsteel', 'axe1h', 3, 'Ashsteel Double Axe', 'wpn_axe1h_c', T.ashsteel],
  ['axe1h_cinder', 'axe1h', 4, 'Cinderforged Hewer', 'wpn_axe1h_c', T.cinder],
  ['mace1h_cudgel', 'mace1h', 1, 'Knobbed Cudgel', 'wpn_mace1h_a', T.wood],
  ['mace1h_iron', 'mace1h', 2, 'Iron Flanged Mace', 'wpn_mace1h_b', T.iron],
  ['mace1h_ashsteel', 'mace1h', 3, 'Ashsteel Morningstar', 'wpn_mace1h_c', T.ashsteel],
  ['mace1h_cinder', 'mace1h', 4, 'Cinderforged Mace', 'wpn_mace1h_c', T.cinder],
  ['dagger_shiv', 'dagger', 1, 'Rusted Shiv', 'wpn_dagger_a', T.rust],
  ['dagger_iron', 'dagger', 2, 'Iron Dirk', 'wpn_dagger_b', T.iron],
  ['dagger_ashsteel', 'dagger', 3, 'Ashsteel Stiletto', 'wpn_dagger_c', T.ashsteel],
  ['dagger_cinder', 'dagger', 4, 'Cinderforged Kris', 'wpn_dagger_c', T.cinder],
  ['wand_gnarled', 'wand', 1, 'Gnarled Wand', 'wpn_wand_a', T.wood],
  ['wand_bone', 'wand', 1, 'Bone Wand', 'wpn_wand_b', T.bone],
  ['wand_gloomwood', 'wand', 2, 'Gloomwood Wand', 'wpn_wand_b', T.gloomwood],
  ['wand_ebon', 'wand', 3, 'Gilded Ebon Wand', 'wpn_wand_c', T.ashsteel],
  ['wand_emberglass', 'wand', 4, 'Emberglass Wand', 'wpn_wand_c', T.emberglass],
  // ── two-handed weapons ──
  ['sword2h_rusted', 'sword2h', 1, 'Rusted Greatsword', 'wpn_sword2h_a', T.rust],
  ['sword2h_iron', 'sword2h', 2, 'Iron Claymore', 'wpn_sword2h_b', T.iron],
  ['sword2h_ashsteel', 'sword2h', 3, 'Ashsteel Executioner', 'wpn_sword2h_c', T.ashsteel],
  ['sword2h_cinder', 'sword2h', 4, 'Cinderforged Greatblade', 'wpn_sword2h_c', T.cinder],
  ['axe2h_woodsman', 'axe2h', 1, "Woodsman's Axe", 'wpn_axe2h_a', T.rust],
  ['axe2h_iron', 'axe2h', 2, 'Iron Broadaxe', 'wpn_axe2h_b', T.iron],
  ['axe2h_ashsteel', 'axe2h', 3, "Ashsteel Headsman's Axe", 'wpn_axe2h_c', T.ashsteel],
  ['axe2h_cinder', 'axe2h', 4, 'Cinderforged Reaver', 'wpn_axe2h_c', T.cinder],
  ['maul2h_stone', 'maul2h', 1, 'Fieldstone Maul', 'wpn_maul2h_a', T.wood],
  ['maul2h_iron', 'maul2h', 2, 'Iron Warhammer', 'wpn_maul2h_b', T.iron],
  ['maul2h_ashsteel', 'maul2h', 3, 'Ashsteel Great Maul', 'wpn_maul2h_c', T.ashsteel],
  ['maul2h_cinder', 'maul2h', 4, 'Cinderforged Sledge', 'wpn_maul2h_c', T.cinder],
  ['scythe_farmhand', 'scythe', 1, "Farmhand's Scythe", 'wpn_scythe_a', T.rust],
  ['scythe_iron', 'scythe', 2, 'Iron War Scythe', 'wpn_scythe_b', T.iron],
  ['scythe_ashsteel', 'scythe', 3, 'Ashsteel Reaper', 'wpn_scythe_c', T.ashsteel],
  ['scythe_cinder', 'scythe', 4, 'Cinderforged Harvester', 'wpn_scythe_c', T.cinder],
  ['staff_gnarled', 'staff', 1, 'Gnarled Staff', 'wpn_staff_a', T.wood],
  ['staff_ironbound', 'staff', 2, 'Ironbound Staff', 'wpn_staff_b', T.iron],
  ['staff_ashwood', 'staff', 3, 'Ashwood Stave', 'wpn_staff_c', T.ashsteel],
  ['staff_emberglass', 'staff', 4, 'Emberglass Staff', 'wpn_staff_c', T.emberglass],
  // ── shields ──
  ['shield_plank', 'shield', 1, 'Plank Roundshield', 'shield_a', T.wood],
  ['shield_heater', 'shield', 2, "Warden's Heater", 'shield_b', T.iron],
  ['shield_tower', 'shield', 3, 'Ashsteel Tower Shield', 'shield_c', T.ashsteel],
  ['shield_thorn', 'shield', 4, 'Cinderforged Thornshield', 'shield_d', T.cinder],
  // ── helms (six models across four tiers; names follow the meshes in equipment.glb) ──
  ['helm_hood', 'helm', 1, 'Leather Hood', 'helm_a', T.leather],
  ['helm_spangen', 'helm', 1, 'Rusted Spangenhelm', 'helm_b', T.rust],
  ['helm_greathelm', 'helm', 2, 'Iron Greathelm', 'helm_c', T.iron],
  ['helm_skull', 'helm', 2, 'Horned Skullhelm', 'helm_f', T.bone],
  ['helm_horned', 'helm', 3, 'Ashsteel Horned Helm', 'helm_d', T.ashsteel],
  ['helm_cinderhorn', 'helm', 4, 'Cinderforged Horned Helm', 'helm_d', T.cinder],
  ['helm_crown', 'helm', 4, 'Ashgold Spiked Crown', 'helm_e', T.ashgold],
  // ── chest (five models) ──
  ['chest_padded', 'chest', 1, 'Padded Jerkin', 'chest_a', T.leather],
  ['chest_brigandine', 'chest', 2, 'Riveted Brigandine', 'chest_b', T.leather],
  ['chest_blackiron', 'chest', 2, 'Blackened Iron Cuirass', 'chest_c', T.iron],
  ['chest_breastplate', 'chest', 3, 'Ashsteel Breastplate', 'chest_d', T.ashsteel],
  ['chest_ribcage', 'chest', 4, 'Ossuary Carapace', 'chest_e', ['#f0e2d0', '#ffe4c8', '#e8dcd0']],
  // ── shoulders (five models) ──
  ['shoulder_mantle', 'shoulders', 1, 'Leather Mantle', 'shoulder_a', T.leather],
  ['shoulder_spaulders', 'shoulders', 2, 'Iron Spaulders', 'shoulder_b', T.iron],
  ['shoulder_skull', 'shoulders', 2, 'Horned Skull Epaulets', 'shoulder_e', T.bone],
  ['shoulder_pauldrons', 'shoulders', 3, 'Ashsteel Pauldrons', 'shoulder_c', T.ashsteel],
  ['shoulder_spiked', 'shoulders', 4, 'Cinderforged Spiked Pauldrons', 'shoulder_d', T.cinder],
  // ── gloves / boots / belts (ground model only, tinted by tier) ──
  ['gloves_leather', 'gloves', 1, 'Leather Gloves', 'drop_gloves', T.leather],
  ['gloves_iron', 'gloves', 2, 'Iron Gauntlets', 'drop_gloves', T.iron],
  ['gloves_ashsteel', 'gloves', 3, 'Ashsteel Gauntlets', 'drop_gloves', T.ashsteel],
  ['gloves_cinder', 'gloves', 4, 'Cinderforged Grips', 'drop_gloves', T.cinder],
  ['boots_leather', 'boots', 1, 'Leather Boots', 'drop_boots', T.leather],
  ['boots_iron', 'boots', 2, 'Iron-Shod Boots', 'drop_boots', T.iron],
  ['boots_ashsteel', 'boots', 3, 'Ashsteel Sabatons', 'drop_boots', T.ashsteel],
  ['boots_cinder', 'boots', 4, 'Cinderforged Treads', 'drop_boots', T.cinder],
  ['belt_rope', 'belt', 1, 'Knotted Rope Belt', 'drop_belt', T.leather],
  ['belt_studded', 'belt', 2, 'Studded Girdle', 'drop_belt', T.iron],
  ['belt_ashsteel', 'belt', 3, 'Ashsteel Girdle', 'drop_belt', T.ashsteel],
  ['belt_cinder', 'belt', 4, 'Cinderforged Cinch', 'drop_belt', T.cinder],
  // ── hero parts: worn on the body, dyed per channel (src/data/hero/parts.js; tints are unused for them) ──
  ['legs_wool', 'legs', 1, 'Wool Trousers', 'base_trousers', T.leather],
  ['legs_threadbound', 'legs', 2, 'Starthread Leggings', 'fdw_leggings', T.leather],
  ['legs_ravencall', 'legs', 2, 'Ravencall Wrapped Trousers', 'ecr_trousers', T.leather],
  ['legs_emberwatch', 'legs', 3, 'Emberwatch Legplates', 'glw_legs', T.ashsteel],
  ['legs_cinderwatch', 'legs', 4, 'Cinderwatch Legplates', 'glw_legs', T.cinder],
  ['helm_emberwatch', 'helm', 3, 'Emberwatch Visored Helm', 'glw_helm', T.ashsteel],
  ['helm_starthread', 'helm', 2, 'Starthread Hat', 'fdw_hat', T.leather],
  ['helm_ravencall', 'helm', 2, 'Ravencall Hood', 'ecr_hood', T.bone],
  ['chest_emberwatch', 'chest', 3, 'Emberwatch Harness', 'glw_chest', T.ashsteel],
  ['chest_starthread', 'chest', 2, 'Starthread Robe', 'fdw_robe', T.leather],
  ['chest_ravencall', 'chest', 2, 'Ravencall Jerkin', 'ecr_jerkin', T.leather],
  ['chest_linen', 'chest', 1, 'Linen Tunic', 'base_shirt', T.leather],
  ['gloves_emberwatch', 'gloves', 3, 'Emberwatch Gauntlets', 'glw_gloves', T.ashsteel],
  ['gloves_starthread', 'gloves', 2, 'Starthread Bracers', 'fdw_gloves', T.silver],
  ['gloves_ravencall', 'gloves', 2, 'Ravencall Wraps', 'ecr_gloves', T.bone],
  ['boots_emberwatch', 'boots', 3, 'Emberwatch Greaved Boots', 'glw_boots', T.ashsteel],
  ['boots_starthread', 'boots', 2, 'Starthread Slippers', 'fdw_boots', T.leather],
  ['boots_ravencall', 'boots', 2, 'Ravencall Wrapped Boots', 'ecr_boots', T.leather],
  ['boots_shoes', 'boots', 1, 'Leather Shoes', 'base_shoes', T.leather],
  ['sword1h_emberblade', 'sword1h', 3, 'Emberblade', 'glw_sword', T.ashsteel],
  ['staff_starthread', 'staff', 3, 'Starthread Staff', 'fdw_staff', T.silver],
  ['wand_ravencall', 'wand', 3, 'Ravencall Wand', 'ecr_wand', T.bone],
  // ── jewellery ──
  ['ring_copper', 'ring', 1, 'Copper Ring', 'drop_ring', T.copper],
  ['ring_silver', 'ring', 2, 'Silver Band', 'drop_ring', T.silver],
  ['ring_ashgold', 'ring', 3, 'Ashgold Ring', 'drop_ring', T.ashgold],
  ['ring_emberstone', 'ring', 4, 'Emberstone Ring', 'drop_ring', T.emberstone],
  ['amulet_pendant', 'amulet', 1, 'Tarnished Pendant', 'drop_amulet', T.copper],
  ['amulet_locket', 'amulet', 2, 'Silver Locket', 'drop_amulet', T.silver],
  ['amulet_ashgold', 'amulet', 3, 'Ashgold Amulet', 'drop_amulet', T.ashgold],
  ['amulet_talisman', 'amulet', 4, 'Emberstone Talisman', 'drop_amulet', T.emberstone],
];

const VALUE_MULT = {
  weapon: 1.2, offhand: 1.0, helm: 0.9, chest: 1.1, legs: 0.95, shoulders: 0.9, gloves: 0.8, boots: 0.8,
  belt: 0.7, ring: 1.0, amulet: 1.2,
};

function buildBase([id, type, tierN, name, model, tints]) {
  const t = TYPES[type];
  const tier = TIERS[tierN - 1];
  const b = {
    id, type, slot: t.slot, tier: tierN, name, model, tints,
    hands: t.hands || null,
    w: t.w, h: t.h,
    minLevel: tier.minLevel, maxLevel: tier.maxLevel,
    implicits: t.implicit ? [{ stat: t.implicit.stat, value: t.implicit.byTier[tierN - 1] }] : [],
    valueMult: (VALUE_MULT[t.slot] || 1) * (t.hands === 2 ? 1.2 : 1) * (1 + 0.1 * (tierN - 1)),
  };
  if (t.slot === 'weapon') {
    b.dmgMin = +(t.dmg[0] * tier.mult).toFixed(2);
    b.dmgMax = +(t.dmg[1] * tier.mult).toFixed(2);
    b.aps = t.aps;
    b.durability = tier.dur.weapon;
  } else if (type === 'shield') {
    b.armor = +(t.armor * tier.mult).toFixed(2);
    b.blockChance = t.block[tierN - 1];
    b.durability = tier.dur.shield;
  } else if (t.armor) {
    b.armor = +(t.armor * tier.mult).toFixed(2);
    b.durability = tier.dur.armor;
  } else {
    b.durability = null; // jewellery never breaks
  }
  return b;
}

/** All bases. */
export const BASES = DEFS.map(buildBase);

/** Lookup by id. */
export const BASE_BY_ID = Object.fromEntries(BASES.map((b) => [b.id, b]));

/** Bases of a type, sorted by tier. */
export function basesForType(type) {
  return BASES.filter((b) => b.type === type).sort((a, b) => a.tier - b.tier);
}

/**
 * Bases of a type that may drop at `ilvl`. Falls back to the closest tier when none fits.
 */
export function basesForIlvl(type, ilvl) {
  const all = basesForType(type);
  const fit = all.filter((b) => ilvl >= b.minLevel && ilvl <= b.maxLevel);
  if (fit.length) return fit;
  return ilvl < all[0].minLevel ? all.filter((b) => b.tier === all[0].tier) : all.filter((b) => b.tier === all[all.length - 1].tier);
}
