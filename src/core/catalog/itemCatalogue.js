/**
 * Emberwild Universal Item, Resource, Material & Buff Catalogue.
 * Single source of truth for all game assets: Weapons, Armor, Jewelry,
 * Consumables, Crafting Materials, Currencies, Buffs, and Lore Relics.
 * Structured with civilization origin (Oberwelt, Unterwelt, Vaelith),
 * tiers (1-5), rarities, and procedural item generation capabilities.
 * Aligned with documents/story/emberwild-grundlagen.md.
 */

import { BASES, TYPES, SLOTS, BASE_BY_ID } from '../../data/items/bases.js';
import { LEGENDARIES, LEGENDARY_BY_ID } from '../../data/items/legendaries.js';
import { UNIQUES, UNIQUE_BY_ID } from '../../data/items/uniques.js';
import { generate, RARITIES, RARITY } from '../../items/itemGen.js';
import { i18n, t } from '../i18n.js';
import COMPILED_ITEMS_V2 from '../../data/items/compiled_catalog_v2.json' with { type: 'json' };

/**
 * Materials & Raw Resources of Emberwild.
 */
export const MATERIALS_CATALOG = [
  // ── Oberwelt (Natural & Biological Resources) ──
  {
    id: 'mat_scrap',
    name: 'Eisenschrott & Beschläge',
    category: 'material',
    type: 'metal',
    civilization: 'oberwelt',
    tier: 1,
    rarity: 'common',
    stackLimit: 9999,
    baseValue: 2,
    lore: 'Wiederverwertete Eisenreste aus den befestigten Toren und Karren von Emberwatch.',
    icon: '⚙️',
  },
  {
    id: 'mat_timber',
    name: 'Oberwelt-Eichenholz',
    category: 'material',
    type: 'wood',
    civilization: 'oberwelt',
    tier: 1,
    rarity: 'common',
    stackLimit: 9999,
    baseValue: 3,
    lore: 'Schweres Holz aus den Wäldern der Heimatregion. Ein unersetzlicher Baustoff, den die Unterwelt dringend benötigt.',
    icon: '🪵',
  },
  {
    id: 'mat_granite',
    name: 'Bruchstein & Granit',
    category: 'material',
    type: 'stone',
    civilization: 'oberwelt',
    tier: 1,
    rarity: 'common',
    stackLimit: 9999,
    baseValue: 4,
    lore: 'Wetterbeständiger Stein der Steinbrüche der Oberwelt für Festungsmauern und Zisternen.',
    icon: '🪨',
  },
  {
    id: 'mat_copper',
    name: 'Kupferbarren',
    category: 'material',
    type: 'metal',
    civilization: 'oberwelt',
    tier: 2,
    rarity: 'magic',
    stackLimit: 9999,
    baseValue: 12,
    lore: 'Leitfähiges Metall aus den Hügelminen der Oberwelt, ideal für primitive Resonanzdrähte.',
    icon: '🟤',
  },
  {
    id: 'mat_silver',
    name: 'Geläutertes Silber',
    category: 'material',
    type: 'metal',
    civilization: 'oberwelt',
    tier: 3,
    rarity: 'rare',
    stackLimit: 9999,
    baseValue: 35,
    lore: 'Geweihtes Silber zur Abwehr von Ascheghulen und zur Bindung von Segenssprüchen.',
    icon: '⚪',
  },
  {
    id: 'mat_herbs',
    name: 'Mondblüten-Kräuter',
    category: 'material',
    type: 'herb',
    civilization: 'oberwelt',
    tier: 1,
    rarity: 'common',
    stackLimit: 999,
    baseValue: 5,
    lore: 'Heilende Pflanzen, die an den sonnenbeschienenen Hängen außerhalb von Emberwatch gedeihen.',
    icon: '🌿',
  },

  // ── Unterwelt (Techno-Magic & Mineral Resources) ──
  {
    id: 'mat_dust',
    name: 'Ender-Staub',
    category: 'material',
    type: 'catalyst',
    civilization: 'unterwelt',
    tier: 2,
    rarity: 'magic',
    stackLimit: 9999,
    baseValue: 8,
    lore: 'Fein gemahlener Residuum-Staub aus den Tiefenbrüchen. Brennt mit purpurner Flamme.',
    icon: '✨',
  },
  {
    id: 'mat_embers',
    name: 'Glut-Kristalle (Embers)',
    category: 'material',
    type: 'crystal',
    civilization: 'unterwelt',
    tier: 3,
    rarity: 'rare',
    stackLimit: 9999,
    baseValue: 25,
    lore: 'Thermale Kristalle aus den Magmahöhlen der Unterwelt. Treiben Maschinen und Schmiedeöfen an.',
    icon: '🔥',
  },
  {
    id: 'mat_mithril',
    name: 'Mithril-Erz der Tiefe',
    category: 'material',
    type: 'metal',
    civilization: 'unterwelt',
    tier: 4,
    rarity: 'legendary',
    stackLimit: 9999,
    baseValue: 90,
    lore: 'Federleichtes, unzerstörbares Metall, verarbeitet in den techno-magischen Manufakturen von Kaelor.',
    icon: '💠',
  },
  {
    id: 'mat_dark_iron',
    name: 'Dunkelstahl-Barren',
    category: 'material',
    type: 'metal',
    civilization: 'unterwelt',
    tier: 3,
    rarity: 'rare',
    stackLimit: 9999,
    baseValue: 40,
    lore: 'Mit flüssigem Basalt legierter Stahl der Unterwelt-Schmiede.',
    icon: '⬛',
  },
  {
    id: 'mat_vaelith_crystal',
    name: 'Vaelith-Resonanzkristall',
    category: 'material',
    type: 'crystal',
    civilization: 'vaelith',
    tier: 5,
    rarity: 'unique',
    stackLimit: 999,
    baseValue: 350,
    lore: 'Harmonisch schwingende Kristalle des uralten magischen Geflechts. Reagieren direkt auf die Präsenz des Spielers.',
    icon: '💎',
  },
];

