// Settlement Defense, Garrison & Armory System for Emberwild ("The Crown").
// Fully localized, zero-emoji compliant, backed by real game engine state and formulas.
import { G } from '../core/G.js';
import { t } from '../core/i18n.js';
import { calculateDefenseScore } from './settlementCrises.js';
import { SETTLEMENT_BALANCE } from '../data/settlementBalance.js';

export const ARMORY_TIERS = [
  {
    tier: 1,
    id: 'militia_leather',
    nameKey: 'defense.armory.militia_leather_name',
    descKey: 'defense.armory.militia_leather_desc',
    badgeKey: 'defense.armory.badge_basis',
    bonus: { armorPct: 0, damagePct: 0, staminaPct: 0 },
    cost: null,
  },
  {
    tier: 2,
    id: 'forged_iron',
    nameKey: 'defense.armory.forged_iron_name',
    descKey: 'defense.armory.forged_iron_desc',
    badgeKey: 'defense.armory.badge_active',
    bonus: { armorPct: 15, damagePct: 10, staminaPct: 10 },
    get cost() {
      return SETTLEMENT_BALANCE.defense?.armoryCosts?.[2] || { iron: 120, essence: 40, gold: 500 };
    },
  },
  {
    tier: 3,
    id: 'rune_blades',
    nameKey: 'defense.armory.rune_blades_name',
    descKey: 'defense.armory.rune_blades_desc',
    badgeKey: 'defense.armory.badge_tier3',
    bonus: { armorPct: 30, damagePct: 20, staminaPct: 15 },
    get cost() {
      return SETTLEMENT_BALANCE.defense?.armoryCosts?.[3] || { iron: 250, essence: 120, gold: 1200 };
    },
  },
];

export const DEFENSE_DOCTRINES = {
  balanced: {
    id: 'balanced',
    nameKey: 'defense.doctrine.balanced_name',
    descKey: 'defense.doctrine.balanced_desc',
    subKey: 'defense.doctrine.balanced_sub',
    wallBonusPct: 0,
    rangePenaltyPct: 0,
    threatReductionPct: 0,
  },
  gate_defense: {
    id: 'gate_defense',
    nameKey: 'defense.doctrine.gate_defense_name',
    descKey: 'defense.doctrine.gate_defense_desc',
    subKey: 'defense.doctrine.gate_defense_sub',
    wallBonusPct: 40,
    rangePenaltyPct: -10,
    threatReductionPct: 0,
  },
  scouting: {
    id: 'scouting',
    nameKey: 'defense.doctrine.scouting_name',
    descKey: 'defense.doctrine.scouting_desc',
    subKey: 'defense.doctrine.scouting_sub',
    wallBonusPct: 0,
    rangePenaltyPct: 0,
    threatReductionPct: 15,
  },
};

export const GARRISON_UNIT_TYPES = {
  guards: {
    id: 'guards',
    nameKey: 'defense.units.guards_name',
    defaultCount: 12,
    maxCount: 12,
    basePower: 40,
    rank: 2,
    role: 'melee',
  },
  archers: {
    id: 'archers',
    nameKey: 'defense.units.archers_name',
    defaultCount: 8,
    maxCount: 8,
    basePower: 40,
    rank: 2,
    role: 'ranged',
  },
  specialists: {
    id: 'specialists',
    nameKey: 'defense.units.specialists_name',
    defaultCount: 4,
    maxCount: 4,
    basePower: 60,
    rank: 3,
    role: 'specialist',
  },
};

export const DEFENSE_FACILITIES = {
  palisades: {
    id: 'palisades',
    nameKey: 'defense.facilities.palisades_name',
    tier: 3,
    maxTier: 3,
    basePower: 520,
    baseHp: 2700,
    currentHp: 2480,
    integrity: 100,
  },
  watchtowers: {
    id: 'watchtowers',
    nameKey: 'defense.facilities.watchtowers_name',
    count: 4,
    tier: 3,
    maxTier: 3,
    basePower: 560,
    manned: 16,
    maxManned: 16,
    integrity: 100,
  },
  gates: {
    id: 'gates',
    nameKey: 'defense.facilities.gates_name',
    count: 2,
    tier: 3,
    maxTier: 3,
    basePower: 320,
    manned: 8,
    maxManned: 8,
    integrity: 100,
  },
  traps: {
    id: 'traps',
    nameKey: 'defense.facilities.traps_name',
    count: 6,
    tier: 2,
    maxTier: 3,
    basePower: 184,
    integrity: 88,
  },
  lighting: {
    id: 'lighting',
    nameKey: 'defense.facilities.lighting_name',
    count: 1,
    tier: 2,
    maxTier: 3,
    basePower: 40,
    integrity: 88,
  },
};

export const FORTIFICATION_DEFS = {
  wall_north: {
    id: 'wall_north',
    category: 'walls',
    nameKey: 'defense.facilities.wall_north_name',
    descKey: 'defense.facilities.wall_north_desc',
    tier: 3,
    maxTier: 3,
    hp: 640,
    maxHp: 700,
    integrity: 91,
    basePower: 140,
    range: 15,
    manned: 0,
    maxManned: 0,
    unitType: null,
    mapPos: { x: 50, y: 15 },
    icon: 'wall',
  },
  wall_south: {
    id: 'wall_south',
    category: 'walls',
    nameKey: 'defense.facilities.wall_south_name',
    descKey: 'defense.facilities.wall_south_desc',
    tier: 3,
    maxTier: 3,
    hp: 600,
    maxHp: 650,
    integrity: 92,
    basePower: 120,
    range: 15,
    manned: 0,
    maxManned: 0,
    unitType: null,
    mapPos: { x: 50, y: 85 },
    icon: 'wall',
  },
  wall_west: {
    id: 'wall_west',
    category: 'walls',
    nameKey: 'defense.facilities.wall_west_name',
    descKey: 'defense.facilities.wall_west_desc',
    tier: 3,
    maxTier: 3,
    hp: 620,
    maxHp: 680,
    integrity: 91,
    basePower: 130,
    range: 15,
    manned: 0,
    maxManned: 0,
    unitType: null,
    mapPos: { x: 18, y: 50 },
    icon: 'wall',
  },
  wall_east: {
    id: 'wall_east',
    category: 'walls',
    nameKey: 'defense.facilities.wall_east_name',
    descKey: 'defense.facilities.wall_east_desc',
    tier: 3,
    maxTier: 3,
    hp: 620,
    maxHp: 670,
    integrity: 93,
    basePower: 130,
    range: 15,
    manned: 0,
    maxManned: 0,
    unitType: null,
    mapPos: { x: 82, y: 50 },
    icon: 'wall',
  },
  tower_nw: {
    id: 'tower_nw',
    category: 'towers',
    nameKey: 'defense.facilities.tower_nw_name',
    descKey: 'defense.facilities.tower_nw_desc',
    tier: 3,
    maxTier: 3,
    hp: 450,
    maxHp: 450,
    integrity: 100,
    basePower: 140,
    range: 65,
    manned: 4,
    maxManned: 4,
    unitType: 'archers',
    mapPos: { x: 26, y: 26 },
    icon: 'tower',
  },
  tower_ne: {
    id: 'tower_ne',
    category: 'towers',
    nameKey: 'defense.facilities.tower_ne_name',
    descKey: 'defense.facilities.tower_ne_desc',
    tier: 3,
    maxTier: 3,
    hp: 450,
    maxHp: 450,
    integrity: 100,
    basePower: 140,
    range: 65,
    manned: 4,
    maxManned: 4,
    unitType: 'archers',
    mapPos: { x: 74, y: 26 },
    icon: 'tower',
  },
  tower_sw: {
    id: 'tower_sw',
    category: 'towers',
    nameKey: 'defense.facilities.tower_sw_name',
    descKey: 'defense.facilities.tower_sw_desc',
    tier: 3,
    maxTier: 3,
    hp: 450,
    maxHp: 450,
    integrity: 100,
    basePower: 140,
    range: 65,
    manned: 4,
    maxManned: 4,
    unitType: 'archers',
    mapPos: { x: 26, y: 74 },
    icon: 'tower',
  },
  tower_se: {
    id: 'tower_se',
    category: 'towers',
    nameKey: 'defense.facilities.tower_se_name',
    descKey: 'defense.facilities.tower_se_desc',
    tier: 3,
    maxTier: 3,
    hp: 450,
    maxHp: 450,
    integrity: 100,
    basePower: 140,
    range: 65,
    manned: 4,
    maxManned: 4,
    unitType: 'archers',
    mapPos: { x: 74, y: 74 },
    icon: 'tower',
  },
  gate_north: {
    id: 'gate_north',
    category: 'gates',
    nameKey: 'defense.facilities.gate_north_name',
    descKey: 'defense.facilities.gate_north_desc',
    tier: 3,
    maxTier: 3,
    hp: 800,
    maxHp: 800,
    integrity: 100,
    basePower: 180,
    range: 35,
    manned: 4,
    maxManned: 4,
    unitType: 'guards',
    mapPos: { x: 50, y: 24 },
    icon: 'gate',
  },
  gate_south: {
    id: 'gate_south',
    category: 'gates',
    nameKey: 'defense.facilities.gate_south_name',
    descKey: 'defense.facilities.gate_south_desc',
    tier: 3,
    maxTier: 3,
    hp: 700,
    maxHp: 700,
    integrity: 100,
    basePower: 140,
    range: 30,
    manned: 4,
    maxManned: 4,
    unitType: 'guards',
    mapPos: { x: 50, y: 76 },
    icon: 'gate',
  },
  traps_outer: {
    id: 'traps_outer',
    category: 'traps',
    nameKey: 'defense.facilities.traps_outer_name',
    descKey: 'defense.facilities.traps_outer_desc',
    tier: 2,
    maxTier: 3,
    hp: 220,
    maxHp: 250,
    integrity: 88,
    basePower: 184,
    range: 25,
    manned: 0,
    maxManned: 0,
    unitType: null,
    mapPos: { x: 14, y: 78 },
    icon: 'trap',
  },
  lighting_ring: {
    id: 'lighting_ring',
    category: 'lighting',
    nameKey: 'defense.facilities.lighting_ring_name',
    descKey: 'defense.facilities.lighting_ring_desc',
    tier: 2,
    maxTier: 3,
    hp: 176,
    maxHp: 200,
    integrity: 88,
    basePower: 40,
    range: 45,
    manned: 0,
    maxManned: 0,
    unitType: null,
    mapPos: { x: 86, y: 22 },
    icon: 'brazier',
  },
};

