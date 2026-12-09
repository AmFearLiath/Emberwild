// Items facade: one import for the whole item/loot API. Suggested wiring in main.js:
//   import { itemsApi } from './items/index.js';   G.items = itemsApi;
// Then e.g. G.items.generate({ilvl, rng}), G.items.rollDrops({rank, level, …}),
// G.items.describe(item, {level}), G.items.compare(a, b), G.items.equipmentStats(equipment).

import * as gen from './itemGen.js';
import * as loot from './loot.js';
import * as tooltip from './tooltip.js';
import * as names from './names.js';
import { eliteName } from '../data/eliteNames.js';
import { BASES, BASE_BY_ID, TYPES, SLOTS, ilvlCurve } from '../data/items/bases.js';
import { AFFIXES, AFFIX_BY_ID } from '../data/items/affixes.js';
import { LEGENDARIES, LEGENDARY_BY_ID, LEGENDARY_MODS } from '../data/items/legendaries.js';
import { UNIQUES, UNIQUE_BY_ID } from '../data/items/uniques.js';
import { STATS, formatStat } from '../data/items/stats.js';

export * from './itemGen.js';
export * from './loot.js';
export { affixText, describeText, deltaText } from './tooltip.js';
export { rareName } from './names.js';

/** Plain object with every item/loot function and table (assign to G.items). */
export const itemsApi = {
  ...gen,
  ...loot,
  affixText: tooltip.affixText,
  describeText: tooltip.describeText,
  deltaText: tooltip.deltaText,
  rareName: names.rareName,
  eliteName,
  formatStat,
  data: {
    BASES, BASE_BY_ID, TYPES, SLOTS, AFFIXES, AFFIX_BY_ID, LEGENDARIES, LEGENDARY_BY_ID, LEGENDARY_MODS,
    UNIQUES, UNIQUE_BY_ID, STATS, ilvlCurve,
  },
};

export default itemsApi;
