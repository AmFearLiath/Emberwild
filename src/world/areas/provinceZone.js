/**
 * src/world/areas/provinceZone.js
 * 
 * Emberwild Dynamic Provincial Zone Generator (On-Demand 2.5D World).
 * Generates an explorable 180×180m wilderness zone for any active province on Ardun:
 * - Biome-adaptive terrain, palette & atmosphere across all 13 macro biomes.
 * - Procedural sector placement deterministically seeded by province ID & geography.
 * - Central Provincial Sanctuary around the province's node (crystal of the weave), guardian pillars & braziers.
 * - Dynamic POIs: Outpost Camp with localized Commander NPC, Stone & Iron Quarry with dungeon entrance,
 *   ancient Chapel Ruins, and abandoned Farmstead.
 * - Border Waystone for returning to Emberwatch or planning next expeditions.
 * - Dynamic NavGrid, roads, minimap, and danger-scaled wildlife/monsters.
 */

import * as THREE from 'three';
import { G } from '../../core/G.js';
import { NavGrid } from '../nav.js';
import { SplatPainter, buildGround, buildSky, makeNoise2D, smoothstep } from '../terrain.js';
import { loadKit, cloneNode, PROPS_GLB, TOWN_GLB } from '../../worldsys/common.js';
import { getProvinceCommander } from '../../quests/provinceQuests.js?v=2';
import { nameProvince, stateName } from '../../data/worldNames.js';
import { provinceNode, setNodeState, nodeStateLabel } from '../../data/provinceNodes.js';
import { buildNode, startSurge } from '../../quests/act2.js?v=10';
import { buildVillage, roadGapIn } from '../village.js';
import { spawnVillagers, registerCommander } from '../villageFolk.js?v=2';
import { houseCount } from '../../data/villagers.js';
import { ensureProvinceProfile, provinceTierLabel } from '../provinceProfile.js';

const FIELDS_GLB = 'assets/models/env_fields.glb';
const TAU = Math.PI * 2;

