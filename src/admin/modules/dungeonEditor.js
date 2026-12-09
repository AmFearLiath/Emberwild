/**
 * ============================================================================
 * EMBERWILD ADMIN & CREATOR SUITE — DUNGEON ARCHITECT & 3D STUDIO
 * ============================================================================
 * Complete, high-precision Dungeon Editor for Admins, Creators & Architects.
 *
 * Features:
 * - Multi-floor Dungeon Management (Floors, Walls, Doors, Locked Key-Doors,
 *   Breakable Walls/Doors, Secret Stashes, Decorations, Traps)
 * - Monster, Mini-Boss (Halbboss) & Boss Spawners with configurable Count,
 *   Level, HP/Damage Multipliers, Elite Affixes, and Key Drops
 * - Dual-Mode Loot Configurator (Procedural Random Generator with live test
 *   rolls OR Manual Curated Item Table from ItemCatalogue)
 * - Conditional Teleporters & Stairs (Next Floor, Previous Floor, Outside/Surface)
 *   with unlock triggers (Immediate, Boss Defeated, All Cleared, Secret Switch)
 * - Engine-Optimized Procedural PBR Texture & Surface Tuner (UV Tiling,
 *   Roughness, Metalness, Weathering/Moss, Emissive Magma/Rune Glow)
 * - Biome & Setting Presets: Katakomben (Drowned Catacombs), Höllenschlund /
 *   Unterwelt (Hellmaw Netherworld), Vaelith-Sanktuarium, Verlassene Minen
 * - Synchronized Interactive 2D Blueprint Grid + Live 3D Three.js WebGL Viewport
 * - Automated Dungeon Logic & Key-Chain Validator
 * ============================================================================
 */

import * as THREE from 'three';
import { itemCatalogue } from '../../core/catalog/itemCatalogue.js';
import { UI_ICONS } from '../../ui/uiKit.js';
import { G } from '../../core/G.js';
import {
  DUNGEON_ROOM_BLUEPRINTS,
  getDungeonAssetSvgIllustration,
  applyRoomBlueprintStamp,
  createDetailedDungeonObject3D,
} from './dungeonCatalogVisuals.js';
import { DungeonPlaytestController } from './dungeonPlaytestEngine.js';

// ============================================================================
// 1. BIOME & SETTING PRESETS (Katakomben, Höllenschlund/Unterwelt, Vaelith)
// ============================================================================
export const DUNGEON_SETTINGS = {
  catacombs: {
    id: 'catacombs',
    name: '💀 Die Versunkenen Katakomben (Gruft & Krypta)',
    subtitle: 'Feuchter Schieferstein, türkis-grüner Nebel, Kerzenschein und dunkle Wasserbecken.',
    fogColor: '#081514',
    fogDensity: 0.022,
    ambientColor: '#5f9a92',
    ambientIntensity: 1.15,
    torchColor: '#ffb257',
    torchIntensity: 2.2,
    liquidType: 'water',
    liquidColor: '#1f544d',
    liquidEmissive: '#0c4038',
    defaultFloorTex: 'tex_catacombs_flagstone',
    defaultWallTex: 'tex_catacombs_ossuary',
  },
  hellmaw: {
    id: 'hellmaw',
    name: '🔥 Höllenschlund & Unterwelt (Abyssal Netherworld)',
    subtitle: 'Schwarzer Basalt, glühende Magma-Adern, brodelnde Lava-Gräben und Aschestürme.',
    fogColor: '#1a0505',
    fogDensity: 0.026,
    ambientColor: '#d94826',
    ambientIntensity: 1.35,
    torchColor: '#ff5511',
    torchIntensity: 2.8,
    liquidType: 'lava',
    liquidColor: '#ff3b00',
    liquidEmissive: '#ff6a00',
    defaultFloorTex: 'tex_hellmaw_basalt',
    defaultWallTex: 'tex_hellmaw_obsidian',
  },
  vaelith_sanctum: {
    id: 'vaelith_sanctum',
    name: '✨ Vaelith-Tiefensanktuarium (Resonanz-Tempel)',
    subtitle: 'Polierter Tiefenmarmor, leuchtende Leylinien-Runen und gold-türkise Ätherenergie.',
    fogColor: '#071220',
    fogDensity: 0.018,
    ambientColor: '#48b8d0',
    ambientIntensity: 1.3,
    torchColor: '#38bdf8',
    torchIntensity: 2.4,
    liquidType: 'aether',
    liquidColor: '#1d688a',
    liquidEmissive: '#22a8d8',
    defaultFloorTex: 'tex_vaelith_resonancestone',
    defaultWallTex: 'tex_vaelith_resonancestone',
  },
  blood_crypt: {
    id: 'blood_crypt',
    name: '🩸 Karmesin-Opfergruft (Blutkathedrale)',
    subtitle: 'Dunkler Ritualstein, rote Fackeln, verrostete Eisengitter und alte Sarkophage.',
    fogColor: '#16060b',
    fogDensity: 0.024,
    ambientColor: '#9e3b52',
    ambientIntensity: 1.1,
    torchColor: '#ff3355',
    torchIntensity: 2.3,
    liquidType: 'blood',
    liquidColor: '#4d0814',
    liquidEmissive: '#780c1e',
    defaultFloorTex: 'tex_blood_ritual_slate',
    defaultWallTex: 'tex_catacombs_ossuary',
  },
};

// ============================================================================
// 2. ENGINE-OPTIMIZED PROCEDURAL PBR TEXTURE DEFINITIONS
// ============================================================================
export const DUNGEON_TEXTURES = [
  {
    id: 'tex_catacombs_flagstone',
    name: 'Katakomben-Schieferplatten',
    category: 'stone',
    baseHex: '#354442',
    accentHex: '#1d2826',
    veinHex: '#4f756b',
    roughness: 0.82,
    metalness: 0.08,
    emissiveHex: '#000000',
    emissiveIntensity: 0.0,
    pattern: 'flagstone',
  },
  {
    id: 'tex_catacombs_ossuary',
    name: 'Beinhaus-Kalkstein & Quader',
    category: 'stone',
    baseHex: '#49463f',
    accentHex: '#282520',
    veinHex: '#8c8270',
    roughness: 0.88,
    metalness: 0.05,
    emissiveHex: '#000000',
    emissiveIntensity: 0.0,
    pattern: 'brick',
  },
  {
    id: 'tex_hellmaw_basalt',
    name: 'Höllenschlund-Basalt (Magma-Adern)',
    category: 'hell',
    baseHex: '#241818',
    accentHex: '#120a0a',
    veinHex: '#ff5511',
    roughness: 0.75,
    metalness: 0.18,
    emissiveHex: '#ff4400',
    emissiveIntensity: 0.85,
    pattern: 'cracked_magma',
  },
  {
    id: 'tex_hellmaw_obsidian',
    name: 'Unterwelt-Obsidian (Poliert)',
    category: 'hell',
    baseHex: '#181322',
    accentHex: '#0b0811',
    veinHex: '#d9381e',
    roughness: 0.28,
    metalness: 0.65,
    emissiveHex: '#9e1f0e',
    emissiveIntensity: 0.45,
    pattern: 'obsidian',
  },
  {
    id: 'tex_vaelith_resonancestone',
    name: 'Vaelith-Resonanzmarmor (Runen)',
    category: 'arcane',
    baseHex: '#1e2c3a',
    accentHex: '#101822',
    veinHex: '#38bdf8',
    roughness: 0.42,
    metalness: 0.35,
    emissiveHex: '#22a8d8',
    emissiveIntensity: 0.65,
    pattern: 'runic',
  },
  {
    id: 'tex_blood_ritual_slate',
    name: 'Blutgetränkter Ritualstein',
    category: 'stone',
    baseHex: '#331d22',
    accentHex: '#1a0c0f',
    veinHex: '#9e1c2f',
    roughness: 0.68,
    metalness: 0.15,
    emissiveHex: '#4d0814',
    emissiveIntensity: 0.25,
    pattern: 'flagstone',
  },
  {
    id: 'tex_rusted_iron_grate',
    name: 'Verrostetes Schmiedeeisen-Gitter',
    category: 'metal',
    baseHex: '#3d302a',
    accentHex: '#1e1612',
    veinHex: '#7c4a2d',
    roughness: 0.55,
    metalness: 0.78,
    emissiveHex: '#000000',
    emissiveIntensity: 0.0,
    pattern: 'grate',
  },
];

// ============================================================================
// 3. PLACEABLE DUNGEON PALETTE ITEMS (Böden, Wände, Türen, Geheimnisse, Spawner, Portale)
// ============================================================================
export const DUNGEON_PALETTE = {
  blueprints: DUNGEON_ROOM_BLUEPRINTS,
  floors: [
    { id: 'floor_stone', category: 'floors', name: 'Steinplatten-Boden', icon: '⬛', footprint: '2×2m', color: '#3b4d4b', desc: 'Solider, begehbarer Dungeon-Boden.' },
    { id: 'floor_grate', category: 'floors', name: 'Eisengitter-Boden', icon: '🪟', footprint: '2×2m', color: '#4a433d', desc: 'Metallrost über den Tiefen.' },
    { id: 'floor_liquid', category: 'floors', name: 'Wasser- / Lava-Graben', icon: '🌊', footprint: '2×2m', color: '#1d688a', desc: 'Flüssigkeitsbecken (Wasser in Katakomben, Lava im Höllenschlund).' },
    { id: 'floor_ritual', category: 'floors', name: 'Ritual- & Runenplattform', icon: '۞', footprint: '2×2m', color: '#6b4c8c', desc: 'Verzierte Plattform für Altäre, Bosse oder Rätsel.' },
  ],
  walls: [
    { id: 'wall_solid', category: 'walls', name: 'Massive Dungeon-Mauer', icon: '🧱', footprint: '2m', color: '#64748b', desc: 'Undurchdringliche Hauptwand mit Sockel & Gesims.' },
    { id: 'wall_candles', category: 'walls', name: 'Kerzen- / Glut-Nischenwand', icon: '🕯️', footprint: '2m', color: '#d97706', desc: 'Mauer mit integrierter dynamischer 3D-Lichtquelle.' },
    { id: 'wall_bones', category: 'walls', name: 'Beinhaus-Schädelmauer', icon: '💀', footprint: '2m', color: '#94a3b8', desc: 'Mit uralten Gebeinen geschmückte Kryptawand.' },
    { id: 'wall_pillar', category: 'walls', name: 'Tragende Hallen-Säule', icon: '🏛️', footprint: '1.2m', color: '#cbd5e1', desc: 'Freistehende Steinsäule für große Gewölbe.' },
  ],
  doors: [
    { id: 'door_standard', category: 'doors', name: 'Standard-Durchgangstür', icon: '🚪', footprint: '2m', color: '#a16207', desc: 'Normale eisenbeschlagene Tür (ohne Schlüssel öffenbar).' },
    { id: 'door_locked', category: 'doors', name: 'Verschlossene Tür (Schlüssel nötig)', icon: '🔐', footprint: '2m', color: '#eab308', desc: 'Erfordert einen spezifischen Schlüssel oder Auslöser!' },
    { id: 'door_boss_seal', category: 'doors', name: 'Runen-Boss-Tor (Wächter-Siegel)', icon: '🛡️', footprint: '2m', color: '#a855f7', desc: 'Öffnet sich erst nach dem Sieg über einen Halbboss/Wächter.' },
  ],
  breakables: [
    { id: 'breakable_wall', category: 'breakables', name: 'Einreißbare brüchige Mauer', icon: '💥', footprint: '2m', color: '#f97316', desc: 'Rissige Wand, die durch Angriffe im Spiel & Live-Test zerstört werden kann.' },
    { id: 'breakable_door', category: 'breakables', name: 'Einreißbare Barrikaden-Tür', icon: '🪓', footprint: '2m', color: '#ea580c', desc: 'Vernagelte Tür, die mit Waffengewalt eingeschlagen werden kann.' },
  ],
  secrets: [
    { id: 'secret_stash', category: 'secrets', name: 'Geheimversteck (Schatznische)', icon: '💎', footprint: '1.5m', color: '#38bdf8', desc: 'Verborgenes Schatzversteck mit eigenem Entdeckungs-Radius & Loot.' },
    { id: 'secret_illusion', category: 'secrets', name: 'Illusionäre Geheimwand', icon: '👁️', footprint: '2m', color: '#818cf8', desc: 'Scheinbare Mauer, durch die Kundige in einen Geheimraum schreiten können.' },
  ],
  triggers: [
    { id: 'trigger_plate', category: 'triggers', name: 'Runen-Druckplatte (Auslöser)', icon: '⚙️', footprint: '1.6m', color: '#38bdf8', desc: 'löst beim Betreten verknüpfte Türen, Geheimwände oder Portale aus.' },
    { id: 'lever_switch', category: 'triggers', name: 'Mechanischer Wandschalter / Hebel', icon: '🕹️', footprint: '1.0m', color: '#f5cd70', desc: 'Interaktiver Hebel [E] zum Entriegeln von Toren und Fallgittern.' },
    { id: 'spike_trap', category: 'triggers', name: 'Boden-Stachelfalle', icon: '🩸', footprint: '1.8m', color: '#ef4444', desc: 'Verursacht Schaden beim Betreten (im Live-Test prüfbar).' },
  ],
  decor: [
    { id: 'decor_chest', category: 'decor', name: 'Beutetruhe (Einstellbarer Loot)', icon: '🧰', footprint: '1.2m', color: '#facc15', desc: 'Schatztruhe mit Zufallsgenerator oder manueller Item-Auswahl.' },
    { id: 'decor_sarcophagus', category: 'decor', name: 'Steinsarkophag', icon: '⚰️', footprint: '2m', color: '#94a3b8', desc: 'Schwerer Gruftsarkophag.' },
    { id: 'decor_brazier', category: 'decor', name: 'Feuerschale (Lichtquelle)', icon: '🔥', footprint: '1.2m', color: '#fb923c', desc: 'Spendet warmes Licht und Flammenschein.' },
    { id: 'decor_statue', category: 'decor', name: 'Weinende Wächterstatue', icon: '🗽', footprint: '1.5m', color: '#6ee7b7', desc: 'Monumentale Steinfigur.' },
    { id: 'decor_altar', category: 'decor', name: 'Blut- & Segensaltar', icon: '⛩️', footprint: '2m', color: '#f43f5e', desc: 'Interaktiver Schrein für Buffs oder Opfergaben.' },
  ],
  spawners: [
    { id: 'spawner_monster', category: 'spawners', name: 'Monster-Spawner (Schar / Gruppe)', icon: '⚔️', footprint: '2m', color: '#ef4444', desc: 'Spawnt normale Monster (Anzahl, Stufe, Stärke & Loot frei einstellbar).' },
    { id: 'spawner_miniboss', category: 'spawners', name: 'Halbboss-Spawner (Elite-Wächter)', icon: '👹', footprint: '2.5m', color: '#f97316', desc: 'Spawnt einen mächtigen Halbboss (optional mit Schlüssel-Drop für Türen).' },
    { id: 'spawner_boss', category: 'spawners', name: 'Endboss-Spawner (Dungeon-Herrscher)', icon: '👑', footprint: '3.5m', color: '#dc2626', desc: 'Spawnt den Hauptboss der Ebene (kann Ausgangs-Teleporter freischalten).' },
  ],
  portals: [
    { id: 'portal_next', category: 'portals', name: 'Teleporter / Treppe: Nächste Ebene (+1)', icon: '⏬', footprint: '2m', color: '#22c55e', desc: 'Bringt den Spieler tiefer in die nächste Dungeon-Ebene.' },
    { id: 'portal_prev', category: 'portals', name: 'Teleporter / Treppe: Vorherige Ebene (-1)', icon: '⏫', footprint: '2m', color: '#3b82f6', desc: 'Führt eine Ebene nach oben zurück.' },
    { id: 'portal_outside', category: 'portals', name: 'Teleportpunkt: Nach draußen (Oberfläche)', icon: '🌀', footprint: '2m', color: '#14b8a6', desc: 'Teleportiert den Spieler zurück an die Oberfläche (einstellbare Bedingung!).' },
  ],
};

