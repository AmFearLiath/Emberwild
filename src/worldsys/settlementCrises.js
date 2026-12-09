// Settlement Crises & Incidents System for Emberwild.
// Extensible registry for minor workshop incidents and major council dilemmas.
// 100% localized through i18n and zero-emoji compliant.
import { t } from '../core/i18n.js';

export const SETTLEMENT_INCIDENTS = [
  // --- WACH-BASTION & KASERNE ---
  {
    id: 'north_scouts',
    nameKey: 'settlement_crises.north_scouts.name',
    descKey: 'settlement_crises.north_scouts.desc',
    buildingId: 'watch_bastion',
    minTier: 1,
    requiredDefense: 4,
    penalty: { iron: 12, gold: 25 },
    masterSpeaker: 'torin',
    resolveQuoteKey: 'settlement_crises.north_scouts.resolve_quote',
    failureMessageKey: 'settlement_crises.north_scouts.failure_message',
  },
  {
    id: 'tunnel_saboteurs',
    nameKey: 'settlement_crises.tunnel_saboteurs.name',
    descKey: 'settlement_crises.tunnel_saboteurs.desc',
    buildingId: 'watch_bastion',
    minTier: 2,
    requiredDefense: 7,
    penalty: { iron: 25, stone: 20, gold: 40 },
    masterSpeaker: 'torin',
    resolveQuoteKey: 'settlement_crises.tunnel_saboteurs.resolve_quote',
    failureMessageKey: 'settlement_crises.tunnel_saboteurs.failure_message',
  },

  // --- SÄGEWERK & HOLZFÄLLERLAGER ---
  {
    id: 'spark_fire',
    nameKey: 'settlement_crises.spark_fire.name',
    descKey: 'settlement_crises.spark_fire.desc',
    buildingId: 'lumber_mill',
    minTier: 1,
    requiredDefense: 3,
    penalty: { wood: 20 },
    masterSpeaker: 'kael',
    resolveQuoteKey: 'settlement_crises.spark_fire.resolve_quote',
    failureMessageKey: 'settlement_crises.spark_fire.failure_message',
  },
  {
    id: 'timber_thieves',
    nameKey: 'settlement_crises.timber_thieves.name',
    descKey: 'settlement_crises.timber_thieves.desc',
    buildingId: 'lumber_mill',
    minTier: 2,
    requiredDefense: 6,
    penalty: { wood: 35, gold: 20 },
    masterSpeaker: 'kael',
    resolveQuoteKey: 'settlement_crises.timber_thieves.resolve_quote',
    failureMessageKey: 'settlement_crises.timber_thieves.failure_message',
  },

  // --- DRUIDEN-HAIN & NATUR-SANKTUM ---
  {
    id: 'ash_blight',
    nameKey: 'settlement_crises.ash_blight.name',
    descKey: 'settlement_crises.ash_blight.desc',
    buildingId: 'druid_sanctuary',
    minTier: 1,
    requiredDefense: 3,
    penalty: { essence: 14, food: 10 },
    masterSpeaker: 'senna',
    resolveQuoteKey: 'settlement_crises.ash_blight.resolve_quote',
    failureMessageKey: 'settlement_crises.ash_blight.failure_message',
  },
  {
    id: 'corrupted_bloom',
    nameKey: 'settlement_crises.corrupted_bloom.name',
    descKey: 'settlement_crises.corrupted_bloom.desc',
    buildingId: 'druid_sanctuary',
    minTier: 2,
    requiredDefense: 6,
    penalty: { essence: 26, food: 15 },
    masterSpeaker: 'senna',
    resolveQuoteKey: 'settlement_crises.corrupted_bloom.resolve_quote',
    failureMessageKey: 'settlement_crises.corrupted_bloom.failure_message',
  },

  // --- ARKAN-SCHMIEDE & WAFFENKAMMER ---
  {
    id: 'forge_rupture',
    nameKey: 'settlement_crises.forge_rupture.name',
    descKey: 'settlement_crises.forge_rupture.desc',
    buildingId: 'arcane_forge',
    minTier: 1,
    requiredDefense: 4,
    penalty: { iron: 15, gold: 20 },
    masterSpeaker: 'aldric',
    resolveQuoteKey: 'settlement_crises.forge_rupture.resolve_quote',
    failureMessageKey: 'settlement_crises.forge_rupture.failure_message',
  },
  {
    id: 'slag_overheat',
    nameKey: 'settlement_crises.slag_overheat.name',
    descKey: 'settlement_crises.slag_overheat.desc',
    buildingId: 'arcane_forge',
    minTier: 2,
    requiredDefense: 7,
    penalty: { iron: 30, gold: 35 },
    masterSpeaker: 'aldric',
    resolveQuoteKey: 'settlement_crises.slag_overheat.resolve_quote',
    failureMessageKey: 'settlement_crises.slag_overheat.failure_message',
  },

  // --- STEINMETZ-GILDE & STEINBRUCH ---
  {
    id: 'quarry_collapse',
    nameKey: 'settlement_crises.quarry_collapse.name',
    descKey: 'settlement_crises.quarry_collapse.desc',
    buildingId: 'mason_guild',
    minTier: 1,
    requiredDefense: 3,
    penalty: { stone: 20 },
    masterSpeaker: 'boran',
    resolveQuoteKey: 'settlement_crises.quarry_collapse.resolve_quote',
    failureMessageKey: 'settlement_crises.quarry_collapse.failure_message',
  },
  {
    id: 'crystal_fissure',
    nameKey: 'settlement_crises.crystal_fissure.name',
    descKey: 'settlement_crises.crystal_fissure.desc',
    buildingId: 'mason_guild',
    minTier: 2,
    requiredDefense: 6,
    penalty: { stone: 35, gold: 25 },
    masterSpeaker: 'boran',
    resolveQuoteKey: 'settlement_crises.crystal_fissure.resolve_quote',
    failureMessageKey: 'settlement_crises.crystal_fissure.failure_message',
  },

  // --- EMBER-GUTSHOF & VIEHZUCHT ---
  {
    id: 'predator_prowl',
    nameKey: 'settlement_crises.predator_prowl.name',
    descKey: 'settlement_crises.predator_prowl.desc',
    buildingId: 'ember_farm',
    minTier: 1,
    requiredDefense: 3,
    penalty: { food: 25 },
    masterSpeaker: 'martha',
    resolveQuoteKey: 'settlement_crises.predator_prowl.resolve_quote',
    failureMessageKey: 'settlement_crises.predator_prowl.failure_message',
  },
  {
    id: 'stampede_scare',
    nameKey: 'settlement_crises.stampede_scare.name',
    descKey: 'settlement_crises.stampede_scare.desc',
    buildingId: 'ember_farm',
    minTier: 2,
    requiredDefense: 6,
    penalty: { food: 40, wood: 15 },
    masterSpeaker: 'martha',
    resolveQuoteKey: 'settlement_crises.stampede_scare.resolve_quote',
    failureMessageKey: 'settlement_crises.stampede_scare.failure_message',
  },

  // --- EMBER-PLANTAGE & OBSTHAINE ---
  {
    id: 'frost_bloom',
    nameKey: 'settlement_crises.frost_bloom.name',
    descKey: 'settlement_crises.frost_bloom.desc',
    buildingId: 'ember_plantation',
    minTier: 1,
    requiredDefense: 3,
    penalty: { food: 20, essence: 8 },
    masterSpeaker: 'veda',
    resolveQuoteKey: 'settlement_crises.frost_bloom.resolve_quote',
    failureMessageKey: 'settlement_crises.frost_bloom.failure_message',
  },
  {
    id: 'locust_swarm',
    nameKey: 'settlement_crises.locust_swarm.name',
    descKey: 'settlement_crises.locust_swarm.desc',
    buildingId: 'ember_plantation',
    minTier: 2,
    requiredDefense: 6,
    penalty: { food: 35, essence: 16 },
    masterSpeaker: 'veda',
    resolveQuoteKey: 'settlement_crises.locust_swarm.resolve_quote',
    failureMessageKey: 'settlement_crises.locust_swarm.failure_message',
  },

  // --- KÖNIGLICHE REITSTÄLLE & GESTÜT ---
  {
    id: 'stable_panic',
    nameKey: 'settlement_crises.stable_panic.name',
    descKey: 'settlement_crises.stable_panic.desc',
    buildingId: 'royal_stables',
    minTier: 1,
    requiredDefense: 3,
    penalty: { gold: 25 },
    masterSpeaker: 'garrick',
    resolveQuoteKey: 'settlement_crises.stable_panic.resolve_quote',
    failureMessageKey: 'settlement_crises.stable_panic.failure_message',
  },
  {
    id: 'caravan_ambush',
    nameKey: 'settlement_crises.caravan_ambush.name',
    descKey: 'settlement_crises.caravan_ambush.desc',
    buildingId: 'royal_stables',
    minTier: 2,
    requiredDefense: 6,
    penalty: { gold: 45, wood: 20 },
    masterSpeaker: 'garrick',
    resolveQuoteKey: 'settlement_crises.caravan_ambush.resolve_quote',
    failureMessageKey: 'settlement_crises.caravan_ambush.failure_message',
  },

  // --- GROSSE TAVERNE & FESTSAAL ---
  {
    id: 'cellar_infestation',
    nameKey: 'settlement_crises.cellar_infestation.name',
    descKey: 'settlement_crises.cellar_infestation.desc',
    buildingId: 'grand_tavern',
    minTier: 1,
    requiredDefense: 3,
    penalty: { food: 15, gold: 20 },
    masterSpeaker: 'balin',
    resolveQuoteKey: 'settlement_crises.cellar_infestation.resolve_quote',
    failureMessageKey: 'settlement_crises.cellar_infestation.failure_message',
  },
  {
    id: 'drunken_brawl',
    nameKey: 'settlement_crises.drunken_brawl.name',
    descKey: 'settlement_crises.drunken_brawl.desc',
    buildingId: 'grand_tavern',
    minTier: 2,
    requiredDefense: 5,
    penalty: { gold: 35, food: 15 },
    masterSpeaker: 'balin',
    resolveQuoteKey: 'settlement_crises.drunken_brawl.resolve_quote',
    failureMessageKey: 'settlement_crises.drunken_brawl.failure_message',
  },
];

