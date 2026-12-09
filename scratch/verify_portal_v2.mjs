import { itemCatalogue } from '../src/core/catalog/itemCatalogue.js';
import { questCatalogue } from '../src/core/catalog/questCatalogue.js';
import { npcCatalogue } from '../src/core/catalog/npcCatalogue.js';
import { VaelithWeatherFX } from '../src/portal/vaelithWeatherFX.js';
import { VaelithWikiController, RARITY_META } from '../src/portal/vaelithWiki.js';
import { VAELITH_WORLD_ZONES } from '../src/portal/vaelithWorldZones.js';

const allItems = itemCatalogue.getAll();
const allRecipes = itemCatalogue.getRecipes();
const legacyCheck = itemCatalogue.get('mat_scrap');
const legacySword = itemCatalogue.get('rusty_sword');

console.log('=== VAELITH PORTAL & DATABASE VERIFICATION ===');
console.log('Total canonical items in getAll():', allItems.length);
console.log('Total recipes:', allRecipes.length);
console.log('Legacy alias lookup (mat_scrap -> canonical):', legacyCheck?.id, legacyCheck?.name);
console.log('Legacy fallback lookup (rusty_sword):', legacySword?.id, legacySword?.isLegacyFallback);
console.log('Any legacy fallback polluting getAll():', allItems.some(x => x.isLegacyFallback));
console.log('Categories:', itemCatalogue.getCategories());
console.log('Subcategories count:', itemCatalogue.getSubcategories().length);
console.log('Rarity grades R1-R6 counts:', Object.keys(RARITY_META).map(r => `${r}:${itemCatalogue.getByRarity(r).length}`).join(', '));
console.log('Total Quests:', questCatalogue.getAll().length);
console.log('Total NPCs:', npcCatalogue.getAll().length);
console.log('Total World Zones:', VAELITH_WORLD_ZONES.length);

if (allItems.length < 1100) {
  throw new Error('Expected 1100+ items in primary catalog!');
}
if (allItems.some(x => x.isLegacyFallback)) {
  throw new Error('Legacy fallback items must not appear in getAll()!');
}
console.log('ALL CHECKS PASSED SUCCESSFULLY!');

