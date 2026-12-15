// Ausrüstung der Tiere: vier Plätze für Reittiere, drei für Begleiter. Jede Rolle trägt einen Satz, den das gerade
// gerufene Tier benutzt. Stücke werden einmal gekauft und gehören dann dem Helden (G.animals.ownsGear / buyGear).
// Namen stehen in den Sprachdateien unter beasts.gear.<id>, die Wirkung kommt aus den Werten hier (gearLines).
const A = 'assets/icons/';
const g = (slot, id, tier, rarity, icon, stats) => ({ id, slot, tier, rarity, icon: A + icon, ...stats });

export const MOUNT_SLOTS = ['saddle', 'barding', 'shoes', 'reins'];
export const PET_SLOTS = ['collar', 'harness', 'charm'];

export const MOUNT_EQUIPMENT_CATALOG = [
  g('saddle', 'saddle_crude', 1, 'common', 'crafting/leather/Common/common-0-0.png', { speedBonusPct: 8, staminaBonus: 10 }),
  g('saddle', 'saddle_wanderer', 2, 'magic', 'crafting/leather/Crude/crude-0-1.png', { speedBonusPct: 15, staminaBonus: 25 }),
  g('saddle', 'saddle_war', 3, 'rare', 'crafting/leather/Rare/rare-0-0.png', { speedBonusPct: 24, staminaBonus: 45, armorBonus: 20 }),
  g('saddle', 'saddle_emberlord', 4, 'legendary', 'crafting/leather/Legendary/legendary-0-0.png', { speedBonusPct: 36, staminaBonus: 70, armorBonus: 35, flameBurst: true }),
  g('saddle', 'saddle_eternal_hunt', 4, 'unique', 'crafting/leather/Epic/epic-0-0.png', { speedBonusPct: 50, staminaBonus: 100, armorBonus: 50, longSprint: true }),

  g('barding', 'barding_quilted', 1, 'common', 'armor/bodyArmor/BodyArmor_1.png', { armorBonus: 15, dmgReductionPct: 3 }),
  g('barding', 'barding_chain', 2, 'magic', 'armor/bodyArmor/BodyArmor_2.png', { armorBonus: 35, dmgReductionPct: 7 }),
  g('barding', 'barding_ashsteel', 3, 'rare', 'armor/bodyArmor/BodyArmor_3.png', { armorBonus: 75, dmgReductionPct: 15 }),
  g('barding', 'barding_cinderforged', 4, 'legendary', 'armor/bodyArmor/BodyArmor_4.png', { armorBonus: 120, dmgReductionPct: 22, thornsDmg: 25 }),
  g('barding', 'barding_aegis', 4, 'unique', 'armor/bodyArmor/BodyArmor_10.png', { armorBonus: 160, dmgReductionPct: 30, regenHp: 6 }),

  g('shoes', 'shoes_rustic', 1, 'common', 'armor/boots/Boots_1.png', { speedBonusPct: 5 }),
  g('shoes', 'shoes_forged', 2, 'magic', 'armor/boots/Boots_2.png', { speedBonusPct: 12, terrainSafe: true }),
  g('shoes', 'shoes_silver', 3, 'rare', 'armor/boots/Boots_3.png', { speedBonusPct: 20, sprintRechargePct: 25, terrainSafe: true }),
  g('shoes', 'shoes_meteor', 4, 'legendary', 'armor/boots/Boots_4.png', { speedBonusPct: 30, sprintRechargePct: 40, trampleEffect: true }),
  g('shoes', 'shoes_windrunner', 4, 'unique', 'armor/boots/Boots_10.png', { speedBonusPct: 45, sprintRechargePct: 60, terrainSafe: true }),

  g('reins', 'reins_rope', 1, 'common', 'armor/belts/Belt_1.png', { handlingBonusPct: 8 }),
  g('reins', 'reins_brass', 2, 'magic', 'armor/belts/Belt_2.png', { handlingBonusPct: 16, staminaBonus: 15 }),
  g('reins', 'reins_runic', 3, 'rare', 'armor/belts/Belt_3.png', { handlingBonusPct: 26, staminaBonus: 30 }),
  g('reins', 'reins_drakescale', 4, 'legendary', 'armor/belts/Belt_4.png', { handlingBonusPct: 38, staminaBonus: 55, evadeBonusPct: 12 }),
  g('reins', 'reins_starwind', 4, 'unique', 'armor/belts/Belt_10.png', { handlingBonusPct: 50, staminaBonus: 90, unstoppable: true }),
];

