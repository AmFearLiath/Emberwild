// Settlement Masterpieces & Guild Trials System for Emberwild.
// Defines unique journeyman-to-master masterpiece trials for each workshop.
// 100% localized through i18n and zero-emoji compliant.
import { t } from '../core/i18n.js';

export const SETTLEMENT_MASTERPIECES = [
  // 1. ARKAN-SCHMIEDE & WAFFENKAMMER
  {
    id: 'masterpiece_forge_crown',
    buildingId: 'arcane_forge',
    nameKey: 'settlement_masterpieces.forge_crown.name',
    descKey: 'settlement_masterpieces.forge_crown.desc',
    loreQuoteKey: 'settlement_masterpieces.forge_crown.lore',
    perkKey: 'settlement_masterpieces.forge_crown.perk',
    stationIndex: 0, // Anvil
    cost: { gold: 200, iron: 25, stone: 10 },
    bonus: { ironOutputPct: 15, defenseBonus: 2 },
  },

  // 2. SÄGEWERK & HOLZFÄLLERLAGER
  {
    id: 'masterpiece_lumber_bow',
    buildingId: 'lumber_mill',
    nameKey: 'settlement_masterpieces.lumber_bow.name',
    descKey: 'settlement_masterpieces.lumber_bow.desc',
    loreQuoteKey: 'settlement_masterpieces.lumber_bow.lore',
    perkKey: 'settlement_masterpieces.lumber_bow.perk',
    stationIndex: 0, // Sawing bench
    cost: { gold: 200, wood: 35, iron: 10 },
    bonus: { woodOutputPct: 15, defenseBonus: 2 },
  },

  // 3. STEINMETZ-GILDE & STEINBRUCH
  {
    id: 'masterpiece_mason_obelisk',
    buildingId: 'mason_guild',
    nameKey: 'settlement_masterpieces.mason_obelisk.name',
    descKey: 'settlement_masterpieces.mason_obelisk.desc',
    loreQuoteKey: 'settlement_masterpieces.mason_obelisk.lore',
    perkKey: 'settlement_masterpieces.mason_obelisk.perk',
    stationIndex: 0, // Mason chiseling bench
    cost: { gold: 200, stone: 35, iron: 15 },
    bonus: { stoneOutputPct: 15, defenseBonus: 2 },
  },

  // 4. DRUIDEN-HAIN & NATUR-SANKTUM
  {
    id: 'masterpiece_druid_elixir',
    buildingId: 'druid_sanctuary',
    nameKey: 'settlement_masterpieces.druid_elixir.name',
    descKey: 'settlement_masterpieces.druid_elixir.desc',
    loreQuoteKey: 'settlement_masterpieces.druid_elixir.lore',
    perkKey: 'settlement_masterpieces.druid_elixir.perk',
    stationIndex: 0, // Alchemy altar
    cost: { gold: 200, essence: 25, wood: 15 },
    bonus: { essenceOutputPct: 15, defenseBonus: 2 },
  },

  // 5. KÖNIGLICHE REITSTÄLLE & GESTÜT
  {
    id: 'masterpiece_stables_harness',
    buildingId: 'royal_stables',
    nameKey: 'settlement_masterpieces.stables_harness.name',
    descKey: 'settlement_masterpieces.stables_harness.desc',
    loreQuoteKey: 'settlement_masterpieces.stables_harness.lore',
    perkKey: 'settlement_masterpieces.stables_harness.perk',
    stationIndex: 0, // Saddle workbench
    cost: { gold: 220, iron: 15, wood: 15 },
    bonus: { mountSpeedPct: 5, defenseBonus: 2 },
  },

  // 6. GROSSE TAVERNE & FESTSAAL
  {
    id: 'masterpiece_tavern_brew',
    buildingId: 'grand_tavern',
    nameKey: 'settlement_masterpieces.tavern_brew.name',
    descKey: 'settlement_masterpieces.tavern_brew.desc',
    loreQuoteKey: 'settlement_masterpieces.tavern_brew.lore',
    perkKey: 'settlement_masterpieces.tavern_brew.perk',
    stationIndex: 0, // Brew kettle
    cost: { gold: 220, food: 30, wood: 15 },
    bonus: { goldOutputPct: 15, defenseBonus: 2 },
  },

  // 7. WACH-BASTION & NORDTOR-KASERNE
  {
    id: 'masterpiece_bastion_shield',
    buildingId: 'watch_bastion',
    nameKey: 'settlement_masterpieces.bastion_shield.name',
    descKey: 'settlement_masterpieces.bastion_shield.desc',
    loreQuoteKey: 'settlement_masterpieces.bastion_shield.lore',
    perkKey: 'settlement_masterpieces.bastion_shield.perk',
    stationIndex: 0, // Weapon training bench
    cost: { gold: 200, iron: 30, wood: 15 },
    bonus: { defenseBonus: 4 },
  },

  // 8. EMBER-GUTSHOF & VIEHZUCHT
  {
    id: 'masterpiece_farm_horn',
    buildingId: 'ember_farm',
    nameKey: 'settlement_masterpieces.farm_horn.name',
    descKey: 'settlement_masterpieces.farm_horn.desc',
    loreQuoteKey: 'settlement_masterpieces.farm_horn.lore',
    perkKey: 'settlement_masterpieces.farm_horn.perk',
    stationIndex: 0, // Threshing table
    cost: { gold: 200, food: 35, essence: 15 },
    bonus: { foodOutputPct: 15, defenseBonus: 2 },
  },

  // 9. EMBER-PLANTAGE & OBSTHAINE
  {
    id: 'masterpiece_plantation_sun',
    buildingId: 'ember_plantation',
    nameKey: 'settlement_masterpieces.plantation_sun.name',
    descKey: 'settlement_masterpieces.plantation_sun.desc',
    loreQuoteKey: 'settlement_masterpieces.plantation_sun.lore',
    perkKey: 'settlement_masterpieces.plantation_sun.perk',
    stationIndex: 0, // Herb press
    cost: { gold: 200, food: 25, essence: 20 },
    bonus: { foodOutputPct: 10, essenceOutputPct: 10, defenseBonus: 2 },
  },
];

/**
 * Register a custom masterpiece dynamically (extensibility for quests, seasonal events, mods).
 */
export function registerMasterpiece(masterpieceDef) {
  if (!masterpieceDef || !masterpieceDef.id) return false;
  const existingIdx = SETTLEMENT_MASTERPIECES.findIndex((m) => m.id === masterpieceDef.id);
  if (existingIdx >= 0) {
    SETTLEMENT_MASTERPIECES[existingIdx] = masterpieceDef;
  } else {
    SETTLEMENT_MASTERPIECES.push(masterpieceDef);
  }
  return true;
}

/**
 * Look up the masterpiece definition for a given building.
 */
export function getMasterpieceForBuilding(buildingId) {
  return SETTLEMENT_MASTERPIECES.find((m) => m.buildingId === buildingId) || null;
}

/**
 * Retrieve fully resolved i18n text strings for a masterpiece.
 */
export function getMasterpieceText(masterpiece) {
  if (!masterpiece) return { name: '', desc: '', loreQuote: '', perk: '' };
  return {
    name: t(masterpiece.nameKey, masterpiece.id),
    desc: t(masterpiece.descKey, ''),
    loreQuote: t(masterpiece.loreQuoteKey, ''),
    perk: t(masterpiece.perkKey, ''),
  };
}

