// Personal & Community Building Library Manager for Emberwild
// Handles persistent storage, starter community designs, official game blueprints, import/export, and indexing.
import { G } from '../core/G.js';
import {
  createEmptyBlueprint,
  validateBlueprint,
  calculateBlueprintBounds,
  calculateBlueprintStats,
  serializeToShareCode,
  deserializeFromShareCode,
} from './blueprintSchema.js';
import { authManager } from '../auth/authManager.js';

export const STORAGE_KEY = 'emberwild.custom_blueprints';
export const OFFICIAL_STORAGE_KEY = 'emberwild.official_blueprints_v1';

/**
 * Built-in official preset master buildings for Emberwatch, Citadel, and Core Settlements.
 * Admins and Editors can edit, expand, and save them globally for all players.
 */
export const OFFICIAL_PRESET_BUILDINGS = [
  {
    id: 'official_town_campfire',
    originalId: 'town_campfire',
    name: 'Zentrales Ratsfeuer der Flamme',
    category: 'citadel',
    description: 'Monumentales Ratsfeuer im Herzen von Emberwatch mit vier Versammlungsbänken und Holzvorrat.',
    components: [
      { id: 'c1', assetId: 'part_prop_campfire', position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0 }, scale: { x: 1, y: 1, z: 1 }, tint: null },
      { id: 'c2', assetId: 'part_prop_bench', position: { x: -0.2, y: 0, z: -3.6 }, rotation: { x: 0, y: 0, z: 0 }, scale: { x: 1, y: 1, z: 1 }, tint: 'wood_natural' },
      { id: 'c3', assetId: 'part_prop_bench', position: { x: -3.7, y: 0, z: 0.6 }, rotation: { x: 0, y: Math.PI / 2, z: 0 }, scale: { x: 1, y: 1, z: 1 }, tint: 'wood_natural' },
      { id: 'c4', assetId: 'part_prop_bench', position: { x: 1.4, y: 0, z: 3.7 }, rotation: { x: 0, y: Math.PI + 0.3, z: 0 }, scale: { x: 1, y: 1, z: 1 }, tint: 'wood_natural' },
      { id: 'c5', assetId: 'part_prop_bench', position: { x: 3.6, y: 0, z: -1.6 }, rotation: { x: 0, y: -Math.PI / 2 - 0.35, z: 0 }, scale: { x: 1, y: 1, z: 1 }, tint: 'wood_natural' },
      { id: 'c6', assetId: 'part_prop_woodpile', position: { x: -4.6, y: 0, z: -4.1 }, rotation: { x: 0, y: 0.7, z: 0 }, scale: { x: 1, y: 1, z: 1 }, tint: 'wood_natural' },
    ],
  },
  {
    id: 'official_citadel_royal_forge',
    originalId: 'citadel_royal_forge',
    name: 'Königliche Esse & Waffenarsenal',
    category: 'citadel',
    description: 'Massive Festungsschmiede mit Schornstein, zweifachen Waffenständern und Glutfeuer.',
    components: [
      { id: 'f1', assetId: 'part_prop_anvil', position: { x: 0, y: 0, z: 1.2 }, rotation: { x: 0, y: 0, z: 0 }, scale: { x: 1.15, y: 1.15, z: 1.15 }, tint: null },
      { id: 'f2', assetId: 'part_prop_weapon_rack', position: { x: -1.8, y: 0, z: 0.2 }, rotation: { x: 0, y: 0.5, z: 0 }, scale: { x: 1.1, y: 1.1, z: 1.1 }, tint: 'wood_walnut' },
      { id: 'f3', assetId: 'part_prop_weapon_rack', position: { x: 1.8, y: 0, z: 0.2 }, rotation: { x: 0, y: -0.5, z: 0 }, scale: { x: 1.1, y: 1.1, z: 1.1 }, tint: 'wood_walnut' },
      { id: 'f4', assetId: 'part_prop_banner_1', position: { x: 0, y: 0, z: -1.8 }, rotation: { x: 0, y: 0, z: 0 }, scale: { x: 1.2, y: 1.2, z: 1.2 }, tint: 'cloth_crimson' },
    ],
  },
  {
    id: 'official_village_cottage',
    originalId: 'village_cottage',
    name: 'Fachwerk-Bauernhaus',
    category: 'housing',
    description: 'Vollständiges zweistöckiges Fachwerk-Haus mit Steinunterbau, Dielenboden, Fensterfront und Ziegeldach.',
    components: [
      // 4 Hausecken
      { id: 'vc1', assetId: 'part_village_wood_corner', position: { x: -2.0, y: 0, z: -2.0 }, rotation: { x: 0, y: 0, z: 0 }, scale: { x: 1, y: 1, z: 1 }, tint: null },
      { id: 'vc2', assetId: 'part_village_wood_corner', position: { x: 2.0, y: 0, z: -2.0 }, rotation: { x: 0, y: -Math.PI / 2, z: 0 }, scale: { x: 1, y: 1, z: 1 }, tint: null },
      { id: 'vc3', assetId: 'part_village_wood_corner', position: { x: -2.0, y: 0, z: 2.0 }, rotation: { x: 0, y: Math.PI / 2, z: 0 }, scale: { x: 1, y: 1, z: 1 }, tint: null },
      { id: 'vc4', assetId: 'part_village_wood_corner', position: { x: 2.0, y: 0, z: 2.0 }, rotation: { x: 0, y: Math.PI, z: 0 }, scale: { x: 1, y: 1, z: 1 }, tint: null },
      // Wände
      { id: 'vc5', assetId: 'part_village_wall_plaster', position: { x: 0, y: 0, z: -2.0 }, rotation: { x: 0, y: 0, z: 0 }, scale: { x: 1, y: 1, z: 1 }, tint: null },
      { id: 'vc6', assetId: 'part_village_wall_win_flat2', position: { x: -2.0, y: 0, z: 0 }, rotation: { x: 0, y: Math.PI / 2, z: 0 }, scale: { x: 1, y: 1, z: 1 }, tint: null },
      { id: 'vc7', assetId: 'part_village_wall_plaster', position: { x: 2.0, y: 0, z: 0 }, rotation: { x: 0, y: -Math.PI / 2, z: 0 }, scale: { x: 1, y: 1, z: 1 }, tint: null },
      // Portal & Tür
      { id: 'vc8', assetId: 'part_village_brick_doorframe', position: { x: 0, y: 0, z: 2.0 }, rotation: { x: 0, y: 0, z: 0 }, scale: { x: 1, y: 1, z: 1 }, tint: null },
      { id: 'vc9', assetId: 'part_village_round_door', position: { x: 0, y: 0, z: 2.0 }, rotation: { x: 0, y: 0, z: 0 }, scale: { x: 1, y: 1, z: 1 }, tint: null },
      // Fußboden
      { id: 'vc10', assetId: 'part_village_floor_wood', position: { x: 0, y: 0.01, z: 0 }, rotation: { x: 0, y: 0, z: 0 }, scale: { x: 1.1, y: 1, z: 1.1 }, tint: null },
      // Dach & Balkon
      { id: 'vc11', assetId: 'part_village_roof_round_4x4', position: { x: 0, y: 3.0, z: 0 }, rotation: { x: 0, y: 0, z: 0 }, scale: { x: 1.1, y: 1, z: 1.1 }, tint: null },
      { id: 'vc12', assetId: 'part_village_balcony', position: { x: 0, y: 3.0, z: 2.0 }, rotation: { x: 0, y: 0, z: 0 }, scale: { x: 1, y: 1, z: 1 }, tint: null },
      // Außen-Atmosphäre
      { id: 'vc13', assetId: 'part_prop_bench', position: { x: -2.8, y: 0, z: 1.5 }, rotation: { x: 0, y: 0.3, z: 0 }, scale: { x: 1, y: 1, z: 1 }, tint: 'wood_natural' },
      { id: 'vc14', assetId: 'part_prop_wall_lantern', position: { x: 1.1, y: 1.8, z: 2.1 }, rotation: { x: 0, y: 0, z: 0 }, scale: { x: 1, y: 1, z: 1 }, tint: null },
    ],
  },
  {
    id: 'official_town_grand_tavern',
    originalId: 'town_grand_tavern',
    name: 'Taverne Zum Goldenen Funken',
    category: 'citadel',
    description: 'Prunkvolle Festhalle mit massivem Bruchstein, Eichendielen, Ziegeldach, Kaminfeuer und Bewirtungsbänken.',
    components: [
      // 4 Hausecken
      { id: 't1', assetId: 'part_village_brick_corner', position: { x: -2.5, y: 0, z: -2.5 }, rotation: { x: 0, y: 0, z: 0 }, scale: { x: 1, y: 1, z: 1 }, tint: null },
      { id: 't2', assetId: 'part_village_brick_corner', position: { x: 2.5, y: 0, z: -2.5 }, rotation: { x: 0, y: -Math.PI / 2, z: 0 }, scale: { x: 1, y: 1, z: 1 }, tint: null },
      { id: 't3', assetId: 'part_village_brick_corner', position: { x: -2.5, y: 0, z: 2.5 }, rotation: { x: 0, y: Math.PI / 2, z: 0 }, scale: { x: 1, y: 1, z: 1 }, tint: null },
      { id: 't4', assetId: 'part_village_brick_corner', position: { x: 2.5, y: 0, z: 2.5 }, rotation: { x: 0, y: Math.PI, z: 0 }, scale: { x: 1, y: 1, z: 1 }, tint: null },
      // Wände
      { id: 't5', assetId: 'part_village_wall_brick', position: { x: 0, y: 0, z: -2.5 }, rotation: { x: 0, y: 0, z: 0 }, scale: { x: 1.25, y: 1, z: 1 }, tint: null },
      { id: 't6', assetId: 'part_village_wall_brick_win_wide', position: { x: -2.5, y: 0, z: 0 }, rotation: { x: 0, y: Math.PI / 2, z: 0 }, scale: { x: 1.25, y: 1, z: 1 }, tint: null },
      { id: 't7', assetId: 'part_village_wall_brick_win_wide', position: { x: 2.5, y: 0, z: 0 }, rotation: { x: 0, y: -Math.PI / 2, z: 0 }, scale: { x: 1.25, y: 1, z: 1 }, tint: null },
      // Portal
      { id: 't8', assetId: 'part_village_wall_brick_door_round', position: { x: 0, y: 0, z: 2.5 }, rotation: { x: 0, y: 0, z: 0 }, scale: { x: 1.25, y: 1, z: 1 }, tint: null },
      // Boden & Dach
      { id: 't9', assetId: 'part_village_floor_wood', position: { x: 0, y: 0.01, z: 0 }, rotation: { x: 0, y: 0, z: 0 }, scale: { x: 1.35, y: 1, z: 1.35 }, tint: null },
      { id: 't10', assetId: 'part_village_roof_round_6x6', position: { x: 0, y: 3.0, z: 0 }, rotation: { x: 0, y: 0, z: 0 }, scale: { x: 1, y: 1, z: 1 }, tint: null },
      // Festsaal-Mobiliar
      { id: 't11', assetId: 'part_prop_bench', position: { x: -1.2, y: 0, z: -0.6 }, rotation: { x: 0, y: 0, z: 0 }, scale: { x: 1.1, y: 1.1, z: 1.1 }, tint: 'wood_natural' },
      { id: 't12', assetId: 'part_prop_bench', position: { x: 1.2, y: 0, z: -0.6 }, rotation: { x: 0, y: 0, z: 0 }, scale: { x: 1.1, y: 1.1, z: 1.1 }, tint: 'wood_natural' },
      { id: 't13', assetId: 'part_prop_bookcase', position: { x: 0, y: 0, z: -2.3 }, rotation: { x: 0, y: 0, z: 0 }, scale: { x: 1.2, y: 1.2, z: 1.2 }, tint: 'wood_mahogany' },
      { id: 't14', assetId: 'part_prop_barrel_apples', position: { x: 1.9, y: 0, z: -2.0 }, rotation: { x: 0, y: 0.4, z: 0 }, scale: { x: 1, y: 1, z: 1 }, tint: null },
      { id: 't15', assetId: 'part_prop_wall_lantern', position: { x: 1.2, y: 1.8, z: 2.6 }, rotation: { x: 0, y: 0, z: 0 }, scale: { x: 1, y: 1, z: 1 }, tint: null },
    ],
  },
  {
    id: 'official_town_waypoint',
    originalId: 'town_waypoint',
    name: 'Wegstein-Obelisk von Emberwatch',
    category: 'sanctuary',
    description: 'Uralter Wegstein mit arkaner Schwingung für Schnellreise und Teleportation.',
    components: [
      { id: 'w1', assetId: 'part_prop_waypoint', position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0 }, scale: { x: 1.1, y: 1.1, z: 1.1 }, tint: null },
    ],
  },
  {
    id: 'official_sanctuary_wardstone',
    originalId: 'sanctuary_wardstone',
    name: 'Glutstein des Friedens',
    category: 'sanctuary',
    description: 'Schutzobelisk zur Beanspruchung und Absicherung neuer Weiler-Territorien.',
    components: [
      { id: 'sw1', assetId: 'part_prop_waypoint', position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0 }, scale: { x: 1.1, y: 1.1, z: 1.1 }, tint: null },
      { id: 'sw2', assetId: 'part_prop_wall_lantern', position: { x: 0.8, y: 1.5, z: 0 }, rotation: { x: 0, y: Math.PI / 2, z: 0 }, scale: { x: 1, y: 1, z: 1 }, tint: null },
      { id: 'sw3', assetId: 'part_prop_wall_lantern', position: { x: -0.8, y: 1.5, z: 0 }, rotation: { x: 0, y: -Math.PI / 2, z: 0 }, scale: { x: 1, y: 1, z: 1 }, tint: null },
    ],
  },
];

