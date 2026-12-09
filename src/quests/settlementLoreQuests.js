// ============================================================================
// EMBERENGINE CLEAN-ROOM REWRITE — BASE-CENTRIC DYNAMIC LORE & QUESTS
// ----------------------------------------------------------------------------
// Dynamically generates and weaves player quests originating from their
// personal base, choosing surrounding settlements across distance rings
// and embedding their authentic names and lore directly into the journal.
// ============================================================================

import { PlayerSpawnSystem } from '../game/playerSpawnSystem.js';
import { SETTLEMENT_TIERS } from '../world/settlementGenerator.js';

export const QUEST_ARCHETYPES = [
  {
    id: 'local_patrol',
    ring: 'near',
    titleTpl: 'Sicherung der Straße nach {target}',
    descTpl: 'Die Aschlande zwischen deiner Heimatbasis in {base} und dem Weiler {target} werden von unruhigen Schattenkreaturen bedroht. Patrouilliere den Weg ({dist} Meilen) und sichere die Handelsroute.',
    rewardGold: 120,
    rewardXp: 250
  },
  {
    id: 'trade_convoy',
    ring: 'near',
    titleTpl: 'Hilfsgüter für die Handwerker von {target}',
    descTpl: 'In {base} wurden Vorräte und Baumaterialien gesammelt. Bringe den Konvoi sicher zu den Meistern in {target} ({dist} Meilen entfernt).',
    rewardGold: 180,
    rewardXp: 350
  },
  {
    id: 'dungeon_expedition',
    ring: 'mid',
    titleTpl: 'Die vergessenen Gewölbe von {target}',
    descTpl: 'Späher aus {target} ({dist} Meilen von {base}) berichten von Vaelith-Erschütterungen in den alten Schwellenkatakomben. Erkunde das Gewölbe und berge die Resonanzkristalle.',
    rewardGold: 450,
    rewardXp: 850
  },
  {
    id: 'frontier_outpost',
    ring: 'mid',
    titleTpl: 'Verteidigungspakt mit {target}',
    descTpl: 'Reise von deiner Festung in {base} in die mittlere Provinz {province} nach {target} ({dist} Meilen), um den Kommandanten im Kampf gegen die Bestien zu unterstützen.',
    rewardGold: 520,
    rewardXp: 950
  },
  {
    id: 'metropolis_pilgrimage',
    ring: 'far',
    titleTpl: 'Audienz in der Metropole {target}',
    descTpl: 'Die Kunde deiner Taten in {base} hat die hohen Ratsherren der Großstadt {target} ({dist} Meilen) erreicht. Reise über die Hauptstraßen der Aschlande und beanspruche deine Anerkennung in der großen Taverne.',
    rewardGold: 1200,
    rewardXp: 2400
  }
];

export class SettlementLoreQuestGenerator {
  /**
   * Generates a dynamic, lore-woven quest set for a player character.
   * @param {Object} character - Character save record
   * @param {Array<Object>} provinces - List of provinces from world manifest
   * @returns {Array<Object>} Generated quest list
   */
  static generateQuestsForCharacter(character, provinces) {
    if (!character) return [];

    // Ensure player base is established
    const base = PlayerSpawnSystem.establishPlayerBase(provinces, character);
    const surrounding = PlayerSpawnSystem.getSurroundingTowns(base, provinces);

    const generated = [];

    for (const archetype of QUEST_ARCHETYPES) {
      let pool = surrounding[archetype.ring] || [];
      if (pool.length === 0) {
        pool = surrounding.near.length > 0 ? surrounding.near : surrounding.mid;
      }
      if (pool.length === 0) continue;

      // Select target settlement
      const targetEntry = archetype.ring === 'far'
        ? (pool.find(p => p.tier === SETTLEMENT_TIERS.METROPOLIS) || pool[0])
        : pool[Math.floor(Math.random() * pool.length)];

      if (!targetEntry || !targetEntry.burg) continue;

      const targetName = targetEntry.burg.name;
      const provinceName = targetEntry.province.name;
      const distance = targetEntry.distanceKm;

      const title = archetype.titleTpl
        .replace('{base}', base.burgName)
        .replace('{target}', targetName)
        .replace('{province}', provinceName)
        .replace('{dist}', distance);

      const description = archetype.descTpl
        .replace(/{base}/g, base.burgName)
        .replace(/{target}/g, targetName)
        .replace(/{province}/g, provinceName)
        .replace(/{dist}/g, distance);

      const questData = {
        id: `lore_quest_${archetype.id}_${targetEntry.burg.id}`,
        archetypeId: archetype.id,
        originBase: base.burgName,
        originBaseId: base.burgId,
        targetTown: targetName,
        targetBurgId: targetEntry.burg.id,
        targetProvince: provinceName,
        distanceKm: distance,
        ring: archetype.ring,
        title,
        description,
        reward: {
          gold: archetype.rewardGold,
          xp: archetype.rewardXp
        },
        state: 'available',
        progress: 0,
        createdAt: Date.now()
      };

      if (archetype.id === 'dungeon_expedition') {
        questData.dungeon = {
          seed: `dungeon_${targetEntry.burg.id}`,
          theme: 'crypt',
          size: 'medium',
          withBossArena: true
        };
      }

      generated.push(questData);
    }

    // Attach to character quest state
    if (!character.settlementQuests) {
      character.settlementQuests = {};
    }
    for (const q of generated) {
      if (!character.settlementQuests[q.id]) {
        character.settlementQuests[q.id] = q;
      }
    }

    return generated;
  }
}