/**
 * Consumables & Scrolls of Emberwild.
 */
export const CONSUMABLES_CATALOG = [
  {
    id: 'potion_health_minor',
    name: 'Kleiner Lebensbalsam',
    category: 'consumable',
    type: 'potion',
    civilization: 'oberwelt',
    tier: 1,
    rarity: 'common',
    stackLimit: 50,
    baseValue: 15,
    restoreHp: 60,
    lore: 'Einfacher Sud aus Wiesenkräutern und Quellwasser aus Emberwatch.',
    icon: '🧪',
  },
  {
    id: 'potion_health_major',
    name: 'Mächtiger Heiltrank',
    category: 'consumable',
    type: 'potion',
    civilization: 'oberwelt',
    tier: 3,
    rarity: 'rare',
    stackLimit: 50,
    baseValue: 60,
    restoreHp: 250,
    lore: 'Konzentrierter Trank zur sofortigen Wundheilung in tiefen Gewölben.',
    icon: '🍷',
  },
  {
    id: 'potion_rejuvenation',
    name: 'Elixier der zwei Reiche',
    category: 'consumable',
    type: 'elixir',
    civilization: 'both',
    tier: 4,
    rarity: 'legendary',
    stackLimit: 20,
    baseValue: 200,
    restoreHp: 500,
    restoreMana: 200,
    lore: 'Eine seltene Mixtur aus Oberweltkräutern und Unterwelt-Kristallessenzen. Stellt Leben und Zauberkraft vollkommen her.',
    icon: '🌟',
  },
  {
    id: 'scroll_town_portal',
    name: 'Stadtportal-Schriftrolle',
    category: 'consumable',
    type: 'scroll',
    civilization: 'oberwelt',
    tier: 1,
    rarity: 'common',
    stackLimit: 50,
    baseValue: 25,
    lore: 'Öffnet ein blau glimmendes Portal zurück in die sicheren Mauern von Emberwatch.',
    icon: '📜',
  },
  {
    id: 'scroll_respec_talents',
    name: 'Schriftrolle der Läuterung',
    category: 'consumable',
    type: 'scroll',
    civilization: 'vaelith',
    tier: 3,
    rarity: 'rare',
    stackLimit: 10,
    baseValue: 500,
    lore: 'Setzt alle Talentpunkte und Fähigkeiten des Helden zurück.',
    icon: '📜',
  },
];