export const DUNGEON_CREATURES = [
  { id: 'ghoulDrowned', name: 'Ertrunkener Ghul (Nahkampf-Schar)', role: 'monster', defaultCount: 6, defaultHpMult: 1.0, defaultDmgMult: 1.0 },
  { id: 'skeletonWarrior', name: 'Skelett-Krieger (Kryptawache)', role: 'monster', defaultCount: 4, defaultHpMult: 1.2, defaultDmgMult: 1.1 },
  { id: 'archer', name: 'Knochen-Bogenschütze (Fernkampf)', role: 'monster', defaultCount: 3, defaultHpMult: 0.85, defaultDmgMult: 1.25 },
  { id: 'knight', name: 'Verfluchter Dunkelritter (Schwer)', role: 'monster', defaultCount: 2, defaultHpMult: 2.0, defaultDmgMult: 1.5 },
  { id: 'shieldbearer', name: 'Gruft-Schildträger (Bollwerk)', role: 'monster', defaultCount: 2, defaultHpMult: 2.5, defaultDmgMult: 1.0 },
  { id: 'hellhound', name: 'Höllenschlund-Bluthund (Schnell)', role: 'monster', defaultCount: 5, defaultHpMult: 1.1, defaultDmgMult: 1.35 },
  { id: 'ashDemon', name: 'Asche-Dämon der Unterwelt', role: 'monster', defaultCount: 3, defaultHpMult: 1.8, defaultDmgMult: 1.6 },
  { id: 'siltAbbot', name: '👹 Der Schlamm-Abt (Halbboss)', role: 'miniboss', defaultCount: 1, defaultHpMult: 5.0, defaultDmgMult: 2.2 },
  { id: 'hellWardenMalakor', name: '👹 Höllenwächter Malakor (Halbboss)', role: 'miniboss', defaultCount: 1, defaultHpMult: 6.5, defaultDmgMult: 2.5 },
  { id: 'cryptExecutioner', name: '👹 Krypta-Scharfrichter Vorn (Halbboss)', role: 'miniboss', defaultCount: 1, defaultHpMult: 5.5, defaultDmgMult: 2.4 },
  { id: 'motherDrowned', name: '👑 Mutter der Versunkenen Tiefen (Endboss)', role: 'boss', defaultCount: 1, defaultHpMult: 15.0, defaultDmgMult: 3.5 },
  { id: 'archdemonIgnis', name: '👑 Erzdämon Ignis der Weltenbrenner (Endboss)', role: 'boss', defaultCount: 1, defaultHpMult: 20.0, defaultDmgMult: 4.2 },
];

export const ELITE_AFFIXES = [
  { id: 'fire_enchanted', label: '🔥 Feuerverzaubert' },
  { id: 'vampiric', label: '🩸 Vampirisch (Lebensraub)' },
  { id: 'armored', label: '🛡️ Schwer gepanzert' },
  { id: 'frenzied', label: '⚡ Rasend (+Tempo)' },
  { id: 'frost_aura', label: '❄️ Unterkühlende Aura' },
  { id: 'summoner', label: '💀 Beschwörer' },
];

export const PORTAL_CONDITIONS = [
  { id: 'immediate', label: '🟢 Sofort sichtbar & jederzeit aktiv' },
  { id: 'boss_defeated', label: '👑 Erscheint erst, wenn der Ebenen-Boss besiegt wurde' },
  { id: 'miniboss_defeated', label: '👹 Erscheint erst, wenn ein Halbboss / Wächter erledigt wurde' },
  { id: 'all_monsters_cleared', label: '⚔️ Erscheint erst, wenn alle Gegner der Ebene besiegt wurden' },
  { id: 'secret_switch', label: '⚙️ Erscheint erst nach Aktivierung eines Geheimverstecks / Altars' },
];

// ============================================================================
// PROCEDURAL PBR TEXTURE GENERATOR (WebGL CanvasTexture Cache)
// ============================================================================
const _textureCache = new Map();

export function generateDungeonProceduralTexture(texDef, repeatScale = 1.0, weathering = 0.35) {
  const cacheKey = `${texDef.id}_${repeatScale}_${weathering}`;
  if (_textureCache.has(cacheKey)) return _textureCache.get(cacheKey);
  if (typeof document === 'undefined') return null;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Base fill
  ctx.fillStyle = texDef.baseHex || '#354442';
  ctx.fillRect(0, 0, 256, 256);

  // Pattern joints / mortar / veins
  ctx.strokeStyle = texDef.accentHex || '#1a2220';
  ctx.lineWidth = 4;

  if (texDef.pattern === 'flagstone' || texDef.pattern === 'brick') {
    const step = texDef.pattern === 'brick' ? 32 : 64;
    for (let y = 0; y < 256; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
      const offset = (y / step) % 2 === 0 ? 0 : step / 2;
      for (let x = offset; x < 256; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + step);
        ctx.stroke();
      }
    }
  } else if (texDef.pattern === 'grate') {
    ctx.fillStyle = '#0c0f12';
    for (let y = 8; y < 256; y += 32) {
      for (let x = 8; x < 256; x += 32) {
        ctx.fillRect(x, y, 20, 20);
      }
    }
  }

  // Glowing veins / cracks / runes
  if (texDef.veinHex) {
    ctx.strokeStyle = texDef.veinHex;
    ctx.lineWidth = texDef.pattern === 'cracked_magma' || texDef.pattern === 'runic' ? 2.5 : 1.5;
    for (let i = 0; i < 10; i++) {
      const sx = (i * 53) % 256;
      const sy = (i * 97) % 256;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo((sx + 38) % 256, (sy + 29) % 256);
      ctx.lineTo((sx + 72) % 256, (sy + 14) % 256);
      ctx.stroke();
    }
  }

  // Weathering / moss / soot speckles
  const speckCount = Math.floor(weathering * 220);
  ctx.fillStyle = texDef.accentHex || '#151a18';
  for (let i = 0; i < speckCount; i++) {
    const rx = (i * 73 + 19) % 252;
    const ry = (i * 41 + 7) % 252;
    ctx.fillRect(rx, ry, 4, 4);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatScale, repeatScale);
  tex.needsUpdate = true;
  _textureCache.set(cacheKey, tex);
  return tex;
}

// ============================================================================
// MAIN 3D DUNGEON DESIGNER STUDIO MODULE (Building-Designer Style)
// ============================================================================
export class AdminDungeonEditorModule {
  constructor(dashboard) {
    this.dashboard = dashboard;
    this.container = null;

    // Library of saved dungeons
    this.dungeons = this._loadDungeonsLibrary();
    this.currentDungeon = this.dungeons[0] || this._createDefaultDungeon();
    this.activeFloorIndex = 0;

    // 3D Studio Tool & Catalog State (matching Building Designer)
    this.activeCategory = 'blueprints';
    this.selectedBrushId = 'stamp_room_crypt_6x6';
    this.selectedCellKey = '7,4'; // Default inspected tile
    this.hoverCellKey = null;
    this.placementRotation = 0; // 0, 90, 180, 270 degrees
    this.inspectorTab = 'object'; // 'object' | 'rooms' | 'textures'
    this.showMini2D = true;

    // Building-Designer Style Actionbar & Visual Catalog Modal
    this.isCatalogOpen = false;
    this.catalogCategory = 'all';
    this.catalogSearch = '';
    this.actionbar = [
      'stamp_room_crypt_6x6',
      'stamp_corridor_straight_2x8',
      'wall_solid',
      'wall_candles',
      'door_locked',
      'breakable_wall',
      'decor_chest',
      'secret_stash',
      'trigger_plate',
      'spawner_miniboss',
    ];

    // Live 3D Playtest Controller
    this.playtest = new DungeonPlaytestController(this);

    // Three.js 3D Studio state
    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.animFrameId = null;
    this.dungeonGroup = null;
    this.ghostGroup = null;
    this.groundHitPlane = null;
    this.raycaster = new THREE.Raycaster();
    this.mouseNorm = new THREE.Vector2();
    this.orbitAngle = 0.65;
    this.orbitPitch = 0.72;
    this.orbitDist = 26;
    this.orbitTarget = new THREE.Vector3(0, 0, 0);
    this.lastTestLootResult = null;
    this._keyHandler = null;
  }

  mount(containerEl) {
    this.container = containerEl;
    this._bindGlobalKeys();
    this.render();
  }

  unmount() {
    if (this.playtest?.active) this.playtest.stop();
    this._unbindGlobalKeys();
    this._dispose3DViewport();
    this.container = null;
  }

