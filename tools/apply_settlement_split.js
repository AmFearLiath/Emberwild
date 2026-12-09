const fs = require('fs');

const path = 'f:/Emberwild/src/worldsys/settlement.js';
let content = fs.readFileSync(path, 'utf8');
const lines = content.split('\n');

// 1. Add imports at the top
let header = lines.slice(0, 15).join('\n');
header = header.replace(
  "import { TOWN_POIS, VILLAGER_PROFILES } from '../npcs/villagerAI.js?v=9';",
  "import { TOWN_POIS, VILLAGER_PROFILES } from '../npcs/villagerAI.js?v=9';\nimport { TOWN_WORKERS } from './settlementWorkers.js?v=28';\nimport { buildConstructedPlot } from './settlementPlots.js?v=28';"
);

// 2. Remove TOWN_WORKERS definition (lines 425 to 579)
const workersStart = lines.findIndex(l => l.includes('export const TOWN_WORKERS = {'));
let workersEnd = -1;
for (let i = workersStart; i < lines.length; i++) {
  if (lines[i].startsWith('};')) { workersEnd = i; break; }
}

// 3. Remove _buildConstructedPlot definition (from line 1220 to 1509)
const plotsStart = lines.findIndex(l => l.includes('/** Helper to place a kit piece inside `plotGroup`'));
const plotsEnd = lines.findIndex(l => l.includes('/** Connect constructed buildings with Villager Utility-AI'));

console.log('workersStart:', workersStart, 'workersEnd:', workersEnd);
console.log('plotsStart:', plotsStart, 'plotsEnd:', plotsEnd);

// Splice together
const part1 = lines.slice(15, workersStart);
const part2 = lines.slice(workersEnd + 1, plotsStart);
const part3 = lines.slice(plotsEnd);

// In part2 or part1, where _buildConstructedPlot is called:
// replace `await this._buildConstructedPlot(def, level, plotGroup, record);` with `await buildConstructedPlot(def, level, plotGroup, record);`
let combined = [header, ...part1, ...part2, ...part3].join('\n');
combined = combined.replace(
  'await this._buildConstructedPlot(def, level, plotGroup, record);',
  'await buildConstructedPlot(def, level, plotGroup, record);'
);

// Re-export TOWN_WORKERS so other files importing from settlement.js don't break
combined = combined.replace(
  'export const BUILDING_DEFS = [',
  'export { TOWN_WORKERS } from \'./settlementWorkers.js?v=28\';\n\nexport const BUILDING_DEFS = ['
);

fs.writeFileSync(path, combined, 'utf8');
console.log(`settlement.js refactored: reduced from ${lines.length} to ${combined.split('\n').length} lines (saved ${lines.length - combined.split('\n').length} lines)!`);