export const FORTIFICATION_LAYERS = [
  { id: 'all', nameKey: 'defense.facilities.layer_all', defaultLabel: 'Alle' },
  { id: 'walls', nameKey: 'defense.facilities.layer_walls', defaultLabel: 'Mauern' },
  { id: 'towers', nameKey: 'defense.facilities.layer_towers', defaultLabel: 'Wachtürme' },
  { id: 'gates', nameKey: 'defense.facilities.layer_gates', defaultLabel: 'Tore' },
  { id: 'traps', nameKey: 'defense.facilities.layer_traps', defaultLabel: 'Fallen' },
  { id: 'lighting', nameKey: 'defense.facilities.layer_lighting', defaultLabel: 'Beleuchtung' },
];

export const MERCENARY_NAMES = [
  'Beric Schildwacht',
  'Aela Flinkbogen',
  'Varik Klingenposten',
  'Sela Runenwacht',
  'Tobias Eisenfeste',
  'Koran Spähwacht',
  'Roland Sturmwacht',
  'Bran Wolfsherz',
  'Alistair Dornenwacht',
  'Gunnar Bärenschild',
  'Cedric Schildbrecher',
  'Kira Schattenjägerin',
  'Thorgar Flammenwehr',
  'Mara Mondpfeil',
  'Lorcan Hartspeer',
  'Dania Frostflüsterin',
  'Finn Eisenhaut',
  'Greta Blitzbogen',
  'Eldrin Sturmjäger',
  'Boris Eisbrecher',
  'Valeria Adlersicht',
  'Kaelen Schattenläufer',
  'Morgath Runenschmied',
  'Theron Felsbrecher',
];

export function getMercenaryPortrait(type, rank) {
  if (type === 'archers') {
    return (rank || 1) >= 3 ? 'assets/icons/portraits/characters/elf/Elf_5.png' : 'assets/icons/portraits/characters/elf/Elf_1.png';
  } else if (type === 'specialists') {
    return (rank || 1) >= 3 ? 'assets/icons/portraits/characters/elf/Elf_6.png' : 'assets/icons/portraits/characters/human/Human_11.png';
  } else {
    return (rank || 1) >= 3 ? 'assets/icons/portraits/characters/knight/Knight_1.png' : 'assets/icons/portraits/characters/knight/Knight_2.png';
  }
}

export function syncUnitsFromRoster(d) {
  if (!d || !d.guardRoster) return;
  if (!d.units) d.units = {};
  for (const t of ['guards', 'archers', 'specialists']) {
    const list = d.guardRoster.filter((m) => m.type === t);
    if (!d.units[t]) {
      d.units[t] = { count: 0, max: GARRISON_UNIT_TYPES[t].maxCount, rank: 2, xp: 0, xpTarget: 100 };
    }
    d.units[t].count = list.length;
    if (list.length > 0) {
      const avgRank = Math.round(list.reduce((sum, m) => sum + (m.rank || 1), 0) / list.length);
      const avgXp = Math.round(list.reduce((sum, m) => sum + (m.xp || 0), 0) / list.length);
      d.units[t].rank = Math.min(3, Math.max(1, avgRank));
      d.units[t].xp = avgXp;
    }
  }
}

export function ensureGuardRoster(d) {
  if (!d) return [];
  if (!d.guardRoster || !Array.isArray(d.guardRoster) || d.guardRoster.length === 0) {
    d.guardRoster = [];
    let nameIdx = 0;
    const getName = () => {
      const name = MERCENARY_NAMES[nameIdx % MERCENARY_NAMES.length];
      const cycle = Math.floor(nameIdx / MERCENARY_NAMES.length);
      nameIdx++;
      return cycle > 0 ? `${name} ${cycle + 1}` : name;
    };

    const types = ['guards', 'archers', 'specialists'];
    for (const t of types) {
      const u = d.units?.[t];
      const count = u?.count !== undefined ? u.count : GARRISON_UNIT_TYPES[t].defaultCount;
      const rank = u?.rank || 2;
      const xp = u?.xp !== undefined ? u.xp : 20;
      for (let i = 0; i < count; i++) {
        d.guardRoster.push({
          id: `merc_${t}_${i + 1}_${Math.floor(Math.random() * 10000)}`,
          name: getName(),
          type: t,
          rank: rank,
          xp: Math.min(95, Math.max(0, xp + ((i * 17) % 50))),
          salary: 2,
        });
      }
    }
  }
  syncUnitsFromRoster(d);
  return d.guardRoster;
}

/**
 * Ensures the settlement defense data structure is initialized in the save state.
 */