/**
 * Register a new incident dynamically (extensibility hook for quests, seasons, mods).
 */
export function registerSettlementIncident(incidentDef) {
  if (!incidentDef || !incidentDef.id) return false;
  const existingIdx = SETTLEMENT_INCIDENTS.findIndex((i) => i.id === incidentDef.id);
  if (existingIdx >= 0) {
    SETTLEMENT_INCIDENTS[existingIdx] = incidentDef;
  } else {
    SETTLEMENT_INCIDENTS.push(incidentDef);
  }
  return true;
}

/**
 * Resolve localized text strings for an incident cleanly via i18n.
 */
export function getIncidentText(incident) {
  if (!incident) return { name: '', desc: '', resolveQuote: '', failureMessage: '' };
  return {
    name: t(incident.nameKey, incident.id),
    desc: t(incident.descKey, ''),
    resolveQuote: t(incident.resolveQuoteKey, ''),
    failureMessage: t(incident.failureMessageKey, ''),
  };
}

/**
 * Calculate the defense score of a workshop based on its level, assigned workers, and master presence.
 */
export function calculateDefenseScore(sm, buildingId) {
  if (!sm || !buildingId) return 0;
  const level = sm.getBuildingLevel(buildingId);
  if (level <= 0) return 0;

  // Level contribution: Tier 1 = 2, Tier 2 = 4, Tier 3 = 6
  let score = level * 2;

  const cfg = sm.getBuildingConfig(buildingId);
  const masterId = sm.getMasterForBuilding ? sm.getMasterForBuilding(buildingId) : sm.getBuildingMaster?.(buildingId);

  if (cfg.workers && cfg.workers.length > 0) {
    for (const wId of cfg.workers) {
      const prog = sm.getWorkerProgress(wId, buildingId);
      // Ranks: Hilfskraft (0) = 1 pt, Lehrling (1) = 2 pts, Geselle (2) = 3 pts, Meister (3) = 4 pts
      score += ((prog.rank || 0) + 1);
      if (wId === masterId) {
        score += 3; // Master leadership defense bonus
      }
    }
  }

  return score;
}

