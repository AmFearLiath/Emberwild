/**
 * tools/compile_worldmap.js
 * 
 * Emberwild Worldmap Compiler:
 * Reads Azgaar's native .map export file (downloads/assets/azgaars.map) and generates
 * the optimized, game-ready world manifest (src/data/world_manifest.json).
 */

const fs = require('fs');
const path = require('path');

const MAP_FILE = path.resolve(__dirname, '../downloads/assets/azgaars.map');
const OUT_FILE = path.resolve(__dirname, '../src/data/world_manifest.json');

console.log('[Compiler] Reading Azgaar map from:', MAP_FILE);
const raw = fs.readFileSync(MAP_FILE, 'utf8');
const lines = raw.replace(/\r\n/g, '\n').split('\n');

// 1. Header & Meta
const headerParts = lines[0].split('|');
const mapVersion = headerParts[0];
const worldSeed = headerParts[3] || '842550481';
const mapWidth = parseInt(headerParts[4], 10) || 1920;
const mapHeight = parseInt(headerParts[5], 10) || 917;

const settings = JSON.parse(lines[1]);
const biomesRaw = JSON.parse(lines[3]);
const statesRaw = JSON.parse(lines[140]);
const burgsRaw = JSON.parse(lines[141]);
const provincesRaw = JSON.parse(lines[156]);
const routesRaw = JSON.parse(lines[163]);
const l108 = lines[108] || '';
const l127 = lines[127] || '';

// 2. Active States for the Starter Realm
// State 1: Bria, State 6: Montria, State 3: Malsckenia, State 4: Swavia
const ACTIVE_STATE_IDS = new Set([1, 3, 4, 6]);

// 3. Biome Mapping
const BIOME_MAP = {
  0: { id: 'coastal_waters', nameDe: 'Küstengewässer', color: '#38537a' },
  1: { id: 'scorched_wastes', nameDe: 'Glut-Ödland', color: '#c99651' },
  2: { id: 'barren_crags', nameDe: 'Karge Felsen', color: '#918b76' },
  3: { id: 'grey_steppes', nameDe: 'Graue Steppen', color: '#b0aa82' },
  4: { id: 'grey_fields', nameDe: 'Asche-Felder', color: '#889a74' },
  5: { id: 'ember_woods', nameDe: 'Glut-Wälder', color: '#7a964a' },
  6: { id: 'dark_forest', nameDe: 'Dunkelwald', color: '#3a7246' },
  7: { id: 'whispering_groves', nameDe: 'Uralter Hain', color: '#4d8a32' },
  8: { id: 'moss_fens', nameDe: 'Moosmoore', color: '#3f6d3b' },
  9: { id: 'iron_taiga', nameDe: 'Eisen-Taiga', color: '#435838' },
  10: { id: 'cinder_tundra', nameDe: 'Asche-Tundra', color: '#706552' },
  11: { id: 'frost_peaks', nameDe: 'Frostgipfel', color: '#c0d4dc' },
  12: { id: 'blight_fen', nameDe: 'Seuchenmoor', color: '#255e37' },
};

// 12 Shrines of Emberwild
const SHRINE_TYPES = [
  { type: 'flame', nameDe: 'Schrein der Ersten Flamme', bonus: '+15% Feuer- & Waffenschaden' },
  { type: 'ash', nameDe: 'Schrein der Ewigen Asche', bonus: '+20% Asche-Resistenz & Trankeffekt' },
  { type: 'iron', nameDe: 'Schrein des Eisernen Willens', bonus: '+15% Rüstung & Blockchance' },
  { type: 'bone', nameDe: 'Schrein der Gebeine', bonus: '+1 Begleiter-Limit & Diener-Leben' },
  { type: 'wrath', nameDe: 'Schrein des Zorns', bonus: '+12% Kritische Trefferchance' },
  { type: 'frost', nameDe: 'Schrein des Frostwinds', bonus: '+15% Kälteschaden & Verlangsamung' },
  { type: 'storm', nameDe: 'Schrein der Stürme', bonus: '+10% Angriffs- & Zaubertempo' },
  { type: 'blood', nameDe: 'Schrein des Blutes', bonus: '+8% Lebensraub bei Treffern' },
  { type: 'shadow', nameDe: 'Schrein der Schatten', bonus: '+15% Ausweichchance & Schattenschaden' },
  { type: 'nature', nameDe: 'Schrein des Uralten Hains', bonus: '+25% Ernte- & Zuchtertrag' },
  { type: 'light', nameDe: 'Schrein der Morgendämmerung', bonus: '+2.5% Lebensregeneration pro Sekunde' },
  { type: 'spirit', nameDe: 'Schrein der Seelenwanderer', bonus: '+20% Manaregeneration & Zaubermacht' },
];

// Helper to extract SVG <path ... d="..."> inside a specific group tag in line 127
function getGroupPaths(groupId) {
  const marker = `id="${groupId}"`;
  const start = l127.indexOf(marker);
  if (start === -1) return [];
  const end = l127.indexOf('</g>', start);
  const snippet = l127.slice(start, end !== -1 ? end : start + 300000);
  
  const paths = [];
  const pathRe = /<path\s+[^>]*\bd="([^"]+)"/g;
  let match;
  while ((match = pathRe.exec(snippet)) !== null) {
    paths.push(match[1]);
  }
  return paths;
}