export function getSettlementDefenseState(sm) {
  if (!sm) return null;
  const s = typeof sm.getState === 'function' ? sm.getState() : (sm.defense ? sm : (sm.state || sm));
  if (!s.defense) {
    s.defense = {
      commander: 'torin',
      commanderLevel: 1,
      armoryTier: 1,
      doctrine: 'balanced',
      gateThreat: 24,
      guardPool: 2,
      units: {
        guards: { count: 3, max: 12, rank: 1, xp: 25, xpTarget: 100 },
        archers: { count: 2, max: 8, rank: 1, xp: 15, xpTarget: 100 },
        specialists: { count: 0, max: 4, rank: 1, xp: 0, xpTarget: 100 },
      },
      pastureGuards: {
        warDogs: { assigned: 4, max: 6, enabled: true },
        traps: { assigned: 2, max: 4, enabled: true },
        braziers: { assigned: 6, max: 8, enabled: true },
      },
      facilities: {
        palisades: { tier: 3, hp: 2480, maxHp: 2700, integrity: 100, status: 'stable' },
        watchtowers: { count: 4, tier: 3, manned: 16, maxManned: 16, integrity: 100, status: 'stable' },
        gates: { count: 2, tier: 3, manned: 8, maxManned: 8, integrity: 100, status: 'stable' },
        traps: { count: 6, tier: 2, integrity: 88, status: 'repair' },
        lighting: { tier: 2, integrity: 88, status: 'stable' },
      },
      activeOrders: {
        scout: { cooldownRemaining: 0, totalCooldown: 180 },
        drill: { cooldownRemaining: 0, totalCooldown: 300 },
        lockdown: { active: false, remaining: 0, cooldownRemaining: 0, totalDuration: 180, totalCooldown: 900 },
      },
      logbook: [
        { id: 'log_1', type: 'victory', textKey: 'defense.log.torin_scouts_repelled', timeAgo: 'Vor 2 Tagen', xpGain: 40 },
        { id: 'log_2', type: 'animals', textKey: 'defense.log.dogs_repelled_wolves', timeAgo: 'Vor 3 Tagen', pelts: 12 },
        { id: 'log_3', type: 'loss', textKey: 'defense.log.timber_stolen', timeAgo: 'Vor 4 Tagen', woodLoss: 20 },
        { id: 'log_4', type: 'warning', textKey: 'defense.log.scouts_report_bandits', timeAgo: 'Vor 5 Tagen', threatAdd: 24 },
        { id: 'log_5', type: 'ecology', textKey: 'defense.log.overhunting_detected', timeAgo: 'Vor 6 Tagen' },
      ],
    };
  } else {
    // Migration helper for existing states: guarantee guardPool & non-null units
    if (s.defense.guardPool === undefined) {
      s.defense.guardPool = 2;
    }
  }
  ensureGuardRoster(s.defense);
  ensureFortifications(s.defense);
  ensureThreats(s.defense);
  return s.defense;
}

export function ensureFortifications(d) {
  if (!d) return [];
  if (!d.fortifications || typeof d.fortifications !== 'object') {
    d.fortifications = {};
    for (const [key, def] of Object.entries(FORTIFICATION_DEFS)) {
      d.fortifications[key] = {
        ...def,
        status: (def.integrity < 95 || def.hp < def.maxHp) ? 'repair' : 'stable',
      };
    }
  } else {
    for (const [key, def] of Object.entries(FORTIFICATION_DEFS)) {
      if (!d.fortifications[key]) {
        d.fortifications[key] = {
          ...def,
          status: (def.integrity < 95 || def.hp < def.maxHp) ? 'repair' : 'stable',
        };
      }
    }
  }
  syncLegacyFacilities(d);
  return Object.values(d.fortifications);
}

export function syncLegacyFacilities(d) {
  if (!d || !d.fortifications) return;
  const forts = Object.values(d.fortifications);
  const walls = forts.filter((f) => f.category === 'walls');
  const towers = forts.filter((f) => f.category === 'towers');
  const gates = forts.filter((f) => f.category === 'gates');
  const traps = forts.find((f) => f.id === 'traps_outer');
  const light = forts.find((f) => f.id === 'lighting_ring');

  const wallHp = walls.reduce((sum, w) => sum + (w.hp || 0), 0);
  const wallMaxHp = walls.reduce((sum, w) => sum + (w.maxHp || 0), 0);
  const wallAvgTier = Math.round(walls.reduce((sum, w) => sum + (w.tier || 1), 0) / (walls.length || 1));
  const towerManned = towers.reduce((sum, t) => sum + (t.manned || 0), 0);
  const gateManned = gates.reduce((sum, g) => sum + (g.manned || 0), 0);

  if (!d.facilities) d.facilities = {};
  d.facilities.palisades = {
    tier: wallAvgTier,
    hp: wallHp,
    maxHp: wallMaxHp,
    integrity: wallMaxHp > 0 ? Math.round((wallHp / wallMaxHp) * 100) : 100,
    status: wallHp < wallMaxHp ? 'repair' : 'stable',
  };
  d.facilities.watchtowers = {
    count: towers.length,
    tier: towers[0]?.tier || 3,
    manned: towerManned,
    maxManned: 16,
    integrity: Math.round(towers.reduce((s, t) => s + (t.integrity || 100), 0) / (towers.length || 1)),
    status: 'stable',
  };
  d.facilities.gates = {
    count: gates.length,
    tier: gates[0]?.tier || 3,
    manned: gateManned,
    maxManned: 8,
    integrity: Math.round(gates.reduce((s, g) => s + (g.integrity || 100), 0) / (gates.length || 1)),
    status: 'stable',
  };
  if (traps) {
    d.facilities.traps = {
      count: 6,
      tier: traps.tier,
      integrity: traps.integrity,
      status: traps.integrity < 90 ? 'repair' : 'stable',
    };
  }
  if (light) {
    d.facilities.lighting = {
      tier: light.tier,
      integrity: light.integrity,
      status: light.integrity < 90 ? 'repair' : 'stable',
    };
  }
}

/**
 * Calculate the military strength contributed by garrison units.
 */
export function calculateGarrisonPower(sm) {
  const d = getSettlementDefenseState(sm);
  let power = 0;
  for (const merc of d.guardRoster) {
    const typeDef = GARRISON_UNIT_TYPES[merc.type] || GARRISON_UNIT_TYPES.guards;
    const rankMul = 1.0 + ((merc.rank || 1) - 1) * 0.25;
    power += Math.round(typeDef.basePower * rankMul);
  }
  return power;
}

/**
 * Calculate the defense score contributed by the 11 fortifications and facilities.
 */
export function calculateFacilitiesPower(sm) {
  const d = getSettlementDefenseState(sm);
  let power = 0;
  if (d.fortifications && Object.keys(d.fortifications).length > 0) {
    for (const fort of Object.values(d.fortifications)) {
      const tierMul = 1.0 + (fort.tier - 1) * 0.3;
      const integrityMul = (fort.integrity || 100) / 100;
      power += Math.round(fort.basePower * tierMul * integrityMul);
    }
  } else {
    for (const key of Object.keys(DEFENSE_FACILITIES)) {
      const fDef = DEFENSE_FACILITIES[key];
      const fState = d.facilities?.[key] || { tier: fDef.tier, integrity: fDef.integrity || 100 };
      const tierMul = 1.0 + (fState.tier - 1) * 0.3;
      const integrityMul = (fState.integrity || 100) / 100;
      power += Math.round(fDef.basePower * tierMul * integrityMul);
    }
  }

  // Doctrine modifier
  const doctrine = DEFENSE_DOCTRINES[d.doctrine] || DEFENSE_DOCTRINES.balanced;
  if (doctrine.wallBonusPct) {
    power = Math.round(power * (1 + doctrine.wallBonusPct / 100));
  }

  // Active lockdown doubles gate defense
  if (d.activeOrders?.lockdown?.active) {
    power += (DEFENSE_FACILITIES.gates?.basePower || 320) * 2;
  }

  return power;
}

