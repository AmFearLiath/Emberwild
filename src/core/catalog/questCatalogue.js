/**
 * Emberwild Universal Quest Catalogue & Dependency Graph Engine.
 * Single source of truth for all game quests: Main Story (Acts I-VI),
 * Greyfields Sidequests, Province Bounties, and Settlement Lore Quests.
 * Provides bi-directional dependency tracing, ancestor/descendant lineage,
 * reward aggregation, and world-state mutation tracking.
 * Aligned with documents/story/emberwild-grundlagen.md.
 */

import { QUESTS as BASE_QUESTS, QUEST_BY_ID as BASE_QUEST_BY_ID } from '../../data/text/quests.js';
import { i18n, t } from '../i18n.js';

/**
 * Canonical Story Acts from emberwild-grundlagen.md:
 * Akt I: Das Vermächtnis (Heimatregion & Herkunftshinweis)
 * Akt II: Die vergessene Vergangenheit (Alte Ruinen & Aufzeichnungen des Vaters)
 * Akt III: Die verborgene Welt (Zugang zur Unterwelt & Siedlungen)
 * Akt IV: Vaelith erwacht (Knoten des magischen Netzwerks reparieren)
 * Akt V: Die Wiederverbindung (Diplomatie & Handelswege beider Welten)
 * Akt VI: Das Vermächtnis vollendet (Neues Zeitalter der Zivilisationen)
 */
export const STORY_ACTS = [
  { id: 1, title: 'Akt I – Das Vermächtnis', civilization: 'oberwelt', summary: 'Der Abschied von der Mutter und die Suche nach den ersten Hinterlassenschaften des Vaters.' },
  { id: 2, title: 'Akt II – Die vergessene Vergangenheit', civilization: 'oberwelt', summary: 'Erforschung uralter Ruinen, Entschlüsselung alter Runen und erste Resonanzerscheinungen.' },
  { id: 3, title: 'Akt III – Die verborgene Welt', civilization: 'unterwelt', summary: 'Erstmaliger Abstieg in die Unterwelt, friedliche Siedlungen und techno-magische Artefakte.' },
  { id: 4, title: 'Akt IV – Vaelith erwacht', civilization: 'vaelith', summary: 'Reparatur beschädigter Knotenpunkte des weltumspannenden magischen Netzwerks Vaelith.' },
  { id: 5, title: 'Akt V – Die Wiederverbindung', civilization: 'both', summary: 'Wiederherstellung von Handelsrouten und diplomatische Annäherung zwischen Ober- und Unterwelt.' },
  { id: 6, title: 'Akt VI – Das Neue Zeitalter', civilization: 'both', summary: 'Vollendung des großen Plans des Vaters und Sicherung der gemeinsamen Zukunft beider Welten.' },
];

/**
 * Emberwild Story Lore Quests (Acts I-VI) weaving the narrative
 * of the Oberwelt, Unterwelt, and Vaelith network.
 */