  _bindGlobalKeys() {
    this._unbindGlobalKeys();
    this._keyHandler = (e) => {
      if (!this.container || this.playtest?.active) return;
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'KeyR') {
        e.preventDefault();
        this.placementRotation = (this.placementRotation + 90) % 360;
        const rotBtn = this.container.querySelector('#btn-rotate-brush');
        if (rotBtn) rotBtn.innerHTML = `🔄 R: ${this.placementRotation}°`;
        this._update3DGhostPreview();
      } else if (e.code === 'KeyB') {
        e.preventDefault();
        this.isCatalogOpen = !this.isCatalogOpen;
        this.render();
      }
    };
    if (typeof window !== 'undefined') {
      window.addEventListener?.('keydown', this._keyHandler);
    }
  }

  _unbindGlobalKeys() {
    if (this._keyHandler && typeof window !== 'undefined') {
      window.removeEventListener?.('keydown', this._keyHandler);
      this._keyHandler = null;
    }
  }

  _loadDungeonsLibrary() {
    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem('emberwild_custom_dungeons_v1');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      }
    } catch (e) {}
    return [this._createDefaultDungeon(), this._createDefaultHellmawDungeon()];
  }

  _saveDungeonsLibrary() {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('emberwild_custom_dungeons_v1', JSON.stringify(this.dungeons));
      }
    } catch (e) {}
  }

  _createDefaultDungeon() {
    const floor1 = this._createStarterFloor(1, 'Ebene 1: Krypta der Büßer', 'catacombs');
    const floor2 = this._createStarterFloor(2, 'Ebene 2: Versunkenes Sanktuarium', 'catacombs');
    return {
      id: 'dng_drowned_catacombs_custom',
      name: 'Die Versunkenen Katakomben',
      setting: 'catacombs',
      recommendedLevel: 8,
      textureConfig: {
        floorTexId: 'tex_catacombs_flagstone',
        wallTexId: 'tex_catacombs_ossuary',
        uvRepeat: 1.5,
        roughness: 0.8,
        metalness: 0.1,
        weathering: 0.4,
        emissiveIntensity: 0.0,
      },
      floors: [floor1, floor2],
    };
  }

  _createDefaultHellmawDungeon() {
    const floor1 = this._createStarterFloor(1, 'Ebene 1: Schlund der Asche', 'hellmaw');
    return {
      id: 'dng_hellmaw_citadel',
      name: 'Höllenschlund von Kaelor',
      setting: 'hellmaw',
      recommendedLevel: 22,
      textureConfig: {
        floorTexId: 'tex_hellmaw_basalt',
        wallTexId: 'tex_hellmaw_obsidian',
        uvRepeat: 1.2,
        roughness: 0.55,
        metalness: 0.35,
        weathering: 0.5,
        emissiveIntensity: 1.1,
      },
      floors: [floor1],
    };
  }

  _createStarterFloor(floorNumber = 1, title = 'Ebene 1', setting = 'catacombs') {
    const gridW = 16;
    const gridH = 12;
    const cells = {};

    for (let z = 1; z < gridH - 1; z++) {
      for (let x = 1; x < gridW - 1; x++) {
        cells[`${x},${z}`] = { floor: 'floor_stone', rot: 0 };
      }
    }

    for (let x = 1; x < gridW - 1; x++) {
      cells[`${x},1`].object = { type: x % 3 === 0 ? 'wall_candles' : 'wall_solid', category: 'walls', rot: 0 };
      cells[`${x},${gridH - 2}`].object = { type: 'wall_solid', category: 'walls', rot: 0 };
    }
    for (let z = 1; z < gridH - 1; z++) {
      cells[`1,${z}`].object = { type: 'wall_solid', category: 'walls', rot: 90 };
      cells[`${gridW - 2},${z}`].object = { type: 'wall_solid', category: 'walls', rot: 90 };
    }

    for (let z = 2; z < gridH - 2; z++) {
      if (z === 4) {
        cells[`7,${z}`].object = {
          type: 'door_locked',
          category: 'doors',
          rot: 90,
          lockedConfig: {
            requiredKeyId: `key_floor_${floorNumber}_abbot`,
            requiredKeyName: 'Rostiger Kryptaschüssel des Abts',
            consumeKey: false,
            lockedHint: 'Verschlossen! Ihr benötigt den Kryptaschüssel des Abts.',
          },
        };
      } else if (z === 7) {
        cells[`7,${z}`].object = {
          type: 'breakable_wall',
          category: 'breakables',
          rot: 90,
          breakableConfig: {
            maxHp: 250,
            hitsRequired: 3,
            damageType: 'any',
            debrisType: 'stone_rubble',
          },
        };
      } else {
        cells[`7,${z}`].object = { type: 'wall_solid', category: 'walls', rot: 90 };
      }
    }

    cells['8,7'].object = {
      type: 'secret_stash',
      category: 'secrets',
      rot: 0,
      secretConfig: {
        discoveryType: 'behind_breakable',
        perceptionRadius: 3.5,
        hintText: 'Hinter dem brüchigen Mauerwerk schimmert eine verborgene Truhe...',
      },
      lootConfig: {
        mode: 'random',
        dropChancePercent: 100,
        goldMin: 150,
        goldMax: 400,
        itemCountMin: 2,
        itemCountMax: 3,
        minRarity: 'rare',
        manualItems: [],
      },
    };

    cells['5,4'].object = {
      type: 'trigger_plate',
      category: 'triggers',
      rot: 0,
      triggerConfig: {
        targetAction: 'unlock_doors',
        note: 'Öffnet verborgene Riegel beim Betreten',
      },
    };

    cells['3,7'].object = {
      type: 'decor_chest',
      category: 'decor',
      rot: 0,
      lootConfig: {
        mode: 'random',
        dropChancePercent: 100,
        goldMin: 80,
        goldMax: 220,
        minRarity: 'uncommon',
        manualItems: [],
      },
    };

    cells['2,4'].object = {
      type: 'portal_outside',
      category: 'portals',
      rot: 0,
      portalConfig: {
        targetDestination: 'greyfields_chapel',
        targetLabel: 'Oberfläche: Kapelle der Grauen Felder',
        spawnCondition: 'immediate',
        conditionTargetId: '',
      },
    };

    cells['4,3'].object = {
      type: 'spawner_monster',
      category: 'spawners',
      rot: 0,
      spawnerConfig: {
        creatureId: setting === 'hellmaw' ? 'hellhound' : 'ghoulDrowned',
        count: 6,
        level: floorNumber * 5 + 2,
        hpMultiplier: 1.0,
        damageMultiplier: 1.0,
        aggroRadius: 10,
        respawnMode: 'on_reset',
        affixes: [],
        dropsKeyId: '',
      },
      lootConfig: {
        mode: 'random',
        dropChancePercent: 75,
        goldMin: 20,
        goldMax: 85,
        itemCountMin: 1,
        itemCountMax: 2,
        minRarity: 'common',
        manualItems: [],
      },
    };

    cells['5,6'].object = {
      type: 'spawner_miniboss',
      category: 'spawners',
      rot: 0,
      spawnerConfig: {
        creatureId: setting === 'hellmaw' ? 'hellWardenMalakor' : 'siltAbbot',
        count: 1,
        level: floorNumber * 5 + 4,
        hpMultiplier: 5.0,
        damageMultiplier: 2.2,
        aggroRadius: 12,
        respawnMode: 'once',
        affixes: ['armored', 'vampiric'],
        dropsKeyId: `key_floor_${floorNumber}_abbot`,
      },
      lootConfig: {
        mode: 'random',
        dropChancePercent: 100,
        goldMin: 200,
        goldMax: 450,
        itemCountMin: 2,
        itemCountMax: 3,
        minRarity: 'rare',
        manualItems: [],
      },
    };

    cells['10,4'].object = {
      type: 'spawner_boss',
      category: 'spawners',
      rot: 0,
      spawnerConfig: {
        creatureId: setting === 'hellmaw' ? 'archdemonIgnis' : 'motherDrowned',
        count: 1,
        level: floorNumber * 5 + 6,
        hpMultiplier: 15.0,
        damageMultiplier: 3.5,
        aggroRadius: 16,
        respawnMode: 'once',
        affixes: ['fire_enchanted', 'frenzied'],
        dropsKeyId: '',
      },
      lootConfig: {
        mode: 'random',
        dropChancePercent: 100,
        goldMin: 800,
        goldMax: 1600,
        itemCountMin: 3,
        itemCountMax: 5,
        minRarity: 'epic',
        manualItems: [],
      },
    };

    cells['11,4'].object = {
      type: 'portal_next',
      category: 'portals',
      rot: 0,
      portalConfig: {
        targetDestination: `floor_${floorNumber + 1}`,
        targetLabel: `Abstieg in Ebene ${floorNumber + 1}`,
        spawnCondition: 'boss_defeated',
        conditionTargetId: setting === 'hellmaw' ? 'archdemonIgnis' : 'motherDrowned',
      },
    };

    return {
      floorNumber,
      title,
      gridW,
      gridH,
      cells,
    };
  }

  getActiveFloor() {
    const floors = this.currentDungeon.floors || [];
    if (this.activeFloorIndex >= floors.length) this.activeFloorIndex = 0;
    return floors[this.activeFloorIndex];
  }

  // Expand the dungeon map frame dynamically in any direction or uniformly
  expandFloorBounds(floor, dir = 'all', amount = 4) {
    const addN = dir === 'north' || dir === 'all' ? amount : 0;
    const addS = dir === 'south' || dir === 'all' ? amount : 0;
    const addW = dir === 'west' || dir === 'all' ? amount : 0;
    const addE = dir === 'east' || dir === 'all' ? amount : 0;

    if (addN > 0 || addW > 0) {
      const shifted = {};
      for (const [k, v] of Object.entries(floor.cells || {})) {
        const [gx, gz] = k.split(',').map(Number);
        shifted[`${gx + addW},${gz + addN}`] = v;
      }
      floor.cells = shifted;
      if (this.selectedCellKey) {
        const [sx, sz] = this.selectedCellKey.split(',').map(Number);
        this.selectedCellKey = `${sx + addW},${sz + addN}`;
      }
    }
    floor.gridW = (floor.gridW || 16) + addW + addE;
    floor.gridH = (floor.gridH || 12) + addN + addS;
  }

  // ============================================================================
  // DUNGEON LOGIC & KEY-CHAIN VALIDATOR
  // ============================================================================
  validateDungeonFloor(floor) {
    const issues = [];
    const notices = [];
    const cells = Object.values(floor.cells || {});

    const lockedDoors = [];
    const droppedKeys = new Set();
    let hasEntrance = false;
    let hasExit = false;
    let bossCount = 0;
    let monsterCount = 0;

    for (const c of cells) {
      const obj = c.object;
      if (!obj) continue;
      if (obj.type === 'door_locked') {
        lockedDoors.push(obj.lockedConfig?.requiredKeyId || 'unbekannt');
      }
      if (obj.category === 'spawners') {
        const cfg = obj.spawnerConfig || {};
        if (cfg.dropsKeyId) droppedKeys.add(cfg.dropsKeyId);
        if (obj.type === 'spawner_boss') bossCount += cfg.count || 1;
        else monsterCount += cfg.count || 1;
      }
      if (obj.category === 'secrets' && obj.lootConfig?.manualItems) {
        obj.lootConfig.manualItems.forEach((it) => {
          if (it.itemId?.startsWith('key_')) droppedKeys.add(it.itemId);
        });
      }
      if (obj.type === 'portal_outside' || obj.type === 'portal_prev') hasEntrance = true;
      if (obj.type === 'portal_next' || obj.type === 'portal_outside') hasExit = true;
    }

    for (const keyId of lockedDoors) {
      if (keyId && !droppedKeys.has(keyId)) {
        issues.push(`Verschlossene Tür benötigt Schlüssel "${keyId}", aber kein Spawner/Versteck auf dieser Ebene lässt ihn fallen!`);
      } else if (keyId) {
        notices.push(`Schlüssel-Kette intakt: Schlüssel "${keyId}" wird auf dieser Ebene gedroppt.`);
      }
    }

    if (!hasEntrance) issues.push('Kein Eingangs-/Rückkehr-Teleportpunkt auf dieser Ebene platziert.');
    if (!hasExit) issues.push('Kein Ausgangs- oder Nächste-Ebene-Teleportpunkt vorhanden.');
    notices.push(`Besetzung: ${monsterCount} Monster/Wächter und ${bossCount} Hauptboss(e) aktiv.`);

    return {
      valid: issues.length === 0,
      issues,
      notices,
    };
  }

  // ============================================================================
  // RENDER 3D STUDIO UI (Building-Designer Style)
  // ============================================================================
  render() {
    if (!this.container) return;
    const wasPlaytesting = this.playtest?.active;
    if (!wasPlaytesting) {
      this._dispose3DViewport();
    }
    this.container.innerHTML = '';

    const d = this.currentDungeon;
    const floor = this.getActiveFloor();
    const settingDef = DUNGEON_SETTINGS[d.setting] || DUNGEON_SETTINGS.catacombs;
    const validation = this.validateDungeonFloor(floor);
    const activeBrushItem = this._findPaletteItem(this.selectedBrushId);

    const root = document.createElement('div');
    root.className = 'ew-admin-section ew-dungeon-3d-studio';

    // 1. STUDIO TOP BAR (ew-workshop-top-bar style)
    const topBar = document.createElement('div');
    topBar.className = 'ew-workshop-top-bar dng-studio-top-bar';
    topBar.innerHTML = `
      <div class="ew-ws-top-left" style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
        <span class="ew-ws-title">🏰 3D DUNGEON-DESIGNER</span>
        <select class="ew-admin-select ew-admin-select-compact" id="dng-select-preset" style="min-width:185px;">
          ${this.dungeons.map((dn) => `<option value="${escapeHtml(dn.id)}" ${dn.id === d.id ? 'selected' : ''}>🏰 ${escapeHtml(dn.name)} (${dn.floors.length} Eb.)</option>`).join('')}
        </select>
        <input type="text" class="ew-admin-input ew-admin-input-compact" id="dng-name-input" value="${escapeHtml(d.name)}" style="width:165px;" title="Dungeon-Name" />
        <select class="ew-admin-select ew-admin-select-compact" id="dng-setting-select" style="width:170px;">
          ${Object.values(DUNGEON_SETTINGS).map((s) => `<option value="${s.id}" ${d.setting === s.id ? 'selected' : ''}>${s.name}</option>`).join('')}
        </select>
      </div>

      <div class="ew-ws-top-center" style="display:flex;align-items:center;gap:6px;">
        <button class="ew-ws-btn" id="btn-expand-map-8" title="Kartenrahmen in alle Richtungen erweitern">
          ➕ Rahmen +8m (${floor.gridW * 2}×${floor.gridH * 2}m)
        </button>
        <button class="ew-ws-btn" id="btn-rotate-brush" title="Aktuelles Bauteil / Raum-Blueprint um 90° drehen (Taste R)">
          🔄 R: ${this.placementRotation}°
        </button>
        <button class="ew-ws-btn ${this.showMini2D ? 'primary' : ''}" id="btn-toggle-mini2d" title="2D-Architekten-Grundriss ein-/ausblenden">
          📐 Grundriss
        </button>
        <span class="ew-admin-count-pill" style="border-color:${validation.valid ? 'rgba(74,222,128,0.4)' : 'rgba(248,113,113,0.5)'};color:${validation.valid ? '#4ade80' : '#f87171'};">
          ${validation.valid ? '✓ Logik OK' : `⚠️ ${validation.issues.length} Warnung`}
        </span>
      </div>

      <div class="ew-ws-top-right" style="display:flex;align-items:center;gap:6px;">
        <button class="ew-ws-btn ${this.playtest.active ? 'danger' : 'primary'}" id="btn-toggle-playtest" style="font-weight:700;padding:6px 14px;border-width:2px;">
          ${this.playtest.active ? '⏹️ LIVE-TEST BEENDEN [Esc]' : '▶️ DUNGEON LIVE TESTEN'}
        </button>
        <button class="ew-ws-btn" id="btn-new-dungeon">+ Neu</button>
        <button class="ew-ws-btn" id="btn-export-dungeon">📥 JSON</button>
        <button class="ew-ws-btn primary" id="btn-save-dungeon">💾 Speichern</button>
      </div>
    `;
    root.appendChild(topBar);

    // 2. MAIN 3D STUDIO STAGE (Full-bleed 3D WebGL Viewport + Floating Overlays)
    const stage = document.createElement('div');
    stage.className = 'ew-dungeon-3d-stage';
    stage.innerHTML = `
      <!-- Full-bleed 3D Canvas Container -->
      <div class="dng-3d-viewport-pane" id="dng-3d-canvas-wrap"></div>

      <!-- Top-Center Active Brush & 3D Controls Banner -->
      <div class="dng-3d-hud-pill">
        ${this.playtest.active ? `
          <span>🎮 <b>LIVE-PLAYTEST AKTIV:</b> <b>WASD</b> Bewegen · <b>Leertaste / Linksklick</b> Angreifen & Mauern einreißen · <b>[E]</b> Tür / Truhe / Schalter / Portal</span>
        ` : `
          <span>🎯 Aktiv: <b style="color:var(--ew-gold-bright);">${escapeHtml(activeBrushItem?.name || 'Radierer')}</b> (${escapeHtml(activeBrushItem?.footprint || '2×2m')})</span>
          <span style="opacity:0.65;">|</span>
          <span><b>Linksklick in 3D:</b> Platzieren · <b>Rechtsklick:</b> Inspizieren · <b>Maus ziehen:</b> 3D-Kamera · <b>[R]</b> Drehen · <b>[B]</b> Baumenü</span>
        `}
      </div>

      <!-- Live Playtest Interactive HUD Overlay -->
      ${this.playtest.active ? this._buildPlaytestHudHTML() : ''}

      <!-- Floating Left 3-Tab Studio Inspector (matching Building Designer ew-ws-inspector) -->
      ${!this.playtest.active ? `
        <div class="ew-workshop-sidebar left ew-ws-inspector dng-floating-inspector">
          <div class="ew-ws-inspector-tabs">
            <button class="ew-ws-insp-tab ${this.inspectorTab === 'object' ? 'active' : ''}" data-dng-tab="object">🎯 1. Objekt & Loot</button>
            <button class="ew-ws-insp-tab ${this.inspectorTab === 'rooms' ? 'active' : ''}" data-dng-tab="rooms">🏗️ 2. Räume & Karte</button>
            <button class="ew-ws-insp-tab ${this.inspectorTab === 'textures' ? 'active' : ''}" data-dng-tab="textures">🎨 3. Setting & PBR</button>
          </div>
          <div class="ew-ws-inspector-body dng-inspector-scroll">
            ${this._buildStudioInspectorContent(d, floor, settingDef, validation)}
          </div>
        </div>
      ` : ''}

      <!-- Floating Right Multi-Floor Elevator & Mini-2D Map Overlay -->
      <div class="dng-right-floating-stack">
        <div class="ew-ws-floor-widget dng-floor-widget">
          <div class="ew-ws-floor-header">⏬ EBENEN (${d.floors.length})</div>
          <div class="ew-ws-floor-list">
            ${d.floors.map((fl, idx) => `
              <button class="ew-ws-floor-btn ${idx === this.activeFloorIndex ? 'active' : ''}" data-floor-idx="${idx}">
                <span>Ebene ${fl.floorNumber}</span>
                <small>${fl.gridW * 2}×${fl.gridH * 2}m</small>
              </button>
            `).join('')}
          </div>
          <button class="ew-ws-btn" id="btn-add-floor" style="width:100%;margin-top:6px;font-size:11px;">+ Neue Ebene</button>
        </div>

        ${this.showMini2D && !this.playtest.active ? this._buildMini2DOverlayHTML(floor) : ''}
      </div>

      <!-- Bottom Quick-Access Actionbar & Prominent BAUMENÜ [B] Button -->
      ${!this.playtest.active ? this._buildBottomActionbarHTML() : ''}

      <!-- Large Visual Asset & Blueprint Catalogue Modal Drawer (ew-ws-catalog-overlay) -->
      ${this.isCatalogOpen ? this._buildVisualCatalogModalHTML() : ''}
    `;

    root.appendChild(stage);
    this.container.appendChild(root);

    this._bindStudioEvents(root);
    this._init3DViewport(root.querySelector('#dng-3d-canvas-wrap'));
  }

  togglePlaytest(forceState) {
    const next = typeof forceState === 'boolean' ? forceState : !this.playtest.active;
    if (next) {
      this.isCatalogOpen = false;
      this.playtest.start();
    } else {
      this.playtest.stop();
    }
    this.render();
  }

  refreshPlaytestHUD() {
    if (!this.container) return;
    const statusEl = this.container.querySelector('#dng-playtest-status');
    if (statusEl) statusEl.textContent = this.playtest.statusMessage;
  }

  _buildPlaytestHudHTML() {
    const pt = this.playtest;
    const hpPct = Math.max(0, Math.min(100, Math.round((pt.heroHp / pt.heroMaxHp) * 100)));
    const aliveEnemies = pt.enemies.filter((e) => e.hp > 0).length;
    const keysArr = Array.from(pt.collectedKeys);

    return `
      <div class="dng-playtest-hud-panel">
        <div class="dng-pt-row">
          <div class="dng-pt-hp-box">
            <div style="display:flex;justify-content:space-between;font-size:11px;margin-bottom:3px;">
              <b>🛡️ Dungeon-Tester (Held)</b>
              <span>${pt.heroHp} / ${pt.heroMaxHp} HP</span>
            </div>
            <div class="dng-pt-hp-bar"><div class="dng-pt-hp-fill" style="width:${hpPct}%;"></div></div>
          </div>

          <div class="dng-pt-stat">
            <span>🗝️ Schlüsselbund</span>
            <b>${keysArr.length > 0 ? keysArr.map((k) => escapeHtml(k)).join(', ') : 'Keine Schlüssel'}</b>
          </div>

          <div class="dng-pt-stat">
            <span>💰 Beute & Gold</span>
            <b>${pt.collectedGold} Gold · ${pt.collectedLoot.length} Items</b>
          </div>

          <div class="dng-pt-stat">
            <span>👹 Verbleibende Gegner</span>
            <b>${aliveEnemies} aktiv</b>
          </div>

          <div class="dng-pt-actions">
            <button class="ew-ws-btn primary" id="btn-pt-attack">⚔️ Schlag [Space]</button>
            <button class="ew-ws-btn" id="btn-pt-interact">🖐️ Interagieren [E]</button>
            <button class="ew-ws-btn danger" id="btn-pt-stop">⏹️ Beenden</button>
          </div>
        </div>
        <div class="dng-pt-status-msg" id="dng-playtest-status">${escapeHtml(pt.statusMessage)}</div>
      </div>
    `;
  }

  _buildMini2DOverlayHTML(floor) {
    let gridCellsHtml = '';
    for (let z = 0; z < floor.gridH; z++) {
      for (let x = 0; x < floor.gridW; x++) {
        const key = `${x},${z}`;
        const cell = floor.cells[key];
        const isSelected = this.selectedCellKey === key;
        const obj = cell?.object;
        const palItem = obj ? this._findPaletteItem(obj.type) : (cell?.floor ? this._findPaletteItem(cell.floor) : null);
        const bg = cell?.floor === 'floor_liquid'
          ? 'rgba(29, 104, 138, 0.55)'
          : (cell?.floor === 'floor_chasm' ? 'rgba(5, 5, 8, 0.95)' : (cell?.floor ? 'rgba(53, 68, 66, 0.65)' : 'rgba(10, 12, 16, 0.85)'));

        gridCellsHtml += `
          <div class="dng-mini-cell ${isSelected ? 'selected' : ''} ${obj ? 'has-obj' : ''}"
               data-cell-key="${key}"
               style="background:${bg};"
               title="[${x},${z}] ${palItem ? palItem.name : 'Leer'}">
            ${obj ? `<span style="color:${palItem?.color || '#f5cd70'};">${palItem?.icon || '•'}</span>` : ''}
          </div>
        `;
      }
    }

    return `
      <div class="dng-mini-2d-card">
        <div class="dng-mini-2d-header">
          <span>📐 2D-Grundriss (${floor.gridW}×${floor.gridH})</span>
          <small>Klick: Platzieren · Rechtsklick: Auswahl</small>
        </div>
        <div class="dng-mini-2d-grid" style="grid-template-columns: repeat(${floor.gridW}, 20px);">
          ${gridCellsHtml}
        </div>
      </div>
    `;
  }

  _buildBottomActionbarHTML() {
    const slotsHtml = this.actionbar.map((itemId, idx) => {
      const item = this._findPaletteItem(itemId);
      if (!item) return '';
      const isSelected = this.selectedBrushId === item.id;
      const svg = getDungeonAssetSvgIllustration(item);
      return `
        <div class="ew-ws-action-slot ${isSelected ? 'active' : ''}"
             data-brush-id="${escapeHtml(item.id)}"
             title="${escapeHtml(item.name)} (${escapeHtml(item.footprint || '2×2m')}) — ${escapeHtml(item.desc)}">
          <span class="slot-key">${idx === 9 ? '0' : idx + 1}</span>
          <div class="slot-svg-preview">${svg}</div>
          <span class="slot-label">${escapeHtml(item.name)}</span>
        </div>
      `;
    }).join('');

    return `
      <div class="ew-ws-actionbar-container dng-bottom-actionbar">
        <div class="ew-ws-actionbar">
          ${slotsHtml}
          <div class="ew-ws-action-slot ${this.selectedBrushId === 'eraser' ? 'active' : ''}"
               data-brush-id="eraser"
               title="Objekt-Radierer: Entfernt Wand, Tür, Spawner oder Truhe von der angeklickten 3D-Kachel">
            <span class="slot-key">DEL</span>
            <div class="slot-svg-preview" style="display:flex;align-items:center;justify-content:center;font-size:22px;">🧹</div>
            <span class="slot-label">Radierer</span>
          </div>
        </div>

        <button class="ew-ws-catalog-trigger-btn" id="btn-open-dng-catalog">
          <span style="font-size:18px;">🏰</span>
          <div>
            <div style="font-weight:800;letter-spacing:0.05em;">BAUMENÜ & KATALOG [B]</div>
            <div style="font-size:10px;opacity:0.8;">Räume, Wände, Truhen, Auslöser, Spawner & Portale</div>
          </div>
        </button>
      </div>
    `;
  }

  _buildVisualCatalogModalHTML() {
    const categories = [
      { id: 'all', label: '🌟 Alle Assets' },
      { id: 'blueprints', label: '📐 Raum- & Gang-Blueprints' },
      { id: 'walls', label: '🧱 Wände & Säulen' },
      { id: 'floors', label: '⬛ Böden & Lava' },
      { id: 'doors', label: '🔐 Türen & Tore' },
      { id: 'breakables', label: '💥 Einreißbar' },
      { id: 'secrets', label: '💎 Geheimnisse' },
      { id: 'triggers', label: '⚡ Auslöser & Fallen' },
      { id: 'decor', label: '📦 Truhen & Deko' },
      { id: 'spawners', label: '👹 Monster- & Boss-Spawner' },
      { id: 'portals', label: '🌀 Teleportpunkte' },
    ];

    const q = this.catalogSearch.trim().toLowerCase();
    let allList = [];
    if (this.catalogCategory === 'all') {
      for (const list of Object.values(DUNGEON_PALETTE)) {
        allList = allList.concat(list);
      }
    } else {
      allList = DUNGEON_PALETTE[this.catalogCategory] || [];
    }

    if (q) {
      allList = allList.filter((it) =>
        it.name.toLowerCase().includes(q) ||
        it.desc.toLowerCase().includes(q) ||
        it.id.toLowerCase().includes(q)
      );
    }

    const cardsHtml = allList.map((it) => {
      const isActive = this.selectedBrushId === it.id;
      const inBar = this.actionbar.includes(it.id);
      const svg = getDungeonAssetSvgIllustration(it);
      return `
        <div class="ew-ws-cat-card ${isActive ? 'active' : ''}" data-cat-pick="${escapeHtml(it.id)}">
          <div class="ew-ws-cat-preview">
            ${svg}
            <span class="ew-ws-cat-footprint">${escapeHtml(it.footprint || '2×2m')}</span>
          </div>
          <div class="ew-ws-cat-info">
            <div class="ew-ws-cat-title">${it.icon} ${escapeHtml(it.name)}</div>
            <div class="ew-ws-cat-desc">${escapeHtml(it.desc)}</div>
            <div class="ew-ws-cat-actions">
              <button class="ew-ws-btn primary small" data-cat-use="${escapeHtml(it.id)}">
                🎯 In 3D platzieren
              </button>
              <button class="ew-ws-btn small" data-cat-pin="${escapeHtml(it.id)}" title="In die untere Schnellzugriffs-Leiste legen">
                ${inBar ? '★ In Leiste' : '+ In Leiste'}
              </button>
            </div>
          </div>
        </div>
      `;
    }).join('');

    return `
      <div class="ew-ws-catalog-overlay" id="dng-catalog-overlay">
        <div class="ew-ws-catalog-modal">
          <div class="ew-ws-catalog-header">
            <div>
              <h3>🏰 DUNGEON-BAUMENÜ & 3D-ASSET-KATALOG</h3>
              <p>Wähle Raum-Blueprints, Wände, verschlossene Türen, Truhen, Geheimverstecke, Auslöser, Spawner oder Portale mit direkter 3D-Vorschau.</p>
            </div>
            <div style="display:flex;align-items:center;gap:10px;">
              <input type="text" class="ew-admin-input" id="dng-cat-search" placeholder="🔍 Asset, Raum, Falle oder Boss suchen..." value="${escapeHtml(this.catalogSearch)}" style="width:260px;" />
              <button class="ew-ws-btn danger" id="btn-close-dng-catalog">✕ Schließen [B]</button>
            </div>
          </div>

          <div class="ew-ws-catalog-tabs">
            ${categories.map((c) => `
              <button class="ew-ws-cat-tab ${this.catalogCategory === c.id ? 'active' : ''}" data-cat-tab="${c.id}">
                ${c.label}
              </button>
            `).join('')}
          </div>

          <div class="ew-ws-catalog-grid">
            ${cardsHtml || '<div style="padding:30px;color:var(--ew-text-muted);">Keine passenden Dungeon-Assets gefunden.</div>'}
          </div>
        </div>
      </div>
    `;
  }

  _buildStudioInspectorContent(d, floor, settingDef, validation) {
    if (this.inspectorTab === 'rooms') {
      return `
        <div class="quest-sec-banner">
          <div class="quest-sec-title">🏗️ Karte & Räume dynamisch erweitern</div>
          <div class="quest-sec-hint">💡 Erweitere den Kartenrahmen frei in jede Himmelsrichtung oder wähle komplette Raum- & Gang-Blueprints zum direkten Stempeln im 3D-Editor.</div>
        </div>

        <div class="config-field">
          <div class="config-field-label"><span>Aktuelle Ebenen-Größe</span><b>${floor.gridW}×${floor.gridH} Zellen (${floor.gridW * 2}×${floor.gridH * 2}m)</b></div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:6px;">
            <button class="ew-ws-btn" data-expand-dir="north">⬆️ Norden +8m</button>
            <button class="ew-ws-btn" data-expand-dir="south">⬇️ Süden +8m</button>
            <button class="ew-ws-btn" data-expand-dir="west">⬅️ Westen +8m</button>
            <button class="ew-ws-btn" data-expand-dir="east">➡️ Osten +8m</button>
          </div>
          <button class="ew-ws-btn primary" data-expand-dir="all" style="width:100%;margin-top:6px;">
            ➕ Gesamten Kartenrahmen rundum vergrößern (+8m)
          </button>
        </div>

        <div class="quest-sec-title" style="margin:14px 0 8px 0;">📐 Raum- & Gang-Blueprints (Direkt-Auswahl)</div>
        <div class="dng-blueprint-stamp-list">
          ${DUNGEON_ROOM_BLUEPRINTS.map((bp) => `
            <div class="dng-bp-card ${this.selectedBrushId === bp.id ? 'active' : ''}" data-brush-id="${escapeHtml(bp.id)}">
              <div class="dng-bp-svg">${getDungeonAssetSvgIllustration(bp)}</div>
              <div class="dng-bp-meta">
                <b>${bp.icon} ${escapeHtml(bp.name)} <small>(${escapeHtml(bp.footprint)})</small></b>
                <span>${escapeHtml(bp.desc)}</span>
              </div>
            </div>
          `).join('')}
        </div>
      `;
    }

    if (this.inspectorTab === 'textures') {
      const tc = d.textureConfig || {};
      return `
        <div class="quest-sec-banner">
          <div class="quest-sec-title">🎨 Engine PBR-Textur & Atmosphären-Tuner</div>
          <div class="quest-sec-hint">💡 Alle Änderungen an Boden-/Wand-Texturen, Verwitterung und Magma-Glut werden sofort live in der 3D-Szene berechnet.</div>
        </div>

        <div class="config-field">
          <div class="config-field-label"><span>Boden-Haupttextur</span></div>
          <select class="ew-admin-select" id="dng-tex-floor">
            ${DUNGEON_TEXTURES.map((t) => `<option value="${t.id}" ${tc.floorTexId === t.id ? 'selected' : ''}>${t.name}</option>`).join('')}
          </select>
        </div>

        <div class="config-field" style="margin-top:8px;">
          <div class="config-field-label"><span>Wand- & Säulen-Textur</span></div>
          <select class="ew-admin-select" id="dng-tex-wall">
            ${DUNGEON_TEXTURES.map((t) => `<option value="${t.id}" ${tc.wallTexId === t.id ? 'selected' : ''}>${t.name}</option>`).join('')}
          </select>
        </div>

        <div class="config-field" style="margin-top:8px;">
          <div class="config-field-label">
            <span>Textur-Kachelung (UV-Scale)</span>
            <b class="config-val-display" id="val-dng-uv">${(tc.uvRepeat || 1.5).toFixed(1)}x</b>
          </div>
          <input type="range" class="ew-admin-slider" id="dng-slider-uv" min="0.5" max="4.0" step="0.1" value="${tc.uvRepeat || 1.5}" />
        </div>

        <div class="config-field" style="margin-top:8px;">
          <div class="config-field-label">
            <span>Rauheit (Roughness)</span>
            <b class="config-val-display" id="val-dng-rough">${(tc.roughness ?? 0.8).toFixed(2)}</b>
          </div>
          <input type="range" class="ew-admin-slider" id="dng-slider-rough" min="0.05" max="1.0" step="0.05" value="${tc.roughness ?? 0.8}" />
        </div>

        <div class="config-field" style="margin-top:8px;">
          <div class="config-field-label">
            <span>Verwitterung / Moos / Ruß</span>
            <b class="config-val-display" id="val-dng-weather">${Math.round((tc.weathering ?? 0.4) * 100)}%</b>
          </div>
          <input type="range" class="ew-admin-slider" id="dng-slider-weather" min="0" max="1.0" step="0.05" value="${tc.weathering ?? 0.4}" />
        </div>

        <div class="config-field" style="margin-top:8px;">
          <div class="config-field-label">
            <span>Emissive Magma- / Runen-Glut</span>
            <b class="config-val-display" id="val-dng-emissive">${(tc.emissiveIntensity ?? 0.0).toFixed(1)}</b>
          </div>
          <input type="range" class="ew-admin-slider" id="dng-slider-emissive" min="0.0" max="3.0" step="0.1" value="${tc.emissiveIntensity ?? 0.0}" />
        </div>
      `;
    }

    // Default Tab 1: Context-sensitive 3D Object & Loot Inspector + Validation summary
    return `
      ${this._buildRightInspectorHTML(floor)}
      <div class="dungeon-validation-bar" style="margin-top:12px;border-radius:8px;">
        ${validation.issues.map((iss) => `<div class="val-chip error" style="margin-bottom:4px;">⚠️ ${escapeHtml(iss)}</div>`).join('')}
        ${validation.notices.map((not) => `<div class="val-chip ok" style="margin-bottom:4px;">✓ ${escapeHtml(not)}</div>`).join('')}
      </div>
    `;
  }

  _buildRightInspectorHTML(floor) {
    const key = this.selectedCellKey;
    const cell = key ? floor.cells[key] : null;
    const obj = cell?.object;

    if (!key || !cell) {
      return `
        <div style="padding:18px;color:var(--ew-text-muted);text-align:center;">
          Klicke mit <b>Rechtsklick</b> (oder Linksklick) direkt in der 3D-Szene auf ein platziertes Objekt (Tür, Spawner, Truhe, Auslöser, Geheimnis oder Portal), um alle Eigenschaften zu konfigurieren.
        </div>
      `;
    }

    const palItem = obj ? this._findPaletteItem(obj.type) : this._findPaletteItem(cell.floor);
    const allItems = itemCatalogue.getAll();
    const previewSvg = palItem ? getDungeonAssetSvgIllustration(palItem) : '';

    return `
      <div class="dng-insp-selected-header">
        <div class="dng-insp-svg-thumb">${previewSvg}</div>
        <div style="flex:1;">
          <div style="font-size:13px;font-weight:700;color:var(--ew-gold-bright);">${palItem?.icon || '⬛'} ${escapeHtml(palItem?.name || 'Bodenkachel')}</div>
          <div style="font-size:11px;color:var(--ew-text-muted);">Position [${key}] · Rotation: ${obj?.rot ?? cell?.rot ?? 0}°</div>
        </div>
        ${obj ? `<button class="ew-ws-btn danger small" id="btn-delete-cell-obj" title="Objekt löschen">🗑️</button>` : ''}
      </div>

      <div class="dungeon-inspector-fields">
        <!-- 1. LOCKED DOOR INSPECTOR -->
        ${obj?.type === 'door_locked' ? `
          <div class="quest-sec-banner">
            <div class="quest-sec-title">🔐 Verschlossene Tür (Schlüssel-Konfiguration)</div>
            <div class="quest-sec-hint">💡 Bestimme die Schlüssel-ID, die der Spieler besitzen muss. Du kannst dieselbe Schlüssel-ID bei einem Halbboss-Spawner oder Geheimversteck eintragen!</div>
          </div>
          <div class="config-field">
            <div class="config-field-label"><span>Benötigte Schlüssel-ID</span></div>
            <input type="text" class="ew-admin-input" id="insp-key-id" value="${escapeHtml(obj.lockedConfig?.requiredKeyId || 'key_crypt_1')}" />
          </div>
          <div class="config-field" style="margin-top:8px;">
            <div class="config-field-label"><span>Anzeigename des Schlüssels</span></div>
            <input type="text" class="ew-admin-input" id="insp-key-name" value="${escapeHtml(obj.lockedConfig?.requiredKeyName || 'Altes Kryptasiegel')}" />
          </div>
          <div class="config-field" style="margin-top:8px;">
            <div class="config-field-label"><span>Schlüssel beim Aufschließen verbrauchen?</span></div>
            <select class="ew-admin-select" id="insp-key-consume">
              <option value="false" ${!obj.lockedConfig?.consumeKey ? 'selected' : ''}>Nein (Schlüssel bleibt im Schlüsselbund)</option>
              <option value="true" ${obj.lockedConfig?.consumeKey ? 'selected' : ''}>Ja (Einmaliger Verbrauch)</option>
            </select>
          </div>
        ` : ''}

        <!-- 1B. TRIGGERS / SWITCHES / TRAPS INSPECTOR -->
        ${obj?.category === 'triggers' ? `
          <div class="quest-sec-banner">
            <div class="quest-sec-title">⚡ Auslöser, Schalter & Fallen</div>
            <div class="quest-sec-hint">💡 Bestimme, was passiert, wenn der Spieler die Bodenplatte betritt oder den Wandschalter im Live-Test mit [E] betätigt.</div>
          </div>
          <div class="config-field">
            <div class="config-field-label"><span>Ausgelöste Aktion</span></div>
            <select class="ew-admin-select" id="insp-trigger-action">
              <option value="unlock_doors" ${obj.triggerConfig?.targetAction === 'unlock_doors' ? 'selected' : ''}>🔓 Verschlossene Tore & Siegel entriegeln</option>
              <option value="reveal_secret" ${obj.triggerConfig?.targetAction === 'reveal_secret' ? 'selected' : ''}>💎 Geheimverstecke & Illusionswände enthüllen</option>
              <option value="activate_portal" ${obj.triggerConfig?.targetAction === 'activate_portal' ? 'selected' : ''}>🌀 Teleportpunkt sofort aktivieren</option>
              <option value="spike_damage" ${obj.triggerConfig?.targetAction === 'spike_damage' ? 'selected' : ''}>🩸 Fallenschaden auslösen (Stachelfalle)</option>
            </select>
          </div>
        ` : ''}

        <!-- 2. BREAKABLE WALL / DOOR INSPECTOR -->
        ${obj?.category === 'breakables' ? `
          <div class="quest-sec-banner">
            <div class="quest-sec-title">💥 Einreißbare Wand / Tür</div>
            <div class="quest-sec-hint">💡 Spieler können diese Barriere im Live-Test mit Angriffen durchbrechen, um versteckte Kammern freizulegen.</div>
          </div>
          <div class="config-field">
            <div class="config-field-label">
              <span>Struktur-Lebenspunkte (HP)</span>
              <b class="config-val-display" id="val-insp-bhp">${obj.breakableConfig?.maxHp || 250} HP</b>
            </div>
            <input type="range" class="ew-admin-slider" id="insp-breakable-hp" min="50" max="3000" step="50" value="${obj.breakableConfig?.maxHp || 250}" />
          </div>
          <div class="config-field" style="margin-top:8px;">
            <div class="config-field-label"><span>Benötigte Trefferanzahl</span></div>
            <input type="number" class="ew-admin-input" id="insp-breakable-hits" value="${obj.breakableConfig?.hitsRequired || 3}" min="1" max="25" />
          </div>
          <div class="config-field" style="margin-top:8px;">
            <div class="config-field-label"><span>Erforderliche Schadensart</span></div>
            <select class="ew-admin-select" id="insp-breakable-dmgtype">
              <option value="any" ${obj.breakableConfig?.damageType === 'any' ? 'selected' : ''}>Alle Waffen & Fähigkeiten</option>
              <option value="heavy_pickaxe" ${obj.breakableConfig?.damageType === 'heavy_pickaxe' ? 'selected' : ''}>Nur schwere Hiebwaffen / Spitzhacke</option>
              <option value="explosive_magic" ${obj.breakableConfig?.damageType === 'explosive_magic' ? 'selected' : ''}>Nur Feuer- / Explosiv-Magie</option>
            </select>
          </div>
        ` : ''}

        <!-- 3. SECRET STASH INSPECTOR -->
        ${obj?.category === 'secrets' ? `
          <div class="quest-sec-banner">
            <div class="quest-sec-title">💎 Geheimversteck & Entdeckung</div>
            <div class="quest-sec-hint">💡 Konfiguriere, wie der Spieler dieses Versteck aufspürt.</div>
          </div>
          <div class="config-field">
            <div class="config-field-label"><span>Entdeckungs-Mechanismus</span></div>
            <select class="ew-admin-select" id="insp-secret-type">
              <option value="perception_radius" ${obj.secretConfig?.discoveryType === 'perception_radius' ? 'selected' : ''}>Wahrnehmungs-Radius (Aufleuchten bei Nähe)</option>
              <option value="behind_breakable" ${obj.secretConfig?.discoveryType === 'behind_breakable' ? 'selected' : ''}>Hinter einreißbarer Mauer</option>
              <option value="hidden_lever" ${obj.secretConfig?.discoveryType === 'hidden_lever' ? 'selected' : ''}>Verborgener Wandschalter</option>
              <option value="vaelith_pulse" ${obj.secretConfig?.discoveryType === 'vaelith_pulse' ? 'selected' : ''}>Vaelith-Resonanz-Impuls</option>
            </select>
          </div>
        ` : ''}

        <!-- 4. MONSTER / MINIBOSS / BOSS SPAWNER INSPECTOR -->
        ${obj?.category === 'spawners' ? `
          <div class="quest-sec-banner">
            <div class="quest-sec-title">👹 Spawner: Anzahl, Stärke & Schlüssel-Drop</div>
            <div class="quest-sec-hint">💡 Stelle Kreaturentyp, Gruppengröße, Stufen-Skalierung, Lebens-/Schadens-Faktor und optionale Schlüssel-Drops ein.</div>
          </div>

          <div class="config-field">
            <div class="config-field-label"><span>Kreatur / Halbboss / Boss</span></div>
            <select class="ew-admin-select" id="insp-spawner-creature">
              ${DUNGEON_CREATURES.map((cr) => `<option value="${cr.id}" ${obj.spawnerConfig?.creatureId === cr.id ? 'selected' : ''}>${cr.name}</option>`).join('')}
            </select>
          </div>

          <div class="config-field" style="margin-top:8px;">
            <div class="config-field-label">
              <span>Anzahl Gegner (Spawn-Menge)</span>
              <b class="config-val-display" id="val-insp-count">${obj.spawnerConfig?.count || 1}x</b>
            </div>
            <input type="range" class="ew-admin-slider" id="insp-spawner-count" min="1" max="25" step="1" value="${obj.spawnerConfig?.count || 1}" />
          </div>

          <div class="config-field" style="margin-top:8px;">
            <div class="config-field-label">
              <span>Gegner-Stufe (Level)</span>
              <b class="config-val-display" id="val-insp-lvl">Stufe ${obj.spawnerConfig?.level || 10}</b>
            </div>
            <input type="range" class="ew-admin-slider" id="insp-spawner-lvl" min="1" max="60" step="1" value="${obj.spawnerConfig?.level || 10}" />
          </div>

          <div class="config-field" style="margin-top:8px;">
            <div class="config-field-label">
              <span>Lebenspunkte-Stärke (HP-Multiplikator)</span>
              <b class="config-val-display" id="val-insp-hp">${(obj.spawnerConfig?.hpMultiplier || 1.0).toFixed(1)}x</b>
            </div>
            <input type="range" class="ew-admin-slider" id="insp-spawner-hp" min="0.5" max="20.0" step="0.5" value="${obj.spawnerConfig?.hpMultiplier || 1.0}" />
          </div>

          <div class="config-field" style="margin-top:8px;">
            <div class="config-field-label">
              <span>Angriffs-Stärke (Schadens-Multiplikator)</span>
              <b class="config-val-display" id="val-insp-dmg">${(obj.spawnerConfig?.damageMultiplier || 1.0).toFixed(1)}x</b>
            </div>
            <input type="range" class="ew-admin-slider" id="insp-spawner-dmg" min="0.5" max="10.0" step="0.2" value="${obj.spawnerConfig?.damageMultiplier || 1.0}" />
          </div>

          <div class="config-field" style="margin-top:8px;">
            <div class="config-field-label"><span>Garantierter Schlüssel-Drop (für verschlossene Türen)</span></div>
            <input type="text" class="ew-admin-input" id="insp-spawner-keydrop" value="${escapeHtml(obj.spawnerConfig?.dropsKeyId || '')}" placeholder="Optional: z.B. key_floor_1_abbot" />
          </div>
        ` : ''}

        <!-- 5. LOOT CONFIGURATOR (FOR SPAWNERS, SECRETS & CHESTS) -->
        ${(obj?.category === 'spawners' || obj?.category === 'secrets' || obj?.type === 'decor_chest') ? this._buildLootConfiguratorHTML(obj, allItems) : ''}

        <!-- 6. TELEPORTER / PORTAL INSPECTOR -->
        ${obj?.category === 'portals' ? `
          <div class="quest-sec-banner">
            <div class="quest-sec-title">🌀 Teleportpunkt & Erscheinungs-Bedingung</div>
            <div class="quest-sec-hint">💡 Lege fest, wohin dieser Teleportpunkt führt und ob er erst erscheint, nachdem eine Aufgabe (z.B. Boss-Sieg oder Säuberung der Ebene) erfüllt wurde!</div>
          </div>

          <div class="config-field">
            <div class="config-field-label"><span>Zielort des Teleporters</span></div>
            <select class="ew-admin-select" id="insp-portal-dest">
              <option value="next_floor" ${obj.portalConfig?.targetDestination?.includes('floor') ? 'selected' : ''}>⏬ Nächste Dungeon-Ebene (+1)</option>
              <option value="prev_floor">⏫ Vorherige Dungeon-Ebene (-1)</option>
              <option value="greyfields_chapel" ${obj.portalConfig?.targetDestination === 'greyfields_chapel' ? 'selected' : ''}>☀️ Nach draußen: Graue Felder (Kapelle)</option>
              <option value="town_emberwatch">🏰 Nach draußen: Feste Emberwatch</option>
              <option value="underworld_kaelor">🔥 Unterwelt-Metropole Kaelor</option>
            </select>
          </div>

          <div class="config-field" style="margin-top:8px;">
            <div class="config-field-label"><span>Wann erscheint / aktiviert sich der Teleporter?</span></div>
            <select class="ew-admin-select" id="insp-portal-cond">
              ${PORTAL_CONDITIONS.map((pc) => `<option value="${pc.id}" ${obj.portalConfig?.spawnCondition === pc.id ? 'selected' : ''}>${pc.label}</option>`).join('')}
            </select>
          </div>

          <div class="config-field" style="margin-top:8px;">
            <div class="config-field-label"><span>Verknüpfte Boss- / Halbboss-ID (falls bedingt)</span></div>
            <input type="text" class="ew-admin-input" id="insp-portal-target" value="${escapeHtml(obj.portalConfig?.conditionTargetId || '')}" placeholder="z.B. motherDrowned, siltAbbot" />
          </div>
        ` : ''}
      </div>
    `;
  }

  _buildLootConfiguratorHTML(obj, allItems) {
    obj.lootConfig = obj.lootConfig || {
      mode: 'random',
      dropChancePercent: 85,
      goldMin: 50,
      goldMax: 250,
      itemCountMin: 1,
      itemCountMax: 3,
      minRarity: 'uncommon',
      manualItems: [],
    };
    const lc = obj.lootConfig;

    return `
      <div class="dungeon-loot-config-box" style="margin-top:14px;">
        <div class="quest-sec-banner">
          <div class="quest-sec-title">🎁 Loot-Konfigurator (Zufallsgenerator vs. Manuell)</div>
          <div class="backup-filter-pills" style="margin-top:6px;">
            <button class="backup-pill ${lc.mode === 'random' ? 'active' : ''}" id="btn-loot-mode-random">🎲 Zufallsgenerator</button>
            <button class="backup-pill ${lc.mode === 'manual' ? 'active' : ''}" id="btn-loot-mode-manual">🎯 Manuelle Loot-Tabelle</button>
          </div>
        </div>

        ${lc.mode === 'random' ? `
          <div class="config-field">
            <div class="config-field-label">
              <span>Drop-Wahrscheinlichkeit</span>
              <b class="config-val-display" id="val-loot-chance">${lc.dropChancePercent ?? 85}%</b>
            </div>
            <input type="range" class="ew-admin-slider" id="insp-loot-chance" min="0" max="100" step="5" value="${lc.dropChancePercent ?? 85}" />
          </div>

          <div class="config-field" style="margin-top:8px;">
            <div class="config-field-label"><span>Gold-Spanne (Min – Max)</span></div>
            <div style="display:flex;gap:8px;">
              <input type="number" class="ew-admin-input" id="insp-loot-gmin" value="${lc.goldMin ?? 50}" min="0" />
              <input type="number" class="ew-admin-input" id="insp-loot-gmax" value="${lc.goldMax ?? 250}" min="0" />
            </div>
          </div>

          <div class="config-field" style="margin-top:8px;">
            <div class="config-field-label"><span>Mindest-Seltenheit (Rarity)</span></div>
            <select class="ew-admin-select" id="insp-loot-rarity">
              <option value="common" ${lc.minRarity === 'common' ? 'selected' : ''}>⚪ Gewöhnlich (Common+)</option>
              <option value="uncommon" ${lc.minRarity === 'uncommon' ? 'selected' : ''}>🟢 Ungewöhnlich (Uncommon+)</option>
              <option value="rare" ${lc.minRarity === 'rare' ? 'selected' : ''}>🔵 Selten (Rare+)</option>
              <option value="epic" ${lc.minRarity === 'epic' ? 'selected' : ''}>🟣 Episch (Epic+)</option>
              <option value="legendary" ${lc.minRarity === 'legendary' ? 'selected' : ''}>🟠 Legendär (Legendary)</option>
            </select>
          </div>

          <div style="margin-top:10px;">
            <button class="ew-admin-btn ew-admin-btn-secondary small" id="btn-roll-test-loot" style="width:100%;">
              🎲 Zufalls-Loot jetzt Probe-Auswürfeln
            </button>
            ${this.lastTestLootResult ? `
              <div class="test-loot-preview-box">
                <b>Probe-Wurf:</b> ${escapeHtml(this.lastTestLootResult)}
              </div>
            ` : ''}
          </div>
        ` : `
          <div class="config-field">
            <div class="config-field-label"><span>Gegenstand zur Loot-Liste hinzufügen</span></div>
            <div style="display:flex;gap:6px;margin-top:4px;">
              <select class="ew-admin-select" id="insp-add-manual-item" style="flex:1;">
                ${allItems.map((it) => `<option value="${escapeHtml(it.id)}">[${it.rarity}] ${escapeHtml(it.name)}</option>`).join('')}
              </select>
              <button class="ew-admin-btn ew-admin-btn-secondary small" id="btn-add-manual-loot">+ Add</button>
            </div>
            <div class="linked-quests-pill-list" style="margin-top:8px;">
              ${(lc.manualItems || []).map((m, idx) => `
                <div class="linked-quest-pill">
                  <span>🎁 <b>${escapeHtml(m.name || m.itemId)}</b> (${m.chance || 100}%)</span>
                  <button class="btn-remove-manual-loot" data-ml-idx="${idx}">✕</button>
                </div>
              `).join('')}
            </div>
          </div>
        `}
      </div>
    `;
  }

  _findPaletteItem(typeId) {
    for (const list of Object.values(DUNGEON_PALETTE)) {
      const found = list.find((it) => it.id === typeId);
      if (found) return found;
    }
    return null;
  }

  // ============================================================================
  // LIVE 3D THREE.JS STUDIO VIEWPORT (3D Raycast Placement, Ghost Preview & Playtest)
  // ============================================================================
  _init3DViewport(wrapEl) {
    if (!wrapEl || typeof window === 'undefined') return;

    const width = Math.max(480, wrapEl.clientWidth || 960);
    const height = Math.max(420, wrapEl.clientHeight || 620);

    const settingDef = DUNGEON_SETTINGS[this.currentDungeon.setting] || DUNGEON_SETTINGS.catacombs;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(settingDef.fogColor);
    scene.fog = new THREE.FogExp2(settingDef.fogColor, settingDef.fogDensity);

    const camera = new THREE.PerspectiveCamera(48, width / height, 0.5, 220);
    let renderer = null;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true });
      renderer.setSize(width, height);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.shadowMap.enabled = true;
      wrapEl.appendChild(renderer.domElement);
    } catch (e) {
      return;
    }

    const hemi = new THREE.HemisphereLight(settingDef.ambientColor, '#090c10', settingDef.ambientIntensity);
    scene.add(hemi);

    const dir = new THREE.DirectionalLight('#ffffff', 0.9);
    dir.position.set(14, 28, 16);
    scene.add(dir);

    // Subtle 2m Studio Reference Grid & Invisible Ground Raycast Plane
    const floor = this.getActiveFloor();
    const gridExtent = Math.max(floor.gridW, floor.gridH) * 2 + 16;
    const gridHelper = new THREE.GridHelper(gridExtent, Math.round(gridExtent / 2), '#c5a059', '#1e293b');
    gridHelper.position.y = -0.12;
    scene.add(gridHelper);

    const groundHitPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(300, 300),
      new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide })
    );
    groundHitPlane.rotation.x = -Math.PI / 2;
    groundHitPlane.position.y = 0;
    scene.add(groundHitPlane);

    const dungeonGroup = new THREE.Group();
    scene.add(dungeonGroup);

    const ghostGroup = new THREE.Group();
    scene.add(ghostGroup);

    this.scene = scene;
    this.camera = camera;
    this.renderer = renderer;
    this.dungeonGroup = dungeonGroup;
    this.ghostGroup = ghostGroup;
    this.groundHitPlane = groundHitPlane;

    this._rebuild3DMeshes();
    if (!this.playtest.active) {
      this._updateCameraOrbit();
    } else if (this.playtest.heroMesh) {
      this.scene.add(this.playtest.heroMesh);
    }

    // 3D Studio Mouse Controls: Drag to Orbit, Click to Place in 3D, Right-Click to Inspect
    let isDragging = false;
    let dragDist = 0;
    let prevX = 0;
    let prevY = 0;
    let downButton = 0;
    const dom = renderer.domElement;

    const getCellFromMouseEvent = (e) => {
      const rect = dom.getBoundingClientRect();
      this.mouseNorm.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.mouseNorm.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.mouseNorm, this.camera);
      const hits = this.raycaster.intersectObject(this.groundHitPlane);
      if (!hits || hits.length === 0) return null;
      const pt = hits[0].point;
      const fl = this.getActiveFloor();
      const cellSize = 2.0;
      const offsetX = -(fl.gridW * cellSize) / 2;
      const offsetZ = -(fl.gridH * cellSize) / 2;
      const gx = Math.floor((pt.x - offsetX) / cellSize);
      const gz = Math.floor((pt.z - offsetZ) / cellSize);
      if (gx < 0 || gz < 0 || gx >= fl.gridW || gz >= fl.gridH) return null;
      return { gx, gz, key: `${gx},${gz}`, wx: offsetX + gx * cellSize + cellSize / 2, wz: offsetZ + gz * cellSize + cellSize / 2 };
    };

    dom.addEventListener('contextmenu', (e) => e.preventDefault());

    dom.addEventListener('mousedown', (e) => {
      if (this.playtest.active) {
        if (e.button === 0) this.playtest.triggerHeroAttack();
        return;
      }
      isDragging = true;
      dragDist = 0;
      downButton = e.button;
      prevX = e.clientX;
      prevY = e.clientY;
    });

    window.addEventListener('mouseup', (e) => {
      if (!isDragging) return;
      isDragging = false;
      if (this.playtest.active) return;

      // If mouse barely moved, treat as 3D Click Placement (LMB) or 3D Inspect Selection (RMB)
      if (dragDist < 6 && e.target === dom) {
        const hit = getCellFromMouseEvent(e);
        if (!hit) return;
        const fl = this.getActiveFloor();
        if (downButton === 0) {
          this._applyBrushToCell(fl, hit.key);
          this.selectedCellKey = hit.key;
          this.render();
        } else if (downButton === 2) {
          this.selectedCellKey = hit.key;
          this.inspectorTab = 'object';
          this.render();
        }
      }
    });

    dom.addEventListener('mousemove', (e) => {
      if (this.playtest.active) return;
      if (isDragging) {
        const dx = e.clientX - prevX;
        const dy = e.clientY - prevY;
        dragDist += Math.abs(dx) + Math.abs(dy);
        prevX = e.clientX;
        prevY = e.clientY;
        if (dragDist > 4) {
          this.orbitAngle -= dx * 0.008;
          this.orbitPitch = Math.max(0.22, Math.min(1.45, this.orbitPitch + dy * 0.008));
          this._updateCameraOrbit();
        }
        return;
      }
      const hit = getCellFromMouseEvent(e);
      const nextKey = hit ? hit.key : null;
      if (nextKey !== this.hoverCellKey) {
        this.hoverCellKey = nextKey;
        this._update3DGhostPreview();
      }
    });

    dom.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.orbitDist = Math.max(8, Math.min(68, this.orbitDist + e.deltaY * 0.02));
      if (!this.playtest.active) this._updateCameraOrbit();
    }, { passive: false });

    const animate = () => {
      if (!this.renderer) return;
      if (typeof requestAnimationFrame === 'function') {
        this.animFrameId = requestAnimationFrame(animate);
      }
      if (this.playtest?.active) {
        this.playtest.update(0.016);
      }
      this.renderer.render(this.scene, this.camera);
    };
    animate();
  }

  _updateCameraOrbit() {
    if (!this.camera) return;
    const x = this.orbitTarget.x + this.orbitDist * Math.sin(this.orbitPitch) * Math.sin(this.orbitAngle);
    const y = this.orbitTarget.y + this.orbitDist * Math.cos(this.orbitPitch);
    const z = this.orbitTarget.z + this.orbitDist * Math.sin(this.orbitPitch) * Math.cos(this.orbitAngle);
    this.camera.position.set(x, y, z);
    this.camera.lookAt(this.orbitTarget);
  }

  _update3DGhostPreview() {
    if (!this.ghostGroup) return;
    while (this.ghostGroup.children.length > 0) {
      this.ghostGroup.remove(this.ghostGroup.children[0]);
    }
    if (!this.hoverCellKey || this.playtest?.active) return;

    const floor = this.getActiveFloor();
    const [gx, gz] = this.hoverCellKey.split(',').map(Number);
    const cellSize = 2.0;
    const offsetX = -(floor.gridW * cellSize) / 2;
    const offsetZ = -(floor.gridH * cellSize) / 2;
    const wx = offsetX + gx * cellSize + cellSize / 2;
    const wz = offsetZ + gz * cellSize + cellSize / 2;

    const item = this._findPaletteItem(this.selectedBrushId);
    const settingDef = DUNGEON_SETTINGS[this.currentDungeon.setting] || DUNGEON_SETTINGS.catacombs;

    // Highlight cursor ring on ground
    const ringMat = new THREE.MeshBasicMaterial({
      color: this.selectedBrushId === 'eraser' ? '#ef4444' : '#f5cd70',
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
    });

    if (item?.category === 'blueprints') {
      const rot = ((this.placementRotation % 360) + 360) % 360;
      const swap = rot === 90 || rot === 270;
      const w = (swap ? item.stampH : item.stampW) * cellSize;
      const h = (swap ? item.stampW : item.stampH) * cellSize;
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(w, 2.2, h),
        new THREE.MeshBasicMaterial({ color: '#f5cd70', wireframe: true, transparent: true, opacity: 0.75 })
      );
      box.position.set(wx, 1.1, wz);
      this.ghostGroup.add(box);
      return;
    }

    const pad = new THREE.Mesh(new THREE.RingGeometry(0.65, 0.92, 24), ringMat);
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(wx, 0.16, wz);
    this.ghostGroup.add(pad);

    if (!item || item.category === 'floors') return;

    const ghostMat = new THREE.MeshStandardMaterial({
      color: item.color || '#f5cd70',
      transparent: true,
      opacity: 0.5,
    });
    const mesh = createDetailedDungeonObject3D(
      { type: item.id, category: item.category, rot: this.placementRotation },
      ghostMat,
      settingDef,
      true
    );
    mesh.position.set(wx, 0, wz);
    this.ghostGroup.add(mesh);
  }

  _rebuild3DMeshes() {
    if (!this.dungeonGroup) return;
    while (this.dungeonGroup.children.length > 0) {
      this.dungeonGroup.remove(this.dungeonGroup.children[0]);
    }

    const d = this.currentDungeon;
    const floor = this.getActiveFloor();
    const settingDef = DUNGEON_SETTINGS[d.setting] || DUNGEON_SETTINGS.catacombs;
    const tc = d.textureConfig || {};

    const floorTexDef = DUNGEON_TEXTURES.find((t) => t.id === tc.floorTexId) || DUNGEON_TEXTURES[0];
    const wallTexDef = DUNGEON_TEXTURES.find((t) => t.id === tc.wallTexId) || DUNGEON_TEXTURES[1];

    const floorMap = generateDungeonProceduralTexture(floorTexDef, tc.uvRepeat || 1.5, tc.weathering ?? 0.4);
    const wallMap = generateDungeonProceduralTexture(wallTexDef, tc.uvRepeat || 1.5, tc.weathering ?? 0.4);

    const floorMat = new THREE.MeshStandardMaterial({
      color: floorTexDef.baseHex,
      map: floorMap,
      roughness: tc.roughness ?? floorTexDef.roughness,
      metalness: tc.metalness ?? floorTexDef.metalness,
      emissive: new THREE.Color(floorTexDef.emissiveHex || '#000000'),
      emissiveIntensity: tc.emissiveIntensity ?? floorTexDef.emissiveIntensity,
    });

    const wallMat = new THREE.MeshStandardMaterial({
      color: wallTexDef.baseHex,
      map: wallMap,
      roughness: tc.roughness ?? wallTexDef.roughness,
      metalness: tc.metalness ?? wallTexDef.metalness,
      emissive: new THREE.Color(wallTexDef.emissiveHex || '#000000'),
      emissiveIntensity: (tc.emissiveIntensity ?? wallTexDef.emissiveIntensity) * 0.6,
    });

    const liquidMat = new THREE.MeshStandardMaterial({
      color: settingDef.liquidColor,
      emissive: new THREE.Color(settingDef.liquidEmissive),
      emissiveIntensity: d.setting === 'hellmaw' ? 1.4 : 0.6,
      roughness: 0.25,
      metalness: 0.1,
    });

    const cellSize = 2.0;
    const offsetX = -(floor.gridW * cellSize) / 2;
    const offsetZ = -(floor.gridH * cellSize) / 2;
    const tileGeo = new THREE.BoxGeometry(cellSize * 0.98, 0.25, cellSize * 0.98);

    for (const [key, cell] of Object.entries(floor.cells || {})) {
      const [gx, gz] = key.split(',').map(Number);
      const wx = offsetX + gx * cellSize + cellSize / 2;
      const wz = offsetZ + gz * cellSize + cellSize / 2;

      // 1. Floor mesh
      if (cell.floor && cell.floor !== 'floor_chasm') {
        const isLiquid = cell.floor === 'floor_liquid';
        const fMesh = new THREE.Mesh(tileGeo, isLiquid ? liquidMat : floorMat);
        fMesh.position.set(wx, isLiquid ? -0.15 : 0, wz);
        this.dungeonGroup.add(fMesh);
      }

      // Highlight selected tile in 3D
      if (this.selectedCellKey === key && !this.playtest?.active) {
        const selRing = new THREE.Mesh(
          new THREE.RingGeometry(0.75, 0.95, 24),
          new THREE.MeshBasicMaterial({ color: '#38bdf8', side: THREE.DoubleSide })
        );
        selRing.rotation.x = -Math.PI / 2;
        selRing.position.set(wx, 0.15, wz);
        this.dungeonGroup.add(selRing);
      }

      // 2. Detailed 3D Object / Wall / Door / Chest / Secret / Trigger / Spawner / Portal
      const obj = cell.object;
      if (!obj) continue;
      if (this.playtest?.active && this.playtest.brokenWalls?.has(key)) continue;

      const detailedGroup = createDetailedDungeonObject3D(obj, wallMat, settingDef, false);
      detailedGroup.position.set(wx, 0, wz);

      // Visual open state for unlocked doors in playtest
      if (this.playtest?.active && this.playtest.unlockedDoors?.has(key)) {
        detailedGroup.position.y = -1.7;
      }

      this.dungeonGroup.add(detailedGroup);
    }
  }

  _dispose3DViewport() {
    if (this.animFrameId && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }
    if (this.renderer) {
      this.renderer.dispose();
      this.renderer = null;
    }
    this.scene = null;
    this.camera = null;
    this.dungeonGroup = null;
    this.ghostGroup = null;
  }

  // ============================================================================
  // EVENT BINDING
  // ============================================================================
  _bindStudioEvents(root) {
    const d = this.currentDungeon;
    const floor = this.getActiveFloor();

    // Preset selector
    root.querySelector('#dng-select-preset')?.addEventListener('change', (e) => {
      const found = this.dungeons.find((dn) => dn.id === e.target.value);
      if (found) {
        if (this.playtest.active) this.playtest.stop();
        this.currentDungeon = found;
        this.activeFloorIndex = 0;
        this.selectedCellKey = null;
        this.render();
      }
    });

    root.querySelector('#btn-new-dungeon')?.addEventListener('click', () => {
      const name = prompt('Name für den neuen Dungeon:', 'Verlassene Tiefengruft');
      if (!name) return;
      const newDng = {
        id: `dng_custom_${Date.now()}`,
        name: name.trim(),
        setting: 'catacombs',
        recommendedLevel: 10,
        textureConfig: {
          floorTexId: 'tex_catacombs_flagstone',
          wallTexId: 'tex_catacombs_ossuary',
          uvRepeat: 1.5,
          roughness: 0.8,
          metalness: 0.1,
          weathering: 0.35,
          emissiveIntensity: 0.0,
        },
        floors: [this._createStarterFloor(1, 'Ebene 1: Eingangshalle', 'catacombs')],
      };
      this.dungeons.push(newDng);
      this.currentDungeon = newDng;
      this.activeFloorIndex = 0;
      this._saveDungeonsLibrary();
      this.render();
      G.ui?.toast?.(`🏰 Neuer Dungeon "${name}" angelegt!`, 3.0);
    });

    root.querySelector('#btn-save-dungeon')?.addEventListener('click', () => {
      this._saveDungeonsLibrary();
      G.audio?.play?.('ui_confirm');
      G.ui?.toast?.(`✓ Dungeon "${d.name}" samt 3D-Räumen, Auslösern, Spawnern und Portalen gespeichert!`, 3.5);
    });

    root.querySelector('#btn-export-dungeon')?.addEventListener('click', () => {
      const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(d, null, 2));
      const a = document.createElement('a');
      a.setAttribute('href', dataStr);
      a.setAttribute('download', `${d.id}_${Date.now()}.json`);
      document.body.appendChild(a);
      a.click();
      a.remove();
      G.ui?.toast?.('📥 Dungeon-Blaupause als JSON exportiert.', 3.0);
    });

    // Live 3D Playtest Toggle
    root.querySelector('#btn-toggle-playtest')?.addEventListener('click', () => {
      this.togglePlaytest();
    });
    root.querySelector('#btn-pt-attack')?.addEventListener('click', () => this.playtest.triggerHeroAttack());
    root.querySelector('#btn-pt-interact')?.addEventListener('click', () => this.playtest.triggerHeroInteract());
    root.querySelector('#btn-pt-stop')?.addEventListener('click', () => this.togglePlaytest(false));

    // Top bar: Name, Setting, Expand Map, Rotate, Mini-2D, Floor Switcher
    root.querySelector('#dng-name-input')?.addEventListener('input', (e) => {
      d.name = e.target.value;
    });

    root.querySelector('#dng-setting-select')?.addEventListener('change', (e) => {
      const newSet = e.target.value;
      d.setting = newSet;
      const preset = DUNGEON_SETTINGS[newSet];
      if (preset && d.textureConfig) {
        d.textureConfig.floorTexId = preset.defaultFloorTex;
        d.textureConfig.wallTexId = preset.defaultWallTex;
        d.textureConfig.emissiveIntensity = newSet === 'hellmaw' ? 1.1 : (newSet === 'vaelith_sanctum' ? 0.65 : 0.0);
      }
      this.render();
      G.ui?.toast?.(`🔥 Dungeon-Setting umgestellt auf: ${preset?.name || newSet}`, 2.5);
    });

    root.querySelector('#btn-expand-map-8')?.addEventListener('click', () => {
      this.expandFloorBounds(floor, 'all', 2);
      this.render();
      G.ui?.toast?.(`🗺️ Kartenrahmen erweitert auf ${floor.gridW * 2}×${floor.gridH * 2}m!`, 2.5);
    });

    root.querySelectorAll('[data-expand-dir]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const dir = btn.getAttribute('data-expand-dir') || 'all';
        this.expandFloorBounds(floor, dir, 4);
        this.render();
        G.ui?.toast?.(`🗺️ Dungeon-Rahmen (${dir}) erweitert auf ${floor.gridW * 2}×${floor.gridH * 2}m!`, 2.5);
      });
    });

    root.querySelector('#btn-rotate-brush')?.addEventListener('click', () => {
      this.placementRotation = (this.placementRotation + 90) % 360;
      this.render();
    });

    root.querySelector('#btn-toggle-mini2d')?.addEventListener('click', () => {
      this.showMini2D = !this.showMini2D;
      this.render();
    });

    root.querySelectorAll('[data-floor-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (this.playtest.active) this.playtest.stop();
        this.activeFloorIndex = parseInt(btn.getAttribute('data-floor-idx'), 10) || 0;
        this.selectedCellKey = null;
        this.render();
      });
    });

    root.querySelector('#btn-add-floor')?.addEventListener('click', () => {
      const nextNum = d.floors.length + 1;
      d.floors.push(this._createStarterFloor(nextNum, `Ebene ${nextNum}: Tiefe Kammer`, d.setting));
      this.activeFloorIndex = d.floors.length - 1;
      this.render();
      G.ui?.toast?.(`⏬ Ebene ${nextNum} hinzugefügt.`, 2.5);
    });

    // Left 3-Tab Studio Inspector Switcher
    root.querySelectorAll('[data-dng-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.inspectorTab = btn.getAttribute('data-dng-tab') || 'object';
        this.render();
      });
    });

    // Actionbar & Blueprint Brush Selection
    root.querySelectorAll('[data-brush-id]').forEach((el) => {
      el.addEventListener('click', () => {
        this.selectedBrushId = el.getAttribute('data-brush-id');
        this.render();
      });
    });

    // Visual Catalogue Modal Controls
    root.querySelector('#btn-open-dng-catalog')?.addEventListener('click', () => {
      this.isCatalogOpen = true;
      this.render();
    });
    root.querySelector('#btn-close-dng-catalog')?.addEventListener('click', () => {
      this.isCatalogOpen = false;
      this.render();
    });
    root.querySelector('#dng-cat-search')?.addEventListener('input', (e) => {
      this.catalogSearch = e.target.value;
      this.render();
      const inp = this.container?.querySelector('#dng-cat-search');
      if (inp) {
        inp.focus();
        inp.setSelectionRange(inp.value.length, inp.value.length);
      }
    });
    root.querySelectorAll('[data-cat-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.catalogCategory = btn.getAttribute('data-cat-tab') || 'all';
        this.render();
      });
    });
    root.querySelectorAll('[data-cat-use]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = btn.getAttribute('data-cat-use');
        if (id) {
          this.selectedBrushId = id;
          this.isCatalogOpen = false;
          this.render();
        }
      });
    });
    root.querySelectorAll('[data-cat-pin]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = btn.getAttribute('data-cat-pin');
        if (!id) return;
        const idx = this.actionbar.indexOf(id);
        if (idx >= 0) {
          this.actionbar.splice(idx, 1);
        } else {
          if (this.actionbar.length >= 10) this.actionbar.pop();
          this.actionbar.unshift(id);
        }
        this.selectedBrushId = id;
        this.render();
      });
    });
    root.querySelectorAll('[data-cat-pick]').forEach((card) => {
      card.addEventListener('click', () => {
        const id = card.getAttribute('data-cat-pick');
        if (id) {
          this.selectedBrushId = id;
          this.isCatalogOpen = false;
          this.render();
        }
      });
    });

    // PBR Texture Tuner controls
    const tc = d.textureConfig;
    root.querySelector('#dng-tex-floor')?.addEventListener('change', (e) => {
      tc.floorTexId = e.target.value;
      this._rebuild3DMeshes();
    });
    root.querySelector('#dng-tex-wall')?.addEventListener('change', (e) => {
      tc.wallTexId = e.target.value;
      this._rebuild3DMeshes();
    });
    root.querySelector('#dng-slider-uv')?.addEventListener('input', (e) => {
      tc.uvRepeat = parseFloat(e.target.value);
      const disp = root.querySelector('#val-dng-uv');
      if (disp) disp.textContent = `${tc.uvRepeat.toFixed(1)}x`;
      this._rebuild3DMeshes();
    });
    root.querySelector('#dng-slider-rough')?.addEventListener('input', (e) => {
      tc.roughness = parseFloat(e.target.value);
      const disp = root.querySelector('#val-dng-rough');
      if (disp) disp.textContent = tc.roughness.toFixed(2);
      this._rebuild3DMeshes();
    });
    root.querySelector('#dng-slider-weather')?.addEventListener('input', (e) => {
      tc.weathering = parseFloat(e.target.value);
      const disp = root.querySelector('#val-dng-weather');
      if (disp) disp.textContent = `${Math.round(tc.weathering * 100)}%`;
      this._rebuild3DMeshes();
    });
    root.querySelector('#dng-slider-emissive')?.addEventListener('input', (e) => {
      tc.emissiveIntensity = parseFloat(e.target.value);
      const disp = root.querySelector('#val-dng-emissive');
      if (disp) disp.textContent = tc.emissiveIntensity.toFixed(1);
      this._rebuild3DMeshes();
    });

    // Mini 2D Grid Click -> Place / Select
    root.querySelectorAll('.dng-mini-cell').forEach((cellEl) => {
      cellEl.addEventListener('click', () => {
        const key = cellEl.getAttribute('data-cell-key');
        if (!key) return;
        this._applyBrushToCell(floor, key);
        this.selectedCellKey = key;
        this.render();
      });

      cellEl.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        const key = cellEl.getAttribute('data-cell-key');
        this.selectedCellKey = key;
        this.inspectorTab = 'object';
        this.render();
      });
    });

    // Inspector bindings
    this._bindInspectorEvents(root, floor);
  }

  _applyBrushToCell(floor, key) {
    if (this.selectedBrushId === 'eraser') {
      if (floor.cells[key]) delete floor.cells[key].object;
      return;
    }

    const item = this._findPaletteItem(this.selectedBrushId);
    if (!item) return;

    // Room & Corridor Blueprint Stamp!
    if (item.category === 'blueprints') {
      const [gx, gz] = key.split(',').map(Number);
      applyRoomBlueprintStamp(floor, item.id, gx, gz, this.placementRotation);
      G.ui?.toast?.(`📐 ${item.name} bei [${gx}, ${gz}] in 3D platziert!`, 2.2);
      return;
    }

    floor.cells[key] = floor.cells[key] || { floor: 'floor_stone', rot: 0 };
    const cell = floor.cells[key];

    if (item.category === 'floors') {
      cell.floor = item.id;
    } else {
      cell.object = {
        type: item.id,
        category: item.category,
        rot: this.placementRotation,
      };
      if (item.id === 'door_locked') {
        cell.object.lockedConfig = {
          requiredKeyId: `key_floor_${floor.floorNumber}_abbot`,
          requiredKeyName: 'Rostiger Kryptaschüssel',
          consumeKey: false,
        };
      } else if (item.category === 'triggers') {
        cell.object.triggerConfig = {
          targetAction: item.id === 'spike_trap' ? 'spike_damage' : 'unlock_doors',
        };
      } else if (item.category === 'breakables') {
        cell.object.breakableConfig = {
          maxHp: 250,
          hitsRequired: 3,
          damageType: 'any',
        };
      } else if (item.category === 'secrets') {
        cell.object.secretConfig = { discoveryType: 'perception_radius', perceptionRadius: 3.5 };
        cell.object.lootConfig = { mode: 'random', dropChancePercent: 100, goldMin: 100, goldMax: 350, minRarity: 'rare', manualItems: [] };
      } else if (item.id === 'decor_chest') {
        cell.object.lootConfig = { mode: 'random', dropChancePercent: 100, goldMin: 60, goldMax: 200, minRarity: 'uncommon', manualItems: [] };
      } else if (item.category === 'spawners') {
        const isBoss = item.id === 'spawner_boss';
        const isMini = item.id === 'spawner_miniboss';
        cell.object.spawnerConfig = {
          creatureId: isBoss ? 'motherDrowned' : (isMini ? 'siltAbbot' : 'ghoulDrowned'),
          count: isBoss || isMini ? 1 : 6,
          level: floor.floorNumber * 5 + (isBoss ? 5 : 2),
          hpMultiplier: isBoss ? 15.0 : (isMini ? 5.0 : 1.0),
          damageMultiplier: isBoss ? 3.5 : (isMini ? 2.2 : 1.0),
          dropsKeyId: '',
        };
        cell.object.lootConfig = {
          mode: 'random',
          dropChancePercent: isBoss || isMini ? 100 : 80,
          goldMin: isBoss ? 500 : 50,
          goldMax: isBoss ? 1200 : 180,
          minRarity: isBoss ? 'epic' : (isMini ? 'rare' : 'common'),
          manualItems: [],
        };
      } else if (item.category === 'portals') {
        cell.object.portalConfig = {
          targetDestination: item.id === 'portal_outside' ? 'greyfields_chapel' : `floor_${floor.floorNumber + 1}`,
          spawnCondition: item.id === 'portal_next' ? 'boss_defeated' : 'immediate',
          conditionTargetId: 'motherDrowned',
        };
      }
    }
  }

  _bindInspectorEvents(root, floor) {
    const key = this.selectedCellKey;
    const cell = key ? floor.cells[key] : null;
    const obj = cell?.object;
    if (!obj) return;

    root.querySelector('#btn-delete-cell-obj')?.addEventListener('click', () => {
      delete cell.object;
      this.render();
    });

    // Locked door
    root.querySelector('#insp-key-id')?.addEventListener('input', (e) => {
      obj.lockedConfig = obj.lockedConfig || {};
      obj.lockedConfig.requiredKeyId = e.target.value.trim();
    });
    root.querySelector('#insp-key-name')?.addEventListener('input', (e) => {
      obj.lockedConfig = obj.lockedConfig || {};
      obj.lockedConfig.requiredKeyName = e.target.value;
    });
    root.querySelector('#insp-key-consume')?.addEventListener('change', (e) => {
      obj.lockedConfig = obj.lockedConfig || {};
      obj.lockedConfig.consumeKey = e.target.value === 'true';
    });

    // Triggers
    root.querySelector('#insp-trigger-action')?.addEventListener('change', (e) => {
      obj.triggerConfig = obj.triggerConfig || {};
      obj.triggerConfig.targetAction = e.target.value;
    });

    // Breakables
    root.querySelector('#insp-breakable-hp')?.addEventListener('input', (e) => {
      obj.breakableConfig = obj.breakableConfig || {};
      obj.breakableConfig.maxHp = parseInt(e.target.value, 10) || 250;
      const disp = root.querySelector('#val-insp-bhp');
      if (disp) disp.textContent = `${obj.breakableConfig.maxHp} HP`;
    });
    root.querySelector('#insp-breakable-hits')?.addEventListener('input', (e) => {
      obj.breakableConfig = obj.breakableConfig || {};
      obj.breakableConfig.hitsRequired = parseInt(e.target.value, 10) || 3;
    });
    root.querySelector('#insp-breakable-dmgtype')?.addEventListener('change', (e) => {
      obj.breakableConfig = obj.breakableConfig || {};
      obj.breakableConfig.damageType = e.target.value;
    });

    // Spawner
    root.querySelector('#insp-spawner-creature')?.addEventListener('change', (e) => {
      obj.spawnerConfig = obj.spawnerConfig || {};
      obj.spawnerConfig.creatureId = e.target.value;
    });
    root.querySelector('#insp-spawner-count')?.addEventListener('input', (e) => {
      obj.spawnerConfig = obj.spawnerConfig || {};
      obj.spawnerConfig.count = parseInt(e.target.value, 10) || 1;
      const disp = root.querySelector('#val-insp-count');
      if (disp) disp.textContent = `${obj.spawnerConfig.count}x`;
    });
    root.querySelector('#insp-spawner-lvl')?.addEventListener('input', (e) => {
      obj.spawnerConfig = obj.spawnerConfig || {};
      obj.spawnerConfig.level = parseInt(e.target.value, 10) || 1;
      const disp = root.querySelector('#val-insp-lvl');
      if (disp) disp.textContent = `Stufe ${obj.spawnerConfig.level}`;
    });
    root.querySelector('#insp-spawner-hp')?.addEventListener('input', (e) => {
      obj.spawnerConfig = obj.spawnerConfig || {};
      obj.spawnerConfig.hpMultiplier = parseFloat(e.target.value) || 1.0;
      const disp = root.querySelector('#val-insp-hp');
      if (disp) disp.textContent = `${obj.spawnerConfig.hpMultiplier.toFixed(1)}x`;
    });
    root.querySelector('#insp-spawner-dmg')?.addEventListener('input', (e) => {
      obj.spawnerConfig = obj.spawnerConfig || {};
      obj.spawnerConfig.damageMultiplier = parseFloat(e.target.value) || 1.0;
      const disp = root.querySelector('#val-insp-dmg');
      if (disp) disp.textContent = `${obj.spawnerConfig.damageMultiplier.toFixed(1)}x`;
    });
    root.querySelector('#insp-spawner-keydrop')?.addEventListener('input', (e) => {
      obj.spawnerConfig = obj.spawnerConfig || {};
      obj.spawnerConfig.dropsKeyId = e.target.value.trim();
    });

    // Loot configurator
    root.querySelector('#btn-loot-mode-random')?.addEventListener('click', () => {
      obj.lootConfig.mode = 'random';
      this.render();
    });
    root.querySelector('#btn-loot-mode-manual')?.addEventListener('click', () => {
      obj.lootConfig.mode = 'manual';
      this.render();
    });
    root.querySelector('#insp-loot-chance')?.addEventListener('input', (e) => {
      obj.lootConfig.dropChancePercent = parseInt(e.target.value, 10) || 0;
      const disp = root.querySelector('#val-loot-chance');
      if (disp) disp.textContent = `${obj.lootConfig.dropChancePercent}%`;
    });
    root.querySelector('#insp-loot-gmin')?.addEventListener('input', (e) => {
      obj.lootConfig.goldMin = parseInt(e.target.value, 10) || 0;
    });
    root.querySelector('#insp-loot-gmax')?.addEventListener('input', (e) => {
      obj.lootConfig.goldMax = parseInt(e.target.value, 10) || 0;
    });
    root.querySelector('#insp-loot-rarity')?.addEventListener('change', (e) => {
      obj.lootConfig.minRarity = e.target.value;
    });

    root.querySelector('#btn-roll-test-loot')?.addEventListener('click', () => {
      const lc = obj.lootConfig;
      const gold = Math.floor((lc.goldMin || 20) + Math.random() * ((lc.goldMax || 150) - (lc.goldMin || 20)));
      const pool = itemCatalogue.getAll((it) => it.rarity === lc.minRarity || lc.minRarity === 'common');
      const pick = pool[Math.floor(Math.random() * pool.length)] || itemCatalogue.getAll()[0];
      const keyDrop = obj.spawnerConfig?.dropsKeyId ? ` + 🗝️ [${obj.spawnerConfig.dropsKeyId}]` : '';
      this.lastTestLootResult = `${gold} Gold + 1x ${pick ? pick.name : 'Runenklinge'} (${lc.minRarity})${keyDrop}`;
      this.render();
    });

    root.querySelector('#btn-add-manual-loot')?.addEventListener('click', () => {
      const sel = root.querySelector('#insp-add-manual-item');
      const id = sel?.value;
      if (!id) return;
      const item = itemCatalogue.get(id);
      obj.lootConfig.manualItems = obj.lootConfig.manualItems || [];
      obj.lootConfig.manualItems.push({ itemId: id, name: item?.name || id, chance: 100 });
      this.render();
    });

    root.querySelectorAll('.btn-remove-manual-loot').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.getAttribute('data-ml-idx'), 10);
        obj.lootConfig.manualItems.splice(idx, 1);
        this.render();
      });
    });

    // Portal
    root.querySelector('#insp-portal-dest')?.addEventListener('change', (e) => {
      obj.portalConfig = obj.portalConfig || {};
      obj.portalConfig.targetDestination = e.target.value;
    });
    root.querySelector('#insp-portal-cond')?.addEventListener('change', (e) => {
      obj.portalConfig = obj.portalConfig || {};
      obj.portalConfig.spawnCondition = e.target.value;
    });
    root.querySelector('#insp-portal-target')?.addEventListener('input', (e) => {
      obj.portalConfig = obj.portalConfig || {};
      obj.portalConfig.conditionTargetId = e.target.value.trim();
    });
  }
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

