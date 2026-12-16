// Unique items (DESIGN §8): fixed base, fixed affix list, one effect, hand-written name + lore.
// Affix VALUES scale with the drop's item level (rolled in the upper half of the best tier
// available at max(ilvl, minLevel)), so a unique stays relevant on higher difficulties.
// `mod` uses the same ids as legendary effects (LEGENDARY_MODS) so the same code implements both.

import { LEGENDARY_MODS } from './legendaries.js';

function U(id, name, base, mod, affixes, minLevel, lore, tint) {
  return { id, name, base, mod, cls: LEGENDARY_MODS[mod].cls, affixes, minLevel, lore, describe: LEGENDARY_MODS[mod].text, tint };
}

export const UNIQUES = [
  U('greymantle', 'Greymantle, Shroud of the Last Watch', 'chest_blackiron', 'lowLifeWard',
    ['armorPct', 'life', 'resAll', 'lifeRegen'], 10,
    'Woven from the cloaks of the forty who held the wall. Thirty-nine of them are still in it.', '#b8bcc4'),
  U('varkhulsHorn', "Solvar's Fractured Seal", 'amulet_talisman', 'killExplode',
    ['fireDmgPct', 'critDmg', 'dmgPct', 'resFire'], 22,
    'Broken from Solvar’s outer astrolabe ring on the night of the Breaking. It still hums with Uldrun crystal fire.', '#ffc458'),
  U('bellThatHeld', 'The Bell That Did Not Crack', 'shield_heater', 'fifthHitShock',
    ['armor', 'blockChance', 'resAll', 'thorns'], 8,
    'Eleven bells broke the night Solvar sealed the station. This one was too stubborn.', '#e2b46e'),
  U('sealOfTheOrder', 'Seal of the Order of Silence', 'ring_ashgold', 'lightBurn',
    ['lifeOnHit', 'magicFind', 'cdrPct', 'xpPct'], 12,
    'Pressed into the wax of a thousand oaths. Now it presses into flesh.', '#ffd27a'),
  U('drownmothersCoil', "Drownmother's Coil", 'belt_studded', 'potionNova',
    ['life', 'resFrost', 'potionPct', 'lifePct'], 15,
    'Cut from her own arm. It still tightens when it is thirsty.', '#9fd8c8'),
  U('fieldReapersDue', "The Field-Reaper's Due", 'scythe_iron', 'critFreeze',
    ['physDmgPct', 'atkSpeedPct', 'lifeSteal', 'areaDmgPct'], 8,
    'The first frost always takes the last sheaf.', '#c8d4e0'),
  U('abbotsUndertow', "The Abbot's Undertow", 'staff_ironbound', 'novaFrostField',
    ['frostDmgPct', 'castSpeedPct', 'resourceRegen', 'skill_rimeBurst'], 12,
    'He preached of still waters. The waters listened, and rose.', '#8fd0d8'),
  U('slagjawsFists', "Shaftbreaker's Furnace Fists", 'gloves_cinder', 'cycloneFireTrail',
    ['fireDmgPct', 'atkSpeedPct', 'lifeOnHit', 'skill_ironCyclone'], 18,
    'He punched the forge until it agreed to live inside his hands.', '#ff8a4a'),
  U('bonewrightsDiadem', "Bonewright's Diadem", 'helm_crown', 'golemTrio',
    ['minionDmgPct', 'life', 'cdrPct', 'skill_barrowGolem'], 16,
    'Every tooth on it was a gift. Not every giver was willing.', '#efe2c4'),
  U('cinderwalk', 'Cinderwalk', 'boots_ashsteel', 'dodgeFlameBurst',
    ['moveSpeedPct', 'resFire', 'armor', 'life'], 10,
    'The courier ran the Ember Shafts road with the news. She arrived on fire, and on time.', '#ffa070'),
];

/** Lookup by id. */
export const UNIQUE_BY_ID = Object.fromEntries(UNIQUES.map((u) => [u.id, u]));
