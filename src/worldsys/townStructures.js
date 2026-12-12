// Manager for all movable town structures in Emberwatch (Brief §12/§16).
// Allows the player to freely reposition historical buildings, campfire, benches,
// waypoint, stash, well, notice board, merchant stall, healer hut, and houses within the walls.
// Positions persist in G.settlement.getState().buildingPositions.
import * as THREE from 'three';
import { G } from '../core/G.js';
import { cloneNode, TOWN_GLB, PROPS_GLB, FIELDS_GLB, addCollider, removeCollider, root, state } from './common.js';
import { TOWN_POIS } from '../npcs/villagerAI.js?v=81';

const PI = Math.PI;

export const TOWN_STRUCTURE_DEFS = [
  // 1. ZENTRALES RATSFEUER DER FLAMME (Lagerfeuer, 4 Bänke, Holzstapel, Feuerlichter)
  {
    id: 'town_campfire',
    name: 'Zentrales Ratsfeuer der Flamme',
    category: 'citadel',
    x: 0,
    z: 2,
    rot: 0.3,
    radius: 4.4,
    colliderRadius: 0.95, // Central fire pit only — keeps benches (r=3.6m) and warming POIs (r=2.4m) clear!
    pieces: [
      { node: 'campfire', customGlb: 'assets/models/custom/prop_hearth_campfire.glb', lx: 0, ly: 0, lz: 0, rot: 0 },
      { node: 'bench', lx: -0.2, ly: 0, lz: -3.6, rot: 0 },
      { node: 'bench', lx: -3.7, ly: 0, lz: 0.6, rot: PI / 2 },
      { node: 'bench', lx: 1.4, ly: 0, lz: 3.7, rot: PI + 0.3 },
      { node: 'bench', lx: 3.6, ly: 0, lz: -1.6, rot: -PI / 2 - 0.35 },
      { node: 'woodpile', lx: -4.6, ly: 0, lz: -4.1, rot: 0.7 },
    ],
    lights: [
      { lx: 0, ly: 2.1, lz: 0, color: 0xffa24a, intensity: 6.5, distance: 15, flicker: 0.14 },
      { lx: 0, ly: 1.1, lz: 0, color: 0xff7a2a, intensity: 2.2, distance: 5.5, flicker: 0.20 },
    ],
    flames: [
      { lx: 0, ly: 0.35, lz: 0, scale: 0.82 },
      { lx: 0.28, ly: 0.3, lz: -0.20, scale: 0.55 },
      { lx: -0.24, ly: 0.3, lz: 0.22, scale: 0.52 },
    ],
    emitters: [
      { type: 'smoke', lx: 0, ly: 1.4, lz: 0, opts: { rate: 2.2, radius: 0.4, scale: 1.1 } },
      { type: 'ember', lx: 0, ly: 0.8, lz: 0, opts: { rate: 5, radius: 0.5 } },
    ],
    isCampfire: true,
  },

  // 2. RUNEN-WEGSTEIN (Schnellreise)
  {
    id: 'town_waypoint',
    name: 'Station-Obelisk (Hallstein)',
    category: 'sanctuary',
    x: -5,
    z: 18.4,
    rot: PI / 4,
    radius: 2.0,
    pieces: [
      { node: 'waypoint_stone', customGlb: 'assets/models/custom/portal_station_obelisk.glb', lx: 0, ly: 0, lz: 0, rot: 0 },
    ],
    lights: [
      { lx: 0, ly: 2.5, lz: 0, color: 0x6ab8ff, intensity: 6.0, distance: 10, flicker: 0.03 },
    ],
    isWaypoint: true,
  },

  // 2b. GLUT-PORTAL (Teleport-Ziel für Rollen)
  {
    id: 'town_portal',
    name: 'Glut-Portal (Teleport-Ziel)',
    category: 'sanctuary',
    x: 4.5,
    z: 14.0,
    rot: 0,
    radius: 2.2,
    pieces: [
      { node: 'portal_ring', customGlb: 'assets/models/custom/portal_travel_gate.glb', lx: 0, ly: 0, lz: 0, rot: 0, scale: 1.0 },
    ],
    lights: [
      { lx: 0, ly: 2.2, lz: 0, color: 0xff6622, intensity: 6.5, distance: 9, flicker: 0.05 },
    ],
    flames: [
      { lx: 0, ly: 0.35, lz: 0, scale: 0.75, color: 0xff7722 },
    ],
    isTownPortal: true,
  },

  // 3. BUNDES-BEUTETRUHE DER FLAMME (Stash)
  {
    id: 'town_stash',
    name: 'Bundes-Beutetruhe',
    category: 'citadel',
    x: 4.1,
    z: 4.4,
    rot: -0.5,
    radius: 1.6,
    pieces: [
      { node: 'stash_chest', lx: 0, ly: 0, lz: 0, rot: 0 },
    ],
    isStash: true,
  },

  // 4. STEINERNER DORFBRUNNEN
  {
    id: 'town_well',
    name: 'Steinerner Dorfbrunnen',
    category: 'decor',
    x: -23.5,
    z: 27.4,
    rot: 0,
    radius: 2.2,
    pieces: [
      { node: 'well', lx: 0, ly: 0, lz: 0, rot: 0 },
    ],
    isWell: true,
  },

  // 5. SCHWARZES BRETT VON EMBERWATCH
  {
    id: 'town_notice_board',
    name: 'Schwarzes Brett von Hallstein',
    category: 'citadel',
    x: -4.4,
    z: -10.6,
    rot: PI / 2,
    radius: 1.8,
    pieces: [
      { node: 'notice_board', lx: 0, ly: 0, lz: 0, rot: 0 },
    ],
    isNoticeBoard: true,
  },

  // 6. MIRELAS MARKTPLATZ-KONTOR & KARREN
  {
    id: 'town_stall',
    name: 'Mirelas Marktplatz-Kontor',
    category: 'production',
    x: 8.6,
    z: -6.6,
    rot: -PI / 4,
    radius: 3.8,
    pieces: [
      { node: 'merchant_stall', lx: 0, ly: 0, lz: 0, rot: 0 },
      { node: 'merchant_cart', lx: 5.2, ly: 0, lz: 2.5, rot: -0.5 },
      { node: 'sacks', lx: -3.2, ly: 0, lz: -0.6, rot: 0.3 },
      { node: 'crate', lx: -2.7, ly: 0, lz: -1.9, rot: 0.2 },
      { node: 'barrel', lx: 2.6, ly: 0, lz: -0.6, rot: 0.5 },
      { node: 'barrels_stack', lx: 3.8, ly: 0, lz: -3.5, rot: -0.2 },
    ],
    lights: [
      { lx: 0, ly: 2.25, lz: 0, color: 0xffb764, intensity: 4.5, distance: 8, flicker: 0.1 },
    ],
    isStall: true,
  },

  // 7. ODAS KRÄUTER- & HEILERHÜTTE
  {
    id: 'town_healer',
    name: 'Odas Kräuter- & Heilerhütte',
    category: 'housing',
    x: 18,
    z: -20,
    rot: -0.35,
    radius: 4.2,
    pieces: [
      { node: 'healer_hut', lx: 0, ly: 0, lz: 0, rot: 0 },
      { node: 'candles_cluster', lx: -3.4, ly: 0, lz: 1.6, rot: 0.4 },
      { node: 'fence_town', lx: -4.8, ly: 0, lz: -2.0, rot: PI / 2 },
      { node: 'fence_town', lx: -4.8, ly: 0, lz: -6.0, rot: PI / 2 },
    ],
    lights: [
      { lx: 0, ly: 2.2, lz: 0, color: 0x9be88a, intensity: 4.5, distance: 7, flicker: 0.15 },
    ],
    flames: [
      { lx: -3.4, ly: 0.4, lz: 1.6, scale: 0.25 },
    ],
    emitters: [
      { type: 'smoke', lx: 0, ly: 2.6, lz: 0, opts: { rate: 0.8, radius: 0.2, color: 0x7fae6a } },
    ],
    isHealer: true,
  },

  // 8. DIE 9 WOHNHÄUSER VON EMBERWATCH (CITIZEN HOUSES)
  {
    id: 'town_house_1',
    name: 'Wohnhaus am Obelisk',
    category: 'housing',
    model: 'house_b',
    x: -16,
    z: 17.5,
    rot: 0,
    radius: 3.5,
    pieces: [{ node: 'house_b', lx: 0, ly: 0, lz: 0, rot: 0 }],
    lights: [{ lx: 0, ly: 2.5, lz: 0, color: 0xffcc77, intensity: 5.5, distance: 8 }],
  },
  {
    id: 'town_house_2',
    name: 'Wohnhaus an der Wohngasse',
    category: 'housing',
    model: 'house_a',
    x: -25,
    z: 17.5,
    rot: 0,
    radius: 3.2,
    pieces: [{ node: 'house_a', lx: 0, ly: 0, lz: 0, rot: 0 }],
    lights: [{ lx: 0, ly: 2.5, lz: 0, color: 0xffcc77, intensity: 5.5, distance: 8 }],
  },
  {
    id: 'town_house_3',
    name: 'Nordhaus der Wache',
    category: 'housing',
    model: 'house_a',
    x: 16.5,
    z: -38.2,
    rot: 0.05,
    radius: 3.2,
    pieces: [{ node: 'house_a', lx: 0, ly: 0, lz: 0, rot: 0 }],
    lights: [{ lx: 0, ly: 2.5, lz: 0, color: 0xffcc77, intensity: 5.5, distance: 8 }],
  },
  {
    id: 'town_house_4',
    name: 'Giebelhaus am Westende der Wohngasse',
    category: 'housing',
    model: 'house_c',
    x: -36.5,
    z: 17.5,
    rot: 0,
    radius: 3.5,
    pieces: [{ node: 'house_c', lx: 0, ly: 0, lz: 0, rot: 0 }],
    lights: [{ lx: 0, ly: 2.5, lz: 0, color: 0xffcc77, intensity: 5.5, distance: 8 }],
  },
  {
    id: 'town_house_5',
    name: 'Wohnhaus am Denkmalplatz',
    category: 'housing',
    model: 'house_a',
    x: -10,
    z: 32.5,
    rot: PI,
    radius: 3.2,
    pieces: [{ node: 'house_a', lx: 0, ly: 0, lz: 0, rot: 0 }],
    lights: [{ lx: 0, ly: 2.5, lz: 0, color: 0xffcc77, intensity: 5.5, distance: 8 }],
  },
  {
    id: 'town_house_6',
    name: 'Bauernhaus am Kornhof',
    category: 'housing',
    model: 'house_b',
    x: 37.5,
    z: 20,
    rot: -PI / 2,
    radius: 3.5,
    pieces: [{ node: 'house_b', lx: 0, ly: 0, lz: 0, rot: 0 }],
    lights: [{ lx: 0, ly: 2.5, lz: 0, color: 0xffcc77, intensity: 5.5, distance: 8 }],
  },
  {
    id: 'town_house_7',
    name: 'Zunfthaus des Ostens',
    category: 'housing',
    model: 'house_c',
    x: 36.4,
    z: -4,
    rot: -PI / 2,
    radius: 3.5,
    pieces: [{ node: 'house_c', lx: 0, ly: 0, lz: 0, rot: 0 }],
    lights: [{ lx: 0, ly: 2.5, lz: 0, color: 0xffcc77, intensity: 5.5, distance: 8 }],
  },
  {
    id: 'town_house_8',
    name: 'Krämerresidenz',
    category: 'housing',
    model: 'house_a',
    x: 36.2,
    z: -28.5,
    rot: -PI / 2,
    radius: 3.2,
    pieces: [{ node: 'house_a', lx: 0, ly: 0, lz: 0, rot: 0 }],
    lights: [{ lx: 0, ly: 2.5, lz: 0, color: 0xffcc77, intensity: 5.5, distance: 8 }],
  },
  {
    id: 'town_house_9',
    name: 'Westhaus am Schmiedehof',
    category: 'housing',
    model: 'house_a',
    x: -36.4,
    z: -10.5,
    rot: PI / 2,
    radius: 3.2,
    pieces: [{ node: 'house_a', lx: 0, ly: 0, lz: 0, rot: 0 }],
    lights: [{ lx: 0, ly: 2.5, lz: 0, color: 0xffcc77, intensity: 5.5, distance: 8 }],
  },

  // 9. RIFT-OBELISK DES SCHICKSALS
  {
    id: 'town_rift_obelisk',
    name: 'Rift-Obelisk des Schicksals',
    category: 'sanctuary',
    x: -9.5,
    z: 14.5,
    rot: PI / 4,
    radius: 2.4,
    pieces: [
      { node: 'portal_ring', customGlb: 'assets/models/custom/portal_rift_obelisk.glb', lx: 0, ly: 0, lz: 0, rot: 0, scale: 1.0 },
    ],
    lights: [
      { lx: 0, ly: 2.2, lz: 0, color: 0xaa66ff, intensity: 7.0, distance: 9, flicker: 0.08 },
    ],
    isRiftObelisk: true,
  },

  // 10. GASSEN- & DORFELEMENTE (Karren, Bänke, Feuerschalen)
  {
    id: 'town_cart_broken',
    name: 'Alter Handwerker-Karren',
    category: 'decor',
    x: -24,
    z: 38.5,
    rot: 2.4,
    radius: 1.8,
    pieces: [{ node: 'cart_broken', lx: 0, ly: 0, lz: 0, rot: 0 }],
  },
  {
    id: 'town_bench_south',
    name: 'Dorf-Rastbank Südwest',
    category: 'decor',
    x: -11.5,
    z: 25.8,
    rot: -0.6,
    radius: 1.5,
    pieces: [{ node: 'bench', lx: 0, ly: 0, lz: 0, rot: 0 }],
  },
  {
    id: 'town_brazier_gate_left',
    name: 'Tor-Feuerschale (West)',
    category: 'decor',
    x: -3.6,
    z: -40.4,
    rot: 0.5,
    radius: 1.2,
    pieces: [{ node: 'brazier', lx: 0, ly: 0, lz: 0, rot: 0, scale: 1.1 }],
    lights: [{ lx: 0, ly: 1.6, lz: 0, color: 0xffaa50, intensity: 8.5, distance: 11, flicker: 0.12 }],
    flames: [{ lx: 0, ly: 0.8, lz: 0, scale: 0.9 }],
  },
  {
    id: 'town_brazier_gate_right',
    name: 'Tor-Feuerschale (Ost)',
    category: 'decor',
    x: 3.6,
    z: -40.4,
    rot: 0.5,
    radius: 1.2,
    pieces: [{ node: 'brazier', lx: 0, ly: 0, lz: 0, rot: 0, scale: 1.1 }],
    lights: [{ lx: 0, ly: 1.6, lz: 0, color: 0xffaa50, intensity: 8.5, distance: 11, flicker: 0.12 }],
    flames: [{ lx: 0, ly: 0.8, lz: 0, scale: 0.9 }],
  },

  // 11. STRASSENLATERPEN & LEUCHTEN IN EMBERWATCH
  {
    id: 'town_lamp_1',
    name: 'Straßenlaterne (Südwest)',
    category: 'decor',
    x: -11.5,
    z: 21.8,
    rot: PI,
    radius: 1.0,
    pieces: [{ node: 'lamp_post', lx: 0, ly: 0, lz: 0, rot: 0 }],
    lights: [{ lx: 0, ly: 2.15, lz: 0, color: 0xffb764, intensity: 5.0, distance: 9 }],
  },
  {
    id: 'town_lamp_2',
    name: 'Straßenlaterne (Ost)',
    category: 'decor',
    x: 10,
    z: -11.3,
    rot: PI,
    radius: 1.0,
    pieces: [{ node: 'lamp_post', lx: 0, ly: 0, lz: 0, rot: 0 }],
    lights: [{ lx: 0, ly: 2.15, lz: 0, color: 0xffb764, intensity: 5.0, distance: 9 }],
  },
  {
    id: 'town_lamp_3',
    name: 'Nordstraßen-Laterne I',
    category: 'decor',
    x: 2.7,
    z: -26,
    rot: -PI / 2,
    radius: 1.0,
    pieces: [{ node: 'lamp_post', lx: 0, ly: 0, lz: 0, rot: 0 }],
    lights: [{ lx: 0, ly: 2.15, lz: 0, color: 0xffb764, intensity: 5.0, distance: 9 }],
  },
  {
    id: 'town_lamp_4',
    name: 'Nordstraßen-Laterne II',
    category: 'decor',
    x: -2.7,
    z: -14,
    rot: PI / 2,
    radius: 1.0,
    pieces: [{ node: 'lamp_post', lx: 0, ly: 0, lz: 0, rot: 0 }],
    lights: [{ lx: 0, ly: 2.15, lz: 0, color: 0xffb764, intensity: 5.0, distance: 9 }],
  },
  {
    id: 'town_lamp_5',
    name: 'Marktstraßen-Laterne',
    category: 'decor',
    x: 2.9,
    z: -6.5,
    rot: -PI / 2,
    radius: 1.0,
    pieces: [{ node: 'lamp_post', lx: 0, ly: 0, lz: 0, rot: 0 }],
    lights: [{ lx: 0, ly: 2.15, lz: 0, color: 0xffb764, intensity: 5.0, distance: 9 }],
  },
  {
    id: 'town_lamp_6',
    name: 'Portal-Laterne',
    category: 'decor',
    x: 4.8,
    z: 17.6,
    rot: -PI / 4,
    radius: 1.0,
    pieces: [{ node: 'lamp_post', lx: 0, ly: 0, lz: 0, rot: 0 }],
    lights: [{ lx: 0, ly: 2.15, lz: 0, color: 0xffb764, intensity: 5.0, distance: 9 }],
  },
  {
    id: 'town_lamp_7',
    name: 'Schmiedestraßen-Laterne',
    category: 'decor',
    x: -14.5,
    z: 4.8,
    rot: PI,
    radius: 1.0,
    pieces: [{ node: 'lamp_post', lx: 0, ly: 0, lz: 0, rot: 0 }],
    lights: [{ lx: 0, ly: 2.15, lz: 0, color: 0xffb764, intensity: 5.0, distance: 9 }],
  },
  {
    id: 'town_lamp_8',
    name: 'Tavernenstraßen-Laterne',
    category: 'decor',
    x: 12.5,
    z: -1.6,
    rot: 0,
    radius: 1.0,
    pieces: [{ node: 'lamp_post', lx: 0, ly: 0, lz: 0, rot: 0 }],
    lights: [{ lx: 0, ly: 2.15, lz: 0, color: 0xffb764, intensity: 5.0, distance: 9 }],
  },
  {
    id: 'town_lamp_9',
    name: 'Schmiede-Laterne',
    category: 'decor',
    x: -21,
    z: -1.4,
    rot: 0,
    radius: 1.0,
    pieces: [{ node: 'lamp_post', lx: 0, ly: 0, lz: 0, rot: 0 }],
    lights: [{ lx: 0, ly: 2.15, lz: 0, color: 0xffb764, intensity: 5.0, distance: 9 }],
  },

  // 12. BÄUME & FLORALE ZIERDE IM BURGHOF (VOLLSTÄNDIG VERSCHIEB- & PLATZIERBAR)
  {
    id: 'town_tree_nw',
    name: 'Silber-Birke (Nordwest)',
    category: 'decor',
    x: -35,
    z: -22,
    rot: 1.1,
    radius: 2.2,
    pieces: [
      { glb: 'assets/nature/BirchTree_1.gltf', node: 'scene', lx: 0, ly: 0, lz: 0, rot: 0, scale: 0.95 },
      { glb: FIELDS_GLB, node: 'grass_tuft_a', lx: 0.4, ly: 0, lz: 0.3, rot: 0.4, scale: 1.1 },
    ],
  },
  {
    id: 'town_tree_se',
    name: 'Prächtiger Gold-Ahorn (Südost)',
    category: 'decor',
    x: 33,
    z: 8,
    rot: 2.3,
    radius: 2.2,
    pieces: [
      { glb: 'assets/nature/MapleTree_1.gltf', node: 'scene', lx: 0, ly: 0, lz: 0, rot: 0, scale: 0.95 },
      { glb: FIELDS_GLB, node: 'rock_a', lx: -0.5, ly: 0, lz: 0.4, rot: 0.2, scale: 0.8 },
    ],
  },
  {
    id: 'town_tree_ne',
    name: 'Hochland-Wächterkiefer (Nordost)',
    category: 'decor',
    x: 33,
    z: -18,
    rot: 0.4,
    radius: 2.0,
    pieces: [
      { glb: 'assets/nature/Pine_1.gltf', node: 'scene', lx: 0, ly: 0, lz: 0, rot: 0, scale: 0.92 },
      { glb: FIELDS_GLB, node: 'rock_a', lx: 0.5, ly: 0, lz: 0.3, rot: 0.8, scale: 0.7 },
    ],
  },
  {
    id: 'town_tree_sw',
    name: 'Mächtige Sommer-Eiche (Südwest)',
    category: 'decor',
    x: -41,
    z: 25,
    rot: 1.8,
    radius: 2.2,
    pieces: [
      { glb: 'assets/nature/CommonTree_1.gltf', node: 'scene', lx: 0, ly: 0, lz: 0, rot: 0, scale: 0.92 },
      { glb: FIELDS_GLB, node: 'grass_tuft_b', lx: -0.4, ly: 0, lz: 0.3, rot: 0.2, scale: 1.1 },
    ],
  },
  {
    id: 'town_tree_fountain',
    name: 'Gold-Ahorn am Marktplatz',
    category: 'decor',
    x: -14,
    z: -10,
    rot: 0.7,
    radius: 2.0,
    pieces: [
      { glb: 'assets/nature/MapleTree_2.gltf', node: 'scene', lx: 0, ly: 0, lz: 0, rot: 0, scale: 0.9 },
      { glb: FIELDS_GLB, node: 'grass_tuft_a', lx: 0.3, ly: 0, lz: 0.3, rot: 0.5, scale: 1.0 },
    ],
  },
  {
    id: 'town_flowerbed_w',
    name: 'Goldenes Wildblumenbeet West',
    category: 'decor',
    x: -14,
    z: -22,
    rot: 0.5,
    radius: 1.8,
    pieces: [
      { glb: 'assets/nature/Flower_3_Group.gltf', node: 'scene', lx: 0, ly: 0, lz: 0, rot: 0, scale: 0.7 },
      { glb: FIELDS_GLB, node: 'grass_tuft_a', lx: 0.4, ly: 0, lz: -0.2, rot: 0.9, scale: 1.1 },
    ],
  },
  {
    id: 'town_flowerbed_e',
    name: 'Blaues Wildblumenbeet Ost',
    category: 'decor',
    x: 13,
    z: 19,
    rot: -0.8,
    radius: 1.8,
    pieces: [
      { glb: 'assets/nature/Flower_4_Group.gltf', node: 'scene', lx: 0, ly: 0, lz: 0, rot: 0, scale: 0.7 },
      { glb: FIELDS_GLB, node: 'grass_tuft_b', lx: 0.3, ly: 0, lz: 0.3, rot: 1.2, scale: 1.1 },
    ],
  },
  {
    id: 'town_flowerbed_n',
    name: 'Blühender Rosenstrauch Nord',
    category: 'decor',
    x: -6,
    z: -28,
    rot: 0.2,
    radius: 1.8,
    pieces: [
      { glb: 'assets/nature/Bush_Common_Flowers.gltf', node: 'scene', lx: 0, ly: 0, lz: 0, rot: 0, scale: 0.92 },
      { glb: FIELDS_GLB, node: 'grass_tuft_b', lx: 0.4, ly: 0, lz: 0.2, rot: 0.6, scale: 1.1 },
    ],
  },
  {
    id: 'town_bush_gate',
    name: 'Zierstrauch am Nordtor',
    category: 'decor',
    x: 5,
    z: -32,
    rot: 0.3,
    radius: 1.6,
    pieces: [
      { glb: 'assets/nature/Bush_Common.gltf', node: 'scene', lx: 0, ly: 0, lz: 0, rot: 0, scale: 0.88 },
    ],
  },
  {
    id: 'town_bush_market',
    name: 'Blütenbusch am Marktstand',
    category: 'decor',
    x: 22,
    z: -5,
    rot: 1.4,
    radius: 1.6,
    pieces: [
      { glb: 'assets/nature/Bush_Common_Flowers.gltf', node: 'scene', lx: 0, ly: 0, lz: 0, rot: 0, scale: 0.92 },
    ],
  },
  {
    id: 'town_bush_south',
    name: 'Dornenhecke am Südwall',
    category: 'decor',
    x: -14.5,
    z: 37,
    rot: -0.4,
    radius: 1.6,
    pieces: [
      { glb: 'assets/nature/Bush_Common.gltf', node: 'scene', lx: 0, ly: 0, lz: 0, rot: 0, scale: 0.88 },
    ],
  },

  // 13. ZUSÄTZLICHE LEBENDIGE BÄUME, BLUMEN & NATUROBJEKTE IN EMBERWATCH
  {
    id: 'town_nature_maple_1',
    name: 'Gold-Ahorn (Nord-Allee)',
    category: 'decor',
    x: -16,
    z: 10,
    rot: 0.3,
    radius: 2.0,
    pieces: [
      { glb: 'assets/nature/MapleTree_1.gltf', node: 'scene', lx: 0, ly: 0, lz: 0, rot: 0, scale: 0.92 },
    ],
  },
  {
    id: 'town_nature_birch_1',
    name: 'Silber-Birke (Ost-Promenade)',
    category: 'decor',
    x: 9.5,
    z: 19.5,
    rot: 0.8,
    radius: 2.0,
    pieces: [
      { glb: 'assets/nature/BirchTree_1.gltf', node: 'scene', lx: 0, ly: 0, lz: 0, rot: 0, scale: 0.95 },
    ],
  },
  {
    id: 'town_nature_maple_2',
    name: 'Gold-Ahorn (Süd-Tor)',
    category: 'decor',
    x: -9,
    z: -24,
    rot: 1.5,
    radius: 2.0,
    pieces: [
      { glb: 'assets/nature/MapleTree_2.gltf', node: 'scene', lx: 0, ly: 0, lz: 0, rot: 0, scale: 0.85 },
    ],
  },
  {
    id: 'town_nature_birch_2',
    name: 'Silber-Birke (Gartenviertel)',
    category: 'decor',
    x: 13.5,
    z: -8.0,
    rot: 2.1,
    radius: 2.0,
    pieces: [
      { glb: 'assets/nature/BirchTree_2.gltf', node: 'scene', lx: 0, ly: 0, lz: 0, rot: 0, scale: 0.9 },
    ],
  },
  {
    id: 'town_nature_flowers_a',
    name: 'Goldene Wildblumen (Zentrum)',
    category: 'decor',
    x: -12,
    z: 22.6,
    rot: 0.4,
    radius: 1.5,
    pieces: [
      { glb: 'assets/nature/Flower_3_Group.gltf', node: 'scene', lx: 0, ly: 0, lz: 0, rot: 0, scale: 0.75 },
    ],
  },
  {
    id: 'town_nature_flowers_b',
    name: 'Blaue Glockenblumen (Ost)',
    category: 'decor',
    x: -31,
    z: 22.4,
    rot: 1.1,
    radius: 1.5,
    pieces: [
      { glb: 'assets/nature/Flower_4_Group.gltf', node: 'scene', lx: 0, ly: 0, lz: 0, rot: 0, scale: 0.75 },
    ],
  },
  {
    id: 'town_nature_bush_flowers_1',
    name: 'Blühender Strauch (Westpfad)',
    category: 'decor',
    x: -10.8,
    z: -7.8,
    rot: 0.6,
    radius: 1.5,
    pieces: [
      { glb: 'assets/nature/Bush_Common_Flowers.gltf', node: 'scene', lx: 0, ly: 0, lz: 0, rot: 0, scale: 0.95 },
    ],
  },
  {
    id: 'town_nature_bush_flowers_2',
    name: 'Blühender Strauch (Osttor)',
    category: 'decor',
    x: 11.2,
    z: -6.8,
    rot: 1.9,
    radius: 1.5,
    pieces: [
      { glb: 'assets/nature/Bush_Common_Flowers.gltf', node: 'scene', lx: 0, ly: 0, lz: 0, rot: 0, scale: 0.95 },
    ],
  },
  {
    id: 'town_nature_clover',
    name: 'Glücksklee-Rasen (Brunnenplatz)',
    category: 'decor',
    x: -8.2,
    z: 5.8,
    rot: 0.2,
    radius: 1.5,
    pieces: [
      { glb: 'assets/nature/Clover_1.gltf', node: 'scene', lx: 0, ly: 0, lz: 0, rot: 0, scale: 0.85 },
    ],
  },
  {
    id: 'town_nature_mushroom_gold',
    name: 'Gold-Baumpilze (Alteichenstamm)',
    category: 'decor',
    x: -16.4,
    z: 9.2,
    rot: 0.7,
    radius: 1.5,
    pieces: [
      { glb: 'assets/nature/Mushroom_Laetiporus.gltf', node: 'scene', lx: 0, ly: 0, lz: 0, rot: 0, scale: 1.1 },
    ],
  },
];