/**
 * Currencies & Universal Energies.
 */
export const CURRENCIES_CATALOG = [
  {
    id: 'curr_gold',
    name: 'Goldmünzen (Gold)',
    category: 'currency',
    civilization: 'oberwelt',
    tier: 1,
    rarity: 'common',
    baseValue: 1,
    lore: 'Prägemünzen der Handelsstädte und Fürstentümer der Oberwelt.',
    icon: '🪙',
  },
  {
    id: 'curr_essence',
    name: 'Glut-Essenz (Ember Essence)',
    category: 'currency',
    civilization: 'unterwelt',
    tier: 2,
    rarity: 'rare',
    baseValue: 10,
    lore: 'Kondensierte magische Flammenenergie, unerlässlich für Alchemie und Verzauberungen.',
    icon: '🔮',
  },
  {
    id: 'curr_vaelith_energy',
    name: 'Vaelith-Geflecht-Energie',
    category: 'currency',
    civilization: 'vaelith',
    tier: 4,
    rarity: 'legendary',
    baseValue: 100,
    lore: 'Reine Resonanzenergie, die beim Wiederherstellen alter Knoten freigesetzt wird.',
    icon: '⚡',
  },
];

/**
 * Buffs & Resonance Status Effects (matching Lore).
 */
export const BUFFS_CATALOG = [
  {
    id: 'buff_vaelith_resonance',
    name: 'Vaelith-Resonanz',
    category: 'buff',
    civilization: 'vaelith',
    tier: 2,
    rarity: 'rare',
    durationSeconds: 300,
    effects: { castSpeedPct: 15, speedPct: 10, magicFindPct: 20 },
    lore: 'Das uralte Geflecht pulsiert harmonisch durch deinen Körper.',
    icon: '✨',
  },
  {
    id: 'buff_blood_both_worlds',
    name: 'Blut beider Welten',
    category: 'buff',
    civilization: 'both',
    tier: 4,
    rarity: 'legendary',
    durationSeconds: 600,
    effects: { maxHpPct: 20, damageReductionPct: 15, allResistPct: 25 },
    lore: 'Die Vereinigung von Oberwelt und Unterwelt verleiht überragende Vitalität.',
    icon: '👑',
  },
  {
    id: 'buff_ironclad_fortitude',
    name: 'Festungswall der Oberwelt',
    category: 'buff',
    civilization: 'oberwelt',
    tier: 1,
    rarity: 'common',
    durationSeconds: 180,
    effects: { armorPct: 30, blockChancePct: 10 },
    lore: 'Unbeugsamer Schutzgeist der Garnison von Emberwatch.',
    icon: '🛡️',
  },
  {
    id: 'buff_underworld_machinery',
    name: 'Techno-magische Präzision',
    category: 'buff',
    civilization: 'unterwelt',
    tier: 3,
    rarity: 'rare',
    durationSeconds: 240,
    effects: { critChancePct: 12, attackSpeedPct: 15 },
    lore: 'Mechanische Vorrichtungen führen deine Schläge mit unfehlbarer Genauigkeit.',
    icon: '⚙️',
  },
];

/**
 * Lore Artifacts & Key Story Items.
 */
