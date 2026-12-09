// Central Settlement & Villager Economy Balancing Configuration for Emberwild.
// Supports instant profile toggling between 'live' (strict long-term progression & high gold/resource sinks)
// and 'dev' (fast iterations, low costs, accelerated timers).
// Live-tweakable via G.settlementBalance.setProfile('live' | 'dev') or window.toggleBalanceProfile().

import { G } from '../core/G.js';

export const BALANCE_PROFILES = {
  // ---------------------------------------------------------------------------
  // LIVE PROFILE: Nachhaltige Langzeit-Progression, anspruchsvolle Wirtschaft
  // ---------------------------------------------------------------------------
  live: {
    name: 'Live (Nachhaltige Langzeit-Progression & anspruchsvolle Wirtschaft)',
    xp: {
      workStepGain: 3,             // XP für den Handwerker nach einem 3D-Arbeitsschritt an einer Station
      workStepMinTime: 8.0,        // Mindestdauer (Sekunden) tatsächlicher Arbeit an der Station vor XP-Vergabe
      cycleBaseGain: 8,            // Basis-XP pro passivem Siedlungszyklus für alle eingeteilten Handwerker
      cycleMasterBonusGain: 14,    // Erhöhte Zyklus-XP bei Anwesenheit eines Meisters im selben Betrieb
      buildingUpgradeBonus: 250,   // Einmalige Erfahrungsbelohnung für Arbeiter beim Ausbau der Werkstatt
      minorIncidentRewardXp: 40,   // Bonus-Erfahrung bei erfolgreicher Abwehr eines Alltags-Zwischenfalls
      majorCrisisMasterRewardXp: 140, // Bonus-Erfahrung bei Meisterführung in einer Ratskrise
      ranks: [
        { rank: 0, id: 'helper', name: 'Hilfskraft', minXp: 0, nextXp: 2500, bonusText: '+20% Ertrag', bonusMul: 1.20 },
        { rank: 1, id: 'apprentice', name: 'Lehrling', minXp: 2500, nextXp: 14000, bonusText: '+35% Ertrag', bonusMul: 1.35 },
        { rank: 2, id: 'journeyman', name: 'Geselle', minXp: 14000, nextXp: 55000, bonusText: '+50% Ertrag', bonusMul: 1.50 },
        { rank: 3, id: 'master', name: 'Meister', minXp: 55000, nextXp: 55000, bonusText: '+65% Ertrag', bonusMul: 1.65 },
      ],
      promotionCosts: {
        1: { gold: 750, wood: 25, stone: 15, iron: 0, desc: 'Zunfteinschreibung & Lehrlingswerkzeug' },
        2: { gold: 4500, wood: 80, stone: 50, iron: 35, desc: 'Gesellenprüfung & Gesellenstück' },
        3: { gold: 18000, wood: 150, stone: 100, iron: 80, essence: 30, desc: 'Meisterprüfung & Großer Zunftbrief' },
      },
    },
    timing: {
      workShiftMinDur: 10.0,       // Kürzeste Dauer einer 3D-Arbeitstätigkeit an einer Station (Sekunden)
      workShiftMaxDur: 18.0,       // Längste Dauer einer 3D-Arbeitstätigkeit an einer Station (Sekunden)
      productionCycleSeconds: 60,  // Dauer eines passiven Ressourcen- und Ertragszyklus (Sekunden)
      masterpieceCraftSeconds: 180.0, // Dauer der feierlichen Prüfungsarbeit an einem Meisterstück (3 Minuten)
      overcrowdingYieldTime: 0.2,  // Reaktionszeit zum sanften Ausweichen bei Doppelbelegung
      barkCooldown: 4.5,           // Anzeigedauer und Mindestabstand von Arbeits-Zitaten
    },
    economy: {
      baseCycleOutput: {           // Autonome Grundversorgung von Emberwatch vor Ausbauten & Handwerkern
        wood: 4,
        stone: 3,
        iron: 2,
        essence: 1,
        food: 3,
        gold: 15,
      },
      // Multiplikatoren auf Basis-Ausbaukosten der Werkstufen (Stufe 1, 2, 3)
      buildingGoldMultiplier: { 1: 30.0, 2: 60.0, 3: 110.0 }, // z.B. Stufe 1: ~1.500g, Stufe 2: ~6.000g, Stufe 3: ~24.000g
      buildingResourceMultiplier: { 1: 1.4, 2: 1.8, 3: 2.2 },
      // Multiplikatoren auf Basis-Meisterstückkosten
      masterpieceCostMultiplier: {
        gold: 85.0,                // 200g Basis -> ~17.000 - 18.700 Gold pro Meisterstück
        resource: 2.5,             // ca. 60-90 Erze/Hölzer/Essenzen
      },
      rationTiers: {
        meager: {
          id: 'meager',
          nameKey: 'settlement_economy.ration_meager',
          descKey: 'settlement_economy.ration_meager_desc',
          foodMul: 0.6,
          firewoodMul: 0.6,
          prodMul: 0.95,
          moraleDelta: -6,
        },
        standard: {
          id: 'standard',
          nameKey: 'settlement_economy.ration_standard',
          descKey: 'settlement_economy.ration_standard_desc',
          foodMul: 1.0,
          firewoodMul: 1.0,
          prodMul: 1.0,
          moraleDelta: 0,
        },
        feast: {
          id: 'feast',
          nameKey: 'settlement_economy.ration_feast',
          descKey: 'settlement_economy.ration_feast_desc',
          foodMul: 1.5,
          firewoodMul: 1.3,
          prodMul: 1.15,
          moraleDelta: 8,
        },
      },
      overtime: {
        cost: { gold: 120, food: 8 },
        boostMul: 1.25,
        durationCycles: 3,
      },
      storageCapacity: 50000,
    },
    ai: {
      needThresholds: {
        warmth: 68,
        social: 64,
        rest: 72,
      },
      drainRates: {
        workEnergy: 0.65,
        workHunger: 0.55,
        workSocial: 0.45,
      },
      recoveryRates: {
        restEnergy: 5.5,
        restHunger: 4.5,
        socialSocial: 5.0,
        socialHunger: 3.5,
      },
      warmthSources: [
        { id: 'plaza_fire', x: 0, z: 2, radius: 6.5 },
        { id: 'west_fire', x: -17, z: 0, radius: 6.0 },
        { id: 'arcane_forge', x: -22.8, z: 0.0, radius: 6.5 },
        { id: 'grand_tavern', x: 22.5, z: -4.0, radius: 6.5 },
      ],
      houseRest: {
        indoorEnergyRecovery: 12.0,
        indoorWarmthRecovery: 10.0,
        indoorHungerRecovery: 6.0,
      },
      workSustain: {
        minHungerWithFoodStock: 72.0,
      },
    },
    collision: {
      workSpotClearance: 0.65,
      maxColliderRadius: 2.6,
      minColliderRadius: 1.4,
    },
    crises: {
      minorIncidentIntervalMin: 240, // 4 Minuten
      minorIncidentIntervalMax: 480, // 8 Minuten
      minorIncidentBaseChance: 0.70,
      minorIncidentRewardXp: 40,
      majorCrisisIntervalMin: 1200,  // 20 Minuten
      majorCrisisIntervalMax: 2100,  // 35 Minuten
      majorCrisisBaseChance: 0.65,
      dispatchDisplayTime: 8.5,
    },

    // -------------------------------------------------------------------------
    // SIEDLUNGSMORAL & VIER KERNBEDÜRFNISSE (Morale & Basic Needs)
    // -------------------------------------------------------------------------
    morale: {
      weights: {
        satiety: 0.35,  // Sättigung (Nahrungsversorgung)
        rest: 0.25,     // Erholung (Wohnraum, Betten, Wärme)
        safety: 0.20,   // Sicherheit (Wach-Bastion, Torwachen, Krisenschutz)
        hope: 0.20,     // Hoffnung & Gemeinschaft (Taverne, Schreine, Ratsfeuer)
      },
      consumption: {
        foodPerWorkerPerCycle: 1.0,      // 1.0 Nahrung je zugewiesenem Handwerker pro Zyklus
        firewoodPerWorkerPerCycle: 0.5,  // 0.5 Holz als Brennholz je Handwerker pro Zyklus (Wärme)
        starvationDecayRate: 8.0,        // Punktabzug auf Sättigung bei Nahrungsmangel je Zyklus
        satietyRegenRate: 15.0,          // Erholungsrate der Sättigung bei voller Versorgung
      },
      tiers: [
        { minMorale: 90, id: 'golden', prodMul: 1.25, nameKey: 'settlement_morale.tier_golden', descKey: 'settlement_morale.tier_golden_desc' },
        { minMorale: 70, id: 'content', prodMul: 1.00, nameKey: 'settlement_morale.tier_content', descKey: 'settlement_morale.tier_content_desc' },
        { minMorale: 50, id: 'concerned', prodMul: 0.85, nameKey: 'settlement_morale.tier_concerned', descKey: 'settlement_morale.tier_concerned_desc' },
        { minMorale: 30, id: 'unhappy', prodMul: 0.65, nameKey: 'settlement_morale.tier_unhappy', descKey: 'settlement_morale.tier_unhappy_desc' },
        { minMorale: 0,  id: 'riot', prodMul: 0.30, nameKey: 'settlement_morale.tier_riot', descKey: 'settlement_morale.tier_riot_desc' },
      ],
      housing: {
        baseBeds: 4,          // Basis-Betten vor Ausbauten
        bedsPerPlotLevel: 1,  // Zusätzliche Wohnkapazität pro Werkstatt-Stufe
      },
      safety: {
        baseDefenseTarget: 10, // Ziel-Abwehrwert für 100% Sicherheit
        guardBonus: 15,        // Sicherheitsbonus pro zugewiesener Torwache
      },
      hope: {
        tavernLevelBonus: 25, // Hoffnungsbonus pro Stufe der Großen Taverne
        shrineBonus: 15,      // Bonus pro gereinigtem Hain/Schrein
      },
    },
    overview: {
      baseDefense: 450,
      defensePerBuildingLevel: 35,
      defenseBastionMultiplier: 1.5,
      garrisonCount: 24,
      garrisonMax: 24,
      gateFortsCount: 4,
      gateFortsMax: 4,
      provinceControlPercent: 100,
      connectedAreasCount: 3,
      buildingSlots: 12,
    },
    defense: {
      upkeepPerGuardPerMinute: 2,
      actionCooldowns: {
        scout: 180,
        drill: 300,
        lockdown: 900,
      },
      lockdownDuration: 180,
      drillCost: { gold: 100 },
      drillXpReward: 25,
      armoryCosts: {
        2: { iron: 120, essence: 40, gold: 500 },
        3: { iron: 250, essence: 120, gold: 1200 },
      },
      mercenaryHireCost: { gold: 40 },
      mercenaryPromoteCost: { gold: 50 },
      mercenarySalary: 2,
      facilityRepairBase: { wood: 15, stone: 15, iron: 5 },
      facilityUpgradeCosts: {
        2: { wood: 60, stone: 80, iron: 25, gold: 150 },
        3: { wood: 120, stone: 160, iron: 70, gold: 350 },
      },
    },
  },

  // ---------------------------------------------------------------------------
  // DEV PROFILE: Schnelle Tests, sofortige Zyklen, symbolische Kosten
  // ---------------------------------------------------------------------------
  dev: {
    name: 'Dev / Testing (Schneller Durchlauf & Test-Kosten)',
    xp: {
      workStepGain: 25,            // Schnelle Erfahrung für Tests
      workStepMinTime: 2.0,
      cycleBaseGain: 60,
      cycleMasterBonusGain: 100,
      buildingUpgradeBonus: 200,
      minorIncidentRewardXp: 80,
      majorCrisisMasterRewardXp: 300,
      ranks: [
        { rank: 0, id: 'helper', name: 'Hilfskraft', minXp: 0, nextXp: 100, bonusText: '+20% Ertrag', bonusMul: 1.20 },
        { rank: 1, id: 'apprentice', name: 'Lehrling', minXp: 100, nextXp: 300, bonusText: '+35% Ertrag', bonusMul: 1.35 },
        { rank: 2, id: 'journeyman', name: 'Geselle', minXp: 300, nextXp: 600, bonusText: '+50% Ertrag', bonusMul: 1.50 },
        { rank: 3, id: 'master', name: 'Meister', minXp: 600, nextXp: 600, bonusText: '+65% Ertrag', bonusMul: 1.65 },
      ],
      promotionCosts: {
        1: { gold: 0, wood: 0, stone: 0, iron: 0, desc: 'Kostenlose Dev-Prüfung' },
        2: { gold: 10, wood: 2, stone: 0, iron: 0, desc: 'Symbolische Dev-Kosten' },
        3: { gold: 50, wood: 5, iron: 5, desc: 'Schnelles Dev-Meisterstück' },
      },
    },
    timing: {
      workShiftMinDur: 4.0,
      workShiftMaxDur: 8.0,
      productionCycleSeconds: 15,
      masterpieceCraftSeconds: 10.0,
      overcrowdingYieldTime: 0.1,
      barkCooldown: 2.0,
    },
    economy: {
      baseCycleOutput: {
        wood: 10,
        stone: 10,
        iron: 10,
        essence: 5,
        food: 10,
        gold: 50,
      },
      buildingGoldMultiplier: { 1: 0.25, 2: 0.25, 3: 0.25 },
      buildingResourceMultiplier: { 1: 0.2, 2: 0.2, 3: 0.2 },
      masterpieceCostMultiplier: {
        gold: 0.25,                // ~50 Gold pro Meisterstück
        resource: 0.2,             // ~3-7 Materialien
      },
      rationTiers: {
        meager: {
          id: 'meager',
          nameKey: 'settlement_economy.ration_meager',
          descKey: 'settlement_economy.ration_meager_desc',
          foodMul: 0.6,
          firewoodMul: 0.6,
          prodMul: 0.95,
          moraleDelta: -6,
        },
        standard: {
          id: 'standard',
          nameKey: 'settlement_economy.ration_standard',
          descKey: 'settlement_economy.ration_standard_desc',
          foodMul: 1.0,
          firewoodMul: 1.0,
          prodMul: 1.0,
          moraleDelta: 0,
        },
        feast: {
          id: 'feast',
          nameKey: 'settlement_economy.ration_feast',
          descKey: 'settlement_economy.ration_feast_desc',
          foodMul: 1.5,
          firewoodMul: 1.3,
          prodMul: 1.15,
          moraleDelta: 8,
        },
      },
      overtime: {
        cost: { gold: 10, food: 1 },
        boostMul: 1.25,
        durationCycles: 3,
      },
      storageCapacity: 999999,
    },
    ai: {
      needThresholds: {
        warmth: 68,
        social: 64,
        rest: 72,
      },
      drainRates: {
        workEnergy: 0.65,
        workHunger: 0.55,
        workSocial: 0.45,
      },
      recoveryRates: {
        restEnergy: 5.5,
        restHunger: 4.5,
        socialSocial: 5.0,
        socialHunger: 3.5,
      },
      warmthSources: [
        { id: 'plaza_fire', x: 0, z: 2, radius: 6.5 },
        { id: 'west_fire', x: -17, z: 0, radius: 6.0 },
        { id: 'arcane_forge', x: -22.8, z: 0.0, radius: 6.5 },
        { id: 'grand_tavern', x: 22.5, z: -4.0, radius: 6.5 },
      ],
      houseRest: {
        indoorEnergyRecovery: 12.0,
        indoorWarmthRecovery: 10.0,
        indoorHungerRecovery: 6.0,
      },
      workSustain: {
        minHungerWithFoodStock: 72.0,
      },
    },
    collision: {
      workSpotClearance: 0.65,
      maxColliderRadius: 2.6,
      minColliderRadius: 1.4,
    },
    crises: {
      minorIncidentIntervalMin: 45,
      minorIncidentIntervalMax: 90,
      minorIncidentBaseChance: 0.85,
      minorIncidentRewardXp: 80,
      majorCrisisIntervalMin: 120,
      majorCrisisIntervalMax: 240,
      majorCrisisBaseChance: 0.80,
      dispatchDisplayTime: 5.0,
    },
    morale: {
      weights: {
        satiety: 0.35,
        rest: 0.25,
        safety: 0.20,
        hope: 0.20,
      },
      consumption: {
        foodPerWorkerPerCycle: 0.2,
        firewoodPerWorkerPerCycle: 0.1,
        starvationDecayRate: 2.0,
        satietyRegenRate: 30.0,
      },
      tiers: [
        { minMorale: 90, id: 'golden', prodMul: 1.25, nameKey: 'settlement_morale.tier_golden', descKey: 'settlement_morale.tier_golden_desc' },
        { minMorale: 70, id: 'content', prodMul: 1.00, nameKey: 'settlement_morale.tier_content', descKey: 'settlement_morale.tier_content_desc' },
        { minMorale: 50, id: 'concerned', prodMul: 0.85, nameKey: 'settlement_morale.tier_concerned', descKey: 'settlement_morale.tier_concerned_desc' },
        { minMorale: 30, id: 'unhappy', prodMul: 0.65, nameKey: 'settlement_morale.tier_unhappy', descKey: 'settlement_morale.tier_unhappy_desc' },
        { minMorale: 0,  id: 'riot', prodMul: 0.30, nameKey: 'settlement_morale.tier_riot', descKey: 'settlement_morale.tier_riot_desc' },
      ],
      housing: {
        baseBeds: 20,
        bedsPerPlotLevel: 5,
      },
      safety: {
        baseDefenseTarget: 4,
        guardBonus: 25,
      },
      hope: {
        tavernLevelBonus: 35,
        shrineBonus: 20,
      },
    },
    overview: {
      baseDefense: 450,
      defensePerBuildingLevel: 35,
      defenseBastionMultiplier: 1.5,
      garrisonCount: 24,
      garrisonMax: 24,
      gateFortsCount: 4,
      gateFortsMax: 4,
      provinceControlPercent: 100,
      connectedAreasCount: 3,
      buildingSlots: 12,
    },
    defense: {
      upkeepPerGuardPerMinute: 2,
      actionCooldowns: {
        scout: 180,
        drill: 300,
        lockdown: 900,
      },
      lockdownDuration: 180,
      drillCost: { gold: 100 },
      drillXpReward: 25,
      armoryCosts: {
        2: { iron: 120, essence: 40, gold: 500 },
        3: { iron: 250, essence: 120, gold: 1200 },
      },
      mercenaryHireCost: { gold: 40 },
      mercenaryPromoteCost: { gold: 50 },
      mercenarySalary: 2,
      facilityRepairBase: { wood: 15, stone: 15, iron: 5 },
      facilityUpgradeCosts: {
        2: { wood: 60, stone: 80, iron: 25, gold: 150 },
        3: { wood: 120, stone: 160, iron: 70, gold: 350 },
      },
    },
  },
};

