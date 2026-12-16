// Settlement Building & Economy System ("The Crown" — Meilenstein 4) for Emberwild.
// Allows the player to construct and upgrade 8 major 3D buildings in Emberwatch across 3 tiers each,
// manages settlement resources (Holz, Stein, Eisen, Natur-Essenz, Gold), passive production cycles,
// permanent hero buffs, "The Crown" overhead camera mode, and dynamic villager/animal spawns.
import * as THREE from 'three';
import { G } from '../core/G.js';
import { t } from '../core/i18n.js';
import { loadKit, cloneNode, PROPS_GLB, TOWN_GLB, addCollider, removeCollider } from './common.js';
import { ringTexture } from './waypoints.js';
import { TOWN_POIS, VILLAGER_PROFILES } from '../npcs/villagerAI.js?v=83';
import { poiRegistry } from '../npcs/poiRegistry.js';
import { TOWN_WORKERS, WORKER_RANKS, PROMOTION_COSTS } from './settlementWorkers.js?v=79';
import { SETTLEMENT_BALANCE } from '../data/settlementBalance.js';
import { SETTLEMENT_INCIDENTS, calculateDefenseScore, pickNextIncident, registerSettlementIncident, getIncidentText, MAJOR_CRISES, pickNextMajorCrisis, registerMajorCrisis, getMajorCrisisText, calculateMasterCrisisChance } from './settlementCrises.js?v=79';
import { SETTLEMENT_MASTERPIECES, getMasterpieceForBuilding, getMasterpieceText, registerMasterpiece } from './settlementMasterpieces.js?v=79';
import { buildConstructedPlot, putPiece, putCustomGLB } from './settlementPlots.js?v=32';
import {
  ARMORY_TIERS,
  DEFENSE_DOCTRINES,
  GARRISON_UNIT_TYPES,
  DEFENSE_FACILITIES,
  getSettlementDefenseState,
  calculateGarrisonPower,
  calculateFacilitiesPower,
  calculateWorkshopsDefensePower,
  calculateTotalWehrkraft,
  calculateSecurityLevel,
  calculateUpkeepPerMinute,
  upgradeArmoryTier,
  setDefenseDoctrine,
  togglePastureDefenseMeasure,
  dispatchScoutAction,
  orderDrillAction,
  toggleGateLockdownAction,
  updateDefenseTimers,
  assignGarrisonUnit,
  ensureGuardRoster,
  hireMercenary,
  dismissMercenary,
  specializeMercenary,
  promoteMercenary,
} from './settlementDefense.js?v=106';

const FIELDS_GLB = 'assets/models/env_fields.glb';
const TAU = Math.PI * 2;

export const TOWN_TIERS = [
  { minTotalLevels: 0,  tier: 1, title: 'Auen-Zuflucht',              desc: 'Ein letztes Lagerfeuer hinter alten Mauern.' },
  { minTotalLevels: 3,  tier: 2, title: 'Wehrhaftes Grenzdorf',        desc: 'Erste Werkstätten und Gärten erwecken Hallstein.' },
  { minTotalLevels: 8,  tier: 3, title: 'Blühende Waldsiedlung',       desc: 'Handwerk, Handel und Natur gedeihen Hand in Hand.' },
  { minTotalLevels: 15, tier: 4, title: 'Bollwerk des Ordens der Stille',    desc: 'Eine stolze Festungsstadt voller Leben und Magie.' },
  { minTotalLevels: 22, tier: 5, title: 'Krone von Emberwild',         desc: 'Die strahlende Hauptstadt des geheilten Königreichs!' },
];

export { TOWN_WORKERS, WORKER_RANKS, PROMOTION_COSTS } from './settlementWorkers.js?v=79';
export { SETTLEMENT_BALANCE } from '../data/settlementBalance.js';
export { SETTLEMENT_INCIDENTS, calculateDefenseScore, pickNextIncident, registerSettlementIncident, getIncidentText, MAJOR_CRISES, pickNextMajorCrisis, registerMajorCrisis, getMajorCrisisText, calculateMasterCrisisChance } from './settlementCrises.js?v=79';
export { SETTLEMENT_MASTERPIECES, getMasterpieceForBuilding, getMasterpieceText, registerMasterpiece } from './settlementMasterpieces.js?v=79';
export {
  ARMORY_TIERS,
  DEFENSE_DOCTRINES,
  GARRISON_UNIT_TYPES,
  DEFENSE_FACILITIES,
  getSettlementDefenseState,
  calculateGarrisonPower,
  calculateFacilitiesPower,
  calculateWorkshopsDefensePower,
  calculateTotalWehrkraft,
  calculateSecurityLevel,
  calculateUpkeepPerMinute,
  upgradeArmoryTier,
  setDefenseDoctrine,
  togglePastureDefenseMeasure,
  dispatchScoutAction,
  orderDrillAction,
  toggleGateLockdownAction,
  updateDefenseTimers,
  assignGarrisonUnit,
  ensureGuardRoster,
  hireMercenary,
  dismissMercenary,
  specializeMercenary,
  promoteMercenary,
} from './settlementDefense.js?v=106';

export const BUILDING_MASTER_DEFAULTS = {
  lumber_mill: 'kael',
  mason_guild: 'boran',
  arcane_forge: 'aldric',
  druid_sanctuary: 'senna',
  royal_stables: 'garrick',
  grand_tavern: 'elise',
  watch_bastion: 'torin',
  ember_farm: 'gerwin',
  ember_plantation: 'veda',
};

