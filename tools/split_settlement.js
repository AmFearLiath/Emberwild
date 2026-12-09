const fs = require('fs');

const content = fs.readFileSync('f:/Emberwild/src/worldsys/settlement.js', 'utf8');
const lines = content.split('\n');

// 1. Extract settlementWorkers.js
const workerLines = lines.slice(425, 579);
fs.writeFileSync('f:/Emberwild/src/worldsys/settlementWorkers.js', workerLines.join('\n') + '\n', 'utf8');
console.log('settlementWorkers.js written:', workerLines.length, 'lines.');

// 2. Extract settlementPlots.js (lines 1220 to 1509)
const plotLines = [
  "import * as THREE from 'three';",
  "import { G } from '../core/G.js';",
  "import { cloneNode, PROPS_GLB, TOWN_GLB } from './common.js';",
  "export const FIELDS_GLB = 'assets/models/env_fields.glb';",
  "",
  "/** Helper to place a kit piece inside `plotGroup` in local coordinates. */",
  "export function putPiece(plotGroup, glbPath, pieceName, lx = 0, lz = 0, rot = 0, scale = 1, ly = 0) {",
  "  const node = cloneNode(pieceName, glbPath);",
  "  if (!node) {",
  "    console.warn('[settlement] piece not found:', pieceName, glbPath);",
  "    return null;",
  "  }",
  "  node.position.set(lx, ly, lz);",
  "  node.rotation.y = rot;",
  "  if (scale !== 1) node.scale.setScalar(scale);",
  "  node.traverse((o) => {",
  "    if (o.isMesh) {",
  "      o.castShadow = true;",
  "      o.receiveShadow = true;",
  "    }",
  "  });",
  "  plotGroup.add(node);",
  "  return node;",
  "}",
  "",
  "/** Helper to place a nature `.gltf` asset inside `plotGroup` in local coordinates. */",
  "export async function putNature(plotGroup, assetId, lx, lz, scale = 1, rot = 0) {",
  "  if (!G.nature) return null;",
  "  const obj = await G.nature.spawnAsset(assetId, lx, lz, { local: true, scale, rot });",
  "  if (obj) plotGroup.add(obj);",
  "  return obj;",
  "}",
  "",
  "/** Construct the multi-part 3D architecture for each of the 9 buildings at Tier 1, 2, or 3. */",
  "export async function buildConstructedPlot(def, level, plotGroup, record) {",
  "  // Cobblestone foundation patch",
  "  putPiece(plotGroup, TOWN_GLB, 'ground_cobble_patch', 0, 0, 0, 1.25);",
  "",
  "  // Warm, atmospheric building light",
  "  const lightCol = def.id === 'druid_sanctuary' ? 0x66ffaa : (def.id === 'ember_monument' ? 0xffd877 : 0xffa855);",
  "  const ptLight = new THREE.PointLight(lightCol, 5 + level * 2, 9 + level * 2, 1.8);",
  "  ptLight.position.set(0, 2.4, 0.6);",
  "  plotGroup.add(ptLight);",
  "",
  "  switch (def.id) {",
  ...lines.slice(1260, 1509)
];

// In plotLines, replace this._putPiece with putPiece and this._putNature with putNature
const processedPlotLines = plotLines.map(line => {
  return line.replace(/this\._putPiece/g, 'putPiece').replace(/this\._putNature/g, 'putNature');
});

fs.writeFileSync('f:/Emberwild/src/worldsys/settlementPlots.js', processedPlotLines.join('\n') + '\n', 'utf8');
console.log('settlementPlots.js written:', processedPlotLines.length, 'lines.');