export const LORE_ARTIFACTS_CATALOG = [
  {
    id: 'lore_mothers_amulet',
    name: 'Amulett der Mutter',
    category: 'lore',
    slot: 'amulet',
    civilization: 'both',
    tier: 2,
    rarity: 'rare',
    lore: 'Ein Amulett aus Basalt und Bernstein. Es öffnet alte Siegel beider Zivilisationen.',
    icon: '📿',
  },
  {
    id: 'lore_fathers_journal_1',
    name: 'Tagebuch des Vaters – Fragment I',
    category: 'lore',
    civilization: 'unterwelt',
    tier: 2,
    rarity: 'rare',
    lore: 'Aufzeichnungen über den Bau des Vaelith-Aufzugs und die Gründe für die Verbindung mit der Oberwelt.',
    icon: '📖',
  },
  {
    id: 'lore_fathers_journal_2',
    name: 'Tagebuch des Vaters – Fragment II',
    category: 'lore',
    civilization: 'unterwelt',
    tier: 3,
    rarity: 'rare',
    lore: 'Schaltpläne für die Reaktivierung der Resonanzknoten vor der Katastrophe.',
    icon: '📖',
  },
  {
    id: 'lore_crown_vaelith',
    name: 'Krone der Wiedervereinigung',
    category: 'lore',
    slot: 'helm',
    civilization: 'both',
    tier: 5,
    rarity: 'unique',
    lore: 'Das Meisterwerk des Vaters. Verbindet die Gedanken und die Magie beider Welten.',
    icon: '👑',
  },
];

export class ItemCatalogue {
  constructor() {
    this._registry = new Map();
    this._legacyFallbackMap = new Map();
    this._categories = new Set();
    this._subcategories = new Set();
    this._civilizations = new Set(['oberwelt', 'unterwelt', 'vaelith', 'both', 'neutral']);
    this._recipes = new Map();

    this._initializeBaseCatalog();
  }