export const BUILDING_DEFS = [
  {
    id: 'lumber_mill',
    name: 'Sägewerk & Zimmermannshof',
    icon: '🪵',
    category: 'Rohstoffe & Handwerk',
    categoryGroups: ['craft'],
    x: -28.0,
    z: -31.0,
    rot: -Math.PI / 4,
    radius: 4.0,
    workSpot: { x: -25.1, z: -28.1, rot: -2.36 },
    desc: 'Verarbeitet Stämme aus dem Umland zu edlem Bauholz und versorgt die Werkstätten von Hallstein.',
    tiers: [
      {
        level: 1,
        name: 'Holzfäller-Schuppen',
        cost: { wood: 30, stone: 15, gold: 40 },
        prod: { wood: 14 },
        bonusText: '+14 🪵 Holz pro Zyklus · Arbeitsplatz für Kael',
      },
      {
        level: 2,
        name: 'Gattersägewerk',
        cost: { wood: 65, stone: 40, iron: 20, gold: 100 },
        prod: { wood: 28, gold: 10 },
        bonusText: '+28 🪵 Holz & +10 💰 Gold pro Zyklus',
      },
      {
        level: 3,
        name: 'Meister-Zimmermannsgilde',
        cost: { wood: 120, stone: 80, iron: 45, essence: 15, gold: 220 },
        prod: { wood: 48, gold: 22 },
        bonusText: '+48 🪵 Holz & +22 💰 Gold pro Zyklus · Kiefernhain',
      },
    ],
  },
  {
    id: 'mason_guild',
    name: 'Steinmetz-Gilde & Erzlager',
    icon: '🪨',
    category: 'Rohstoffe & Handwerk',
    categoryGroups: ['craft', 'defense'],
    x: -28.0,
    z: -14.0,
    rot: Math.PI / 4,
    radius: 4.0,
    workSpot: { x: -24.5, z: -11.5, rot: -2.35 },
    desc: 'Bricht Quadersteine und schmilzt Roheisen für Mauern, Türme und schwere Rüstungen.',
    tiers: [
      {
        level: 1,
        name: 'Steinmetz-Bauhütte',
        cost: { wood: 35, stone: 20, gold: 50 },
        prod: { stone: 12, iron: 6 },
        buff: { armorPct: 3 },
        bonusText: '+12 🪨 Stein, +6 ⛏️ Eisen · Held: +3% Rüstung',
      },
      {
        level: 2,
        name: 'Erzlager & Kranwerk',
        cost: { wood: 70, stone: 55, iron: 25, gold: 120 },
        prod: { stone: 24, iron: 14 },
        buff: { armorPct: 6 },
        bonusText: '+24 🪨 Stein, +14 ⛏️ Eisen · Held: +6% Rüstung',
      },
      {
        level: 3,
        name: 'Großmeister-Steinbruch',
        cost: { wood: 110, stone: 110, iron: 55, essence: 15, gold: 250 },
        prod: { stone: 40, iron: 24 },
        buff: { armorPct: 10 },
        bonusText: '+40 🪨 Stein, +24 ⛏️ Eisen · Held: +10% Rüstung',
      },
    ],
  },
  {
    id: 'druid_sanctuary',
    name: 'Druiden-Gewächshaus & Heilgarten',
    icon: '🌿',
    category: 'Natur & Landwirtschaft',
    categoryGroups: ['nature'],
    x: 26.0,
    z: -22.0,
    rot: -Math.PI / 4,
    radius: 4.0,
    workSpot: { x: 23.0, z: -19.0, rot: 2.36 },
    desc: 'Ein blühender Hain im Nordosten von Hallstein, in dem seltene Heilpflanzen und Natur-Essenz kultiviert werden.',
    tiers: [
      {
        level: 1,
        name: 'Kräuter-Hain',
        cost: { wood: 30, stone: 25, essence: 10, gold: 50 },
        prod: { essence: 6 },
        buff: { maxHp: 15, hpRegen: 0.8 },
        bonusText: '+6 🌿 Natur-Essenz · Held: +15 Max-HP & +0.8 HP/s',
      },
      {
        level: 2,
        name: 'Blühendes Druiden-Gewächshaus',
        cost: { wood: 65, stone: 50, essence: 25, gold: 130 },
        prod: { essence: 13 },
        buff: { maxHp: 33, hpRegen: 1.5 },
        bonusText: '+13 🌿 Natur-Essenz · Held: +33 Max-HP & +1.5 HP/s',
      },
      {
        level: 3,
        name: 'Herzbaum von Hallstein',
        cost: { wood: 110, stone: 85, essence: 50, gold: 260 },
        prod: { essence: 22, gold: 18 },
        buff: { maxHp: 55, hpRegen: 2.5 },
        bonusText: '+22 🌿 Natur-Essenz · Held: +55 Max-HP & +2.5 HP/s',
      },
    ],
  },
  {
    id: 'royal_stables',
    name: 'Königliches Gestüt & Tiergehege',
    icon: '🐎',
    category: 'Natur & Landwirtschaft',
    categoryGroups: ['nature'],
    x: 28.5,
    z: 15.0,
    rot: Math.PI,
    radius: 4.8,
    workSpot: { x: 28.5, z: 11.0, rot: 0 },
    desc: 'Beheimatet gezähmte Reitpferde und treue Begleithunde auf den Südost-Koppeln von Hallstein, mit offenem Zugang zum Dorf.',
    tiers: [
      {
        level: 1,
        name: 'Pferdekoppel',
        cost: { wood: 40, stone: 20, gold: 60 },
        prod: { gold: 12 },
        buff: { moveSpeedPct: 4 },
        spawnsAnimals: [{ id: 'horse_white', dx: -1.1, dz: 0.6 }],
        bonusText: 'Spawnt Edles Schimmel-Reitpferd · +4% Lauftempo',
      },
      {
        level: 2,
        name: 'Reitstall & Hundezwinger',
        cost: { wood: 80, stone: 45, essence: 15, gold: 140 },
        prod: { gold: 24, essence: 4 },
        buff: { moveSpeedPct: 7 },
        spawnsAnimals: [{ id: 'horse_white', dx: -1.2, dz: 0.6 }, { id: 'horse', dx: 1.2, dz: 0.7 }, { id: 'husky', dx: 0.0, dz: -0.9 }],
        bonusText: 'Spawnt 2 Reitpferde & Begleit-Husky · +7% Lauftempo',
      },
      {
        level: 3,
        name: 'Königliches Wildtier-Gestüt',
        cost: { wood: 130, stone: 80, essence: 35, gold: 280 },
        prod: { gold: 40, essence: 8 },
        buff: { moveSpeedPct: 10 },
        spawnsAnimals: [{ id: 'horse_white', dx: -1.3, dz: 0.6 }, { id: 'horse', dx: 1.3, dz: 0.7 }, { id: 'husky', dx: -0.8, dz: -0.9 }, { id: 'stag', dx: 0.9, dz: -0.8 }],
        bonusText: 'Spawnt Schimmel, Ross, Husky & Kronenhirsch · +10% Tempo',
      },
    ],
  },
  {
    id: 'arcane_forge',
    name: 'Runen-Schmiede & Schmelzofen',
    icon: '⚒️',
    category: 'Rohstoffe & Handwerk',
    categoryGroups: ['craft', 'defense'],
    x: -25.0,
    z: 0.0,
    rot: Math.PI / 2,
    radius: 4.2,
    workSpot: { x: -22.5, z: 0.0, rot: -Math.PI / 2 },
    desc: 'Die zentrale Schmiede-Werkstatt von Hedda im Westviertel. Schmiedet Waffen und rüstet Rüstungen mit Runenfeuer auf.',
    tiers: [
      {
        level: 1,
        name: 'Erz-Schmelzofen',
        cost: { wood: 35, stone: 40, iron: 25, gold: 70 },
        prod: { iron: 10, gold: 15 },
        buff: { damagePct: 4 },
        bonusText: '+10 ⛏️ Eisen, +15 💰 Gold · Held: +4% Waffenschaden',
      },
      {
        level: 2,
        name: ' Glutstahl-Hammerwerk',
        cost: { wood: 70, stone: 80, iron: 55, gold: 160 },
        prod: { iron: 20, gold: 30 },
        buff: { damagePct: 8 },
        bonusText: '+20 ⛏️ Eisen, +30 💰 Gold · Held: +8% Waffenschaden',
      },
      {
        level: 3,
        name: 'Arkanes Runen-Arsenal',
        cost: { wood: 110, stone: 130, iron: 95, essence: 30, gold: 320 },
        prod: { iron: 34, gold: 50 },
        buff: { damagePct: 13 },
        bonusText: '+34 ⛏️ Eisen, +50 💰 Gold · Held: +13% Waffenschaden',
      },
    ],
  },
  {
    id: 'watch_bastion',
    name: 'Nordtor-Bastion & Wachturm',
    icon: '🛡️',
    category: 'Verteidigung & Wehr',
    categoryGroups: ['defense'],
    x: -14.0,
    z: -36.0,
    rot: 0,
    radius: 3.8,
    workSpot: { x: -11.5, z: -34.0, rot: -1.2 },
    spawnsNpc: { id: 'torin', x: -11.5, z: -34.0, rot: -1.2 },
    desc: 'Sichert das Nordtor gegen die Glutbrut an der Wehrmauer, rekrutiert Schildwache Torin und schärft den Kampffokus.',
    tiers: [
      {
        level: 1,
        name: 'Wachposten & Rüstkammer',
        cost: { wood: 40, stone: 45, iron: 15, gold: 65 },
        prod: { iron: 6, gold: 14 },
        buff: { critPct: 3 },
        bonusText: 'Rekrutiert Schildwache Torin · Held: +3% Krit-Chance',
      },
      {
        level: 2,
        name: 'Steinerner Wachturm',
        cost: { wood: 75, stone: 95, iron: 40, gold: 150 },
        prod: { iron: 12, gold: 28 },
        buff: { critPct: 5 },
        bonusText: 'Großer Steinturm am Nordtor · Held: +5% Krit-Chance',
      },
      {
        level: 3,
        name: 'Ordens-Bastion der Wachsamkeit',
        cost: { wood: 120, stone: 150, iron: 75, essence: 20, gold: 300 },
        prod: { iron: 20, gold: 45 },
        buff: { critPct: 8 },
        bonusText: 'Festungs-Bastion · Held: +8% Krit-Chance',
      },
    ],
  },
  {
    id: 'grand_tavern',
    name: 'Festtafel & Kontor „Goldener Funke“',
    icon: '🍺',
    category: 'Kultur & Gemeinschaft',
    categoryGroups: ['community'],
    x: 26.0,
    z: -4.0,
    rot: -Math.PI / 2,
    radius: 4.2,
    workSpot: { x: 22.5, z: -4.0, rot: Math.PI / 2 },
    spawnsNpc: { id: 'balin', x: 22.5, z: -4.0, rot: Math.PI / 2 },
    desc: 'Ein warmes Gasthaus mit Handelskontor im Ostviertel. Schankwirt Balin versorgt die Bürger und zieht Händlerkarawanen an.',
    tiers: [
      {
        level: 1,
        name: 'Schankstand & Festtafel',
        cost: { wood: 45, stone: 30, gold: 75 },
        prod: { gold: 30 },
        buff: { goldFindPct: 6 },
        bonusText: 'Rekrutiert Schankwirt Balin · +30 💰 Gold/Zyklus',
      },
      {
        level: 2,
        name: 'Gasthaus „Zum Goldenen Funken“',
        cost: { wood: 90, stone: 65, iron: 25, gold: 170 },
        prod: { gold: 60, wood: 10 },
        buff: { goldFindPct: 13 },
        bonusText: '+60 💰 Gold/Zyklus · +13% Goldfund · Bürger-Moral',
      },
      {
        level: 3,
        name: 'Großes Gilden- & Handelskontor',
        cost: { wood: 150, stone: 110, iron: 50, essence: 25, gold: 340 },
        prod: { gold: 100, wood: 18, stone: 15 },
        buff: { goldFindPct: 20 },
        bonusText: '+100 💰 Gold/Zyklus · +20% Goldfund',
      },
    ],
  },
  {
    id: 'ember_monument',
    name: 'Monument des Ordens der Stille',
    icon: '✨',
    category: 'Kultur & Gemeinschaft',
    categoryGroups: ['community'],
    x: 0.0,
    z: 26.0,
    rot: 0,
    radius: 4.2,
    workSpot: { x: 0.0, z: 22.5, rot: Math.PI },
    desc: 'Das strahlende Wahrzeichen von Hallstein auf dem südlichen Ordensplatz. Verbindet geheilte Haine mit dem Herzen der Stadt.',
    tiers: [
      {
        level: 1,
        name: 'Schrein der Ersten Flamme',
        cost: { wood: 50, stone: 60, iron: 30, essence: 20, gold: 100 },
        prod: { essence: 8, gold: 20 },
        buff: { xpPct: 8, allStatsPct: 3 },
        bonusText: '+8 🌿 Essenz, +20 💰 Gold · +8% XP & +3% Alle Werte',
      },
      {
        level: 2,
        name: 'Runen-Obelisk der Erneuerung',
        cost: { wood: 100, stone: 120, iron: 60, essence: 45, gold: 240 },
        prod: { essence: 16, gold: 45 },
        buff: { xpPct: 15, allStatsPct: 5 },
        bonusText: '+16 🌿 Essenz, +45 💰 Gold · +15% XP & +5% Alle Werte',
      },
      {
        level: 3,
        name: 'Kathedral-Monument von Emberwild',
        cost: { wood: 180, stone: 200, iron: 110, essence: 80, gold: 500 },
        prod: { essence: 30, gold: 85, wood: 20, stone: 20, iron: 15 },
        buff: { xpPct: 25, allStatsPct: 9 },
        bonusText: 'Krone von Hallstein! +25% XP & +9% Alle Helden-Werte',
      },
    ],
  },
  {
    id: 'ember_farm',
    name: 'Ember-Farm, Kornkammer & Stallungen',
    icon: '🌾',
    category: 'Natur & Landwirtschaft',
    categoryGroups: ['nature'],
    x: 30.0,
    z: 33.0,
    rot: 1.874,
    radius: 4.5,
    workSpot: { x: 26.2, z: 30.6, rot: 1.01 },
    spawnsNpc: { id: 'gerwin', x: 26.2, z: 30.6, rot: 1.01 },
    desc: 'Baut lebenswichtiges Ur-Getreide und Feldfrüchte an und beherbergt Farmtiere wie Kühe, Schafe, Schweine und Alpakas in weitläufigen Koppeln.',
    tiers: [
      {
        level: 1,
        name: 'Hofgut, Ackerfurchen & Gehege',
        cost: { wood: 35, stone: 20, gold: 45 },
        prod: { food: 22, gold: 10 },
        buff: { maxHp: 20, hpRegen: 0.8 },
        spawnsAnimals: [
          { id: 'cow', dx: -1.2, dz: -1.0 },
          { id: 'sheep', dx: -2.2, dz: 0.5 },
        ],
        bonusText: '+22 🌾 Nahrung/Zyklus · Milchkuh & Wollschaf · Bauer Gerwin',
      },
      {
        level: 2,
        name: 'Kornkammer, Mühle & Stall',
        cost: { wood: 75, stone: 50, iron: 20, food: 15, gold: 130 },
        prod: { food: 48, gold: 25, essence: 8 },
        buff: { maxHp: 40, hpRegen: 1.5 },
        spawnsAnimals: [
          { id: 'cow', dx: -1.2, dz: -1.0 },
          { id: 'bull', dx: -2.0, dz: -1.8 },
          { id: 'sheep', dx: -2.2, dz: 0.5 },
          { id: 'pig', dx: -0.5, dz: -1.8 },
        ],
        bonusText: '+48 🌾 Nahrung & +8 🌿 Essenz · Kühe, Stier, Schafe, Schweine · Bäuerin Martha',
      },
      {
        level: 3,
        name: 'Meister-Gutshof & Goldene Kornkammer',
        cost: { wood: 130, stone: 95, iron: 50, essence: 30, food: 35, gold: 280 },
        prod: { food: 85, gold: 50, essence: 16 },
        buff: { maxHp: 70, hpRegen: 2.5 },
        spawnsAnimals: [
          { id: 'cow', dx: -1.2, dz: -1.0 },
          { id: 'bull', dx: -2.0, dz: -1.8 },
          { id: 'sheep', dx: -2.2, dz: 0.5 },
          { id: 'pig', dx: -0.5, dz: -1.8 },
          { id: 'alpaca', dx: -2.6, dz: 1.2 },
        ],
        bonusText: '+85 🌾 Nahrung/Zyklus · Vollständiges Viehgehege · Held: +70 Max-HP & +2.5 LP/s',
      },
    ],
  },
  {
    id: 'ember_plantation',
    name: 'Ember-Plantage, Obsthaine & Kräuterfelder',
    icon: '🍇',
    category: 'Natur & Landwirtschaft',
    categoryGroups: ['nature'],
    x: 12.0,
    z: 32.0,
    rot: -0.85,
    radius: 4.5,
    workSpot: { x: 10.0, z: 30.5, rot: 0.7 },
    spawnsNpc: { id: 'veda', x: 10.0, z: 30.5, rot: 0.7 },
    desc: 'Weitläufige Beete, sonnige Rebspaliere und Beerenhaine. Versorgt Hallstein mit Nahrung, süßen Früchten und alchemistischen Kräutern.',
    tiers: [
      {
        level: 1,
        name: 'Plantage-Beete & Beerensträucher',
        cost: { wood: 30, stone: 15, gold: 40 },
        prod: { food: 20, essence: 5 },
        buff: { maxHp: 18, hpRegen: 0.6 },
        bonusText: '+20 🌾 Nahrung, +5 🌿 Essenz · Pflanzerin Veda',
      },
      {
        level: 2,
        name: 'Obsthain, Rebspaliere & Kräutergarten',
        cost: { wood: 70, stone: 40, iron: 15, food: 20, gold: 120 },
        prod: { food: 45, essence: 14, gold: 20 },
        buff: { maxHp: 38, hpRegen: 1.4 },
        bonusText: '+45 🌾 Nahrung, +14 🌿 Essenz, +20 💰 Gold · Held: +38 HP',
      },
      {
        level: 3,
        name: 'Große Meister-Plantage von Emberwild',
        cost: { wood: 120, stone: 85, iron: 45, essence: 25, food: 40, gold: 260 },
        prod: { food: 80, essence: 28, gold: 45 },
        buff: { maxHp: 65, hpRegen: 2.3, allStatsPct: 3 },
        bonusText: '+80 🌾 Nahrung, +28 🌿 Essenz · Held: +65 HP, +2.3 LP/s & +3% Alle Werte',
      },
    ],
  },
];