export const EMBERWILD_LORE_QUESTS = [
  // ── ACT I: Das Vermächtnis ──────────────────────────────────────────────
  {
    id: 'ew_act1_mothers_hint',
    title: 'Der letzte Hinweis der Mutter',
    kind: 'main',
    act: 1,
    chapter: 1,
    giver: 'mirela',
    civilization: 'oberwelt',
    area: 'town',
    requires: [],
    autoStart: true,
    summary: 'Finde das im Hof der Mutter verborgene Erbstück und das alte Siegel.',
    description: 'Bevor deine Mutter einschlief, vertraute sie dir an, dass dein Vater nicht von dieser Welt stammte. Unter den Dielen des alten Hauses liegt ein uraltes Amulett und ein Hinweis auf eine verborgene Ruine in den Grauen Feldern.',
    objectives: [
      { id: 'search_cottage', type: 'interact', target: 'mothers_chest', count: 1, area: 'town', text: 'Untersuche die Truhe der Mutter in Emberwatch' },
      { id: 'examine_amulet', type: 'collect', target: 'lore_mothers_amulet', count: 1, area: 'town', text: 'Nimm das uralte Sonnen- und Tiefenstein-Amulett an dich' },
    ],
    rewards: {
      xp: 400,
      gold: 150,
      item: { id: 'lore_mothers_amulet', name: 'Amulett der zwei Welten', rarity: 'rare', slot: 'amulet' },
      lore: 'Hinweis auf die Herkunft des Vaters aus den Tiefen.',
    },
    worldChanges: ['mothers_cottage_cleared', 'gate_to_greyfields_unlocked'],
  },
  {
    id: 'ew_act1_fathers_shrine',
    title: 'Die schlummernde Resonanzstätte',
    kind: 'main',
    act: 1,
    chapter: 2,
    giver: 'bram',
    civilization: 'vaelith',
    area: 'greyfields',
    requires: ['ew_act1_mothers_hint'],
    autoStart: true,
    summary: 'Reise zum Weinenden Schrein und aktiviere den ersten Vaelith-Resonanzknoten.',
    description: 'Das Amulett deiner Mutter reagiert auf uralte Basaltsteine in den Grauen Feldern. Dort hinterließ dein Vater eine Vorrichtung, die auf die Berührung seines Blutes wartet.',
    objectives: [
      { id: 'reach_shrine', type: 'reach', target: 'weepingShrine', count: 1, area: 'greyfields', text: 'Erreiche den Weinenden Schrein' },
      { id: 'resonate', type: 'interact', target: 'vaelith_shrine_core', count: 1, area: 'greyfields', text: 'Berühre den Schrein mit dem Amulett' },
    ],
    rewards: {
      xp: 1200,
      gold: 300,
      vaelithResonance: 1,
      buff: 'buff_vaelith_resonance',
      lore: 'Erste Resonanzfähigkeit freigeschaltet: Vaelith-Puls wahrnehmbar.',
    },
    worldChanges: ['weeping_shrine_lit', 'leyline_greyfields_awakened'],
  },

  // ── ACT II: Die vergessene Vergangenheit ─────────────────────────────────
  {
    id: 'ew_act2_ancient_runes',
    title: 'Inschriften der ersten Erbauer',
    kind: 'main',
    act: 2,
    chapter: 1,
    giver: 'oda',
    civilization: 'oberwelt',
    area: 'catacombs',
    requires: ['ew_act1_fathers_shrine'],
    autoStart: false,
    summary: 'Finde die 3 verschollenen Fragmente des Tagebuchs deines Vaters in den Katakomben.',
    description: 'Die Katakomben unter der Kapelle waren einst eine Verbindungsstation. Dein Vater hat dort vor Jahrzehnten Aufzeichnungen in der Sprache der Unterwelt hinterlegt.',
    objectives: [
      { id: 'find_journal_1', type: 'collect', target: 'lore_fathers_journal_1', count: 1, area: 'catacombs', level: 1, text: 'Finde Tagebuch-Fragment I' },
      { id: 'find_journal_2', type: 'collect', target: 'lore_fathers_journal_2', count: 1, area: 'catacombs', level: 2, text: 'Finde Tagebuch-Fragment II' },
      { id: 'decode', type: 'talk', target: 'aldric', count: 1, area: 'town', text: 'Bringe die Fragmente zu Archivar Aldric' },
    ],
    rewards: {
      xp: 4500,
      gold: 800,
      materials: { scrap: 100, dust: 50, embers: 25 },
      lore: 'Offenbarung: Der Vater war ein Ingenieursfürst der Unterwelt.',
    },
    worldChanges: ['underworld_alphabet_learned', 'aldric_archive_unlocked'],
  },

  // ── ACT III: Die verborgene Welt ────────────────────────────────────────
  {
    id: 'ew_act3_underworld_gate',
    title: 'Der Abstieg nach Kaelor-Tiefen',
    kind: 'main',
    act: 3,
    chapter: 1,
    giver: 'aldric',
    civilization: 'unterwelt',
    area: 'hollow',
    requires: ['ew_act2_ancient_runes'],
    autoStart: false,
    summary: 'Öffne das Große Tiefentor und betrete die ersten Außenbezirke der Unterwelt.',
    description: 'Hinter dem brennenden Hohlweg liegt der versiegelte Fahrstuhl der Alten. Mit den Schriftstücken deines Vaters und dem Resonanzamulett lässt sich der uralte Hubmechanismus reaktivieren.',
    objectives: [
      { id: 'reach_elevator', type: 'reach', target: 'deep_elevator', count: 1, area: 'hollow', text: 'Finde die Tiefenaufzug-Station' },
      { id: 'activate_lift', type: 'interact', target: 'lift_power_core', count: 1, area: 'hollow', text: 'Repariere den Energiekern des Lifts' },
      { id: 'enter_underworld', type: 'reach', target: 'kaelor_entrance', count: 1, area: 'underworld', text: 'Betrete die Unterwelt-Siedlung Kaelor' },
    ],
    rewards: {
      xp: 9000,
      gold: 1500,
      item: { id: 'wpn_dagger_c', name: 'Kristallklinge von Kaelor', rarity: 'legendary', slot: 'weapon' },
      lore: 'Erstkontakt mit den Bewohnern der Unterwelt.',
    },
    worldChanges: ['underworld_travel_unlocked', 'kaelor_hub_opened'],
  },

  // ── ACT IV: Vaelith erwacht ─────────────────────────────────────────────
  {
    id: 'ew_act4_restore_nexus',
    title: 'Das Herz des Geflechts',
    kind: 'main',
    act: 4,
    chapter: 1,
    giver: 'wren',
    civilization: 'vaelith',
    area: 'underworld',
    requires: ['ew_act3_underworld_gate'],
    autoStart: false,
    summary: 'Stelle die Verbindung zwischen dem Primärknoten der Oberwelt und dem Tiefenkern her.',
    description: 'Das magische Netzwerk Vaelith leidet unter einem Bruch, der seit 300 Jahren die Energie abschnürt. Als Träger beider Blutlinien kannst du die Resonanzbrücke schließen.',
    objectives: [
      { id: 'cleanse_nexus', type: 'killBoss', target: 'rift_overseer', count: 1, area: 'underworld', text: 'Besiege die Korruption am Vaelith-Nexus' },
      { id: 'align_crystals', type: 'interact', target: 'nexus_resonator', count: 4, area: 'underworld', text: 'Richte die 4 Resonanzkristalle aus' },
    ],
    rewards: {
      xp: 22000,
      gold: 3500,
      vaelithResonance: 3,
      lore: 'Das Netzwerk Vaelith pulsiert wieder über beide Welten.',
    },
    worldChanges: ['vaelith_grid_level_2', 'energy_conduits_glowing'],
  },

  // ── ACT V: Die Wiederverbindung ─────────────────────────────────────────
  {
    id: 'ew_act5_trade_council',
    title: 'Der Rat der zwei Ufer',
    kind: 'main',
    act: 5,
    chapter: 1,
    giver: 'bram',
    civilization: 'both',
    area: 'town',
    requires: ['ew_act4_restore_nexus'],
    autoStart: false,
    summary: 'Führe die Händler der Oberwelt und die Kristallschmiede der Unterwelt zusammen.',
    description: 'Emberwatch mangelt es an Tiefenkristallen zur Energieversorgung; den Siedlungen der Unterwelt fehlt Holz und Saatgut der Oberwelt. Baue die erste gesicherte Karawanenroute.',
    objectives: [
      { id: 'diplomacy_town', type: 'talk', target: 'mirela', count: 1, area: 'town', text: 'Überzeuge die Kaufmannsgilde von Emberwatch' },
      { id: 'diplomacy_underworld', type: 'talk', target: 'kaelor_elder', count: 1, area: 'underworld', text: 'Erlange das Einverständnis des Ältestenrats von Kaelor' },
      { id: 'escort_trade', type: 'reach', target: 'midway_waypoint', count: 1, area: 'hollow', text: 'Sichere die Versorgungsroute' },
    ],
    rewards: {
      xp: 35000,
      gold: 6000,
      materials: { scrap: 500, dust: 300, embers: 150, vaelithCrystals: 50 },
      lore: 'Erster offizieller Handelsvertrag zwischen Ober- und Unterwelt.',
    },
    worldChanges: ['interworld_trade_active', 'new_merchant_goods_unlocked'],
  },

  // ── ACT VI: Das Neue Zeitalter ──────────────────────────────────────────
  {
    id: 'ew_act6_convergence',
    title: 'Die Vollendung des Vermächtnisses',
    kind: 'main',
    act: 6,
    chapter: 1,
    giver: 'oda',
    civilization: 'both',
    area: 'ashthrone',
    requires: ['ew_act5_trade_council'],
    autoStart: false,
    summary: 'Aktiviere den Welten-Katalysator und besiege das Echo der Urkatastrophe.',
    description: 'Auf dem Thron der Asche treffen die Energielinien der Ober- und Unterwelt zusammen. Hier vollendet sich der Plan deines Vaters: Das Netz wird dauerhaft stabilisiert.',
    objectives: [
      { id: 'reach_catalyst', type: 'reach', target: 'world_catalyst', count: 1, area: 'ashthrone', text: 'Erreiche den Welten-Katalysator' },
      { id: 'defeat_calamity', type: 'killBoss', target: 'calamity_echo', count: 1, area: 'ashthrone', text: 'Bannt das Echo der Katastrophe' },
      { id: 'unite_realms', type: 'interact', target: 'crown_of_vaelith', count: 1, area: 'ashthrone', text: 'Verschmelze die Resonanzströme' },
    ],
    rewards: {
      xp: 75000,
      gold: 15000,
      item: { id: 'lore_crown_vaelith', name: 'Krone der Wiedervereinigung', rarity: 'unique', slot: 'helm' },
      lore: 'Die Trennung der Welten ist überwunden. Ein neues Zeitalter bricht an.',
    },
    worldChanges: ['world_reunified', 'vaelith_sky_conduits_visible', 'endgame_rifts_opened'],
    ending: true,
  },
];

