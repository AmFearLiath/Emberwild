// Master World & Province Progression System ("Ardun & Provinzen")
// Controls Sanctuary Quest Zones, Claimable Outposts, Staged Castle & Territory Expansion,
// Centralized Regional Upkeep, and Minimal Starter Settlement State.
import { G } from '../core/G.js';

/**
 * World Zones classification:
 * - 'quest_sanctuary': Completely non-claimable, safe story sanctuary. All NPC shops, council halls and story acts take place here.
 * - 'protected_nature': Ancient groves, ritual sites, and waystones. Free of construction.
 * - 'starter_territory': The player's first humble camp in The Grey Fields. Starts small and expands with milestones.
 * - 'claimable_outpost': Strategic resource nodes & ruins across distant wilderness.
 */
export const PROVINCE_ZONES = {
  emberwatch_citadel: {
    id: 'emberwatch_citadel',
    areaId: 'town',
    name: 'Zitadelle Hallstein',
    type: 'quest_sanctuary',
    center: { x: 0, z: 0 },
    bounds: { minX: -41.5, maxX: 41.5, minZ: -41.5, maxZ: 41.5 },
    claimable: false,
    reason: 'Heilige Zuflucht & Ratsgebiet der Zivilisationen — Baugrenze geschützt',
  },
  druid_grove_east: {
    id: 'druid_grove_east',
    areaId: 'town',
    name: 'Hain des Ewigen Lichts',
    type: 'protected_nature',
    center: { x: 22.8, z: -19.2 },
    radius: 12.0,
    claimable: false,
    reason: 'Uralter Druidenhain — Natur- und Vaelith-Resonanz unantastbar',
  },
  south_gate_hamlet: {
    id: 'south_gate_hamlet',
    areaId: 'greyfields',
    name: 'Südlicher Weiler am Nordtor',
    type: 'starter_territory',
    center: { x: 20, z: 98 },
    initialRadius: 28.0,
    maxRadius: 88.0,
    claimable: true,
    isPlayerHome: true,
  },
  iron_quarry_north: {
    id: 'iron_quarry_north',
    areaId: 'greyfields',
    name: 'Verlassener Eisengrund',
    type: 'claimable_outpost',
    center: { x: -65, z: -40 },
    radius: 36.0,
    resourceFocus: 'iron',
    claimable: true,
    upkeepCost: { wood: 8, stone: 6, food: 4, gold: 3 },
  },
  timber_mill_west: {
    id: 'timber_mill_west',
    areaId: 'greyfields',
    name: 'Altes Sägewerkslager West',
    type: 'claimable_outpost',
    center: { x: -75, z: 80 },
    radius: 38.0,
    resourceFocus: 'wood',
    claimable: true,
    upkeepCost: { wood: 6, stone: 8, food: 4, gold: 2 },
  },
};

/**
 * Staged Castle & Territory Expansion Tiers.
 * Starts with a modest starter camp (Radius 28m) and expands step-by-step
 * via achievements, wardstone upgrades, and story act completions up to a defined maximum.
 */
export const TERRITORY_EXPANSION_TIERS = [
  {
    tier: 1,
    id: 'tier1_camp',
    label: 'Weiler-Lager',
    subLabel: 'Bescheidenes Zelt- und Schlaflager mit minimalem Schutz',
    radius: 28.0,
    maxStructures: 10,
    requiredBuilding: 'wardstone_starter',
    reqQuest: null,
    unlockSummary: 'Spielstart: Das Allernötigste zum Überleben',
    bonuses: {
      defenseBonus: 5,
      workerCapacity: 4,
    },
  },
  {
    tier: 2,
    id: 'tier2_outpost',
    label: 'Befestigter Vorposten',
    subLabel: 'Feste Holzpalisaden, Werkplätze und erweiterte Schutzkuppel',
    radius: 45.0,
    maxStructures: 24,
    requiredBuilding: 'building_watch_bastion',
    reqQuest: 'silentBell',
    unlockSummary: 'Errichte 4 Häuser & bring die Glocke des Klangturms zum Schweigen (Akt I)',
    bonuses: {
      defenseBonus: 20,
      workerCapacity: 8,
      productionMul: 1.15,
    },
  },
  {
    tier: 3,
    id: 'tier3_citadel_ward',
    label: 'Große Weiler-Bastion',
    subLabel: 'Monumentale Steinmauern, Wachtürme und spezialisierte Gildenbetriebe',
    radius: 65.0,
    maxStructures: 50,
    requiredBuilding: 'building_arcane_forge',
    reqQuest: 'ew_act2_ancient_runes',
    unlockSummary: 'Errichte die Arkan-Schmiede & lüfte die uralten Runen (Akt II)',
    bonuses: {
      defenseBonus: 45,
      workerCapacity: 14,
      productionMul: 1.35,
    },
  },
  {
    tier: 4,
    id: 'tier4_province_fortress',
    label: 'Provinz-Herrschaft',
    subLabel: 'Uneinnehmbare Hochburg — Das Maximum der territorialen Macht',
    radius: 88.0, // Defined Absolute Maximum
    maxStructures: 90,
    requiredBuilding: 'building_grand_tavern',
    reqQuest: 'ew_act3_underworld_gate',
    unlockSummary: 'Vollende ein Meisterstück & öffne die Pforte zur Unterwelt (Akt III)',
    bonuses: {
      defenseBonus: 80,
      workerCapacity: 22,
      productionMul: 1.65,
    },
  },
];