/**
 * Pick an incident prioritizing constructed buildings with adequate tier and preventing back-to-back repetitions.
 */
export function pickNextIncident(sm, excludeLastId = null) {
  if (!sm) return SETTLEMENT_INCIDENTS[0];

  // Filter incidents eligible for constructed buildings meeting the minTier requirement
  let eligible = SETTLEMENT_INCIDENTS.filter((inc) => {
    const lvl = sm.getBuildingLevel(inc.buildingId);
    return lvl >= (inc.minTier || 1);
  });

  // If no building meets tier requirements, fall back to any incident for constructed buildings
  if (eligible.length === 0) {
    eligible = SETTLEMENT_INCIDENTS.filter((inc) => sm.getBuildingLevel(inc.buildingId) > 0);
  }

  // If nothing is built at all, fall back to full pool
  if (eligible.length === 0) {
    eligible = SETTLEMENT_INCIDENTS;
  }

  // Avoid repeating the exact same incident back-to-back if more than one option exists
  if (excludeLastId && eligible.length > 1) {
    const withoutLast = eligible.filter((inc) => inc.id !== excludeLastId);
    if (withoutLast.length > 0) {
      eligible = withoutLast;
    }
  }

  return eligible[Math.floor(Math.random() * eligible.length)];
}

// ============================================================================
// SELTENE GROSSKRISEN & RATS-DILEMMATA (Major Crises & Council Decisions)
// ============================================================================