// 4. Process Burgs
const burgMap = new Map();
const validBurgs = burgsRaw.filter(b => b && b.name);
validBurgs.forEach(b => {
  burgMap.set(b.i, {
    id: b.i,
    name: b.name,
    stateId: b.state,
    population: Math.round((b.population || 5) * 1000),
    x: Number((b.x || 0).toFixed(1)),
    y: Number((b.y || 0).toFixed(1)),
    isCapital: !!b.capital,
    hasPort: !!b.port,
    citadel: !!b.citadel,
    walls: !!b.walls,
    type: b.type || 'City',
  });
});

// 5. Process States
const validStates = statesRaw.filter(s => s && s.name && s.name !== 'Neutrals');
const statesOut = validStates.map(s => {
  const isActive = ACTIVE_STATE_IDS.has(s.i);
  const capitalBurg = burgMap.get(s.capital);
  return {
    id: s.i,
    code: `state_${s.i}`,
    name: s.name,
    fullName: s.fullName || s.name,
    color: s.color || '#888888',
    active: isActive,
    status: isActive ? 'active' : 'shrouded',
    capital: capitalBurg || null,
  };
});
const stateById = new Map(statesOut.map(s => [s.id, s]));

// Reference Capital for Starter Realm Distance (Steresch in Malsckenia)
const STARTER_CENTER = { x: 475.48, y: 356.78 };

// 6. Process Provinces
const validProvinces = provincesRaw.filter(p => p && p.name);
console.log(`[Compiler] Processing ${validProvinces.length} provinces across ${statesOut.length} states...`);

const provincesOut = validProvinces.map((p) => {
  const state = stateById.get(p.state) || { id: p.state, name: 'Wildnis', active: false };
  const isActive = state.active;

  const px = Number((p.pole && p.pole[0] ? p.pole[0] : 0).toFixed(1));
  const py = Number((p.pole && p.pole[1] ? p.pole[1] : 0).toFixed(1));

  // Distance to starter hub
  const dist = Math.hypot(px - STARTER_CENTER.x, py - STARTER_CENTER.y);
  
  // Danger level 1..5
  let dangerLevel = 1;
  if (!isActive) {
    dangerLevel = 5;
  } else if (dist < 180) {
    dangerLevel = 1; // Beginner / Emberwatch hinterland
  } else if (dist < 340) {
    dangerLevel = 2; // Guarded frontiers
  } else if (dist < 520) {
    dangerLevel = 3; // Wild borderlands
  } else {
    dangerLevel = 4; // High-risk frontier
  }

  // Assign Biome based on coordinates and index
  const biomeIdx = (p.i * 7 + Math.floor(px / 100)) % 13;
  const biome = BIOME_MAP[biomeIdx] || BIOME_MAP[4];

  // Assign Shrine
  const shrineDef = SHRINE_TYPES[(p.i - 1) % SHRINE_TYPES.length];
  const shrine = {
    id: `shrine_p${p.i}`,
    type: shrineDef.type,
    name: `${shrineDef.nameDe} von ${p.name}`,
    bonus: shrineDef.bonus,
    state: p.i === 1 ? 'cleansed' : 'corrupted',
    level: p.i === 1 ? 2 : 1,
  };

  // Capital/Burg in province
  const burg = p.burg ? (burgMap.get(p.burg) || null) : null;

  // Resource Nodes based on biome & danger
  const resourceNodes = {
    timberCamps: 1 + (p.i % 3),
    stoneQuarries: 1 + ((p.i + 1) % 3),
    ironMines: dangerLevel >= 2 ? (1 + (p.i % 2)) : 0,
    ancientGroves: dangerLevel >= 3 ? 1 : 0,
    fertileSoilPlots: biome.id === 'grey_fields' || biome.id === 'ember_woods' ? 3 : 1,
  };

  // Upkeep tribute (Dokument 08 - Frage 3.1)
  const upkeep = {
    gold: 15 + dangerLevel * 10,
    wood: 25 + dangerLevel * 15,
    stone: 20 + dangerLevel * 10,
    grain: 30 + dangerLevel * 15,
  };

  return {
    id: p.i,
    code: `prov_${p.i}`,
    name: p.name,
    fullName: p.fullName || `${p.name} ${p.formName || 'Baronie'}`,
    form: p.formName || 'Baronie',
    stateId: p.state,
    stateName: state.name,
    status: isActive ? 'active' : 'shrouded',
    color: p.color || state.color || '#7c684c',
    pole: [px, py],
    dangerLevel,
    biome: biome.id,
    biomeName: biome.nameDe,
    shrine,
    burg,
    resources: resourceNodes,
    upkeep,
    controllingGuildId: p.i === 1 ? 'guild_emberwatch' : null,
    controllingGuildName: p.i === 1 ? 'Glutwacht-Orden' : null,
  };
});