// Biome-specific color palettes and lighting moods across all 13 macro biomes
export const BIOME_PALETTES = {
  ember_woods: {
    fog: 0x362c20, fogDensity: 0.009,
    hemiSky: 0xa8b898, hemiGround: 0x483a2c, hemiIntensity: 2.3,
    moon: 0xffe6bc, moonIntensity: 4.2, moonDir: [-0.55, 0.65, 0.55],
    skyMoonDir: [-0.55, 0.65, 0.55],
    moonColor: 0xffe6bc,
    ash: { density: 0.45, color: 0xbaa484, opacity: 0.55, emberDensity: 0.35, emberColor: 0xffa040 },
    tints: { grass: 0xf2fae4, dirt: 0xfcf4ea, road: 0xf6f0e6, ash: 0xf2f4f8 },
    meadow: { dryRoot: 0x2a2416, dryTip: 0xa08a45, dryAlt: 0xbd8538 },
    exposure: 1.12,
    grading: { exposure: 1.12, contrast: 1.12, saturation: 0.95, lift: [0.01, 0.01, 0.012], gamma: [1.0, 1.0, 1.0], gain: [1.02, 1.0, 0.98], tint: 0xfff6ec, vignette: 0.35, grain: 0.03 }
  },
  dark_forest: {
    fog: 0x263430, fogDensity: 0.009,
    hemiSky: 0x90b8a4, hemiGround: 0x323c34, hemiIntensity: 2.3,
    moon: 0xc8f0d8, moonIntensity: 4.3, moonDir: [-0.5, 0.68, 0.52],
    skyMoonDir: [-0.5, 0.68, 0.52],
    moonColor: 0xc8f0d8,
    ash: { density: 0.4, color: 0x98a8a0, opacity: 0.5, emberDensity: 0.15, emberColor: 0x88e0a0 },
    tints: { grass: 0xd4eed8, dirt: 0xe2ece0, road: 0xe6eae2, ash: 0xedf0ec },
    meadow: { dryRoot: 0x141d12, dryTip: 0x4f6d3c, dryAlt: 0x74834a, cover: 0.9 },
    exposure: 1.14,
    grading: { exposure: 1.14, contrast: 1.12, saturation: 0.94, lift: [0.01, 0.012, 0.01], gamma: [1.0, 1.0, 1.0], gain: [0.98, 1.02, 0.99], tint: 0xecf6f0, vignette: 0.35, grain: 0.03 }
  },
  whispering_groves: {
    fog: 0x3a3224, fogDensity: 0.0085,
    hemiSky: 0xc0b488, hemiGround: 0x483c2a, hemiIntensity: 2.35,
    moon: 0xfff0c8, moonIntensity: 4.4, moonDir: [-0.54, 0.66, 0.52],
    skyMoonDir: [-0.54, 0.66, 0.52],
    moonColor: 0xfff0c8,
    ash: { density: 0.38, color: 0xc8b894, opacity: 0.5, emberDensity: 0.28, emberColor: 0xffc050 },
    tints: { grass: 0xf6f2d8, dirt: 0xfaf4e4, road: 0xf8f2e8, ash: 0xf6f4ee },
    meadow: { dryRoot: 0x20270f, dryTip: 0x848f40, dryAlt: 0xbda548, flowers: 2.2 },
    exposure: 1.12,
    grading: { exposure: 1.12, contrast: 1.1, saturation: 0.95, lift: [0.01, 0.01, 0.008], gamma: [1.0, 1.0, 1.0], gain: [1.02, 1.01, 0.98], tint: 0xfff8ec, vignette: 0.35, grain: 0.03 }
  },
  barren_crags: {
    fog: 0x343840, fogDensity: 0.009,
    hemiSky: 0xa0b4c8, hemiGround: 0x3c3834, hemiIntensity: 2.2,
    moon: 0xd8e8fc, moonIntensity: 4.0, moonDir: [-0.6, 0.6, 0.5],
    skyMoonDir: [-0.6, 0.6, 0.5],
    moonColor: 0xd8e8fc,
    ash: { density: 0.4, color: 0xa0a8b0, opacity: 0.5, emberDensity: 0.15, emberColor: 0xe0a060 },
    tints: { grass: 0xebf2e4, dirt: 0xf6f2ec, road: 0xf4f2f0, ash: 0xf0f2f6 },
    meadow: { dryRoot: 0x23241d, dryTip: 0x7d7f5c, dryAlt: 0x9c9468, cover: 0.72, height: 0.75 },
    exposure: 1.1,
    grading: { exposure: 1.1, contrast: 1.14, saturation: 0.92, lift: [0.008, 0.008, 0.01], gamma: [1.0, 1.0, 1.0], gain: [1.0, 1.0, 1.0], tint: 0xf4f6fa, vignette: 0.35, grain: 0.03 }
  },
  scorched_wastes: {
    fog: 0x3e2c26, fogDensity: 0.0095,
    hemiSky: 0xc29880, hemiGround: 0x4e3428, hemiIntensity: 2.4,
    moon: 0xffd8b0, moonIntensity: 4.4, moonDir: [-0.55, 0.65, 0.53],
    skyMoonDir: [-0.55, 0.65, 0.53],
    moonColor: 0xffd8b0,
    ash: { density: 0.55, color: 0x8a6458, opacity: 0.6, emberDensity: 0.45, emberColor: 0xff7722 },
    tints: { grass: 0xfae6cc, dirt: 0xfceee0, road: 0xf8eae0, ash: 0xf8f0ea },
    meadow: { dryRoot: 0x2a1c12, dryTip: 0x8f6a3c, dryAlt: 0xa5632f, cover: 0.55, height: 0.7, flowers: 0.3 },
    exposure: 1.12,
    grading: { exposure: 1.12, contrast: 1.15, saturation: 0.94, lift: [0.012, 0.008, 0.008], gamma: [1.0, 1.0, 1.0], gain: [1.03, 0.99, 0.97], tint: 0xfff4ec, vignette: 0.35, grain: 0.03 }
  },
  cinder_tundra: {
    fog: 0x384250, fogDensity: 0.009,
    hemiSky: 0xb0cce8, hemiGround: 0x36404c, hemiIntensity: 2.4,
    moon: 0xdcf0ff, moonIntensity: 4.4, moonDir: [-0.5, 0.7, 0.5],
    skyMoonDir: [-0.5, 0.7, 0.5],
    moonColor: 0xdcf0ff,
    ash: { density: 0.5, color: 0xe4eef8, opacity: 0.6, emberDensity: 0.1, emberColor: 0x88ccff },
    tints: { grass: 0xe8f0f4, dirt: 0xf2f4f8, road: 0xf4f6fa, ash: 0xf8fafe },
    meadow: { dryRoot: 0x24262a, dryTip: 0x868b86, dryAlt: 0xa39c88, cover: 0.62, height: 0.7, flowers: 0.3 },
    exposure: 1.15,
    grading: { exposure: 1.15, contrast: 1.1, saturation: 0.92, lift: [0.01, 0.012, 0.015], gamma: [1.0, 1.0, 1.02], gain: [0.98, 1.0, 1.02], tint: 0xf2f8ff, vignette: 0.35, grain: 0.03 }
  },
  frost_peaks: {
    fog: 0x323c4c, fogDensity: 0.0085,
    hemiSky: 0xbcd8f4, hemiGround: 0x323a46, hemiIntensity: 2.45,
    moon: 0xe6f4ff, moonIntensity: 4.5, moonDir: [-0.48, 0.72, 0.5],
    skyMoonDir: [-0.48, 0.72, 0.5],
    moonColor: 0xe6f4ff,
    ash: { density: 0.45, color: 0xeef4fc, opacity: 0.65, emberDensity: 0.08, emberColor: 0xaaddff },
    tints: { grass: 0xe6f0f8, dirt: 0xeef4fa, road: 0xf0f6fc, ash: 0xfafcff },
    meadow: { dryRoot: 0x323a42, dryTip: 0x8497a2, dryAlt: 0xabbcc6, cover: 0.62, height: 0.7, flowers: 0.2 },
    exposure: 1.16,
    grading: { exposure: 1.16, contrast: 1.12, saturation: 0.9, lift: [0.01, 0.012, 0.016], gamma: [1.0, 1.0, 1.02], gain: [0.97, 1.0, 1.03], tint: 0xf4faff, vignette: 0.35, grain: 0.03 }
  },
  iron_taiga: {
    fog: 0x343e3c, fogDensity: 0.009,
    hemiSky: 0xa4c0b4, hemiGround: 0x343c36, hemiIntensity: 2.3,
    moon: 0xd8eee4, moonIntensity: 4.2, moonDir: [-0.52, 0.68, 0.52],
    skyMoonDir: [-0.52, 0.68, 0.52],
    moonColor: 0xd8eee4,
    ash: { density: 0.42, color: 0xbcd0c8, opacity: 0.55, emberDensity: 0.12, emberColor: 0x88d4aa },
    tints: { grass: 0xdceade, dirt: 0xe8eee6, road: 0xeef2ec, ash: 0xf4f6f2 },
    meadow: { dryRoot: 0x182018, dryTip: 0x5f7550, dryAlt: 0x86895a },
    exposure: 1.12,
    grading: { exposure: 1.12, contrast: 1.12, saturation: 0.93, lift: [0.01, 0.012, 0.01], gamma: [1.0, 1.0, 1.0], gain: [0.99, 1.02, 0.99], tint: 0xf0f8f4, vignette: 0.35, grain: 0.03 }
  },
  blight_fen: {
    fog: 0x2e382a, fogDensity: 0.010,
    hemiSky: 0x9cb488, hemiGround: 0x323c28, hemiIntensity: 2.25,
    moon: 0xd8f2cc, moonIntensity: 4.1, moonDir: [-0.52, 0.66, 0.54],
    skyMoonDir: [-0.52, 0.66, 0.54],
    moonColor: 0xd8f2cc,
    ash: { density: 0.5, color: 0x90a884, opacity: 0.6, emberDensity: 0.18, emberColor: 0xa0e060 },
    tints: { grass: 0xdeeed0, dirt: 0xe4ece0, road: 0xeaece4, ash: 0xf0f4ec },
    meadow: { dryRoot: 0x1a2011, dryTip: 0x66753a, dryAlt: 0x8a8438, cover: 0.85 },
    exposure: 1.12,
    grading: { exposure: 1.12, contrast: 1.14, saturation: 0.94, lift: [0.01, 0.014, 0.008], gamma: [1.0, 1.0, 1.0], gain: [0.98, 1.03, 0.97], tint: 0xf2f8ec, vignette: 0.35, grain: 0.03 }
  },
  moss_fens: {
    fog: 0x2c362a, fogDensity: 0.0095,
    hemiSky: 0xa0b88c, hemiGround: 0x343e2c, hemiIntensity: 2.3,
    moon: 0xdcf4d0, moonIntensity: 4.2, moonDir: [-0.52, 0.66, 0.54],
    skyMoonDir: [-0.52, 0.66, 0.54],
    moonColor: 0xdcf4d0,
    ash: { density: 0.45, color: 0x94aa88, opacity: 0.55, emberDensity: 0.15, emberColor: 0xb0e870 },
    tints: { grass: 0xe0f0d4, dirt: 0xe6eee2, road: 0xecf0e8, ash: 0xf2f6ee },
    meadow: { dryRoot: 0x15230f, dryTip: 0x5d8038, dryAlt: 0x8fa043, flowers: 1.6 },
    exposure: 1.13,
    grading: { exposure: 1.13, contrast: 1.12, saturation: 0.94, lift: [0.01, 0.014, 0.009], gamma: [1.0, 1.0, 1.0], gain: [0.99, 1.02, 0.98], tint: 0xf4f8ee, vignette: 0.35, grain: 0.03 }
  },
  coastal_waters: {
    fog: 0x2a3844, fogDensity: 0.0085,
    hemiSky: 0x94bed8, hemiGround: 0x2c3c46, hemiIntensity: 2.35,
    moon: 0xd0f2ff, moonIntensity: 4.4, moonDir: [-0.48, 0.7, 0.52],
    skyMoonDir: [-0.48, 0.7, 0.52],
    moonColor: 0xd0f2ff,
    ash: { density: 0.4, color: 0x98b8c8, opacity: 0.5, emberDensity: 0.1, emberColor: 0x66ccff },
    tints: { grass: 0xdcf2f4, dirt: 0xe8f2f6, road: 0xeaf4f8, ash: 0xf2f8fa },
    meadow: { dryRoot: 0x1c2a22, dryTip: 0x6f9468, dryAlt: 0xa9b676 },
    exposure: 1.14,
    grading: { exposure: 1.14, contrast: 1.12, saturation: 0.92, lift: [0.008, 0.012, 0.015], gamma: [1.0, 1.0, 1.01], gain: [0.97, 1.01, 1.02], tint: 0xf0f8fc, vignette: 0.35, grain: 0.03 }
  },
  grey_steppes: {
    fog: 0x36363a, fogDensity: 0.009,
    hemiSky: 0xa8b4c0, hemiGround: 0x403a34, hemiIntensity: 2.3,
    moon: 0xdde6f0, moonIntensity: 4.1, moonDir: [-0.56, 0.64, 0.56],
    skyMoonDir: [-0.56, 0.64, 0.56],
    moonColor: 0xdde6f0,
    ash: { density: 0.44, color: 0xb2b2aa, opacity: 0.55, emberDensity: 0.2, emberColor: 0xffa450 },
    tints: { grass: 0xf0f4e6, dirt: 0xf6f2ea, road: 0xf2eee6, ash: 0xf0f2f6 },
    meadow: { dryRoot: 0x26271f, dryTip: 0x95926c, dryAlt: 0xb7a674, height: 1.12 },
    exposure: 1.12,
    grading: { exposure: 1.12, contrast: 1.12, saturation: 0.93, lift: [0.01, 0.01, 0.01], gamma: [1.0, 1.0, 1.0], gain: [1.0, 1.0, 0.99], tint: 0xfff6ec, vignette: 0.35, grain: 0.03 }
  },
  default: {
    fog: 0x343438, fogDensity: 0.009,
    hemiSky: 0xa2b2c2, hemiGround: 0x403830, hemiIntensity: 2.3,
    moon: 0xdbe4f0, moonIntensity: 4.1, moonDir: [-0.58, 0.62, 0.6],
    skyMoonDir: [-0.58, 0.62, 0.6],
    moonColor: 0xdbe4f0,
    ash: { density: 0.45, color: 0xb8b8b0, opacity: 0.55, emberDensity: 0.22, emberColor: 0xff9a40 },
    tints: { grass: 0xf0f6e6, dirt: 0xf8f4ec, road: 0xf4f0e8, ash: 0xf2f4f8 },
    meadow: {},
    exposure: 1.12,
    grading: { exposure: 1.12, contrast: 1.12, saturation: 0.94, lift: [0.01, 0.01, 0.01], gamma: [1.0, 1.0, 1.0], gain: [1.01, 1.0, 0.99], tint: 0xfff6ec, vignette: 0.35, grain: 0.03 }
  }
};