export const MAJOR_CRISES = [
  {
    id: 'major_maelstrom',
    nameKey: 'settlement_crises.major_maelstrom.name',
    descKey: 'settlement_crises.major_maelstrom.desc',
    speakerKey: 'settlement_crises.major_maelstrom.speaker',
    speakerNpc: 'varek',
    minTownTier: 2,
    affectedBuildings: ['lumber_mill', 'ember_plantation'],
    optionResource: {
      id: 'resource',
      labelKey: 'settlement_crises.major_maelstrom.opt_res_label',
      descKey: 'settlement_crises.major_maelstrom.opt_res_desc',
      outcomeKey: 'settlement_crises.major_maelstrom.opt_res_outcome',
      cost: { wood: 45, stone: 35, iron: 20 },
    },
    optionMaster: {
      id: 'master',
      labelKey: 'settlement_crises.major_maelstrom.opt_mas_label',
      descKey: 'settlement_crises.major_maelstrom.opt_mas_desc',
      successOutcomeKey: 'settlement_crises.major_maelstrom.opt_mas_success',
      failureOutcomeKey: 'settlement_crises.major_maelstrom.opt_mas_failure',
      leadBuildingId: 'lumber_mill',
      secondaryBuildingId: 'mason_guild',
      baseChance: 0.50,
      rewardXp: 220,
    },
    optionCombat: {
      id: 'combat',
      labelKey: 'settlement_crises.major_maelstrom.opt_com_label',
      descKey: 'settlement_crises.major_maelstrom.opt_com_desc',
      outcomeKey: 'settlement_crises.major_maelstrom.opt_com_outcome',
      gate: 'north',
      spawnCoords: { x: 3.4, z: -44.0 },
      enemyType: 'fire',
      threatTitleKey: 'settlement_crises.major_maelstrom.combat_title',
    },
  },
  {
    id: 'major_warband',
    nameKey: 'settlement_crises.major_warband.name',
    descKey: 'settlement_crises.major_warband.desc',
    speakerKey: 'settlement_crises.major_warband.speaker',
    speakerNpc: 'torin',
    minTownTier: 2,
    affectedBuildings: ['watch_bastion', 'arcane_forge'],
    optionResource: {
      id: 'resource',
      labelKey: 'settlement_crises.major_warband.opt_res_label',
      descKey: 'settlement_crises.major_warband.opt_res_desc',
      outcomeKey: 'settlement_crises.major_warband.opt_res_outcome',
      cost: { iron: 40, stone: 40, gold: 50 },
    },
    optionMaster: {
      id: 'master',
      labelKey: 'settlement_crises.major_warband.opt_mas_label',
      descKey: 'settlement_crises.major_warband.opt_mas_desc',
      successOutcomeKey: 'settlement_crises.major_warband.opt_mas_success',
      failureOutcomeKey: 'settlement_crises.major_warband.opt_mas_failure',
      leadBuildingId: 'watch_bastion',
      secondaryBuildingId: 'arcane_forge',
      baseChance: 0.45,
      rewardXp: 260,
    },
    optionCombat: {
      id: 'combat',
      labelKey: 'settlement_crises.major_warband.opt_com_label',
      descKey: 'settlement_crises.major_warband.opt_com_desc',
      outcomeKey: 'settlement_crises.major_warband.opt_com_outcome',
      gate: 'north',
      spawnCoords: { x: 3.4, z: -44.0 },
      enemyType: 'physical',
      threatTitleKey: 'settlement_crises.major_warband.combat_title',
    },
  },
  {
    id: 'major_blight',
    nameKey: 'settlement_crises.major_blight.name',
    descKey: 'settlement_crises.major_blight.desc',
    speakerKey: 'settlement_crises.major_blight.speaker',
    speakerNpc: 'senna',
    minTownTier: 2,
    affectedBuildings: ['druid_sanctuary', 'ember_farm'],
    optionResource: {
      id: 'resource',
      labelKey: 'settlement_crises.major_blight.opt_res_label',
      descKey: 'settlement_crises.major_blight.opt_res_desc',
      outcomeKey: 'settlement_crises.major_blight.opt_res_outcome',
      cost: { essence: 40, food: 35, gold: 40 },
    },
    optionMaster: {
      id: 'master',
      labelKey: 'settlement_crises.major_blight.opt_mas_label',
      descKey: 'settlement_crises.major_blight.opt_mas_desc',
      successOutcomeKey: 'settlement_crises.major_blight.opt_mas_success',
      failureOutcomeKey: 'settlement_crises.major_blight.opt_mas_failure',
      leadBuildingId: 'druid_sanctuary',
      secondaryBuildingId: 'ember_farm',
      baseChance: 0.50,
      rewardXp: 230,
    },
    optionCombat: {
      id: 'combat',
      labelKey: 'settlement_crises.major_blight.opt_com_label',
      descKey: 'settlement_crises.major_blight.opt_com_desc',
      outcomeKey: 'settlement_crises.major_blight.opt_com_outcome',
      gate: 'south',
      spawnCoords: { x: 22.0, z: 28.0 },
      enemyType: 'poison',
      threatTitleKey: 'settlement_crises.major_blight.combat_title',
    },
  },
];