  _initializeBaseCatalog() {
    // 1. Register Canonical Consolidated Item Catalog v2 (1,112 Items & 234 Recipes from documents/Items)
    // These replace the old 155 placeholder weapons, armor, materials, and consumables!
    if (COMPILED_ITEMS_V2 && Array.isArray(COMPILED_ITEMS_V2.items)) {
      for (const it of COMPILED_ITEMS_V2.items) {
        this.registerCompiledItem(it);
      }
    }
    if (COMPILED_ITEMS_V2 && Array.isArray(COMPILED_ITEMS_V2.recipes)) {
      for (const r of COMPILED_ITEMS_V2.recipes) {
        const rid = r.recipe_id || r.id;
        if (rid) this._recipes.set(rid, r);
      }
    }

    // 2. Register Core Currencies, Resonance Buffs & Key Story Lore Artifacts
    for (const curr of CURRENCIES_CATALOG) {
      this._registerInternal(curr, this._registry, true);
    }
    for (const buff of BUFFS_CATALOG) {
      this._registerInternal(buff, this._registry, true);
    }
    for (const art of LORE_ARTIFACTS_CATALOG) {
      this._registerInternal(art, this._registry, true);
    }

    // 3. Populate Legacy Fallback Map (so old quests/saves/drops referencing legacy IDs never break,
    // while keeping them out of the active primary database!)
    for (const b of BASES) {
      const typeDef = TYPES[b.type] || {};
      const slot = typeDef.slot || b.slot || 'weapon';
      const isWeapon = slot === 'weapon';
      const category = isWeapon ? 'weapon' : slot === 'ring' || slot === 'amulet' ? 'jewelry' : 'armor';
      this._registerInternal({
        id: b.id,
        name: b.name,
        category,
        slot,
        type: b.type,
        civilization: b.tier <= 2 ? 'oberwelt' : 'unterwelt',
        tier: b.tier || 1,
        rarity: 'common',
        rarityGrade: `R${Math.min(6, b.tier || 1)}`,
        ilvl: b.ilvlMin || 1,
        armor: b.armor || 0,
        dmg: typeDef.dmg || [3, 7],
        baseValue: 10 * (b.tier || 1),
        lore: `Klassische Handwerkskunst (${b.name}) im Stil der ${b.tier <= 2 ? 'Oberwelt' : 'Unterwelt'}.`,
        icon: isWeapon ? '⚔️' : category === 'jewelry' ? '💍' : '🛡️',
        baseRef: b,
        isLegacyFallback: true,
      }, this._legacyFallbackMap, false);
    }

    for (const leg of LEGENDARIES) {
      this._registerInternal({
        id: leg.id,
        name: leg.name,
        category: leg.slot === 'weapon' ? 'weapon' : leg.slot === 'ring' || leg.slot === 'amulet' ? 'jewelry' : 'armor',
        slot: leg.slot,
        type: leg.type || leg.slot,
        civilization: 'unterwelt',
        tier: 4,
        rarity: 'legendary',
        rarityGrade: 'R5',
        ilvl: 40,
        lore: leg.flavor || 'Eine legendäre Reliquie aus der Zeit vor der großen Katastrophe.',
        icon: '🌟',
        affixes: leg.affixes || [],
        isLegacyFallback: true,
      }, this._legacyFallbackMap, false);
    }

    for (const u of UNIQUES) {
      this._registerInternal({
        id: u.id,
        name: u.name,
        category: u.slot === 'weapon' ? 'weapon' : u.slot === 'ring' || u.slot === 'amulet' ? 'jewelry' : 'armor',
        slot: u.slot,
        type: u.type || u.slot,
        civilization: 'vaelith',
        tier: 5,
        rarity: 'unique',
        rarityGrade: 'R6',
        ilvl: 55,
        lore: u.flavor || 'Einzigartiges Artefakt des uralten Resonanz-Geflechts.',
        icon: '👑',
        affixes: u.affixes || [],
        isLegacyFallback: true,
      }, this._legacyFallbackMap, false);
    }

    for (const m of MATERIALS_CATALOG) {
      this._registerInternal({ ...m, isLegacyFallback: true }, this._legacyFallbackMap, false);
    }
    for (const c of CONSUMABLES_CATALOG) {
      this._registerInternal({ ...c, isLegacyFallback: true }, this._legacyFallbackMap, false);
    }

    // Legacy ID aliases mapped directly to new canonical items where applicable
    this._legacyAliases = {
      mat_scrap: 'res_salvage_rusted_hinges_t1',
      mat_timber: 'res_wood_ashwood_log_t1',
      mat_granite: 'res_stone_grey_fieldstone_t1',
      mat_copper: 'proc_ingot_copper_ingot_t1',
      mat_silver: 'proc_ingot_silver_ingot_t3',
      mat_herbs: 'res_herb_sunleaf_t1',
      mat_dust: 'res_mineral_ash_salt_t1',
      mat_embers: 'res_crystal_ember_shard_t2',
      mat_mithril: 'proc_ingot_vaelith_alloy_ingot_t5',
      mat_dark_iron: 'proc_ingot_deep_iron_ingot_t3',
      mat_vaelith_crystal: 'res_crystal_vaelith_prism_t5',
      potion_health_minor: 'cons_potion_minor_healing_draught_t1',
      potion_health_major: 'cons_potion_greater_restoration_elixir_t3',
      potion_rejuvenation: 'cons_potion_vaelith_resonance_tonic_t5',
    };
  }

  _registerInternal(itemDef, targetMap, trackCategory = true) {
    if (!itemDef || !itemDef.id) return false;
    const normalized = {
      id: itemDef.id,
      name: itemDef.name || itemDef.id,
      category: itemDef.category || 'weapon',
      subcategory: itemDef.subcategory || itemDef.type || itemDef.category || 'general',
      slot: itemDef.slot || null,
      type: itemDef.type || itemDef.category,
      civilization: itemDef.civilization || 'neutral',
      tier: itemDef.tier || 1,
      rarity: itemDef.rarity || 'common',
      rarityGrade: itemDef.rarityGrade || (itemDef.rarity === 'unique' ? 'R6' : itemDef.rarity === 'legendary' ? 'R5' : itemDef.rarity === 'epic' ? 'R4' : itemDef.rarity === 'rare' ? 'R3' : itemDef.rarity === 'uncommon' ? 'R2' : 'R1'),
      quality: itemDef.quality || 'Normal',
      ilvl: itemDef.ilvl || (itemDef.tier || 1) * 10,
      baseValue: itemDef.baseValue || 10,
      stackLimit: itemDef.stackLimit || 1,
      lore: itemDef.lore || '',
      icon: itemDef.icon || '📦',
      sources: itemDef.sources || [],
      uses: itemDef.uses || [],
      stats: itemDef.stats || {},
      dmg: itemDef.dmg || null,
      armor: itemDef.armor || 0,
      affixes: itemDef.affixes || [],
      effects: itemDef.effects || null,
      restoreHp: itemDef.restoreHp || 0,
      restoreMana: itemDef.restoreMana || 0,
      isLegacyFallback: !!itemDef.isLegacyFallback,
    };
    targetMap.set(normalized.id, normalized);
    if (trackCategory) {
      this._categories.add(normalized.category);
      if (normalized.subcategory) this._subcategories.add(normalized.subcategory);
    }
    return true;
  }