/**
 * Creates valid blueprint documents for official presets.
 */
function createOfficialBlueprintDoc(preset) {
  const doc = createEmptyBlueprint({
    name: preset.name,
    description: preset.description,
    category: preset.category || 'citadel',
    authorName: 'Emberwild Meisterarchitekt [Offiziell]',
  });
  doc.id = preset.id;
  doc.isOfficial = true;
  doc.metadata.id = preset.id;
  doc.metadata.originalId = preset.originalId || preset.id;
  doc.metadata.visibility = 'official';
  doc.metadata.isOfficial = true;
  doc.metadata.officialBadge = 'Offiziell';
  doc.metadata.tags = ['official', preset.category || 'citadel', 'master'];
  doc.blueprint.components = preset.components || [];
  doc.blueprint.bounds = calculateBlueprintBounds(doc.blueprint.components);
  doc.blueprint.stats = calculateBlueprintStats(doc.blueprint.components);
  return doc;
}

/**
 * High-quality starter designs for the community library.
 */
function createStarterBlueprints() {
  // 1. Nordische Holzfällerhütte
  const hut = createEmptyBlueprint({
    name: 'Nordische Holzfällerhütte',
    description: 'Traditionelle Weilerhütte aus rauem Holzfachwerk und Steinmauerwerk.',
    category: 'housing',
    authorName: 'Emberwild Meisterbaumeister',
  });
  hut.id = 'starter_timber_cabin';
  hut.metadata.visibility = 'public';
  hut.metadata.tags = ['starter', 'nordic', 'wood', 'cabin'];
  hut.blueprint.components = [
    { id: 'c1', assetId: 'part_village_wood_corner', position: { x: -1.2, y: 0, z: -1.2 }, rotation: { x: 0, y: 0, z: 0 }, scale: { x: 1, y: 1, z: 1 }, tint: 'wood_natural' },
    { id: 'c2', assetId: 'part_village_wood_corner', position: { x: 1.2, y: 0, z: -1.2 }, rotation: { x: 0, y: -Math.PI / 2, z: 0 }, scale: { x: 1, y: 1, z: 1 }, tint: 'wood_natural' },
    { id: 'c3', assetId: 'part_village_brick_doorframe', position: { x: 0, y: 0, z: 1.2 }, rotation: { x: 0, y: 0, z: 0 }, scale: { x: 1, y: 1, z: 1 }, tint: 'stone_granite' },
    { id: 'c4', assetId: 'part_village_round_door', position: { x: 0, y: 0, z: 1.2 }, rotation: { x: 0, y: 0, z: 0 }, scale: { x: 1, y: 1, z: 1 }, tint: 'wood_walnut' },
    { id: 'c5', assetId: 'part_village_balcony', position: { x: 0, y: 0, z: -1.2 }, rotation: { x: 0, y: Math.PI, z: 0 }, scale: { x: 1, y: 1, z: 1 }, tint: 'wood_natural' },
    { id: 'c6', assetId: 'part_prop_bench', position: { x: -0.6, y: 0, z: 0 }, rotation: { x: 0, y: 0.3, z: 0 }, scale: { x: 1, y: 1, z: 1 }, tint: 'wood_natural' },
    { id: 'c7', assetId: 'part_prop_chest', position: { x: 0.7, y: 0, z: -0.3 }, rotation: { x: 0, y: -0.4, z: 0 }, scale: { x: 1, y: 1, z: 1 }, tint: 'wood_walnut' },
  ];
  hut.blueprint.bounds = calculateBlueprintBounds(hut.blueprint.components);
  hut.blueprint.stats = calculateBlueprintStats(hut.blueprint.components);

  // 2. Gelehrten-Pavillon der Zitadelle
  const pavilion = createEmptyBlueprint({
    name: 'Gelehrten-Pavillon der Zitadelle',
    description: 'Überdachter Skriptorium-Pavillon mit Buchwand und Wandlaternen.',
    category: 'citadel',
    authorName: 'Orden der Aschewacht',
  });
  pavilion.id = 'starter_scholars_pavilion';
  pavilion.metadata.visibility = 'public';
  pavilion.metadata.tags = ['citadel', 'arcane', 'scholar'];
  pavilion.blueprint.components = [
    { id: 'p1', assetId: 'part_village_extwide_brick', position: { x: -1.3, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0 }, scale: { x: 1, y: 1, z: 1 }, tint: 'stone_slate' },
    { id: 'p2', assetId: 'part_village_extwide_brick', position: { x: 1.3, y: 0, z: 0 }, rotation: { x: 0, y: Math.PI, z: 0 }, scale: { x: 1, y: 1, z: 1 }, tint: 'stone_slate' },
    { id: 'p3', assetId: 'part_prop_bookcase', position: { x: 0, y: 0, z: -0.8 }, rotation: { x: 0, y: 0, z: 0 }, scale: { x: 1.15, y: 1.15, z: 1.15 }, tint: 'wood_mahogany' },
    { id: 'p4', assetId: 'part_prop_chair', position: { x: 0, y: 0, z: 0.4 }, rotation: { x: 0, y: Math.PI, z: 0 }, scale: { x: 1, y: 1, z: 1 }, tint: 'wood_mahogany' },
    { id: 'p5', assetId: 'part_prop_wall_lantern', position: { x: -1.2, y: 1.8, z: 0.6 }, rotation: { x: 0, y: 0, z: 0 }, scale: { x: 1, y: 1, z: 1 }, tint: null },
    { id: 'p6', assetId: 'part_prop_wall_lantern', position: { x: 1.2, y: 1.8, z: 0.6 }, rotation: { x: 0, y: 0, z: 0 }, scale: { x: 1, y: 1, z: 1 }, tint: null },
    { id: 'p7', assetId: 'part_prop_banner_1', position: { x: 1.6, y: 0, z: -0.8 }, rotation: { x: 0, y: 0, z: 0 }, scale: { x: 1.2, y: 1.2, z: 1.2 }, tint: 'cloth_azure' },
  ];
  pavilion.blueprint.bounds = calculateBlueprintBounds(pavilion.blueprint.components);
  pavilion.blueprint.stats = calculateBlueprintStats(pavilion.blueprint.components);

  return [hut, pavilion];
}