// 7. Extract Major Routes
const routesOut = routesRaw.filter(r => r && r.points && r.points.length > 1).map(r => ({
  id: r.i,
  group: r.group || 'roads',
  name: r.name || 'Handelsstraße',
  points: r.points.map(pt => [Number(pt[0].toFixed(1)), Number(pt[1].toFixed(1))]),
}));

// 8. Extract Real SVG Vectors
console.log('[Compiler] Extracting vector geometry from SVG layers...');

// 8.1 Landmass from featurePaths (Line 108)
const landmassPaths = [];
const featureRe = /<path\s+[^>]*\bd="([^"]+)"/g;
let fm;
while ((fm = featureRe.exec(l108)) !== null) {
  landmassPaths.push(fm[1]);
}
console.log(`[Compiler] Found ${landmassPaths.length} landmass & island features.`);
const landmassJoined = landmassPaths.join(' ');

// 8.2 State borders, Province borders, Roads, Trails, Searoutes, Rivers from Line 127
const stateBordersList = getGroupPaths('stateBorders');
const provinceBordersList = getGroupPaths('provinceBorders');
const roadsList = getGroupPaths('roads');
const trailsList = getGroupPaths('trails');
const searoutesList = getGroupPaths('searoutes');
const riversList = getGroupPaths('rivers');

// 8.3 State body territories (statesBody polygon fills)
const statesBodyStart = l127.indexOf('id="statesBody"');
const statesBodyEnd = l127.indexOf('<g id="statesHalo"');
const statesBodySnippet = l127.slice(statesBodyStart, statesBodyEnd !== -1 ? statesBodyEnd : statesBodyStart + 300000);

const statesBody = [];
const allStatePathsRe = /<path\s+([^>]+)>/g;
let spMatch;
while ((spMatch = allStatePathsRe.exec(statesBodySnippet)) !== null) {
  const attrs = spMatch[1];
  const idM = attrs.match(/id="state(\d+)"/);
  const fillM = attrs.match(/fill="([^"]+)"/);
  const dM = attrs.match(/d="([^"]+)"/);
  if (idM && fillM && dM && fillM[1] !== 'none') {
    const sId = parseInt(idM[1], 10);
    const stateDef = stateById.get(sId);
    statesBody.push({
      stateId: sId,
      stateName: stateDef ? stateDef.name : `Reich ${sId}`,
      active: ACTIVE_STATE_IDS.has(sId),
      fill: fillM[1],
      d: dM[1],
    });
  }
}

const stateBordersJoined = stateBordersList.join(' ');
const provinceBordersJoined = provinceBordersList.join(' ');
const roadsJoined = roadsList.join(' ');
const trailsJoined = trailsList.join(' ');
const searoutesJoined = searoutesList.join(' ');
const riversJoined = riversList.join(' ');

console.log(`[Compiler] Vectors extracted:
- Landmass path length: ${landmassJoined.length.toLocaleString()} chars
- State borders length: ${stateBordersJoined.length.toLocaleString()} chars
- State bodies count: ${statesBody.length} territories
- Province borders length: ${provinceBordersJoined.length.toLocaleString()} chars
- Roads length: ${roadsJoined.length.toLocaleString()} chars
- Trails length: ${trailsJoined.length.toLocaleString()} chars
- Searoutes length: ${searoutesJoined.length.toLocaleString()} chars
- Rivers length: ${riversJoined.length.toLocaleString()} chars`);

// 9. Build Complete Manifest Object
const manifest = {
  meta: {
    title: 'Aethelgard – Die Aschelande',
    version: '1.0.0',
    mapVersion,
    worldSeed,
    dimensions: {
      width: mapWidth,
      height: mapHeight,
    },
    counts: {
      totalProvinces: provincesOut.length,
      activeProvinces: provincesOut.filter(p => p.status === 'active').length,
      shroudedProvinces: provincesOut.filter(p => p.status === 'shrouded').length,
      totalStates: statesOut.length,
      activeStates: statesOut.filter(s => s.active).length,
      totalBurgs: validBurgs.length,
      totalRoutes: routesOut.length,
    },
    starterProvinceId: 1, // Bulay / Emberwatch hinterland
    starterStateId: 1,    // Bria
    starterCoordinates: [386, 150],
  },
  states: statesOut,
  provinces: provincesOut,
  routes: routesOut,
  vectors: {
    landmass: landmassJoined,
    statesBody,
    stateBorders: stateBordersJoined,
    provinceBorders: provinceBordersJoined,
    roads: roadsJoined,
    trails: trailsJoined,
    searoutes: searoutesJoined,
    rivers: riversJoined,
  },
};

// Write out JSON
console.log('[Compiler] Writing world manifest to:', OUT_FILE);
fs.writeFileSync(OUT_FILE, JSON.stringify(manifest, null, 2), 'utf8');

const stat = fs.statSync(OUT_FILE);
console.log(`[Compiler] SUCCESS: world_manifest.json created! Size: ${(stat.size / 1024).toFixed(1)} KB`);
