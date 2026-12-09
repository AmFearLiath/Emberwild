// ============================================================================
// EMBERENGINE CLEAN-ROOM REWRITE — PLAYER SPAWN & BASE ESTABLISHMENT
// ----------------------------------------------------------------------------
// Spawns new players randomly within allowed wilderness zones.
// Locks all reserved Metropolen, Quest Hubs, and key NPC sanctuaries.
// Sets the spawn point as the player's personal Base of Operations.
// ============================================================================

import { SETTLEMENT_TIERS, SettlementGenerator } from '../world/settlementGenerator.js';

export const DISTANCE_RINGS = {
  NEAR: { id: 'near', minKm: 0, maxKm: 250, label: 'Umland & Nachbarorte' },
  MID: { id: 'mid', minKm: 250, maxKm: 600, label: 'Mittlere Provinzen & Dungeons' },
  FAR: { id: 'far', minKm: 600, maxKm: 99999, label: 'Ferne Metropolen & Grenzlande' }
};

export class PlayerSpawnSystem {
  /**
   * Evaluates whether a burg/province is eligible for a player starting spawn.
   * Reserved Metropolen, Capitals, and major NPC quest hubs are STRICTLY locked.
   * 
   * @param {Object} burg
   * @param {Object} province
   * @returns {boolean}
   */
  static isSpawnAllowed(burg, province) {
    if (!burg || !province) return false;

    // 1. Only active provinces
    if (province.status !== 'active') return false;

    // 2. Lock reserved PvE Metropolen & Capitals
    const tier = SettlementGenerator.determineTier(burg);
    if (tier === SETTLEMENT_TIERS.METROPOLIS || burg.isCapital) {
      return false;
    }

    // 3. Lock protected sacred sites or starter fortress
    if (burg.name === 'Hallstein' || burg.name === 'Emberwatch' || burg.name === 'Zitadelle') {
      return false;
    }

    return true;
  }

  /**
   * Selects a starting settlement base for a player character.
   * @param {Array<Object>} provinces - List of provinces from world manifest
   * @param {Object} character - Target character save document
   * @param {number} [seed] - Optional reproducible seed
   * @returns {Object} Established player base document
   */
  static establishPlayerBase(provinces, character, seed = null) {
    if (character.playerBase) {
      return character.playerBase;
    }

    const eligibleSites = [];
    for (const p of provinces) {
      if (p.burg && this.isSpawnAllowed(p.burg, p)) {
        eligibleSites.push({ burg: p.burg, province: p });
      }
    }

    if (eligibleSites.length === 0) {
      // Fallback to starter province if no eligible sites found
      const fallback = provinces[0];
      character.playerBase = {
        burgId: fallback.burg?.id || 1,
        burgName: fallback.burg?.name || 'Heimathafen',
        provinceId: fallback.id,
        provinceName: fallback.name,
        x: fallback.burg?.x || 386,
        y: fallback.burg?.y || 150,
        establishedAt: Date.now()
      };
      return character.playerBase;
    }

    const rngSeed = seed != null ? seed : (parseInt(character.seed, 10) || Date.now());
    const rng = SettlementGenerator.createRNG(rngSeed);
    const selected = eligibleSites[Math.floor(rng() * eligibleSites.length)];

    // Generate settlement layout for the base
    const layout = SettlementGenerator.generateOrGet(selected.burg, selected.province, character);

    character.playerBase = {
      burgId: selected.burg.id,
      burgName: selected.burg.name,
      provinceId: selected.province.id,
      provinceName: selected.province.name,
      biome: selected.province.biome,
      tier: layout.tier,
      x: selected.burg.x,
      y: selected.burg.y,
      establishedAt: Date.now()
    };

    return character.playerBase;
  }

  /**
   * Calculates euclidean distance between two coordinate pairs on the world map.
   */
  static calculateDistance(p1, p2) {
    const dx = (p1.x || p1[0] || 0) - (p2.x || p2[0] || 0);
    const dy = (p1.y || p1[1] || 0) - (p2.y || p2[1] || 0);
    return Math.sqrt(dx * dx + dy * dy);
  }

  /**
   * Sorts surrounding burgs into distance rings relative to player's base.
   * @param {Object} playerBase
   * @param {Array<Object>} provinces
   * @returns {{ near: Array, mid: Array, far: Array }}
   */
  static getSurroundingTowns(playerBase, provinces) {
    const rings = { near: [], mid: [], far: [] };
    if (!playerBase) return rings;

    for (const p of provinces) {
      if (!p.burg || p.burg.id === playerBase.burgId) continue;

      const dist = this.calculateDistance(playerBase, p.burg);
      const entry = {
        burg: p.burg,
        province: p,
        distanceKm: Math.round(dist),
        tier: SettlementGenerator.determineTier(p.burg)
      };

      if (dist <= DISTANCE_RINGS.NEAR.maxKm) {
        rings.near.push(entry);
      } else if (dist <= DISTANCE_RINGS.MID.maxKm) {
        rings.mid.push(entry);
      } else {
        rings.far.push(entry);
      }
    }

    rings.near.sort((a, b) => a.distanceKm - b.distanceKm);
    rings.mid.sort((a, b) => a.distanceKm - b.distanceKm);
    rings.far.sort((a, b) => a.distanceKm - b.distanceKm);

    return rings;
  }
}