/**
 * Register a new major crisis dynamically (extensibility hook for quests, seasons, mods).
 */
export function registerMajorCrisis(crisisDef) {
  if (!crisisDef || !crisisDef.id) return false;
  const existingIdx = MAJOR_CRISES.findIndex((c) => c.id === crisisDef.id);
  if (existingIdx >= 0) {
    MAJOR_CRISES[existingIdx] = crisisDef;
  } else {
    MAJOR_CRISES.push(crisisDef);
  }
  return true;
}

/**
 * Resolve localized text strings for a major crisis cleanly via i18n.
 */
export function getMajorCrisisText(crisis) {
  if (!crisis) return null;
  return {
    name: t(crisis.nameKey, crisis.id),
    desc: t(crisis.descKey, ''),
    speaker: t(crisis.speakerKey, 'Ratsherr'),
    optResLabel: t(crisis.optionResource?.labelKey, 'Ressourcen einsetzen'),
    optResDesc: t(crisis.optionResource?.descKey, ''),
    optResOutcome: t(crisis.optionResource?.outcomeKey, ''),
    optMasLabel: t(crisis.optionMaster?.labelKey, 'Meistern die Führung übertragen'),
    optMasDesc: t(crisis.optionMaster?.descKey, ''),
    optMasSuccess: t(crisis.optionMaster?.successOutcomeKey, ''),
    optMasFailure: t(crisis.optionMaster?.failureOutcomeKey, ''),
    optComLabel: t(crisis.optionCombat?.labelKey, 'Zu den Waffen eilen'),
    optComDesc: t(crisis.optionCombat?.descKey, ''),
    optComOutcome: t(crisis.optionCombat?.outcomeKey, ''),
    combatTitle: t(crisis.optionCombat?.threatTitleKey, 'Bedrohung'),
  };
}

/**
 * Calculate the success chance percentage for the Master Leadership option.
 */
export function calculateMasterCrisisChance(sm, crisisDef) {
  if (!sm || !crisisDef?.optionMaster) return { chancePct: 50, rollOk: Math.random() < 0.5 };
  const opt = crisisDef.optionMaster;
  let chance = opt.baseChance || 0.45;

  const buildingsToCheck = [opt.leadBuildingId, opt.secondaryBuildingId].filter(Boolean);
  for (const bId of buildingsToCheck) {
    const lvl = sm.getBuildingLevel(bId);
    chance += lvl * 0.08;
    const cfg = sm.getBuildingConfig(bId);
    const masterId = sm.getMasterForBuilding ? sm.getMasterForBuilding(bId) : sm.getBuildingMaster?.(bId);
    if (masterId && cfg.workers?.includes(masterId)) {
      chance += 0.12;
    }
    if (cfg.workers && cfg.workers.length > 0) {
      let rankSum = 0;
      for (const wId of cfg.workers) {
        const prog = sm.getWorkerProgress(wId, bId);
        rankSum += (prog.rank || 0);
      }
      chance += (rankSum / cfg.workers.length) * 0.05;
    }
  }

  chance = Math.max(0.25, Math.min(0.95, chance));
  const chancePct = Math.round(chance * 100);
  const rollOk = Math.random() < chance;
  return { chancePct, rollOk };
}

/**
 * Pick the next major crisis respecting the town tier and avoiding repetition.
 */
export function pickNextMajorCrisis(sm, excludeLastId = null) {
  if (!sm) return MAJOR_CRISES[0];
  const curTier = sm.getTownTier?.().tier ?? 1;

  let pool = MAJOR_CRISES.filter((c) => (c.minTownTier || 1) <= curTier);
  if (pool.length === 0) pool = MAJOR_CRISES;

  if (excludeLastId && pool.length > 1) {
    const withoutLast = pool.filter((c) => c.id !== excludeLastId);
    if (withoutLast.length > 0) pool = withoutLast;
  }

  return pool[Math.floor(Math.random() * pool.length)];
}