export class TownStructuresManager {
  constructor() {
    this.instances = new Map(); // id -> { def, group, collider, interactHandle, lights, flames, emitters, onMove }
    this.externalDefs = new Map(); // id -> dynamic/external movable decor defs (e.g. interactiveDecor)
    this.parentGroup = null;
    this.active = false;
  }

  getStructureDef(id) {
    const base = TOWN_STRUCTURE_DEFS.find((d) => d.id === id) || this.externalDefs.get(id);
    if (!base) return null;
    const pos = G.settlement?.getState()?.buildingPositions?.[id];
    return {
      ...base,
      x: pos ? pos.x : base.x,
      z: pos ? (pos.z !== undefined ? pos.z : pos.y) : base.z,
      rot: pos?.rot !== undefined ? pos.rot : base.rot,
    };
  }

  getAll() {
    const all = [...TOWN_STRUCTURE_DEFS, ...this.externalDefs.values()];
    return all.map((d) => this.getStructureDef(d.id));
  }

  /**
   * Berechnet einen minimalen, präzisen Kollisionsradius.
   * Pflanzen (Büsche, Blumen, Farne, Klee, Pilze) und kleinere Deko-Objekte erhalten KEINE Kollision (0).
   */
  _computeMinimalColliderRadius(def) {
    if (!def) return 0;
    if (typeof def.colliderRadius === 'number') return Math.max(0, def.colliderRadius);

    const idAndPieces = [
      def.id || '',
      def.name || '',
      ...(def.pieces || []).map((p) => `${p.glb || ''} ${p.node || ''} ${p.customGlb || ''}`),
    ].join(' ');

    // 1. Pflanzen, Büsche, Blumen, Pilze, Farne, Klee -> keine Kollision
    if (/bush|flower|fern|clover|mushroom|grass|plant|herb/i.test(idAndPieces)) {
      return 0;
    }
    // 2. Bäume -> nur schmaler Baumstamm (0.32m), nicht die ganze Baumkrone
    if (/tree|birch|maple|oak|pine/i.test(idAndPieces)) {
      return 0.32;
    }
    // 3. Kleinere verstreute Deko-Objekte -> keine Kollision
    if (/lamp|bench|barrel|crate|brazier|banner|sign|notice|stash|planter|rack|dummy|sundial|vane|grindstone|arch|pergola/i.test(idAndPieces)) {
      return 0;
    }
    if (def.category === 'decor' && (def.radius || 0) <= 2.1) {
      return 0;
    }
    // 4. Große Gebäude & zentrale Bauwerke -> auf tatsächliches Minimum reduzieren
    const baseR = def.radius || 2.0;
    if (def.id === 'town_well') return 0.85;
    if (def.id === 'town_portal' || def.id === 'town_waypoint' || def.id === 'town_rift_obelisk') return 0.75;
    return Math.min(baseR * 0.56, 2.2);
  }

