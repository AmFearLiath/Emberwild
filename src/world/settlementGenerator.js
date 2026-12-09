// ============================================================================
// EMBERENGINE CLEAN-ROOM REWRITE — ON-DEMAND SETTLEMENT GENERATOR
// ----------------------------------------------------------------------------
// Procedurally generates distinct Castle/Keep (Burg) and Village (Dorf) layouts
// based on Azgaar map-data (population, walls, citadel, biome, resources).
// Generates when a player enters the settlement for the first time and persists.
// ============================================================================

export const SETTLEMENT_TIERS = {
  METROPOLIS: 'metropolis', // Pop >= 10,000 or Capital: Grand PvE hub, taverns, guilds, inns, merchants
  TOWN: 'town',             // Pop 2,500 - 9,999: Regional market town, fortified keep
  VILLAGE: 'village',       // Pop 500 - 2,499: Rustic settlement, farms, local craft
  OUTPOST: 'outpost'        // Pop < 500: Frontier garrison, hunter lodge, watchtower
};

export class SettlementGenerator {
  /**
   * Evaluates the settlement tier from burg and province metadata.
   * @param {Object} burg
   * @returns {string} One of SETTLEMENT_TIERS
   */
  static determineTier(burg) {
    if (!burg) return SETTLEMENT_TIERS.OUTPOST;
    if (burg.isCapital || (burg.population && burg.population >= 10000)) {
      return SETTLEMENT_TIERS.METROPOLIS;
    }
    if (burg.citadel || (burg.population && burg.population >= 2500)) {
      return SETTLEMENT_TIERS.TOWN;
    }
    if (burg.population && burg.population >= 500) {
      return SETTLEMENT_TIERS.VILLAGE;
    }
    return SETTLEMENT_TIERS.OUTPOST;
  }

  /**
   * Deterministic pseudo-random number generator based on seed integer.
   * @param {number} seed
   * @returns {() => number} Returns float [0, 1)
   */
  static createRNG(seed) {
    let s = Math.abs(seed) % 2147483647;
    if (s === 0) s = 123456;
    return () => {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
  }

  /**
   * Generates a persistent settlement layout if not already generated.
   * @param {Object} burg - Burg record from world manifest
   * @param {Object} province - Parent province metadata
   * @param {Object} [characterSave] - Active character savegame
   * @returns {Object} Generated settlement document
   */
  static generateOrGet(burg, province, characterSave = null) {
    const burgId = burg.id || burg.name;
    const saveContainer = characterSave?.generatedSettlements;

    if (saveContainer && saveContainer[burgId]) {
      return saveContainer[burgId];
    }

    const tier = this.determineTier(burg);
    const rng = this.createRNG((burg.id || 1) * 31337 + (province?.id || 1) * 7919);

    const layout = {
      id: burgId,
      name: burg.name,
      fullName: `${burg.name} · ${province?.fullName || 'Aethelgard'}`,
      provinceId: province?.id || 1,
      provinceName: province?.name || 'Provincia',
      biome: province?.biome || 'cinder_tundra',
      tier,
      population: burg.population || 1200,
      isCapital: !!burg.isCapital,
      isReservedHub: tier === SETTLEMENT_TIERS.METROPOLIS,
      hasCitadel: !!burg.citadel || tier === SETTLEMENT_TIERS.METROPOLIS,
      hasWalls: !!burg.walls || tier === SETTLEMENT_TIERS.METROPOLIS || tier === SETTLEMENT_TIERS.TOWN,
      keep: null,
      village: {
        districts: [],
        merchants: [],
        facilities: [],
        farms: []
      },
      pveFeatures: {
        tavern: null,
        inn: null,
        marketSquare: null,
        craftingGuild: null
      },
      createdAt: Date.now()
    };

    // 1. Separate Keep/Castle System (Burg-System)
    if (layout.hasCitadel) {
      layout.keep = {
        name: `${burg.name} Bergfried`,
        throneRoom: true,
        armoryLevel: tier === SETTLEMENT_TIERS.METROPOLIS ? 3 : 2,
        guardBarracks: tier === SETTLEMENT_TIERS.METROPOLIS ? 4 : 2,
        secretVault: rng() > 0.4,
        innerCourtyardRadius: tier === SETTLEMENT_TIERS.METROPOLIS ? 36 : 24,
        towers: tier === SETTLEMENT_TIERS.METROPOLIS ? 6 : 4
      };
    }

    // 2. Village & Civil Infrastructure (Dorf-System)
    const districtCount = tier === SETTLEMENT_TIERS.METROPOLIS ? 4 : (tier === SETTLEMENT_TIERS.TOWN ? 2 : 1);
    const districtNames = ['Handwerkerviertel', 'Wohnquartier', 'Marktgasse', 'Unterstadt'];
    for (let i = 0; i < districtCount; i++) {
      layout.village.districts.push({
        id: `dist_${i + 1}`,
        name: districtNames[i % districtNames.length],
        houseCount: Math.round(12 + rng() * 18),
        wellPosition: { x: (rng() - 0.5) * 40, z: (rng() - 0.5) * 40 }
      });
    }

    // 3. Reserved PvE Hub Facilities (Tavern, Inn, Market)
    if (layout.isReservedHub || tier === SETTLEMENT_TIERS.TOWN) {
      layout.pveFeatures.tavern = {
        name: `Zur Goldenen Flamme von ${burg.name}`,
        barkeepName: 'Master Eldur',
        hasBountyBoard: true,
        patronCapacity: tier === SETTLEMENT_TIERS.METROPOLIS ? 40 : 20
      };

      layout.pveFeatures.inn = {
        name: `${burg.name} Herberge & Rast`,
        restBonusPercent: tier === SETTLEMENT_TIERS.METROPOLIS ? 25 : 15,
        availableRooms: tier === SETTLEMENT_TIERS.METROPOLIS ? 12 : 6
      };

      layout.pveFeatures.marketSquare = {
        name: `Hauptmarkt zu ${burg.name}`,
        stallsCount: tier === SETTLEMENT_TIERS.METROPOLIS ? 14 : 6,
        merchants: ['Waffenschmied', 'Rüstmeister', 'Alchemist', 'Pferdehändler', 'Kuriositätenhändler']
      };

      layout.pveFeatures.craftingGuild = {
        forgeTier: tier === SETTLEMENT_TIERS.METROPOLIS ? 4 : 2,
        masterArtisans: true
      };
    }

    // 4. Periphery Resource Production
    const res = province?.resources || {};
    layout.village.farms.push({
      type: 'grain_field',
      count: res.fertileSoilPlots || 1,
      yieldPerHour: 40 * (res.fertileSoilPlots || 1)
    });
    if (res.timberCamps) {
      layout.village.facilities.push({ type: 'sawmill', level: res.timberCamps });
    }
    if (res.stoneQuarries) {
      layout.village.facilities.push({ type: 'masonry', level: res.stoneQuarries });
    }

    // Persist in save if container exists
    if (characterSave) {
      if (!characterSave.generatedSettlements) {
        characterSave.generatedSettlements = {};
      }
      characterSave.generatedSettlements[burgId] = layout;
    }

    return layout;
  }
}