export class QuestCatalogue {
  constructor() {
    this._registry = new Map();
    this._acts = STORY_ACTS;
    this._forwardGraph = new Map(); // questId -> Set<questId> (Followups: unlocks)
    this._reverseGraph = new Map(); // questId -> Set<questId> (Prerequisites: requires)
    this._deletedIds = new Set();

    this._initializeBaseCatalog();
    this._loadCustomQuestsFromStorage();
  }

  _initializeBaseCatalog() {
    // 1. Register canonical base quests
    for (const q of BASE_QUESTS) {
      const defaultAct = q.kind === 'main' ? (q.order <= 2 ? 1 : q.order <= 4 ? 2 : 3) : 1;
      const defaultLvl = q.order ? Math.max(1, (q.order - 1) * 3 + 1) : 5;
      this.registerQuest({
        ...q,
        act: q.act || defaultAct,
        minLevel: q.minLevel || defaultLvl,
        recommendedLevel: q.recommendedLevel || defaultLvl + 1,
        questline: q.questline || (q.kind === 'main' ? 'Hauptchronik von Emberwild' : 'Graue Felder & Grenzland'),
        civilization: q.civilization || 'oberwelt',
      });
    }

    // 2. Register narrative lore act quests
    for (const q of EMBERWILD_LORE_QUESTS) {
      const actNum = q.act || 1;
      const baseLvl = (actNum - 1) * 8 + (q.chapter || 1) * 2;
      this.registerQuest({
        ...q,
        minLevel: q.minLevel || Math.max(1, baseLvl - 2),
        recommendedLevel: q.recommendedLevel || baseLvl,
        questline: q.questline || `Akt ${actNum}: ${STORY_ACTS.find((a) => a.id === actNum)?.title || 'Vermächtnis'}`,
      });
    }
  }