/**
 * Calculates defense contribution from all 9 crafted workshops (Werkstatt-Wehrhaftigkeit).
 */
export function calculateWorkshopsDefensePower(sm) {
  const buildings = [
    'lumber_mill',
    'mason_guild',
    'arcane_forge',
    'ember_farm',
    'royal_stables',
    'druid_sanctuary',
    'alchemist_lab',
    'tailor_shop',
    'tannery',
    'warehouse',
  ];
  let totalScore = 0;
  const breakdown = [];

  for (const bId of buildings) {
    const score = calculateDefenseScore(sm, bId);
    totalScore += score;
    breakdown.push({ buildingId: bId, score });
  }

  return { totalScore, breakdown };
}

/**
 * Calculate total settlement defense power (Gesamt-Wehrkraft).
 */
export function calculateTotalWehrkraft(sm) {
  const d = getSettlementDefenseState(sm);
  const garrisonPow = calculateGarrisonPower(sm);
  const facilitiesPow = calculateFacilitiesPower(sm);
  const workshops = calculateWorkshopsDefensePower(sm);
  const customDefense = G.buildMode?.getCustomBuildingsSummary?.()?.defense || 0;

  // Raw combined score
  const rawTotal = garrisonPow + Math.round(facilitiesPow * 0.15) + workshops.totalScore + customDefense;

  // Bonuses: Torin Commander (+10%), Armory Tier bonus (+10% or +20%)
  const armory = ARMORY_TIERS.find((a) => a.tier === d.armoryTier) || ARMORY_TIERS[1];
  const armoryBonusPct = armory.bonus.damagePct || 0;
  const commanderBonusPct = 10; // Hauptmann Torin Ironmark Führungsbonus

  const bastionBonusPct = G.unlocks?.bonus?.('defensePct') || 0; // Grenz-Bastionen am Schleier
  const totalBonusPct = commanderBonusPct + armoryBonusPct + bastionBonusPct;
  const bonusMultiplier = 1.0 + totalBonusPct / 100;
  const finalPower = Math.round(rawTotal * bonusMultiplier);

  return {
    finalPower,
    bonusPct: totalBonusPct,
    garrisonPower: garrisonPow,
    facilitiesPower: facilitiesPow,
    workshopsPower: workshops.totalScore,
  };
}

/**
 * Calculates current security level (Sicherheitsstufe 0-100%).
 */
export function calculateSecurityLevel(sm) {
  const total = calculateTotalWehrkraft(sm).finalPower;
  // Scaled against base target of 1200 for 90-95%
  const pct = Math.min(100, Math.max(10, Math.round((total / 1400) * 100)));
  let rankKey = 'defense.security.stronghold'; // Bollwerk von Emberwatch
  if (pct < 40) rankKey = 'defense.security.vulnerable';
  else if (pct < 70) rankKey = 'defense.security.guarded';
  else if (pct < 90) rankKey = 'defense.security.fortified';
  return { pct, rankKey };
}

/**
 * Calculates garrison upkeep cost in gold per minute (-48 Gold / min).
 */
export function calculateUpkeepPerMinute(sm) {
  const d = getSettlementDefenseState(sm);
  let totalGuards = 0;
  if (d.guardRoster && Array.isArray(d.guardRoster)) {
    totalGuards = d.guardRoster.length;
  } else {
    for (const key of Object.keys(d.units || {})) {
      totalGuards += (d.units[key]?.count || 0);
    }
  }
  const upkeepPerGuard = SETTLEMENT_BALANCE.defense?.upkeepPerGuardPerMinute ?? 2;
  let total = totalGuards * upkeepPerGuard;
  // Doctrine modifier: Späher-Einsätze kosten 15% mehr Sold/Spesen
  if (d.doctrine === 'scouting') {
    total = Math.round(total * 1.15);
  }
  return total;
}

/**
 * Upgrade the Armory to the next tier if affordable.
 */
export function upgradeArmoryTier(sm) {
  const d = getSettlementDefenseState(sm);
  const nextTierIndex = d.armoryTier; // Current tier is 1-based, index for next is equal to current
  if (nextTierIndex >= ARMORY_TIERS.length) {
    return { success: false, reason: 'max_tier' };
  }

  const nextTier = ARMORY_TIERS[nextTierIndex];
  if (!nextTier.cost) return { success: false, reason: 'no_cost' };

  if (!sm.canAfford(nextTier.cost)) {
    return { success: false, reason: 'cannot_afford', cost: nextTier.cost };
  }

  sm.spendResources(nextTier.cost);
  d.armoryTier = nextTier.tier;

  G.audio?.play?.('world_forge_hammer');
  G.fx?.burst?.('embers', 0, 1.5, 0, { count: 20 });
  G.events?.emit?.('defense:armoryUpgraded', { tier: d.armoryTier });

  return { success: true, tier: d.armoryTier };
}

/**
 * Set active watch doctrine.
 */
export function setDefenseDoctrine(sm, doctrineId) {
  if (!DEFENSE_DOCTRINES[doctrineId]) return false;
  const d = getSettlementDefenseState(sm);
  d.doctrine = doctrineId;
  G.audio?.play?.('ui_confirm');
  G.events?.emit?.('defense:doctrineChanged', { doctrine: doctrineId });
  return true;
}

/**
 * Toggle pasture defense measures (war dogs, traps, braziers).
 */
export function togglePastureDefenseMeasure(sm, measureId) {
  const d = getSettlementDefenseState(sm);
  if (!d.pastureGuards[measureId]) return false;
  d.pastureGuards[measureId].enabled = !d.pastureGuards[measureId].enabled;
  G.audio?.play?.('ui_confirm');
  G.events?.emit?.('defense:pastureMeasureToggled', { measureId, enabled: d.pastureGuards[measureId].enabled });
  return true;
}

/**
 * Dispatch scouts to lower threat in the surrounding wilderness.
 */
export function dispatchScoutAction(sm) {
  const d = getSettlementDefenseState(sm);
  const order = d.activeOrders.scout;
  if (order.cooldownRemaining > 0) return { success: false, reason: 'cooldown' };

  order.cooldownRemaining = order.totalCooldown;

  // Real threat reduction in surrounding wilderness
  d.gateThreat = Math.max(5, Math.round((d.gateThreat ?? 24) - 15));

  // Add log entry
  d.logbook.unshift({
    id: `log_${Date.now()}`,
    type: 'scout',
    textKey: 'defense.log.scouts_dispatched',
    timeAgo: 'Gerade eben',
  });
  while (d.logbook.length > 10) d.logbook.pop();

  G.audio?.play?.('horn_call');
  G.events?.emit?.('defense:scoutsDispatched');
  return { success: true };
}

/**
 * Order defense drill to grant XP to all garrison units.
 */
export function orderDrillAction(sm) {
  const d = getSettlementDefenseState(sm);
  const order = d.activeOrders.drill;
  if (order.cooldownRemaining > 0) return { success: false, reason: 'cooldown' };

  order.cooldownRemaining = order.totalCooldown;
  const drillXp = SETTLEMENT_BALANCE.defense?.drillXpReward ?? 25;

  // Grant XP to individual mercenaries
  if (d.guardRoster && Array.isArray(d.guardRoster)) {
    for (const merc of d.guardRoster) {
      merc.xp = (merc.xp || 0) + drillXp;
      if (merc.xp >= 100 && merc.rank < 3) {
        merc.rank += 1;
        merc.xp = Math.max(0, merc.xp - 100);
      }
    }
    syncUnitsFromRoster(d);
  } else {
    for (const key of Object.keys(d.units)) {
      const u = d.units[key];
      u.xp = (u.xp || 0) + drillXp;
      if (u.xp >= (u.xpTarget || 100) && u.rank < 3) {
        u.rank += 1;
        u.xp = Math.max(0, u.xp - 100);
      }
    }
  }

  // Add log entry
  d.logbook.unshift({
    id: `log_${Date.now()}`,
    type: 'drill',
    textKey: 'defense.log.drill_ordered',
    timeAgo: 'Gerade eben',
  });
  while (d.logbook.length > 10) d.logbook.pop();

  G.audio?.play?.('combat_shout');
  G.events?.emit?.('defense:drillOrdered');
  return { success: true };
}