  registerCompiledItem(raw) {
    if (!raw || !raw.id) return false;

    // Convert R1-R6 to canonical rarity band
    const rarityMap = {
      R1: 'common',
      R2: 'uncommon',
      R3: 'rare',
      R4: 'epic',
      R5: 'legendary',
      R6: 'unique',
    };
    const mappedRarity = rarityMap[raw.rarity] || raw.rarity || 'common';

    // Civilizations
    let civ = 'neutral';
    if (Array.isArray(raw.world)) {
      const hasUpper = raw.world.includes('upper_world');
      const hasUnder = raw.world.includes('underworld');
      if (hasUpper && hasUnder) civ = 'both';
      else if (hasUpper) civ = 'oberwelt';
      else if (hasUnder) civ = 'unterwelt';
    }

    // Dynamic icon selection
    let icon = '📦';
    const cat = raw.category || 'material';
    if (cat === 'weapon') icon = '⚔️';
    else if (cat === 'armor') icon = '🛡️';
    else if (cat === 'jewelry') icon = '💍';
    else if (cat === 'shield') icon = '🛡️';
    else if (cat === 'food') icon = '🍖';
    else if (cat === 'consumables') icon = '🧪';
    else if (cat === 'tools') icon = '⚒️';
    else if (cat === 'resources' || cat === 'processed_materials') icon = '🪵';

    // Tier calculation from rarity R1-R6
    let tier = 1;
    if (raw.rarity === 'R2') tier = 2;
    else if (raw.rarity === 'R3') tier = 3;
    else if (raw.rarity === 'R4' || raw.rarity === 'R5') tier = 4;
    else if (raw.rarity === 'R6') tier = 5;

    const normalized = {
      id: raw.id,
      name: raw.display_name || raw.name || raw.item_key || raw.id,
      category: cat,
      subcategory: raw.subcategory || null,
      slot: raw.equipment_slot || (cat === 'weapon' ? 'weapon' : cat === 'shield' ? 'shield' : null),
      type: raw.subtype || raw.family || cat,
      civilization: civ,
      tier: tier,
      rarity: mappedRarity,
      rarityGrade: raw.rarity || 'R1',
      quality: raw.quality || 'Normal',
      ilvl: tier * 10,
      baseValue: raw.base_value || (tier * 15),
      stackLimit: raw.stack_size || (cat === 'weapon' || cat === 'armor' ? 1 : 999),
      lore: raw.description || '',
      icon: icon,
      sources: raw.sources || [],
      uses: raw.uses || [],
      durability: raw.durability || null,
      combatValues: raw.base_combat_values || null,
      defenseValues: raw.base_defense_values || null,
      handlingValues: raw.handling_values || null,
      stats: {},
      armor: raw.base_defense_values?.physical_protection || 0,
      dmg: raw.base_combat_values ? [Math.max(1, Math.round(raw.base_combat_values.base_damage * 0.8)), Math.round(raw.base_combat_values.base_damage * 1.2)] : null,
      rawDef: raw,
    };

    this._registry.set(normalized.id, normalized);
    this._categories.add(normalized.category);
    if (normalized.subcategory) this._subcategories.add(normalized.subcategory);
    return true;
  }

  getRecipes() {
    return Array.from(this._recipes.values());
  }

  getRecipe(id) {
    return this._recipes.get(id) || null;
  }