  _loadCustomQuestsFromStorage() {
    try {
      if (typeof localStorage === 'undefined') return;
      const delRaw = localStorage.getItem('emberwild_deleted_quests_v1');
      if (delRaw) {
        const delArr = JSON.parse(delRaw);
        if (Array.isArray(delArr)) {
          delArr.forEach((id) => {
            this._deletedIds.add(id);
            this._registry.delete(id);
          });
        }
      }

      const raw = localStorage.getItem('emberwild_custom_quests_v1');
      if (raw) {
        const customList = JSON.parse(raw);
        if (Array.isArray(customList)) {
          for (const q of customList) {
            if (q && q.id && !this._deletedIds.has(q.id)) {
              this.registerQuest(q);
            }
          }
        }
      }
      this._rebuildDependencyGraph();
    } catch (e) {
      console.warn('[QuestCatalogue] Failed to load custom quests from storage:', e);
    }
  }

  _persistCustomQuestsToStorage() {
    try {
      if (typeof localStorage === 'undefined') return;
      const allQuests = Array.from(this._registry.values());
      localStorage.setItem('emberwild_custom_quests_v1', JSON.stringify(allQuests));
      localStorage.setItem('emberwild_deleted_quests_v1', JSON.stringify(Array.from(this._deletedIds)));
    } catch (e) {
      console.warn('[QuestCatalogue] Failed to persist custom quests:', e);
    }
  }

  /**
   * Registers or updates a quest definition in the catalogue.
   * Automatically re-computes dependency graphs.
   */
  registerQuest(questDef, persist = false) {
    if (!questDef || !questDef.id) return false;

    this._deletedIds.delete(questDef.id);
    const existing = this._registry.get(questDef.id) || {};

    const normalized = {
      id: String(questDef.id).trim(),
      title: questDef.title || questDef.title_de || questDef.name || existing.title || questDef.id,
      title_de: questDef.title_de || questDef.title || existing.title_de || '',
      title_en: questDef.title_en || existing.title_en || '',
      kind: questDef.kind || existing.kind || 'side',
      questline: questDef.questline || existing.questline || 'Allgemeine Questreihe',
      order: questDef.order !== undefined ? Number(questDef.order) : (existing.order || 99),
      act: questDef.act !== undefined ? Number(questDef.act) : (existing.act || 1),
      chapter: questDef.chapter !== undefined ? Number(questDef.chapter) : (existing.chapter || 1),
      minLevel: questDef.minLevel !== undefined ? Number(questDef.minLevel) : (existing.minLevel || 1),
      recommendedLevel: questDef.recommendedLevel !== undefined ? Number(questDef.recommendedLevel) : (existing.recommendedLevel || 1),
      giver: questDef.giver || existing.giver || 'mirela',
      turnIn: questDef.turnIn !== undefined ? questDef.turnIn : (existing.turnIn || questDef.giver || 'mirela'),
      area: questDef.area || existing.area || 'greyfields',
      civilization: questDef.civilization || existing.civilization || 'oberwelt',
      requires: Array.isArray(questDef.requires) ? [...new Set(questDef.requires.filter(Boolean))] : (existing.requires || []),
      unlockTrigger: questDef.unlockTrigger || existing.unlockTrigger || {
        type: questDef.autoStart ? 'auto' : 'npc_talk',
        requiredItem: '',
        requiredResonance: 0,
        description: questDef.autoStart ? 'Startet automatisch nach Erfüllung der Vorbedingungen' : 'Gespräch mit Questgeber-NPC',
      },
      autoStart: Boolean(questDef.autoStart),
      summary: questDef.summary || questDef.summary_de || existing.summary || '',
      summary_de: questDef.summary_de || questDef.summary || existing.summary_de || '',
      summary_en: questDef.summary_en || existing.summary_en || '',
      description: questDef.description || questDef.description_de || questDef.summary || existing.description || '',
      description_de: questDef.description_de || questDef.description || existing.description_de || '',
      description_en: questDef.description_en || existing.description_en || '',
      objectives: Array.isArray(questDef.objectives) ? questDef.objectives.map((o, idx) => ({
        id: o.id || `obj_${idx + 1}`,
        type: o.type || 'interact',
        target: o.target || '',
        count: Math.max(1, Number(o.count) || 1),
        area: o.area || questDef.area || 'greyfields',
        level: o.level || 1,
        text: o.text || o.text_de || '',
        text_de: o.text_de || o.text || '',
        text_en: o.text_en || '',
      })) : (existing.objectives || []),
      rewards: {
        xp: Number(questDef.rewards?.xp ?? existing.rewards?.xp ?? 250),
        gold: Number(questDef.rewards?.gold ?? existing.rewards?.gold ?? 100),
        item: questDef.rewards?.item !== undefined ? questDef.rewards.item : (existing.rewards?.item || null),
        items: Array.isArray(questDef.rewards?.items) ? questDef.rewards.items : (existing.rewards?.items || []),
        materials: questDef.rewards?.materials || existing.rewards?.materials || {},
        vaelithResonance: Number(questDef.rewards?.vaelithResonance ?? existing.rewards?.vaelithResonance ?? 0),
        buff: questDef.rewards?.buff || existing.rewards?.buff || '',
        lore: questDef.rewards?.lore || existing.rewards?.lore || '',
        unlockedBlueprints: Array.isArray(questDef.rewards?.unlockedBlueprints) ? questDef.rewards.unlockedBlueprints : (existing.rewards?.unlockedBlueprints || []),
        unlockedAreas: Array.isArray(questDef.rewards?.unlockedAreas) ? questDef.rewards.unlockedAreas : (existing.rewards?.unlockedAreas || []),
      },
      worldChanges: Array.isArray(questDef.worldChanges) ? [...questDef.worldChanges] : (existing.worldChanges || []),
      completeText: questDef.completeText || existing.completeText || '',
      ending: Boolean(questDef.ending ?? existing.ending),
      replayAllowed: questDef.replayAllowed !== undefined ? Boolean(questDef.replayAllowed) : (existing.replayAllowed !== undefined ? existing.replayAllowed : true),
      lastModified: questDef.lastModified || existing.lastModified || null,
      boardPos: questDef.boardPos || existing.boardPos || null,
      metadata: {
        ...(existing.metadata || {}),
        ...(questDef.metadata || {}),
        updatedAt: new Date().toISOString(),
      },
    };

    this._registry.set(normalized.id, normalized);
    this._rebuildDependencyGraph();

    if (persist) {
      this._persistCustomQuestsToStorage();
    }
    return true;
  }