/**
 * Minimal Starter Settlement State for new games.
 * The player begins in a modest, mostly empty castle/hamlet with only the bare essentials.
 */
export const STARTER_SETTLEMENT_CONFIG = {
  starterResources: {
    wood: 45,
    stone: 30,
    iron: 8,
    essence: 4,
    food: 20,
    gold: 120,
  },
  starterStructures: [
    {
      uid: 'starter_wardstone_01',
      blueprintId: 'wardstone_village',
      x: 20.0,
      z: 98.0,
      rot: 0,
      state: 'built',
      progress: 1,
      maxProgress: 1,
      areaId: 'greyfields',
    },
    {
      uid: 'starter_campfire_01',
      blueprintId: 'cozy_campfire',
      x: 20.0,
      z: 101.5,
      rot: 0,
      state: 'built',
      progress: 1,
      maxProgress: 1,
      areaId: 'greyfields',
    },
    {
      uid: 'starter_tent_01',
      blueprintId: 'shack_basic',
      x: 16.5,
      z: 96.0,
      rot: Math.PI / 4,
      state: 'built',
      progress: 1,
      maxProgress: 1,
      areaId: 'greyfields',
    },
  ],
};

/**
 * Central Regional Warehouse & Upkeep System:
 * Outposts outside the starter camp draw upkeep continuously from central storage.
 */
export const UPKEEP_CONFIG = {
  cycleDurationSeconds: 120, // Check upkeep every 2 minutes
  gracePeriodCycles: 2,      // Newly claimed camps get 4 minutes free upkeep
  unsuppliedPenalty: {
    productionRateMul: 0.5,
    defensePenaltyPct: 0.4,
  },
};

/**
 * Helper: Resolve current territory expansion tier for a given settlement claim.
 */
export function getTerritoryTier(level = 1) {
  const idx = Math.max(0, Math.min(TERRITORY_EXPANSION_TIERS.length - 1, (level || 1) - 1));
  return TERRITORY_EXPANSION_TIERS[idx];
}

/**
 * Helper: Check if a world point is inside a protected non-buildable sanctuary zone.
 * Enforces the universal rule:
 * - Outside player claims: Every city, town, hamlet or world territory containing NPCs or Quests
 *   is automatically protected and non-claimable to ensure uninterrupted story progression.
 * - Inside player claims: Within the player's own active castle or hamlet (e.g. South Gate Hamlet),
 *   building around assigned villagers and craftsmen is fully permitted.
 */