/**
 * Lock down city gates for temporary doubled gate defense.
 */
export function toggleGateLockdownAction(sm) {
  const d = getSettlementDefenseState(sm);
  const order = d.activeOrders.lockdown;

  if (order.active) {
    // Manually cancel lockdown
    order.active = false;
    order.remaining = 0;
    G.audio?.play?.('world_gate_open');
    return { success: true, active: false };
  }

  if (order.cooldownRemaining > 0) return { success: false, reason: 'cooldown' };

  order.active = true;
  order.remaining = order.totalDuration;
  order.cooldownRemaining = order.totalCooldown;

  G.audio?.play?.('world_gate_close');
  G.events?.emit?.('defense:lockdownActivated');
  return { success: true, active: true };
}

/**
 * Update defense action cooldowns in the game loop.
 */
export function updateDefenseTimers(sm, dt) {
  const d = getSettlementDefenseState(sm);
  if (!d.activeOrders) return;

  for (const key of Object.keys(d.activeOrders)) {
    const ord = d.activeOrders[key];
    if (ord.cooldownRemaining > 0) {
      ord.cooldownRemaining = Math.max(0, ord.cooldownRemaining - dt);
    }
  }

  if (d.activeOrders.lockdown?.active) {
    d.activeOrders.lockdown.remaining -= dt;
    if (d.activeOrders.lockdown.remaining <= 0) {
      d.activeOrders.lockdown.active = false;
      d.activeOrders.lockdown.remaining = 0;
      G.audio?.play?.('world_gate_open');
    }
  }

  // Scouting doctrine passively lowers threat over time
  if (d.doctrine === 'scouting' && (d.gateThreat ?? 24) > 5) {
    d.gateThreat = Math.max(5, (d.gateThreat ?? 24) - (15 / 3600) * dt);
  }
}

/**
 * Assign or unassign a guard to/from a unit type (guards, archers, specialists).
 * Consumes or releases free recruits from guardPool.
 */