  /**
   * Saves a quest and persists to localStorage.
   */
  saveQuest(questDef) {
    return this.registerQuest(questDef, true);
  }

  /**
   * Deletes a quest from the catalogue.
   * If unlinkDependents is true, removes this quest ID from all dependent quests' `requires` arrays.
   */
  deleteQuest(questId, unlinkDependents = true) {
    if (!this._registry.has(questId)) return false;

    if (unlinkDependents) {
      for (const q of this._registry.values()) {
        if (Array.isArray(q.requires) && q.requires.includes(questId)) {
          q.requires = q.requires.filter((r) => r !== questId);
        }
      }
    }

    this._registry.delete(questId);
    this._deletedIds.add(questId);
    this._rebuildDependencyGraph();
    this._persistCustomQuestsToStorage();
    return true;
  }

  /**
   * Links `prerequisiteId` -> `targetQuestId` (so `targetQuestId` requires `prerequisiteId`).
   */
  linkQuests(prerequisiteId, targetQuestId) {
    if (!prerequisiteId || !targetQuestId || prerequisiteId === targetQuestId) return false;
    const target = this.get(targetQuestId);
    if (!target) return false;
    if (!target.requires.includes(prerequisiteId)) {
      target.requires.push(prerequisiteId);
      this._rebuildDependencyGraph();
      this._persistCustomQuestsToStorage();
    }
    return true;
  }

  /**
   * Unlinks `prerequisiteId` from `targetQuestId`.
   */
  unlinkQuests(prerequisiteId, targetQuestId) {
    const target = this.get(targetQuestId);
    if (!target) return false;
    target.requires = target.requires.filter((id) => id !== prerequisiteId);
    this._rebuildDependencyGraph();
    this._persistCustomQuestsToStorage();
    return true;
  }