export const BUILDING_FOCUS_DEFS = {
  lumber_mill: [
    { id: 'standard', name: 'Bauholz & Scheite', desc: 'Standardmäßige Verarbeitung von Stämmen zu edlem Bauholz.', icon: '🪵', yieldText: 'Basis-Holzertrag (+100%)', prodMul: { wood: 1.0, gold: 1.0 } },
    { id: 'charcoal', name: 'Holzkohle & Esse-Glut', desc: 'Verkohlt Holz zu hitzebeständigem Brennstoff für Schmieden.', icon: '🔥', yieldText: '+40% Eisen & +50% Gold, -40% Holz', prodMul: { wood: 0.6, iron: 1.4, gold: 1.5 } },
    { id: 'resin', name: 'Buchenharz & Essenz', desc: 'Gewinnt klebriges Harz und heilsamen Baumsaft aus der Rinde.', icon: '🌿', yieldText: '+80% Natur-Essenz, -30% Holz', prodMul: { wood: 0.7, essence: 1.8, gold: 0.8 } },
  ],
  mason_guild: [
    { id: 'standard', name: 'Werkstein & Mauerquader', desc: 'Haut massive Granitquader für Häuser, Wälle und Fundamente.', icon: '🪨', yieldText: 'Basis-Steinertrag (+100%)', prodMul: { stone: 1.0, gold: 1.0 } },
    { id: 'ore_mining', name: 'Tiefe Adern & Eisenerz', desc: 'Sucht in den tieferen Gesteinsschichten gezielt nach Eisenerz.', icon: '⛏️', yieldText: '+80% Eisen, +30% Gold, -40% Stein', prodMul: { stone: 0.6, iron: 1.8, gold: 1.3 } },
    { id: 'runic_craft', name: 'Runen-Monolithen', desc: 'Graviert uralte Schutzrunen in polierten Granit.', icon: '✨', yieldText: '+60% Essenz & +3% Helden-Rüstung', prodMul: { stone: 0.7, essence: 1.6 }, buffMod: { armorPct: 3 } },
  ],
  druid_sanctuary: [
    { id: 'standard', name: 'Heilkräuter & Natur-Essenz', desc: 'Pflegt die Heilblumen und sammelt reine Natur-Essenz.', icon: '🌿', yieldText: 'Basis-Essenz (+100%) & +1.5 HP/s', prodMul: { essence: 1.0, gold: 1.0 }, buffMod: { hpRegen: 1.5 } },
    { id: 'elixirs', name: 'Alchemistische Elixiere', desc: 'Braut Kampf- und Schutztränke für Expeditionen.', icon: '🧪', yieldText: '+40% Gold & +4% Heldenschaden', prodMul: { essence: 0.7, gold: 1.4 }, buffMod: { damagePct: 4 } },
    { id: 'mutagens', name: 'Mutagen-Sporen für Zucht', desc: 'Züchtet seltene Sporen zur Kreuzung von Mutations-Tieren.', icon: '🧬', yieldText: '+75% Zucht-Essenz für das Bestiarium', prodMul: { essence: 1.75, gold: 0.7 } },
  ],
  royal_stables: [
    { id: 'standard', name: 'Reittier-Gestüt & Ausritt', desc: 'Hält Reitpferde gepflegt und steigert das Helden-Reittempo.', icon: '🐎', yieldText: '+4-10% Helden-Lauftempo', prodMul: { gold: 1.0 }, buffMod: { moveSpeedPct: 5 } },
    { id: 'breeding_focus', name: 'Genetik & Zucht-Pflege', desc: 'Fokus auf Fortpflanzung und Zucht neuer Tiergenerationen.', icon: '🧬', yieldText: '+80% Zucht-Essenz, schaltet Bestiarium frei', prodMul: { essence: 1.8, gold: 0.7 } },
    { id: 'caravans', name: 'Handelskarawanen & Lasttiere', desc: 'Rüstet Packesel für Handelsreisen in sichere Zonen aus.', icon: '📦', yieldText: '+30% Holz, +30% Stein, +70% Gold', prodMul: { wood: 1.3, stone: 1.3, gold: 1.7 } },
  ],
  arcane_forge: [
    { id: 'standard', name: 'Waffenstahl & Rüstungen', desc: 'Schmiedet Schwerter, Äxte und feste Panzerplatten.', icon: '⚒️', yieldText: 'Basis-Eisen (+100%) & +4-13% Schaden', prodMul: { iron: 1.0, gold: 1.0 }, buffMod: { damagePct: 5 } },
    { id: 'ember_steel', name: 'Glutstahl-Veredelung', desc: 'Kühlt glühenden Stahl in flüssiger Glutglut ab.', icon: '🔥', yieldText: '+9% Waffenschaden & +3% Krit-Chance', prodMul: { iron: 0.8, gold: 1.3 }, buffMod: { damagePct: 9, critPct: 3 } },
    { id: 'coinage', name: 'Münzprägung & Barren', desc: 'Prägt aus Roheisen und Schmelze feine Goldmünzen.', icon: '💰', yieldText: '+120% Goldertrag, -50% Eisen', prodMul: { iron: 0.5, gold: 2.2 } },
  ],
  watch_bastion: [
    { id: 'standard', name: 'Nordtor-Wacht & Wehrgang', desc: 'Patrouillen und Wachdienst gegen die Glutbrut.', icon: '🛡️', yieldText: '+3-8% Helden-Krit-Chance', prodMul: { iron: 1.0, gold: 1.0 }, buffMod: { critPct: 3 } },
    { id: 'scouts', name: 'Grenzspäher & Fallensteller', desc: 'Erkundet das Umland in den Wendelauen gegen Krisen.', icon: '🏹', yieldText: '+6% Krit-Chance & +30% Gold', prodMul: { iron: 0.8, essence: 1.2, gold: 1.3 }, buffMod: { critPct: 6 } },
    { id: 'fortress', name: 'Massive Wehrmauern', desc: 'Verstärkt die Palisaden und Tore zu einer uneinnehmbaren Burg.', icon: '🏰', yieldText: '+8% Helden-Rüstung & +50 Max-HP', prodMul: { iron: 1.3, gold: 0.8 }, buffMod: { armorPct: 8, maxHp: 50 } },
  ],
  grand_tavern: [
    { id: 'standard', name: 'Met & Festmähler', desc: 'Wärmende Speisen, Geselligkeit und reger Warentausch.', icon: '🍺', yieldText: '+5-13% Goldfund-Bonus des Helden', prodMul: { gold: 1.0 }, buffMod: { goldFindPct: 8 } },
    { id: 'bards', name: 'Barden-Epen & Geschichten', desc: 'Sänger erzählen von alten Heldentaten und beflügeln den Geist.', icon: '🎶', yieldText: '+10% XP-Gewinn für den Helden', prodMul: { gold: 0.8 }, buffMod: { xpPct: 10 } },
    { id: 'trade_hall', name: 'Handels-Zunft & Kontor', desc: 'Zieht Händler, Feilscher und Karawanen in die Stadt.', icon: '📜', yieldText: '+80% Goldertrag, +15 Holz & Stein', prodMul: { wood: 1.2, stone: 1.2, gold: 1.8 } },
  ],
  ember_monument: [
    { id: 'standard', name: 'Segen der Ersten Flamme', desc: 'Verbindet geheilte Haine mit dem monumentalen Herz der Stadt.', icon: '✨', yieldText: '+8-25% XP & +3-9% Alle Werte', prodMul: { essence: 1.0, gold: 1.0 }, buffMod: { xpPct: 13, allStatsPct: 4 } },
    { id: 'renewal', name: 'Hain-Resonanz & Vitalität', desc: 'Strahlt heilende Natur-Wärme über ganz Hallstein aus.', icon: '🌿', yieldText: '+4.0 HP/s Regen, +75 Max-HP', prodMul: { essence: 1.8, gold: 0.8 }, buffMod: { hpRegen: 4.0, maxHp: 75 } },
    { id: 'flame_wrath', name: 'Macht des Ordens der Stille', desc: 'Kanalisiert die Wucht des Vulkans in die Angriffe des Helden.', icon: '🔥', yieldText: '+13% Waffenschaden & +5% Krit-Chance', prodMul: { essence: 0.7, gold: 1.5 }, buffMod: { damagePct: 13, critPct: 5 } },
  ],
  ember_farm: [
    { id: 'standard', name: 'Kornkammer & Weizen', desc: 'Regulärer Anbau von Getreide und Feldfrüchten.', icon: '🌾', yieldText: 'Basis-Nahrung (+100%)', prodMul: { food: 1.0, gold: 1.0 } },
    { id: 'livestock', name: 'Viehzucht & Weidetiere', desc: 'Zucht von Nutztieren für reichhaltigen Proviant.', icon: '🐂', yieldText: '+60% Nahrung & +40% Gold', prodMul: { food: 1.6, gold: 1.4 } },
    { id: 'brewery_supply', name: 'Braugerste & Hopfen', desc: 'Spezialisierter Anbau für Festtafel, Schenke und Handel.', icon: '🍺', yieldText: '+100% Goldertrag, -30% Nahrung', prodMul: { food: 0.7, gold: 2.0 } },
  ],
  ember_plantation: [
    { id: 'orchard', name: 'Obsthaine & Reben', desc: 'Pflegt Apfel- und Beerenbäume sowie Weinstöcke für nahrhaften Proviant.', icon: '🍎', yieldText: '+70% Nahrung & +30% Gold', prodMul: { food: 1.7, gold: 1.3, essence: 0.8 }, buffMod: { maxHp: 30 } },
    { id: 'medicinal', name: 'Heilkräuter & Arzneipflanzen', desc: 'Zieht seltene Kräuter, Wundwurzeln und alchemistische Extrakte.', icon: '🌿', yieldText: '+90% Natur-Essenz & +1.5 HP/s', prodMul: { essence: 1.9, food: 0.8, gold: 0.9 }, buffMod: { hpRegen: 1.5 } },
    { id: 'cash_crops', name: 'Edelfrüchte & Luxus-Ernte', desc: 'Kultiviert süße Gewürzfrüchte und Färberdisteln für den Markt.', icon: '💰', yieldText: '+110% Goldertrag & +8% XP', prodMul: { gold: 2.1, food: 0.9 }, buffMod: { xpPct: 8 } },
  ],
};

/**
 * Dynamically scales all building upgrade costs and masterpiece costs based on the active SETTLEMENT_BALANCE profile.
 */
export function applySettlementBalanceCosts(profileKey, config) {
  const profile = config || SETTLEMENT_BALANCE.profiles?.[profileKey] || SETTLEMENT_BALANCE.profiles?.live;
  if (!profile) return;
  const eco = profile.economy || {};
  const bGoldMul = eco.buildingGoldMultiplier || { 1: 1, 2: 1, 3: 1 };
  const bResMul = eco.buildingResourceMultiplier || { 1: 1, 2: 1, 3: 1 };
  const mpGoldMul = eco.masterpieceCostMultiplier?.gold ?? 1.0;
  const mpResMul = eco.masterpieceCostMultiplier?.resource ?? 1.0;

  // 1. Scale BUILDING_DEFS tiers
  for (const b of BUILDING_DEFS) {
    if (!b.tiers) continue;
    for (let i = 0; i < b.tiers.length; i++) {
      const tier = b.tiers[i];
      if (!tier._baseCost) {
        tier._baseCost = { ...tier.cost };
      }
      const tierLv = i + 1;
      const gMul = bGoldMul[tierLv] ?? 1.0;
      const rMul = bResMul[tierLv] ?? 1.0;
      tier.cost = {};
      if (tier._baseCost.gold) tier.cost.gold = Math.round(tier._baseCost.gold * gMul);
      if (tier._baseCost.wood) tier.cost.wood = Math.round(tier._baseCost.wood * rMul);
      if (tier._baseCost.stone) tier.cost.stone = Math.round(tier._baseCost.stone * rMul);
      if (tier._baseCost.iron) tier.cost.iron = Math.round(tier._baseCost.iron * rMul);
      if (tier._baseCost.essence) tier.cost.essence = Math.round(tier._baseCost.essence * rMul);
      if (tier._baseCost.food) tier.cost.food = Math.round(tier._baseCost.food * rMul);
    }
  }

  // 2. Scale SETTLEMENT_MASTERPIECES
  for (const mp of SETTLEMENT_MASTERPIECES) {
    if (!mp._baseCost) {
      mp._baseCost = { ...mp.cost };
    }
    mp.cost = {};
    if (mp._baseCost.gold) mp.cost.gold = Math.round(mp._baseCost.gold * mpGoldMul);
    if (mp._baseCost.wood) mp.cost.wood = Math.round(mp._baseCost.wood * mpResMul);
    if (mp._baseCost.stone) mp.cost.stone = Math.round(mp._baseCost.stone * mpResMul);
    if (mp._baseCost.iron) mp.cost.iron = Math.round(mp._baseCost.iron * mpResMul);
    if (mp._baseCost.essence) mp.cost.essence = Math.round(mp._baseCost.essence * mpResMul);
    if (mp._baseCost.food) mp.cost.food = Math.round(mp._baseCost.food * mpResMul);
  }
}

// Hook into SETTLEMENT_BALANCE profile changes
if (SETTLEMENT_BALANCE && typeof SETTLEMENT_BALANCE.onProfileChange === 'function') {
  SETTLEMENT_BALANCE.onProfileChange((key, config) => {
    applySettlementBalanceCosts(key, config);
  });
}