export const PET_EQUIPMENT_CATALOG = [
  g('collar', 'collar_leather', 1, 'common', 'armor/belts/Belt_5.png', { powerPct: 6 }),
  g('collar', 'collar_spiked', 2, 'magic', 'armor/belts/Belt_6.png', { powerPct: 12, thornsDmg: 10 }),
  g('collar', 'collar_hunter', 3, 'rare', 'armor/belts/Belt_7.png', { powerPct: 20, staminaBonus: 15 }),
  g('collar', 'collar_emberfang', 4, 'legendary', 'armor/belts/Belt_8.png', { powerPct: 32, thornsDmg: 25 }),
  g('collar', 'collar_firstpack', 4, 'unique', 'armor/belts/Belt_9.png', { powerPct: 45, staminaBonus: 30 }),

  g('harness', 'harness_padded', 1, 'common', 'armor/bodyArmor/BodyArmor_5.png', { lifePct: 8, armorPct: 3 }),
  g('harness', 'harness_scale', 2, 'magic', 'armor/bodyArmor/BodyArmor_6.png', { lifePct: 16, armorPct: 6 }),
  g('harness', 'harness_warden', 3, 'rare', 'armor/bodyArmor/BodyArmor_7.png', { lifePct: 28, armorPct: 10 }),
  g('harness', 'harness_ashplate', 4, 'legendary', 'armor/bodyArmor/BodyArmor_8.png', { lifePct: 42, armorPct: 16 }),
  g('harness', 'harness_grove', 4, 'unique', 'armor/bodyArmor/BodyArmor_9.png', { lifePct: 60, armorPct: 20 }),

  g('charm', 'charm_bone', 1, 'common', 'jewelry/necklaces/Necklace_1.png', { sprintRechargePct: 10, lootRange: 2 }),
  g('charm', 'charm_wind', 2, 'magic', 'jewelry/necklaces/Necklace_2.png', { sprintRechargePct: 18, speedBonusPct: 6, lootRange: 4 }),
  g('charm', 'charm_moon', 3, 'rare', 'jewelry/necklaces/Necklace_3.png', { sprintRechargePct: 30, speedBonusPct: 10, lootRange: 6 }),
  g('charm', 'charm_pyre', 4, 'legendary', 'jewelry/necklaces/Necklace_4.png', { sprintRechargePct: 45, powerPct: 12, lootRange: 8 }),
  g('charm', 'charm_weave', 4, 'unique', 'jewelry/necklaces/Necklace_10.png', { sprintRechargePct: 65, speedBonusPct: 15, lootRange: 12 }),
];

export const GEAR = [...MOUNT_EQUIPMENT_CATALOG, ...PET_EQUIPMENT_CATALOG];
const PRICE = { common: { gold: 180 }, magic: { gold: 900, essence: 6 }, rare: { gold: 3600, essence: 18 }, legendary: { gold: 12000, essence: 45 }, unique: { gold: 28000, essence: 90 } };
const LEVEL = { common: 1, magic: 5, rare: 11, legendary: 18, unique: 24 };
export const gearPrice = (it) => PRICE[it.rarity] || PRICE.common;
export const gearLevel = (it) => LEVEL[it.rarity] || 1;
export const gearRole = (it) => (PET_SLOTS.includes(it?.slot) ? 'pet' : 'mount');

const STAT_KEYS = ['speedBonusPct', 'staminaBonus', 'powerPct', 'lifePct', 'armorPct', 'armorBonus', 'dmgReductionPct', 'handlingBonusPct', 'sprintRechargePct', 'evadeBonusPct', 'regenHp', 'thornsDmg', 'lootRange'];
const FLAG_KEYS = ['terrainSafe', 'unstoppable', 'flameBurst', 'trampleEffect', 'longSprint'];
/** [{k, v}] der Wirkungen eines Stücks; die Texte stehen unter beasts.stat.<k>. */
export const gearLines = (it) => [...STAT_KEYS.filter((k) => it?.[k]).map((k) => ({ k, v: it[k] })), ...FLAG_KEYS.filter((k) => it?.[k]).map((k) => ({ k, v: null }))];

const byId = new Map(GEAR.map((x) => [x.id, x]));
export const getMountEquipmentItem = (id) => byId.get(id) || null;

function total(equipment, slots) {
  const out = {};
  for (const s of slots) {
    const raw = equipment?.[s], it = typeof raw === 'string' ? byId.get(raw) : raw;
    for (const { k, v } of gearLines(it)) out[k] = v === null ? true : (out[k] || 0) + v;
  }
  return out;
}
/** Summe der getragenen Stücke; fehlende Werte fehlen auch im Ergebnis. */
export const getMountEquipmentStats = (equipment = {}) => total(equipment, MOUNT_SLOTS);
export const getPetEquipmentStats = (equipment = {}) => total(equipment, PET_SLOTS);
