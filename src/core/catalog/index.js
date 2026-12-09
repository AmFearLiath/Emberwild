/**
 * Emberwild Universal Catalog & Lore System.
 * Bridges Quests, Items, Materials, Buffs, and World State Lineage.
 * Exposes questCatalogue and itemCatalogue globally under G.catalog.
 */

import { questCatalogue, STORY_ACTS, EMBERWILD_LORE_QUESTS } from './questCatalogue.js';
import { itemCatalogue, MATERIALS_CATALOG, CONSUMABLES_CATALOG, BUFFS_CATALOG } from './itemCatalogue.js';
import { npcCatalogue, DEFAULT_NPCS } from './npcCatalogue.js';
import { G } from '../G.js';

export {
  questCatalogue,
  itemCatalogue,
  npcCatalogue,
  DEFAULT_NPCS,
  STORY_ACTS,
  EMBERWILD_LORE_QUESTS,
  MATERIALS_CATALOG,
  CONSUMABLES_CATALOG,
  BUFFS_CATALOG,
};

export const catalog = {
  quests: questCatalogue,
  items: itemCatalogue,
  npcs: npcCatalogue,
};

// Global attachment for live access throughout game, admin panel, and scripts
if (typeof window !== 'undefined') {
  window.G = window.G || {};
  window.G.catalog = catalog;
}
if (G) {
  G.catalog = catalog;
}