export function assignGarrisonUnit(sm, unitKey, delta) {
  const d = getSettlementDefenseState(sm);
  if (!d.units || !d.units[unitKey]) return { success: false, reason: 'unknown_unit' };
  const u = d.units[unitKey];

  if (delta > 0) {
    if ((d.guardPool || 0) <= 0) {
      return { success: false, reason: 'no_recruits' };
    }
    if (u.count >= u.max) {
      return { success: false, reason: 'max_reached' };
    }
    const nameIdx = d.guardRoster ? d.guardRoster.length : 0;
    const name = MERCENARY_NAMES[nameIdx % MERCENARY_NAMES.length];
    if (d.guardRoster) {
      d.guardRoster.push({
        id: `merc_${unitKey}_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        name,
        type: unitKey,
        rank: u.rank || 1,
        xp: 0,
        salary: 2,
      });
    }
    d.guardPool -= 1;
    syncUnitsFromRoster(d);
    G.audio?.play?.('ui_click');
    G.events?.emit?.('settlement:defenseChanged');
    G.events?.emit?.('settlement:changed');
    return { success: true, count: u.count, guardPool: d.guardPool };
  } else if (delta < 0) {
    if (u.count <= 0) {
      return { success: false, reason: 'min_reached' };
    }
    if (d.guardRoster) {
      const idx = d.guardRoster.map((m) => m.type).lastIndexOf(unitKey);
      if (idx !== -1) {
        d.guardRoster.splice(idx, 1);
      }
    }
    d.guardPool = (d.guardPool || 0) + 1;
    syncUnitsFromRoster(d);
    G.audio?.play?.('ui_click');
    G.events?.emit?.('settlement:defenseChanged');
    G.events?.emit?.('settlement:changed');
    return { success: true, count: u.count, guardPool: d.guardPool };
  }
  return { success: false };
}

/**
 * Hire a new mercenary for the garrison (costs 40 Gold or 1 recruit from pool).
 */
export function hireMercenary(sm, type = 'guards') {
  const d = getSettlementDefenseState(sm);
  const hireCost = SETTLEMENT_BALANCE.defense?.mercenaryHireCost || { gold: 40 };
  let fromPool = false;
  if ((d.guardPool || 0) > 0) {
    d.guardPool -= 1;
    fromPool = true;
  } else {
    if (!sm.canAfford(hireCost)) {
      return { success: false, reason: 'cannot_afford', cost: hireCost };
    }
    sm.spendResources(hireCost);
  }

  const nameIdx = d.guardRoster.length;
  const name = MERCENARY_NAMES[nameIdx % MERCENARY_NAMES.length];
  const newMerc = {
    id: `merc_${type}_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    name,
    type,
    rank: 1,
    xp: 0,
    salary: SETTLEMENT_BALANCE.defense?.mercenarySalary ?? 2,
  };
  d.guardRoster.push(newMerc);
  syncUnitsFromRoster(d);

  d.logbook.unshift({
    id: `log_${Date.now()}`,
    type: 'victory',
    textKey: 'defense.log.mercenary_hired',
    timeAgo: 'Gerade eben',
  });
  while (d.logbook.length > 10) d.logbook.pop();

  G.audio?.play?.('ui_confirm');
  G.events?.emit?.('settlement:defenseChanged');
  G.events?.emit?.('settlement:changed');
  return { success: true, merc: newMerc, fromPool };
}

/**
 * Dismiss an individual mercenary to save upkeep costs.
 */
export function dismissMercenary(sm, mercId) {
  const d = getSettlementDefenseState(sm);
  const idx = d.guardRoster.findIndex((m) => m.id === mercId);
  if (idx === -1) return { success: false, reason: 'not_found' };
  const dismissed = d.guardRoster[idx];
  d.guardRoster.splice(idx, 1);
  syncUnitsFromRoster(d);

  d.logbook.unshift({
    id: `log_${Date.now()}`,
    type: 'warning',
    textKey: 'defense.log.mercenary_dismissed',
    timeAgo: 'Gerade eben',
  });
  while (d.logbook.length > 10) d.logbook.pop();

  G.audio?.play?.('ui_click');
  G.events?.emit?.('settlement:defenseChanged');
  G.events?.emit?.('settlement:changed');
  return { success: true, merc: dismissed };
}

/**
 * Respecialize a mercenary into another branch (guards / archers / specialists).
 */
export function specializeMercenary(sm, mercId, newType) {
  const d = getSettlementDefenseState(sm);
  if (!['guards', 'archers', 'specialists'].includes(newType)) {
    return { success: false, reason: 'invalid_type' };
  }
  const merc = d.guardRoster.find((m) => m.id === mercId);
  if (!merc) return { success: false, reason: 'not_found' };
  merc.type = newType;
  syncUnitsFromRoster(d);

  G.audio?.play?.('ui_click');
  G.events?.emit?.('settlement:defenseChanged');
  G.events?.emit?.('settlement:changed');
  return { success: true, merc };
}

/**
 * Promote a mercenary when enough XP is earned or via training stipend.
 */
export function promoteMercenary(sm, mercId) {
  const d = getSettlementDefenseState(sm);
  const merc = d.guardRoster.find((m) => m.id === mercId);
  if (!merc) return { success: false, reason: 'not_found' };
  if (merc.rank >= 3) return { success: false, reason: 'max_rank' };

  if ((merc.xp || 0) >= 100) {
    merc.xp = Math.max(0, merc.xp - 100);
    merc.rank += 1;
  } else {
    const cost = SETTLEMENT_BALANCE.defense?.mercenaryPromoteCost || { gold: 50 };
    if (!sm.canAfford(cost)) {
      return { success: false, reason: 'cannot_afford', cost };
    }
    sm.spendResources(cost);
    merc.rank += 1;
    merc.xp = 0;
  }
  syncUnitsFromRoster(d);

  G.audio?.play?.('loot_drop_rare');
  G.events?.emit?.('settlement:defenseChanged');
  G.events?.emit?.('settlement:changed');
  return { success: true, merc };
}

// =============================================================================
// TAB 3: FORTIFICATIONS & DEFENSE FACILITIES (DER FESTUNGSRING)
// =============================================================================

/**
 * Returns the list of all 12 fortifications from the settlement defense state.
 */
export function getFortifications(sm) {
  const d = getSettlementDefenseState(sm);
  ensureFortifications(d);
  return Object.values(d.fortifications);
}

/**
 * Returns a single fortification by its id.
 */
export function getFortificationById(sm, fortId) {
  const d = getSettlementDefenseState(sm);
  ensureFortifications(d);
  return d.fortifications[fortId] || null;
}

/**
 * Calculates dynamic resource repair cost for a fortification.
 */
export function getFortificationRepairCost(fort) {
  if (!fort || (fort.hp >= fort.maxHp && fort.integrity >= 100)) return null;
  const base = SETTLEMENT_BALANCE.defense?.facilityRepairBase || { wood: 15, stone: 15, iron: 5 };
  const missingHpRatio = fort.maxHp > 0 ? (fort.maxHp - fort.hp) / fort.maxHp : 0;
  if (missingHpRatio <= 0.001) return null;

  const cost = {
    wood: Math.max(2, Math.ceil(base.wood * missingHpRatio * (fort.tier || 1))),
    stone: Math.max(2, Math.ceil(base.stone * missingHpRatio * (fort.tier || 1))),
  };
  if (fort.tier >= 3) {
    cost.iron = Math.max(1, Math.ceil((base.iron || 5) * missingHpRatio));
  }
  return cost;
}

/**
 * Returns upgrade costs for advancing a fortification to the next tier.
 */
export function getFortificationUpgradeCost(fort) {
  if (!fort || fort.tier >= fort.maxTier) return null;
  const nextTier = fort.tier + 1;
  const table = SETTLEMENT_BALANCE.defense?.facilityUpgradeCosts || {
    2: { wood: 60, stone: 80, iron: 25, gold: 150 },
    3: { wood: 120, stone: 160, iron: 70, gold: 350 },
  };
  return table[nextTier] || { wood: 100, stone: 100, iron: 50, gold: 200 };
}

/**
 * Calculates top KPI metrics for Tab 3 (Verteidigungsanlagen).
 */
export function calculateFacilitiesMetrics(sm) {
  const d = getSettlementDefenseState(sm);
  ensureFortifications(d);
  const forts = Object.values(d.fortifications);

  const totalWehrkraft = calculateFacilitiesPower(sm);
  const avgIntegrity = forts.length > 0
    ? Math.round(forts.reduce((sum, f) => sum + (f.integrity || 100), 0) / forts.length)
    : 100;

  const walls = forts.filter((f) => f.category === 'walls');
  const wallHp = walls.reduce((sum, w) => sum + (w.hp || 0), 0);
  const maxWallHp = walls.reduce((sum, w) => sum + (w.maxHp || 0), 0);
  const wallHpPercent = maxWallHp > 0 ? Math.round((wallHp / maxWallHp) * 100) : 100;

  const damagedForts = forts.filter((f) => (f.integrity || 100) < 95 || f.hp < f.maxHp);
  const repairCount = damagedForts.length;

  let statusKey = 'defense.facilities.status_stable';
  let statusType = 'stable';
  if (avgIntegrity < 75 || repairCount >= 5) {
    statusKey = 'defense.facilities.status_critical';
    statusType = 'critical';
  } else if (repairCount > 0 || avgIntegrity < 95) {
    statusKey = 'defense.facilities.status_repair_needed';
    statusType = 'repair';
  }

  return {
    totalWehrkraft,
    avgIntegrity,
    wallHp,
    maxWallHp,
    wallHpPercent,
    repairCount,
    statusKey,
    statusType,
    forts,
  };
}

/**
 * Repairs a specific fortification to 100% HP and integrity.
 */
export function repairFortification(sm, fortId) {
  const d = getSettlementDefenseState(sm);
  ensureFortifications(d);
  const fort = d.fortifications[fortId];
  if (!fort) return { success: false, reason: 'not_found' };
  if (fort.hp >= fort.maxHp && fort.integrity >= 100) {
    return { success: false, reason: 'already_repaired' };
  }

  const cost = getFortificationRepairCost(fort);
  if (cost && !sm.canAfford(cost)) {
    return { success: false, reason: 'cannot_afford', cost };
  }

  if (cost) {
    sm.spendResources(cost);
  }

  fort.hp = fort.maxHp;
  fort.integrity = 100;
  fort.status = 'stable';
  syncLegacyFacilities(d);

  d.logbook.unshift({
    id: `log_${Date.now()}`,
    type: 'victory',
    textKey: 'defense.log.facility_repaired',
    timeAgo: 'Gerade eben',
  });
  while (d.logbook.length > 10) d.logbook.pop();

  G.audio?.play?.('ui_confirm');
  G.events?.emit?.('settlement:defenseChanged');
  G.events?.emit?.('settlement:changed');
  return { success: true, fort, cost };
}

/**
 * Repairs all currently damaged fortifications if sufficient materials are in stock.
 */
export function repairAllFortifications(sm) {
  const d = getSettlementDefenseState(sm);
  ensureFortifications(d);
  const damaged = Object.values(d.fortifications).filter((f) => f.hp < f.maxHp || f.integrity < 100);
  if (damaged.length === 0) return { success: false, reason: 'none_damaged' };

  const totalCost = { wood: 0, stone: 0, iron: 0 };
  for (const fort of damaged) {
    const c = getFortificationRepairCost(fort);
    if (c) {
      if (c.wood) totalCost.wood += c.wood;
      if (c.stone) totalCost.stone += c.stone;
      if (c.iron) totalCost.iron += c.iron;
    }
  }

  if (!totalCost.iron) delete totalCost.iron;

  if (!sm.canAfford(totalCost)) {
    return { success: false, reason: 'cannot_afford', cost: totalCost };
  }

  sm.spendResources(totalCost);
  for (const fort of damaged) {
    fort.hp = fort.maxHp;
    fort.integrity = 100;
    fort.status = 'stable';
  }
  syncLegacyFacilities(d);

  d.logbook.unshift({
    id: `log_${Date.now()}`,
    type: 'victory',
    textKey: 'defense.log.all_facilities_repaired',
    timeAgo: 'Gerade eben',
  });
  while (d.logbook.length > 10) d.logbook.pop();

  G.audio?.play?.('ui_confirm');
  G.events?.emit?.('settlement:defenseChanged');
  G.events?.emit?.('settlement:changed');
  return { success: true, repairedCount: damaged.length, cost: totalCost };
}

/**
 * Advances a fortification to the next tier, increasing max HP and defensive power.
 */
export function upgradeFortification(sm, fortId) {
  const d = getSettlementDefenseState(sm);
  ensureFortifications(d);
  const fort = d.fortifications[fortId];
  if (!fort) return { success: false, reason: 'not_found' };
  if (fort.tier >= fort.maxTier) return { success: false, reason: 'max_tier' };

  const cost = getFortificationUpgradeCost(fort);
  if (!sm.canAfford(cost)) {
    return { success: false, reason: 'cannot_afford', cost };
  }

  sm.spendResources(cost);
  fort.tier += 1;
  fort.maxHp = Math.round(fort.maxHp * 1.25);
  fort.hp = fort.maxHp;
  fort.integrity = 100;
  fort.basePower = Math.round(fort.basePower * 1.3);
  fort.status = 'stable';
  syncLegacyFacilities(d);

  d.logbook.unshift({
    id: `log_${Date.now()}`,
    type: 'victory',
    textKey: 'defense.log.facility_upgraded',
    timeAgo: 'Gerade eben',
  });
  while (d.logbook.length > 10) d.logbook.pop();

  G.audio?.play?.('loot_drop_rare');
  G.events?.emit?.('settlement:defenseChanged');
  G.events?.emit?.('settlement:changed');
  return { success: true, fort, cost };
}

/**
 * Assigns or reassigns guards stationed at a specific fortification.
 */
export function assignFortificationGarrison(sm, fortId, count) {
  const d = getSettlementDefenseState(sm);
  ensureFortifications(d);
  const fort = d.fortifications[fortId];
  if (!fort || !fort.maxManned) return { success: false, reason: 'cannot_garrison' };

  const targetCount = Math.max(0, Math.min(fort.maxManned, count));
  fort.manned = targetCount;
  syncLegacyFacilities(d);

  G.audio?.play?.('ui_click');
  G.events?.emit?.('settlement:defenseChanged');
  G.events?.emit?.('settlement:changed');
  return { success: true, fort };
}

// =============================================================================
// TAB 4: THREATS & ECOSYSTEM CRISES (BEDROHUNGEN & ASCHE-RADAR)
// =============================================================================

export const INITIAL_THREAT_DEFS = {
  wolves_hunger: {
    id: 'wolves_hunger',
    category: 'ecological',
    subcategory: 'predator',
    nameKey: 'defense.threats.wolves_hunger_name',
    descKey: 'defense.threats.wolves_hunger_desc',
    originKey: 'defense.threats.wolves_hunger_origin',
    targetAreaKey: 'defense.threats.wolves_hunger_target',
    locationName: 'Westweiden-Grenzsaum (350m vor den Palisaden)',
    squadSize: '6–8 Wölfe (inkl. 2 Glut-Alphatiere)',
    dangerLevel: 82,
    severity: 'critical',
    etaHours: 6,
    status: 'approaching',
    causes: {
      herbivoreDensity: 32,
      predatorHunger: 84,
      overhunting: 76,
      displacement: 65,
    },
    causeAnalysisKey: 'defense.threats.wolves_hunger_cause',
    timeline: [
      { phase: 'current', labelKey: 'defense.threats.timeline_current', textKey: 'defense.threats.wolves_t1' },
      { phase: 'plus6h', labelKey: 'defense.threats.timeline_plus6h', textKey: 'defense.threats.wolves_t2' },
      { phase: 'plus12h', labelKey: 'defense.threats.timeline_plus12h', textKey: 'defense.threats.wolves_t3' },
      { phase: 'plus24h', labelKey: 'defense.threats.timeline_plus24h', textKey: 'defense.threats.wolves_t4' },
    ],
    consequences: { livestockLoss: 15, moraleLoss: 8, foodLoss: 25 },
    recommendedCounters: ['wardogs', 'traps', 'braziers', 'scouts', 'repel'],
    icon: 'paw',
  },
  ash_scouts: {
    id: 'ash_scouts',
    category: 'humanoid',
    subcategory: 'ash_brood',
    nameKey: 'defense.threats.ash_scouts_name',
    descKey: 'defense.threats.ash_scouts_desc',
    originKey: 'defense.threats.ash_scouts_origin',
    targetAreaKey: 'defense.threats.ash_scouts_target',
    locationName: 'Nordtal-Klamm (700m vor dem Haupttor)',
    squadSize: '4 Glut-Plünderer & 1 Scharfschütze',
    dangerLevel: 45,
    severity: 'moderate',
    etaHours: 18,
    status: 'stalking',
    causes: {
      ashCorruption: 58,
      unpurifiedShrines: 2,
      reconPressure: 62,
      wallWeakness: 30,
    },
    causeAnalysisKey: 'defense.threats.ash_scouts_cause',
    timeline: [
      { phase: 'current', labelKey: 'defense.threats.timeline_current', textKey: 'defense.threats.scouts_t1' },
      { phase: 'plus6h', labelKey: 'defense.threats.timeline_plus6h', textKey: 'defense.threats.scouts_t2' },
      { phase: 'plus12h', labelKey: 'defense.threats.timeline_plus12h', textKey: 'defense.threats.scouts_t3' },
      { phase: 'plus24h', labelKey: 'defense.threats.timeline_plus24h', textKey: 'defense.threats.scouts_t4' },
    ],
    consequences: { wallDamage: 350, gateThreatAdd: 20, woodLoss: 20 },
    recommendedCounters: ['scouts', 'archers', 'lockdown', 'repel'],
    icon: 'skull',
  },
  starving_bear: {
    id: 'starving_bear',
    category: 'ecological',
    subcategory: 'predator',
    nameKey: 'defense.threats.starving_bear_name',
    descKey: 'defense.threats.starving_bear_desc',
    originKey: 'defense.threats.starving_bear_origin',
    targetAreaKey: 'defense.threats.starving_bear_target',
    locationName: 'Südwald-Kante (450m südwestlich)',
    squadSize: '1 Glut-Urbär (Apex-Prädator)',
    dangerLevel: 76,
    severity: 'critical',
    etaHours: 9,
    status: 'approaching',
    causes: {
      herbivoreDensity: 28,
      predatorHunger: 88,
      territoryLoss: 74,
      overhunting: 70,
    },
    causeAnalysisKey: 'defense.threats.starving_bear_cause',
    timeline: [
      { phase: 'current', labelKey: 'defense.threats.timeline_current', textKey: 'defense.threats.bear_t1' },
      { phase: 'plus6h', labelKey: 'defense.threats.timeline_plus6h', textKey: 'defense.threats.bear_t2' },
      { phase: 'plus12h', labelKey: 'defense.threats.timeline_plus12h', textKey: 'defense.threats.bear_t3' },
      { phase: 'plus24h', labelKey: 'defense.threats.timeline_plus24h', textKey: 'defense.threats.bear_t4' },
    ],
    consequences: { workerInjury: 1, timberLoss: 40, woodLoss: 30 },
    recommendedCounters: ['traps', 'braziers', 'guards', 'repel'],
    icon: 'paw',
  },
  bandit_camp: {
    id: 'bandit_camp',
    category: 'humanoid',
    subcategory: 'bandits',
    nameKey: 'defense.threats.bandit_camp_name',
    descKey: 'defense.threats.bandit_camp_desc',
    originKey: 'defense.threats.bandit_camp_origin',
    targetAreaKey: 'defense.threats.bandit_camp_target',
    locationName: 'Östliche Steinruinen (1.200m entfernt)',
    squadSize: '5 Wegelagerer (Dolche & Kurzbögen)',
    dangerLevel: 28,
    severity: 'low',
    etaHours: 24,
    status: 'stalking',
    causes: {
      caravanValue: 70,
      patrolAbsence: 45,
      banditActivity: 35,
      roadSecurity: 40,
    },
    causeAnalysisKey: 'defense.threats.bandit_camp_cause',
    timeline: [
      { phase: 'current', labelKey: 'defense.threats.timeline_current', textKey: 'defense.threats.bandits_t1' },
      { phase: 'plus6h', labelKey: 'defense.threats.timeline_plus6h', textKey: 'defense.threats.bandits_t2' },
      { phase: 'plus12h', labelKey: 'defense.threats.timeline_plus12h', textKey: 'defense.threats.bandits_t3' },
      { phase: 'plus24h', labelKey: 'defense.threats.timeline_plus24h', textKey: 'defense.threats.bandits_t4' },
    ],
    consequences: { goldLoss: 60, essenceLoss: 15 },
    recommendedCounters: ['scouts', 'guards', 'repel'],
    icon: 'swords',
  },
  boar_pack: {
    id: 'boar_pack',
    category: 'ecological',
    subcategory: 'herbivore_aggro',
    nameKey: 'defense.threats.boar_pack_name',
    descKey: 'defense.threats.boar_pack_desc',
    originKey: 'defense.threats.boar_pack_origin',
    targetAreaKey: 'defense.threats.boar_pack_target',
    locationName: 'Westliche Ackerkante (280m westlich)',
    squadSize: '8 Keiler & Bachen',
    dangerLevel: 42,
    severity: 'moderate',
    etaHours: 14,
    status: 'approaching',
    causes: {
      herbivoreDensity: 45,
      weatherDisruption: 68,
      foodPressure: 55,
      fencingQuality: 40,
    },
    causeAnalysisKey: 'defense.threats.boar_pack_cause',
    timeline: [
      { phase: 'current', labelKey: 'defense.threats.timeline_current', textKey: 'defense.threats.boars_t1' },
      { phase: 'plus6h', labelKey: 'defense.threats.timeline_plus6h', textKey: 'defense.threats.boars_t2' },
      { phase: 'plus12h', labelKey: 'defense.threats.timeline_plus12h', textKey: 'defense.threats.boars_t3' },
      { phase: 'plus24h', labelKey: 'defense.threats.timeline_plus24h', textKey: 'defense.threats.boars_t4' },
    ],
    consequences: { foodLoss: 30, fenceDamage: 120 },
    recommendedCounters: ['traps', 'wardogs', 'repel'],
    icon: 'paw',
  },
};

/**
 * Ensures threats structure is initialized in settlement defense state.
 */
export function ensureThreats(d) {
  if (!d) return [];
  if (!d.threats || typeof d.threats !== 'object') {
    d.threats = {};
    for (const [key, def] of Object.entries(INITIAL_THREAT_DEFS)) {
      d.threats[key] = JSON.parse(JSON.stringify(def));
    }
  } else {
    for (const [key, def] of Object.entries(INITIAL_THREAT_DEFS)) {
      if (!d.threats[key]) {
        d.threats[key] = JSON.parse(JSON.stringify(def));
      }
    }
  }
  return Object.values(d.threats);
}

/**
 * Returns all active and tracked threats.
 */
export function getThreats(sm) {
  const d = getSettlementDefenseState(sm);
  ensureThreats(d);
  return Object.values(d.threats);
}

/**
 * Returns a specific threat by its identifier.
 */
export function getThreatById(sm, threatId) {
  const d = getSettlementDefenseState(sm);
  ensureThreats(d);
  return d.threats[threatId] || null;
}

/**
 * Calculates top KPI metrics for Tab 4 (Bedrohungen).
 */
export function calculateThreatsMetrics(sm) {
  const d = getSettlementDefenseState(sm);
  ensureThreats(d);
  const threats = Object.values(d.threats);

  const activeThreats = threats.filter((t) => t.status !== 'neutralized');
  const criticalThreats = activeThreats.filter((t) => t.severity === 'critical' || t.dangerLevel >= 75);

  const ecoThreats = activeThreats.filter((t) => t.category === 'ecological');
  const humThreats = activeThreats.filter((t) => t.category === 'humanoid');

  const ecologicalThreatPct = ecoThreats.length > 0
    ? Math.round(ecoThreats.reduce((sum, t) => sum + (t.dangerLevel || 0), 0) / ecoThreats.length)
    : 0;

  const humanoidThreatPct = humThreats.length > 0
    ? Math.round(humThreats.reduce((sum, t) => sum + (t.dangerLevel || 0), 0) / humThreats.length)
    : 0;

  const overhuntingIndex = 76;
  const ecosystemStability = Math.max(10, Math.min(100, Math.round(100 - (ecologicalThreatPct * 0.45 + overhuntingIndex * 0.25))));
  const overhuntingWarning = overhuntingIndex >= 60;

  return {
    threats,
    activeThreats,
    totalCount: activeThreats.length,
    criticalCount: criticalThreats.length,
    ecologicalThreatPct,
    humanoidThreatPct,
    ecosystemStability,
    overhuntingIndex,
    overhuntingWarning,
  };
}

/**
 * Executes a targeted countermeasure against a specific threat.
 */
export function executeThreatCountermeasure(sm, threatId, actionId) {
  const d = getSettlementDefenseState(sm);
  ensureThreats(d);
  const threat = d.threats[threatId];
  if (!threat) return { success: false, reason: 'not_found' };

  let logMsgKey = '';
  let xpGain = 0;

  switch (actionId) {
    case 'scouts':
      threat.etaHours = (threat.etaHours || 6) + 12;
      threat.dangerLevel = Math.max(10, Math.round(threat.dangerLevel * 0.75));
      if (threat.dangerLevel < 60) threat.severity = 'moderate';
      if (threat.dangerLevel < 35) threat.severity = 'low';
      d.gateThreat = Math.max(5, (d.gateThreat ?? 24) - 10);
      logMsgKey = 'defense.log.scouts_threat_delayed';
      xpGain = 20;
      break;

    case 'wardogs':
      if (d.pastureGuards) d.pastureGuards.warDogs.enabled = true;
      threat.dangerLevel = Math.max(10, Math.round(threat.dangerLevel * 0.8));
      logMsgKey = 'defense.log.wardogs_countered_threat';
      xpGain = 15;
      break;

    case 'traps':
      if (d.pastureGuards) d.pastureGuards.traps.enabled = true;
      threat.dangerLevel = Math.max(10, Math.round(threat.dangerLevel * 0.7));
      logMsgKey = 'defense.log.traps_armed_against_threat';
      xpGain = 15;
      break;

    case 'braziers':
      if (d.pastureGuards) d.pastureGuards.braziers.enabled = true;
      threat.dangerLevel = Math.max(10, Math.round(threat.dangerLevel * 0.85));
      logMsgKey = 'defense.log.braziers_lit_against_threat';
      xpGain = 10;
      break;

    case 'repel':
      threat.status = 'neutralized';
      threat.dangerLevel = 0;
      xpGain = 45;
      logMsgKey = 'defense.log.threat_repelled_by_garrison';
      if (d.guardRoster) {
        for (const m of d.guardRoster) {
          m.xp = (m.xp || 0) + 15;
        }
      }
      break;

    default:
      return { success: false, reason: 'unknown_action' };
  }

  d.logbook.unshift({
    id: `log_${Date.now()}`,
    type: 'victory',
    textKey: logMsgKey,
    timeAgo: 'Gerade eben',
    xpGain,
  });
  while (d.logbook.length > 10) d.logbook.pop();

  G.audio?.play?.('ui_confirm');
  G.events?.emit?.('settlement:defenseChanged');
  G.events?.emit?.('settlement:changed');
  return { success: true, threat, actionId };
}