  /**
   * REAL-TIME CONSEQUENCE & IMPACT ANALYZER
   * Evaluates all consequences of saving or deleting a quest BEFORE execution.
   * @param {Object} draftQuest - The quest object being edited or deleted
   * @param {'save'|'delete'} mode - Operation mode
   */
  analyzeConsequences(draftQuest, mode = 'save') {
    const report = {
      mode,
      questId: draftQuest?.id || '',
      canProceed: true,
      severity: 'ok', // 'ok' | 'warning' | 'critical'
      errors: [],
      warnings: [],
      consequences: [],
      affectedFollowups: [],
      prerequisitesChain: [],
      unlockedWorldStates: [],
    };

    if (!draftQuest || !draftQuest.id) {
      report.canProceed = false;
      report.severity = 'critical';
      report.errors.push('Die Quest benötigt eine eindeutige technische ID (z.B. ew_act2_crypt_key).');
      return report;
    }

    const qId = String(draftQuest.id).trim();
    const existing = this.get(qId);
    const directFollowups = this.getDirectUnlocks(qId);
    const allFollowups = this.getFollowupTree(qId);
    report.affectedFollowups = allFollowups;

    if (mode === 'delete') {
      if (directFollowups.length > 0) {
        report.severity = 'warning';
        report.warnings.push(
          `Achtung: ${directFollowups.length} direkte Folge-Quest(s) (${directFollowups.map((f) => `"${f.title}"`).join(', ')}) haben diese Quest als Vorbedingung!`
        );
        report.consequences.push(
          `Beim Löschen wird "${draftQuest.title || qId}" automatisch aus den Vorbedingungen von ${directFollowups.length} Folge-Quest(s) entfernt, damit keine unlösbaren Sackgassen entstehen.`
        );
      } else {
        report.consequences.push('Keine anderen Quests hängen von dieser Quest ab. Das Löschen unterbricht keine Questreihe.');
      }

      if (allFollowups.length > directFollowups.length) {
        report.consequences.push(
          `Insgesamt befinden sich ${allFollowups.length} Quests im nachfolgenden Freischalt-Baum dieser Questreihe.`
        );
      }

      if (Array.isArray(draftQuest.worldChanges) && draftQuest.worldChanges.length > 0) {
        report.warnings.push(
          `Welt-Auswirkungen entfallen: Diese Quest schaltet ${draftQuest.worldChanges.length} Welt-Ereignis(se) frei (${draftQuest.worldChanges.join(', ')}), die nach dem Löschen nicht mehr durch sie ausgelöst werden.`
        );
      }
      return report;
    }

    // --- MODE: SAVE / UPDATE ---
    const reqs = Array.isArray(draftQuest.requires) ? draftQuest.requires.filter(Boolean) : [];

    // 1. Self-dependency check
    if (reqs.includes(qId)) {
      report.canProceed = false;
      report.severity = 'critical';
      report.errors.push(`Zirkulärer Selbstbezug: Die Quest "${qId}" darf sich nicht selbst als Vorbedingung voraussetzen.`);
    }

    // 2. Missing prerequisite check
    for (const reqId of reqs) {
      if (!this._registry.has(reqId)) {
        report.canProceed = false;
        report.severity = 'critical';
        report.errors.push(`Fehlende Vorbedingung: Die vorausgesetzte Quest "${reqId}" existiert nicht im Katalog.`);
      }
    }

    // 3. Cycle detection if draftQuest's requires are applied
    const simulatedRequires = (id) => {
      if (id === qId) return reqs;
      const q = this._registry.get(id);
      return q ? (q.requires || []) : [];
    };

    const visited = new Set();
    const stack = new Set();
    const findCycle = (curr) => {
      visited.add(curr);
      stack.add(curr);
      for (const parentId of simulatedRequires(curr)) {
        if (!visited.has(parentId)) {
          if (findCycle(parentId)) return true;
        } else if (stack.has(parentId)) {
          return true;
        }
      }
      stack.delete(curr);
      return false;
    };

    if (findCycle(qId)) {
      report.canProceed = false;
      report.severity = 'critical';
      report.errors.push(
        'Zirkuläre Abhängigkeit (Deadlock) erkannt! Eine der gewählten Vorbedingungen hängt direkt oder indirekt selbst von dieser Quest ab. Spieler könnten keine der Quests je freischalten.'
      );
    }

    // 4. Compare changes against existing version
    if (existing) {
      const oldReqs = existing.requires || [];
      const addedReqs = reqs.filter((r) => !oldReqs.includes(r));
      const removedReqs = oldReqs.filter((r) => !reqs.includes(r));

      if (addedReqs.length > 0) {
        const names = addedReqs.map((id) => this.get(id)?.title || id).join(', ');
        report.consequences.push(`Neue Freischalt-Hürde: Spieler müssen nun zusätzlich [${names}] abschließen, bevor diese Quest verfügbar wird.`);
      }
      if (removedReqs.length > 0) {
        const names = removedReqs.map((id) => this.get(id)?.title || id).join(', ');
        report.consequences.push(`Vorbedingung gelockert: [${names}] wird nicht mehr benötigt, um diese Quest zu starten.`);
      }
    } else {
      report.consequences.push(`Neue Quest "${draftQuest.title || qId}" wird in den globalen Katalog aufgenommen und sofort im Spiel & Kompendium registriert.`);
    }

    // 5. Level & Act progression checks
    const draftMinLvl = Number(draftQuest.minLevel) || 1;
    const draftAct = Number(draftQuest.act) || 1;

    for (const reqId of reqs) {
      const reqQuest = this.get(reqId);
      if (reqQuest) {
        if ((reqQuest.minLevel || 1) > draftMinLvl) {
          report.severity = report.severity === 'critical' ? 'critical' : 'warning';
          report.warnings.push(
            `Stufen-Konflikt: Die Vorbedingung "${reqQuest.title}" erfordert Stufe ${reqQuest.minLevel}, aber diese Folge-Quest ist ab Stufe ${draftMinLvl} angesetzt.`
          );
        }
        if ((reqQuest.act || 1) > draftAct) {
          report.severity = report.severity === 'critical' ? 'critical' : 'warning';
          report.warnings.push(
            `Story-Akt-Sprung: Vorbedingung "${reqQuest.title}" liegt in Akt ${reqQuest.act}, während diese Quest in Akt ${draftAct} eingeordnet ist.`
          );
        }
      }
    }

    for (const nextQuest of directFollowups) {
      if ((nextQuest.minLevel || 1) < draftMinLvl) {
        report.severity = report.severity === 'critical' ? 'critical' : 'warning';
        report.warnings.push(
          `Nachfolger-Stufenkonflikt: Die Folge-Quest "${nextQuest.title}" ist für Stufe ${nextQuest.minLevel} ausgelegt, wird aber durch diese Stufe-${draftMinLvl}-Quest blockiert.`
        );
      }
    }

    // 6. Objectives & Rewards checks
    const objs = Array.isArray(draftQuest.objectives) ? draftQuest.objectives : [];
    if (objs.length === 0) {
      report.severity = report.severity === 'critical' ? 'critical' : 'warning';
      report.warnings.push('Keine Aufgaben (Objectives) definiert: Die Quest hätte aktuell keine konkreten Schritte zum Abschließen.');
    } else {
      const emptyTarget = objs.find((o) => !o.target || !String(o.target).trim());
      if (emptyTarget) {
        report.severity = report.severity === 'critical' ? 'critical' : 'warning';
        report.warnings.push(`Ein Aufgabenschritt ("${emptyTarget.text || emptyTarget.id}") hat noch keine Ziel-ID (Target) zugewiesen.`);
      }
    }

    const xp = Number(draftQuest.rewards?.xp ?? 0);
    const gold = Number(draftQuest.rewards?.gold ?? 0);
    if (xp === 0 && gold === 0 && !draftQuest.rewards?.item) {
      report.warnings.push('Hinweis: Diese Quest gewährt momentan weder Erfahrungspunkte (XP) noch Gold oder Gegenstände.');
    }

    if (directFollowups.length > 0) {
      report.consequences.push(
        `Abhängige Kette: Änderungen an dieser Quest wirken sich auf ${directFollowups.length} direkte Folge-Quest(s) (${directFollowups.map((q) => q.title).join(', ')}) und insgesamt ${allFollowups.length} nachgelagerte Quests aus.`
      );
    }

    if (Array.isArray(draftQuest.worldChanges) && draftQuest.worldChanges.length > 0) {
      report.consequences.push(`Schaltet bei Abschluss folgende Welt-Zustände frei: ${draftQuest.worldChanges.join(', ')}.`);
    }

    return report;
  }