// Listeners triggered whenever profile changes
const profileListeners = new Set();

// Active balance object exported as singleton. Mutated in-place so all external references remain valid.
export const SETTLEMENT_BALANCE = {
  activeProfile: 'live',
  profiles: BALANCE_PROFILES,
  xp: {
    workStepGain: 3,
    workStepMinTime: 8.0,
    cycleBaseGain: 8,
    cycleMasterBonusGain: 14,
    buildingUpgradeBonus: 250,
    minorIncidentRewardXp: 40,
    majorCrisisMasterRewardXp: 140,
    ranks: [],
    promotionCosts: {},
  },
  timing: {},
  economy: {},
  ai: {},
  crises: {},
  morale: {},
  collision: {},
  overview: {},
  defense: {},

  /**
   * Register a callback triggered when the balancing profile changes.
   */
  onProfileChange(listener) {
    if (typeof listener === 'function') {
      profileListeners.add(listener);
      // Immediately invoke with current profile
      try {
        listener(this.activeProfile, BALANCE_PROFILES[this.activeProfile]);
      } catch (e) {
        console.error('[SETTLEMENT_BALANCE] Initial listener error:', e);
      }
    }
  },

  /**
   * Unregister a profile change listener.
   */
  offProfileChange(listener) {
    profileListeners.delete(listener);
  },

  /**
   * Return the current profile identifier ('live' | 'dev').
   */
  getProfile() {
    return this.activeProfile;
  },

  /**
   * Switch balancing profile ('live' or 'dev'). Mutates properties in place and informs all listeners.
   */
  setProfile(profileKey) {
    const key = (profileKey || '').toLowerCase();
    const target = BALANCE_PROFILES[key] || BALANCE_PROFILES.live;
    const actualKey = BALANCE_PROFILES[key] ? key : 'live';

    this.activeProfile = actualKey;

    // Mutate XP sub-object
    this.xp.workStepGain = target.xp.workStepGain;
    this.xp.workStepMinTime = target.xp.workStepMinTime;
    this.xp.cycleBaseGain = target.xp.cycleBaseGain;
    this.xp.cycleMasterBonusGain = target.xp.cycleMasterBonusGain;
    this.xp.buildingUpgradeBonus = target.xp.buildingUpgradeBonus;
    this.xp.minorIncidentRewardXp = target.xp.minorIncidentRewardXp;
    this.xp.majorCrisisMasterRewardXp = target.xp.majorCrisisMasterRewardXp;

    // Mutate ranks array in place so imported references stay synced
    this.xp.ranks.length = 0;
    target.xp.ranks.forEach((r) => this.xp.ranks.push({ ...r }));

    // Mutate promotionCosts in place
    for (const k of Object.keys(this.xp.promotionCosts)) {
      delete this.xp.promotionCosts[k];
    }
    Object.assign(this.xp.promotionCosts, target.xp.promotionCosts);

    // Mutate timing, economy, ai, crises, morale, overview
    Object.assign(this.timing, target.timing);
    Object.assign(this.economy, target.economy);
    Object.assign(this.ai, target.ai);
    Object.assign(this.crises, target.crises);
    Object.assign(this.morale, target.morale);
    Object.assign(this.collision, target.collision);
    Object.assign(this.overview, target.overview);
    this.defense = this.defense || {};
    Object.assign(this.defense, target.defense || {});

    // Save choice to localStorage if in browser
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem('emberwild_balance_profile', actualKey);
      } catch (e) {}
    }

    // Notify listeners (e.g. building upgrade costs & masterpiece costs)
    for (const listener of profileListeners) {
      try {
        listener(actualKey, target);
      } catch (err) {
        console.error('[SETTLEMENT_BALANCE] Profile listener error:', err);
      }
    }

    // Emit settlement event
    if (G && G.events && typeof G.events.emit === 'function') {
      G.events.emit('settlement:balanceChanged', { profile: actualKey, config: target });
    }

    // Refresh open UI windows if active
    if (G && G.buildingWindow && typeof G.buildingWindow.render === 'function' && G.buildingWindow.isOpen) {
      G.buildingWindow.render();
    }
    if (G && G.crownPanel && typeof G.crownPanel.render === 'function' && G.crownPanel.isOpen) {
      G.crownPanel.render();
    }

    if (typeof console !== 'undefined' && console.log) {
      console.log(
        `%c[Emberwild Balance]%c Profil gewechselt zu: %c${actualKey.toUpperCase()}%c (${target.name})`,
        'color: #f39c12; font-weight: bold;',
        'color: inherit;',
        'color: #2ecc71; font-weight: bold;',
        'color: #95a5a6;'
      );
    }

    return actualKey;
  },

  /**
   * Helper to toggle between 'live' and 'dev'.
   */
  toggleProfile() {
    return this.setProfile(this.activeProfile === 'live' ? 'dev' : 'live');
  },
};

// Initial profile discovery: URL query (?balance=dev|live) > localStorage > default ('live')
let initialProfileKey = 'live';
if (typeof window !== 'undefined' && window.location && window.location.search) {
  try {
    const params = new URLSearchParams(window.location.search);
    const qp = (params.get('balance') || '').toLowerCase();
    if (BALANCE_PROFILES[qp]) initialProfileKey = qp;
  } catch (e) {}
}
if (initialProfileKey === 'live' && typeof localStorage !== 'undefined') {
  try {
    const saved = (localStorage.getItem('emberwild_balance_profile') || '').toLowerCase();
    if (BALANCE_PROFILES[saved]) initialProfileKey = saved;
  } catch (e) {}
}

// Initialize active configuration
SETTLEMENT_BALANCE.setProfile(initialProfileKey);

// Expose runtime helpers on global window & G for console access
if (typeof window !== 'undefined') {
  window.SETTLEMENT_BALANCE = SETTLEMENT_BALANCE;
  window.setBalanceProfile = (p) => SETTLEMENT_BALANCE.setProfile(p);
  window.toggleBalanceProfile = () => SETTLEMENT_BALANCE.toggleProfile();
}
if (G) {
  G.settlementBalance = SETTLEMENT_BALANCE;
}