export class SettlementManager {
  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'emberwild_settlement';
    this.plots = new Map(); // id -> { def, group, interactHandle, ringMesh, crystalMesh, spawnedAnimalObjs }
    this.animating = [];    // [{ obj, t, dur }]
    this.prodTimer = SETTLEMENT_BALANCE?.timing?.productionCycleSeconds ?? 40;
    this.incidentTimer = this._getNextIncidentInterval();
    this._lastIncidentId = null;
    this.majorCrisisTimer = this._getNextMajorCrisisInterval();
    this._lastMajorCrisisId = null;
    this.crownActive = false;
    this.selectedPlotId = BUILDING_DEFS[0].id;
    this.cameraTarget = new THREE.Vector3(0, 0, 0);
    this._savedZoomMax = 28;
    this._savedZoom = 22;
    this._selectionRing = null;
  }

  init() {
    G.settlement = this;
    G.scene.add(this.group);

    G.events?.on('area:enter', ({ id }) => this.onAreaEnter(id));
    G.events?.on('area:exit', () => this.onAreaExit());
    G.events?.on('state:changed', ({ to }) => {
      if (to === 'menu') {
        this.setCrownMode(false);
        this.clearVisuals();
      }
    });

    // Intercept clicks while in Crown Mode so the hero doesn't run around when inspecting buildings
    G.player?.addClickHandler(() => {
      if (this.crownActive) return true;
      return false;
    }, 120);

    // Reward settlement resources when a corrupted Grove is healed in The Grey Fields!
    G.events?.on('grove:healed', () => {
      this.addResources({ wood: 55, stone: 45, iron: 25, essence: 30 });
    });

    // Keyboard shortcut 'V' toggles "The Crown" Settlement Building Mode in Emberwatch
    window.addEventListener('keydown', (e) => {
      if ((e.key === 'v' || e.key === 'V') && !e.ctrlKey && !e.altKey && !e.metaKey) {
        const tag = document.activeElement?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        if (G.state !== 'playing') return;
        if (G.world?.id !== 'town') {
          G.ui?.toast?.(t('settlement.crown_only_town', 'Siedlungsbau („The Crown“) ist nur in Hallstein verfügbar!'), 2.5);
          return;
        }
        e.preventDefault();
        this.toggleCrownMode();
      }
    });
  }

    /** Ensure character save object has settlement data initialized with starter resources. */
  getState() {
    const c = G.character || (G.character = {});
    if (!c.settlement) {
      c.settlement = {
        resources: { wood: 140, stone: 100, iron: 65, essence: 40, food: 35 },
        buildings: {},
      };
    }
    if (!c.settlement.resources) {
      c.settlement.resources = { wood: 140, stone: 100, iron: 65, essence: 40, food: 35 };
    }
    if (c.settlement.resources.food === undefined) {
      c.settlement.resources.food = 35;
    }
    if (!c.settlement.buildings) {
      c.settlement.buildings = {};
    }
    if (!c.settlement.workerProgress) {
      c.settlement.workerProgress = {};
    }
    if (!c.settlement.recentIncidents) {
      c.settlement.recentIncidents = [];
    }
    if (!c.settlement.morale) {
      c.settlement.morale = {
        satiety: 100,
        rest: 80,
        safety: 75,
        hope: 70,
        overall: 82,
        tierId: 'content',
        prodMul: 1.0,
      };
    }
    return c.settlement;
  }

  get resources() {
    const s = this.getState();
    return {
      wood: Math.floor(s.resources.wood || 0),
      stone: Math.floor(s.resources.stone || 0),
      iron: Math.floor(s.resources.iron || 0),
      essence: Math.floor(s.resources.essence || 0),
      food: Math.floor(s.resources.food || 0),
      gold: Math.floor(G.character?.gold || 0),
    };
  }

  getRankDef(rank) {
    const idx = Math.min(Math.max(0, rank || 0), WORKER_RANKS.length - 1);
    return WORKER_RANKS[idx];
  }

  recordIncident(record) {
    const s = this.getState();
    if (!s.recentIncidents) s.recentIncidents = [];
    s.recentIncidents.unshift({
      ...record,
      timestamp: Date.now(),
    });
    while (s.recentIncidents.length > 10) {
      s.recentIncidents.pop();
    }
    G.events?.emit?.('settlement:incidentRecorded', record);
  }

  getRecentIncidents(limit = 5) {
    const s = this.getState();
    return (s.recentIncidents || []).slice(0, limit);
  }

  getLatestIncidentForBuilding(buildingId) {
    const s = this.getState();
    if (!s.recentIncidents) return null;
    return s.recentIncidents.find((inc) => inc.buildingId === buildingId) || null;
  }

  getWorkerProgress(workerId, buildingId = null) {
    const s = this.getState();
    if (!s.workerProgress) s.workerProgress = {};
    if (!s.workerProgress[workerId]) s.workerProgress[workerId] = {};

    // Auto-migration if old format was flat { rank, xp }
    if (typeof s.workerProgress[workerId].rank === 'number') {
      const oldRank = s.workerProgress[workerId].rank;
      const oldXp = s.workerProgress[workerId].xp;
      s.workerProgress[workerId] = {};
      const wInfo = TOWN_WORKERS[workerId];
      if (wInfo?.prefBuilding) {
        s.workerProgress[workerId][wInfo.prefBuilding] = {
          rank: oldRank,
          xp: oldXp,
          spec: null,
          promotions: 0,
        };
      }
    }

    const wInfo = TOWN_WORKERS[workerId];
    const bId = buildingId || wInfo?.prefBuilding || this.getAssignedBuildingForWorker(workerId) || 'lumber_mill';

    if (!s.workerProgress[workerId][bId]) {
      const isNative = (wInfo?.prefBuilding === bId);
      const isResidentMaster = isNative && (Object.values(BUILDING_MASTER_DEFAULTS).includes(workerId) || (wInfo?.masterTitle && !workerId.startsWith('citizen_')));
      const isKnownJourneyman = isNative && (workerId === 'darin' || workerId === 'martha' || wInfo?.defaultRank === 2);
      const isKnownNovice = isNative && (wInfo?.defaultRank === 1);

      let defaultRank = 0;
      let defaultXp = 0;
      if (isResidentMaster) {
        defaultRank = 3;
        defaultXp = WORKER_RANKS[3].minXp;
      } else if (isKnownJourneyman) {
        defaultRank = 2;
        defaultXp = WORKER_RANKS[2].minXp;
      } else if (isKnownNovice) {
        defaultRank = 1;
        defaultXp = WORKER_RANKS[1].minXp;
      } else {
        defaultRank = 0;
        defaultXp = 0;
      }

      s.workerProgress[workerId][bId] = {
        rank: defaultRank,
        xp: defaultXp,
        spec: null,
        promotions: 0,
        masterpieceStatus: defaultRank >= 3 ? 'completed' : 'none',
        masterpieceProgress: defaultRank >= 3 ? 1.0 : 0.0,
        masterpieceTimer: 0,
        masterpieceDuration: 0,
      };
    }
    const prog = s.workerProgress[workerId][bId];
    if (!prog.masterpieceStatus) prog.masterpieceStatus = prog.rank >= 3 ? 'completed' : 'none';
    if (prog.masterpieceProgress === undefined) prog.masterpieceProgress = prog.rank >= 3 ? 1.0 : 0.0;
    if (prog.masterpieceTimer === undefined) prog.masterpieceTimer = 0;
    if (prog.masterpieceDuration === undefined) prog.masterpieceDuration = 0;
    return prog;
  }

  addWorkerXp(workerId, amount, buildingId = null) {
    const bId = buildingId || this.getAssignedBuildingForWorker(workerId);
    if (!bId) return;
    const prog = this.getWorkerProgress(workerId, bId);
    const curRankDef = this.getRankDef(prog.rank);
    if (prog.rank >= 3) {
      prog.xp = Math.max(prog.xp || 0, curRankDef.minXp);
      return;
    }
    const beforeXp = prog.xp || 0;
    // Cap at next rank requirement until manual promotion
    prog.xp = Math.min(curRankDef.nextXp, beforeXp + amount);
    if (prog.xp !== beforeXp) {
      G.events?.emit('settlement:workerXp', { workerId, buildingId: bId, xp: prog.xp, rank: prog.rank });
      if (beforeXp < curRankDef.nextXp && prog.xp >= curRankDef.nextXp) {
        G.audio?.play?.('quest_step');
        const wInfo = TOWN_WORKERS[workerId] || { name: workerId };
        const bDef = BUILDING_DEFS.find((b) => b.id === bId);
        const bName = bDef ? bDef.name : bId;
        const nextRankDef = this.getRankDef(prog.rank + 1);
        G.ui?.toast?.(t('settlement.worker_ready_for_promotion', {
          name: wInfo.name,
          building: bName,
          rank: nextRankDef.name,
        }), 4.0);
      }
    }
  }

  canPromoteWorker(workerId, buildingId = null) {
    const bId = buildingId || this.getAssignedBuildingForWorker(workerId);
    const prog = this.getWorkerProgress(workerId, bId);
    if (prog.rank >= 3) {
      return { can: false, reason: 'max_rank' };
    }
    const curRankDef = this.getRankDef(prog.rank);
    if ((prog.xp || 0) < curRankDef.nextXp) {
      return { can: false, reason: 'not_enough_xp', curXp: prog.xp || 0, nextXp: curRankDef.nextXp };
    }
    const nextRank = prog.rank + 1;
    if (nextRank === 3) {
      return this.canStartMasterpiece(workerId, bId);
    }
    const cost = PROMOTION_COSTS[nextRank] || { gold: 0 };
    if (!this.canAfford(cost)) {
      return { can: false, reason: 'cannot_afford', cost, nextRank };
    }
    return { can: true, nextRank, cost, buildingId: bId, isMasterTrial: false };
  }

  canStartMasterpiece(workerId, buildingId = null) {
    const bId = buildingId || this.getAssignedBuildingForWorker(workerId);
    if (!bId) return { can: false, reason: 'no_building' };
    const prog = this.getWorkerProgress(workerId, bId);
    if (prog.rank !== 2) {
      return { can: false, reason: prog.rank >= 3 ? 'max_rank' : 'not_journeyman' };
    }
    const curRankDef = this.getRankDef(2);
    if ((prog.xp || 0) < curRankDef.nextXp) {
      return { can: false, reason: 'not_enough_xp', curXp: prog.xp || 0, nextXp: curRankDef.nextXp };
    }
    if (prog.masterpieceStatus === 'crafting') {
      return { can: false, reason: 'already_crafting', progress: prog.masterpieceProgress || 0, nextRank: 3, isMasterTrial: true };
    }
    const masterpiece = getMasterpieceForBuilding(bId);
    const cost = masterpiece?.cost || PROMOTION_COSTS[3] || { gold: 200, wood: 15, iron: 15 };
    if (!this.canAfford(cost)) {
      return { can: false, reason: 'cannot_afford', cost, nextRank: 3, isMasterTrial: true, masterpiece };
    }
    return { can: true, nextRank: 3, cost, buildingId: bId, isMasterTrial: true, masterpiece };
  }

  startMasterpiece(workerId, buildingId = null) {
    const bId = buildingId || this.getAssignedBuildingForWorker(workerId);
    const status = this.canStartMasterpiece(workerId, bId);
    if (!status.can) return false;

    const prog = this.getWorkerProgress(workerId, bId);
    if (status.cost) {
      this.spendResources(status.cost);
    }
    const duration = SETTLEMENT_BALANCE?.timing?.masterpieceCraftSeconds ?? 60.0;
    prog.masterpieceStatus = 'crafting';
    prog.masterpieceTimer = duration;
    prog.masterpieceDuration = duration;
    prog.masterpieceProgress = 0.0;
    prog.masterpieceId = status.masterpiece?.id || null;

    G.audio?.play?.('world_forge_hammer');
    const wInfo = TOWN_WORKERS[workerId] || { name: workerId };
    const bDef = BUILDING_DEFS.find((b) => b.id === bId);
    const bName = bDef ? bDef.name : bId;
    const mpTexts = getMasterpieceText(status.masterpiece);

    G.ui?.toast?.(t('settlement_masterpieces.toast_started', {
      name: wInfo.name,
      building: bName,
      masterpiece: mpTexts.name,
    }), 4.5);

    G.events?.emit('settlement:masterpieceStarted', {
      workerId,
      buildingId: bId,
      masterpiece: status.masterpiece,
    });
    G.save?.write?.('settlement_masterpiece_start');
    return true;
  }

  completeMasterpiece(workerId, buildingId = null) {
    const bId = buildingId || this.getAssignedBuildingForWorker(workerId);
    const prog = this.getWorkerProgress(workerId, bId);
    prog.masterpieceStatus = 'completed';
    prog.masterpieceTimer = 0;
    prog.masterpieceProgress = 1.0;
    prog.rank = 3;
    prog.promotions = (prog.promotions || 0) + 1;
    const rank3Def = this.getRankDef(3);
    prog.xp = Math.max(prog.xp || 0, rank3Def.minXp);

    const cfg = this.getBuildingConfig(bId);
    if (!cfg.master) {
      cfg.master = workerId;
    }

    const wInfo = TOWN_WORKERS[workerId] || { name: workerId };
    const bDef = BUILDING_DEFS.find((b) => b.id === bId);
    const bName = bDef ? bDef.name : bId;
    const masterpiece = getMasterpieceForBuilding(bId);
    const mpTexts = getMasterpieceText(masterpiece);

    if (G.settlementDispatch) {
      G.settlementDispatch.showMasterpieceCompletion(
        wInfo.name,
        bName,
        mpTexts.name,
        mpTexts.loreQuote,
        mpTexts.perk
      );
    } else {
      G.audio?.play?.('loot_drop_rare');
      G.ui?.toast?.(`Meisterstück vollendet: ${wInfo.name} wurde zum Zunftmeister an „${bName}“ ernannt!`, 6.0);
    }

    G.events?.emit('settlement:changed', { workerId, buildingId: bId, promoted: true, rank: 3, masterpiece: true });
    G.events?.emit('settlement:masterpieceCompleted', { workerId, buildingId: bId, masterpiece });
    G.save?.write?.('settlement_masterpiece_complete');
    return true;
  }

  promoteWorker(workerId, buildingId = null) {
    const bId = buildingId || this.getAssignedBuildingForWorker(workerId);
    const status = this.canPromoteWorker(workerId, bId);
    if (!status.can) return false;

    if (status.isMasterTrial) {
      return this.startMasterpiece(workerId, bId);
    }

    const prog = this.getWorkerProgress(workerId, bId);
    if (status.cost) {
      this.spendResources(status.cost);
    }
    prog.rank = status.nextRank;
    prog.promotions = (prog.promotions || 0) + 1;
    const nextRankDef = this.getRankDef(prog.rank);
    prog.xp = Math.max(prog.xp || 0, nextRankDef.minXp);

    G.audio?.play?.('loot_drop_rare');
    const wInfo = TOWN_WORKERS[workerId] || { name: workerId };
    const bDef = BUILDING_DEFS.find((b) => b.id === bId);
    const bName = bDef ? bDef.name : bId;
    G.ui?.toast?.(t('settlement.worker_promoted', {
      name: wInfo.name,
      building: bName,
      rank: nextRankDef.name,
      bonus: nextRankDef.bonusText,
    }), 3.5);
    G.events?.emit('settlement:changed', { workerId, buildingId: bId, promoted: true, rank: prog.rank });
    G.save?.write?.('settlement_worker_promote');
    return true;
  }

  getBuildingLevel(id) {
    const s = this.getState();
    return s.buildings[id] || 0;
  }

  getBuildingConfig(id) {
    const s = this.getState();
    if (!s.buildingConfigs) s.buildingConfigs = {};
    if (!s.buildingConfigs[id]) {
      s.buildingConfigs[id] = { focus: 'standard', workers: [], master: null };
    }
    const cfg = s.buildingConfigs[id];
    // Sanitize workers: strip out any removed or invalid workers and enforce max limit (3)
    if (cfg.workers && Array.isArray(cfg.workers)) {
      cfg.workers = cfg.workers.filter((wId) => !!TOWN_WORKERS[wId]);
      if (cfg.workers.length > 3) {
        cfg.workers = cfg.workers.slice(0, 3);
      }
    }
    if (cfg.master && !TOWN_WORKERS[cfg.master]) {
      cfg.master = null;
    }
    return cfg;
  }

  getBuildingMaster(buildingId) {
    return this.getMasterForBuilding(buildingId);
  }

  getMasterForBuilding(buildingId) {
    const cfg = this.getBuildingConfig(buildingId);
    // 1. Explicitly appointed master must be Rank 3 in THIS building
    if (cfg.master && TOWN_WORKERS[cfg.master]) {
      const p = this.getWorkerProgress(cfg.master, buildingId);
      if (p.rank >= 3) {
        return cfg.master;
      } else {
        cfg.master = null;
      }
    }
    // 2. Look for assigned worker with native preference and Rank 3
    if (cfg.workers && cfg.workers.length > 0) {
      const nativeMaster = cfg.workers.find((wId) => {
        return TOWN_WORKERS[wId]?.prefBuilding === buildingId && this.getWorkerProgress(wId, buildingId).rank >= 3;
      });
      if (nativeMaster) return nativeMaster;

      // 3. Or any assigned worker who attained Rank 3 in this workshop
      const promotedMaster = cfg.workers.find((wId) => this.getWorkerProgress(wId, buildingId).rank >= 3);
      if (promotedMaster) return promotedMaster;
    }
    // 4. Fallback to default resident master of the building
    const resident = BUILDING_MASTER_DEFAULTS[buildingId];
    return this.workerAvailable(resident) ? resident : null;
  }

  workerAvailable(id) {
    const worker = TOWN_WORKERS[id], flags = G.character?.flags;
    return !!worker && (!worker.questReq || G.character?.unlocks?.all ||
      G.quests?.state?.(worker.questReq) === 'done' || !!flags?.[worker.questReq + 'Unlocked'] || !!flags?.[id + 'Rescued']);
  }

  setBuildingMaster(buildingId, workerId) {
    if (!this.workerAvailable(workerId) || !this.getBuildingLevel(buildingId)) return false;
    const prog = this.getWorkerProgress(workerId, buildingId);
    if (prog.rank < 3) {
      G.ui?.toast?.('Nur ein Handwerker mit Meister-Rang (Stufe 3) in diesem Fachgebiet kann die Werkstatt leiten!', 3.2);
      return false;
    }
    const cfg = this.getBuildingConfig(buildingId);
    if (!cfg.workers?.includes(workerId) && !this.assignWorker(buildingId, workerId)) return false;
    cfg.master = workerId;
    G.events?.emit('settlement:changed', { buildingId, masterId: workerId });
    const wInfo = TOWN_WORKERS[workerId];
    if (wInfo) {
      G.audio?.play?.('loot_drop_rare');
      const bDef = BUILDING_DEFS.find((b) => b.id === buildingId);
      const bName = bDef ? bDef.name : buildingId;
      G.ui?.toast?.(`${wInfo.name} wurde zum Meister von „${bName}“ ernannt.`, 3.5);
    }
    return true;
  }

  setBuildingFocus(id, focusId) {
    const cfg = this.getBuildingConfig(id);
    cfg.focus = focusId;
    G.events?.emit('settlement:changed', { buildingId: id, focus: focusId });
    G.ui?.toast?.(`Produktions-Fokus gewählt: ${focusId}`, 2.5);
  }

  assignWorker(buildingId, workerId) {
    if (!this.workerAvailable(workerId) || !this.getBuildingLevel(buildingId)) return false;
    const targetCfg = this.getBuildingConfig(buildingId);
    if (!targetCfg.workers) targetCfg.workers = [];
    if (targetCfg.workers.length >= 3 && !targetCfg.workers.includes(workerId)) {
      G.ui?.toast?.('Dieses Gebäude ist bereits voll besetzt (maximal 3 Arbeiter)!', 3.0);
      return false;
    }

    // Unassign worker from any other building first
    const s = this.getState();
    const prevBId = this.getAssignedBuildingForWorker(workerId);
    if (prevBId === 'watch_bastion' && buildingId !== 'watch_bastion') {
      const d = this.getDefenseState?.();
      if (d && (d.guardPool || 0) > 0) d.guardPool = Math.max(0, d.guardPool - 1);
    }
    for (const [bId, c] of Object.entries(s.buildingConfigs || {})) {
      if (c.workers) {
        c.workers = c.workers.filter((w) => w !== workerId);
      }
      if (c.master === workerId && bId !== buildingId) {
        c.master = null;
      }
    }
    const cfg = this.getBuildingConfig(buildingId);
    if (!cfg.workers) cfg.workers = [];
    if (!cfg.workers.includes(workerId)) {
      cfg.workers.push(workerId);
      if (buildingId === 'watch_bastion') {
        const d = this.getDefenseState?.();
        if (d) d.guardPool = (d.guardPool || 0) + 1;
      }
    }

    const def = BUILDING_DEFS.find((d) => d.id === buildingId);
    const wInfo = TOWN_WORKERS[workerId];
    const prog = this.getWorkerProgress(workerId, buildingId);
    const rDef = this.getRankDef(prog.rank);
    const isNative = (wInfo?.prefBuilding === buildingId);
    const bonusText = isNative ? (wInfo.bonus || rDef.bonusText) : rDef.bonusText;

    // Notify active 3D NPC AI to immediately redirect their schedule to the new workplace
    const npc = G.npcs?.get?.(workerId);
    if (npc?.ai) {
      npc.ai.onAssignmentChanged?.(buildingId);
    }

    G.events?.emit('settlement:changed', { buildingId, workerId });
    this.updateMorale();
    G.ui?.toast?.(`${wInfo?.name || workerId} (${rDef.name}) arbeitet nun an ${def?.name || buildingId}! (${bonusText})`, 3.0);
    return true;
  }

  unassignWorker(buildingId, workerId) {
    const cfg = this.getBuildingConfig(buildingId);
    if (cfg.workers) {
      cfg.workers = cfg.workers.filter((w) => w !== workerId);
    }
    if (cfg.master === workerId) {
      cfg.master = null;
    }
    if (buildingId === 'watch_bastion') {
      const d = this.getDefenseState?.();
      if (d && (d.guardPool || 0) > 0) d.guardPool = Math.max(0, d.guardPool - 1);
    }

    // Notify active 3D NPC AI to revert to default daily schedule
    const npc = G.npcs?.get?.(workerId);
    if (npc?.ai) {
      npc.ai.onAssignmentChanged?.(null);
    }

    G.events?.emit('settlement:changed', { buildingId });
    this.updateMorale();
  }

  getAssignedWorkersCount() {
    const s = this.getState();
    let count = 0;
    for (const cfg of Object.values(s.buildingConfigs || {})) {
      count += (cfg.workers || []).length;
    }
    return count;
  }

  getAssignedBuildingForWorker(workerId) {
    const s = this.getState();
    for (const [bId, cfg] of Object.entries(s.buildingConfigs || {})) {
      if (cfg.workers?.includes(workerId)) return bId;
    }
    return null;
  }

  getTotalLevels() {
    const s = this.getState();
    let sum = 0;
    for (const def of BUILDING_DEFS) {
      sum += s.buildings[def.id] || 0;
    }
    return sum;
  }

  getTownTier() {
    const total = this.getTotalLevels();
    let cur = TOWN_TIERS[0];
    for (const t of TOWN_TIERS) {
      if (total >= t.minTotalLevels) cur = t;
    }
    return cur;
  }

  addResources(delta = {}) {
    const s = this.getState();
    if (delta.wood) s.resources.wood = Math.max(0, (s.resources.wood || 0) + delta.wood);
    if (delta.stone) s.resources.stone = Math.max(0, (s.resources.stone || 0) + delta.stone);
    if (delta.iron) s.resources.iron = Math.max(0, (s.resources.iron || 0) + delta.iron);
    if (delta.essence) s.resources.essence = Math.max(0, (s.resources.essence || 0) + delta.essence);
    if (delta.food) s.resources.food = Math.max(0, (s.resources.food || 0) + delta.food);
    if (delta.gold && G.character) {
      G.character.gold = Math.max(0, (G.character.gold || 0) + delta.gold);
    }
    G.events?.emit('settlement:changed', { resources: this.resources });
  }

  canAfford(cost = {}) {
    const r = this.resources;
    if (cost.wood && r.wood < cost.wood) return false;
    if (cost.stone && r.stone < cost.stone) return false;
    if (cost.iron && r.iron < cost.iron) return false;
    if (cost.essence && r.essence < cost.essence) return false;
    if (cost.food && r.food < cost.food) return false;
    if (cost.gold && r.gold < cost.gold) return false;
    return true;
  }

  spendResources(cost = {}) {
    const s = this.getState();
    if (cost.wood) s.resources.wood = Math.max(0, (s.resources.wood || 0) - cost.wood);
    if (cost.stone) s.resources.stone = Math.max(0, (s.resources.stone || 0) - cost.stone);
    if (cost.iron) s.resources.iron = Math.max(0, (s.resources.iron || 0) - cost.iron);
    if (cost.essence) s.resources.essence = Math.max(0, (s.resources.essence || 0) - cost.essence);
    if (cost.food) s.resources.food = Math.max(0, (s.resources.food || 0) - cost.food);
    if (cost.gold && G.character) {
      G.character.gold = Math.max(0, (G.character.gold || 0) - cost.gold);
    }
    G.events?.emit('settlement:changed', { resources: this.resources });
  }

  /** Count total number of workers assigned to all workshops in the settlement. */
  getTotalAssignedWorkers() {
    const s = this.getState();
    let count = 0;
    for (const def of BUILDING_DEFS) {
      const cfg = this.getBuildingConfig(def.id);
      if (cfg && cfg.workers) {
        count += cfg.workers.length;
      }
    }
    return count;
  }

  /** Retrieve the current live morale state object. */
  getMoraleState() {
    const s = this.getState();
    if (!s.morale) {
      s.morale = {
        satiety: 100,
        rest: 80,
        safety: 75,
        hope: 70,
        overall: 82,
        tierId: 'content',
        prodMul: 1.0,
      };
    }
    return s.morale;
  }

  /**
   * Determine active morale tier based on current overall score.
   */
  getMoraleTier(score = null) {
    const morale = this.getMoraleState();
    const val = score !== null ? score : (morale.overall || 80);
    const tiers = SETTLEMENT_BALANCE?.morale?.tiers || [
      { minMorale: 90, id: 'golden', prodMul: 1.25, nameKey: 'settlement_morale.tier_golden' },
      { minMorale: 70, id: 'content', prodMul: 1.00, nameKey: 'settlement_morale.tier_content' },
      { minMorale: 50, id: 'concerned', prodMul: 0.85, nameKey: 'settlement_morale.tier_concerned' },
      { minMorale: 30, id: 'unhappy', prodMul: 0.65, nameKey: 'settlement_morale.tier_unhappy' },
      { minMorale: 0,  id: 'riot', prodMul: 0.30, nameKey: 'settlement_morale.tier_riot' },
    ];
    for (const t of tiers) {
      if (val >= t.minMorale) return t;
    }
    return tiers[tiers.length - 1];
  }

  getRationTierId() {
    return this.getState().rationTier || 'standard';
  }

  setRationTier(tierId) {
    const s = this.getState();
    s.rationTier = tierId;
    this.updateMorale();
    G.events?.emit?.('settlement:changed', { rationTier: tierId });
    const name = t(`settlement_economy.ration_${tierId}`, tierId);
    G.ui?.toast?.(`Rationsstufe gewählt: ${name}`, 2.5);
  }

  toggleBuildingPaused(buildingId) {
    const cfg = this.getBuildingConfig(buildingId);
    cfg.paused = !cfg.paused;
    this.updateMorale();
    G.events?.emit?.('settlement:changed', { buildingId, paused: cfg.paused });
    const def = BUILDING_DEFS.find((d) => d.id === buildingId);
    const msg = cfg.paused
      ? `${def?.name || buildingId} wurde vorübergehend pausiert.`
      : `${def?.name || buildingId} nimmt die Produktion wieder auf.`;
    G.ui?.toast?.(msg, 2.5);
  }

  canStartOvertime(buildingId) {
    if (this.getBuildingLevel(buildingId) <= 0) return false;
    const cost = SETTLEMENT_BALANCE?.economy?.overtime?.cost || { gold: 120, food: 8 };
    return this.canAfford(cost);
  }

  startOvertime(buildingId) {
    const cost = SETTLEMENT_BALANCE?.economy?.overtime?.cost || { gold: 120, food: 8 };
    if (!this.canStartOvertime(buildingId)) return false;
    this.spendResources(cost);
    const cfg = this.getBuildingConfig(buildingId);
    cfg.overtime = SETTLEMENT_BALANCE?.economy?.overtime?.durationCycles || 3;
    G.events?.emit?.('settlement:changed', { buildingId, overtime: cfg.overtime });
    const def = BUILDING_DEFS.find((d) => d.id === buildingId);
    G.ui?.toast?.(`Überstunden für ${def?.name || buildingId} angeordnet! (+25% Ertrag für 3 Zyklen)`, 3.0);
    return true;
  }

  getUpkeepPerCycle() {
    const s = this.getState();
    const rationId = s.rationTier || 'standard';
    const rationDef = SETTLEMENT_BALANCE?.economy?.rationTiers?.[rationId] || { foodMul: 1.0, firewoodMul: 1.0 };
    const bal = SETTLEMENT_BALANCE?.morale?.consumption;

    let activeWorkers = 0;
    for (const def of BUILDING_DEFS) {
      const lv = this.getBuildingLevel(def.id);
      if (lv > 0) {
        const cfg = this.getBuildingConfig(def.id);
        if (!cfg.paused) {
          activeWorkers += (cfg.workers?.length || 0);
        }
      }
    }

    const foodRate = (bal?.foodPerWorkerPerCycle ?? 1.0) * (rationDef.foodMul ?? 1.0);
    const woodRate = (bal?.firewoodPerWorkerPerCycle ?? 0.5) * (rationDef.firewoodMul ?? 1.0);

    const cycleSec = SETTLEMENT_BALANCE?.timing?.productionCycleSeconds || 60;
    const goldUpkeepPerMin = this.getGarrisonUpkeep ? this.getGarrisonUpkeep() : 0;
    const goldPerCycle = Math.round((goldUpkeepPerMin / 60) * cycleSec);

    return {
      food: Math.round(activeWorkers * foodRate),
      wood: Math.round(activeWorkers * woodRate),
      stone: 0,
      iron: 0,
      essence: 0,
      gold: goldPerCycle,
    };
  }

  getNetProduction() {
    const cycleSec = SETTLEMENT_BALANCE?.timing?.productionCycleSeconds || 60;
    const cyclesPerMin = 60 / cycleSec;
    const grossCycle = this.getProductionPerCycle();
    const upkeepCycle = this.getUpkeepPerCycle();

    const netPerMin = {};
    const grossPerMin = {};
    const upkeepPerMin = {};

    for (const res of ['wood', 'stone', 'iron', 'essence', 'food', 'gold']) {
      const gross = Math.round((grossCycle[res] || 0) * cyclesPerMin);
      const upkeep = Math.round((upkeepCycle[res] || 0) * cyclesPerMin);
      grossPerMin[res] = gross;
      upkeepPerMin[res] = upkeep;
      netPerMin[res] = gross - upkeep;
    }
    return { grossPerMin, upkeepPerMin, netPerMin, cyclesPerMin };
  }

  /**
   * Consume food & warming firewood per assigned worker for the cycle.
   */
  consumeCycleUpkeep() {
    const s = this.getState();
    const r = s.resources;
    const m = this.getMoraleState();
    const bal = SETTLEMENT_BALANCE?.morale?.consumption;
    const upkeep = this.getUpkeepPerCycle();
    const foodNeeded = upkeep.food;
    const firewoodNeeded = upkeep.wood;

    let hadFoodShortage = false;

    if (foodNeeded > 0) {
      if ((r.food || 0) >= foodNeeded) {
        r.food -= foodNeeded;
        const regen = bal?.satietyRegenRate ?? 15.0;
        m.satiety = Math.min(100, (m.satiety || 100) + regen);
      } else {
        const available = r.food || 0;
        r.food = 0;
        const deficitRatio = foodNeeded > 0 ? (foodNeeded - available) / foodNeeded : 1.0;
        const decay = (bal?.starvationDecayRate ?? 8.0) * (0.5 + 0.5 * deficitRatio);
        m.satiety = Math.max(0, (m.satiety || 100) - decay);
        hadFoodShortage = true;
      }
    } else {
      m.satiety = Math.min(100, (m.satiety || 100) + 5.0);
    }

    if (firewoodNeeded > 0) {
      if ((r.wood || 0) >= firewoodNeeded) {
        r.wood -= firewoodNeeded;
      } else {
        r.wood = 0;
      }
    }

    const goldNeeded = upkeep.gold || 0;
    if (goldNeeded > 0 && G.character) {
      if ((G.character.gold || 0) >= goldNeeded) {
        G.character.gold -= goldNeeded;
      } else {
        G.character.gold = 0;
        if (m) m.hope = Math.max(0, (m.hope || 100) - 3.0);
      }
    }

    if (hadFoodShortage && G.world?.id === 'town') {
      G.ui?.toast?.(t('settlement_morale.food_shortage_warning', 'Nahrungsmangel in Hallstein! Die Siedler hungern und die Moral sinkt rapide!'), 4.0);
    }

    return { foodNeeded, firewoodNeeded, hadFoodShortage };
  }

  /**
   * Recalculate the 4 pillars of settlement morale and update active tier.
   */
  updateMorale() {
    const s = this.getState();
    const m = this.getMoraleState();
    const r = s.resources;
    const workers = this.getTotalAssignedWorkers();
    const totalLevels = this.getTotalLevels();
    const cfg = SETTLEMENT_BALANCE?.morale;

    // 1. Sättigung (S): maintained by consumeCycleUpkeep()
    const S = Math.max(0, Math.min(100, Math.round(m.satiety || 100)));

    // 2. Erholung & Wohnraum (E)
    const baseBeds = cfg?.housing?.baseBeds ?? 4;
    const bedsPerLevel = cfg?.housing?.bedsPerPlotLevel ?? 1;
    const customPop = G.buildMode?.getCustomBuildingsSummary?.()?.population || 0;
    const totalBeds = baseBeds + totalLevels * bedsPerLevel + customPop;
    const bedRatio = Math.min(1.0, totalBeds / Math.max(1, workers)) * 100;
    const warmthScore = (r.wood || 0) >= 20 ? 100 : Math.round(((r.wood || 0) / 20) * 100);
    const E = Math.max(10, Math.min(100, Math.round(0.65 * bedRatio + 0.35 * warmthScore)));
    m.rest = E;

    // 3. Sicherheit (W)
    const bastionLv = this.getBuildingLevel('watch_bastion');
    const bastionCfg = this.getBuildingConfig('watch_bastion');
    const guards = bastionCfg?.workers?.length || 0;
    const defenseScore = calculateDefenseScore ? calculateDefenseScore(this, 'watch_bastion') : 5;
    const defTarget = cfg?.safety?.baseDefenseTarget ?? 10;
    const guardBonus = cfg?.safety?.guardBonus ?? 15;
    const defPct = Math.min(100, Math.round((defenseScore / defTarget) * 55 + guards * guardBonus + bastionLv * 12));
    const W = Math.max(10, Math.min(100, defPct));
    const bLab = G.animals?.lab?.buildingBonus?.() || {};
    m.safety = Math.min(100, W + (bLab.safetyBonus || 0));

    // 4. Hoffnung & Gemeinschaft (H)
    const tavernLv = this.getBuildingLevel('grand_tavern');
    const tavernBonus = tavernLv * (cfg?.hope?.tavernLevelBonus ?? 25);
    const townTier = this.getTownTier().tier;
    const H = Math.max(15, Math.min(100, Math.round(30 + tavernBonus + townTier * 8 + (bLab.moraleBonus || 0))));
    m.hope = H;

    // Overall Morale
    const weights = cfg?.weights || { satiety: 0.35, rest: 0.25, safety: 0.20, hope: 0.20 };
    const overall = (this.getState().questMorale || 0) + Math.round(weights.satiety * S + weights.rest * E + weights.safety * m.safety + weights.hope * H);
    const prevTierId = m.tierId;

    m.overall = Math.max(0, Math.min(100, overall));
    const tier = this.getMoraleTier(m.overall);
    m.tierId = tier.id;
    m.prodMul = tier.prodMul;

    if (prevTierId !== tier.id) {
      if (tier.id === 'golden' && G.world?.id === 'town') {
        G.ui?.toast?.(t('settlement_morale.golden_age_announced', 'Ein Goldenes Zeitalter bricht an! Die Siedler sind hochmotiviert (+25% Ertrag).'), 4.5);
      }
      G.events?.emit?.('settlement:moraleTierChanged', { from: prevTierId, to: tier.id, tier });
    }

    G.events?.emit?.('settlement:moraleChanged', m);
    return m;
  }

  /** Calculate per-cycle resource production across all constructed buildings. */
  calculateProduction() {
    return this.getProductionPerCycle();
  }

  getProductionPerCycle() {
    const moraleTier = this.getMoraleTier();
    const moraleMul = moraleTier?.prodMul ?? 1.0;
    const out = { ...(SETTLEMENT_BALANCE?.economy?.baseCycleOutput || { wood: 4, stone: 3, iron: 2, essence: 1, food: 3, gold: 10 }) };
    for (const def of BUILDING_DEFS) {
      const lv = this.getBuildingLevel(def.id);
      if (lv > 0) {
        const cfg = this.getBuildingConfig(def.id);
        if (cfg.paused) continue;
        const tierDef = def.tiers[lv - 1];
        const focusDef = (BUILDING_FOCUS_DEFS[def.id] || []).find((f) => f.id === cfg.focus) || (BUILDING_FOCUS_DEFS[def.id] || [])[0];
        const otMul = (cfg.overtime > 0) ? (SETTLEMENT_BALANCE?.economy?.overtime?.boostMul ?? 1.25) : 1.0;

        // Worker multiplier based on ranks for this specific trade
        let workerMul = 1.0;
        if (cfg.workers && cfg.workers.length > 0) {
          let bonusSum = 0;
          for (const wId of cfg.workers) {
            const prog = this.getWorkerProgress(wId, def.id);
            const rDef = this.getRankDef(prog.rank);
            const isNative = (TOWN_WORKERS[wId]?.prefBuilding === def.id);
            const nativeSpecBonus = isNative ? 0.10 : 0.0;
            bonusSum += (rDef.bonusMul - 1.0) + nativeSpecBonus;
          }
          workerMul = 1.0 + bonusSum;
        }

        const combinedMul = workerMul * moraleMul * otMul;

        if (tierDef?.prod) {
          for (const [k, v] of Object.entries(tierDef.prod)) {
            const mult = (focusDef?.prodMul?.[k] !== undefined ? focusDef.prodMul[k] : 1.0) * combinedMul;
            out[k] = (out[k] || 0) + Math.round(v * mult);
          }
        }
        // Additional resource yields granted specifically by production focus
        if (focusDef?.prodMul) {
          for (const [k, mult] of Object.entries(focusDef.prodMul)) {
            if (!tierDef?.prod?.[k] && mult > 0) {
              out[k] = (out[k] || 0) + Math.round(6 * mult * combinedMul);
            }
          }
        }
      }
    }

    // Include production from player-built custom structures in Citadel & Village
    const customSummary = G.buildMode?.getCustomBuildingsSummary?.();
    if (customSummary?.production) {
      for (const [k, v] of Object.entries(customSummary.production)) {
        if (v > 0) {
          out[k] = (out[k] || 0) + Math.round(v * moraleMul);
        }
      }
    }
    if (out.food > 0 && G.character?.quests?.theAshHarvest?.state === 'done' && !this.getBuildingConfig('ember_farm').paused) {
      out.food += Math.min(3, this.getBuildingLevel('ember_farm'));
    }
    const bLab = G.animals?.lab?.buildingBonus?.() || {};
    const prodMul = 1 + (bLab.prodPct || 0) / 100;
    if (prodMul > 1) {
      for (const k of ['wood', 'stone', 'iron', 'essence', 'food']) {
        if (out[k] > 0) out[k] = Math.round(out[k] * prodMul);
      }
    }
    out.gold = Math.round((out.gold || 0) * (1 + ((G.unlocks?.bonus('settlementGoldPct') || 0) + (bLab.goldPct || 0)) / 100));
    return out;
  }

  /** Trigger one production cycle, distribute worker XP, and grant resources. */
  collectProduction(silent = false) {
    this.consumeCycleUpkeep();
    this.updateMorale();

    const prod = this.getProductionPerCycle();
    this.addResources(prod);

    // Distribute XP to active workers
    for (const def of BUILDING_DEFS) {
      const lv = this.getBuildingLevel(def.id);
      if (lv > 0) {
        const cfg = this.getBuildingConfig(def.id);
        if (cfg.overtime && cfg.overtime > 0) {
          cfg.overtime--;
        }
        if (cfg.workers && cfg.workers.length > 0) {
          const hasMaster = cfg.workers.some((wId) => {
            const p = this.getWorkerProgress(wId, def.id);
            return p.rank >= 3;
          });
          const xpGain = hasMaster
            ? (SETTLEMENT_BALANCE?.xp?.cycleMasterBonusGain ?? 30)
            : (SETTLEMENT_BALANCE?.xp?.cycleBaseGain ?? 20);
          for (const wId of cfg.workers) {
            this.addWorkerXp(wId, xpGain, def.id);
          }
        }
      }
    }

    if (!silent && G.world?.id === 'town') {
      const parts = [];
      if (prod.wood) parts.push(`+${prod.wood} ${t('settlement.wood', 'Holz')}`);
      if (prod.stone) parts.push(`+${prod.stone} ${t('settlement.stone', 'Stein')}`);
      if (prod.iron) parts.push(`+${prod.iron} ${t('settlement.iron', 'Eisen')}`);
      if (prod.essence) parts.push(`+${prod.essence} ${t('settlement.essence', 'Natur-Essenz')}`);
      if (prod.food) parts.push(`+${prod.food} ${t('settlement.food', 'Nahrung')}`);
      if (prod.gold) parts.push(`+${prod.gold} ${t('settlement.gold', 'Gold')}`);
      G.ui?.toast?.(t('settlement.production_yield', { parts: parts.join(' · ') }), 3.2);
    }
    return prod;
  }

  _getNextIncidentInterval() {
    const cfg = SETTLEMENT_BALANCE?.crises;
    const min = cfg?.minorIncidentIntervalMin ?? 180;
    const max = cfg?.minorIncidentIntervalMax ?? 360;
    return min + Math.random() * (max - min);
  }

  /** Trigger an automated minor incident in the settlement and evaluate workshop defense. */
  triggerMinorIncident(specificIncidentId = null) {
    return this.triggerSettlementIncident(specificIncidentId);
  }

  triggerSettlementIncident(specificIncidentId = null) {
    const inc = specificIncidentId
      ? SETTLEMENT_INCIDENTS.find((i) => i.id === specificIncidentId)
      : pickNextIncident(this, this._lastIncidentId);
    if (!inc) return null;

    this._lastIncidentId = inc.id;
    const texts = getIncidentText(inc);

    const bDef = BUILDING_DEFS.find((b) => b.id === inc.buildingId);
    const bName = bDef ? bDef.name : inc.buildingId;
    const score = calculateDefenseScore(this, inc.buildingId);
    const success = score >= inc.requiredDefense;
    const cfg = this.getBuildingConfig(inc.buildingId);

    if (success) {
      // Repelled successfully! Reward workers with bonus experience
      const rewardXp = SETTLEMENT_BALANCE?.crises?.minorIncidentRewardXp ?? 60;
      if (cfg.workers && cfg.workers.length > 0) {
        for (const wId of cfg.workers) {
          this.addWorkerXp(wId, rewardXp, inc.buildingId);
        }
      }

      const speakerMeta = TOWN_WORKERS[inc.masterSpeaker] || { name: t('settlement_crises.default_defender', 'Verteidiger von Hallstein') };
      const record = {
        incidentId: inc.id,
        incidentName: texts.name,
        buildingId: inc.buildingId,
        buildingName: bName,
        success: true,
        score,
        requiredDefense: inc.requiredDefense,
        speakerName: speakerMeta.name,
        quote: texts.resolveQuote,
        rewardXp,
        penaltyParts: [],
      };
      this.recordIncident(record);

      if (G.settlementDispatch) {
        G.ui.whenCalm(() => G.settlementDispatch.showIncident(record));
      } else {
        const toastMsg = t('settlement_crises.toast_defended', {
          speaker: speakerMeta.name,
          quote: texts.resolveQuote,
          xp: rewardXp,
          building: bName,
        });
        G.ui?.toast?.(toastMsg, 5.0);
      }
    } else {
      // Failed to repel — deduct small resource penalty
      const penaltyParts = [];
      if (inc.penalty) {
        const costToSpend = {};
        for (const [res, amt] of Object.entries(inc.penalty)) {
          if (amt > 0) {
            const cur = res === 'gold' ? (G.character?.gold || 0) : (this.resources[res] || 0);
            const deducted = Math.min(cur, amt);
            if (deducted > 0) {
              costToSpend[res] = deducted;
              const resName = t(`settlement.${res}`, res);
              penaltyParts.push(`-${deducted} ${resName}`);
            }
          }
        }
        if (Object.keys(costToSpend).length > 0) {
          this.spendResources(costToSpend);
        }
      }

      const record = {
        incidentId: inc.id,
        incidentName: texts.name,
        buildingId: inc.buildingId,
        buildingName: bName,
        success: false,
        score,
        requiredDefense: inc.requiredDefense,
        speakerName: bName,
        quote: texts.failureMessage,
        rewardXp: 0,
        penaltyParts,
      };
      this.recordIncident(record);

      if (G.settlementDispatch) {
        G.ui.whenCalm(() => G.settlementDispatch.showIncident(record));
      } else {
        const lossText = penaltyParts.length > 0 ? ` (${penaltyParts.join(', ')})` : '';
        const toastMsg = t('settlement_crises.toast_failed', {
          building: bName,
          message: texts.failureMessage,
          loss: lossText,
        });
        G.ui?.toast?.(toastMsg, 5.0);
      }
    }

    const result = { incident: inc, success, score, buildingId: inc.buildingId };
    G.events?.emit?.('settlement:incident', result);
    return result;
  }

  _getNextMajorCrisisInterval() {
    const cfg = SETTLEMENT_BALANCE?.crises;
    const min = cfg?.majorCrisisIntervalMin ?? 900;
    const max = cfg?.majorCrisisIntervalMax ?? 1500;
    return min + Math.random() * (max - min);
  }

  /** Trigger a major council dilemma crisis, opening the crisis modal. */
  triggerMajorCrisis(specificCrisisId = null) {
    const crisis = specificCrisisId
      ? MAJOR_CRISES.find((c) => c.id === specificCrisisId)
      : pickNextMajorCrisis(this, this._lastMajorCrisisId);
    if (!crisis) return null;

    this._lastMajorCrisisId = crisis.id;
    G.audio?.play?.('quest_step');
    // Das Ratsfenster springt niemandem ins Gesicht: erst die Nachricht, geöffnet wird es in Hallstein und in Ruhe (update)
    this.pendingCrisis = crisis;
    G.ui?.notify?.({ kind: 'town', kicker: 'Der Rat ruft', title: getMajorCrisisText(crisis)?.name || 'Entscheidung in Hallstein', text: G.world?.id === 'town' ? null : 'Der Rat wartet in Hallstein auf deine Entscheidung.', key: 'council' });
    G.events?.emit?.('settlement:majorCrisis:announced', { crisis });
    return crisis;
  }

  /** Resolve a major council crisis with the chosen player option. */
  resolveMajorCrisis(crisis, optionType, extraData = null) {
    if (!crisis) return;
    const texts = getMajorCrisisText(crisis);

    if (optionType === 'resource') {
      const resOpt = crisis.optionResource;
      if (resOpt?.cost) {
        this.spendResources(resOpt.cost);
      }
      if (G.settlementDispatch) {
        G.settlementDispatch.showMajorCrisisOutcome(texts.name, 'resource', texts.optResOutcome);
      } else {
        G.audio?.play?.('loot_drop_rare');
        G.ui?.toast?.(texts.optResOutcome, 5.0);
      }
      G.events?.emit?.('settlement:majorCrisis:resolved', { crisis, optionType, success: true });
    } else if (optionType === 'master') {
      const masterData = extraData || calculateMasterCrisisChance(this, crisis);
      const opt = crisis.optionMaster;
      if (masterData.rollOk) {
        // Master success! Grant high XP reward to assigned workers of lead and secondary buildings
        const rewardXp = opt.rewardXp || 220;
        const buildings = [opt.leadBuildingId, opt.secondaryBuildingId].filter(Boolean);
        for (const bId of buildings) {
          const cfg = this.getBuildingConfig(bId);
          if (cfg.workers) {
            for (const wId of cfg.workers) {
              this.addWorkerXp(wId, rewardXp, bId);
            }
          }
        }
        if (G.settlementDispatch) {
          G.settlementDispatch.showMajorCrisisOutcome(
            texts.name,
            'master',
            texts.optMasSuccess,
            t('settlement_crises.dispatch_reward_workers_xp', '+{xp} XP für alle beteiligten Handwerker', { xp: rewardXp })
          );
        } else {
          G.audio?.play?.('loot_drop_rare');
          G.ui?.toast?.(texts.optMasSuccess, 5.0);
        }
        G.events?.emit?.('settlement:majorCrisis:resolved', { crisis, optionType, success: true, rewardXp });
      } else {
        // Master failure — downtime or minor penalty
        if (G.settlementDispatch) {
          G.settlementDispatch.showMajorCrisisOutcome(texts.name, 'master', texts.optMasFailure);
        } else {
          G.audio?.play?.('ui_error');
          G.ui?.toast?.(texts.optMasFailure, 5.0);
        }
        G.events?.emit?.('settlement:majorCrisis:resolved', { crisis, optionType, success: false });
      }
    } else if (optionType === 'combat') {
      const comOpt = crisis.optionCombat;
      const coords = comOpt?.spawnCoords || { x: 3.4, z: -44.0 };
      const heroLevel = Math.max(1, G.character?.level || 1);

      // Add prominent crisis battle beacon to Minimap and Tab map!
      if (G.ui?.map?.addMarker) {
        G.ui.map.addMarker({
          id: 'crisis:major_combat',
          x: coords.x,
          z: coords.z,
          kind: 'crisis',
          label: texts.combatTitle,
        });
      }

      if (G.settlementDispatch) {
        G.settlementDispatch.showMajorCrisisOutcome(
          texts.name,
          'combat',
          texts.optComOutcome,
          t('settlement_crises.dispatch_threat_pos', 'Gefahrenzone: {title}', { title: texts.combatTitle })
        );
      } else {
        G.audio?.play?.('world_forge_hammer');
        G.ui?.toast?.(texts.optComOutcome, 5.0);
      }

      // If player is in town, spawn the crisis combat encounter outside the specified gate!
      if (G.world?.id === 'town' && G.monsters?.spawnElitePack) {
        G.monsters.spawnElitePack(coords.x, coords.z, {
          rank: 'champion',
          level: heroLevel + 1,
          name: texts.combatTitle,
          affixes: ['molten', 'fortified'],
        });
      }

      const cleanupMarker = () => {
        setTimeout(() => {
          if (G.ui?.map?.removeMarker) G.ui.map.removeMarker('crisis:major_combat');
        }, 4000);
      };
      G.events?.once?.('monster:killed', cleanupMarker);
      G.events?.emit?.('settlement:majorCrisis:resolved', { crisis, optionType, combat: true });
    }
  }

  /** Compute total passive hero stat bonuses from all built structures. */
  getHeroBonuses() {
    const b = { damagePct: 0, armorPct: 0, maxHp: 0, hpRegen: 0, moveSpeedPct: 0, critPct: 0, goldFindPct: 0, xpPct: 0, allStatsPct: 0 };
    for (const def of BUILDING_DEFS) {
      const lv = this.getBuildingLevel(def.id);
      if (lv > 0) {
        const tierDef = def.tiers[lv - 1];
        if (tierDef?.buff) {
          for (const [k, v] of Object.entries(tierDef.buff)) {
            b[k] = (b[k] || 0) + v;
          }
        }
        // Include buff modifications from chosen focus
        const cfg = this.getBuildingConfig(def.id);
        const focusDef = (BUILDING_FOCUS_DEFS[def.id] || []).find((f) => f.id === cfg.focus);
        if (focusDef?.buffMod) {
          for (const [k, v] of Object.entries(focusDef.buffMod)) {
            b[k] = (b[k] || 0) + v;
          }
        }
      }
    }

    // Include hero buffs from player-built custom structures in Citadel & Village
    const customSummary = G.buildMode?.getCustomBuildingsSummary?.();
    if (customSummary?.heroBuff) {
      for (const [k, v] of Object.entries(customSummary.heroBuff)) {
        if (v) b[k] = (b[k] || 0) + v;
      }
    }
    return b;
  }

  /** Build or upgrade a building plot (`free = true` bypasses resource costs for DevPanel). */
  upgradeLock(plotId) {
    return G.unlocks?.lock?.('plot:' + plotId) ||
      G.unlocks?.lock?.('upgrade:' + (this.getBuildingLevel(plotId) + 1));
  }

  async buildOrUpgrade(plotId, free = false) {
    const lock = !free && this.upgradeLock(plotId);
    if (lock) { G.ui?.toast?.(lock); return false; }
    const def = this.getPlotDef(plotId);
    if (!def) return false;
    const curLv = this.getBuildingLevel(plotId);
    if (curLv >= def.tiers.length) {
      G.ui?.toast?.(`${def.name} hat bereits die höchste Ausbaustufe (Stufe ${curLv}) erreicht!`, 2.5);
      return false;
    }

    const nextTier = def.tiers[curLv];
    if (!free && !this.canAfford(nextTier.cost)) {
      G.ui?.toast?.(`Nicht genügend Rohstoffe für: ${nextTier.name}!`, 2.8);
      return false;
    }

    const oldTownTier = this.getTownTier().tier;
    if (!free) this.spendResources(nextTier.cost);

    const s = this.getState();
    const newLv = curLv + 1;
    s.buildings[plotId] = newLv;

    // Grant celebration XP to assigned workers on upgrade
    const cfg = this.getBuildingConfig(plotId);
    if (cfg.workers) {
      for (const wId of cfg.workers) {
        this.addWorkerXp(wId, SETTLEMENT_BALANCE?.xp?.buildingUpgradeBonus ?? 150, plotId);
      }
    }

    G.save?.write?.('settlement_build');
    this.updateMorale();

    // Rebuild 3D visuals in town with spring-scale animation & particle celebration
    if (G.world?.id === 'town') {
      this.selectedPlotId = def.id;
      this.cameraTarget.set(def.x, 0, def.z);
      this._updateSelectionRing();

      await this._rebuildSinglePlot(def, true);
      G.fx?.ring?.(def.x, def.z, 0xffd26a, def.radius + 1.2, 0.85, { startRadius: 0.4, thickness: 0.55, intensity: 2.2 });
      G.fx?.burst?.('sparks', def.x, 1.4, def.z, { count: 28 });
      G.audio?.play?.('world_chest_open', { x: def.x, z: def.z });
      G.audio?.play?.('world_forge_hammer', { x: def.x, z: def.z });
      G.cam?.shake?.(0.18, 0.3);
    }

    const newTownTier = this.getTownTier();
    if (newTownTier.tier > oldTownTier) {
      G.ui?.notify?.({ kind: 'town', kicker: `Hallstein · Stufe ${newTownTier.tier}`, title: newTownTier.title });
    } else {
      G.ui?.toast?.(`${nextTier.name} (Stufe ${newLv}) errichtet! (${nextTier.bonusText})`, 3.8);
    }

    G.events?.emit('settlement:changed', { plotId, level: newLv, resources: this.resources });
    return true;

    G.events?.emit('settlement:changed', { plotId, level: newLv, resources: this.resources });
    return true;
  }

  /**
   * Retrieves definition for a building plot, merging any user-repositioned coordinates.
   */
  getPlotDef(plotId) {
    const baseDef = BUILDING_DEFS.find((d) => d.id === plotId);
    if (!baseDef) return null;
    const s = this.getState();
    const custom = s.buildingPositions?.[plotId];
    if (!custom) return baseDef;

    const newX = custom.x;
    const newZ = custom.z;
    const newRot = custom.rot ?? baseDef.rot ?? 0;
    const dRot = newRot - (baseDef.rot || 0);
    const cos = Math.cos(dRot);
    const sin = Math.sin(dRot);

    let newWorkSpot = null;
    if (baseDef.workSpot) {
      const dx = baseDef.workSpot.x - baseDef.x;
      const dz = baseDef.workSpot.z - baseDef.z;
      newWorkSpot = {
        x: Number((newX + dx * cos - dz * sin).toFixed(2)),
        z: Number((newZ + dx * sin + dz * cos).toFixed(2)),
        rot: Number(((baseDef.workSpot.rot || 0) + dRot).toFixed(4)),
      };
    }

    let newSpawnsNpc = null;
    if (baseDef.spawnsNpc) {
      const dx = baseDef.spawnsNpc.x - baseDef.x;
      const dz = baseDef.spawnsNpc.z - baseDef.z;
      newSpawnsNpc = {
        id: baseDef.spawnsNpc.id,
        x: Number((newX + dx * cos - dz * sin).toFixed(2)),
        z: Number((newZ + dx * sin + dz * cos).toFixed(2)),
        rot: Number(((baseDef.spawnsNpc.rot || 0) + dRot).toFixed(4)),
      };
    }

    return {
      ...baseDef,
      x: newX,
      z: newZ,
      rot: newRot,
      workSpot: newWorkSpot || baseDef.workSpot,
      spawnsNpc: newSpawnsNpc || baseDef.spawnsNpc,
    };
  }

  /**
   * Repositions an existing Emberwatch building plot to new coordinates and rotation.
   */
  setPlotPosition(plotId, x, z, rot) {
    const s = this.getState();
    if (!s.buildingPositions) s.buildingPositions = {};
    s.buildingPositions[plotId] = {
      x: Number(x.toFixed(2)),
      z: Number(z.toFixed(2)),
      rot: Number(rot.toFixed(4)),
    };
    G.save?.write?.('settlement_move_plot');
    const def = this.getPlotDef(plotId);
    if (def && G.world?.id === 'town') {
      this._rebuildSinglePlot(def, true);
    }
    return def;
  }

  /** Instant Max-Build all 8 buildings to Level 3 (for DevPanel / Showcase). */
  async buildAllMax() {
    const s = this.getState();
    for (const def of BUILDING_DEFS) {
      s.buildings[def.id] = def.tiers.length;
    }
    G.save?.write?.('settlement_max');
    if (G.world?.id === 'town') {
      for (const def of BUILDING_DEFS) {
        await this._rebuildSinglePlot(this.getPlotDef(def.id), true);
      }
    }
    G.ui?.toast?.('Alle 8 Bauwerke in Hallstein auf Meisterstufe (Stufe 3) ausgebaut!', 4.0);
    G.events?.emit('settlement:changed', { resources: this.resources });
  }

  /** Reset all buildings to Level 0 (for testing). */
  async resetAllBuildings() {
    const s = this.getState();
    s.buildings = {};
    G.save?.write?.('settlement_reset');
    if (G.world?.id === 'town') {
      await this.onAreaEnter('town');
    }
    G.ui?.toast?.('Alle Bauplätze in Hallstein auf Stufe 0 zurückgesetzt.', 3.0);
    G.events?.emit('settlement:changed', { resources: this.resources });
  }

  // ------------------------------------------------------------------ "The Crown" Camera & Mode
  toggleCrownMode(focusPlotId = null) {
    this.setCrownMode(!this.crownActive, focusPlotId);
  }

  setCrownMode(active, focusPlotId = null) {
    if (active && G.world?.id !== 'town') return;
    this.crownActive = !!active;

    if (this.crownActive) {
      if (focusPlotId) this.selectedPlotId = focusPlotId;
      const def = this.getPlotDef(this.selectedPlotId) || this.getPlotDef(BUILDING_DEFS[0].id);
      this.cameraTarget.set(def.x, 0, def.z);
      if (this._selectionRing) this._selectionRing.visible = false;
    } else {
      if (this._selectionRing) this._selectionRing.visible = false;
    }

    G.events?.emit('settlement:crown', { active: this.crownActive, selectedPlotId: this.selectedPlotId });
  }

  selectPlot(plotId) {
    const def = this.getPlotDef(plotId);
    if (!def) return;
    this.selectedPlotId = plotId;
    this.cameraTarget.set(def.x, 0, def.z);
    G.events?.emit('settlement:select', { selectedPlotId: plotId, def });
  }

  _updateSelectionRing() {
    const def = this.getPlotDef(this.selectedPlotId);
    if (!def || G.world?.id !== 'town') return;

    if (!this._selectionRing) {
      const geo = new THREE.RingGeometry(def.radius - 0.25, def.radius + 0.35, 48);
      geo.rotateX(-Math.PI / 2);
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffd464,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      });
      this._selectionRing = new THREE.Mesh(geo, mat);
      this.group.add(this._selectionRing);
    }
    this._selectionRing.position.set(def.x, 0.08, def.z);
    this._selectionRing.visible = this.crownActive;
  }

  // ------------------------------------------------------------------ Area Lifecycle & 3D Construction
  async onAreaEnter(areaId) {
    if (this._loadedArea === areaId && this.plots.size > 0) return;
    this._loadedArea = areaId;
    this.clearVisuals();
    if (areaId !== 'town') {
      if (this.crownActive) this.setCrownMode(false);
      return;
    }

    await Promise.all([loadKit(PROPS_GLB), loadKit(TOWN_GLB), loadKit(FIELDS_GLB)]);

    await Promise.all(BUILDING_DEFS.map((def) => this._rebuildSinglePlot(this.getPlotDef(def.id), false)
      .catch((e) => console.error('[settlement] Bauplatz', def.id, e))));
    this._updateSelectionRing();
  }

  onAreaExit() {
    this._loadedArea = null;
    if (this.crownActive) this.setCrownMode(false);
    this.clearVisuals();
  }

  clearVisuals() {
    for (const p of this.plots.values()) {
      if (p.collider) removeCollider(p.collider);
      if (p.interactHandle) p.interactHandle.remove();
      if (p.spawnedAnimalObjs) {
        for (const a of p.spawnedAnimalObjs) {
          const idx = G.animals?.animals?.indexOf(a);
          if (idx !== undefined && idx >= 0) G.animals.animals.splice(idx, 1);
          a.dispose?.();
        }
      }
    }
    this.plots.clear();
    this.animating = [];
    this._selectionRing = null;
    while (this.group.children.length > 0) {
      this.group.remove(this.group.children[0]);
    }
  }

  async _rebuildSinglePlot(def, animate = false) {
    // Clean up previous visuals on this plot
    const prev = this.plots.get(def.id);
    if (prev) {
      if (prev.collider) removeCollider(prev.collider);
      if (prev.interactHandle) prev.interactHandle.remove();
      if (prev.group && prev.group.parent) prev.group.parent.remove(prev.group);
      if (prev.spawnedAnimalObjs) {
        for (const a of prev.spawnedAnimalObjs) {
          const idx = G.animals?.animals?.indexOf(a);
          if (idx !== undefined && idx >= 0) G.animals.animals.splice(idx, 1);
          a.dispose?.();
        }
      }
    }

    const level = this.getBuildingLevel(def.id);
    const plotGroup = new THREE.Group();
    plotGroup.name = `plot_${def.id}_lv${level}`;
    plotGroup.position.set(def.x, 0, def.z);
    plotGroup.rotation.y = def.rot || 0;
    this.group.add(plotGroup);

    const record = {
      def,
      level,
      group: plotGroup,
      collider: null,
      interactHandle: null,
      ringMesh: null,
      crystalMesh: null,
      spawnedAnimalObjs: [],
    };
    this.plots.set(def.id, record);

    if (level === 0) {
      this._buildUnbuiltPlot(def, plotGroup, record);
    } else {
      await buildConstructedPlot(def, level, plotGroup, record);
      this._integrateWithVillagersAndAnimals(def, level, record);

      // Register solid world collider for the building so NPCs and Hero don't walk through walls
      const colCfg = SETTLEMENT_BALANCE?.collision;
      const workDist = def.workSpot ? Math.hypot(def.x - def.workSpot.x, def.z - def.workSpot.z) : def.radius;
      const maxColR = colCfg?.maxColliderRadius ?? 2.6;
      const minColR = colCfg?.minColliderRadius ?? 1.4;
      const clearance = colCfg?.workSpotClearance ?? 0.65;
      const radius = Math.max(minColR, Math.min(maxColR, workDist - clearance));
      record.collider = addCollider(def.x, def.z, radius);
    }

    plotGroup.scale.setScalar(1.0);
    plotGroup.visible = true;
    if (animate) {
      plotGroup.scale.setScalar(0.85);
      this.animating.push({ obj: plotGroup, t: 0, dur: 0.2 });
    }

    // Register clickable world handle at the workshop workstation/entrance
    if (G.interact) {
      const tierInfo = level > 0 ? def.tiers[level - 1] : null;
      const nextTier = level < def.tiers.length ? def.tiers[level] : null;
      const targetX = (level > 0 && def.workSpot) ? def.workSpot.x : def.x;
      const targetZ = (level > 0 && def.workSpot) ? def.workSpot.z : def.z;
      const targetRadius = level > 0 ? 1.8 : 2.2;

      let subText = level === 0
        ? `Klicken zum Bauen · Bau-Modus [V]`
        : (nextTier ? `${tierInfo.bonusText} · Klick für Werkstatt & Ausbau` : `${tierInfo.bonusText} · Meisterstufe`);
      if (def.id === 'royal_stables') {
        subText = level === 0
          ? `Bestiarium [H] · Forschung [U] · Bauen mit [V]`
          : `${tierInfo.bonusText} · Bestiarium [H] · Forschung [U]`;
      }

      record.interactHandle = G.interact.add({
        id: `settlement_${def.id}`,
        x: targetX,
        z: targetZ,
        r: targetRadius,
        y: 1.8,
        label: level === 0 ? `Bauplatz: ${def.name}` : `${def.name} (Stufe ${level}/3)`,
        sub: subText,
        color: level === 0 ? '#ffd27a' : '#88ffaa',
        object: null,
        walk: true,
        onUse: () => {
          this.selectPlot(def.id);
          G.buildingWindow?.open?.(def.id);
        },
      });
    }
  }

  _putPiece(plotGroup, glbPath, pieceName, lx = 0, lz = 0, rot = 0, scale = 1, ly = 0) {
    return putPiece(plotGroup, glbPath, pieceName, lx, lz, rot, scale, ly);
  }

  /** Build a subtle staked blueprint marker for an unbuilt plot (Level 0). */
  _buildUnbuiltPlot(def, plotGroup, record) {
    // 4 Corner survey stakes + rustic boundary
    const stakeGeo = new THREE.CylinderGeometry(0.08, 0.1, 0.85, 6);
    const stakeMat = new THREE.MeshStandardMaterial({ color: 0x8b6b4a, roughness: 0.9 });
    const r = def.radius * 0.65;
    for (const [sx, sz] of [[-r, -r], [r, -r], [r, r], [-r, r]]) {
      const stake = new THREE.Mesh(stakeGeo, stakeMat);
      stake.position.set(sx, 0.42, sz);
      stake.castShadow = true;
      plotGroup.add(stake);
    }

    // For arcane_forge: render Hedda's full grand smithy building right from Level 0!
    if (def.id === 'arcane_forge') {
      putCustomGLB(plotGroup, 'assets/models/custom/building_arcane_forge.glb', 0, 0, 0, 1.0).then((forgeObj) => {
        if (!forgeObj) return;
        const crystal = forgeObj.getObjectByName('ForgeRuneCrystal');
        if (crystal) crystal.visible = false;
        record.grindWheel = forgeObj.getObjectByName('ForgeGrindWheel') || null;
      });
      G.lights?.attach(plotGroup, { x: 0, y: 1.6, z: 0.35, color: 0xff8833, intensity: 5.0, distance: 9.0, decay: 1.7 });
      record.collider = addCollider(def.x - 2.1, def.z, 2.5);
    } else {
      const board = cloneNode('notice_board', TOWN_GLB);
      if (board) {
        board.scale.setScalar(0.68);
        board.position.set(0, 0, 0);
        plotGroup.add(board);
      }
    }
  }

  /** Connect constructed buildings with Villager Utility-AI schedules, new NPCs, and Stables Animals! */
  _integrateWithVillagersAndAnimals(def, level, record) {
    // 1. Register & dynamically calibrate the constructed building's workstation sockets
    const poiKey = `plot_${def.id}`;
    TOWN_POIS[poiKey] = {
      x: def.workSpot.x,
      z: def.workSpot.z,
      rot: def.workSpot.rot,
      exact: true,
      label: def.name,
      clip: 'Work',
    };
    poiRegistry.syncAll(TOWN_POIS);
    G.events?.emit?.('settlement:buildingBuilt', { buildingId: def.id, name: def.name, level });

    // Dynamic building work tasks are handled reactively by BUILDING_WORK_TASKS & getWorkTasks() in VillagerAI
    // When workers are assigned to this building, their AI automatically transitions to its tasks.

    // 2. Spawn new specialist NPCs (Torin at Watch Bastion, Balin at Grand Tavern, Gerwin & Martha at Farm, Veda at Plantation)
    if (def.spawnsNpc && G.npcs && !G.npcs.get(def.spawnsNpc.id)) {
      const s = def.spawnsNpc;
      G.npcs.spawn(s.id, s.x, s.z, s.rot, { mode: 'work' }).catch(() => {});
    }
    if (def.id === 'ember_farm' && level >= 2 && G.npcs && !G.npcs.get('martha')) {
      G.npcs.spawn('martha', def.x + 2.2, def.z + 1.2, -1.8, { mode: 'work' }).catch(() => {});
    }

    // 3. Spawn tamed mounts & companion animals inside the Royal Stables
    const tierDef = def.tiers[level - 1];
    if (tierDef?.spawnsAnimals && G.animals) {
      for (const sp of tierDef.spawnsAnimals) {
        G.animals.spawn(sp.id, def.x + sp.dx, def.z + sp.dz, { tamed: true }).then((a) => {
          if (a) record.spawnedAnimalObjs.push(a);
        }).catch(() => {});
      }
    }
  }

  update(dt) {
    // Crown Mode visual effects
    if (this.crownActive && G.world?.id === 'town') {
      if (this._selectionRing && this._selectionRing.visible) {
        this._selectionRing.rotation.y += dt * 0.6;
      }
    }

    // 3. Periodic settlement resource production cycle
    if (G.state === 'playing') {
      this.prodTimer -= dt;
      if (this.prodTimer <= 0) {
        this.prodTimer = SETTLEMENT_BALANCE?.timing?.productionCycleSeconds ?? 40;
        if (this.getTotalLevels() > 0) {
          this.collectProduction(false);
        }
      }

      // 3b. Periodic settlement incident checks (Alltags-Zwischenfälle)
      this.incidentTimer = (this.incidentTimer || 0) - dt;
      if (this.incidentTimer <= 0) {
        this.incidentTimer = this._getNextIncidentInterval();
        if (this.getTotalLevels() > 0) {
          const chance = SETTLEMENT_BALANCE?.crises?.minorIncidentBaseChance ?? 0.75;
          if (Math.random() < chance) {
            this.triggerSettlementIncident();
          }
        }
      }

      // 3c. Periodic major council crisis checks (Seltene Großkrisen)
      if (this.pendingCrisis && G.world?.id === 'town' && !G.ui.stack.length && !G.ui.popupOpen() && !G.ui.herald.cur && !G.buildMode?.active && !G.ui.fighting()) {
        // ein paar ruhige Augenblicke in der Stadt, dann trägt der Rat sein Anliegen vor
        this._councilT = (this._councilT || 0) + dt;
        if (this._councilT > 4) { const c = this.pendingCrisis; this.pendingCrisis = null; this._councilT = 0; G.crisisModal?.open(c); }
      } else this._councilT = 0;
      if (!this.pendingCrisis) this.majorCrisisTimer = (this.majorCrisisTimer || 0) - dt;
      if (this.majorCrisisTimer <= 0) {
        this.majorCrisisTimer = this._getNextMajorCrisisInterval();
        if (this.getTotalLevels() >= 2) {
          const chance = SETTLEMENT_BALANCE?.crises?.majorCrisisBaseChance ?? 0.60;
          if (Math.random() < chance) {
            this.triggerMajorCrisis();
          }
        }
      }

      // 3d. Active Masterpiece trials advancement
      const s = this.getState();
      if (s.workerProgress) {
        for (const [wId, bMap] of Object.entries(s.workerProgress)) {
          for (const [bId, prog] of Object.entries(bMap)) {
            if (prog && prog.masterpieceStatus === 'crafting' && prog.masterpieceTimer > 0) {
              prog.masterpieceTimer = Math.max(0, prog.masterpieceTimer - dt);
              const dur = prog.masterpieceDuration || 60.0;
              prog.masterpieceProgress = Math.min(1.0, Math.max(0.0, 1.0 - (prog.masterpieceTimer / dur)));
              if (prog.masterpieceTimer <= 0) {
                this.completeMasterpiece(wId, bId);
              }
            }
          }
        }
      }

      // 3e. Defense cooldowns & garrison action timers
      updateDefenseTimers(this, dt);
    }

    // 4. Animate newly constructed buildings (spring scale-up) & floating crystals
    const now = performance.now() * 0.001;
    for (const p of this.plots.values()) {
      if (p.crystalMesh) {
        const baseY = p.crystalBaseY ?? (p.def.id === 'arcane_forge' ? 2.2 : 1.4);
        p.crystalMesh.position.y = baseY + Math.sin(now * 2.1 + p.def.x) * 0.14;
        p.crystalMesh.rotation.y += dt * 0.9;
      }
      if (p.ringOuter) {
        p.ringOuter.rotation.y += dt * 0.55;
        p.ringOuter.rotation.z += dt * 0.22;
      }
      if (p.ringInner) {
        p.ringInner.rotation.y -= dt * 0.82;
        p.ringInner.rotation.x += dt * 0.34;
      }
      if (p.grindWheel) {
        p.grindWheel.rotation.x += dt * 1.45;
      }
      if (p.sawmillBlade) {
        p.sawmillBlade.rotation.y += dt * 4.5;
      }
    }

    for (let i = this.animating.length - 1; i >= 0; i--) {
      const a = this.animating[i];
      a.t += dt;
      const u = Math.min(1, a.t / Math.max(0.01, a.dur));
      const s = 0.85 + 0.15 * (1 - Math.pow(1 - u, 3));
      a.obj.scale.setScalar(s);
      if (u >= 1) {
        a.obj.scale.setScalar(1);
        this.animating.splice(i, 1);
      }
    }
  }

  // ------------------------------------------------------------------ DEFENSE & GARRISON API
  getDefenseState() { return getSettlementDefenseState(this); }
  getTotalWehrkraft() { return calculateTotalWehrkraft(this); }
  getSecurityLevel() { return calculateSecurityLevel(this); }
  getGarrisonUpkeep() { return calculateUpkeepPerMinute(this); }
  upgradeArmory() { return upgradeArmoryTier(this); }
  setDoctrine(id) { return setDefenseDoctrine(this, id); }
  togglePastureMeasure(id) { return togglePastureDefenseMeasure(this, id); }
  dispatchScouts() { return dispatchScoutAction(this); }
  orderDrill() { return orderDrillAction(this); }
  toggleGateLockdown() { return toggleGateLockdownAction(this); }
  assignGarrisonUnit(unitKey, delta) { return assignGarrisonUnit(this, unitKey, delta); }
  hireMercenary(type) { return hireMercenary(this, type); }
  dismissMercenary(mercId) { return dismissMercenary(this, mercId); }
  specializeMercenary(mercId, newType) { return specializeMercenary(this, mercId, newType); }
  promoteMercenary(mercId) { return promoteMercenary(this, mercId); }
  getMercenaryRoster() { return ensureGuardRoster(this.getDefenseState()); }
}