  _rebuildDependencyGraph() {
    this._forwardGraph.clear();
    this._reverseGraph.clear();

    for (const [id, q] of this._registry.entries()) {
      if (!this._forwardGraph.has(id)) this._forwardGraph.set(id, new Set());
      if (!this._reverseGraph.has(id)) this._reverseGraph.set(id, new Set());

      for (const reqId of q.requires) {
        if (!this._forwardGraph.has(reqId)) this._forwardGraph.set(reqId, new Set());
        this._forwardGraph.get(reqId).add(id);

        this._reverseGraph.get(id).add(reqId);
      }
    }
  }

  /**
   * Retrieves a quest definition by ID.
   */
  get(id) {
    return this._registry.get(id) || null;
  }

  /**
   * Returns all registered quests, optionally filtered.
   */
  getAll(filterFn = null) {
    const all = Array.from(this._registry.values());
    return filterFn ? all.filter(filterFn) : all;
  }

  /**
   * Returns quests belonging to a specific story act (1-6).
   */
  getByAct(actNumber) {
    return this.getAll((q) => q.act === actNumber);
  }

  /**
   * Returns quests by civilization ('oberwelt' | 'unterwelt' | 'vaelith' | 'both').
   */
  getByCivilization(civ) {
    return this.getAll((q) => q.civilization === civ || q.civilization === 'both');
  }

  /**
   * Returns quests by giver NPC id.
   */
  getByGiver(npcId) {
    return this.getAll((q) => q.giver === npcId);
  }

  /**
   * Returns quests by zone/area.
   */
  getByArea(areaId) {
    return this.getAll((q) => q.area === areaId);
  }

  /**
   * TRACE BACKWARDS (Ancestors):
   * Returns the complete chain of prerequisite quests needed to reach this quest.
   * e.g. Quest C -> [Quest A, Quest B]
   */
  getPrerequisitesChain(questId) {
    const chain = [];
    const visited = new Set();

    const traverse = (currId) => {
      const q = this.get(currId);
      if (!q) return;

      for (const reqId of q.requires) {
        if (!visited.has(reqId)) {
          visited.add(reqId);
          traverse(reqId);
          const reqDef = this.get(reqId);
          if (reqDef) chain.push(reqDef);
        }
      }
    };

    traverse(questId);
    return chain;
  }

  /**
   * TRACE FORWARDS (Descendants):
   * Returns all quests that are unlocked or enabled after completing this quest.
   * e.g. Quest A -> [Quest B, Quest C, Quest D]
   */
  getFollowupTree(questId) {
    const tree = [];
    const visited = new Set();

    const traverse = (currId) => {
      const followups = this._forwardGraph.get(currId);
      if (!followups) return;

      for (const nextId of followups) {
        if (!visited.has(nextId)) {
          visited.add(nextId);
          const nextDef = this.get(nextId);
          if (nextDef) {
            tree.push(nextDef);
            traverse(nextId);
          }
        }
      }
    };

    traverse(questId);
    return tree;
  }

  /**
   * Returns the immediate unlocks for this quest.
   */
  getDirectUnlocks(questId) {
    const followups = this._forwardGraph.get(questId);
    if (!followups) return [];
    return Array.from(followups).map((id) => this.get(id)).filter(Boolean);
  }

  /**
   * Returns the immediate requirements for this quest.
   */
  getDirectRequirements(questId) {
    const q = this.get(questId);
    if (!q) return [];
    return q.requires.map((id) => this.get(id)).filter(Boolean);
  }

  /**
   * Search quests by title, summary, giver, or ID.
   */
  search(query) {
    if (!query) return this.getAll();
    const q = query.toLowerCase();
    return this.getAll((item) => {
      return (
        item.id.toLowerCase().includes(q) ||
        item.title.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        (item.giver && item.giver.toLowerCase().includes(q)) ||
        (item.area && item.area.toLowerCase().includes(q))
      );
    });
  }

