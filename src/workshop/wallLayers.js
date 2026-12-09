// ============================================================================
// EMBERENGINE WORKSHOP — MULTI-LAYER WALL SYSTEM & TEMPLATES
// ----------------------------------------------------------------------------
// Enables procedural multi-layer walls in the CAD Designer:
// - Stacked horizontal layers (e.g. stone plinth at bottom, cornice at top)
// - Vertical layer groups (e.g. layers 2-10 arranged as vertical timber slats)
// - Configurable height, depth offset (Vorsprung/Rücksprung), and UV rotation (0° / 90°)
// - Persistence as reusable templates (Vorlagen).
// ============================================================================

export const LAYER_TYPES = {
  HORIZONTAL: 'horizontal',
  VERTICAL_GROUP: 'vertical_group'
};

export const BUILTIN_WALL_PRESETS = [
  {
    id: 'preset_nordic_manor',
    name: 'Nordisches Herrenhaus (Werkstein + Vertikallamellen)',
    wallWidth: 4.0,
    totalHeight: 3.2,
    wallThickness: 0.28,
    isBuiltin: true,
    layers: [
      {
        id: 'layer_1_base',
        name: 'Ebene 1: Steinsockel (Horizontal)',
        type: LAYER_TYPES.HORIZONTAL,
        height: 0.8,
        depthOffset: 0.04, // 4cm Vorsprung
        materialKey: 'poly_cobblestone_large_01',
        color: '#ffffff',
        uvRotation: 0 // Horizontal
      },
      {
        id: 'layer_2_mid',
        name: 'Ebene 2-9: Vertikale Holzlamellen (8 Segmente)',
        type: LAYER_TYPES.VERTICAL_GROUP,
        height: 2.0,
        subdivisionCount: 8,
        depthOffset: 0.0,
        materialKey: 'poly_medieval_wooden_door',
        color: '#c49a6c',
        uvRotation: 90 // Vertikal gedreht
      },
      {
        id: 'layer_3_top',
        name: 'Ebene 10: Deckbalken (Horizontal)',
        type: LAYER_TYPES.HORIZONTAL,
        height: 0.4,
        depthOffset: 0.03, // 3cm Gesims
        materialKey: 'poly_wood_planks_grey',
        color: '#ffffff',
        uvRotation: 0 // Horizontal
      }
    ]
  },
  {
    id: 'preset_castle_rampart',
    name: 'Festungsmauer (Quaderstein + Putzband + Zinnenkrone)',
    wallWidth: 4.0,
    totalHeight: 3.4,
    wallThickness: 0.36,
    isBuiltin: true,
    layers: [
      {
        id: 'layer_1_base',
        name: 'Ebene 1: Massives Werksteinfundament',
        type: LAYER_TYPES.HORIZONTAL,
        height: 1.2,
        depthOffset: 0.06,
        materialKey: 'poly_castle_brick_02',
        color: '#ffffff',
        uvRotation: 0
      },
      {
        id: 'layer_2_mid',
        name: 'Ebene 2: Verputzte Wehrbrüstung',
        type: LAYER_TYPES.HORIZONTAL,
        height: 1.6,
        depthOffset: 0.0,
        materialKey: 'poly_plaster_grey_04',
        color: '#ded4c5',
        uvRotation: 0
      },
      {
        id: 'layer_3_top',
        name: 'Ebene 3: Wehrgang-Kragstein',
        type: LAYER_TYPES.HORIZONTAL,
        height: 0.6,
        depthOffset: 0.08,
        materialKey: 'poly_castle_brick_02',
        color: '#ffffff',
        uvRotation: 0
      }
    ]
  },
  {
    id: 'preset_half_timbered',
    name: 'Aschwild-Fachwerk (Bruchstein + Eichenständer)',
    wallWidth: 4.0,
    totalHeight: 3.0,
    wallThickness: 0.26,
    isBuiltin: true,
    layers: [
      {
        id: 'layer_1_base',
        name: 'Ebene 1: Moosiger Bruchsteinsockel',
        type: LAYER_TYPES.HORIZONTAL,
        height: 0.6,
        depthOffset: 0.04,
        materialKey: 'poly_rustic_stone_wall',
        color: '#ffffff',
        uvRotation: 0
      },
      {
        id: 'layer_2_mid',
        name: 'Ebene 2-7: Vertikale Fachwerk-Ständer (6 Felder)',
        type: LAYER_TYPES.VERTICAL_GROUP,
        height: 2.0,
        subdivisionCount: 6,
        depthOffset: 0.01,
        materialKey: 'poly_medieval_wooden_door',
        color: '#a8794c',
        uvRotation: 90
      },
      {
        id: 'layer_3_top',
        name: 'Ebene 8: Rähmholz / Traufbalken',
        type: LAYER_TYPES.HORIZONTAL,
        height: 0.4,
        depthOffset: 0.02,
        materialKey: 'poly_wood_planks_grey',
        color: '#ffffff',
        uvRotation: 0
      }
    ]
  }
];