export function isPointInProtectedZone(areaId, x, z, options = {}) {
  const { isPlayerClaim = false, ignoreNpcProximity = false } = options;

  // Inside the player's own claim only a small clearance around townsfolk and quest markers applies,
  // so buildings never land on top of them. Outside claims the wide story sanctuary applies.
  const npcClearance = isPlayerClaim ? 3.5 : 20.0;
  const questClearance = isPlayerClaim ? 6.0 : 22.0;

  // 1. Static declared province sanctuary zones (Citadel, sacred groves, etc.)
  for (const zone of Object.values(PROVINCE_ZONES)) {
    if (zone.areaId !== areaId) continue;
    if (zone.claimable) continue;
    // A sanctuary that covers the player's own castle courtyard must not block building inside it.
    // Small nature sanctuaries (groves, ritual sites) inside a claim stay protected.
    if (isPlayerClaim && zone.type === 'quest_sanctuary') continue;

    if (zone.bounds) {
      if (
        x >= zone.bounds.minX &&
        x <= zone.bounds.maxX &&
        z >= zone.bounds.minZ &&
        z <= zone.bounds.maxZ
      ) {
        return { protected: true, zone, reason: zone.reason || 'Geschützte Provinzzone (Hauptstadt & Ratssitz)' };
      }
    } else if (zone.radius && zone.center) {
      const d = Math.hypot(x - zone.center.x, z - zone.center.z);
      if (d <= zone.radius) {
        return { protected: true, zone, reason: zone.reason || 'Geschützte Resonanzstätte' };
      }
    }
  }

  // 2. Dynamic NPC Sanctuary Protection:
  // Outside the player's claim: wide story sanctuary. Inside it: only a small personal clearance.
  if (!ignoreNpcProximity) {
    if (typeof G !== 'undefined' && G.npcs?.list) {
      for (const npc of G.npcs.list) {
        if (!npc?.pos) continue;
        const dist = Math.hypot(x - npc.pos.x, z - npc.pos.z);
        if (dist < npcClearance) {
          return {
            protected: true,
            zone: { id: `npc_${npc.id}`, name: npc.name || 'Bürger & Questgeber', type: 'quest_sanctuary' },
            reason: `Zu nah an ${npc.name || npc.id} (mind. ${Math.round(npcClearance)} m Abstand erforderlich)`,
          };
        }
      }
    }
  }

  // 3. Dynamic Quest Landmark Protection:
  // Story milestones, shrines and quest givers are inviolable
  if (typeof G !== 'undefined' && G.world?.questGivers) {
    for (const qg of G.world.questGivers) {
      const dist = Math.hypot(x - qg.x, z - qg.z);
      if (dist < questClearance) {
        return {
          protected: true,
          zone: { id: `quest_${qg.id}`, name: qg.name || 'Quest-Schreine & Meilensteine', type: 'quest_sanctuary' },
          reason: `Geschützte Quest-Sicherheitszone um ${qg.name || 'Quest-Knoten'}`,
        };
      }
    }
  }

  return { protected: false, zone: null };
}

/**
 * Universal Rule: Check if a given region or territory is conquerable / claimable by players or guilds.
 * Automatically locks any territory containing story NPCs, story quests or landmarks.
 */
export function isTerritoryConquerable(zoneIdOrObj, worldState = G.world) {
  const zone = typeof zoneIdOrObj === 'string' ? PROVINCE_ZONES[zoneIdOrObj] : zoneIdOrObj;
  if (!zone) return { conquerable: false, reason: 'Unbekanntes Gebiet' };

  if (zone.isPlayerHome) {
    return { conquerable: true, reason: 'Start-Heimatprovinz des Spielers' };
  }

  // Explicitly marked non-claimable
  if (zone.claimable === false) {
    return { conquerable: false, reason: zone.reason || 'Für Eroberung gesperrt: Geschützte Zuflucht / Hauptstadt' };
  }

  // Automatically check if territory contains registered NPCs or Quests
  if (worldState?.questGivers) {
    const hasQuestGiver = worldState.questGivers.some((qg) => {
      if (!zone.center || !zone.radius) return false;
      return Math.hypot(qg.x - zone.center.x, qg.z - zone.center.z) <= (zone.radius + 15);
    });
    if (hasQuestGiver) {
      return { conquerable: false, reason: 'Für Eroberung gesperrt: Beherbergt aktive Questgeber und Meilensteine' };
    }
  }

  return { conquerable: true, zone };
}

/**
 * Helper: Get active territory boundary radius for a claim.
 */
export function getClaimBoundaryRadius(claimId, fallbackRadius = 28.0) {
  const character = G.character;
  const settlement = character?.settlement || G.settlement?.getState?.() || {};
  const claimTier = settlement?.territoryTiers?.[claimId] || settlement?.territoryTier || 1;
  const tierConfig = getTerritoryTier(claimTier);
  return (tierConfig?.radius || fallbackRadius) + (G.unlocks?.bonus?.(`claimRadius_${G.world?.id}`) || 0);
}

