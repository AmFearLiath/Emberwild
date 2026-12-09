/**
 * ============================================================================
 * EMBERWILD CENTRAL NPC CATALOGUE & SOUL REGISTRY
 * ============================================================================
 * Vollständiger Kern-Katalog aller NPCs mit Stammdaten, Tagesabläufen,
 * Berufen, Spawn/Arbeitsplatz/Alternativ-Plätzen, Quests-Verknüpfungen
 * und dynamischer Platzhalter-Auflösung in Questtexten ({npc:bram:name}).
 * ============================================================================
 */

import { NPCS as BASE_NPCS, DIALOGUE } from '../../data/text/dialogue.js';
import { questCatalogue } from './questCatalogue.js';

const STORAGE_KEY = 'emberwild_custom_npcs_v1';

// Standard-NPC-Stammdaten & Positionen (falls noch nicht in localStorage angepasst)
export const DEFAULT_NPCS = [
  {
    id: 'bram',
    name: 'Hauptmann Bram Holt',
    title: 'Wachkommandant der Grauen Felder',
    gender: 'male',
    age: 48,
    civilization: 'crown',
    lore: 'Veteran der ersten Asche-Welle. Hat zwanzig Jahre das Tor der Büßer-Kapelle verteidigt und vertraut nur jenen, die sich im Kampf gegen die Ghule beweisen.',
    voice: 'gruff',
    jobId: 'guard_captain',
    jobTitle: 'Wachkommandant',
    workMode: 'patrol',
    spawnPoint: { x: 0, z: 12, rot: 180, label: 'Kapellentor Wachturm' },
    despawnPoint: { x: -4, z: 16, rot: 90, label: 'Kaserne / Wachstube' },
    workSpot: { x: 0, z: 10, rot: 180, label: 'Haupttor Wachposten' },
    altSpots: [
      { id: 'bram_alt_bench', type: 'bench', name: 'Wachbank zum Ausruhen', x: 3, z: 8, rot: 270 },
      { id: 'bram_alt_fire', type: 'campfire', name: 'Lagerfeuer am Vorplatz', x: -3, z: 9, rot: 45 },
    ],
    barks: [
      'Haltet die Klingen scharf, der Asche-Nebel wird dichter.',
      'Niemand passiert dieses Tor ohne meine Erlaubnis.',
      'Die Grauen Felder verzeihen keine Unachtsamkeit.'
    ]
  },
  {
    id: 'aldric',
    name: 'Aldric Venn',
    title: 'Meisterschmied & Waffenmeister',
    gender: 'male',
    age: 52,
    civilization: 'crown',
    lore: 'Versteht die Kunst, Vaelith-Erz mit normalem Eisen zu härten. Seine Esse erlosch nie, selbst als die Kapelle belagert wurde.',
    voice: 'low',
    jobId: 'blacksmith',
    jobTitle: 'Meisterschmied',
    workMode: 'work',
    spawnPoint: { x: -14, z: 4, rot: 90, label: 'Schmiede Innenbereich' },
    despawnPoint: { x: -16, z: 8, rot: 0, label: 'Schmiedewohnung' },
    workSpot: { x: -12, z: 5, rot: 90, label: 'Haupt-Esse' },
    altSpots: [
      { id: 'aldric_alt_anvil', type: 'anvil', name: 'Großer Amboss', x: -11, z: 4, rot: 0 },
      { id: 'aldric_alt_grind', type: 'grindstone', name: 'Schleifstein', x: -13, z: 7, rot: 180 },
      { id: 'aldric_alt_quench', type: 'water_tub', name: 'Löschtrog', x: -10, z: 6, rot: 90 }
    ],
    barks: [
      'Guter Stahl braucht Geduld und ordentliche Hitze.',
      'Bringt mir Vaelith-Fragmente, und ich schmiede euch Legenden.',
      'Der Rost schläft nie, also schlafe auch ich nicht.'
    ]
  },
  {
    id: 'oda',
    name: 'Schwester Oda',
    title: 'Heilerin des Glut-Ordens',
    gender: 'female',
    age: 39,
    civilization: 'crown',
    lore: 'Hütet das geweihte Quellwasser und die Heilkräuter der Kapelle. Kennt alte Flüche und wie man die Asche-Seuche lindert.',
    voice: 'soft',
    jobId: 'healer',
    jobTitle: 'Ordens-Heilerin',
    workMode: 'work',
    spawnPoint: { x: 8, z: -6, rot: 0, label: 'Kapellen-Altarraum' },
    despawnPoint: { x: 12, z: -8, rot: 270, label: 'Klosterzelle' },
    workSpot: { x: 6, z: -4, rot: 45, label: 'Kräutertisch & Altar' },
    altSpots: [
      { id: 'oda_alt_candles', type: 'candles', name: 'Weihekerzen-Schrein', x: 7, z: -2, rot: 180 },
      { id: 'oda_alt_herb_patch', type: 'bush', name: 'Heilkräuter-Garten', x: 11, z: -3, rot: 90 },
      { id: 'oda_alt_spring', type: 'fountain', name: 'Geweihte Zisterne', x: 5, z: -7, rot: 0 }
    ],
    barks: [
      'Möge das Licht eure Schritte im Nebel leiten.',
      'Zeigt mir eure Wunden, das Sanktuarium spendet Trost.',
      'Atmet die Asche nicht zu tief ein.'
    ]
  },
  {
    id: 'mirela',
    name: 'Mirela Sorn',
    title: 'Fernhändlerin & Reliquienjägerin',
    gender: 'female',
    age: 34,
    civilization: 'both',
    lore: 'Reist zwischen den Zinnen von Emberwatch und den tiefen Basaltstraßen von Kaelor. Zahlt gutes Gold für Artefakte und verbotene Schriften.',
    voice: 'sly',
    jobId: 'merchant',
    jobTitle: 'Handelsherrin',
    workMode: 'work',
    spawnPoint: { x: -6, z: -8, rot: 135, label: 'Warenwagen & Zelt' },
    despawnPoint: { x: -10, z: -12, rot: 0, label: 'Planwagen-Lager' },
    workSpot: { x: -5, z: -6, rot: 180, label: 'Verkaufstresen' },
    altSpots: [
      { id: 'mirela_alt_chest', type: 'chest', name: 'Warentruhe prüfen', x: -7, z: -5, rot: 90 },
      { id: 'mirela_alt_fire', type: 'campfire', name: 'Pfeife am Lagerfeuer', x: -4, z: -9, rot: 270 }
    ],
    barks: [
      'Alles hat seinen Preis in Emberwild. Wirklich alles.',
      'Hübsche Fundstücke aus der Unterwelt? Lasst mich sehen!',
      'Gute Münzen klingen überall gleich schön.'
    ]
  },
  {
    id: 'voran',
    name: 'Meister Voran',
    title: 'Groß-Steinmetz & Festungsarchitekt',
    gender: 'male',
    age: 55,
    civilization: 'crown',
    lore: 'Einst der Chefarchitekt der Feste Emberwatch. Kennt jedes Gewölbe und jeden Stützpfeiler der alten Katakomben.',
    voice: 'low',
    jobId: 'stonemason',
    jobTitle: 'Meister-Steinmetz',
    workMode: 'work',
    spawnPoint: { x: -8, z: 14, rot: 0, label: 'Steinmetz-Werkstatt' },
    despawnPoint: { x: -12, z: 18, rot: 90, label: 'Schlafgemach' },
    workSpot: { x: -7, z: 12, rot: 0, label: 'Reißbrett & Werkbank' },
    altSpots: [
      { id: 'voran_alt_stone_block', type: 'stone_block', name: 'Quaderstein behauen', x: -9, z: 11, rot: 90 },
      { id: 'voran_alt_wall', type: 'inspection', name: 'Mauerwerk-Inspektion', x: -2, z: 15, rot: 180 }
    ],
    barks: [
      'Ein Fundament aus Granit hält tausend Jahre, Stroh nicht eine Nacht.',
      'Die Risse im Turm machen mir Sorgen.',
      'Gebt mir Quader und Mörtel, und wir trotzen jedem Belagerungsheer.'
    ]
  },
  {
    id: 'senna',
    name: 'Senna Grünschimmer',
    title: 'Hain-Hüterin & Kräuter-Sammlerin',
    gender: 'female',
    age: 27,
    civilization: 'vaelith',
    lore: 'Spürt die Resonanz der uralten Vaelith-Haine. Findet selbst im verbrannten Boden seltene Pilze und magische Samen.',
    voice: 'soft',
    jobId: 'gatherer',
    jobTitle: 'Sammlerin & Kräuterkundige',
    workMode: 'wander',
    spawnPoint: { x: 14, z: 8, rot: 270, label: 'Hain-Zuflucht' },
    despawnPoint: { x: 18, z: 12, rot: 180, label: 'Waldhütte' },
    workSpot: { x: 12, z: 6, rot: 270, label: 'Trockengestell' },
    altSpots: [
      { id: 'senna_alt_bush', type: 'bush', name: 'Beeren- & Pilzbusch', x: 16, z: 5, rot: 0 },
      { id: 'senna_alt_tree', type: 'tree', name: 'Flüster-Eiche prüfen', x: 15, z: 10, rot: 90 }
    ],
    barks: [
      'Hört ihr den Wind durch die Asche-Zweige wispern?',
      'Selbst im dunkelsten Moor wächst Hoffnung.',
      'Nicht jede Wurzel ist giftig, man muss nur wissen, wie man sie kocht.'
    ]
  },
  {
    id: 'boran',
    name: 'Boran Felsbrecher',
    title: 'Tiefen-Bergmann & Erzschürfer',
    gender: 'male',
    age: 44,
    civilization: 'unterwelt',
    lore: 'Kennt die Gänge des Schlunds von Kaelor wie seine Westentasche. Erschließt neue Erzadern für die Kolonie.',
    voice: 'gruff',
    jobId: 'miner',
    jobTitle: 'Bergmann',
    workMode: 'work',
    spawnPoint: { x: -16, z: -6, rot: 90, label: 'Minenschacht Eingang' },
    despawnPoint: { x: -20, z: -10, rot: 0, label: 'Knappen-Zelt' },
    workSpot: { x: -15, z: -4, rot: 90, label: 'Erz-Sortiertisch' },
    altSpots: [
      { id: 'boran_alt_vein', type: 'ore_vein', name: 'Erzader kloppen', x: -18, z: -3, rot: 270 },
      { id: 'boran_alt_cart', type: 'minecart', name: 'Loren beladen', x: -14, z: -6, rot: 180 }
    ],
    barks: [
      'Tiefer graben, dort unten liegt das wahre Gold.',
      'Vorsicht vor Grubengasen, Junge.',
      'Mit meiner Spitzhacke breche ich selbst Basalt entzwei.'
    ]
  },
  {
    id: 'elena',
    name: 'Elena von Emberwatch',
    title: 'Glockenhüterin & Chronistin',
    gender: 'female',
    age: 31,
    civilization: 'crown',
    lore: 'Hütet die Glocke der Kapelle und dokumentiert die Helden der Grauen Felder in den Chroniken der Krone.',
    voice: 'soft',
    jobId: 'chronicler',
    jobTitle: 'Chronistin',
    workMode: 'idle',
    spawnPoint: { x: 4, z: -10, rot: 0, label: 'Glockenturm-Aufgang' },
    despawnPoint: { x: 6, z: -14, rot: 90, label: 'Archiv-Kammer' },
    workSpot: { x: 3, z: -9, rot: 0, label: 'Pult der Chronik' },
    altSpots: [
      { id: 'elena_alt_bell', type: 'bell', name: 'Glockenseil prüfen', x: 2, z: -11, rot: 90 },
      { id: 'elena_alt_shelf', type: 'bookshelf', name: 'Alte Schriftrollen ordnen', x: 5, z: -8, rot: 180 }
    ],
    barks: [
      'Jede Tat wird in den Pergamenten der Krone festgehalten.',
      'Solange die Glocke läutet, schwindet die Finsternis.',
      'Sucht ihr nach alten Legenden?'
    ]
  }
];