const STORAGE_KEY = 'emberwild_custom_wall_templates';

export class WallLayerManager {
  /**
   * Loads all available wall templates (built-in + user created).
   * @returns {Array<Object>}
   */
  static getAllTemplates() {
    let custom = [];
    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) custom = JSON.parse(raw);
      }
    } catch (_) {}

    return [...BUILTIN_WALL_PRESETS, ...(Array.isArray(custom) ? custom : [])];
  }

  /**
   * Saves a custom wall template into storage.
   * @param {Object} template
   * @returns {boolean}
   */
  static saveTemplate(template) {
    if (!template || !template.name) return false;

    const all = this.getAllTemplates().filter((t) => !t.isBuiltin && t.id !== template.id);
    const doc = {
      ...template,
      id: template.id || `custom_wall_${Date.now()}`,
      isBuiltin: false,
      updatedAt: Date.now()
    };
    all.push(doc);

    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
      }
      return doc;
    } catch (e) {
      console.warn('[WallLayerManager] Failed to save wall template:', e);
      return false;
    }
  }

  /**
   * Deletes a custom template by id.
   * @param {string} id
   * @returns {boolean}
   */
  static deleteTemplate(id) {
    const custom = this.getAllTemplates().filter((t) => !t.isBuiltin && t.id !== id);
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(custom));
      }
      return true;
    } catch (_) {
      return false;
    }
  }

  /**
   * Calculates total height of a wall template.
   * @param {Object} template
   * @returns {number}
   */
  static calculateTotalHeight(template) {
    if (!template?.layers) return 3.0;
    const raw = template.layers.reduce((sum, layer) => sum + (Number(layer.height) || 0), 0);
    return +raw.toFixed(2);
  }

  /**
   * Creates an empty template skeleton ready for customization.
   */
  static createDefaultTemplate(name = 'Neue Wand-Vorlage') {
    return {
      id: `custom_wall_${Date.now()}`,
      name,
      wallWidth: 4.0,
      wallThickness: 0.28,
      layers: [
        {
          id: `layer_${Date.now()}_1`,
          name: 'Ebene 1: Sockel (Unten)',
          type: LAYER_TYPES.HORIZONTAL,
          height: 0.8,
          depthOffset: 0.04,
          materialKey: 'poly_cobblestone_large_01',
          color: '#ffffff',
          uvRotation: 0
        },
        {
          id: `layer_${Date.now()}_2`,
          name: 'Ebene 2: Wandfeld (Mitte)',
          type: LAYER_TYPES.HORIZONTAL,
          height: 1.8,
          depthOffset: 0.0,
          materialKey: 'poly_plaster_grey_04',
          color: '#ffffff',
          uvRotation: 0
        },
        {
          id: `layer_${Date.now()}_3`,
          name: 'Ebene 3: Abschluss (Oben)',
          type: LAYER_TYPES.HORIZONTAL,
          height: 0.4,
          depthOffset: 0.02,
          materialKey: 'poly_wood_planks_grey',
          color: '#ffffff',
          uvRotation: 0
        }
      ]
    };
  }
}