  /**
   * Validates integrity across the entire quest graph:
   * checks for missing prerequisite references and circular dependencies.
   */
  validateIntegrity() {
    const issues = [];
    const allIds = new Set(this._registry.keys());

    for (const [id, q] of this._registry.entries()) {
      for (const reqId of q.requires) {
        if (!allIds.has(reqId)) {
          issues.push({ type: 'missing_prerequisite', questId: id, missingReqId: reqId });
        }
      }
    }

    // Cycle detection
    const visited = new Set();
    const recStack = new Set();

    const isCyclic = (currId) => {
      visited.add(currId);
      recStack.add(currId);

      const nexts = this._forwardGraph.get(currId) || [];
      for (const n of nexts) {
        if (!visited.has(n) && isCyclic(n)) return true;
        if (recStack.has(n)) return true;
      }

      recStack.delete(currId);
      return false;
    };

    for (const id of allIds) {
      if (!visited.has(id)) {
        if (isCyclic(id)) {
          issues.push({ type: 'circular_dependency', detectedAt: id });
        }
      }
    }

    return {
      valid: issues.length === 0,
      totalQuests: this._registry.size,
      issues,
    };
  }

  getActs() {
    return this._acts;
  }

  // ---------------------------------------------------------------------------
  // MULTILINGUAL (i18n) LOCALIZATION HELPERS
  // ---------------------------------------------------------------------------

  /**
   * Returns localized quest title based on current or requested locale.
   */
  getTitle(questOrId, locale = null) {
    const q = typeof questOrId === 'string' ? this.get(questOrId) : questOrId;
    if (!q) return '';
    const loc = locale || i18n?.getLocale?.() || 'de';
    const translated = t(`quests.${q.id}.title`);
    if (translated && translated !== `quests.${q.id}.title`) return translated;
    return loc === 'en' ? (q.title_en || q.title) : (q.title_de || q.title);
  }

  /**
   * Returns localized quest summary based on current or requested locale.
   */
  getSummary(questOrId, locale = null) {
    const q = typeof questOrId === 'string' ? this.get(questOrId) : questOrId;
    if (!q) return '';
    const loc = locale || i18n?.getLocale?.() || 'de';
    const translated = t(`quests.${q.id}.summary`);
    if (translated && translated !== `quests.${q.id}.summary`) return translated;
    return loc === 'en' ? (q.summary_en || q.summary) : (q.summary_de || q.summary);
  }

  /**
   * Returns localized quest description.
   */
  getDescription(questOrId, locale = null) {
    const q = typeof questOrId === 'string' ? this.get(questOrId) : questOrId;
    if (!q) return '';
    const loc = locale || i18n?.getLocale?.() || 'de';
    const translated = t(`quests.${q.id}.description`);
    if (translated && translated !== `quests.${q.id}.description`) return translated;
    return loc === 'en' ? (q.description_en || q.desc_en || q.desc) : (q.description_de || q.desc_de || q.desc);
  }

  /**
   * Returns localized objectives array for a quest.
   */
  getObjectives(questOrId, locale = null) {
    const q = typeof questOrId === 'string' ? this.get(questOrId) : questOrId;
    if (!q || !q.objectives) return [];
    const loc = locale || i18n?.getLocale?.() || 'de';
    return q.objectives.map((obj) => {
      const trans = t(`quests.${q.id}.objectives.${obj.id}`);
      const text = (trans && trans !== `quests.${q.id}.objectives.${obj.id}`) ? trans : (loc === 'en' ? (obj.text_en || obj.text) : (obj.text_de || obj.text));
      return {
        ...obj,
        text,
      };
    });
  }

  /**
   * Returns localized Act title.
   */
  getActTitle(actId, locale = null) {
    const act = this._acts.find((a) => a.id === actId);
    if (!act) return '';
    const loc = locale || i18n?.getLocale?.() || 'de';
    const translated = t(`quests.acts.${actId}.title`);
    if (translated && translated !== `quests.acts.${actId}.title`) return translated;
    return act.title;
  }

  /**
   * Returns localized Act summary.
   */
  getActSummary(actId, locale = null) {
    const act = this._acts.find((a) => a.id === actId);
    if (!act) return '';
    const loc = locale || i18n?.getLocale?.() || 'de';
    const translated = t(`quests.acts.${actId}.summary`);
    if (translated && translated !== `quests.acts.${actId}.summary`) return translated;
    return act.summary;
  }

  /**
   * Returns localized civilization name.
   */
  getCivilizationName(civKey, locale = null) {
    const translated = t(`catalog.civilizations.${civKey}.name`);
    if (translated && translated !== `catalog.civilizations.${civKey}.name`) return translated;
    const defaults = {
      oberwelt: 'Oberwelt (Sonnenglanz)',
      unterwelt: 'Unterwelt (Tiefenglut)',
      vaelith: 'Vaelith-Geflecht',
      both: 'Vereinte Reiche',
      neutral: 'Neutral',
    };
    return defaults[civKey] || civKey;
  }
}

export const questCatalogue = new QuestCatalogue();