  getRecipesForItem(itemId) {
    if (!itemId) return [];
    const results = [];
    for (const r of this._recipes.values()) {
      const outId = r.output?.item_id || r.output?.id || r.output_item_id;
      const inMatch = Array.isArray(r.inputs) && r.inputs.some(inp => (inp.item_id || inp.id) === itemId);
      if (outId === itemId || inMatch) {
        results.push(r);
      }
    }
    return results;
  }

  registerItem(itemDef) {
    if (!itemDef || !itemDef.id) return false;

    const normalized = {
      id: itemDef.id,
      name: itemDef.name || itemDef.id,
      category: itemDef.category || 'weapon',
      subcategory: itemDef.subcategory || itemDef.type || itemDef.category || 'general',
      slot: itemDef.slot || null,
      type: itemDef.type || itemDef.category,
      civilization: itemDef.civilization || 'neutral',
      tier: itemDef.tier || 1,
      rarity: itemDef.rarity || 'common',
      rarityGrade: itemDef.rarityGrade || 'R1',
      quality: itemDef.quality || 'Normal',
      ilvl: itemDef.ilvl || 1,
      baseValue: itemDef.baseValue || 10,
      stackLimit: itemDef.stackLimit || 1,
      lore: itemDef.lore || '',
      icon: itemDef.icon || '📦',
      sources: itemDef.sources || [],
      uses: itemDef.uses || [],
      stats: itemDef.stats || {},
      dmg: itemDef.dmg || null,
      armor: itemDef.armor || 0,
      affixes: itemDef.affixes || [],
      effects: itemDef.effects || null,
      restoreHp: itemDef.restoreHp || 0,
      restoreMana: itemDef.restoreMana || 0,
      isCustom: true,
    };

    this._registry.set(normalized.id, normalized);
    this._categories.add(normalized.category);
    if (normalized.subcategory) this._subcategories.add(normalized.subcategory);
    this._persistCustomOverrides();
    return true;
  }

  delete(id) {
    if (!this._registry.has(id)) return false;
    this._registry.delete(id);
    this._persistCustomOverrides();
    return true;
  }

  _persistCustomOverrides() {
    try {
      if (typeof localStorage !== 'undefined') {
        const custom = Array.from(this._registry.values()).filter(x => x.isCustom || x.customCreated);
        localStorage.setItem('ew_item_catalogue_custom_v1', JSON.stringify(custom));
      }
    } catch (e) {
      console.warn('[ItemCatalogue] Failed persisting overrides:', e);
    }
  }

  get(id) {
    if (!id) return null;
    if (this._registry.has(id)) return this._registry.get(id);
    if (this._legacyAliases && this._legacyAliases[id] && this._registry.has(this._legacyAliases[id])) {
      return this._registry.get(this._legacyAliases[id]);
    }
    if (this._legacyFallbackMap && this._legacyFallbackMap.has(id)) {
      return this._legacyFallbackMap.get(id);
    }
    return null;
  }

  getAll(filterFn = null) {
    const all = Array.from(this._registry.values());
    return filterFn ? all.filter(filterFn) : all;
  }

  getSubcategories(category = null) {
    if (!category || category === 'all') {
      return Array.from(this._subcategories).sort();
    }
    const subs = new Set();
    for (const it of this._registry.values()) {
      if (it.category === category && it.subcategory) {
        subs.add(it.subcategory);
      }
    }
    return Array.from(subs).sort();
  }

  getByCategory(category) {
    return this.getAll((item) => item.category === category);
  }

  getByCivilization(civ) {
    return this.getAll((item) => item.civilization === civ || item.civilization === 'both');
  }

  getByTier(tier) {
    return this.getAll((item) => item.tier === tier);
  }

  getByRarity(rarity) {
    return this.getAll((item) => item.rarity === rarity || item.rarityGrade === rarity);
  }

  search(query) {
    if (!query) return this.getAll();
    const q = query.toLowerCase();
    return this.getAll((item) => {
      return (
        item.id.toLowerCase().includes(q) ||
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        (item.subcategory && item.subcategory.toLowerCase().includes(q)) ||
        (item.lore && item.lore.toLowerCase().includes(q))
      );
    });
  }