export class NpcCatalogue {
  constructor() {
    this._npcs = new Map();
    this._load();
  }

  _load() {
    let list = DEFAULT_NPCS;
    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length > 0) {
            list = parsed;
          }
        }
      }
    } catch (e) {
      console.warn('[NpcCatalogue] Fallback to default NPCs due to parse error:', e);
    }

    this._npcs.clear();
    for (const npc of list) {
      this._npcs.set(npc.id, { ...npc });
    }
  }

  _save() {
    try {
      if (typeof localStorage !== 'undefined') {
        const arr = Array.from(this._npcs.values());
        localStorage.setItem(STORAGE_KEY, JSON.stringify(arr));
      }
    } catch (e) {
      console.warn('[NpcCatalogue] Could not save to localStorage:', e);
    }
  }

  getAll() {
    return Array.from(this._npcs.values());
  }

  get(id) {
    if (!id) return null;
    return this._npcs.get(id) || null;
  }

  saveNpc(npcData) {
    if (!npcData || !npcData.id) return { success: false, error: 'Keine gültige NPC-ID angegeben.' };
    const cleanId = String(npcData.id).trim().replace(/[^a-zA-Z0-9_-]/g, '');
    const toSave = {
      ...npcData,
      id: cleanId,
      name: npcData.name || cleanId,
      title: npcData.title || '',
      gender: npcData.gender || 'male',
      age: parseInt(npcData.age, 10) || 30,
      civilization: npcData.civilization || 'crown',
      lore: npcData.lore || '',
      voice: npcData.voice || 'gruff',
      jobId: npcData.jobId || 'villager',
      jobTitle: npcData.jobTitle || 'Dorfbewohner',
      workMode: npcData.workMode || 'work',
      spawnPoint: npcData.spawnPoint || { x: 0, z: 0, rot: 0, label: 'Spawn' },
      despawnPoint: npcData.despawnPoint || { x: 0, z: 0, rot: 0, label: 'Despawn' },
      workSpot: npcData.workSpot || { x: 0, z: 0, rot: 0, label: 'Arbeitsplatz' },
      altSpots: Array.isArray(npcData.altSpots) ? npcData.altSpots : [],
      barks: Array.isArray(npcData.barks) ? npcData.barks : [],
      lastModified: Date.now()
    };

    this._npcs.set(cleanId, toSave);
    this._save();
    return { success: true, npc: toSave };
  }

  deleteNpc(id) {
    if (!this._npcs.has(id)) return false;
    this._npcs.delete(id);
    this._save();
    return true;
  }

  /**
   * Findet alle Quests, an denen dieser NPC beteiligt ist (Questgeber, TurnIn, Ziel-NPC oder in Texten erwähnt).
   */
  getQuestsForNpc(npcId) {
    if (!npcId) return [];
    const allQuests = questCatalogue.getAll();
    const results = [];

    for (const q of allQuests) {
      const isGiver = q.giver === npcId;
      const isTurnIn = (q.turnIn || q.giver) === npcId;
      let isObjectiveTarget = false;
      if (Array.isArray(q.objectives)) {
        isObjectiveTarget = q.objectives.some((o) => o.targetNpc === npcId || o.target === npcId);
      }
      let isMentioned = false;
      const textsJson = JSON.stringify(q.texts || {}) + (q.desc || '') + (q.title || '');
      if (textsJson.includes(`npc:${npcId}:`) || textsJson.includes(npcId)) {
        isMentioned = true;
      }

      if (isGiver || isTurnIn || isObjectiveTarget || isMentioned) {
        results.push({
          quest: q,
          isGiver,
          isTurnIn,
          isObjectiveTarget,
          isMentioned,
          roles: [
            isGiver ? 'Questgeber (Start)' : null,
            isTurnIn ? 'Abgabe-NPC (Ziel)' : null,
            isObjectiveTarget ? 'Aufgaben-Ziel' : null,
            isMentioned ? 'In Questtexten erwähnt' : null
          ].filter(Boolean)
        });
      }
    }

    return results;
  }

  /**
   * Ersetzt dynamische Platzhalter wie {npc:bram:name}, {npc:bram:title}, {npc:bram:job}
   * automatisch durch die echten NPC-Werte.
   */
  formatTextWithNpcData(text) {
    if (!text || typeof text !== 'string') return text;
    return text.replace(/\{npc:([a-zA-Z0-9_-]+):([a-zA-Z0-9_-]+)\}/g, (match, npcId, field) => {
      const npc = this.get(npcId);
      if (!npc) return match;
      if (field === 'name') return npc.name || match;
      if (field === 'title') return npc.title || match;
      if (field === 'job' || field === 'jobTitle') return npc.jobTitle || match;
      if (field === 'area') return npc.workSpot?.label || match;
      return match;
    });
  }
}

export const npcCatalogue = new NpcCatalogue();