export class BuildingLibraryManager {
  constructor() {
    this.blueprints = new Map(); // id -> doc
    this._loaded = false;
  }

  load() {
    if (this._loaded) return;
    this.blueprints.clear();

    // 1. Add Starter Designs
    for (const starter of createStarterBlueprints()) {
      this.blueprints.set(starter.id, starter);
    }

    // 2. Add Official Preset Master Buildings
    for (const preset of OFFICIAL_PRESET_BUILDINGS) {
      const doc = createOfficialBlueprintDoc(preset);
      this.blueprints.set(doc.id, doc);
    }

    // Load persistent official overrides
    try {
      if (typeof localStorage !== 'undefined') {
        const offRaw = localStorage.getItem(OFFICIAL_STORAGE_KEY);
        if (offRaw) {
          const offList = JSON.parse(offRaw);
          if (Array.isArray(offList)) {
            for (const obp of offList) {
              if (obp && obp.id) {
                obp.isOfficial = true;
                if (obp.metadata) {
                  obp.metadata.isOfficial = true;
                  obp.metadata.officialBadge = 'Offiziell';
                }
                this.blueprints.set(obp.id, obp);
              }
            }
          }
        }
      }
    } catch (e) {
      console.warn('[BuildingLibrary] Official storage read error:', e);
    }

    // 3. Load from Character Save
    const charBps = G.character?.customBlueprints;
    if (Array.isArray(charBps)) {
      for (const bp of charBps) {
        if (bp && bp.id && !this.isOfficial(bp)) {
          this.blueprints.set(bp.id, bp);
        }
      }
    }

    // 4. Load from LocalStorage
    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const list = JSON.parse(raw);
          if (Array.isArray(list)) {
            for (const bp of list) {
              if (bp && bp.id && !this.isOfficial(bp)) {
                this.blueprints.set(bp.id, bp);
              }
            }
          }
        }
      }
    } catch (e) {
      console.warn('[BuildingLibrary] LocalStorage read error:', e);
    }

    this._loaded = true;
  }

  saveToStorage() {
    try {
      const all = Array.from(this.blueprints.values());
      const userOnly = all.filter((b) => !b.id.startsWith('starter_') && !this.isOfficial(b));
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(userOnly));
      }
      if (G.character) {
        G.character.customBlueprints = userOnly;
        G.save?.write?.('custom_blueprint_saved');
      }
    } catch (e) {
      console.error('[BuildingLibrary] Storage save error:', e);
    }
  }

  isOfficial(idOrDoc) {
    if (!idOrDoc) return false;
    if (typeof idOrDoc === 'string') {
      if (idOrDoc.startsWith('official_')) return true;
      const bp = this.blueprints.get(idOrDoc);
      return !!(bp?.isOfficial || bp?.metadata?.isOfficial);
    }
    return !!(idOrDoc.isOfficial || idOrDoc.metadata?.isOfficial || (idOrDoc.id && idOrDoc.id.startsWith('official_')));
  }

  getOfficialBlueprints() {
    this.load();
    return Array.from(this.blueprints.values()).filter((b) => this.isOfficial(b));
  }

  saveOfficialBlueprint(doc) {
    this.load();
    if (!doc || !doc.id || !doc.blueprint) {
      return { success: false, errors: ['Ungültiger offizieller Bauplan'] };
    }
    if (!authManager.isEditor()) {
      return {
        success: false,
        errors: ['Berechtigung verweigert: Nur Administratoren und Editoren dürfen offizielle Spielgebäude verändern.'],
      };
    }

    doc.isOfficial = true;
    doc.metadata = doc.metadata || {};
    doc.metadata.isOfficial = true;
    doc.metadata.officialBadge = 'Offiziell';
    doc.metadata.updatedAt = Date.now();
    doc.metadata.authorName = doc.metadata.authorName || 'Emberwild Meisterarchitekt [Offiziell]';
    doc.blueprint.bounds = calculateBlueprintBounds(doc.blueprint.components || []);
    doc.blueprint.stats = calculateBlueprintStats(doc.blueprint.components || []);

    this.blueprints.set(doc.id, doc);

    try {
      if (typeof localStorage !== 'undefined') {
        const officialDocs = this.getOfficialBlueprints();
        localStorage.setItem(OFFICIAL_STORAGE_KEY, JSON.stringify(officialDocs));
      }
    } catch (e) {
      console.error('[BuildingLibrary] Error persisting official blueprints:', e);
    }

    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem('emberwild_last_blueprint_id', doc.id);
      } catch (e) {}
    }

    G.events?.emit('library:changed', { blueprintId: doc.id, action: 'save_official', isOfficial: true });
    G.events?.emit('official_blueprint:saved', { blueprint: doc });
    return { success: true, blueprint: doc };
  }

  getAll() {
    this.load();
    return Array.from(this.blueprints.values());
  }

  getUserBlueprints() {
    this.load();
    return Array.from(this.blueprints.values()).filter((b) => !b.id.startsWith('starter_') && !this.isOfficial(b));
  }

  getById(id) {
    this.load();
    return this.blueprints.get(id) || null;
  }

  saveBlueprint(doc) {
    this.load();
    if (!doc || !doc.id || !doc.blueprint) {
      return { success: false, errors: ['Ungültiger Bauplan'] };
    }

    // Route official blueprints to official storage
    if (this.isOfficial(doc)) {
      if (!authManager.isEditor()) {
        return {
          success: false,
          errors: ['Nur Administratoren und Editoren dürfen offizielle Bauwerke modifizieren.'],
        };
      }
      return this.saveOfficialBlueprint(doc);
    }

    const val = validateBlueprint(doc);
    if (!val.valid) {
      console.warn('[BuildingLibrary] Blueprint validation warnings:', val.errors);
    }

    doc.metadata = doc.metadata || {};
    doc.metadata.name = doc.metadata.name || 'Mein Bauplan';
    doc.metadata.updatedAt = Date.now();
    doc.blueprint.bounds = calculateBlueprintBounds(doc.blueprint.components || []);
    doc.blueprint.stats = calculateBlueprintStats(doc.blueprint.components || []);

    this.blueprints.set(doc.id, doc);
    this.saveToStorage();

    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem('emberwild_last_blueprint_id', doc.id);
      } catch (e) {}
    }

    G.events?.emit('library:changed', { blueprintId: doc.id, action: 'save' });
    return { success: true, blueprint: doc };
  }

  deleteBlueprint(id) {
    this.load();
    if (this.blueprints.has(id)) {
      this.blueprints.delete(id);
      this.saveToStorage();
      G.events?.emit('library:changed', { blueprintId: id, action: 'delete' });
      return true;
    }
    return false;
  }

  duplicateBlueprint(id) {
    this.load();
    const orig = this.getById(id);
    if (!orig) return null;

    const copy = JSON.parse(JSON.stringify(orig));
    copy.id = `cbp_${Date.now()}_${Math.floor(Math.random() * 10000).toString(36)}`;
    copy.metadata.name = `${orig.metadata.name} (Kopie)`;
    copy.metadata.createdAt = Date.now();
    copy.metadata.updatedAt = Date.now();

    this.saveBlueprint(copy);
    return copy;
  }

  importShareCode(code) {
    this.load();
    const res = deserializeFromShareCode(code);
    if (!res.success) return res;

    this.saveBlueprint(res.blueprint);
    return res;
  }

  getShareCode(id) {
    const bp = this.getById(id);
    if (!bp) return null;
    return serializeToShareCode(bp);
  }
}

const _globalLib = (typeof globalThis !== 'undefined' && globalThis.__EMBERWILD_BUILDING_LIBRARY__)
                || (typeof window !== 'undefined' && window.__EMBERWILD_BUILDING_LIBRARY__);

export const buildingLibrary = _globalLib || (() => {
  const instance = new BuildingLibraryManager();
  if (typeof globalThis !== 'undefined') globalThis.__EMBERWILD_BUILDING_LIBRARY__ = instance;
  if (typeof window !== 'undefined') window.__EMBERWILD_BUILDING_LIBRARY__ = instance;
  return instance;
})();