export default {
  id: 'province',
  name: 'Provinz-Zone',
  subtitle: 'Die Weiten von Ardun',
  music: 'town',
  ambience: 'town',
  footstep: 'dirt',
  safe: false,

  palette: BIOME_PALETTES.default,

  async build(ctx) {
    const province = ctx.province || G.playerZone || G.character?.playerZone || {
      id: 1,
      name: 'Bulay',
      form: 'Barony',
      stateId: 1,
      biome: 'cinder_tundra',
      dangerLevel: 2,
      shrine: { type: 'flame' },
      resources: { timberCamps: 2, stoneQuarries: 3, ironMines: 2 }
    };
    nameProvince(province);   // Namensschicht, auch für Provinzen aus älteren Spielständen
    const profile = ensureProvinceProfile(province);
    province.profile = profile;
    const node = provinceNode(province);   // der Knoten der Provinz (ersetzt den Schrein der ersten Fassung)
    G.playerZone = province;
    if (G.character) {
      G.character.playerZone = province;
      G.save?.write?.('character');
    }

    // 0. Unique Outpost Commander & Area Theme
    const commander = getProvinceCommander(province);
    province.commander = commander;

    const lang = (G.i18n?.locale || G.lang || 'de').startsWith('en') ? 'en' : 'de';
    this.name = province.fullName || province.name;
    this.subtitle = `${province.stateName} · ${provinceTierLabel(profile, lang)} · Gefahr: ${'★'.repeat(province.dangerLevel || 1)}`;
    const pal = BIOME_PALETTES[province.biome] || BIOME_PALETTES.default;
    this.palette = pal;

    // Load necessary asset kits
    await Promise.all([
      loadKit(PROPS_GLB),
      loadKit(FIELDS_GLB),
      loadKit(TOWN_GLB),
    ]);

    const SIZE = 210;
    const MIN = -SIZE / 2;
    const group = ctx.group;
    const rng = ctx.rng;

    // 1. Navigation Grid & Playable Circular Boundary (Radius 88 m: Platz für das Dorf)
    const nav = new NavGrid({ minX: MIN, minZ: MIN, maxX: -MIN, maxZ: -MIN, cell: 0.5 });
    const BOUNDARY_R = 88;
    const VILLAGE_R = 60;   // Abstand des Dorfes vom Heiligtum
    const boundaryPts = [];
    const NUM_PTS = 44;
    for (let i = 0; i < NUM_PTS; i++) {
      const a = (i / NUM_PTS) * Math.PI * 2;
      boundaryPts.push({ x: Math.cos(a) * BOUNDARY_R, z: Math.sin(a) * BOUNDARY_R });
    }
    nav.keepInsidePolygon(boundaryPts);

    // 2. Procedural POI Locations around Sanctuary (0, 0)
    // Deterministic angle derived from province RNG
    const baseAngle = rng.next() * TAU;
    const aCamp = baseAngle + (rng.next() - 0.5) * 0.25;
    const aMine = baseAngle + Math.PI * 0.5 + (rng.next() - 0.5) * 0.25;
    const aRuins = baseAngle + Math.PI + (rng.next() - 0.5) * 0.25;
    const aFarm = baseAngle + Math.PI * 1.5 + (rng.next() - 0.5) * 0.25;
    const aWaystone = baseAngle + Math.PI * 0.25 + (rng.next() - 0.5) * 0.2;

    const rCamp = 38 + rng.next() * 5;
    const rMine = 40 + rng.next() * 5;
    const rRuins = 42 + rng.next() * 5;
    const rFarm = 38 + rng.next() * 5;
    const rWaystone = 30 + rng.next() * 4;

    const campPos = { x: Math.round(Math.cos(aCamp) * rCamp), z: Math.round(Math.sin(aCamp) * rCamp) };
    const minePos = { x: Math.round(Math.cos(aMine) * rMine), z: Math.round(Math.sin(aMine) * rMine) };
    const ruinsPos = { x: Math.round(Math.cos(aRuins) * rRuins), z: Math.round(Math.sin(aRuins) * rRuins) };
    const farmPos = { x: Math.round(Math.cos(aFarm) * rFarm), z: Math.round(Math.sin(aFarm) * rFarm) };
    const waystonePos = { x: Math.round(Math.cos(aWaystone) * rWaystone), z: Math.round(Math.sin(aWaystone) * rWaystone) };
    const champPos = { x: Math.round(Math.cos(baseAngle + Math.PI * 0.75) * 36), z: Math.round(Math.sin(baseAngle + Math.PI * 0.75) * 36) };
    // Das Dorf (Hauptort der Provinz) liegt zwischen Gehöft und Holzfällerlager, weiter draußen
    const aVillage = baseAngle + Math.PI * 1.75 + (rng.next() - 0.5) * 0.15;
    const villagePos = { x: Math.round(Math.cos(aVillage) * VILLAGE_R), z: Math.round(Math.sin(aVillage) * VILLAGE_R) };

    // Jeder Ort dreht seine Vorderseite (lokal +Z) zur Mitte: von dort kommt sein Weg, dort bleibt alles frei.
    // F.x.at(lx, lz) → Weltpunkt, F.x.box/circle sperren das Navigationsgitter im gedrehten Rahmen.
    const frame = (pos) => {
      const a = Math.atan2(-pos.x, -pos.z), c = Math.cos(a), sn = Math.sin(a);
      const at = (lx, lz) => ({ x: pos.x + lx * c + lz * sn, z: pos.z - lx * sn + lz * c });
      return {
        a, at,
        box: (lx, lz, hw, hd, rot = 0) => { const w = at(lx, lz); nav.blockBox(w.x, w.z, hw, hd, rot + a); },
        circle: (lx, lz, r) => { const w = at(lx, lz); nav.blockCircle(w.x, w.z, r); },
      };
    };
    const F = { camp: frame(campPos), mine: frame(minePos), ruins: frame(ruinsPos), farm: frame(farmPos), waystone: frame(waystonePos) };

    const villageLights = [];

    // 3. Terrain & Splat Painter with Dynamic Roads
    const splat = new SplatPainter(256, MIN, MIN, SIZE);
    const noise2D = makeNoise2D(rng);

    // Center Sanctuary Courtyard (Clear round stone plaza)
    splat.circle(2, 0, 0, 14, 0.95, 0.3);
    splat.circle(1, 0, 0, 18, 0.8, 0.4);

    // Wege vom Heiligtum (0, 0) zu jedem Ort. Sie enden vor dem Ort (auf seinem freien Vorplatz), nie in einem Gebäude.
    // roads merkt sich jeden Weg: Bäume, Fackeln und Dorf halten davon Abstand (roadGap), am Ende prüft
    // checkRoads, dass jeder Weg begehbar geblieben ist.
    const roads = [];
    const makeRoad = (dest, width = 3.6, stop = 8) => {
      const L = Math.hypot(dest.x, dest.z) || 1;
      const end = { x: dest.x * (1 - stop / L), z: dest.z * (1 - stop / L) };
      const mid = {
        x: end.x * 0.5 + (rng.next() - 0.5) * 5,
        z: end.z * 0.5 + (rng.next() - 0.5) * 5
      };
      // Beginn am Rand des Heiligtum-Platzes (r 9): innen steht der Knoten mit Säulen und Becken, der Platz ist frei
      const eL = Math.hypot(end.x, end.z) || 1;
      const pts = [{ x: (end.x / eL) * 9, z: (end.z / eL) * 9 }, mid, end];
      splat.polyline(2, pts, width, 1.2, 0.95);
      roads.push({ pts, w: width });
      return pts;
    };

    makeRoad(campPos, 4.0);
    makeRoad(minePos, 4.0);
    makeRoad(ruinsPos, 3.6);
    makeRoad(farmPos, 3.6);
    makeRoad(waystonePos, 4.2, 0);
    const roadGap = (x, z) => roadGapIn(roads, x, z);

    // Das Dorf: Weg vom Heiligtum bis zur Einfahrt, dann Straßen, Platz, Häuser, Felder (world/village.js)
    const vLen = Math.hypot(villagePos.x, villagePos.z) || 1;
    makeRoad({ x: villagePos.x * (1 - 27 / vLen), z: villagePos.z * (1 - 27 / vLen) }, 4.0, 0);
    const houses = profile.houses || houseCount(province);
    const awayFrom = [[0, 0, 22], [campPos.x, campPos.z, 16], [minePos.x, minePos.z, 17], [ruinsPos.x, ruinsPos.z, 16],
      [farmPos.x, farmPos.z, 15], [waystonePos.x, waystonePos.z, 10], [champPos.x, champPos.z, 9]];
    let village = null;
    try {
      village = buildVillage({
        group, nav, splat, rng, center: villagePos, toward: { x: 0, z: 0 }, roads, houses, lights: villageLights, profile,
        free: (x, z) => Math.hypot(x, z) < BOUNDARY_R - 4 && awayFrom.every(([ax, az, ar]) => Math.hypot(x - ax, z - az) > ar),
      });
    } catch (e) { console.error('[province] village', e); }

    // Camps Dirt Cleared Circles
    splat.circle(1, campPos.x, campPos.z, 14, 0.9, 0.3);
    splat.circle(1, minePos.x, minePos.z, 14, 0.9, 0.3);
    splat.circle(1, ruinsPos.x, ruinsPos.z, 12, 0.85, 0.3);
    splat.circle(1, farmPos.x, farmPos.z, 12, 0.85, 0.3);
    splat.circle(1, waystonePos.x, waystonePos.z, 10, 0.85, 0.3);

    // Organic wild grass fields across the province
    splat.fill(0, (x, z) => {
      const dCenter = Math.hypot(x, z);
      if (dCenter < 14) return 0;
      if (Math.hypot(x - campPos.x, z - campPos.z) < 12) return 0;
      if (Math.hypot(x - minePos.x, z - minePos.z) < 12) return 0;
      if (Math.hypot(x - ruinsPos.x, z - ruinsPos.z) < 10) return 0;
      if (Math.hypot(x - farmPos.x, z - farmPos.z) < 10) return 0;
      if (Math.hypot(x - villagePos.x, z - villagePos.z) < 20) return 0;
      const n = noise2D(x * 0.04, z * 0.04);
      return smoothstep(0.35, 0.7, n) * 0.85;
    });

    // 100% flat playable terrain: all movement, decals, spell rings & actors sit flush on y = 0
    const heightFn = () => 0;

    // Build Ground Mesh with Biome Tints
    const ground = buildGround({
      minX: MIN,
      minZ: MIN,
      size: SIZE,
      segments: 170,
      splat,
      height: heightFn,
      tints: pal.tints,
      tile: 4,
      meadow: pal.meadow,
    });
    group.add(ground);

    // Impassable Cliff Wall Ring along the outer perimeter
    for (let i = 0; i < 52; i++) {
      const a = (i / 52) * Math.PI * 2;
      const cx = Math.cos(a) * (BOUNDARY_R + 1.2);
      const cz = Math.sin(a) * (BOUNDARY_R + 1.2);
      const cliff = cloneNode(i % 2 === 0 ? 'cliff_rock_a' : 'cliff_rock_b', FIELDS_GLB);
      if (cliff) {
        cliff.scale.set(2.4, 2.5, 2.4);
        cliff.position.set(cx, 0, cz);
        cliff.rotation.y = a + Math.PI / 2;
        group.add(cliff);
      }
    }

    // Sky Dome
    const sky = buildSky({
      horizon: pal.fog || 0x2b2d32,
      zenith: 0x080b12,
      moonDir: pal.skyMoonDir || pal.moonDir || [-0.55, 0.65, 0.55],
      moonColor: pal.moonColor || 0xdfe6ff,
    });
    if (sky) group.add(sky);

    // 4. Central Provincial Sanctuary (at 0, 0)
    const sanctuaryGroup = new THREE.Group();
    sanctuaryGroup.position.set(0, 0, 0);
    group.add(sanctuaryGroup);

    // 4.1 Stone Plaza Foundations
    for (let k = 0; k < 2; k++) {
      const cobble = cloneNode('ground_cobble_patch', TOWN_GLB);
      if (cobble) {
        cobble.scale.set(1.8, 1.0, 1.8);
        cobble.rotation.y = k * (Math.PI / 2);
        cobble.position.set(0, 0.02 + k * 0.01, 0);
        sanctuaryGroup.add(cobble);
      }
    }

    // 4.2 Der Knoten der Provinz: Steinsockel, Kristall, Lichtring (wie die Knoten aus Akt II); gebrochen = schief
    //     gesprungener Kristall mit Splittern am Boden
    const nodeV = buildNode(sanctuaryGroup, 0, 0, 'provinceNode', node.type);
    await nodeV.ready;
    nodeV.group.scale.setScalar(1.35);
    nav.blockCircle(0, 0, 1.4);
    const shards = [];
    if (node.state === 'broken') {
      nodeV.crystal.rotation.z = 0.42;
      for (let k = 0; k < 4; k++) {
        const sh = new THREE.Mesh(new THREE.OctahedronGeometry(0.16 + (k % 2) * 0.06, 0), nodeV.crystal.material);
        const a = k * 1.7 + 0.4;
        sh.position.set(Math.cos(a) * 0.95, 0.12, Math.sin(a) * 0.95);
        sh.rotation.set(a, a * 0.7, 0.9);
        nodeV.group.add(sh); shards.push(sh);
      }
    }
    // gefesselt: zwei Steinreifen um den Kristall, die beim Klingen fallen
    const bands = [];
    if (node.state !== 'ringing') {
      const bandMat = new THREE.MeshStandardMaterial({ color: 0x4a4843, roughness: 0.9 });
      for (const [y, tilt] of [[1.25, 0.25], [1.75, -0.3]]) {
        const b = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.07, 6, 18), bandMat);
        b.position.y = y; b.rotation.set(Math.PI / 2 + tilt, 0, tilt);
        nodeV.group.add(b); bands.push(b);
      }
    }

    // 4.4 Four Carved Guardian Pillars around the Plaza
    const pillarCoords = [
      [-4.5, -4.5], [4.5, -4.5],
      [-4.5, 4.5], [4.5, 4.5]
    ];
    for (const [px, pz] of pillarCoords) {
      const pillar = cloneNode('wayside_shrine', FIELDS_GLB);
      if (pillar) {
        pillar.scale.set(1.2, 1.2, 1.2);
        pillar.position.set(px, 0, pz);
        sanctuaryGroup.add(pillar);
        nav.blockCircle(px, pz, 1.2);
      }
    }

    // 4.5 Temple Ruins Wall curving behind the altar
    for (const side of [-1, 1]) {
      const wall = cloneNode('ruin_wall_a', FIELDS_GLB);
      if (wall) {
        wall.scale.set(0.9, 1.1, 0.95);
        wall.position.set(side * 3.8, 0, -3.2);
        wall.rotation.y = side * 0.45;
        sanctuaryGroup.add(wall);
        nav.blockCircle(side * 3.8, -3.2, 1.5);
      }
    }

    // 4.6 Sanctuary Entrance Braziers
    for (const bx of [-3.2, 3.2]) {
      const brazier = cloneNode('brazier', PROPS_GLB);
      if (brazier) {
        brazier.position.set(bx, 0, 3.5);
        sanctuaryGroup.add(brazier);
        nav.blockCircle(bx, 3.5, 0.8);
      }
    }

    // 5. POI 1: Expeditions-Vorposten & Holzfäller-Camp (Timber Camp at campPos)
    const timberGroup = new THREE.Group();
    timberGroup.position.set(campPos.x, 0, campPos.z);
    timberGroup.rotation.y = F.camp.a;   // Vorderseite (lokal +Z) zur Mitte, von dort kommt der Weg
    group.add(timberGroup);

    const cabin = cloneNode('house_b', TOWN_GLB) || cloneNode('farmhouse_ruin_a', FIELDS_GLB);
    if (cabin) {
      cabin.scale.set(0.9, 0.9, 0.9);
      cabin.position.set(0, 0, -4);
      cabin.rotation.y = 0.3;
      timberGroup.add(cabin);
      F.camp.box(0, -4, 4.6, 3.8, 0.3);
    }

    const workerHut = cloneNode('healer_hut', TOWN_GLB);
    if (workerHut) {
      workerHut.scale.set(0.85, 0.85, 0.85);
      workerHut.position.set(-8, 0, 2);
      workerHut.rotation.y = -0.4;
      timberGroup.add(workerHut);
      F.camp.box(-8, 2, 3.8, 3.2, -0.4);
    }

    const watchtower = cloneNode('town_wall_tower', TOWN_GLB);
    if (watchtower) {
      watchtower.scale.set(0.85, 0.85, 0.85);
      watchtower.position.set(7, 0, 4);
      timberGroup.add(watchtower);
      F.camp.box(7, 4, 2.4, 2.4, 0);
    }

    const campFire = cloneNode('campfire', TOWN_GLB);
    if (campFire) {
      campFire.position.set(0, 0, 2);
      timberGroup.add(campFire);
      F.camp.circle(0, 2, 1.4);
    }

    const woodpile = cloneNode('woodpile', TOWN_GLB);
    if (woodpile) {
      woodpile.scale.set(1.3, 1.3, 1.3);
      woodpile.position.set(-4.5, 0, 6);
      timberGroup.add(woodpile);
      F.camp.box(-4.5, 6, 1.1, 0.8, 0);
    }

    const barrels = cloneNode('barrels_stack', TOWN_GLB);
    if (barrels) {
      barrels.scale.set(1.1, 1.1, 1.1);
      barrels.position.set(4, 0, -1);
      timberGroup.add(barrels);
      F.camp.circle(4, -1, 1.6);
    }

    for (let pz of [-8, 8]) {
      const palisade = cloneNode('palisade_straight', TOWN_GLB);
      if (palisade) {
        palisade.position.set(-12, 0, pz);
        palisade.rotation.y = Math.PI / 2;
        timberGroup.add(palisade);
        F.camp.box(-12, pz, 1.2, 3.2, 0);
      }
    }

    // 6. POI 2: Steinbruch & Erzgrube (Stone & Iron Quarry at minePos)
    const quarryGroup = new THREE.Group();
    quarryGroup.position.set(minePos.x, 0, minePos.z);
    quarryGroup.rotation.y = F.mine.a;   // Vorderseite (lokal +Z) zur Mitte, von dort kommt der Weg
    group.add(quarryGroup);

    // Mine Shaft Facade
    const mineEntrance = cloneNode('crypt_entrance', FIELDS_GLB) || cloneNode('ruin_wall_a', FIELDS_GLB);
    if (mineEntrance) {
      mineEntrance.scale.set(1.15, 1.15, 1.15);
      mineEntrance.position.set(2, 0, -6);
      mineEntrance.rotation.y = 0;
      quarryGroup.add(mineEntrance);
      F.mine.box(4, -7.8, 5.2, 1.8, 0);
      F.mine.box(1.8, -5.8, 1.2, 2.0, 0);
      F.mine.box(6.2, -5.8, 1.2, 2.0, 0);
    }

    const brokenCart = cloneNode('cart_broken', FIELDS_GLB);
    if (brokenCart) {
      brokenCart.position.set(-6, 0, 4);
      brokenCart.rotation.y = 0.6;
      quarryGroup.add(brokenCart);
      F.mine.box(-6, 4, 2.0, 1.5, 0.6);
    }

    const crate = cloneNode('crate', PROPS_GLB);
    if (crate) {
      crate.position.set(6, 0, 2);
      quarryGroup.add(crate);
      F.mine.circle(6, 2, 1.2);
    }

    const quarryCliffsOffsets = [
      { id: 'cliff_rock_a', dx: 2, dz: -11, sx: 2.2, sz: 2.2, rot: 0 },
      { id: 'cliff_rock_b', dx: -4, dz: -9, sx: 1.8, sz: 1.8, rot: 0.8 },
      { id: 'cliff_rock_a', dx: 8, dz: -9, sx: 1.8, sz: 1.8, rot: -0.6 },
      { id: 'cliff_rock_b', dx: 11, dz: -2, sx: 1.9, sz: 1.9, rot: 1.5 },
      { id: 'cliff_rock_a', dx: -9, dz: 0, sx: 1.7, sz: 1.7, rot: -1.2 },
    ];
    for (const c of quarryCliffsOffsets) {
      const rock = cloneNode(c.id, FIELDS_GLB);
      if (rock) {
        rock.scale.set(c.sx, 2.0, c.sz);
        rock.position.set(c.dx, 0, c.dz);
        rock.rotation.y = c.rot;
        quarryGroup.add(rock);
        F.mine.circle(c.dx, c.dz, 2.4);
      }
    }

    // 7. POI 3: Verfallener Außenposten & Kapelle (Ruins at ruinsPos)
    const outpostGroup = new THREE.Group();
    outpostGroup.position.set(ruinsPos.x, 0, ruinsPos.z);
    outpostGroup.rotation.y = F.ruins.a;   // Vorderseite (lokal +Z) zur Mitte, von dort kommt der Weg
    group.add(outpostGroup);

    const chapelTower = cloneNode('chapel_tower', FIELDS_GLB);
    if (chapelTower) {
      chapelTower.scale.set(0.9, 0.9, 0.9);
      chapelTower.position.set(-6, 0, -7.2);
      outpostGroup.add(chapelTower);
      F.ruins.box(-6, 0, 3.3, 3.3, 0);   // Fußabdruck des Turms (Modell versetzt, kit footprint z +8 × 0.9)
    }

    const ruinWallN = cloneNode('ruin_wall_b', FIELDS_GLB);
    if (ruinWallN) {
      ruinWallN.position.set(4, 0, -2);
      ruinWallN.rotation.y = -0.3;
      outpostGroup.add(ruinWallN);
      F.ruins.box(4, -2, 4.2, 1.2, -0.3);
    }

    const outpostChest = cloneNode('chest_normal', PROPS_GLB);
    if (outpostChest) {
      outpostChest.position.set(3, 0, 1);
      outpostChest.rotation.y = 0.5;
      outpostGroup.add(outpostChest);
      F.ruins.circle(3, 1, 1.2);
    }

    // 8. POI 4: Verlassenes Gehöft (Farmstead Ruins at farmPos)
    const farmGroup = new THREE.Group();
    farmGroup.position.set(farmPos.x, 0, farmPos.z);
    farmGroup.rotation.y = F.farm.a;   // Vorderseite (lokal +Z) zur Mitte, von dort kommt der Weg
    group.add(farmGroup);

    const farmhouse = cloneNode('farmhouse_ruin_a', FIELDS_GLB);
    if (farmhouse) {
      farmhouse.scale.set(0.9, 0.9, 0.9);
      farmhouse.position.set(0, 0, 0);
      farmGroup.add(farmhouse);
      F.farm.box(0, 0, 5.2, 4.2, 0);
    }

    const well = cloneNode('well_ruined', FIELDS_GLB);
    if (well) {
      well.position.set(5, 0, 4);
      farmGroup.add(well);
      F.farm.circle(5, 4, 1.8);
    }

    const scarecrow = cloneNode('scarecrow', FIELDS_GLB);
    if (scarecrow) {
      scarecrow.position.set(-6, 0, 5);
      farmGroup.add(scarecrow);
      F.farm.circle(-6, 5, 1.0);
    }

    const haystack = cloneNode('haystack', FIELDS_GLB);
    if (haystack) {
      haystack.position.set(-4, 0, -5);
      farmGroup.add(haystack);
      F.farm.circle(-4, -5, 2.2);
    }

    const supplyChest = cloneNode('chest_normal', PROPS_GLB);
    if (supplyChest) {
      supplyChest.position.set(1, 0, 2);
      supplyChest.rotation.y = 0.8;
      farmGroup.add(supplyChest);
      F.farm.circle(1, 2, 1.2);
    }

    // 9. POI 5: Grenz-Wegstein & Ankunftspunkt (Waystone at waystonePos)
    const waypostGroup = new THREE.Group();
    waypostGroup.position.set(waystonePos.x, 0, waystonePos.z);
    waypostGroup.rotation.y = F.waystone.a;   // Vorderseite (lokal +Z) zur Mitte, von dort kommt der Weg
    group.add(waypostGroup);

    const waypost = cloneNode('signpost', FIELDS_GLB) || cloneNode('wayside_shrine', FIELDS_GLB);
    if (waypost) {
      waypost.scale.set(1.3, 1.3, 1.3);
      waypost.position.set(3.6, 0, 0);
      waypostGroup.add(waypost);
      F.waystone.circle(3.6, 0, 0.6);
    }

    const waypostTorch = cloneNode('torch_standing', PROPS_GLB);
    if (waypostTorch) {
      waypostTorch.position.set(3.6, 0, 1.2);
      waypostGroup.add(waypostTorch);
    }

    // 10. Fackeln am Wegrand (neben dem Weg, nie darauf): je Weg eine auf halber Strecke
    const roadTorches = [];
    for (const rd of roads.slice(0, 3)) {
      const [a, m] = rd.pts;
      const dx = m.x - a.x, dz = m.z - a.z, l = Math.hypot(dx, dz) || 1;
      const side = rd.w / 2 + 1.1;
      roadTorches.push({ x: m.x - (dz / l) * side, z: m.z + (dx / l) * side });
    }
    for (const rt of roadTorches) {
      const roadTorch = cloneNode('torch_standing', PROPS_GLB);
      if (roadTorch) {
        roadTorch.position.set(rt.x, 0, rt.z);
        group.add(roadTorch);
        nav.blockCircle(rt.x, rt.z, 0.35);
      }
    }

    // 11. Outer Trees & Natural Foliage in Periphery
    const treeTypes = ['tree_dead_a', 'tree_dead_b', 'tree_dead_c', 'tree_dead_d', 'tree_dead_e', 'tree_dead_f'];
    for (let i = 0; i < 170; i++) {
      const tx = (rng.next() - 0.5) * 2 * (BOUNDARY_R - 2);
      const tz = (rng.next() - 0.5) * 2 * (BOUNDARY_R - 2);
      // Keep clear of Sanctuary, POIs, village and roads
      if (Math.hypot(tx, tz) > BOUNDARY_R - 3) continue;
      if (Math.hypot(tx, tz) < 20) continue;
      if (roadGap(tx, tz) < 2.2) continue;
      if (village && village.covers(tx, tz, 3)) continue;
      if (Math.hypot(tx - champPos.x, tz - champPos.z) < 8) continue;
      if (Math.hypot(tx - campPos.x, tz - campPos.z) < 18) continue;
      if (Math.hypot(tx - minePos.x, tz - minePos.z) < 18) continue;
      if (Math.hypot(tx - ruinsPos.x, tz - ruinsPos.z) < 16) continue;
      if (Math.hypot(tx - farmPos.x, tz - farmPos.z) < 16) continue;
      if (Math.hypot(tx - waystonePos.x, tz - waystonePos.z) < 14) continue;

      const tree = cloneNode(treeTypes[i % treeTypes.length], FIELDS_GLB);
      if (tree) {
        tree.position.set(tx, 0, tz);
        const sc = 0.85 + rng.next() * 0.45;
        tree.scale.set(sc, sc, sc);
        tree.rotation.y = rng.next() * TAU;
        group.add(tree);
        nav.blockCircle(tx, tz, 1.1);
      }
    }

    // 12. Point Lights & Atmospheric Flames
    const lights = [
      { x: 0, y: 2.5, z: 0, color: node.state === 'ringing' ? 0xbfe4ff : 0x8a9ab8, intensity: node.state === 'ringing' ? 20 : 8, dist: 24 },
      { x: -3.2, y: 1.6, z: 3.5, color: 0xffaa44, intensity: 14, dist: 16 },
      { x: 3.2, y: 1.6, z: 3.5, color: 0xffaa44, intensity: 14, dist: 16 },
      { ...F.waystone.at(3.6, 1.2), y: 2.2, color: 0xffaa44, intensity: 16, dist: 20 },
      { ...F.camp.at(0, 2), y: 1.8, color: 0xff8833, intensity: 20, dist: 24 },
      { ...F.mine.at(2, -4), y: 2.0, color: 0xff9944, intensity: 18, dist: 22 },
      { ...F.ruins.at(3, -1), y: 2.0, color: 0xff7733, intensity: 16, dist: 20 },
      ...roadTorches.map((t) => ({ x: t.x, y: 2.0, z: t.z, color: 0xff9933, intensity: 14, dist: 18 })),
      ...villageLights,
    ];

    const flames = [
      { x: -3.2, y: 1.2, z: 3.5, scale: 0.9, hue: 0.08 },
      { x: 3.2, y: 1.2, z: 3.5, scale: 0.9, hue: 0.08 },
      { ...F.waystone.at(3.6, 1.2), y: 2.0, scale: 0.85, hue: 0.08 },
      { ...F.camp.at(0, 2), y: 0.6, scale: 1.3, hue: 0.08 },
      { ...F.mine.at(2, -4), y: 1.8, scale: 0.9, hue: 0.08 },
      { ...F.ruins.at(3, -1), y: 1.8, scale: 0.9, hue: 0.08 },
    ];

    // 13. Zustand des Knotens: versiegelt / gebrochen (matt), bebend (Verwerfungen), klingend (hell, Segen)
    let nodeT = 0, surging = false, stopSurge = null, nodeLight = null;
    const nodeBuffId = 'province_node';
    const ringing = () => node.state === 'ringing';
    const tr = (k, d, v) => { const s2 = G.t?.(k, v); return s2 && s2 !== k ? s2 : d; };
    const nodeSub = () => (ringing()
      ? `✦ ${nodeStateLabel('ringing')}: ${node.bonus}`
      : (G.quests?.flag?.('aleitShard') ? tr('pnode.attune', 'Splitter anlegen [F]') : tr('pnode.need_shard', 'Ohne Splitter schweigt er')));
    const updateShrineVisuals = () => {
      const m = nodeV.crystal.material;
      m.emissiveIntensity = ringing() ? 1.8 : node.state === 'broken' ? 0.25 : 0.45;
      m.emissive.setHex(node.state === 'broken' && !ringing() ? 0x7a5aa0 : 0x6ab8ff);
      if (nodeLight) try { nodeLight.intensity = ringing() ? 10 : 3; } catch (e) { /* Licht schon fort */ }
    };
    nodeLight = G.lights?.add?.({ x: 0, y: 2.4, z: 0, color: 0xbfe4ff, intensity: 3, distance: 10, flicker: 0.06, priority: 0.7 }) || null;
    updateShrineVisuals();
    const applyNodeBuff = () => {
      if (!ringing() || !G.stats?.addBuff) return;
      G.stats.addBuff({ id: nodeBuffId, name: node.name, icon: 'fury', dur: 1e9, stats: { ...node.stats }, desc: node.bonus });
    };
    applyNodeBuff();

    // 14. Register Interactive World Handles (Knoten & Border Waystone)
    let shrineInteract = null;
    let waystoneInteract = null;

    const ringNode = () => {
      surging = false; stopSurge = null;
      node.state = 'ringing';
      setNodeState(province.id, 'ringing');
      if (province.shrine) province.shrine.state = 'cleansed';   // ältere Anzeigen
      const mp = G.ui?.worldMap?.manifest?.provinces?.find((pp) => pp.id === province.id);
      if (mp) provinceNode(mp);
      for (const b of bands) { b.parent?.remove(b); }
      bands.length = 0;
      nodeV.crystal.rotation.z = 0;
      for (const sh of shards) sh.parent?.remove(sh);
      updateShrineVisuals();
      if (shrineInteract) { shrineInteract.sub = nodeSub(); shrineInteract.color = '#d8f0ff'; }
      G.audio?.play?.('world_shrine_cleansed', { x: 0, z: 0 });
      G.fx?.burst?.('beam_sparkle', 0, 2.0, 0, { count: 36, color: '#d8f0ff', light: false, scale: 1.2 });
      G.fx?.ring?.(0, 0, 0xbfe4ff, 8.0, 1.2, { startRadius: 0.8, thickness: 0.4, intensity: 3.0 });
      G.fx?.column?.(0, 0, { color: 0xbfe4ff, height: 14, dur: 1.6, radius: 1.2 });
      applyNodeBuff();
      G.ui?.notify?.({ kind: 'shrine', kicker: province.name, title: tr('pnode.rung_title', 'Der Knoten klingt'), text: node.bonus });
      G.events?.emit?.('node:rung', { provinceId: province.id, node });
      G.save?.write?.('character');
    };

    if (G.interact?.add) {
      shrineInteract = G.interact.add({
        id: 'province_node_' + province.id,
        x: 0,
        z: 0,
        r: 3.0,
        y: 2.8,
        label: node.name,
        sub: nodeSub(),
        color: ringing() ? '#d8f0ff' : '#9fc4e0',
        onUse: () => {
          if (ringing()) {
            G.audio?.play?.('ui_click');
            G.ui?.toast?.(tr('pnode.ringing_toast', `Der Knoten klingt ruhig. In ${province.name} gilt sein Segen: ${node.bonus}`, { name: province.name, bonus: node.bonus }), 3.5);
            return;
          }
          if (surging) { G.ui?.toast?.(tr('act2.surge_hold', 'Der Knoten bebt. Erst müssen die Verwerfungen fallen.'), 2.5); return; }
          if (!G.quests?.flag?.('aleitShard')) {
            G.ui?.toast?.(tr('pnode.no_shard', 'Der Kristall bleibt stumm. Ohne einen Splitter des Geflechts kannst du ihn nicht anschlagen.'), 3.5);
            return;
          }
          // Splitter anlegen: lose Glut bricht aus, Verwerfungen formen sich; gebrochene Knoten wehren sich härter
          surging = true;
          nodeV.crystal.material.emissiveIntensity = 1.2;
          G.audio?.play?.('world_shrine_cleansed', { x: 0, z: 0 });
          G.fx?.column?.(0, 0, { color: 0xbfe4ff, height: 7, dur: 1.1, radius: 0.8 });
          G.fx?.burst?.('ember', 0, 1.4, 0, { count: 30, scale: 0.8 });
          G.cam?.shake?.(0.3, 0.6);
          const p = G.player;
          if (p) { p.rot = Math.atan2(-p.pos.x, -p.pos.z); p.lockMovement?.(0.5); p.model?.play?.('CastOmni', { once: true, fade: 0.08 }); }
          const broken = node.state === 'broken';
          const d = Math.max(1, Math.min(4, province.dangerLevel || 1));
          G.ui?.toast?.(broken
            ? tr('pnode.surge_broken', 'Der gebrochene Knoten schreit auf. Was in ihm gefangen war, bricht heraus!')
            : tr('act2.surge', 'Der Knoten antwortet, und lose Glut bricht aus dem Boden!'), 3.5);
          const mix = [{ type: 'ghoul', n: 3 + d }, { type: 'archer', n: 1 + (d >> 1) }, { type: d >= 3 ? 'knight' : 'shieldbearer', n: 1 }];
          const extras = broken ? [{ type: 'knight', dx: 3.5, dz: 3.5, rank: 'rare', name: tr('pnode.warden', 'Knotenwächter') }] : [];
          stopSurge = startSurge(0, 4.5, 'province_node_' + province.id, mix, extras, ringNode);
        }
      });

      waystoneInteract = G.interact.add({
        id: 'province_waystone_' + province.id,
        ...F.waystone.at(3.6, 0),
        r: 2.4,
        y: 2.0,
        label: 'Grenz-Station zur Zuflucht',
        sub: '✦ Nach Hallstein zurückkehren',
        color: '#ffd87a',
        onUse: () => {
          if (G.sagas?.travelMenu?.(province.id, goHome)) return;   // Ziele laufender Erzählungen anbieten
          goHome();
        }
      });
      function goHome() {
          G.audio?.play?.('teleport');
          if (G.ui?.worldMap?.startTravelTransition) {
            G.ui.worldMap.startTravelTransition(
              { name: 'Hallstein', stateName: stateName(1, 'Brannmark'), pole: [386, 150] },
              'mount',
              () => {
                G.playerZone = {
                  id: 1,
                  name: 'Hallstein',
                  stateName: stateName(1, 'Brannmark'),
                  biome: 'cinder_tundra',
                  pole: [386, 150],
                  hub: 'Hallstein'
                };
                G.world.load('town', { silent: true, force: true });
              }
            );
          } else {
            G.world.load('town');
          }
      }
    }

    // 15. Unique Province Commander NPC & Dialog Handler
    const { x: cmdX, z: cmdZ } = F.camp.at(4, -2);
    let commanderNpc = null;
    let commanderInteract = null;

    if (G.npcs?.spawn) {
      try {
        const cmdId = registerCommander(province, commander);   // eigene Figur, nicht die eines Hallsteiner Bewohners
        G.npcs.spawn(cmdId, cmdX, cmdZ, F.camp.a, { mode: 'idle', noAI: true, parent: group }).then(npc => {
          if (npc) {
            commanderNpc = npc;
            if (npc.root?.userData) npc.root.userData.name = commander.name;
          }
        }).catch(e => console.warn('[province] commander spawn', e));
      } catch (e) {
        console.warn('[province] commander err', e);
      }
    }

    if (G.interact?.add) {
      commanderInteract = G.interact.add({
        id: 'npc_cmd_' + province.id,
        x: cmdX,
        z: cmdZ,
        r: 2.6,
        y: 1.8,
        label: commander.name,
        sub: `✦ [E] ${commander.title || 'Expeditionsleiter & Aufträge'}`,
        color: '#ffd87a',
        onUse: () => {
          if (G.provinceQuests) {
            G.provinceQuests.open(province);
          } else {
            G.ui?.toast?.(`${commander.name}: "Haltet die Augen offen, Reisender!"`);
          }
        }
      });
    }

    // 16. Interactive Resource Gathering & Dungeon Entrance
    let woodpileInteract = null;
    let quarryInteract = null;
    let suppliesInteract = null;
    let dungeonInteract = null;

    if (G.interact?.add) {
      // 16.1 Timber Camp Woodpile
      woodpileInteract = G.interact.add({
        id: 'res_wood_' + province.id,
        ...F.camp.at(-4.5, 6),
        r: 2.6,
        y: 1.2,
        label: 'Holzstapel der Pioniere',
        sub: '✦ [E] Bauholz schlagen (+20 Holz)',
        color: '#d4a373',
        onUse: () => {
          G.audio?.play?.('world_break_wood');
          G.fx?.debris?.('wood', F.camp.at(-4.5, 6).x, 1.0, F.camp.at(-4.5, 6).z, { count: 8, strength: 3 });
          G.settlement?.addResources?.({ wood: 20 });
          G.progression?.addXp?.(40, { raw: true, reason: 'gather' });
          G.ui?.toast?.('🪵 +20 Bauholz für die Siedlung geborgen! (+40 XP)', 3.0);
        }
      });

      // 16.2 Quarry Ore Vein
      quarryInteract = G.interact.add({
        id: 'res_quarry_' + province.id,
        ...F.mine.at(6, 2),
        r: 2.6,
        y: 1.2,
        label: 'Offene Erzader',
        sub: '✦ [E] Gestein & Eisen abbauen (+25 Stein, +5 Eisen)',
        color: '#90e0ef',
        onUse: () => {
          G.audio?.play?.('world_break_stone');
          G.fx?.debris?.('stone', F.mine.at(6, 2).x, 1.0, F.mine.at(6, 2).z, { count: 10, strength: 3 });
          G.settlement?.addResources?.({ stone: 25, iron: 5 });
          G.progression?.addXp?.(50, { raw: true, reason: 'gather' });
          G.ui?.toast?.('🪨 +25 Stein & ⛓️ +5 Roheisen abgebaut! (+50 XP)', 3.0);
        }
      });

      // 16.3 Lost Supplies Chest at Farmstead Ruins
      suppliesInteract = G.interact.add({
        id: 'lost_supplies_chest_' + province.id,
        ...F.farm.at(1, 2),
        r: 2.5,
        y: 1.2,
        label: 'Verlorene Expeditionskiste',
        sub: '✦ [E] Vorräte bergen',
        color: '#80ff80',
        onUse: () => {
          G.audio?.play?.('world_chest_open');
          G.fx?.burst?.('gold', F.farm.at(1, 2).x, 1.0, F.farm.at(1, 2).z, { count: 20 });
          G.events?.emit?.('province:chest_recovered');
          G.settlement?.addResources?.({ food: 25 });
          G.ui?.toast?.(`📦 Expeditions-Vorräte gesichert! Meldet euch bei ${commander.name}.`, 4.0);
        }
      });

      // 16.4 Mine Shaft Dungeon Descent (Catacombs)
      dungeonInteract = G.interact.add({
        id: 'province_dungeon_' + province.id,
        ...F.mine.at(2, -7.5),
        r: 3.2,
        y: 1.5,
        label: 'Verfallener Minenstollen',
        sub: '✦ [E] Minen-Dungeon betreten (Wächter-Herausforderung)',
        color: '#a0c4ff',
        onUse: () => {
          G.audio?.play?.('teleport');
          G.playerReturnArea = 'province';
          G.isProvinceDungeon = true;
          G.world.load('catacombs', {
            level: 1,
            seed: String((province.id || 1) * 1337 + 42),
            isProvinceDungeon: true,
            province
          });
        }
      });
    }

    // 17. Dorfbewohner (world/villageFolk.js) und Wegprüfung: jeder Weg muss auf ganzer Länge begehbar sein
    let villagerIds = [];
    if (village) {
      spawnVillagers({ province, village, parent: group }).then((ids) => { villagerIds = ids; })
        .catch((e) => console.warn('[province] villagers', e));
    }
    nav.finalize();
    const roadCheck = { samples: 0, blocked: [] };
    for (const rd of roads) {
      for (let k = 0; k < rd.pts.length - 1; k++) {
        const a = rd.pts[k], b = rd.pts[k + 1], L = Math.hypot(b.x - a.x, b.z - a.z);
        for (let t = 0; t <= L; t += 0.75) {
          const x = a.x + (b.x - a.x) * t / L, z = a.z + (b.z - a.z) * t / L;
          roadCheck.samples++;
          if (!nav.isWalkable(x, z, 0.45)) roadCheck.blocked.push({ x: +x.toFixed(1), z: +z.toFixed(1) });
        }
      }
    }
    if (roadCheck.blocked.length) console.warn(`[province] ${roadCheck.blocked.length}/${roadCheck.samples} Wegpunkte blockiert`, roadCheck.blocked.slice(0, 8));

    return {
      nav,
      spawn: { ...F.waystone.at(0, 0), y: 0.2, rot: F.waystone.a },
      entrances: [
        {
          id: 'catacombs',
          to: 'catacombs',
          ...F.mine.at(2, -7.5),
          r: 2.2,
          isProvinceDungeon: true,
          spawn: { ...F.mine.at(2, -3.5), y: 0.2, rot: F.mine.a }
        }
      ],
      zones: [
        { id: 'camp', x: campPos.x, z: campPos.z, r: 16, tags: ['camp', 'outpost'] },
        { id: 'quarry', x: minePos.x, z: minePos.z, r: 16, tags: ['quarry', 'mine'] },
        { id: 'ruins', x: ruinsPos.x, z: ruinsPos.z, r: 16, tags: ['ruins', 'chapel'] },
        { id: 'farm', x: farmPos.x, z: farmPos.z, r: 16, tags: ['farm'] },
        { id: 'waystone', x: waystonePos.x, z: waystonePos.z, r: 10, tags: ['waystone'] },
        { id: 'champ', x: champPos.x, z: champPos.z, r: 12, tags: ['champion'] },
        ...(village ? [{ id: 'village', x: villagePos.x, z: villagePos.z, r: 26, tags: ['village', 'safe'] }] : [])
      ],
      poiSpots: {
        camp: campPos,
        mine: minePos,
        ruins: ruinsPos,
        farm: farmPos,
        waystone: waystonePos,
        champ: champPos,
        village: villagePos,
        commanderSpot: { x: cmdX, z: cmdZ }
      },
      commander,
      village,
      roads,
      roadCheck,
      lightSources: lights,
      flames,
      surfaceAt: (x, z) => {
        const s = splat.sample(x, z);
        if (s.road > 0.45) return 'stone';
        if (s.grass > 0.4) return 'grass';
        return 'dirt';
      },
      splat,
      minimap: makeMinimap(splat, nav),
      update(dt, realDt) {
        nodeT += realDt;
        const c = nodeV.crystal, on = ringing();
        c.rotation.y += realDt * (on ? 1.1 : surging ? 2.6 : 0.25);
        c.position.y = (nodeV.crystalBaseY ?? 1.5) + Math.sin(nodeT * (surging ? 5 : 1.4)) * (surging ? 0.12 : 0.05);
        if (nodeV.nodeRing) {
          nodeV.nodeRing.rotation.y -= realDt * (on ? 0.75 : surging ? 1.8 : 0.22);
          nodeV.nodeRing.rotation.z += realDt * (on ? 0.35 : 0.10);
        }
        nodeV.ring.material.opacity = on ? 0.45 + 0.15 * Math.sin(nodeT * 2) : surging ? 0.3 + 0.3 * Math.abs(Math.sin(nodeT * 6)) : 0.18;
        nodeV.ring.rotation.z += realDt * (on ? 0.6 : 0.12);
      },
      dispose() {
        if (stopSurge) { stopSurge(); stopSurge = null; }
        G.stats?.removeBuff?.(nodeBuffId);
        if (nodeLight) try { nodeLight.remove?.(); } catch (e) { /* Lichter schon geleert */ }
        if (shrineInteract) G.interact?.remove?.(shrineInteract);
        if (waystoneInteract) G.interact?.remove?.(waystoneInteract);
        if (commanderInteract) G.interact?.remove?.(commanderInteract);
        if (woodpileInteract) G.interact?.remove?.(woodpileInteract);
        if (quarryInteract) G.interact?.remove?.(quarryInteract);
        if (suppliesInteract) G.interact?.remove?.(suppliesInteract);
        if (dungeonInteract) G.interact?.remove?.(dungeonInteract);
        if (commanderNpc && G.npcs?.remove) G.npcs.remove(commanderNpc.id);
        for (const id of villagerIds) G.npcs?.remove?.(id);
      }
    };
  }
};

export function makeMinimap(splat, nav) {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const img = g.createImageData(size, size);
  const minX = nav.ox, minZ = nav.oz, span = Math.max(nav.w, nav.h) * nav.cell;
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const x = minX + (i + 0.5) / size * span, z = minZ + (j + 0.5) / size * span;
      const s = splat.sample(x, z);
      let r = 40, gg = 44, b = 38;
      r += s.grass * 28; gg += s.grass * 48; b += s.grass * 20;
      r += s.dirt * 36; gg += s.dirt * 24; b += s.dirt * 14;
      r += s.road * 80; gg += s.road * 76; b += s.road * 68;
      if (!nav.isWalkable(x, z)) { r *= 0.3; gg *= 0.3; b *= 0.3; }
      const k = (j * size + i) * 4;
      img.data[k] = r; img.data[k + 1] = gg; img.data[k + 2] = b; img.data[k + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return { canvas: c, minX, minZ, size: span };
}
