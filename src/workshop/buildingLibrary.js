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
import { fillPreset } from './presetBuildings.js';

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
    description: 'Das Ratsfeuer im Herzen von Hallstein: steinerner Feuerkranz, vier Versammlungsbänke, Feuerschalen und die Banner der vier Viertel.',
  },
  {
    id: 'official_citadel_royal_forge',
    originalId: 'citadel_royal_forge',
    name: 'Königliche Esse & Waffenarsenal',
    category: 'citadel',
    description: 'Festungsschmiede mit offener Bogenfront, Doppelesse, zwei Ambossen und einem Arsenal aus Waffenständern und Schilden.',
  },
  {
    id: 'official_village_cottage',
    originalId: 'village_cottage',
    name: 'Fachwerk-Bauernhaus',
    category: 'housing',
    description: 'Zweistöckiges Fachwerkhaus auf Steinunterbau mit Stube, Feuerstelle, Treppe, zwei Schlafplätzen, Balkon und Ziegeldach.',
  },
  {
    id: 'official_manor_house',
    originalId: 'manor_house',
    name: 'Riesiges Wohnhaus I',
    category: 'housing',
    authorName: 'Corvin',
    description: 'Großes Fachwerkhaus mit Seitenflügel: Wohnhalle, Küche, Esszimmer, vier Schlafräume, Veranda, langer Balkon, Sonnenterrasse, Brunnenhof und Garten.',
  },
  {
    id: 'official_town_grand_tavern',
    originalId: 'town_grand_tavern',
    name: 'Taverne Zum Goldenen Funken',
    category: 'citadel',
    description: 'Festhalle bis unters Dach: vier Tafeln mit Bänken, zwei Kaminfeuer, Schanktheke und eine Galerie mit Gästelager.',
  },
  {
    id: 'official_town_waypoint',
    originalId: 'town_waypoint',
    name: 'Station-Obelisk von Hallstein',
    category: 'sanctuary',
    description: 'Der Stationsstein der Reisenden auf gestuftem Sockel, umgeben von Laternen und Rastbänken.',
  },
  {
    id: 'official_sanctuary_wardstone',
    originalId: 'sanctuary_wardstone',
    name: 'Glutstein des Friedens',
    category: 'sanctuary',
    description: 'Schutzstein, der neuen Boden für den Weiler beansprucht: Kerzenkreis, vier Glutschalen und ein bewachsener Torbogen.',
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
    authorName: preset.authorName || 'Emberwild Meisterarchitekt [Offiziell]',
  });
  doc.id = preset.id;
  doc.isOfficial = true;
  doc.metadata.id = preset.id;
  doc.metadata.originalId = preset.originalId || preset.id;
  doc.metadata.visibility = 'official';
  doc.metadata.isOfficial = true;
  doc.metadata.officialBadge = 'Offiziell';
  doc.metadata.tags = ['official', preset.category || 'citadel', 'master'];
  fillPreset(doc);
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
    description: 'Blockhütte auf Bruchsteinsockel mit geteertem Dach, offener Feuerstelle, Schlafplatz und eigenem Holzplatz.',
    category: 'housing',
    authorName: 'Emberwild Meisterbaumeister',
  });
  hut.id = 'starter_timber_cabin';
  hut.metadata.visibility = 'public';
  hut.metadata.tags = ['starter', 'nordic', 'wood', 'cabin'];
  fillPreset(hut);
  hut.blueprint.bounds = calculateBlueprintBounds(hut.blueprint.components);
  hut.blueprint.stats = calculateBlueprintStats(hut.blueprint.components);

  // 2. Gelehrten-Pavillon der Zitadelle
  const pavilion = createEmptyBlueprint({
    name: 'Gelehrten-Pavillon der Zitadelle',
    description: 'Offene Steinarkaden unter Kupferdach: Schreibtafel, Lesepulte, Buchwand und eine Sonnenuhr davor.',
    category: 'citadel',
    authorName: 'Orden der Glutwacht',
  });
  pavilion.id = 'starter_scholars_pavilion';
  pavilion.metadata.visibility = 'public';
  pavilion.metadata.tags = ['citadel', 'arcane', 'scholar'];
  fillPreset(pavilion);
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
              // Früher wurden alle Vorlagen mitgespeichert, sobald eine geändert war. Unveränderte kommen aus dem Spiel.
              if (obp && obp.id && (!this.blueprints.has(obp.id) || this._edited(obp))) {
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
    doc.metadata.edited = true;
    doc.metadata.authorName = doc.metadata.authorName || 'Emberwild Meisterarchitekt [Offiziell]';
    doc.blueprint.bounds = calculateBlueprintBounds(doc.blueprint.components || []);
    doc.blueprint.stats = calculateBlueprintStats(doc.blueprint.components || []);

    this.blueprints.set(doc.id, doc);

    try {
      if (typeof localStorage !== 'undefined') {
        const officialDocs = this.getOfficialBlueprints().filter((b) => this._edited(b));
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

  _edited(doc) {
    const m = doc?.metadata || {};
    return !!m.edited || (m.updatedAt || 0) - (m.createdAt || 0) > 1000;
  }

  /** Ein geändertes offizielles Bauwerk wieder so herstellen, wie das Spiel es mitbringt. */
  resetOfficial(id) {
    const preset = OFFICIAL_PRESET_BUILDINGS.map(createOfficialBlueprintDoc).find((d) => d.id === id);
    if (!preset) return false;
    this.blueprints.set(id, preset);
    try { localStorage.setItem(OFFICIAL_STORAGE_KEY, JSON.stringify(this.getOfficialBlueprints().filter((b) => this._edited(b)))); } catch (e) { console.warn('[BuildingLibrary]', e); }
    G.events?.emit('library:changed', { blueprintId: id, action: 'reset_official' });
    return true;
  }

  /** Vorlage des Spiels (offizielles Bauwerk oder Starter), die nicht verändert wurde. */
  isTemplate(id) {
    return String(id).startsWith('starter_') || (this.isOfficial(id) && !this._edited(this.getById(id)));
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
    copy.isOfficial = false;
    for (const k of ['isOfficial', 'officialBadge', 'originalId', 'edited', 'id']) delete copy.metadata[k];
    copy.metadata.visibility = 'private';
    copy.metadata.authorName = G.character?.name || 'Wanderer';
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