  /**
   * Registriert ein extern erzeugtes 3D-Objekt (z. B. aus interactiveDecor.js),
   * sodass es im Bau-Modus angeklickt, verschoben, gedreht und dauerhaft gespeichert werden kann.
   */
  registerExternalStructure({
    id,
    name,
    category = 'decor',
    x = 0,
    z = 0,
    rot = 0,
    radius = 1.2,
    colliderRadius = 0,
    group,
    interactHandle = null,
    lights = [],
    onMove = null,
  }) {
    if (!id || !group) return null;
    const baseDef = { id, name: name || id, category, x, z, rot, radius, colliderRadius };
    this.externalDefs.set(id, baseDef);
    const def = this.getStructureDef(id);

    group.position.set(def.x, 0, def.z);
    group.rotation.y = def.rot;
    group.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
        o.userData.townStructureId = id;
      }
    });

    const colR = this._computeMinimalColliderRadius(def);
    const collider = colR > 0.05 ? addCollider(def.x, def.z, colR) : null;
    if (interactHandle) {
      interactHandle.x = def.x;
      interactHandle.z = def.z;
    }
    for (const l of lights || []) {
      if (l) { l.x = def.x; l.z = def.z; }
    }
    if (onMove) onMove(def.x, def.z, def.rot);

    const inst = { def, group, collider, interactHandle, lights: lights || [], flames: [], emitters: [], onMove, isExternal: true };
    this.instances.set(id, inst);
    return def;
  }

  spawnAll(parentGroup) {
    // Externe Deko-Objekte (z. B. aus interactiveDecor.js) beim erneuten spawnAll NICHT löschen!
    this.clear(true);
    this.parentGroup = parentGroup || root();
    this.active = true;

    for (const baseDef of TOWN_STRUCTURE_DEFS) {
      this._spawnStructure(baseDef.id);
    }
  }

  _spawnStructure(id) {
    const def = this.getStructureDef(id);
    if (!def) return;

    const group = new THREE.Group();
    group.name = `town_struct_${id}`;
    group.position.set(def.x, 0, def.z);
    group.rotation.y = def.rot;
    this.parentGroup.add(group);

    const lights = [];
    const flames = [];
    const emitters = [];

    // 1. Pieces (unterstützt auch direkte customGlb-Modelle aus Blender)
    for (const p of def.pieces || []) {
      if (p.customGlb && G.assets?.loadGLB) {
        G.assets.loadGLB(p.customGlb).then((gltf) => {
          if (!gltf?.scene || !group.parent) return;
          const node = gltf.scene.clone(true);
          node.position.set(p.lx || 0, p.ly || 0, p.lz || 0);
          node.rotation.y = p.rot || 0;
          if (p.scale && p.scale !== 1) node.scale.setScalar(p.scale);
          node.traverse((o) => {
            if (o.isMesh) {
              o.castShadow = true;
              o.receiveShadow = true;
              o.userData.townStructureId = id;
            }
          });
          group.add(node);
        }).catch(() => {
          const fallback = cloneNode(p.node, TOWN_GLB);
          if (fallback && group.parent) group.add(fallback);
        });
        continue;
      }
      const glbPath = p.glb || TOWN_GLB;
      const node = cloneNode(p.node, glbPath) || cloneNode(p.node, FIELDS_GLB) || cloneNode(p.node, PROPS_GLB);
      if (node) {
        node.position.set(p.lx || 0, p.ly || 0, p.lz || 0);
        node.rotation.y = p.rot || 0;
        if (p.scale && p.scale !== 1) node.scale.setScalar(p.scale);
        node.traverse((o) => {
          if (o.isMesh) {
            o.castShadow = true;
            o.receiveShadow = true;
            o.userData.townStructureId = id;
          }
        });
        group.add(node);
      }
    }

    // 2. Lights
    for (const L of def.lights || []) {
      const pLight = new THREE.PointLight(L.color, L.intensity, L.distance, 1.8);
      pLight.position.set(L.lx || 0, L.ly || 2, L.lz || 0);
      group.add(pLight);
      lights.push(pLight);
    }

    // 3. Flame sprites (campfires, candles)
    if (def.flames && G.fx?.flame) {
      for (const f of def.flames) {
        const wx = def.x + f.lx * Math.cos(def.rot) + f.lz * Math.sin(def.rot);
        const wz = def.z - f.lx * Math.sin(def.rot) + f.lz * Math.cos(def.rot);
        // Note: global flames registered with G.fx or town runtime
      }
    }

    // 4. Minimaler Circle-Collider (Pflanzen, Büsche, Blumen & kleine Deko erhalten KEINE Kollision)
    const colR = this._computeMinimalColliderRadius(def);
    const collider = colR > 0.05 ? addCollider(def.x, def.z, colR) : null;

    // 5. Interactive Handles & Hooks
    let interactHandle = null;
    let chestLid = null;

    if (def.isStash) {
      // Find stash lid inside group
      group.traverse((o) => {
        if (o.name === 'stash_chest_lid') chestLid = o;
      });
      interactHandle = G.interact?.add?.({
        id: 'stash',
        label: 'Bundes-Beutetruhe',
        sub: 'Gemeinsame Truhe aller Helden',
        x: def.x,
        z: def.z,
        r: 1.5,
        y: 1.0,
        face: { x: def.x, z: def.z },
        lid: chestLid,
        onUse: () => {
          G.ui?.open?.('stash');
        },
      });
    } else if (def.isWaypoint) {
      interactHandle = G.interact?.add?.({
        id: 'w:town',
        label: 'Hallstein',
        sub: 'Station — Schnellreise',
        x: def.x,
        z: def.z,
        r: 1.8,
        y: 3.2,
        color: '#a8d4ff',
        onUse: () => {
          G.waypoints?.discover?.('town');
          G.ui?.open?.('waypoints', { from: 'town' });
        },
      });
      // Synchronize G.waypoints stone coordinates
      if (G.waypoints) {
        G.waypoints.defs.set('town', {
          id: 'town',
          name: 'Hallstein',
          area: 'town',
          level: 1,
          x: def.x,
          z: def.z,
        });
        const h = G.waypoints.here?.find?.((w) => w.id === 'town');
        if (h) {
          h.x = def.x;
          h.z = def.z;
          if (h.ring) h.ring.position.set(def.x, 0.06, def.z);
          if (h.handle) {
            h.handle.x = def.x;
            h.handle.z = def.z;
          }
          if (h.light) {
            h.light.x = def.x;
            h.light.z = def.z;
          }
        }
      }
    } else if (def.isWell) {
      interactHandle = G.interact?.add?.({
        id: 'town_well',
        label: 'Dorfbrunnen',
        sub: 'Quellwasser schöpfen (+Erfrischung)',
        x: def.x,
        z: def.z,
        r: 1.8,
        y: 1.4,
        onUse: () => {
          G.audio?.play?.('loot_water');
          G.ui?.toast?.('Du trinkst klares Quellwasser aus dem Brunnen. Erfrischt!', 3.0);
          if (G.combat?.player) {
            G.combat.player.hp = Math.min(G.combat.player.maxHp, G.combat.player.hp + 25);
          }
        },
      });
    } else if (def.isNoticeBoard) {
      interactHandle = G.interact?.add?.({
        id: 'town_notice_board',
        label: 'Schwarzes Brett',
        sub: 'Kunde & Gesuche von Hallstein',
        x: def.x,
        z: def.z,
        r: 1.6,
        y: 2.0,
        onUse: () => {
          G.audio?.play?.('paper_turn');
          G.ui?.toast?.('Aushang: „Verteidigt die Tore. Baut die Weiler aus. Die Glut darf niemals erlöschen!“', 4.5);
        },
      });
    } else if (def.isTownPortal) {
      interactHandle = G.interact?.add?.({
        id: 'town_portal',
        label: 'Glut-Portal',
        sub: 'Rückkehrpunkt für Teleportrollen',
        x: def.x,
        z: def.z,
        r: 1.8,
        y: 2.2,
        color: '#ff7733',
        onUse: () => {
          G.audio?.play?.('loot_magic');
          G.ui?.toast?.('Glut-Portal aktiv. Hierher führen deine Stadtportal-Rollen.', 3.0);
        },
      });
    } else if (def.isRiftObelisk) {
      interactHandle = G.interact?.add?.({
        id: 'riftObelisk',
        label: 'Rift-Obelisk',
        sub: 'Ember-Riss öffnen & Schicksal herausfordern',
        x: def.x,
        z: def.z,
        r: 1.8,
        y: 3.6,
        color: '#cdb8ff',
        onUse: () => {
          if (G.state === 'playing' && !G.ui?.isOpen?.('rift')) {
            G.audio?.play?.('ui_click');
            G.ui?.open?.('rift');
          }
        },
      });
      if (G.rift) {
        G.rift.townSpot = { x: def.x + 1.9, z: def.z + 2.3 };
      }
    }

    this.instances.set(id, {
      def,
      group,
      collider,
      interactHandle,
      chestLid,
      lights,
      flames,
      emitters,
    });

    this._updatePois(id, def.x, def.z, def.rot);
  }

  setStructurePosition(id, newX, newZ, newRot) {
    const inst = this.instances.get(id);
    const def = this.getStructureDef(id);
    if (!def) return false;

    def.x = newX;
    def.z = newZ;
    def.rot = newRot;

    // Save in settlement state
    if (G.settlement) {
      const state = G.settlement.getState();
      if (!state.buildingPositions) state.buildingPositions = {};
      state.buildingPositions[id] = { x: newX, z: newZ, rot: newRot };
      G.save?.write?.('settlement_move_town_structure');
    }

    if (inst) {
      if (inst.group) {
        inst.group.position.set(newX, 0, newZ);
        inst.group.rotation.y = newRot;
        inst.group.scale.setScalar(1.0);
        inst.group.visible = true;
        inst.group.traverse((o) => {
          o.visible = true;
        });
      }
      const colR = this._computeMinimalColliderRadius(def);
      if (colR > 0.05) {
        if (inst.collider) {
          inst.collider.x = newX;
          inst.collider.z = newZ;
          inst.collider.r = colR;
          state.colliders.add(inst.collider);
        } else {
          inst.collider = addCollider(newX, newZ, colR);
        }
      } else if (inst.collider) {
        removeCollider(inst.collider);
        inst.collider = null;
      }
      if (inst.interactHandle) {
        inst.interactHandle.x = newX;
        inst.interactHandle.z = newZ;
      }
      if (Array.isArray(inst.lights)) {
        for (const l of inst.lights) {
          if (l) { l.x = newX; l.z = newZ; }
        }
      }
      if (typeof inst.onMove === 'function') {
        inst.onMove(newX, newZ, newRot);
      }
    }

    // Special logic per structure type
    if (def.isWaypoint && G.waypoints) {
      G.waypoints.defs.set('town', {
        id: 'town',
        name: 'Hallstein',
        area: 'town',
        level: 1,
        x: newX,
        z: newZ,
      });
      const h = G.waypoints.here?.find?.((w) => w.id === 'town');
      if (h) {
        h.x = newX;
        h.z = newZ;
        if (h.ring) h.ring.position.set(newX, 0.06, newZ);
        if (h.handle) {
          h.handle.x = newX;
          h.handle.z = newZ;
        }
        if (h.light) {
          h.light.x = newX;
          h.light.z = newZ;
        }
      }
    }

    if (def.isTownPortal) {
      if (G.world?.current?.id === 'town') {
        G.world.current.portalSpot = { x: newX, z: newZ };
        if (G.world.current.built) {
          G.world.current.built.portalSpot = { x: newX, z: newZ };
        }
      }
    }

    if (def.isRiftObelisk && G.rift) {
      G.rift.townSpot = { x: newX + 1.9, z: newZ + 2.3 };
      if (G.rift.obelisk) {
        G.rift.obelisk.x = newX;
        G.rift.obelisk.z = newZ;
        if (G.rift.obelisk.handle) {
          G.rift.obelisk.handle.x = newX;
          G.rift.obelisk.handle.z = newZ;
        }
      }
      if (G.world?.current?.built) {
        G.world.current.built.riftObelisk = { x: newX, z: newZ, rot: newRot };
      }
    }

    this._updatePois(id, newX, newZ, newRot);
    return true;
  }

  _updatePois(id, x, z, rot) {
    if (!TOWN_POIS) return;

    if (id === 'town_campfire') {
      TOWN_POIS.campfire_n.x = x - 0.2 * Math.cos(rot);
      TOWN_POIS.campfire_n.z = z - 2.4 * Math.cos(rot);
      TOWN_POIS.campfire_w.x = x - 2.5 * Math.cos(rot);
      TOWN_POIS.campfire_w.z = z + 0.2;
      TOWN_POIS.campfire_s.x = x + 0.9 * Math.cos(rot);
      TOWN_POIS.campfire_s.z = z + 2.4 * Math.cos(rot);
      TOWN_POIS.campfire_e.x = x + 2.5 * Math.cos(rot);
      TOWN_POIS.campfire_e.z = z - 0.8;
      TOWN_POIS.woodpile_sq.x = x - 4.6 * Math.cos(rot);
      TOWN_POIS.woodpile_sq.z = z - 4.1;
    } else if (id === 'town_waypoint') {
      TOWN_POIS.waypoint.x = x + 1.5;
      TOWN_POIS.waypoint.z = z - 1.2;
    } else if (id === 'town_well') {
      TOWN_POIS.well.x = x;          // Schöpfplatz auf der Gassenseite (Norden) des Brunnens
      TOWN_POIS.well.z = z - 1.9;
      TOWN_POIS.well.rot = 0;
    } else if (id === 'town_notice_board') {
      TOWN_POIS.notice_board.x = x;
      TOWN_POIS.notice_board.z = z + 1.2;
    } else if (id === 'town_stall') {
      // lokale Versätze mit der Drehung des Stands (er steht auf dem Marktplatz zum Feuer gewandt)
      const c = Math.cos(rot), sn = Math.sin(rot);
      const at = (poi, lx, lz, dr) => {
        TOWN_POIS[poi].x = x + lx * c + lz * sn;
        TOWN_POIS[poi].z = z - lx * sn + lz * c;
        if (dr !== undefined) TOWN_POIS[poi].rot = rot + dr;
      };
      at('market_stall', -2.3, 1.3, 0.35);
      at('market_cart', 5.2, 2.5);
      at('market_crates', -2.7, -1.5);
    } else if (id === 'town_healer') {
      TOWN_POIS.healer_hut.x = x - 0.9;
      TOWN_POIS.healer_hut.z = z + 3.4;
      TOWN_POIS.healer_herbs.x = x - 2.8;
      TOWN_POIS.healer_herbs.z = z + 2.6;
    }
  }

  clear(keepExternal = false) {
    this.active = false;
    if (G.rift?.obelisk && this.instances.has('town_rift_obelisk')) {
      const riftInst = this.instances.get('town_rift_obelisk');
      if (G.rift.obelisk.group?.parent === riftInst.group) {
        try { G.rift.obelisk.dispose?.(); } catch (e) { /* ignore */ }
        G.rift.obelisk = null;
      }
    }
    for (const [id, inst] of Array.from(this.instances.entries())) {
      if (keepExternal && inst.isExternal) continue;
      if (inst.collider) removeCollider(inst.collider);
      if (inst.interactHandle) inst.interactHandle.remove?.();
      if (inst.group && inst.group.parent) inst.group.parent.remove(inst.group);
      this.instances.delete(id);
    }
    if (!keepExternal) {
      this.externalDefs.clear();
    }
  }
}