  /**
   * Instantiates a fully functional in-game item instance from a catalog entry,
   * ready to be placed in inventory or equipped.
   */
  createItemInstance(catalogId, opts = {}) {
    const cat = this.get(catalogId);
    if (!cat) return null;

    const rarity = opts.rarity || cat.rarity || 'common';
    const ilvl = opts.ilvl || cat.ilvl || 1;

    // Use procedural generator if weapon/armor
    if (cat.category === 'weapon' || cat.category === 'armor' || cat.category === 'jewelry') {
      const generated = generate({
        ilvl: ilvl,
        rarity: rarity,
        slot: cat.slot,
        type: cat.type,
      });
      generated.name = opts.name || cat.name;
      generated.catalogId = cat.id;
      generated.civilization = cat.civilization;
      generated.lore = cat.lore;
      return generated;
    }

    // Otherwise return material / consumable / lore item instance
    return {
      uid: 'it_' + Date.now().toString(36) + '_' + Math.random().toString(36).substr(2, 4),
      id: cat.id,
      catalogId: cat.id,
      name: cat.name,
      category: cat.category,
      slot: cat.slot,
      type: cat.type,
      civilization: cat.civilization,
      rarity: rarity,
      ilvl: ilvl,
      baseValue: cat.baseValue,
      stackCount: opts.count ?? opts.amount ?? 1,
      count: opts.count ?? opts.amount ?? 1,
      stackLimit: cat.stackLimit,
      durability: 100,
      maxDurability: 100,
      lore: cat.lore,
      icon: cat.icon,
      restoreHp: cat.restoreHp,
      restoreMana: cat.restoreMana,
      effects: cat.effects,
      affixes: [...cat.affixes],
    };
  }

  getCategories() {
    return Array.from(this._categories);
  }

  // ---------------------------------------------------------------------------
  // MULTILINGUAL (i18n) LOCALIZATION HELPERS
  // ---------------------------------------------------------------------------

  /**
   * Returns localized item name based on current or requested locale.
   */
  getName(itemOrId, locale = null) {
    const it = typeof itemOrId === 'string' ? this.get(itemOrId) : itemOrId;
    if (!it) return '';
    const loc = locale || i18n?.getLocale?.() || 'de';
    const translated = t(`catalog.items.${it.id}.name`);
    if (translated && translated !== `catalog.items.${it.id}.name`) return translated;
    return loc === 'en' ? (it.name_en || it.name) : (it.name_de || it.name);
  }

  /**
   * Returns localized item lore description.
   */
  getLore(itemOrId, locale = null) {
    const it = typeof itemOrId === 'string' ? this.get(itemOrId) : itemOrId;
    if (!it) return '';
    const loc = locale || i18n?.getLocale?.() || 'de';
    const translated = t(`catalog.items.${it.id}.lore`);
    if (translated && translated !== `catalog.items.${it.id}.lore`) return translated;
    return loc === 'en' ? (it.lore_en || it.lore) : (it.lore_de || it.lore);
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

  /**
   * Returns localized category label.
   */
  getCategoryName(catKey, locale = null) {
    const translated = t(`catalog.categories.${catKey}`);
    if (translated && translated !== `catalog.categories.${catKey}`) return translated;
    const defaults = {
      weapon: 'Waffen',
      armor: 'Rüstung',
      jewelry: 'Schmuck & Amulette',
      shield: 'Schilde',
      resources: 'Rohstoffe & Ressourcen',
      processed_materials: 'Verarbeitete Materialien',
      tools: 'Werkzeuge & Instrumente',
      consumables: 'Verbrauchsgüter & Elixiere',
      food: 'Nahrung & Proviant',
      consumable: 'Tränke & Schriftrollen',
      material: 'Materialien & Erze',
      currency: 'Währungen & Energie',
      buff: 'Resonanzen & Buffs',
      lore: 'Lore-Relikte & Artefakte',
    };
    return defaults[catKey] || catKey;
  }
}

export const itemCatalogue = new ItemCatalogue();
